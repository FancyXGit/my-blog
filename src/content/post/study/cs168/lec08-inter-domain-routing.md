---
title: "域间路由"
publishDate: "2026-12-02"
updatedDate: "2026-12-02"
description: "AS的定义，Gao-Rexford条件，以及所导出的域间路由的无谷特性"
seriesId: cs168
orderInSeries: 8
tags: ["学习", "cs168", "网络", "路由"]
coverImage:
    src: "/image/post/study/cs168/lec08/cover.webp"
    alt: "花朵"
---

## AS

### 定义

我们之前讲的都是域内路由。现在我们考虑不同的本地网络之间应该怎么建立网络关系。为了定义本地网络，我们给他们一个名字，称为AS(Autonomous System)，自治系统。每一个AS都是一个独立的网络，拥有自己的路由器和路由协议  
如果要成为一个AS，需要向IANA申请一个AS号。IANA是负责全球IP地址和AS号分配的组织。例如UCB的AS号是25，中国移动的AS号是9808。每一个AS号都是唯一的，全球范围内不能重复。由此可以由AS号来唯一标识一个AS  

### 类型

我们定义两类AS

- Stub AS：只为本地网络的主机提供网络连接，它不转发通向其他AS的数据包。类似于本地网络中的end-host
- Transit AS：除了为本地网络的主机提供网络连接之外，还可以转发通向其他AS的数据包。类似于本地网络中的router

stub AS的现实例子包括使用互联网服务的组织，但是他们不提供互联网服务，例如一个大学。Transit AS的现实例子包括互联网运营商，例如AT&T、中国移动等

### 关系

AS之间定义了3种关系。对于本AS来说，其他相连的AS可以是以下三种关系之一

1. Customer：该AS向本AS付费以使用本AS的网络服务
2. Peer: 该AS与本AS互相免费提供网络服务
3. Provider: 该AS为本AS提供网络服务，并向本AS收取费用

为此我们可以画出一幅图展示一个网络中的AS以及他们之间的关系：

![AS关系](/image/post/study/cs168/lec08/as-relationship.webp)

图中的无向边表示两个AS之间互相为Peer。箭头表示指向的AS是Customer，箭头的起点是Provider，例如C指向F，F向C付费以获得网络服务  
图中最底下的F,G,H是stub AS，他们只有箭头指向他，不提供网络服务。其余的都是transit AS，他们有出口的箭头，说明其提供互联网服务并收费  

### 特征

- 无环

AS图一定是无环的，对于付费关系来说一定存在一个终点，而不能钱最后又回到自己的位置。但是注意这个只对于有向环成立，peer关系成为环是允许的

![AS无环](/image/post/study/cs168/lec08/as-acyclic.webp)

- 顶层

AS图一直向上走，最终会到达顶层的AS。顶层的AS没有provider，也就是没有箭头指向它。顶层的AS都通过peer关系互相连接（因为如果有provider-customer关系，那么其中一个就不能是顶层了），同时为了保证整个互联网的连通性，顶层的AS之间必须互相连接。顶层的AS也被称为Tier-1 AS

![AS顶层](/image/post/study/cs168/lec08/as-top-tier.webp)

## 路由规则

### Gao-Rexford

域间协议的路由规则仍然希望路由有效（无环，无死路），但是其不再追求全局的最低成本，而是要具体考虑AS自身的政策。例如，一个AS可能不希望自己的流量经过某些AS，也不希望某些AS的流量经过自己。我们的域间路由协议应该支持每个AS自由设置自己的路由规则  
实践中大多数AS会根据惯例来制定政策，这些惯例被成为Gao-Rexford条件，这些条件基于现实利益提出

1. 当一个AS可以选择多条路径转发数据时，选择最赚钱的路径
2. AS不做免费劳动。也就是说AS只广播能赚钱的路径

### 允许

具体来看，第一种情况，B有两个Customer，分别是A和C。B会接受这样的路径因为可以赚钱

![AS路由-两个Customer](/image/post/study/cs168/lec08/as-routing-two-customer.webp)

类似的，如果一个AS有一个Customer和一个Peer，AS仍然会接受这样的路径

![AS路由-Customer和Peer](/image/post/study/cs168/lec08/as-routing-customer-peer.webp)

如果一个AS有一个Customer和一个Provider，AS仍然会接受这样的路径，无论最终收益如何。因为B必须为C提供互联网服务，因此B必须接受A的路径，以连接互联网的更多部分

![AS路由-Customer和Provider](/image/post/study/cs168/lec08/as-routing-customer-provider.webp)

### 拒绝

如果AS连接两个Peer，他无利可图，因此会拒绝这样的路径

:::tip
也就是说，AS不会帮Peer转发数据做免费劳动
:::

![AS路由-两个Peer](/image/post/study/cs168/lec08/as-routing-two-peer.webp)

同理，对于一个AS连接一个Peer和一个Provider，以及连接两个Provider的情况，AS也会拒绝这样的路径

![AS路由-Peer和Provider](/image/post/study/cs168/lec08/as-routing-peer-provider.webp)
![AS路由-两个Provider](/image/post/study/cs168/lec08/as-routing-two-provider.webp)

### 无谷

由此我们得出了一个重要结论：在AS图中，路由是无谷的(valley-free)，也就是说，数据只会一路网上爬，到达最顶端可能会横着走，且只会横着走一次，然后一路向下走到达终点。这是因为

1. 数据包只能横着走一次（对应上文的Peer-Peer关系），然后就要立刻向下走（对应上文的Peer-Customer关系）
2. 一旦向下走，就只能接着往下走(对应Provider-Customer关系)

由于最开始数据一定向上走，因此当数据包决定横着或者向下走之后，他就只能继续向下，这就表现为无谷

![无谷](/image/post/study/cs168/lec08/valley-free.webp)
