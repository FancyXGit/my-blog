---
title: "寻址"
publishDate: "2026-12-02"
updatedDate: "2026-12-02"
description: "关于IP地址及其分层结构"
seriesId: cs168
orderInSeries: 7
tags: ["学习", "cs168", "网络", "路由"]
coverImage:
    src: "/image/post/study/cs168/lec07/cover.webp"
    alt: "花朵与圆月"
---

## 分层寻址

为了查询效率，机器的地址被设计为分层结构。例如下图，所有网络1的机器的地址都以1开头

![分层寻址](/image/post/study/cs168/lec07/hierarchy-addressing.webp)

如此，路由表的设计就会比较简单。不需要再为每一个精确的地址存储一项，而可以将多项综合起来。例如对于路由R9所有前缀为1，3的地址都去R6；所有前缀为4的地址都去R8

![分层转发表](/image/post/study/cs168/lec07/hierarchy-router-table.webp)

这样子也会使得路由表更稳定，例如当网络4新增了一台主机时，因为一样是以4开头的地址，因此R9的路由表不需要修改  
对于内部的路由器，R9是唯一的出口，因此可以配置默认路由，即路由表内只存储本地网络的路由器，当不命中时说明是外部的，可以全部走R9。这也是一种自然的聚合路由表相同表项的结果

![默认路由](/image/post/study/cs168/lec07/default-route.webp)

事实上大部分主机都只有一条硬编码的默认路由，例如家里的电脑只有一条表项就是指向家中的路由器

## IP地址

### 分层

IP地址是用来唯一表示一台主机的数字。具体IPv4地址是32字节，IPv6地址是128字节  
现代IP地址的分配方法是CIDR(Classless Inter-Domain Routing)。IP地址分为两部分，前半部分是网络号，后半部分是主机号。同一个网络内的主机其网络号一般都是相同的。而且这样的分配方式是多层的，也就是最上层组织拥有最大范围的IP地址（对应网络区域的位数最小，前缀最短），然后再分配给下一级组织一个更小的范围（对应网络区域的位数更大，前缀更长）  
ICANN是负责IP地址分配的组织，ICANN将IP地址分配给RIR(Regional Internet Registry)，RIR再分配给ISP或者其他大型组织，组织内部也可以继续花费

![IP地址分配](/image/post/study/cs168/lec07/ip-address-allocation.webp)

### 写法

有一些简便的方法可以代表一个IP地址的范围

1. 斜杠表示法：192.168.1.1/24匹配全部前缀为192.168.1的地址
2. 子网掩码，255.255.255.0将前24位固定。掩码中1表示固定，0表示可以为任意。前3个255表示前24位固定为1，后8位任意

### 最佳前缀匹配

有了IP的分层结构之后可以很轻松地聚合路由表。例如图中4.12.0.0/16和4.29.0.0/16都可以聚合为4.0.0.0/8的一项

![聚合路由表](/image/post/study/cs168/lec07/aggregate-router-table.webp)

但是如果Stanford直接与Orange相连，那么事实上R6可以直接发往R7到达Stanford而不需要再经过AT&T。为此我们执行最长前缀匹配，也就是对于一个目的地IP地址选择路由表中前缀最长的那一项作为下一跳。例如图中选择4.29.0.0/16而不是4.0.0.0/8

![最长前缀匹配](/image/post/study/cs168/lec07/longest-prefix-match.webp)
