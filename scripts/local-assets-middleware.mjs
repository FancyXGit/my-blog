import fs from "node:fs";
import path from "node:path";

export const MIME_BY_EXT = {
	".html": "text/html; charset=utf-8",
	".htm": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".mjs": "text/javascript; charset=utf-8",
	".cjs": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".map": "application/json; charset=utf-8",
	".webmanifest": "application/manifest+json; charset=utf-8",
	".xml": "application/xml; charset=utf-8",
	".rss": "application/rss+xml; charset=utf-8",
	".atom": "application/atom+xml; charset=utf-8",
	".txt": "text/plain; charset=utf-8",
	".lrc": "text/plain; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
	".avif": "image/avif",
	".gif": "image/gif",
	".ico": "image/x-icon",
	".mp3": "audio/mpeg",
	".wav": "audio/wav",
	".ogg": "audio/ogg",
	".m4a": "audio/mp4",
	".flac": "audio/flac",
	".mp4": "video/mp4",
	".webm": "video/webm",
	".woff": "font/woff",
	".woff2": "font/woff2",
	".ttf": "font/ttf",
	".otf": "font/otf",
	".wasm": "application/wasm",
	".pdf": "application/pdf",
};

const WEBP_FALLBACK_EXTS = [".png", ".jpg", ".jpeg", ".PNG", ".JPG", ".JPEG"];

/**
 * @param {string} filePath
 */
export function getContentType(filePath) {
	const ext = path.extname(filePath).toLowerCase();
	return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

/**
 * @param {string} filePath
 */
export function isExistingFile(filePath) {
	try {
		return fs.statSync(filePath).isFile();
	} catch {
		return false;
	}
}

/**
 * Safely resolves a URL pathname under `baseDir`, returning null on path traversal.
 * @param {string} baseDir
 * @param {string} relativePath
 */
export function resolveInsideDir(baseDir, relativePath) {
	const resolvedBase = path.resolve(baseDir);
	const trimmed = relativePath.replace(/^\/+/, "");
	const candidate = path.resolve(resolvedBase, trimmed);
	if (candidate !== resolvedBase && !candidate.startsWith(resolvedBase + path.sep)) {
		return null;
	}
	return candidate;
}

/**
 * Streams a local file with Content-Type, HEAD, and byte Range support.
 * @param {import("node:http").IncomingMessage} req
 * @param {import("node:http").ServerResponse} res
 * @param {string} filePath
 * @param {{ statusCode?: number; cacheControl?: string }} [options]
 */
export function serveLocalFile(req, res, filePath, options = {}) {
	let stat;
	try {
		stat = fs.statSync(filePath);
	} catch {
		res.statusCode = 404;
		res.end("Not Found");
		return;
	}

	const statusCode = options.statusCode ?? 200;
	const size = stat.size;
	const contentType = getContentType(filePath);
	const headers = {
		"Content-Type": contentType,
		"Accept-Ranges": "bytes",
		"X-Content-Type-Options": "nosniff",
	};

	if (options.cacheControl) {
		headers["Cache-Control"] = options.cacheControl;
	}

	const rangeHeader = req.headers.range;
	if (statusCode === 200 && typeof rangeHeader === "string" && rangeHeader.startsWith("bytes=")) {
		const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
		if (!match) {
			res.writeHead(416, { "Content-Range": `bytes */${size}` });
			res.end();
			return;
		}

		const [, rawStart, rawEnd] = match;
		let start;
		let end;

		if (rawStart === "" && rawEnd === "") {
			res.writeHead(416, { "Content-Range": `bytes */${size}` });
			res.end();
			return;
		}

		if (rawStart === "") {
			const suffixLength = Number.parseInt(rawEnd, 10);
			start = Math.max(size - suffixLength, 0);
			end = size - 1;
		} else {
			start = Number.parseInt(rawStart, 10);
			end = rawEnd === "" ? size - 1 : Math.min(Number.parseInt(rawEnd, 10), size - 1);
		}

		if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= size) {
			res.writeHead(416, { "Content-Range": `bytes */${size}` });
			res.end();
			return;
		}

		headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
		headers["Content-Length"] = String(end - start + 1);
		res.writeHead(206, headers);

		if (req.method === "HEAD") {
			res.end();
			return;
		}

		const stream = fs.createReadStream(filePath, { start, end });
		stream.on("error", () => {
			if (!res.headersSent) res.statusCode = 500;
			res.end();
		});
		stream.pipe(res);
		return;
	}

	headers["Content-Length"] = String(size);
	res.writeHead(statusCode, headers);

	if (req.method === "HEAD") {
		res.end();
		return;
	}

	const stream = fs.createReadStream(filePath);
	stream.on("error", () => {
		if (!res.headersSent) res.statusCode = 500;
		res.end();
	});
	stream.pipe(res);
}

/**
 * Resolves `/image/*` and `/musics/*` locally first (including `.webp` -> local
 * `.png`/`.jpg` original fallback), and redirects misses to `fallbackOrigin`.
 *
 * @param {{ rootDir?: string; fallbackOrigin?: string; prefixes?: string[] }} [options]
 */
export function createLocalAssetsMiddleware(options = {}) {
	const rootDir = options.rootDir ?? process.cwd();
	const fallbackOrigin = (options.fallbackOrigin ?? "https://fancyflow.cn").replace(/\/+$/, "");
	const prefixes = options.prefixes ?? ["/image/", "/musics/"];

	/**
	 * @param {import("node:http").IncomingMessage} req
	 * @param {import("node:http").ServerResponse} res
	 * @param {() => void} next
	 */
	return function localAssetsMiddleware(req, res, next) {
		if (req.method !== "GET" && req.method !== "HEAD") {
			next();
			return;
		}

		const rawUrl = req.url ?? "";
		const queryIndex = rawUrl.search(/[?#]/);
		const rawPathname = queryIndex === -1 ? rawUrl : rawUrl.slice(0, queryIndex);

		const matchedPrefix = prefixes.find((prefix) => rawPathname.startsWith(prefix));
		if (!matchedPrefix) {
			next();
			return;
		}

		let decodedPathname;
		try {
			decodedPathname = decodeURIComponent(rawPathname);
		} catch {
			res.statusCode = 400;
			res.end("Bad Request");
			return;
		}

		const mountName = matchedPrefix.replace(/^\/+|\/+$/g, "");
		const relativePath = decodedPathname.slice(matchedPrefix.length);
		const baseDir = path.resolve(rootDir, mountName);
		const candidate = resolveInsideDir(baseDir, relativePath);

		if (!candidate) {
			res.statusCode = 403;
			res.end("Forbidden");
			return;
		}

		if (isExistingFile(candidate)) {
			serveLocalFile(req, res, candidate, { cacheControl: "no-cache" });
			return;
		}

		if (/\.webp$/i.test(candidate)) {
			const stem = candidate.slice(0, -".webp".length);
			for (const ext of WEBP_FALLBACK_EXTS) {
				const original = `${stem}${ext}`;
				if (isExistingFile(original)) {
					serveLocalFile(req, res, original, { cacheControl: "no-cache" });
					return;
				}
			}
		}

		res.writeHead(302, {
			Location: `${fallbackOrigin}${rawUrl}`,
			"Cache-Control": "no-store",
		});
		res.end();
	};
}
