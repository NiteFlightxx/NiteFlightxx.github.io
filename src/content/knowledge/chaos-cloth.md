---
title: Chaos Cloth：架构、约束与资产
excerpt: 沿资产构建到运行时求解理解 Chaos Cloth 架构及材料约束；Dataflow 和参数作为独立参考。
date: '2026-07-02'
category: Physics
subtopic: Deformables
tags:
  - Chaos
  - 布料
  - Cloth
  - XPBD
  - PBD
  - 约束
readTime: 阅读约11分钟
kind: source
level: advanced
pageType: source-analysis
aliases:
  - UE Chaos Cloth 详解 — 布料模拟架构、Dataflow 节点与约束系统
  - Chaos Cloth：布料求解与 Dataflow
prerequisites:
  - ue-chaos-physics-engine
  - pbd-xpbd-math
  - physics_constraints_deep_dive
nextArticles:
  - chaos-cloth-dataflow-reference
  - chaos-cloth-parameters
related:
  - deformable-body-dynamics
  - continuum-mechanics
  - chaos-cloth-dataflow-reference
  - chaos-cloth-parameters
topics:
  - id: ue-chaos-physics
    stage: parallel
    role: source
    order: 20
sources: []
reviewStatus: review
readingOrder: 28
---

Chaos Cloth 由资产构建、材料约束和运行时求解共同组成。Dataflow 产出求解所需的数据，运行时根据状态、质量、约束及碰撞更新布料。本篇集中解释架构和约束体系，具体节点属性、调试参数与配置另有专题索引。

## Chaos Cloth 架构概述

### ClothCollection 数据模型

Chaos Cloth 的核心数据结构是 **ClothCollection**（基于 `FManagedArrayCollection`），它将布料资产组织为以下层次：

- **Sim Mesh（模拟网格）**：低分辨率网格，用于物理模拟。包含 2D 模式位置（Pattern Space）和 3D 模拟位置。
- **Render Mesh（渲染网格）**：高分辨率网格，用于视觉展示。通过 Proxy Deformer 跟随 Sim Mesh 运动。
- **Pattern Data（裁片数据）**：2D 裁片空间信息，记录每个顶点在 2D 布料平面上的位置，用于裁片方向、缝合和各向异性。不完全等同于 UV 空间——它通常来源于 UV 通道，但也可以来自专门的 2D 裁片导入（如 Marvelous Designer）。
- **Selection Sets（选择集）**：命名的顶点/面索引集合，用于参数的逐顶点控制。
- **Weight Maps（权重图）**：逐顶点的浮点权重数组，用于控制刚度、阻尼等参数的空间分布。
- **Skinning Data（蒙皮数据）**：将布料网格绑定到骨骼的蒙皮权重。

### Sim Mesh 与 Render Mesh 的关系

Chaos Cloth 将模拟网格与渲染网格分离，这是其核心设计理念：

| 场景 | 配置 | 效果 |
|------|------|------|
| 无 ProxyDeformer 节点 | 默认 | Cloth Asset 完全由布料驱动 |
| 有 ProxyDeformer 节点但无 FilterSet | 空选择 | Cloth Asset 完全由骨骼蒙皮驱动 |
| 有 ProxyDeformer 节点且有 FilterSet | 部分选择 | Cloth Asset 部分布料驱动、部分骨骼蒙皮 |

模拟完成后，需要把 Sim Mesh 的运动"驱动"到 Render Mesh 上，这一步通过 **Proxy Deformation**（代理变形）实现。Proxy Deformer 节点定义 Render Mesh 如何跟随 Sim Mesh 运动——如果使用多三角形影响（`bUseMultipleInfluences`），则在 `InfluenceRadius` 范围内搜索所有模拟网格三角形来影响渲染顶点位置。

### Dataflow Graph 工作流

布料资产的构建通过 **Dataflow Graph**（数据流图）完成。图中的节点按拓扑序执行，数据以 `FManagedArrayCollection`（ClothCollection）的形式在节点间传递。典型工作流：

```text
导入节点 → 网格操作节点 → 选择/权重节点 → 蒙皮节点 → 模拟配置节点 → 终端节点
```

所有模拟配置节点继承自 `FChaosClothAssetSimulationBaseConfigNode`，通过 `AddProperties(FPropertyHelper&)` 虚函数将自身属性写入 ClothCollection，最终由终端节点（TerminalNode）汇总生成布料资产。

---

## Dataflow 资产构建

Dataflow 负责 ClothCollection 的构建与配置写入，包括网格、属性、权重和求解配置。运行时消费这些记录建立粒子与约束。

本节完整内容已整理到[Chaos Cloth Dataflow：资产构建与节点参考](./chaos-cloth-dataflow-reference.md#dataflow-节点详解)。

## Cloth Constraint 约束系统详解

> 以下分析基于 `ChaosCloth` 插件源码（路径：`Engine/Plugins/ChaosCloth/Source/ChaosCloth`）和 Chaos 核心物理引擎约束类。

### 约束创建前提条件

Chaos Cloth 中的粒子分为两类：

- **Kinematic Particles（运动学粒子）**：`InvM == 0`（无限质量），由动画直接驱动位置，不受物理力影响。
- **Dynamic Particles（动力学粒子）**：`InvM > 0`，由物理引擎模拟，受重力、约束、外力影响。

约束的创建遵循以下规则：

| 粒子组合 | 是否创建约束 |
|---------|-------------|
| Kinematic ↔ Dynamic | ✅ 创建 |
| Dynamic ↔ Dynamic | ✅ 创建 |
| Kinematic ↔ Kinematic | ❌ 不创建 |

原因：运动学粒子位置由动画锁定，在它们之间创建约束没有物理意义——约束无法改变它们的位置，只会浪费计算资源。

### PBD 与 XPBD 求解器

Chaos Cloth 支持两种约束求解模式，由 `SimulationStretchConfigNode` 和 `SimulationBendingConfigNode` 上的 `SolverType` 属性控制：

| 特性 | PBD | XPBD |
|------|-----|------|
| 刚度表示 | `ExpStiffness`（指数缩放，0-1） | `Stiffness`（柔度倒数，可达 1e9） |
| 帧率独立性 | ❌ 刚度随帧率和迭代次数变化 | ✅ 刚度与时间步长、迭代次数解耦 |
| 阻尼 | 无独立阻尼参数 | 支持相对临界阻尼的 `Damping` 参数 |
| 拉格朗日乘子 | 无 | 每约束持久化 `Lambda[]` 状态，每子步重置 |
| 求解公式 | `Delta = ExpStiffness * Offset / CombinedInvMass` | `AlphaInv = Stiffness * Dt²; DLambda = (-AlphaInv*Offset - Lambda) / (AlphaInv*CombinedInvMass + 1)` |
| 性能 | 更快 | 略慢（额外乘子状态） |
| 推荐场景 | 简单布料、性能优先 | 需要物理精确性、帧率一致性 |

位置约束在预测状态上估计当前误差，用其梯度确定修正方向，再用逆质量分担位移。柔度和累计乘子会改变修正方程；下文各 Cloth 约束需要核对自己使用的参数和状态，不能只依据约束类名判断其刚度行为。

### Isotropic 与 Anisotropic 分布

| 特性 | Isotropic（各向同性） | Anisotropic（各向异性） |
|------|---------------------|----------------------|
| 刚度 | 单一标量 `Stiffness` | 三个值：`StiffnessWarp`、`StiffnessWeft`、`StiffnessBias` |
| 前提条件 | 无 | 需要 Pattern Data（2D 裁片空间）计算 Warp/Weft/Bias 方向 |
| 拉伸约束 | 边弹簧 | 各向异性弹簧（边+轴向）或三角形元素 |
| 弯曲约束 | 铰链角度/对角弹簧 | 各向异性铰链角度 |
| 适用场景 | 无 UV 裁片数据的通用布料 | 有裁片数据的服装（如 Marvelous Designer 导入） |

**Warp / Weft / Bias 方向**：
- **Warp（经向）**：UV 的 U 方向（垂直方向、纵向）
- **Weft（纬向）**：UV 的 V 方向（水平方向、横向）
- **Bias（斜向）**：UV 的 45° 对角方向

各向异性允许织物在不同方向表现出不同的抗拉伸/弯曲特性——例如真实织物沿经纬方向更硬、沿斜向更软。`WarpScale` 和 `WeftScale` 可独立调整各方向的静止长度缩放。

### 拉伸约束（Stretch / Edge Constraint）

拉伸约束防止布料被过度拉长，作用于网格边的两个顶点之间。

**约束创建映射**（由 `CreateStretchConstraints()` 中的优先级瀑布决定）：

| 条件 | 创建的约束类 | 说明 |
|------|-------------|------|
| PatternData + XPBD Anisotropic | `FXPBDStretchBiasElementConstraints` | 三角形元素级各向异性拉伸 |
| XPBD Isotropic | `FXPBDEdgeSpringConstraints` | XPBD 各向同性边弹簧 |
| PBD | `FPBDEdgeSpringConstraints` | PBD 各向同性边弹簧 |
| PatternData + XPBD Anisotropic（附加） | `FXPBDAnisotropicSpringConstraints` | 边+轴向各向异性弹簧（两条规则） |

**数学原理**：

PBD 边弹簧：
$$
\vec{d} = \vec{P}_1 - \vec{P}_2, \quad L = |\vec{d}|, \quad \hat{n} = \frac{\vec{d}}{L}
$$
$$
\Delta\vec{P} = \frac{S \cdot (L - L_0) \cdot \hat{n}}{w_1 + w_2}
$$

其中 $S$ 为刚度（PBD 指数缩放），$w_i$ 为逆质量，$L_0$ 为静止长度。

XPBD 边弹簧（含拉格朗日乘子 $\lambda$ 和阻尼）：
$$
\alpha^{-1} = S \cdot \Delta t^2, \quad \Delta\lambda = \frac{-\alpha^{-1}(L - L_0) - \lambda}{\alpha^{-1}(w_1 + w_2) + 1}
$$
$$
\Delta\vec{P} = \Delta\lambda \cdot \hat{n}, \quad \lambda \mathrel{+}= \Delta\lambda
$$

阻尼变体使用相对速度 $\vec{V}_{rel} = (\vec{P}_1 - \vec{X}_1) - (\vec{P}_2 - \vec{X}_2)$ 和 $\beta = \frac{D \cdot 2\sqrt{S/(w_1+w_2)}}{L_0}$。

**各向异性拉伸**（`FXPBDAnisotropicSpringConstraints`）是一个复合约束，包含：
- **边弹簧**（2粒子）：沿网格边，分 Warp/Weft/Bias 刚度
- **轴向弹簧**（3粒子）：粒子到边上的重心点，通过 `Bary` 坐标定位

两者的 Apply 分为两条独立的约束规则（图染色并行化）。

**三角形元素拉伸**（`FXPBDStretchBiasElementConstraints`）在三角形级别通过 UV 空间变形梯度计算拉伸，连接 3 个粒子，计算 $\partial X / \partial U$ 和 $\partial X / \partial V$，分别应用 Warp（U）/ Weft（V）/ Bias（对角）刚度。

### 弯曲约束（Bending Constraint）

弯曲约束控制布料抵抗弯折的能力，决定褶皱和波纹的形成。

#### 约束创建映射

| 条件 | 创建的约束类 | 拓扑 | 说明 |
|------|-------------|------|------|
| PatternData + XPBD Anisotropic | `FXPBDAnisotropicBendingConstraints` | 4粒子 | 各向异性铰链角度 |
| XPBD Isotropic + HingeAngles | `FXPBDBendingConstraints` | 4粒子 | XPBD 铰链角度 |
| PBD + HingeAngles | `FPBDBendingConstraints` | 4粒子 | PBD 铰链角度 |
| XPBD + FacesSpring | `FXPBDBendingSpringConstraints` | 2粒子 | XPBD 对角弹簧 |
| PBD + FacesSpring | `FPBDBendingSpringConstraints` | 2粒子 | PBD 对角弹簧 |

#### HingeAngles vs FacesSpring

**HingeAngles（铰链角度 / Bending Element）**：
- 连接 **4 个粒子**：两个相邻三角形共享边的两端点（P1, P2）+ 两个对面顶点（P3, P4）
- 基于两三角形法向量之间的二面角 $\phi$ 约束
- 精确保持折叠角
- $\sin\phi = (\vec{N}_1 \times \vec{N}_2) \cdot \hat{e}$，$\cos\phi = \vec{N}_1 \cdot \vec{N}_2$
- 使用完整解析梯度（4 个偏导数，无小角度近似）

**FacesSpring（面对角弹簧 / Bending Spring）**：
- 连接 **2 个粒子**：两个相邻三角形的对角顶点（不共享边的对面顶点）
- 通过对角线长度约束近似保持折叠角
- 更便宜但精度较低
- 复用标准弹簧 `GetDelta` 数学

> **为什么边界边上没有弯曲约束？** 因为边界边只有一个三角形，没有"对面"三角形。没有相邻面片→没有折叠角→无法创建 Bending Element。这与 `GetUniqueAdjacentElements()` / `GetUniqueAdjacentPoints()` 的拓扑遍历一致。

#### 弯曲约束的数学

铰链角度约束的缩放因子：
$$
\text{Angle} = \text{atan2}(\sin\phi, \cos\phi)
$$
$$
\Delta = \text{Clamp}\bigl(S \cdot (\text{Angle} - \text{RestAngle}),\ -\frac{\pi}{4},\ \frac{\pi}{4}\bigr)
$$
$$
\text{Denom} = \sum_i w_i \cdot |\nabla_i \phi|^2, \quad \text{ScalingFactor} = \frac{\Delta}{\text{Denom}}
$$
$$
\vec{P}_i \mathrel{+}= w_i \cdot \nabla_i \phi \cdot \text{ScalingFactor}
$$

其中 $\nabla_i \phi$ 是二面角对第 $i$ 个粒子位置的解析梯度（4 个偏导数，完整计算无近似）。

#### 静止角度类型

通过 `RestAngleType` 属性控制：

| 类型 | 说明 |
|------|------|
| Use3DRestAngles | 使用 3D 披覆空间模拟网格的静止角度（默认） |
| FlatnessRatio | 作为完全平坦 vs 3D 静止角度的比值计算。0=Use3DRestAngles，1=静止角度为 0（完全平坦） |
| RestAngle | 使用显式值（度）。0=平坦，正值远离边法线折叠，负值朝边法线折叠 |

### 屈曲机制（Buckling）

屈曲是弯曲约束的核心特性，模拟织物在折叠超过一定阈值后抵抗力骤降的行为。

#### AngleIsBuckled 判定

```cpp
bool AngleIsBuckled(const FSolverReal Angle, const int32 ConstraintIndex) const
{
    // Angle = 0 时完全平坦。用 Angle' = (π - |Angle|) 更直观，= 0 时完全折叠。
    // 屈曲条件：Angle' <= BucklingRatio * RestAngle'
    return UE_PI - FMath::Abs(Angle) < BucklingRatioWeighted.GetValue(ConstraintIndex) 
           * (UE_PI - FMath::Abs(RestAngles[ConstraintIndex]));
}
```

**概念解析**：
- `Angle` = 当前二面角（0 = 完全平坦）
- `Angle' = π - |Angle|` = "折叠度"（0 = 平坦，π = 完全对折）
- `RestAngle' = π - |RestAngle|` = 静止折叠度
- 当 `Angle' ≤ BucklingRatio × RestAngle'` 时判定为屈曲

**直观例子**：
- 假设 RestAngle = 30°（π/6），BucklingRatio = 0.5
- RestAngle' = π - π/6 ≈ 2.618
- 阈值 = 0.5 × 2.618 ≈ 1.309
- 当当前 Angle = 160° 时，Angle' = π - 160° ≈ 0.349
- 0.349 < 1.309 → 判定为屈曲 → 使用屈曲刚度（BucklingStiffness）替代弯曲刚度（Stiffness）

**BucklingRatio 取值**：
- 0 → 屈曲刚度永不使用（始终用弯曲刚度）
- 1 → 一旦折叠超过静止构型就使用屈曲刚度
- 通常屈曲刚度设置为小于弯曲刚度，模拟织物折叠后变软

`IsBuckled[]` 在每个子步的 `Init()` 中从当前状态重新计算。

### 面积约束（Area Constraint）

面积约束保持三角形面积，防止布料过度剪切变形。

| 条件 | 创建的约束类 | 拓扑 |
|------|-------------|------|
| XPBD | `FXPBDAreaSpringConstraints` | 3粒子（轴向） |
| PBD + PatternData | `FPBDAreaSpringConstraints`（用 Pattern 位置） | 3粒子 |
| PBD | `FPBDAreaSpringConstraints`（用 3D 位置） | 3粒子 |

**数学原理**：通过粒子到对边重心点的轴向弹簧约束三角形面积。重心点 $\vec{P} = \text{Bary} \cdot \vec{P}_2 + (1-\text{Bary}) \cdot \vec{P}_3$，使用乘数 $\text{Multiplier} = \frac{2}{\max(\text{Bary}, 1-\text{Bary}) + 1}$ 修正重心杠杆。

面积约束在 `SimulationStretchConfigNode` 中通过 `bAddAreaConstraint` 启用（仅 Isotropic 分布），刚度由 `AreaStiffness` 控制。

### 长程附着约束（Long Range Attachment / Tether）

长程附着约束连接运动学粒子到动力学粒子，用于加速约束收敛——每个动力学粒子寻找最近的运动学粒子并建立约束。

| 属性 | 创建的约束类 | 拓扑 |
|------|-------------|------|
| TetherStiffness | `FPBDLongRangeConstraints` | Kinematic → Dynamic 粒子对 |

**数学原理**：单向距离约束（只拉近不推开）：
$$
\vec{d} = \vec{P}_{kin} - \vec{P}_{dyn}, \quad L = |\vec{d}|
$$
$$
\text{Offset} = \max(0, L - L_{ref} \cdot \text{Scale})
$$
$$
\vec{P}_{dyn} \mathrel{+}= S \cdot \text{Offset} \cdot \hat{d}
$$

只有动力学粒子（End）移动，运动学粒子（Start）固定。`checkSlow(InvM(Start)==0 && InvM(End)>0)` 确保严格 Kinematic→Dynamic。

> Long Range Attachment 与 Tether 是同一约束的两种称呼：Long Range Attachment 是学术名称，Tether 是用户可见的属性名。`IsEnabled` 检查 `IsTetherStiffnessEnabled`。每个子步只运行一次（`NumLRAIterations = 1`），源码注释称其为"more of a fake constraint to jump start our initial guess"。

**参数**：
- `TetherStiffness`：栓系刚度
- `TetherScale`：栓系长度缩放（0.01-10，乘以网格缩放）
- `UseGeodesicTethers`：是否使用测地线距离计算栓系长度

### 最大距离约束（MaxDistance）

最大距离约束限制每个动力学粒子到其动画蒙皮位置的最大距离。值为 0 的粒子变为运动学体。

| 属性 | 创建的约束类 | 拓扑 |
|------|-------------|------|
| MaxDistance | `FPBDSphericalConstraint` | 单粒子 vs 动画位置 |

**数学原理**：硬投影（无刚度，直接位置钳制）：
$$
\vec{C} = \vec{P}_{anim}, \quad \vec{c} = \vec{P} - \vec{C}
$$
$$
\text{if } |\vec{c}| > R: \quad \vec{P} = \vec{C} + \frac{R}{|\vec{c}|} \cdot \vec{c}
$$

将粒子硬性拉回以动画位置为中心、$R$ 为半径的球内。

### 后挡板约束（Backstop）

后挡板约束防止布料穿透到身体的背面。每个粒子有一个沿动画法线偏移的碰撞球。

| 属性 | 创建的约束类 | 拓扑 |
|------|-------------|------|
| BackstopRadius + BackstopDistance | `FPBDSphericalBackstopConstraint` | 单粒子 vs 动画偏移球 |

**数学原理**：
$$
\vec{C} = \vec{P}_{anim} - (R + D) \cdot \hat{n}_{anim}
$$

球心位于动画位置沿动画法线反方向偏移 $(R + D)$ 处（非 Legacy 模式）。当粒子在球内时，投影到球面：
$$
\text{if } |\vec{P} - \vec{C}| < R: \quad \vec{P} = \vec{C} + \frac{R}{|\vec{P} - \vec{C}|} \cdot (\vec{P} - \vec{C})
$$

Legacy 模式（`UseLegacyBackstop`）从距离中排除半径，匹配旧 PhysX/NvCloth 行为。

### 动画驱动约束（AnimDrive）

动画驱动约束驱动布料粒子向其动画蒙皮位置移动。

| 属性 | 创建的约束类 | 拓扑 |
|------|-------------|------|
| AnimDriveStiffness | `FPBDAnimDriveConstraint` | 单粒子 vs 动画位置+速度 |

**数学原理**：
$$
\vec{P} \mathrel{-}= S \cdot (\vec{P} - \vec{P}_{anim})
$$

弹簧朝向动画位置，然后阻尼：
$$
\vec{V}_{rel} = (\vec{P} - \vec{X}) - \vec{V}_{anim} \cdot \Delta t, \quad \vec{P} \mathrel{-}= D \cdot \vec{V}_{rel}
$$

### 自碰撞约束（Self-Collision）

自碰撞约束防止布料与自身相交，由三个协作类组成：

| 类型 | 创建的约束类 | 拓扑 | 说明 |
|------|-------------|------|------|
| 点-面碰撞弹簧 | `FPBDCollisionSpringConstraints` | 1 顶点 + 3 三角形顶点 | 主要自碰撞，通过空间哈希 + GIA 检测 |
| 球体碰撞 | `FPBDSelfCollisionSphereConstraints` | 顶点-顶点对 | 更便宜的回退方案 |
| 三角形交叉 | `FPBDTriangleMeshIntersections` | 三角形-三角形 | 轮廓最小化后处理 |

**点-面碰撞弹簧数学**：
$$
\text{Thickness} = \sum_i \text{Bary}_i \cdot \text{Thickness}_i
$$
$$
\text{CombinedMass} = w_1 + \sum_i \text{Bary}_i \cdot w_i
$$

当顶点到三角形面距离小于 `GetConstraintThickness()` 时，沿（可能翻转的）法线将顶点推出三角形。可逆（在反转下工作）。支持运动学碰撞器三角形。

**全局交叉分析（GIA）**：用于确定碰撞弹簧的正确法线方向。当布料自交叉时，局部法线可能指向错误方向，GIA 通过全局拓扑分析修正法线。

**轮廓最小化**：在时间步开始时尝试通过缩短交叉边来修复交叉。对 GIA 无法修复的开放交叉特别有效。`NumContourMinimizationPostSteps` 控制额外的时间步后步骤数（非常昂贵）。

**自碰撞层**（`SelfCollisionLayers`）：面整数图，-1=正常碰撞，其他数字=层数。高层数面保持在低层数面的外侧（前向法线方向）。用于控制多层布料的碰撞行为。

### 极端形变检测（Extreme Deformation）

极端形变不是约束，而是一个检测器。存储交叉边、静止长度和顶点选择集，当任何边的当前/静止长度比超过 `ExtremeDeformationEdgeRatioThreshold` 时返回 true。不添加约束规则，仅用于诊断和可视化。

### 压力与气动力（Pressure & Aerodynamics）

压力与气动力作为外力（非位置约束）施加，仅力基求解器支持。

**气动力**（`FVelocityAndPressureField`）：
$$
\vec{F} = \frac{1}{4}\rho \cdot 2A \cdot \text{TurbulenceFactor} \cdot (\text{Drag/Lift 项}) + A \cdot \frac{1}{2} C_p \cdot \hat{N}
$$

其中 $\rho$ 为流体密度，$A$ 为三角形面积，$C_d$/$C_l$/$C_p$ 分别为阻力/升力/压力系数。支持 Inner/Outer 变体用于双面布料。可选 `FBuoyancyField` 添加水中阻力和浮力。

### 约束系统总表

| 约束类型 | 约束类 | 拓扑 | 求解器 | 关键参数 |
|---------|--------|------|--------|---------|
| 边拉伸（各向同性） | FPBDEdgeSpringConstraints | 2粒子 | PBD | EdgeSpringStiffness |
| 边拉伸 XPBD（各向同性） | FXPBDEdgeSpringConstraints | 2粒子 | XPBD | XPBDEdgeSpringStiffness, Damping |
| 各向异性拉伸（元素） | FXPBDStretchBiasElementConstraints | 3粒子 | XPBD | Warp/Weft/Bias Stiffness, Damping, Scale |
| 各向异性弹簧（边+轴向） | FXPBDAnisotropicSpringConstraints | 2+3粒子 | XPBD | Warp/Weft/Bias Stiffness, Damping, Scale |
| 弯曲元素（铰链） | FPBDBendingConstraints | 4粒子 | PBD | BendingStiffness, BucklingRatio/Stiffness, RestAngle |
| 弯曲元素 XPBD | FXPBDBendingConstraints | 4粒子 | XPBD | + Damping |
| 弯曲弹簧（对角） | FPBDBendingSpringConstraints | 2粒子 | PBD | BendingSpringStiffness |
| 弯曲弹簧 XPBD | FXPBDBendingSpringConstraints | 2粒子 | XPBD | + Damping |
| 各向异性弯曲 | FXPBDAnisotropicBendingConstraints | 4粒子 | XPBD | Warp/Weft/Bias Stiffness, Buckling, Damping |
| 面积（PBD） | FPBDAreaSpringConstraints | 3粒子 | PBD | AreaStiffness |
| 面积（XPBD） | FXPBDAreaSpringConstraints | 3粒子 | XPBD | (通过 XPBD 轴向刚度) |
| 长程附着/栓系 | FPBDLongRangeConstraints | K→D 对 | PBD(1次/子步) | TetherStiffness, TetherScale |
| 最大距离 | FPBDSphericalConstraint | 单粒子 vs 动画 | PBD | MaxDistance |
| 后挡板 | FPBDSphericalBackstopConstraint | 单粒子 vs 动画球 | PBD | BackstopRadius, BackstopDistance |
| 动画驱动 | FPBDAnimDriveConstraint | 单粒子 vs 动画 | PBD | AnimDriveStiffness, Damping |
| 自碰撞（弹簧） | FPBDCollisionSpringConstraints | 1 顶点+3 三角形 | PBD 后碰撞 | Thickness, Friction, Stiffness, Layers |
| 自碰撞（球体） | FPBDSelfCollisionSphereConstraints | 顶点-顶点对 | PBD 后碰撞 | Radius, Stiffness |
| 自交叉 | FPBDTriangleMeshIntersections | 三角形-三角形 | 后子步 | (来自 FPBDTriangleMeshCollisions) |
| 极端形变 | FPBDExtremeDeformationConstraints | 2粒子（检测器） | 无 | EdgeRatioThreshold |
| 压力/气动 | FVelocityAndPressureField | 每三角形力 | 力基 | Drag, Lift, Pressure, FluidDensity |

---

## 材料参数与调试

参数决定材料响应、约束强度及碰撞预算。调试时将参数与网格、质量、步长和迭代预算同时记录。

本节完整内容已整理到[Chaos Cloth：材料参数与调试参考](./chaos-cloth-parameters.md#调试-cvar)。

## 延伸查阅

- [位置约束求解：PBD 与 XPBD](./pbd-xpbd-math.md)
- [数值积分：方法、误差与稳定性](./numerical-integration-methods.md)
- [Chaos Cloth Dataflow：资产构建与节点参考](./chaos-cloth-dataflow-reference.md)
- [Chaos Cloth：材料参数与调试参考](./chaos-cloth-parameters.md)
