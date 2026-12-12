---
title: 第 5 卷 · 计算物理
volume: 05-computational-physics
volumeName: 计算物理
volumeOrder: 5
chapterCount: 7
lectureCount: 31
excerpt: 将连续模型变成离散未知量、可计算的方程和有数值证据的算法。
date: '2026-12-02'
documentStatus: self-review
reviewStatus: review
draft: true
---
## 第 1 章 · 物理系统离散化（Discretization）

**必要前置** 05 微分方程、07 数值分析

**建设重点** 核心桥梁

把连续自由度表示成有限状态、粒子、网格和单元。

### 1.1 离散化基础

连续系统由无限多个空间点或连续时间函数描述，计算机只能保存有限状态。空间离散将场用节点、粒子、网格或单元的有限系数表示，时间离散将演化映射为 $z_n\mapsto z_{n+1}$。自由度是独立未知量，约束则限制其可取值。三维 N 个点的位置自由度有 3N 个，固定的点应消去或设置零逆质量。例如长度 1 m 的杆用 10 个线段离散，节点数 11，边长 0.1 m；若两端固定，内部位置未知量为 9 个（假定每点一维运动）。需明确离散状态、连接和边界的独立职责。

### 1.2 物理系统的离散表示

质点系统储存位置、速度和质量，刚体系统增加姿态、惯量及形状，粒子系统可能携带密度、材料历史和邻域。网格系统用格点、边或单元采样场；粒子-网格混合系统把材料状态随粒子输运、在网格计算空间作用。约束映射 $C:\mathbb R^n\to\mathbb R^m$ 决定每条约束读取哪些自由度。数据布局 AoS 将一个对象的全部字段相邻存放，SoA 将同字段存成连续数组，后者便于 SIMD 或线程合并访问。例：两粒子距离约束只访问位置数组中两个索引，梯度写回同一索引对应的力或修正缓冲，不能用几何邻接索引直接访问不同粒子 ID 的旧数组。

### 1.3 离散化方法

有限差分 FDM 用相邻采样近似微分，例如 $u_{xx}(x_i)\approx(u_{i-1}-2u_i+u_{i+1})/\Delta x^2$；FEM 通过弱形式与形函数保证单元连接；有限体积 FVM 在每个控制体积分守恒律，相邻通量相消；粒子法（如 SPH）用核函数近似积分和导数，无网格方法通过邻域关系构造近似。Lagrangian 离散跟随材料，Eulerian 离散固定空间，Hybrid 如 MPM 组合两者。

对一维热方程，均匀网格 FDM 得 $\dot u_i=\kappa(u_{i-1}-2u_i+u_{i+1})/\Delta x^2$；以单元平均值构造 FVM 时，相邻界面通量为 $-\kappa(u_{i+1}-u_i)/\Delta x$，差分通量得到相同内部模板。非均匀网格则需按体积和距离重新定义。

### 1.4 离散化的影响

减小空间间隔可捕捉更短的波长和细节，但高频模态可能要求更小时间步。时间分辨率决定事件与动态误差；空间误差、时间误差和迭代误差必须分别统计。数值耗散衰减波幅，数值色散改变波速。网格依赖性可能来自材料软化、错误的质量/刚度缩放或离散不一致。对一维二阶中心差分热方程配显式 Euler，稳定性要求 $\kappa h/\Delta x^2\le1/2$。若 $\Delta x$ 减半，稳定 h 上限随之缩为四分之一。应在固定物理长度、时间和材料参数下做空间、时间收敛，不仅比较视觉效果。

#### 章末计算与自我测试

**问题。** 热扩散 $\kappa=0.01$ m²/s，$\Delta x=0.1$ m，显式中心差分时间步最大值？

**答案。** $\Delta x^2/(2\kappa)=0.5$ s；若网格间隔减为 0.05 m，上限 0.125 s。

#### 参考资料

- [Strang, Computational Science and Engineering](https://math.mit.edu/~gs/cse/)
- [Physics-Based Simulation](https://phys-sim-book.github.io/)
- [Ericson, Real-Time Collision Detection](https://realtimecollisiondetection.net/)

## 第 2 章 · 数值线性系统与迭代求解（Numerical Linear Solvers）

**必要前置** 03 线性代数、06 数学优化、07 数值分析、21 物理系统离散化

**建设重点** 核心桥梁

根据矩阵结构选择直接/迭代求解方法并测量收敛。

### 2.1 线性系统

线性系统 $Ax=b$ 的结构决定可用求解器。稠密矩阵需要近 $n^2$ 元素；稀疏矩阵只存非零值，例如 CSR 的行偏移、列索引和值。对称表示 $A^T=A$，SPD 还要求 $x^TAx>0$；KKT 矩阵常对称不定，不能直接用普通 CG。条件数 $\kappa=\|A\|\|A^{-1}\|$ 决定残差到解误差的可能放大程度。刚体零模态、重复约束、无固定压力零空间都可能使矩阵奇异。例：一维自由-自由杆刚度矩阵为 $\begin{pmatrix}1&-1\\-1&1\end{pmatrix}$（省略比例），乘 $(1,1)$ 为零；固定一个节点后得到正定标量系统。

### 2.2 直接求解器

高斯消元通过消去主元下方分量构成上三角矩阵，带主元置换的 LU 可重复处理多右端 $PA=LU$。Cholesky 用正定对称性将其写为 $LL^T$；若主元非正需识别非 SPD 或数值问题。QR 正交分解更适合最小二乘。稀疏直接求解需要排序降低消元填充，计算耗费取决于图结构。例：$A=\begin{pmatrix}4&2\\2&3\end{pmatrix}$，Cholesky 为 $L=\begin{pmatrix}2&0\\1&\sqrt2\end{pmatrix}$。对 $b=(6,5)$，先解 $Ly=b$ 得 $y=(3,\sqrt2)$，再解 $L^Tx=y$ 得 $(1,1)$。

### 2.3 迭代求解器

Jacobi 和 Gauss–Seidel 的差别是读取上一轮还是本轮值，SOR 用松弛系数控制增量。CG 在 SPD 系统中从 $r_0=b-Ax_0,p_0=r_0$ 开始，使用
$$
\alpha_k=\frac{r_k^Tr_k}{p_k^TAp_k},\quad x_{k+1}=x_k+\alpha_kp_k,\quad r_{k+1}=r_k-\alpha_kAp_k.
$$
再以 $\beta=(r_{k+1}^Tr_{k+1})/(r_k^Tr_k)$ 更新 $p_{k+1}=r_{k+1}+\beta p_k$。PCG 通过 SPD 预条件器改善谱；多重网格把平滑后低频误差转移到粗网格；GMRES 通过 Krylov 子空间最小化残差，适合一般非对称系统。例：$A=\operatorname{diag}(2,4)$、$b=(2,4)$，$x_0=0$，首步 $\alpha=20/72=5/18$，两步精确算术即可解出 $(1,1)$。


#### 对小系统观察迭代传播

令 $A=\begin{pmatrix}4&1\\1&3\end{pmatrix},b=(1,2)^T$，初值 $x^0=(0,0)$。Jacobi 首轮同时得 $(1/4,2/3)$；第二轮为 $((1-2/3)/4,(2-1/4)/3)=(1/12,7/12)$。GS 首轮先得 $x_1=1/4$ 再用它更新 $x_2=(2-1/4)/3=7/12$，第二轮再传播新值。精确解 $(1/11,7/11)$。两者在这个 SPD 且严格对角占优系统都收敛，但一轮结果不同。对严格对角占优不是所有矩阵都收敛的推论；应检查具体谱或适用的充分条件。

CG 的方向满足 $p_i^TAp_j=0$（精确算术下），每次在已构造方向子空间中最小化二次目标 $\frac12x^TAx-b^Tx$。对预条件 CG，使用 $Mz=r$ 近似逆的作用，分子替换为 $r^Tz$；预条件器必须与 SPD 要求相容。

### 2.4 求解器工程指标

残差 $r=b-Ax$ 度量方程满足程度；相对残差可用 $\|r\|/(\|b\|+\epsilon)$，小残差不必然意味着小状态误差。停止条件应结合绝对/相对阈值、迭代预算、非有限值和停滞判断。预条件器的构建及每次应用也计入成本；内存、并行效率、同步及通信决定总时间。对固定 SPD 例子，应对比初残差、每轮残差、最终误差和实际耗时，而非只报告迭代次数。GPU 上 CG 每轮需全局 dot reduction，减少迭代数可能仍受同步延迟支配。

#### 章末计算与自我测试

**问题。** $A=\operatorname{diag}(1,100)$，已知解 $x=(1,1)$，近似 $\tilde x=(0.9,1)$，比较残差及误差。

**答案。** $b=(1,100),r=(0.1,0)$，绝对误差 0.1；相对残差约 0.001，条件数 100。

#### 参考资料

- [Strang, Computational Science and Engineering](https://math.mit.edu/~gs/cse/)
- [Physics-Based Simulation](https://phys-sim-book.github.io/)
- [Ericson, Real-Time Collision Detection](https://realtimecollisiondetection.net/)

## 第 3 章 · 数值时间积分（Numerical Time Integration）

**必要前置** 05 微分方程、07 数值分析、13 振动与弹性动力学、15 哈密顿力学、21 物理系统离散化

**建设重点** 首批重点

系统推导显式、隐式、Verlet、Runge–Kutta 等时间推进。

### 3.1 积分基础

对初值问题 $\dot y=f(t,y)$，精确增量是积分 $\int_t^{t+h}f(s,y(s))ds$。积分器用有限次函数评价近似该积分。显式方法直接从已知值计算新状态，隐式方法包含未知新状态需解方程；单步法使用当前状态，多步法还使用历史状态和导数。对 $y'=2t,y(0)=0$，区间 0 到 1 的准确增量 1，显式 Euler 用起点导数得到 0，梯形平均两端导数得到 1。误差来自选取的积分近似，而不是浮点误差本身。

### 3.2 常见积分器

常见积分器用 $h$ 为步长。显式 Euler $y_{n+1}=y_n+hf_n$；隐式 Euler $y_{n+1}=y_n+hf(t_{n+1},y_{n+1})$。对机械系统半隐式（辛）Euler 先更新 $v_{n+1}=v_n+ha_n$ 再用新速度更新 $x$。显式中点 RK2 令 $k_1=f(t,y),k_2=f(t+h/2,y+hk_1/2)$，更新 $y+hk_2$。经典 RK4 依次使用起点、中点两次和终点斜率加权 $(k_1+2k_2+2k_3+k_4)h/6$。

位置 Verlet 对 $\ddot x=a(x)$ 得 $x_{n+1}=2x_n-x_{n-1}+h^2a_n$；Velocity Verlet 先算半步速度，再位置、新加速度及后半步速度。Leapfrog 交错存储整数位置与半整数速度。隐式中点使用中点状态 $f(t+h/2,(y_n+y_{n+1})/2)$。对 $y'=-2y,y=1,h=0.1$，显式 Euler 得 0.8，隐式得 $5/6$，显式中点得 0.82，准确值约 0.8187。


#### RK4 的完整更新

令 $k_1=f(t_n,y_n)$，$k_2=f(t_n+h/2,y_n+hk_1/2)$，$k_3=f(t_n+h/2,y_n+hk_2/2)$，$k_4=f(t_n+h,y_n+hk_3)$。令
$$
y_{n+1}=y_n+\frac h6(k_1+2k_2+2k_3+k_4).
$$
四个斜率都是状态导数，外层乘 h 得状态增量。对 $y'=-2y,y=1,h=0.1$，$k_1=-2,k_2=-1.8,k_3=-1.82,k_4=-1.636$，更新为约 0.81873333，真实值约 0.81873075。对于非光滑接触，四阶光滑假设不成立，不能仅从 RK4 名称判断仿真误差。

Velocity Verlet 的显式步骤是 $v_{n+1/2}=v_n+ha_n/2$，$x_{n+1}=x_n+hv_{n+1/2}$，根据新位置计算 $a_{n+1}$，$v_{n+1}=v_{n+1/2}+ha_{n+1}/2$。当加速度依赖速度时需额外处理，不能直接使用保守力情形的精度与辛性结论。

### 3.3 积分器的数学性质

局部截断误差是假定输入精确时一步的误差，全局误差是固定时间的累积。稳定且足够光滑时，Euler 一阶、RK2 与 Verlet 二阶、经典 RK4 四阶。对测试式 $y'=\lambda y$，显式与隐式 Euler 的稳定函数分别 $1+z$、$1/(1-z)$，$z=h\lambda$。前者在复平面单位圆对应区域绝对稳定，后者覆盖左半平面并强烈衰减快模态。辛结构是保持相空间二形式，不能与精确能量守恒画等号。振子显式 Euler 每步能量乘 $1+h^2\omega^2$，隐式 Euler 除以该因子；辛 Euler 稳定范围 $h\omega<2$ 时通常表现为有界能量振荡。

### 3.4 物理模拟中的积分器选择

刚体实时积分常使用半隐式更新并在速度级处理接触；布料、绳索及高刚度弹性系统可能使用隐式能量或位置约束；流体会分别处理对流、黏性、压力投影；GPU 大量粒子常选择每步成本低且可并行的更新。选择依据是本构时间尺度、刚性、接触处理、长时能量、精度和计算预算。以 $m=1,k=10^4$ 的振子，$\omega=100$ rad/s，辛 Euler 需 $h<0.02$ s；较大步长用隐式 Euler 虽稳定却可能严重衰减。位置约束的迭代收敛仍需独立检查。

### 3.5 时间步管理

固定步常以 accumulator 累计帧时长，每满 h 执行一步，余量用于显示插值。Variable Timestep 直接使用变化帧时长会改变稳定性和约束表现。Substepping 将一帧拆多个小时间积分，solver iterations 是同子步内重复求解。若一帧 1/30 s、h=1/120 s，要执行 4 子步。高速度碰撞需使用 TOI/CCD 或其他连续检测，缩小子步只能降低漏检风险。应定义积压处理策略、最大子步和统一时间戳，避免渲染时间与物理状态混用。验证同一输入在 30/60/120 Hz 渲染下固定物理步应获得一致的物理时间序列（数值并行顺序导致的差异需单独考察）。

#### 章末计算与自我测试

**问题。** 对 $\dot y=-4y$、$h=0.1$、初值 1，比较显式与隐式 Euler 一步。

**答案。** 显式 0.6，隐式 $1/1.4=5/7\approx0.7143$，精确 $e^{-0.4}\approx0.6703$。

#### 参考资料

- [Strang, Computational Science and Engineering](https://math.mit.edu/~gs/cse/)
- [Physics-Based Simulation](https://phys-sim-book.github.io/)
- [Ericson, Real-Time Collision Detection](https://realtimecollisiondetection.net/)

## 第 4 章 · 计算几何与空间数学（Computational Geometry）

**必要前置** 02 向量与解析几何、03 线性代数

**建设重点** 核心桥梁

掌握几何查询、网格拓扑及距离场，给碰撞与表面重建提供算子。

### 4.1 几何基本体与最近点

点到线段 $a,b$ 的最近点由最小化 $\|a+t(b-a)-p\|^2$ 得 $t=\operatorname{clamp}((p-a)\cdot(b-a)/\|b-a\|^2,0,1)$；零长度直接返回 a。点到三角形可先投影到平面，若重心坐标均非负则投影位于面内，否则求三条边最近点并选最小距离。非凸多边形需要先判定内部、然后比较边，三维还需明确是否共面。例：$a=(0,0),b=(2,0),p=(3,1)$，未截断参数 1.5，最近点为 $(2,0)$，距离 $\sqrt2$。

### 4.2 三角网格、拓扑与重心坐标

三角网格用顶点索引和三角形连接表达几何。边邻接、顶点一环、边界与非流形条件由拓扑决定。法线可由 $(b-a)\times(c-a)$ 归一化，大小一半为面积，退化三角形无可靠法线。重心坐标 $p=\alpha a+\beta b+\gamma c$ 且 $\alpha+\beta+\gamma=1$；设 $u=b-a,v=c-a,w=p-a$，解 Gram 系统 $\begin{pmatrix}u\cdot u&u\cdot v\\u\cdot v&v\cdot v\end{pmatrix}(\beta,\gamma)^T=(u\cdot w,v\cdot w)^T$。例：三角形 $(0,0),(2,0),(0,2)$ 内点 $(0.5,0.5)$ 重心权 $(0.5,0.25,0.25)$，可以用同权插值速度和材质。

### 4.3 距离场、内外判定与空间查询

Signed Distance Field 的值为到边界的最小距离乘内外符号，负内正外的约定常见；光滑且唯一最近点处梯度给法线。闭合一致定向网格可用广义 winding number 或射线交点奇偶性判定内外，边界及退化交点须谨慎处理。Ray casting 解射线与三角形平面及重心范围，网格相交用候选三角对的精确测试。Triangle BVH 按包围盒层级裁剪距离或射线查询。球半径 R 的 SDF 为 $\|x-c\|-R$，在球心不可微；点 $(2,0,0)$ 对原点半径 1 球距离 1、梯度 $(1,0,0)$。

#### 章末计算与自我测试

**问题。** 点 $p=(1,2,3)$ 到平面 $2z=2$ 的有向距离和最近点？

**答案。** 单位法向 $(0,0,1)$，距离 2，最近点 $(1,2,1)$。

#### 参考资料

- [Strang, Computational Science and Engineering](https://math.mit.edu/~gs/cse/)
- [Physics-Based Simulation](https://phys-sim-book.github.io/)
- [Ericson, Real-Time Collision Detection](https://realtimecollisiondetection.net/)

## 第 5 章 · 碰撞检测与接触力学（Collision Detection & Contact）

**必要前置** 02 向量与解析几何、10 牛顿力学、12 刚体力学、16 约束力学、26 计算几何与空间数学

**建设重点** 核心桥梁

从几何候选到窄相和连续查询，再衔接接触生成。

### 5.1 碰撞检测基础

宽相利用 AABB（轴对齐盒）、OBB（有向盒）、包围球或胶囊保守筛除不可能碰撞的对象；凸包适合凸体窄相。宽相只生成候选，窄相计算真实形状距离、交点或流形。碰撞过滤使用物体类别、响应掩码、连杆和传感器规则。两个 AABB 重叠当且仅当每轴区间均有交集；包围体重叠不必形状相交。例：二维圆的包围盒边长 2，中心分别 $(0,0),(1.9,1.9)$ 时盒重叠，但圆心距大于 2，窄相排除。

### 5.2 空间加速结构

BVH 将对象分成层级包围体，动态 AABB 树可更新松弛包围盒和重排。Uniform Grid 与 spatial hashing 将位置映到整数网格，搜索相邻格；必须处理哈希碰撞和大物体跨格。Sweep and Prune 排序区间端点，利用时间相干性维护候选。Octree 将空间递归切八份，KD-Tree 按轴分割；不同尺寸与运动分布决定更新和查询成本。例：格宽 1 m、邻域半径 0.8 m 时检查三维周围最多 27 个格（查询从自身格开始，按边界裁剪）；实际还需距离过滤并去重。

### 5.3 凸体碰撞算法

SAT 对凸多面体查找投影区间分离轴，若存在则不相交；3D 盒常检查面法线和边叉积。Minkowski 差 $A-B=\{a-b\}$，原点属于该集合等价于凸体相交。支撑映射 $s_{A-B}(d)=s_A(d)-s_B(-d)$，GJK 迭代维护最接近原点的单形并选新的搜索方向，既可判断相交也可求分离距离。EPA 从包围原点的凸多面体出发扩展最近面，近似穿透深度和法线。退化单形、共面特征、重复支撑点和容差需明确返回状态。例：半径 1 的两球中心距 3，分离距离 1；中心距 1.5，穿透深度 0.5，法线沿中心连线。

### 5.4 连续碰撞检测

离散碰撞只查询采样时刻，薄物体可能被高速物体穿越。CCD 求连续运动区间内首次接触时间 TOI，swept volume 对轨迹占据范围作保守估计。平移球可解 $\|c_0+vt\|^2=R^2$ 的二次方程选区间最早根；一般凸体 Conservative Advancement 按距离除以相对速度上界推进并反复查询，旋转需计入速度界。例：球半径 0.1 m，距平面中心高度 1 m，速度 -10 m/s，无加速度时 TOI=0.09 s；如果 h=0.2 s，终态可能已经穿过去。必须定义初始重叠及无收敛时的回退处理。

### 5.5 接触求解

接触流形记录接触点、法线、穿透深度、形状特征标识。使用正间隙为分离的约定，速度求解沿法线施加非负冲量，接近速度小于零时恢复系数产生分离速度；持续接触应避免把静态微小接近当弹跳。切向摩擦累计冲量投影到摩擦锥。流形持久化通过特征匹配和几何容差复用接触及 warm start，失效时必须删除。稳定化修复位置漂移，但偏置可能改变速度能量；可比较 split impulse 或位置级修正。例：静态地面接触的 2 kg 质点，预测速度 -0.2 m/s，零恢复法向冲量 0.4 N·s，若 $\mu=0.5$，切向冲量上限 0.2 N·s。

#### 章末计算与自我测试

**问题。** 点物体接触平面，质量 4 kg，向平面法向速度 -3 m/s，恢复系数 0.2，法向冲量？

**答案。** $j=-(1+0.2)(-3)/(1/4)=14.4$ N·s，出射法向速度 0.6 m/s。

#### 参考资料

- [Strang, Computational Science and Engineering](https://math.mit.edu/~gs/cse/)
- [Physics-Based Simulation](https://phys-sim-book.github.io/)
- [Ericson, Real-Time Collision Detection](https://realtimecollisiondetection.net/)

## 第 6 章 · 约束求解器（Constraint Solvers）

**必要前置** 06 数学优化、07 数值分析、16 约束力学、21 物理系统离散化、22 数值时间积分、24 碰撞检测与接触力学、25 数值线性系统与迭代求解

**建设重点** 首批重点

将理论中约束和能量的表达变成 PGS/SI、PBD、XPBD、VBD、AVBD 的数值计算。

### 6.1 约束求解的基本原理

约束求解从自由运动预测状态 $y$，计算约束误差 $C(q)$ 与 Jacobian，寻找使线性化约束满足的小改变量。质量加权投影最小化 $\Delta q^TM\Delta q/2$，条件 $J\Delta q=-C$，构造拉格朗日函数得到 $\Delta q=M^{-1}J^T\lambda$、$(JM^{-1}J^T)\lambda=-C$。速度级将 $C$ 换为约束速度误差。多个约束共享自由度时修正会相互影响，需迭代并监测残差。举例：固定锚点与质量 2 kg 的质点距离误差 0.1 m，单位梯度下逆有效质量 0.5 kg$^{-1}$，位置级乘子 -0.2 kg·m，修正 -0.1 m。

### 6.2 经典约束求解方法

乘子法直接联立约束与动力方程。罚函数法加入 $kC^2/2$，有限刚度允许残余约束误差。线性化的速度级系统可以直接分解或用 Jacobi、Gauss–Seidel；PGS 对每行更新 $\lambda_i\leftarrow\Pi_{[l,u]}(\lambda_i+(b_i-(A\lambda)_i)/A_{ii})$，Sequential Impulse 立即将增量作用于刚体速度。Newton 法对非线性整体残差线性化并反复求解。Jacobi 易并行但需处理同时累积，GS 的相依更新可更快传播。对两行重复约束，局部算法可能得到不同乘子分配，最终速度仍可相同，因乘子本身不唯一。

### 6.3 PBD 系列

PBD（Position Based Dynamics）先根据外力更新速度并预测位置，再迭代位置约束。单标量约束采用
$$
\Delta x_i=-\frac{w_i\nabla_i C}{\sum_jw_j\|\nabla_j C\|^2}C,\qquad w_i=1/m_i.
$$
距离约束 $C=\|x_2-x_1\|-l$；弯曲可取二面角偏差；四面体体积 $C=\det[x_1-x_0,x_2-x_0,x_3-x_0]/6-V_0$；碰撞只在间隙负时投影。完成位置迭代后以 $(x^{n+1}-x^n)/h$ 重建速度，可能还需独立摩擦、恢复和阻尼步骤。等质量两点原距 1.2 m、目标 1 m，各向内修正 0.1 m。PBD 稳健直观，但传统刚度受迭代次数、时间步和离散分辨率影响。

### 6.4 XPBD

XPBD 给约束定义 compliance（柔度）$\alpha$，对长度约束 $\alpha=1/k$。将势能 $C^2/(2\alpha)$ 放入隐式步，设位置级乘子 $\lambda=-h^2C/\alpha$，引入 $\tilde\alpha=\alpha/h^2$，驻定条件相应为 $C+\tilde\alpha\lambda=0$。对位置与累计乘子线性化：
$$
\Delta\lambda=\frac{-C-\tilde\alpha\lambda}{\sum_iw_i\|\nabla_iC\|^2+\tilde\alpha},\qquad
\Delta x_i=w_i\nabla_i C\,\Delta\lambda.
$$
再令 $\lambda\leftarrow\lambda+\Delta\lambda$。长度约束下 $\lambda$ 单位 kg·m，等效力约 $\lambda/h^2$（方向由梯度给出）。固定锚点、质量 1 kg、$h=0.1$ s、$k=100$ N/m、预测伸长 0.2 m 时 $\tilde\alpha=1$ kg$^{-1}$、$\Delta\lambda=-0.1$ kg·m，更新后伸长 0.1 m，满足 $C+\tilde\alpha\lambda=0$。弯曲与体积约束用各自量纲与梯度；单边碰撞须按非负间隙符号投影累计乘子。柔度改善参数的步长/迭代依赖，但有限迭代、非线性、接触和物理模型仍影响实际结果。


#### 两个可动质点的逐式计算

两个质量分别 m1=1 kg、m2=3 kg，静止长度 1 m，本步预测距离 1.2 m，方向从 1 到 2。取 $k=100$ N/m，$h=0.1$ s，$\alpha=0.01$ m/N，$\tilde\alpha=1$ kg$^{-1}$，初始累计乘子为零。逆有效质量 $w=1+1/3=4/3$ kg$^{-1}$，算
$$
\Delta\lambda=-\frac{0.2}{4/3+1}=-\frac3{35}\ \mathrm{kg\,m}.
$$
粒子 1 的梯度为 $-n$，所以沿 n 修正 $3/35$ m；粒子 2 的梯度为 $+n$，沿反向修正 $1/35$ m。新的距离为 $1.2-4/35=38/35$ m，伸长 $3/35$ m，$\lambda=-3/35$ kg·m，柔度残差 $C+\tilde\alpha\lambda=0$。质量加权位移和为 $1(3/35)+3(-1/35)=0$，不会凭空移动系统质心。若约束变为接触，使用法向间隙 $C\ge0$ 时只允许非负累计乘子，并在每次投影后用实际乘子增量更新位置。

#### 解析解与可执行验证

固定锚点、单一线性长度约束时，目标为 $E(x)=m(x-y)^2/(2h^2)+kx^2/2$，其驻点是 $x= (m/h^2)y/(m/h^2+k)$。以下程序可验证 XPBD 对该线性约束的独立数值行为。

~~~python
for mass, stiffness, h in [(1.,100.,0.1),(2.,200.,0.1),(2.,200.,0.05)]:
    predicted = 0.2
    inv_mass = 1 / mass
    alpha_tilde = 1 / (stiffness*h*h)
    multiplier = 0.0
    x = predicted
    for iteration in range(3):
        delta = (-x-alpha_tilde*multiplier)/(inv_mass+alpha_tilde)
        multiplier += delta
        x += inv_mass*delta
        print(iteration, x, multiplier, x+alpha_tilde*multiplier)
    exact = (mass/(h*h))*predicted/(mass/(h*h)+stiffness)
    assert abs(x-exact) < 1e-12
~~~

实际核对首组最终位置 0.1 m、乘子 -0.1 kg·m；第二组最终位置 0.1 m、乘子 -0.2 kg·m；第三组最终位置 0.16 m、乘子 -0.08 kg·m。该特例一轮即可消除柔度残差，因为约束线性且没有其他耦合项，不能推导非线性布料或堆叠一轮即收敛。不同时间步下的单步位置本就应随动力学变化。

### 6.5 VBD

VBD（Vertex Block Descent）以隐式离散能量 $E(x)=\frac1{2h^2}(x-y)^TM(x-y)+\sum_e U_e(x_e)$ 为目标。固定其他顶点，仅对顶点 i 的三维块计算梯度 $g_i$ 与局部 Hessian $H_{ii}$，Newton 型局部更新 $\Delta x_i=-H_{ii}^{-1}g_i$，并按模型采取正定化和线搜索等策略。GS 顺序使后续顶点使用最新邻居位置，独立块可图染色并行。对于单弹簧接固定点，$E=m(x-y)^2/(2h^2)+kx^2/2$，局部 Hessian $m/h^2+k>0$，一次更新获得精确极小。非凸材料、接触切换和局部 Hessian 不定会影响收敛，单次下降不是全局最优证明。

参考原始论文 [Vertex Block Descent](https://arxiv.org/abs/2403.06321)。


#### 分块求解与邻接的关系

对于多个顶点的离散能量，只需累加与当前顶点 i 相连的单元 $\mathcal E_i$ 的梯度和块 Hessian，
$$
g_i=\frac{m_i}{h^2}(x_i-y_i)+\sum_{e\in\mathcal E_i}\nabla_i U_e,\quad
H_{ii}=\frac{m_i}{h^2}I+\sum_{e\in\mathcal E_i}\nabla_i^2U_e.
$$
这些表达式来自对全局能量固定其他自由度求导。对一个连接两顶点的线性弹簧，局部更新要读取另一点的最新状态。若 $m_1=m_2=1$ kg、$h=0.1$ s、$k=100$ N/m，使用一维参考位移坐标且自由预测为 $(0,1)$，能量 $50x_1^2+50(x_2-1)^2+50(x_2-x_1)^2$。从 $(0,1)$ 开始，先更新第一块得 $x_1=0.5$，再更新第二块得 $x_2=0.75$，精确解为 $(1/3,2/3)$。迭代差来自共享能量耦合。若两顶点同时读取旧状态，Jacobi 首轮是 $(0.5,0.5)$。颜色划分必须以共享能量项为依赖边，不能只依赖表面碰撞邻接。

### 6.6 AVBD

AVBD 的正式名称为 Augmented Vertex Block Descent。其思想是将硬约束与弹性材料能量纳入增广的局部块求解框架，使用原变量与对偶状态处理约束。可用一般增广拉格朗日形式理解：对于 $C=0$，$\mathcal L=E+\lambda^TC+\frac12\rho\|C\|^2$。固定对偶变量时，原变量局部更新使用 $g_E+J^T(\lambda+\rho C)$ 及相应曲率；更新对偶变量可减小约束违反。单边约束需要按可行方向处理对偶。此式是增广方法的教学原型，具体 AVBD 的约束状态、罚参数、更新策略应依原论文算法区分。刚体块用平移与局部旋转增量，软体块用节点位移；GPU 可将互不共享能量项的块分组执行并在组间同步。需比较约束残差、能量及迭代预算，不能仅凭 stiffness 参数推断收敛。

原始参考 [Augmented Vertex Block Descent](https://graphics.cs.utah.edu/research/projects/avbd/)。


#### 原论文的增广更新

Giles、Diaz、Yuksel 的 SIGGRAPH 2025 论文第 3 页式 (9)–(12) 对标量硬等式引入当前惩罚刚度 $k_j^{(n)}$ 和力级对偶变量 $\lambda_j^{(n)}$。令 $g_{ij}=\nabla_{x_i}C_j$，该约束贡献的力为 $-(k_j C_j+\lambda_j)g_{ij}$。对于长度约束，$k$ 单位 N/m、$\lambda$ 单位 N，与 XPBD 的位置级乘子单位不同。对应精确 Hessian 为
$$
H_{ij}=k_jg_{ij}g_{ij}^T+(k_jC_j+\lambda_j)\nabla_i^2 C_j.
$$
主变量在各局部块中更新后，硬等式的对偶和惩罚刚度进行更新
$$
\lambda_j^{(n+1)}=\lambda_j^{(n)}+k_j^{(n)}C_j,\qquad
k_j^{(n+1)}=k_j^{(n)}+\beta|C_j|.
$$
初始对偶可为零，$k_j$ 从正的初值开始。惩罚项不必一开始就极大，因为对偶变量逐轮积累反力。论文还对非线性曲率、单边约束、有限刚度及跨帧热启动规定具体修正，不能使用上述硬等式更新替代所有变体。

为说明主对偶关系，考虑 $C=x=0$ 的单点问题，质量 1 kg、h=0.1 s、自由预测 y=0.2 m。取 $k_0=100$ N/m，$\lambda_0=0$，$\beta=1000$ N/m²，忽略正则化和热启动。固定对偶时驻点为 $x_n=(100y-\lambda_n)/(100+k_n)$。第一轮 $x_0=0.1$ m，更新 $\lambda_1=10$ N、$k_1=200$ N/m；第二轮 $x_1=1/30$ m，$\lambda_2=50/3$ N，$k_2=700/3$ N/m；第三轮 $x_2=0.01$ m。随着残差降低，所需约束反力仍可由对偶承担。该模型是单硬等式的解析说明，缺少接触、非线性和并行竞争，不能代表实际多体收敛速度。

来源：[Augmented Vertex Block Descent (ACM TOG 44(4), 2025)](https://doi.org/10.1145/3731195)，[作者 PDF](https://www.cemyuksel.com/research/papers/Augmented_VBD-SIGGRAPH25.pdf)。

### 6.7 求解器比较

比较应固定同一个离散对象、物性、初值、接触和时间步。PBD 局部投影几何误差；XPBD 添加柔度和累计乘子；VBD 以离散能量逐块下降；AVBD 将增广约束和局部能量求解结合；PGS 在约束空间逐行投影，Jacobi 同步更新。局部求解节省全局矩阵装配但信息传播受邻接图影响，全局求解成本和预条件决定效率。CPU 与 GPU 的比较需包含构图、同步和数据传输。样例采用单弹簧隐式精确解 $x=(m/h^2)y/(m/h^2+k)$，分别测位置误差与计算成本；对刚体堆叠另记录最大穿透、速度残差和接触冲量。不同方法目标确有差别时应说明等效模型，而不是使用相同无量纲刚度就视为公平。

#### 章末计算与自我测试

**问题。** 固定端距离约束，质量 2 kg、$h=0.1$ s、$k=200$ N/m，预测伸长 0.2 m，初始乘子 0，XPBD 一次结果？

**答案。** $w=0.5,\tilde\alpha=1/(200h^2)=0.5$ kg$^{-1}$，$\Delta\lambda=-0.2$ kg·m，修正 -0.1 m，残差 $0.1+0.5(-0.2)=0$。

#### 参考资料

- [Strang, Computational Science and Engineering](https://math.mit.edu/~gs/cse/)
- [Physics-Based Simulation](https://phys-sim-book.github.io/)
- [Ericson, Real-Time Collision Detection](https://realtimecollisiondetection.net/)

- [Müller et al., Position Based Dynamics (2006)](https://doi.org/10.2312/PE/vriphys/vriphys06/071-080)
- [Macklin, Müller, Chentanez, XPBD (2016)](https://doi.org/10.1145/2994258.2994272)

## 第 7 章 · 计算物理中的 GPU 数学基础

**必要前置** 03 线性代数、07 数值分析、21 物理系统离散化、25 数值线性系统与迭代求解

**建设重点** 进阶桥梁

理解并行计算模型、索引、内存及可并行的数学算子。

### 7.1 并行任务、线程与内存模型

任务并行将不同计算阶段分配给执行单元，数据并行将相同运算应用于大量粒子。GPU 中线程组成 thread group（CUDA 类似 block），硬件以 warp/wavefront 为执行组。寄存器保存线程私有数据，共享内存供组内通信，全局显存供跨组资源读取和写入。线程组大小影响寄存器、共享内存消耗与 occupancy；数组越界需显式保护。例：N=1000 粒子，每组 64 线程，dispatch 16 组，共 1024 线程，最后 24 个线程必须跳过。组内屏障的参与规则要遵循具体 API。

### 7.2 归约、扫描与数据访问

归约将 N 项通过树形聚合为和、最大值等，scan（prefix sum）生成每项之前的累计值；例如输入计数 $(2,0,3)$，exclusive scan 为 $(0,2,2)$，总数 5，可分配连续输出区间。原子操作保证指定位置读改写的原子性，但大量线程竞争同一地址会串行化且浮点求和顺序可能改变结果。Scatter 将源写向若干目的，gather 为每个目的读取多个源。稀疏邻接可用 CSR 表示，先计数再扫描再填充。浮点归约可用固定树或更高精度降低重放误差。

### 7.3 竞争、同步与模拟运算

数据竞争发生在并发访问同一位置且至少一次写、无适当同步时。GPU 通常没有跨线程组的单次 dispatch 全局屏障，需要阶段间资源依赖或独立 dispatch；组内共享数据用相应屏障。Jacobi 求解读取旧状态缓冲，写新缓冲，再交换；有共享写入的约束可使用原子累加或无冲突着色。宽相常按对象生成格键、排序或分桶、扫描生成候选，再做窄相。示例两约束共享粒子 0 时，若各自直接覆盖其位置就发生丢失更新；改用每约束贡献缓冲及 per-particle gather，或按无冲突颜色顺序执行。验证需对照 CPU 参考、检查容量及同步阶段输出。

#### 章末计算与自我测试

**问题。** 粒子邻接计数为 $(3,1,0,2)$，求 exclusive scan 和总容量。

**答案。** 偏移 $(0,3,4,4)$，总容量 6；第三个对象没有写入区间。

#### 参考资料

- [Strang, Computational Science and Engineering](https://math.mit.edu/~gs/cse/)
- [Physics-Based Simulation](https://phys-sim-book.github.io/)
- [Ericson, Real-Time Collision Detection](https://realtimecollisiondetection.net/)
