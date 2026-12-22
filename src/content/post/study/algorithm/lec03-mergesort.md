---
title: "归并排序"
publishDate: "2026-12-12"
updatedDate: "2026-12-22"
description: "分治与递归正确性的归纳论证、归并算法细节、自顶向下与自底向上实现对比，以及归并的小优化"
seriesId: algorithm
orderInSeries: 3
tags: ["学习", "笔记", "算法", "排序"]
---

## 分治思想与递归验证

归并排序采用**分治（divide and conquer）**策略：把数组切成两半各自排好，再把两个有序半边合并成一个有序整体，递归到区间只剩一个元素为止。递归骨架只有几行，核心工作都在合并这一步。

验证递归不能靠人肉展开调用树，可行的方法是数学归纳法，按**契约—基态—归纳步**三步走：

1. **契约**：先说清递归函数保证完成什么（例如 `sortHelper(array, cmp, low, high)` 返回时，`array[low..high]` 升序排列，区间外元素不动）。
2. **基态**：验证最小输入下直接返回是否满足契约。
3. **归纳步**：假设对更短的子区间契约已成立，看当前层能否利用递归调用的结果拼出本层契约。

基态和归纳步都成立，契约就在任意递归深度成立。工程上也可以在 `merge` 前后加 `isSorted` 断言，配合 `java -ea` 运行检查契约是否被破坏。

## 归并算法

`mergeArray` 把 `array[low..mid]` 和 `array[mid+1..high]` 两个有序段合并成 `array[low..high]`：

```java
private static <T> void mergeArray(
        T[] array, int low, int mid, int high, Comparator<? super T> cmp, T[] buf) {
    for (int k = low; k <= high; k++) {
        buf[k] = array[k];
    }

    int i = low, j = mid + 1;
    for (int k = low; k <= high; k++) {
        if      (i > mid)                   array[k] = buf[j++];
        else if (j > high)                  array[k] = buf[i++];
        else if (less(buf[j], buf[i], cmp)) array[k] = buf[j++];
        else                                array[k] = buf[i++];
    }
}
```

两个关键细节：

- **必须先复制到 `buf`**：结果直接写回 `array` 时，写指针可能追上还没读取的元素，从 `buf` 读、往 `array` 写才能互不干扰。这也是归并排序 $\Theta(N)$ 额外空间的来源。
- **相等取左半保证稳定**：第三分支写成 `less(buf[j], buf[i], cmp)`，只有右半严格更小时才取右边；相等时走 `else` 取左半（原数组里靠前的元素），相对次序得以保持。若反过来写成 `less(buf[i], buf[j], cmp)`，稳定性就丢了。

循环维持不变式：`array[low..k)` 是原区间最小的 $k - \text{low}$ 个元素且已有序，剩余最小值一定在 `buf[i]` 或 `buf[j]`。合并 $m + n$ 个元素最多比较 $m + n - 1$ 次，移动约 $2(m + n)$ 次（复制进 `buf` 再写回 `array`）。

![归并轨迹：E E G M R 与 A C E R T 合并为 A C E E E G M R R T，i、j 列标出两个指针的推进过程](/image/post/study/algorithm/lec03/merge-trace.webp)

## 自顶向下

公开入口 `sort(array, cmp)` 负责一次性分配辅助数组 `buf`，再委托给私有递归方法 `sortHelper(array, cmp, 0, array.length - 1, buf)`。把 `buf` 放在入口分配并向下透传，可以避免每次 `merge` 重复创建数组。

```java
public static <T> void sort(T[] array, Comparator<? super T> cmp) {
    @SuppressWarnings("unchecked")
    T[] buf = (T[]) new Object[array.length];
    sortHelper(array, cmp, 0, array.length - 1, buf);
}
```

`sortHelper(array, cmp, low, high, buf)` 的契约是：返回时 `array[low..high]` 变为升序，区间外元素不动。

```java
private static <T> void sortHelper(
        T[] array, Comparator<? super T> cmp, int low, int high, T[] buf) {
    if (high <= low) return;
    int mid = low + (high - low) / 2;
    sortHelper(array, cmp, low, mid, buf);
    sortHelper(array, cmp, mid + 1, high, buf);
    mergeArray(array, low, mid, high, cmp, buf);
}
```

- **基态**：`high <= low` 时区间长度为 0 或 1，天然有序，直接返回。写成 `<=` 而非 `==` 是为了兼容空数组（传入时 `high = -1`）。
- **归纳步**：`mid` 将区间分成两段更短的子区间，两次递归按契约分别排好左右半，再由 `mergeArray` 合并成整体有序。中点写成 `low + (high - low) / 2` 防止大索引下 `low + high` 溢出。

![自顶向下归并排序轨迹：左侧缩进列表是递归调用顺序，右侧为每次归并后的数组状态](/image/post/study/algorithm/lec03/top-down-trace.webp)

按层统计复杂度：同一层各归并区间互不重叠、总长 $N$，每层最多比较 $N$ 次、移动约 $2N$ 次；递归树高约 $\lg N$ 层，因此总比较次数在 $\frac{1}{2}N\lg N \sim N\lg N$ 之间，最好与最坏都是 $\Theta(N\log N)$，额外空间 $\Theta(N)$。

## 自底向上

自底向上去掉递归，从长度为 1 的区间开始成对归并，每轮把段长翻倍：

```java
public static <T> void sort(T[] array, Comparator<? super T> cmp) {
    int n = array.length;
    @SuppressWarnings("unchecked")
    T[] buf = (T[]) new Object[n];
    for (int len = 1; len < n; len *= 2) {
        for (int low = 0; low + len < n; low += 2 * len) {
            int mid = low + len - 1;
            int high = Math.min(low + 2 * len - 1, n - 1);
            mergeArray(array, low, mid, high, cmp, buf);
        }
    }
}
```

内层条件 `low + len < n` 确保右半至少有一个元素，`mid + 1` 不会越界；尾部凑不满 $2 \times \text{len}$ 时用 `Math.min(..., n - 1)` 截断 `high`。

![自底向上归并排序轨迹：sz 按 1、2、4、8 翻倍，每轮把整个数组归并一遍](/image/post/study/algorithm/lec03/bottom-up-trace.webp)

两种方式归并的区间集合完全相同，只是执行顺序不同，比较/移动次数和复杂度完全一致。但自底向上通常更实用：

- 自顶向下约有 $2N$ 次递归调用，大半落在长度为 1、2 的叶子上，存在压栈/弹栈开销和栈溢出风险；自底向上纯循环实现，没有这部分成本。
- 自顶向下在小子树上缓存局部性略好，但数组很大时上层子树远超缓存容量，抵不过省下来的调用开销。
- 外排序和自然归并排序也沿用了自底向上的组织方式。

## MergeX 优化

教材的 `MergeX` 在自顶向下骨架上做了几项常见优化：

**小数组切换插入排序**。子区间长度不超过 `CUTOFF` 时直接插入排序（教材取 7，实践常见 7～16，我的实现取 15），省去大量小规模递归和归并开销：

```java
if (high - low + 1 <= CUTOFF) {
    insertionSort(array, low, high, cmp);
    return;
}
```

**已有序时跳过归并**。若 `array[mid] <= array[mid + 1]`，说明左右两段合起来已经有序，只需一次比较即可跳过 `merge`：

```java
if (!less(array[mid + 1], array[mid], cmp)) {
    return;
}
```

**只拷贝左半剩余元素**。左半耗尽时，右半未处理的元素在 `array` 中已处于最终位置，不需要再从 `buf` 拷回，只需保留拷贝左半剩余的循环。

**交替角色免去复制**。`MergeX` 把签名改为 `sort(src, dst, ...)`，每层递归互换 `src` 和 `dst`，归并直接写入下一层的源数组，省掉“复制到 `buf`”这一步，总移动次数约从 $6N\lg N$ 降到 $3N\lg N$。

## 小结

| 算法 | 比较 | 时间（最坏） | 额外空间 | 稳定 |
| :--- | :--- | :--- | :--- | :--- |
| 选择排序 | 恒为 $N(N-1)/2$ | $\Theta(N^2)$ | $O(1)$ | 不稳定 |
| 插入排序 | 逆序对数 $+N$ | $\Theta(N^2)$ | $O(1)$ | 稳定 |
| 希尔排序（3x+1） | 依赖增量序列 | $\Theta(N^{3/2})$ | $O(1)$ | 不稳定 |
| 归并排序 | $\frac{1}{2}N\lg N \sim N\lg N$ | $\Theta(N\log N)$ | $\Theta(N)$ | 稳定 |
