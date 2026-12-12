---
title: 第 4 卷 · 连续介质力学
volume: 04-continuum-mechanics
volumeName: 连续介质力学
volumeOrder: 4
chapterCount: 4
lectureCount: 15
excerpt: 由参考构型、守恒与本构定义固体、流体及颗粒材料的连续模型。
date: '2026-12-02'
documentStatus: self-review
reviewStatus: review
draft: true
---
## 第 1 章 · 连续介质力学（Continuum Mechanics）

**必要前置** 02 向量与解析几何、03 线性代数、04 微积分、08 物理学基础、11 功、能量与守恒定律

**建设重点** 核心基础

建立材料点、形变映射、应力、本构和守恒的理论框架。

### 1.1 连续介质基本概念

连续介质假定观察尺度大于微观粒子尺度，将物体表示为物质点 $X$ 的集合。参考构型以材料坐标 $X$ 标记，当前构型为 $x=\varphi(X,t)$。位移 $u=x-X$，材料速度 $v=\partial_t\varphi$，加速度再求时间导数；空间速度场是 $v(x,t)=\partial_t\varphi(\varphi^{-1}(x,t),t)$。同一材料点的标签不随时间改变。例：一维均匀拉伸 $x=(1+0.1t)X$，$X=2$ 的点速度 0.2 m/s；不同位置的速度不同，刚体平移无法描述此形变。

### 1.2 形变数学

形变梯度 $F=\partial x/\partial X=I+\nabla_X u$，将微小参考线元映到当前线元 $dx=FdX$。Jacobian $J=\det F$ 给局部体积比例，正常保向形变要求 $J>0$。极分解 $F=RU$ 将旋转和对称伸长分离；SVD $F=U_s\Sigma V_s^T$ 给主伸长。Green–Lagrange 应变 $E=(F^TF-I)/2$ 在刚体旋转下为零；小应变 $\epsilon=(\nabla u+\nabla u^T)/2$ 只在线性小位移梯度近似下适用。例：$F=\operatorname{diag}(1.2,1,0.9)$，体积比例 1.08，第一主 Green 应变 0.22。

### 1.3 应力与应变

正应变表征轴向伸长，剪切应变表征角度变化；应力张量描述面法向与牵引的关系。Cauchy 应力 $\sigma$ 在当前面积上给 $t=\sigma n$，正应力为 $n\cdot t$，剪应力为其切向分量。第一 Piola–Kirchhoff 应力 $P=J\sigma F^{-T}$ 使用参考面积与当前力，第二 Piola $S=F^{-1}P$ 两个指标均在参考构型。故 $\sigma=PF^T/J$。例：单轴拉伸，当前横截面积为参考面积 0.8 倍，若轴向力 100 N、参考面积 0.01 m²，名义应力为 10 kPa，Cauchy 应力为 12.5 kPa。


#### 应力变换的来由

材料面元参考面积向量为 $N\,dA_0$，当前面元由 Nanson 关系 $n\,dA=JF^{-T}N\,dA_0$ 得到。当前面上的力是 $\sigma n\,dA$，同一物理力也等于 $PN\,dA_0$。对所有法向 $N$ 相等，故 $P=J\sigma F^{-T}$。这种变换包含面积变化与方向变换。第二 Piola 应力 $S=F^{-1}P$ 把力分量也变回参考构型。线弹性小变形时 $F\approx I,J\approx1$，三种应力近似相同；大旋转或大体积变化时不能互换。

### 1.4 本构模型（Constitutive Models）

本构关系补充运动学和守恒方程。各向同性线弹性 $W=\mu\epsilon:\epsilon+\lambda(\operatorname{tr}\epsilon)^2/2$；St. Venant–Kirchhoff 将小应变换为 Green 应变；共旋弹性将刚体旋转分离后衡量局部拉伸。压缩型 Neo-Hookean 可取 $W=\mu(\operatorname{tr}F^TF-3)/2-\mu\ln J+\lambda(\ln J)^2/2$，其 $P=\mu(F-F^{-T})+\lambda\ln J F^{-T}$。Mooney–Rivlin 基于形变不变量（近不可压缩模型还需体积项）。各向异性材料依赖材料方向；塑性材料保存不可逆历史，黏弹性材料保存时间相关状态。模型需满足必要的客观性与材料适用范围，不能在 $J\le0$ 直接使用对数。

### 1.5 连续介质控制方程

质量守恒给 $\rho J=\rho_0$ 或 $\partial_t\rho+\nabla\cdot(\rho v)=0$。Cauchy 动量方程
$$
\rho\frac{Dv}{Dt}=\nabla\cdot\sigma+\rho b.
$$
它来自表面牵引和体力的积分平衡及散度定理。能量守恒可用内能变化、应力功、热通量和热源表达；绝热弹性时应力功改变储能。边界可指定位置/速度或牵引，初始条件给构型、速度及材料历史。例：均匀拉伸 $J=1.25$，参考密度 1000 kg/m³，当前密度 800 kg/m³；若边界无质量流出，总质量不变。

#### 章末计算与自我测试

**问题。** $F=\operatorname{diag}(2,1,1)$，参考密度 600 kg/m³，求 $J,\rho,E_{11}$。

**答案。** $J=2,\rho=300$ kg/m³，$E_{11}=(4-1)/2=1.5$。

#### 参考资料

- [Reddy, An Introduction to Continuum Mechanics](https://www.cambridge.org/core/books/an-introduction-to-continuum-mechanics/5EF2E65B2FDA429F3DAE8225CBA45540)
- [Physics-Based Simulation](https://phys-sim-book.github.io/)

## 第 2 章 · 弹性力学（Elasticity）

**必要前置** 03 线性代数、04 微积分、07 数值分析、17 连续介质力学

**建设重点** 进阶重点

从线弹性扩展至有限变形与有限元变分表示。

### 2.1 线弹性理论

广义胡克定律在线性各向同性条件下为 $\sigma=2\mu\epsilon+\lambda\operatorname{tr}(\epsilon)I$。Lamé 参数 $\mu=E/[2(1+\nu)]$、$\lambda=E\nu/[(1+\nu)(1-2\nu)]$；体积模量 $K=\lambda+2\mu/3$。Voigt 矩阵将对称张量写为 6 分量，工程剪应变需用 $2\epsilon_{ij}$，避免因子错误。稳定三维各向同性弹性通常要求 $E>0,-1<\nu<1/2$。近不可压缩时 $\nu$ 接近 0.5，体积模量变大，位移有限元可能产生锁定。

### 2.2 有限变形弹性

有限变形使用 $F$ 描述旋转和拉伸。客观储能满足 $W(QF)=W(F)$（任意刚体旋转 $Q$）。极分解 $F=RU$，共旋模型可对 $U-I$ 构造能量；Neo-Hookean 直接用不变量及 $J$，应力为 $P=\partial W/\partial F$。单元弹性能量 $V_0W(F)$，节点力是其位置负梯度。若 $F=R$ 是纯旋转，则 $F^TF=I,J=1$，上述 Neo-Hookean 能量为零。极端压缩和翻转需模型定义域、安全步长或专门处理，不能仅将行列式取绝对值。

### 2.3 有限元基础（FEM）

FEM 将域划分单元，用形函数插值 $u(x)=\sum_iN_i(x)u_i$。一维动量平衡乘测试函数 $w$ 并积分分部，得到弱式
$$
\int\rho w\ddot u\,dx+\int E w'u'\,dx=\int wb\,dx+[w\sigma]_{\partial\Omega}.
$$
Galerkin 选择测试函数同形函数空间；由此 $M_{ij}=\int\rho N_iN_j dx,K_{ij}=\int E N_i'N_j'dx$（杆含截面积）。数值积分在积分点累积质量和力，再装配全局系统、施加边界并求解。长度 L、面积 A 的线性杆单元，$N_1=1-x/L,N_2=x/L$，故 $K=(EA/L)\begin{pmatrix}1&-1\\-1&1\end{pmatrix}$。固定左端后 $EA/L$ 是有效刚度，可核对静态伸长 $FL/(EA)$。


#### 四面体单元的形变与节点力

选顶点 0 为基准，参考边矩阵 $D_m=[X_1-X_0,X_2-X_0,X_3-X_0]$，当前矩阵 $D_s=[x_1-x_0,x_2-x_0,x_3-x_0]$。线性四面体中 $F=D_s D_m^{-1}$ 在单元内恒定，参考体积 $V_0=|\det D_m|/6$。设 $B_i=\nabla_X N_i$，则 $F=\sum_ix_iB_i^T$。对 $E_e=V_0 W(F)$ 使用链式法则有
$$
f_i=-V_0 P B_i.
$$
四个形函数和为 1，因此梯度和为零，内部力总和为零。单位四面体的 $B_1=(1,0,0)^T,B_2=(0,1,0)^T,B_3=(0,0,1)^T,B_0=(-1,-1,-1)^T$。若 $P=\operatorname{diag}(6,0,0)$ Pa，$V_0=1/6$ m³，则 $f_1=(-1,0,0)$ N，$f_0=(1,0,0)$ N，其余为零。此算例可以隔离检查节点装配的符号与索引。

全局质量矩阵可用一致质量或 lumping 近似；为固定节点消去相应自由度后，设置力、位移边界，再使用直接/迭代方法解静态或动态系统。若单元参考矩阵退化，不能通过简单矩阵求逆获得可靠形状梯度。

#### 章末计算与自我测试

**问题。** 线弹性杆 $E=2$ MPa、面积 0.005 m²、长度 2 m，轴向拉力 50 N，求伸长。

**答案。** $k=EA/L=5000$ N/m，$\Delta L=F/k=0.01$ m，条件为线弹性小变形。

#### 参考资料

- [Reddy, An Introduction to Continuum Mechanics](https://www.cambridge.org/core/books/an-introduction-to-continuum-mechanics/5EF2E65B2FDA429F3DAE8225CBA45540)
- [Physics-Based Simulation](https://phys-sim-book.github.io/)

## 第 3 章 · 流体力学（Fluid Mechanics）

**必要前置** 04 微积分、05 微分方程、08 物理学基础、17 连续介质力学

**建设重点** 进阶重点

由欧拉/拉格朗日描述和守恒方程理解压力、黏性及边界。

### 3.1 流体基础

流体在持续剪应力下持续变形，状态常包括密度 $\rho$、速度和压力。压力是压缩法向作用（应力中为 $-pI$），动力黏度 $\mu$ 单位 Pa·s，Newtonian 流体的黏性应力与应变率线性相关。非 Newtonian 流体可能具有剪切变稀或屈服。不可压缩近似要求材料密度不随运动改变，可压缩模型需状态方程或能量耦合。水在许多低速场景可视为不可压缩；强冲击或显著声波传播需考虑压缩性。

### 3.2 流体运动描述

拉格朗日描述跟踪质点 $x(t)$，欧拉描述在固定空间观测 $v(x,t)$。流线在某时刻与速度场相切，不必等于随时间发展的质点轨迹。沿质点链式法则得到物质导数
$$
\frac{Df}{Dt}=\frac{\partial f}{\partial t}+v\cdot\nabla f.
$$
对速度自身的 $v\cdot\nabla v$ 是对流项。例：一维定常速度 $v(x)=ax$，局部时间导数为零，但质点加速度 $v\partial_xv=a^2x$，说明空间速度变化也会造成加速度。

### 3.3 流体控制方程

由质量守恒 $\partial_t\rho+\nabla\cdot(\rho v)=0$ 和动量守恒可得恒密度、恒黏度不可压缩 Navier–Stokes：
$$
\nabla\cdot v=0,\qquad
\rho(\partial_tv+v\cdot\nabla v)=-\nabla p+\mu\Delta v+\rho b.
$$
压力是满足散度条件的乘子。若先得到中间速度 $v^*$，修正为 $v^{n+1}=v^*-\frac h\rho\nabla p$，取散度得 $\Delta p=(\rho/h)\nabla\cdot v^*$。边界既可规定无穿透、无滑移，也可开放或自由表面压力条件。闭域纯 Neumann 压力解须处理常数零空间。

### 3.4 流体性质

静止流体满足 $\nabla p=\rho b$，竖直向上时 $p=p_0+\rho gH$（深度 H）；积分压力得浮力等于排开流体重量。表面张力 $\gamma$ 单位 N/m，球形界面两侧压差 $2\gamma/R$。黏性扩散速度梯度并耗散能量，涡量 $\omega=\nabla\times v$ 描述局部旋转。Reynolds 数 $Re=\rho UL/\mu$ 比较惯性和黏性，低 Re 常层流，高 Re 可能湍流，转捩依几何和边界而定。水深 2 m、密度 1000 kg/m³ 时表压约 19600 Pa；排水 0.01 m³ 的浮力约 98 N。

#### 章末计算与自我测试

**问题。** 不可压缩液体密度 800 kg/m³，深度 3 m 的表压？

**答案。** 取 $g=9.8$，$p=\rho gH=23520$ Pa。

#### 参考资料

- [Reddy, An Introduction to Continuum Mechanics](https://www.cambridge.org/core/books/an-introduction-to-continuum-mechanics/5EF2E65B2FDA429F3DAE8225CBA45540)
- [Physics-Based Simulation](https://phys-sim-book.github.io/)

## 第 4 章 · 颗粒介质与塑性材料（Granular & Plastic Materials）

**必要前置** 10 牛顿力学、13 振动与弹性动力学、17 连续介质力学、18 弹性力学

**建设重点** 进阶

解释颗粒接触和不可恢复的材料形变，建立屈服及历史变量。

### 4.1 颗粒材料及接触尺度

颗粒材料由有限尺寸颗粒、接触摩擦和微观排列组成。接触可用法向弹簧阻尼和受限切向力，滚动阻力与形状影响堆积。压实改变孔隙率和承载网络；颗粒尺度接近目标物体时宜显式颗粒模型，尺度远小时可采用均质连续模型，使用体积分数、密度、有效应力等。以单位面积柱体为例，固体总体积 0.6 m³、总体积 1 m³，孔隙率为 0.4；继续压到总体积 0.8 m³ 后孔隙率为 0.25，质量保持但宏观密度增大。

### 4.2 塑性、屈服与历史变量

塑性变形卸载后残留。小应变模型 $\epsilon=\epsilon_e+\epsilon_p$，应力由弹性部分决定，塑性部分是历史变量。屈服函数 $f(\sigma,\kappa)\le0$ 定义弹性域。von Mises 可用 $f=\sqrt{3J_2}-\sigma_y$，$J_2=\frac12s:s$，$s$ 为偏应力；Drucker–Prager 还依赖平均压力，例如压应力正的压力记号下 $f=\sqrt{J_2}-a p-b$。离散更新先算弹性试应力，超出屈服面时进行返回映射并更新内部变量。具体流动法则和正负号需一致。纯静水应力的偏应力为零，因此仅 Mises 屈服不响应静水压力。

### 4.3 硬化、软化、黏塑性与材料行为

硬化指屈服强度随塑性变形增加，软化指下降；黏塑性允许超应力引起有限速率塑性流动。简单一维各向同性硬化 $\sigma_y=\sigma_{y0}+H\alpha$，塑性累计量 $\alpha$ 增长；$H<0$ 的软化可产生局部化和网格依赖，需要正则化。弹性固体有恢复力，理想液体不能维持静态剪应力，塑性体在低应力区域可表现为固体而超过屈服后流动。例：一维理想弹塑性材料 $E=100$、$\sigma_y=2$（一致单位），加载应变 0.05 后弹性应变 0.02、塑性 0.03，卸载到零应力仍留 0.03 变形。

#### 章末计算与自我测试

**问题。** 弹性模量 200 MPa，屈服应力 2 MPa，理想弹塑性单轴拉至应变 0.03 再卸载。

**答案。** 屈服弹性应变 0.01；塑性应变 0.02，卸载应力为零后残余为 0.02。

#### 参考资料

- [Reddy, An Introduction to Continuum Mechanics](https://www.cambridge.org/core/books/an-introduction-to-continuum-mechanics/5EF2E65B2FDA429F3DAE8225CBA45540)
- [Physics-Based Simulation](https://phys-sim-book.github.io/)
