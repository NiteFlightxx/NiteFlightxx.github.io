---
title: 约束极值：拉格朗日乘子与允许方向
excerpt: 以单位圆极值与一维不等式为例，理解梯度、乘子、允许方向与 KKT 条件。
date: '2026-09-06'
category: Mathematics
subtopic: DifferentialOptimization
tags:
  - 微积分
  - 导数
  - 偏导数
  - 梯度
  - 物理求解
readTime: 阅读约15分钟
kind: theory
level: foundation
pageType: guide
aliases: []
prerequisites:
  - calculus-foundations
nextArticles:
  - physics_constraints_deep_dive
  - vbd-avbd-math
related:
  - calculus-foundations
  - jacobian-matrix
  - hessian-matrix
sources:
  - title: OpenStax Calculus Volume 1 — Defining the Derivative
    url: >-
      https://openstax.org/books/calculus-volume-1/pages/3-1-defining-the-derivative
  - title: OpenStax Calculus Volume 3 — Partial Derivatives
    url: 'https://openstax.org/books/calculus-volume-3/pages/4-3-partial-derivatives'
  - title: OpenStax Calculus Volume 3 — Tangent Planes and Linear Approximations
    url: >-
      https://openstax.org/books/calculus-volume-3/pages/4-4-tangent-planes-and-linear-approximations
  - title: OpenStax Calculus Volume 3 — The Chain Rule
    url: 'https://openstax.org/books/calculus-volume-3/pages/4-5-the-chain-rule'
  - title: OpenStax Calculus Volume 3 — Directional Derivatives and the Gradient
    url: >-
      https://openstax.org/books/calculus-volume-3/pages/4-6-directional-derivatives-and-the-gradient
  - title: OpenStax Calculus Volume 3 — Lagrange Multipliers
    url: >-
      https://openstax.org/books/calculus-volume-3/pages/4-8-lagrange-multipliers
  - title: OpenStax Calculus Volume 1 — The Fundamental Theorem of Calculus
    url: >-
      https://openstax.org/books/calculus-volume-1/pages/5-3-the-fundamental-theorem-of-calculus
  - title: OpenStax Calculus Volume 3 — Conservative Vector Fields
    url: >-
      https://openstax.org/books/calculus-volume-3/pages/6-3-conservative-vector-fields
reviewStatus: review
readingOrder: 5
---

约束优化要求在可行集合内寻找极值。给定标量目标和等式约束，允许方向位于约束的切空间；驻点的目标梯度必须与允许方向正交。本篇保留单位圆与椭圆碗的完整推导、候选点验证和适用条件。

## 约束极值与拉格朗日乘子

### 只能沿单位圆移动时，怎样寻找极值

考虑一个简单问题：让 $f(x,y)=x+y$ 尽可能大，但位置必须满足

$$
g(x,y)=x^2+y^2-1=0.
$$

在整个平面上，沿右上方可以一直增加目标值；单位圆约束限制了我们能够到达的位置。例如 $(1,0)$ 是可行点，但直接沿目标梯度 $(1,1)^{\mathsf T}$ 走一小段，会离开圆周。

因此首先要问：在当前位置，哪些方向是圆周允许的切向方向？其次才问：在这些方向中，是否还能提高目标值？

### 从约束不变得到允许方向

设一条圆周上的光滑路径为 $\mathbf{r}(s)$，参数 $s$ 表示沿路径的位置，且 $\mathbf{r}(0)=\mathbf{p}$。因为路径始终满足约束，

$$
g(\mathbf{r}(s))=0.
$$

两边对 $s$ 求导，左边使用链式法则：

$$
\frac{d}{ds}g(\mathbf{r}(s))\bigg|_{s=0}
=\nabla g(\mathbf p)^{\mathsf T}\mathbf r'(0)=0.
$$

$\mathbf t=\mathbf r'(0)$ 是切向量，因此允许的切向变化满足 $\nabla g^{\mathsf T}\mathbf t=0$。在 $(1,0)$，约束梯度为 $(2,0)^{\mathsf T}$，切线是竖直方向。沿正切向 $(0,1)^{\mathsf T}$，目标变化率为 $1$，所以这个点还不是极大点。

这里描述的是一阶方向。沿切线直着走一段距离一般会离开圆周：从 $(1,0)$ 走到 $(1,s)$，约束误差为 $s^2$。真正沿圆周运动时，路径还会弯曲。切向量不能直接当作任意有限可行位移。

### 极值点为什么要求两个梯度平行

假设圆周上某个点已经是局部极大或极小点。把目标函数限制在圆周路径上，它就变成一元函数 $f(\mathbf r(s))$。在这个内部极值点，一元导数必须为零：

$$
\frac{d}{ds}f(\mathbf r(s))\bigg|_{s=0}
=\nabla f(\mathbf p)^{\mathsf T}\mathbf t=0.
$$

现在得到两个条件：约束梯度与切线垂直，目标梯度也与切线垂直。在二维中，非零切线的法向空间只有一个维度，因此目标梯度必然是约束梯度的标量倍数：

$$
\nabla f=\lambda\nabla g.
$$

$\lambda$ 叫拉格朗日乘子（Lagrange Multiplier）。它表示这里两个梯度之间的比例；它的数值由具体目标、约束定义和解的位置共同决定。

![单位圆上的目标等值线、约束法线及最大值与最小值候选](../../../public/images/knowledge/lagrange-circle.svg)

图中目标等值线满足 $x+y=\text{常数}$。在正向极值点，目标等值线与单位圆相切，目标梯度和约束梯度同向；负向极值点对应最小值。示意图采用等比例坐标，箭头长度仅用于区分方向。

### 把两个候选点都算出来

首先逐项求导：

$$
\nabla f=\begin{bmatrix}1\\1\end{bmatrix},\qquad
\nabla g=\begin{bmatrix}2x\\2y\end{bmatrix}.
$$

把梯度关系与原约束一起写成三个标量方程：

$$
\begin{cases}
1=2\lambda x,\\
1=2\lambda y,\\
x^2+y^2=1.
\end{cases}
$$

前两式说明 $\lambda\ne0$ 且 $x=y$。代入约束得到 $2x^2=1$，因此有两个候选点：

$$
\mathbf p_+=\begin{bmatrix}1/\sqrt2\\1/\sqrt2\end{bmatrix},\qquad
\mathbf p_-=\begin{bmatrix}-1/\sqrt2\\-1/\sqrt2\end{bmatrix}.
$$

目标值分别为 $\sqrt2$ 与 $-\sqrt2$，对应乘子分别为 $1/\sqrt2$ 与 $-1/\sqrt2$。又因为圆周上恒有 $|x+y|\le\sqrt2\sqrt{x^2+y^2}=\sqrt2$，这两个值分别是全局最大值和最小值。只求出正号分支会漏掉另一个极值。

下面的代码采样单位圆及其切向量，用于核对这两个候选点的一阶条件。它直接使用圆周参数化，不是寻找极值的迭代算法，所有量均无量纲。

~~~js
// knowledge-calculus-circle-example
export function circleState(theta) {
  if (!Number.isFinite(theta)) throw new Error('invalid angle');
  const position = [Math.cos(theta), Math.sin(theta)];
  const tangent = [-position[1], position[0]];
  return {
    position, tangent,
    objective: position[0]+position[1],
    objectiveRate: tangent[0]+tangent[1],
    constraint: position[0]**2+position[1]**2-1,
    constraintGradient: position.map(value => 2*value),
  };
}
~~~

### 从几何条件写出拉格朗日函数

为了把三个条件组织成统一的求导问题，定义

$$
\mathcal L(x,y,\lambda)=f(x,y)-\lambda g(x,y).
$$

分别对三个输入求偏导并令其为零：

$$
\begin{aligned}
\partial_x\mathcal L&=f_x-\lambda g_x=0,\\
\partial_y\mathcal L&=f_y-\lambda g_y=0,\\
\partial_\lambda\mathcal L&=-g=0.
\end{aligned}
$$

前两式正是梯度平行条件，最后一式恢复原约束。因此这个函数只是把已经推导出的关系组织起来。若改用 $f+\lambda g$，乘子的符号约定随之改变，不能把两个约定的乘子直接混用。

### 适用条件与多约束推广

上面的必要条件要求目标和约束足够光滑，并在候选点有 $\nabla g\ne0$，使约束局部具有规则切线或切平面。在三维中，要对整个切平面内的所有允许方向检查目标的一阶变化，而不能只选择其中一条切线。具体条件见 [OpenStax 乘子定理](https://openstax.org/books/calculus-volume-3/pages/4-8-lagrange-multipliers)。

满足乘子方程只说明找到了候选点，通常还要比较目标值、检查二阶性质或边界。约束退化时也可能漏解：一元约束 $g(x)=x^2=0$ 只允许 $x=0$，此时目标 $f(x)=x$ 在可行集合上同时取得最大和最小值，但没有任何 $\lambda$ 能使 $1=\lambda\,0$。

多个独立等式约束限制了更多方向。相应正则条件下，目标梯度位于各约束法线张成的空间：

$$
\nabla f=\sum_j\lambda_j\nabla g_j.
$$

把各约束梯度按行组成矩阵后，同一关系写为 $\nabla f=J^{\mathsf T}\boldsymbol\lambda$。Jacobian 的正向变化和转置映射由同一矩阵描述。

## 不等式约束与 KKT 条件

等式约束始终要求成立。不等式只在可行域边界需要相应的反作用。采用最小化问题的约定，令目标为 $f(x)$，等式为 $g_i(x)=0$，不等式为 $c_j(x)\le 0$，并定义

$
L=f+\sum_i\nu_i g_i+\sum_j\mu_j c_j.
$

在适当可微及约束正则条件下，局部最优点的一阶必要条件为

$
\nabla_x L=0,\qquad g_i=0,\qquad c_j\le0,\qquad \mu_j\ge0,\qquad \mu_j c_j=0.
$

最后一个式子是互补条件：若约束严格满足 $c_j<0$，则 $\mu_j=0$；若 $\mu_j>0$，约束位于边界。等式乘子 $\nu_i$ 不受这个非负约定限制。

取 $f(x)=(x-2)^2/2$，约束 $x\le1$。无约束驻点为 $x=2$，不满足可行性；可行最优点在 $x=1$。驻点条件 $x-2+\mu=0$ 给出 $\mu=1$。由于目标严格凸且可行集合为凸集，这里的一阶条件足以确认唯一全局最优解。一般非凸问题还需检查曲率、约束条件和其他候选点。

## 延伸查阅

- [微分基础：函数、导数与梯度](./calculus-foundations.md)
- [Jacobian：局部线性化与逆问题](./jacobian-matrix.md)
- [Hessian 与二阶优化](./hessian-matrix.md)
