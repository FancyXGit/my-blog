---
title: "符号表与二分查找"
publishDate: "2026-12-17"
updatedDate: "2026-12-22"
description: "符号表的基本操作、有序数组表示、二分查找的不变式与递归证明、各操作复杂度"
seriesId: algorithm
orderInSeries: 6
tags: ["学习", "笔记", "算法", "符号表", "二分查找"]
---

## 符号表 API

符号表（symbol table）维护唯一的键到值的映射，键需实现 `Comparable`，值不允许为 `null`（`put(key, null)` 约定为删除，`get` 返回 `null` 即不存在）：

| `public class ST<Key, Value>` | | |
| :--- | :--- | :--- |
| `void` | `put(Key key, Value val)` | 插入键值对，键已存在时更新值 |
| `Value` | `get(Key key)` | 返回键对应的值，键不存在时返回 `null` |
| `void` | `delete(Key key)` | 删除键值对，键不存在时什么也不做 |
| `boolean` | `contains(Key key)` | 判断键是否在表中 |
| `int` | `size()` | 返回键值对的数量 |
| `boolean` | `isEmpty()` | 判断表是否为空 |

有序符号表额外支持与键序相关的操作：

| 操作 | 含义 |
| :--- | :--- |
| `min()` | 最小的键 |
| `max()` | 最大的键 |
| `rank(key)` | 严格小于 `key` 的键的数量 |
| `select(k)` | 排名为 `k` 的键，即恰好有 `k` 个键小于它 |
| `floor(key)` | 不大于 `key` 的最大键，不存在时返回 `null` |
| `ceiling(key)` | 不小于 `key` 的最小键，不存在时返回 `null` |
| `keys()` | 按升序返回所有键 |

## 有序数组与 rank

用平行数组 `keys[]`、`vals[]` 和计数 `n` 实现有序符号表，始终维持不变式：`keys[0..n-1]` **严格递增**，且 `vals[i]` 对应 `keys[i]`。

`rank(key)` 是整个实现的核心，返回严格小于 `key` 的键的数量（范围 `0..n`）：

- 命中时，`rank(key)` 就是该键的下标；
- 未命中时，`rank(key)` 是它应当插入的位置。

## 非递归二分查找

在闭区间 `[lo, hi]` 上循环维持三条不变式：

- `keys[0..lo-1]` 都 `< key`；
- `keys[hi+1..n-1]` 都 `> key`；
- 若 `key` 在表中，下标必在 `[lo, hi]` 内。

```java
public int rank(Key key) {
    int lo = 0;
    int hi = n - 1;

    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        int cmp = key.compareTo(keys[mid]);
        if (cmp < 0) {
            hi = mid - 1;
        } else if (cmp > 0) {
            lo = mid + 1;
        } else {
            return mid;
        }
    }
    return lo;
}
```

每次比较都把区间缩掉至少一半并维持不变式：`mid` 写成 `lo + (hi - lo) / 2` 防止整数溢出。命中时返回 `mid`；若因 `lo > hi` 退出，此时 `lo = hi + 1`，下标小于 `lo` 的键全小于 `key`，从 `lo` 开始的全大于 `key`，返回 `lo` 同样覆盖空表、小于最小键、大于最大键等所有边界。

![二分查找 rank 的轨迹：在 A C E H L M P R S X 中查找 P 时命中下标 6；查找不存在的 Q 时 lo 越过 hi，最终返回 7](/image/post/study/algorithm/lec06/binary-search-rank-trace.webp)

## 递归二分查找

公开入口委托给私有递归方法：

```java
public int rank(Key key) {
    return rank(key, 0, n - 1);
}

private int rank(Key key, int lo, int hi) {
    if (lo > hi) return lo;

    int mid = lo + (hi - lo) / 2;
    int cmp = key.compareTo(keys[mid]);
    if (cmp < 0) return rank(key, lo, mid - 1);
    if (cmp > 0) return rank(key, mid + 1, hi);
    return mid;
}
```

`rank(key, lo, hi)` 的**契约**：调用前保证 `keys[0..lo-1] < key` 且 `keys[hi+1..n-1] > key`，返回 `key` 在整张表中的 `rank`。按区间长度 $m = hi - lo + 1$ 归纳：

- **基态**：$m = 0$（`lo > hi`），区间为空，按前置条件恰好有 `lo` 个键小于 `key`，返回 `lo`。
- **归纳步**：$m > 0$。与 `keys[mid]` 比较后，若不相等则只递归到严格更短的一侧，且新边界仍满足契约前置条件；相等则由严格递增直接返回 `mid`。因始终使用原数组下标，返回时无需加偏移。

以查找 `Q` 为例：

| 当前调用 | `mid` | 与 `keys[mid]` 比较 | 下一步 |
| :--- | :--- | :--- | :--- |
| `rank(Q, 0, 9)` | 4 | `L < Q` | `rank(Q, 5, 9)` |
| `rank(Q, 5, 9)` | 7 | `R > Q` | `rank(Q, 5, 6)` |
| `rank(Q, 5, 6)` | 5 | `M < Q` | `rank(Q, 6, 6)` |
| `rank(Q, 6, 6)` | 6 | `P < Q` | `rank(Q, 7, 6)` |
| `rank(Q, 7, 6)` | — | 空区间 | 返回 7 |

## 用 rank 实现符号表操作

`get` 先定位 `i = rank(key)`，未命中时 `i` 可能等于 `n` 或指向更大键，因此需同时校验 `i < n` 和相等性；`contains` 直接写成 `get(key) != null`：

```java
public Value get(Key key) {
    int i = rank(key);
    if (i < n && keys[i].compareTo(key) == 0) return vals[i];
    return null;
}
```

`put` 命中则原地覆盖，未命中时按需倍增容量（`resize`），将 `i..n-1` 从右向左整体后移一格再写入：

```java
public void put(Key key, Value val) {
    if (val == null) {
        delete(key);
        return;
    }

    int i = rank(key);
    if (i < n && keys[i].compareTo(key) == 0) {
        vals[i] = val;
        return;
    }

    if (n == keys.length) resize(2 * keys.length);
    for (int j = n; j > i; j--) {
        keys[j] = keys[j - 1];
        vals[j] = vals[j - 1];
    }
    keys[i] = key;
    vals[i] = val;
    n++;
}
```

`delete` 命中后将 `i+1..n-1` 从左向右整体前移一格，并清空末尾引用避免游离对象：

```java
public void delete(Key key) {
    int i = rank(key);
    if (i == n || keys[i].compareTo(key) != 0) return;

    for (int j = i; j < n - 1; j++) {
        keys[j] = keys[j + 1];
        vals[j] = vals[j + 1];
    }
    n--;
    keys[n] = null;
    vals[n] = null;
}
```

其余有序操作直接由 `rank` 与下标导出：

| 操作 | 实现 |
| :--- | :--- |
| `min()` | 表为空返回 `null`，否则返回 `keys[0]` |
| `max()` | 表为空返回 `null`，否则返回 `keys[n - 1]` |
| `select(k)` | 返回 `keys[k]`，其中 `0 <= k < n` |
| `floor(key)` | 令 `i = rank(key)`；若 `i < n` 且 `keys[i]` 等于 `key`，返回 `keys[i]`；若 `i > 0`，返回 `keys[i - 1]`；否则返回 `null` |
| `ceiling(key)` | 令 `i = rank(key)`；`i < n` 时返回 `keys[i]`，否则返回 `null` |
| `keys()` | 下标从 `0` 到 `n - 1` 依次访问 |

## 复杂度与写法对比

对 $n \ge 1$，二分查找最多比较 $\lfloor \lg n \rfloor + 1$ 次。有序数组查询快但更新受制于元素搬移，适合读多写少；频繁增删需改用下一讲的二叉搜索树。

| 操作 | 时间 | 原因 |
| :--- | :--- | :--- |
| `rank`、`get`、`contains`、`floor`、`ceiling` | $O(\log n)$ | 一次二分查找，其余是常数次下标访问 |
| `put`、`delete` | $O(n)$ | 查找位置是 $O(\log n)$，移动元素是 $O(n)$ |
| `min`、`max`、`select`、`size`、`isEmpty` | $O(1)$ | 直接读取端点或下标 |
| `keys()` 遍历 | $O(n)$ | 依次访问数组的前 `n` 个位置 |

空间复杂度为 $O(n)$。两种二分写法对比如下：

| 写法 | 正确性依据 | 时间 | 额外空间 |
| :--- | :--- | :--- | :--- |
| 非递归二分查找 | 区间不变式 | $O(\log n)$ | $O(1)$ |
| 递归二分查找 | 基态与区间长度归纳 | $O(\log n)$ | $O(\log n)$ 栈 |
