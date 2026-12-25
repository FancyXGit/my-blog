import { readFile, readdir, rm, stat, utimes, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { gzip, constants as zlibConstants } from "node:zlib";

const gzipAsync = promisify(gzip);

// Precompress static text assets at build time so Nginx `gzip_static on;`
// serves level-9 `.gz` files directly without runtime CPU cost.
const COMPRESSIBLE_EXTS = new Set([
	".html",
	".css",
	".js",
	".svg",
	".xml",
	".json",
	".webmanifest",
]);

// Align with Nginx `gzip_min_length 1024`: skip tiny files that fit in a single
// TCP packet where precompressing saves negligible bytes.
const MIN_BYTES = 1024;

const outDir = process.argv[2] ?? process.env.OUT_DIR ?? "dist";

async function collectFiles(dir) {
	const entries = await readdir(dir, { withFileTypes: true });
	const files = [];
	for (const entry of entries) {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			files.push(...(await collectFiles(fullPath)));
		} else if (entry.isFile()) {
			const ext = path.extname(entry.name).toLowerCase();
			if (COMPRESSIBLE_EXTS.has(ext)) {
				files.push(fullPath);
			}
		}
	}
	return files;
}

async function compressFile(filePath) {
	const fileStat = await stat(filePath);
	const gzPath = `${filePath}.gz`;

	if (fileStat.size < MIN_BYTES) {
		await rm(gzPath, { force: true });
		return null;
	}

	const raw = await readFile(filePath);
	const compressed = await gzipAsync(raw, {
		level: zlibConstants.Z_BEST_COMPRESSION,
	});

	if (compressed.length >= raw.length) {
		await rm(gzPath, { force: true });
		return null;
	}

	await writeFile(gzPath, compressed);
	// Match mtime with the source file so conditional requests behave identically
	// whether a client accepts gzip or not.
	await utimes(gzPath, fileStat.atime, fileStat.mtime);

	return { rawBytes: raw.length, gzBytes: compressed.length };
}

async function main() {
	const startedAt = performance.now();
	const files = await collectFiles(outDir);
	const concurrency = Math.max(2, Math.min(availableParallelism(), 8));

	let index = 0;
	let count = 0;
	let totalRaw = 0;
	let totalGz = 0;

	async function worker() {
		while (index < files.length) {
			const current = index;
			index += 1;
			const result = await compressFile(files[current]);
			if (result) {
				count += 1;
				totalRaw += result.rawBytes;
				totalGz += result.gzBytes;
			}
		}
	}

	await Promise.all(Array.from({ length: concurrency }, () => worker()));

	const elapsedMs = Math.round(performance.now() - startedAt);
	const rawKb = (totalRaw / 1024).toFixed(1);
	const gzKb = (totalGz / 1024).toFixed(1);
	const savedPct = totalRaw > 0 ? (((totalRaw - totalGz) / totalRaw) * 100).toFixed(1) : "0.0";

	console.log(
		`precompress(${outDir}): ${count} files (${rawKb} KB -> ${gzKb} KB, -${savedPct}%) in ${elapsedMs}ms`,
	);
}

main().catch((error) => {
	console.error("precompress failed:", error);
	process.exit(1);
});
