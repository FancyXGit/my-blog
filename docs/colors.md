# 博客色彩体系技术文档

> 站点：fancyflow.cn（主站）/ fancyflow.top（镜像） · Astro v5 + Tailwind v3 · 明暗通过 `<html data-theme="light|dark">`、配色通过 `<html data-palette="mist|sage|rose">` 切换
> 内置三套配色方案（元数据见 `src/theme.config.ts`）：默认 `mist`（雾蓝薰衣草）、`sage`（林间苔藓）、`rose`（暮霞玫瑰），每套均含浅/深两套。

---

## 1. 整体架构（四层）

```
① 调色板原语（src/styles/themes/{mist,sage,rose}.css，各自含浅/深两套）
        │  定义 --hue/--saturation/--bg-*/--fg-* / --theme-accent-* / --theme-link / --aurora-* / --code-*
        ▼
② 语义派生变量（src/styles/tokens.css）
        │  --theme-bg / --theme-fg → 单调灰阶 --theme-color-950…50
        │  文本层级 --theme-accent/text/light/lighter/lightest、--selection-*、--aurora-*-image
        ▼
③ Tailwind 色名映射（tailwind.config.ts colors）
        │  bgColor / textColor / accent-base / accent-one / accent-two /
        │  link / accent / quote / lightest| lighter| light / special-* / color-50…950
        ▼
④ 组件里用类名（text-accent-base、hover:text-accent-two …）
```

- **改一处、处处生效**：③④ 全部指向变量，所以绝大多数可见色只改 ① 里的几行即可。
- **深浅两套独立**：① 在浅色 `:root[data-theme="light"]` 与深色 `:root[data-theme="dark"]` 各有独立值，改浅色不影响深色。
- **不随变量走的部分**（顶部光斑、语法高亮、admonition、状态徽章等）见第 5 节。

---

## 2. 色值源头与当前值

### 2.1 文件位置

| 层 | 文件 | 区块 |
|---|---|---|
| HSL 原语（浅色，以 `mist` 为例） | `src/styles/themes/mist.css` | `:root, :root[data-palette="mist"][data-theme="light"]` |
| HSL 原语（深色，以 `mist` 为例） | `src/styles/themes/mist.css` | `:root:not([data-palette])[data-theme="dark"], :root[data-palette="mist"][data-theme="dark"]` |
| 其他配色（`sage` / `rose`） | `src/styles/themes/{sage,rose}.css` + `src/theme.config.ts` | `:root[data-palette="<id>"][data-theme="light|dark"]` |
| 派生灰阶 / 文本层级 / 光斑配方 | `src/styles/tokens.css` | `:root` + Shiki 双主题规则 |
| 组件与排版样式 | `src/styles/global.css` | 字体、代码顶栏、锚点、灯箱、滚动条等 |
| Tailwind 色名映射 | `tailwind.config.ts` | `theme.extend.colors` |

### 2.2 浅色 / 深色核心值（Mist 主题）

| 变量 | 浅色当前值 | 深色当前值（Mist Dark） | 用途 |
|---|---|---|---|
| `--hue` / `--saturation` | `210deg` / `12%` | `220deg` / `16%` | 灰阶通用色相与饱和度 |
| `--bg-saturation` / `--bg-brightness` | `4%` / `96%` | `16%` / `11.5%` | 页面底色（近白冷纸 / 护眼深空灰蓝） |
| `--theme-accent-base` | `206deg 45% 42%` | `208deg 32% 72%` | 标题 / TOC active / 胶囊按钮 |
| `--theme-accent-one` | `206deg 50% 50%` | `208deg 38% 66%` | 渐变起点（品牌名 / Read Blog 按钮） |
| `--theme-accent-two` | `268deg 45% 49%` | `254deg 28% 71%` | 点缀 / hover / 标题 `#` 锚点 / 行内代码 |
| `--theme-accent-chip` | `268deg 45% 49%` | `252deg 26% 64%` | TAG 胶囊 / 脚注 chip 填充底 |
| `--theme-link` | `206deg 60% 38%` | `206deg 46% 68%` | 正文外链、社交图标 hover |

> accent 存成 **HSL 三通道**（`h  s%  l%`）而不是成品色，是为了让 Tailwind 的透明度修饰符
> （`bg-accent-base/5`、`from-accent-two/85` 等）继续有效。若改成纯 hex 会破坏 `/alpha`。

### 2.3 HSL 记法速查

`色相(0–360°) 浓度% 亮度%`，色相大致对应：`0=红 30=橙 60=黄 120=绿 160=青绿/薄荷 195=青 206=雾霾蓝 240=蓝紫 280=紫 330=粉`。
数字越大越亮/越深可现场微调（改 `global.css` 后 `pnpm dev` 会热更新）。

---

## 3. Tailwind 色名映射（tailwind.config.ts）

组件里实际可用的主题类名：

| 类名 | 指向 | 常见用途 |
|---|---|---|
| `bgColor` / `textColor` | `--theme-bg` / `--theme-text` | 页面底、主文字 |
| `color-50 … 900` | `--theme-color-*` 灰阶 | 卡片底、边框、斑马纹、hover 底 |
| `accent-base` `accent-one` `accent-two` `accent-chip` | 三个 accent 变量 + chip 填充变量 | 标题/按钮/hover/装饰 + 胶囊底 |
| `link` | `--theme-link` | 外链 |
| `accent` | `--theme-accent` (`hsl(var(--theme-fg) / 0.94|0.92)`) | 中性强调 |
| `quote` | `--theme-text` | 引用 |
| `lightest` `lighter` `light` | `--theme-lightest/lighter/light`（直接派生自 `--theme-fg` 透明度） | 次级文字、TOC 条目 |
| `special-lightest/lighter` | `--theme-special-lightest/lighter` | 常作"白卡"、卡片 hover 抬升面 |

---

## 4. 全站颜色控制地图（改哪 → 影响什么）

### 4.1 核心变量联动（改 2.2 一张表即可全动）

| 可见元素 | 控制点 | 位置示例 |
|---|---|---|
| 正文 h1–h6 标题 | `prose-headings:text-accent-base` → `--theme-accent-base` | `BlogPost.astro`、`Series.astro`；`tailwind.config.ts` typography |
| 文章/页面大标题 `.title` | 工具类 `.title` → accent-base | `tailwind.config.ts`、`Masthead.astro` |
| 标题前 `#` 装饰、脚注 chip、行内 code | accent-two（`--code-inline-color`） | `global.css`、`tokens.css`、`tailwind.config.ts` |
| 导航 Home/About…、移动菜单 | 容器 `text-accent-two` 继承 | `Header.astro`（hover 下划线 + 当前页胶囊高亮） |
| Series 胶囊按钮、标签 Badge、RSS 图标 | accent-base / accent-one / accent-two | `Header.astro`、`Badge.astro`、posts/notes 列表页 |
| FancyFlow 品牌渐变 / hero 标题 / Read Blog | `from-accent-one to-accent-two` | `Header.astro`、`index.astro` |
| 正文外链 | `link` = `--theme-link` | `tailwind.config.ts` typography |
| 悬停高亮 | 多数 `hover:text-accent-two`（导航下划线、胶囊 `hover:bg-accent-base/10`、社交 `hover:text-link`） | SeriesPanel / TOC / Paginator / Search / ThemeToggle / 返回顶部 |
| TOC 默认→hover→active | light → accent-two → accent-base(+10% 底) | `TOCHeading.astro` |
| 表格斑马纹/表头、卡片底、边框、分隔线 | `color-50~250` 灰阶 | 各组件 + typography |
| 代码块底色 chrome | `--code-bg/--code-title-bg/--code-border/--code-inline-color` | `src/styles/themes/*.css` + `src/styles/tokens.css` |
| 深浅模式 `theme-color` 回填 | `THEME_PALETTES[id].themeColor` | `src/theme.config.ts`、`BaseHead.astro`、`ThemeProvider.astro` |

### 4.2 不随核心三色走的可见色（需单独改）

| 元素 | 机制 | 位置 |
|---|---|---|
| 代码语法高亮 | rehype-pretty-code `rose-pine-dawn` / `rose-pine` | `astro.config.ts` |
| admonition 提示框 | 语义 HSL 变量 `--admonition-*` + `--admonition-bg-alpha` | `src/styles/tokens.css` + `tailwind.config.ts` |
| 系列状态徽章 | 语义 HSL 变量 `--status-ongoing/completed/paused` | `src/styles/tokens.css` + `src/styles/themes/*.css` |
| Draft 标识、正文 `<mark>` | `text-red-500`、`bg-transparent` | `Masthead.astro`、`PostPreview.astro`、`global.css` |
| 图片放大遮罩 | `rgba(2, 6, 23, 0.86)` | `src/styles/global.css` |
| webmanifest / theme-color | 由 `src/theme.config.ts` 集中定义 | `src/theme.config.ts`、`astro.config.ts`、`ThemeProvider.astro` |

---

## 5. 深浅模式与顶部光斑

- **全量变量驱动**：底色、文字灰阶、accent 三色、外链、quote、代码块 chrome、文本选区 `::selection`、以及顶部环境光斑（`.aurora-backdrop` / `.aurora-hero` / `.aurora-mask`）均由 `src/styles/themes/mist.css` 中的变量控制，切换 `data-theme` 自动联动。
- **改光斑氛围色**：直接修改 `src/styles/themes/mist.css` 中的 `--aurora-1..3` 与 `--aurora-hero-1..3` 即可，无需改动任何组件类名；光斑配方在 `src/styles/tokens.css`（纯 CSS `radial-gradient`，零 `filter: blur`）。

---

## 6. 快速换色流程

1. `pnpm dev` → `http://localhost:45873`（修改 `themes/mist.css` / `tokens.css` / `global.css` 自动热更新）
2. 调整浅色或深色主题 → 编辑 `src/styles/themes/mist.css` 对应 `data-theme` 块（如需同步浏览器状态栏/PWA 壳色，一并更新 `src/theme.config.ts`）
3. 预览满意 → `pnpm build:fast`（跳过 Pagefind，~5s）
4. 发布前完整构建 → `pnpm build`（会跑 Pagefind）

---

## 7. 历史审计问题状态（均已修复）

- `--theme-color-950` 已在 `src/styles/tokens.css` 补齐，灰阶单调递减；
- 无用 40 项 Tailwind `safelist`、非法类 `hover:text-bg-accent-base/90` 与死类名字符串已全部清理；
- 桌面与移动端导航已补齐当前页可见高亮；
- 已统一补齐 `::selection`、侧栏细滚动条 `.reading-rail-scroll` 与全局 `:focus-visible` 键盘焦点环。
