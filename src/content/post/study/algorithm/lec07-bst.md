---
title: "二叉搜索树"
publishDate: "2026-12-17"
updatedDate: "2026-12-22"
description: "二叉搜索树的结构与有序性、递归函数的契约与归纳、查找插入与树的生长、floor/select/rank、deleteMin 与删除、中序遍历迭代器"
seriesId: algorithm
orderInSeries: 7
tags: ["学习", "笔记", "算法", "二叉搜索树", "BST"]
---

## 结构与递归思路

有序数组做符号表时，二分查找很快，但插入和删除要搬动一片元素，瓶颈在连续存储。换成指针连接的节点，只改链接就能增删，再靠“左小右大”保留有序性，就是二叉搜索树（BST）。

任意节点的左子树所有键都小于它，右子树所有键都大于它。约束在每个节点上递归成立，所以往左走键变小，往右走键变大。

![BST 的结构：每个节点的左子树都比它小，右子树都比它大；节点中保存键和对应的值](/image/post/study/algorithm/lec07/bst-structure.webp)

每个节点还要多维护一个 `size`，记录以自己为根的子树节点总数。空链接记为 0，修改链接时顺手按 `1 + size(left) + size(right)` 重算，`select` 和 `rank` 就能直接靠它定位：

```java
private int size(Node node) {
    return node == null ? 0 : node.size;
}
```

下面每个操作都拆成公开方法和私有递归方法。理解递归可以用**契约—基态—中间态**三步：先写清私有方法的**契约**（给定子树根 `node`，函数保证返回什么），再验证最小输入下的**基态**，最后在**中间态**假设子问题调用已满足契约，看当前层能否拼出正确结果。因为每次都进入更小的子树，递归一定会停在基态。直观的函数点明契约就够了，重点拆 `put`、`floor` 和 `delete`。

## 查找 get

`get(key)` 从 BST 中查找 `key` 对应的 `val`，找不到返回 `null`。实现上它委托给私有递归方法 `getRecursive(root, key)`：找到匹配节点后取出 `val`，否则返回 `null`。

`getRecursive(node, key)` 的契约是：在以 `node` 为根的子树中找键为 `key` 的节点，找不到返回 `null`。

```java
private Node getRecursive(Node node, Key key) {
    if (node == null) return null;

    int cmp = key.compareTo(node.key);
    if (cmp < 0) return getRecursive(node.left, key);
    if (cmp > 0) return getRecursive(node.right, key);
    return node;
}
```

每次比较都排除一侧子树，代价是根到目标的路径长度 $O(h)$，其中 $h$ 是树高。

![查找 R 命中，查找 T 未命中：每次比较都排除掉一侧子树，命中时停在对应节点，未命中时走到空链接](/image/post/study/algorithm/lec07/bst-search.webp)

## 插入 put

`put(key, val)` 向树中插入键值对（键已存在则覆盖值），实际执行 `root = putRecursive(root, key, val)`。

`putRecursive(node, key, val)` 的契约是：把 `key`—`val` 插入以 `node` 为根的子树，返回**插入后的子树根**；键已存在时只覆盖值，不改树形。

```java
private Node putRecursive(Node node, Key key, Value val) {
    if (node == null) return new Node(key, val);

    int cmp = key.compareTo(node.key);
    if (cmp < 0) node.left = putRecursive(node.left, key, val);
    else if (cmp > 0) node.right = putRecursive(node.right, key, val);
    else node.val = val;

    node.size = 1 + size(node.left) + size(node.right);
    return node;
}
```

- **基态**：`node == null` 时查找已经落空，新节点就该挂在这里，构造时 `size` 初始化为 1，直接返回满足契约。
- **中间态**：小于或大于时分别递归左右子树，返回值必须赋回 `node.left` 或 `node.right`，否则新建的叶子连不上树。相等时直接更新 `val`，不改变结构。回溯时重算 `node.size`，整条路径上的计数器跟着更新，最后返回 `node` 作为这棵子树的根。

新节点总是挂在查找失败的空链接上，沿途祖先所在的左右关系不变，有序性自然保持；代价同样是 $O(h)$。

![向树中插入 L：查找 L 最终停在一个空链接上，在那里创建新节点，再沿路径向上更新链接和子树大小](/image/post/study/algorithm/lec07/bst-insert.webp)

## 树的生长与性能

BST 的形状完全由插入顺序决定：第一个键当根，之后每个键顺着比较路径掉到空链接上。

![按 S E A R C H E X A M P L E 的顺序插入：新节点总是挂在查找失败的空链接上，重复的键只更新值](/image/post/study/algorithm/lec07/bst-growth.webp)

如果输入本身有序或接近有序，每次都往同一侧挂，树会退化成一条高为 $n - 1$ 的单链，查找退化为 $O(n)$。

![最好、一般、最坏三种形状：平衡树的路径最短，随机插入得到的树高约为对数级，有序插入退化成链表](/image/post/study/algorithm/lec07/bst-analysis.webp)

有意思的是，如果插入顺序随机，第一个键当根，比它小和比它大的键分别构成左右子树——这和快速排序选第一个元素作基准、递归划分左右两段完全同构。因此随机 BST 的平均成功查找路径和随机快排的平均比较次数一致，约为 $2\ln n \approx 1.39\lg n$。

但普通 BST 不保证平衡，最坏仍然是线性时间，得靠后面的平衡搜索树用旋转把树高按在 $O(\log n)$。

## 最小键与 floor

`minRecursive` 沿左链接一路走到底即可（`max` 对称），时间 $O(h)$。

`floorRecursive` 的契约是：返回子树中键小于等于 `key` 的最大节点，没有则返回 `null`。

```java
private Node floorRecursive(Node node, Key key) {
    if (node == null) return null;

    int cmp = key.compareTo(node.key);
    if (cmp == 0) return node;
    if (cmp < 0) return floorRecursive(node.left, key);

    Node right = floorRecursive(node.right, key);
    return right == null ? node : right;
}
```

前两个分支很直观：空树返回 `null`，相等时当前节点就是答案，小于时答案只可能在左子树。需要留意的是 `cmp > 0` 的右子树回退：

- **基态 / 候选**：此时 `node.key < key`，`node` 已经是合法候选，而左子树都比 `node` 小，不可能更优。
- **中间态**：去右子树里找有没有**更大但不超过 `key`** 的节点。若右子树找到了（`right != null`），它一定优于 `node`；若返回 `null`，说明右子树里全比 `key` 大，只能退回 `node`。

![对树查找 floor(G)：G 比 E 大，E 成为候选并进入右子树；右子树返回 null，于是结果退回 E](/image/post/study/algorithm/lec07/bst-floor.webp)

## select 与 rank

`selectRecursive` 的契约：返回子树中排名为 `k` 的节点（从 0 开始，即恰好有 `k` 个键比它小）。调用前保证 $0 \le k < n$。

```java
private Node selectRecursive(Node node, int k) {
    if (node == null) return null;

    int leftSize = size(node.left);
    if (leftSize == k) return node;
    if (leftSize > k) return selectRecursive(node.left, k);
    return selectRecursive(node.right, k - leftSize - 1);
}
```

核心在于往右子树走时排名要减去左子树和当前节点，变成 `k - leftSize - 1`。

![计算 select(3)：根 S 的左子树有 6 个节点，进入左子树 E；E 的左子树有 2 个节点，转入右子树 R 并把排名减去 3；在 R 处左子树有 2 个节点，进入左子树 H，最终返回排名为 0 的 H](/image/post/study/algorithm/lec07/bst-select.webp)

`rankRecursive` 是它的逆操作，返回子树中严格小于 `key` 的节点数：

```java
private int rankRecursive(Node node, Key key) {
    if (node == null) return 0;

    int cmp = key.compareTo(node.key);
    if (cmp == 0) return size(node.left);
    if (cmp < 0) return rankRecursive(node.left, key);
    return size(node.left) + 1 + rankRecursive(node.right, key);
}
```

`key` 在树中时满足 `select(rank(key)) == key`。两个操作都只走一条根到叶的路径，时间 $O(h)$。

## deleteMin 与 delete

### deleteMin

`deleteMin()` 删除树中最小的键，执行 `root = deleteMinRecursive(root)`（空树时什么也不做）。`deleteMinRecursive(node)` 的契约是：删除子树中的最小节点，返回删除后的子树根。

```java
private Node deleteMinRecursive(Node node) {
    if (node.left == null) return node.right;

    node.left = deleteMinRecursive(node.left);
    node.size = 1 + size(node.left) + size(node.right);
    return node;
}
```

左孩子为空时，当前节点就是最小的，直接返回它的右孩子接替自己（没有右孩子就是 `null`）；回溯时顺手更新 `size`。

![deleteMin：从根一路向左找到没有左孩子的 A，返回它的右链接 C 接替 A，再沿着返回路径更新链接和子树大小](/image/post/study/algorithm/lec07/bst-delete-min.webp)

### delete

`delete(key)` 删除树中键为 `key` 的节点，执行 `root = deleteRecursive(root, key)`。`deleteRecursive(node, key)` 的契约是：删除子树中的 `key`，返回删除后的子树根；`key` 不存在时原样返回。

```java
private Node deleteRecursive(Node node, Key key) {
    if (node == null) return null;

    int cmp = key.compareTo(node.key);
    if (cmp < 0) node.left = deleteRecursive(node.left, key);
    else if (cmp > 0) node.right = deleteRecursive(node.right, key);
    else {
        if (node.left == null) return node.right;
        if (node.right == null) return node.left;
        Node successor = minRecursive(node.right);
        Node newRight = deleteMinRecursive(node.right);
        successor.left = node.left;
        successor.right = newRight;
        node = successor;
    }
    node.size = 1 + size(node.left) + size(node.right);
    return node;
}
```

- **基态**：`node == null` 说明没找到，返回 `null`，父链接维持原样。
- **中间态（未命中）**：按 `cmp` 递归左右子树，把返回的根接回对应链接，最后重算 `size`。
- **中间态（命中）**：只有一侧子树（或叶子）时，直接返回另一侧即可。两侧都有孩子时，取右子树的最小节点 `successor`（后继）顶替：它比左子树都大、比右子树其余节点都小，接管左右子树后依然满足左小右大。先用 `minRecursive(node.right)` 拿到后继引用，再用 `deleteMinRecursive(node.right)` 把它从右子树摘掉，最后重挂 `left` 和 `newRight` 并把 `node` 换成 `successor`，回溯时同样会重算整条路径的 `size`。

:::note
先保存 `successor` 再调 `deleteMinRecursive` 的顺序不能反；另外后继原来的 `right` 已经被 `deleteMin` 接走，显式覆盖为 `newRight` 才不会留下悬空或重复引用。
:::

![删除键 E：E 有两个孩子，取右子树最小的 H 作为后继；先用 deleteMin(E.right) 把 H 从右子树摘掉并得到 R 为根的右子树，再把 E 的左子树 A 和右子树接到 H 上，由 H 顶替 E 的位置](/image/post/study/algorithm/lec07/bst-delete.webp)

这种删法叫 Hibbard 删除，单次代价 $O(h)$。但它在长期大量随机插入和删除混合时会偏向不平衡，期望树高会退化到 $\Theta(\sqrt{n})$。

## 中序遍历迭代器

按“左—根—右”遍历 BST 恰好得到升序键序列。为了支持 `for-each` 按需迭代而不必先拷贝进数组，可以用一个栈保存“走过但还没访问”的祖先节点：

```java
private class BSTIterator implements Iterator<Key> {
    private final ArrayDeque<Node> stack = new ArrayDeque<>();

    BSTIterator() {
        pushLeft(root);
    }

    private void pushLeft(Node node) {
        while (node != null) {
            stack.push(node);
            node = node.left;
        }
    }

    public boolean hasNext() {
        return !stack.isEmpty();
    }

    public Key next() {
        Node node = stack.pop();
        pushLeft(node.right);
        return node.key;
    }
}
```

构造时把最左路径压栈，栈顶永远是下一个未访问的最小键。每次 `next()` 弹出它后，再把它的右子树最左路径压栈；右孩子为空时，栈顶自然就是下一个祖先。

虽然单次 `next()` 最坏可能压入一长条左链，但整个遍历过程中每个节点恰好进栈一次、出栈一次，所以 $n$ 次 `next()` 总时间 $O(n)$，**平摊 $O(1)$**。栈深不超过树高，额外空间 $O(h)$。

## 复杂度对比

| 操作 | 时间 | 说明 |
| :--- | :--- | :--- |
| `size` | $O(1)$ | 直接返回根节点的 `size` |
| `get` | $O(h)$ | 每次比较排除一侧子树 |
| `put` | $O(h)$ | 沿查找路径插入或覆盖，回溯更新 `size` |
| `min`、`floor` | $O(h)$ | 沿单条路径向下找候选 |
| `select`、`rank` | $O(h)$ | 用 `size(node.left)` 决定走向 |
| `deleteMin`、`delete` | $O(h)$ | 双孩子节点用右子树后继顶替 |
| 中序遍历 | $O(n)$ | 迭代 `next()` 平摊 $O(1)$，额外空间 $O(h)$ |
