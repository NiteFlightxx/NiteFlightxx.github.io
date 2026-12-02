---
title: UE 动画节点：混合、播放与惯性化
excerpt: 对照混合权重、播放节点和惯性化算法的姿态数据流。
date: '2026-06-25'
category: Animation
subtopic: AnimationFoundation
tags:
  - UE5
  - 动画
  - IK
readTime: 阅读约25分钟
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
readingOrder: 46
---

姿态混合将多个动画输入组合为输出，播放负责产生时序姿态，惯性化降低切换引起的突变。本文集中查阅这些节点的数学、参数、输入输出和具体实现。

## 混合类节点

所有混合数学逻辑汇聚于 `Engine\Private\Animation\AnimationRuntime.cpp`。核心是两个模板辅助函数：

- **Overwrite**（初始化）：$\text{Dest} = \text{Source} \cdot w$
- **Accumulate**（累加）：$\text{Dest} \mathrel{+}= w \cdot \text{Source}$（旋转用最短弧线四元数累加）

对归一化权重 $\sum w_i = 1$，输出为凸插值 $\text{Out} = \sum w_i \cdot \text{Pose}_i$。

### TwoWayBlend / MultiWayBlend

**文件**：`AnimGraphRuntime\Public\AnimNodes\AnimNode_TwoWayBlend.h`（MultiWayBlend 同理）

#### 数学原理

**TwoWayBlend**：给定权重 $\alpha$（Pose B 的权重）：

$$
\boxed{\;\text{Out} = (1-\alpha)\cdot \text{Pose}_A + \alpha \cdot \text{Pose}_B\;}
$$

旋转通道用最短弧线四元数球面插值（`AccumulateWithShortestRotation` 自动取 $q$ 或 $-q$ 中较近者）。

**MultiWayBlend**：多路加权平均。若 `bNormalizeAlpha=true`，先归一化权重：

$$
w_i' = \frac{w_i}{\sum_j w_j}, \qquad \text{Out} = \sum_i w_i' \cdot \text{Pose}_i
$$

归一化后为凸组合（权重和为 1）；否则为原始权重加权和（可能非凸）。

**Alpha 输入三模式**：Float / Bool（经 `FInputAlphaBoolBlend` 产生类指数过渡曲线）/ Curve（查表）。

#### 核心代码

```cpp
// AnimationRuntime.cpp —— BlendPosesTogether (MultiWayBlend 核心)
BlendPose<Overwrite>(SourcePoses[0], OutPose, w0);      // 初始化 = pose0 * w0
for (i = 1..N)
    BlendPose<Accumulate>(SourcePoses[i], OutPose, wi);  // += wi * pose_i
OutPose.NormalizeRotations();   // 四元数累加后需归一化
```

```cpp
// AnimNode_MultiWayBlend.cpp —— Alpha 归一化
TotalAlpha = sum(DesiredAlphas);
if (bNormalizeAlpha && TotalAlpha > ZERO_ANIMWEIGHT_THRESH)
    CachedAlphas[i] = AlphaScaleBias.ApplyTo(DesiredAlphas[i] / TotalAlpha);  // 归一化为和 1
else
    CachedAlphas[i] = AlphaScaleBias.ApplyTo(DesiredAlphas[i]);               // 原始权重
```

---

### LayeredBoneBlend（分层骨骼混合）

**文件**：`AnimGraphRuntime\Public\AnimNodes\AnimNode_LayeredBoneBlend.h`

#### 数学原理

**逐骨骼（per-bone）权重混合**。每个骨骼 $b$ 有自己的混合权重 $w_b$ 与贡献层索引：

$$
\text{Out}_b = (1-w_b)\cdot \text{Base}_b + w_b \cdot {\text{Layer}_{s(b)}}_b
$$

其中 $s(b)$ 是骨骼 $b$ 贡献最多的层索引（由 `BlendWeights`/`LayerSetup` 决定）。

**Mesh Space 旋转混合**（`bMeshSpaceRotationBlend`）：在网格空间（而非局部空间）做旋转插值，避免父骨骼旋转影响下骨骼的插值方向。做法是累积父链旋转乘积：

$$
R_b^{mesh} = R_b^{local} \cdot R_{parent(b)}^{mesh}
$$

然后插值 $R_b^{blend} = \text{FastLerp}(R_{b,src}^{mesh}, R_{b,tgt}^{mesh}, w_b)$，再转回局部：

$$
R_b^{local,new} = (R_{parent(b)}^{mesh,blend})^{-1} \cdot R_b^{blend}
$$

Mesh Space 缩放混合同理。Root Space 模式把根骨的累积旋转设为 Identity，使旋转位于根空间。

#### 核心代码

```cpp
// AnimationRuntime.cpp —— BlendPosesPerBoneFilter 核心
// 对每个骨骼 b:
PoseIndex = BoneBlendWeights[b].SourceIndex;     // 贡献层索引
BlendWeight = BoneBlendWeights[b].BlendWeight;   // per-bone 权重
if (!Relevant)        BlendAtom = BaseAtom;
else if (FullWeight)  BlendAtom = TargetAtom;
else {
    BlendAtom = BaseAtom;
    BlendAtom.BlendWith(TargetAtom, BlendWeight);   // Out = Base*(1-w) + Target*w
}
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `BasePose` / `BlendPoses[]` | 基础姿态 / 各层姿态 |
| `BlendWeights[]` | 每层权重 |
| `BlendMode` | BranchFilter vs BlendMask（UBlendProfile） |
| `bMeshSpaceRotationBlend` / `bRootSpaceRotationBlend` | 旋转混合空间 |
| `bMeshSpaceScaleBlend` | 缩放混合空间 |
| `CurveBlendOption` | 曲线混合方式 |

---

### BlendBoneByChannel（按通道混合）

**文件**：`AnimGraphRuntime\Public\AnimNodes\AnimNode_BlendBoneByChannel.h`

#### 数学原理

对指定骨骼对（源→目标），按 $\alpha$ 在**选定的通道**（Translation/Rotation/Scale 之一或多个）上做插值，其余通道保留 A：

$$
\text{Out}_{channel} = (1-\alpha)\cdot T_{channel}^{A} + \alpha \cdot T_{channel}^{B}
$$

通道过滤发生在混合之后：只把所选通道从插值结果复制回目标。

`FTransform::Blend` 即每通道 lerp：$\text{Blended} = (1-a)\cdot\text{Target} + a\cdot\text{Source}$。

#### 核心代码

```cpp
// AnimNode_BlendBoneByChannel.cpp
BlendedTransform.Blend(TargetTransform, SourceTransform, InternalBlendAlpha);  // (1-a)*Target + a*Source
if (bBlendTranslation) TargetTransform.SetTranslation(BlendedTransform.GetTranslation());
if (bBlendRotation)    TargetTransform.SetRotation(BlendedTransform.GetRotation());
if (bBlendScale)       TargetTransform.SetScale3D(BlendedTransform.GetScale3D());
```

#### 关键参数

`Alpha`、`BoneDefinitions[]`（每项含 `SourceBone`/`TargetBone`/`bBlendTranslation`/`bBlendRotation`/`bBlendScale`）、`TransformsSpace`（BoneSpace/ComponentSpace/WorldSpace/ParentBoneSpace）。

---

### ApplyAdditive / MakeDynamicAdditive（叠加动画）

**文件**：`AnimGraphRuntime\Public\AnimNodes\AnimNode_ApplyDynamicAdditive.h` / `AnimNode_MakeDynamicAdditive.h`

#### 数学原理

叠加动画（Additive）记录姿态相对基础姿势的**差值（delta）**，应用时叠加回去。三通道 delta 定义不同：

**MakeDynamicAdditive —— delta 计算**（`ConvertTransformToAdditive`）：

$$
\Delta q_{rot} = q_{target} \cdot q_{base}^{-1} \quad(\text{旋转：四元数除法 = 相对旋转})
$$

$$
\Delta \vec t = \vec t_{target} - \vec t_{base} \quad(\text{位移：加法差值})
$$

$$
\boxed{\;\Delta \vec s = \frac{\vec s_{target}}{\vec s_{base}} - \vec 1 \quad(\text{缩放：乘法增量，应用时为 } \vec s_{base}\cdot(\vec 1 + \Delta\vec s)\;)\;}
$$

**Mesh Space additive**：先把基础和叠加姿态通过 `ConvertPoseToMeshRotation` 转到网格旋转空间（旋转空间），再做 delta。这样旋转 delta 相对网格空间而非局部空间，可正确叠加跨骨链的旋转。

**ApplyAdditive —— delta 应用**（`AccumulateWithAdditiveScale`，权重 $\alpha$）：

$$
\vec t_{out} = \vec t_{base} + \alpha \cdot \Delta\vec t
$$

$$
q_{out} = \text{normalize}\!\left(\Delta q^{\,\alpha}\right) \cdot q_{base}
$$

$$
\vec s_{out} = \vec s_{base} \cdot (\vec 1 + \alpha \cdot \Delta\vec s)
$$

其中 $\Delta q^{\,\alpha}$ 表示对 delta 旋转按 $\alpha$ 缩放角度（球面插值到单位旋转）。

#### 核心代码

```cpp
// AnimationRuntime.cpp —— ConvertTransformToAdditive (delta 计算)
TargetTransform.SetRotation(  TargetRot * BaseRot.Inverse() );                          // 旋转: 四元数差
TargetTransform.SetTranslation( TargetTrans - BaseTrans );                             // 位移: 加法差
TargetTransform.SetScale3D( TargetScale * SafeScaleReciprocal(BaseScale) - 1.f );        // 缩放: 乘法增量
TargetTransform.NormalizeRotation();
```

#### 关键参数

`Base`、`Additive`、`Alpha`、`AlphaInputType`（Float/Bool/Curve）、`bMeshSpaceAdditive`（MakeDynamicAdditive 的网格空间模式）。

---

### Inertialization（惯性化）

**文件**：`Engine\Classes\Animation\AnimNode_Inertialization.h` / `Engine\Private\Animation\AnimNode_Inertialization.cpp`
（基于 Bollo 的 GDC 2018 演讲）

#### 数学原理

这是**临界阻尼五次衰减**，而非简单弹簧。在每条曲线/骨骼通道上独立评估，具有边界初速度。

目标：在 $t=t_1$ 时位置、速度、加速度均收敛至零（$x(t_1)=x'(t_1)=x''(t_1)=0$），且无超调。

设初始偏移 $x_0$、初速度 $v_0$（由两帧姿态差估算），衰减时长 $t_1$，用**五次多项式**：

$$
x(t) = A t^5 + B t^4 + C t^3 + D t^2 + v_0\, t + x_0
$$

由边界条件（$t=0$: $x=x_0, x'=v_0, x''=a_0$；$t=t_1$: $x=x'=x''=0$）解得系数：

$$
A = -\frac{0.5(a_0 t_1^2 + 6 t_1 v_0 + 12 x_0)}{t_1^5}
$$

$$
B = \frac{0.5(3 a_0 t_1^2 + 16 t_1 v_0 + 30 x_0)}{t_1^4}
$$

$$
C = -\frac{0.5(3 a_0 t_1^2 + 12 t_1 v_0 + 20 x_0)}{t_1^3}
$$

$$
D = 0.5\, a_0
$$

其中初始加速度 $a_0 = \max\!\left(0,\ \dfrac{-8 t_1 v_0 - 20 x_0}{t_1^2}\right)$（来自 $t_1$ 处零抖动条件，钳到 $\ge 0$ 防超调）。

符号/超调钳制：若 $x_0 < 0$ 全部取反；若 $v_0 > 0$（背离目标）钳为 $v_0 = 0$。

**应用**：对每骨骼，把捕获的（方向、幅度、速度）三元组用衰减曲线包裹后加回：

$$
\text{Translation} \mathrel{+}= \hat d \cdot \text{CalcInertialFloat}(|\Delta\vec t|, v, t, t_1)
$$

$$
\text{Rotation} = \text{FQuat}(\text{axis},\ \text{CalcInertialFloat}(\theta, v, t, t_1)) \cdot \text{Rotation}
$$

#### 核心代码

```cpp
// AnimNode_Inertialization.cpp —— 五次衰减求解器 CalcInertialFloat
double CalcInertialFloat(double x0, double v0, double t, double t1)
{
    // 符号/超调钳制
    if (x0 < 0) { x0 = -x0; v0 = -v0; }
    if (v0 > 0) v0 = 0;                                   // 背离目标: 钳为 0
    t1 = FMath::Min(t1, -5.0 * x0 / v0);                  // 时间钳制防过冲
    const double a0 = FMath::Max(0.0, (-8.0 * t1 * v0 - 20.0 * x0) / (t1 * t1));

    // 五次系数
    const double A = -0.5 * (a0 * t1*t1 + 6.0 * t1 * v0 + 12.0 * x0) / (t1*t1*t1*t1*t1);
    const double B =  0.5 * (3.0 * a0 * t1*t1 + 16.0 * t1 * v0 + 30.0 * x0) / (t1*t1*t1*t1);
    const double C = -0.5 * (3.0 * a0 * t1*t1 + 12.0 * t1 * v0 + 20.0 * x0) / (t1*t1*t1);
    const double D =  0.5 * a0;

    // Horner 法则求值
    return (((((A * t) + B) * t + C) * t + D) * t + v0) * t + x0;
}
```

#### 关键参数

`Source`、`DefaultBlendProfile`（每骨骼衰减时长）、`FilteredCurves`/`FilteredBones`（排除项）、`bResetOnBecomingRelevant`。运行时通过 `RequestInertialization(Duration, BlendProfile)` 消息传入时长。

---

## 惯性化外推与混合类补充节点

### DeadBlending（死混合 / 惯性化外推）

> 源码：`Engine\Private\Animation\AnimNode_DeadBlending.cpp`、`AnimNode_DeadBlending.h`

DeadBlending（死混合）是 UE 5 中 Inertialization（惯性化）的新一代实现。与传统的 Inertialization 节点（五次多项式衰减）不同，DeadBlending 采用**指数衰减 + 速度前向外推**模型，基于"半衰期（half-life）"参数控制衰减速率，数学上更简洁且物理意义更明确。

#### 数学原理

当动画源节点突然停止或切换时，DeadBlending 记录上一帧的姿态 $x_0$ 与速度 $v$，然后沿速度方向前向外推，同时以指数衰减让速度趋于零。衰减常数由半衰期 $h$ 决定：

$$
c = \frac{\ln 2}{h}
$$

衰减因子为 $(1 - e^{-c\,t})$。对于**平移**外推：

$$
x(t) = x_0 + \frac{v}{c}\left(1 - e^{-c\,t}\right)
$$

对于**旋转**，采用旋转向量（axis-angle 的 $\theta\hat n$ 形式）外推后左乘到原旋转上：

$$
q(t) = \text{Exp}\!\left(\frac{v}{c}\left(1 - e^{-c\,t}\right)\right) \cdot q_0
$$

对于**缩放**，默认采用指数插值（Eerp），在 log 空间外推：

$$
s(t) = \text{Exp}\!\left(\frac{v}{c}\left(1 - e^{-c\,t}\right)\right) \cdot s_0
$$

#### 自适应半衰期

DeadBlending 的核心创新是**根据速度与位移差自适应调整每根骨骼的半衰期**。设源→目标位移差 $\Delta = x_{dst} - x_{src}$，当前速度 $v$，则：

$$
h_{adapt} = \text{Clamp}\!\left(h \cdot \frac{\Delta}{\text{sign}(v)\cdot\max(|v|,\varepsilon)},\ h_{min},\ h_{max}\right)
$$

- 当速度方向与位移方向一致时：速度越大→半衰期越小（快速到达目标）；速度越小→半衰期越大（缓慢逼近）。
- 当速度方向与位移相反时：结果为负，被 clamp 到 $h_{min}$（快速停止）。

#### 核心代码

```cpp
// AnimNode_DeadBlending.cpp —— 指数衰减前向外推
static constexpr float Ln2 = 0.69314718056f;

static inline FVector ExtrapolateTranslation(
    const FVector Translation, const FVector3f Velocity, const float Time,
    const FVector3f DecayHalflife, const float Epsilon = UE_SMALL_NUMBER)
{
    if (Velocity.SquaredLength() > Epsilon)
    {
        const FVector3f C = VectorDivMax(Ln2, DecayHalflife, Epsilon);          // c = ln2 / h
        return Translation + (FVector)(
            VectorDivMax(Velocity, C, Epsilon) *                                 // (v/c)
            (FVector3f::OneVector - VectorInvExpApprox(C * Time)));               // *(1 - e^{-c*t})
    }
    return Translation;
}

// 旋转外推：用旋转向量形式
static inline FQuat ExtrapolateRotation(...)
{
    const FVector3f C = VectorDivMax(Ln2, DecayHalflife, Epsilon);
    return FQuat::MakeFromRotationVector(
        (FVector)(VectorDivMax(Velocity, C, Epsilon) *
        (FVector3f::OneVector - VectorInvExpApprox(C * Time)))) * Rotation;
}

// 自适应半衰期
static inline float ComputeDecayHalfLifeFromDiffAndVelocity(
    const float SrcDstDiff, const float SrcVelocity,
    const float HalfLife, const float HalfLifeMin, const float HalfLifeMax,
    const float Epsilon = UE_KINDA_SMALL_NUMBER)
{
    return FMath::Clamp(
        HalfLife * (SrcDstDiff / ClipMagnitudeToGreaterThanEpsilon(SrcVelocity, Epsilon)),
        HalfLifeMin, HalfLifeMax);
}
```

#### 速度估计与限幅

速度通过相邻两帧差分计算，并做最大速度限幅防止外推爆炸：

```cpp
// 速度 = (当前 - 上一帧) / dt
BoneTranslationVelocities[Idx] = (FVector3f)(TranslationDiff / SrcPoseCurr.DeltaTime);
BoneTranslationVelocities[Idx] = BoneTranslationVelocities[Idx].GetClampedToMaxSize(MaximumTranslationVelocity);
```

#### 关键参数

| 参数 | 含义 |
|------|------|
| `ExtrapolationHalfLife` | 基准半衰期 $h$（秒），控制总体衰减速度 |
| `ExtrapolationHalfLifeMin` / `Max` | 自适应半衰期的 clamp 范围 |
| `MaximumTranslationVelocity` / `RotationVelocity` / `ScaleVelocity` | 速度限幅，防外推爆炸 |
| `bLinearlyInterpolateScales` | 缩放是否用线性插值（默认 false = Eerp 指数插值） |

---

### BlendSpace 系列（混合空间）

> 源码：`AnimGraphRuntime\Private\AnimNodes\AnimNode_BlendSpacePlayer.cpp`、`AnimNode_RotationOffsetBlendSpace.cpp`、`AnimNode_BlendSpaceEvaluator.cpp`

BlendSpace（混合空间）是 UE 中最常用的动画混合节点之一，通过在 2D 参数空间中放置多个动画样本，根据输入坐标自动插值生成混合姿态。

#### 数学原理

**1. 网格采样与三角剖分**

BlendSpace 在 2D 参数空间（如速度 × 方向）中放置动画样本。当输入坐标 $(x, y)$ 落入某三角形单元时，通过**Delaunay 三角剖分**确定其所在的三角形单元的三个顶点样本 $S_1, S_2, S_3$，然后用**重心坐标**计算权重：

$$
w_i = \text{Barycentric}(x, y,\ S_1, S_2, S_3)
$$

满足 $w_1 + w_2 + w_3 = 1$，每个 $w_i \geq 0$。

**2. 权重归一化**

`FBlendSampleData::NormalizeDataWeight` 确保所有活跃样本权重之和为 1：

$$
w_i' = \frac{w_i}{\sum_j w_j}
$$

**3. 逐轴惯性混合滤波**

BlendSpacePlayer 在坐标快速变化时使用 `BlendFilter`（逐轴惯性化滤波器）平滑过渡，避免姿态跳变。每个轴的惯性滤波独立处理：

$$
x_{smooth}(t) = x_{smooth}(t-\Delta t) + (x_{target} - x_{smooth}(t-\Delta t)) \cdot (1 - e^{-k\cdot\Delta t})
$$

#### RotationOffsetBlendSpace（AimOffset）

RotationOffsetBlendSpace（瞄准偏移混合空间）是 BlendSpace 的变体，专门用于**叠加旋转**。它将 BlendSpace 输出的 Mesh Space 旋转作为叠加姿态，叠加到基础姿态上：

$$
q_{out} = \text{AccumulateMeshSpaceRotationAdditive}(q_{base},\ \Delta q_{blendSpace}^{\,\alpha})
$$

当 `bApplyAdditiveInRootSpace` 为 true 时，使用根空间旋转叠加。

#### 核心代码

```cpp
// AnimNode_RotationOffsetBlendSpace.cpp —— 叠加混合空间旋转
void FAnimNode_RotationOffsetBlendSpace::Evaluate_AnyThread(FPoseContext& Context)
{
    BasePose.Evaluate(Context);  // 1. 求值基础姿态

    if (bIsLODEnabled && FAnimWeight::IsRelevant(ActualAlpha) && GetBlendSpace())
    {
        // 2. 求值 MeshSpace 旋转叠加混合空间
        FPoseContext MeshSpaceRotationAdditivePoseContext(Context);
        FAnimNode_BlendSpacePlayer::Evaluate_AnyThread(MeshSpaceRotationAdditivePoseContext);

        // 3. 叠加到基础姿态
        FAnimationPoseData BaseAnimationPoseData(Context);
        const FAnimationPoseData AdditiveAnimationPoseData(MeshSpaceRotationAdditivePoseContext);

        if (bApplyAdditiveInRootSpace)
            FAnimationRuntime::AccumulateRootSpaceRotationAdditiveToLocalPose(
                BaseAnimationPoseData, AdditiveAnimationPoseData, ActualAlpha);
        else
            FAnimationRuntime::AccumulateMeshSpaceRotationAdditiveToLocalPose(
                BaseAnimationPoseData, AdditiveAnimationPoseData, ActualAlpha);

        Context.Pose.NormalizeRotations();  // 叠加后需归一化四元数
    }
}
```

---

## 播放与混合列表节点

### BlendList 系列（混合列表）

> 源码：`AnimGraphRuntime\Private\AnimNodes\AnimNode_BlendListBase.cpp`、`BlendListByBool.cpp`、`BlendListByEnum.cpp`、`BlendListByInt.cpp`

BlendList 系列节点根据离散输入（Bool/Enum/Int）选择活跃姿态，并在切换时进行平滑过渡。包括 BlendListBase（基类）、BlendListByBool、BlendListByEnum、BlendListByInt。

#### 数学原理

**1. 离散选择 + 权重过渡**

当活跃索引变化时，旧姿态权重从 $w$ 衰减到 0，新姿态权重从 $w$ 上升到 1，通过 `FAlphaBlend` 控制过渡曲线（支持线性、缓动、自定义曲线）。

过渡时间根据当前权重差缩放，保证一致性：

$$
t_{remaining} = t_{blend} \times |w_{target} - w_{current}|
$$

**2. 权重归一化**

每帧更新后归一化所有活跃姿态权重：

$$
w_i' = \frac{w_i}{\sum_j w_j}
$$

**3. 惯性化过渡**

支持 `EBlendListTransitionType::Inertialization`，切换时请求惯性化而非传统权重过渡，实现帧间无缝混合。

**4. 逐骨骼混合（BlendProfile）**

支持 `UBlendProfile` 按骨骼设定不同混合权重和时间偏移，通过 `FBlendSampleData::NormalizeDataWeight` 归一化逐骨骼权重。

#### 核心代码

```cpp
// AnimNode_BlendListBase.cpp —— 权重过渡与归一化
for (int32 i = 0; i < PerBlendData.Num(); ++i)
{
    FAlphaBlend& Blend = PerBlendData[i].Blend;
    Blend.Update(Context.GetDeltaTime());           // 推进 alpha 混合
    PerBlendData[i].Weight = Blend.GetBlendedValue();
    SumWeight += PerBlendData[i].Weight;
}

// 归一化权重
if (SumWeight > ZERO_ANIMWEIGHT_THRESH && FMath::Abs(SumWeight - 1.0f) > ZERO_ANIMWEIGHT_THRESH)
{
    float ReciprocalSum = 1.0f / SumWeight;
    for (int32 i = 0; i < PerBlendData.Num(); ++i)
        PerBlendData[i].Weight *= ReciprocalSum;
}

// 逐骨骼混合归一化
if (CurrentBlendProfile)
    FBlendSampleData::NormalizeDataWeight(PerBoneSampleData);
```

#### 评估加速路径

```cpp
// 两个活跃姿态且无 BlendProfile 时的快速路径
BlendPose[FirstPoseIndex].Evaluate(Output);              // 直接求值到输出
FPoseContext Pose2(Output);
BlendPose[SecondPoseIndex].Evaluate(Pose2);
FAnimationRuntime::BlendTwoPosesTogetherInPlace(        // 原地混合，避免第三份姿态分配
    InOutPoseData, PoseTwoData, BlendWeights[FirstPoseIndex]);
```

---

### RandomPlayer（随机播放器）

> 源码：`AnimGraphRuntime\Private\AnimNodes\AnimNode_RandomPlayer.cpp`

RandomPlayer 根据概率分布随机播放动画序列，支持循环次数范围和播放速率范围，在序列切换时进行混合。

#### 数学原理

**1. 概率归一化与累积分布函数（CDF）**

将每个序列的 `ChanceToPlay` 归一化并构建 CDF：

$$
p_i' = \frac{p_i}{\sum_j p_j}, \qquad \text{CDF}_i = \sum_{k=0}^{i} p_k'
$$

选择序列时生成 $[0,1)$ 均匀随机数 $r$，通过**二分搜索**（`Algo::UpperBound`）在 CDF 数组中查找：

$$
\text{index} = \text{UpperBound}(\text{CDF},\ r)
$$

**2. 洗牌模式（Shuffle Mode）**

不使用概率，而是构建一个打乱的索引列表，逐个弹出，确保每个序列播放一次且不连续重复（Fisher-Yates 洗牌）。

**3. 切换混合**

当当前序列剩余循环数为 0 且进入混合窗口时，开始向下一序列过渡：

$$
w_{current} = 1 - \alpha_{blend}, \qquad w_{next} = \alpha_{blend}
$$

其中 $\alpha_{blend}$ 由 `FAlphaBlend` 控制，支持缓动曲线。

#### 核心代码

```cpp
// AnimNode_RandomPlayer.cpp —— CDF 构建与二分搜索选择
float CurrentChance = 0.0f;
for (int32 Idx = 0; Idx < NumValidEntries; ++Idx)
{
    CurrentChance += ValidEntries[Idx]->ChanceToPlay / SumChances;  // 累积概率
    NormalizedPlayChances[Idx] = CurrentChance;
}
NormalizedPlayChances[NumValidEntries - 1] = 1.0f;  // 消除浮点误差

// 随机选择：二分搜索 CDF
float RandomVal = RandomStream.GetFraction();
return Algo::UpperBound(NormalizedPlayChances, RandomVal);
```

```cpp
// Fisher-Yates 洗牌
const int32 NumShuffles = ShuffleList.Num() - 1;
for (int32 i = 0; i < NumShuffles; ++i)
{
    int32 SwapIdx = RandomStream.RandRange(i, NumShuffles);
    ShuffleList.Swap(i, SwapIdx);
}
// 确保不连续重复
if (ShuffleList.Num() > 1 && ShuffleList.Last() == LastEntry)
    ShuffleList.Swap(RandomStream.RandRange(0, ShuffleList.Num() - 2), ShuffleList.Num() - 1);
```

---

## 延伸查阅

- [UE 动画系统：姿态、数据流和节点索引](./ue-animation-node-math.md)
