---
title: three-avbd：WebGPU 刚体求解器
excerpt: 追踪 WebGPU 物理步的状态、资源、阶段调度和提交，以及真实版本的容量和验证边界。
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
readTime: 阅读约43分钟
kind: source
level: advanced
pageType: source-analysis
aliases:
  - GpuSolver3D
  - three-avbd GPU
  - WebGPU AVBD
  - three-avbd GPU 求解器详解 — 从碰撞、图染色到 AVBD 原对偶迭代与 WebGPU 优化
  - three-avbd：WebGPU 刚体求解流水线
prerequisites:
  - vbd-avbd-math
  - avbd-demo3d-implementation
  - iterative-linear-solvers
nextArticles:
  - three-avbd-collision-graph
  - three-avbd-primal-dual
  - gpu-physics-plugin
related:
  - collision-detection-gjk-epa-sat
  - jacobian-matrix
  - numerical-integration-methods
  - gpu-physics-plugin
  - three-avbd-collision-graph
  - three-avbd-primal-dual
topics:
  - id: ue-chaos-physics
    stage: parallel
    role: source
    order: 35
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
featured: false
reviewStatus: review
readingOrder: 38
---

three-avbd 将碰撞、邻接、局部求解与结果提交组织为一个 WebGPU 时间步。本篇集中说明参考版本、数据布局、阶段职责、资源生命周期与验证，碰撞和图构建、局部原对偶迭代分别进入深入参考。

## 范围与核心机制：它究竟在 GPU 上求什么

three-avbd 的公开 World 三维运行时，是一个以 WebGPU 为计算后端、以 AVBD 为约束求解框架的刚体系统。它不是“把 CPU 的物体循环搬到 shader”那么简单：碰撞、邻接关系、染色、颜色桶、原对偶迭代和速度更新都形成了 GPU 流水线；Three.js 再直接读取同一份刚体状态绘制。CPU 仍负责创建资产、配置、上传变更、编码命令以及异步回读。[World:578–611、838–874](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L578-L874) [GPU step:1450–1613](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1450-L1613) [BodyMesh:79–135](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/mesh.ts#L79-L135)

理解这个实现，先记住八个事实。

1. **求解块是单个刚体的六个自由度。** 每次局部求一个 $6\times6$ 系统，而不是组装并求解全场景大矩阵。[wgsl-solve:383–501](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L383-L501)
2. **并行的是同色刚体，不是所有刚体无条件并行。** 不同颜色依次调度，后面的颜色可以读到前面颜色的新位姿。[GPU step:1568–1581](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1568-L1581)
3. **每个物理步先碰撞，再做惯性预测。** 接触不在每轮 AVBD 迭代中重新检测，迭代依靠已有接触的局部约束近似。[GPU step:1514–1581](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1514-L1581)
4. **宽相不是 LBVH，凸体窄相也不是 GJK/EPA。** 当前主线是两级空间哈希、球/AABB/面轴筛选、盒体 SAT 与多点流形；凸包走凸多面体 SAT。[wgsl-collision:78–315、646–672](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L78-L672) [wgsl-hull:138–186、318–340](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-hull.ts#L138-L340)
5. **AVBD 原变量与对偶变量交替更新。** 一轮包含所有颜色的位姿更新，再统一更新关节和接触的乘子、罚参数；没有等原问题完全收敛才更新对偶。[GPU step:1568–1581](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1568-L1581)
6. **静止初值不等于睡眠。** 慢速刚体仍有惯性目标、仍参与约束与速度重建，不能把 startAtRest 当作 native sleeping islands。[wgsl-solve:269–310](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L269-L310)
7. **公开 World 没有透明 CPU 回退。** 仓库有 CPU reference 作为对照，但 World.create 的 WebGL 路径会报错，不会自动改用 CPU 解算。[World:591–611](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L591-L611)
8. **某些优化不能默认打开。** 整体流形复用需要调用方明确请求；稀疏颜色融合默认关闭，仓库记录了真实破坏场景的长期回放分歧。[GPU solver:491、1450–1472](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L491-L1472) [FINDINGS:1492–1500](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md#L1492-L1500)

### 版本、证据与文章边界

本文基于本地 E:\UnrealProjects\three-avbd，固定提交为：

~~~text
2bb1a318e9aad03640b4bce5b5d222484f0925f7
~~~

正文引用的源码行号属于这个版本，不能直接套到以后版本。文件路径均相对于该仓库，文末列出完整索引。

范围聚焦三维公开 World 与 GpuSolver3D，包含它们实际复用的二维基础设施；不是对仓库所有二维实验求解器逐一展开。

- **源码事实**：可以从当前 TypeScript/WGSL 的控制流、布局和公式直接确认。
- **工程判断**：对代码行为、风险和适用场景的解释，不等于项目作者承诺。
- **历史测量**：来自仓库 FINDINGS，不是本文环境重新跑出的结果。
- **需要验证**：目标硬件性能、长时间稳定性、特定业务场景效果。

本文没有运行新的 WebGPU 物理测试，也不宣称跨设备确定性、生产级 CCD 或通用物理引擎完整性已经得到验证。

本节使用三个概念：惯性预测是本步的无约束目标；局部块更新固定其他刚体，求当前刚体的六维修正；对偶更新保存约束的作用状态。下面在真实执行顺序中逐项说明它们如何产生和消费数据。

## 先分清四个层次

### CPU reference：用于对照，不是公开运行时后备

src/avbd3d/ref 中保留 CPU 求解实现与默认参数。它帮助比较公式、逐步状态和不同执行顺序，但 CPU 顺序求解与 GPU 染色求解不能简单视为逐浮点指令完全一致。当前 GPU 构造函数从 reference 导入基础默认值。[ref/solver:29–54](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/ref/solver.ts#L29-L54) [gpu/solver:589–598](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L589-L598)

### World：应用和 GPU 之间的事务入口

World 管理固定步进、对象句柄、增删改批处理、力与冲量、运动学移动、查询以及回读。它决定“这一物理步应当看到哪些输入”，不在 JavaScript 中遍历接触来求解。[World:838–1042](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L838-L1042)

### GpuSolver3D：资源与命令图

solver.ts 分配 storage/uniform/indirect buffer，建立计算管线与 bind group，按依赖顺序编码 kernel，并维护容量、双缓冲和异步诊断。真正逐刚体/逐接触的计算在 WGSL 中。[gpu/solver:601–835、1450–1613](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L601-L1613)

三维代码复用了 src/avbd2d/gpu 中的 scan、topology、indirect args 模板。看到二维目录名，不代表三维没有使用这些算法。[gpu/solver:687–739](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L687-L739) [3D layout:291–340](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L291-L340)

### BodyMesh：消费 GPU 状态

BodyMesh 的实例变换直接读取刚体 buffer 中的位置、旋转、尺寸与形状。渲染不必先将全部位姿读回 CPU，再写到每个 Object3D。[mesh:1–5、79–135](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/mesh.ts#L1-L135)

这是**物理状态到实例绘制的零位姿回读**，不是“整个应用从不上传/回读数据”：参数上传、查询、事件和容量统计仍有 CPU/GPU 交换。

## 一次完整物理步的真实执行顺序

默认路径可以压缩成下面的命令链；括号里的扫描不是 CPU 操作。

~~~text
World.update(realDt)
  └─ 固定步循环 → World.step()
      ├─ flush：增删改、过滤、关节
      ├─ push：GPU 施加力与冲量
      └─ GpuSolver3D.step()
          ├─ 上传本步参数 / 清计数与工作区
          ├─ Collision
          │   beginFrame → updateRefs → argsPrev → hashInsert
          │   → gridCount → scan → gridScatter
          │   → findPairs → [findFixedLarge]
          │   → argsPairs → narrowphase → argsContacts
          ├─ Adjacency
          │   degree → scan → fill → sortAdjacency
          ├─ Colouring
          │   compact → mark → 多轮 AB/BA 染色
          │   → count → scan → starts → args → scatter
          ├─ Solve
          │   warmStartJoints → warmStartBodies
          │   → 重复 iterations 次：
          │       primal(color 0), primal(color 1), ...
          │       → dual(joints + manifolds)
          │   → updateVelocities
          └─ submit / 翻转接触缓冲 / 按需异步计时
~~~

执行位置：[World:855–874](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L855-L874) [gpu/solver:1450–1613](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1450-L1613)。

三个容易讲反的地方：

- **碰撞先于本步预测。** 新的碰撞几何使用进入本步时的位姿，不是先把所有物体移动到目标位置后再检测。
- **一次物理步只建一次邻接与染色。** 对偶循环中不会重新构建图。
- **一个颜色一次 primal dispatch。** 不是每轮仅一次“所有刚体”dispatch；颜色数直接进入调度成本。

这些决定了该实现是离散碰撞、固定接触集合的迭代求解器。增加 iterations 能更好解当前集合，却不能找回本步根本没有发现的高速碰撞。

## 数据布局：算得快之前，先决定读写什么

### 刚体是紧凑记录，不是纯 SoA

Body 有十个 vec4，共 40 个 32 位字，即 160 字节：

- pos / rot：当前位置、旋转；pos.w 存摩擦系数。
- initialPos / initialRot：物理步开始位姿。
- size：尺寸，w 为质量；质量零用于固定体。
- moment：三个主惯量，w 为包围半径。
- inertialPos / inertialRot：惯性目标；inertialPos.w 还编码参考位姿变化的步号。
- vel / angVel：速度；vel.w 记上一物理步沿 up 的速度，angVel.w 编码形状。

接触需要的当前/初始位姿集中在记录前 64 字节。此布局更接近按访问模式组织的 AoS，而不是每个属性独立大数组的纯 SoA。[layout:8–25、168–180](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L8-L180)

### 把“一对物体”与“该对的多个点”拆开

Pair 候选是两个索引，8 字节。Manifold 是 32 字节，保存两体、首点、点数、生成步号、法向与摩擦。Contact 是 64 字节，保存局部锚点、特征键、初始误差、三个罚参数和三个乘子。[layout:82–101、195–218](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L82-L218) [gpu/solver:767–800](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L767-L800)

求一个流形时，可以只加载一次 partner 与接触基，然后遍历多个点；不必每个点都重复存同一法向与两体编号。与此同时，单点接触很多的场景并不一定获得与多点堆叠相同的收益。[wgsl-solve:383–445](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L383-L445) [FINDINGS:660–688、849–910](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md#L660-L910)

### 关节与接触历史

每个 Joint/Spring 记录 160 字节，另有 16 字节信息；记录中包括初始误差、乘子、罚参数、锚点、当前 rest 与初始 restStart。Manifold/Contact 使用双缓冲，以读取上步历史、生成本步结果。[layout:27–101](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L27-L101) [gpu/solver:742–800](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L742-L800)

若各 $N$ 表示分配容量而非活跃数量，主要记录显存可粗估为：

$$
M_{\mathrm{records}}\approx160N_b+176N_j+8N_p+64N_m+128N_c
$$

其中流形与接触系数包含双缓冲；尚未包含 CSR、网格、颜色、凸包、参数、扫描 scratch、回读 staging 和渲染资源。用活跃接触数估算实际分配显存，会漏掉预留容量。

## 初始化：GPU 执行前，CPU 仍承担哪些工作

### 设备与资源能力

World 可从渲染器取得同一个 GPUDevice，也支持 headless device。凸包管线要求每 shader stage 至少支持九个 storage buffer；timestamp-query 只有设备支持才启用。[World:591–611](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L591-L611) [gpu/solver:616–627](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L616-L627)

因此不能把“浏览器支持 WebGPU”直接等同于“所有可选形状与诊断功能都可用”。

### 凸包预处理

hull.ts 在 CPU 上建立凸包，计算质量属性、质心和主惯性轴。输入可以超过 32 个点，但最终凸包顶点超过 32 时，会用分散采样选择顶点再建简化凸包；不是简单截断输入数组。它不是任意复杂凹三角网格的精确碰撞表示。[hull:44–190、195–387](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/hull.ts#L44-L387)

**工程取舍**：CPU 初始化成本换取运行时更小且规则的几何数据。凸化会填平源模型的孔洞、凹槽；超过上限后再采样简化，也可能相对完整凸包略微内缩。这两种几何变化都不是增加迭代能修复的问题。

### Morton 排序与预估容量

构造时默认按 Morton 编码重排初始物体，使空间相近对象更可能拥有相近内存索引。这里没有建立 radix tree，也没有每步维护 BVH。后续添加对象不意味着进行实时全局 Morton 重排。[gpu/solver:410–431、634–638、1158–1176](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L410-L1176)

CPU 还估计候选对、接触和图度数来选择初始容量。最低 pair 为 4096、contact 为 8192、manifold 为 4096，并结合 body capacity 与估计 touching 数放大；这只是初始化估计，不是复杂场景永不溢出的证明。[gpu/solver:288–408、648–676](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L288-L676)

## 应用输入与固定步进

### 固定步与掉帧策略

World 默认时间步 $h=1/60$ 秒、十次求解迭代、重力向量为 $[0,-9.81,0]$。单次 update 最多追赶四个物理步，超出后限制欠账，避免无限追帧拖垮下一帧。[World:525、578–588、838–852](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L525-L852)

这意味着：

- 固定步不等于渲染帧率固定。
- 长卡顿后不保证把全部真实时间完整补算。
- substeps 是时间细分，iterations 是同一时间步的约束精化，两者不能互换。

低层 GpuSolver3D 从 reference 得到的重力标量默认是 $-10$；公开 World 会配置自己的重力。比较两个入口时必须先统一参数。[ref/solver:29–54](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/ref/solver.ts#L29-L54) [gpu/solver:589–598](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L589-L598)

### flush：先形成一致输入快照

新增体、改写体、过滤和关节变更先经 World.flush 批量同步。射线/状态缓存与句柄版本也需要与增删保持一致，不能在一半更新时将另一半旧数据作为完整世界读取。[World:926–1000、1096–1152](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L926-L1152)

### 力、冲量与运动学

持续力先乘以时间步形成冲量，一次性冲量使用后清除；pusher 在 GPU 上更新速度：

$$
\Delta\mathbf v=\frac{\mathbf J}{m}
$$

角向更新把力矩冲量变换到当前主惯性轴系、除以主惯量，再变换回来。CPU 合并每个体的 pushes，GPU 线程独占更新该体，避免多个施力线程争写同一速度。[World:907–923](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L907-L923) [push:1–41、79–120](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/push.ts#L1-L120)

运动学 moveTo 通过对应速度表达移动。带排队运动学移动的 World.step 不直接复用用户的整体流形选项；固定体移动时旧接触不能无条件当成当前几何。[World:855–865、1008–1042](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L855-L1042)

## 开始新步：计数器、参考位姿与双缓冲

beginFrame 保存上一步需要的计数并清理本步计数。前一帧流形被放入配对哈希表，本帧窄相从另一份缓冲读历史、向当前输出写新结果。step 提交后翻转 parity。[wgsl-collision:65–76、336–370](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L65-L370) [gpu/solver:1478–1531、1590–1592](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1478-L1592)

updateRefs 将当前位置/旋转与参考位姿比较；超过 $0.002$ 米或 $0.002$ 弧度阈值，就记录该体最后变化的步号。旧流形生成时间是否晚于两体最近移动时间，是接触复用的关键判断。[layout:124–129](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L124-L129) [wgsl-collision:14–47、696–707](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L14-L707)

这里存在三种不同状态：

1. 仍有历史记录，可用于匹配与热启动。
2. 两体几何足够没变化，可直接复用该对接触点。
3. 调用方明确允许复用整个流形集合，可绕过本步宽相/窄相。

第一种不等于第二种，第二种也不等于第三种。

## 碰撞、接触缓存与并行依赖

宽相产生候选对，窄相生成或复用接触。扫描与 CSR 组织邻接，图染色和间接调度确定局部求解的并行依赖。

本节完整内容已整理到[three-avbd：碰撞、缓存与并行图构建](./three-avbd-collision-graph.md#宽相两级空间哈希而不是全对测试)。

## 局部块与原对偶迭代

求解阶段先准备惯性目标和初值，再按颜色执行局部六维系统更新。原变量 sweep 与对偶更新交替处理接触与约束状态。

本节完整内容已整理到[three-avbd：局部系统与原对偶迭代](./three-avbd-primal-dual.md#求解前准备惯性目标与初值是两件事)。

## 速度重建、提交与资源生命周期

所有原对偶迭代结束后，以位置差重建线速度，以 qsub 重建角速度：

$$
\mathbf v_{n+1}=\frac{\mathbf x_{n+1}-\mathbf x_n}{h},
\qquad
\boldsymbol\omega_{n+1}=
\frac{\operatorname{qsub}(q_{n+1},q_n)}{h}
$$

这是一步后向差分式重建。vel.w 保留用于下一步自适应预测的沿 up 历史速度。[wgsl-solve:613–624](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L613-L624)

随后 queue.submit，翻转接触输出缓冲；若请求且支持 timestamp-query，则异步 map 计时结果。submit 返回不代表 GPU 已完成，不能立即把 CPU snapshot 当作当前 GPU 状态。[gpu/solver:1590–1613](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1590-L1613)

destroy 还需要处理未完成的 timing map，源码对忙碌计时资源延迟释放。GPU 资源生命周期不只是“对象不用了就立即 destroy 所有 buffer”。[gpu/solver:1728–1764](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1728-L1764) [FINDINGS:287–302](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md#L287-L302)

## 解算器之外：渲染、读回、射线和碰撞事件

### 按需回读，不是每帧全量同步

BodyMesh 直接消费 GPU buffer。应用需要 CPU 状态时，World.readBodies 会将目标索引排序、去重并合并连续 copy；每个完整体仍按 160 字节记录读取。stateOf 返回 CPU 侧最近 snapshot，调用它本身不会自动完成一次 GPU 同步。[mesh:79–135](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/mesh.ts#L79-L135) [World:1172–1208](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L1172-L1208)

### 射线查询没有复用 LBVH

当前 raycast 在 GPU 上对 ray×body 测试，使用非负浮点位模式的 atomicMin 选择最近距离，再确定命中物体并生成结果。它有 ignore 列表和最大射线数限制，但不是沿 BVH 遍历。[raycast:1–12、110–137、178 起](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/raycast.ts#L1-L178)

**工程判断**：少量拾取射线可以接受；大量传感器、激光雷达或高密度查询的成本必须单独测量。物理宽相快，不代表公开 raycast 自动具有相同空间加速。

### 接触事件是旁路观察

contact watcher 用配对哈希比较 begin/end，结合接触法向力乘时间步给出冲量估计，再异步回读有限容量事件。它不是每个点、每轮迭代都调用 JavaScript。[contacts:85–118、175–232](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/contacts.ts#L85-L232)

不要把这些估计量解释成完整高频测量传感器。事件容量、回读延迟与 watch 频率都是应用可观察性的一部分。

## 优化手段按瓶颈分类

### 减少无效碰撞工作

两级网格、large 旁路、dynamic-only probe、过滤级联与仍静止配对的接触复用，分别减少候选数量、过大格子影响、重复探测和窄相重算。[wgsl-collision:117–315、696–744](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L117-L744)

它们的收益取决于场景。如果大部分体高速运动、接触集合频繁变化，静止接触缓存的命中率自然下降。

### 减少内存流量

- Morton 初始排序改善索引局部性。
- Manifold/Contact 拆分，避免重复加载 pair 元数据。
- 字段级读写，避免复制完整 Body/Joint。
- BodyMesh 直读位姿，避免 CPU 中转。

位置：[gpu/solver:634–638](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L634-L638) [layout:82–101](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L82-L101) [wgsl-solve:219–236、269–310、383–445](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L219-L445) [mesh:79–135](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/mesh.ts#L79-L135)。

**取舍**：更小的记录不等于更快。若压缩需要更多解包、额外寻址或更长寄存器存活期，吞吐可能下降；应同时观察带宽与寄存器压力。

### 减少调度与同步成本

间接 dispatch 将活跃任务数保留在 GPU；多个阶段通常编码到同一 compute pass；按需 splitPasses/计时才分阶段 pass；每色常量按 alpha 变化和容量增长更新，而非每次无条件重写。[gpu/solver:1428–1500、1502–1581](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1428-L1581)

一次 compute pass 里可以有很多 dispatch。**减少 pass 数、减少 dispatch 数、减少 CPU/GPU 往返是三种优化，不能混成一个指标。**

### 减少串行长尾

多 lane 每体分担 CSR 累加，稳定颜色桶降低次序噪声和散乱分配。与此同时，颜色太多会增加串行阶段，小桶太碎会让 GPU 吃不满。[topology:262–323](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/wgsl-topology.ts#L262-L323) [wgsl-solve:347–445](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L347-L445)

### 改善有限预算下的数值表现

startAtRest、massPenalty、faceBias、持久化 stick 锚点与 pivot floor，分别面向初值、质量尺度、接触表示、静摩擦历史和 f32 分解稳定性。

这些不全是“减少毫秒”的优化；部分是在相同迭代预算下减少可见错误，甚至可能增加单步成本。评价时应报告**同等质量下耗时**与**同等预算下误差**两个维度。

## 四类容易混淆的复用，以及不能推荐的优化

### 热启动：继承力学历史

仍然重新检测碰撞，但将匹配接触的乘子、罚参数和部分锚点带到下一步。它解决的是重新从零建立承载和摩擦的问题。

### reuseContacts：默认开启的局部几何复用

正常宽相仍建立配对；只有配对与两体变化步号满足条件时，才绕过该对接触点重建。缓存的 $C_0$、乘子、罚参数仍要刷新。[wgsl-collision:696–744](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L696-L744)

它不是“全场景一静止就跳过全部碰撞”。

### reuseManifolds：显式请求的整体集合复用

只有 options.reuseManifolds 为真、manifoldsValid 有效且入口存在，才绕过 grid 与 narrowphase，沿用旧流形集合。添加、改写、过滤与约束变更会使有效性失效。[gpu/solver:1335–1376、1450–1452、1519–1531](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1335-L1531)

**风险**：旧集合外的新碰撞不会凭空出现。源码有效标记只是一部分保护，不是对任意运动和调用时机的 CCD 证明。仓库将它保持为 opt-in。[FINDINGS:28–66](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md#L28-L66)

### fuseSparseColors：默认关闭的实验路径

它试图让尾部稀疏颜色在单工作组内串行处理，用 storageBarrier 衔接，减少许多很小的 dispatch。主机仅在活跃体数和尾部体数受限时选择这条路径。[gpu/solver:1458–1472](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1458-L1472) [wgsl-solve:333–345](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L333-L345)

但是固定版本最新记录明确指出：真实 destruction 回放在第 816 帧出现分歧，当时 clashes 为零；关闭融合后，前 900 帧重新一致，根因未解。[FINDINGS:1492–1500](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md#L1492-L1500)

因此本文的结论是：**保留默认关闭；不能用前面合成场景的速度收益推导其安全性。** 零染色冲突不能排除其他执行/缓存/数值问题。

### 实验失败同样有价值

仓库记录过保留静止 pair 的宽相尝试、dual/primal 融合、相对 offset 缓存，以及将所有迭代放单工作组等路线；有的回退、有的更慢。f16 也不是当前已经完成的默认优化。[FINDINGS:508–536、559–608、743–813](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md#L508-L813)

工程判断：更多融合、更少字节、更多共享内存不自动等于更快；必须在真实负载、完整稳定性和正确生命周期下比较。

## 参数：区分公开配置与编译期常量

### 时间与迭代预算

- **dt**：World 默认 $1/60$ 秒。影响碰撞间隔、惯性刚度 $m/h^2$、质量相关罚参数与速度差分。变 dt 是改变离散问题，不是单纯调速度。
- **iterations**：默认 10。增加时主要提高已有约束集合的求解充分程度，同时线性增加多色 primal + dual 工作。
- **maxSubsteps**：World 默认 4。限制单次 update 追帧预算，不是“一帧始终固定做四次”。

默认来源：[World:525、578–588、838–852](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L525-L852)。

### AVBD 跨步参数

- **alpha=0.99**：同时影响误差中的 $(1-\alpha)C_0$ 与热启动乘子衰减，不能简单命名为“混合系数”。
- **gamma=0.999**：跨步衰减罚参数，并与 alpha 一起衰减乘子；过快遗忘会损害已建立的承载。
- **betaLin=10000、betaAng=100**：按违反量增长罚参数的系数。两类量纲和力臂不同，不能以同一倍率盲调。

这是三维 reference 的默认值，经 GPU 构造导入；不要混入二维的 alpha 默认。[ref/solver:29–54](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/ref/solver.ts#L29-L54) [gpu/solver:589–598](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L589-L598) [wgsl-solve:219–236、506–601](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L219-L601)

**建议**：先固定 dt、资产尺寸、质量和连接方式，再调这些参数；否则看到的改变可能源于尺度，而非某个系数本身。

### 默认布尔策略

matchNearest、faceBias、reuseContacts、startAtRest、massPenalty 均默认为 true；windSpeed=0、windAngle=0、windGust=0.4、windPressure=0.72。方向须区分入口：gpuParams3D() 返回 Y-up；低层 GpuSolver3D 为 reference 场景构造时设为 Z-up；公开 World 随后重置参数，并从重力向量设置方向。不能在复现时混用这三层默认值。[gpu/solver:165–239、589–598](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L165-L598) [World:578–588](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L578-L588)

禁用某个策略适合做隔离对比，不代表一定获得“更纯物理”。例如取消 faceBias 可能增加接触拓扑抖动，取消 startAtRest 可能使低迭代堆叠更差。

### 几何与数值常量

当前 shader 常量包括：

- COLLISION_MARGIN=0.01：初始接触误差中的偏置，不是 swept 碰撞。
- REUSE_LIN_TOL=0.002、REUSE_ANG_TOL=0.002：参考位姿变化门槛。
- NEAREST_FRACTION=0.05：最近点补配对门槛。
- REST_SPEED=0.1：初值策略速度门槛。
- PENALTY_MIN=1、PENALTY_MAX=$10^{10}$。
- PIVOT_FLOOR=$10^{-5}$。
- STICK_THRESH=$10^{-5}$。

位置：[layout:112–147](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L112-L147)。这些不是都已经暴露为 WorldOptions 滑块；修改编译期常量需要重新构造对应 shader/pipeline。

GPU 不保存 JavaScript Infinity：BIG=$3\times10^{38}$ 表示无界刚度，HARD=$10^{30}$ 用于硬行分类。这是有限哨兵与分支约定，不是把 $10^{38}$ 当实际罚参数无限增大。[shared layout:1–9、76–100](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/layout.ts#L1-L100)

### 图、容量与协作参数

初始 colorRounds=16；最大颜色表示为 64；capacity 是预留内存，不是场景目标数量；primalLanes 是按颜色桶大小选择线程协作方式的阈值。fuseSparseColors 与 reuseManifolds 不属于默认安全提速按钮。[gpu/solver:481–494、594、648–676](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L481-L676)

调参顺序建议：先消除 overflow/clashes，再比较迭代预算与接触质量，最后才调 lane 和颜色容量。用更少颜色掩盖冲突不能算优化成功。

## 自适应、溢出与确定性的真实边界

### 异步诊断不是同步安全网

World 默认每十步发起一次 adapt；求解器读取计数、clashes、颜色和接触容量压力，再决定下一阶段资源规模。[World:195、855–874](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L195-L874) [gpu/solver:1680–1725](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1680-L1725)

当前策略包括：

- 冲突时增加染色轮次，上限 32。
- 颜色容量不足时增长；连续安静后可以收缩，轮次最低 4。
- 容量使用超过约 80% 时增长，目标结合需求两倍及至少原容量 1.25 倍。
- pair/contact/manifold overflow 分别用位 1/2/4 报告。
- 资源上限仍受设备 maxStorageBufferBindingSize 约束。

**容量溢出的那一步不能自动称为完整正确。** 候选或接触被截断的影响可能已经进入当前解；稍后扩容只避免未来继续截断，不是回滚重算该步。

### 扩容要保留两份历史

allocateContacts 分配新缓冲时复制两份 contact/manifold 历史，保留相关计数并重建 bindings，同时使整体流形缓存失效。只复制当前可见一份会破坏下一步跨帧匹配。[gpu/solver:767–800](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L767-L800)

CSR 与扫描资源也需跟随容量调整；buffer handle 变化后，旧 bind group 不会自动指向新对象。[gpu/solver:803–835](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L803-L835)

### 可复现条件

稳定邻接、稳定颜色桶有助于同设备重复运行，但：

- overflow 会截断集合。
- 异步 adapt 触发时间影响容量与颜色预算。
- 初始排序、seed、参数与新增对象时机影响索引/执行顺序。
- GPU/驱动的浮点实现可能不同。
- 已知实验性融合路径存在长回放分歧。

仓库建议确定性测试中预分配足够容量、避免 overflow、约束 async adapt；它没有由此证明跨浏览器、跨 GPU 的位级确定性。[FINDINGS:345–371、1492–1500](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md#L345-L1500)

对于联网锁步，不能把“同机固定 seed 测试通过”直接当作架构承诺。若业务需要权威状态、重演或回滚，应另建误差容忍和状态校正验证。

## 性能模型：先归因，再谈优化百分比

单步成本可粗略拆为：

$$
T_{\mathrm{step}}\approx
T_{\mathrm{collision}}+
T_{\mathrm{adjacency}}+
T_{\mathrm{coloring}}+
I\left(\sum_{c=0}^{C-1}T_{\mathrm{primal},c}
+T_{\mathrm{dual}}\right)+
T_{\mathrm{velocity}}
$$

$I$ 为 iterations，$C$ 为颜色桶数量。这个模型解释了为什么只比较 body count 不够：

- 同数量稀疏球体与密集盒堆，候选和点数不同。
- 同数量刚体，链、网、全局高连接结构的 degree 与色数不同。
- 大量固定体影响宽相，却不一定同等增加 primal。
- 高度不均衡的颜色桶会造成串行长尾。
- 回读和渲染的开销可能在 solver timestamp 之外。

### 现有计时能力

timestamp-query 将 collision、adjacency、colouring、solve 分阶段计时，异步回调。它不是默认每个 kernel 都有独立细粒度计时；也不是用 CPU 编码耗时替代 GPU 执行时间。[gpu/solver:620–627、1488–1500、1586–1613](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L620-L1613) [shared PHASES:288–293](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/layout.ts#L288-L293)

对端到端页面还应分别记录：

1. CPU World 输入整理与命令编码。
2. GPU 解算四阶段。
3. 渲染及其阴影/后处理。
4. 射线、事件、状态回读。
5. 初始化、扩容与 shader 编译尖峰。

### 历史测量如何引用

FINDINGS 中有 M4 Max 的多 lane 历史结果，例如约 11 万体 ring 在四次迭代下约 10.4ms，以及其他大规模 joints 场景。这些数值只能作为该记录的硬件、场景与配置下的实验，不是本机新测，也不是任意浏览器的性能保证。[FINDINGS:610–641](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md#L610-L641)

不同章节的优化百分比不能直接累加：基线可能已变，瓶颈也会迁移。对照实验需固定提交、硬件、浏览器、seed、场景、dt、iterations、接触上限和渲染配置。

### 场景名字不等于物理模型相同

bench-scenes 的 jointedDrop 是关节刚体 stand-in；ragdollCloth 使用薄刚体和球铰构网，不是与论文相同的逐粒子连续布料模型。因此不能拿这些场景直接做跨引擎“同等布料”速度结论。[bench-scenes:131–137、320–342](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/bench-scenes.ts#L131-L342)

## 怎样验证这条流水线

以下是针对本实现的验证建议，不是本文已执行的 GPU 测试结果。

### 第一层：记录与局部公式

验证 Body/Joint/Manifold/Contact 步长、字节偏移和 shader struct 一致；检查形状标记、点数/步号打包、有限刚度哨兵没有混淆。然后分别测试局部 Jacobian、六维求解、球体力臂和硬/软关节分支。

### 第二层：碰撞与缓存

用静态配置验证 face/edge/sphere/hull 接触，比较生成点、feature 与法向。然后让物体跨越参考位姿门槛，确认缓存失效；测试 stick 锚点保留、球体滚动不保留旧锚点以及新增接触进入集合。

### 第三层：拓扑与并发前提

检查 CSR degree/fill 一致、邻接排序稳定、所有有效图边端点颜色不同。构造高 degree 和不足颜色轮次的场景，确认 clashes 能被观测，而不是看着没崩就通过。

### 第四层：多步物理与回放

测试静止堆叠、质量比、运动学平台、滚动球、摩擦斜面、关节链、屈服/断裂、添加删除和扩容。对比 CPU 时先统一参数与求解顺序，区分公式误差和色序造成的收敛差异。

短时合成测试不能替代真实场景长回放，稀疏融合第 816 帧分歧就是反例。应固定输入序列，比较逐步位姿、速度、接触数、clashes、overflow 和有限性。[FINDINGS:1492–1500](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md#L1492-L1500)

### 第五层：设备与失败分类

分别报告：无 adapter 而跳过、shader 编译失败、GPU validation error、device lost、物理误差超限、性能未达标。不能将“不支持 WebGPU，所以没执行”记为通过。

本文只完成源码分析与知识站内容验证；目标 GPU 正确性和性能验收仍需在 three-avbd 测试环境进行。

## 故障排查：沿链路定位，不先盲目加迭代

### 物体穿透或高速穿过薄墙

先看 pair/manifold/contact 数与 overflow，再验证 filter、形状和网格覆盖。若碰撞集合本来就没有该对，增加 iterations 无法修复。单步移动距离接近薄障碍厚度时，减小 dt/增加真正子步，或评估另行实现 swept/CCD；当前路径不能冒充 CCD。[gpu/solver:1514–1581](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1514-L1581)

### 静止堆叠抖动或泵能

先确认 clashes=0、overflow=0，再检查 startAtRest、massPenalty、feature 匹配和 stick 历史。保持 dt 不变比较迭代数；不要先用额外阻尼或清速度掩盖问题。[wgsl-solve:290–310、580–601](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L290-L601)

### 接触看起来存在，却一直滑动

分别检查摩擦系数、圆形摩擦锥边界、切向误差、stick 标记、旧锚点是否被继承。新几何点存在，不等于旧静摩擦参考仍在；球体与盒体还不能用同一锚点保留规则。[wgsl-collision:816–880](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts#L816-L880)

### 突然 NaN 或极大位移

定位第一次非有限值，而不是只看最后散架。检查输入质量/惯量、退化形状、刚度哨兵、溢出和 pivot；pivot floor 是特定 f32 消去问题的保护，不是任意坏状态恢复器。[layout:142–147](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L142-L147) [wgsl-solve:447–501](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L447-L501)

### 少量物体却 CPU/帧耗时很高

分别测 dispatch 数、颜色碎片、查询回读、渲染、首次 shader 编译与资源重建。小场景可能主要受调度延迟影响，不是算术吞吐不够。不要因此直接打开已知有风险的 fuseSparseColors。

### 大场景突然丢接触或颜色暴涨

查看原始 overflow 位、capacity、最大 degree、large 数量与动态/固定比例；异步扩容之后恢复，不代表前面截断的物理步可以算通过。预分配与同场景重放可以帮助隔离容量问题。

### 断裂发生了，但 JavaScript 事件没到

先区分 GPU 约束是否已归零与 CPU 是否回读；再查 watcher/read 频率、事件容量和句柄版本。回调延迟不必然表示解算还在施加断裂前的力。[World:1096–1152](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L1096-L1152) [contacts:175–232](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/contacts.ts#L175-L232)

## 总结：值得学习什么，不能误认为已经有什么

### 当前源码已确认的能力

这份实现最值得学习的是完整 GPU 数据流，而不仅是 AVBD 公式：

1. 以固定 ABI 将碰撞、拓扑、求解与渲染连成同一资源体系。
2. 两级网格与配对所有权减少重复候选。
3. 多点流形、特征匹配、stick 锚点维持接触连续性。
4. CSR 与稳定排序让局部块求解可并行、较易复现。
5. 动态图染色把“就地顺序收敛”与“同色并行”结合。
6. 局部六维系统避免全局矩阵求解。
7. 间接调度让活跃工作量留在 GPU。
8. 显式记录优化失败与长期回放风险，不把更快误当成更可靠。

### 当前主链路未找到的能力

本文追踪的三维 World/GpuSolver3D 路径没有找到：LBVH 宽相、GJK/EPA 凸体窄相、通用 CCD/TOI 阶段、显式 island 构建与整岛睡眠、基于全局残差的自适应早停、公开 World CPU 自动后备、任意凹三角网格精确碰撞，以及完整的粒子布料/FEM/流体求解。

这是对当前代码路径的范围判断，不是声称这些功能永远不会实现。若扩展 LBVH 或 GJK/EPA，应先保住 Manifold/Contact ABI、多点覆盖、feature identity 和热启动，而不是只比较相交布尔值。

### 仍必须运行时确定的内容

目标硬件上的最佳 dt/iterations/颜色轮次/lane 阈值、真实资产的接触质量、长期能量行为、跨设备重放误差、复杂尺度分布性能，以及任何实验性缓存/融合策略的安全性，都不能仅靠静态阅读给出通过结论。

最终原则是：**先保证候选与接触完整，再保证并行无冲突，再评价有限预算收敛，最后比较性能。** 这四层顺序倒过来，往往会把“少算了”误判成“优化了”。

## 源码索引

以下路径相对于 E:\UnrealProjects\three-avbd。编号对应正文引用；链接全部固定到本文提交，避免 main 更新后行号漂移。

- S01：[src/avbd3d/gpu/solver.ts][s01]：资源、主流水线、调度、自适应。
- S02：[src/avbd3d/gpu/layout.ts][s02]：记录布局、常量、四元数、三维拓扑适配。
- S03：[src/avbd3d/gpu/wgsl-collision.ts][s03]：网格、配对、SAT、接触历史。
- S04：[src/avbd3d/gpu/wgsl-solve.ts][s04]：原问题、LDLᵀ、对偶、速度。
- S05：[src/avbd3d/gpu/wgsl-hull.ts][s05]：凸多面体与球—凸包窄相。
- S06：[src/avbd2d/gpu/wgsl-topology.ts][s06]：三维复用的 CSR、染色与颜色桶。
- S07：[src/avbd2d/gpu/scan.ts][s07]：分层 exclusive scan。
- S08：[src/lib/world.ts][s08]：公开运行时、步进、变更与回读。
- S09：[src/lib/push.ts][s09]：GPU 力与冲量更新。
- S10：[docs/FINDINGS.md][s10]：实验过程与风险；与源码冲突时以当前代码为准。
- S11：[src/lib/mesh.ts][s11]：直接读取刚体 buffer 的实例绘制。
- S12：[src/avbd3d/hull.ts][s12]：CPU 凸包与质量属性预处理。
- S13：[src/avbd3d/ref/solver.ts][s13]：CPU reference 与三维基础默认参数。
- S14：[src/avbd3d/gpu/radii.ts][s14]：半径分位数与 large 策略。
- S15：[src/avbd2d/gpu/layout.ts][s15]：共享计数器、间接参数和有限哨兵。
- S16：[src/lib/raycast.ts][s16]：GPU 射线与异步结果。
- S17：[tests-gpu/pivot.gpu.test.ts][s17]：数值 pivot 回归入口，不代表本文已执行。
- S18：[src/lib/contacts.ts][s18]：接触事件旁路。
- S19：[src/avbd3d/bench-scenes.ts][s19]：基准场景与物理表示。

[s01]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts
[s02]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts
[s03]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-collision.ts
[s04]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts
[s05]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-hull.ts
[s06]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/wgsl-topology.ts
[s07]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/scan.ts
[s08]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts
[s09]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/push.ts
[s10]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md
[s11]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/mesh.ts
[s12]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/hull.ts
[s13]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/ref/solver.ts
[s14]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/radii.ts
[s15]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd2d/gpu/layout.ts
[s16]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/raycast.ts
[s17]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/tests-gpu/pivot.gpu.test.ts
[s18]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/contacts.ts
[s19]: https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/bench-scenes.ts

## 延伸查阅

- [变分物理求解：VBD 与 AVBD](./vbd-avbd-math.md)
- [avbd-demo3d：刚体求解器实现](./avbd-demo3d-implementation.md)
- [GPUPhysicsLab：从 Compute Shader 到 UE 物理求解](./gpu-physics-plugin.md)
- [线性系统的迭代求解](./iterative-linear-solvers.md)
- [凸体碰撞检测：SAT、GJK 与 EPA](./collision-detection-gjk-epa-sat.md)
- [Jacobian 矩阵与局部线性化](./jacobian-matrix.md)
- [three-avbd：碰撞、缓存与并行图构建](./three-avbd-collision-graph.md)
- [three-avbd：局部系统与原对偶迭代](./three-avbd-primal-dual.md)
