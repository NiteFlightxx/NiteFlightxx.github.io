---
title: three-avbd：局部系统与原对偶迭代
excerpt: 查阅惯性目标、每体六维系统、接触、颜色调度和对偶更新。
date: '2026-10-18'
category: Physics
subtopic: PhysicsImplementation
tags:
  - AVBD
  - WebGPU
  - 刚体动力学
  - 碰撞检测
  - 图染色
  - 源码精读
readTime: 阅读约20分钟
kind: source
level: advanced
pageType: source-analysis
aliases: []
prerequisites:
  - three-avbd-gpu-solver
nextArticles: []
related:
  - three-avbd-gpu-solver
sources:
  - title: three-avbd 固定版本：GpuSolver3D
    url: >-
      https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts
  - title: three-avbd 固定版本：WGSL 原对偶求解
    url: >-
      https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts
  - title: three-avbd 固定版本：优化实验记录
    url: >-
      https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md
reviewStatus: review
readingOrder: 40
---

AVBD 的一次求解涉及惯性预测和局部能量系统，也需要管理接触的乘子、摩擦与跨步状态。本文以 three-avbd 的 WGSL 实现为范围，详细解释准备、局部求解、颜色排程、对偶及状态演化。

## 求解前准备：惯性目标与初值是两件事

### 关节热启动

warmStartJoints 计算本步开始约束误差，衰减乘子和罚参数，并将罚参数限制在数值范围及材料刚度以内。只回写改变的字段，避免把整个 160 字节记录反复写回。[wgsl-solve:219–236](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L219-L236)

### 惯性目标

动态体的位置惯性目标为：

$$
\mathbf y=\mathbf x_n+h\mathbf v_n+h^2\mathbf a
$$

这里**没有**匀加速运动学公式的 $1/2$；这是该离散变分目标的形式，不应为了“符合常识”在源码讲解里补上。角向目标通过 qadd 积分角速度。[wgsl-solve:269–288](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L269-L288)

局部求解中的惯性能量可以概括为：

$$
E_{\mathrm{inertia}}=
\frac{m}{2h^2}\|\mathbf x-\mathbf y\|^2+
\frac{1}{2h^2}\Delta\boldsymbol\theta^\mathsf T
\mathbf I_{\mathrm{diag}}\Delta\boldsymbol\theta
$$

这里角向是源码使用的小角度差与主惯量对角近似，不是完整流形上的精确旋转 Hessian。[wgsl-solve:383–405](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L383-L405)

### 初值：自适应重力与 startAtRest

求解初值通常外推速度，并根据沿 up 的历史加速度估计重力参与程度。慢速判据为：

$$
\|\mathbf v\|+\|\boldsymbol\omega\|r<0.1
$$

开启 startAtRest 时，这些体从步初位姿开始迭代，避免低迭代堆叠反复外推再纠正造成泵能。但是惯性目标仍包含重力，约束仍然计算。[wgsl-solve:290–310](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L290-L310)

**不能解释成**“静止体清零速度、跳过求解”。它只改变迭代起点，不删除物理目标。

### 帆板风力不是流体求解

SHAPE_SAIL 按盒体碰撞，在局部 z 面受压差阻力，叠加较小的切向阻力与时空阵风；法向速度依赖使用近似隐式线性化以改善轻板稳定性。没有风场网格、压力 Poisson 或双向流固求解。[wgsl-solve:238–267](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L238-L267)

## 原问题：每体组装一个局部六维系统

### 块坐标下降的局部视角

固定其他刚体当前位姿，只更新刚体 $i$：

$$
\Delta\mathbf q_i=
\begin{bmatrix}\Delta\mathbf x_i\\\Delta\boldsymbol\theta_i\end{bmatrix},
\qquad
\mathbf H_i\Delta\mathbf q_i=\mathbf g_i
$$

求解后位置减去线性增量，旋转用负角增量更新。这里右侧按能量梯度累积，因此更新是减号。[wgsl-solve:383–501](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L383-L501)

Acc 保存线性、角向、交叉块及两个右端向量，不显式生成全场景稀疏矩阵。惯性先贡献 $m/h^2$ 和主惯量除以 $h^2$ 的对角项，再累加本体所有约束。

### 单行约束如何进入局部矩阵

设一行 Jacobian 为：

$$
\mathbf J=
\begin{bmatrix}\mathbf l\\\mathbf a\end{bmatrix},
\qquad
f=kC+\lambda
$$

对应局部贡献的主干为：

$$
\mathbf g\mathrel{+}=\mathbf Jf,\qquad
\mathbf H\mathrel{+}=k\mathbf J\mathbf J^\mathsf T
$$

这形成线性块 $k\mathbf l\mathbf l^\mathsf T$、角向块 $k\mathbf a\mathbf a^\mathsf T$ 与交叉块 $k\mathbf l\mathbf a^\mathsf T$。[wgsl-solve:40–59](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L40-L59)

这里的 Jacobian 是约束误差对当前刚体局部平移、旋转增量的导数；它把六维小变化映射为约束误差变化。接下来的 GPU 装配将这些固定尺寸的局部导数累加到寄存器中的梯度与矩阵。

### 关节与弹簧不是同一套行数

- 球铰位置约束使用三条行，角向力臂来自锚点叉积。
- 角度锁定在启用时增加角向行，torqueArm 负责将角向量纲与力/阈值联系起来。
- 弹簧沿当前长度方向一条行，直接使用材料刚度；后面的 dual 不为它做普通关节式乘子更新。
- 关节部分几何刚度采用对角 lump 处理，不是完整无近似二阶导。

实现位置：[wgsl-solve:63–149、506–510](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L63-L510)。因此“所有约束都按同一个 ALM 硬约束公式跑”是不准确的。

## 接触求解：线性化误差、单边法向与圆形摩擦锥

### 从旧锚点估计当前约束

对于接触基的一条轴 $\mathbf l$，代码的误差结构是：

$$
C^*=(1-\alpha)C_0+
\mathbf l\cdot(\Delta\mathbf x_A-\Delta\mathbf x_B)
+(\mathbf r_A\times\mathbf l)\cdot\Delta\boldsymbol\theta_A
+(\mathbf r_B\times(-\mathbf l))\cdot\Delta\boldsymbol\theta_B
$$

$C_0$ 是步开始时的接触误差，含接触 margin；$\Delta$ 相对于本步 initial pose。法向与两条切向分别计算。[wgsl-solve:180–205](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L180-L205)

盒体力臂使用当前旋转；涉及球的接触使用步开始旋转，避免球的滚动使 Taylor 法向行产生虚假分离并注入能量。[wgsl-solve:181–190](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L181-L190)

### 单边法向的负号

先计算 $\mathbf F=\mathbf k\odot\mathbf C^*+\boldsymbol\lambda$，再：

$$
F_n\leftarrow\min(F_n,0)
$$

此实现用负法向标量表示承载分支。不能脱离法向、Jacobian 与梯度更新约定，将负数误解为“吸引力”。

### 摩擦锥投影

切向二维向量整体约束到圆盘：

$$
\|\mathbf F_t\|\le\mu|F_n|
$$

超界时按长度比例缩放，而不是分别将两条切向裁剪为方形区域。dual 再据此区分滑动与粘着状态。[wgsl-solve:206–214、580–601](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L206-L601)

**重要近似**：组装矩阵仍以原罚参数计算行外积，没有求出 clamp 与摩擦锥投影的完整精确导数。因此应称作带投影力的局部近似牛顿系统，不能说是精确摩擦非线性 Hessian。

## 局部线性求解：展开 LDLᵀ 与数值保护

每体使用手工展开的六维 LDLᵀ 分解，避免通用动态矩阵库和循环寻址。分解、前代、对角求解、回代都在 shader 内完成。[wgsl-solve:447–501](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L447-L501)

其数学骨架为 $\mathbf H=\mathbf L\mathbf D\mathbf L^\mathsf T$。在做数值保护前，递推关系是：

$$
D_k=H_{kk}-\sum_{j<k}L_{kj}^2D_j,\qquad
L_{ik}=\frac{H_{ik}-\sum_{j<k}L_{ij}L_{kj}D_j}{D_k}
$$

随后依次解 $\mathbf L\mathbf y=\mathbf g$、$\mathbf D\mathbf z=\mathbf y$、$\mathbf L^\mathsf T\Delta\mathbf q=\mathbf z$。矩阵固定为六维，代码直接展开这些表达式，不需要为每体动态分配矩阵存储。

f32 下，密集接触的消去可能出现很小或负 pivot。当前对第二到第六个 pivot 使用：

$$
D_k\leftarrow\max(D_k,10^{-5}A_{kk}),
\qquad k=2,\ldots,6
$$

第一个 pivot 直接来自首对角项，不应写成“所有 pivot 都统一 clamp”。实现没有通用选主元、线搜索或自适应信赖域。

这一保护是数值正则化，不是对所有坏输入的物理正确性证明。若状态因容量截断、无效几何或极端步长出错，pivot floor 不能替代上游诊断。[FINDINGS:254–285](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md#L254-L285) [pivot regression:15 起](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/tests-gpu/pivot.gpu.test.ts#L15)

### 四元数不是精确 log/exp

当前 qsub 与 qadd 分别近似：

$$
\operatorname{qsub}(a,b)=2\,\operatorname{vec}(ab^{-1})
$$

$$
\operatorname{qadd}(q,\boldsymbol\theta)=
\operatorname{normalize}\left(q+\frac12(\boldsymbol\theta,0)q\right)
$$

这是小角度差与一阶旋转向量积分后归一化，不是精确 quaternion logarithm/exponential。[layout:266–274](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L266-L274)

大角速度、单步大旋转时，应优先测试减小物理步长，而不是把该近似当作任意大旋转下都精确的 Lie-group 方法。

## 颜色顺序与多 lane 协作

### 颜色间像 Gauss–Seidel，颜色内并行

一轮先执行颜色 0，再颜色 1，直到末色。相邻颜色读取前面刚体已更新的位姿，相比把所有刚体统一读旧状态，有更强的信息传播；同色独立刚体则并行。[gpu/solver:1568–1581](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1568-L1581)

这不等同于 CPU reference 的固定逐体次序。若需要逐步比较，应统一色序或建立染色版本 oracle，而不是把执行次序差异都判成错误。

### 为什么一个刚体不总只占一个线程

大颜色桶有足够刚体填满 GPU；小桶可能只有少数高连接度体，单线程逐一读取所有邻居会形成依赖长链。实现据桶大小为每体分配 1、2、4 或 8 个 lane：

1. 各 lane 分担不同 CSR 邻接项。
2. 每项流形内部再遍历它的接触点。
3. 部分 Acc 写共享内存并归约。
4. lane 0 完成 LDLᵀ 并回写。

并不是给每个接触点分一个线程，也不是八个线程同时写同一刚体位姿。[layout:314–332](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L314-L332) [wgsl-solve:347–445](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L347-L445)

主机 primalLanes 阈值默认是 $2^{31}$、$2^{15}$、$2^{12}$，具体 lane 选择由打包规则传给 shader。因此默认配置下，常规规模颜色桶通常走 2/4/8 lane，不能把“支持一体一线程”误读成它是所有常见场景的实际默认选择。[gpu/solver:481–487](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L481-L487)

**工程取舍**：更多 lane 缩短单体累加链，却增加共享内存、归约、屏障与活跃线程开销。最佳阈值依赖颜色分布、邻接度和 GPU，而不是“越多线程越快”。

## 对偶更新：让下一轮更强地满足约束

### 硬关节、有限刚度与弹簧

硬关节行的核心可概括为：

$$
\lambda^{k+1}=\lambda^k+k^kC^*
$$

罚参数按违反量提高：

$$
k^{k+1}=\min(k^k+\beta|C^*|,\ k_{\mathrm{limit}})
$$

但必须加上条件：硬行与有限材料刚度行的乘子处理不同，罚参数受材料上限和数值上限限制；Spring 不走普通关节 dual。因此不能用上面两式覆盖全部约束类型。[wgsl-solve:506–578](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L506-L578)

### 接触对偶

每个流形重新计算接触力，将经过单边/摩擦锥投影的结果写为新乘子。法向实际承载时才增加法向罚参数；切向仍在摩擦锥内部时才按误差增加对应罚参数，stick 标记还检查切向误差阈值。[wgsl-solve:580–601](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L580-L601)

这避免对滑动方向无休止增加静摩擦罚刚度。并不是“每一行每轮都无条件变硬”。

### 固定预算，不是残差早停

主机按 iterations 跑固定次数，没有每轮将全局残差读回 CPU 以判断收敛。优点是预算可预期、无迭代内回读；代价是复杂场景可能未收敛，简单场景也不会自动提前结束。[gpu/solver:1568–1581](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/solver.ts#L1568-L1581)

“能在十次内看起来稳定”与“数学上达到指定误差阈值”是两个不同验收标准。

## 屈服、塑性和断裂：约束状态也在 GPU 演化

角向关节可配置 yield、fracture 与 breakBend。超过 yield 时，角向力被裁到阈值，当前相对旋转成为新的 rest，角向初始误差被重置，避免下一轮仍强拉回原始姿态。[wgsl-solve:506–578](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L506-L578)

restStart 保留建立关节时的相对旋转，当前 rest 则能塑性改变。bend 描述 restStart 到 rest 的**净偏转**，不是将每次弯曲角度累加成疲劳损伤。[layout:27–80](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/layout.ts#L27-L80)

断裂后相关 stiffness、penalty、lambda 清零，下一物理步拓扑与过滤便可反映约束失活。GPU 已发生断裂，不必等待 JavaScript 回调才停止施力；应用侧断裂通知要等异步回读。[wgsl-solve:506–578](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/avbd3d/gpu/wgsl-solve.ts#L506-L578) [World:1096–1152](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/src/lib/world.ts#L1096-L1152)

能力边界：

- 当前塑性重点是角向 rest 演化，不是通用连续体弹塑性。
- breakBend 不是低周疲劳模型。
- fracture 阈值须按代码的 angular force、torqueArm 与负阈值分支理解，不可直接当作任意单位的扭矩。
- 没有从这些关节参数自动得到 FEM 断裂或裂纹扩展。

相关设计记录：[FINDINGS:68–252](https://github.com/sbobyn/three-avbd/blob/2bb1a318e9aad03640b4bce5b5d222484f0925f7/docs/FINDINGS.md#L68-L252)。

## 延伸查阅

- [three-avbd：WebGPU 刚体求解器](./three-avbd-gpu-solver.md)
