---
title: AircraftLab 无人机系统源码地图
contentRole: reference
excerpt: 以当前 AircraftLab 源码为准，按请求、计划、参考、执行和诊断五个阶段追踪完整数据流。
date: '2026-12-23'
category: Control
subtopic: ControlApplication
tags:
  - AircraftLab
  - 飞控
  - Chaos
  - Autopilot
  - 控制分配
  - Unreal Engine
readTime: 阅读约45分钟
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

这篇文章是技术源码地图。所有结论都以 AircraftLab 插件当前 checkout 为依据。文章按运行时数据流组织，而不是按目录罗列类名。每一节先说明职责，再给出关键类型、调用点和边界。

AircraftLab 是面向 Unreal 游戏运行时的旋翼飞行系统。它把任务请求转换为带时间和身份的运动参考，再由不同执行后端消费。FlightController 后端会继续执行串级飞控、控制分配、旋翼响应和 Chaos 施力。PhysicsConstraint 与 Kinematic 复用请求和参考生成，但运动执行方式不同。

## 模块职责先分开

源码中最重要的边界可以先用下表定位。

| 模块 | 主要职责 | 不应承担的职责 |
| --- | --- | --- |
| `AircraftRuntimeInterface` | 稳定的请求、状态、参考和后端契约 | 不执行物理积分 |
| `AircraftAutopilot` | MovementIntent 生命周期、路径计划、时间化参考 | 不查 World，不直接施力 |
| `AircraftNavigation` | ORCA、邻居筛选、短时速度引导、到达分配 | 不负责全局路径搜索 |
| `Aircraft` | PID、姿态参考、控制分配、旋翼和气动力数学 | 不持有 Actor 任务，不决定 LOD |
| `AircraftAssetDataflowNodes` | Dataflow 配置节点 | 不保存运行时状态 |
| `AircraftAssetEngine` | 资产编译、组件生命周期、Proxy 编排、后端执行 | 不把编辑器对象带入物理子步 |
| `AircraftDiagnostics` | 读取快照、日志和性能统计 | 不取得控制权 |

推荐的源码阅读顺序是“请求 → 传输 → 参考 → 执行 → 诊断”。只按文件夹顺序阅读，容易把规划职责误认为控制职责。

## 当前能力和明确边界

### 源码已经实现的能力

- `Hold`、`Velocity`、`Route`、`Orbit`、`TimedTrajectory` 五类运动意图
- 每个请求的 `Handle`、`IntentRevision`、超时、取消、替换和完成事件
- 航点重采样、路径平滑、C2 五次空间曲线和弧长查询
- 基于速度、加速度、制动、jerk、曲率、竖直速度和航向限制的时间化计划
- 位置、速度、垂直速度、姿态和角速度的串级控制
- 悬停推力估计、线性阻力前馈、角阻尼前馈和多层积分抗饱和
- 任意旋翼布局的控制效率矩阵、阻尼伪逆和主动集边界锁定
- 旋翼效能变化、物理效果干扰、三种执行后端和运行诊断快照
- 纯算法形式的 3D ORCA、邻机范围查询、到达点分配和短时速度引导

### 不能写成已经实现的能力

- 全局路径搜索和导航数据构建。插件消费外部系统提供的路径点
- 完整环境避障。`AircraftNavigation` 主要处理参加求解的飞机之间的速度冲突
- 真实飞行器级别的桨叶元素、入流、地效、电池电压和旋翼互扰
- 以有界二次规划为基础的故障可飞性证明。当前控制分配器是阻尼伪逆加逐步锁定饱和旋翼
- 完整 MPCC 控制器和预测求解器。现行轨迹运行时由 `AircraftReferenceGenerator`、`AircraftTimedReferencePolicy` 和 `AircraftTimedReferenceStrategy` 负责

这些边界不是文档上的保守措辞，而是模块所有权和当前调用链的结果。外部系统可以提供路径和导航引导，但不能把外部结果伪装成 AircraftLab 已经执行的物理状态。

## Dataflow 配置如何进入运行时

AircraftLab 不把机型参数散落在 Actor 组件中。编辑器中的 Dataflow 节点写入 Collection，Terminal 节点将 Collection 编译成只读运行时模型。

```text
SkeletalMesh / PhysicsAsset
  → Dataflow Source
  → Frame、Motion、Rotor、Controller、LOD 配置
  → AircraftAsset Terminal
  → UAircraftAsset::Build
  → CompileAndCommitAircraftState
  → FAircraftSimulationModel
  → UAircraftComponent
  → FAircraftSimulationProxy
```

### 配置阶段做什么

资产编译阶段会检查资源、RootBone、旋翼安装信息、帧绑定、控制器配置和 LOD 分支。配置节点失败时保留输入 Collection，避免一次无效节点把作者数据清空。

运行时 Proxy 消费解析完成的 `FAircraftSimulationModel`。物理子步不会查找 Actor、遍历 Dataflow 图或读取编辑器 UObject。这样做的直接结果是，运行时执行的输入是确定的值快照，而不是编辑器对象的临时状态。

### 共同配置和后端专属配置

`AircraftMotionConfig` 保存三个后端都需要的运动限制，例如水平和垂直速度、加速度、jerk、最大倾角以及角运动限制。FlightController、PhysicsConstraint 和 Kinematic 再分别读取自己的执行参数。

有效能力不是某一个节点的原始数值，而是多层限制取交集后的结果。

```text
任务软限制
  ∩ Dataflow Motion 限制
  ∩ 当前 LOD / 后端权限
  ∩ 旋翼效能和推力余量
  = DynamicCapabilitySnapshot
```

## MovementIntent 是请求，不是控制器

### 请求类型

`AircraftMovementIntent.h` 定义了五种请求。

| 类型 | 主要数据 | 是否有位置路径 |
| --- | --- | --- |
| `Hold` | 世界空间保持位置或目标 Actor | 通常有 |
| `Velocity` | 世界空间或控制航向坐标中的速度 | 没有位置外环 |
| `Route` | 世界空间航点数组和闭合标志 | 有 |
| `Orbit` | 中心、半径和角速度 | 有隐含圆路径 |
| `TimedTrajectory` | 带时间戳的位置、速度、加速度和航向样本 | 时间戳权威 |

每种请求还携带运动软限制、航向目标、完成策略和超时。软限制不能突破当前机体能力。零值是否表示禁用或不允许使用，要按对应字段和求解器语义理解，不能全局统一解释。

### 提交和替换

`UAutopilotComponent` 在游戏线程拥有唯一权威 MovementIntent。

```text
SubmitXxxIntent
  → BuildIntent
  → AcquireFlightControl
  → 中断当前 ActiveHandle
  → 分配新的 Handle.Id
  → 增加 IntentRevision
  → ResolveActorTargets
  → 广播 Accepted
  → Proxy 下一次消费
```

提交新请求时，组件先检查自动驾驶是否激活以及当前配置是否支持该请求。已有请求会收到 `Interrupted / Replaced`。同步广播允许监听者在回调里提交更晚的新请求，因此替换流程会再次校验当前 Handle 和 revision，避免外层请求覆盖回调里已经接管控制权的新请求。

### Actor 目标不是跨线程指针

`Hold`、`Orbit` 和朝向目标可以引用 Actor。`ResolveActorTargets` 在游戏线程读取 Actor 的位置，写入无指针的 `ResolvedIntent`，然后清除跨线程快照中的弱指针。

移动 Actor 不会每帧强制完整重规划。代码记录上一次 bump 的锚点，只有位移超过 `ActorTargetReplanDistanceCm` 并满足最小重规划间隔时才增加 revision。超过四倍滞回距离的快速移动可以立即 bump。这个机制同时控制跟随目标的计算量和计划版本增长。

### 完成不是一个位置比较

`UpdateCompletion` 会读取当前状态和与当前 Intent 匹配的 TrajectoryReference。Stop 模式至少需要同时满足：

- 计划进度已经完成
- 水平和垂直位置误差在容差内
- 水平和垂直速度在终止阈值内
- 朝向误差在容差内
- 条件持续满足 `StableTimeSeconds`

`PathProgress` 到达 1 并不意味着飞机已经到达。避障绕行或轨迹投影可能让进度先完成，代码仍要检查空间误差。PassThrough 模式在位置和路径完成后会创建速度延续意图，把退出速度交给后续执行。

## ReferenceGenerator 如何建立计划

### 计划构建分派

`FAircraftReferenceGenerator::SetIntent` 创建或更新 `FAircraftTimedReferenceStrategy`。策略拥有 `FAircraftTimedReferencePolicy` 和 `FAircraftMotionPlan`。

计划构建在 `AircraftTimedReferencePolicy.cpp` 的 `BuildMotionPlan` 中按类型分派。

```text
Hold
  → BuildHoldPlan

Route / Orbit
  → BuildSpatialPlan

TimedTrajectory
  → BuildTimedPlan

Velocity
  → 连续速度任务，不建立位置路径
```

如果 Hold 目标和当前质心距离足够大，`BuildHoldPlan` 会把它转成一条从当前状态到目标的空间计划。距离很小时则可以直接建立持续保持样本。

### 任务限制和能力限制如何合并

`ApplyCapabilityLimits` 将任务软限制和 `FAircraftDynamicCapabilitySnapshot` 逐项取较小值。参与合并的字段包括水平速度、水平加速度、水平减速度、jerk、垂直速度、垂直加速度、垂直 jerk 以及 Yaw 角运动限制。

计划构建时还会考虑倾角造成的水平加速度上限。

$$
a_{tilt}=g\tan(\theta_{max})
$$

如果机体有倾角限制，水平控制能力至少要满足

$$
a_{horizontal}\le\min(a_{configured},a_{tilt})
$$

这就是为什么把 Motion 节点的水平加速度改大，并不保证路线实际更快。

### 空间路径和时间样本分离

`BuildSpatialPlan` 先构建几何路径，再在路径弧长上生成时间样本。几何路径回答“经过哪里”，时间样本回答“什么时候经过，以及此刻的速度和加速度是多少”。

每个 `FAircraftMotionPlanSample` 包含时间、弧长、原始 Route 弧长、位置、速度、加速度、Yaw 和 YawRate。

路径采样还会计算切线和曲率。曲率为 $\kappa$、路径速度为 $v$ 时，法向加速度近似为

$$
a_n=\kappa v^2
$$

因此弯道速度不能只由全局最高速度决定。计划会同时检查曲率加速度、可用推力、倾角、最大垂直加速度、阻力和任务的水平与垂直速度限制。

### 路径速度包络

计划的速度上限来自多个来源。

```text
CruiseSpeed
  → 任务水平速度
  → 曲率加速度上限
  → 推力和倾角能力
  → 垂直上升 / 下降速度
  → 空气阻力和相对气速
  → 剩余距离的制动速度
```

对路径剩余距离 $d$ 和可用切向减速度 $a_b$，最简单的停车速度上界是

$$
v_{stop}\le\sqrt{2a_b d}
$$

当前实现还会考虑 jerk 和电机响应造成的制动延迟，因此实际包络会比这个理想式更保守。速度包络完成后，代码通过前向、后向和 jerk 传播修正相邻样本，直到满足加速度变化约束或达到最大迭代次数。

### TimedTrajectory 会拒绝不合法样本

`BuildTimedPlan` 不会盲目接受外部给出的时间轨迹。它会检查时间递增、水平和垂直速度、水平和垂直加速度、jerk、Yaw 加速度以及相邻位置段的速度斜率。

因此 TimedTrajectory 的时间戳是权威时钟，但它仍必须符合当前任务限制和机体能力。超过能力的作者轨迹会构建失败，而不是在执行阶段偷偷突破限制。

## TimedReferenceStrategy 如何推进参考

### 物理后端和运动学后端共用确定性跟踪

`UpdatePhysicalReference` 和 `UpdateKinematic` 最终都会调用 `UpdateDeterministic`。参数 `bUseDynamics` 区分是否把动态前馈加入参考。这样三个后端可以共享同一套计划时钟、身份字段和路径进度语义，同时保留各自的运动执行方式。

### Route / Orbit 的路径投影

对于空间计划，策略会把当前质心投影到路径上，得到投影点、路径距离和切线。然后用轮廓误差调节计划时钟。

设轮廓误差为 $e_c$，配置的 governor 尺度为 $s$，目标进度倍率为

$$
q=\frac{1}{1+(e_c/s)^2}
$$

`ProgressScale` 会用响应速率平滑地逼近 $q$。误差增大时，计划时钟减慢。误差恢复时，时钟逐步恢复。这个机制是在时间轴上减速，不是改变几何路径，也不是重新求解一个 MPCC。

### TimedTrajectory 不做空间投影

TimedTrajectory 的时间戳本身是权威。策略按 `PlanTimeSeconds` 采样，不用当前质心投影去修改时间。这样可以保证作者给出的时间关系不会被路径投影重新解释。

### 引导覆盖的顺序

基础参考生成后，策略才处理导航引导。

```text
名义参考 NominalReference
  → 引导身份校验
  → 时间新鲜度校验
  → 能力和任务限制校验
  → 有效引导渐入或直接刹车
  → 最终 TrajectoryReference
```

`NominalReference` 是路径计划和进度调节的结果。`TrajectoryReference` 是导航校验、混合或刹车后的实际参考。导航模块不能把 final 结果递归当成新的 nominal 输入。

有效引导通常会在约 0.2 秒窗口内渐入。显式 Brake、引导过期、Intent 不匹配、样本非法或能力校验失败时，策略会直接构造刹车参考。这样，导航系统短暂失效时不会继续执行一个已经过期的速度。

## Navigation 只提供短时引导

`AircraftNavigation` 是无 World 所有权的算法模块。它接收同一批飞机快照，由空间树筛选邻机，再使用 `AircraftRvo3D::Solve` 建立互惠速度半空间并计算下一步可行速度。

它不负责以下工作。

- 查询 NavMesh 或碰撞世界
- 生成从起点到终点的全局路线
- 决定 Gameplay 任务的生命周期
- 直接写入 AircraftLab 的刚体状态

`FAircraftGuidanceTrajectoryBuilder::BuildVelocityGuidance` 将一步速度扩展成带时间戳的短时轨迹。策略会校验 `SourceIntentId`、`SourceIntentRevision`、生成时间、有效时间以及样本是否在当前能力范围内。`FAircraftArrivalAllocator` 只负责几何上的独占点、共享圆柱区和固定槽位分配，不查询 World。

## FlightController 的物理子步调用链

`FAircraftSimulationProxy::TickPhysicsThread` 是物理驱动入口。源文件顶部的注释已经给出了执行顺序，实际链路可以展开为下面九步。

1. 在输入临界区消费游戏线程提交的摇杆、MovementIntent、导航引导、旋翼效能和配置更新
2. 处理 Arm、EmergencyStop、SimulationEnabled 和 Suspension 执行门
3. 从 Chaos Body 读取位置、速度、姿态、角速度和接触状态
4. 刷新 `FAircraftDynamicCapabilitySnapshot`
5. 让 `FAircraftReferenceGenerator` 为本物理子步生成参考
6. 让 `FAircraftFlightControlSolver` 计算垂直、水平、姿态和角速度控制量
7. 让 `FAircraftControlAllocator` 得到每个旋翼的归一化命令
8. 让 `FAircraftRotorRuntimeState::Update` 生成实际推力和反扭矩
9. 通过 `ApplyRotorWrench` 将合力与合力矩注入 Chaos，并发布诊断快照

飞控求解器的核心调用顺序是

```text
ComputeVerticalControl
  → ComputeDesiredHorizontalAcceleration
  → SolveAttitudeRates
  → ComputeBodyTorqueCommand
  → ControlAllocator.Allocate
  → RotorState.Update
  → ApplyRotorWrench
```

`UAutopilotComponent::TickComponent` 只负责游戏线程请求、Actor 目标解析、完成判定和状态广播。它不是物理积分入口，也不是飞控求解器的替代品。

## FlightController 内部控制量的单位和顺序

### 垂直通道

高度或垂直速度误差最终变成归一化总距。悬停总距是基准，垂直速度 PID 给出修正，参考控制加速度和动态前馈给出预期的总距比例。

### 水平通道

位置环输出速度目标，速度环输出水平加速度。水平加速度会受任务限制、Motion 限制、阻尼可达速度和倾角限制共同约束。被裁剪的加速度会回传给积分器。

### 姿态和角速度通道

水平加速度被转换为目标推力方向。姿态参考使用四元数误差和参考模型生成期望机体角速度。角速度 PID 使用机体系实测角速度产生 Roll、Pitch、Yaw 归一化控制请求。角阻尼前馈和当前力矩权限也会参与这一层。

### 控制分配和旋翼

分配器将总距和三轴控制量映射到旋翼，处理矩阵的阻尼、效率变化和 `[0,1]` 饱和。旋翼模型再处理指令斜率、RPM、一阶响应、平方推力和反扭矩。控制量的每一层都可能降低最终可实现的力和力矩。

## 三种执行后端不是同一件事

三种后端共享 MovementIntent、能力快照和 MotionPlan，但执行细节不同。

| 后端 | 参考推进 | 运动执行 | 旋翼响应是否决定运动 |
| --- | --- | --- | --- |
| FlightController | 物理子步 | 旋翼力、力矩和 Chaos 积分 | 是 |
| PhysicsConstraint | 物理子步 | 世界空间线性约束目标和姿态驱动 | 否 |
| Kinematic | 游戏线程 | 直接应用组件位姿，可选 Sweep | 否 |

### PhysicsConstraint

Constraint 后端仍然参与 Chaos 碰撞和动态世界，但它使用刚体线性和角驱动目标，不经过逐旋翼 RPM 和反扭矩模型。约束驱动能力受线性频率、阻尼、力权限、力矩权限和求解器稳定性影响。

### Kinematic

Kinematic 后端在游戏线程应用下一姿态目标。它可以使用 Sweep 检测阻塞。遇到阻塞时，`UpdateKinematicObstructed` 会冻结或调整轨迹游标，构造受阻刹车参考，而不是继续把组件穿过碰撞体。

Kinematic 的阻塞结果和 FlightController 的受力碰撞结果不等价。前者首先反映位移查询和 Sweep 的执行结果，后者反映 Chaos 刚体接触、冲量和外力后的状态。

### LOD 切换

`SetSimulationLODWithPolicy` 选择新的 LOD 和迁移策略。

- `PreserveMotion` 迁移实际姿态和速度，继续当前请求
- `PreserveMotionAndHold` 迁移状态并在切换点中断原请求、建立 Hold
- `ReinitializePhysics` 按重建路径恢复物理状态，不主动创建 Hold

切换后不会直接复制另一个执行后端内部的 PID 积分状态。共享的是公开运动状态和请求语义，内部控制器状态由新执行路径重新建立。

## 线程、邮箱和重建事务

### 输入和输出的所有权

游戏线程向 `FAircraftSimulationProxy` 写入 Pending 输入，使用 `InputCriticalSection` 保护。执行域消费后，将完整诊断帧写入 Latest 输出，并使用 `OutputCriticalSection` 供游戏线程读取。

```text
Game Thread
  → PendingMovementIntent
  → PendingNavigationGuidance
  → PendingSimulationModel
  → PendingRotorEffectiveness

Execution Domain
  → Consume input mailbox
  → Advance exactly one backend
  → Publish one coherent diagnostic frame

Game Thread readers
  ← Latest state / reference / diagnostics
```

单个原子布尔值只能表达一个开关，不能代表 MovementIntent、PlanRevision、状态序列和后端状态已经组成一致快照。

### 三个后端不能同时推进同一运行时

FlightController 和 PhysicsConstraint 的推进发生在物理执行域。Kinematic 的轨迹推进发生在游戏线程。LOD 热切换时必须先停止旧执行、失效旧后端、销毁或替换物理状态，再绑定新后端并恢复执行。不能让旧 Proxy 和新 Proxy 同时推进同一条轨迹。

### 配置重建顺序

完整重建需要保留原来的事务顺序。

```text
禁用执行
  → 失效旧后端
  → 销毁约束或 PhysicsState
  → 按策略替换 Proxy
  → 同步 SimulationModel 与物理状态
  → 按策略恢复姿态和速度快照
  → 恢复执行门
```

把一个 `bRebuildPending` 布尔值误当成完整生命周期事务，会造成旧句柄仍在施力、输出快照属于旧代理或新配置尚未完整提交等问题。

## 诊断字段应该如何对账

AircraftLab 提供 `FAircraftDebugFrameSnapshot`，可以包含物理状态、后端状态、轨迹参考、计划样本、旋翼快照、控制分配、气动力、导航状态和任务结果。

排查一架飞机时，按以下顺序对账。

1. `IntentId / IntentRevision` 是否一致
2. `PlanRevision` 是否对应当前请求和当前能力
3. `StateSequence` 是否是当前执行域的状态序列
4. `GeneratedAtSeconds / ValidUntilSeconds` 是否覆盖当前执行时钟
5. `bReferenceGenerationReady` 和 `bReferenceFresh` 是否为真
6. `PathTrackingState` 是否进入 `ContourLimited`
7. 名义参考和最终参考的速度、加速度是否发生导航覆盖或刹车
8. 旋翼效能和控制分配是否报告饱和、权限下降或轴不可控
9. 目标 RPM、当前 RPM、实际推力是否存在明显滞后
10. Chaos Body 是否被接触、约束、外部效果或暂停状态改变

`ContourErrorCm` 表示相对路径投影的横向误差，`LagErrorCm` 表示沿路径切线的滞后。两者不能用最终位置误差替代。参考位置误差、当前速度、分配后的 wrench 和实际旋翼 wrench 也必须分别记录，才能区分规划问题、控制问题和物理响应问题。

## 源码测试能证明什么

插件源码包含 Dataflow、自动驾驶、控制器、导航、生命周期、物理效果、预览和性能相关的自动化测试。它们可以证明纯函数、契约和边界断言满足预期。

测试不能单独证明以下内容。

- 真实资产的 PhysicsAsset 和 RootBone 设置正确
- 真实关卡的碰撞响应符合设计
- 高速 LOD 切换没有视觉或网络问题
- 旋翼推力和空气阻力参数已经适合目标机型
- PIE、联网和性能预算已经验收

技术文档中的“源码存在”与“场景表现已经验收”必须分开写。前者由类型、调用链和自动化测试支持，后者需要 Unreal 场景、日志和性能证据。

## 建议的完整阅读路径

```text
AircraftRuntimeInterface
  ├─ AircraftMovementIntent.h
  ├─ AircraftAutopilotTypes.h
  └─ AircraftNavigationGuidance.h

AircraftAutopilot
  ├─ AutopilotComponent.cpp
  ├─ AircraftReferenceGenerator.cpp
  ├─ AircraftTimedReferencePolicy.cpp
  └─ AircraftTimedReferenceStrategy.cpp

Aircraft
  ├─ FlightControlSolver.cpp
  ├─ ControlAllocator.cpp
  ├─ RotorModel.cpp
  └─ AircraftAerodynamics.cpp

AircraftAssetEngine
  ├─ AircraftAsset.cpp
  ├─ AircraftComponentMovement.cpp
  ├─ AircraftComponentConstraint.cpp
  ├─ AircraftComponentKinematic.cpp
  └─ AircraftSimulationProxy.cpp
```

如果只想追踪一次 FlightController 物理更新，阅读顺序是 `AircraftMovementIntent.h`、`AutopilotComponent.cpp`、`AircraftTimedReferencePolicy.cpp`、`AircraftTimedReferenceStrategy.cpp`、`FlightControlSolver.cpp`、`ControlAllocator.cpp`、`RotorModel.cpp` 和 `AircraftSimulationProxy.cpp`。

## 延伸查阅

- [四旋翼如何飞起来，从推力到控制器](./aircraftlab-flight-foundations.md)
- 插件运行时职责说明位于 插件内的 `docs/RuntimeResponsibilities.md`
- 路径速度能力说明位于 插件内的 `docs/FlightControllerRouteSpeedGuide.md`
