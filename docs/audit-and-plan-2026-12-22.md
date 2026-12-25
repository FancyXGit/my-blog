# 博客全面审查报告与改造方案（2026-12-22，更新于 2026-12-25）

> **初审日期**：2026-12-22  
> **最新同步**：2026-12-25（已合并 `fix/visual-polish-and-mobile`、`feat/reading-layout-redesign`、`perf/frontend-assets-optimization`，并完成 `feat/reading-nav-polish`）  
> **评估范围**：本地仓库源码（`src/`、`scripts/`、`astro.config.ts`、`tailwind.config.ts`、`docs/nginx/`）+ 线上 `new` 服务器实测（nginx 1.24、`/var/www/fancyflow.cn`、`/var/www/cdn-fancyflow.cn`）

---

## 一、进度总览

| 编号 | 模块 | 状态 | 关键落地结果 |
| --- | --- | --- | --- |
| 方案 1 | 封面图与正文图尺寸治理 | ✅ 已完成 | 选用 1A 轻量版：上传脚本限宽（封面 ≤1600 / 正文 ≤1920），460 张图全部符合上限；`src/data/image-meta.json` + `rehype-image-attrs.ts` 注入宽高消除 CLS（`849eb57`） |
| 方案 2 | 固定光斑重构 | ✅ 已完成 | 收敛为单层 `.aurora-backdrop` / `.aurora-hero` / `.aurora-mask` 纯 CSS `radial-gradient`，零 `filter: blur`，由 `--aurora-*` 主题变量驱动，移动端 Safari 顶部无缝衔接（`5745c4e`、`bfe821a`、`f193940`） |
| 方案 3 | KaTeX 按需加载 + 字体优化 | ✅ 已完成 | `remark-has-math.ts` + `?url` 按需引入 `katex.min.css`（40 篇公式页加载、49 篇无公式页 + 9 个系列页跳过，省 29.2 KB CSS）；`SunghyunSans` 4 字重裁剪拉丁子集 `231.8 KB → 96.7 KB`（-58.3%），补齐 `unicode-range`、CJK 回退栈与 Regular `preload`（`c066dd9`、`383c0ce`） |
| 方案 4 | Nginx 深化与构建期预压缩 | ✅ 已完成 | 新增 `scripts/precompress.mjs` 接入 `postbuild` / `build:top`（level-9 预压缩 229 个文件，CN `17315.4 → 3249.0 KB` -81.2% / 422ms）；`new` 服务器已上线 `gzip_static on`、`server_tokens off`、公共安全头 snippet（HSTS `includeSubDomains` / `nosniff` / `Referrer-Policy` / `Permissions-Policy`，含 `cdn.fancyflow.cn`）、`/pagefind/pagefind-entry.json` `no-cache` 与 `open_file_cache`（`a45f754`） |
| 方案 5 | 自托管 APlayer 与按需加载 | ✅ 已完成 | 本地依赖 `aplayer` 仅打包进 `/music/`，移除 `unpkg.com` 外链；`preload: "metadata"`；歌词改为首曲 + `listswitch` 按需拉取并内存缓存（`dcf3d0c`） |
| 方案 6 | 浅/深模式色彩与对比度精调 | ✅ 已完成 | 拆分 `tokens.css` + `themes/mist.css`；修复浅色次级文字倒挂；深色采用 Mist Dark 护眼灰蓝方案；新增 `::selection`、统一主题色、移动端 `html` 恢复 `text-base`（`5745c4e`、`18a35fd`） |
| 方案 7 | 代码块外观与复制交互 | ✅ 已完成 | 选用 7B 统一细顶栏（32px `.code-header` + 语言徽章 + 细边框）与纯图标 `.copy-code` 按钮，修复类名、无障碍属性与剪贴板降级（`5745c4e`） |
| 布局改版 | B1 三栏阅读画布与系列导航 | ✅ 已完成 | 落地 B1 对称三栏（无框 `SeriesPanel` + 740–760px 正文 + 无框 `TOC`）、移动端 TOC/Series 抽屉、文末 `SeriesNav` 上下篇导航、导航当前页高亮、图片灯箱锁滚动/图注/深色底、清理死类名与无用 40 项 Tailwind `safelist`（`86f9659`、`425fa83`、`ce5190b`） |
| 体验补齐 | 阅读交互、导航与排版精修（原 §3.1 & §3.3） | ✅ 已完成 | TOC 改为正文 `.prose` 区间 + 偏移缓存与 `ResizeObserver`；移动端回顶 FAB；搜索 `Ctrl/Cmd+K` 与无障碍；分页调整（Posts 12 / Notes 10）+ 页码导航；章节 `#` 客户端点击复制锚点；`BlogPosting` JSON-LD；灯箱键盘触发与焦点还原；RSS 按时间倒序 + 标签；首页语义化 `<h1>`；Masthead 吸顶动态截断；全局 `h1–h6` 去 `!important` 重整层级；Biome/TS 工程清零（页脚保持简洁原样） |

---

## 二、已定稿技术决策记录

| 决策项 | 最终方案 | 说明 |
| --- | --- | --- |
| 封面图策略 | **1A 轻量版** | 单图限宽（封面 1600 / 正文 1920）+ `image-meta.json` 宽高清单，零 URL 改动、无多档维护成本 |
| 深色模式色调 | **Mist Dark（深空灰蓝）** | 模块化抽离至 `src/styles/themes/mist.css`，低饱和护眼，与 `rose-pine` 语法高亮和谐统一 |
| 代码块形态 | **7B 统一细顶栏** | 32px `.code-header` 统一放置语言/文件名与右侧图标复制按钮，横向滚动不漂移 |
| 阅读页布局 | **B1 对称三栏无框画布** | `xl` 三栏常驻，`lg` 双栏 + 系列抽屉，`<md` 单列 + 底部 FAB 呼出抽屉 |
| SunghyunSans 字重 | **保留 4 档（400/500/600/700）全量裁剪** | 因 `font-medium` 在导航/TOC/页脚广泛使用，保留 4 档避免视觉回退；裁剪后总量仅 96.7 KB（省 58.3%） |
| 正文换行策略 | **标题 `balance`，正文不用 `pretty`** | 标题保留 `text-wrap: balance`；正文段落已移除 `text-wrap: pretty` 避免中文孤字排版异常（`fba0bef`） |

---

## 三、待办改造清单

本轮全面审查的全部改造项（方案 1–7、布局改版、体验补齐及 Nginx 深化与构建期预压缩）均已完成并完成线上实测验收。

### 3.1 Nginx 深化与构建期预压缩（原方案 4，已落地 `a45f754`）

已同步落入 `scripts/precompress.mjs`、`docs/nginx/snippets/fancyflow-security-headers.conf`、`docs/nginx/fancyflow.cn.conf`、`docs/cdn-nginx.conf`、`docs/server/apply-cn-nginx.sh`，并在 `new` 服务器执行 `nginx -t && systemctl reload nginx` 与线上 `curl` 验收通过：

1. **构建期预压缩 + `gzip_static on`**：
   - `scripts/precompress.mjs` 接入 `postbuild` / `build:top`，对产物中 ≥1 KB 的 `.html / .css / .js / .svg / .xml / .json / .webmanifest` 生成 level-9 `.gz` 并同步 `mtime`。
   - Nginx 开启 `gzip_static on;`（`/image/`、`/musics/` 设 `gzip_static off;` 减少二进制资源多余 `stat`），保留 `gzip on;`（level 5）动态兜底；实测 `index.html`（`45,790 B → 12,209 B`）与 `pagefind.js`（`32,912 B → 9,958 B`）均以强 `ETag` + 精确 `Content-Length` 直出 `.gz`。
2. **安全响应头与版本隐藏**：
   - 主站（apex / `www` / HTTP 80）与 `cdn.fancyflow.cn` 全量启用 `server_tokens off;`（`Server: nginx`）。
   - 抽离 `/etc/nginx/snippets/fancyflow-security-headers.conf` 并在 `server` 及所有自定义 `add_header` 的 `location` 中显式 `include`（HSTS `max-age=31536000; includeSubDomains`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy: camera=(), microphone=(), geolocation=()`）；HTTP 80 不发送 HSTS。
3. **Pagefind 缓存精细化与 404 防长缓存**：
   - `location = /pagefind/pagefind-entry.json` 设为 `Cache-Control: no-cache`；其余 `/pagefind/` 保持 7 天缓存；长 TTL `Cache-Control` 去掉 `always` 避免 404 被长期缓存。
4. **文件描述符缓存**：
   - 主站与 `cdn` HTTPS 块开启 `open_file_cache max=2000 inactive=60s; open_file_cache_valid 30s; open_file_cache_min_uses 2; open_file_cache_errors off;`。

---

## 四、基线数据对比（2026-12-22 → 2026-12-25）

| 指标 | 2026-12-22 改造前 | 2026-12-25 当前 | 变化 |
| --- | --- | --- | --- |
| 线上超大封面（>1 MB） | 9 张（最大 2.67 MB / 8000px） | 0 张（全站封面 ≤1600px，正文 ≤1920px） | 首屏大图降至 ~100–180 KB，零 CLS |
| 无公式文章加载 KaTeX CSS | 全部 89 篇无条件加载（29.2 KB） | 仅 40 篇公式页加载，49 篇 + 9 系列跳过 | 无公式页 **-29.2 KB CSS** |
| SunghyunSans 4 字重总量 | 231.8 KB（无 `unicode-range` / 无 `preload`） | **96.7 KB**（含精确 `unicode-range` + Regular `preload`） | **-135 KB（-58.3%）** |
| 音乐页外链与首屏请求 | `unpkg.com` 外链 + 26 并发 `.lrc` + `preload: auto` | 本地 `/_astro/` 打包 + 1 个首曲 `.lrc` + `preload: metadata` | 消除外链风险，首屏少 25 个 `.lrc` 请求 |
| 背景光斑合成层 | 6 处重复 × 8 层 `filter: blur` | 单层纯 CSS `radial-gradient` | 零模糊滤镜开销，深浅主题联动 |
| 全局 CSS（未压缩） | 99.8 KB（含 40 项无用 safelist） | **98.9 KB**（已移除无用 safelist） | -0.9 KB |
| 静态文本产物传输与 Nginx 加固 | 运行期 level-5 动态 gzip、暴露 `nginx/1.24.0 (Ubuntu)`、缺少 HSTS/安全头、`pagefind-entry.json` 缓存 7 天 | 构建期 level-9 `.gz` 直出（229 文件 `17.3 MB → 3.2 MB`，**-81.2%**）、`Server: nginx`、全 `location` 安全头 snippet、`pagefind-entry.json` `no-cache`、`open_file_cache` | 零运行期压缩 CPU、强 ETag 直出、安全头与索引即时生效 |
