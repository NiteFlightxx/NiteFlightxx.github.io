---
title: GPUPhysicsLab：形状、动力属性与布料扩展
excerpt: 记录该版本的圆柱与胶囊、单体动力属性及布料扩展边界。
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
readTime: 阅读约15分钟
kind: source
level: advanced
pageType: source-analysis
aliases: []
prerequisites:
  - gpu-physics-plugin
nextArticles: []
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
readingOrder: 43
---

在共有刚体流水线之外，实际项目需要不同形状、可选动力属性与可变形体。本文分别讨论这些扩展已有的实现入口和验证边界，保留固定版本中的真实代码与运行证据。

## 圆柱与胶囊：独立扩展，不是旧内核复活

### 两套几何路由，共用一套物理状态

原生 permutation 只处理非曲面对；Surface permutation 只处理至少含一个曲面的 pair，共同输出同一 Manifold/Contact，之后进入同一 CSR/JP/Primal/Dual。[接触历史:44–65](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Contact/GPUPhysicsLabContactHistory.ush#L44-L65)

没有第二个 SurfaceWorld，也没有 CPU 先生成接触供生产求解的后门。

### 解析支撑与有界 GJK/EPA

曲面支持函数直接表达有限圆柱和胶囊；解析 sphere、轴线/侧壁、poly 接触分支优先，剩余进入 GJK/EPA。[曲面几何:6–28、184–286、292–338](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Geometry/GPUPhysicsLabSurfaceCollision.ush#L6-L338)

进入通用路径前将两体平移到 pair-local origin，降低大世界坐标相减的精度压力。它仍是 f32，不是任意尺度精确计算。[曲面几何:292–315](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Geometry/GPUPhysicsLabSurfaceCollision.ush#L292-L315)

当前预算为：

- GJK 最多 64 轮。
- EPA 最多 96 轮。
- 顶点 100、面 196、horizon 边 196。
- 每个 pair 由独占工作组处理自己的共享工作区。

不是旧文档中另一套 EPA 容量。[曲面几何:86–153、317–338](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Geometry/GPUPhysicsLabSurfaceCollision.ush#L86-L338) [流形入口:10–19](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Narrowphase/Manifold/UpdateManifolds.usf#L10-L19)

### 为什么曲面使用单线程工作组

普通原生窄相是 64 线程工作组，每线程一对；Surface permutation 则 numthreads(1,1,1)，用二维 groups 覆盖候选容量，保障一对独占 groupshared EPA arena。[流形入口:10–19](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Narrowphase/Manifold/UpdateManifolds.usf#L10-L19) [窄相调度:51–54](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/CSDispatch/GPUPhysicsLabUpdateManifoldsCS.cpp#L51-L54)

它不是 64 个 pair 并发写同一个共享多面体。代价是大规模复杂曲面的占用率、共享内存和调度成本必须单独测量。

### 接触见证与支撑覆盖

EPA 共面面可能由多个三角形组成，投影点未必落在第一个三角形内部；代码寻找真正包含投影点的面，而不是用负重心权重外推表面点。[曲面几何:108–133](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Geometry/GPUPhysicsLabSurfaceCollision.ush#L108-L133)

曲面/poly 的 cap 或侧线还会补真实支撑特征点，以免圆柱只凭偏心单点站立。[曲面几何:155–182、330–335](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Geometry/GPUPhysicsLabSurfaceCollision.ush#L155-L335)

工程判断：几何相交正确、接触点真实、支撑覆盖充分、跨帧历史稳定是四个层次；多点存在也不能直接证明薄盘长期堆叠已稳定。

## 单体动力属性：默认参考路径之外的明确扩展

### 质量、主惯量、重力与阻尼

公开 Dynamics 包含 MassKg、InertiaTensorScale、CenterOfMassOffsetCm、Linear/AngularDamping、GravityScale、Restitution 与独立摩擦。[作者类型:118–161](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Public/Bodies/GPUPhysicsLabBodyDefinition.h#L118-L161)

质量覆盖和主惯量缩放是作者阶段；GPU 使用旁路数据改变惯性项、积分及材料评价。阻尼为：

$$
\mathbf v\leftarrow e^{-dh}\mathbf v
$$

默认 $d=0$，不会暗中加入全局阻尼来稳定参考场景。[刚体积分:47–57](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Simulation/Integration/IntegrateBodies.usf#L47-L57)

### 质心偏移不是移动碰撞几何

几何原点仍为 $\mathbf x$，质心为：

$$
\mathbf x_{\mathrm{COM}}=\mathbf x+\mathbf R\mathbf c
$$

线性惯性能量需使用质心运动，因此 Jacobian 带有旋转力臂，线角交叉块不能省略。BodyInertia 增加角向和平移耦合，Integrate/UpdateVelocity 也补质心位移。[动力属性:25–45](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Solver/GPUPhysicsLabBodyDynamics.ush#L25-L45) [刚体积分:60–73](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Simulation/Integration/IntegrateBodies.usf#L60-L73) [速度更新:16–21](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Simulation/Integration/UpdateVelocity.usf#L16-L21)

只改一个 COM 展示点，而不改惯性能量、冲量力臂和速度定义，会让这些环节互相矛盾。

### 静/动摩擦与恢复系数

启用独立摩擦后，两体静/动摩擦分别取几何平均；先检查静摩擦边界，滑动时按动摩擦幅值裁切。恢复系数取双方最大值，法向接近速度超过阈值才加入恢复目标。[材料评价:7–39](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Common/Solver/GPUPhysicsLabBodyMaterial.ush#L7-L39)

恢复目标依赖步开始速度，而不是从每轮位姿变化反推新的冲击速度，避免随迭代反复注入回弹。Primal/Dual 必须调用同一材料函数。

**边界**：这不是 three-avbd 原版双摩擦/恢复模型；也不是任意完整非对角惯性张量、轴锁定或 Compound 的实现。

## 布料：必须按当前 shader 讲，不按计划图讲

### 实际解法是弹簧质点

ApplySprings 每线程独占一个粒子，遍历全部 Spring，累加自己相连弹簧的力：

$$
\mathbf f_A=
-\left[k(\ell-\ell_0)+d(\mathbf v_A-\mathbf v_B)\cdot\mathbf n\right]\mathbf n
$$

然后 IntegrateParticles 先更新速度，再更新位置：

$$
\begin{aligned}
\mathbf v_{n+1}&=\mathbf v_n+h(\mathbf g+m^{-1}\mathbf f),\\
\mathbf x_{n+1}&=\mathbf x_n+h\mathbf v_{n+1}.
\end{aligned}
$$

这是力基半隐式 Euler 形式；不是逐粒子 $3\times3$ AVBD、不是 XPBD lambda，也没有在刚体 iterations 中反复解这些弹簧。[布料弹簧:10–49](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Cloth/ApplySprings.usf#L10-L49) [布料积分:11–38](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Cloth/IntegrateParticles.usf#L11-L38)

因此计划中“统一 CSR/JP/Primal/Dual”只能作为后续方向，不能作为现状架构图。

### 当前接触与反作用

布料粒子扫描所有 Body，只处理内部标签为 Box/Sphere 的形状，选最小 gap 的一体，施加法向罚力和阻尼。厚度进入几何 gap，但没有在此看到布料摩擦锥或多接触集合。[布料接触:26–92](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Cloth/ApplyRigidContacts.usf#L26-L92)

反作用 pass 每个动态刚体扫描所有粒子接触，累加反向力与力矩，再更新刚体速度。[布料反作用:18–44](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Cloth/ApplyRigidReaction.usf#L18-L44)

这实现了最小双向作用，但不能外推为通用精确动量/角动量守恒：当前接触相对速度使用粒子速度减刚体线速度，角向更新直接除主惯量；复杂旋转刚体、偏移质心与各向异性惯量的兼容性需要单独验证。

### 附件与生命周期

ApplyAttachments 将粒子放在刚体局部锚点并设置为固定，提供锚点速度。当前这条路径没有反向写刚体；**附件反作用不同于碰撞反作用，不能混称已完成。**[布料附件:10–21](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Shaders/Private/Cloth/ApplyAttachments.usf#L10-L21)

粒子、弹簧、接触与附件已有独立缓冲和 accepted 备份，但其寿命与刚体共用一个 Simulation；关闭布料不产生另一个物理后端。[帧提交:409–442](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLab/Private/Simulation/GPUPhysicsLabSimulation.cpp#L409-L442)

### 当前复杂度与稳定性限制

设粒子数 $N_p$、弹簧数 $N_s$、刚体数 $N_b$：

- 弹簧力累加约为 $O(N_pN_s)$。
- 粒子—刚体检测约为 $O(N_pN_b)$。
- 刚体反作用收集也约为 $O(N_pN_b)$。

这规避了共享端点浮点原子写入，代价是全扫描。大规模优先优化邻接/候选，而不是只增加线程数。

弹簧积分还受到 $h\sqrt{k/m}$ 等无量纲尺度影响；同一 dt 下无限加大刚度不能获得隐式 AVBD 的稳定性。当前代码也未给出布料自碰撞、撕裂、通用曲面碰撞、连续碰撞或网格布料高规模性能保证。

### 新增的 30×30 布料场景是什么

冻结提交已增加 cloth/Grid 30x30：900 个粒子、30 点固定边、间距 10cm、跨度 $290\times290$ cm；5102 根弹簧由结构 1740、剪切 1682、隔点距离弯曲 1680 组成。[场景构建:39–73](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Source/GPUPhysicsLabExamples/Private/Scenes/GPUPhysicsLabReferenceScenes.cpp#L39-L73)

Bending 在这里是隔点距离弹簧，不是二面角能量。该预设没有刚体障碍、没有自碰撞，也未自动生成连续布料网格表面；显示先消费粒子位置。[场景指南:7–18](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Doc/Porting/CLOTH_GRID_SCENE.md#L7-L18)

记录的双配置各 7/7 覆盖 120 个 GPU 步、固定边、自由边下落、重启与刚体/布料场景切换；明确没有用户 Niagara 资产、网格表面和最终视觉验收，不构成长时间稳定或规模性能结论。[网格验收:32–71](https://github.com/NiteFlightxx/GPUPhysicsLab/blob/779b2e09cc531d39d8d2ad7d5813823cc5c26bd6/Doc/Porting/CLOTH_GRID_RESULTS.json#L32-L71)

这比“存在一个布料计划”更进一步，但仍不能写成已交付通用布料引擎。

## 延伸查阅

- [GPUPhysicsLab：UE GPU 物理架构](./gpu-physics-plugin.md)
