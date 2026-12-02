---
title: three-avbd：碰撞、缓存与并行图构建
excerpt: 深入 WebGPU 宽窄相、持久接触、前缀和、CSR 与图染色。
date: '2026-10-18'
category: Physics
subtopic: PhysicsImplementation
tags:
  - AVBD
  - WebGPU
  - 刚体动力学
  - 碰撞检测
  - 图染色
  - 源码精读
readTime: 阅读约20分钟
kind: source
level: advanced
pageType: source-analysis
aliases: []
prerequisites:
  - three-avbd-gpu-solver
nextArticles: []
related:
  - three-avbd-gpu-solver
sources:
  - title: three-avbd 固定版本：GpuSolver3D
    url: >-
      https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts
  - title: three-avbd 固定版本：WGSL 原对偶求解
    url: >-
      https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts
  - title: three-avbd 固定版本：优化实验记录
    url: >-
      https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md
reviewStatus: review
readingOrder: 39
---

GPU 刚体求解在局部迭代前需要生成有效接触并建立约束访问结构。本篇沿 three-avbd 的固定版本说明碰撞、跨步历史、扫描、邻接和并行分组的具体阶段与存储。

## 宽相：两级空间哈希，而不是全对测试

### 网格建立

每个普通物体按中心进入一个格子，格坐标与 coarse/fine level 一起参与哈希。GPU 分三步形成桶内紧凑列表：

1. gridCount 原子累加每个桶的对象数。
2. exclusive scan 将桶计数变成区间偏移。
3. gridScatter 将物体索引写入桶区间。

这是计数排序式的桶构建，不是对所有对象作比较排序。[wgsl-collision:78–115](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L78-L115)

哈希相等只表示落到同一个桶，探测时仍校验真实格坐标和 level，防止哈希冲突被误当成空间邻接。[wgsl-collision:235–274](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L235-L274)

### 为什么要分两级

CPU 根据半径分布选择 fine/coarse 尺寸，另将特别大的对象放入 large 列表。粗细两级共用表但有 level 区分。动态体半径参与 fine level 的选择，阈值取半径间中点以避免 f32 舍入将对象分到相反一侧。[gpu/solver:975–1034](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L975-L1034)

半径分位数使用 Wirth selection；large 策略含 LARGE_FACTOR=2、MAX_LARGE=64 等实现常量，不是无限层级自适应树。[radii:1–56](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/radii.ts#L1-L56)

**工程判断**：均匀尺寸对象适合规则网格；尺度跨度很大时，分级和 large 旁路降低单一粗网格的候选爆炸，但 large 数量、固定/动态比例及场景分布仍会影响成本。

### 谁负责生成一对

findPairs 主要由动态体主动探测，每级查询相邻 $3\times3\times3$ 格：

- 同级动态体对由索引约定的一方生成。
- 动态体与固定体由动态体负责。
- fine/coarse 对由 fine 一侧负责。
- large 对象走旁路；findFixedLarge 补齐固定 fine 对动态 coarse、固定 small 对动态 large 等组合。

固定体仍然进入网格，只是不主动跑普通查询。不能将 dynamic-only probe 理解成“地板从宽相消失”。[wgsl-collision:235–315](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L235-L315)

### 廉价拒绝到昂贵检测

testPair 按顺序排除固定—固定、双向过滤不匹配、包围球不交、世界 AABB 不交、面轴分离以及显式 ignored pair，剩余才追加候选。[wgsl-collision:117–225](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L117-L225)

ignored pair 可以关联关节状态：若原来禁碰撞的关节已经断裂，过滤判断允许它重新碰撞。过滤不是永久写死在一张不变表里。

候选使用原子计数分配写入位置，超容量会设置溢出标记。**原子 append 保证分配索引不重复，不保证容量无限，也不保证跨设备追加顺序完全相同。**

## 前缀和：三个阶段共用的基础设施

对计数数组 $n_i$，exclusive scan 生成：

$$
s_i=\sum_{j<i}n_j
$$

于是第 $i$ 组写入 $[s_i,s_i+n_i)$，不再需要为每个元素保留独立动态数组。

当前 scan 每块 512 个 u32，由 256 个线程各处理两个元素；局部使用共享内存 Hillis–Steele 型扫描，块和递归向上扫描，再逐级向下加块偏移。不是依赖 subgroup 的特定硬件实现，也不应误写成 Blelloch scan。[scan:1–55、64–122](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/scan.ts#L1-L122)

它至少服务三处：

- 网格桶的计数到偏移。
- 每体邻接度数到 CSR 行偏移。
- 颜色 histogram 到稳定桶地址。

scratch 随递归层级分别分配，避免同一工作区在上下层存在错误别名。[scan:64–122](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/scan.ts#L64-L122)

## 窄相：从相交判定到可稳定求解的接触流形

### 盒体的十五轴 SAT

两个 OBB 的候选分离轴包含六个面轴和九个叉积轴。对于单位轴 $\mathbf n$，盒体投影半径为：

$$
r(\mathbf n)=\sum_{k=1}^{3}h_k|\mathbf a_k\cdot\mathbf n|
$$

两盒中心差为 $\mathbf d$，分离量为：

$$
s=|\mathbf d\cdot\mathbf n|-r_A(\mathbf n)-r_B(\mathbf n)
$$

存在 $s>0$ 的有效轴即拒绝；接近平行造成的退化叉积轴会跳过。通过所有轴后，还要选出最合适的接触轴，不只是返回 true。[wgsl-collision:373–430、646–672](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L373-L672)

faceBias 对面轴与边轴的竞争做偏置，避免数值噪声使本应稳定的面接触频繁切成边接触。这改变的是接触表示选择，不是增加求解迭代次数。[wgsl-collision:659–672](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L659-L672)

### 面接触：裁剪出多个支撑点

面—面路径采用 Sutherland–Hodgman 裁剪：选参考面和入射面，将入射多边形依次对参考侧平面裁剪。局部用最多八顶点的 ping-pong 数组，结果合并近重复点，最多生成八个接触点。[wgsl-collision:438–535](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L438-L535)

多个点为平面支撑提供力臂。只保留“最深一点”会改变抗倾覆和摩擦力矩能力，不能仅因接触数少就认定是无损优化。

### 边接触与球

边—边路径计算两条线段的最近点。Sphere–sphere 与 sphere–box 使用专门几何路径；球心位于盒内时，选最近退出面，而不是把盒内最近点退化成零法向。[wgsl-collision:538–642](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L538-L642)

球涉及的流形只有一个点，其锚点持久化策略也不同于盒体。后面求解中的球体旋转特殊处理，是为了避免滚动把法向误差“算出来”。

### 凸包不是 GJK/EPA

凸多面体路径测试面法向，并通过 Gauss-map 条件筛选有效边对，再做边轴 SAT。接触裁剪后优先保留最深点，并用最远点选择扩大覆盖，最终保留最多八点。Sphere–hull 另有表面最近点和内部最浅退出面处理。[wgsl-hull:127–186、211–290、318–404](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-hull.ts#L127-L404)

GJK 在 Minkowski 差上用支撑点组成单纯形，判断原点与该凸集的关系；EPA 在适用状态下扩展包围原点的多面体，估计穿透方向与深度。下文仍按当前源码的实际形状路径解释，不能由算法常见性推断实现。

## 持久化接触：跨帧继承什么，比“能碰撞”更重要

### 配对哈希找到上步流形

上步流形按两体编号插入哈希表。当前实现通过 atomicExchange 交换槽位，将旧占位继续向后探测；不是简单的 compareExchange 空槽插入。源码说明这一选择包含 Safari/Metal 编译兼容考虑。[wgsl-collision:336–370](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L336-L370)

找到旧流形后，并不代表所有旧点都可照搬。新旧接触还要建立点级对应。

### 特征键优先，最近点补救

新点先按 feature key 匹配旧点，失败时可使用 nearest 匹配；距离阈值为较小盒体最短边的 5%。匹配成功可以继承乘子和罚参数。[layout:130–131](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L130-L131) [wgsl-collision:823–857](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L823-L857)

非球体若上一帧处于 stick 状态，还会保留旧局部锚点，避免每帧重新生成接触点时把静摩擦的参考位置擦掉。球体不采用这套旧锚点保留，但仍可继承数值历史。[wgsl-collision:858–880](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L858-L880)

**工程判断**：缓存必须同时维护“几何身份”和“力学历史”。仅恢复一个几何点，不能声称成功恢复了静摩擦与热启动。

### 热启动衰减与质量相关下限

跨步乘子和罚参数的基本衰减关系为：

$$
\boldsymbol\lambda_{\mathrm{start}}=\alpha\gamma\boldsymbol\lambda_{\mathrm{prev}},
\qquad
\mathbf k_{\mathrm{start}}\sim\gamma\mathbf k_{\mathrm{prev}}
$$

还要施加行对应的上下限。开启 massPenalty 时，接触法向罚参数下限来自较轻动态体的质量：

$$
k_{\min,n}=
\operatorname{clamp}\left(
\frac{\min(m_A^{\mathrm{dynamic}},m_B^{\mathrm{dynamic}})}{h^2},
1,10^{10}
\right)
$$

质量零的固定体不参与“较轻质量”竞争。这个下限使重物接触不至于从绝对很小的刚度缓慢爬升，但不能防止高速物体在碰撞检测之间穿过薄板。[wgsl-collision:689–744、871–880](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L689-L880)

摩擦系数使用两体摩擦系数的几何平均：

$$
\mu=\sqrt{\mu_A\mu_B}
$$

法向记录由 B 指向 A；后续符号必须与这一约定一起理解。[wgsl-collision:803–817](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L803-L817)

## CSR 邻接：让刚体能快速找到全部约束

局部刚体求解需要访问“连接到我身上的所有关节与流形”。GPU 先统计 degree，前缀和生成偏移，再填约束索引，组成 CSR：

~~~text
offsets[i] ... offsets[i+1]     第 i 个刚体的邻接区间
adjacency[该区间]             关节或流形的索引
~~~

仅动态端点拥有求解邻接行；无效、断裂、关闭的关节不进入活跃图。三维拓扑项是 Manifold，不是每个 Contact 独立一条图边。[topology:61–107](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/wgsl-topology.ts#L61-L107) [3D accessors:291–311](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L291-L311)

填充后，每体使用插入排序整理邻接：关节 ID 在前，接触按另一体编号及 secondary 排序；三维 secondary 恒为零。[topology:109–151](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/wgsl-topology.ts#L109-L151)

为什么值得额外排序？浮点加法不满足结合律；原子填表的时间顺序若直接成为梯度累加顺序，就会把调度变化带入解。排序降低这种顺序噪声，但不能单独证明跨硬件位级一致。

**取舍**：插入排序对短邻接行简单有效；高连接度刚体的局部排序和之后的累加仍可能成为长尾。这是按体并行架构固有的负载不均衡来源。

## 图染色：在保留局部顺序性的同时获得并行

### 图的点与边

图顶点是动态刚体，图边来自两动态体之间的有效关节或流形。同色体不能共享直接约束，因而可以并行就地写各自状态。

两个箱子都接触固定地板，并不因此互为动态图邻居：地板不参与动态状态更新。否则一块大地板会把大量互不接触的物体人为串行化。[topology:61–107、165–169](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/wgsl-topology.ts#L61-L169) [3D accessors:303–311](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L303-L311)

当前 step 中没有单独的连通分量/Island 构建阶段。颜色分组不能直接称为传统 island solver，也不意味着已经具备整岛睡眠。

### Jones–Plassmann 风格轮次

每个体有由索引哈希得到的优先级，索引提供 tie-break。colorCompact 尝试整理旧颜色，colorMark 标记冲突或待处理体；随后在 AB/BA 双状态间交替：

1. 检查未完成邻居的优先级。
2. 最高优先级的候选成为本轮 winner。
3. 从已稳定邻居颜色中选择最小可用颜色。
4. 等待体留给后续轮次。

可用颜色集合使用两个 u32 位掩码，最多 64 色。默认初始执行 16 轮，容量/轮次之后可根据诊断调整。[topology:155–260](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/wgsl-topology.ts#L155-L260) [gpu/solver:594、1680–1706](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L594-L1706)

### 轮次不足不能伪装成安全回退

颜色容量不足或轮次没完成时，代码会保留待处理状态、使用末端颜色并报告 clashes。**如果同色仍有直接相连的动态体，就地位姿读写不再满足无冲突前提。** 不能把这种状态解释为已经自动切换到安全 Jacobi。

所以 clashes=0 是重要诊断条件；但它只验证染色层面的前提，不代表几何缓存、跨 dispatch 可见性、数值稳定性都已经证明正确。[topology:179–260](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/wgsl-topology.ts#L179-L260)

### 稳定颜色桶

颜色统计采用 256 线程 workgroup，计算组内同色 rank，按 color-major histogram 扫描，再 scatter 到颜色桶。相比完全依赖全局原子抢位置，它可以稳定桶内顺序。[topology:262–323](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/wgsl-topology.ts#L262-L323)

**工程判断**：少颜色减少串行深度，大颜色提高吞吐；“尽可能少颜色”与“每桶负载均衡”不完全相同。应同时观察颜色数、桶大小分布和最大体邻接度。

## 间接调度：哪些决定留在 GPU

GPU 根据当前 pair/manifold 数和颜色桶大小写 dispatch 参数。CPU 预先编码各阶段，但不用每次读取接触数量，等待 mapAsync 完成后才决定下一阶段工作组数。[gpu/solver:1502–1581](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1502-L1581) [shared layout:236–283](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/layout.ts#L236-L283)

三维 IA_CONTACTS 实际用 manifold count，IA_CONSTRAINTS 是 joint + manifold。dual 的一条流形任务会在内部处理多个接触点，不能将这些名字直接等同于逐点 dispatch。[3D layout:334–340](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L334-L340)

同一 command encoder 内的先后 dispatch 保留阶段依赖；workgroupBarrier/storageBarrier 只能解决工作组范围问题，不能拿来替代任意工作组之间的全局阶段顺序。原主线通过不同颜色的独立 dispatch 表达这类边界；后面的稀疏融合会改变它。

## 延伸查阅

- [three-avbd：WebGPU 刚体求解器](./three-avbd-gpu-solver.md)
