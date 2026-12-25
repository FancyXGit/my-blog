import rawImageMeta from "@/data/image-meta.json";

const imageMeta: Record<string, readonly number[]> = rawImageMeta;

function safeDecodeURI(value: string): string {
	try {
		return decodeURI(value);
	} catch {
		return value;
	}
}

/**
 * Looks up intrinsic `[width, height]` from `src/data/image-meta.json` for a
 * root-relative (`/image/...`) or asset-prefixed image URL.
 */
export function lookupImageDimensions(
	src: string,
	assetBase = "",
): readonly [number, number] | undefined {
	const cleanBase = assetBase.replace(/\/+$/, "");
	let path = src;
	if (cleanBase && path.startsWith(cleanBase)) {
		path = path.slice(cleanBase.length);
	}
	if (!path.startsWith("/")) return undefined;

	const queryOrHash = path.search(/[?#]/);
	if (queryOrHash !== -1) path = path.slice(0, queryOrHash);

	const dims = imageMeta[path] ?? imageMeta[safeDecodeURI(path)];
	if (dims && dims.length >= 2 && dims[0] && dims[1]) {
		return [dims[0], dims[1]];
	}
	return undefined;
}
