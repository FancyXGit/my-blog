#!/usr/bin/env node

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const sharp = require("sharp");
const { S3Client } = require("@aws-sdk/client-s3");
const { Upload } = require("@aws-sdk/lib-storage");

const IMAGE_EXT_RE = /\.(png|jpe?g|webp)$/i;
const COVER_PATH_RE = /(^|[/_-])cover\.[^.]+$/i;
const DEFAULT_COVER_MAX_WIDTH = 1600;
const DEFAULT_BODY_MAX_WIDTH = 1920;
const IMAGE_META_REL = path.join("src", "data", "image-meta.json");

const MIME_BY_EXT = {
  ".txt": "text/plain; charset=utf-8",
  ".lrc": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".ttml": "application/ttml+xml; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

function readEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return {};
  const text = fs.readFileSync(envPath, "utf8");
  const out = {};

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const idx = line.indexOf("=");
    if (idx <= 0) continue;

    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    out[key] = value;
  }

  return out;
}

function parseArgs(argv) {
  const args = [...argv];
  const inputs = [];
  const options = {
    recursive: true,
    contentType: "",
    cacheControl: "",
    quality: Number.NaN,
    effort: Number.NaN,
    maxWidth: Number.NaN,
    coverMaxWidth: Number.NaN,
    bodyMaxWidth: Number.NaN,
    noResize: false,
    onlyResized: false,
    metaOnly: false,
    writeMeta: true,
    r2: true,
    cn: true,
    cnExplicit: false,
    dryRun: false,
  };

  while (args.length) {
    const token = args.shift();
    if (!token) continue;
    if (token === "--") continue;

    if (token === "--no-recursive") {
      options.recursive = false;
      continue;
    }
    if (token === "--content-type") {
      options.contentType = String(args.shift() || "").trim();
      continue;
    }
    if (token === "--cache-control") {
      options.cacheControl = String(args.shift() || "").trim();
      continue;
    }
    if (token === "--quality" || token === "-q") {
      options.quality = Number(args.shift());
      continue;
    }
    if (token === "--effort" || token === "-e") {
      options.effort = Number(args.shift());
      continue;
    }
    if (token === "--max-width") {
      options.maxWidth = Number(args.shift());
      continue;
    }
    if (token === "--cover-max-width") {
      options.coverMaxWidth = Number(args.shift());
      continue;
    }
    if (token === "--body-max-width") {
      options.bodyMaxWidth = Number(args.shift());
      continue;
    }
    if (token === "--no-resize") {
      options.noResize = true;
      continue;
    }
    if (token === "--only-resized") {
      options.onlyResized = true;
      continue;
    }
    if (token === "--meta-only") {
      options.metaOnly = true;
      continue;
    }
    if (token === "--no-meta") {
      options.writeMeta = false;
      continue;
    }
    if (token === "--no-r2") {
      options.r2 = false;
      continue;
    }
    if (token === "--no-cn") {
      options.cn = false;
      continue;
    }
    if (token === "--cn") {
      options.cn = true;
      options.cnExplicit = true;
      continue;
    }
    if (token === "--dry-run") {
      options.dryRun = true;
      continue;
    }
    if (token === "--help" || token === "-h") {
      options.help = true;
      continue;
    }

    inputs.push(token);
  }

  return { inputs, options };
}

function printHelp() {
  console.log(`\nMixed file uploader -> R2 and/or CN server\n\nBehavior:\n  - Images (.png/.jpg/.jpeg/.webp) are EXIF-rotated, resized to a max width\n    (preserving aspect ratio, never upscaling), converted to .webp once, then uploaded\n  - Cover images (matching cover.* / *-cover.* / *_cover.*) cap at 1600px width\n  - Body images cap at 1920px width\n  - Uploaded /image/... dimensions are recorded into src/data/image-meta.json\n  - Other files are uploaded as-is\n  - Targets: Cloudflare R2 (cdn.fancyflow.top) and/or the CN server via SFTP (cdn.fancyflow.cn)\n\nUsage:\n  node scripts/upload-to-r2.cjs <file-or-dir> [more files/dirs...] [options]\n\nOptions:\n  --no-r2                  Skip the R2 upload (CN only)\n  --no-cn                  Skip the CN upload (R2 only)\n  --cn                     Require the CN upload (fail if CN config is missing)\n  --dry-run                Preview resize & upload plan without writing anything\n  --meta-only              Offline mode: update src/data/image-meta.json only (no upload)\n  --only-resized           Only upload images whose width exceeds the limit\n  --quality, -q <1-100>    WebP quality (default: 82)\n  --effort, -e <0-6>       WebP effort (default: 5)\n  --max-width <px>         Override max width for all images\n  --cover-max-width <px>   Max width for cover images (default: ${DEFAULT_COVER_MAX_WIDTH})\n  --body-max-width <px>    Max width for body images (default: ${DEFAULT_BODY_MAX_WIDTH})\n  --no-resize              Disable width capping (encode at original resolution)\n  --no-meta                Do not update src/data/image-meta.json\n  --no-recursive           Do not walk subdirectories\n  --content-type <type>    Override Content-Type for non-image files\n  --cache-control <value>  Cache-Control for R2 objects (default: public, max-age=604800)\n\nExamples:\n  node scripts/upload-to-r2.cjs image musics                       # R2 + CN\n  node scripts/upload-to-r2.cjs image/post/xxx --no-r2             # CN only\n  node scripts/upload-to-r2.cjs image --no-r2 --only-resized       # CN sync oversized only\n  node scripts/upload-to-r2.cjs image --meta-only                  # refresh image-meta.json\n  node scripts/upload-to-r2.cjs image --no-r2 --no-cn --dry-run    # local encode preview\n\nR2 config (via env vars or .env.r2):\n  R2_ACCOUNT_ID\n  R2_ACCESS_KEY_ID\n  R2_SECRET_ACCESS_KEY\n  R2_BUCKET\n  R2_PUBLIC_BASE_URL\n  R2_REGION            (optional, default: auto)\n  R2_PREFIX            (optional, object key prefix)\n  R2_CACHE_CONTROL     (optional, default: public, max-age=604800)\n\nCN config (via env vars or .env.r2):\n  CN_ASSET_SSH_ALIAS   (optional, e.g. "new" -> read ~/.ssh/config Host block)\n  CN_ASSET_HOST\n  CN_ASSET_PORT        (optional, default: 22)\n  CN_ASSET_USER\n  CN_ASSET_KEY_PATH\n  CN_ASSET_ROOT        (remote dir, e.g. /var/www/cdn-fancyflow.cn)\n  CN_PUBLIC_BASE_URL   (optional, e.g. https://cdn.fancyflow.cn)\n\nWebP config (optional):\n  WEBP_QUALITY         (default: 82)\n  WEBP_EFFORT          (default: 5)\n`);
}

function walkDir(dirPath, recursive) {
  const out = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (recursive) out.push(...walkDir(full, recursive));
      continue;
    }
    if (entry.isFile()) out.push(full);
  }

  return out;
}

function collectFiles(rawInputs, recursive) {
  const found = new Set();

  for (const input of rawInputs) {
    const full = path.resolve(process.cwd(), input);
    if (!fs.existsSync(full)) {
      console.warn(`[skip] Not found: ${input}`);
      continue;
    }

    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      for (const file of walkDir(full, recursive)) found.add(path.resolve(file));
      continue;
    }

    if (stat.isFile()) {
      found.add(full);
      continue;
    }

    console.warn(`[skip] Not a file: ${input}`);
  }

  return [...found].sort((a, b) => a.localeCompare(b));
}

function keyForFile(absPath, prefix, convertToWebp) {
  const rel = path.relative(process.cwd(), absPath).split(path.sep).join("/");
  const finalRel = convertToWebp ? rel.replace(IMAGE_EXT_RE, ".webp") : rel;
  const raw = [prefix || "", finalRel].filter(Boolean).join("/");
  return raw.replace(/^\/+/, "").replace(/\/+/g, "/");
}

function metaKeyForImage(relativePosix) {
  const webpRel = relativePosix.replace(IMAGE_EXT_RE, ".webp").replace(/^\/+/, "");
  if (!webpRel.startsWith("image/")) return null;
  return `/${webpRel}`;
}

function urlForKey(baseUrl, key) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const encodedKey = key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${cleanBase}/${encodedKey}`;
}

function inferContentType(absPath) {
  const ext = path.extname(absPath).toLowerCase();
  return MIME_BY_EXT[ext] || "application/octet-stream";
}

function readImageMeta(metaPath) {
  if (!fs.existsSync(metaPath)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (err) {
    console.warn(`[warn] Failed to parse ${metaPath}: ${err.message}`);
    return {};
  }
}

function writeImageMeta(metaPath, metaMap) {
  const sortedKeys = Object.keys(metaMap).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const lines = sortedKeys.map((k) => {
    const [w, h] = metaMap[k];
    return `  ${JSON.stringify(k)}: [${w}, ${h}]`;
  });
  const content = lines.length ? `{\n${lines.join(",\n")}\n}\n` : "{}\n";
  fs.mkdirSync(path.dirname(metaPath), { recursive: true });
  fs.writeFileSync(metaPath, content, "utf8");
}

function resolveMaxWidth(relativePosix, resizeConfig) {
  const isCover = COVER_PATH_RE.test(relativePosix);
  if (resizeConfig.noResize) return { isCover, maxWidth: 0 };
  if (Number.isFinite(resizeConfig.maxWidth)) {
    return { isCover, maxWidth: resizeConfig.maxWidth };
  }
  return {
    isCover,
    maxWidth: isCover ? resizeConfig.coverMaxWidth : resizeConfig.bodyMaxWidth,
  };
}

async function inspectImage(absFile, relativePosix, resizeConfig) {
  const meta = await sharp(absFile).metadata();
  const orient = meta.orientation || 1;
  const origWidth = orient >= 5 && orient <= 8 ? meta.height || 0 : meta.width || 0;
  const origHeight = orient >= 5 && orient <= 8 ? meta.width || 0 : meta.height || 0;
  const { isCover, maxWidth } = resolveMaxWidth(relativePosix, resizeConfig);
  const willResize = maxWidth > 0 && origWidth > maxWidth;
  return { origWidth, origHeight, isCover, maxWidth, willResize };
}

async function encodeImageWebp(absFile, inspection, quality, effort) {
  let pipeline = sharp(absFile).rotate();
  if (inspection.willResize) {
    pipeline = pipeline.resize({
      width: inspection.maxWidth,
      fit: "inside",
      withoutEnlargement: true,
    });
  }
  const { data, info } = await pipeline
    .webp({ quality, effort })
    .toBuffer({ resolveWithObject: true });
  return { buffer: data, width: info.width, height: info.height };
}

// Minimal ~/.ssh/config reader: resolves `ssh <alias>` into connect options so the
// script reuses the same host/user/key as your terminal.
function readSshConfigAlias(alias) {
  if (!alias) return null;
  const configPath = path.join(os.homedir(), ".ssh", "config");
  if (!fs.existsSync(configPath)) return null;

  const lines = fs.readFileSync(configPath, "utf8").split(/\r?\n/);
  const result = {};
  let inMatchBlock = false;

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;

    const match = line.match(/^([A-Za-z]+)\s+(.+)$/);
    if (!match) continue;

    const key = match[1].toLowerCase();
    const value = match[2].trim();

    if (key === "host") {
      inMatchBlock = value.split(/\s+/).includes(alias);
      continue;
    }
    if (!inMatchBlock) continue;

    if (key === "hostname") result.host = value;
    else if (key === "user") result.user = value;
    else if (key === "port") result.port = Number(value);
    else if (key === "identityfile") {
      result.keyPath = value.replace(/^~(?=$|[\\/])/, os.homedir());
    }
  }

  return result.host ? result : null;
}

function resolveCnConfig() {
  const alias = process.env.CN_ASSET_SSH_ALIAS || "";
  const aliasConfig = readSshConfigAlias(alias) || {};

  const root = (process.env.CN_ASSET_ROOT || "")
    .replace(/\\/g, "/")
    .replace(/\/+$/, "");
  const baseUrl = (process.env.CN_PUBLIC_BASE_URL || "").replace(/\/+$/, "");

  return {
    host: process.env.CN_ASSET_HOST || aliasConfig.host || "",
    port: Number(process.env.CN_ASSET_PORT || aliasConfig.port || 22),
    user: process.env.CN_ASSET_USER || aliasConfig.user || "",
    keyPath: process.env.CN_ASSET_KEY_PATH || aliasConfig.keyPath || "",
    root,
    baseUrl,
    configured: Boolean(
      (process.env.CN_ASSET_HOST || aliasConfig.host) &&
        (process.env.CN_ASSET_USER || aliasConfig.user) &&
        root,
    ),
  };
}

async function ensureRemoteDir(sftp, remoteDir) {
  try {
    await sftp.mkdir(remoteDir, true);
  } catch (err) {
    // mkdir -p errors when the path already exists on some servers; stat decides.
    const stat = await sftp.stat(remoteDir).catch(() => null);
    if (!stat) throw err;
  }
}

async function remoteSize(sftp, remotePath) {
  const stat = await sftp.stat(remotePath).catch(() => null);
  return stat ? Number(stat.size) : -1;
}

async function atomicSftpUpload(sftp, remotePath, webpBuffer, absFile, totalBytes) {
  const tmpPath = `${remotePath}.tmp.${process.pid}`;
  try {
    if (webpBuffer) {
      await sftp.put(webpBuffer, tmpPath, { mode: 0o644 });
    } else {
      await sftp.fastPut(absFile, tmpPath, {
        mode: 0o644,
        step: (transferred) => {
          const percent = Math.floor((transferred / totalBytes) * 100);
          process.stdout.write(`\rCN: ${percent}%`);
        },
      });
    }
    await sftp.chmod(tmpPath, 0o644).catch(() => {});
    try {
      await sftp.posixRename(tmpPath, remotePath);
    } catch {
      // Fallback for SFTP servers that do not expose posix-rename@openssh.com.
      await sftp.delete(remotePath, true).catch(() => {});
      await sftp.rename(tmpPath, remotePath);
    }
  } catch (err) {
    await sftp.delete(tmpPath, true).catch(() => {});
    throw err;
  }
}

async function main() {
  const root = process.cwd();
  const localEnv = readEnvFile(path.join(root, ".env.r2"));

  for (const [k, v] of Object.entries(localEnv)) {
    if (!process.env[k]) process.env[k] = v;
  }

  const { inputs, options } = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  if (!inputs.length) {
    printHelp();
    process.exitCode = 1;
    return;
  }

  const quality = Number.isFinite(options.quality)
    ? options.quality
    : Number(process.env.WEBP_QUALITY || 82);
  const effort = Number.isFinite(options.effort)
    ? options.effort
    : Number(process.env.WEBP_EFFORT || 5);
  const coverMaxWidth = Number.isFinite(options.coverMaxWidth)
    ? options.coverMaxWidth
    : DEFAULT_COVER_MAX_WIDTH;
  const bodyMaxWidth = Number.isFinite(options.bodyMaxWidth)
    ? options.bodyMaxWidth
    : DEFAULT_BODY_MAX_WIDTH;

  if (quality < 1 || quality > 100) {
    console.error("Invalid quality. Use 1-100.");
    process.exitCode = 1;
    return;
  }
  if (effort < 0 || effort > 6) {
    console.error("Invalid effort. Use 0-6.");
    process.exitCode = 1;
    return;
  }
  if (
    (Number.isFinite(options.maxWidth) && options.maxWidth <= 0) ||
    coverMaxWidth <= 0 ||
    bodyMaxWidth <= 0
  ) {
    console.error("Invalid max width. Use a positive integer.");
    process.exitCode = 1;
    return;
  }

  const resizeConfig = {
    noResize: options.noResize,
    maxWidth: options.maxWidth,
    coverMaxWidth,
    bodyMaxWidth,
  };

  const files = collectFiles(inputs, options.recursive);
  if (!files.length) {
    console.error("No files found to process.");
    process.exitCode = 1;
    return;
  }

  const metaPath = path.join(root, IMAGE_META_REL);
  const imageMeta = options.writeMeta ? readImageMeta(metaPath) : {};
  let metaUpdated = 0;

  if (options.metaOnly) {
    let imageCount = 0;
    let resizedCount = 0;
    for (const absFile of files) {
      if (!IMAGE_EXT_RE.test(absFile)) continue;
      const relative = path.relative(root, absFile).split(path.sep).join("/");
      const metaKey = metaKeyForImage(relative);
      if (!metaKey) continue;

      imageCount += 1;
      const inspection = await inspectImage(absFile, relative, resizeConfig);
      let finalWidth = inspection.origWidth;
      let finalHeight = inspection.origHeight;
      if (inspection.willResize) {
        resizedCount += 1;
        // Run sharp's exact resize math (fast raw output) so dimensions match WebP 1:1.
        const { info } = await sharp(absFile)
          .rotate()
          .resize({
            width: inspection.maxWidth,
            fit: "inside",
            withoutEnlargement: true,
          })
          .raw()
          .toBuffer({ resolveWithObject: true });
        finalWidth = info.width;
        finalHeight = info.height;
      }

      const prev = imageMeta[metaKey];
      if (!prev || prev[0] !== finalWidth || prev[1] !== finalHeight) {
        imageMeta[metaKey] = [finalWidth, finalHeight];
        metaUpdated += 1;
      }
    }

    if (options.dryRun) {
      console.log(
        `[dry-run] Would write ${IMAGE_META_REL} (${imageCount} images scanned, ${resizedCount} resized, ${metaUpdated} entries changed).`,
      );
    } else {
      writeImageMeta(metaPath, imageMeta);
      console.log(
        `Updated ${IMAGE_META_REL}: ${Object.keys(imageMeta).length} total entries (${imageCount} scanned, ${resizedCount} resized, ${metaUpdated} changed).`,
      );
    }
    return;
  }

  const cn = resolveCnConfig();
  const useCn = options.cn && cn.configured;
  const useR2 = options.r2;

  if (options.cn && options.cnExplicit && !cn.configured) {
    console.error("CN upload requested but CN config is incomplete.");
    console.error("Set CN_ASSET_SSH_ALIAS (or CN_ASSET_HOST/USER/KEY_PATH) and CN_ASSET_ROOT.");
    process.exitCode = 1;
    return;
  }
  if (!useR2 && !useCn && !options.dryRun) {
    console.error("No upload target enabled. Remove --no-r2/--no-cn or configure the CN server.");
    process.exitCode = 1;
    return;
  }

  const requiredR2 = [
    "R2_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET",
    "R2_PUBLIC_BASE_URL",
  ];

  if (useR2) {
    const missing = requiredR2.filter((name) => !process.env[name]);
    if (missing.length) {
      console.error(`Missing required R2 config: ${missing.join(", ")}`);
      console.error("Set them in environment variables or .env.r2 at project root.");
      process.exitCode = 1;
      return;
    }
  }

  const prefix = (process.env.R2_PREFIX || "").trim().replace(/^\/+|\/+$/g, "");
  let s3 = null;

  if (useR2) {
    const region = process.env.R2_REGION || "auto";
    const endpoint = `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
    s3 = new S3Client({
      region,
      endpoint,
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      },
    });
  }

  let sftp = null;
  if (useCn) {
    const SftpClient = require("ssh2-sftp-client");
    sftp = new SftpClient("cn-assets");
    const connectOptions = {
      host: cn.host,
      port: cn.port,
      username: cn.user,
      readyTimeout: 20000,
      keepaliveInterval: 15000,
    };

    if (cn.keyPath) {
      if (!fs.existsSync(cn.keyPath)) {
        console.error(`CN SSH key not found: ${cn.keyPath}`);
        process.exitCode = 1;
        return;
      }
      connectOptions.privateKey = fs.readFileSync(cn.keyPath);
    } else {
      connectOptions.agent =
        process.env.SSH_AUTH_SOCK ||
        (process.platform === "win32" ? "\\\\.\\pipe\\openssh-ssh-agent" : undefined);
    }

    console.log(`Connecting to CN server ${cn.user}@${cn.host}:${cn.port} ...`);
    await sftp.connect(connectOptions);
    await ensureRemoteDir(sftp, cn.root);
  }

  console.log(`Found ${files.length} file(s).`);
  console.log(
    `WebP settings: quality=${quality}, effort=${effort}, maxWidth=${
      options.noResize
        ? "off"
        : Number.isFinite(options.maxWidth)
          ? `${options.maxWidth}px`
          : `cover=${coverMaxWidth}px, body=${bodyMaxWidth}px`
    }`,
  );
  const targetLabel =
    [useR2 ? "R2" : null, useCn ? "CN" : null].filter(Boolean).join(" + ") || "local preview";
  console.log(`Targets: ${targetLabel}`);
  if (options.onlyResized) console.log("Filter: --only-resized (skipping non-oversized files)");
  if (options.dryRun) console.log("Dry run: nothing will be written.");

  const urls = [];
  let processed = 0;
  let resizedCount = 0;
  let uploaded = 0;
  let skipped = 0;
  let filteredOut = 0;
  let totalEncodedBytes = 0;

  try {
    for (let i = 0; i < files.length; i += 1) {
      const absFile = files[i];
      const isImage = IMAGE_EXT_RE.test(absFile);
      const relative = path.relative(root, absFile).split(path.sep).join("/");

      if (options.onlyResized && !isImage) {
        filteredOut += 1;
        continue;
      }

      let body;
      let totalBytes;
      let contentType;
      let webpBuffer = null;

      if (isImage) {
        const inspection = await inspectImage(absFile, relative, resizeConfig);
        if (options.onlyResized && !inspection.willResize) {
          filteredOut += 1;
          continue;
        }

        processed += 1;
        if (inspection.willResize) resizedCount += 1;

        console.log(`\n[${i + 1}/${files.length}] ${relative}`);
        const encoded = await encodeImageWebp(absFile, inspection, quality, effort);
        webpBuffer = encoded.buffer;
        body = webpBuffer;
        totalBytes = webpBuffer.length;
        totalEncodedBytes += totalBytes;
        contentType = "image/webp";

        const kind = inspection.isCover ? "cover" : "body";
        const dimNote = inspection.willResize
          ? `${inspection.origWidth}x${inspection.origHeight} -> ${encoded.width}x${encoded.height}`
          : `${encoded.width}x${encoded.height} (unchanged)`;
        console.log(`Mode: ${kind} image -> webp (${dimNote})`);
        console.log(`Compressed: ${(totalBytes / 1024).toFixed(1)} KB`);

        const metaKey = metaKeyForImage(relative);
        if (options.writeMeta && !options.dryRun && metaKey) {
          const prev = imageMeta[metaKey];
          if (!prev || prev[0] !== encoded.width || prev[1] !== encoded.height) {
            imageMeta[metaKey] = [encoded.width, encoded.height];
            metaUpdated += 1;
          }
        }
      } else {
        processed += 1;
        console.log(`\n[${i + 1}/${files.length}] ${relative}`);
        body = fs.createReadStream(absFile);
        totalBytes = fs.statSync(absFile).size;
        contentType = options.contentType || inferContentType(absFile);
        console.log("Mode: raw");
        console.log(`Content-Type: ${contentType}`);
      }

      const key = keyForFile(absFile, prefix, isImage);

      if (useR2) {
        let lastPercent = -1;
        // Default long-ish cache: assets are referenced by stable paths, so keep
        // this at a week and override with R2_CACHE_CONTROL when needed.
        const cacheControl =
          options.cacheControl || process.env.R2_CACHE_CONTROL || "public, max-age=604800";
        const uploader = new Upload({
          client: s3,
          params: {
            Bucket: process.env.R2_BUCKET,
            Key: key,
            Body: body,
            ContentType: contentType,
            CacheControl: cacheControl,
          },
        });

        uploader.on("httpUploadProgress", (progress) => {
          const loaded = Number(progress.loaded || 0);
          const total = Number(progress.total || totalBytes || 1);
          const percent = Math.floor((loaded / total) * 100);
          if (percent !== lastPercent) {
            lastPercent = percent;
            process.stdout.write(`\rR2: ${percent}%`);
          }
        });

        if (options.dryRun) {
          console.log("[dry-run] R2 upload skipped");
        } else {
          await uploader.done();
          process.stdout.write("\rR2: 100%\n");
          uploaded += 1;
        }

        const url = urlForKey(process.env.R2_PUBLIC_BASE_URL, key);
        urls.push(url);
        console.log(`URL: ${url}`);
      }

      if (useCn) {
        const remotePath = `${cn.root}/${key}`;
        const remoteDir = path.posix.dirname(remotePath);
        const existingSize = await remoteSize(sftp, remotePath);

        if (existingSize === totalBytes) {
          skipped += 1;
          console.log(`CN: skipped (already ${totalBytes} bytes)`);
        } else if (options.dryRun) {
          const prevLabel =
            existingSize >= 0 ? `${(existingSize / 1024).toFixed(1)} KB` : "missing";
          console.log(
            `[dry-run] CN would upload -> ${remotePath} (${prevLabel} -> ${(totalBytes / 1024).toFixed(1)} KB)`,
          );
        } else {
          await ensureRemoteDir(sftp, remoteDir);
          await atomicSftpUpload(sftp, remotePath, webpBuffer, absFile, totalBytes);
          process.stdout.write("\rCN: 100%\n");
          uploaded += 1;
          console.log(`CN: ${remotePath}`);
        }

        if (cn.baseUrl) {
          const cnUrl = urlForKey(cn.baseUrl, key);
          urls.push(cnUrl);
          console.log(`CN URL: ${cnUrl}`);
        }
      }
    }
  } finally {
    if (sftp) await sftp.end().catch(() => {});
    if (options.writeMeta && !options.dryRun && metaUpdated > 0) {
      writeImageMeta(metaPath, imageMeta);
      console.log(`\nUpdated ${IMAGE_META_REL} (${metaUpdated} entry change(s)).`);
    }
  }

  if (urls.length) {
    console.log("\nAll uploads complete. URL list:");
    for (const url of urls) {
      console.log(url);
    }
  }
  console.log(
    `\nSummary: total=${files.length}, processed=${processed}, resized=${resizedCount}, filtered=${filteredOut}, uploaded=${uploaded}, skipped=${skipped}, encoded=${(totalEncodedBytes / 1024 / 1024).toFixed(2)} MB`,
  );
}

main().catch((err) => {
  console.error("\nFailed:", err?.message ? err.message : err);
  process.exitCode = 1;
});
