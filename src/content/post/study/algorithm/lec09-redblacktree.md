---
title: "红黑树"
publishDate: "2026-12-19"
updatedDate: "2026-12-22"
description: "红黑树与 2-3 树的对应、左倾红黑树的定义、边颜色的表示、左旋右旋与颜色反转、查找与树高、递归插入与三种修复条件"
seriesId: algorithm
orderInSeries: 9
tags: ["学习", "笔记", "算法", "红黑树", "平衡搜索树"]
---

## 用红边编码 2-3 树

2-3 树虽然严格平衡，但要同时维护 2-节点和 3-节点两种结构，代码分支繁琐。红黑树换了一种表示：所有节点都是普通的二叉节点（只有一对 `left`/`right` 指针），额外加一位颜色，用一条**红边**把 3-节点里的两个键连起来。

把一个含键 `a < b` 的 3-节点拆成两个节点时，让较大的 `b` 当父节点、较小的 `a` 当左孩子，两者用红边相连。三段区间子树分别挂在 `a.left`、`a.right` 和 `b.right` 上，与原 3-节点完全对应。

![3-节点 a b 的左倾表示：b 是父节点，a 是左孩子，中间由红边连接；a 的左、右子树和 b 的右子树对应原来的三段区间](/image/post/study/algorithm/lec09/three-node-representation.webp)

如果允许红边左右倾甚至同时挂两条红边，一个 3-节点就会有多种写法（对应的则是 2-3-4 树）。**左倾红黑树**统一规定红边只能向左倾，于是 3-节点只有唯一表示，和 2-3 树形成一一对应。

![一棵红黑树：红边全都向左倾，每个节点保存自己的键和指向左右孩子的链接](/image/post/study/algorithm/lec09/red-black-tree.webp)

反过来，把每条红边压平、合并两端的节点，就还原出了对应的 2-3 树：

![红黑树、压平红边后的形状，以及合并红边两端节点得到的 2-3 树](/image/post/study/algorithm/lec09/red-black-to-23.webp)

下文说某个节点是“红节点”，指的是**从父节点连向它的那条边是红边**。

## 合法性条件

一棵合法的左倾红黑树满足以下 5 条性质：

1. **有序性**：满足 BST 规则，左子树键小于当前节点，右子树键大于当前节点。
2. **红边左倾**：红节点一定是父节点的左孩子，任何节点都没有红色右孩子。
3. **无连续红边**：红节点的两条子边都是黑边。
4. **黑高平衡**：从任意节点到它的任意空链接，路径上的黑边数量相同（空链接按黑边计）。
5. **根为黑色**：根没有父边，规定它的入边为黑边。

第 2、3 条保证每条红边都能唯一合并成一个合法的 3-节点，不会出现 4-节点。第 4 条对应 2-3 树的“所有叶子同层”：黑边连接不同的 2-3 节点，红边只是 3-节点内部的连线。加上第 1 条的有序性和第 5 条的约定，合法的左倾红黑树与 2-3 树一一对应。

## 边颜色的表示

每个节点用 `color` 字段保存父边颜色，`RED = true`、`BLACK = false`。空链接没有节点，`isRed(null)` 返回 `false`，即视作黑边。

```java
private static final boolean RED   = true;
private static final boolean BLACK = false;

private class Node {
    private Key key;
    private Value val;
    private Node left, right;
    private boolean color;   // 父边的颜色
    private int size;

    private Node(Key key, Value val, boolean color, int size) {
        this.key = key;
        this.val = val;
        this.color = color;
        this.size = size;
    }
}

private boolean isRed(Node x) {
    if (x == null) return false;
    return x.color == RED;
}

private int size(Node x) {
    if (x == null) return 0;
    return x.size;
}
```

![边颜色的存储：h.left.color 为 RED 表示左边的边是红边，h.right.color 为 BLACK 表示右边的边是黑边](/image/post/study/algorithm/lec09/edge-color.webp)

`size` 与 BST 一样记录子树节点数，旋转和插入时顺手更新。

## 三种基本操作

修复局部违规只需要左旋、右旋和颜色反转三个操作。它们都只改动常数个指针和颜色，保持 BST 有序性。

### 左旋 rotateLeft

左旋把右倾红边扳回左边：将 `h` 的红色右孩子 `x` 提为新根，`h` 变成 `x` 的左孩子，`x` 原来的左子树接给 `h.right`。

![左旋：h 的右孩子 x 上位成为新的子树根，h 变成 x 的左孩子，x 原来的左子树交给 h 的右链接，红边从右倾变成左倾](/image/post/study/algorithm/lec09/rotate-left.webp)

```java
private Node rotateLeft(Node h) {
    Node x = h.right;
    h.right = x.left;
    x.left = h;
    x.color = h.color;
    h.color = RED;
    x.size = h.size;
    h.size = size(h.left) + size(h.right) + 1;
    return x;
}
```

`x.color` 继承 `h` 原来的入边颜色，`h` 现在挂在 `x` 左边变成红节点；`x.size` 直接继承 `h.size`，再重算 `h.size`。各条路径上的黑边数不变。

### 右旋 rotateRight

右旋与左旋对称，把左孩子 `x` 提为新根，使左倾红边临时翻到右边。

![右旋：h 的左孩子 x 上位成为新的子树根，h 变成 x 的右孩子，x 原来的右子树交给 h 的左链接](/image/post/study/algorithm/lec09/rotate-right.webp)

```java
private Node rotateRight(Node h) {
    Node x = h.left;
    h.left = x.right;
    x.right = h;
    x.color = h.color;
    h.color = RED;
    x.size = h.size;
    h.size = size(h.left) + size(h.right) + 1;
    return x;
}
```

插入时调用右旋后总是紧跟着颜色反转，临时产生的右倾红边会立刻被消掉。

### 颜色反转 flipColors

不改树形，只把 `h` 的入边和两条子边同时取反。插入中调用时，`h` 总是黑根配两个红孩子，反转后变成红根配两个黑孩子。

![颜色反转：h 原本是黑色、左右两条子边都是红边，反转后 h 的入边变红，左右两条子边变黑](/image/post/study/algorithm/lec09/flip-colors.webp)

```java
private void flipColors(Node h) {
    h.color = !h.color;
    h.left.color = !h.left.color;
    h.right.color = !h.right.color;
}
```

对照 2-3 树，这一步就是 **4-节点分裂**：两个红孩子变成独立的黑色 2-节点，中键 `h` 带着红边升入父节点。穿过 `h` 的每条路径黑边数不变。

## 查找与树高

查找、`size` 和中序遍历迭代器与 BST 完全一致。颜色不参与键比较，虽然红边把 3-节点拆成了两层，但走过的键序列与对应 2-3 树相同。

树高上界直接来自 2-3 树的结论：

- 收缩所有红边后得到一棵 2-3 树，其高度（黑边数）满足 $h_{2\text{-}3} \le \log_2(n + 1)$。
- 任意根到空链接的路径上黑边数相同，且**不能出现连续红边**，因此红边数不超过黑边数。
- 于是整条路径总长度不超过黑边数的两倍，即 $h \le 2\log_2(n + 1)$。

因此查找的最坏时间复杂度是 $O(\log n)$。

## 插入的几种情形

新键总是挂在查找落空的链接上，并初始化为**红节点**。它不改变任何路径的黑边数，唯一可能破坏的只有两件事：红边右倾，或出现连续两条红边。

### 向 2-节点插入

2-节点没有红孩子。新键较小时红边直接左倾，合法；新键较大时红边右倾，做一次左旋即可。空树时新节点直接当根，由公开 `put` 染黑。

![向单个 2-节点插入：插入较小的键红边自然左倾；插入较大的键出现右倾红边，左旋一次后变成左倾；右侧是向树底部 A 的右边插入 C 再做左旋的例子](/image/post/study/algorithm/lec09/insert-2-node.webp)

### 向 3-节点插入

3-节点由父节点 `b` 和红色左孩子 `a` 组成。新键落下来时构成临时 4-节点，按大小有三种位置：

- **新键最大**（挂在 `b.right`）：`b` 左右皆红，直接 `flipColors(b)`。
- **新键最小**（挂在 `a.left`）：两条连续左红边，先 `rotateRight(b)` 再 `flipColors`。
- **新键居中**（挂在 `a.right`）：先 `rotateLeft(a)` 转成连续左红边，再 `rotateRight(b)` + `flipColors`。

![向 3-节点插入新键：新键最大时父节点两边都是红边，直接颜色反转；新键最小时出现两条连续左红边，右旋后颜色反转；新键夹在中间时先左旋再右旋，最后颜色反转](/image/post/study/algorithm/lec09/insert-3-node.webp)

三种位置的结果完全相同：原来的 3-节点拆成两个黑色 2-节点，中键带着一条红边向上冒。如果上面是 2-节点就把它变成 3-节点并结束；如果上面也是 3-节点就继续向上分裂，直到被接住或到达根（对应 2-3 树的根分裂，树高加 1）。

![插入 H 的过程：H 挂在 R 左边形成连续两条左红边，右旋 S 后 R 的两个子边都红，颜色反转后红边升到 E 的右边，再左旋 E，最后 R 成为新的根](/image/post/study/algorithm/lec09/insert-recursive.webp)

## 递归插入 put

公开的 `put(key, val)` 委托私有递归方法插入，并在整棵树调整结束后强制把 `root.color` 染成 `BLACK`（根没有父边，递归期间若变红只代表红边向上冒出）。

```java
public void put(Key key, Value val) {
    root = put(root, key, val);
    root.color = BLACK;
}

private Node put(Node h, Key key, Value val) {
    if (h == null) return new Node(key, val, RED, 1);

    int cmp = key.compareTo(h.key);
    if      (cmp < 0) h.left  = put(h.left,  key, val);
    else if (cmp > 0) h.right = put(h.right, key, val);
    else              h.val   = val;

    if (isRed(h.right) && !isRed(h.left))      h = rotateLeft(h);
    if (isRed(h.left)  &&  isRed(h.left.left)) h = rotateRight(h);
    if (isRed(h.left)  &&  isRed(h.right))     flipColors(h);
    h.size = size(h.left) + size(h.right) + 1;

    return h;
}
```

用**契约—基态—中间态**拆解私有 `put(h, key, val)`：

- **契约**：把 `key`—`val` 插入以 `h` 为根的子树，返回新子树根。返回的子树内部合法（有序、无右倾红边、无连续红边、黑高相等、`size` 正确）；返回根自己的入边颜色可以是红的，留给父节点处理。
- **基态**：`h == null` 时查找落空，返回 `new Node(key, val, RED, 1)`。两条空子边都是黑色，内部合法，红色入边交给父节点。
- **中间态**：按比较结果递归左或右子树并接回链接（相等时只覆盖 `val`）；回溯时依次执行三行修复条件，重算 `h.size`，返回 `h`。

### 为什么三种判断就够

先记两个前提：

1. 递归只改动左右子树中的**一侧**，另一侧保持原样；返回的子树内部合法，只有它根节点的入边可能变红。
2. 左右旋都继承原根颜色（`x.color = h.color`），只有 `flipColors` 会把黑根变红，且同时把它的**两条子边都变成黑边**。因此，原本黑的子树若返回红根，其两子必黑。

![三种修复条件对应的形状：右边红而左边黑时左旋；连续两条左红边时右旋，转动后两边都红；两边都红时颜色反转](/image/post/study/algorithm/lec09/red-link-up.webp)

按返回后 `h` 的右、左子边颜色分类，所有可能状态只有 5 种：

- **右红**：右边变红只可能来自右子树的 `flipColors`，故右孩子的两子必黑；左子树未被改动。
  - 若**左黑**：唯一违规是右倾红边，做 `rotateLeft` 后新根右黑、左孩子 `h` 红且 `h` 两子皆黑，后面两条判断不触发。
  - 若**左红**：旧树左红说明 `h` 必黑且左左必黑，跳过前两条判断，直接 `flipColors` 变成红根配两个黑孩子。
- **右黑**：只需看左子树。
  - 若**左黑**：合法，不动。
  - 若**左红且左左黑**：当前层是合法的 3-节点；即便 `h` 自己也是红的，这条连续红边会在返回后由父节点作为“左红且左左红”处理。
  - 若**左红且左左红**：`h` 必黑（否则红父不可能生出红左子，黑左子变红又只会来自两子皆黑的 `flipColors`）。先 `rotateRight` 得到黑根配两红子，紧接着触发第三条 `flipColors`，得到红根配两黑子。

| 返回后 `h` 的边颜色 | 当前状态 | 处理 |
| :--- | :--- | :--- |
| 右红、左黑 | 右孩子是红根，两条子边都黑；只有一条右倾红边 | 左旋 |
| 右红、左红 | 左孩子没动、本来就红，`h` 是黑的；两边都红 | 颜色反转 |
| 右黑、左红、左左红 | `h` 是黑的；两条相连的左倾红边 | 右旋，紧接着颜色反转 |
| 右黑、左红、左左黑 | `h` 黑时是合法 3-节点；`h` 红时把连续红边交给父节点 | 不处理 |
| 右黑、左黑 | 两边都是黑边，合法 | 不处理 |

:::note
三行 `if` 的顺序不能互换：`rotateLeft` 可能制造出新形状但不会误触后两条，`rotateRight` 之后的新形状刚好由紧随其后的 `flipColors` 接手，且每次进入 `flipColors` 时 `h` 都一定是黑根配两红子。
:::

每次插入沿一条 $O(\log n)$ 的路径递归，回溯每层只做常数次旋转和改色，最坏时间复杂度 $O(\log n)$。

## 构造过程与复杂度

下图对比了 `S E A R C H X M P L` 按原序（左列）和升序（右列）插入的过程。同样的升序输入在 BST 里会退化成单链，在红黑树里却始终保持对数级高度，所有路径黑边数相等。

![红黑树的构造过程：左列按 S E A R C H X M P L 插入，右列按升序 A C E H L M P R S X 插入；红色是红边，黑色是黑边，灰色是本步未变的节点](/image/post/study/algorithm/lec09/construction.webp)

| 操作 | 时间 | 做法 |
| :--- | :--- | :--- |
| `get` | $O(\log n)$ | 与 BST 相同，比较后进入一侧子树，颜色不参与 |
| `put` | $O(\log n)$ | 沿查找路径递归，返回时每层做常数次修复 |
| `size` | $O(1)$ | 直接返回根节点记录的 `size` |
| 中序遍历 | $O(n)$ | 与 BST 相同的栈式迭代器，每个节点进出栈一次 |

删除操作同样需要维持这 5 条不变量，但要额外处理从兄弟借红边的问题，实现比插入复杂得多，本讲不展开。
