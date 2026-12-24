declare const __DEPLOY_TARGET__: "cn" | "top";
declare const __ASSET_BASE__: string;

declare module "@pagefind/default-ui" {
	declare class PagefindUI {
		constructor(arg: unknown);
	}
}

declare module "*?inline" {
	const css: string;
	export default css;
}
