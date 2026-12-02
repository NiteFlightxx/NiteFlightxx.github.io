---
title: UE 动画节点：骨骼控制与 IK
excerpt: 查阅 IK、变换骨骼、镜像、驱动及其姿态空间与算法。
date: '2026-06-25'
category: Animation
subtopic: AnimationFoundation
tags:
  - UE5
  - 动画
  - IK
readTime: 阅读约45分钟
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
readingOrder: 45
---

骨骼控制节点在已有姿态上修改特定骨骼变换。空间约定决定输入与输出可否组合，IK 则根据目标位置或方向调整骨链。本篇按节点查阅其数学、参数和源码接口，实际版本范围保留于原有证据。

## IK 类节点

### TwoBoneIK（两骨 IK）

**文件**：
- 节点：`AnimGraphRuntime\Public\BoneControllers\AnimNode_TwoBoneIK.h`
- 求解器：`AnimationCore\Public\TwoBoneIK.h` / `Private\TwoBoneIK.cpp`

#### 数学原理

解析解（闭式解），非迭代。已知三骨点 $\vec P_{root} \to \vec P_{joint} \to \vec P_{end}$，目标 $\vec T$（effector），以及定义弯曲平面的极向量 $\vec{JT}$（Joint Target / Pole Vector），用**余弦定理**直接求解关节位置。

记上骨长 $A$、下骨长 $B$、目标距离 $d = \|\vec T - \vec P_{root}\|$，最大臂长 $L_{max} = A + B$。

**余弦定理求关节角**：

$$
\cos\alpha = \frac{A^2 + d^2 - B^2}{2 A d}, \qquad \alpha = \arccos\!\left(\frac{A^2 + d^2 - B^2}{2 A d}\right)
$$

**弯曲平面构造**（Pole Vector 的作用）：

$$
\vec d_{des} = \frac{\vec T - \vec P_{root}}{\|\vec T - \vec P_{root}\|} \quad(\text{目标方向})
$$

$$
\vec n_{plane} = \vec d_{des} \times (\vec{JT} - \vec P_{root}) \quad(\text{平面法线 = 目向} \times \text{极向量})
$$

$$
\vec d_{bend} = \text{normalize}\!\left((\vec{JT} - \vec P_{root}) - \big((\vec{JT} - \vec P_{root}) \cdot \vec d_{des}\big)\,\vec d_{des}\right) \quad(\text{平面内弯曲方向})
$$

**关节位置**（直角三角形分解）：

$$
\text{proj} = A\cos\alpha, \qquad \text{perp} = A\sin\alpha
$$

$$
\boxed{\;\vec P_{joint}^{new} = \vec P_{root} + \text{proj}\cdot\vec d_{des} + \text{perp}\cdot\vec d_{bend}\;}
$$

**拉伸（Stretch）**：当 $d$ 接近 $L_{max}$ 时按线性比例拉伸骨长：

$$
\text{ratio} = \frac{d}{L_{max}}, \quad \text{scale} = (S_{max}-1)\cdot\text{clamp}\!\left(\frac{\text{ratio} - r_{start}}{1 - r_{start}}, 0, 1\right)
$$

$$
A' = A(1+\text{scale}), \quad B' = B(1+\text{scale})
$$

#### 核心代码

```cpp
// AnimationCore/Private/TwoBoneIK.cpp
void SolveTwoBoneIK(const FVector& RootPos, const FVector& JointPos, const FVector& EndPos,
    const FVector& JointTarget, const FVector& Effector,
    FVector& OutJointPos, FVector& OutEndPos,
    double UpperLimbLength, double LowerLimbLength,
    bool bAllowStretching, double StartStretchRatio, double MaxStretchScale)
{
    FVector DesiredDelta = Effector - RootPos;
    double DesiredLength = DesiredDelta.Size();
    double MaxLimbLength = LowerLimbLength + UpperLimbLength;
    FVector DesiredDir = (DesiredLength < DOUBLE_KINDA_SMALL_NUMBER)
        ? FVector(1,0,0) : DesiredDelta.GetSafeNormal();

    // 弯曲平面构造 (Pole Vector 作用)
    FVector JointTargetDelta = JointTarget - RootPos;
    FVector JointBendDir = JointTargetDelta - ((JointTargetDelta | DesiredDir) * DesiredDir);
    JointBendDir.Normalize();

    // 拉伸
    if (bAllowStretching) {
        const double ReachRatio = DesiredLength / MaxLimbLength;
        const double ScaleRange = (1.0 - StartStretchRatio);
        const double ScalingFactor = (MaxStretchScale - 1.0)
            * FMath::Clamp((ReachRatio - StartStretchRatio) / ScaleRange, 0.0, 1.0);
        LowerLimbLength *= (1.0 + ScalingFactor);
        UpperLimbLength *= (1.0 + ScalingFactor);
        MaxLimbLength   *= (1.0 + ScalingFactor);
    }

    OutEndPos = Effector;
    if (DesiredLength >= MaxLimbLength) {            // 不可达: 伸直
        OutEndPos   = RootPos + (MaxLimbLength * DesiredDir);
        OutJointPos = RootPos + (UpperLimbLength * DesiredDir);
    } else {                                        // 可达: 余弦定理
        const double TwoAB = 2.0 * UpperLimbLength * DesiredLength;
        const double CosAngle = (UpperLimbLength*UpperLimbLength + DesiredLength*DesiredLength
            - LowerLimbLength*LowerLimbLength) / TwoAB;
        const double Angle = FMath::Acos(CosAngle);
        const double JointLineDist = UpperLimbLength * FMath::Sin(Angle);
        double ProjJointDist = FMath::Sqrt(
            UpperLimbLength*UpperLimbLength - JointLineDist*JointLineDist);
        if (CosAngle < 0.0) ProjJointDist *= -1.0;   // 上骨反向
        OutJointPos = RootPos + (ProjJointDist * DesiredDir) + (JointLineDist * JointBendDir);
    }
}
```

旋转恢复用最短旋转四元数：

```cpp
FQuat DeltaRotation = FQuat::FindBetweenNormals(OldBoneDir, NewBoneDir);
InOutRootTransform.SetRotation(DeltaRotation * InOutRootTransform.GetRotation());
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `IKBone` | 链末端骨（effector） |
| `EffectorLocation` | 目标到达位置 $\vec T$ |
| `JointTargetLocation` | 极向量（Pole Vector），决定肘/膝朝向，消除 IK 多解性 |
| `bAllowStretching` / `StartStretchRatio` / `MaxStretchScale` | 拉伸开关 / 起始比例 / 最大拉伸倍数 |
| `bAllowTwist` / `TwistAxis` | 是否保留链上 twist；关闭时做 Swing-Twist 分解清零 twist |

#### 优劣势分析

| 维度 | 评价 |
|------|------|
| ✅ **求解速度** | $O(1)$ 闭式解，无迭代，是所有 IK 求解器中最快的。每帧固定开销，完全可预测。 |
| ✅ **确定性** | 给定相同的输入（根位置、目标、极向量），输出唯一确定，不存在迭代不收敛或随机性问题。 |
| ✅ **Pole Vector 控制** | 通过极向量精确控制弯曲平面方向，可稳定指定肘/膝朝向，消除多解歧义。 |
| ❌ **链长限制** | 只能求解**恰好两段骨骼**（三个关节点）的链。对于脊椎、尾巴、触手等长链完全无法使用。 |
| ❌ **无关节角约束** | 弯曲角度由余弦定理唯一确定，无法对关节施加最小/最大旋转角度限制。若需限制肘部不能反折，需在节点外用 Constraint 或 ApplyLimits 补充。 |
| ❌ **极向量奇异性** | 当链方向与极向量平行时，弯曲平面退化（叉积为零），关节位置不确定。实际使用中需避免极向量与目标方向共线。 |
| ❌ **不可达时伸直** | 目标超出臂长时直接伸直为一条线，丢失所有弯曲信息——不提供渐进式收敛。 |

> **选型定位**：TwoBoneIK 是四肢 IK 的默认选择——手臂、腿部等恰好两段骨骼的肢体。当需要三段以上的长链求解，或需要对中间关节施加角度限制时，应升级到 CCDIK 或 FABRIK。关于后者，详见本节后续。

---

### CCDIK（循环坐标下降 IK）

**文件**：`AnimationCore\Public\CCDIK.h` / `Private\CCDIK.cpp`

#### 数学原理

**Cyclic Coordinate Descent**（循环坐标下降）。从链的一端向另一端逐关节迭代。对每个关节：

1. 计算当前关节到末端的方向 $\vec v_{end}$ 与当前关节到目标的方向 $\vec v_{tgt}$：

$$
\vec v_{end} = \text{normalize}(\vec P_{tip} - \vec P_{joint}), \qquad \vec v_{tgt} = \text{normalize}(\vec T - \vec P_{joint})
$$

2. 旋转轴 = 叉积，旋转角 = 点积反余弦（可按每关节限值 clamp）：

$$
\vec n = \vec v_{end} \times \vec v_{tgt}, \qquad \theta = \arccos(\vec v_{end} \cdot \vec v_{tgt})
$$

$$
\Delta q = (\vec n, \theta), \qquad q_{new} = \Delta q \cdot q_{joint}
$$

3. 向下传播更新所有子关节变换：$C_{child} = L_{child} \cdot C_{parent}^{new}$。

4. 循环条件：$\|\vec P_{tip} - \vec T\| > \text{Precision}$ 且迭代数 $< \text{MaxIterations}$。

#### 核心代码

```cpp
// AnimationCore/Private/CCDIK.cpp —— 单关节旋转数学
FVector ToEnd   = (TipPos - CurrentLinkTransform.GetLocation()).GetSafeNormal();
FVector ToTarget= (TargetPos - CurrentLinkTransform.GetLocation()).GetSafeNormal();

// 角度 = acos(点积), 并按每关节旋转限值 Clamp
double Angle = FMath::ClampAngle(
    FMath::Acos(FVector::DotProduct(ToEnd, ToTarget)),
    -RotationLimitPerJointInRadian, RotationLimitPerJointInRadian);

// 旋转轴 = 叉积, 构造 DeltaRotation 四元数
FVector RotationAxis = FVector::CrossProduct(ToEnd, ToTarget).GetSafeNormal();
FQuat DeltaRotation(RotationAxis, Angle);
FQuat NewRotation = DeltaRotation * CurrentLinkTransform.GetRotation();

// 向下传播: 子关节 = 子Local × 更新后的父ComponentTransform
for (int32 ChildLinkIndex = LinkIndex + 1; ChildLinkIndex <= TipBoneLinkIndex; ++ChildLinkIndex) {
    ChildIterLink.Transform = LocalTransform * CurrentParentTransform;
    CurrentParentTransform = ChildIterLink.Transform;
}
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `TipBone` / `RootBone` | 链的末端和根，中间骨自动收集 |
| `Precision`（默认 1.0） | 末端到目标的容差（停止条件） |
| `MaxIterations`（默认 10） | 最大迭代次数 |
| `bStartFromTail`（默认 true） | 从末端向根迭代 |
| `bEnableRotationLimit` / `RotationLimitPerJoints` | 每关节最大旋转角度限制（度） |

#### 优劣势分析

| 维度 | 评价 |
|------|------|
| ✅ **关节角度约束** | CCDIK 的**核心优势**。由于算法在关节角度空间中操作（每步旋转单个关节），对每关节施加 $\theta \in [\theta_{min}, \theta_{max}]$ 的角度限制是天然且几乎零成本的——只需在每次旋转后 clamp 即可。这是选择 CCDIK 而非 FABRIK 的首要原因。 |
| ✅ **支持任意长链** | 不受两段骨骼限制，可求解脊椎、尾巴等多关节链。 |
| ✅ **单调收敛** | 每次单关节旋转只能减小或保持末端误差（因为旋转的目标就是使末端对准 target），因此误差随迭代**单调不增**，不会发散。 |
| ✅ **实现简单** | 每关节只需一次叉积 + 一次点积 + 一次四元数旋转，无需矩阵分解。 |
| ❌ **姿态不自然** | 逐关节从末端向根调整，靠近末端的关节承担大部分弯曲，而靠近根的关节几乎不动——产生"末端关节过度弯曲"的不自然姿态，与生物关节的弯曲分布不符。 |
| ❌ **局部极小** | 逐关节贪心优化，可能陷入局部最优无法到达全局最优解，尤其当目标需要链"绕过"障碍时。 |
| ❌ **收敛速度** | 对某些目标位置（特别是接近链最大伸展时），收敛速度慢于 FABRIK 的双向迭代。 |
| ❌ **串行性** | 关节逐个更新，前一个关节的旋转影响后续所有关节的末端位置——无法在同一迭代内并行化。 |

> **选型定位**：CCD（Wang & Chen, 1991）比 FABRIK（Aristidou & Lasenby, 2011）早约 20 年，是 IK 领域的经典迭代方法。CCDIK 的关节角度约束能力不是为修补 FABRIK 的缺陷而生——它本身就是 CCD 的固有特性。当场景需要严格的关节限位（如人偶关节不应反折、机械臂各关节有物理旋转范围）时，CCDIK 是首选；当更看重收敛速度和姿态自然度时，FABRIK 更合适。

---

### FABRIK（前向反向到达 IK）

**文件**：`AnimationCore\Public\FABRIK.h` / `Private\FABRIK.cpp`
（参考：[andreasaristidou.com/publications/FABRIK.pdf](http://andreasaristidou.com/publications/FABRIK.pdf)）

#### 数学原理

**Forward And Backward Reaching Inverse Kinematics**。两阶段迭代，每步保持骨长约束。

设链 $\vec P_0, \vec P_1, \dots, \vec P_n$，每段长 $l_i = \|\vec P_i - \vec P_{i-1}\|$，最大伸展 $R = \sum l_i$。

**情况 1 — 不可达**（$\|\vec T - \vec P_0\| > R$）：沿直线拉伸

$$
\vec P_i = \vec P_{i-1} + l_i \cdot \frac{\vec T - \vec P_{i-1}}{\|\vec T - \vec P_{i-1}\|}
$$

**情况 2 — 可达**：双向迭代

- **Forward Reaching**（末端→根，保持与子距离）：

$$
\vec P_i = \vec P_{i+1} + l_{i+1} \cdot \frac{\vec P_i - \vec P_{i+1}}{\|\vec P_i - \vec P_{i+1}\|}, \quad i = n-1 \dots 1
$$

- **Backward Reaching**（根→末端，保持与父距离，根固定）：

$$
\vec P_i = \vec P_{i-1} + l_i \cdot \frac{\vec P_i - \vec P_{i-1}}{\|\vec P_i - \vec P_{i-1}\|}, \quad i = 1 \dots n
$$

迭代直到收敛（$\|\vec P_{n-1} - \vec T\|$ 满足精度）。

**旋转重定向**：位置解算后，用最短旋转把每段骨方向对齐到新方向：

$$
\vec d_{old} = \frac{\vec P_{i+1}^{old} - \vec P_i^{old}}{\|\cdot\|}, \quad \vec d_{new} = \frac{\vec P_{i+1}^{new} - \vec P_i^{new}}{\|\cdot\|}
$$

$$
q_i^{new} = \text{FindBetween}(\vec d_{old}, \vec d_{new}) \cdot q_i^{old}
$$

#### 核心代码

```cpp
// AnimationCore/Private/FABRIK.cpp
double RootToTargetDistSq = FVector::DistSquared(InOutChain[0].Position, TargetPosition);

if (RootToTargetDistSq > FMath::Square(MaximumReach)) {
    // 不可达: 沿直线拉伸
    for (int32 LinkIndex = 1; LinkIndex < NumChainLinks; LinkIndex++) {
        CurrentLink.Position = ParentLink.Position
            + (TargetPosition - ParentLink.Position).GetUnsafeNormal() * CurrentLink.Length;
    }
} else {
    InOutChain[TipBoneLinkIndex].Position = TargetPosition;     // 末端贴目标
    double Slop = FVector::Dist(InOutChain[Tip].Position, TargetPosition);
    while ((Slop > Precision) && (IterationCount++ < MaxIterations)) {
        // Forward Reaching: 末端 -> 根, 保持与子距离
        for (int32 LinkIndex = TipBoneLinkIndex - 1; LinkIndex > 0; LinkIndex--) {
            CurrentLink.Position = ChildLink.Position
                + (CurrentLink.Position - ChildLink.Position).GetUnsafeNormal() * ChildLink.Length;
        }
        // Backward Reaching: 根 -> 末端, 保持与父距离
        for (int32 LinkIndex = 1; LinkIndex < TipBoneLinkIndex; LinkIndex++) {
            CurrentLink.Position = ParentLink.Position
                + (CurrentLink.Position - ParentLink.Position).GetUnsafeNormal() * CurrentLink.Length;
        }
        Slop = FMath::Abs(InOutChain[Tip].Length
            - FVector::Dist(InOutChain[Tip-1].Position, TargetPosition));
    }
}
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `EffectorTransform` | 目标（含位置和旋转） |
| `Precision` / `MaxIterations` | 容差 / 迭代上限 |
| `EffectorRotationSource` | 末端骨最终旋转来源（保持局部/复制目标/保持组件空间） |
| `MaximumReach` | 所有骨长之和（链最大伸展） |

#### 优劣势分析

| 维度 | 评价 |
|------|------|
| ✅ **收敛速度** | 双向迭代（前向 + 反向）每轮同时从两端推进收敛，通常比 CCDIK 的逐关节串行收敛更快达到给定精度。 |
| ✅ **姿态自然** | 前向/反向保距投影使弯曲**均匀分布**到所有关节上，而非像 CCDIK 那样集中在末端关节。视觉上更接近生物关节的弯曲分布。 |
| ✅ **支持长链** | 天然适合多关节链（脊椎、尾巴、触手），无链长限制。 |
| ✅ **位置精度** | 末端精确贴到目标（可达时），且每步严格保持骨长约束。 |
| ❌ **无关节角度约束** | FABRIK 的**核心缺陷**。算法在位置空间中操作，旋转是位置解出后的副产品——无法在迭代过程中对关节施加 $\theta \in [\theta_{min}, \theta_{max}]$ 的角度限制。原论文作者在后续工作中专门撰文修补此问题（Aristidou et al., "Extending FABRIK with model constraints," 2016），但约束方法复杂且仍可能引入数值不稳定。当需要严格关节限位时，CCDIK 是更合适的选择。 |
| ❌ **关节跳变（Singularity Popping）** | 当目标接近链的最大伸展（near-full-extension）或目标跨越可达边界时，前向 + 反向两阶段的位置投影可能在迭代间**翻转链的弯曲构型**（从左弯切到右弯），产生可见的姿态跳变。这是双向位置投影的固有几何奇异点，与关节限位无关——添加旋转限制并不能消除此问题。 |
| ❌ **无方向控制** | 中间关节的朝向由位置差推导（`FindBetween`），无法直接控制中间关节的 twist 或 facing 方向。 |
| ❌ **根漂移** | 前向阶段移动了根关节位置，需反向阶段重新锚定——每轮迭代必须执行完整的前向 + 反向两步，不能跳过。 |

> **选型定位**：FABRIK 在需要快速、自然弯曲长链的场景中表现最佳。关于"关节跳变"问题需要澄清一个常见误解：跳变的根因是**双向位置投影在近全展时的几何奇异性**（前向/反向投影在弯曲平面上翻转），而**非**因为缺少关节角度限制。CCD（1991）的关节限位能力是其固有设计特性，并非为修补 FABRIK 跳变而生——FABRIK 原论文发表于 2011 年，晚于 CCD 约 20 年。两者的选择应基于"需要关节限位 → CCDIK"与"需要快速自然弯曲 → FABRIK"的实际权衡，而非因果关系。

---

### SplineIK（样条 IK）

**文件**：`AnimationCore\Public\SplineIK.h` / `Private\SplineIK.cpp`

#### 数学原理

不迭代，而是把骨链"贴"到一条样条曲线上。曲线由 `ControlPoints` 变换一条参考骨样条得到。每根骨的位置通过**沿样条行进固定骨长**求得 —— 用**球面相交**：从上一骨点出发，半径 = 骨长 × 拉伸比，找样条上第一个交点的参数 $\alpha$。

**拉伸比**：

$$
\text{StretchRatio} = \frac{\text{Lerp}(L_{orig}, L_{now}, \text{Stretch})}{L_{orig}}
$$

**位置求解**（球面相交）：

$$
\alpha_i = \text{FindParamAtFirstSphereIntersection}(\vec P_{i-1},\ l_i \cdot \text{StretchRatio})
$$

$$
\vec P_i = \text{PositionSpline.Eval}(\alpha_i)
$$

**旋转求解**：样条切线方向校正 + Roll + Twist 组合

$$
\vec d_{new} = \vec P_{i+1} - \vec P_i \quad(\text{切线方向})
$$

$$
q_{dir} = \text{FindBetween}(\vec d_{cur}, \vec d_{new}) \quad(\text{方向校正})
$$

$$
q_i^{new} = q_{roll} \cdot q_{dir} \cdot q_{offset} \cdot q_{spline}(\alpha_i)
$$

其中 Twist 沿 $\alpha$ 在 `TwistStart` 与 `TwistEnd` 间插值，`Roll` 为整体滚转角。

#### 核心代码

```cpp
// AnimationCore/Private/SplineIK.cpp
const float TotalStretchRatio = FMath::Lerp(OriginalSplineLength, TotalSplineLength, Stretch)
                             / OriginalSplineLength;

// 1. 位置: 沿样条按骨长做球面相交前进
for (int32 BoneIndex = 0; BoneIndex < BoneCount; BoneIndex++) {
    SplineAlphas[BoneIndex] = FindParamAtFirstSphereIntersection.Execute(
        PreviousPoint, BoneLengths[BoneIndex] * TotalStretchRatio, StartingLinearIndex);
    BoneTransform.SetLocation(PositionSpline.Eval(SplineAlphas[BoneIndex]));
    BoneTransform.SetScale3D(ScaleSpline.Eval(SplineAlphas[BoneIndex]));
    PreviousPoint = BoneTransform.GetLocation();
}

// 2. 旋转: 样条切线方向校正 + Roll/Twist
for (int32 BoneIndex = 0; BoneIndex < BoneCount; BoneIndex++) {
    FQuat SplineRotation = RotationSpline.Eval(SplineAlphas[BoneIndex]);
    const float TotalRoll = Roll + Twist.Execute(SplineAlphas[BoneIndex] / TotalSplineAlpha);
    FQuat RollRotation = FRotator(/* TotalRoll */).Quaternion();
    FVector NewBoneDir = OutBoneTransforms[BoneIndex+1].GetLocation() - BoneTransform.GetLocation();
    const FVector CurrentBoneDir = BoneTransforms[BoneIndex+1].GetUnitAxis(BoneAxis);
    DirectionCorrectingRotation = FQuat::FindBetweenNormals(CurrentBoneDir, NewBoneDir);
    BoneTransform.SetRotation(RollRotation * DirectionCorrectingRotation
                              * BoneOffsetRotation * SplineRotation);
}
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `StartBone` / `EndBone` | 样条链起止骨 |
| `BoneAxis` | 骨的哪个轴对齐到样条切线 |
| `ControlPoints` | 样条控制点变换 |
| `Roll` / `TwistStart` / `TwistEnd` / `TwistBlend` | 沿样条方向的滚转与首末 twist |
| `Stretch`（0~1） | 0 = 骨不拉伸按原长贴样条，1 = 拉伸填满整条样条 |
| `Offset` | 样条起点偏移 |

#### 优劣势分析

| 维度 | 评价 |
|------|------|
| ✅ **平滑曲线** | 骨链沿样条曲线分布，姿态天然平滑，无迭代收敛问题。 |
| ✅ **形状可控** | 通过控制点直接编辑链的曲线形状，而非通过末端目标间接驱动——对美术控制更直观。 |
| ✅ **非迭代** | 球面相交是解析计算，无收敛不确定性。 |
| ❌ **非目标驱动** | 不是传统 IK——没有 effector → target 的求解过程。链的形状完全由样条控制点决定，无法"把末端送到指定位置"。 |
| ❌ **拉伸行为** | 默认按样条长度拉伸/压缩骨骼，需要手动管理 `Stretch` 参数避免骨长畸变。 |
| ❌ **场景受限** | 适合尾巴、脊椎、触手、绳索等柔性长链；不适合需要精确末端到达的肢体 IK。 |

> **选型定位**：SplineIK 与其他 IK 算法不在同一选型维度上——它不是"另一个 IK 求解器"，而是一个**形状驱动**工具。当你需要的是"让这条链弯曲成这个形状"而非"让末端到这个位置"时，SplineIK 是唯一选择。

---

### LegIK（腿部 IK + Soft IK）

**文件**：`AnimGraphRuntime\Public\BoneControllers\AnimNode_LegIK.h`
求解器：`AnimNode_LegIK.cpp` 内的 `FIKChain` 类 + `AnimationCore\Private\SoftIK.cpp`

#### 数学原理

LegIK 是三种求解器的组合 + **Soft IK 防膝盖弹跳** + **Hinge 旋转约束**：

1. **OrientLegTowardsIK**：用 `FindBetweenNormals(FootFKDir, FootIKDir)` 把整条腿旋转对齐 IK 目标方向。
2. **路径选择**：
   - 不可达或 $\le 2$ 链：`OrientAllLinksToDirection`（直线伸向目标）
   - 恰好 3 链（髋/膝/足）：`SolveTwoBoneIK`（余弦定理闭式解）
   - 否则：`SolveFABRIK`（带约束的 FABRIK 变体）

**Soft IK —— 防末端弹跳**。当 effector 接近全展（进入软区），用指数衰减把目标位置往回拉，使膝盖平滑过渡而非"啪"地伸直：

设链长 $L$，软区百分比 $p$，硬区长度 $H = L(1-p)$，软区长度 $S = L \cdot p$。当前 effector 距离 $d$：

$$
\Delta = d - H \quad(\text{超出硬区距离})
$$

若 $\Delta > 0$，进入软区，目标位置缩放到：

$$
\boxed{\;d_{soft} = H + S\left(1 - e^{-\Delta / S}\right)\;}
$$

这是一个**指数饱和**函数：当 $d \to \infty$，$d_{soft} \to H + S = L$，永远不会超过链长，从而在末端附近形成平滑的"软"过渡。

**TwoBone 闭式解**（LegIK 自己的实现）：

$$
\cos C = \frac{a^2 + b^2 - c^2}{2ab}, \qquad C = \arccos(\cos C)
$$

其中 $a$ = 髋膝长，$b$ = 髋足距，$c$ = 膝足长。新膝位：

$$
\vec P_{knee}^{new} = \vec P_{hip} + a\left(\cos C \cdot \hat d_{hipfoot} + \sin C \cdot \hat d_{bend}\right)
$$

#### 核心代码

```cpp
// AnimationCore/Private/SoftIK.cpp —— 指数衰减软化
const float SoftDistance = TotalChainLength * (1.0f - FMath::Min(1.0f, SoftLengthPercent));
const float HardLength   = TotalChainLength - SoftDistance;
const float CurrentDelta = CurrentLength - HardLength;
if (CurrentDelta <= KINDA_SMALL_NUMBER) return;        // 未进入软区

// 指数衰减: SoftenedLength = HardLength + SoftDistance * (1 - e^(-Δ/S))
const float PercentIntoSoftLength = CurrentDelta / SoftDistance;
const float SoftenedLength = HardLength + SoftDistance * (1.0 - FMath::Exp(-PercentIntoSoftLength));

InOutEffectorPosition = RootLocation + StartToEffector * SoftenedLength;
```

```cpp
// AnimNode_LegIK.cpp —— TwoBone 闭式解
void FIKChain::SolveTwoBoneIK(const FVector& InTargetLocation) {
    FVector& pA = Links[0].Location; // Foot
    FVector& pB = Links[1].Location; // Knee
    FVector& pC = Links[2].Location; // Hip
    pA = InTargetLocation;
    const FVector HipToFoot = pA - pC;
    const double a = Links[1].Length;   // hip-knee
    const double b = HipToFoot.Size(); // hip-foot
    const double c = Links[0].Length; // knee-foot
    const double CosC = (a*a + b*b - c*c) / (2.f * a * b);
    const double C = FMath::Acos(CosC);
    // 新膝位 = Hip + a*(cosC*HipToFootDir + sinC*BendDir)
    const FVector NewKneeLoc = pC + a * (HipToFootDir * CosC + BendDir * FMath::Sin(C));
    pB = NewKneeLoc;
}
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `IKFootBone` / `FKFootBone` | IK 目标足 / FK 源足 |
| `NumBonesInLimb`（默认 2） | 髋膝足共 3 骨 |
| `MinRotationAngle`（默认 15°） | 最小膝角，防反折 |
| `HingeRotationAxis` | 髋膝足平面法线（极向量轴） |
| `ReachPrecision`（默认 0.01）/ `MaxIterations`（默认 12） | FABRIK 容差/迭代 |
| `SoftPercentLength`（默认 1.0=关） | 进入软区的链长百分比 |
| `SoftAlpha`（默认 1.0） | Soft IK 强度混合 |

#### 优劣势分析

| 维度 | 评价 |
|------|------|
| ✅ **防膝盖弹跳** | Soft IK 的指数饱和函数在链接近全展时平滑拉回目标，消除 TwoBoneIK 在最大伸展处"啪地伸直"的视觉弹跳。 |
| ✅ **Hinge 约束** | 限制膝关节在单一铰链平面内弯曲，防止膝盖侧向翻转。 |
| ✅ **自动路径选择** | 根据链长自动选择 TwoBoneIK（3 链）或 FABRIK（更长链），无需手动切换求解器。 |
| ❌ **场景受限** | 专为双足腿部设计，配置固定为髋-膝-足三骨结构。不适用于上肢、手指或其他肢体拓扑。 |
| ❌ **参数敏感** | `SoftPercentLength` 和 `MinRotationAngle` 需要针对角色比例调参——软区太小则弹跳仍在，太大则腿部永远无法完全伸直。 |

> **选型定位**：LegIK 是 TwoBoneIK 针对腿部场景的**专门强化版**——在闭式解的基础上叠加 Soft IK 防弹跳和 Hinge 约束防翻转。如果角色有腿部 IK 需求，LegIK 几乎总是优于裸 TwoBoneIK 的选择。

---

### LookAt（注视节点）

**文件**：`AnimGraphRuntime\Public\BoneControllers\AnimNode_LookAt.h`
求解器：`AnimationCore::SolveAim`（`AnimationCore\Private\AnimationCoreLibrary.cpp`）

#### 数学原理

求一个旋转，使骨的 `LookAt_Axis` 指向目标点。可选**角度钳制**和**投影到平面**。

1. 目标方向：$\vec t = \text{normalize}(\vec T - \vec P_{bone})$
2. **角度钳制**：设当前夹角 $\phi = \arccos(\vec a \cdot \vec t)$，钳制角 $\phi_{max}$。若 $\phi > \phi_{max}$：

$$
\vec t' = \text{normalize}\!\left(\vec a + \frac{\phi_{max}}{\phi}(\vec t - \vec a)\right)
$$

3. **投影到 Up 平面**（限制只能在某平面内旋转）：

$$
\vec t' = \text{normalize}\!\left(\vec t - (\vec t \cdot \hat u)\hat u\right)
$$

4. **最短旋转**：

$$
\boxed{\;q_{\Delta} = \text{FindBetween}(\vec a, \vec t'), \qquad q_{new} = q_{\Delta} \cdot q_{old}\;}
$$

#### 核心代码

```cpp
// AnimationCore/Private/AnimationCoreLibrary.cpp
FQuat SolveAim(const FTransform& CurrentTransform, const FVector& TargetPosition,
    const FVector& AimVector, bool bUseUpVector, const FVector& UpVector, float AimClampInDegree)
{
    FTransform NewTransform = CurrentTransform;
    FVector ToTarget = (TargetPosition - NewTransform.GetLocation()).GetSafeNormal();

    // 角度钳制
    if (AimClampInDegree > ZERO_ANIMWEIGHT_THRESH) {
        double AimClampInRadians = FMath::DegreesToRadians(FMath::Min(AimClampInDegree, 180.0));
        double DiffAngle = FMath::Acos(FVector::DotProduct(AimVector, ToTarget));
        if (DiffAngle > AimClampInRadians) {
            FVector DeltaTarget = ToTarget - AimVector;
            DeltaTarget *= (AimClampInRadians / DiffAngle);
            ToTarget = (AimVector + DeltaTarget).GetSafeNormal();
        }
    }
    // 投影到 UpVector 法平面
    if (bUseUpVector) {
        ToTarget = FVector::VectorPlaneProject(ToTarget, UpVector).GetSafeNormal();
    }
    return FQuat::FindBetweenNormals(AimVector, ToTarget);
}
```

```cpp
// AnimNode_LookAt.cpp —— 节点层调用
FVector LookAtVector = LookAt_Axis.GetTransformedAxis(ComponentBoneTransform);
FVector LookUpVector = LookUp_Axis.GetTransformedAxis(ComponentBoneTransform);
FQuat DeltaRotation = AnimationCore::SolveAim(ComponentBoneTransform, CurrentLookAtLocation,
    LookAtVector, bUseLookUpAxis, LookUpVector, LookAtClamp);
InOutBoneToModifyTransform.SetRotation(DeltaRotation * InOutBoneToModifyTransform.GetRotation());
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `BoneToModify` | 要旋转的骨 |
| `LookAtTarget` / `LookAtLocation` | 注视目标 |
| `LookAt_Axis` | 骨上哪个轴指向目标 |
| `bUseLookUpAxis` / `LookUp_Axis` | 投影到 Up 法平面，使骨只在某平面摆动 |
| `LookAtClamp`（度） | 最大偏转角 |
| `InterpolationTime` / `InterpolationTriggerThreashold` / `InterpolationType` | 目标跳变时的平滑过渡 |

#### 优劣势分析

| 维度 | 评价 |
|------|------|
| ✅ **极低成本** | 单次 `FindBetween` 计算，无迭代、无链遍历——最便宜的骨骼控制节点之一。 |
| ✅ **角度钳制** | `LookAtClamp` 限制最大偏转角，避免头部/炮塔瞬间甩向目标。 |
| ✅ **平面投影** | `LookUp_Axis` 将旋转约束在指定平面内，适合炮塔水平旋转、头部仅在偏航轴转动等场景。 |
| ❌ **单骨骼旋转** | 只旋转一个骨骼，不求解链——不能让手臂"伸向"目标，只能让某根骨骼"朝向"目标。 |
| ❌ **无到达检查** | 即使目标超出合理范围也会试图朝向，不提供可达性判断或渐进式收敛。 |
| ❌ **非链式 IK** | 严格来说不属于 IK 求解器家族，而是单骨骼朝向控制器——选型时应将其视为"瞄准"而非"到达"。 |

> **选型定位**：LookAt 解决的问题与其他 IK 节点不同——它不是"把末端送到目标位置"，而是"让这根骨朝向目标方向"。适合头部注视、炮塔旋转、眼睛追踪等单关节朝向场景。需要链式到达时，应使用 TwoBoneIK / CCDIK / FABRIK。

---

## 骨骼控制类节点

### ModifyBone（修改骨骼 / Transform Bone）

**文件**：`AnimGraphRuntime\Public\BoneControllers\AnimNode_ModifyBone.h`
空间变换辅助：`Engine\Private\Animation\AnimationRuntime.cpp`

#### 数学原理

应用顺序固定：**先 Scale，再 Rotation，最后 Translation**（与 FTransform/FMatrix 一致）。每个通道独立做「CS → BoneSpace → 应用模式 → BoneSpace → CS」三步。

**累加公式**（`BMM_Additive` 模式）：

$$
\vec s_{new} = \vec s \cdot \vec s_{scale} \quad(\text{乘法累加})
$$

$$
q_{new} = q_{rot} \cdot q \quad(\text{左乘 = 世界空间叠加})
$$

$$
\vec t_{new} = \vec t + \vec t_{trans} \quad(\text{向量加})
$$

`BMM_Replace` 模式直接赋值，`BMM_Ignore` 跳过该通道。

**空间变换公式**（`ConvertCSTransformToBoneSpace`，CS→目标空间）：

| Space | 公式 |
|-------|------|
| `WorldSpace` | $W = C \cdot \text{ComponentTransform}$ |
| `ComponentSpace` | 不变 |
| `ParentBoneSpace` | $L = \text{Parent}^{-1} \cdot C$ |
| `BoneSpace` | $L_{self} = \text{Bone}^{-1} \cdot C$（相对自身） |

逆变换（Space→CS）为上述的逆运算。

#### 核心代码

```cpp
// AnimNode_ModifyBone.cpp —— 应用顺序: Scale -> Rotation -> Translation
// Scale (Additive: 乘法累加)
NewBoneTM.SetScale3D(NewBoneTM.GetScale3D() * Scale);
// Rotation (Additive: 左乘 = 世界空间叠加)
NewBoneTM.SetRotation(BoneQuat * NewBoneTM.GetRotation());
// Translation (Additive: 向量加)
NewBoneTM.AddToTranslation(Translation);
```

#### 关键参数

`BoneToModify`、`Translation`/`Rotation`/`Scale`、`TranslationMode`/`RotationMode`/`ScaleMode`（`BMM_Ignore`/`Replace`/`Additive`）、`TranslationSpace`/`RotationSpace`/`ScaleSpace`（`EBoneControlSpace`）。

---

### BoneDrivenController（骨骼驱动控制器）

**文件**：`AnimGraphRuntime\Public\BoneControllers\AnimNode_BoneDrivenController.h`

#### 数学原理

从一个源骨骼提取一个标量值 $x$，经映射函数变换后驱动目标骨骼的某分量。

**源值提取**（相对参考姿势的增量）：

| 源分量 | $x$ |
|--------|-----|
| Translation | $(\vec t_{cur} - \vec t_{ref})_{comp}$ |
| Rotation | $\big(q_{cur} \cdot q_{ref}^{-1}\big).\text{Euler}()_{comp}$（相对旋转差） |
| Scale（单值） | $\max(\vec s_{cur}) - \max(\vec s_{ref})$ |
| Scale（分量） | $(\vec s_{cur} - \vec s_{ref})_{comp}$ |

**映射函数**：

- 若有 `DrivingCurve`（`UCurveFloat`）：$y = \text{DrivingCurve}(x)$（任意曲线查表）
- 否则线性 + 可选 range 重映射：

$$
\alpha = \text{clamp}\!\left(\frac{x - x_{min}}{x_{max} - x_{min}},\ 0,\ 1\right), \qquad y = \text{Lerp}(y_{min}, y_{max}, \alpha) \cdot \text{Multiplier}
$$

> **关于多项式**：编辑器里编辑 `DrivingCurve` 时常用三次多项式 $y = A x^3 + B x^2 + C x + D$ 即 $((A x + B) x + C) x + D$ 的概念模型来拟合，但运行时由 `DrivingCurve->GetFloatValue(x)` 查表表达，无硬编码多项式形式。

**ModificationMode（MultiplyMode）**：

| 模式 | 公式 |
|------|------|
| `AddToInput` | $\vec t_{out}.x \mathrel{+}= y$；$q_{out} = q_{cur} \cdot \text{EulerQuat}(\Delta)$（后乘 = 局部增量） |
| `ReplaceComponent` | $\vec t_{out}.x = y$；$q_{out} = \text{EulerQuat}(\text{newEuler})$ |
| `AddToRefPose` | $\vec t_{out}.x = \vec t_{ref}.x + y$；$q_{out} = q_{ref} \cdot \text{EulerQuat}(\Delta)$ |

#### 核心代码

```cpp
// AnimNode_BoneDrivenController.cpp —— 映射
if (DrivingCurve != null) {
    FinalDriverValue = DrivingCurve->GetFloatValue(SourceValue);          // 任意曲线
} else {
    if (bUseRange) {
        float Alpha = Clamp((SourceValue - RangeMin) / (RangeMax - RangeMin), 0, 1);
        FinalDriverValue = Lerp(RemappedMin, RemappedMax, Alpha);
    }
    FinalDriverValue *= Multiplier;                                       // 线性: Final = Multiplier * x
}

// AddToInput 模式: 加到当前分量, 旋转后乘 (局部增量)
NewTrans.X += FinalDriverValue;
NewRot = NewRot * FQuat::MakeFromEuler(DeltaEuler);
```

#### 关键参数

`SourceBone`/`TargetBone`、`SourceComponent`（TranslationX/Y/Z、RotationX/Y/Z、Scale...）、`DrivingCurve`、`Multiplier`、`RangeMin/Max`、`RemappedMin/Max`、`bUseRange`、`ModificationMode`、`DestinationMode`（Bone/MorphTarget/MaterialParameter）、9 个 `bAffect*` 标志。

---

### RotationMultiplier（旋转乘数）

**文件**：`AnimGraphRuntime\Public\BoneControllers\AnimNode_RotationMultiplier.h`
实现：`AnimGraphRuntime\Private\BoneControllers\AnimNodeRotationMultiplier.cpp`

#### 数学原理

提取源骨骼绕指定轴 $\hat a$ 的 swing 角 $\theta_{src}$（相对参考姿势），乘以 `Multiplier` 后作用到目标骨骼。

**Swing 角提取**（`ExtractAngle`）：

1. 当前轴方向：$\vec v_{cur} = q_{cur} \cdot \hat a$
2. 参考轴方向：$\vec v_{ref} = q_{ref} \cdot \hat a$
3. 对齐旋转（抵消使轴偏离的 swing）：$q_{align} = \text{FindBetween}(\vec v_{cur}, \vec v_{ref})$
4. 消掉 swing 后的旋转：$q_{aligned} = q_{align} \cdot q_{cur}$
5. 剩余的纯绕轴 delta：$\Delta q = q_{ref}^{-1} \cdot q_{aligned}$

**角度缩放与重组**：

$$
\Delta q \to (\hat n,\ \theta), \qquad \theta_{new} = \text{Multiplier} \cdot \theta
$$

$$
\boxed{\;q_{target}^{new} = q_{target,ref} \cdot \text{Quat}(\hat n,\ \theta_{new})\;}
$$

若 `bIsAdditive`，则叠加到目标当前旋转：$q_{out} = q_{cur} \cdot \text{Quat}(\hat n,\theta_{new})$。

#### 核心代码

```cpp
// AnimNodeRotationMultiplier.cpp —— Swing 角度提取与缩放
LocalRotationVector    = LocalBoneRot.RotateVector(Axis);           // 当前轴方向
ReferenceRotationVector= RefRot.RotateVector(Axis);                 // 参考轴方向
LocalToRefQuat = FQuat::FindBetweenNormals(LocalRotationVector,
                                           ReferenceRotationVector); // 最短弧对齐两向量
BoneQuatAligned = LocalToRefQuat * LocalBoneRot;                    // 抵消 swing
DeltaQuat = RefRot.Inverse() * BoneQuatAligned;                     // 剩余 = 绕轴 delta

DeltaQuat.ToAxisAndAngle(RotationAxis, RotationAngle);              // 转轴角
if ((RotationAxis | DefaultAxis) < 0) { RotationAxis = -RotationAxis; RotationAngle = -RotationAngle; }
RotationAngle = FMath::UnwindRadians(RotationAngle);                // 最短角
OutQuat = ReferenceQuat * FQuat(RotationAxis, RotationAngle * InMultiplier);  // 缩放角度
```

#### 关键参数

`SourceBone`/`TargetBone`、`Multiplier`（0 表示无操作）、`RotationAxisToRefer`（`BA_X/Y/Z`）、`bIsAdditive`（叠加 vs 替换）。

---

### Constraint（约束节点）

**文件**：`AnimGraphRuntime\Public\BoneControllers\AnimNode_Constraint.h`
求解器：`AnimationCore\Private\Constraint.cpp` / `AnimationCoreLibrary.cpp`

#### 数学原理

**Maintain Offset 原理**：在初始化阶段，若启用 `MaintainOffset`，用参考姿势算出 source 与 target 间的固定偏移并保存。运行时用新 target 复原 source，保证 source 与 target 始终保持初始参考姿势时的相对关系。

保存偏移（`SaveInverseOffset`，base 为 Identity）：

$$
\text{Offset} = \text{Source} \cdot \text{Target}^{-1}
$$

按通道分离：位移 $\Delta\vec t = \vec t_{src} - \vec t_{tgt}$；旋转 $\Delta q = q_{tgt}^{-1} \cdot q_{src}$；缩放 $\Delta\vec s = \vec s_{src} / \vec s_{tgt}$。

应用偏移（`ApplyInverseOffset`）：用新 target 复原 source：

$$
\text{Source}_{new} = \text{Offset} \circ \text{Target}_{new}
$$

即：

$$
\vec t_{new} = \vec t_{tgt} + \Delta\vec t, \qquad q_{new} = \Delta q \cdot q_{tgt}, \qquad \vec s_{new} = \Delta\vec s \cdot \vec s_{tgt}
$$

不维持偏移时直接吸附：$\text{Source}_{new} = \text{Target}$。

**多约束按权重混合**：每个约束有权重 $w_i$，最终为各约束结果的加权混合：

$$
\text{Out} = \sum_i w_i \cdot \text{Constraint}_i(\text{Target}_i), \qquad \sum w_i \text{ 归一化}
$$

**Aim 约束**：复用 `SolveAim`（见 2.6），可叠加 `LookUp` 目标做 bank 修正。

#### 核心代码

```cpp
// Constraint.cpp —— 保存偏移
Offset.Loc  = Base.InverseTransformVectorNoScale(SourceLoc - TargetLoc);
Offset.Rot  = Base.Rot.Inverse() * (Target.Rot.Inverse() * Source.Rot);
Offset.Scale = (Source.Scale * Recip(Target.Scale)) * Recip(Base.Scale);

// 应用偏移: 用新 target 复原 source
OutSource.Loc   = InTarget.Loc   + Base.TransformVectorNoScale(Offset.Loc);
OutSource.Rot   = InTarget.Rot   * Base.Rot * Offset.Rot;
OutSource.Scale = InTarget.Scale * Base.Scale * Offset.Scale;
// 不维持偏移时: OutSource = InTarget (直接吸附)
```

#### 关键参数

`BoneToModify`、`ConstraintSetup[]`（每项含 `TargetBone`、`OffsetOption`、`TransformType`（Translation/Rotation/Scale/Parent）、`PerAxis` 轴过滤）、`ConstraintWeights[]`（每约束权重）。

---

## 镜像与驱动类节点

### Mirror（镜像节点）

> 源码：`AnimGraphRuntime\Private\AnimNodes\AnimNode_Mirror.cpp`、`Engine\Private\Animation\AnimationRuntime.cpp:1432`

Mirror 节点通过 `MirrorDataTable`（镜像数据表）将骨骼姿态沿指定轴镜像。镜像不仅是简单的轴翻转，还涉及骨骼映射和参考旋转校正。

#### 数学原理

**1. 向量镜像（MirrorVector）**

沿镜像轴 $M$（如 X 轴）翻转，即翻转镜像轴的符号分量：

$$
\vec v_{mirrored} = \text{MirrorVector}(\vec v,\ M)
$$

对于镜像轴为 X 的情况：$\vec v' = (-v_x,\ v_y,\ v_z)$

**2. 四元数镜像（MirrorQuat）**

四元数镜像通过翻转与镜像轴相关的分量实现。设镜像轴为 X，则：

$$
q_{mirrored} = (q_w,\ -q_x,\ q_y,\ -q_z)
$$

一般规律：**w 分量不变，镜像轴分量取反，另一正交分量也取反**。

**3. 参考旋转校正**

当源骨骼和目标骨骼不同（如左臂→右臂）时，镜像后需要校正旋转以对齐目标骨骼的参考朝向：

$$
q_{corrected} = q_{mirrored} \cdot \text{MirrorQuat}(q_{ref}^{src},\ M)^{-1} \cdot q_{ref}^{tgt}
$$

**4. 完整镜像变换**

对于非根骨骼，镜像变换在父骨骼空间中进行：

```text
T' = R_parent^{tgt} . Unrotate( MirrorVector( R_parent^{src} . Rotate(T), M ) )
Q' = R_parent^{src} * Q  →  MirrorQuat(·, M)  →  * 校正  →  R_parent^{tgt}^{-1} *
S' = S  (缩放不变)
```

#### 核心代码

```cpp
// AnimationRuntime.cpp —— MirrorPose 的 MirrorTransform lambda
auto MirrorTransform = [&](const FTransform& SourceTransform,
    const FCompactPoseBoneIndex& SourceParentIndex, const FCompactPoseBoneIndex& SourceBoneIndex,
    const FCompactPoseBoneIndex& TargetParentIndex, const FCompactPoseBoneIndex& TargetBoneIndex) -> FTransform
{
    // 平移：旋转到父空间 → 镜像 → 旋转回目标父空间
    FVector T = SourceTransform.GetTranslation();
    T = SourceParentRefRotation.RotateVector(T);
    T = MirrorVector(T, MirrorAxis);
    T = TargetParentRefRotation.UnrotateVector(T);

    // 旋转：旋转到父空间 → 镜像 → 参考旋转校正 → 旋转回目标父空间
    FQuat Q = SourceTransform.GetRotation();
    Q = SourceParentRefRotation * Q;
    Q = MirrorQuat(Q, MirrorAxis);
    Q *= MirrorQuat(SourceBoneRefRotation, MirrorAxis).Inverse() * TargetBoneRefRotation;  // 校正
    Q = TargetParentRefRotation.Inverse() * Q;

    FVector S = SourceTransform.GetScale3D();  // 缩放不变
    return FTransform(Q, T, S);
};
```

---

### PoseDriver / RBF Solver（姿态驱动器 / 径向基函数求解器）

> 源码：`AnimGraphRuntime\Private\RBF\RBFSolver.cpp`、`AnimNodes\AnimNode_PoseDriver.cpp`

PoseDriver 通过 RBF（Radial Basis Function，径向基函数）求解器，根据输入骨骼变换在多个目标姿态间分配权重，驱动 PoseAsset 或曲线。是制作矫正姿态（corrective pose）的核心节点。

#### 数学原理

**1. 距离度量**

RBF 首先计算输入 $x$ 与每个目标 $t_i$ 之间的距离 $d_i$，支持多种距离度量：

| 方法 | 公式 |
|------|------|
| Euclidean（欧氏） | $d = \sqrt{\sum_k (\Delta\theta_k)^2}$（Rotator 分量差） |
| Quaternion（四元数弧长） | $d = \arccos(\|q_1 \cdot q_2\|)$ |
| SwingAngle（摆动角） | 绕 twist 轴正交平面的旋转角 |
| TwistAngle（扭转角） | 绕 twist 轴的旋转分量 |

多目标时取平方和开根：$d_{total} = \sqrt{\sum_i d_i^2}$

**2. 核函数（Kernel）**

根据距离 $x = d / \text{radius}$ 计算权重：

| 核函数 | 公式 |
|--------|------|
| Gaussian | $w = e^{-x^2}$ |
| Linear | $w = \max(1 - x,\ 0)$ |
| Exponential | $w = e^{-x}$ |
| Cubic | $w = (1 - x)^3$ |
| Quintic | $w = (1 - x)^5$ |

**3. Additive 求解器**

最简单的求解方式，对每个目标独立计算核函数权重，不做插值：

$$
w_i = \text{Kernel}\!\left(\frac{d(x,\ t_i)}{r_i}\right)
$$

**4. Interpolative 求解器**

构建 RBF 插值矩阵，确保当输入恰好落在某目标上时权重为 1（精确插值），需要求解线性方程组 $W \cdot \lambda = y$。

**5. 权重归一化**

| 方法 | 行为 |
|------|------|
| OnlyNormalizeAboveOne | 仅当总权重 > 1 时归一化（默认，保留"不足 1"的衰减效果） |
| AlwaysNormalize | 始终归一化到总和 1 |
| NormalizeWithinMedian | 在中值距离范围内渐变归一化，$w' = \text{Lerp}(w/\sum w,\ w,\ \text{bias})$ |

#### 核心代码

```cpp
// RBFSolver.cpp —— Additive 求解
static void SolveAdditive(const FRBFParams& Params, const TArray<FRBFTarget>& Targets,
    const FRBFEntry& Input, float* AllWeights)
{
    for (int32 TargetIdx = 0; TargetIdx < Targets.Num(); TargetIdx++)
    {
        const FRBFTarget& Target = Targets[TargetIdx];
        // 1. 计算距离
        const float Distance = FRBFSolver::FindDistanceBetweenEntries(Target, Input, Params, Target.DistanceMethod);
        // 2. 距离 / 半径归一化
        const float Scaling = FRBFSolver::GetRadiusForTarget(Target, Params);
        const float X = Distance / Scaling;
        // 3. 核函数求权重
        float Weight = GetWeightedValue(X, 1.0f, FunctionType, /*BackCompFix=*/true);
        AllWeights[TargetIdx] = Weight;
    }
}

// 核函数
case ERBFFunctionType::Gaussian:
    return FMath::Exp(-Value * Value);           // e^{-x^2}
case ERBFFunctionType::Linear:
    return FMath::Max(1.0f - Value, 0.0f);        // max(1-x, 0)
case ERBFFunctionType::Exponential:
    return 1.f / FMath::Exp(Value);               // e^{-x}
```

```cpp
// RBFSolver.cpp —— 权重归一化
float TotalWeight = 0.f;
for (float Weight : AllWeights) TotalWeight += Weight;

float WeightScale = 1.f;
if (TotalWeight > 1.f) {
    WeightScale = 1.f / TotalWeight;             // 超过1则归一化
} else {
    switch (Params.NormalizeMethod) {
        case ERBFNormalizeMethod::AlwaysNormalize:
            WeightScale = 1.f / TotalWeight;     // 始终归一化
            break;
        case ERBFNormalizeMethod::NormalizeWithinMedian:
            // 中值距离范围内渐变: bias = (d - min) / (max - min)
            float Bias = FMath::Clamp((MedianDistance - Min) / (Max - Min), 0.f, 1.f);
            WeightScale = FMath::Lerp(1.f / TotalWeight, 1.f, Bias);
            break;
    }
}
```

---

### ModifyCurve（曲线修改节点）

> 源码：`AnimGraphRuntime\Private\AnimNodes\AnimNode_ModifyCurve.cpp`

ModifyCurve 对动画曲线值进行数学运算，支持多种 ApplyMode。

#### 数学原理

| ApplyMode | 运算 | 公式 |
|-----------|------|------|
| Add | 加 | $\text{result} = \text{current} + \text{new}$ |
| Scale | 乘 | $\text{result} = \text{current} \times \text{new}$ |
| Blend | 覆盖 | $\text{result} = \text{new}$ |
| RemapCurve | 重映射 | $\text{result} = \min(\max(\text{current} - \text{new},\ 0) \times \text{scale},\ 1)$ |
| WeightedMovingAverage | 加权移动平均 | $\text{result} = (1-\alpha)\cdot\text{current} + \alpha\cdot\text{new}$ |

运算后统一通过 Alpha 插值到输出：

$$
\text{out} = \text{Lerp}(\text{current},\ \text{result},\ \alpha)
$$

#### 核心代码

```cpp
// AnimNode_ModifyCurve.cpp —— ProcessCurveOperation
switch (Mode)
{
case EModifyCurveApplyMode::Add:
    Result = CurrentValue + NewValue;                           // current + new
    break;
case EModifyCurveApplyMode::Scale:
    Result = CurrentValue * NewValue;                           // current * new
    break;
case EModifyCurveApplyMode::Blend:
    Result = NewValue;                                          // 直接覆盖
    break;
case EModifyCurveApplyMode::RemapCurve:
    Result = FMath::Min(FMath::Max(CurrentValue - NewValue, 0.f) * Scale, 1.f);
    break;
case EModifyCurveApplyMode::WeightedMovingAverage:
    Result = FMath::Lerp(CurrentValue, NewValue, Alpha);        // 加权移动平均
    break;
}
// 最终通过 Alpha 混合到输出
OutputValue = FMath::Lerp(CurrentValue, Result, Alpha);
```

---

## 骨骼控制类补充节点

### CopyBone / CopyBoneDelta（骨骼复制）

> 源码：`AnimGraphRuntime\Private\BoneControllers\AnimNode_CopyBone.cpp`、`AnimNode_CopyBoneDelta.cpp`

**CopyBone** 将源骨骼的变换（平移/旋转/缩放，可按通道选择）复制到目标骨骼，支持空间转换。

**CopyBoneDelta** 复制源骨骼相对于参考姿态的**增量（delta）**到目标骨骼，支持 Accumulate（累加）和 Copy（覆盖）两种模式。

#### 数学原理

CopyBoneDelta 的核心是计算源骨骼相对参考姿态的增量变换：

$$
\Delta T_{src} = T_{src} \circ T_{ref}^{-1}
$$

然后根据模式应用到目标骨骼：

- **Accumulate（累加）**：$\text{tgt}' = \text{tgt} + \Delta T_{src} \times \text{multiplier}$
- **Copy（覆盖）**：$\text{tgt}' = \Delta T_{src} \times \text{multiplier}$

旋转增量通过轴-角分解后乘以旋转乘数：

$$
\Delta q = \text{Quat}(\hat n,\ \theta \cdot m)
$$

#### 核心代码

```cpp
// AnimNode_CopyBoneDelta.cpp —— 增量复制
SourceTM.SetToRelativeTransform(RefLSTransform);  // Delta = Src - Ref

if (CopyMode == CopyBoneDeltaMode::Accumulate)
{
    if (bCopyTranslation)
        TargetTM.AddToTranslation(SourceTM.GetTranslation() * TranslationMultiplier);
    if (bCopyRotation)
    {
        FVector Axis; float Angle;
        SourceTM.GetRotation().ToAxisAndAngle(Axis, Angle);     // 轴-角分解
        TargetTM.SetRotation(FQuat(Axis, Angle * RotationMultiplier) * TargetTM.GetRotation());
    }
    if (bCopyScale)
        TargetTM.SetScale3D(TargetTM.GetScale3D() * (SourceTM.GetScale3D() * ScaleMultiplier));
}
else // Copy 模式：直接覆盖
{
    if (bCopyRotation)
    {
        FVector Axis; float Angle;
        SourceTM.GetRotation().ToAxisAndAngle(Axis, Angle);
        TargetTM.SetRotation(FQuat(Axis, Angle * RotationMultiplier));
    }
}
```

---

### TwistCorrectiveNode（扭转校正节点）

> 源码：`AnimGraphRuntime\Private\BoneControllers\AnimNode_TwistCorrectiveNode.cpp`

TwistCorrectiveNode 通过测量骨骼的扭转角度来驱动矫正曲线值，常用于制作肘部/膝盖弯曲时的肌肉形变矫正。

#### 数学原理

节点计算**基础轴**与**扭转轴**在扭转平面法线上的投影角度差：

1. 取扭转平面法线 $\vec n$（通过 `TwistPlaneNormalAxis` 变换到骨骼空间）
2. 计算基础轴与法线的点积：$d_{base} = \vec n \cdot \vec v_{base}$
3. 计算扭转轴与法线的点积：$d_{twist} = \vec n \cdot \vec v_{twist}$
4. 通过反正弦得到角度：$\theta_{base} = \arcsin(d_{base})$，$\theta_{twist} = \arcsin(d_{twist})$
5. 角度差：$\Delta\theta = \theta_{twist} - \theta_{base}$

然后将角度差映射到 $[0, 1]$ 范围驱动曲线：

$$
\text{value} = \frac{\text{Clamp}(\Delta\theta,\ \theta_{ref},\ \theta_{max}) - \theta_{ref}}{\theta_{max} - \theta_{ref}} \times (\text{RemappedMax} - \text{RemappedMin})
$$

#### 核心代码

```cpp
// AnimNode_TwistCorrectiveNode.cpp —— 角度计算
float FAnimNode_TwistCorrectiveNode::GetAngle(const FVector& Base, const FVector& Twist,
    const FTransform& ReferencetBoneTransform) const
{
    FVector TwistPlaneNormal = TwistPlaneNormalAxis.GetTransformedAxis(ReferencetBoneTransform);

    float BaseAngle = 0.0f, TwistAngle = 0.0f;
    float BaseDotProduct = FVector::DotProduct(TwistPlaneNormal, Base);
    if (BaseDotProduct > 0.0f)
        BaseAngle = FMath::Asin(BaseDotProduct);        // θ_base = arcsin(n·v_base)

    float TwistDotProduct = FVector::DotProduct(TwistPlaneNormal, Twist);
    if (TwistDotProduct > 0.0f)
        TwistAngle = FMath::Asin(TwistDotProduct);      // θ_twist = arcsin(n·v_twist)

    return TwistAngle - BaseAngle;                       // Δθ = θ_twist - θ_base
}

// 映射到 [RemappedMin, RemappedMax]
const float FinalMappedValue = (FMath::Clamp(CurAngle, ReferenceAngle, RangeMaxInRadian) - ReferenceAngle)
    * (RemappedMax - RemappedMin) / (RangeMaxInRadian - ReferenceAngle);
Context.Curve.Set(CurveName, FinalMappedValue * Alpha);
```

---

### HandIKRetargeting（手部 IK 重定向）

> 源码：`AnimGraphRuntime\Private\BoneControllers\AnimNode_HandIKRetargeting.cpp`

HandIKRetargeting 用于在不同骨骼比例的角色间重定向手部位置，通过计算 IK 手到 FK 手的平移差，按权重混合后施加到目标骨骼。

#### 数学原理

根据 `HandFKWeight` 在左右手之间混合 FK 和 IK 位置：

$$
\vec p_{FK} = \text{Lerp}(\vec p_{FK}^{left},\ \vec p_{FK}^{right},\ w_{FK})
$$

$$
\vec p_{IK} = \text{Lerp}(\vec p_{IK}^{left},\ \vec p_{IK}^{right},\ w_{FK})
$$

计算 IK→FK 的平移差（按轴应用 `PerAxisAlpha`）：

$$
\vec \Delta = (\vec p_{FK} - \vec p_{IK}) \times \vec \alpha_{perAxis}
$$

将平移差施加到所有 `IKBonesToMove` 骨骼：

$$
\vec p'_{bone} = \vec p_{bone} + \vec \Delta
$$

#### 核心代码

```cpp
// AnimNode_HandIKRetargeting.cpp
// 按权重混合左右手的 FK/IK 位置
FKLocation = FMath::Lerp<FVector>(LeftHandFKLocation, RightHandFKLocation, HandFKWeight);
IKLocation = FMath::Lerp<FVector>(LeftHandIKLocation, RightHandIKLocation, HandFKWeight);

// IK → FK 平移差，按轴应用 alpha
const FVector IK_To_FK_Translation = (FKLocation - IKLocation) * PerAxisAlpha;

// 施加到目标骨骼
for (const FBoneReference& BoneReference : IKBonesToMove)
{
    FTransform BoneTransform = Output.Pose.GetComponentSpaceTransform(BoneIndex);
    BoneTransform.AddToTranslation(IK_To_FK_Translation);
    OutBoneTransforms.Add(FBoneTransform(BoneIndex, BoneTransform));
}
```

---

### ScaleChainLength（链长缩放）

> 源码：`AnimGraphRuntime\Private\BoneControllers\AnimNode_ScaleChainLength.cpp`

ScaleChainLength 通过缩放骨骼链的局部平移，使链的总长度匹配到目标位置。

#### 数学原理

计算期望链长与初始链长的比值，按 Alpha 混合后统一缩放链上每根骨骼的平移：

$$
s = \frac{|\vec p_{target} - \vec p_{start}|}{L_{initial}}
$$

$$
s_{\alpha} = \text{Lerp}(1,\ s,\ \alpha)
$$

$$
\vec t'_i = \vec t_i \cdot s_{\alpha} \quad \forall i \in \text{chain}
$$

初始链长 $L_{initial}$ 有三种计算方式：
- **FixedDefaultLengthValue**：使用固定 `DefaultChainLength`
- **Distance**：链首尾在组件空间的距离
- **ChainLength**：所有骨骼局部平移长度之和

#### 核心代码

```cpp
// AnimNode_ScaleChainLength.cpp
const double DesiredChainLength = (TargetLocationCompSpace - StartTransformCompSpace.GetLocation()).Size();
const double InitialChainLength = GetInitialChainLength(Output.Pose, CSPose);
const double ChainLengthScale = DesiredChainLength / InitialChainLength;
const double ChainLengthScaleWithAlpha = FMath::LerpStable(1.0, ChainLengthScale, ActualAlpha);

// 缩放链上所有骨骼的局部平移
for (const FCompactPoseBoneIndex& BoneIndex : ChainBoneIndices)
{
    LSPose[BoneIndex].ScaleTranslation(ChainLengthScaleWithAlpha);
}
```

---

### ApplyLimits（角度限制）

> 源码：`AnimGraphRuntime\Private\BoneControllers\AnimNode_ApplyLimits.cpp`、`AnimationCore\Private\AngularLimit.h`

ApplyLimits 对骨骼旋转施加欧拉角范围限制，将旋转约束在 $[\theta_{min},\ \theta_{max}]$ 范围内。

#### 数学原理

将骨骼旋转相对于参考姿态旋转分解为欧拉角，然后逐轴 clamp：

$$
\theta_{clamped} = \text{Clamp}(\theta_{current},\ \theta_{min} + \theta_{offset},\ \theta_{max} + \theta_{offset})
$$

约束后通过 Alpha 与原始姿态混合：

$$
\text{out} = \text{Lerp}(\text{original},\ \text{clamped},\ \alpha)
$$

#### 核心代码

```cpp
// AnimNode_ApplyLimits.cpp
FQuat BoneRotation = BoneTransform.GetRotation();
// 相对参考姿态的欧拉角范围约束
if (AnimationCore::ConstrainAngularRangeUsingEuler(
        BoneRotation, RefBoneTransform.GetRotation(),
        AngularLimit.LimitMin + AngularOffsets[i],
        AngularLimit.LimitMax + AngularOffsets[i]))
{
    BoneTransform.SetRotation(BoneRotation);
    bAppliedLimit = true;
}

// 通过 alpha 混合约束后姿态与原始姿态
FAnimationRuntime::BlendTwoPosesTogether(AnimationPoseData0, AnimationPoseData1, BlendWeight, BlendedAnimationPoseData);
```

---

### CopyPoseFromMesh（从网格复制姿态）

> 源码：`AnimGraphRuntime\Private\AnimNodes\AnimNode_CopyPoseFromMesh.cpp`

CopyPoseFromMesh 从另一个 SkeletalMeshComponent 复制骨骼姿态到当前组件，支持不同骨架间的骨骼名映射。常用于角色装备（武器、服装）跟随主体角色动画。

#### 数学原理

当源骨架与目标骨架不同时，通过骨骼名建立映射表 `BoneMapToSource`。复制时若使用 `bUseMeshPose`，直接复制组件空间变换；否则将组件空间变换转换为局部空间：

$$
\text{Local}_{target} = \text{CS}_{child} \circ \text{CS}_{parent}^{-1}
$$

即子骨骼组件空间变换相对于父骨骼组件空间变换的相对变换。

#### 核心代码

```cpp
// AnimNode_CopyPoseFromMesh.cpp —— 局部空间复制
const FTransform& ParentTransform = SourceMeshTransformArray[ParentIndex];
const FTransform& ChildTransform = SourceMeshTransformArray[SourceBoneIndex];
OutPose[PoseBoneIndex] = ChildTransform.GetRelativeTransform(ParentTransform);  // CS→Local

// 或直接复制组件空间姿态
if (bUseMeshPose)
{
    MeshPoses.SetComponentSpaceTransform(PoseBoneIndex, SourceMeshTransformArray[SourceBoneIndex]);
}
```

---

## 延伸查阅

- [UE 动画系统：姿态、数据流和节点索引](./ue-animation-node-math.md)
