---
title: UE 动画节点：动力学与物理空间
excerpt: 查阅动力学节点、RigidBody 与根骨及空间转换相关参考。
date: '2026-06-25'
category: Animation
subtopic: AnimationFoundation
tags:
  - UE5
  - 动画
  - IK
readTime: 阅读约15分钟
kind: source
level: intermediate
pageType: source-analysis
aliases: []
prerequisites:
  - ue-animation-node-math
nextArticles: []
related:
  - ue-animation-node-math
sources: []
reviewStatus: review
readingOrder: 47
---

动画中的动力学节点将骨骼姿态、约束或物理状态结合，空间和更新时序对结果有直接影响。本篇保留动力学节点、RigidBody 及相关空间参考的原有公式和源码说明。

## 动力学类节点

### SpringBone（弹簧骨骼）

**文件**：`AnimGraphRuntime\Public\BoneControllers\AnimNode_SpringBone.h`

#### 数学原理

弹簧-阻尼系统，**半隐式（辛）欧拉积分**，固定 120Hz 子步。

运动方程（质量 $m=1$ 隐含，$\vec x_{rest}$ = 静止位置 = 动画位置）：

$$
m\ddot{\vec x} + c\dot{\vec x} + k(\vec x - \vec x_{rest}) = 0
$$

即：

$$
\vec F_{spring} = k\cdot(\vec x_{rest} - \vec x) = k\cdot\vec E \quad(\text{Error } \vec E)
$$

$$
\vec F_{damp} = -c\cdot\dot{\vec x}, \qquad \vec a = \vec F_{spring} - \vec F_{damp} = k\vec E - c\vec v
$$

**半隐式欧拉积分**（先更新速度，再用新速度更新位置，比显式欧拉稳定）：

$$
\boxed{\;\vec v_{n+1} = \vec v_n + \vec a \cdot \Delta t, \qquad \vec x_{n+1} = \vec x_n + \vec v_{n+1} \cdot \Delta t\;}
$$

**临界阻尼**：理论上 $c_{crit} = 2\sqrt{k\,m} = 2\sqrt{k}$。代码未显式计算，而是用经验钳制：当 $c > 1/\Delta t$ 时按比例缩放加速度，防止变帧率下阻尼发散：

$$
\text{if } c > \frac{1}{\Delta t}: \quad \vec v \mathrel{+}= \frac{1/\Delta t}{c}\cdot \vec a\cdot\Delta t
$$

位移球面投影上限：当 $\|\vec x - \vec x_{rest}\| > \text{MaxDisplacement}$，投影回 $\vec x_{rest} + \text{MaxDisplacement}\cdot\hat d$ 球面。

#### 核心代码

```cpp
// AnimNode_SpringBone.cpp —— 弹簧-阻尼 + 半隐式欧拉
FVector const Error        = (TargetPos - BoneLocation);        // x_rest - x
FVector const DampingForce = SpringDamping * BoneVelocity;      // c * v
FVector const SpringForce  = SpringStiffness * Error;           // k * Error
FVector const Acceleration = SpringForce - DampingForce;        // a = k*x - c*v

// 速度积分(半隐式), 带变帧率阻尼安全钳制
double const CutOffDampingValue = 1.0 / FixedTimeStep;           // 阻尼稳定上限 = 1/dt
if (SpringDamping > CutOffDampingValue) {
    double const SafetyScale = CutOffDampingValue / SpringDamping;
    BoneVelocity += SafetyScale * (Acceleration * FixedTimeStep);
} else {
    BoneVelocity += (Acceleration * FixedTimeStep);             // v += a*dt
}

// 位置积分(用更新后的速度)
BoneLocation += (BoneVelocity * FixedTimeStep);                  // x += v_new*dt
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `SpringStiffness`（默认 50.0） | 弹簧刚度 $k$ |
| `SpringDamping`（默认 4.0） | 阻尼系数 $c$ |
| `MaxDisplacement` / `bLimitDisplacement` | 位移球面投影上限 |
| `ErrorResetThresh`（默认 256.0） | 误差重置阈值，超出复位（捕捉传送） |
| `FixedTimeStep = (1/120)*TimeDilation` | 固定 120Hz 子步 |
| `bTranslateX/Y/Z`、`bRotateX/Y/Z` | 通道过滤 |

---

### Trail（拖尾骨骼链）

**文件**：`AnimGraphRuntime\Public\BoneControllers\AnimNode_Trail.h`

#### 数学原理

这是**位置约束链（PBD 风格弛豫）**，不是力/积分。每帧每个子点：

1. 把上一帧位置经 `OldToNewTM` 变换到当前 component 空间（继承基座运动）；
2. 计算目标位置：$\vec P_{tgt} = \vec P_{parent} + (\vec P_{i}^{anim} - \vec P_{i-1}^{anim})$（父点当前位置 + 参考姿态下的骨向量）；
3. 用指数衰减逼近（等价一阶低通滤波）：

$$
\text{corr} = \text{clamp}(\Delta t \cdot \text{speed} \cdot \text{scale},\ 0,\ 1)
$$

$$
\boxed{\;\vec P_i^{new} = \vec P_i + \text{corr}\cdot(\vec P_{tgt} - \vec P_i)\;}
$$

这等价于 $x(t+\Delta t) = x(t) + (1 - e^{-k\Delta t})(\text{target} - x)$ 的线性化，决定拖尾"滞后"程度。

4. **拉伸约束**：把点投影回以父点为圆心、半径 $l_{ref} + \text{StretchLimit}$ 的球面，保持链长：

$$
\text{if } \|\vec P_i - \vec P_{i-1}\| - l_{ref} > \text{StretchLimit}: \quad \vec P_i = \vec P_{i-1} + \hat d\cdot(l_{ref} + \text{StretchLimit})
$$

#### 核心代码

```cpp
// AnimNode_Trail.cpp —— 逐点位置约束
for (int32 i = 1; i < ChainBoneIndices.Num(); i++) {
    FVector ParentPos     = TrailBoneLocations[i - 1];
    FVector TargetDelta   = (ChildAnimPos - ParentAnimPos);      // 参考姿态 offset
    FVector ChildTarget   = ParentPos + TargetDelta;            // 子目标 = 父 + 偏移
    FVector Error         = (ChildTarget - ChildPos);
    // 弛豫: 按速度逐帧逼近, correction ∈ [0,1]
    const float Correction = FMath::Clamp(TimeStep * SpeedScale *
        PerJointTrailData[i].TrailRelaxationSpeedPerSecond, 0.f, 1.f);
    TrailBoneLocations[i] = ChildPos + (Error * Correction);     // 朝目标 lerp
}

// 拉伸约束: 投影回球面
if (bLimitStretch) {
    double RefPoseLength = TargetDelta.Size();
    double CurrentLength = (TrailBoneLocations[i] - TrailBoneLocations[i-1]).Size();
    if (CurrentLength - RefPoseLength > StretchLimit) {
        FVector CurrentDir = (TrailBoneLocations[i] - TrailBoneLocations[i-1]) / CurrentLength;
        TrailBoneLocations[i] = TrailBoneLocations[i-1] + CurrentDir * (RefPoseLength + StretchLimit);
    }
}
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `ChainLength`（默认 2） | 链长度 |
| `TrailRelaxationSpeed`（FRuntimeFloatCurve，沿链插值） | 每点弛豫速度（根→末），决定滞后程度 |
| `RelaxationSpeedScale`（默认 1.0） | 全局缩放 |
| `StretchLimit` / `bLimitStretch` | 拉伸上限（球面投影半径增量） |
| `FakeVelocity` | 模拟惯性的人为速度 |
| `RotationLimits[]` / `PlanarLimits[]` | 角度/平面碰撞约束 |

---

### AnimDynamics（动画动力学）

**文件**：`AnimGraphRuntime\Public\BoneControllers\AnimNode_AnimDynamics.h`
求解器：`Engine\Private\Animation\AnimPhysicsSolver.cpp`（基于 Stan Melax 的 sandbox 物理代码）

#### 数学原理

局部空间刚体仿真。状态为位置 $\vec x$、朝向 $q$（四元数）、线动量 $\vec P$、角动量 $\vec L$；自旋 $\vec\omega = I_{world}^{-1}\cdot\vec L$（$I$ 为惯量张量）。

**阻尼**（指数衰减，帧率无关）：$\vec P \mathrel{*}= (1-c)^{\Delta t}$，$\vec L \mathrel{*}= (1-c)^{\Delta t}$。

**力积分**（前向欧拉）：$\vec P \mathrel{+}= \vec F\cdot\Delta t$（$\vec F = m\vec g$ 等）。

**位置积分**（半隐式欧拉）：$\vec x_{n+1} = \vec x_n + \vec P_n \cdot m^{-1}\cdot\Delta t$。

**朝向积分**（四元数 RK4）：四元数微分方程 $\dot q = \tfrac{1}{2}\,\omega_{quat}\cdot q$，其中 $\omega_{quat} = (0,\vec\omega)$。

$$
\frac{dq}{dt} = \frac{1}{2}\,\Omega(\vec\omega)\, q, \qquad \Omega = \begin{pmatrix}0 & -\omega_x & -\omega_y & -\omega_z \\ \omega_x & 0 & \omega_z & -\omega_y \\ \omega_y & -\omega_z & 0 & \omega_x \\ \omega_z & \omega_y & -\omega_x & 0\end{pmatrix}
$$

经典四阶 Runge-Kutta：

$$
k_1 = f(q,\ \vec L),\quad k_2 = f(q + \tfrac{\Delta t}{2}k_1,\ \vec L),\quad k_3 = f(q + \tfrac{\Delta t}{2}k_2,\ \vec L),\quad k_4 = f(q + \Delta t\, k_3,\ \vec L)
$$

$$
q_{n+1} = \text{normalize}\!\left(q_n + \frac{\Delta t}{6}(k_1 + 2k_2 + 2k_3 + k_4)\right)
$$

**Sequential Impulse（顺序冲量法）约束求解**：迭代求解线性/角度 limit。每个约束计算冲量 $\vec j$：

$$
\vec v_{contact} = \vec\omega \times \vec r + \vec P\cdot m^{-1}, \qquad \vec j = \text{InverseInertiaImpulse}\cdot\Delta\vec v
$$

$$
\vec P \mathrel{+}= \vec j, \qquad \vec L \mathrel{+}= \vec r \times \vec j
$$

Pre/Post 两阶段，Post 阶段 `RemoveBias` 去除为满足约束引入的伪速度防抖。

**弹簧力**：线性弹簧 $F = -k\cdot|\vec x|$，角弹簧 $\tau = -k\cdot\theta$（$\theta$ 由 `FindBetween` 求轴-角）。

#### 核心代码

```cpp
// AnimPhysicsSolver.cpp —— 四元数 RK4 积分
// dq/dt = 0.5 * omega(quat) * q,  omega = I^-1 * L
FVector HalfSpin = (OrientAsMatrix * InverseTensor * OrientAsMatrix.Transpose())
                   .TransformVector(AngularMomentum) * 0.5f;
FQuat SpinQuat(HalfSpin.X, HalfSpin.Y, HalfSpin.Z, 0.0f);
return SpinQuat * NormalisedOrient;     // dq

// 经典四阶 Runge-Kutta
FQuat d1 = DiffQ(q,         I, L);
FQuat d2 = DiffQ(q+d1*(dt/2), I, L);
FQuat d3 = DiffQ(q+d2*(dt/2), I, L);
FQuat d4 = DiffQ(q+d3*dt,     I, L);
return (q + d1*(dt/6) + d2*(dt/3) + d3*(dt/3) + d4*(dt/6)).GetNormalized();
```

```cpp
// AnimPhysicsSolver.cpp —— 动量积分 + Sequential Impulse
// 1) 力/阻尼/重力积分到动量
float LinearDampingLeftOver = FMath::Pow(1.0f - LinearDampingForBody, DeltaTime);  // 指数阻尼
InBody->LinearMomentum *= LinearDampingLeftOver;
InBody->LinearMomentum += Force * DeltaTime;          // P += F*dt

// 2) 弹簧力
for(Spring) Spring.ApplyForces(dt);

// 3) Pre-iterations: 约束求解(冲量法)
for(Iteration < NumPreIterations)  { for(Limit) CurrentLimit.Iter(dt); }
// 4) 用解算后的动量前向欧拉更新位姿
for(Body) CalculateNextPose(dt, Body);
// 5) RemoveBias 清掉仅为满足约束而加的速度, 防抖
// 6) Post-iterations 再迭代
for(Iteration < NumPostIterations) { for(Limit) CurrentLimit.Iter(dt); }
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `LinearSpringConstant` / `bLinearSpring` | 线性弹簧 $k$（按 `*Scale` 缩放） |
| `AngularSpringConstant` / `bAngularSpring` | 角弹簧 $k$（按 `*Scale³` 缩放） |
| `LinearDampingOverride` / `AngularDampingOverride`（默认 0.7） | 阻尼 |
| `GravityScale` / `GravityOverride` | 重力 |
| `NumSolverIterationsPreUpdate`（默认 4）/ `NumSolverIterationsPostUpdate`（默认 1） | 约束迭代次数 |
| `SimulationSpace` | 仿真空间（Component/Actor/World/RootRelative/BoneRelative） |
| `SphericalLimits` / `PlanarLimits` / `ConstraintSetup` | 球面/平面/锥角/扭转约束 |
| `WindScale` / `bEnableWind` | 风力 |

## RigidBody 与空间/根骨节点

### RigidBody（刚体物理节点）

> 源码：`AnimGraphRuntime\Private\BoneControllers\AnimNode_RigidBody.cpp`、`RigidBodyNodeShared.cpp`

RigidBody 节点使用 `ImmediatePhysics`（基于 Chaos 物理引擎）进行实时刚体模拟，将动画骨骼作为运动学目标，对需要模拟的骨骼施加物理动力学。

#### 数学原理

**1. 运动学 vs 动力学体**

- **运动学体（Kinematic）**：未在 `SimulatedBones` 列表中的骨骼，直接由动画驱动，作为物理模拟的目标位置。
- **动力学体（Dynamic）**：在 `SimulatedBones` 中的骨骼，由物理引擎模拟，受重力、约束、外力影响。

**2. 模拟空间转换**

物理模拟在独立的模拟空间中进行，需要将组件空间变换转换到模拟空间：

- **Component Space**：模拟空间 = 组件空间，直接使用。
- **World Space**：模拟空间 = 世界空间，需乘以组件世界变换。
- **BaseBone Space**：模拟空间以某根骨骼为原点，需相对变换。

**3. 物理求解**

调用 `PhysicsSimulation->Simulate_AssumesLocked`，内部使用 Sequential Impulse（顺序冲量法）迭代求解约束（与 AnimDynamics 类似），包括：
- 球面约束（Spherical Limits）：限制骨骼到某点的距离
- 平面约束（Planar Limits）：限制骨骼在某平面一侧
- 锥角约束（Angular Limits）：限制旋转范围

**4. 输出回写**

模拟完成后将模拟空间变换转换回组件空间，写回到骨骼姿态。

#### 核心代码

```cpp
// AnimNode_RigidBody.cpp —— 物理模拟主流程
void FAnimNode_RigidBody::RunPhysicsSimulation(float DeltaTime)
{
    // 1. 将动画骨骼设为运动学目标
    for (int32 BodyIndex = 0; BodyIndex < Bodies.Num(); ++BodyIndex)
    {
        if (!SimulatedBones.Contains(BodyIndex))
        {
            // 运动学体：由动画驱动
            PhysicsSimulation->SetKinematicTarget(BodyIndex, AnimTransforms[BodyIndex]);
        }
    }

    // 2. 执行物理模拟（Sequential Impulse 约束求解）
    PhysicsSimulation->Simulate_AssumesLocked(DeltaTime);

    // 3. 读取模拟结果
    for (int32 BodyIndex : SimulatedBones)
    {
        SimTransforms[BodyIndex] = PhysicsSimulation->GetTransform(BodyIndex);
    }
}
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `SimulatedBones` | 需要物理模拟的骨骼列表 |
| `SimulationSpace` | 模拟空间（Component/World/BaseBone） |
| `OverrideWorldGravity` / `GravityScale` | 重力覆盖 |
| `SphericalLimits` / `PlanarLimits` / `CapsuleLimits` | 物理约束 |
| `bLinearSpring` / `bAngularSpring` | 弹簧约束 |
| `LinearDamping` / `AngularDamping` | 阻尼 |

---

### 空间转换与根骨节点

> 源码：`Engine\Private\Animation\AnimationRuntime.cpp`、`AnimGraphRuntime\Private\AnimNodes\AnimNode_RotateRootBone.cpp`、`BoneControllers\AnimNode_ResetRoot.cpp`

#### LocalToComponentSpace / ComponentToLocalSpace

这两种节点在局部空间与组件空间之间转换。局部空间到组件空间的转换通过递归累乘局部变换实现：

$$
\text{CS}_i = \text{CS}_{parent(i)} \cdot L_i
$$

组件空间到局部空间则为逆运算：

$$
L_i = \text{CS}_{parent(i)}^{-1} \cdot \text{CS}_i
$$

#### Root / ResetRoot / RotateRootBone

- **AnimNode_Root**：根节点，动画图表的输出点，提取根运动。
- **ResetRoot**：将根骨骼位移重置为参考姿态。
- **RotateRootBone**：对根骨骼施加额外旋转，支持根运动旋转提取：

$$
q_{root}' = q_{additional} \cdot q_{root}
$$

旋转后的根运动位移需在旋转后的坐标系中重新计算。

---

## 延伸查阅

- [UE 动画系统：姿态、数据流和节点索引](./ue-animation-node-math.md)
