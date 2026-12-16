# 博客优化报告

> 评估日期：2026-12-16
> 评估范围：站点源码（`src/`）、构建产物（`dist/`）、构建脚本（`scripts/`）、部署配置（`docs/nginx/`）
> 目标：在不改变现有信息架构的前提下，提升加载性能、渲染性能与可访问性/外观一致性。

## 结论摘要

框架基础良好：Astro 5 静态输出、搜索与评论（Pagefind / Giscus）均已懒加载、字体自托管、图片上传时已转为 WebP、`/_astro/` 具备长期缓存头。

当前收益最高的改进集中在四件事：

1. **Nginx 未开启压缩**：文章页 HTML 原始约 706 KB，gzip 后仅 35.7 KB；全局 CSS 82.8 KB → 14.3 KB。
2. **图片缺少响应式尺寸与宽高**：上传只生成单一分辨率 WebP，Cover/正文图没有 `srcset`/`sizes`，正文图缺少 `width`/`height`（CLS）。
3. **大面积背景模糊**：8 个 `filter: blur(40px)` 固定层在 5 处重复，滚动时绘制开销高且颜色写死不跟随主题。
4. **字体体积偏大**：4 个「latin」字重共约 226 KB，另有 110 KB 的 Fira Code。

---

## 一、性能

### P0-1 开启 HTTP 压缩（收益最大、改动最小）

**现状**

`docs/nginx/fancyflow.cn.conf` 中没有 `gzip` / `brotli` 配置，HTML / CSS / JS 均明文传输。

**实测数据（当前 `dist/` 产物）**

| 资源 | 原始大小 | gzip 后 |
| --- | ---: | ---: |
| 公式较多文章 HTML（`posts/study/linear-algebra/05-linear-space/index.html`） | 706.3 KB | 35.7 KB |
| 全局 CSS `_astro/_slug_.BdV-cOkj.css` | 82.8 KB | 14.3 KB |
| 文章页额外 KaTeX CSS `_astro/_slug_.CJYm590T.css` | 28.6 KB | 约 6 KB |

打开一篇数学笔记需要传输 700+ KB HTML，对国内网络影响明显。

**建议**

- 在 Nginx `server` 块开启 gzip（`text/html`、`text/css`、`application/javascript`、`application/json`、`application/xml`、`application/manifest+json`、`image/svg+xml`、`text/plain`），并设置 `gzip_vary on`、合理 `gzip_comp_level`。
- 若服务器支持 brotli 模块可同时开启；或在构建时预压缩 `.gz`/`.br` 并使用 `gzip_static on` / `brotli_static on`，降低服务器 CPU 与 TTFB。
- 将 `/image/`、`/musics/` 的缓存从 7 天适当延长（如 30 天）；`/_astro/` 已配置为一年 immutable，`/pagefind/` 7 天，保持即可。
- 同步更新 `docs/nginx/fancyflow.cn.conf`、`docs/nginx/fancyflow.cn.locations.conf` 与 `docs/server/apply-cn-nginx.sh`，保持部署脚本与仓库配置一致。

**涉及文件**：`docs/nginx/fancyflow.cn.conf`、`docs/nginx/fancyflow.cn.locations.conf`、`docs/server/apply-cn-nginx.sh`

---

### P1-1 响应式图片与尺寸元数据

**现状**

- `scripts/upload-to-r2.cjs`（及 PNG 版本）已把 `.png`/`.jpg` 转为同名 `.webp`（默认 quality 82），但只输出单一尺寸、保留原始分辨率。
- 本地 `image/` 共 395 个文件、约 262 MB，单张 PNG 最大约 16 MB。
- `src/components/blog/Masthead.astro` 的 Cover 使用普通 `<img>` + `fetchpriority="high"`，无 `srcset`/`sizes`/`width`/`height`（外层 `aspect-[16/9]` 避免了部分布局抖动）。
- 正文图片通过 `src/plugins/rehype-image-attrs.ts` 仅添加 `loading="lazy"` 和 `decoding="async"`，没有 `width`/`height`，未加载完成时会产生 CLS。
- 移动端会下载桌面宽度的同一张图片。

**建议**

1. 扩展上传脚本，按宽度生成多档变体（如 `480 / 800 / 1200 / 1600`，Cover 可只保留 `480 / 960 / 1440` 三档），并输出尺寸清单 JSON（路径 → 宽高）。
2. Cover 使用 `<picture>` 或 `<img srcset>`，配合 `sizes` 与 `width`/`height`；首屏 Cover 保留 `fetchpriority="high"`，但必须指向压缩后的合适尺寸。
3. 正文图片在 rehype 阶段根据清单写入 `srcset`、`sizes`、`width`、`height`；保留 `loading="lazy"` 与 `decoding="async"`。
4. 对超过一定尺寸的原图在上传阶段限制最长边（如 1920px），避免超大分辨率 WebP 仍在传输。

**涉及文件**：`scripts/upload-to-r2.cjs`、`scripts/upload-png-to-r2.cjs`、`src/components/blog/Masthead.astro`、`src/plugins/rehype-image-attrs.ts`

---

### P1-2 收敛重复的背景光斑

**现状**

同一组「8 个绝对定位渐变圆 + `filter: blur(40px)` + `fixed`」的标记在以下位置重复：

- `src/layouts/Base.astro`
- `src/layouts/BlogPost.astro`（顶部固定栏内重复一份）
- `src/components/layout/Header.astro`（移动端头部与抽屉各一份）
- `src/pages/index.astro`（首页另有一组 4 圆 blur-3xl）
- `src/components/SeriesPanel.astro`（侧栏渐变）

源码注释也已标注：`Too many absolutely positioned elements can affect performance`。大范围 `filter: blur()` 在低端移动设备滚动时绘制成本高；颜色硬编码为 `#B79CE0` / `#A3C6E1` / `#87ADD1`，不随主题变量变化。

**建议**

- 抽成一个全局组件（或 `body::before` 伪元素），用纯 CSS `radial-gradient` 实现柔光背景，不再使用 `filter: blur`，或减少到 1–2 个 GPU 合成层。
- 颜色映射到主题 CSS 变量（`--theme-accent-*` / `--hue` 等），浅色/深色主题统一控制。
- 同步删除各页面中重复的内联标记。

**涉及文件**：`src/layouts/Base.astro`、`src/layouts/BlogPost.astro`、`src/components/layout/Header.astro`、`src/pages/index.astro`、`src/components/SeriesPanel.astro`、`src/styles/global.css`

---

### P1-3 字体加载优化

**现状（`dist/_astro/` 实测）**

| 文件 | 大小 |
| --- | ---: |
| `SunghyunSans-Regular.latin.woff2` | 55.3 KB |
| `SunghyunSans-Medium.latin.woff2` | 56.2 KB |
| `SunghyunSans-SemiBold.latin.woff2` | 56.8 KB |
| `SunghyunSans-Bold.latin.woff2` | 58.0 KB |
| `FiraCode-VF.woff2` | 110.4 KB |

- 四个字重都会在页面中用到（正文 400、`font-medium` 500、标题 600、`strong` 700），即每个页面约 226 KB 拉丁字体。
- 名为 latin 子集但单字重 55 KB 偏大（常见拉丁子集约 15–25 KB），球字覆盖可能过宽。
- 未对首屏主字重做 `preload`。
- `font-display: swap` 可能造成字体切换抖动（CLS/FOUT）。
- Fira Code 仅在含代码的页面加载，可接受，优先级较低。

**建议**

- 检查并重新子集化 `SunghyunSans`（如仅 ASCII + 常用拉丁符号），或确认是否有可变字体版本。
- 合并字重：可将 500 映射到 400/600，或只保留 400/600/700 三档（视设计需要）。
- 对 Regular（400）加 `<link rel="preload" as="font" type="font/woff2" crossorigin>`，避免预加载全部字重。
- 用 `size-adjust`/`ascent-override` 配置本地回退字体，减轻 swap 抖动。
- Fira Code 可评估裁剪字符集或换更轻的等宽字体，非必做。

**涉及文件**：`src/styles/global.css`、`src/components/BaseHead.astro`、`src/assets/fonts/`

---

### P1-4 KaTeX CSS 按需加载

**现状**

- `src/layouts/BlogPost.astro` 顶层 `import "katex/dist/katex.min.css"`，所有文章页（当前 98 篇）都会加载 28.6 KB 的 KaTeX CSS（以及字体声明），哪怕没有公式。
- 公式页 KaTeX 生成的 HTML 体积较大（实测某篇约 340 KB 为 KaTeX 标记），开启 gzip 后可接受，不建议改为客户端渲染。

**建议**

- 在 remark/rehype 阶段检测页面是否含数学公式（如输出 frontmatter 标记或检查渲染结果是否含 `.katex`），仅在需要时通过 `<link>` 引入 KaTeX CSS。
- 或使用 Vite `?url` 导入 CSS 并在布局中有条件输出链接。

**涉及文件**：`src/layouts/BlogPost.astro`、`astro.config.ts` 或新增 remark 插件

---

### P2-1 博客页脚本问题与性能细节

1. **无侧栏/无目录时抛错**：`src/layouts/BlogPost.astro` 中 Series 面板脚本在找不到 `#series-panel` 时直接 `throw new Error`，TOC 脚本在没有 `#toc-panel` 时也会抛错并输出 `console.error`，导致大量文章页控制台报错。应改为提前 `return`，或把脚本移入对应组件按需渲染。
2. **TOC 滚动监听**：`src/components/blog/TOC.astro` 在每个 `requestAnimationFrame` 内遍历所有标题并调用 `getBoundingClientRect()`，触发布局读取；可改为 `IntersectionObserver`，或在初始化时缓存标题偏移量。
3. **搜索快捷键 `/`**：`src/components/Search.astro` 未排除输入框焦点场景，`event.target` 为 `input`/`textarea`/`contenteditable` 时不应打开搜索框。
4. **减少动效偏好**：`html` 的 `scroll-smooth`、各类 `transition-all` 与 `scrollTo({ behavior: "smooth" })` 未适配 `prefers-reduced-motion`。
5. **音乐页外部依赖与预加载**：`src/components/music/SimpleAPlayer.astro` 从 `unpkg.com` 外链加载 APlayer，国内网络存在可用性风险；初始化时一次性拉取所有曲目的 `.lrc`，建议改为播放时按需加载；`preload: "auto"` 可评估改为 `metadata`。
6. **复制代码按钮**：`BlogPost.astro` 中在 `DOMContentLoaded` 后扫描所有 `pre` 并注入按钮，可移到统一的页面加载钩子（未来若启用 View Transitions 也需要注意 `astro:page-load`）；按钮建议补充 `aria-label` / `aria-live` 反馈。

**涉及文件**：`src/layouts/BlogPost.astro`、`src/components/blog/TOC.astro`、`src/components/Search.astro`、`src/components/music/SimpleAPlayer.astro`

---

## 二、外观与体验 / 可访问性

1. **浅色主题次级文字对比度偏低**
   - `--theme-color-*` 由同一前景色叠加不同 alpha 得到，`text-lighter`（alpha 0.395）、`text-light`（alpha 0.5）用于日期、TOC 条目、元信息、图注、`No tags` 等小字。
   - 在 96% 亮度的浅色背景上估算对比度约 2.5–3.5:1，低于 WCAG AA 小字 4.5:1 的要求；深色主题也建议复核。
   - 建议为浅色主题单独提高次级文字 alpha 或定义实色变量，并用 Lighthouse / axe 验证。

2. **移动端缺少 TOC**
   - `BlogPost.astro` 中移动端 TOC 按钮与相关脚本整段被注释（标记 `NEEDS IMPROVEMENT`），长笔记在手机上无法快速跳转。
   - 建议实现底部抽屉或可折叠目录，可复用 Series 面板的移动端模式。

3. **宽表格在窄屏被裁切**
   - `html` 设置了 `overflow-x-hidden`，正文表格只有 `overflow-hidden rounded-lg`，没有横向滚动容器；宽表格在手机上会被裁掉且无法左右滑动。
   - 建议用 rehype 插件把 `<table>` 包进 `overflow-x-auto` 容器；`.katex-display` 也可加横向滚动。

4. **焦点态与键盘可访问性**
   - 多数可点击元素只有 hover 样式，缺少统一的 `:focus-visible` 样式。
   - 正文图片点击放大仅绑定鼠标点击，图片不可聚焦、没有 dialog 语义与 Esc 提示。
   - `ThemeToggle.astro` 的 `sr-only` 文案固定为 `Dark Theme`，不随当前状态变化。

5. **移动端 hero 高度**
   - `src/pages/index.astro` 的 `h-screen` 在 iOS 地址栏显示/隐藏时会造成高度跳动，可改为 `min-h-[100svh]`。

6. **排版细节**
   - 正文段落可加 `text-wrap: pretty`、标题 `text-wrap: balance`，改善中英混排换行。
   - 移动端正文 20px、桌面 16px 的跳变略大，可考虑桌面端 17–18px。
   - CJK 回退字体栈可显式补充 `PingFang SC`、`Noto Sans SC` 等。
   - 主导航当前页只有 `aria-current`，缺少视觉高亮；页脚/导航可补充 `Music`、`Tags`、`RSS` 入口（首页已有 Music 按钮但导航缺失）。

7. **主题初始化位置**
   - `ThemeProvider.astro` 位于 `<body>` 内，建议移到 `<head>` 中内联执行，进一步避免极端情况下的主题闪烁。
   - `BaseHead.astro` 中 `theme-color` 初始 `content=""`，建议给出浅色/深色默认值，或由内联脚本在首帧前写入。

8. **代码与样式清理**
   - `BlogPost.astro`、`Header.astro` 中存在大量注释掉的旧标记与逻辑，背景渐变标记多处重复。
   - `global.css` 使用大量 `!important`，`tailwind.config.ts` 的 safelist 包含 40 个颜色类，可评估缩减。
   - 以上不直接影响用户，但能降低后续维护与改动成本。

**涉及文件**：`src/styles/global.css`、`tailwind.config.ts`、`src/layouts/BlogPost.astro`、`src/components/layout/Header.astro`、`src/components/ThemeProvider.astro`、`src/components/ThemeToggle.astro`、`src/components/BaseHead.astro`、`src/pages/index.astro`、`src/components/BaseHead.astro`

---

## 三、SEO / 元数据小修

- `BaseHead.astro` 的 Twitter 卡片标签使用了 `property=`，规范应使用 `name=`（`twitter:card`、`twitter:url`、`twitter:title`、`twitter:description`、`twitter:image`）。
- 补充 `og:image:alt`。
- 生产环境同时输出 `/icon-512x512.png` 与 `/favicon-32x32.png` 两个 favicon 链接，可只保留 32px（512 留给 manifest / apple icon）。
- 文章页可补充 `BlogPosting` JSON-LD 结构化数据。
- RSS 仅在 `<head>` 中自动发现，可在页脚或导航增加可见入口。

**涉及文件**：`src/components/BaseHead.astro`、`src/components/layout/Footer.astro`、`src/layouts/BlogPost.astro`

---

## 四、实施路线图

### 第一批（P0，快速见效）
- [ ] Nginx 开启 gzip / 预压缩并同步部署脚本
- [ ] `ThemeProvider` 移至 `<head>`，补全初始 `theme-color`
- [ ] 修复 `BlogPost.astro` 中 Series / TOC 脚本在元素缺失时抛错
- [ ] 搜索 `/` 快捷键排除输入焦点
- [ ] 调整浅色主题次级文字对比度
- [ ] 表格包横向滚动容器
- [ ] KaTeX CSS 按需加载

### 第二批（P1，核心性能）
- [ ] 图片上传生成多尺寸 WebP 变体与尺寸清单
- [ ] Cover / 正文图片接入 `srcset`/`sizes`/`width`/`height`
- [ ] 背景光斑收成一个无 `filter: blur` 的主题化组件
- [ ] 字体子集化、合并字重并 preload Regular
- [ ] TOC 滚动监听改用 `IntersectionObserver` 或缓存偏移
- [ ] 移动端 TOC 抽屉
- [ ] 自托管 APlayer，歌词按需加载

### 第三批（P2，体验打磨）
- [ ] 统一 `:focus-visible` 与 `prefers-reduced-motion`
- [ ] 图片放大支持键盘与 dialog 语义
- [ ] 排版细节（`text-wrap`、正文尺寸、CJK 字体栈、导航当前页高亮）
- [ ] 移动端 hero 改用 `100svh`
- [ ] Twitter meta 修正、JSON-LD、favicon 去重
- [ ] 清理注释旧代码、重复背景标记与无用 safelist

---

## 附：本次评估使用的构建产物数据

- 文章页总数：98
- 最大文章 HTML：`dist/posts/study/linear-algebra/05-linear-space/index.html`，699,449 字节（UTF-8 706,297 字节），gzip 后 35.7 KB
- 全局 CSS：`dist/_astro/_slug_.BdV-cOkj.css`，82.8 KB，gzip 后 14.3 KB
- 文章页额外 CSS：`dist/_astro/_slug_.CJYm590T.css`，28.6 KB
- 懒加载 Pagefind 模块：`dist/_astro/init-pagefind.B-ohYEbr.js`，81.1 KB（首次打开搜索时才加载）
- 本地图片目录：`image/` 395 个文件，约 262 MB（PNG 371 个约 210 MB，JPG 24 个约 52 MB）
- 本地音频目录：`musics/` 56 个文件，约 237 MB
