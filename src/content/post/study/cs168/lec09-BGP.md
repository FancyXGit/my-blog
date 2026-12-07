---
title: "BGP"
publishDate: "2026-12-07"
updatedDate: "2026-12-07"
description: "BGP的导入导出规则，Gao-Rexford条件，内部与边界路由器，iBGP与eBGP，热土豆路由，MED"
seriesId: cs168
orderInSeries: 9
tags: ["学习", "cs168", "网络", "路由"]
coverImage:
    src: "/image/post/study/cs168/lec09/cover.webp"
    alt: "草坪与大树"
---

## 导入与导出

BGP是一种域间路由协议，用于在AS之间建立路由关系。其理念类似于距离向量协议，每一个AS都能接受到邻居的路由信息，并且可以向邻居发送自己的路由信息。但是与距离向量协议不同的是，BGP中的AS按照自己的政策，决定接受哪些路由，以及向邻居发送哪些路由  
AS接受邻居的路由信息，称为导入(import)，AS向邻居发送自己的路由信息，称为导出(export)

![BGP导入导出](/image/post/study/cs168/lec09/bgp-import-export.webp)

## 实现Gao-Rexford条件

回顾上文讲到的Gao-Rexford条件，可以总结出以下的结论，如果一个AS遵从Gao-Rexford条件：

- 导入路由的时候，优先选择Customer，其次是Peer，最后是Provider

![BGP导入优先级](/image/post/study/cs168/lec09/bgp-import-priority.webp)

- 导出时的规则有点复杂
  - 如果是Customer传来的，那么可以导出给所有邻居
  - 如果是Peer或者Provider传来的，那么只能导出给Customer

![BGP导出规则-1](/image/post/study/cs168/lec09/bgp-export-rules-1.webp)
![BGP导出规则-2](/image/post/study/cs168/lec09/bgp-export-rules-2.webp)
![BGP导出规则-3](/image/post/study/cs168/lec09/bgp-export-rules-3.webp)

:::tip
这里的导入导出规则和上一章讲的Gao-Rexford条件许可的AS之间的路由关系是一致的
:::

假设 AS 图是分层且无环的，并且所有 AS 都遵守 Gao-Rexford 规则，那么我们就能保证稳态下的可达性（任意两个AS都能通信）与收敛性（所有路由最终都会稳定下来）

## 环路

由于每个AS都根据自己的政策来决定导入和导出什么路由，因此可能会在AS图中产生环路

![BGP环路](/image/post/study/cs168/lec09/bgp-loop.webp)

为了解决这个问题，BGP通告需要带上AS路径信息，就是这条路由接下来要经过哪些AS（AS编号是唯一的）。可以对比的是距离向量协议广播成本，而BGP广播的是路径  
如此，如果一个AS收到一条路由信息，发现自己已经在这条路由的AS路径中，那么就说明这条路由是一个环路，就会被丢弃

## 内部与边界路由器

目前我们都把一个AS当作一个整体来看，但是实际上一个AS内部有很多路由器。我们需要让AS内部的路由器协同工作，因为请求在一个AS内部各个地方产生，所以所有的路由器都要学习BGP的部分知识，这样才能跨AS传递信息  
一个AS内部的路由器分为两类：

1. 内部路由器（Internal Router）：只与同一个AS内部的路由器相连，负责在AS内部传递路由信息
2. 边界路由器（Border Router）：与其他AS的边界路由器相连，负责在AS之间传递路由信息

![AS内部与边界路由器](/image/post/study/cs168/lec09/internal-border-router.webp)

:::note
只有边界路由器与其他AS对话
:::

## 外部与内部BGP

我们将路由器区分为了边界和内部，BGP也同样区分为外部和内部

- 外部BGP（eBGP）：边界路由器之间的BGP对话
- 内部BGP（iBGP）：同一个AS内部的路由器之间（内部和边界）的BGP对话

eBGP发生在不同AS的边界路由器之间，它做的工作实际上就是上文讲到的根据条件导入和导出路由信息。如果一个边界路由器接受一个路由消息，他会使用iBGP发送给本AS的其他路由器（包括内部和边界）

![eBGP](/image/post/study/cs168/lec09/ebgp.webp)
![iBGP](/image/post/study/cs168/lec09/ibgp.webp)

iBGP和IGP不同，虽然他们看起来很像，都是在一个AS内部交换信息。iBGP用于AS内部了解如何通往其他AS，而IGP是域内协议，用于了解如何通往AS内部的其他路由器

![路由协议](/image/post/study/cs168/lec09/routing-protocol.webp)

## 协同工作

IGP, eBGP, iBGP协同配合，从而建立了一个路由器到网络中任意一个其他路由器的路由（AS内部与AS外），具体步骤如下

1. IGP在AS内部的路由器之间建立路由信息，这样每个AS内部的路由器之间可以互相到达
2. 各AS之间运行eBGP，边界路由器之间交换路由信息，建立AS之间的路由信息
3. 各AS内部运行iBGP，路由信息在AS内部传播

每张路由器有两张转发表，分别记录了到AS内部目的地的下一跳，以及到AS外部地点的出口路由器

![两张转发表](/image/post/study/cs168/lec09/two-forwarding-tables.webp)

## 多链路

### 热土豆路由

目前我们考虑的都是AS之间只有一条链路的情况，但是现实中两个AS之间的连接关系可能很复杂，AS之间会有多条链路进行连接。这样就产生了问题，既然有多条链路，应该选哪一条呢？

![多链路](/image/post/study/cs168/lec09/multi-link.webp)

通常采用的策略是：选择一条在自己的AS内部路径最短的线路，以节省带宽花费。这样大部分路径都放到其他AS内部了，减少了自己的带宽负担  
eBGP在多连接的情况下仍然可以正常工作，例如图中A和D会向F和I各发送eBGP路由通知，这样AS内部的所有路由器通过iBGP都能看到两条通告，分别通过不同的边界路由器到达同一个地点Y  

![多链路eBGP](/image/post/study/cs168/lec09/multi-link-ebgp.webp)
![多链路iBGP](/image/post/study/cs168/lec09/multi-link-ibgp.webp)

每个路由器只要选择最近的出口，就可以实现数据在AS内部的最短传输。例如E会选择F作为出口  
这种路由方式成为热土豆路由(Hot Potato Routing)，和“烫手的山芋”这种游戏很像

![选择最近出口](/image/post/study/cs168/lec09/choose-nearest-exit.webp)

### MED

如果一个路由器到两个出口路由器的距离相同（就是到两个出口路由器都是相等最短的距离），那么对于本AS来说选择哪个都一样。但是对于其他AS来说，不同的出口路由器到了他们的AS内部走的路径是不同的，所以一般选择对方AS内部路径最短的出口路由器  
例如图中，H到达F和J的内部路径相同，但是对方AS(Verizon)肯定偏好紫色路径而不是黄色路径。这样为他人着想是有好处的，因为本AS也会成为其他AS出口的对象

![两条路由距离相同](/image/post/study/cs168/lec09/same-distance.webp)

但是实际上BGP协议并不会让我们知晓对方AS的内部状态，因此对方需要在BGP通告中附加一个额外的字段，表示他们偏好这个数据从哪一个入口进入  
导出通告中的这些附加信息被称为多出口鉴别器(Multi-Exit Discriminator, MED)，它是一个整数，越小表示越偏好

![MED](/image/post/study/cs168/lec09/med.webp)

## 优先级

事实上除了上文讲到的，AS选择导入路由的策略还有很多，可以总结出优先级规则

1. 使用Gao-Rexford条件，优先选择Customer，其次是Peer，最后是Provider
2. 如果多条路径有相同的Gao-Rexford优先级，选择较短的（经过的AS较少，通过BGP附带的路径判断）
3. 如果多条路径长度相同，则选本AS中最近的出口路由器的路径
4. 如果多条路径到出口路由器距离相同，选择MED更低的路径
5. 如果还相同，随便选一个，或者还有其他规则

:::tip
注意，路径的长度指经过AS的数量。较短的路径实际长度不一定更短，例如经过多个AS但每个内部只一条，与经过一个AS，但是内部很多跳。我们无法得知其他AS内部的情况
:::
