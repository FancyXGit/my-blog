import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import {
	createLocalAssetsMiddleware,
	isExistingFile,
	resolveInsideDir,
	serveLocalFile,
} from "./local-assets-middleware.mjs";

function parseArgs(argv) {
	const args = [...argv];
	const options = {
		port: Number(process.env.PORT) || 45873,
		host: process.env.HOST || "0.0.0.0",
		outDir: process.env.OUT_DIR || "dist",
		fallbackOrigin: process.env.ASSET_FALLBACK_ORIGIN || "https://fancyflow.cn",
	};

	while (args.length > 0) {
		const token = args.shift();
		if (!token) continue;
		if (token === "--port" || token === "-p") {
			const val = Number(args.shift());
			if (!Number.isNaN(val) && val > 0) options.port = val;
			continue;
		}
		if (token === "--host") {
			const next = args[0];
			if (next && !next.startsWith("-")) {
				options.host = args.shift();
			} else {
				options.host = "0.0.0.0";
			}
			continue;
		}
		if (token === "--outDir" || token === "--out-dir") {
			const val = args.shift();
			if (val) options.outDir = val;
		}
	}

	return options;
}

function getNetworkAddresses() {
	const addresses = [];
	const interfaces = os.networkInterfaces();
	for (const entries of Object.values(interfaces)) {
		if (!entries) continue;
		for (const entry of entries) {
			if (entry.family === "IPv4" && !entry.internal) {
				addresses.push(entry.address);
			}
		}
	}
	return addresses;
}

function resolveStaticHtml(outDir, decodedPathname) {
	const direct = resolveInsideDir(outDir, decodedPathname);
	if (!direct) return { forbidden: true, filePath: null };

	if (isExistingFile(direct)) {
		return { forbidden: false, filePath: direct };
	}

	const dirIndex = path.join(direct, "index.html");
	if (isExistingFile(dirIndex)) {
		return { forbidden: false, filePath: dirIndex };
	}

	const trimmed = decodedPathname.replace(/\/+$/, "");
	if (trimmed) {
		const htmlCandidate = resolveInsideDir(outDir, `${trimmed}.html`);
		if (htmlCandidate && isExistingFile(htmlCandidate)) {
			return { forbidden: false, filePath: htmlCandidate };
		}
	}

	return { forbidden: false, filePath: null };
}

const options = parseArgs(process.argv.slice(2));
const rootDir = process.cwd();
const outDir = path.resolve(rootDir, options.outDir);

if (!fs.existsSync(outDir) || !fs.statSync(outDir).isDirectory()) {
	console.error(`Output directory not found: ${outDir}`);
	console.error("Run `pnpm build:fast` or `pnpm build` first.");
	process.exit(1);
}

const localAssets = createLocalAssetsMiddleware({
	rootDir,
	fallbackOrigin: options.fallbackOrigin,
});

const server = http.createServer((req, res) => {
	localAssets(req, res, () => {
		if (req.method !== "GET" && req.method !== "HEAD") {
			res.statusCode = 405;
			res.end("Method Not Allowed");
			return;
		}

		const rawUrl = req.url ?? "/";
		const queryIndex = rawUrl.search(/[?#]/);
		const rawPathname = queryIndex === -1 ? rawUrl : rawUrl.slice(0, queryIndex);

		let decodedPathname;
		try {
			decodedPathname = decodeURIComponent(rawPathname);
		} catch {
			res.statusCode = 400;
			res.end("Bad Request");
			return;
		}

		const { forbidden, filePath } = resolveStaticHtml(outDir, decodedPathname);
		if (forbidden) {
			res.statusCode = 403;
			res.end("Forbidden");
			return;
		}

		if (filePath) {
			serveLocalFile(req, res, filePath, { cacheControl: "no-cache" });
			return;
		}

		const errorPage = path.join(outDir, "404.html");
		if (isExistingFile(errorPage)) {
			serveLocalFile(req, res, errorPage, { statusCode: 404, cacheControl: "no-cache" });
			return;
		}

		res.statusCode = 404;
		res.setHeader("Content-Type", "text/plain; charset=utf-8");
		res.end("Not Found");
	});
});

server.on("error", (err) => {
	console.error(`Preview server failed to start: ${err.message}`);
	process.exit(1);
});

server.listen(options.port, options.host, () => {
	const relOutDir = path.relative(rootDir, outDir) || ".";
	console.log(`\n  Preview server serving ./${relOutDir}`);
	console.log(`  Local:   http://localhost:${options.port}/`);
	if (options.host === "0.0.0.0" || options.host === "::") {
		for (const addr of getNetworkAddresses()) {
			console.log(`  Network: http://${addr}:${options.port}/`);
		}
	}
	console.log(`  Assets:  /image/ & /musics/ -> local first, fallback 302 -> ${options.fallbackOrigin}\n`);
});

function shutdown() {
	server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
