---
title: "布料模型：质量、拉伸与弯曲"
excerpt: "从三角网格和面密度建立布料状态、材料约束及碰撞接口。"
category: "Physics"
subtopic: "Deformables"
tags: ["布料","薄结构","材料约束"]
kind: "theory"
level: "intermediate"
prerequisites: ["deformable-body-dynamics"]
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

布料是薄的可变形结构。它在表面方向有拉伸与剪切，在相邻面之间有弯曲。网格、质量、材料参数、约束和时间求解属于相互关联的模型层次。

## 表面离散与质量

令参考三角形面积为 $A$，面密度为 $\rho_A$（质量除以面积）。三角形质量为 $m_T=\rho_A A$；采用均匀集总质量时，每个顶点分配 $m_T/3$，内部顶点累加所有相邻面的贡献。总质量应等于所有三角形的参考面积质量之和。固定顶点的可运动逆质量可以设为零，但材料与总质量账目仍应区分保存。

## 拉伸与剪切

一个最小的长度模型定义边约束 $C=\|x_j-x_i\|-\ell_0$，其中 $\ell_0$ 是参考边长。对应的示例弹性能为

$$
U_s=\frac12 k C^2.
$$

长度变化导致内力；对于网格细化或各向异性材料，单个边刚度未必能直接等同于连续材料的拉伸模量。面内剪切与经纬方向还需相应的参考构型和材料参数。

## 弯曲

相邻三角面形成一条内边，可通过二面角 $\theta$ 与参考角 $\theta_0$ 描述局部折弯。一种示意能量为

$$
U_b=\frac12 k_b(\theta-\theta_0)^2.
$$

这个模型说明弯曲约束的目的。实际物理离散会考虑几何权重、角的分支、三角面退化和网格尺度，不能仅把一个弹簧常数复制到所有内边。

## 求解与接触

约束或能量表达决定模型，XPBD 与 VBD 等方法决定如何逐步更新位置。接触与自碰撞需要独立的几何检测和非穿透条件。材料约束、碰撞、时间步和求解残差应分开诊断。

目前本文建立通用薄结构的模型边界，具体布料材料标定、离散弯曲模型和真实引擎验证待补充。

## 延伸查阅

- [可变形体动力学](./deformable-body-dynamics.md)
- [PBD 与 XPBD](./pbd-xpbd-math.md)
- [Chaos Cloth 架构与约束](./chaos-cloth.md)

