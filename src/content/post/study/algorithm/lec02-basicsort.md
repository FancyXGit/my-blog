---
title: "基础排序"
publishDate: "2026-12-12"
updatedDate: "2026-12-22"
description: "选择排序、插入排序、希尔排序的原理、操作计数、稳定性分析与复杂度对比"
seriesId: algorithm
orderInSeries: 2
tags: ["学习", "笔记", "算法", "排序"]
---

## 排序的基本操作

初等排序作用在数组上，代价可以拆成**比较**和**交换**两类基本操作来衡量。交换封装成 `swap(array, i, j)`，比较则支持元素自身的自然序（`Comparable`）或外部传入的定制序（`Comparator`）：

```java
public static <T extends Comparable<? super T>> void sort(T[] array) {
    sort(array, Comparator.naturalOrder());
}

public static <T> void sort(T[] array, Comparator<? super T> cmp) { ... }
```

第一个入口委托给第二个。类型参数写成 `T extends Comparable<? super T>` 而非 `T extends Comparable<T>`，是为了兼容继承关系：例如 `Animal` 实现了 `Comparable<Animal>`，`Dog` 继承 `Animal` 后无需重新实现接口也能直接调用 `sort(dogs)`；`Comparator<? super T>` 同理，允许用 `Comparator<Animal>` 比较 `Dog[]`。

:::note
Java 泛型在运行时擦除，不能写 `new T[]`。课程代码采用 `(T[]) new Comparable[n]` 强制转换，类型约束保证了元素都能放进 `Comparable[]`，代价只是一个 unchecked 警告。
:::

**稳定性**指相等元素的相对次序在排序后保持不变（如 $2a$ 仍在 $2b$ 前面），在记录带附加字段、需要保留上一轮排序结果时很关键。本讲三个算法都只需常数额外空间，都是原地排序。

## 选择排序

每趟从 `array[i..n-1]` 中找最小元素，与位置 `i` 交换，使 `array[0..i]` 就位：

```java
public static <T> void sort(T[] array, Comparator<? super T> cmp) {
    int n = array.length;
    for (int i = 0; i < n; i++) {
        int min = i;
        for (int j = i + 1; j < n; j++) {
            if (less(array[j], array[min], cmp)) {
                min = j;
            }
        }
        swap(array, i, min);
    }
}
```

即使 `min == i` 也直接交换，不用特判。

![选择排序的轨迹：黑色为本趟考察的元素，红色为 a[min]，灰色为已就位部分](/image/post/study/algorithm/lec02/selection-sort-trace.webp)

- **复杂度**：第 $i$ 趟比较 $n - i - 1$ 次，总比较恒为 $N(N-1)/2$，与输入完全无关，数组已然有序也要做满 $O(N^2)$。但交换每趟至多一次，总共至多 $N - 1$ 次，在交换代价远高于比较的场景（如大记录）反而是优势。
- **稳定性**：不稳定。反例 $[2a,\ 2b,\ 1]$ 第一趟把 $1$ 和 $2a$ 交换得到 $[1,\ 2b,\ 2a]$，$2a$ 与 $2b$ 次序颠倒。

## 插入排序

维护一段有序的左前缀，从下标 1 开始依次把当前元素向左交换，直到遇到不大于自己的元素或到达数组开头：

```java
public static <T> void sort(T[] array, Comparator<? super T> cmp) {
    for (int i = 1; i < array.length; i++) {
        for (int j = i; j > 0 && less(array[j], array[j - 1], cmp); j--) {
            swap(array, j, j - 1);
        }
    }
}
```

![插入排序的轨迹：红色为当前的 key a[j]，黑色为右移一位的元素，灰色为未动的元素](/image/post/study/algorithm/lec02/insertion-sort-trace.webp)

**逆序对**指前后顺序颠倒的一对元素。每次相邻交换恰好消除一个逆序对，有序数组没有逆序对，所以**交换次数等于初始逆序对数**，每趟再多出一次停下来的比较：

- 有序数组：$N - 1$ 次比较、$0$ 次交换，时间 $O(N)$。
- 倒序数组：比较和交换都达到 $N(N-1)/2$。
- 部分有序数组：逆序对线性级，配合很小的常数开销，小数组下是首选（归并和快排会在子数组足够小时切换到它）。

**稳定性**：稳定。内层循环只在严格小于前一个元素时继续，遇到相等就停下，相对次序不会改变。

:::tip
优化版 `InsertionX` 先把最小元素换到队首充当哨兵，去掉内层 `j > 0` 检查；再用逐个后移代替逐项交换以减少赋值次数。若整趟遍历未发生交换，说明数组已然有序，可直接提前返回。
:::

## 希尔排序

插入排序慢在每次只能交换相邻元素、一次消除一个逆序对。希尔排序取一个递减的增量序列 $h$，每趟做 **h-sorting**——让所有相隔 $h$ 的元素有序，也就是让 $h$ 条交错子序列各自做插入排序。最后 $h = 1$ 时就是普通插入排序，但此时逆序对已大幅减少，跑起来接近线性。

![希尔排序的轨迹：13-sort、4-sort、1-sort 每遍之后的数组内容](/image/post/study/algorithm/lec02/shellsort-trace.webp)

实际实现不会逐条把子序列抽出来排，而是用带步长 $h$ 的循环让它们同步推进：以 `h = 4` 为例，`i` 从 4 扫到末尾，依次把下标 4、5、6、7、8… 插回各自所属的子序列。

![h=4 时的分组：16 个元素按步长 4 分成 4 条交错子序列，4-sort 后每条内部有序](/image/post/study/algorithm/lec02/shellsort-h4-groups.webp)

下面的实现用后移代替逐项交换，增量采用 `3x + 1` 序列（$1, 4, 13, 40, \dots$）：

```java
public static <T> void sort(T[] array, Comparator<? super T> cmp) {
    int h = 1;
    while (h < array.length / 3) {
        h = h * 3 + 1;
    }
    while (h >= 1) {
        for (int i = h; i < array.length; i++) {
            int j = i;
            T target = array[j];
            while (j >= h && less(target, array[j - h], cmp)) {
                array[j] = array[j - h];
                j -= h;
            }
            array[j] = target;
        }
        h /= 3;
    }
}
```

这里先把待插元素暂存到 `target`，沿步长 $h$ 把更大的元素右移空出位置，循环结束后一次写入 `target`，避免反复交换。

![希尔排序的详细轨迹：13-sort、4-sort、1-sort 的每一次插入，4-sort 中四条子序列交错推进](/image/post/study/algorithm/lec02/shellsort-insertion-trace.webp)

- **复杂度**：依赖增量序列，`3x + 1` 序列的最坏情况为 $\Theta(N^{3/2})$；最优增量序列仍是开放问题。代码只比插入排序多几行且无需额外空间，在几万规模的数组上有实用价值。
- **稳定性**：不稳定。单条子序列内部稳定，但不同子序列中的相等元素可能在跨步移动时互相越过。

## 小结

| 算法 | 比较 | 交换/移动 | 时间 | 稳定 |
| :--- | :--- | :--- | :--- | :--- |
| 选择排序 | 恒为 $N(N-1)/2$ | $N-1$，最少 | $\Theta(N^2)$，与输入无关 | 不稳定 |
| 插入排序 | 逆序对数 $+N$ | 逆序对数 | $\Theta(N^2)$，部分有序时近 $O(N)$ | 稳定 |
| 希尔排序（3x+1） | 依赖增量序列 | 依赖增量序列 | 最坏 $\Theta(N^{3/2})$ | 不稳定 |
