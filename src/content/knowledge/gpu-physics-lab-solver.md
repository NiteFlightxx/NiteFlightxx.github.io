---
title: GPUPhysicsLab：碰撞与约束求解流水线
excerpt: 追踪本插件宽窄相、缓存、邻接、图染色、原问题和接触对偶。
date: '2026-10-18'
category: Physics
subtopic: PhysicsImplementation
tags:
  - GPUPhysicsLab
  - AVBD
  - Unreal Engine
  - RDG
  - Compute Shader
  - 源码精读
readTime: 阅读约20分钟
kind: source
level: advanced
pageType: source-analysis
aliases: []
prerequisites:
  - gpu-physics-plugin
nextArticles:
  - gpu-physics-lab-models
related:
  - gpu-physics-plugin
sources:
  - title: Microsoft HLSL 线程索引语义
    url: >-
      https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/sv-dispatchthreadid
  - title: Microsoft HLSL 组内同步边界
    url: >-
      https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/groupmemorybarrierwithgroupsync
  - title: GPUPhysicsLab Compute Shader 注册与平台准入
    url: >-
      https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/CSDispatch/GPUPhysicsLabIntegrateBodiesCS.cpp
  - title: GPUPhysicsLab 参考版本与移植范围
    url: >-
      https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Doc/Porting/REFERENCE.lock.json
  - title: GPUPhysicsLab RDG 求解主链路
    url: >-
      https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/CSDispatch/GPUPhysicsLabSolverPasses.cpp
  - title: GPUPhysicsLab 版本发布与失败恢复
    url: >-
      https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/Simulation/GPUPhysicsLabSimulation.cpp
  - title: GPUPhysicsLab 历史验收范围
    url: >-
      https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Doc/Porting/P32_RESULTS.json
reviewStatus: review
readingOrder: 42
---

GPUPhysicsLab 的一次刚体仿真包含接触生成、并行依赖组织、局部系统累加和对偶更新。本文集中保留这些 Pass、资源与数值职责的源码证据；具体宿主入口与提交条件在架构文中可查阅。

## 宽相：两级网格、配对所有权与分层筛选

CPU PlanBroadphase 对半径使用 Wirth selection，得到 coarse/fine 网格与 large 列表；动态粗体标记决定是否需要补充固定体探测。[宽相调度:46–76](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/CSDispatch/GPUPhysicsLabBroadphasePasses.cpp#L46-L76)

GPU 随后执行：

1. 清网格计数/写入指针。
2. gridCount。
3. exclusive scan。
4. gridScatter。
5. 动态体探测相邻格。
6. 必要时 findFixedLarge 补齐跨级/大体配对。
7. 写候选数与下一阶段 indirect args。

入口：[宽相调度:15–38、84–100](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/CSDispatch/GPUPhysicsLabBroadphasePasses.cpp#L15-L100)。它不是旧内核的 LBVH。

候选还经过固定—固定剔除、双向 groups/mask、包围球、世界 AABB、面轴和禁碰撞配对筛选，避免把所有桶内对象直接送进窄相。具体见 [候选 shader:53–107](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Broadphase/Pairs/GenerateCandidatePairs.usf#L53-L107)。实现责任与参考相同，见文末源码索引。

### scan 如何进入 UE

一个工作组扫描 512 项，线程数 256；组和递归到更高层，再向下添加偏移。SequencePasses 为每层创建独立 scratch 和 pass，避免层间错误别名。[扫描调度:9–29](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/CSDispatch/GPUPhysicsLabSequencePasses.cpp#L9-L29) [扫描 shader:1–24](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Broadphase/Sort/ScanBlocks.usf#L1-L24)

前缀和把每条记录的计数转换成连续写入区间的起点。例如计数为 $[2,0,3]$ 时，exclusive scan 得到 $[0,2,2]$，总容量为 $5$。scatter 阶段据此写入互不重叠的区间；UE 宿主还需保证计数、扫描和写入使用一致的 RDG 资源版本。

## 原生窄相与接触缓存

### 保留 SAT 与多点流形

原生接触根据形状路由：

- sphere–sphere / sphere–box：解析路径。
- 涉及 Hull：真实凸多面体 SAT/裁剪。
- box / sail：OBB SAT，Sail 碰撞仍按盒。
- 含负标签曲面：交给扩展 permutation，不在原生路径重复生成。

入口：[接触历史:44–65](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Contact/GPUPhysicsLabContactHistory.ush#L44-L65)。Box 的十五轴、faceBias 和最多八点裁剪分别落在 [SAT:35–53](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Geometry/GPUPhysicsLabConvexSAT.ush#L35-L53) 与 [裁剪:6–36](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Contact/GPUPhysicsLabPolyhedronClipping.ush#L6-L36)。接触历史保存几何身份与求解状态，多点裁剪保留有效支撑区域，二者分别处理跨步连贯性和当前接触分布。

### Pair 哈希与原子语义

HashInsert 使用 InterlockedExchange 携带被交换旧值继续线性探测，对应 WGSL atomicExchange。读取 atomic u32 则用 InterlockedOr(...,0) 表达原子读，不仅是普通 UAV load。[流形入口:5–8](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Narrowphase/Manifold/UpdateManifolds.usf#L5-L8) [接触历史:19–27](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Contact/GPUPhysicsLabContactHistory.ush#L19-L27)

这是跨语言移植中非常具体的差异：类型都叫 uint，不代表原子访问语义相同。

### 匹配、粘着与两种复用

接触继承保留参考的 feature 优先、nearest 补救、stick 锚点与乘子/罚参数衰减。reuseContacts 根据参考位姿变更步号判断；reuseManifolds 则沿用整个旧集合。[接触历史:29–42、66 起](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Contact/GPUPhysicsLabContactHistory.ush#L29-L66)

两者不能混淆：

- reuseContacts 仍需要本步找到该配对。
- reuseManifolds 可以绕过整个 grid/narrowphase，但不会发现旧集合以外的新接触。
- 位姿、过滤、拓扑和资源变更必须使整体复用失效。
- 完整历史验收的 P20 问题仍单列，不因局部公式正确而消失。

## CSR 与 Jones–Plassmann 染色

CSR 把每个动态体连接的 Joint 与 Manifold 放进紧凑邻接行。Degree→Scan→Fill→Sort 的顺序保持参考；容量区间按 body capacity 分配，而 scan 只覆盖 live bodyCount+1，二者不能混用。[拓扑调度:32–93](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/CSDispatch/GPUPhysicsLabTopologyPasses.cpp#L32-L93)

JP 染色继续采用 compact、mark、AB/BA 轮次、稳定颜色桶与 GPU 间接派发。[染色调度:33–65](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/CSDispatch/GPUPhysicsLabColoringPasses.cpp#L33-L65)

图顶点是动态刚体，边来自两动态端点约束；共同接触固定地板不会强迫所有箱子异色。这不是显式连通分量/睡眠岛系统。

### 染色冲突并不会自动变安全 Jacobi

shader 在待处理状态上增加 clashes；adapt 之后可以增加轮数或颜色容量。冲突尚未解决时，同色相邻体的就地读写前提不成立，不能把这种状态命名为“安全并行回退”。[染色 shader:149–165](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Solver/Coloring/BuildColors.usf#L149-L165) [自适应:7–22](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/Simulation/GPUPhysicsLabAdaptation.h#L7-L22)

这是物理正确性约束，不只是性能指标。零 clashes 也是必要诊断项之一，而非整个引擎正确的充分条件。

## 原问题：保留每刚体六维局部系统

每体更新平移和小角度旋转：

$$
\Delta\mathbf q_i=
\begin{bmatrix}\Delta\mathbf x_i\\\Delta\boldsymbol\theta_i\end{bmatrix},
\qquad
\mathbf H_i\Delta\mathbf q_i=\mathbf g_i
$$

惯性项加上本体 CSR 约束行；单行按下式累加：

$$
\mathbf H_i\mathrel{+}=k\mathbf J\mathbf J^\mathsf T,
\qquad
\mathbf g_i\mathrel{+}=\mathbf J(kC+\lambda)
$$

Acc 保存线、角、交叉块和右端，不建立全场景大矩阵。[局部块:9–24](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Geometry/GPUPhysicsLabRigidBlock.ush#L9-L24) [Primal:29–110](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Solver/Primal/PrimalSolve.usf#L29-L110)

### 多 lane 并行的是邻接项

1/2/4/8 lane 按颜色桶大小选择，分摊每体 CSR 项；一个流形内部遍历多个点，之后共享内存归约，由 lane 0 解方程和写位姿。[Primal:21–110](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Solver/Primal/PrimalSolve.usf#L21-L110)

默认打包阈值仍是 $2^{31}$、$2^{15}$、$2^{12}$，不是所有常见规模下一体一线程。[Step 默认:90–100](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/GPUData/GPUPhysicsLabStepData.h#L90-L100)

### LDLᵀ 与四元数

六维 LDLᵀ 手工展开，第二至第六 pivot 下限为：

$$
\begin{aligned}
D_k&\leftarrow\max(D_k,10^{-5}H_{kk}),\\
&\qquad k=2,\ldots,6.
\end{aligned}
$$

随后位置减去线性解，旋转用负角增量 qadd 更新。没有选主元/线搜索的新算法。[局部块:32–88](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Geometry/GPUPhysicsLabRigidBlock.ush#L32-L88)

qadd 是小角度一阶积分后归一化，qsub 是 $2\operatorname{vec}(ab^{-1})$，不是精确 log/exp。[数学边界:27–37](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/Math/GPUPhysicsLabQuaternionMath.h#L27-L37)

### 初值不等于惯性目标

默认无额外动力属性时：

$$
\mathbf y=\mathbf x_n+h\mathbf v_n+h^2\mathbf g
$$

没有 $1/2$。startAtRest 仅让慢体从步初位姿开始迭代，目标仍包含重力；它不是睡眠或清零速度。[刚体积分:47–81](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Simulation/Integration/IntegrateBodies.usf#L47-L81)

## 接触行与对偶：真正共享的求解数学

### 接触误差不是每轮重新算几何穿透

接触行沿参考 Taylor 形式：

$$
\begin{aligned}
C^*={}&(1-\alpha)C_0\\
&+\mathbf l\cdot(\Delta\mathbf x_A-\Delta\mathbf x_B)\\
&+(\mathbf r_A\times\mathbf l)\cdot\Delta\boldsymbol\theta_A\\
&+(\mathbf r_B\times(-\mathbf l))\cdot\Delta\boldsymbol\theta_B.
\end{aligned}
$$

球与扩展曲面特征域使用 initial rotation 的力臂，Box/Hull 保持当前旋转规则。这样避免滚动旋转在法向线性化中制造虚假分离。[约束数学:91–135](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Solver/GPUPhysicsLabRigidConstraint.ush#L91-L135)

### 法向与摩擦

$$
\begin{aligned}
\mathbf F&=\mathbf k\odot\mathbf C^*+\boldsymbol\lambda,\\
F_n&\leftarrow\min(F_n,0),\\
\|\mathbf F_t\|&\le\mu|F_n|.
\end{aligned}
$$

负法向数值表示本实现约定下的承载分支，不是吸力。摩擦是二维向量整体圆锥约束，不是两条轴分别裁成方框。[约束数学:108–126](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Solver/GPUPhysicsLabRigidConstraint.ush#L108-L126)

Primal 和 Dual 共用 EvaluateBodyContact，保证单体扩展的摩擦与恢复项在两个阶段使用同一评价函数。[Primal:84–87](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Solver/Primal/PrimalSolve.usf#L84-L87) [Dual:15–28](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Solver/Dual/DualUpdate.usf#L15-L28)

### 暖启动、罚参数与材料刚度

跨步乘子乘 $\alpha\gamma$，罚参数乘 $\gamma$ 后夹在数值范围与材料刚度内。硬关节乘子累积，有限刚度与弹簧有自己的分支；不能用一个硬约束公式覆盖全部类型。[关节暖启动:16–77](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Solver/GPUPhysicsLabWarmStart.ush#L16-L77)

接触法向实际承载时才增加对应罚参数，切向未超过摩擦边界时才继续加强。massPenalty 从较轻动态质量除以 $h^2$ 给出法向初值下限。[约束数学:137–171](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Solver/GPUPhysicsLabRigidConstraint.ush#L137-L171)

### 塑性、断裂与事件时机

yield 使角向力受限并迁移 rest，breakBend 比较初始 restStart 与当前 rest 的净偏转，fracture 将刚度/乘子归零。它不是累计疲劳或裂纹扩展。[关节暖启动:29–76](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Solver/GPUPhysicsLabWarmStart.ush#L29-L76)

GPU 失效约束后，JavaScript/C++ 层回调尚未到达是正常异步现象。不能把“没有收到回调”直接判为“GPU 仍在施加这条关节”。

## 延伸查阅

- [GPUPhysicsLab：UE GPU 物理架构](./gpu-physics-plugin.md)
