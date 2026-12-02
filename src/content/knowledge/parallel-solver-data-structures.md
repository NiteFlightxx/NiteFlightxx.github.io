---
title: "并行求解：扫描、邻接与图染色"
excerpt: "以小型约束图解释计数、前缀和、CSR 邻接及颜色间依赖。"
category: "Engine"
subtopic: "GPUInfrastructure"
tags: ["GPU","CSR","图染色"]
kind: "algorithm"
level: "intermediate"
prerequisites: ["ue-compute-shader-rdg"]
date: "2026-12-02"
readTime: "阅读约8分钟"
draft: true
reviewStatus: "restructure"
pageType: "guide"
aliases: []
nextArticles: []
related: []
sources: []
---

并行求解器的更新对象通常依赖邻接数据。约束计数、紧凑存储和更新顺序必须分别定义，否则 GPU 每条线程虽然能够运行，结果可能仍因错误的读写关系而不一致。

## 从计数得到紧凑存储

三个记录的邻接数为 $2,1,3$。对计数做排他前缀和，得到起始偏移 $0,2,3$，末尾偏移为 $6$。每条记录可以在独立区间写入邻接数据。

~~~text
counts:  2  1  3
offsets: 0  2  3  6
~~~

真实流程通常先统计，再扫描，再填充。填充阶段需要保证每个邻接记录唯一取得自己的写入位置。容量应与总数及实际缓冲长度同时检查。

## CSR 表示约束邻接

令 offsets 长度为节点数加一，indices 保存紧凑排列的边或约束索引。节点 i 的访问区间为 offsets[i] 到 offsets[i+1]（右端不含）。同一约束可以在两个端点的列表中各出现一次，具体求解时由更新对象与所有权规则防止重复处理。

## 颜色对应读写冲突

如果一次局部更新会读相邻节点并写自身，两个直接相互依赖的更新对象不能在同一原地更新阶段并行执行。将相连节点分到不同颜色，同色节点并行、颜色之间按阶段推进。若采用统一旧状态与新状态的双缓冲，依赖和迭代行为随之改变。

图染色只解决所定义冲突图中的冲突。共享计数、资源发布、接触对偶或其他旁路状态仍需要单独确认所有权。

## 校验与成本

最小检查包括 offsets 单调、最后一项等于实际记录数、indices 合法、颜色冲突检查以及重复或缺失约束的检查。并行收益还取决于颜色数、颜色桶的负载分布、构图开销与实际 Dispatch 成本。本文目前是通用结构草稿，尚待结合仓库中的两个 GPU 实现核对细节。

## 延伸查阅

- [UE Compute Shader 与 RDG 基础](./ue-compute-shader-rdg.md)
- [three-avbd 的碰撞与图构建](./three-avbd-collision-graph.md)
- [GPUPhysicsLab 的碰撞与约束求解](./gpu-physics-lab-solver.md)

