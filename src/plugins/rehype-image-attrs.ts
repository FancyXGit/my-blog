import type { Element, Root } from "hast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";
import rawImageMeta from "../data/image-meta.json";

interface RehypeImageAttrsOptions {
	/** Absolute asset origin prepended by remarkAssetBase (empty for same-origin builds). */
	assetBase?: string;
}

const imageMeta: Record<string, readonly number[]> = rawImageMeta;

function safeDecodeURI(value: string): string {
	try {
		return decodeURI(value);
	} catch {
		return value;
	}
}

function lookupDimensions(src: string, cleanBase: string): readonly number[] | undefined {
	let path = src;
	if (cleanBase && path.startsWith(cleanBase)) {
		path = path.slice(cleanBase.length);
	}
	if (!path.startsWith("/")) return undefined;

	const queryOrHash = path.search(/[?#]/);
	if (queryOrHash !== -1) path = path.slice(0, queryOrHash);

	return imageMeta[path] ?? imageMeta[safeDecodeURI(path)];
}

/**
 * Adds lazy loading, async decoding, and build-time intrinsic width/height
 * (from `src/data/image-meta.json`) to markdown body images so they reserve
 * space before downloading and avoid CLS.
 */
export const rehypeImageAttrs: Plugin<[RehypeImageAttrsOptions?], Root> =
	(options = {}) =>
	(tree) => {
		const cleanBase = (options.assetBase ?? "").replace(/\/+$/, "");

		visit(tree, "element", (node: Element) => {
			if (node.tagName !== "img") return;
			const properties = node.properties;

			if (
				properties.width === undefined &&
				properties.height === undefined &&
				typeof properties.src === "string"
			) {
				const dims = lookupDimensions(properties.src, cleanBase);
				if (dims?.[0] && dims[1]) {
					properties.width = dims[0];
					properties.height = dims[1];
				}
			}

			if (typeof properties.loading !== "string") {
				properties.loading = "lazy";
				properties.decoding = "async";
			}
		});
	};
