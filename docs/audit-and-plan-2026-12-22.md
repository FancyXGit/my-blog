# 博客全面审查报告与改造方案（2026-12-22）

> **评估日期**：2026-12-22  
> **评估范围**：本地仓库源码（`src/`、`scripts/`、`astro.config.ts`、`tailwind.config.ts`、`docs/nginx/`）+ 线上 `new` 服务器实测（nginx 1.24、`/var/www/fancyflow.cn`、`/var/www/cdn-fancyflow.cn`、HTTPS 实测响应）  
> **状态**：方案讨论稿（尚未修改任何源码或服务器配置）

---

## 一、线上现状与实测基线

### 1.1 已落地且运行良好的能力

- **传输与部署**：`new` 服务器已切至同源资源（`/image/`、`/musics/` 通过 nginx `alias` 挂载于 `/var/www/cdn-fancyflow.cn`），HTTP/2 + TLS 1.2/1.3 + gzip 均已启用。722 KB 的数学长文压缩后传输仅 **42 KB**（本机实测 TTFB ~50 ms）。
- **缓存策略**：`/_astro/` 为 `max-age=31536000, immutable`；`/image/` 与 `/musics/` 为 30 天；HTML 为 `no-cache` 每次部署即时生效。
- **前端克制度**：首屏业务 JS 仅数 KB，Pagefind（82 KB）与 Giscus 评论均已懒加载；`ThemeProvider` 已提前至 `<head>`；表格横向滚动、公式按需横向滚动、`:focus-visible` 与 `prefers-reduced-motion` 已上线。

### 1.2 实测数据快照（2026-12-22 `new` 服务器）

| 指标 | 实测值 | 备注 |
| --- | --- | --- |
| 文章总数 / 含 KaTeX 公式数 | 89 篇 / 40 篇 | 55% 文章不含公式，但全部加载 KaTeX CSS |
| 最大文章 HTML（原始 → gzip） | 722 KB → 42 KB | `linear-algebra/05-linear-space/index.html` |
| 全局 CSS / KaTeX CSS | 85 KB / 29 KB | 未压缩体积（`_astro/*.css`） |
| SunghyunSans 4 字重总量 | 229 KB | Regular 56K / Medium 57K / SemiBold 57K / Bold 59K |
| FiraCode-VF | 111 KB | 仅含代码块页面加载 |
| 线上图片总量（`/var/www/cdn-fancyflow.cn/image`） | 460 张 WebP / 57 MB | >1 MB 共 **9 张**，>500 KB 共 **29 张**，>300 KB 共 **49 张** |
| 本地原图目录（`image/`） | 460 个文件 | 原图完整保留，可无损源重编码 |
| 音乐曲目数（`src/data/music.ts`） | 26 首 | 打开音乐页会并发拉取全部 26 个 `.lrc` |

#### 线上体积最大的封面图（均为首屏 `fetchpriority="high"`）

| 文件（`/image/post/study/...`） | 体积 | 实测分辨率 | 页面实际最大显示宽 |
| --- | ---: | ---: | --- |
| `cs61c/lec17/cover.webp` | 2.67 MB | 5014×3340 | ~800 px（2× 屏 1600 px） |
| `cs61c/lec15/cover.webp` | 2.50 MB | 5760×4320 | ~800 px |
| `cs168/lec09/cover.webp` | 2.40 MB | 3840×2880 | ~800 px |
| `financial-markets/chapter2-cover.webp` | 2.37 MB | 3840×2160 | ~800 px |
| `financial-markets/financial-markets-chapter1-cover.webp` | 2.22 MB | **8000×5333** | ~800 px（单图解码内存 ~170 MB） |
| `cs61c/lec21/cover.webp` | 2.16 MB | 3840×2160 | ~800 px |
| `mit6s081/lec14/cover.webp` | 1.68 MB | 2912×1536 | ~800 px |
| `javase/2/cover.webp` | 1.59 MB | 4096×2304 | ~800 px |
| `principles-of-economics/chapter1/cover.webp` | 1.58 MB | 4096×3070 | ~800 px |

---

## 二、全面审查发现汇总

### 2.1 性能

1. **【P0】封面图分辨率严重超标**：`scripts/upload-to-r2.cjs` 转 WebP 未做宽度上限，4K/8K 原图直接编码上线；正文图 `src/plugins/rehype-image-attrs.ts` 缺少 `width`/`height`，加载时存在 CLS。
2. **【P1】8 层 `blur-2xl` / `blur-3xl` 固定光斑在 6 处重复绘制**：`src/layouts/Base.astro`、`src/layouts/BlogPost.astro`、`src/layouts/Series.astro`、`src/components/layout/Header.astro`（顶栏与移动抽屉各一份）、`src/pages/notes/[...slug].astro`、`src/pages/index.astro` 重复挂载全屏模糊合成层，且硬编码颜色不随主题变量联动。
3. **【P1】KaTeX CSS 全量引入**：`src/layouts/BlogPost.astro:3` 与 `src/layouts/Series.astro:3` 无条件 `import "katex/dist/katex.min.css"`，49 篇无公式文章多加载 29 KB CSS。
4. **【P1】SunghyunSans 体积偏大且未 `preload`**：4 个 `.latin.woff2` 共 229 KB（常规拉丁子集约 15–25 KB/字重），`src/components/BaseHead.astro` 未预加载 Regular，`@font-face` 未声明 `unicode-range`。
5. **【P2】Nginx 可进一步收紧**：`new` 上 nginx 1.24 已内置 `http_gzip_static_module`，但未启用构建期预压缩；未关闭 `server_tokens`；缺少 `HSTS`、`Referrer-Policy` 及 HTML 级 `X-Content-Type-Options`；`/pagefind/` 整目录缓存 7 天会导致 `pagefind-entry.json` 更新延迟；未配置 `open_file_cache`。
6. **【P2】音乐页外链与并发加载**：`src/components/music/SimpleAPlayer.astro` 从 `unpkg.com` 引入 APlayer（国内访问不稳定），初始化时并发请求 26 个 `.lrc`，且 `preload: "auto"` 会提前拉取音频。

### 2.2 视觉与色彩

1. **【P0 Bug】浅色模式次级文字比正文更深，且深浅两套正文均偏灰**：
   - `src/styles/global.css:76,142,188` 中正文 `--theme-text` 使用 `--theme-color-500`（alpha 仅 **`0.605`**），浅色下约 `#6b6e71`（对比度 ~4.7:1），深色下也是低对比雾灰。
   - 浅色块 `src/styles/global.css:95-96` 将 `--theme-color-450`（`text-light`）设为 **`0.68`**、`--theme-color-400`（`text-lighter`）设为 **`0.62`**，导致日期/图注/TOC 普通项反而比正文更深，视觉主次倒置。
2. **【P1】导航当前页无高亮 + 多处无效/错写类名**：
   - `src/components/layout/Header.astro:71-81` 仅设置 `aria-current="page"`，无视觉激活样式；顶栏缺少 `Music` / `Tags` / `RSS` 入口。
   - 残留无效类名：`src/pages/index.astro:60`（`'mt-[-100vh] pt-[100vh]'`）、`src/components/layout/Header.astro:35`（`'max-[320px]:hidden'`）、`src/components/Search.astro:18`（`'md:w-5/6'`）、`src/components/SeriesPanel.astro:28`（反引号包裹 `shadow-...`）、`src/components/blog/PostPreview.astro:28`（`sm:flex-gro`）、`src/layouts/BlogPost.astro:125` & `src/layouts/Series.astro:112`（`hover:text-bg-accent-base/90`）、`src/components/layout/Footer.astro:9`（`semibold`）。
   - 缺少全局 `::selection` 定制；`astro.config.ts:88` 与 `SimpleAPlayer.astro:232` 残留旧模板 `#2bbc8a`。
3. **【P2】代码块边界感弱**：浅色模式 `--code-bg` 与页面底色对比偏柔，缺少细边框与语言标签区分。

### 2.3 排版（待后续阶段处理）

1. **【P0】移动端 `html` 设为 `text-xl`（20px）**：`src/layouts/Base.astro:19` 把全局 `rem` 基准放大 1.25×，导致顶栏、留白、标题、按钮等比膨胀。
2. **【P1】全局 `h1–h6` `!important` 拍平层级 + 主标题桌面端截断**：`src/styles/global.css:222-243` 将 `h4–h6` 锁死在 `text-base`（与正文同大）并覆盖组件字号；`src/components/blog/Masthead.astro:68` 对文章主 `h1` 使用 `md:line-clamp-1`，桌面端打开文章长标题即被截断。
3. **【P1】窄桌面端（1024–1180px）三栏挤压**：`SeriesPanel`（288px）+ `TOC`（224px + 32px gap）同开时正文宽度被挤到 ~416px（仅 ~26 汉字/行）。
4. **【P1】中文回退字体栈与细节**：`tailwind.config.ts:100` 缺少 `PingFang SC`、`Hiragino Sans GB`、`Noto Sans SC`；缺少 `text-wrap: pretty / balance`；正文标题前 `#` 伪元素缺少右侧间距。

### 2.4 便利阅读（待后续阶段处理）

1. **【P0】缺少文末「上一篇 / 下一篇」**（尤其系列内按 `orderInSeries` 连续阅读导航）。
2. **【P0】移动端缺少 TOC 抽屉与返回顶部按钮**：`BlogPost.astro:101` 回顶按钮为 `hidden md:flex`，移动端 TOC 代码段仍被注释。
3. **【P1】TOC 进度条提前到达 100%**：`src/components/blog/TOC.astro:108-134` 按首尾标题区间计算进度而非整篇 `<article>` 高度，且每帧对所有标题调用两次 `getBoundingClientRect()`。
4. **【P1】代码复制按钮缺陷**（纳入本轮代码块改造一并修复）：`BlogPost.astro:156-188` 漏加 `.copy-code` 类名、缺 `type="button"` / `aria-label` 与剪贴板失败兜底，横向滚动时定位不稳定。
5. **【P1】其他体验与清理项**：章节标题 `#` 不可点击复制锚点（缺 `rehype-autolink-headings`）；图片灯箱未锁背景滚动/未显 `figcaption`/深色模式强制白底；搜索仅支持 `/` 缺 `Ctrl/Cmd + K`；文章列表每页仅 5 篇（89 篇需翻 18 页）；`Series.astro` 仍残留缺失 `#toc-panel` 时抛错及生产环境 `console.log`。

---

## 三、本轮优先改造方案（7 项详细设计）

以下 7 项为本轮拟落地的重点范围，其余排版与阅读增强项归档至第四节留待下一阶段。

### 方案 1：封面图与正文图尺寸治理

- **新增图片（修改 `scripts/upload-to-r2.cjs`）**：
  - 在 `sharp` 转 WebP 前增加等比缩限（`withoutEnlargement: true`）：
    - 封面图（文件名/路径含 `cover` 或显式参数）：最大宽度 **`1600px`**；
    - 正文图：最大宽度 **`1920px`**（保留灯箱放大看细节的清晰度）；
    - WebP 参数保持 `quality: 80–82, effort: 5`。
  - **可选方案二选一**：
    - **选项 1A（轻量版，推荐）**：保持单图 URL 不变，上传时把 `路径 -> { width, height }` 写入 `src/data/image-meta.json`，构建时由 `rehype-image-attrs.ts` 给正文 `<img>` 自动写入 `width`/`height` 消除 CLS。
    - **选项 1B（多档 `srcset` 版）**：封面额外生成 `800w` 与 `1600w` 两份，`Masthead.astro` 输出 `srcset` + `sizes="(max-width: 768px) 100vw, 800px"`，移动端进一步省流量。
- **原有图片（零破坏迁移）**：
  - 从本地 `image/` 原始 460 张图中筛选宽 > 1600 的封面与宽 > 1920 的正文图，直接从无损原图重新编码为限宽 WebP（避免 WebP 二次压缩劣化），同步覆盖到 `new`（`/var/www/cdn-fancyflow.cn`）与 Cloudflare R2（`cdn.fancyflow.top`）。
  - 所有 Markdown 与 URL 路径 **0 改动**；实测 2.5 MB 封面可降至 **100–180 KB**。

### 方案 2：固定光斑重构（保留氛围、去掉 `filter: blur`）

- **目标**：视觉上 95%+ 还原当前「薰衣草 `#B79CE0` + 雾霾蓝 `#A3C6E1`/`#87ADD1`」顶部柔光，同时彻底消除 6 处重复 DOM 与大半径模糊绘制开销。
- **做法**：
  1. 抽离单个全局背景层（`body::before` 或 `<AuroraBackground />`），用 3–4 层叠加的 `radial-gradient(ellipse ... at ..., color 0%, transparent 70%)` 替代 8 个 `rounded-full + blur-2xl` 元素（纯 CSS 渐变本身即平滑衰减，零模糊滤镜）。
  2. 光斑色值抽为 CSS 变量（`--aurora-1` / `--aurora-2` / `--aurora-3`），浅色与深色分别设定透明度，删除 6 个文件中重复的 56 处硬编码色块。
  3. 顶部吸顶栏（`BlogPost`、`Series`、移动端 `Header`）改为 `bg-bgColor/80 backdrop-blur-md` 轻毛玻璃，既遮挡滚动经过的正文，又自然透出顶部柔光。
  4. 首页 Hero 若需更浓郁的顶部光效，仅通过一个透明度修饰类提高该层强度即可。

### 方案 3：KaTeX 按需加载 + 自托管字体优化

- **KaTeX 按需加载**：
  1. 新增 `src/plugins/remark-has-math.ts`（挂在 `remarkMath` 之后），遍历 AST 检测到 `math` / `inlineMath` 节点即标记 `data.astro.frontmatter.hasMath = true`。
  2. 移除 `BlogPost.astro` 与 `Series.astro` 顶层无条件的 `import "katex/dist/katex.min.css"`，改为 `import katexCssUrl from "katex/dist/katex.min.css?url"`，经 `Base.astro` `<head>` 插槽仅在 `hasMath === true` 时输出 `<link rel="stylesheet" href={katexCssUrl}>`。
  3. 49 篇无公式文章立省 29 KB CSS；40 篇公式文章保持纯静态零闪烁渲染。
- **自托管字体优化**：
  1. 使用 `pyftsubset` 对 `SunghyunSans-*.latin.woff2` 重新子集化，保留基本 ASCII + 常用拉丁标点（`U+0020-007E, U+2000-206F` 等），单字重预计从 **57 KB 降至 15–22 KB**。
  2. 精简字重：评估移除 `Medium (500)`，保留 `400 / 600 / 700` 三档，拉丁字体总量从 **229 KB 降至 ~55–65 KB**（减少 ~70%）。
  3. 在 `BaseHead.astro` 仅对 Regular(400) 添加 `<link rel="preload" as="font" type="font/woff2" crossorigin>`，并为 `@font-face` 补全 `unicode-range`。
  4. 在 `tailwind.config.ts` 完善跨平台中文回退栈：`"SunghyunSans", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", ...`。

### 方案 4：Nginx 与构建预压缩优化

改动同步落入 `docs/nginx/fancyflow.cn.conf`、`docs/server/apply-cn-nginx.sh`，并在 `new` 上 `nginx -t && systemctl reload nginx` 验证：

1. **构建期预压缩 + `gzip_static on`**：
   - 新增 `scripts/precompress.mjs`（接入 `postbuild` / `build:top`），对产物中 `.html / .css / .js / .svg / .xml / .json / .webmanifest` 生成 level 9 的 `.gz`。
   - nginx 开启 `gzip_static on;`（`new` 已内置模块），保留 `gzip on;` 作为动态兜底，零运行时 CPU 消耗且压缩率更高。
2. **安全响应头与版本隐藏**：
   - 添加 `server_tokens off;`。
   - 抽离公共头 snippet（在所有独立 `location` 中 `include`，防止 `add_header` 覆盖丢失）：
     - `Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`
     - `X-Content-Type-Options "nosniff" always;`
     - `Referrer-Policy "strict-origin-when-cross-origin" always;`
     - `Permissions-Policy "camera=(), microphone=(), geolocation=()" always;`
3. **Pagefind 缓存精细化**：
   - `location = /pagefind/pagefind-entry.json` 设为 `Cache-Control "no-cache"`，保证新文章发布后立即可搜；其余带 hash 的索引与分片保持 `max-age=604800`（或 30 天）。
4. **文件描述符缓存**：
   - 开启轻量 `open_file_cache max=2000 inactive=60s; open_file_cache_valid 30s; open_file_cache_min_uses 2;`。

### 方案 5：自托管 APlayer 与按需加载

- 将 APlayer 改为本地依赖（`pnpm add aplayer` 或静态打包），仅在 `/music/` 页通过 Vite 打入 `/_astro/`，彻底移除 `unpkg.com` 外链，享受 1 年 immutable 缓存与 gzip。
- 修改 `src/components/music/SimpleAPlayer.astro`：
  - `preload: "auto"` → `"metadata"`（点击播放后再下载音频）。
  - 取消初始化时 `Promise.all` 并发请求全部 26 个 `.lrc`，改为仅加载当前播放曲目歌词，监听 `listswitch` 按需拉取并内存缓存（失败回退 `empty.lrc`）。
  - 播放器主题色从 `#2bbc8a` 改为读取 `--theme-accent-base`，与博客配色统一。

### 方案 6：浅色 & 深色模式色彩与字体清晰度精调

#### 浅色模式（保留「冷纸白 + 雾霾蓝 + 薰衣草」定稿微调）

| 角色 | 变量 | 现值（估算效果） | 建议值（估算效果） | 对比度变化 |
| --- | --- | --- | --- | --- |
| 页面底色 | `--theme-bg` | `210deg 4% 96%` (`#f4f5f6`) | 保持不变 | — |
| 正文主文字 | `--theme-text` | `alpha 0.605` (`#6b6e71`) | **`alpha 0.86`** (`#2d3135`) | 4.7:1 → **11.9:1** |
| 加粗/中性强调 | `--theme-accent` | `alpha 0.745` (`#4e5154`) | **`alpha 0.94`** (`#1e2226`) | 7.6:1 → **14.5:1** |
| 次级文字（TOC/副文） | `--theme-light` (`450`) | `alpha 0.68`（倒挂！） | **`alpha 0.66`** (`#5e6266`) | 恢复低于正文，5.6:1 |
| 弱信息（日期/图注） | `--theme-lighter` (`400`) | `alpha 0.62`（倒挂！） | **`alpha 0.58`** (`#6f7378`) | 恢复阶梯，4.55:1 (AA) |
| 装饰/行号 | `--theme-lightest` (`350`) | `alpha 0.29` | **`alpha 0.38`** | 柔和但可辨 |
| 紫色强调/行内代码 | `--theme-accent-two` | `268deg 45% 56%` (`#8c5ec2`) | **`268deg 45% 49%`** (`#7749af`) | 4.2:1 → **5.9:1** |

#### 深色模式（两套方向待选）

| 维度 | 现状 | 方向 A：深海蓝精修（保原味） | 方向 B：深空灰蓝 + 薰衣草（与浅色统一） |
| --- | --- | --- | --- |
| 底色 `--theme-bg` | `200deg 53% 15%` (`#122b3a`，饱和偏高) | `206deg 30% 13%` (`#17222b`，沉稳深蓝) | `218deg 22% 12%` (`#181d25`，GitHub Dimmed / Rose Pine 质感) |
| 正文 `--theme-text` | `alpha 0.605`（雾灰） | **`alpha 0.86`** (`#d8e1e8`，对比度 ~12:1) | **`alpha 0.87`** (`#dce1e8`，对比度 ~12.5:1) |
| 次级 `light / lighter` | `0.55 / 0.52` | **`0.66 / 0.56`** | **`0.66 / 0.56`** |
| 主/辅强调色 | 浅灰蓝 + 偏亮金黄 | 柔和冰蓝 + 降饱和浅暖金 | 浅雾霾蓝 `206deg 65% 72%` + 浅薰衣草 `268deg 65% 78%` |
| 与 `rose-pine` 代码块契合度 | 偏冲突（青蓝 vs 紫暖） | 较好 | **最佳**（深浅双主题审美完全统一） |

### 方案 7：代码块外观与复制交互优化

- **视觉 Chrome**：
  - 给 `figure[data-rehype-pretty-code-figure]` 加 `1px solid` 细边框（`border-color-150`），浅色模式用略独立于底色的柔和卡片底（偏暖白或微灰蓝以贴合 `rose-pine-dawn`），深色模式用略深于页面底色的卡片底，提升代码块边界感。
  - **顶栏/悬浮二选一**：
    - **选项 7A（悬浮右上角）**：无 `title` 时在 `figure` 外壳右上角固定显示轻量化 `语言名 + 复制按钮`（不随代码横向滚动漂移），节省纵向空间；有 `title` 时集成进标题栏右侧。
    - **选项 7B（统一细顶栏）**：所有代码块统一带一条细顶栏（左侧语言名/文件名，右侧复制按钮），视觉更规整。
- **交互 Bug 修复**：
  - 补回遗漏的 `.copy-code` 类名、加上 `type="button"` 与 `aria-label="Copy code"`、增加剪贴板写入 `try/catch` 降级，复制成功切换为对勾图标 + `Copied` 反馈。
  - 保留你偏好的行内代码风格（无底色、Fira Code + 强调色），借方案 6 提深 `--theme-accent-two` 后自动更清晰。

---

## 四、暂缓项清单（留待第二阶段）

以下项本次暂不动，后续有空可直接按此清单推进：

- **排版**：去掉 `<html>` 移动端 `text-xl` 基准膨胀；重写 `h1–h6` 字号阶梯（去 `!important`）；取消桌面端文章主 `h1` 初始 `line-clamp-1` 截断；调整 `SeriesPanel` 默认展开断点为 `xl:` 避免 1024px 窄屏三栏挤压；补 `text-wrap: pretty / balance` 与标题 `#` 右间距。
- **便利阅读**：文末系列上一讲 / 下一讲导航；移动端 TOC 抽屉 + 移动端返回顶部；修复 TOC 进度条计算基准（改为 `<article>` 区间 + 避免每帧重排）；`rehype-autolink-headings` 章节链接一键复制；图片灯箱锁滚动 + 图注 + 深色底色优化；搜索补 `Ctrl/Cmd + K`；文章列表分页从 5 篇调至 12–15 篇。
- **代码洁癖与清理**：清理 7 处带引号/拼错的死类名、`Series.astro` 残留抛错与生产环境 `console.log`、导航当前页视觉高亮、自定义 `::selection`、统一 `webmanifest` 主题色。

---

## 五、开工前待你确认的 4 个选项

| 编号 | 决策项 | 可选方案 |
| --- | --- | --- |
| 1 | 封面图策略 | **1A** 轻量版（单图限宽 1600/1920 + 正文宽高清单） vs **1B** 多档 `srcset`（800w + 1600w） |
| 2 | 深色模式色调 | **方向 A** 深海蓝 + 暖金精修 vs **方向 B** 深空灰蓝 + 雾霾蓝/淡薰衣草（与浅色统一） |
| 3 | 代码块无标题形态 | **7A** 右上角悬浮（语言名 + 复制，省空间） vs **7B** 统一细顶栏（更规整） |
| 4 | SunghyunSans 字重 | 是否确认移除 `Medium (500)`，仅保留 `400 / 600 / 700` 并裁剪拉丁子集 |
