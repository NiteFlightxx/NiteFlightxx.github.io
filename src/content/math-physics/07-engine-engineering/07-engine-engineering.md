---
title: 第 7 卷 · 物理引擎工程
volume: 07-engine-engineering
volumeName: 物理引擎工程
volumeOrder: 7
chapterCount: 4
lectureCount: 15
excerpt: 把数学和算法组织为可维护、可验证的 CPU/GPU 实时引擎及 UE 集成。
date: '2026-12-02'
documentStatus: self-review
reviewStatus: review
draft: true
---
## 第 1 章 · 物理引擎架构（Physics Engine Architecture）

**必要前置** 21 物理系统离散化、22 数值时间积分、23 约束求解器、24 碰撞检测与接触力学、28 刚体模拟

**建设重点** 工程主线

定义 Body、Collider、Constraint、Solver、Scene 与一整步的数据所有权。

### 1.1 物理引擎基本结构

Physics World/Scene 管理全体物理对象与时间推进。Body 保存动力状态，Collider/Shape 保存形状和局部变换，组件负责连接游戏对象与物理对象；Constraint 定义几何或速度关系，Solver 执行离散方程与约束。Broadphase 提供候选，narrowphase 计算距离、法线与流形，contact resolution 消耗接触并改变状态。场景查询读取指定快照以完成射线、重叠和扫掠。一个 Body 可挂多个 Shape，形状索引与对象句柄不能混用；销毁时需要移除对应缓存、约束和代理。

### 1.2 物理模拟 Pipeline

一帧推进按模型选择相应流水线：采集输入与外力，构造自由速度/预测状态，更新宽相，生成窄相接触及约束，求速度或位置约束，积分/重建速度，更新空间索引，发布快照与事件。各算法可调整顺序，但必须声明哪些状态是当前、预测和已提交。查询可来自独立加速结构；事件包含模拟步序号、碰撞对象和有效性。例：接触求解后才提交最终变换，渲染插值应基于连续已提交快照。若先发布预测位置再修正，游戏观察可能出现抖动或不一致。

### 1.3 物理世界与游戏世界

游戏线程拥有表现与用户意图，物理线程拥有模拟期间动力状态。proxy 携带命令和结果的跨线程映射，命令应带目标时间、代号或生命周期标识。固定物理步与可变游戏帧通过 accumulator、async simulation 和快照同步连接；不能同时从两线程直接覆写同一状态。子步内运动学目标需要按时间插值。例：移动平台在 1/30 s 内移动 0.12 m，四个 1/120 s 子步中每步推进 0.03 m，平台速度为 3.6 m/s。只在最后子步瞬移将改变接触速度。可验证出生、销毁、传送以及物理回写顺序。

#### 章末计算与自我测试

**问题。** 游戏帧 20 ms，物理步 8 ms，初始 accumulator 为零，推进多少步？

**答案。** 执行 2 步，剩余 4 ms；插值比例 0.5（实现需处理快照时间）。

#### 参考资料

- [Programming Massively Parallel Processors](https://www.educate.elsevier.com/book/details/9780323912310)
- [Game Engine Architecture](https://www.routledge.com/Game-Engine-Architecture-Two-Volume-Set/Gregory/p/book/9781041162605)

## 第 2 章 · CPU 与 GPU 物理计算架构

**必要前置** 23 约束求解器、25 数值线性系统与迭代求解、27 计算物理中的 GPU 数学基础、35 物理引擎架构

**建设重点** 工程主线

以相同模型为基础分析任务图、求解岛、缓冲和异步计算。

### 2.1 CPU 物理架构

CPU 多线程通过任务图或 job system 表示阶段依赖，work stealing 将未完成任务分配给空闲线程。约束图的节点是动力体，边表示约束，岛构造用并查集或图遍历，独立岛可并行；岛内可用图染色让同色约束无共享可写自由度。Sequential solver 顺序更新，同一依赖分组的 parallel solver 需明确读取/写入策略。若链 A-B-C 两约束共享 B，它们不能无保护并行写 B；可分不同颜色或使用 Jacobi 累加。衡量岛规模分布、任务开销与负载不均，而不是线程数。

### 2.2 GPU 物理架构

GPU compute shader 按 dispatch 和 thread group 执行，每个线程处理确定索引，计算资源通过 SRV（只读）或 UAV（可写）访问。Buffer layout 需核对 C++ 与 Shader 的结构体布局、元素步长和对齐；组内同步与原子用于有限局部共享，跨阶段通过资源 barrier/依赖。indirect dispatch 可由计算结果决定后续工作量；readback 异步复制到 CPU 可读资源并等待对应 fence。例：候选缓冲先计数、再扫描确定写入位置，最后 indirect dispatch 处理实际候选数；当计数超过容量需要明确失效路径。资源生命周期必须跨越最后一个 GPU 使用点。

### 2.3 GPU 求解算法

Jacobi parallel solver 读旧位置、每个约束计算贡献，归约后生成新位置；Block Jacobi 以对象或顶点块为单位。图染色方案在颜色间同步并使用更新状态，可减少迭代数但增加 dispatch 开销。归约用于残差和计数，scan 与 spatial partitioning 构造宽相/邻接；窄相生成接触后组装求解器输入。设计例：先每个粒子记录邻接数，再 scan，填入约束索引，求解阶段 per-particle gather，最后归约最大残差。比较 CPU 与 GPU 同一小场景的候选集合、残差与状态，防止固定容量或 race 隐藏错误。

### 2.4 CPU / GPU 协同

CPU/GPU 协同设计依据延迟和数据所有权。CPU 负责低延迟游戏交互与命令，GPU 保持大规模状态，减少逐帧全量读回；asynchronous compute 能否与图形重叠取决于设备和资源同步。双缓冲允许本帧消费上一已完成快照，读回携带模拟时间戳和 ID。资源传输、fence、延迟必须计入成本。例：GPU 在物理步 n 计算接触反冲量，CPU 在 n+1 收到时需要定义如何应用到对应刚体；未对齐的延迟可能破坏双向耦合。验证暂停、数据销毁和迟到结果丢弃。

#### 章末计算与自我测试

**问题。** N=130 个元素、每组 64 线程，需几个线程组？

**答案。** 向上取整 3 组，192 个线程中 62 个必须跳过数组访问。

#### 参考资料

- [Programming Massively Parallel Processors](https://www.educate.elsevier.com/book/details/9780323912310)
- [Game Engine Architecture](https://www.routledge.com/Game-Engine-Architecture-Two-Volume-Set/Gregory/p/book/9781041162605)

## 第 3 章 · 物理模拟稳定性与性能

**必要前置** 07 数值分析、22 数值时间积分、23 约束求解器、24 碰撞检测与接触力学、35 物理引擎架构、36 CPU 与 GPU 物理计算架构

**建设重点** 工程主线

以诊断证据处理残差、漂移、能量、容差、内存和帧预算。

### 3.1 数值稳定性

Constraint drift 表示约束随时间偏离，penetration 是负接触间隙，jitter 是本应静止的状态反复变化。Energy explosion 常来自不稳定时间步、错误导数/符号、失效接触、重复冲量或数据竞争；数值阻尼则会过度衰减。应区分积分稳定性、迭代收敛及模型稳定性。例：弹簧在无外力匀速平移时仍大量增能，优先核对客观性、内部力和速度重建。堆叠验证记录最深穿透、最大静止速度、动力能及迭代残差。对比减半时间步与翻倍迭代，分别定位时间离散和代数求解误差。

### 3.2 容差系统

容差必须带单位和参考尺度：position tolerance 用长度，velocity tolerance 用长度/时间，angular tolerance 用弧度，contact/penetration tolerance 用几何间隙，solver threshold 与残差的单位一致。sleep threshold 可结合速度、角速度与持续时间，CCD threshold 与相对位移、最小特征尺度关联。例：1 cm 穿透对 1 m 大箱体是 1%，对 2 cm 颗粒是 50%，不能采用同一绝对阈值而不解释尺度。设置绝对加相对容限，并记录触发原因；阈值应通过物理场景和误差目标标定。

### 3.3 性能优化

性能优化先建立基准与 profiling：按宽相、窄相、构图、求解、同步、更新和渲染交互分阶段计时，固定样本区间与物理输入。宽相选择适合空间分布的加速结构；CPU SIMD、SoA、cache locality 改善连续访问；GPU memory coalescing 与 occupancy 影响吞吐但不能独立预测时间。迭代、子步预算与残差共同决定成本。例：对 N 个粒子，将空间查询从全对全 $O(N^2)$ 改为均匀格邻域检查后，平均占用小且分布均匀时成本通常降低；聚集时仍可能退化。必须测候选数量、峰值内存及正确性，不能仅凭复杂度声明性能收益。

#### 章末计算与自我测试

**问题。** 相同穿透 2 mm 对厚度 4 mm 和 20 cm 的物体分别占多少？

**答案。** 比例分别 50% 与 1%；容差需关联尺度与接触模型。

#### 参考资料

- [Programming Massively Parallel Processors](https://www.educate.elsevier.com/book/details/9780323912310)
- [Game Engine Architecture](https://www.routledge.com/Game-Engine-Architecture-Two-Volume-Set/Gregory/p/book/9781041162605)

## 第 4 章 · Unreal Engine 物理引擎专题

**必要前置** 12 刚体力学、16 约束力学、28 刚体模拟、29 布料模拟、30 绳索与杆件模拟、31 软体模拟、35 物理引擎架构、36 CPU 与 GPU 物理计算架构、37 物理模拟稳定性与性能

**建设重点** 工程专项

按真实源码、模块与线程追踪 Chaos、布料及自研仿真的集成。

### 4.1 Chaos 基础架构

Chaos 是 UE 的物理模拟系统，理解其架构可从粒子、几何、约束、世界级求解上下文和物理代理开始。Evolution 概念负责组织时间推进，solver 管理模拟和事件结果，scene 将引擎对象同模拟上下文连接；Geometry Collection 表达可破坏集合及相关粒子。岛表示共享约束的动态粒子组。阅读具体 UE 版本时，从组件/BodyInstance 创建物理状态定位代理注册，然后追踪 solver/evolution 的一步入口、粒子状态、宽窄相及回写。类名相似仍可能对应不同模板、线程或旧接口，必须以该版本实际调用链验证。

### 4.2 Chaos 刚体系统

刚体更新包含自由速度与姿态积分、碰撞检测、流形及接触约束、关节求解和岛排程，sleeping 管理低活动对象，CCD 处理连续运动，substepping 协调时间步。验证源码应从单刚体外力输入追踪质量/速度写入，再记录碰撞事件的触发、求解后状态和游戏线程快照。对固定平台、动态箱体与高速球三个场景分别检查运动学目标、接触冲量、TOI 与休眠唤醒。引擎版本、构建配置及实际执行路径会影响实现细节。本章当前提供架构和阅读方法，尚缺具体版本的调用链与运行证据。

### 4.3 Chaos Cloth

Chaos Cloth 需要区分编辑器/资产的布料数据和运行时 solver。模拟网格含参考点、三角拓扑、质量、材料映射及固定/蒙皮约束；运行时状态包含位置、速度、碰撞代理和迭代数据。布料 component 将动画姿态与碰撞输入交给模拟，将模拟网格数据映射回表现网格。约束有面内、弯曲、动画驱动和接触等，self collision 维护独立候选和厚度条件。阅读须确认具体版本资产构建、Dataflow 生成、Cook 输出、runtime 初始化的真实链路，以及每个参数在哪个约束使用。建议以一个三角网格、一个固定边及单个胶囊建立可核对测试。

### 4.4 Chaos 与其他系统

Chaos 与 Animation、Control Rig 的边界是运动学输入及物理姿态输出，须注明前后更新顺序。Character Movement 或 Mover 可能使用 scene queries、运动学碰撞代理或动力状态，其消费路径由具体实现决定。Niagara 和 GPU Simulation 可能通过显式缓冲或采样交互，不能从界面存在推出双向耦合。Physics Proxy Synchronization 要明确游戏线程、物理线程和渲染线程的数据生命周期。举例：动画骨骼驱动胶囊，应使用同一时间步的变换与速度供碰撞，而不是以最终渲染姿态替代模拟状态；检查骨骼、代理和接触的时间戳一致。

### 4.5 自研 AVBD 与 Chaos 的交互

自研 AVBD 与 Chaos 接口应明确每个对象物理状态所有权，静态刚体可注册只读几何代理，运动学/动态刚体同步时间戳和局部形状至自研求解器。角色胶囊交互可先采用单向边界，再依据冲量反馈建立双向耦合。统一接触法向和冲量单位，动态刚体接收 $J$ 与力臂产生的角冲量，AVBD 侧相反。GPU readback 携带 Body ID、生命周期代号与子步编号，延迟需要显式排程。最小验证先用固定平面，再用有限质量箱体与软体相撞，比较总动量、最大穿透与稳定性。具体插件接口、代码路径与版本运行结果须在目标仓库核实后补入研究卷。

#### 章末计算与自我测试

**问题。** 一个运动学平台每 1/60 s 前进 3 cm，物理子步为 1/120 s，匀速目标如何更新？

**答案。** 每子步推进 1.5 cm，速度 1.8 m/s；具体 API 的单位、线程与目标设置应依版本源码核对。

#### 本地源码快照

参见 [工程实践与源码阅读](../08-research/08-research.md#%E4%B8%93%E9%A2%98%208%20%C2%B7%20%E5%B7%A5%E7%A8%8B%E5%AE%9E%E8%B7%B5%E4%B8%8E%E6%BA%90%E7%A0%81%E9%98%85%E8%AF%BB)，其中已记录 UE 5.9.0 和 GPUPhysicsLab 的实际静态读取文件、入口及行号。模拟结果仍需运行验证。

#### 参考资料

- [Programming Massively Parallel Processors](https://www.educate.elsevier.com/book/details/9780323912310)
- [Game Engine Architecture](https://www.routledge.com/Game-Engine-Architecture-Two-Volume-Set/Gregory/p/book/9781041162605)
