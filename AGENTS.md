# AGENTS.md

## Commands

| Task | Command |
|------|---------|
| Dev server | `pnpm dev` (port **45873**) |
| Production build CN (+ search + gz) | `pnpm build` — auto-runs `postbuild` (Pagefind + level-9 `.gz` precompress) via pnpm lifecycle, outputs `dist/` |
| Production build overseas mirror | `pnpm build:top` — outputs `dist-top/`, runs `scripts/pagefind.mjs` and `scripts/precompress.mjs` explicitly |
| Local quick build | `pnpm build:fast` — ~5s, **skips Pagefind & precompress** (no og card step: cards are static) |
| Search index + precompress | `pnpm postbuild` (honours `OUT_DIR`) |
| Preview build | `pnpm preview` |
| Typecheck | `pnpm check` (`astro check`) |
| Lint | `pnpm lint` (`biome lint .`) |
| Format | `pnpm format` (biome for JS/TS, prettier for .astro) |

## Project Overview

- **Astro v5** static blog, **pnpm** package manager. Two static deployments from one CI build: `fancyflow.cn` (primary, mainland) and `fancyflow.top` (overseas mirror); servers only receive artifacts, they never build
- Content collections (`post`, `note`, `series`) in `src/content/<collection>/` as `.md`/`.mdx`; content config at `src/content.config.ts` (Astro v5 loader API, `image()` schema); alias `@/*` → `src/*`; site config at `src/site.config.ts`
- Remark plugins live in `src/plugins/` and are wired in `astro.config.ts` `markdown.remarkPlugins`: reading-time, math, directives/admonitions, and `remark-linebreak-paragraph` (renders two-trailing-space line breaks as separate paragraphs with block gaps — **global** behavior; delete it from `remarkPlugins` to restore tight soft-break lines)
- Layouts: `Base.astro` (shared shell, exposes `sidebar` named slot), `BlogPost.astro` + `Series.astro` (reading pages), pages under `src/pages`
- **Theme**: light/dark via `<html data-theme>`; design tokens live in `src/styles/tokens.css`, concrete palette colors (`mist` light + Mist Dark) live in `src/styles/themes/mist.css`, and layout/component rules live in `src/styles/global.css`
- **Syntax highlighting**: separate from page theme — `rehype-pretty-code` in `astro.config.ts` (rose-pine dark / rose-pine-dawn light)
- **Search**: Pagefind (`dist/pagefind`), only pages with `data-pagefind-body` are indexed

### Fonts

- Latin UI font = self-hosted **Sunghyun Sans** (SIL OFL 1.1, `src/assets/fonts/SunghyunSans-*.latin.{woff2,ttf}`, 4 latin-only subsets with exact `unicode-range` in `global.css` + Regular `preload` in `BaseHead.astro`)
- CJK fallback stack (`PingFang SC`, `Hiragino Sans GB`, `Noto Sans SC`, `Microsoft YaHei`) is configured in `tailwind.config.ts` `fontFamily.sans`
- Code font = self-hosted **Fira Code** variable font `src/assets/fonts/FiraCode-VF.woff2` (300–700), wired as `fontFamily.mono` (first entry) in `tailwind.config.ts`; ligatures enabled
- `letter-spacing: 0.025em` is scoped strictly to English-heavy nav/brand elements (`header nav a`, `footer nav a`, `header a strong`) so CJK body text is unaffected

### Code styling knobs (`src/styles/tokens.css` & `src/styles/themes/mist.css`)

| Variable | Purpose |
|----------|---------|
| `--code-font-weight` | uniform weight for inline + block code (default 500 per user preference) |
| `--code-inline-color` | inline code text color; `:not(pre) > code` has **no background/padding**, only accent color + mono font |
| `--code-bg`, `--code-title-bg`, `--code-border` | unified 32px header bar + code block chrome (paired with `rose-pine-dawn` / `rose-pine`) |

### Images

- Content references assets domain-free (`/image/...`, `/musics/...`); the build prefixes them with `src/site.config.ts#assetBases` — `.top` → `cdn.fancyflow.top` (R2), `.cn` → `""` (same-origin), overridable via `ASSET_BASE`
- `src/plugins/remark-asset-base.ts` rewrites body images; `src/utils/asset.ts#assetUrl()` handles covers, music and avatars; both no-op when the asset base is empty
- CN assets live outside the web root (`/var/www/cdn-fancyflow.cn/{image,musics}`) and are served same-origin via nginx `alias` (see `docs/nginx/`); `cdn.fancyflow.cn` (`docs/cdn-nginx.conf`) is kept for direct links / a future real CDN. The CN rsync keeps `--exclude=/image/ --exclude=/musics/` as a safety net
- Deploy target is explicit: `DEPLOY_TARGET=cn|top` drives `site`, asset origin and `OUT_DIR` (`dist` vs `dist-top`); `isCN` comes from `__DEPLOY_TARGET__` injected via `vite.define`, never from hostname sniffing
- Cover images + body images are **not** stored in the repo (originals live in gitignored `image/` / `musics/`), so `pnpm build` never downloads remote images
- Masthead cover = plain `<img>` (bypasses `astro:assets`) inside an `aspect-[16/9]` wrapper — removes CLS and build-time CDN pulls
- Body markdown images render as raw `<img>` with `loading="lazy"`, `decoding="async"`, and build-time `width`/`height` from `src/data/image-meta.json` (`src/plugins/rehype-image-attrs.ts`) → zero CLS, fetched at page-view time by the browser

### Social share card (fixed og image)

- A single fixed card `public/social-card.png` (1200×630) is used as the fallback `og:image` (BaseHead) for pages without a custom `frontmatter.ogImage`; per-post dynamic satori cards were removed
- Regenerate the card only when the brand changes: `node scripts/generate-social-card.mjs` (uses `satori` + `@resvg/resvg-js` devDeps + `src/assets/fonts/SunghyunSans-{Regular,Bold}.latin.ttf`), then commit the new PNG
- Only visible when links are shared on social/IM

## Styling

- **Biome** for JS/TS (tab width 2, 100 char, semicolons, trailing commas); ignores `.astro`
- **Prettier** handles `.astro` files
- **TailwindCSS v3** with typography plugin, dark mode via `[data-theme="dark"]`

## Deploy

- `git push` → GitHub Actions builds **both** variants in one job → uploads artifacts → two rsync jobs receive files; servers never run Node/pnpm
- `fancyflow.cn` is primary and canonical for both sites; `.top` stays crawlable but canonicalizes to `.cn`
- Each deploy snapshots the previous web root to `/var/www/.releases/` (hardlinks, keeps 3); set repo variable `DEPLOY_TOP=false` to stop shipping the mirror
- `pnpm postbuild` auto-runs after `pnpm build` (pnpm lifecycle), **not** after `build:fast`; `build:top` invokes `scripts/pagefind.mjs` and `scripts/precompress.mjs` itself
- CN server (`new`) was migrated on 2026-11-12: assets live in `/var/www/cdn-fancyflow.cn` and are served same-origin via nginx `alias`; live configs are `docs/nginx/fancyflow.cn.conf` + `docs/cdn-nginx.conf` + `docs/nginx/snippets/fancyflow-security-headers.conf`, applied by `docs/server/apply-cn-nginx.sh` (runbook: `docs/nginx/README.md`)

## R2 Images

- Upload assets (WebP resize + R2 & CN SFTP sync + `src/data/image-meta.json` update): `pnpm r2:upload` (R2 + CN) / `pnpm upload:cn` (CN only)
- Credentials in `.env.r2` (gitignored, copy from `scripts/.env.r2.example`)

## Gotchas

- No `pnpm sync` — doesn't exist in Astro v5
- `global.css` edits hot-reload under `pnpm dev`; `tailwind.config.ts` edits usually need a dev server restart
- Repo CSS/TS files are CRLF; Biome wants LF → `biome check/format` reports whole-file diffs. Don't casually `--write` the whole repo
- Do **not** delete `node_modules/.astro` casually — it caches Astro content/types and downloaded remote assets
- Local iteration: `pnpm dev` → `pnpm build:fast` (quick preview) → `pnpm build` only for release sanity
