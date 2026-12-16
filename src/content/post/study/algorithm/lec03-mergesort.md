---
title: "归并排序"
publishDate: "2026-12-12"
updatedDate: "2026-12-16"
description: "分治与递归正确性的归纳论证、归并算法细节、自顶向下与自底向上实现对比，以及归并的小优化"
seriesId: algorithm
orderInSeries: 3
tags: ["学习", "笔记", "算法", "排序"]
---

## 分治思想

上一讲的排序要么逐个比较相邻元素，要么按固定步长跳跃插入。归并排序换了一种思路：把数组切成两半，各自排好，再把两个有序的半边合并成一个有序的整体。两半继续用同样的方法切分，递归到区间里只剩一个元素为止。

这种策略叫分治（divide and conquer）：把问题划分成同类型的更小子问题递归求解，再合并结果。主要工作都集中在合并这一步，递归骨架只有几行代码。下面先讲怎么确认递归是正确的，再讲归并算法本身。

## 正确性

验证递归函数不能靠把递归树一层层展开检查，调用次数随 $N$ 成倍增长。可行的方法是数学归纳法：先给递归函数写一条契约，再分两步验证它。

`sortHelper(array, cmp, low, high)` 的契约是：调用返回时 `array[low..high]` 变为升序，区间外的元素不动。验证分两步。

基态：`high <= low` 时区间长度为 0 或 1。单个元素天然有序，空区间无事可做，直接 `return` 就满足契约。

:::note
条件写成 `high <= low` 而不是 `high == low`，是为了同时覆盖空区间：空数组进入排序时 `high = -1`，用 `==` 判断不出来。
:::

归纳步：假设契约对任何比 `[low, high]` 短的区间都成立。`mid` 把区间切成两个更短的子区间，两次递归调用按归纳假设把左右半排好；归并算法能把任意两个有序区间合并成有序的整体（下一节说明），所以契约对 `[low, high]` 成立。

基态和归纳步都成立，契约在任意深度都成立，递归就是正确的。这条契约还可以直接写进代码：在 merge 前加两条 `isSorted` 前置断言、merge 后加一条后置断言，用 `java -ea` 运行，契约一旦被破坏就会报错，正文的代码里就不重复这些断言了。

## 归并算法

归并把 `array[low..mid]` 和 `array[mid+1..high]` 两个有序段合并成 `array[low..high]` 一个有序段，代码如下：

```java
private static <T> void mergeArray(T[] array, int low, int mid, int high, Comparator<? super T> cmp, T[] buf){
    for (int k = low; k <= high; k++){         // [1] 复制到 buf
        buf[k] = array[k];
    }

    int i = low, j = mid + 1;                  // [2] 两个指针
    for (int k = low; k <= high; k++){         // [3] 归并回 array
        if      (i > mid)                     array[k] = buf[j++];
        else if (j > high)                    array[k] = buf[i++];
        else if (less(buf[j], buf[i], cmp))   array[k] = buf[j++];
        else                                  array[k] = buf[i++];  // [4] 相等取左半
    }
}
```

**[1]** 归并的结果要写回 `array[low..high]`，而写入位置会追上还没被取走的元素，直接从 `array` 读会覆盖掉未比较的元素。先把源区间复制到 `buf`，从 `buf` 读、往 `array` 写，两边互不干扰。这也是归并排序需要 $\Theta(N)$ 额外空间的来源。

**[2]** 指针 `i`、`j` 分别指向左右两半还没处理的最小元素。循环维持一个不变式：`array[low..k)` 已经填好并且有序，是原区间里最小的 $k - low$ 个元素；剩余元素中最小的那个一定在 `buf[i]` 或 `buf[j]` 中。

**[3]** 四个分支按顺序处理：左半用完，把右半剩余的全部抄过去；右半用完，把左半剩余的全部抄过去；两边都还有元素时比较，较小的写入 `array[k]`。每轮 `k` 前进一格，两个指针只前进不后退，不变式一直成立，循环结束时整个区间有序。

**[4]** 归并排序稳定的关键在于这一支：合并遇到相等元素时取左半。左半的元素在原数组中本来就排在前面，相等时让它先出去，相对次序就能保持。第三分支写成 `less(buf[j], buf[i])`，只有右边的元素严格更小时才先取右边；如果反过来写成 `less(buf[i], buf[j])`，相等时就轮到右半先出，稳定性丢失。

合并 $m + n$ 个元素时，每比较一次至少有一个元素就位，最后一次不需要比较，所以比较次数至多 $m + n - 1$ 次；移动次数是复制到 `buf` 的 $m + n$ 次加上写回 `array` 的 $m + n$ 次。下图是 `E E G M R` 和 `A C E R T` 合并的完整轨迹，`i`、`j` 两列对应代码里的两个指针：

![归并轨迹：E E G M R 与 A C E R T 合并为 A C E E E G M R R T，i、j 列标出两个指针的推进过程](/image/post/study/algorithm/lec03/merge-trace.webp)

## 自顶向下

把契约和归并拼起来就是完整的递归：

```java
private static <T> void sortHelper(T[] array, Comparator<? super T> cmp, int low, int high, T[] buf){
    if (high <= low) return;                        // [1] 基态
    int mid = low + (high - low) / 2;               // [2] 防溢出
    sortHelper(array, cmp, low, mid, buf);          // [3] 左半有序
    sortHelper(array, cmp, mid + 1, high, buf);     // [4] 右半有序
    mergeArray(array, low, mid, high, cmp, buf);    // [5] 合并为整体有序
}

public static <T> void sort(T[] array, Comparator<? super T> cmp){
    @SuppressWarnings("unchecked")
    T[] buf = (T[]) new Object[array.length];       // [6] buf 只分配一次
    sortHelper(array, cmp, 0, array.length - 1, buf);
}
```

**[1]**、**[3]**、**[4]**、**[5]** 和上一节的归纳论证一一对应。

**[2]** 用 `low + (high - low) / 2` 代替 `(low + high) / 2`。数组长度很大时 `low + high` 可能溢出成负数，`mid` 随之计算错误，递归无法收敛。

**[6]** 在入口处把 `buf` 分配好传下去，每次归并共用同一个数组，避免在每个 merge 里重复 new。

递归的执行顺序如下图。左侧调用列表的缩进就是递归深度，右侧数组是那次 merge 之后的状态。第一行 `merge(a, 0, 0, 1)` 合并 `[0, 0]` 和 `[1, 1]` 两个长度为 1 的区间：基态先返回，merge 再收尾，契约论证的两步在轨迹里都能对上；从下往上看，整个数组由长度 1、2、4、8 的区间逐层拼成。

![自顶向下归并排序轨迹：左侧缩进列表是递归调用顺序，右侧为每次归并后的数组状态](/image/post/study/algorithm/lec03/top-down-trace.webp)

复杂度按层统计。同一层的所有归并处理的区间互不重叠，长度总和为 $N$，每层比较至多 $N$ 次，移动约 $2N$ 次（复制进 `buf` 加写回）。递归树大约有 $\lg N$ 层，总比较次数在 $\frac{1}{2}N\lg N$ 和 $N\lg N$ 之间，最好情况和最坏情况同阶，都是 $\Theta(N\log N)$，额外空间 $\Theta(N)$。和上一讲最坏 $\Theta(N^{3/2})$ 的希尔排序相比，归并排序第一次把最坏情况压到了 $N\lg N$，代价是线性空间。

## 自底向上

自顶向下从整个数组递归切到单元素，再逐层归并上来。自底向上把顺序反过来：不用递归，从长度为 1 的区间开始成对归并，每轮把区间长度翻倍，用循环扫完整个数组。

```java
public static <T> void sort(T[] array, Comparator<? super T> cmp){
    int n = array.length;
    @SuppressWarnings("unchecked")
    T[] buf = (T[]) new Object[n];
    for (int len = 1; len < n; len *= 2){                   // len 是每段的长度
        for (int low = 0; low + len < n; low += 2 * len){   // [1]
            int mid = low + len - 1;
            int high = Math.min(low + 2 * len - 1, n - 1);  // [2]
            mergeArray(array, low, mid, high, cmp, buf);
        }
    }
}
```

**[1]** 条件 `low + len < n` 保证右半至少有一个元素，`mid + 1` 不会越界。如果只剩左半没有归并对象，直接跳过。

**[2]** 数组尾部凑不满 $2 \times len$ 时，`high` 截断在 `n - 1`。merge 和自顶向下的完全相同。

![自底向上归并排序轨迹：sz 按 1、2、4、8 翻倍，每轮把整个数组归并一遍](/image/post/study/algorithm/lec03/bottom-up-trace.webp)

对照两张轨迹图：两种做法归并的区间集合完全一样，只是顺序不同。自顶向下先把左子树内部全部归并完才轮到右子树，自底向上把当前长度的归并对全数组扫一遍再翻倍。比较次数、移动次数、复杂度都一样。

自底向上通常更好。自顶向下约要做 $2N$ 次递归调用，递归树有 $N$ 个叶子和 $N-1$ 个内部节点，其中大半落在长度 1、2 的区间上，进去就返回，白白付出压栈、弹栈的开销；自底向上把归并全部放进两层循环，这部分成本为零，也没有栈溢出的风险。缓存方面，自顶向下先做子树，相邻的归并反复使用同一段小区间，局部性确实更好；但数组很大时，靠近根部的子树本身就远超缓存容量，命中优势只在贴近叶子的几层成立，抵不过省下来的调用开销。归并顺序由循环显式控制，代码也更直观，外排序和自然归并排序采用的就是这种自底向上的形式。

## 小优化

教材的 `MergeX` 在自顶向下的骨架上加了几个优化，我的 `Merge` 实现里也用了一部分，思路值得记一下。

小数组切换插入排序。区间长度不超过 `CUTOFF` 时停止递归，直接插入排序（教材取 7，实践中 7 到 16 都常见，我的实现取 15）：

```java
if (high - low + 1 <= CUTOFF){
    insertionSort(array, low, high, cmp);
    return;
}
```

递归树下半部分是大量的小区间，归并的复制和循环在这种规模下的开销反而比插入排序的几行代码大，上一讲已经说过插入排序是小数组的首选。

已经有序时跳过归并。`array[mid] <= array[mid + 1]` 说明左半的最大值不大于右半的最小值，两段拼起来本身就有序，不需要再归并：

```java
if (!less(array[mid + 1], array[mid], cmp)){
    // array[mid] <= array[mid + 1]
    return;
}
```

代价只有一次比较，近乎有序的输入因此接近线性。

只拷贝左半剩余元素。标准写法在循环结束后会把左右两半剩余的元素都抄回去，实际上右半剩余的不用抄：左半用完时右半还没处理的元素，在 `array` 中的位置和它们最终应该在的位置恰好重合，`array` 里存放的就是这些元素，保持不动即可，代码里只保留拷贝左半剩余的循环。

教材的 `MergeX` 还做了一个减少移动次数的优化：把函数签名改成 `sort(src, dst, ...)`，每层递归把 `src`、`dst` 的角色对调，归并结果直接写进下一层的源数组，"复制到 aux"这一步整个省掉，总移动次数大约从 $6N\lg N$ 降到 $3N\lg N$。

## 小结

| 算法 | 比较 | 时间（最坏） | 额外空间 | 稳定 |
| :--- | :--- | :--- | :--- | :--- |
| 选择排序 | 恒为 $N(N-1)/2$ | $\Theta(N^2)$ | $O(1)$ | 不稳定 |
| 插入排序 | 逆序对数 $+N$ | $\Theta(N^2)$ | $O(1)$ | 稳定 |
| 希尔排序（3x+1） | 依赖增量序列 | $\Theta(N^{3/2})$ | $O(1)$ | 不稳定 |
| 归并排序 | $\frac{1}{2}N\lg N \sim N\lg N$ | $\Theta(N\log N)$ | $\Theta(N)$ | 稳定 |

归并排序对输入不敏感，最好和最坏都是 $\Theta(N\log N)$，并且保持了稳定性，付出的代价是线性额外空间。下一讲的快速排序平均也是 $N\lg N$，额外空间降到对数级，这两种思路在实际排序中用得都很多。
