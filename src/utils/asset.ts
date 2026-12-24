// Build-time asset origin injected by astro.config.ts (`vite.define`).
// Defaults to `assetBases[deployTarget]`, overridable via `ASSET_BASE`.
export const assetBase = __ASSET_BASE__;

const ABSOLUTE_URL_RE = /^([a-z][a-z0-9+.-]*:)?\/\//i;

/** Resolves a root-relative asset path (`/image/...`, `/musics/...`) to this build's origin. */
export function assetUrl(value: string): string {
	if (!value) return value;
	if (ABSOLUTE_URL_RE.test(value) || value.startsWith("data:")) return value;
	return `${assetBase}${value.startsWith("/") ? "" : "/"}${value}`;
}
