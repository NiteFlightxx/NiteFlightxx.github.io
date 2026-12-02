---
title: Chaos Cloth：材料参数与调试参考
excerpt: 按布料属性和故障现象查阅配置、CVar 及验证边界。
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
readTime: 阅读约10分钟
kind: source
level: advanced
pageType: source-analysis
aliases: []
prerequisites:
  - chaos-cloth
nextArticles: []
related:
  - chaos-cloth
sources: []
reviewStatus: review
readingOrder: 30
---

布料参数应结合网格尺度、时间步、迭代与碰撞条件理解。本文汇集材料配置、场景示例与调试 CVar；建议值仍需要在实际资产及引擎版本中核对。

## 调试 CVAR

以下 CVAR 在布料调试中常用（来源于参考文档）：

| CVAR | 默认值 | 说明 |
|------|--------|------|
| `p.ClothPhysics.WaitForParallelClothTask` | 1 | 等待并行布料任务完成 |
| `p.ChaosCloth.DebugDrawPhysMeshWired` | 1 | 绘制布料物理网格线框 |
| `p.Chaos.DebugDraw.Enabled` | 1 | 启用 Chaos 调试绘制 |
| `p.Chaos.Cloth.SwapBackstopAnimDriveApply` | — | 交换 Backstop 和 AnimDrive 的应用顺序 |
| `p.Chaos.Cloth.EnableBuoyancy` | — | 启用浮力场 |

---

## 布料物理属性、应用举例与参数推荐

不同类型的布料（丝绸、棉麻、皮革、毛呢等）在物理模拟中具有各自的物理属性差异，这些属性决定了布料的下垂感、褶皱方式、摆动幅度、回弹速度等动态行为。

### 常见布料类型物理属性对比

| 布料类型 | 拉伸刚度 | 弯曲刚度 | 剪切刚度 | 摩擦力 | 阻尼 | 特点 |
|---------|---------|---------|---------|--------|------|------|
| 丝绸 / 绸缎 | 低 | 极低 | 低 | 低 | 中等 | 极度柔软、易飘动，褶皱细密，光滑贴体 |
| 棉布 / 麻布 | 中 | 中 | 中 | 中高 | 中等偏高 | 稍挺、折叠明显，抗拉性强，易形成平滑波动 |
| 皮革 / 合成皮 | 极高 | 高 | 高 | 高 | 低 | 很厚重，基本无飘动，形状保持强 |
| 牛仔布 / 粗棉布 | 高 | 高 | 高 | 高 | 中 | 结实挺括，折痕硬朗，不易弯曲 |
| 羊毛呢 / 毛料 | 中 | 高 | 中 | 高 | 高 | 厚重下垂、吸收动能、动作迟缓 |
| 薄纱 / 雪纺 / 蕾丝 | 极低 | 极低 | 极低 | 低 | 极低 | 极轻盈，风中飘动剧烈，可产生丰富波浪 |
| 尼龙 / 运动衣料 | 中高 | 低 | 中 | 中 | 中 | 有弹性、轻盈、快速反弹，适合紧身服饰 |

### 关键物理属性解释

| 属性 | 含义 | 对模拟的影响 |
|------|------|-------------|
| 拉伸刚度 (Stretch Stiffness) | 对抗拉长的能力 | 高→布料不易被拉长；低→易被拉扯出形变 |
| 弯曲刚度 (Bend Stiffness) | 对抗弯折的能力 | 高→不容易产生弧形、褶皱；低→易产生柔软波纹 |
| 剪切刚度 (Shear Stiffness) | 对抗剪切（斜拉形变）的能力 | 高→表面变形小；低→布料易扭曲 |
| 摩擦 (Friction) | 与自身或碰撞物接触的阻力 | 高→不易滑动；低→披风容易滑落或翻转 |
| 阻尼 (Damping) | 运动能量消耗速度 | 高→动作快速停止，表现沉稳；低→持续晃动飘逸 |
| 密度 / 质量 (Mass Density) | 单位面积的重量 | 决定飘动感 vs 沉重感，是布料惯性的基础 |
| 空气阻力 (Air Drag) | 空气对运动布料的阻力 | 高→随风飘、缓慢下落；低→快速贴合或坠落 |

### 弯曲（Bending）与屈曲（Buckling）

"弯曲"和"屈曲"虽然都涉及物体形变，但在工程力学和布料模拟中是不同的概念：

| 项目 | 弯曲（Bending） | 屈曲（Buckling） |
|------|----------------|-----------------|
| 含义 | 在外力（弯矩）作用下产生平滑弯曲形变 | 在轴向压力作用下发生侧向突然弯曲的失稳现象 |
| 作用力方向 | 垂直于物体轴线的横向力或弯矩 | 沿物体轴线方向的压缩力 |
| 形变特征 | 平滑、连续的弯曲曲线 | 临界负荷后发生突变、屈折、侧向拱起 |
| 是否失稳 | 否 | 是 |
| 布料表现 | 披风边缘飘动形成平滑波纹 | 布料受压后出现"突然起角的折线" |

在 Chaos Cloth 中，弯曲刚度控制布料柔软程度，决定波浪是否容易产生；屈曲则通过 **BucklingRatio** 参数间接建模——当布料折叠超过静止角度的一定比例后，切换到较低的屈曲刚度，模拟织物在受压折叠后抵抗力骤降的行为。详见第三节约束系统中的屈曲机制分析。

### 应用举例

#### 丝绸披风

极低的弯曲和剪切刚度，大风或飞行时披风会飘得很夸张；轻盈飘逸，但容易穿模，需加高空气阻力或固定肩部区域。

#### 羊毛大衣披风

高阻尼和中高摩擦，摇晃幅度小但下垂感强，适合沉稳的角色气质；受力响应慢，模拟贴近真实重披风。

#### 尼龙斗篷（超级英雄披风）

中等张力、低弯曲，适合做飘带动态；有回弹力，动作后快速归位；可调整风响应性，使其更富表现力。

#### 皮革外套

极高拉伸和弯曲刚度，基本无飘动，形状保持强；需要高迭代次数保证刚度收敛。

### 模拟参数默认值

以下为源码中的默认值，对应参考 docx 中的参数配置（UE 5.5+）：

| 参数 | 默认值 | 说明 |
|------|--------|------|
| **求解器** | | |
| NumIterations | 1 | 60fps 迭代次数 |
| MaxNumIterations | 6 | 最大迭代次数 |
| NumSubsteps | (引擎默认) | 子步数 |
| **重力** | | |
| bUseGravityOverride | false | 使用自定义重力 |
| GravityScale | 1.0 | 重力缩放 |
| GravityOverride | (0,0,-980) | 重力向量 [cm/s²] |
| **空气动力学** | | |
| FluidDensity | 1.225 | 空气密度 [kg/m³] |
| Drag | 0.035 | 阻力系数 |
| Lift | 0.035 | 升力系数 |
| **质量** | | |
| MassMode | Density | 质量模式 |
| Density | 0.35 | 密度 [kg/m²] |
| MinPerParticleMass | 0.0001 | 最小粒子质量 |
| **阻尼** | | |
| DampingCoefficient | 0.01 | 全局阻尼 |
| **碰撞** | | |
| CollisionThickness | (默认值) | 碰撞厚度 |
| FrictionCoefficient | (默认值) | 摩擦系数 |
| bUseCCD | false | 连续碰撞检测 |
| **最大距离** | | |
| MaxDistance | 0 (Low) | 最大距离（0=运动学） |
| **后挡板** | | |
| BackstopDistance | 0 (Low) | 后挡板距离 |
| BackstopRadius | 0 (Low) | 后挡板半径 |
| **动画驱动** | | |
| AnimDriveStiffness | 0 (Low) | 动画驱动刚度 |
| AnimDriveDamping | 0 (Low) | 动画驱动阻尼 |
| **拉伸** | | |
| StretchStiffness (PBD) | 1.0 | PBD 拉伸刚度 |
| StretchStiffnessWarp/Weft/Bias (XPBD) | 100.0 | 各向异性拉伸刚度 |
| StretchDamping | 1.0 | 拉伸阻尼 |
| StretchWarpScale / WeftScale | 1.0 | 方向缩放 |
| AreaStiffness | 1.0 | 面积刚度 |
| **弯曲** | | |
| BendingStiffness (PBD) | 1.0 | PBD 弯曲刚度 |
| BendingStiffnessWarp/Weft/Bias (XPBD) | 100.0 | 各向异性弯曲刚度 |
| BendingDamping | 1.0 | 弯曲阻尼 |
| BucklingStiffness | 0.9 | 屈曲刚度 |
| BucklingRatio | 0.5 | 屈曲比 |
| **自碰撞** | | |
| bUseSelfCollisions | true | 启用自碰撞 |
| SelfCollisionThickness | (默认值) | 自碰撞厚度 |
| SelfCollisionStiffness | 0.5 | 自碰撞刚度 |
| SelfCollisionSphereRadius | 0.5 | 自碰撞球体半径 |

### 布料参数的试调起点

下表保留为未标定的试调起点，不是按材质名称即可复用的物理材料库。密度单位为 kg/m²；拉伸与弯曲参数还依赖约束模型、网格、资产缩放和子步，不能把这些数值同时用于 PBD 与 XPBD。实际值应由样片或目标场景验证。

| 布料类型 | Stretch Stiffness | Bend Stiffness | Density (kg/m²) | Damping | Drag | Friction | 说明 |
|---------|-------------------|----------------|-----------------|---------|------|----------|------|
| 丝绸 | 10-50 | 1-10 | 0.1 | 0.01 | 0.05-0.1 | 0.0-0.2 | 极度柔软、易飘动，需高空气阻力防穿模 |
| 棉布 | 50-100 | 20-50 | 0.2 | 0.02 | 0.035 | 0.3-0.5 | 稍挺、折叠明显，抗拉性强 |
| 皮革 | 500-1000 | 100-200 | 0.6 | 0.1 | 0.02 | 0.8 | 较厚重；按网格、子步与残差调整预算 |
| 牛仔布 | 200-500 | 50-100 | 0.4 | 0.05 | 0.035 | 0.5-0.8 | 结实挺括，折痕硬朗 |
| 羊毛呢 | 100-200 | 50-100 | 0.7 | 0.05-0.1 | 0.035 | 0.5-0.8 | 厚重下垂、吸收动能、动作迟缓 |
| 薄纱 | 5-20 | 1-5 | 0.05-0.1 | 0.005 | 0.05-0.1 | 0.0-0.1 | 极轻盈，风中飘动剧烈 |
| 尼龙 | 100-200 | 10-30 | 0.3-0.5 | 0.02 | 0.035-0.05 | 0.2-0.4 | 有弹性、快速反弹，适合紧身服饰 |

> 其他织物密度参考（源码注释）：Polyurethane（聚氨酯）0.5、Light Leather（轻皮革）0.3。完整密度对照：Melton Wool 0.7 > Heavy Leather 0.6 > Polyurethane 0.5 > Denim 0.4 > Light Leather 0.3 > Cotton 0.2 > Silk 0.1。

### 性能优化建议

1. **Sim Mesh 分辨率**：保持模拟网格低多边形（通常 500-3000 三角形），渲染网格高多边形由 Proxy Deformer 驱动。

2. **迭代次数**：NumIterations 1-4 适合大多数场景。刚度需求高的材料（皮革）需要 6-8 次。MaxNumIterations 设为 NumIterations 的 2-3 倍以应对低帧率。

3. **子步数**：NumSubsteps 3-4 适合稳定碰撞。过多子步会线性增加 CPU 开销。启用动态子步仅在快速运动场景需要。

4. **ProxyDeformer 节点位置**：尽早放置在图中以避免重复评估。仅在选择性区域布料驱动时使用。

5. **StripUserAttributes**：在终端节点前使用以剥离未使用的 Weight Maps、Sets 和 Face Int Maps，减小资产体积。

6. **自碰撞**：仅在必要时启用。`bUseSelfIntersections` 和 `NumContourMinimizationPostSteps` 非常昂贵，仅在交叉问题严重时使用。

7. **CCD**：仅在快速运动导致穿模时启用。考虑使用 `InnerCollisionThickness` 限制 CCD 触发范围以优化性能。

8. **XPBD vs PBD**：XPBD 提供帧率一致的刚度，推荐用于需要跨平台一致表现的项目。PBD 更快，适合移动端或简单布料。

---

## 延伸查阅

- [Chaos Cloth：架构、约束与资产](./chaos-cloth.md)
