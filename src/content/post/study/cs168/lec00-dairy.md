---
title: "记录"
publishDate: "2026-11-10"
updatedDate: "2026-12-17"
description: "学习UCB CS168的记录"
tags: ["学习", "笔记", "CS168"]
seriesId: cs168
orderInSeries: 99
---

## 日程

- 2026-11-09
  - LEC: 01 Intro 1: Layers of the Internet
  - BOOK: Chapter 1.1 - 1.3
- 2026-11-10
  - LEC: 02 Intro 2: Design Principles
  - BOOK: Chapter 1.4 - 1.5
- 2026-11-11
  - LEC: 03 Intro 3: Links
  - BOOK: Chapter 1.6
- 2026-11-13
  - LEC: 04 Routing 1: Principles
  - LEC: 05 Routing 2: Distance Vector
- 2026-11-19
  - LEC: 06 Routing 2: Distance Vector(continued)
  - BOOK: Chapter 2.1 - 2.4
  - BLOG: LEC01; LEC02; LEC03
- 2026-11-20
  - LEC: 07 Routing 3: Link State, Addressing
  - LEC: 08 Routing 4: Routers
  - BLOG: LEC04
- 2026-11-21
  - LAB: Project 1A: Traceroute
- 2026-11-22
  - LAB: Project 1B: Traceroute
  - BLOG: LEC05
- 2026-11-30
  - LEC: 09 Routing 5: BGP I
  - BOOK: Chapter 2.5 - 2.9
- 2026-12-01
  - LEC: 10 BGP II
  - LAB: Project 2: Routing: Stage 1-9
- 2026-12-02
  - BLOG: LEC06; LEC07; LEC08
  - LAB: Project 2: Routing: Stage 10
- 2026-12-03
  - LEC: 11: Transport 1: TCP I
- 2026-12-04
  - LEC: 12: Transport 2: TCP II
- 2026-12-08
  - BLOG: LEC09
- 2026-12-09
  - BLOG: LEC10
- 2026-12-10
  - LEC: 13: Transport 3: Congestion Control I
  - LEC: 14: Transport 4: Congestion Control II
- 2026-12-15
  - LEC: 15: Transport 4: Congestion Control II (continued)
  - LEC: 16: Applications 1: DNS
- 2026-12-17
  - BLOG: LEC11
- 2026-12-18
  - BLOG: LEC12
- 2026-12-19
  - LEC: 17: Applications 2: HTTP
- 2026-12-22
  - LEC: 18: End-to-End 1: Ethernet, STP
- 2026-12-26
  - BLOG: LEC13
- 2026-12-27
  - BLOG: LEC14
- 2026-12-28
  - LEC: 19: End-to-End 2: ARP, DHCP, NAT, TLS
  - LEC: 20: End-to-End 3: ARP, DHCP, NAT, TLS(continued)
  - BLOG: LEC15
- 2026-12-29
  - LAB: Proj3: Transport

## LAB

### Project 1: Traceroute

- 用时：6小时
- 难度：中等

由于Traceroute这个项目需要在GradeScope上面才能评测，我没有相应账号所以最后让AI写测试帮我打分。这个LAB其实还挺简单的，主要是要熟悉python语法（尤其是一行的for语句，非常精妙），然后要看清楚IPv4, UDP, ICMP的头部的字段，还要注意网络字节是按照大端序存储的。还有一个问题就是如果你和我一样是通过云服务器（本实验要求非WINDOWS环境，因为实验依赖一些WINDOWS没有的特性）来做这个实验的话，会发现会周期性地收到来自机房的ping，这样就会盖掉traceroute的结果，导致需要很早就开始过滤响应，才能得到正确的结果

### Project 2: Routing

- 用时：4小时
- 难度：中等
- 得分：100/100

```txt
...............................
----------------------------------------------------------------------
Ran 31 tests in 0.028s

OK

Overall scores:
        Stage 1 TestStaticRoutes                   :  1 / 1  passed
        Stage 2 TestForwarding                     :  4 / 4  passed
        Stage 3 TestAdvertise                      :  1 / 1  passed
        Stage 4 TestHandleAdvertisement            :  8 / 8  passed
        Stage 5 TestRemoveRoutes                   :  4 / 4  passed
        Stage 6 TestSplitHorizon                   :  1 / 1  passed
        Stage 7 TestPoisonReverse                  :  1 / 1  passed
        Stage 8 TestInfiniteLoops                  :  3 / 3  passed
        Stage 9 TestRoutePoisoning                 :  5 / 5  passed
        Stage 10 TestTriggeredIncrementalUpdates    : 31 / 31 passed

Total score: 100.00 / 100.00
```

这个实验我在本地WINDOWS环境下面做的。可能最大的困难就是环境的问题，在新版本的python中框架中的某些调用类已经不存在了，因此会报错`ModuleNotFoundError: No module named 'pkg_resources'`。我的解决办法是用了miniconda创建了python3.8.20的环境然后写的，每次写项目先打开`Anaconda Prompt`之后`conda activate <env>`执行指令。还有一个问题就是那个4444接口的路由图渲染不成功，是因为国内屏蔽掉了来自`jslibs`的资源，所以我让AI下好资源然后改了代码直接引用本地的，这样就没有网络问题了，之后才能开始正常写代码。这个项目其实比较简单，按照distance-vector的规则一步一步写，测试也不刁难，写对了都能通过的，参考文档非常详细，基本上等于把答案告诉你了。使用的python语法也很简单，主要是字典的使用。其实我吐槽一下，框架函数参数都没有类型注释，导致我写的时候很难自动补全。

### Project 3: Transport

- 用时：6小时
- 难度：中等
- 通过：30/30

```txt
Ran 30 tests in 28.873s

OK
```

这个实验说实话我写的糊里糊涂的，有时候都不知道我在干什么。主要是文档写的非常详细，基本上是伪代码的形式，只要照着翻译就可以了。但是苦于我的时间不够多（期末了要复习了），所以我也没有时间细细地去阅读框架了，就这样吧。
