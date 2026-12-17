---
title: "二叉搜索树"
publishDate: "2026-12-17"
updatedDate: "2026-12-17"
description: "二叉搜索树的结构与有序性、递归函数的契约与归纳、查找插入与树的生长、floor/select/rank、deleteMin 与删除、中序遍历迭代器"
seriesId: algorithm
orderInSeries: 7
tags: ["学习", "笔记", "算法", "二叉搜索树", "BST"]
---

## 从有序数组到二叉搜索树

上一讲的符号表用有序数组保存键值对，二分查找让 `get` 和 `rank` 达到 $O(\log n)$，代价是 `put` 和 `delete` 要移动数组里的元素，最坏需要 $O(n)$。瓶颈来自连续存储：位置一变，后面的元素都要跟着挪。把键值对放到由指针连接的节点里，插入和删除只需要改几个链接，再用每个节点左小右大的次序保留“左边的键都比它小”这一信息，就得到二叉搜索树（binary search tree，BST）。

BST 是一棵二叉树，每个节点保存一个键和对应的值，并且满足：任意节点的左子树中所有键都小于该节点的键，右子树中所有键都大于该节点的键。这条约束对树里的每个节点都成立，所以从根走到某个节点，向左转弯意味着键变小，向右转弯意味着键变大。下图是一棵 BST 的结构，E 的左链接指向比 E 小的键，右链接指向比 E 大的键，每个节点还带着自己的值。

![BST 的结构：每个节点的左子树都比它小，右子树都比它大；节点中保存键和对应的值](/image/post/study/algorithm/lec07/bst-structure.webp)

每个节点还需要记录以自己为根的子树大小 `size`，也就是这棵子树里一共有多少个节点。空链接的大小记为 0，节点自己的大小等于左右子树大小之和再加一：

```java
private int size(Node node) {
    return node == null ? 0 : node.size;
}
```

`size` 让 `select` 和 `rank` 能根据左子树的大小判断目标在哪一侧，`put`、`deleteMin`、`delete` 在修改链接时也要顺手更新它。它只是节点里多存的一个数，却把很多按排名定位的操作降到了与树高成正比。

下面每个操作都由一个公开方法和一个私有递归方法组成。私有方法接收一棵子树的根 `node`，它的**契约**说明“给定这棵子树，函数返回什么”。说明递归正确性分两步：**基态**是最小的几种情况，直接检查返回值是否满足契约；**中间态**假设递归调用返回的结果已经满足契约，再检查当前这一层能不能把结果拼成正确的返回值。每次递归都进入更小的子树，所以调用一定会停在基态。

## 查找 get

`getRecursive` 的契约是：在以 `node` 为根的子树中找键为 `key` 的节点，找到返回该节点，找不到返回 `null`。

```java
private Node getRecursive(Node node, Key key) {
    if (node == null) return null;                      // [1]

    int cmp = key.compareTo(node.key);
    if (cmp < 0) return getRecursive(node.left, key);   // [2]
    if (cmp > 0) return getRecursive(node.right, key);
    return node;                                        // [3]
}
```

公开的 `get` 调用它之后取出 `val`，返回的节点为 `null` 时直接返回 `null`。

基态只有 `[1]` 一个：空树里没有任何键，`null` 正是契约要求的“找不到”。这个基态足够，是因为键不存在时查找一定会走到空链接。每一层比较之后只会去左子树或右子树，而 BST 的性质保证目标键如果存在就只能在那一侧；子树每层都在变小，有限步之后必然遇到 `null`，不会漏掉某个分支。

中间态 `[2]` 按比较结果处理。`key` 小于 `node.key` 时，`node` 本身比 `key` 大，右子树里的键又都比 `node.key` 大，目标只可能在左子树；递归调用 `getRecursive(node.left, key)` 在更小的子树上满足契约，它的返回值直接返回即可。`key` 大于 `node.key` 时情况对称。`key` 等于 `node.key` 时进入 `[3]`，当前节点就是目标；符号表不允许重复键，所以找到之后不用继续往两边找。

![查找 R 命中，查找 T 未命中：每次比较都排除掉一侧子树，命中时停在对应节点，未命中时走到空链接](/image/post/study/algorithm/lec07/bst-search.webp)

每次递归沿着一条边向下走一层，比较一次。查找的代价就是根到目标节点的路径长度，最坏等于树高 $h$，即 $O(h)$。树高目前还没有保证，第四节会看到它可以从 $\lg n$ 退化到 $n$。

## 插入 put

`putRecursive` 的契约是：把键值对 `key`—`val` 插入以 `node` 为根的子树，返回插入之后这棵子树的根。如果键已经存在就更新值，树的形状不变；不存在就在查找失败的位置挂一个新节点。

```java
private Node putRecursive(Node node, Key key, Value val) {
    if (node == null) return new Node(key, val);                  // [1]

    int cmp = key.compareTo(node.key);
    if (cmp < 0) node.left = putRecursive(node.left, key, val);   // [2]
    else if (cmp > 0) node.right = putRecursive(node.right, key, val);
    else node.val = val;                                          // [3]

    node.size = 1 + size(node.left) + size(node.right);           // [4]
    return node;                                                  // [5]
}
```

公开的 `put` 直接执行 `root = putRecursive(root, key, val)`。

基态只有 `[1]` 一个：当前子树为空时，查找已经失败，新键应该放在这里。新建一个节点并把它作为返回的子树根，节点构造时 `size` 初始化为 1，契约成立。和查找一样，只要新键在树里不存在，沿比较方向走下去一定会到达某个空链接，基态覆盖了所有需要新建节点的情况。

中间态按比较结果分三支。`[2]` 中 `key` 小于 `node.key`，新键值对属于左子树，递归调用把插入后的左子树根返回，必须赋回 `node.left`，否则新建的节点和树没有连上。大于时对称地赋回 `node.right`。相等时进入 `[3]`，键已经在树里，把值覆盖掉即可，没有新节点加入，子树形状和大小都不变。

递归返回后执行 `[4]`。左子树或右子树可能多了一个节点，也可能只是值被更新，用两个孩子当前的大小重新算出 `node.size`，就能得到正确的新大小。递归路径上的每一层都执行这一步，所以从新节点到根的整条路径上的计数器都会更新，插入示意图里这些数字依次从 1 递增到 10。`[5]` 返回 `node`，它仍然是这棵子树的根；父节点把同一节点接回原来的链接，公开方法把它接回 `root`。

插入结束后 BST 的有序性依然成立。小于当前键的进入左子树，大于的进入右子树，新节点挂在空链接上，它在整条路径上的祖先所在的那一侧也都符合大小关系。相等分支只改值，不改变结构，键也不会重复。

![向树中插入 L：查找 L 最终停在一个空链接上，在那里创建新节点，再沿路径向上更新链接和子树大小](/image/post/study/algorithm/lec07/bst-insert.webp)

插入走的路径和一次失败的查找相同，代价同样是 $O(h)$。

## 树的生长与最坏情况

BST 的形状由插入顺序决定。第一个插入的键成为根，以后不再移动；之后每个新键都从根开始比较，走到空链接后挂在那里。同一组键按不同顺序插入，得到的树可以完全不同，但节点之间的父子关系始终满足左小右大。下面的图展示了对示例键序列逐个插入的结果，每一步只改一条路径上的链接和子树大小。

![按 S E A R C H E X A M P L E 的顺序插入：新节点总是挂在查找失败的空链接上，重复的键只更新值](/image/post/study/algorithm/lec07/bst-growth.webp)

查找和插入的代价取决于节点到根的距离。若根的高度记为 0，查找成本不超过树高 $h$ 加一。最好的情况是树接近满二叉树，高度为 $\Theta(\log n)$，所有操作都是对数级。最坏的情况是键已经按升序或降序插入：每个新键都比之前所有键大，于是每次都走到最右边的空链接，树退化成一条单链，高度为 $n - 1$，查找变成线性扫描。

![最好、一般、最坏三种形状：平衡树的路径最短，随机插入得到的树高约为对数级，有序插入退化成链表](/image/post/study/algorithm/lec07/bst-analysis.webp)

随机插入顺序下，根是第一个插入的键，左右子树分别由比它小和比它大的键按各自到达的顺序构成，这个过程和快速排序选第一个元素作基准、再递归划分左右两段完全一致。因此随机 BST 的平均查找路径长度和随机快排的平均比较次数相同，成功查找平均约为 $2\ln n \approx 1.39\lg n$。这个结论依赖插入顺序随机，一旦输入有序或者接近有序，树就会变得很高。

BST 本身不维护平衡，它只保证左小右大。查询、插入、删除的复杂度都是 $O(h)$，在平衡时是 $O(\log n)$，在退化时是 $O(n)$。后面的平衡搜索树会在此基础上增加旋转，让树高稳定在对数级。

## 最小键与 floor

`minRecursive` 返回子树中最小的节点。根据有序性，最小值一定在最左边：只要当前节点有左孩子，最小值就在左子树；没有左孩子时，当前节点就是最小值。代码沿左链接一直走，直到左孩子为空，代价 $O(h)$。`max` 对称地沿右链接走。

`floorRecursive` 的契约是：在以 `node` 为根的子树中，返回键小于等于 `key` 的最大节点，不存在这样的节点时返回 `null`。

```java
private Node floorRecursive(Node node, Key key) {
    if (node == null) return null;                        // [1]

    int cmp = key.compareTo(node.key);
    if (cmp == 0) return node;                            // [2]
    if (cmp < 0) return floorRecursive(node.left, key);   // [3]

    Node right = floorRecursive(node.right, key);         // [4]
    return right == null ? node : right;
}
```

基态有两个。`[1]` 是空树，没有任何节点满足条件，返回 `null` 符合契约。`[2]` 是 `key` 恰好等于当前节点的键，当前节点本身满足小于等于，左子树里的键都比它小，右子树里的键都比 `key` 大，所以它就是整个子树里不超过 `key` 的最大键。

中间态 `[3]` 里 `key` 小于当前节点的键，当前节点和它的右子树全部大于 `key`，候选只能出现在左子树，递归调用的返回值直接满足契约。`[4]` 里 `key` 大于当前节点的键，当前节点是一个候选，而右子树中可能还有更大但仍然不超过 `key` 的键；左子树里的键都比当前节点小，不可能比当前节点更优，所以只需查右子树。右子树返回节点时它就是答案，返回 `null` 说明右子树里没有不超过 `key` 的键，只能退回当前节点。

![对树查找 floor(G)：G 比 E 大，E 成为候选并进入右子树；右子树返回 null，于是结果退回 E](/image/post/study/algorithm/lec07/bst-floor.webp)

`floor` 只沿一条路径向下走，每层做一次比较，时间 $O(h)$。

## select 与 rank

`selectRecursive` 的契约是：在以 `node` 为根的子树中返回排名为 `k` 的节点，排名从 0 开始，排名为 `k` 表示恰好有 `k` 个节点的键小于它。$k$ 不合法或者子树为空时返回 `null`。

```java
private Node selectRecursive(Node node, int k) {
    if (node == null) return null;                              // [1]

    int leftSize = size(node.left);                             // [2]
    if (leftSize == k) return node;                             // [3]
    if (leftSize > k) return selectRecursive(node.left, k);     // [4]
    return selectRecursive(node.right, k - leftSize - 1);       // [5]
}
```

公开的 `select` 取出返回节点的 `key`，调用前保证 $0 \le k < n$。

基态 `[1]` 处理空子树，`[3]` 处理当前节点正好是目标的情况：左子树刚好有 `leftSize` 个键，它们都比当前节点小；只要 `leftSize == k`，当前节点前面正好有 `k` 个键，它就是排名为 `k` 的节点。

中间态 `[4]` 中 `leftSize > k`，排名 `0` 到 `leftSize - 1` 的节点全部在左子树里，目标一定在左子树，并且在左子树里的排名仍然是 `k`。`[5]` 中 `leftSize < k`，左子树的 `leftSize` 个节点和当前节点一共占了排名 `0` 到 `leftSize`，目标如果存在就在右子树；它在右子树里的排名要减去前面的 `leftSize + 1` 个节点，变成 `k - leftSize - 1`。两支都把问题交给更小的子树，递归调用的结果满足契约。

![计算 select(3)：根 S 的左子树有 6 个节点，进入左子树 E；E 的左子树有 2 个节点，转入右子树 R 并把排名减去 3；在 R 处左子树有 2 个节点，进入左子树 H，最终返回排名为 0 的 H](/image/post/study/algorithm/lec07/bst-select.webp)

`rankRecursive` 是它的逆操作。契约是：返回以 `node` 为根的子树中键严格小于 `key` 的节点数。

```java
private int rankRecursive(Node node, Key key) {
    if (node == null) return 0;                                          // [1]

    int cmp = key.compareTo(node.key);
    if (cmp == 0) return size(node.left);                                // [2]
    if (cmp < 0) return rankRecursive(node.left, key);                   // [3]
    return size(node.left) + 1 + rankRecursive(node.right, key);         // [4]
}
```

空子树返回 0。相等时 `[2]` 左子树全部小于 `key`，右子树全部大于，答案是左子树大小。`key` 更小时 `[3]` 只查左子树；`key` 更大时 `[4]` 左子树和当前节点都小于 `key`，共 `size(node.left) + 1` 个，再加上右子树里比 `key` 小的部分。若 `key` 在树里，`select(rank(key))` 就是 `key` 本身。两者都只走一条根到叶的路径，时间 $O(h)$。

## deleteMin 与 delete

### deleteMin

`deleteMinRecursive` 的契约是：删除以 `node` 为根的子树中最小的节点，返回删除之后这棵子树的根。

```java
private Node deleteMinRecursive(Node node) {
    if (node.left == null) return node.right;            // [1]

    node.left = deleteMinRecursive(node.left);           // [2]
    node.size = 1 + size(node.left) + size(node.right);  // [3]
    return node;                                         // [4]
}
```

公开的 `deleteMin` 执行 `root = deleteMinRecursive(root)`，空树时什么也不做。

基态 `[1]` 是 `node.left == null`。最小节点没有左孩子，当前节点就是整棵子树里最小的节点。删除它之后，它的父节点需要一个新的左子树根，当前节点的右子树中所有键都比当前节点大，又都小于祖先给出的上界，直接返回 `node.right` 就能把当前节点从树上摘掉；没有右孩子时返回 `null`，相当于把这条链接清空。

中间态 `[2]` 里当前节点有左孩子，最小节点在左子树中，递归删除后把新的左子树根接回 `node.left`。`[3]` 重新计算当前节点的大小，因为左子树少了一个节点；`[4]` 当前节点本身没有被删，照常返回。每一层向上都做同样的事，删除路径上的链接和计数器一起更新。

![deleteMin：从根一路向左找到没有左孩子的 A，返回它的右链接 C 接替 A，再沿着返回路径更新链接和子树大小](/image/post/study/algorithm/lec07/bst-delete-min.webp)

### delete

`deleteRecursive` 的契约是：删除以 `node` 为根的子树中的 `key`，返回删除之后的子树根；`key` 不在子树中时原样返回。

```java
private Node deleteRecursive(Node node, Key key) {
    if (node == null) return null;                                 // [1]

    int cmp = key.compareTo(node.key);
    if (cmp < 0) node.left = deleteRecursive(node.left, key);      // [2]
    else if (cmp > 0) node.right = deleteRecursive(node.right, key);
    else {                                                         // [3] 找到待删除节点
        if (node.left == null) return node.right;                  // [4]
        if (node.right == null) return node.left;                  // [5]
        Node successor = minRecursive(node.right);                 // [6]
        Node newRight = deleteMinRecursive(node.right);            // [7]
        successor.left = node.left;                                // [8]
        successor.right = newRight;
        node = successor;                                          // [9]
    }
    node.size = 1 + size(node.left) + size(node.right);            // [10]
    return node;
}
```

公开的 `delete` 执行 `root = deleteRecursive(root, key)`。

`[1]` 是基态，在空子树里找不到要删的键，返回 `null`，父节点把这个 `null` 接回原本就是空的链接，树没有变化。`[2]` 沿查找路径向下，和 `get` 一样根据大小决定走左还是走右，递归返回删除后的子树根并接回对应链接。

找到键后进入 `[3]`，按待删节点的孩子数量分情况处理。没有左孩子时 `[4]` 返回右孩子，没有右孩子时 `[5]` 返回左孩子；这两种情况都只有一个孩子（或没有孩子），让这个孩子直接顶替自己的位置即可，子树里剩余节点的大小关系和原来一样，不需要改动其他节点。

两个孩子都存在时，不能简单让某一个孩子接替，因为左子树全部小于待删节点、右子树全部大于待删节点，直接拼在一起会破坏有序性。做法是从右子树里找最小的节点 `successor` 来顶替，它又叫待删节点的后继。后继是右子树里最小的键，所以它大于待删节点，也大于左子树里的所有键；同时右子树里其余的键都比它大，所以让它当新根，左子树接在左边、删掉后继之后的右子树接在右边，整棵子树仍然满足左小右大。

`[6]` 先取得后继节点的引用，`[7]` 再用 `deleteMinRecursive` 从右子树里把它删掉，返回删除后的右子树根。后继是右子树的最小节点，没有左孩子，`deleteMin` 正好通过返回它的右孩子把它摘掉，同时更新路径上的大小；它还解决了后继可能带着右孩子的问题。`[8]` 把原来的左子树挂到后继上，再把 `deleteMin` 得到的右子树挂到后继右边；`successor.right` 原来指向的节点已经被 `deleteMin` 接走，显式覆盖成 `newRight` 后不会留下重复引用。`[9]` 把当前节点换成后继，原来的待删节点不再被任何链接指向。`[10]` 为新的子树根重算大小，返回值交回父节点；沿路径向上，每个祖先也会执行 `[10]`。

![删除键 E：E 有两个孩子，取右子树最小的 H 作为后继；先用 deleteMin(E.right) 把 H 从右子树摘掉并得到 R 为根的右子树，再把 E 的左子树 A 和右子树接到 H 上，由 H 顶替 E 的位置](/image/post/study/algorithm/lec07/bst-delete.webp)

`delete` 的代价由查找路径和 `deleteMin` 决定，两者都至多走 $O(h)$ 层，所以时间是 $O(h)$。这种删除方法叫 Hibbard 删除，它能保持有序性，但长期的大量插入和删除混合操作会让树变得不再平衡，树高的期望会增长到 $\Theta(\sqrt n)$ 量级，查找比随机插入时慢。彻底解决这个问题需要后面的平衡搜索树。

## 中序遍历与迭代器

按“左子树、当前节点、右子树”的顺序递归访问二叉树叫中序遍历。BST 的左子树全部小于当前节点，右子树全部大于，所以中序遍历恰好按升序输出所有键。直接递归遍历每个节点访问一次，时间是 $O(n)$，但如果只想取前几个键或者用 `for-each` 逐个遍历，把所有键先放进数组再返回会造成不必要的浪费。可以把遍历过程做成迭代器，按需计算下一个键。

实现用一个栈保存“已经走过但还没访问”的节点。`pushLeft(node)` 从 `node` 出发一直向左走，把沿途节点依次压栈；最左边的节点在栈顶，它就是当前子树里最小的键。迭代器构造时对 `root` 调用一次，之后每次 `next()` 弹出栈顶节点，这个节点就是下一个该访问的键；访问完它之后，它的右子树里可能有更大的键，于是对它的右孩子再调用 `pushLeft`，把右子树的最左路径压栈。如果右孩子为空，栈顶自然是它的某个祖先，也就是下一个后继。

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

栈里保存的是从某个节点到它最左后代的路径，栈顶是整棵树里下一个未访问的最小键，栈里其余元素是它的尚未访问的祖先。每次 `next()` 最多把右子树的左路径压栈，但每个节点在整个遍历过程中只会进栈一次、出栈一次，所以连续执行 $n$ 次 `next()` 的总时间是 $O(n)$，平摊到每次是 $O(1)$。栈的深度不超过树高 $h$，额外空间是 $O(h)$。`hasNext()` 只需检查栈是否为空。

## 复杂度与小结

BST 上的查找和更新都只沿一条根到叶的路径走，每层做常数次比较和链接操作；`select` 和 `rank` 通过 `size` 在常数时间内判断该往哪边走；`delete` 最多附带一次同样沿路径的 `deleteMin`。因此这些操作的时间都可以写成 $O(h)$，其中 $h$ 是树高，空间是 $n$ 个节点加上递归栈的 $O(h)$。

| 操作 | 时间 | 做法 |
| :--- | :--- | :--- |
| `size` | $O(1)$ | 直接返回根节点维护的 `size` |
| `get` | $O(h)$ | 比较后只进入一侧子树 |
| `put` | $O(h)$ | 沿查找路径找到空链接或命中键，回溯更新 `size` |
| `min`、`floor` | $O(h)$ | 沿一条路径向下找候选 |
| `select`、`rank` | $O(h)$ | 用左子树大小确定目标在哪一侧 |
| `deleteMin`、`delete` | $O(h)$ | 沿路径删除，两个孩子的节点用后继顶替 |
| 中序遍历 | $O(n)$ | 每个节点进出栈一次 |

树高 $h$ 取决于插入顺序：平衡时是 $\Theta(\log n)$，随机插入时平均是 $O(\log n)$，最坏退化成单链时是 $n - 1$。BST 用指针和递归把查询与更新都做到了路径长度级别，但自身不保证平衡；后面的平衡搜索树会在不改变这些操作逻辑的前提下把树高控制在 $O(\log n)$。
