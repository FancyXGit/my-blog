---
title: "优先队列"
publishDate: "2026-12-17"
updatedDate: "2026-12-22"
description: "优先队列的 API 与应用、完全二叉树和数组表示、上浮与下沉的不变式分析、原地堆排序"
seriesId: algorithm
orderInSeries: 5
tags: ["学习", "笔记", "算法", "优先队列", "堆"]
---

## 优先队列 API 与实现对比

很多场景不需要全局有序，只需要反复取出当前最大（或最小）的元素，比如事件驱动模拟、任务调度、Top-$M$ 筛选，以及 Dijkstra / Prim 图算法。最大优先队列（`MaxPQ`）的 API 如下，`MinPQ` 只需反转比较方向：

| `public class MaxPQ<Key>` | | |
| :--- | :--- | :--- |
| `MaxPQ()` | | 创建一个空优先队列 |
| `void` | `insert(Key v)` | 插入一个键 |
| `Key` | `max()` | 返回最大的键，不删除 |
| `Key` | `delMax()` | 删除并返回最大的键（空队列抛 `NoSuchElementException`） |
| `boolean` | `isEmpty()` | 队列是否为空 |
| `int` | `size()` | 队列中的键的数量 |

用无序或有序数组实现，总有一端是线性的；二叉堆把 `insert` 和 `delMax` 都压到对数级：

| 实现 | `insert` | `delMax` | `max` |
| :--- | :--- | :--- | :--- |
| 无序数组 | $O(1)$ | $O(N)$ | $O(N)$ |
| 有序数组 | $O(N)$ | $O(1)$ | $O(1)$ |
| 二叉堆 | $O(\log N)$ | $O(\log N)$ | $O(1)$ |

## 完全二叉树与数组表示

二叉堆是一棵满足**堆序**的完全二叉树：除最后一层外全满，最后一层从左到右连续排列，且每个节点都不小于它的两个孩子（最大堆）。

完全二叉树无需左右指针，按层序从 **1** 开始编号直接存入数组（`pq[0]` 留空）：

![完全二叉树与数组表示：层序编号 1 到 11 对应数组下标，每个节点连着它的两个孩子](/image/post/study/algorithm/lec05/array-representation.webp)

由此直接得到：

- 节点 $k$ 的父节点是 $\lfloor k/2 \rfloor$，左右孩子是 $2k$ 和 $2k+1$。
- $N$ 个节点的树高不超过 $\lfloor \lg N \rfloor$。
- 下标大于 $\lfloor N/2 \rfloor$ 的节点都是叶子，`1..⌊N/2⌋` 至少有一个左孩子。

堆序只是局部约束，兄弟之间没有顺序保证；但也正因如此，插入或删除只破坏一条根到叶的路径，沿路径修复即可。

## 上浮与下沉

### 插入与上浮 swim

新元素放到数组末尾 `pq[++n]`，形状仍是完全二叉树，唯一可能破坏堆序的是它和父节点之间的边。通过不断与父节点交换向上恢复，即上浮（`swim`）。

![插入元素：S 放到末尾后比父节点 H 大，沿着 H、P 依次交换上浮，直到父节点 T 不小于 S 为止](/image/post/study/algorithm/lec05/insert.webp)

`swim(k)` 维持以下不变式：

- 以 `k` 为根的子树是最大堆；
- 除 `k` 与其父节点之间的边外，其余边都满足堆序。

每次交换后，原父节点落到 `k` 处，它原本就不小于子树里的所有老节点，因此以 `k` 为根的子树仍是堆；违例只向上移到新的父边。到达根（`k == 1`）或不再大于父节点时终止，整棵树恢复最大堆。

```java
public void insert(Key v) {
    pq[++n] = v;
    swim(n);
}

private void swim(int k) {
    while (k > 1 && less(k / 2, k)) {
        exch(k / 2, k);
        k = k / 2;
    }
}
```

### 删除最大值与下沉 sink

删除堆顶 `pq[1]` 时，把末尾元素 `pq[n]` 换到根上并将 `n` 减一。树形保持完全二叉树，左右子树仍是堆，唯一可能违例的是新根与它的孩子之间。让它不断与**较大的孩子**交换向下移动，即下沉（`sink`）。

![删除最大元素：删除根 T，把末尾的 H 换到根上，H 比孩子小，依次与较大的孩子 S、P、I 交换，到达叶子后堆恢复](/image/post/study/algorithm/lec05/delete.webp)

`sink(k)` 维持以下不变式：

- 以 `k` 的两个孩子为根的子树都是最大堆；
- 除 `k` 与其孩子之间的边外，其余边都满足堆序。

:::note
必须和**较大的孩子**交换：较大的孩子换上来后既不小于自己的孩子，也不小于兄弟，当前子树立刻恢复堆序；若和较小的孩子交换，较大的孩子仍可能压过新根。
:::

```java
public Key delMax() {
    if (isEmpty()) throw new NoSuchElementException("Priority queue underflow");
    Key max = pq[1];
    exch(1, n--);
    sink(1);
    pq[n + 1] = null; // 避免游离引用
    return max;
}

private void sink(int k) {
    while (2 * k <= n) {
        int j = 2 * k;
        if (j < n && less(j, j + 1)) j++;
        if (!less(k, j)) break;
        exch(k, j);
        k = j;
    }
}
```

`n = 1` 时 `exch(1, n--)` 是空操作且 `sink` 直接退出，无需特判。`insert` 和 `delMax` 最坏都是 $O(\log N)$；`delMax` 每层最多比较两次，总计至多约 $2\lg N$ 次比较、$\lg N$ 次交换。实际工程中配合动态扩缩容，摊还代价仍为 $O(\log N)$。

## 堆排序

把待排序数组直接视为 1 下标的完全二叉树（`less` 和 `exch` 访问时下标减一），就能原地完成排序，额外空间 $O(1)$：

```java
public static <T> void sort(T[] array, Comparator<? super T> cmp) {
    int n = array.length;
    for (int k = n / 2; k >= 1; k--) {     // 构造堆
        sink(array, k, n, cmp);
    }
    int k = n;
    while (k > 1) {                         // 排序阶段
        exch(array, 1, k--);
        sink(array, 1, k, cmp);
    }
}

private static <T> void sink(T[] array, int k, int n, Comparator<? super T> cmp) {
    while (2 * k <= n) {
        int j = 2 * k;
        if (j < n && less(array, j, j + 1, cmp)) j++;
        if (!less(array, k, j, cmp)) break;
        exch(array, k, j);
        k = j;
    }
}
```

这里的 `sink` 多了边界参数 `n`，只在 `1..n` 范围内下沉。

### 原地建堆：$O(N)$

叶子节点（下标 `> n / 2`）本身就是堆，所以从 `k = n / 2` 倒序 `sink` 到 `1`。处理 `k` 时，`2k` 和 `2k + 1` 的子树都已建好，正好满足 `sink` 的不变式前提。

![堆排序示意：左列从 sink(5, 11) 倒序处理到 sink(1, 11) 构造出堆，右列反复把堆顶换到末尾并对新堆顶下沉，得到升序结果](/image/post/study/algorithm/lec05/heapsort.webp)

建堆不是 $O(N\log N)$，而是线性时间：绝大多数节点都在底层，高度为 $h$ 的节点至多有 $N/2^{h+1}$ 个，每个最多下沉 $h$ 层，求和得：

$$\sum_{h \ge 0} h \cdot \frac{N}{2^{h+1}} = N \sum_{h \ge 0} \frac{h}{2^{h+1}} = N$$

总交换次数不超过 $N$，总比较次数不超过 $2N$。

### 排序阶段

排序循环维持以下不变式：设当前堆大小为 `k`，逻辑位置 `1..k` 是最大堆，保存最小的 `k` 个未就位元素；`k + 1..n` 已升序排好，是最大的 `n - k` 个元素。

每轮 `exch(array, 1, k--)` 把堆顶放到位置 `k`，后缀向左扩充一格；接着 `sink(array, 1, k, cmp)` 恢复 `1..k` 的堆序。`k = 1` 时整个数组升序。

![堆排序完整轨迹：上半部分构造堆 k 从 5 到 1，下半部分排序阶段 N 从 10 降到 1，灰色为已就位的后缀，最终得到 A E E L M O P R S T X](/image/post/study/algorithm/lec05/heapsort-trace.webp)

排序阶段共取出 $n - 1$ 次最大值，加上线性建堆，总时间 $\Theta(N\log N)$，额外空间 $\Theta(1)$。

堆排序**不稳定**，远距离交换会打乱相等元素的次序。反例：`[2a, 2b, 1]` 已是最大堆，首轮把 `2a` 和末尾 `1` 交换得到 `[1, 2b, 2a]`，最终结果为 `[1, 2b, 2a]`，`2a` 跑到了 `2b` 后面。

实际运行中，由于父子下标跨度按 2 倍增长导致缓存不友好、且下沉每层需两次比较，堆排序通常比随机快排慢；它的不可替代性在于同时保证最坏 $O(N\log N)$ 和原地 $O(1)$ 空间。

## 对比

| 算法 | 最坏时间 | 平均时间 | 额外空间 | 稳定 |
| :--- | :--- | :--- | :--- | :--- |
| 归并排序 | $\Theta(N \log N)$ | $\Theta(N \log N)$ | $\Theta(N)$ | 稳定 |
| 快速排序 | $\Theta(N^2)$，随机化后高概率 $\Theta(N \log N)$ | $\Theta(N \log N)$ | 平均 $\Theta(\log N)$ 栈，最坏 $\Theta(N)$ 栈 | 不稳定 |
| 堆排序 | $\Theta(N \log N)$ | $\Theta(N \log N)$ | $\Theta(1)$ | 不稳定 |
