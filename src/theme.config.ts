export interface ThemePaletteMeta {
	id: string;
	label: string;
	description: string;
	/** Dual-color preview swatches for the palette selector UI */
	swatches: {
		light: readonly [string, string];
		dark: readonly [string, string];
	};
	/** Fallback CSS colors for <meta name="theme-color"> before stylesheets resolve */
	themeColor: {
		light: string;
		dark: string;
	};
	/** Hex colors for PWA webmanifest */
	manifest: {
		backgroundColor: string;
		themeColor: string;
	};
}

export const DEFAULT_PALETTE = "mist" as const;

export const THEME_PALETTES = {
	mist: {
		id: "mist",
		label: "雾蓝薰衣草",
		description: "Mist Lavender",
		swatches: {
			light: ["hsl(206deg 50% 50%)", "hsl(268deg 45% 49%)"],
			dark: ["hsl(208deg 38% 66%)", "hsl(254deg 28% 71%)"],
		},
		themeColor: {
			light: "#f4f5f6",
			dark: "#191c22",
		},
		manifest: {
			backgroundColor: "#f4f5f6",
			themeColor: "#3b709b",
		},
	},
	sage: {
		id: "sage",
		label: "林间苔藓",
		description: "Forest Sage",
		swatches: {
			light: ["hsl(156deg 50% 42%)", "hsl(188deg 50% 40%)"],
			dark: ["hsl(156deg 46% 60%)", "hsl(188deg 44% 64%)"],
		},
		themeColor: {
			light: "#f4f6f5",
			dark: "#18201e",
		},
		manifest: {
			backgroundColor: "#f4f6f5",
			themeColor: "#32866b",
		},
	},
	rose: {
		id: "rose",
		label: "暮霞玫瑰",
		description: "Rosé Dusk",
		swatches: {
			light: ["hsl(344deg 58% 54%)", "hsl(288deg 44% 48%)"],
			dark: ["hsl(346deg 58% 72%)", "hsl(288deg 44% 74%)"],
		},
		themeColor: {
			light: "#f6f5f5",
			dark: "#1b1921",
		},
		manifest: {
			backgroundColor: "#f6f5f5",
			themeColor: "#b23859",
		},
	},
} as const satisfies Record<string, ThemePaletteMeta>;

export type PaletteId = keyof typeof THEME_PALETTES;
