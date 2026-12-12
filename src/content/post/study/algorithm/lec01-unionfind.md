---
title: "并查集"
publishDate: "2026-12-12"
updatedDate: "2026-12-12"
description: "动态连通性问题，quick-find、quick-union、加权 quick-union 与路径压缩的原理和复杂度分析"
seriesId: algorithm
orderInSeries: 1
tags: ["学习", "笔记", "算法", "并查集"]
---

## 概念

并查集用于处理一系列元素某两个之间是否相连的问题，具体而言，相连是一种等价关系

- 自反：`p`与`p`相连
- 对称：`p`与`q`相连，则`q`与`p`相连
- 传递：`p`与`q`相连，`q`与`r`相连，则`p`与`r`相连

因此并查集实际上将一群元素划分为若干个不相交的集合，每个集合为一个等价类，每个集合内部的任意两个元素之间都是相连的。

## API

| `public class UF` | | |
| :--- | :--- | :--- |
| `UF` | `UF(int N)` | 以整数标识（0 到 N-1）初始化 N 个触点 |
| `void` | `union(int p, int q)` | 在 p 和 q 之间添加一条连接 |
| `int` | `find(int p)` | p（0 到 N-1）所在的分量的标识符 |
| `boolean` | `connected(int p, int q)` | 如果 p 和 q 存在于同一个分量中则返回 true |
| `int` | `count()` | 连通分量的数量 |

## 算法

并查集的各种实现的区别在于用什么数据结构表示等价类，同一个量如何存储决定了 find 和 union 各自要做多少工作。下面四种实现逐步改进。  

### quick-find

`id[]` 数组的下标是触点，值是触点所在分量的标识符，同一等价类中的所有触点取值相同。判断两个触点是否相连只需比较 `id[p]` 和 `id[q]`，find 是常数时间。

union(p, q) 需要把 p 所在等价类的所有触点改成 q 的标识：先取出 `id[p]` 和 `id[q]`，若相等则什么都不做，否则扫描整个数组，把所有值等于 `id[p]` 的项改为 `id[q]`。一次 union 至少需要 $N$ 次数组访问，$N$ 次 union 的总代价约为 $N^2$，问题出在 union 太贵。

### quick-union

quick-union 算法将每个等价类表示为一棵树，`id[]` 数组记录每个触点的父触点，根触点的父触点是它自己。find 从触点出发沿父链接向上走到根，根的下标就是分量标识符；union 只需修改一个链接，把一棵树的根指向另一棵树的根。相比 quick-find，union 的代价从重写整个数组降到一次赋值。

![quick-union 用父链接把 id 数组表示成一片森林](/image/post/study/algorithm/lec01/quick-union-forest.webp)

代价转移到了 find：树的形状完全由 union 的顺序决定，可能严重失衡。极端情况下整棵树退化成一条链，find 需要访问 $N$ 个节点，$N$ 次 union 的总代价仍然是 $N^2$ 量级。

### weighted quick-union

quick-union 合并时可能把大树挂到小树的根下面，大树中所有节点的深度因此增加 1。加权策略在 union 前比较两棵树的大小，总是把小树的根挂到大树的根下面，实现上需要额外记录每棵树的节点数。

![加权 quick-union 总是将小树连接到大树](/image/post/study/algorithm/lec01/weighted-quick-union.webp)

一个节点的深度增加，当且仅当它所在的树作为小树被挂到了另一棵树上，而每次发生这种事，它所在树的节点总数至少翻倍。节点总数从 1 增长到 $N$ 最多翻倍 $\lg N$ 次，因此任意节点的深度不超过 $\lg N$，find 和 union 的最坏代价是 $O(\lg N)$。

### 路径压缩

路径压缩在 find 追根的过程中，把途经的节点直接挂到根上。这次 find 的代价没有减少，但树被压得更平，以后再查这些节点会更快。

路径压缩可以叠加在 quick-union 或加权 quick-union 上。加权 quick-union 加上路径压缩后，$M$ 次操作的总代价约为 $M \lg^* N$，其中 $\lg^* N$ 表示对 $N$ 反复取以 2 为底的对数直到结果不大于 1 所需的次数，它增长极其缓慢，对任何实际规模的 $N$ 都不超过 5，单次操作近乎常数时间。课程只给出这个结论，证明超出范围。

## 复杂度小结

| 实现 | find | union | $N$ 次 union 的代价 |
| :--- | :--- | :--- | :--- |
| quick-find | $O(1)$ | $O(N)$ | $O(N^2)$ |
| quick-union | $O(N)$ | $O(N)$ | $O(N^2)$ |
| weighted quick-union | $O(\lg N)$ | $O(\lg N)$ | $O(N \lg N)$ |
| weighted + 路径压缩 | 近乎 $O(1)$ | 近乎 $O(1)$ | 近乎 $O(N)$ |

## 应用

渗透（percolation）是并查集的典型应用：在一个 $N \times N$ 的方格中随机打开格子，当顶行和底行之间存在一条由打开格子组成的路径时，系统发生渗透。每打开一个格子就把它与四邻的开放格子 union，检查渗透只需比较两个虚拟触点的 find 结果，$M$ 次操作的总代价接近线性。
