---
title: 四旋翼如何飞起来，从推力到控制器
contentRole: lesson
excerpt: 从刚体受力、坐标和单位开始，逐步追踪 AircraftLab 如何把运动目标变成姿态、旋翼指令和 Chaos 力矩。
date: '2026-12-23'
category: Control
subtopic: ControlApplication
tags:
  - 无人机
  - 飞控
  - 刚体动力学
  - PID
  - 控制分配
  - AircraftLab
readTime: 阅读约25分钟
kind: theory
level: foundation
pageType: guide
aliases: []
prerequisites:
  - classical-mechanics
nextArticles:
  - aircraftlab-runtime-map
related: []
sources: []
featured: true
reviewStatus: review
readingOrder: 52
---

这篇文章从零开始解释一件事。调用 AircraftLab 的移动接口之后，代码如何把一个“去那里”或“保持这个速度”变成真实的刚体运动。

网页不再提供无人机交互沙盒。下面的公式和代码名都对应 AircraftLab 插件当前 checkout 中已经存在的模块。AircraftLab 面向 Unreal 游戏运行时的实时飞行表现。它不是用于真实飞行器设计、桨叶气动分析或适航验证的工程仿真器。

## 先建立一张完整地图

一次自动飞行更新可以先抽象成下面这条链。

```text
Gameplay / AI
  → UAutopilotComponent 提交 MovementIntent
  → ReferenceGenerator 生成 MotionPlan 和 TrajectoryReference
  → FlightControlSolver 计算总距、姿态和角速度控制量
  → ControlAllocator 把四维控制量分给旋翼
  → RotorModel 计算指令、RPM、推力和反扭矩
  → SimulationProxy 把合力和合力矩施加给 Chaos Body
  → 下一物理子步重新读取位置、速度和角速度
```

这个地图中有两个容易混淆的事实。

第一，移动请求不是物理控制量。`Route` 的航点、`Velocity` 的速度和 `Hold` 的目标位置都属于任务层。它们必须先变成带时间的参考，飞控才有可以比较的目标位置、目标速度和目标加速度。

第二，控制器输出也不是飞机已经完成的运动。输出还要经过旋翼的指令斜率限制和电机一阶响应，然后才进入 Chaos。因而“参考已经向前加速”和“刚体已经向前加速”之间天然存在延迟。

## 先区分刚体、参考和控制量

### 刚体的六个状态方向

一个自由刚体可以沿三个方向平移，也可以绕三个方向旋转。AircraftLab 的状态快照 `FAircraftStateSnapshot` 至少包含这些量。

| 量 | 源码字段 | 单位 | 含义 |
| --- | --- | --- | --- |
| 位置 | `PositionCm` | cm | 世界空间物理质心位置 |
| 线速度 | `VelocityCmPerSec` | cm/s | 世界空间质心速度 |
| 线加速度 | `AccelerationCmPerSecSq` | cm/s² | 当前状态的世界空间加速度 |
| 姿态 | `BodyRotation` | 四元数 | 刚体的完整朝向 |
| 控制姿态 | `ControlRotation` | 四元数 | 供飞控使用的航向控制坐标 |
| 角速度 | `AngularVelocityBodyRadPerSec` | rad/s | 机体系角速度 |

状态来自物理 Body，而不是来自渲染网格的 Transform。渲染网格的位置可以因为骨骼或组件层级不同而变化，飞控需要的是同一物理质心和同一执行时钟中的状态。

### 参考不是测量值

`FAircraftTrajectoryReference` 是控制器要追踪的目标。它同时记录身份、时间、位置、速度和加速度。

```text
AccelerationCmPerSecSq
  参考速度的运动学导数

ControlAccelerationCmPerSecSq
  控制器允许使用的控制加速度

DynamicsFeedForwardAccelerationCmPerSecSq
  为阻尼或气动力准备的补偿
```

这三个字段不能混为一个“加速度”。例如轨迹本身要求向前加速时，`AccelerationCmPerSecSq` 描述这条轨迹的导数。阻力补偿属于 `DynamicsFeedForwardAccelerationCmPerSecSq`。如果把两者重复加进飞控，控制器会过度前馈。

### 四种版本信息各自解决不同问题

参考还带有四类身份信息。

- `IntentId` 识别哪一个移动请求
- `IntentRevision` 识别同一请求的哪一次更新
- `PlanRevision` 识别当前运动计划
- `StateSequence` 识别参考建立时使用的状态快照

版本号不能替代时间戳。`GeneratedAtSeconds` 和 `ValidUntilSeconds` 必须与当前执行域使用同一个时基。版本匹配而时间过期的参考仍然不能执行。

## 悬停先从力的平衡开始

把无人机看成一个刚体。重力向下，四个旋翼的推力沿机体推力轴，四个推力的合力需要支撑重量。

$$
T_1+T_2+T_3+T_4 \approx mg
$$

这里的 $T_i$ 是第 $i$ 个旋翼的推力，$m$ 是质量，$g$ 是重力加速度。合推力大于重力时，机体获得向上的加速度。把推力调回平衡值只能让加速度回到零，已经存在的上升速度仍然需要通过反向加速度消除。

### 配置悬停值和估计悬停值

FlightController 有一个配置悬停总距 `HoverCollectiveCommand`。如果启用了 `HoverThrustEstimator`，求解器会在估计器完成初始化后使用估计值覆盖静态配置。

`UpdateHoverThrustEstimate` 会把厘米制的加速度和重力转换成估计器使用的米制单位，再把上一物理子步的总距和测得的世界 Z 加速度交给 `FAircraftHoverThrustEstimator`。估计器没有有效样本时，`GetEffectiveHoverCollectiveCommand` 继续返回配置值。

这套机制解决的是运行时配平误差。它不能修复质量、推力方向或旋翼安装位置错误。总最大推力本身小于重量时，估计器也不能让飞机凭空获得升力。

源码入口如下。

- `Aircraft/Private/Aircraft/FlightControlSolver.cpp`
- `FAircraftFlightControlSolver::UpdateHoverThrustEstimate`
- `FAircraftFlightControlSolver::GetEffectiveHoverCollectiveCommand`
- `FAircraftHoverThrustEstimator::Update`

### 垂直通道的实际分支

`ComputeVerticalControl` 不是单一公式。它会根据当前模式和参考来源走不同路径。

```text
手动总距且不允许高度保持
  → 直接使用总距输入

手动输入且允许高度保持
  → 油门映射为垂直速度
  → 松杆时先制动
  → 速度接近零后锁定高度

自动轨迹参考
  → 位置外环得到期望垂直速度
  → 垂直速度环得到总距修正
  → 参考控制加速度与阻力补偿得到总距前馈
```

自动轨迹路径中，如果 `bPositionTrackingEnabled` 为真，高度环使用参考位置和参考速度。`Velocity` 意图没有位置目标，代码会重置高度位置环，直接追踪参考垂直速度。这避免每个物理子步都虚构一个位置目标。

期望垂直速度先受上升和下降速度限制，再受最大垂直加速度限制进行设定值平滑。垂直速度 PID 输出总距偏移，参考加速度则用下面的比例关系加入总距前馈。

$$
u_{trajectory}=u_{hover}\,\max\left(0,\frac{g+a_{z,control}+a_{z,dynamics}}{g}\right)
$$

最终总距会夹在 `MinCollectiveCommand` 和 `MaxCollectiveCommand` 之间。

## 为什么倾斜后才能水平飞行

旋翼的合推力主要沿机体上轴。机身水平时，推力主要用来抵抗重力。机身倾斜后，推力向量才拥有水平分量。

在保持竖直受力平衡的简化条件下，倾角为 $\theta$ 时有下面的关系。

$$
a_{horizontal}\approx g\tan\theta
$$

这不是控制器永远可以达到的值。代码还会同时考虑任务限制、机体能力、推力余量、阻尼和当前是加速还是制动。

在 `ComputeVelocityPidAcceleration` 中，求解器先得到 PID 与前馈合成的请求加速度。随后根据当前速度和请求加速度的点积判断这是加速还是制动。

$$
\mathbf v\cdot\mathbf a_{request}<0
\quad\Rightarrow\quad
\text{使用制动上限}
$$

水平加速度上限的核心形式是

$$
a_{max}=\min\left(a_{configured},\;g\tan(\theta_{max})\right)
$$

如果水平向量超过这个圆形上限，代码会按向量方向缩放，而不是分别独立裁剪 X 和 Y。被裁剪前的请求和裁剪后的可实现值随后传入 `ApplyTrackingAntiWindup`，让积分器知道下游真正实现了多少。

## 水平控制为什么是两层 PID

当位置控制可用时，控制器的链路是

```text
位置参考 − 实际位置
  → 位置 PID
  → 期望水平速度
  → 速度限制
  → 速度 PID
  → 期望水平加速度
```

当只有速度控制时，位置环被重置，速度目标直接进入速度 PID。`FAircraftTrajectoryReference::bPositionTrackingEnabled` 决定自动参考采用哪一种路径。

### 位置环的微分项基准

移动轨迹的参考速度会作为位置环的前馈和微分基准。这样，轨迹本身的正常运动不会被控制器误判成位置误差变化。代码不会对重规划或路径投影造成的位置设定值跳变直接求导，这可以减少微分冲击。

### 速度环的两种前馈

速度环会把请求的参考加速度和线性阻力补偿分开处理。

线性阻力补偿可以抽象为

$$
\mathbf a_{drag}\approx D\,\mathbf v_{desired}
$$

其中 $D$ 来自 `LinearDampingPerSecond` 和 `LinearDampingFeedForwardScale`。轨迹的运动学加速度来自 `ControlAccelerationCmPerSecSq`。在自动参考路径中，`ComputeVelocityPidAcceleration` 可以关闭重复的线性阻力前馈，因为阻力补偿已经在参考中明确给出。

### 抗积分饱和的真实触发点

积分器不只在 PID 自己的标量输出达到上限时处理饱和。水平向量还可能在更下游被倾角限制，因此代码把

$$
\mathbf a_{requested}-\mathbf a_{achieved}
$$

反馈给 X、Y 两个速度积分器。控制分配器还会返回旋翼饱和和控制权限信息，姿态环与垂直环会继续根据实际可交付控制量回退或冻结积分增长。

## 姿态控制把水平加速度变成角速度

水平加速度不能直接施加给四旋翼的旋翼模型。控制器要先求一个能产生目标推力方向的姿态，再让机体跟踪这个姿态。

飞控的执行顺序可以写成

```text
水平位置 / 速度误差
  → 期望水平加速度
  → 期望推力方向
  → 姿态误差四元数
  → 期望机体角速度
  → 角速度 PID
  → Roll / Pitch / Yaw 归一化控制指令
```

`SolveAttitudeRates` 处理姿态误差和角速度目标。姿态参考动力学可以限制角速度、角加速度和角 jerk。`ComputeBodyTorqueCommand` 再用机体系实测角速度与期望角速度做三轴 PID。

角速度环除了比例、积分、微分，还可以加入角阻尼前馈。这个前馈使用当前角速度、惯量、正负力矩权限和 `AngularDampingFeedForwardScale` 计算，最终仍然通过 PID 的统一限幅和 anti-windup 通道。

如果某个轴的分配矩阵行权限接近零，代码会重置该轴积分状态并输出零控制，避免在没有 Roll、Pitch 或 Yaw 权限时积累一个永远无法执行的命令。

## 四个旋翼怎样合成四个控制量

四旋翼是欠驱动系统。四个旋翼输入通常被组织为四个控制通道。

| 控制通道 | 物理作用 |
| --- | --- |
| Collective | 所有旋翼共同增加或减少的升力 |
| Roll | 围绕机体 Roll 轴的力矩 |
| Pitch | 围绕机体 Pitch 轴的力矩 |
| Yaw | 由旋向反扭矩差形成的偏航力矩 |

每个旋翼对四个通道的贡献由安装位置、推力轴、旋向、最大推力和效能倍率决定。可以把旋翼 $i$ 的效率列写成

$$
J_i=\begin{bmatrix}
J_{T,i}\\J_{R,i}\\J_{P,i}\\J_{Y,i}
\end{bmatrix}
$$

所有旋翼组成矩阵 $J$。控制器请求为 $w$，归一化旋翼指令为 $x$，理想关系是

$$
w\approx Jx,\qquad 0\le x_i\le1
$$

### AircraftLab 的分配步骤

`FAircraftControlAllocator::Allocate` 的实际工作可以拆成下面几步。

1. 如果拓扑、效能、配置或 Body 姿态发生变化，重建 Jacobian 列和权限缓存
2. 按推力和三个力矩通道的权限归一化请求与矩阵
3. 用阻尼伪逆求一个不考虑边界的初始解
4. 找出越过 `[0,1]` 的旋翼，将其锁定在边界
5. 从剩余目标中减去已锁定旋翼的贡献
6. 对剩余自由旋翼重新求解
7. 输出旋翼指令、饱和方向、分配后的 wrench 和权限诊断

阻尼最小二乘的概念形式是

$$
\min_x\;\|\bar Jx-\bar w\|^2+\lambda^2\|x\|^2
$$

阻尼参数可以降低接近奇异布局时的数值放大，但会允许一定跟踪残差。当前实现是阻尼伪逆加逐步锁定，不是一个完整的有界二次规划器。因此饱和后可能无法同时满足总距、Roll、Pitch 和 Yaw 四个请求。

### 旋翼失效的含义

旋翼效能变化会影响控制矩阵和当前权限。它可以让控制器知道可用能力下降，也会改变分配结果。它不等价于“已经求出故障后的最优可飞性证明”。是否还能稳定飞行，仍需要看当前构型、剩余推力、力矩权限和闭环响应。

## 电机和旋翼的五步执行模型

分配器输出的是 `[0,1]` 的归一化命令。`FAircraftRotorRuntimeState::Update` 在每个物理子步中执行五步。

### 指令斜率限制

当前指令不能任意跳变。`MaxCommandSlewPerSecond` 大于零时，代码使用常量插值把 `CurrentNormalizedCommand` 向目标命令推进。

### 目标转速映射

归一化命令先经过指数曲线，再映射到怠速和最大转速。

$$
u_{shaped}=u^{p}
$$

$$
n_{target}=n_{idle}+(n_{max}-n_{idle})u_{shaped}
$$

命令为零时，代码返回零目标转速，不会保留怠速转速。

### 不对称的一阶响应

当目标转速高于当前转速时使用 `SpinUpTimeSeconds`，目标转速降低时使用 `SpinDownTimeSeconds`。

$$
n_{k+1}=n_{target}+(n_k-n_{target})e^{-\Delta t/\tau}
$$

### 转速到推力

当前推力使用最大物理推力和转速平方比例。

$$
T_i=T_{max,i}\left(\frac{n_i}{n_{max,i}}\right)^2
$$

这意味着转速达到目标的 70% 时，平方模型只产生约 49% 的最大推力。

### 反扭矩

反扭矩大小为推力乘以反扭矩系数，方向由旋向符号在施力边界处理。

旋翼被禁用、强制停止或物理步长无效时，运行时状态会清零当前命令、RPM、推力和反扭矩。

## 从机体系力到 Chaos

旋翼模型中的推力和反扭矩使用 SI 单位。

- 推力使用 N
- 力矩使用 N·m
- 安装位置使用 cm
- Unreal 物理位置和速度使用 cm 体系

`FAircraftSimulationProxy::ApplyRotorWrench` 先把机体系合力按 Body 世界旋转转换到世界空间，再通过 `AircraftPhysicsUnits::NewtonsToChaosForce` 和 `NewtonsToChaosTorque` 转成 Chaos 所需量。气动力如果存在，会叠加到世界合力和机体系力矩上。

最后由当前 Chaos 刚体句柄接收 `AddForce` 和 `AddTorque`。碰撞、重力、约束以及这些外力共同决定下一步刚体状态。控制器不能直接写入最终位置来替代这一过程。

当前代码支持线性和二次气动阻力，但 Proxy 的默认物理调用使用零风速输入。代码存在风速参数不代表已经接入完整的场景风场、地效或旋翼互扰模型。

## 手动模式和自动意图不能混为一谈

FlightController 支持的输入来源至少包括普通摇杆、低层控制目标和高层 MovementIntent。当前模式会决定哪些通道拥有控制权。

- Angle 模式可以消费姿态目标和总距
- Manual / Acro 模式可以消费机体角速度和总距
- 自动意图可以进入位置、速度、高度和姿态参考链
- 活跃高层意图拥有控制权时，低层活动请求会被拒绝

因此，“AircraftLab 有 PID”这个说法过于宽泛。更准确的描述是，当前执行路径会根据模式选择位置环、速度环、高度环、姿态环和角速度环的组合。某个模式没有使用位置环，不代表位置环不存在。

## 一次控制更新的阅读顺序

建议第一次读源码时只跟踪一条最短路径。

1. `AircraftRuntimeInterface/Public/AircraftRuntimeInterface/AircraftMovementIntent.h`
2. `AircraftAutopilot/Public/AircraftAutopilot/AutopilotComponent.h`
3. `AircraftAutopilot/Private/AircraftAutopilot/AutopilotComponent.cpp`
4. `AircraftAutopilot/Private/AircraftAutopilot/AircraftReferenceGenerator.cpp`
5. `AircraftAutopilot/Private/AircraftAutopilot/AircraftTimedReferencePolicy.cpp`
6. `AircraftAutopilot/Private/AircraftAutopilot/AircraftTimedReferenceStrategy.cpp`
7. `Aircraft/Public/Aircraft/FlightControlSolver.h`
8. `Aircraft/Private/Aircraft/FlightControlSolver.cpp`
9. `Aircraft/Public/Aircraft/ControlAllocator.h`
10. `Aircraft/Private/Aircraft/ControlAllocator.cpp`
11. `Aircraft/Public/Aircraft/RotorModel.h`
12. `Aircraft/Private/Aircraft/RotorModel.cpp`
13. `AircraftAssetEngine/Private/AircraftAsset/AircraftSimulationProxy.cpp`

## 用源码字段排查飞行问题

遇到“飞不起来”“转弯过冲”或“到点不结束”时，先按下面顺序检查，而不是先改 PID。

1. `FAircraftDynamicCapabilitySnapshot::bValid` 是否为真
2. `MassKg`、`CollectiveAuthorityN` 与重力是否给出足够推力余量
3. `MaxTiltRadians` 是否把水平能力限制得很低
4. `MaxHorizontalAccelerationCmPerSecSq` 和 `MaxHorizontalDecelerationCmPerSecSq` 是否被任务和机体能力共同收紧
5. `IntentId`、`IntentRevision`、`PlanRevision` 是否与参考一致
6. `GeneratedAtSeconds` 和 `ValidUntilSeconds` 是否仍在当前执行时钟内
7. 控制分配诊断是否出现旋翼饱和或轴权限接近零
8. `CurrentRpm` 是否仍在追踪目标转速
9. Chaos Body 是否受到碰撞、约束或外部物理效果影响

一个最终位置正确但仍然高速穿过终点的任务，通常不能只看 `PathProgress`。Stop 完成还要同时满足位置误差、水平速度、垂直速度、朝向误差和稳定时间。PassThrough 则允许完成后建立速度延续。

## 延伸查阅

- [AircraftLab 无人机系统源码地图](./aircraftlab-runtime-map.md)
- [经典力学，从牛顿到刚体](./classical-mechanics.md)
- [常微分方程，状态与时间步](./differential-equations.md)
- 插件运行时职责说明位于 插件内的 `docs/RuntimeResponsibilities.md`
- 路径速度能力说明位于 插件内的 `docs/FlightControllerRouteSpeedGuide.md`
