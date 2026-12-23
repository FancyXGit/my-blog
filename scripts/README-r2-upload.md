# 资源上传与同步使用说明

统一由 `scripts/upload-to-r2.cjs` 完成「图片等比限宽转 WebP + 其他文件原样上传 + 同步至 R2 / CN 服务器 + 维护 `src/data/image-meta.json`」。

## 1) 凭据配置

在项目根目录创建 `.env.r2`（可从 `scripts/.env.r2.example` 复制）：

```env
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_PUBLIC_BASE_URL=https://cdn.fancyflow.top

# 可选
R2_REGION=auto
R2_PREFIX=
R2_CACHE_CONTROL=public, max-age=604800
WEBP_QUALITY=82
WEBP_EFFORT=5

# CN 服务器（通过 SFTP 同步到 /var/www/cdn-fancyflow.cn）
CN_ASSET_SSH_ALIAS=new
# 或显式指定：CN_ASSET_HOST / CN_ASSET_PORT / CN_ASSET_USER / CN_ASSET_KEY_PATH
CN_ASSET_ROOT=/var/www/cdn-fancyflow.cn
CN_PUBLIC_BASE_URL=https://cdn.fancyflow.cn
```

## 2) 常用命令

```bash
# R2 + CN 双传（默认）
pnpm r2:upload -- image/post/xxx

# 只传 CN 服务器（等价 --no-r2）
pnpm upload:cn -- image/post/xxx

# 只传 R2
pnpm r2:upload -- image/post/xxx --no-cn

# 预览（计算压缩体积与尺寸，不写入远端，也不改 image-meta.json）
pnpm upload:cn -- image --dry-run

# 只同步触发了缩限的超宽图片到 CN
pnpm upload:cn -- image --only-resized

# 离线扫描本地图片，按限宽规则刷新 src/data/image-meta.json（不联网）
pnpm r2:upload -- image --meta-only
```

## 3) 图片处理与元数据规则

- **输入格式**：`.png` / `.jpg` / `.jpeg` / `.webp` 会先 `.rotate()` 自动应用 EXIF 方向，再按原比例限宽缩限（`withoutEnlargement: true`，只缩不放），最后编码为同名 `.webp`（默认 `quality=82, effort=5`）。
- **默认宽度上限**：
  - **封面图**（文件名匹配 `cover.*` 或 `*-cover.*` / `*_cover.*`）：最大宽 **`1600px`**（保留原图比例）。
  - **正文图**：最大宽 **`1920px`**（保留灯箱点击放大细节）。
- **其他文件**（`.mp3` / `.lrc` / `.pdf` 等）：按原样上传，自动推断 `Content-Type`。
- **尺寸清单**：每次上传图片（非 `--dry-run`）或执行 `--meta-only` 时，自动将 `/image/...webp -> [width, height]` 合并写回 `src/data/image-meta.json`，供构建期 `src/plugins/rehype-image-attrs.ts` 为正文 `<img>` 补全 `width` / `height` 消除 CLS。
- **CN 原子替换**：SFTP 先上传至临时文件再执行 `posixRename` 覆盖目标路径，避免中途断网产生半截破图；远端字节数一致时自动跳过，支持幂等重跑。

## 4) 参数一览

- `--no-r2`：跳过 R2，仅上传 CN
- `--no-cn`：跳过 CN，仅上传 R2
- `--cn`：强制要求 CN 配置完整，缺失则报错退出
- `--dry-run`：预览压缩前后尺寸与目标路径，不写远端也不修改 `image-meta.json`
- `--meta-only`：仅离线更新 `src/data/image-meta.json`，不连接远端
- `--only-resized`：仅上传宽度超过上限、实际发生缩放的图片（跳过已合规图片）
- `--quality, -q <1-100>`：WebP 质量（默认 `82`）
- `--effort, -e <0-6>`：WebP 编码强度（默认 `5`）
- `--max-width <px>`：强制覆盖本次所有图片的宽度上限
- `--cover-max-width <px>`：覆盖封面图宽度上限（默认 `1600`）
- `--body-max-width <px>`：覆盖正文图宽度上限（默认 `1920`）
- `--no-resize`：禁用宽度缩限（按原分辨率转 WebP）
- `--no-meta`：本次上传不写 `src/data/image-meta.json`
- `--no-recursive`：目录模式下不递归子目录
- `--content-type <type>`：覆盖非图片文件的 `Content-Type`
- `--cache-control <value>`：覆盖 R2 对象的 `Cache-Control`
