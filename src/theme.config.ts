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
			light: ["hsl(156deg 42% 40%)", "hsl(36deg 52% 41%)"],
			dark: ["hsl(156deg 36% 60%)", "hsl(40deg 46% 68%)"],
		},
		themeColor: {
			light: "#f2f5f3",
			dark: "#181f1d",
		},
		manifest: {
			backgroundColor: "#f2f5f3",
			themeColor: "#34795f",
		},
	},
	rose: {
		id: "rose",
		label: "暮霞玫瑰",
		description: "Rosé Dusk",
		swatches: {
			light: ["hsl(348deg 48% 52%)", "hsl(196deg 44% 37%)"],
			dark: ["hsl(352deg 50% 72%)", "hsl(192deg 36% 64%)"],
		},
		themeColor: {
			light: "#f7f4f3",
			dark: "#1a1823",
		},
		manifest: {
			backgroundColor: "#f7f4f3",
			themeColor: "#a64054",
		},
	},
} as const satisfies Record<string, ThemePaletteMeta>;

export type PaletteId = keyof typeof THEME_PALETTES;
