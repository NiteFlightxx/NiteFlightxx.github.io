---
title: "网格流体：交错网格与压力投影"
excerpt: "从离散面通量与散度理解交错网格、压力求解和边界条件。"
category: "Physics"
subtopic: "Fluid"
tags: ["流体","MAC 网格","压力投影"]
kind: "algorithm"
level: "intermediate"
prerequisites: ["fluid-dynamics"]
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

网格流体通过空间单元表示流动状态。给定时间步中的候选速度，压力投影修改速度以满足相应的离散体积约束。理解单元和面上的变量位置是构建这条链路的第一步。

## 交错网格如何保存变量

以二维均匀网格为例，压力可存储在单元中心，水平速度存于竖直单元面，竖直速度存于水平单元面。这个布置使相邻单元面通量能够自然组成离散散度。

对边长 $h$ 的单元，离散散度为

$$
(\nabla_h\cdot u)_{i,j}=
\frac{u_R-u_L+v_T-v_B}{h}.
$$

左右上下符号应与面法线约定一致。封闭内部面在两侧单元中贡献相反。

## 压力投影的基本关系

常密度模型中，若候选速度为 $u^*$，时间步为 $\Delta t$，则校正形式为

$$
u^{n+1}=u^*-\frac{\Delta t}{\rho}\nabla_h p.
$$

要求校正后离散散度为零，得到

$$
\nabla_h\cdot\nabla_h p=
\frac{\rho}{\Delta t}\nabla_h\cdot u^*.
$$

离散梯度与散度必须使用相容定义。实际线性系统的符号由矩阵组装约定决定。

## 压力边界与求解

固体边界的法向速度条件影响压力方程的边界实现。自由表面与封闭区域也具有不同的压力条件。完全闭合的纯 Neumann 压力问题可能存在常数零空间，求解时需要适当处理压力参考值和右端相容性。

## 流程及验证

完整流体步骤还涉及外力、平流、黏性及介质边界。验证可以记录投影前后的散度、总通量、线性系统残差和边界速度误差，并将时间、空间与迭代误差区分。本文为网格分支的算法草稿，平流插值、自由表面和粒子网格混合实现待独立核对。

## 延伸查阅

- [流体动力学](./fluid-dynamics.md)
- [偏微分方程](./partial-differential-equations.md)
- [线性系统的迭代求解](./iterative-linear-solvers.md)

