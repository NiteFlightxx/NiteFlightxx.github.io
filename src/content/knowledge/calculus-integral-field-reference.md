---
title: 积分与向量场：累积、空间微分与参考
excerpt: 按需查阅积分、数值求积、梯度场、散度、旋度和空间积分定理。
date: '2026-09-06'
category: Mathematics
subtopic: NumericalComputing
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
nextArticles: []
related:
  - calculus-foundations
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
readingOrder: 6
---

微分刻画局部变化，积分则把变化累积为整体量。空间中的标量场和向量场还会涉及不同的微分算子与积分区域。本文作为工程数学参考，保留积分、空间微分工具及其物理解释。

## 附录：积分与累积

### 不定积分与定积分

导数描述局部变化率，积分描述累积。若 $F'=f$，则不定积分写为

$$
\int f(x)\,dx=F(x)+c.
$$

常数 $c$ 表示所有原函数之间相差的常量。例如 $\int2x\,dx=x^2+c$，而 $\int(1/x)\,dx=\ln|x|+c$，后者在不跨越零点的区间讨论。

定积分可以由许多小区间上的函数值乘宽度求和，再取极限定义。它是带符号的累积，函数在轴线下方时贡献为负；不一定等于几何面积。

对连续函数，微积分基本定理把累积与原函数联系起来：

$$
\int_a^b f(x)\,dx=F(b)-F(a).
$$

若 $A(x)=\int_a^x f(t)\,dt$，则 $A'(x)=f(x)$。连续性等条件与完整表述见[微积分基本定理](https://openstax.org/books/calculus-volume-1/pages/5-3-the-fundamental-theorem-of-calculus)。连续函数还在区间某点取得其积分平均值。

对运动，位置变化是速度的时间积分：

$$
x(t)-x(t_0)=\int_{t_0}^{t}v(\tau)\,d\tau.
$$

已知位置可以求速度，但只知道速度还需要初始位置才能恢复完整运动。这也是初值问题需要初始状态的原因。

### 换元与分部积分

换元是链式法则的逆向使用。令 $u=\phi(x)$，有

$$
\int f(\phi(x))\phi'(x)\,dx=F(\phi(x))+c.
$$

例如 $\int2xe^{x^2}\,dx=e^{x^2}+c$。定积分换元还要变换上下限，并确认变换与定义域适用；三角换元常用来处理平方根中的二次项。

分部积分来自乘积求导：

$$
\int u\,dv=uv-\int v\,du.
$$

例如 $\int xe^x\,dx=xe^x-e^x+c$。这些是解析积分工具，与时间求解器每子步怎样更新状态是不同层面的事情。

### 数值求积与时间推进

当函数已知但积分难以解析时，可用矩形、梯形或 Simpson 求积。等宽节点 $x_i=a+i\Delta x$，$\Delta x=(b-a)/n$ 下，复合梯形公式是

$$
\int_a^b f(x)\,dx\approx
\frac{\Delta x}{2}\sum_{i=0}^{n-1}[f(x_i)+f(x_{i+1})].
$$

对正偶数 $n$，复合 Simpson 公式是

$$
\int_a^b f(x)\,dx\approx\frac{\Delta x}{3}
\left[f(x_0)+4\sum_{\substack{i=1\\i\text{ 为奇数}}}^{n-1}f(x_i)
+2\sum_{\substack{i=2\\i\text{ 为偶数}}}^{n-2}f(x_i)+f(x_n)\right].
$$

在适当有界高阶导数条件下，复合梯形与 Simpson 的全局误差分别为二阶和四阶；非光滑函数不能直接套用这些精度结论。步数还须为正，不能只检查偶数性。

已知函数的求积，与力依赖未知位置和速度时的动力学时间推进不同。例如 Euler 取本步起点的变化率推进状态，隐式 Euler 则在未知的新状态上求变化率；后者一般需要解方程。选择求积公式并不自动解决这个状态依赖。

### 多重积分、路径与曲面

空间分布需要对面积或体积积分。例如密度 $\rho$ 给出总质量与质心：

$$
m=\iiint_\Omega\rho\,dV,\qquad
\mathbf{x}_{\mathrm{com}}=\frac1m\iiint_\Omega\mathbf{x}\rho\,dV.
$$

换坐标必须包含体积缩放：极坐标中 $dA=r\,dr\,d\theta$；球坐标以极角 $\phi$、方位角 $\theta$ 表示时，$dV=r^2\sin\phi\,dr\,d\phi\,d\theta$。其来源是 Jacobian 行列式，不能只替换函数表达式而遗漏测度。

沿参数曲线 $\mathbf{r}(t)$，标量的弧长积分与力的做功分别为

$$
\int_\Gamma f\,ds=\int_a^b f(\mathbf{r}(t))\|\mathbf{r}'(t)\|\,dt,
$$

$$
W=\int_\Gamma\mathbf{F}\cdot d\mathbf{r}
=\int_a^b\mathbf{F}(\mathbf{r}(t))^{\mathsf T}\mathbf{r}'(t)\,dt.
$$

曲面积分则累积曲面上的标量或通量。曲线方向、曲面法线和参数化都参与符号约定，涉及闭合边界的关系见下节。

## 附录：向量场与空间微分

### 梯度、散度、旋度与拉普拉斯

梯度将标量场的空间变化组织为向量；对三维向量场 $\mathbf{F}=(F_x,F_y,F_z)^{\mathsf T}$，散度将各方向流出变化相加，结果为标量：

$$
\nabla\cdot\mathbf{F}=\partial_xF_x+\partial_yF_y+\partial_zF_z.
$$

旋度是描述局部旋转的向量，采用标准右手定向的分量公式：

$$
\nabla\times\mathbf{F}=
\begin{bmatrix}
\partial_yF_z-\partial_zF_y\\
\partial_zF_x-\partial_xF_z\\
\partial_xF_y-\partial_yF_x
\end{bmatrix}.
$$

接入具体引擎时，要核对坐标定向、叉乘和角向量约定。拉普拉斯算子对标量场是梯度的散度：

$$
\nabla^2f=\nabla\cdot\nabla f=\partial_{xx}f+\partial_{yy}f+\partial_{zz}f.
$$

它是 Hessian 的迹，是一个数；Hessian 保留全部二阶方向信息，是矩阵。二者不能互换。

对速度场，不可压缩条件是散度为零；对力场，散度为零并不能直接解释为流体不可压缩。场代表什么物理量，必须先定义。压力通过梯度改变速度，黏性在简单牛顿流体模型中与速度的空间二阶导有关。离散这些算子时，还需要边界条件与空间尺度。

### 恒等式与积分定理

在足够光滑的区域，混合偏导相等给出

$$
\nabla\times\nabla f=\mathbf0,\qquad
\nabla\cdot(\nabla\times\mathbf{F})=0,
$$

$$
\nabla\times(\nabla\times\mathbf{F})
=\nabla(\nabla\cdot\mathbf{F})-\nabla^2\mathbf{F}.
$$

Green 定理把平面正向边界上的线积分与内部旋度分量联系起来：

$$
\oint_{\partial D}P\,dx+Q\,dy
=\iint_D(\partial_xQ-\partial_yP)\,dA.
$$

散度定理与 Stokes 定理分别写为

$$
\iiint_\Omega\nabla\cdot\mathbf{F}\,dV
=\iint_{\partial\Omega}\mathbf{F}\cdot\mathbf{n}\,dS,
$$

$$
\iint_S(\nabla\times\mathbf{F})\cdot\mathbf{n}\,dS
=\oint_{\partial S}\mathbf{F}\cdot d\mathbf{r}.
$$

这些关系要求相应光滑场、规则区域和一致边界定向，不能在穿过奇点时无条件使用。它们也是连续守恒律与通量离散的基础，其中守恒定律控制质量和动量，材料关系决定应力如何依赖形变或速度。

### 保守场与势函数

若向量场存在势函数 $\phi$，使 $\mathbf{F}=\nabla\phi$，则沿路径的积分仅由端点决定，称为保守场。物理力使用势能 $U$ 时通常采用 $\mathbf{F}=-\nabla U$，二者只差势函数的符号约定。

光滑梯度场无旋；反过来，从无旋推出存在全局势函数，还需要定义域条件，例如在单连通开区域内的适当光滑场。绕过奇点的有孔区域可能存在无旋但不保守的场。[保守向量场](https://openstax.org/books/calculus-volume-3/pages/6-3-conservative-vector-fields)说明了这种局部与全局的区别。

## 延伸查阅

- [微分基础：函数、导数与梯度](./calculus-foundations.md)
