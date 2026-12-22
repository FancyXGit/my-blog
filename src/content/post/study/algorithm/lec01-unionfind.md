---
title: "并查集"
publishDate: "2026-12-12"
updatedDate: "2026-12-22"
description: "动态连通性问题，quick-find、quick-union、加权 quick-union 与路径压缩的原理和复杂度分析"
seriesId: algorithm
orderInSeries: 1
tags: ["学习", "笔记", "算法", "并查集"]
---

## 概念

并查集解决动态连通性问题：有 $N$ 个元素，不断连接其中任意两个，同时查询两个元素是否相连。这里的“相连”是等价关系，满足三条性质：

- 自反：`p` 与 `p` 相连
- 对称：`p` 与 `q` 相连，则 `q` 与 `p` 相连
- 传递：`p` 与 `q` 相连、`q` 与 `r` 相连，则 `p` 与 `r` 相连

因此并查集实质上把元素划分成若干不相交的集合（等价类）：同一集合内任意两元素相连，不同集合间互不相连。

## API

| `public class UF` | | | |
| :--- | :--- | :--- | :--- |
| `UF` | `UF(int N)` | 以整数标识（0 到 N-1）初始化 N 个触点 |
| `void` | `union(int p, int q)` | 在 p 和 q 之间添加一条连接 |
| `int` | `find(int p)` | p（0 到 N-1）所在的分量的标识符 |
| `boolean` | `connected(int p, int q)` | 如果 p 和 q 存在于同一个分量中则返回 true |
| `int` | `count()` | 连通分量的数量 |

## 算法演进

不同实现的区别在于如何表示等价类，这直接决定了 `find` 和 `union` 各自的开销。下面按改进顺序介绍四种实现。

### quick-find

`id[]` 以触点为下标、分量标识符为值，同一等价类的触点取值相同。`find` 只需读一次数组，判断连通只需比较 `id[p]` 和 `id[q]`，都是常数时间。

代价全落在 `union(p, q)` 上：若 `id[p] != id[q]`，必须扫描整个数组，把所有等于 `id[p]` 的项改成 `id[q]`。单次 `union` 至少访问 $N$ 个元素，$N$ 次 `union` 达到 $O(N^2)$。

### quick-union

quick-union 把每个等价类组织成一棵树：`id[]` 记录父触点，根指向自己。`find` 沿父链接一路走到根，根下标就是分量标识符；`union` 只需把一棵树的根挂到另一棵树的根下，从重写整个数组降为一次赋值。

![quick-union 用父链接把 id 数组表示成一片森林](/image/post/study/algorithm/lec01/quick-union-forest.webp)

但树的形状完全取决于合并顺序。若依次执行 `union(0, 1)`、`union(1, 2)`、`union(2, 3)`，每次把旧根挂到新节点下，树会退化成单链，`find(0)` 需走 $N$ 步，最坏情况下 $N$ 次 `union` 仍是 $O(N^2)$。

### weighted quick-union

为避免把大树挂到小树下导致整棵树深度增加，加权策略额外维护每棵树的节点数，合并时总是把小树的根接到大树的根下。

![加权 quick-union 总是将小树连接到大树](/image/post/study/algorithm/lec01/weighted-quick-union.webp)

某个节点的深度加 1，当且仅当它所在的树作为小树被合并，此时新树规模至少翻倍。从 1 翻倍到 $N$ 最多 $\lg N$ 次，因此任意节点深度不超过 $\lg N$，`find` 和 `union` 最坏都是 $O(\lg N)$。

### 路径压缩

路径压缩在 `find` 追根时顺手把路径上的节点压扁，让后续查询更快。我的 `UF` 实现在加权 quick-union 基础上采用**路径减半**：

```java
public int find(int p) {
    validate(p);

    while (data[p] != p) {
        data[p] = data[data[p]];
        p = data[p];
    }
    return p;
}
```

每次迭代把 `p` 的父指针直接改指向祖父节点，再跳到这个新的父节点继续向上。树根不变，但单次循环跳过两层，不用像教材写法那样先找到根再遍历一遍路径。

:::note
加权 quick-union 叠加路径压缩后，$M$ 次操作的总代价约为 $M \lg^* N$。$\lg^* N$ 是对 $N$ 反复取 $\log_2$ 直到结果 $\le 1$ 的次数，对任何实际规模的 $N$ 都不超过 5，单次操作近乎 $O(1)$（证明超出课程范围）。
:::

## 复杂度小结

| 实现 | find | union | $N$ 次 union 的代价 |
| :--- | :--- | :--- | :--- |
| quick-find | $O(1)$ | $O(N)$ | $O(N^2)$ |
| quick-union | $O(N)$ | $O(N)$ | $O(N^2)$ |
| weighted quick-union | $O(\lg N)$ | $O(\lg N)$ | $O(N \lg N)$ |
| weighted + 路径压缩 | 近乎 $O(1)$ | 近乎 $O(1)$ | 近乎 $O(N)$ |

## 应用

渗透（percolation）是典型应用：在 $N \times N$ 网格中随机打开格子，顶行与底行之间出现开放路径即发生渗透。每打开一个格子，就把它与上下左右相邻的开放格子 `union`；判断渗透只需看分别连接顶行和底行的两个虚拟触点是否 `connected`，$M$ 次操作总代价接近线性。
