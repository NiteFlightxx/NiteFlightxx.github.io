---
title: 第 3 卷 · 理论力学
volume: 03-theoretical-mechanics
volumeName: 理论力学
volumeOrder: 3
chapterCount: 3
lectureCount: 12
excerpt: 通过广义坐标、变分与虚功建立系统运动和约束的统一数学表达。
date: '2026-12-02'
documentStatus: self-review
reviewStatus: review
draft: true
---
## 第 1 章 · 拉格朗日力学（Lagrangian Mechanics）

**必要前置** 04 微积分、05 微分方程、10 牛顿力学、11 功、能量与守恒定律

**建设重点** 首批重点

由广义坐标、虚功和驻定作用量推导运动方程。

### 1.1 广义坐标

广义坐标 $q$ 选取足以描述构型的独立变量，自由度是局部独立坐标数。构型空间可以是欧氏空间或旋转群；广义速度 $\dot q$ 描述其切向运动。最大坐标表示为每体的平移和姿态，然后用约束链接；约束坐标直接消去自由度。单摆以 $(x,y)$ 表示需满足 $x^2+y^2=l^2$，用 $\theta$ 可令 $x=l\sin\theta,y=-l\cos\theta$，只有一自由度。广义力由虚功 $F\cdot\delta x=Q\delta q$ 得 $Q=(\partial x/\partial q)^TF$。若 $q$ 是弧度，广义力单位为力矩。

### 1.2 拉格朗日函数

动能 $T=\frac12\dot q^TM(q)\dot q$，保守势能 $V(q)$，拉格朗日函数 $L=T-V$。作用量 $S=\int_{t_0}^{t_1}L\,dt$ 的驻定条件 $\delta S=0$ 给出
$$
\frac{d}{dt}\frac{\partial L}{\partial\dot q_i}-\frac{\partial L}{\partial q_i}=0.
$$
驻定不一定是全局最小。单摆 $T=ml^2\dot\theta^2/2,V=-mgl\cos\theta$，代入得到 $ml^2\ddot\theta+mgl\sin\theta=0$，再除以非零 $ml^2$ 得摆方程。由小角近似得固有频率 $\sqrt{g/l}$。

### 1.3 拉格朗日方程推导

牛顿方程可乘允许虚位移 $\delta x_a=\sum_i(\partial x_a/\partial q_i)\delta q_i$。理想约束的反力虚功为零，故 $\sum_a (F_a-m_a\ddot x_a)\cdot\delta x_a=0$。利用
$$
\frac{d}{dt}\frac{\partial T}{\partial\dot q_i}-\frac{\partial T}{\partial q_i}
=\sum_a m_a\ddot x_a\cdot\frac{\partial x_a}{\partial q_i}
$$
可得广义 Euler–Lagrange 方程。保守力由 $-\partial V/\partial q_i$ 表示，非保守力作为右端 $Q_i$；线性黏性阻尼也可由 Rayleigh 函数 $D=c\dot q^2/2$ 的负速度梯度构造。作用量推导则对 $\delta \dot q$ 积分分部，固定操作端点消去边界项。两条推导在相应假设下得到同一方程。


#### 单摆动作量与虚功的等价算例

使用广义角 $\theta$，位置 $(l\sin\theta,-l\cos\theta)$，虚位移 $l(\cos\theta,\sin\theta)\delta\theta$。张力沿径向 $(\sin\theta,-\cos\theta)$，点积为零，所以不对允许虚位移做功。重力 $(0,-mg)$ 的广义力就是 $-mgl\sin\theta$。动能 $T=ml^2\dot\theta^2/2$，于是 $dT_{\dot\theta}/dt=ml^2\ddot\theta$，$T_\theta=0$，虚功得到 $ml^2\ddot\theta=-mgl\sin\theta$。若从作用量开始，$L_\theta=-mgl\sin\theta$、$L_{\dot\theta}=ml^2\dot\theta$，得到同式。该推导解释了选取允许坐标如何消去理想约束反力。

### 1.4 带约束的拉格朗日力学

完整约束可写 $C(q,t)=0$，非完整约束通常含不能积分为位置等式的速度限制。理想约束对允许虚位移不做虚功。若取 $L_{\rm aug}=L+\lambda^TC$，则运动方程右端添加 $J^T\lambda$，$J=\partial C/\partial q$，同时由乘子变分得 $C=0$。乘子不是额外自由物体，其单位由 $J^T\lambda$ 对应广义力决定。增广拉格朗日方法在优化层加入二次约束项，改善某些求解条件，但罚项本身对应近似。单摆最大坐标可用约束 $C=(x^2+y^2-l^2)/2$，$J=(x,y)$，反力沿径向。

#### 章末计算与自我测试

**问题。** 利用广义坐标求质量 m 在无摩擦斜面沿斜面向下的加速度，倾角 $\theta$。

**答案。** $T=m\dot s^2/2,V=-mgs\sin\theta$，EL 得 $m\ddot s=mg\sin\theta$，加速度 $g\sin\theta$。

#### 参考资料

- [Taylor, Classical Mechanics](https://www.penguinrandomhouse.com/books/816617/classical-mechanics-by-john-r-taylor/)
- [Witkin & Baraff, Physically Based Modeling](https://www.cs.cmu.edu/~baraff/sigcourse/)

## 第 2 章 · 哈密顿力学（Hamiltonian Mechanics）

**必要前置** 03 线性代数、04 微积分、05 微分方程、14 拉格朗日力学

**建设重点** 进阶

建立正则变量、能量与辛结构，为辛积分提供理论。

### 2.1 广义动量与勒让德变换

广义动量定义 $p_i=\partial L/\partial\dot q_i$。若速度 Hessian 可逆，可从 $(q,p)$ 恢复 $\dot q$，再作 Legendre 变换 $H(q,p,t)=p^T\dot q-L(q,\dot q,t)$。微分时 $p^Td\dot q$ 与 $L_{\dot q}d\dot q$ 抵消，得到 $dH=\dot q^Tdp-L_q^Tdq-L_tdt$。例如 $L=m\dot x^2/2-V(x)$，得 $p=m\dot x$、$H=p^2/(2m)+V(x)$。带奇异质量矩阵或速度约束时需更一般的约束哈密顿形式。

### 2.2 正则方程、相空间与守恒量

哈密顿正则方程为 $\dot q=H_p,\dot p=-H_q$。相空间由 $(q,p)$ 组成，轨迹表示构型和共轭动量的共同演化。沿正则方程有 $\dot H=H_q^TH_p+H_p^T(-H_q)+H_t=H_t$，故自治保守系统中 $H$ 守恒。若 $H$ 对某坐标无显含依赖，其共轭动量守恒。弹簧 $H=p^2/(2m)+kx^2/2$ 的轨迹是能量椭圆，正则方程恢复 $\dot x=p/m,\dot p=-kx$。

### 2.3 辛结构与数值积分的联系

辛结构表达正则变量之间的几何配对。令 $z=(q,p)$，$\mathcal J=\begin{pmatrix}0&I\\-I&0\end{pmatrix}$，则 $\dot z=\mathcal J\nabla H$。辛映射满足 $D\Phi^T\mathcal JD\Phi=\mathcal J$。对可分离 Hamiltonian，先更新 $p_{n+1}=p_n-hV_q(q_n)$，再更新 $q_{n+1}=q_n+hT_p(p_{n+1})$，两个剪切映射均为辛，因此组合为辛 Euler。它一般不严格保持真实能量，却常具有有界长期能量误差（在稳定步长和适当模型下）。单自由度无阻尼振子可检查更新矩阵行列式为 1，显式 Euler 的行列式则为 $1+h^2k/m$。

#### 章末计算与自我测试

**问题。** 对自由粒子 $H=p^2/(2m)$ 写正则方程。

**答案。** $\dot q=p/m,\dot p=0$，故 $p(t)=p_0,q(t)=q_0+p_0t/m$。

#### 参考资料

- [Taylor, Classical Mechanics](https://www.penguinrandomhouse.com/books/816617/classical-mechanics-by-john-r-taylor/)
- [Witkin & Baraff, Physically Based Modeling](https://www.cs.cmu.edu/~baraff/sigcourse/)

## 第 3 章 · 约束力学（Constraint Mechanics）

**必要前置** 03 线性代数、04 微积分、06 数学优化、10 牛顿力学、12 刚体力学、14 拉格朗日力学

**建设重点** 首批重点

由可行域、虚功与 Jacobian 推导约束力和有效质量，进入接触与关节。

### 3.1 约束基础

约束限制自由度。等式例如两点恒定距离，单边不等式例如接触间隙 $C(q)\ge0$。完整几何约束依赖构型，非完整约束如无侧滑速度条件未必能化为构型等式。运动学约束指定允许位移或速度，动力学约束可能涉及加速度或力。独立等式的 Jacobian 秩为 r 时局部自由度减少 r，重复约束数量不等于秩。例如二维质点限制在圆周上，原有两自由度减一，若半径为零则梯度退化。

### 3.2 约束数学表达

对完整约束 $C(q,t)=0$，误差为 $C$，约束梯度组成 $J_{ij}=\partial C_i/\partial q_j$。速度条件 $J\dot q+C_t=0$，静止约束加速度条件 $J\ddot q+\dot J\dot q=0$。乘子 $\lambda$ 给约束空间的反力强度，广义力为 $J^T\lambda$。用两质点的距离约束 $C=\|x_2-x_1\|-l$，若差向量非零，$J=(-n^T,n^T)$，$n=(x_2-x_1)/\|x_2-x_1\|$。相对速度沿法线的分量正是约束速度；零距离时应单独处理方向退化。

### 3.3 约束动力学

虚功关系 $\delta W=\lambda^T\delta C=\lambda^TJ\delta q$ 推出 $Q_c=J^T\lambda$。质量矩阵 $M$ 在自由度空间中，动力方程 $M\ddot q=f+J^T\lambda$。代入加速度条件得
$$
(JM^{-1}J^T)\lambda=-\dot J\dot q-JM^{-1}f.
$$
该矩阵连接约束空间与自由度空间；非对角项表示约束通过共同物体耦合。若两个质量 1、2 kg 的点由距离约束连接，沿线逆有效质量为 1.5 kg$^{-1}$。如果自由相对速度为 3 m/s，速度级纠正乘子冲量为 -2 N·s，对两体施加相反冲量后相对速度为零。


#### 求解耦合约束的两行系统

设三个单位质量质点沿 X 轴排列，约束 $C_1=x_2-x_1-l_1,C_2=x_3-x_2-l_2$，则
$$
J=\begin{pmatrix}-1&1&0\\0&-1&1\end{pmatrix},\quad
A=JJ^T=\begin{pmatrix}2&-1\\-1&2\end{pmatrix}.
$$
自由速度 $v=(0,3,0)^T$ 产生约束速度 $(3,-3)^T$，目标为零，故 $A\lambda=(-3,3)^T$，解 $\lambda=(-1,1)^T$。应用 $\Delta v=J^T\lambda=(1,-2,1)^T$ 得三体速度 $(1,1,1)^T$。总动量为 3，约束相对速度均为零。单次分别独立求两行会互相改变中间节点速度，这就是非对角耦合项的实际含义。

### 3.4 约束求解理论

乘子法可联立运动和约束构造 KKT 系统。单边接触取间隙、冲量非负且互补，线性化后形成 LCP。PGS 对逐约束求最优局部增量并投影到允许冲量范围；Sequential Impulse 在自由度速度上立即应用该增量；Jacobi 读取旧值，GS 使用最新值。热启动用上一步匹配接触的累计冲量初始化。Baumgarte 稳定化在速度目标中引入 $\beta C/h$ 以减少漂移，过大参数可能注入能量。对落地质点若预测法向速度 -1 m/s、逆质量 2 kg$^{-1}$，零恢复所需冲量为 0.5 N·s。分离接触需要将累计冲量限制为非负。

### 3.5 常见物理约束

距离约束规定两点距离；球铰令两个锚点重合（三标量等式）；铰链保留一根轴的旋转；滑块保留一根轴的平移；固定关节消除相对六自由度。锥约束限制轴向夹角，6DOF 关节按选定坐标逐轴配置自由、限位或锁定；驱动产生目标位置/速度所需且可受力限幅的反力。弯曲约束可用相邻面二面角或杆曲率，体积约束用四面体有向体积，接触约束用法向间隙，摩擦约束用切向速度与锥。例：三维球铰的三个锚点位置分量必须一致，但两刚体可相对旋转；构造每行 Jacobian 时应包含两锚点力臂，重复约束会导致有效质量矩阵病态。

#### 章末计算与自我测试

**问题。** 两点质量各 2 kg，沿连接线相对速度 +4 m/s，约束要求零速度，求速度级乘子。

**答案。** $A=1/2+1/2=1$ kg$^{-1}$，$\lambda=-4$ N·s；两点各向对方改变 2 m/s。

#### 参考资料

- [Taylor, Classical Mechanics](https://www.penguinrandomhouse.com/books/816617/classical-mechanics-by-john-r-taylor/)
- [Witkin & Baraff, Physically Based Modeling](https://www.cs.cmu.edu/~baraff/sigcourse/)
