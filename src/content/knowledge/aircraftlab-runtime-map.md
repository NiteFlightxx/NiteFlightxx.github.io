---
title: AircraftLab 无人机系统源码地图
contentRole: reference
excerpt: 以当前 AircraftLab 源码为准，追踪运动意图、轨迹计划、串级飞控、旋翼执行和三种运行后端的完整数据流。
date: '2026-12-23'
category: Control
subtopic: ControlApplication
tags:
  - AircraftLab
  - 飞控
  - Chaos
  - Autopilot
  - Unreal Engine
readTime: 阅读约30分钟
kind: source
level: advanced
pageType: source-analysis
aliases:
  - AircraftLab
  - 无人机飞控源码
  - Flight Controller
prerequisites:
  - aircraftlab-flight-foundations
  - classical-mechanics
  - differential-equations
nextArticles: []
related: []
sources: []
featured: true
reviewStatus: review
readingOrder: 53
---

这篇文章是源码地图，不是产品宣传页。所有结论都以 `E:/UnrealProjects/GASP57/Plugins/AircraftLab/Source` 当前 checkout 为依据。文章只描述已经存在的类型、调用关系和边界，也会明确哪些能力没有实现。

先给结论。AircraftLab 是一套面向 Unreal 游戏运行时的旋翼飞行系统。它把任务请求变成带时间的运动参考，再由不同后端执行。最完整的 FlightController 后端会经过串级控制、控制分配、旋翼响应和 Chaos 施力。PhysicsConstraint 与 Kinematic 复用同一套任务和参考生成，但执行方式不同。

## 当前能力和明确边界

### 已经存在的能力

- `Hold`、`Velocity`、`Route`、`Orbit`、`TimedTrajectory` 五类运动意图
- `Handle`、`Revision`、完成策略和超时管理
- 航点重采样、节点平滑、C2 五次空间曲线和弧长查询
- 根据曲率、速度、加速度、制动、jerk、竖直运动和航向限制生成带时间的计划
- 位置、速度、姿态和角速度的串级控制
- 悬停推力估计、线性阻力前馈、角阻尼前馈和积分抗饱和
- 任意旋翼布局的控制效率矩阵、阻尼伪逆和主动集饱和处理
- 旋翼效能变化、物理效果干扰和运行诊断快照
- FlightController、PhysicsConstraint、Kinematic 三种执行后端
- 纯算法形式的 3D ORCA、邻机范围查询、到达分配和短时速度引导

### 不能写成已经实现的能力

- 全局路径搜索和导航数据构建。插件消费外部路径点
- 完整环境避障。AircraftNavigation 的 ORCA 主要处理参与求解的飞机之间的速度冲突
- 真实飞行器级别的桨叶、入流、地效、电池和旋翼互扰模型
- 有界二次规划形式的故障可飞性证明。当前控制分配器是阻尼伪逆加主动集饱和锁定
- 完整 MPCC。旧文章中的 MPCC 控制器和预测求解器描述已经不符合当前源码。现行轨迹运行时由 `AircraftReferenceGenerator`、`AircraftTimedReferencePolicy` 和 `AircraftTimedReferenceStrategy` 负责

## 配置先于运行

AircraftLab 不把机型参数散落在 Actor 组件里。编辑器中的 Dataflow 节点先写入 Collection，Terminal 再把 Collection 编译成只读 `FAircraftSimulationModel`。

```text
SkeletalMesh / PhysicsAsset
  → Dataflow Source
  → Frame、Motion、Rotor、Controller、LOD 配置
  → AircraftAsset Terminal
  → UAircraftAsset::Build / CompileAndCommitAircraftState
  → 只读 SimulationModel
  → UAircraftComponent / FAircraftSimulationProxy
```

配置节点失败时会保留输入 Collection。资产编译会验证资源、RootBone、旋翼安装信息和 LOD。运行时 Proxy 只消费已经解析好的值，不在物理子步里查找 Actor 或遍历编辑器对象。

阅读入口可以按这个顺序走。

- `AircraftAssetDataflowNodes/Private/Dataflow/AircraftConfigNodeBase.cpp`
- `AircraftAssetEngine/Private/AircraftAsset/AircraftAsset.cpp`
- `AircraftAssetEngine/Public/AircraftAsset/AircraftSimulationModel.h`
- `AircraftAssetEngine/Public/AircraftAsset/AircraftSimulationProxy.h`

## 任务请求由 Autopilot 拥有

`UAutopilotComponent` 负责移动请求生命周期。它不负责物理积分，也不是预测求解器的入口。

外部系统提交类型化意图。一个意图至少包含目标、运动限制、朝向目标、完成策略和超时。组件为请求分配 `Handle` 和 `Revision`，同一时间只拥有一个权威运动意图。新的意图替换旧意图时，旧意图会同步收到 `Interrupted / Replaced` 终态广播。

完成策略也属于请求本身。Stop 模式需要路径进度、位置误差、水平速度和朝向误差同时满足，并保持稳定时间。PassThrough 模式可以在通过目标后继续前进。任务成功不会自动释放自动控制，释放需要显式的手动接管操作。

Actor 目标不会逐帧无条件重建计划。`AutopilotComponent.h` 中的重规划滞回会按目标位移和最小重规划间隔限制 revision 增长，超过大位移阈值时才立即更新。

## 参考生成器把请求变成可执行参考

执行域拿到新的意图后，`FAircraftReferenceGenerator::SetIntent` 会创建或更新 `FAircraftTimedReferenceStrategy`。策略拥有 `FAircraftTimedReferencePolicy` 和一个 `FAircraftMotionPlan`。

计划构建在 `AircraftTimedReferencePolicy.cpp` 的 `BuildMotionPlan` 中按意图类型分派。

```cpp
Hold            → BuildHoldPlan
Route / Orbit   → BuildSpatialPlan
TimedTrajectory → BuildTimedPlan
Velocity        → 连续速度任务
```

`BuildSpatialPlan` 先让 `FAircraftSpatialPath::Build` 处理几何，再根据能力快照生成速度和时间样本。路径规划使用几何与时间分离的结构。空间曲线回答“经过哪里”，时间样本回答“什么时候经过，以及此刻的速度和加速度是多少”。

运行时由 `AircraftTimedReferenceStrategy::UpdateDeterministic` 推进计划时钟。对于 Route 和 Orbit，它会把当前质心投影到路径，并用轮廓误差调节进度缩放。误差大时减慢计划时钟，误差回落后再恢复。对于 TimedTrajectory，时间戳本身是权威，不做路径投影。Velocity 意图则通过速度和 jerk 限制持续推进。

最后，生成器给参考盖上这些身份信息。

- `IntentId` 和 `IntentRevision` 用来确认请求匹配
- `PlanRevision` 用来确认计划版本
- `StateSequence` 用来确认参考基于哪次状态
- `GeneratedAtSeconds` 与 `ValidUntilSeconds` 用来判断新鲜度

参考不满足身份、时间、有限数值或有效期检查时，会被丢弃，而不是把旧参考伪装成新输出。

## 导航避让是短时覆盖

`AircraftNavigation` 是无 World 所有权的纯算法模块。它接收同一批飞机快照，使用 `AircraftRvo3D::Solve` 计算下一步可行速度。空间树负责挑选邻机，半空间约束负责建立互惠避让速度。

求解器不会替外部系统寻找全局路线。外部导航提供者拥有世界查询和导航决策，AircraftLab 只消费带有意图身份和有效期的不可变引导。

`FAircraftGuidanceTrajectoryBuilder::BuildVelocityGuidance` 把一步可达速度扩展成带时间戳的短时轨迹。参考策略接收引导后会依次检查三件事。

1. 引导是否属于当前 `IntentId` 和 `IntentRevision`
2. 引导是否仍在有效时间内
3. 引导样本是否落在当前机体能力和意图限制内

检查通过时，参考会从名义轨迹渐入引导。检查失败时，策略会构造刹车参考。这样，导航系统暂时不可用时不会继续执行一个已经过期的速度。

到达分配器 `FAircraftArrivalAllocator` 只处理几何分配，不查询 World。它可以为多个飞机分配独占点、共享圆柱区或固定槽位。

## FlightController 后端怎样执行

`FAircraftSimulationProxy::TickPhysicsThread` 是物理驱动的入口。它先消费游戏线程发布的配置、意图、输入和导航引导，再读取当前 Chaos Body 的状态。

当运动意图有效时，Proxy 让 `FAircraftReferenceGenerator` 生成本物理子步的轨迹参考。然后 `FAircraftFlightControlSolver` 依次完成以下工作。

```text
ComputeVerticalControl
  → SolveAttitudeRates
  → ComputeBodyTorqueCommand
  → ControlAllocator.Allocate
  → RotorState.Update
  → ApplyRotorWrench
```

垂直通道把高度或垂直速度误差变成总距。水平通道把位置或速度误差变成期望水平加速度，再由 `AircraftAttitudeReference` 把它变成推力方向。姿态层使用四元数误差、参考模型和角速度目标。角速度 PID 输出归一化的滚转、俯仰和偏航控制指令。

控制分配器在物理子步内使用当前 Body 姿态和旋翼描述重建或读取分配缓存。旋翼运行时把归一化命令转换成转速、推力和反扭矩。Proxy 将合力和合力矩转换到 Chaos 使用的单位并施加给当前 Body。Chaos 负责刚体积分、接触和约束响应。

这条链路的实际调用点集中在 `AircraftSimulationProxy.cpp` 的 FlightController 分支，而不是 `UAutopilotComponent::TickComponent`。

## PhysicsConstraint 和 Kinematic 是同一计划的不同执行者

三种后端共享意图、能力快照和 MotionPlan，但不共享全部执行细节。

| 后端 | 参考推进 | 运动执行 | 旋翼响应是否影响运动 |
| --- | --- | --- | --- |
| FlightController | 物理子步 | 旋翼力、力矩和 Chaos | 是 |
| PhysicsConstraint | 物理子步 | 世界空间线性约束目标和姿态力矩 | 否 |
| Kinematic | 游戏线程 | 按参考应用组件变换，可选 Sweep | 否 |

PhysicsConstraint 仍然使用 Chaos，因此会参与碰撞和动态世界。但它不是“用旋翼模拟飞行”，而是用约束驱动位置并在物理线程执行姿态力矩。

Kinematic 不进入旋翼和 Chaos 飞控链。遇到阻塞时，组件把阻塞快照交给 Proxy，轨迹策略生成受阻版本的参考并制动。把 Kinematic 当作低成本的运动学执行选项，而不是 FlightController 的等价替代。

LOD 选择后端和碰撞预算。切换策略可以保留运动状态，也可以迁移后在切换点建立 Hold，具体语义由 `SetSimulationLODWithPolicy` 决定。切换后不会复制不同控制器内部的 PID 积分状态。

## 线程和生命周期边界

游戏线程负责 Actor、组件、资源、意图和配置事务。物理驱动的 PID、分配器、旋翼状态和轨迹推进位于 Chaos 回调的唯一执行域。Kinematic 的轨迹推进位于游戏线程。两者不会同时推进同一个运行时。

Proxy 使用输入临界区发布 Pending 数据，使用输出临界区提交 Latest 整帧快照。独立原子变量只能表示单个状态，不能替代多字段的一致快照。重建 PhysicsState 或 Constraint 时，需要先停止旧执行，再销毁、替换、重新绑定并恢复执行。不能把一个布尔标记当成完整生命周期事务。

## 诊断和验证应该看什么

AircraftLab 提供 `FAircraftDebugFrameSnapshot`，其中可以包含物理状态序列、后端状态、轨迹参考、计划样本、旋翼快照、控制分配、气动力、导航状态和任务诊断。

排查一架飞机时，建议按下面顺序对账。

1. `IntentId / IntentRevision` 是否相同
2. `PlanRevision` 是否对应当前计划
3. 参考的生成时间和有效期是否覆盖当前物理时间
4. 当前后端是否已经 Ready、Arm 和允许执行
5. 控制分配是否出现饱和或效能下降
6. 旋翼当前转速是否仍在跟随目标
7. Chaos Body 的实际状态是否被碰撞或外力改变

插件源码包含控制、导航、Dataflow、生命周期和预览相关的自动化测试。测试结果可以证明纯函数和契约满足断言，不能替代真实资产、真实碰撞场景、网络平滑和性能预算验收。

## 一张图记住整个系统

```text
Dataflow 配置图
  → AircraftAsset 编译出的 SimulationModel
  → UAutopilotComponent 持有 MovementIntent
  → ReferenceGenerator / TimedReferencePolicy 生成 MotionPlan
  → TimedReferenceStrategy 生成带身份和有效期的 TrajectoryReference
  → Proxy 根据后端选择执行方式
      ├─ FlightController → PID → 分配 → 旋翼 → Chaos
      ├─ PhysicsConstraint → 约束目标 → Chaos
      └─ Kinematic → 游戏线程变换与阻塞反馈
  → Diagnostics 快照与任务完成结果
```

如果你要继续读代码，推荐从 `AircraftRuntimeInterface` 的类型定义开始，然后按 `AutopilotComponent.cpp`、`AircraftReferenceGenerator.cpp`、`AircraftTimedReferencePolicy.cpp`、`AircraftTimedReferenceStrategy.cpp`、`FlightControlSolver.cpp`、`ControlAllocator.cpp`、`RotorModel.cpp` 和 `AircraftSimulationProxy.cpp` 的顺序阅读。

## 延伸查阅

- [四旋翼如何飞起来，从推力到控制器](./aircraftlab-flight-foundations.md)
- 插件运行时职责说明位于 `E:/UnrealProjects/GASP57/Plugins/AircraftLab/docs/RuntimeResponsibilities.md`
- 路径速度能力说明位于 `E:/UnrealProjects/GASP57/Plugins/AircraftLab/docs/FlightControllerRouteSpeedGuide.md`
