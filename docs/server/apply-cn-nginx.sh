#!/usr/bin/env bash
# CN server nginx apply script: ensure assets live outside the webroot, serve
# them same-origin via `alias`, enable HTTP/2, precompressed `gzip_static`,
# shared security headers, fine-grained Pagefind caching, and `open_file_cache`.
#
# Run on the CN server (needs root):
#   sudo bash apply-cn-nginx.sh
#
# Idempotent: assets that are already outside the webroot are left alone, and
# the nginx snippet + site configs are rewritten cleanly each run.
set -euo pipefail

SITE_ROOT="/var/www/fancyflow.cn"
ASSET_ROOT="/var/www/cdn-fancyflow.cn"
SITE_CONF="/etc/nginx/sites-available/fancyflow.cn"
CDN_CONF="/etc/nginx/sites-available/cdn.fancyflow.cn"
SEC_SNIPPET="/etc/nginx/snippets/fancyflow-security-headers.conf"
STAMP="$(date -u +%Y%m%d-%H%M%S)"

if [ "$(id -u)" -ne 0 ]; then
  echo "Run with sudo: sudo bash $0" >&2
  exit 1
fi

echo "==> 1/6 Backing up nginx configs"
[ -f "$SITE_CONF" ] && cp -a "$SITE_CONF" "${SITE_CONF}.bak-${STAMP}"
[ -f "$CDN_CONF" ] && cp -a "$CDN_CONF" "${CDN_CONF}.bak-${STAMP}"
[ -f "$SEC_SNIPPET" ] && cp -a "$SEC_SNIPPET" "${SEC_SNIPPET}.bak-${STAMP}"

if [ -d "$SITE_ROOT/image" ] || [ -d "$SITE_ROOT/musics" ]; then
  echo "==> 2/6 Backing up assets"
  mkdir -p /var/www/.releases
  dirs=()
  [ -d "$SITE_ROOT/image" ] && dirs+=(image)
  [ -d "$SITE_ROOT/musics" ] && dirs+=(musics)
  tar -C "$SITE_ROOT" -czf "/var/www/.releases/assets-${STAMP}.tar.gz" "${dirs[@]}"

  echo "==> 3/6 Moving assets to $ASSET_ROOT"
  install -d -m 755 -o fancy -g fancy "$ASSET_ROOT"
  for dir in "${dirs[@]}"; do
    mv "$SITE_ROOT/$dir" "$ASSET_ROOT/"
  done
else
  echo "==> 2-3/6 Assets already outside the webroot; skipping move"
fi
chmod -R a+rX "$ASSET_ROOT"

echo "==> 4/6 Writing nginx snippet and configs"
install -d -m 755 /etc/nginx/snippets

cat > "$SEC_SNIPPET" <<'NGINX'
# Shared security headers for fancyflow.cn and cdn.fancyflow.cn.
# Included at server level and inside every location that sets its own
# `add_header`, because Nginx drops inherited `add_header` directives whenever
# a child block defines any `add_header`.
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
NGINX

cat > "$SITE_CONF" <<'NGINX'
# https: apex domain
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name fancyflow.cn;

    server_tokens off;

    ssl_certificate /etc/letsencrypt/live/fancyflow.cn/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/fancyflow.cn/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    root /var/www/fancyflow.cn;
    index index.html;
    charset utf-8;

    # Serve build-time level-9 `.gz` files directly; fall back to on-the-fly
    # gzip when a precompressed file is absent.
    gzip on;
    gzip_static on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 5;
    gzip_min_length 1024;
    gzip_types
        text/plain
        text/css
        text/xml
        text/javascript
        application/javascript
        application/json
        application/xml
        application/rss+xml
        application/manifest+json
        image/svg+xml;

    # Lightweight file descriptor cache (keep negative lookups uncached so newly
    # deployed assets never stick as 404).
    open_file_cache max=2000 inactive=60s;
    open_file_cache_valid 30s;
    open_file_cache_min_uses 2;
    open_file_cache_errors off;

    include /etc/nginx/snippets/fancyflow-security-headers.conf;

    # HTML revalidates on every visit so a deploy is visible immediately.
    add_header Cache-Control "no-cache" always;

    location / {
        try_files $uri $uri/ =404;
    }

    location /_astro/ {
        include /etc/nginx/snippets/fancyflow-security-headers.conf;
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }

    # Cache static icons, manifest, and social card to avoid per-page 304 revalidation.
    location ^~ /icons/ {
        include /etc/nginx/snippets/fancyflow-security-headers.conf;
        add_header Cache-Control "public, max-age=604800";
        try_files $uri =404;
    }

    location ~* ^/(?:favicon-32x32\.png|icon-512x512\.png|social-card\.png|manifest\.webmanifest)$ {
        include /etc/nginx/snippets/fancyflow-security-headers.conf;
        add_header Cache-Control "public, max-age=604800";
        try_files $uri =404;
    }

    # Revalidate the Pagefind entry manifest so newly published posts become
    # searchable immediately while hashed chunks keep long cache TTLs.
    location = /pagefind/pagefind-entry.json {
        include /etc/nginx/snippets/fancyflow-security-headers.conf;
        add_header Cache-Control "no-cache" always;
        try_files $uri =404;
    }

    location /pagefind/ {
        include /etc/nginx/snippets/fancyflow-security-headers.conf;
        add_header Cache-Control "public, max-age=604800";
        try_files $uri =404;
    }

    # Assets live outside the webroot and are served same-origin so pages avoid
    # a second DNS + TLS handshake.
    location ^~ /image/ {
        alias /var/www/cdn-fancyflow.cn/image/;
        gzip_static off;
        include /etc/nginx/snippets/fancyflow-security-headers.conf;
        add_header Cache-Control "public, max-age=2592000";
    }

    location ^~ /musics/ {
        alias /var/www/cdn-fancyflow.cn/musics/;
        gzip_static off;
        include /etc/nginx/snippets/fancyflow-security-headers.conf;
        add_header Cache-Control "public, max-age=2592000";
    }

    error_page 404 /404.html;
}

# https: www -> apex
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name www.fancyflow.cn;

    server_tokens off;

    ssl_certificate /etc/letsencrypt/live/fancyflow.cn/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/fancyflow.cn/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    include /etc/nginx/snippets/fancyflow-security-headers.conf;

    return 301 https://fancyflow.cn$request_uri;
}

# http: everything -> https apex
server {
    listen 80;
    listen [::]:80;
    server_name fancyflow.cn www.fancyflow.cn;

    server_tokens off;

    return 301 https://fancyflow.cn$request_uri;
}
NGINX

cat > "$CDN_CONF" <<'NGINX'
# cdn.fancyflow.cn — dedicated asset host for the mainland deployment.
#
# Kept for direct links and a future real CDN. The site itself serves the same
# files same-origin through `alias` (see docs/nginx/README.md).
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name cdn.fancyflow.cn;

    server_tokens off;

    ssl_certificate /etc/letsencrypt/live/cdn.fancyflow.cn/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/cdn.fancyflow.cn/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    root /var/www/cdn-fancyflow.cn;
    autoindex off;
    charset utf-8;

    open_file_cache max=2000 inactive=60s;
    open_file_cache_valid 30s;
    open_file_cache_min_uses 2;
    open_file_cache_errors off;

    include /etc/nginx/snippets/fancyflow-security-headers.conf;

    location = / {
        return 404;
    }

    location ~* \.(html|xml)$ {
        return 404;
    }

    location / {
        try_files $uri $uri/ =404;
        include /etc/nginx/snippets/fancyflow-security-headers.conf;
        add_header Cache-Control "public, max-age=604800";
        add_header Access-Control-Allow-Origin "*" always;
    }
}

server {
    listen 80;
    listen [::]:80;
    server_name cdn.fancyflow.cn;

    server_tokens off;

    # ACME challenges stay in the site webroot (excluded from rsync --delete).
    location /.well-known/acme-challenge/ {
        root /var/www/fancyflow.cn;
    }

    location / {
        return 301 https://cdn.fancyflow.cn$request_uri;
    }
}
NGINX

echo "==> 5/6 Validating and reloading nginx"
nginx -t
systemctl reload nginx
sleep 1

echo "==> 6/6 Verifying"
img="$(find "$ASSET_ROOT/image" -type f \( -name '*.webp' -o -name '*.png' -o -name '*.jpg' \) 2>/dev/null | head -n 1 | sed "s#^$ASSET_ROOT##" || true)"
astro="$(find "$SITE_ROOT/_astro" -maxdepth 1 -type f ! -name '*.gz' 2>/dev/null | head -n 1 | xargs -r basename || true)"

check() {
  local url="$1"
  echo "--- $url ---"
  curl -sSI --max-time 10 -H 'Accept-Encoding: gzip' "$url" \
    | tr -d '\r' \
    | awk 'BEGIN{IGNORECASE=1} /^HTTP\/|^(server|cache-control|content-encoding|content-length|vary|strict-transport-security|x-content-type-options|referrer-policy|permissions-policy|access-control-allow-origin):/ {print "  " $0}'
}

check "https://fancyflow.cn/"
check "http://fancyflow.cn/"
[ -n "$astro" ] && check "https://fancyflow.cn/_astro/${astro}"
check "https://fancyflow.cn/pagefind/pagefind-entry.json"
check "https://fancyflow.cn/pagefind/pagefind.js"
[ -n "$img" ] && check "https://fancyflow.cn${img}"
[ -n "$img" ] && check "https://cdn.fancyflow.cn${img}"
check "https://fancyflow.cn/_astro/__nonexistent__.js"

if [ -f "$SITE_ROOT/index.html.gz" ]; then
  gz_size="$(stat -c%s "$SITE_ROOT/index.html.gz")"
  http_len="$(curl -sSI --max-time 10 -H 'Accept-Encoding: gzip' "https://fancyflow.cn/" | tr -d '\r' | awk 'BEGIN{IGNORECASE=1} /^content-length:/{print $2}')"
  echo "--- gzip_static check ---"
  echo "  index.html.gz on disk: ${gz_size} bytes | HTTP Content-Length: ${http_len:-none}"
fi

echo
echo "Done."
echo "  Config backups: ${SITE_CONF}.bak-${STAMP}, ${CDN_CONF}.bak-${STAMP}"
[ -f "${SEC_SNIPPET}.bak-${STAMP}" ] && echo "  Snippet backup: ${SEC_SNIPPET}.bak-${STAMP}"
echo "  Rollback:       restore the .bak configs, then 'sudo nginx -t && sudo systemctl reload nginx'."
