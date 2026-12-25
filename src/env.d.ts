declare const __DEPLOY_TARGET__: "cn" | "top";
declare const __ASSET_BASE__: string;

declare module "@pagefind/default-ui" {
	declare class PagefindUI {
		constructor(arg: unknown);
	}
}

declare module "aplayer" {
	export interface APlayerAudioItem {
		name: string;
		artist: string;
		url: string;
		cover: string;
		lrc?: string;
	}

	export interface APlayerOptions {
		container: HTMLElement;
		audio: APlayerAudioItem[];
		lrcType?: 0 | 1 | 2 | 3;
		fixed?: boolean;
		mini?: boolean;
		autoplay?: boolean;
		loop?: "all" | "one" | "none";
		order?: "list" | "random";
		preload?: "none" | "metadata" | "auto";
		volume?: number;
		mutex?: boolean;
		theme?: string;
	}

	export default class APlayer {
		constructor(options: APlayerOptions);
		audio: HTMLAudioElement;
		bar?: {
			set?: (type: string, percentage: number, direction: string) => void;
		};
		list?: {
			index: number;
			audios: APlayerAudioItem[];
		};
		lrc?: {
			parsed: Array<Array<[number, string]> | undefined>;
			switch: (index: number) => void;
			update: (currentTime?: number) => void;
		};
		theme?: (color: string, index?: number) => void;
		on: (event: string, callback: (payload?: { index?: number }) => void) => void;
	}
}

declare module "*?inline" {
	const css: string;
	export default css;
}
