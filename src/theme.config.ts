export interface ThemePaletteMeta {
	id: string;
	label: string;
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
		label: "Mist Lavender",
		themeColor: {
			light: "hsl(210deg 4% 96%)",
			dark: "hsl(218deg 22% 12%)",
		},
		manifest: {
			backgroundColor: "#f4f5f6",
			themeColor: "#3b709b",
		},
	},
} as const satisfies Record<string, ThemePaletteMeta>;

export type PaletteId = keyof typeof THEME_PALETTES;
