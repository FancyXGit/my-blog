---
title: "快速排序"
publishDate: "2026-12-12"
updatedDate: "2026-12-22"
description: "正确性的归纳论证、双指针划分的不变式详解、重复元素处理与随机化、三路划分"
seriesId: algorithm
orderInSeries: 4
tags: ["学习", "笔记", "算法", "排序"]
---

## 核心思路与正确性

快速排序和归并排序都是分治，但顺序相反：归并先递归排好两半再合并，快排先做一次**划分**把基准放到最终位置（左边都不大于它，右边都不小于它），再分别递归左右两段。全程原地交换，不需要辅助数组；代价是划分未必均衡，性能取决于输入。

入口方法负责启动（实际使用时应在入口先随机打乱数组），核心递归交给私有方法 `sortHelper`：

```java
public static <T> void sort(T[] array, Comparator<? super T> cmp) {
    // 建议在此先随机打乱 array，避免有序输入退化
    sortHelper(array, cmp, 0, array.length - 1);
}

private static <T> void sortHelper(T[] array, Comparator<? super T> cmp, int start, int end) {
    if (start >= end) return;
    int j = partition(array, cmp, start, end);
    sortHelper(array, cmp, start, j - 1);
    sortHelper(array, cmp, j + 1, end);
}
```

`sortHelper(array, cmp, start, end)` 的**契约**是：返回时 `array[start..end]` 升序，区间外元素不变。

- **基态**：`start >= end` 时区间长度为 0 或 1，天然有序，直接返回。
- **归纳步**：假设契约对更短的区间成立。`partition` 返回 `j` 后满足 `array[start..j-1] <= array[j] <= array[j+1..end]`。递归排好 `[start, j - 1]` 和 `[j + 1, end]` 后，左右各自有序且基准恰好夹在中间，整个 `[start, end]` 升序。

:::note
递归边界必须是 `j - 1` 和 `j + 1`，把基准排除在外。否则区间无法严格缩小，只剩基准一个元素时会死循环。
:::

![快速排序执行轨迹：每次划分的 lo、j、hi 与划分后的数组状态，加粗标记基准元素落定的位置](/image/post/study/algorithm/lec04/quicksort-trace.webp)

## 二路划分

取区间首元素 `ref = array[start]` 作基准，用两个指针相向扫描。循环维持以下不变式：

- `[start, i)` 中的元素都满足 `<= ref`
- `(j, end]` 中的元素都满足 `>= ref`
- `[i, j]` 中的元素尚未检查

```java
private static <T> int partition(T[] array, Comparator<? super T> cmp, int start, int end) {
    T ref = array[start];
    int i = start + 1;
    int j = end;

    while (true) {
        while (i <= end && less(array[i], ref, cmp)) i++;
        while (j >= start && greater(array[j], ref, cmp)) j--;
        if (i >= j) break;
        swap(array, i, j);
        i++;
        j--;
    }

    swap(array, start, j);
    return j;
}
```

初始时 `[start, i)` 只有 `array[start]`，`(j, end]` 为空，不变式成立。内层两个 `while` 各自吸收符合条件的元素，停下时若未交错，有 `array[i] >= ref` 且 `array[j] <= ref`，交换并各推进一步后，左右两段继续满足约束、未检查区至少缩短 2，循环必然终止。

退出时 `i >= j`，未检查区为空。因为 `j` 停在 `<= ref` 的元素上（最远退到 `start`，基准本身充当哨兵），交换 `array[start]` 与 `array[j]` 后，`[start, j)` 仍不大于基准，`(j, end]` 仍不小于基准，划分完成。

有三个容易踩坑的细节：

- **右边界 `i <= end` 不能省**：当所有元素都小于基准时，没有它 `i` 会越界；左侧 `j >= start` 则是冗余的，因为 `array[start] == ref` 会自动停住。
- **最后换 `j` 不能换 `i`**：`array[j] <= ref` 可以安全换到左端；`array[i]` 只保证 `>= ref`，若严格大于基准，换到 `start` 会破坏左段条件。
- **相等元素必须停下交换**：如果写成 `<=` / `>=` 放行，全相等数组每轮只能切出一个元素，退化成 $O(N^2)$。停下交换能让相等元素均匀分到两侧，维持对半分。

![划分示意图：切分前基准在 start；切分中左侧已确认 <= ref、右侧已确认 >= ref、中间灰色为未检查，i 与 j 相向移动；切分后基准落在 j](/image/post/study/algorithm/lec04/partition-phases.webp)

## 复杂度与随机化

划分越均衡越快：每次对半分时递归树有 $\lg N$ 层，总比较次数 $C(N) \sim N\lg N$；每次只切出一个元素时退化为 $C(N) \sim N^2/2$。

随机输入下，快排平均比较次数约为 $2N\ln N \approx 1.39N\lg N$，比归并排序多约三成，但原地操作、内层循环常数小、缓存友好，实测通常更快。额外空间只有递归栈，平均 $\Theta(\log N)$，最坏 $\Theta(N)$。

:::note
固定取首元素作基准时，有序输入会稳定触发 $\Theta(N^2)$ 最坏情况。在入口处先做一次线性时间的随机打乱，就能让极端不均衡划分的概率降到极低。
:::

快排**不稳定**：相向交换会让相等元素互相越过。例如 $[2a,\ 3,\ 2b]$ 以 $2a$ 为基准，一轮交换后为 $[2a,\ 2b,\ 3]$，最后基准与 `array[j]` 交换得到 $[2b,\ 2a,\ 3]$。

## 三路划分

二路划分下，等于基准的元素仍会继续参与后续递归。重复键很多时，可以用三路划分（荷兰国旗问题）一次把区间切成 `< ref`、`= ref`、`> ref` 三段，等于段直接退出递归。

三个指针维持四个区域：

- `[low, lt)` 都 `< ref`
- `[lt, i)` 都 `= ref`
- `[i, gt]` 尚未检查
- `(gt, high]` 都 `> ref`

```java
private static <T> Range partition(T[] array, Comparator<? super T> cmp, int low, int high) {
    T ref = array[low];
    int lt = low;
    int i = low + 1;
    int gt = high;

    while (i <= gt) {
        if (less(array[i], ref, cmp)) {
            swap(array, i, lt);
            lt++;
            i++;
        } else if (greater(array[i], ref, cmp)) {
            swap(array, i, gt);
            gt--;
        } else {
            i++;
        }
    }
    return new Range(lt, gt);
}
```

`array[i] < ref` 时，与 `array[lt]` 交换；因为 `array[lt]` 属于等于段（`lt == i` 时是自己），换到 `i` 后已知等于 `ref`，所以 `lt` 和 `i` 可以同时前进。

:::tip
`array[i] > ref` 分支中 `i` 不能自增：从 `gt` 换过来的元素来自未检查区，大小未知，下一轮必须重新检查位置 `i`。
:::

循环在 `i > gt` 时结束，未检查区消失，返回等于段边界 `[lt, gt]`，递归只处理两端：

```java
Range r = partition(array, cmp, low, high);
recursiveSort(array, cmp, low, r.x() - 1);
recursiveSort(array, cmp, r.y() + 1, high);
```

![三路划分示意图：切分中数组分为 < ref、= ref、未检查、> ref 四段，lt、i、gt 三个指针；切分后未检查区消失，等于段整体就位](/image/post/study/algorithm/lec04/three-way-partition.webp)

重复键占主导时，三路划分降为线性时间（全相等数组一趟扫描即结束）；无重复键时，代价与二路划分基本一致。

## 对比

| 算法 | 比较 | 时间（最坏） | 额外空间 | 稳定 |
| :--- | :--- | :--- | :--- | :--- |
| 归并排序 | $\frac{1}{2}N\lg N \sim N\lg N$ | $\Theta(N\log N)$ | $\Theta(N)$ | 稳定 |
| 快速排序 | 平均 $\sim 1.39N\lg N$ | $\Theta(N^2)$，随机化后高概率 $\Theta(N\log N)$ | $\Theta(\log N)$ 栈 | 不稳定 |
