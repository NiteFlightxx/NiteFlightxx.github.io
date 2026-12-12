---
title: 第 8 卷 · 专题与研究
volume: 08-research
volumeName: 专题与研究
volumeOrder: 8
chapterCount: 8
excerpt: 提供公式索引、专门推导、论文解读及有证据的算法对照与工程研究。
date: '2026-12-02'
documentStatus: self-review
reviewStatus: review
draft: true
---
## 专题 1 · 数学符号与公式索引

本索引以列向量作为通用约定。每个条目给出公式、变量和使用条件；完整推导保存在相应主章。物理量默认 SI，具体 API 可能使用厘米等其他单位。

### 数学与几何

- [向量与解析几何](../01-mathematics/01-mathematics.md#%E7%AC%AC%202%20%E7%AB%A0%20%C2%B7%20%E5%90%91%E9%87%8F%E4%B8%8E%E8%A7%A3%E6%9E%90%E5%87%A0%E4%BD%95%EF%BC%88Vectors%20%26%20Analytic%20Geometry%EF%BC%89) — $\|a\|=\sqrt{a^Ta}$，位置与位移使用一致单位；单位方向 $\hat n=n/\|n\|$ 要求非零。
- 点到方向投影 $p=n(n^Ta)/(n^Tn)$，可用于接触速度分解。
- [线性代数](../01-mathematics/01-mathematics.md#%E7%AC%AC%203%20%E7%AB%A0%20%C2%B7%20%E7%BA%BF%E6%80%A7%E4%BB%A3%E6%95%B0%EF%BC%88Linear%20Algebra%EF%BC%89) — $Ax=b$，矩阵 $A\in\mathbb R^{m\times n}$；满列秩且相容时唯一。
- [微积分](../01-mathematics/01-mathematics.md#%E7%AC%AC%204%20%E7%AB%A0%20%C2%B7%20%E5%BE%AE%E7%A7%AF%E5%88%86%EF%BC%88Calculus%EF%BC%89) — $\nabla f$ 为标量函数梯度，$J_f$ 为向量映射导数，$H_f$ 为标量 Hessian。以列向量记导数增量 $df=J_fdx$。
- Taylor 一阶和二阶项是局部近似，要求相应光滑性。
- [数学优化](../01-mathematics/01-mathematics.md#%E7%AC%AC%206%20%E7%AB%A0%20%C2%B7%20%E6%95%B0%E5%AD%A6%E4%BC%98%E5%8C%96%EF%BC%88Mathematical%20Optimization%EF%BC%89) — $\nabla f=0$ 为光滑内部极值的必要条件；KKT 约束最优条件需适当约束资格。

### 运动、力与约束

- [运动学](../02-classical-physics/02-classical-physics.md#%E7%AC%AC%202%20%E7%AB%A0%20%C2%B7%20%E8%BF%90%E5%8A%A8%E5%AD%A6%EF%BC%88Kinematics%EF%BC%89) — $v=\dot x,a=\ddot x$，位置 $x$ 单位 m，时间单位 s。
- [牛顿力学](../02-classical-physics/02-classical-physics.md#%E7%AC%AC%203%20%E7%AB%A0%20%C2%B7%20%E7%89%9B%E9%A1%BF%E5%8A%9B%E5%AD%A6%EF%BC%88Newtonian%20Mechanics%EF%BC%89) — $F=ma$（恒质量惯性系），$I=\int Fdt$，$p=mv$。
- [功与能量](../02-classical-physics/02-classical-physics.md#%E7%AC%AC%204%20%E7%AB%A0%20%C2%B7%20%E5%8A%9F%E3%80%81%E8%83%BD%E9%87%8F%E4%B8%8E%E5%AE%88%E6%81%92%E5%AE%9A%E5%BE%8B%EF%BC%88Energy%20%26%20Conservation%EF%BC%89) — $T=mv^2/2$，$F=-\nabla U$（保守力），$W=\int F\cdot dx$。
- [刚体力学](../02-classical-physics/02-classical-physics.md#%E7%AC%AC%205%20%E7%AB%A0%20%C2%B7%20%E5%88%9A%E4%BD%93%E5%8A%9B%E5%AD%A6%EF%BC%88Rigid%20Body%20Dynamics%EF%BC%89) — $I_W=RI_BR^T$（此处 $I$ 为惯量）、$\tau=r\times F$、$L=I_W\omega$。
- [拉格朗日力学](../03-theoretical-mechanics/03-theoretical-mechanics.md#%E7%AC%AC%201%20%E7%AB%A0%20%C2%B7%20%E6%8B%89%E6%A0%BC%E6%9C%97%E6%97%A5%E5%8A%9B%E5%AD%A6%EF%BC%88Lagrangian%20Mechanics%EF%BC%89) — $L=T-V$（此处 $L$ 为拉格朗日函数），$dL_{\dot q}/dt-L_q=Q$，$q$ 广义坐标。
- [哈密顿力学](../03-theoretical-mechanics/03-theoretical-mechanics.md#%E7%AC%AC%202%20%E7%AB%A0%20%C2%B7%20%E5%93%88%E5%AF%86%E9%A1%BF%E5%8A%9B%E5%AD%A6%EF%BC%88Hamiltonian%20Mechanics%EF%BC%89) — $p=L_{\dot q}$，$H=p^T\dot q-L$，正则方程 $\dot q=H_p,\dot p=-H_q$。
- [约束力学](../03-theoretical-mechanics/03-theoretical-mechanics.md#%E7%AC%AC%203%20%E7%AB%A0%20%C2%B7%20%E7%BA%A6%E6%9D%9F%E5%8A%9B%E5%AD%A6%EF%BC%88Constraint%20Mechanics%EF%BC%89) — $J=C_q$，$Q_c=J^T\lambda$，$A=JM^{-1}J^T$。$\lambda$ 按位置、速度或力层级具有不同单位，不能直接通用。

### 连续材料与离散计算

- [连续介质力学](../04-continuum-mechanics/04-continuum-mechanics.md#%E7%AC%AC%201%20%E7%AB%A0%20%C2%B7%20%E8%BF%9E%E7%BB%AD%E4%BB%8B%E8%B4%A8%E5%8A%9B%E5%AD%A6%EF%BC%88Continuum%20Mechanics%EF%BC%89) — $F=\partial x/\partial X$（形变梯度），$J=\det F>0$（体积比例），$\rho=\rho_0/J$。此处 $F$ 与力向量、$J$ 与 Jacobian 矩阵有所区别。
- 应力变换 $P=J\sigma F^{-T}$，$P$ 对应参考面积，$\sigma$ 对应当前面积，单位 Pa。
- [弹性力学](../04-continuum-mechanics/04-continuum-mechanics.md#%E7%AC%AC%202%20%E7%AB%A0%20%C2%B7%20%E5%BC%B9%E6%80%A7%E5%8A%9B%E5%AD%A6%EF%BC%88Elasticity%EF%BC%89) — 单元能量 $V_0W(F)$，弹性力为位置负梯度。
- [流体力学](../04-continuum-mechanics/04-continuum-mechanics.md#%E7%AC%AC%203%20%E7%AB%A0%20%C2%B7%20%E6%B5%81%E4%BD%93%E5%8A%9B%E5%AD%A6%EF%BC%88Fluid%20Mechanics%EF%BC%89) — $D/Dt=\partial_t+v\cdot\nabla$，压力投影 $v^{n+1}=v^*-(h/\rho)\nabla p$。
- [时间积分](../05-computational-physics/05-computational-physics.md#%E7%AC%AC%203%20%E7%AB%A0%20%C2%B7%20%E6%95%B0%E5%80%BC%E6%97%B6%E9%97%B4%E7%A7%AF%E5%88%86%EF%BC%88Numerical%20Time%20Integration%EF%BC%89) — $h$ 为物理时间步，Euler、Verlet 等使用不同时间采样。
- [约束求解器](../05-computational-physics/05-computational-physics.md#%E7%AC%AC%206%20%E7%AB%A0%20%C2%B7%20%E7%BA%A6%E6%9D%9F%E6%B1%82%E8%A7%A3%E5%99%A8%EF%BC%88Constraint%20Solvers%EF%BC%89) — XPBD $\tilde\alpha=\alpha/h^2$，位置级更新见主章推导。
- [数值线性系统](../05-computational-physics/05-computational-physics.md#%E7%AC%AC%202%20%E7%AB%A0%20%C2%B7%20%E6%95%B0%E5%80%BC%E7%BA%BF%E6%80%A7%E7%B3%BB%E7%BB%9F%E4%B8%8E%E8%BF%AD%E4%BB%A3%E6%B1%82%E8%A7%A3%EF%BC%88Numerical%20Linear%20Solvers%EF%BC%89) — $r=b-Ax$，残差与状态误差通过 $A^{-1}$ 关联。
- [MPM](../06-simulation-algorithms/06-simulation-algorithms.md#%E7%AC%AC%206%20%E7%AB%A0%20%C2%B7%20%E7%89%A9%E8%B4%A8%E7%82%B9%E6%B3%95%E4%B8%8E%E6%B7%B7%E5%90%88%E6%A8%A1%E6%8B%9F%EF%BC%88Material%20Point%20Method%EF%BC%89) — $w_{ip}=N_i(x_p)$，$m_i=\sum_pm_pw_{ip}$。权重分片单位性是质量守恒的重要条件。

### 查找规范

需要复用一个式子时，先确定存储的坐标、单位和时间层，再查主章的定义和成立条件。新增公式应首先纳入所属主章，索引只记录名称、规范形式及定位。

## 专题 2 · 重要公式推导

### 从运动约束到有效质量

依次阅读 [微积分](../01-mathematics/01-mathematics.md#%E7%AC%AC%204%20%E7%AB%A0%20%C2%B7%20%E5%BE%AE%E7%A7%AF%E5%88%86%EF%BC%88Calculus%EF%BC%89)、[拉格朗日力学](../03-theoretical-mechanics/03-theoretical-mechanics.md#%E7%AC%AC%201%20%E7%AB%A0%20%C2%B7%20%E6%8B%89%E6%A0%BC%E6%9C%97%E6%97%A5%E5%8A%9B%E5%AD%A6%EF%BC%88Lagrangian%20Mechanics%EF%BC%89)、[约束力学](../03-theoretical-mechanics/03-theoretical-mechanics.md#%E7%AC%AC%203%20%E7%AB%A0%20%C2%B7%20%E7%BA%A6%E6%9D%9F%E5%8A%9B%E5%AD%A6%EF%BC%88Constraint%20Mechanics%EF%BC%89)。对于 $C(q)=0$，虚位移满足 $\delta C=J\delta q$。约束空间乘子做功 $\lambda^TJ\delta q$，因此自由度力为 $J^T\lambda$。取 $a=M^{-1}(f+J^T\lambda)$ 后，在加速度条件 $Ja+\dot Jv=0$ 中自然得到 $JM^{-1}J^T$。若只需要一步的速度约束，则右端替换为负自由速度残差。

零有效质量表示该约束无法通过可动自由度改变。比如两个固定粒子之间的距离没有可修正自由度，不能对除数简单加 epsilon 后假装满足约束。

### 从能量到离散动力学

阅读 [功与能量](../02-classical-physics/02-classical-physics.md#%E7%AC%AC%204%20%E7%AB%A0%20%C2%B7%20%E5%8A%9F%E3%80%81%E8%83%BD%E9%87%8F%E4%B8%8E%E5%AE%88%E6%81%92%E5%AE%9A%E5%BE%8B%EF%BC%88Energy%20%26%20Conservation%EF%BC%89)、[数值时间积分](../05-computational-physics/05-computational-physics.md#%E7%AC%AC%203%20%E7%AB%A0%20%C2%B7%20%E6%95%B0%E5%80%BC%E6%97%B6%E9%97%B4%E7%A7%AF%E5%88%86%EF%BC%88Numerical%20Time%20Integration%EF%BC%89)、[约束求解器](../05-computational-physics/05-computational-physics.md#%E7%AC%AC%206%20%E7%AB%A0%20%C2%B7%20%E7%BA%A6%E6%9D%9F%E6%B1%82%E8%A7%A3%E5%99%A8%EF%BC%88Constraint%20Solvers%EF%BC%89)。隐式 Euler 对保守力有 $x^{n+1}=y-h^2M^{-1}\nabla U(x^{n+1})$，其中 $y=x^n+hv^n+h^2M^{-1}f_{\rm ext}$。重排得目标梯度 $M(x-y)/h^2+\nabla U(x)=0$，连接 Newton、VBD 及弹性约束更新。单弹簧的最优解可以直接计算，作为各种算法的解析基准。

### 从形变梯度到节点力

阅读 [连续介质](../04-continuum-mechanics/04-continuum-mechanics.md#%E7%AC%AC%201%20%E7%AB%A0%20%C2%B7%20%E8%BF%9E%E7%BB%AD%E4%BB%8B%E8%B4%A8%E5%8A%9B%E5%AD%A6%EF%BC%88Continuum%20Mechanics%EF%BC%89)、[有限元](../04-continuum-mechanics/04-continuum-mechanics.md#%E7%AC%AC%202%20%E7%AB%A0%20%C2%B7%20%E5%BC%B9%E6%80%A7%E5%8A%9B%E5%AD%A6%EF%BC%88Elasticity%EF%BC%89)。储能密度为 $W(F)$，虚变形给 $\delta W=P:\delta F$。对于形函数 $x(X)=\sum_iN_i(X)x_i$，$F=\sum_i x_i(\nabla_XN_i)^T$，故 $\delta F=\sum_i\delta x_i(\nabla_XN_i)^T$。得到参考体积积分形式 $f_i=-\int P\nabla_XN_i\,dV_0$。若 $\sum_i N_i=1$，则 $\sum_i\nabla N_i=0$，因此内部节点力之和为零，这为 FEM/MPM 实现提供独立的动量核对。

### 从不可压缩条件到压力

阅读 [流体力学](../04-continuum-mechanics/04-continuum-mechanics.md#%E7%AC%AC%203%20%E7%AB%A0%20%C2%B7%20%E6%B5%81%E4%BD%93%E5%8A%9B%E5%AD%A6%EF%BC%88Fluid%20Mechanics%EF%BC%89)、[流体模拟](../06-simulation-algorithms/06-simulation-algorithms.md#%E7%AC%AC%205%20%E7%AB%A0%20%C2%B7%20%E6%B5%81%E4%BD%93%E6%A8%A1%E6%8B%9F%EF%BC%88Fluid%20Simulation%EF%BC%89)。将压力看作散度为零的条件的乘子，速度修正取 $v^*-(h/\rho)Gp$。应用离散散度 $D$ 得 $DGp=(\rho/h)Dv^*$。如果闭域边界使常数势不产生梯度，需要去除压力零空间。算例使用两个相邻单元，外边界速度为零，内部共享面速度 2 m/s，取 h=0.1 s、密度 1 kg/m³、格距 1 m。选右侧压力 0 后左侧压力 -20 Pa 可将共享面修正为零，两个单元散度同时归零。

## 专题 3 · 物理模型与材料

### 材料参数的单位与标定

弹簧的 $k$ 单位 N/m，线性阻尼 $c$ 单位 N·s/m，长度柔度 $1/k$ 单位 m/N。材料杨氏模量、剪切模量和体积模量单位 Pa（能量密度），必须通过单元尺寸、面积、厚度和离散方式转为结构刚度。取一根杆长 2 m、面积 0.01 m²、$E=1$ MPa，其轴向刚度为 5000 N/m；若把杆均分两段，每段刚度 10000 N/m，串联后仍为 5000 N/m。若直接保持每段 5000 N/m，总体柔度会翻倍。

### 弹性、塑性与黏性

- 线弹性依赖当前应变，卸载回原形；用小应变线性范围内应力斜率拟合 E。
- 有限变形超弹性用客观储能，检验刚体旋转时能量不变；用拉伸、压缩、剪切分别标定。
- 塑性需要保存历史（塑性应变或 $F_p$），加载到屈服后不可逆，卸载残余是关键指标。
- 黏弹性由时间依赖状态或弹性与黏性耦合来表示；阶跃应变后的应力松弛与恒应力蠕变可区分模型。
- 摩擦依赖法向压力与相对滑移，斜面临界角关系在简单库仑静摩擦条件下为 $\tan\theta_c=\mu_s$。

### 验证

固定几何与质量，用拉伸—卸载、自由振动、静态重力和滑动四种试验分别验证。每个试验保存输入参数的单位、步长、网格分辨率、目标量和误差。接触材料的恢复系数与内部弹性模量是不同层次的参数。

理论来源：[弹性动力学](../02-classical-physics/02-classical-physics.md#%E7%AC%AC%206%20%E7%AB%A0%20%C2%B7%20%E6%8C%AF%E5%8A%A8%E4%B8%8E%E5%BC%B9%E6%80%A7%E5%8A%A8%E5%8A%9B%E5%AD%A6%EF%BC%88Vibration%20%26%20Oscillation%EF%BC%89)、[本构模型](../04-continuum-mechanics/04-continuum-mechanics.md#%E7%AC%AC%201%20%E7%AB%A0%20%C2%B7%20%E8%BF%9E%E7%BB%AD%E4%BB%8B%E8%B4%A8%E5%8A%9B%E5%AD%A6%EF%BC%88Continuum%20Mechanics%EF%BC%89)、[塑性材料](../04-continuum-mechanics/04-continuum-mechanics.md#%E7%AC%AC%204%20%E7%AB%A0%20%C2%B7%20%E9%A2%97%E7%B2%92%E4%BB%8B%E8%B4%A8%E4%B8%8E%E5%A1%91%E6%80%A7%E6%9D%90%E6%96%99%EF%BC%88Granular%20%26%20Plastic%20Materials%EF%BC%89)、[布料](../06-simulation-algorithms/06-simulation-algorithms.md#%E7%AC%AC%202%20%E7%AB%A0%20%C2%B7%20%E5%B8%83%E6%96%99%E6%A8%A1%E6%8B%9F%EF%BC%88Cloth%20Simulation%EF%BC%89)、[软体](../06-simulation-algorithms/06-simulation-algorithms.md#%E7%AC%AC%204%20%E7%AB%A0%20%C2%B7%20%E8%BD%AF%E4%BD%93%E6%A8%A1%E6%8B%9F%EF%BC%88Soft%20Body%20Simulation%EF%BC%89)。

## 专题 4 · 算法比较与求解器

### 同一物理问题下的比较

考虑一个固定锚点、质量 1 kg、刚度 100 N/m 的一维弹簧。取 h=0.1 s、预测伸长 0.2 m，忽略其他约束。隐式目标为 $E(x)=50(x-0.2)^2+50 x^2$，精确极小为 $x=0.1$ m。

- 硬 PBD 投影至零伸长；这是不可伸长约束的解，和有限刚度目标不同。
- XPBD 使用 $\alpha=0.01$ m/N，一步得到伸长 0.1 m、乘子 -0.1 kg·m，与隐式解一致。
- VBD 的单标量 Hessian 为 200 N/m，Newton 型块更新一步达到同一极小。
- AVBD 的硬约束需要明确目标、罚参数与对偶迭代；不能仅由上述弹性单约束结果推出接触性能。

### 线性系统与物理离散

PGS 适合约束投影，可处理区间和单边条件；Jacobi 便于并行；Newton 适合非线性残差但需要可靠的局部模型；CG 适用于 SPD 线性子问题。FEM/MPM/SPH 属于空间离散或物理表示，其内部仍可能使用上述不同求解器。选择算法时分别指定模型与求解方法。

### 公平对照条件

固定对象网格、密度、本构、时间步、初始状态、边界、接触规则和仿真时长；记录最大约束残差、位移误差、能量、穿透、迭代数、总耗时、构建和同步成本。CPU 与 GPU 先对同一最小场景核对输出，再测试规模化。当前单弹簧数值已独立验证，尚无统一多体或 GPU 性能实测。

参见 [约束求解器](../05-computational-physics/05-computational-physics.md#%E7%AC%AC%206%20%E7%AB%A0%20%C2%B7%20%E7%BA%A6%E6%9D%9F%E6%B1%82%E8%A7%A3%E5%99%A8%EF%BC%88Constraint%20Solvers%EF%BC%89)、[线性求解器](../05-computational-physics/05-computational-physics.md#%E7%AC%AC%202%20%E7%AB%A0%20%C2%B7%20%E6%95%B0%E5%80%BC%E7%BA%BF%E6%80%A7%E7%B3%BB%E7%BB%9F%E4%B8%8E%E8%BF%AD%E4%BB%A3%E6%B1%82%E8%A7%A3%EF%BC%88Numerical%20Linear%20Solvers%EF%BC%89)、[MPM](../06-simulation-algorithms/06-simulation-algorithms.md#%E7%AC%AC%206%20%E7%AB%A0%20%C2%B7%20%E7%89%A9%E8%B4%A8%E7%82%B9%E6%B3%95%E4%B8%8E%E6%B7%B7%E5%90%88%E6%A8%A1%E6%8B%9F%EF%BC%88Material%20Point%20Method%EF%BC%89)。

## 专题 5 · 数值稳定性与验证

### 数值实验 1：有限差分

函数 $f(x)=x^3$ 在 $x=1$ 的真实导数是 3。中心差分步长 0.1、0.05、0.025 的实际绝对误差分别 0.01000000、0.00250000、0.00062500。减半步长使误差降低为四分之一，符合二阶截断误差。

### 数值实验 2：无阻尼振子

初值 $x=1,v=0,m=k=1$，真实 $x(1)=\cos(1)$，初始能量 0.5 J。以下数值由 Python binary64 执行固定时长得到。

- h=0.1，显式、辛、隐式 Euler 的终态位置绝对误差分别 0.03048814、0.04248857、0.02357316，终态能量 0.55231106、0.47902336、0.45264348 J。
- h=0.0125，对应位置误差 0.00343130、0.00526480、0.00332255，终态能量 0.50628873、0.49718607、0.49378938 J。

长时能量性质与短时位置误差不必一致。上述实验只覆盖线性振子的一秒演化。

可复算的程序：

~~~python
import math
for n in (10, 20, 40, 80):
    h = 1 / n
    xe, ve = 1., 0.
    xs, vs = 1., 0.
    xi, vi = 1., 0.
    for _ in range(n):
        xe, ve = xe + h * ve, ve - h * xe
        vs -= h * xs
        xs += h * vs
        xi, vi = (xi + h * vi) / (1 + h*h), (vi - h * xi) / (1 + h*h)
    for x, v in ((xe, ve), (xs, vs), (xi, vi)):
        print(n, abs(x - math.cos(1)), 0.5 * (x*x + v*v))
~~~

### 数值实验 3：有限柔度约束

固定锚点的 XPBD 解析核对：质量 2 kg、刚度 200 N/m、预测伸长 0.2 m。h=0.1 s 时预测修正后 0.1 m，h=0.05 s 时 0.16 m，柔度残差两者均为 0（以双精度计算输出）。物理时间步改变导致单步物理位移不同，是离散动力模型结果。

### 失败例与观察量

显式扩散 CFL 违反、弹簧步长越过稳定域、碰撞法线退化、矩阵秩亏及过度接触缓存需分别构造最小失败测试。误差曲线应固定物理时间并同时观察状态范数和能量。所列三个简单实验已运行；高级算法、GPU 及复杂多体尚须单独实验。

## 专题 6 · GPU 数学与工程模式

### 稀疏邻接的构造

假设三个节点的邻接数为 2、0、3。exclusive scan 得偏移 0、2、2，总容量 5。每个节点负责写自己的范围，零邻接节点不写。表示为 CSR 时可附最后边界 5，从而每个 i 的范围为 $[offset_i,offset_{i+1})$。

~~~python
counts = [2, 0, 3]
offsets = [0]
for count in counts:
    offsets.append(offsets[-1] + count)
assert offsets == [0, 2, 2, 5]
~~~

GPU 实现可分为计数、扫描、填充三个 dispatch，前一阶段写入完整后才可消费。

### 共享写与图染色

两约束共享同一节点时直接更新位置会竞争；Jacobi 先计算独立贡献并 gather，图染色则保证同色内无共享可写节点、颜色间顺序推进。前者易并行但需处理贡献汇总，后者提高 GS 传播能力但可能增加颜色数和同步开销。

### 数据与资源生命周期

优先确定粒子 ID、活跃索引、邻接索引的含义，再选择 SoA 或 AoS。异步读回携带序列号和资源生命周期标识；多帧在途时不能复用仍被 GPU 访问的内存。检查空场景、满容量、超容量、动态删除和重新建图。

### 验证

上面的 scan 用可执行 CPU 参考；GPU 对照应获取每阶段的计数、偏移、填充数据、候选集合以及求解残差，验证容量和同步。本文未测量实际 GPU 性能，具体 CUDA/HLSL/RDG 实现见 [GPU 数学](../05-computational-physics/05-computational-physics.md#%E7%AC%AC%207%20%E7%AB%A0%20%C2%B7%20%E8%AE%A1%E7%AE%97%E7%89%A9%E7%90%86%E4%B8%AD%E7%9A%84%20GPU%20%E6%95%B0%E5%AD%A6%E5%9F%BA%E7%A1%80)、[CPU 与 GPU 架构](../07-engine-engineering/07-engine-engineering.md#%E7%AC%AC%202%20%E7%AB%A0%20%C2%B7%20CPU%20%E4%B8%8E%20GPU%20%E7%89%A9%E7%90%86%E8%AE%A1%E7%AE%97%E6%9E%B6%E6%9E%84)。

## 专题 7 · 论文研究

### PBD 与 XPBD

Müller、Heidelberger、Hennix、Ratcliff 在 2006 workshop 论文中提出以位置修正求解几何约束；可从等质量距离约束推导其质量加权投影。Macklin、Müller、Chentanez 的 2016 XPBD 引入柔度和累计乘子，把隐式弹性能量与约束力估计结合。阅读时重点对比硬约束极限、初始乘子、步长缩放及迭代误差。

- [Position Based Dynamics](https://doi.org/10.2312/PE/vriphys/vriphys06/071-080)
- [XPBD: Position-Based Simulation of Compliant Constrained Dynamics](https://doi.org/10.1145/2994258.2994272)

### VBD、AVBD

VBD 将隐式能量沿顶点块迭代，读者应核对块梯度、局部 Hessian、正定性处理、颜色及能量下降性质。AVBD 的研究重点是局部增广更新与硬约束的原对偶状态，核对各变量的单位及收敛判据。

- [Vertex Block Descent](https://arxiv.org/abs/2403.06321)
- [Augmented Vertex Block Descent](https://graphics.cs.utah.edu/research/projects/avbd/)

### FEM、MPM、粒子流体

FEM 的核心是连续模型、弱形式、插值和数值积分；MPM 使用材料点保存历史和背景网格交换力及动量。SPH 使用核插值估计场及导数，PBF 将密度约束引入位置求解。比较时区分压缩性、材料与离散近似。

- [Physics-Based Simulation](https://phys-sim-book.github.io/)
- [The Material Point Method for Simulating Continuum Materials (SIGGRAPH 2016 Course Notes)](https://www.cs.ucr.edu/~craigs/papers/2016-mpm-course/mpmcourse.pdf)
- [Position Based Fluids (SIGGRAPH 2013)](https://blog.mmacklin.com/project/pbf/)

### 阅读记录方式

每篇论文登记作者、年份、版本、目标模型、假设、方程、适用条件、算法循环和实验设置。手推一个最小情形并通过可复算数例核对；作者报告和本仓库独立实测分开保存。此处已建立原始来源与主章的阅读关系，具体整篇论文实验复现仍需各自的证据档案。

主章：[弹性力学](../04-continuum-mechanics/04-continuum-mechanics.md#%E7%AC%AC%202%20%E7%AB%A0%20%C2%B7%20%E5%BC%B9%E6%80%A7%E5%8A%9B%E5%AD%A6%EF%BC%88Elasticity%EF%BC%89)、[约束求解器](../05-computational-physics/05-computational-physics.md#%E7%AC%AC%206%20%E7%AB%A0%20%C2%B7%20%E7%BA%A6%E6%9D%9F%E6%B1%82%E8%A7%A3%E5%99%A8%EF%BC%88Constraint%20Solvers%EF%BC%89)、[流体模拟](../06-simulation-algorithms/06-simulation-algorithms.md#%E7%AC%AC%205%20%E7%AB%A0%20%C2%B7%20%E6%B5%81%E4%BD%93%E6%A8%A1%E6%8B%9F%EF%BC%88Fluid%20Simulation%EF%BC%89)、[MPM](../06-simulation-algorithms/06-simulation-algorithms.md#%E7%AC%AC%206%20%E7%AB%A0%20%C2%B7%20%E7%89%A9%E8%B4%A8%E7%82%B9%E6%B3%95%E4%B8%8E%E6%B7%B7%E5%90%88%E6%A8%A1%E6%8B%9F%EF%BC%88Material%20Point%20Method%EF%BC%89)。

## 专题 8 · 工程实践与源码阅读

### 当前源码快照

本次静态读取使用本地 UnrealEngine_Source，Engine/Build/Build.version 表明 5.9.0，Git HEAD 为 81b79905be1bf6b976f0a302330394a8a3558af0。以下行号对应实际工作目录读取，未检查所有工作树差异；这不是运行结果。

#### Chaos 刚体

- Engine/Source/Runtime/Engine/Private/PhysicsEngine/Experimental/PhysScene_Chaos.cpp 第 720、728 行调用 Solver->RegisterObject；第 2347 行 OnStartFrame；第 2527 行 OnSyncBodies 接收 solver 结果。
- Engine/Source/Runtime/Experimental/Chaos/Private/Chaos/PBDRigidsEvolutionGBF.cpp 第 532 行 AdvanceOneTimeStepImpl；第 584 行 Integrate；607 行 UpdateConstraintPositionBasedState；641/653 行 RunBroadPhase / RunNarrowPhase；688 行 ApplyCCD，700/705 行 CreateConstraintGraph / CreateIslands。这说明该实现确实组织了积分、碰撞及岛构建的顺序，后续求解路径需进一步按配置追踪。

#### Chaos Cloth

- Engine/Plugins/ChaosCloth/Source/ChaosCloth/Private/ChaosCloth/ChaosClothingSimulation.cpp 第346行 CreateActor，417行调用 Solver->AddCloth。第581行 Simulate_AnyThread，642行 Solver->Update(SmoothedDeltaTime)，651行另有缓存更新。
- 同目录 ChaosClothingSimulationSolver.cpp 第2117行 FClothingSimulationSolver::Update 是进一步追踪时间与约束更新的入口。

上述文件只覆盖该 Cloth 路线，Chaos Cloth Asset/Dataflow 与 Cook、其他运行时入口应分别核对。

#### 自研 GPUPhysicsLab

本地 GASP57/Plugins/GPUPhysicsLab/Source/GPUPhysicsLab/Private/World/GPUPhysicsLabWorldSubsystem.cpp，文件 SHA256 为 94938B92E342533FC28E6878B9EC55B0C223099424DB16B70ADF5DE5ADCC279B。第78行 Tick 在游戏线程，85行 Faulted 状态仅 Poll，88行正常 Advance；180/182行请求及获取关节读回。这些接口展示了世界子系统与模拟生命周期的边界，具体 Chaos 动态刚体反冲量与 AVBD 接触互操作的执行路径仍需查证。

### 验证路线

从新增物体、施加单次冲量、接触平面到删除物体，记录模拟步序号和状态回写；从布料资产进入创建、求解、结果映射，再检查动画边界。如果使用 GPU，应核对资源创建、步骤提交、fence 和结果消费。以上为静态源码证据，本次没有编译、PIE 或 GPU 对照结果。主章：[Unreal Engine 物理专题](../07-engine-engineering/07-engine-engineering.md#%E7%AC%AC%204%20%E7%AB%A0%20%C2%B7%20Unreal%20Engine%20%E7%89%A9%E7%90%86%E5%BC%95%E6%93%8E%E4%B8%93%E9%A2%98)。
