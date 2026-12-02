---
title: 物理模拟总览
excerpt: 用木块、布料和水的典型现象说明模型选择、守恒规律、数值离散与实时求解，并连接完整物理模拟书籍。
date: '2026-12-02'
category: Physics
subtopic: Mechanics
tags:
  - 动力学
  - 刚体
  - 软体
  - 流体
  - 连续介质
readTime: 阅读约10分钟
kind: theory
level: foundation
pageType: guide
aliases:
  - 实时物理总览：从状态到一整步模拟
  - 动力学总览：从运动描述到模拟系统
  - 动力学总览：刚体、软体与流体的共同脉络
prerequisites: []
nextArticles:
  - particle-dynamics
related:
  - continuum-mechanics
  - rigid-body-dynamics
  - deformable-body-dynamics
  - fluid-dynamics
  - multiphysics-coupling
  - numerical-integration-methods
sources:
  - title: David Baraff — Rigid Body Dynamics
    url: 'https://www.cs.cmu.edu/~baraff/sigcourse/notesd1.pdf'
  - title: Sifakis — FEM Simulation of 3D Deformable Solids
    url: 'https://www.cs.toronto.edu/~jacobson/seminar/sifakis-course-notes-2012.pdf'
  - title: Bridson and Müller-Fischer — Fluid Simulation
    url: 'https://www.cs.ubc.ca/~rbridson/fluidsimulation/fluids_notes.pdf'
featured: true
reviewStatus: review
readingOrder: 12
---

把一个木块、一个布片和一盆水同时放进虚拟场景。松开木块，它落地后可能弹起或旋转；将布片搭在木块上，它会垂落、弯曲并与表面接触；推动盆中的水，它会流动并重新形成自由表面。三者共享重力和动量守恒，为什么却呈现完全不同的运动？

物理模拟的工作是选择足以描述目标现象的数学模型，将模型离散成有限状态，再在给定时间与计算预算内求得下一时刻的状态。本文以这三个对象为例建立整体认识，后续推导与工程案例在[《实时物理模拟》第一章](../books/physics/01-mechanics.md)至第九章连续展开。

## 共同基础连接三类物理模型

一个仿真对象的表示必须包含让它产生所需运动的自由度。只要木块不发生明显变形，就可以用质心和姿态代表整体。布片需要每个材料点的相对位置，水则需要描述空间中的速度、密度和压力。

<figure class="physics-atlas" aria-label="共同守恒规律与刚体、可变形体、流体模型之间的关系">
  <div class="physics-atlas-common"><a href="/knowledge/books/physics/01-mechanics/">质量、动量、能量与连续介质</a></div>
  <div class="physics-atlas-connector" aria-hidden="true">↓</div>
  <div class="physics-atlas-models">
    <a href="/knowledge/books/physics/02-rigid-bodies/"><svg viewBox="0 0 140 90" aria-hidden="true"><path d="M35 25H95V70H35ZM35 25L53 12H113V57L95 70M95 25L113 12M95 25V70M53 12V25" fill="none" stroke="currentColor" stroke-width="2"/></svg><strong>刚体</strong><span>整体平移与旋转<br/>六个运动自由度</span></a>
    <a href="/knowledge/books/physics/06-deformable-solids/"><svg viewBox="0 0 140 90" aria-hidden="true"><path d="M23 28Q65 8 111 30L102 70Q55 82 31 63ZM23 28L102 70M31 63L111 30M65 19L66 74" fill="none" stroke="currentColor" stroke-width="2"/></svg><strong>可变形体</strong><span>材料形变与恢复<br/>体积、布料和杆</span></a>
    <a href="/knowledge/books/physics/08-fluids/"><svg viewBox="0 0 140 90" aria-hidden="true"><path d="M25 20V73H115V20M25 40Q40 27 55 40T85 40M42 57H94M86 51L94 57L86 63" fill="none" stroke="currentColor" stroke-width="2"/></svg><strong>流体</strong><span>压力与黏性<br/>流动及自由表面</span></a>
  </div>
  <div class="physics-atlas-connector" aria-hidden="true">↓</div>
  <a class="physics-atlas-coupling" href="/knowledge/books/physics/09-coupling-engine/">统一时间推进、界面条件与作用交换</a>
  <figcaption>选择模型后确定内部自由度与材料响应，三个分支最终在场景界面处交换作用。</figcaption>
</figure>

例如两块材质不同的布即使使用完全相同的网格，也可能具有不同的经纬拉伸刚度和弯曲响应。相反，两个不同分辨率的网格可以近似同一连续材料。因此，状态表示和材料关系应先于数值算法确定。

## 状态与守恒是共同语言

若只知道木块的质心位置，无法预测它下一刻是继续下落还是已经向上反弹。必须同时保存运动状态。最简单的质量为 $m$ 的质点可用位置 $x$ 和速度 $v$ 表示，并满足

$$
\dot x=v,\qquad m\dot v=F.
$$

对质量 2 kg、静止初始状态、6 N 恒力的质点，经过 2 秒后速度为 6 m/s、动量为 12 kg·m/s、位移为 6 m。该力的功为 36 J，恰好等于最终动能。

这个基准提供三种验证：位置轨迹是否与解析曲线一致，动量改变是否等于外部冲量，动能改变是否等于做功。当仿真中引入材料、摩擦和外部驱动时，还需记录势能、耗散以及外部作用。掌握这些账目后，物理现象便可由量化证据解释。

## 连续介质解释内部作用与材料差异

考虑一块橡胶从参考位置 $X$ 变到当前位置 $x=\varphi(X,t)$。形变梯度 $F=\partial x/\partial X$ 描述一个微小材料线段如何被变换，其行列式 $J=\det F$ 表示局部体积比例。在材料变换保持朝向且没有质量源时，$\rho J=\rho_0$。

例如材料沿一个轴伸长为原来的两倍，另外两个轴尺度不变，则体积变为原来的两倍，密度减半。这个关系来自质量守恒，与网格、有限元或粒子的具体使用方式无关。

应力为材料的内部作用提供描述。一个外法线为 $n$ 的面，其牵引为 $\sigma n$；连续动量方程将这些作用组织为 $\rho Dv/Dt=\nabla\cdot\sigma+\rho b$。弹性体根据形变产生恢复作用，流体则可以通过压力和黏性传递作用。材料模型的不同最终表现为应力关系以及相应的内部状态不同。

## 刚体分支限制内部形变

刚体假定任意两个材料点的距离保持不变，因此可由 $x=c+RX$ 恢复局部形状的世界位置。所有点共享质心线速度，但每一点的运动还包含角速度产生的分量 $v_c+\omega\times r$。

一个箱体即使质心没有移动，旋转也可能使底部某个角点接近地面。碰撞阶段需要获得接触位置和法线，响应阶段则需要用点速度、质量与惯量计算反作用。刚体求解不是单纯把相交的形状移开，而是要同时满足几何与运动学条件。

[第二章：刚体动力学](../books/physics/02-rigid-bodies.md)、[第三章：碰撞检测与几何查询](../books/physics/03-collision-geometry.md)与[第四章：接触、约束与刚体求解](../books/physics/04-contacts-constraints.md)将依次建立这些计算。

## 可变形体分支保留内部自由度

将木块换成橡胶。若只记录质心和姿态，即使整个物体被压扁，后续也无法恢复各部分的形变。需要引入参考构型、内部自由度以及能够描述变形产生恢复作用的材料模型。

二维布片与体积软体的自由度也有差异。布料可以沿表面拉伸或剪切，同时绕相邻三角面弯曲；细杆可沿中心线弯曲并通过材料标架描述扭转。每种模型决定自己需要哪些几何量，再通过离散方法产生可计算的能量或约束。

在[第五章：位置与变分物理求解](../books/physics/05-position-variational-solvers.md)中学习如何根据目标与约束计算位置更新。接着[第六章：可变形体与空间离散](../books/physics/06-deformable-solids.md)用四面体实例把材料能量转为节点内力，[第七章：布料、杆与薄结构](../books/physics/07-cloth-rods.md)将这一方法扩展到表面与中心线模型。

## 流体分支研究流动压力与边界

流体的材料点可以持续发生剪切变形。对定密度不可压缩流体，除了速度响应之外，还需满足 $\nabla\cdot u=0$，使小材料体积在运动中保持。

想象两个相邻、外侧完全封闭的网格单元。如果中间面存在向右的速度，左单元正向流出、右单元正向流入，两者出现相反的局部散度。压力投影根据边界和散度计算速度修正，使局部体积约束得到满足。

粒子方法则可以通过邻域和核函数近似密度，也可以构造密度约束来修正预测位置。网格、粒子或粒子—网格混合方法所保存的数据不同，而质量守恒及边界条件仍然是评价它们的基础。

[第八章：流体动力学与离散方法](../books/physics/08-fluids.md)从连续方程出发，解释压力投影、SPH、PBF 和 PIC/FLIP 的关系，并给出封闭容器的数值算例。

## 模型相遇时需要界面与双向作用

当木块浸入水中，木块改变水的边界运动，水的压力对木块产生作用。若双向交换一个界面冲量 $I$，一侧的动量增加 $I$，另一侧的动量减少 $I$；若作用点偏离刚体质心，还会产生角冲量。

如果布片只接收木块速度而木块不接收布片的反作用，该模型就是单向耦合，并需要将相应外部作用纳入自己的动量账目。不同耦合策略对应不同的物理近似。

[第九章：多物理耦合与实时引擎架构](../books/physics/09-coupling-engine.md)研究这些接口的作用、时间同步、并行阶段及结果发布。

## 物理模型离散与求解必须分层

以一根弹簧为例，它的连续模型可以写为 $m\ddot x=-k(x-\ell_0)$。空间表示选择两个端点；时间离散将微分方程转为每一步待求的新状态；求解器负责求解对应的离散方程或能量目标。

这三层分别回答不同问题。改变材料刚度会改变期望的真实弹性响应；减小时间步会改变数值近似的精度和稳定条件；增加迭代预算会影响离散问题的收敛程度。若一个布料模拟看起来过软，可能来自材料、网格离散或约束未收敛，需要用独立算例区分。

实际引擎还要组织碰撞候选、约束缓存、并行数据依赖以及状态提交。只有当模型、离散、求解、资源和消费阶段都具有明确契约，才能对不同后端做有意义的结果与性能比较。

## 按问题选择深入路线

完整书籍从共同力学出发，先学习刚体和接触约束，随后借助前面建立的求解工具研究可变形体、布料及流体，最后进入耦合和实时引擎。

- [进入实时物理模拟全书目录](/knowledge/books/physics/)
- [进入工程数学](/knowledge/books/mathematics/)，查阅空间变换、微积分、优化和离散方程。
- [进入引擎架构与 GPU 工程](/knowledge/books/engine/)，将物理计算与线程、数据、GPU 及资源消费连接起来。

研究具体实现时，再结合 Chaos、GPUPhysicsLab、AVBD 等独立源码资料，追踪目标版本中的接口与算法。
