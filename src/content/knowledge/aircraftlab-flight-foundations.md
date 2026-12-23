---
title: 四旋翼如何飞起来，从推力到控制器
contentRole: lesson
excerpt: 从悬停、倾斜和力矩开始，逐步理解四旋翼的控制链，并把每个概念对应到 AircraftLab 的真实实现。
date: '2026-12-23'
category: Control
subtopic: ControlApplication
tags:
  - 无人机
  - 飞控
  - 刚体动力学
  - AircraftLab
readTime: 阅读约15分钟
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

这篇文章只解决一个问题。你给无人机一个目标之后，代码怎样一步步把这个目标变成运动。

先记住一条主线。

```text
目标位置或速度
  → 需要的加速度
  → 机身应该朝向哪里
  → 需要的角速度
  → 四个旋翼各自应该输出多少
  → 电机转速和推力
  → Chaos 刚体运动
```

这不是网页里的教学模型，而是 `E:/UnrealProjects/GASP57/Plugins/AircraftLab/Source` 当前源码中真实存在的职责边界。AircraftLab 面向游戏中的实时飞行表现，不是用于真实飞行器设计或适航验证的工程仿真器。

## 悬停先从受力平衡开始

把无人机看成一个刚体。重力向下，四个旋翼的合力向上。悬停的第一条件是合力接近零。

$$
T_1+T_2+T_3+T_4 \approx mg
$$

这里的 $T_i$ 是第 $i$ 个旋翼的推力，$m$ 是质量，$g$ 是重力加速度。合力大于重力时，飞机获得向上的加速度。把推力调回平衡值，只能让加速度回到零，已经产生的上升速度不会立即消失。

AircraftLab 不是直接把一个“悬停推力”当成永远正确的常数。`FAircraftFlightControlSolver` 可以使用 `FAircraftHoverThrustEstimator`，根据上一物理子步实际施加的垂直推力和测得的加速度更新悬停总距。估计器没有足够的有效推力时会保留配置值，避免把刚重置时的低推力瞬态误认为新的悬停点。

源码入口在 `Aircraft/Private/Aircraft/FlightControlSolver.cpp` 的 `ComputeVerticalControl`、`UpdateHoverThrustEstimate`，以及 `HoverThrustEstimator.h`。

## 为什么倾斜之后才能向前飞

旋翼的总推力主要沿机体的上方向。机身保持水平时，推力只能有效支撑高度。机身倾斜后，推力向量同时拥有水平分量。

若倾角为 $\theta$，可以用一个简化关系理解水平加速度。

$$
 a_{horizontal} \approx g\tan\theta
$$

这个式子表达的是上限趋势。倾角越大，水平加速度的空间越大，但垂直方向可用的推力也会减少。AircraftLab 在水平控制中同时检查配置的最大水平加速度和倾角带来的限制。

```cpp
TiltLimitedAcceleration = Gravity * Tan(MaxTiltAngle)
MaxHorizontalAcceleration = Min(ConfiguredLimit, TiltLimitedAcceleration)
```

真正的代码还会区分加速与制动，并把实际可达到的加速度反馈给 PID 的积分器。这样，飞机已经被倾角限制住时，积分项不会继续累积一个永远无法实现的水平命令。

源码入口是 `FlightControlSolver.cpp` 的 `ComputeDesiredHorizontalAcceleration` 和 `ComputeVelocityPidAcceleration`。

## 四个旋翼怎样控制六个自由度

刚体有六个自由度。它可以沿前后、左右、上下移动，也可以绕三个轴旋转。四个旋翼只有四个直接输入，因此四旋翼是欠驱动系统。

四个输入通常被组织成四个愿望。

- 总距决定整体升力
- 滚转力矩改变左右倾斜
- 俯仰力矩改变前后倾斜
- 偏航力矩改变机头方向

水平移动不是直接给水平力，而是先请求一个倾斜后的推力方向，再由旋翼力矩把机身转过去。这就是“位置控制不能直接等同于旋翼转速”的原因。

AircraftLab 用 `AircraftFrameBinding` 统一模型、物理 Body 和控制轴。位置、速度和加速度接口使用厘米制，旋翼推力使用牛顿，力矩使用牛顿米。向 Chaos 施力时还要把单位换回厘米制的物理量。单位换算集中在 `AircraftPhysicsUnits.h`，不要在调用点自行乘除一个看不出来源的系数。

## 反馈控制为什么要分层

当前飞控求解器不是一个“大 PID”。它把不同层次的误差分开处理。

```text
位置误差 → 速度目标
速度误差 → 水平加速度
水平加速度 → 期望推力方向
姿态误差 → 期望角速度
角速度误差 → 三轴控制指令
```

垂直方向有类似的两层结构。

```text
高度误差 → 垂直速度目标
垂直速度误差 → 总距偏移
```

轨迹已经带有加速度和阻力前馈时，控制器会把这些已知量作为参考的一部分使用。反馈负责修正剩余误差。水平加速度受到倾角限制后，`ApplyTrackingAntiWindup` 会把“请求的加速度”和“实际允许的加速度”之间的差值反馈到积分器。

手动 Angle、Manual、Acro 和自动意图并不走完全相同的路径。代码会根据当前飞行模式决定是否使用位置控制、速度控制或直接姿态和角速度目标。因此，文章里不能把“所有模式都有位置 PID”当成插件能力。

## 控制分配把四个愿望交给旋翼

控制器输出的是一个四维控制量。分配器要根据每个旋翼的位置、推力方向、旋向和当前效能，把它转换成每个旋翼的归一化指令。

可以把每个旋翼的贡献写成控制效率矩阵的一列。

$$
J_i =
\begin{bmatrix}
\text{推力贡献}\\
\text{滚转力矩贡献}\\
\text{俯仰力矩贡献}\\
\text{偏航反扭矩贡献}
\end{bmatrix}
$$

所有旋翼合起来得到矩阵 $J$。AircraftLab 的 `FAircraftControlAllocator::Allocate` 使用阻尼伪逆得到初始解，再用主动集方法逐个锁定越过 `[0,1]` 的旋翼指令。被锁定的旋翼会参与剩余问题的重新求解，所以最终的总推力和力矩可能已经不能完全满足请求。

这也解释了两个诊断字段的意义。分配器会记录饱和方向和剩余控制权限，飞控下一步据此限制积分累积。旋翼效能下降时，矩阵缓存和权限都会重新计算。这个系统不是有界二次规划器，不能把它描述成“任何旋翼损坏都能证明仍然可飞”。

源码入口是 `Aircraft/Public/Aircraft/ControlAllocator.h` 和 `Aircraft/Private/Aircraft/ControlAllocator.cpp`。

## 电机不会瞬间达到目标转速

分配器给出的是归一化指令。旋翼运行时还要经历三个过程。

1. 指令变化率限制
2. 归一化指令到目标转速的映射
3. 电机一阶响应

目标转速按当前模型写成

$$
 n_{target}=n_{idle}+(n_{max}-n_{idle})u^\gamma
$$

转速再按一阶系统逼近目标。

$$
 n_{k+1}=n_{target}+(n_k-n_{target})e^{-\Delta t/\tau}
$$

最后推力近似与转速平方成正比。

$$
 T_i=T_{max,i}\left(\frac{n_i}{n_{max,i}}\right)^2
$$

所以“控制器要求向前加速”和“飞机已经向前加速”之间天然存在延迟。`FAircraftRotorRuntimeState::Update` 负责这一段，实际物理子步在 `AircraftSimulationProxy.cpp` 中调用它，然后把推力和反扭矩施加到 Chaos Body。

当前模型没有桨叶元素、入流、地效、电池电压或旋翼互扰。气动力部分支持线性和二次阻力，Proxy 的当前物理调用使用零风速输入。代码支持风速参数，不代表插件已经接入完整场景风场。

## 延伸查阅

到这里可以用一句话解释一次飞行控制更新。

飞机先根据意图得到位置、速度、加速度和航向参考。串级控制器把参考变成推力方向、总距和角速度。控制分配器把这些控制量变成旋翼指令。电机模型制造响应延迟，Chaos 最后积分真实刚体状态。

下一篇文章会从这条链进入源码。它会解释 `MovementIntent` 怎样生成 `MotionPlan`，三种执行后端怎样分工，以及导航避让为什么只是短时速度引导而不是全局寻路。

- [AircraftLab 无人机系统源码地图](./aircraftlab-runtime-map.md)
- [经典力学，从牛顿到刚体](./classical-mechanics.md)
- [常微分方程，状态与时间步](./differential-equations.md)
