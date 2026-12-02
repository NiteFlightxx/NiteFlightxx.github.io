---
title: UE 动画系统：姿态、数据流和节点索引
excerpt: 以 UE 动画图为入口理解姿态空间、节点职责和算法索引；按主题进入独立的节点参考。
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
aliases:
  - UE 动画节点详解 — IK、混合、骨骼控制与惯性化
  - UE 动画节点：数据流与算法参考
prerequisites:
  - ue-linear-algebra-guide
nextArticles:
  - ue-animation-blending-nodes
  - ue-animation-skeletal-control-nodes
  - ue-animation-dynamics-nodes
  - ue-fullbody-ik-math
related:
  - ue-animation-skeletal-control-nodes
  - ue-animation-blending-nodes
  - ue-animation-dynamics-nodes
sources: []
reviewStatus: review
readingOrder: 44
---

动画图把资产采样所得姿态，经空间传播、混合、IK 与骨骼控制得到最终姿态。本篇说明动画节点的层次职责、局部与组件空间，以及常见节点的分类和输入输出。后续参考文档按节点查询任务组织，包括混合与惯性化、骨骼控制与 IK、动画动力学。

## 架构与坐标空间基础

### 三层结构

UE 动画节点采用"编辑器节点 → 运行时节点 → 纯算法求解器"三层结构：

| 层 | 路径 | 职责 |
|----|------|------|
| 编辑器节点 | `Engine\Source\Editor\AnimGraph\Public\AnimGraphNode_*.h` | 图表显示、Pin、属性编辑 |
| 运行时节点 | `Runtime\AnimGraphRuntime\Public\BoneControllers\AnimNode_*.h` | 骨链收集、空间变换、姿态更新 |
| 纯算法求解器 | `Runtime\AnimationCore\Public\*.h` | 数学求解（与 UE 类型解耦） |

本篇讨论的标准 Skeletal Control 节点以 `FAnimNode_SkeletalControlBase` 为典型基类，核心入口：

```cpp
virtual void EvaluateSkeletalControl_AnyThread(
    FComponentSpacePoseContext& Output,
    TArray<FBoneTransform>& OutBoneTransforms) override;
```

输出 `TArray<FBoneTransform>` 为**组件空间（Component Space, CS）**变换，由基类写回 Pose。

### 坐标空间

- **Local Space（局部空间）**：骨骼相对父骨骼的变换 $L_b$。
- **Component Space（组件空间）**：骨骼相对 Skeletal Mesh Component 坐标系的变换 $C_b = L_b \cdot C_{parent(b)}$。
- **Bone Space（骨骼自身空间）**：以骨骼自身原点为原点，常用于"相对自身的偏移"。
- **World Space（世界空间）**：$W_b = C_b \cdot ComponentTransform$。

父子关系（局部↔组件）：

$$
C_b = L_b \cdot C_{parent(b)}, \qquad L_b = C_b \cdot C_{parent(b)}^{-1}
$$

### 通用数学工具

各求解器反复使用的核心 API：

| 工具 | 数学含义 |
|------|---------|
| `FQuat::FindBetweenNormals(v1, v2)` | 求从 $\vec v_1$ 到 $\vec v_2$ 的**最短旋转四元数**：旋转轴 $\vec n = \frac{\vec v_1 \times \vec v_2}{\|\vec v_1 \times \vec v_2\|}$，角 $\theta = \arccos(\vec v_1 \cdot \vec v_2)$ |
| `FVector::CrossProduct` (`^`) | 叉积，求旋转轴/平面法线 |
| `FVector::DotProduct` (`\|`) | 点积，求夹角余弦 |
| 余弦定理 | $\cos\theta = \dfrac{a^2+b^2-c^2}{2ab}$ |
| `ToSwingTwist(axis)` | Swing-Twist 分解，把旋转拆为绕指定轴的 Twist + 垂直分量 Swing |
| `FQuat(Axis, Angle)` | 轴角构造旋转 |

---

## 父子姿态传播的算例

先定义一个简化骨架：

~~~text
root
└─ pelvis
   └─ foot
~~~

它只是三个带名字的节点，不是生产角色的完整骨骼结构。每个节点记录相对父节点的变换；没有父节点的 root，相对骨骼组件空间定义。

为了先看清层级传播，本例所有旋转都取单位旋转、所有缩放都取一，单位用厘米。初始数据：

$
\mathbf r_C=(100,0,0),\qquad
\mathbf p_{P}=(0,0,90),\qquad
\mathbf f_{P}=(20,0,-90).
$

下标 $C$ 表示组件空间，$P$ 表示各自的父空间。这里两个 $P$ 不是同一个参考系：pelvis 的父空间是 root，foot 的父空间是 pelvis。

## 从局部重建组件空间

在纯平移的特殊情形，父子位置可直接相加：

$
\mathbf p_C=\mathbf r_C+\mathbf p_P=(100,0,90),
$

$
\mathbf f_C=\mathbf p_C+\mathbf f_P=(120,0,0).
$

现在只把 root 沿 X 轴移动 $30\,\mathrm{cm}$：

$
\mathbf r_C^{\mathrm{new}}=(130,0,0),\qquad
\mathbf f_C^{\mathrm{new}}=(150,0,0).
$

foot 相对 pelvis 的局部位置没变，组件空间位置却变了。不是“脚自己多播放了一段动画”，而是父子变换传播的结果。

**局部姿态不是一组独立的世界坐标。** 修改父节点，会影响后代重建出的组件空间姿态。

## 小实验：移动根节点

<div data-demo="course-pose">无 JavaScript 时：root 的 X 坐标取 100、130、160 厘米，保持子节点局部位置不变。foot 的组件空间 X 坐标应分别为 120、150、180 厘米。</div>

只改变 root 的平移，检查 foot 的局部位置是否保持不变。如果你同时改了 foot 的局部数据，就失去了判断层级传播的对照条件。

## 组件空间不是世界空间

骨骼组件本身也有世界变换。再假设组件世界变换只有平移：

$
\mathbf c_W=(1000,0,0).
$

在**最初的** root X 坐标为 100 的状态下：

$
\mathbf f_W=\mathbf c_W+\mathbf f_C=(1120,0,0).
$

如果 root 再移动 30 厘米，foot 的世界位置才变为 $(1150,0,0)$。Actor 的世界位置只有在组件相对 Actor 的变换为单位变换时，才可直接代替这里的组件世界位置；一般情况必须使用完整组件变换。

因此调试时至少要写清三件事：这是什么骨骼、数据在哪个空间、对应哪个时刻。把不同空间的数据直接相减，往往会得到看似合理但完全错误的修正量。

## 加入旋转以后，不能再只加位置

设 $T_{i\to P}$ 把节点局部空间转换到父空间；$T_{P\to C}$ 把父空间转换到组件空间。函数复合关系是：

$
T_{i\to C}=T_{P\to C}\circ T_{i\to P}.
$

即先走到父空间，再走到组件空间。父旋转会改变子平移在组件空间中的方向；父缩放也会改变距离。

一般变换使用这一复合关系；纯平移算例用于检查空间语义。尤其注意：函数复合记号、列向量矩阵记号和具体引擎的乘法记号，不能只凭书写顺序判断执行顺序。

## 层级重建的示例代码

在本例的纯平移模型中，父索引数组为 [-1, 0, 1]，节点已按父先于子的顺序排列：

~~~js
for (let i = 0; i < local.length; i++) {
  const parent = parentIndices[i];
  component[i] = parent < 0
    ? local[i]
    : add(component[parent], local[i]);
}
~~~

这里的 add 是三维逐分量相加。这段代码不是 UE 实现，只适用于本文的无旋转、无缩放例子。

一般骨架不能假定父索引总是当前索引减一。循环有效还依赖父节点已经求出、层级无环。若存储顺序不同，就必须先拓扑排序或采用其他有序遍历。

## 骨骼控制与 IK 节点

骨骼控制节点根据当前姿态、目标和计算空间返回骨骼变换；IK、镜像和驱动属于这一类查询任务。

本节完整内容已整理到[UE 动画节点：骨骼控制与 IK](./ue-animation-skeletal-control-nodes.md#ik-类节点)。

## 混合、播放与惯性化节点

播放节点产生时序姿态，混合节点结合多个输入，惯性化利用切换前的状态和衰减过程降低姿态突变。

本节完整内容已整理到[UE 动画节点：混合、播放与惯性化](./ue-animation-blending-nodes.md#混合类节点)。

## 动画动力学与空间节点

模拟类节点管理运动状态及约束，并将结果写回动画姿态。RigidBody 与空间转换需要明确求解空间和骨骼接口。

本节完整内容已整理到[UE 动画节点：动力学与物理空间](./ue-animation-dynamics-nodes.md#动力学类节点)。

## 附录：各节点数学对比总表

| 节点 | 求解方式 | 核心公式 | 积分方法 |
|------|---------|---------|---------|
| TwoBoneIK | 闭式解（余弦定理） | $\cos\alpha = \frac{A^2+d^2-B^2}{2Ad}$ | — |
| CCDIK | 迭代（逐关节） | $\Delta q = (\vec v_e \times \vec v_t,\ \arccos(\vec v_e\cdot\vec v_t))$ | — |
| FABRIK | 迭代（前向+反向） | $P_i = P_{i\pm1} + l\cdot\text{normalize}(P_i - P_{i\pm1})$ | — |
| SplineIK | 解析（球面相交） | $\alpha_i = \text{SphereIntersect}(P_{i-1}, l_i\cdot\text{stretch})$ | — |
| LegIK | 闭式 + Soft IK | $d_{soft} = H + S(1 - e^{-\Delta/S})$ | — |
| LookAt | 解析（最短旋转） | $q = \text{FindBetween}(\vec a, \vec t)$ | — |
| TwoWayBlend | 线性插值 | $\text{Out} = (1-\alpha)A + \alpha B$ | — |
| MultiWayBlend | 加权平均 | $\text{Out} = \sum w_i P_i$ | — |
| LayeredBoneBlend | per-bone 插值 | $\text{Out}_b = (1-w_b)B_b + w_b L_b$ | — |
| ApplyAdditive | 叠加 | $q_{out} = \Delta q^{\,\alpha}\cdot q_{base}$ | — |
| Inertialization | 五次衰减 | $x(t) = At^5+Bt^4+Ct^3+Dt^2+v_0 t+x_0$ | — |
| ModifyBone | 变换组合 | $q_{new} = q_{rot}\cdot q$（左乘） | — |
| BoneDrivenController | 映射 | $y = \text{Curve}(x)$ 或 $\text{Multiplier}\cdot x$ | — |
| RotationMultiplier | Swing 缩放 | $q_{tgt} = q_{ref}\cdot\text{Quat}(\hat n, m\theta)$ | — |
| Constraint | 偏移复原 | $\text{Src}_{new} = \text{Offset}\circ\text{Target}_{new}$ | — |
| SpringBone | 弹簧-阻尼 | $a = k\vec E - c\vec v$ | 半隐式欧拉 |
| Trail | 位置约束弛豫 | $x \mathrel{+}= \text{corr}\cdot(\text{target}-x)$ | — |
| AnimDynamics | 刚体 + 约束 | $\dot q = \tfrac12\Omega q$；$F=-kx$ | 半隐式(平动)+RK4(转动)+Sequential Impulse |
| DeadBlending | 指数衰减外推 | $x(t) = x_0 + \frac{v}{c}(1 - e^{-ct}),\ c=\frac{\ln2}{h}$ | — |
| BlendSpace | 重心坐标插值 | $w_i = \text{Barycentric}(x,y)$；$w_i'=w_i/\sum w_j$ | 逐轴惯性滤波 |
| RotationOffsetBlendSpace | Mesh空间旋转叠加 | $q_{out} = \text{Accumulate}(q_{base},\ \Delta q^\alpha)$ | — |
| Mirror | 轴镜像 + 参考校正 | $q' = \text{MirrorQuat}(q)\cdot\text{MirrorQuat}(q_{ref}^{src})^{-1}\cdot q_{ref}^{tgt}$ | — |
| PoseDriver / RBF | 径向基函数 | $w_i = \text{Kernel}(d_i/r_i)$，$d_i=\text{Distance}(x,t_i)$ | — |
| ModifyCurve | 曲线运算 | $\text{out} = \text{Lerp}(\text{cur},\ \text{op}(\text{cur},\text{new}),\ \alpha)$ | — |
| CopyBoneDelta | 增量复制 | $\Delta = T_{src}\circ T_{ref}^{-1}$；$\text{tgt}'=\text{tgt}+\Delta\cdot m$ | — |
| TwistCorrectiveNode | 点积反正弦 | $\Delta\theta = \arcsin(\vec n\cdot\vec v_{twist}) - \arcsin(\vec n\cdot\vec v_{base})$ | — |
| HandIKRetargeting | 位置差平移 | $\vec\Delta = (\vec p_{FK}-\vec p_{IK})\cdot\vec\alpha_{axis}$ | — |
| ScaleChainLength | 链长等比缩放 | $s_\alpha = \text{Lerp}(1,\ |\vec p_{tgt}-\vec p_{start}|/L_0,\ \alpha)$ | — |
| ApplyLimits | 欧拉角范围约束 | $\theta' = \text{Clamp}(\theta,\ \theta_{min}+o,\ \theta_{max}+o)$ | — |
| CopyPoseFromMesh | 相对变换复制 | $L_{tgt} = \text{CS}_{child}\circ\text{CS}_{parent}^{-1}$ | — |
| BlendList 系列 | 离散选择 + 权重过渡 | $w_i' = w_i/\sum w_j$；$t_{rem}=t_{blend}\cdot|\Delta w|$ | AlphaBlend |
| RandomPlayer | CDF + 二分搜索 | $\text{CDF}_i=\sum_{k\leq i}p_k$；$\text{idx}=\text{UpperBound}(\text{CDF},\ r)$ | — |
| RigidBody | ImmediatePhysics / Chaos | 运动学目标 + Sequential Impulse 约束 | Sequential Impulse |

---

## 延伸查阅

- [UE Motion Matching：姿态搜索与混合](./motion-matching-pose-search-source-guide.md)
- [UE 动画节点：骨骼控制与 IK](./ue-animation-skeletal-control-nodes.md)
- [UE 动画节点：混合、播放与惯性化](./ue-animation-blending-nodes.md)
- [UE 动画节点：动力学与物理空间](./ue-animation-dynamics-nodes.md)
