# nginx: CN primary site + asset host

The CN build serves assets **same-origin** (`/image/...`, `/musics/...`) to avoid a
second DNS + TLS handshake. The files live outside the site webroot so site
deploys never touch them:

```
/var/www/fancyflow.cn/                 # site dist (rsync target)
/var/www/cdn-fancyflow.cn/
  ├── image/
  └── musics/
```

`cdn.fancyflow.cn` keeps its own vhost (`docs/cdn-nginx.conf`) for direct links and
a future real mainland CDN.

## State (CN server `new`, applied 2026-11-12)

- `image/` and `musics/` were moved to `/var/www/cdn-fancyflow.cn/`; an asset tar
  backup is in `/var/www/.releases/assets-20261112-035013.tar.gz`.
- `docs/nginx/snippets/fancyflow-security-headers.conf` is the shared security
  header snippet (`/etc/nginx/snippets/fancyflow-security-headers.conf`),
  included at `server` level and in every `location` that sets its own
  `add_header` (HSTS `max-age=31536000; includeSubDomains`, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy`).
- `docs/nginx/fancyflow.cn.conf` is the live apex + www + HTTP vhost.
- `docs/cdn-nginx.conf` is the live asset vhost.
- `server_tokens off;` is enabled across all vhosts.
- Cache headers: HTML `no-cache`, `/_astro/` 1 year immutable,
  `/pagefind/pagefind-entry.json` `no-cache`, other `/pagefind/` 7 days,
  assets 30 days (no `always` on long-TTL `Cache-Control` so 404s are never
  cached long-term).
- Precompressed gzip: build outputs level-9 `.gz` files (`scripts/precompress.mjs`),
  and nginx serves them directly via `gzip_static on;` with dynamic `gzip on`
  (level 5) as fallback. Binary asset locations (`/image/`, `/musics/`) set
  `gzip_static off;` to skip extra `.gz` stat calls.
- Lightweight `open_file_cache` (`max=2000 inactive=60s`, `valid=30s`,
  `min_uses=2`, `errors=off`) is enabled on both HTTPS vhosts.
- HTTP/2 is enabled on both vhosts (nginx 1.24 → `listen ... ssl http2;`).
- The local `.env.r2` uses `CN_ASSET_ROOT=/var/www/cdn-fancyflow.cn`.

`docs/server/apply-cn-nginx.sh` is the idempotent cutover script (run it with
`sudo` on the CN server). It backs up the configs and assets before changing
anything.

## Fresh server cutover

Do it in this order; adding the `alias` before the files are in place makes
images 404.

```bash
# 1. On the new server, install the snippet + configs and enable them
sudo install -d -m 755 /etc/nginx/snippets
sudo cp docs/nginx/snippets/fancyflow-security-headers.conf /etc/nginx/snippets/fancyflow-security-headers.conf
sudo cp docs/nginx/fancyflow.cn.conf /etc/nginx/sites-available/fancyflow.cn
sudo cp docs/cdn-nginx.conf        /etc/nginx/sites-available/cdn.fancyflow.cn
sudo ln -sf /etc/nginx/sites-available/fancyflow.cn /etc/nginx/sites-enabled/fancyflow.cn
sudo ln -sf /etc/nginx/sites-available/cdn.fancyflow.cn /etc/nginx/sites-enabled/cdn.fancyflow.cn

# 2. Move assets out of the webroot (see also docs/server/apply-cn-nginx.sh)
sudo mkdir -p /var/www/cdn-fancyflow.cn
sudo mv /var/www/fancyflow.cn/image /var/www/fancyflow.cn/musics /var/www/cdn-fancyflow.cn/

# 3. Validate and reload
sudo nginx -t && sudo systemctl reload nginx

# 4. Verify both origins
curl -sI https://fancyflow.cn/image/<known-image>.webp | head -n 5
curl -sI https://cdn.fancyflow.cn/image/<known-image>.webp | head -n 5
```

## Cache headers

- Prefer `add_header Cache-Control ... always` (or `expires`) consistently inside
  a location: a child `add_header` discards all `add_header` directives inherited
  from the server block (HSTS, security headers, …).
- HTML: `Cache-Control: no-cache` so a deploy is visible immediately.
- `/_astro/`: hashed filenames → `max-age=31536000, immutable`.
- `/pagefind/pagefind-entry.json`: `no-cache` so newly published posts become
  searchable right away; other `/pagefind/` chunks: 7 days.
- `/image/` and `/musics/`: 30 days (paths can be overwritten by re-uploads).
- `docs/cdn-nginx.conf` uses 7 days plus CORS and the shared security headers.
- R2 uploads default to `Cache-Control: public, max-age=604800`; override with
  `R2_CACHE_CONTROL`.

## Rollback

- Assets: move `image/` and `musics/` back into `/var/www/fancyflow.cn/`, remove the
  two `alias` locations, restore the old `cdn.fancyflow.cn` root, reload nginx.
- Configs: restore the `.bak-<stamp>` files created by the cutover script.
- Build: set `assetBases.cn = "https://cdn.fancyflow.cn"` (or build with
  `ASSET_BASE=https://cdn.fancyflow.cn`) and redeploy.
