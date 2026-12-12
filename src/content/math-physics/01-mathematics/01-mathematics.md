---
title: 第 1 卷 · 数学基础
volume: 01-mathematics
volumeName: 数学基础
volumeOrder: 1
chapterCount: 7
lectureCount: 30
excerpt: 建立独立于引擎的数学语言，能阅读定义、证明、推导并独立完成计算。
date: '2026-12-02'
documentStatus: self-review
reviewStatus: review
draft: true
---
## 第 1 章 · 数学预备知识（Mathematical Foundations）

**必要前置** 从这里开始，补齐预备知识。

**建设重点** 教材级基础

从中学代数重建公式阅读能力，明确数、函数、弧度和数学符号。

### 1.1 基础代数

数是对数量和关系的抽象。自然数用于计数，整数允许负方向，有理数可写成整数之比，实数覆盖数轴上的点；复数 $a+bi$ 满足 $i^2=-1$，在平面旋转和振动分析中尤其有用。绝对值 $|x|$ 表示到零的距离，开区间 $(a,b)$ 排除端点，闭区间 $[a,b]$ 包含端点。

#### 运算与方程

四则运算要求除数非零。指数律 $a^ma^n=a^{m+n}$，对数 $\log_a b=c$ 意味着 $a^c=b$（$a>0,a\ne1,b>0$）。根式 $\sqrt{x}$ 在实数域要求 $x\ge0$。科学计数法 $3.2\times10^{-5}$ 适合表示物理容差。

方程表示相等的约束。解 $2x+3=11$ 得 $x=4$；二次方程 $ax^2+bx+c=0$ 通过配方得到 $x=(-b\pm\sqrt{b^2-4ac})/(2a)$。判别式决定实根个数。方程组同时满足所有条件，例如 $x+y=5,x-y=1$ 得 $(3,2)$。解不等式时乘以负数必须反转不等号。

#### 函数

函数 $f:A\to B$ 为定义域每个元素指定唯一输出，值域是实际取得的输出集合。图像是满足 $y=f(x)$ 的点集。复合函数 $(f\circ g)(x)=f(g(x))$；反函数需要一一对应。偶函数满足 $f(-x)=f(x)$，奇函数满足 $f(-x)=-f(x)$。单调递增表示输入顺序保持，周期函数满足 $f(x+T)=f(x)$。多项式、指数、对数、三角及反三角函数都描述不同的变化关系。例如 $\arctan(y/x)$ 仅凭比值不能区分象限，二维方向应由两个分量共同确定。

**练习。** 若 $f(x)=2x+1$，$g(x)=x^2$，求 $f(g(3))$ 和 $g(f(3))$。答案为 19 和 49，说明复合次序通常影响结果。

### 1.2 三角学（Trigonometry）

把单位圆上的点写成 $(\cos\theta,\sin\theta)$，弧度 $\theta=s/r$ 由弧长除以半径定义，整圈为 $2\pi$。以弧度计算微分时有 $(\sin\theta)'=\cos\theta$。正切是 $\tan\theta=\sin\theta/\cos\theta$，在余弦为零处无定义。

$$
\sin^2\theta+\cos^2\theta=1,\qquad
\cos(a+b)=\cos a\cos b-\sin a\sin b.
$$

余弦和差角关系可从二维单位向量点积得到；正弦和差角为 $\sin(a\pm b)=\sin a\cos b\pm\cos a\sin b$。令 $a=b$ 得倍角公式 $\sin 2a=2\sin a\cos a$ 和 $\cos 2a=\cos^2a-\sin^2a$。正弦余弦周期均为 $2\pi$，正切周期为 $\pi$。

一个长度 $r$ 的方向以角 $\theta$ 表示时分量为 $r\cos\theta,r\sin\theta$。二维旋转角 $\theta$ 后的坐标为 $(x\cos\theta-y\sin\theta,x\sin\theta+y\cos\theta)$。周期运动 $x(t)=A\cos(\omega t+\phi)$ 的振幅为 $|A|$，周期为 $2\pi/|\omega|$。

**练习。** 角度 $150^\circ$ 转为 $5\pi/6$；单位方向为 $(-\sqrt3/2,1/2)$。把 $(2,0)$ 旋转直角得到 $(0,2)$，长度保持。

### 1.3 数学表达与符号

数学表达将大量重复关系写成紧凑形式。$\sum_{i=1}^{n}a_i$ 是逐项相加，$\prod_{i=1}^{n}a_i$ 是逐项相乘。例如 $\sum_{i=1}^{4}i^2=30$。集合 $\{x\mid x>0\}$ 按性质定义元素；映射 $f:A\to B$ 声明变量范围和输出类型。

极限 $\lim_{h\to0}f(h)$ 描述接近某点时输出趋近何值。导数 $df/dt$ 表示随时间变化的变化率，偏导数 $\partial f/\partial x$ 表示固定其他自变量后的变化率，积分 $\int_a^b f(x)\,dx$ 表示累积。向量 $\mathbf x=(x_1,x_2,x_3)^T$ 含多个分量，矩阵 $A_{ij}$ 中 $i,j$ 是行、列索引，张量记号可含更多索引，但其坐标变换规律也是定义的一部分。

记号约定：下标 $n$ 用于时间步，$i$ 用于离散节点，$x_W$ 表示世界坐标。上标 $T$ 表示转置，指数 $x^2$ 与索引要按上下文区分。所有公式先明确输入空间、单位及适用范围。

**章节练习。** 对 $f(t)=3t^2+2$，计算 $f(2)=14$，且 $\sum_{i=0}^2 f(i)=21$；分辨它们是单点取值与有限求和。

#### 章末计算与自我测试

**问题。** 求 $2(x-3)=8$，并把 $270^\circ$ 转为弧度。

**答案。** 两边除以 2 后 $x-3=4$，故 $x=7$；角度乘 $\pi/180$，为 $3\pi/2$。

#### 参考资料

- [OpenStax, Precalculus 2e](https://openstax.org/books/precalculus-2e/pages/preface)
- [Strang, Introduction to Linear Algebra](https://math.mit.edu/~gs/linearalgebra/ila6/indexila6.html)
- [OpenStax, Calculus](https://openstax.org/details/books/calculus-volume-1)
- [Boyd & Vandenberghe, Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/)

## 第 2 章 · 向量与解析几何（Vectors & Analytic Geometry）

**必要前置** 01 数学预备知识

**建设重点** 首批重点

建立点、方向、几何量和空间关系。

### 2.1 向量基础

#### 从点到向量

点代表位置，向量代表位移或几何方向。选定原点 $O$ 与基后，向量可以表示为列坐标。若 $P=(1,2,0)$、$Q=(4,6,0)$，则 $\mathbf d=Q-P=(3,4,0)$；改变原点不改变这个位移。标量只具有数值和单位，向量还具有方向。

向量加法按分量求和并满足平行四边形法则，数乘 $\alpha\mathbf v$ 将长度放大 $|\alpha|$ 倍，负数同时反转方向。线性组合 $\sum_i c_i\mathbf v_i$ 可以生成不同方向。若存在非全零系数使组合为零，这些向量线性相关。

$$
\|\mathbf v\|=\sqrt{\sum_i v_i^2},\qquad
\widehat{\mathbf v}=\mathbf v/\|\mathbf v\|.
$$

归一化只在非零向量上定义，不应对接近零的速度盲目归一化。长度为 5 m 的位移 $(3,4,0)$ m 归一化后是无量纲的 $(0.6,0.8,0)$。平移图中从 $P$ 到 $Q$ 的箭头可移动到任何原点而保持相同分量。

**练习。** 两个位置 $(2,-1)$ 与 $(-1,3)$ 之间的位移为 $(-3,4)$，长度为 5；反向位移为 $(3,-4)$。


#### 用图看位置、方向和加法

下图中的横纵坐标以 m 为单位。把两个轴向增量首尾连接，就得到从 P 到 Q 的同一个位移。

~~~text
y
6              Q(4,6)
               ↑ 4
2    P(1,2) → (4,2)
           3
0 ─────────────────── x
     1          4
~~~

加法 $(3,0)+(0,4)=(3,4)$ 对应连续两次位移。若先上移再右移，终点相同；路径长度仍为 7 m，但位移长度只有 5 m。将位移乘 -2 得到 $(-6,-8)$，方向反转且长度为 10。归一化是将其乘以正数 $1/5$，单位方向乘以指定速率（m/s）后才得到速度。

**反例。** 两个点 $P,Q$ 的坐标可以相减得到位移，但把它们的绝对位置向量直接相加依赖所选原点，无法作为与原点无关的相对位移。

### 2.2 向量乘法

点积 $a\cdot b=\sum_i a_ib_i=\|a\|\|b\|\cos\theta$。将 $\|a-b\|^2$ 分别用分量展开与余弦定理计算即可得到两种定义相等。非零 $n$ 上的投影为 $p=n(a\cdot n)/(n\cdot n)$，剩余向量 $a-p$ 与 $n$ 正交。

叉积定义在三维，分量为 $(a_yb_z-a_zb_y,a_zb_x-a_xb_z,a_xb_y-a_yb_x)$。大小为平行四边形面积 $\|a\|\|b\|\sin\theta$，方向按右手定则。零叉积表示线性相关，不能构造单位法线。

$$
a\cdot(b\times c)=\det[a,b,c],\qquad
a\times(b\times c)=b(a\cdot c)-c(a\cdot b).
$$

前式是有向平行六面体体积，后式可分量展开验证。用 $v=(3,4,-2)$ m/s 和平面法线 $n=(0,0,1)$，法向速度为 $-2$ m/s，切向速度 $(3,4,0)$ m/s；力臂 $(2,0,0)$ m 受力 $(0,3,0)$ N 产生 $(0,0,6)$ N·m 的力矩。点积适合量化方向关系，叉积适合面积与旋转作用。


#### 从最短距离推导投影

希望找 $tn$ 使它最接近 $a$。定义 $g(t)=\|a-tn\|^2=a\cdot a-2t(a\cdot n)+t^2(n\cdot n)$。配方或求导都得到极小参数 $t=(a\cdot n)/(n\cdot n)$。于是 $(a-tn)\cdot n=0$。投影公式可以直接用于非单位法线。

以 $a=(3,4),n=(2,0)$ 为例，$a\cdot n=6$，$n\cdot n=4$，参数为 1.5，投影为 $(3,0)$；剩余 $(0,4)$，两者点积为 0，平方长度满足 $25=9+16$。

叉积 $a=(1,2,0),b=(3,1,0)$ 得 $(0,0,-5)$。若把这两个向量构成三角形，面积 $5/2$，交换顶点顺序面积大小保持，但有向法线反向。这直接关系三角网格的 winding 顺序。

~~~python
from math import sqrt
a, n = (3., 4.), (2., 0.)
dot = lambda u,v: sum(x*y for x,y in zip(u,v))
t = dot(a,n) / dot(n,n)
p = tuple(t*x for x in n)
r = tuple(x-y for x,y in zip(a,p))
assert p == (3.,0.) and dot(r,n) == 0
assert abs(dot(a,a)-dot(p,p)-dot(r,r)) < 1e-12
~~~

### 2.3 坐标系与空间几何

笛卡尔坐标以直角基描述点。极坐标 $(r,\theta)$ 映射为 $(r\cos\theta,r\sin\theta)$，柱坐标保留高度 $z$，球坐标可取 $(r\sin\phi\cos\theta,r\sin\phi\sin\theta,r\cos\phi)$。原点处角度无唯一值。

在列向量约定下，局部点 $p_L$ 变换为世界点 $p_W=Rp_L+t$，其中 $R$ 的列是局部基在世界中的分量。如果 $R$ 正交，反变换为 $R^T(p_W-t)$，方向只乘 $R$。直线可写为 $a+td$；平面为 $n\cdot(x-a)=0$。点到线最短点的参数 $t=(p-a)\cdot d/(d\cdot d)$，线段需截断到 $[0,1]$。点到平面的有向距离为 $n\cdot(p-a)/\|n\|$。两不平行平面的交线方向为 $n_1\times n_2$，位置通过同时解两个平面方程得到。

射线 $o+td,t\ge0$ 与平面相交时 $t=n\cdot(a-o)/(n\cdot d)$，分母为零须区分平行和共面。例：起点 $(0,0,3)$ 沿 $(0,0,-2)$ 查平面 $z=0$，参数 $t=1.5$，实际距离为 3。

### 2.4 向量在物理中的应用

位置 $x(t)$ 对时间求导产生速度 $v$，再求导得到加速度 $a$。力是质量乘加速度，冲量是力在时间上的累积，动量是 $p=mv$。这些向量必须在相同参考系内相加。重力方向固定时，斜面法线 $n$ 可将重力拆成法向和切向作用；法线与摩擦方向正交。摩擦方向通常与相对切向速度相反，但静止时应由约束需求决定。

力矩 $\tau=(x-x_c)\times F$ 使用相对质心的力臂，角动量随净力矩改变。接触响应首先取相对速度 $v_r=v_B-v_A$，以从 A 指向 B 的法线 $n$ 测量 $v_r\cdot n$。负值对应靠近。若静态平面法线向上、粒子速度为 $(3,4,-2)$ m/s，则无摩擦且恢复系数 0.5 的理想碰撞将法向分量变成 $+1$ m/s，切向保持 $(3,4,0)$。

**章节练习。** 两个速度 $(2,1,0)$ 和 $(1,-1,0)$ 在共同坐标系下的相对速度为 $(-1,-2,0)$；沿 $(0,1,0)$ 法线的相对速度为 $-2$。

#### 章末计算与自我测试

**问题。** 向量 $v=(4,-3,2)$ 投影到 $n=(0,2,0)$ 上，再求剩余分量。

**答案。** $v\cdot n=-6,n\cdot n=4$，投影 $(0,-3,0)$，剩余 $(4,0,2)$，与 $n$ 点积为零。

#### 参考资料

- [OpenStax, Precalculus 2e](https://openstax.org/books/precalculus-2e/pages/preface)
- [Strang, Introduction to Linear Algebra](https://math.mit.edu/~gs/linearalgebra/ila6/indexila6.html)
- [OpenStax, Calculus](https://openstax.org/details/books/calculus-volume-1)
- [Boyd & Vandenberghe, Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/)

- [Dunn & Parberry, 3D Math Primer for Graphics and Game Development](https://gamemath.com/)

## 第 3 章 · 线性代数（Linear Algebra）

**必要前置** 01 数学预备知识、02 向量与解析几何

**建设重点** 首批重点

从矩阵映射推广至向量空间、方程组与分解；解释矩阵的几何含义。

### 3.1 矩阵基础

矩阵是按行和列排列的数表 $A\in\mathbb R^{m\times n}$，同时可表示从 $\mathbb R^n$ 到 $\mathbb R^m$ 的线性变换。第 $j$ 列是第 $j$ 个标准基的映射。行、列向量用转置转换；矩阵加减需要相同尺寸，数乘逐元素作用。

$$
(AB)_{ij}=\sum_k A_{ik}B_{kj},\qquad (AB)^T=B^TA^T.
$$

零矩阵将所有向量映至零；单位矩阵保持输入；对角矩阵独立缩放坐标；对称矩阵 $A^T=A$；正交矩阵 $Q^TQ=I$；三角矩阵的某一侧非对角元素为零。矩阵乘法通常不交换。方阵逆由 $A^{-1}A=I$ 定义，存在的充要条件是行列式非零。二维行列式 $ad-bc$ 是有向面积缩放；例如 $A=\begin{pmatrix}2&1\\0&1\end{pmatrix}$ 将 $(1,2)$ 变为 $(4,2)$，面积扩大两倍，逆映射先恢复 $y$ 再恢复 $x=(4-2)/2$。

### 3.2 线性方程组

线性方程组 $Ax=b$ 可视为若干超平面的交集，也可视为寻找列向量组合。高斯消元通过交换行、非零倍数缩放和加上其他行的倍数保持解集，将增广矩阵变成行阶梯形，再回代。以 $2x+y=5,x-y=1$ 为例，相加得 $3x=6$，故 $x=2,y=1$。主元数即秩。

系统有解当且仅当 $\operatorname{rank}A=\operatorname{rank}[A\ b]$；若此秩等于未知量数则唯一，否则自由变量生成无穷多个解。齐次系统 $Ax=0$ 总有零解，满列秩时只有零解。超定系统可能不相容，最小二乘求 $\min\|Ax-b\|^2$，其驻点满足 $A^TAx=A^Tb$；欠定系统可按额外物理约束或最小范数选解。正规方程可能使条件数平方，实际优先稳定 QR/SVD。

### 3.3 向量空间

向量空间是对加法和数乘封闭并满足向量空间公理的集合。子空间也必须含零向量且封闭；过原点的一条直线是二维空间的子空间，平移后的直线通常不是。张成空间 $\operatorname{span}(v_1,\ldots,v_k)$ 是向量的全体线性组合。线性无关且张成全空间的集合称为基，基的元素数为维度，坐标是对应基下的唯一系数。

线性变换 $T(\alpha x+\beta y)=\alpha T(x)+\beta T(y)$ 的核为 $\{x:T(x)=0\}$，像为全体输出。矩阵的零空间是核，列空间是像，秩-零度定理给出 $\dim\ker A+\operatorname{rank}A=n$。对 $A=(1,2)$，零空间由 $(-2,1)$ 张成，列空间为实数轴。一个约束的零空间描述不会引起该约束一阶变化的方向。

### 3.4 矩阵分解

矩阵分解将复杂运算转为结构化运算。带置换的 LU 写作 $PA=LU$，先解下三角再解上三角；QR 写作 $A=QR$，正交 $Q$ 保持范数，适合最小二乘；对称正定矩阵可 Cholesky 分解为 $LL^T$。

特征向量满足 $Av=\lambda v$，表示映射中保持方向的模式。实对称矩阵可正交特征分解 $Q\Lambda Q^T$。一般矩阵可作 SVD $A=U\Sigma V^T$；奇异值量化沿正交方向的伸缩，零奇异值对应核。对称矩阵正定要求所有非零 $x$ 有 $x^TAx>0$，等价于所有特征值为正；半正定允许零。二范数条件数 $\kappa_2=\sigma_{\max}/\sigma_{\min}$ 对可逆矩阵描述最坏相对敏感性。例如 $\operatorname{diag}(10,0.01)$ 的条件数为 1000，误差沿小奇异值方向放大显著。


#### 从特征向量到矩阵分解的手算

设 $A=\begin{pmatrix}3&1\\1&3\end{pmatrix}$，$\det(A-\lambda I)=(3-\lambda)^2-1$，得到特征值 2 与 4。相应单位特征向量为 $v_1=(1,-1)^T/\sqrt2$ 与 $v_2=(1,1)^T/\sqrt2$。因此以 $Q=[v_1,v_2]$ 有 $Q^TAQ=\operatorname{diag}(2,4)$。对任意向量先变换到这个基，其两个分量独立缩放，再变回原基。这也是振动模态分解的线性代数基础。对解 $Ax=b$，无需显式计算逆，依次求 $y=Q^Tb$、$z_i=y_i/\lambda_i$、$x=Qz$。

取 $b=(4,4)^T$，只含第二特征方向，$y=(0,4\sqrt2)^T$，$z=(0,\sqrt2)^T$，解 $(1,1)^T$。最小特征值为 2，最大为 4，条件数为 2。

### 3.5 线性代数在物理模拟中的应用

物理自由度的质量矩阵 $M$ 将加速度映成惯性力；刚体惯性张量将角速度映成角动量；雅可比矩阵 $J$ 描述约束变化率；Hessian $H$ 是能量的二阶导数，线弹性刚度矩阵对应势能曲率。由离散方程可构造系统 $Ax=b$，局部连接通常产生稀疏矩阵。只存非零值及索引可减少内存。

若速度修正 $\Delta v=M^{-1}J^T\lambda$，约束速度修正为 $J\Delta v=JM^{-1}J^T\lambda$。因此后者是约束空间的逆有效质量矩阵。在 $M$ 正定时 $z^TJM^{-1}J^Tz\ge0$，约束独立则为正定。两个质量 2 kg、3 kg 的质点沿同一方向作相对速度约束时 $J=(-1,1)$，有效逆质量为 $1/2+1/3=5/6$ kg$^{-1}$。SPD 系统可用 Cholesky 或 CG；重复约束可能产生奇异性。

#### 章末计算与自我测试

**问题。** 求 $A=\begin{pmatrix}2&1\\1&2\end{pmatrix}$ 的特征值和方程 $Ax=(3,3)^T$ 的解。

**答案。** 特征方程 $(2-\lambda)^2-1=0$，根为 1、3，均正；方程解 $(1,1)^T$，残差为零。

#### 参考资料

- [OpenStax, Precalculus 2e](https://openstax.org/books/precalculus-2e/pages/preface)
- [Strang, Introduction to Linear Algebra](https://math.mit.edu/~gs/linearalgebra/ila6/indexila6.html)
- [OpenStax, Calculus](https://openstax.org/details/books/calculus-volume-1)
- [Boyd & Vandenberghe, Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/)

## 第 4 章 · 微积分（Calculus）

**必要前置** 01 数学预备知识、02 向量与解析几何、03 线性代数

**建设重点** 首批重点

从极限建立导数、积分、多元微分和变分的数学基础。

### 4.1 极限与连续性

极限描述趋近过程。若对任意 $\epsilon>0$，足够大的 $n$ 都满足 $|a_n-L|<\epsilon$，则数列收敛于 $L$。例如 $1/n\to0$。函数极限 $\lim_{x\to a}f(x)=L$ 要求当 $0<|x-a|<\delta$ 时 $|f(x)-L|<\epsilon$。左极限与右极限相等时双侧极限才存在；函数连续还要求该极限等于 $f(a)$。无穷小是趋于零的量，无穷大描述无界增大或减小。

极限满足有限和、积以及分母非零时的商法则。对 $(x^2-1)/(x-1)$，虽然在 1 处未定义，因式分解后为 $x+1$，极限是 2。可定义该点值修复间断。阶跃函数在跳点左右极限不同，无法如此修复。

### 4.2 微分与导数

导数从平均变化率的极限获得：

$$
f'(x)=\lim_{h\to0}\frac{f(x+h)-f(x)}{h}.
$$

它是切线斜率；位置的导数是速度，再求导是加速度。以 $f=x^2$ 为例，差商为 $2x+h$，故导数 $2x$。幂函数导数 $nx^{n-1}$，指数 $(e^x)'=e^x$，对数 $(\ln x)'=1/x$，正弦和余弦导数分别为 $\cos x,-\sin x$。乘积规则 $(fg)'=f'g+fg'$ 来自差商展开，链式规则 $(f(g(x)))'=f'(g(x))g'(x)$ 来自内层变化传递。隐函数 $F(x,y)=0$ 在 $F_y\ne0$ 处有 $y'=-F_x/F_y$。

高阶导数描述变化率的变化。若足够光滑，Taylor 展开
$$
f(x+h)=f(x)+f'(x)h+\tfrac12f''(x)h^2+O(h^3).
$$
一阶式是局部线性近似。对 $f=x^2$ 在 $x=2,h=0.1$，一阶估计 4.4，真实值 4.41，二阶项正好补足 0.01。


#### 链式法则的运动学应用

设物体沿一维曲线 $x=g(t)=t^2$，弹簧能量 $U(x)=kx^2/2$。复合函数 $U(g(t))=kt^4/2$，从时间直接求导为 $2kt^3$。使用链式法则则 $U'(x)\dot x=k(t^2)(2t)=2kt^3$。二者一致。力 $F=-U'(x)$ 不应误写成能量对时间的导数；后者是功率相关量，单位 W。

对一般可微 $f,g$，令 $\Delta g=g(x+h)-g(x)=g'(x)h+o(h)$，又有 $\Delta f=f'(g(x))\Delta g+o(\Delta g)$，相除令 $h\to0$ 得到链式法则，即使内层导数为零仍适用。

### 4.3 积分

原函数 $F'=f$，不定积分为 $F+C$。定积分定义为分割后面积和的极限 $\int_a^b f(x)dx=\lim\sum f(\xi_i)\Delta x_i$，负值对应有向面积。基本定理给出 $F(b)-F(a)$；因此速度积分是位移。换元由链式法则得到 $\int f(g(x))g'(x)dx=F(g(x))$，分部积分来自乘积规则 $\int u\,dv=uv-\int v\,du$。广义积分通过端点极限定义，须检验收敛。

例如 $\int_0^2 3t^2dt=[t^3]_0^2=8$。若不知道原函数，可以用梯形公式近似；对 $f(t)=t^2$ 在 $[0,2]$ 用两段宽 1 的梯形，结果 3，准确值 $8/3$，误差 $1/3$。这说明离散积分存在与步长相关的误差。

### 4.4 多元微积分

多元函数 $f(x,y,z)$ 的偏导数固定其他变量。全微分 $df=\nabla f\cdot d\mathbf x$，单位方向 $u$ 的方向导数为 $\nabla f\cdot u$。梯度由偏导组成，指向最快上升方向，并与光滑等值面正交。对 $f=x^2+2y^2$ 在 $(1,1)$，梯度 $(2,4)$，沿单位 X 方向的导数为 2；负梯度方向可用于下降。

二重和三重积分把面积和体积中的量累积；曲线积分 $\int_C F\cdot dx$ 表示力做功，曲面积分 $\int_S F\cdot n\,dA$ 表示通量。散度 $\nabla\cdot F$ 表示局部净流出率，旋度 $\nabla\times F$ 表示局部旋转。例如 $F=(-y,x,0)$ 散度为 0，旋度为 $(0,0,2)$。散度定理把体积散度积分连到边界通量，Stokes 定理将旋度通量连到边界环量。


#### 梯度的直观图与方向导数

$f(x,y)=x^2+2y^2$ 的等值线是椭圆。若在等值线方向 $t$ 上移动，$f$ 的一阶变化为零，因而 $\nabla f\cdot t=0$。在点 $(1,1)$，取 $t=(2,-1)/\sqrt5$，与梯度 $(2,4)$ 点积恰为零。沿梯度单位方向 $(1,2)/\sqrt5$，方向导数为 $2\sqrt5$。由 Cauchy–Schwarz 不等式，任意单位方向的方向导数不超过梯度范数，这证明最大增长方向。

若取步长 0.1 进行负梯度更新，点变为 $(0.8,0.6)$，函数由 3 下降至 $0.64+0.72=1.36$；过大步长则可能跨越极小值。梯度有量纲时，步长或预条件也须保持量纲相容。

### 4.5 多元函数微分

向量函数 $f:\mathbb R^n\to\mathbb R^m$ 的雅可比矩阵 $J_{ij}=\partial f_i/\partial x_j$，局部变化为 $df=Jdx$。标量函数的梯度是该行矩阵的转置。链式法则 $J_{f\circ g}=J_fJ_g$；若标量函数二阶连续可微，Hessian $H_{ij}=\partial_i\partial_jf$ 对称。

$$
f(x+d)=f(x)+\nabla f^Td+\tfrac12d^THd+O(\|d\|^3).
$$

对 $f(x,y)=x^2+xy+y^2$，梯度 $(2x+y,x+2y)$，Hessian 为 $\begin{pmatrix}2&1\\1&2\end{pmatrix}$，特征值 1、3，曲率为正。隐函数定理要求待解变量对应 Jacobian 可逆；变量替换的积分体积因子为 $|\det J|$。极坐标的 Jacobian 行列式为 $r$，所以面积元是 $r\,dr\,d\theta$。


#### 计算向量映射的一阶变化

令 $g(x,y)=(x^2+y,xy)^T$，$J_g=\begin{pmatrix}2x&1\\y&x\end{pmatrix}$。在 $(2,3)$ 处沿 $\Delta x=(0.01,-0.02)^T$，一阶输出变化 $J_g\Delta x=(0.02,-0.01)^T$。实际新输出为 $(2.01^2+2.98,2.01\times2.98)^T=(7.0201,5.9898)^T$，原输出 $(7,6)$，误差 $(0.0001,-0.0002)^T$ 来自二次项。

若 $U(g)=\|g\|^2/2$，链式规则给 $\nabla_xU=J_g^Tg$。计算 $J_g^T$ 将输出空间的梯度转换为输入空间的梯度，正是虚功和约束力转置映射的基本原因。

### 4.6 变分法（Calculus of Variations）

泛函将整条函数映到一个数。设 $I[y]=\int_a^b F(x,y,y')dx$，给路径添加扰动 $y_\epsilon=y+\epsilon\eta$，其中端点固定时 $\eta(a)=\eta(b)=0$。对 $\epsilon$ 求导并在零处取值得一阶变分：

$$
\delta I=\int_a^b(F_y\eta+F_{y'}\eta')dx
=\int_a^b\left(F_y-\frac{d}{dx}F_{y'}\right)\eta dx.
$$

由任意内部扰动得到 Euler–Lagrange 方程 $F_y-\frac{d}{dx}F_{y'}=0$。二阶变分用于判断局部极小或鞍点。最小作用量原理一般是驻定作用量，不保证全局最小。约束泛函可添加乘子再求驻点。例如 $I=\frac12\int_0^1(y')^2dx$，端点 0、1，方程 $y''=0$，解 $y=x$，保持端点的二阶变分 $\int(\eta')^2dx$ 为正。

#### 章末计算与自我测试

**问题。** 设 $x(t)=3t^2$，求 $t=2$ 的速度、加速度与 0 到 2 秒的位移。再求 $f(x,y)=x^2y$ 的梯度。

**答案。** $v=6t=12$，$a=6$，位移 12；$\nabla f=(2xy,x^2)^T$。

#### 参考资料

- [OpenStax, Precalculus 2e](https://openstax.org/books/precalculus-2e/pages/preface)
- [Strang, Introduction to Linear Algebra](https://math.mit.edu/~gs/linearalgebra/ila6/indexila6.html)
- [OpenStax, Calculus](https://openstax.org/details/books/calculus-volume-1)
- [Boyd & Vandenberghe, Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/)

## 第 5 章 · 微分方程（Differential Equations）

**必要前置** 03 线性代数、04 微积分

**建设重点** 首批重点

理解运动方程的解、初边值条件、状态与时间演化。

### 5.1 常微分方程（ODE）

ODE 将未知函数与其导数关联。最高导数的阶数是阶数；当方程在导数上为多项式时，最高阶导数的幂称次数。初值问题给定初始状态，边值问题给不同端点条件。一阶线性式 $y'+ay=b$ 可乘积分因子 $e^{at}$；若 $a,b$ 常数且 $a\ne0$，解 $y=b/a+(y_0-b/a)e^{-at}$。二阶 ODE 可引入 $v=y'$ 化为一阶系统。线性方程对未知量及其导数满足叠加性质，非线性项如 $y^2$ 破坏叠加。常系数线性齐次方程可用特征根法。连续且关于状态局部 Lipschitz 的右端满足局部存在唯一性。


#### 常系数方程与初值的计算

一阶分离变量例 $\dot y=ay$，令 $y\ne0$ 可得 $dy/y=a\,dt$。积分得到 $\ln|y|=at+C$，由初值 $y_0$ 得 $y=y_0e^{at}$；零初值单独得到零解。二阶齐次式 $\ddot y+3\dot y+2y=0$ 试探 $y=e^{rt}$ 得 $r^2+3r+2=(r+1)(r+2)=0$，通解 $Ae^{-t}+Be^{-2t}$。若 $y(0)=1,\dot y(0)=0$，则 $A+B=1,-A-2B=0$，解 $A=2,B=-1$。两个独立初始条件确定两个积分常数。

对边值问题 $y''=0,y(0)=0,y(2)=6$，解 $y=3t$；指定两端值与指定同一时刻位置和速度不是同一种求解条件。比如不连续力模型可能需要弱解或分段事件处理，不能套用光滑存在唯一性条件。

### 5.2 经典物理微分方程

匀速运动满足 $\dot x=v_0$，匀加速运动满足 $\ddot x=a$，两次积分得 $x=x_0+v_0t+at^2/2$。牛顿方程 $m\ddot x=F(x,v,t)$ 可推广到弹簧阻尼振子 $m\ddot x+c\dot x+kx=F(t)$。无阻尼无外力时 $x=A\cos\omega t+B\sin\omega t$，$\omega=\sqrt{k/m}$。单摆满足 $\ddot\theta+(g/l)\sin\theta=0$，小角时近似简谐。受迫振动频率接近固有频率时可能共振，阻尼限制响应。多自由度系统写作 $M\ddot q+D\dot q+Kq=f$，其模态由 $K\phi=\omega^2M\phi$ 决定。例如 $m=1,k=4$ 时固有角频率 2 rad/s。

### 5.3 偏微分方程（PDE）

PDE 的未知量依赖多个变量，例如 $u(x,t)$。一阶对流 $u_t+cu_x=0$ 传播初始形状；二阶热方程 $u_t=\kappa u_{xx}$ 为抛物型扩散；波动方程 $u_{tt}=c^2u_{xx}$ 为双曲型；拉普拉斯 $\Delta u=0$、泊松 $\Delta u=f$ 多为椭圆型边值问题。分类依据主部符号，应在特定模型和维度下判断。不可压缩 Navier–Stokes 将速度对流、压力、黏性及散度为零的条件联立。

一维热方程在 $[0,L]$ 零温度边界下，初始 $u(x,0)=\sin(\pi x/L)$，解析模式 $u=e^{-\kappa(\pi/L)^2t}\sin(\pi x/L)$；代入可直接核对左右两边。缺少初值或边界条件的方程通常不能唯一确定解。

### 5.4 动力系统

状态空间将足以确定未来的变量组合为 $z$，动力系统 $\dot z=f(z)$ 的相轨迹描述状态随时间演化。平衡点 $f(z_*)=0$；线性化 $\delta\dot z=J_f(z_*)\delta z$。特征值实部全负时平衡局部渐近稳定；正实部表示不稳定；零实部时必须进一步分析非线性。

振子状态为 $(x,v)$，无阻尼相图由椭圆 $kx^2+mv^2=2E$ 组成，阻尼令轨迹向原点螺旋收敛。混沌系统可能对初始值高度敏感，这与算法不稳定是两种问题，需分别比较连续动力学与数值误差。例：$\dot x=-2x$ 的初值差随 $e^{-2t}$ 衰减。

#### 章末计算与自我测试

**问题。** 求 $\dot y=-3y,y(0)=2$ 的解及其平衡点。

**答案。** 分离变量 $\ln|y|=-3t+\ln 2$ 得 $y=2e^{-3t}$；唯一平衡 0，特征值 -3，渐近稳定。

#### 参考资料

- [OpenStax, Precalculus 2e](https://openstax.org/books/precalculus-2e/pages/preface)
- [Strang, Introduction to Linear Algebra](https://math.mit.edu/~gs/linearalgebra/ila6/indexila6.html)
- [OpenStax, Calculus](https://openstax.org/details/books/calculus-volume-1)
- [Boyd & Vandenberghe, Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/)

## 第 6 章 · 数学优化（Mathematical Optimization）

**必要前置** 03 线性代数、04 微积分

**建设重点** 首批重点

从极值必要条件进入约束、对偶与数值优化。

### 6.1 优化基础

优化问题由决策变量 $x$、目标函数 $f(x)$ 与可行域 $\mathcal F$ 组成，目标为 $\min_{x\in\mathcal F}f(x)$。局部最优只比较邻域，全局最优比较全域。凸集包含任意两点的连线，凸函数满足 $f(\theta x+(1-\theta)y)\le\theta f(x)+(1-\theta)f(y)$。凸可行域上的凸目标具有局部最优即全局最优的性质。若严格凸且最优解存在，则唯一。非凸目标如 $(x^2-1)^2$ 有两个全局极小和中间驻点，初值会影响算法结果。

### 6.2 无约束优化

无约束光滑极小点满足 $\nabla f=0$，二阶必要条件为 Hessian 半正定，正定则给局部严格极小。梯度下降 $x_{k+1}=x_k-\alpha g_k$；最速下降在欧氏范数下选择负梯度方向。Newton 在局部二次模型中解 $Hp=-g$；非正定 Hessian 可能产生上升方向。拟牛顿用历史梯度近似曲率，共轭梯度在 SPD 二次问题中构造共轭方向。线搜索沿方向选步长，信赖域限制局部模型有效范围。

对 $f=(x-3)^2$，$g=2(x-3),H=2$，Newton 从任意初值一步得到 3；若梯度步长 $\alpha=1/4$，每次误差减半。步长大于 1 反而发散。

### 6.3 约束优化

等式 $h(x)=0$ 与不等式 $g(x)\le0$ 定义可行域。拉格朗日函数 $L=f+\lambda^Th+\mu^Tg$。在适当约束资格条件下，KKT 包括驻点 $\nabla_xL=0$、原始可行、$\mu\ge0$ 及互补 $\mu_i g_i=0$。活跃集把等号成立的不等式作为临时等式处理；对偶函数 $\inf_xL$ 提供原问题下界，凸性及适当条件下可实现强对偶。二次规划 QP 的目标为二次函数、约束为线性关系。

例：$\min (x-2)^2$ 且 $x\le1$，解 $x=1$，驻点要求 $-2+\mu=0$，故 $\mu=2$。若约束不活跃则乘子为零。互补条件正是单边接触求解的数学原型。

### 6.4 数值优化在物理引擎中的应用

离散动力系统可将位置预测 $y$ 与物理势能 $U$ 组合为 $E(x)=\frac1{2h^2}(x-y)^TM(x-y)+U(x)$，其驻点对应隐式 Euler。位置级约束投影最小化加权位置改变量；速度级优化处理约束速度和冲量。局部优化每次更新一个块，全局优化联立所有变量。Jacobi 读取旧迭代，Gauss–Seidel 立即使用更新值，后者通常需要依赖顺序。

对质量 $m=1$、刚度 $k=10$、$h=0.1$、$y=1$ 的弹簧，目标 $50(x-1)^2+5x^2$ 的精确极小为 $x=100/110=10/11$。迭代算法应报告目标、梯度残差及约束误差；下降目标本身不能保证实际碰撞约束满足。

#### 章末计算与自我测试

**问题。** 求 $f=(x-1)^2+(y-2)^2$ 在 $x+y=0$ 上的最小值和乘子。

**答案。** 代入 $y=-x$ 得 $2x^2+2x+5$，$x=-1/2,y=1/2$。以 $L=f+\lambda(x+y)$，$\lambda=3$，最小值 4.5。

#### 参考资料

- [OpenStax, Precalculus 2e](https://openstax.org/books/precalculus-2e/pages/preface)
- [Strang, Introduction to Linear Algebra](https://math.mit.edu/~gs/linearalgebra/ila6/indexila6.html)
- [OpenStax, Calculus](https://openstax.org/details/books/calculus-volume-1)
- [Boyd & Vandenberghe, Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/)

## 第 7 章 · 数值分析（Numerical Analysis）

**必要前置** 03 线性代数、04 微积分、05 微分方程、06 数学优化

**建设重点** 核心基础

理解误差、浮点、近似和解算稳定性，建立可复算的数值验证方法。

### 7.1 浮点数与误差

IEEE 754 二进制浮点表示使用符号、指数和有效数；常见 binary32 有 24 位有效精度（含隐含位），binary64 有 53 位。舍入误差来自有限表示，截断误差来自算法近似，累积误差随操作和条件数传播。巨大指数导致溢出，极小数可能进入次正规范围。比如 float32 中 $10^8+1$ 可能舍入为 $10^8$，随后相减得到 0。条件数描述问题自身的敏感性，稳定算法应控制额外误差放大；相近数相减时可考虑等价重写。

### 7.2 数值微分与数值积分

前向差分 $(f(x+h)-f(x))/h$、后向差分 $(f(x)-f(x-h))/h$ 通常一阶，中心差分 $(f(x+h)-f(x-h))/(2h)$ 通常二阶，前提是函数足够光滑。步长过小会放大舍入误差。矩形积分累加 $hf(x_i)$，梯形用 $h(f_i+f_{i+1})/2$；Simpson 每两段用 $h(f_0+4f_1+f_2)/3$；高斯求积选特殊节点和权重以在一定次数内准确积分多项式。

对 $f=x^3,x=1$ 中心差分为 $3+h^2$。取 $h=0.1,0.05$，误差分别 0.01、0.0025，符合二阶。Simpson 对该三次多项式在 $[0,1]$ 得准确值 $1/4$。


#### 差分的误差从何而来

由 Taylor 展开 $f(x+h)=f(x)+hf'(x)+h^2f''(x)/2+O(h^3)$，前向差分误差主项为 $hf''/2$；将正负两次展开相减，二阶项消去，中心差分主误差为 $h^2f^{(3)}/6$。过小 h 时两次函数值接近，有限精度误差除以 h 被放大，故需要通过步长扫描寻找稳定区域。验证 Hessian 时可对梯度作中心差分，避免手工重复推导巨大表达式。

梯形规则在单区间对线性插值积分，复合梯形的光滑全局误差为 $O(h^2)$；Simpson 基于二次插值，复合规则在四阶导数有界时为 $O(h^4)$。二点 Gauss–Legendre 在 $[-1,1]$ 的节点为 $\pm1/\sqrt3$，每项权重 1，对至三次多项式准确；一般区间通过线性变量替换。计算 $\int_0^1x^4dx$ 时，两点 Gauss 不再严格精确，而增加积分点可提高阶数。

### 7.3 数值求解

迭代解 $Ax=b$ 可将矩阵拆为 $D+L+U$。Jacobi 更新 $D^{-1}(b-(L+U)x^k)$，Gauss–Seidel 用 $(D+L)^{-1}(b-Ux^k)$，SOR 在 GS 增量上乘放松系数 $\omega$。CG 针对 SPD 矩阵，借助内积与矩阵向量乘积避免形成逆矩阵。稀疏格式可存每行非零索引。线性固定点迭代收敛要求迭代矩阵谱半径小于 1。残差 $r=b-Ax$，误差 $e=A^{-1}r$。因此容限应同时考虑相对残差和条件数。对方程 $2x=6$，若近似 $x=2.9$，残差 0.2，实际误差 0.1。

### 7.4 数值稳定性

稳定性考虑数值扰动是否有界传播。对测试方程 $\dot y=\lambda y$，显式 Euler 的放大因子为 $1+h\lambda$；当 $\lambda<0$ 时要求 $0<h<2/|\lambda|$ 才衰减。刚性表示问题中快慢时间尺度差异大，显式稳定步长远小于目标观察尺度。CFL 条件限制信息单步穿越网格的范围，例如一阶显式上风对流要求 $|c|h/\Delta x\le1$。子步缩小时间步但增加计算量，同一步重复求解只减少代数迭代误差。

数值耗散表现为振幅降低，色散表现为相位速度改变，能量漂移可能增大或减小。验证方法是固定物理时间比较多种步长并记录误差、能量和残差。对 $\dot y=-10y$，$h=0.3$ 放大因子 -2，产生交替增长；$h=0.1$ 放大因子 0，稳定却过度衰减。

#### 章末计算与自我测试

**问题。** 对 $f=x^2$ 在 $x=1$ 用前向、中心差分，$h=0.01$，结果如何？

**答案。** 前向 $(1.0201-1)/0.01=2.01$；中心 $(1.0201-0.9801)/0.02=2$；截断误差分别 0.01 和 0（精确算术）。

#### 参考资料

- [OpenStax, Precalculus 2e](https://openstax.org/books/precalculus-2e/pages/preface)
- [Strang, Introduction to Linear Algebra](https://math.mit.edu/~gs/linearalgebra/ila6/indexila6.html)
- [OpenStax, Calculus](https://openstax.org/details/books/calculus-volume-1)
- [Boyd & Vandenberghe, Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/)
