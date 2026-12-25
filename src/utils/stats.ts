import type { CollectionEntry } from "astro:content";

const DAY_MS = 24 * 60 * 60 * 1000;
const SITE_TIMEZONE = "Asia/Shanghai";

const shanghaiDateFormatter = new Intl.DateTimeFormat("en-CA", {
	timeZone: SITE_TIMEZONE,
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});

export function toDateKey(date: Date): string {
	return shanghaiDateFormatter.format(date);
}

function dateKeyToUtc(dateKey: string): Date {
	const [year = 1970, month = 1, day = 1] = dateKey.split("-").map(Number);
	return new Date(Date.UTC(year, month - 1, day));
}

function utcToDateKey(date: Date): string {
	const y = date.getUTCFullYear();
	const m = String(date.getUTCMonth() + 1).padStart(2, "0");
	const d = String(date.getUTCDate()).padStart(2, "0");
	return `${y}-${m}-${d}`;
}

/** Count CJK characters + Latin/numeric words after stripping common Markdown syntax. */
export function countMarkdownWords(markdown: string | undefined): number {
	if (!markdown) return 0;

	const cleaned = markdown
		.replace(/```[\s\S]*?```/g, " ")
		.replace(/`[^`]*`/g, " ")
		.replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
		.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
		.replace(/\$\$[\s\S]*?\$\$/g, " ")
		.replace(/\$[^$\n]+\$/g, " ")
		.replace(/<[^>]+>/g, " ")
		.replace(/^#{1,6}\s+/gm, "")
		.replace(/[*_~>-]/g, " ");

	const cjkMatches = cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g);
	const latinMatches = cleaned.match(/[A-Za-z0-9]+/g);

	return (cjkMatches?.length ?? 0) + (latinMatches?.length ?? 0);
}

export function formatWordCount(words: number): string {
	if (words >= 10000) {
		return `${(words / 10000).toFixed(1)} 万`;
	}
	return words.toLocaleString("zh-CN");
}

export interface SeriesStat {
	count: number;
	latestDate: Date | undefined;
}

export function getSeriesStatsMap(posts: CollectionEntry<"post">[]): Map<string, SeriesStat> {
	const stats = new Map<string, SeriesStat>();

	for (const post of posts) {
		const seriesId = post.data.seriesId;
		if (!seriesId) continue;

		const activityDate = post.data.updatedDate ?? post.data.publishDate;
		const existing = stats.get(seriesId);

		if (!existing) {
			stats.set(seriesId, { count: 1, latestDate: activityDate });
		} else {
			existing.count += 1;
			if (!existing.latestDate || activityDate.getTime() > existing.latestDate.getTime()) {
				existing.latestDate = activityDate;
			}
		}
	}

	return stats;
}

const SERIES_STATUS_ORDER: Record<string, number> = {
	OnGoing: 1,
	Completed: 2,
	Paused: 3,
	Abandoned: 4,
};

export function sortSeries(seriesList: CollectionEntry<"series">[]): CollectionEntry<"series">[] {
	return [...seriesList].sort((a, b) => {
		if (a.data.featured !== b.data.featured) {
			return a.data.featured ? -1 : 1;
		}
		const orderA = SERIES_STATUS_ORDER[a.data.status] ?? 99;
		const orderB = SERIES_STATUS_ORDER[b.data.status] ?? 99;
		if (orderA !== orderB) {
			return orderA - orderB;
		}
		return a.data.title.localeCompare(b.data.title, "en");
	});
}

export interface HeatmapItem {
	title: string;
	date: Date;
	url: string;
}

export interface HeatmapCell {
	dateKey: string;
	week: number;
	dayOfWeek: number;
	count: number;
	level: 0 | 1 | 2 | 3 | 4;
	titles: string[];
	href?: string;
}

export interface HeatmapMonthLabel {
	label: string;
	week: number;
}

export interface ActivityHeatmapData {
	cells: HeatmapCell[];
	weeksCount: number;
	monthLabels: HeatmapMonthLabel[];
	totalEntries: number;
	activeDays: number;
	startKey: string;
	endKey: string;
}

function countToLevel(count: number): 0 | 1 | 2 | 3 | 4 {
	if (count <= 0) return 0;
	if (count === 1) return 1;
	if (count === 2) return 2;
	if (count === 3) return 3;
	return 4;
}

export function buildActivityHeatmap(
	items: HeatmapItem[],
	referenceDate: Date = new Date(),
): ActivityHeatmapData {
	const byDay = new Map<string, HeatmapItem[]>();
	const endKey = toDateKey(referenceDate);

	for (const item of items) {
		const key = toDateKey(item.date);
		// Skip future-dated / pinned easter-egg entries (e.g. 2199) so the window stays anchored to today.
		if (key > endKey) continue;
		const list = byDay.get(key);
		if (list) {
			list.push(item);
		} else {
			byDay.set(key, [item]);
		}
	}

	const endUtc = dateKeyToUtc(endKey);
	const endDayOfWeek = endUtc.getUTCDay(); // 0 (Sun) .. 6 (Sat)
	const totalDays = 52 * 7 + endDayOfWeek + 1;
	const startUtc = new Date(endUtc.getTime() - (totalDays - 1) * DAY_MS);
	const weeksCount = Math.ceil(totalDays / 7);

	const cells: HeatmapCell[] = [];
	const monthLabels: HeatmapMonthLabel[] = [];
	let lastMonth = -1;
	let lastLabelWeek = -4;
	let totalEntries = 0;
	let activeDays = 0;

	for (let i = 0; i < totalDays; i++) {
		const currentUtc = new Date(startUtc.getTime() + i * DAY_MS);
		const dateKey = utcToDateKey(currentUtc);
		const week = Math.floor(i / 7);
		const dayOfWeek = i % 7;
		const month = currentUtc.getUTCMonth();

		// Emit a month label at the first Sunday of each month. If week 0 was a
		// short 1–2 week sliver of the prior month, replace it so the full new month wins.
		if (dayOfWeek === 0 && month !== lastMonth) {
			if (week - lastLabelWeek >= 3) {
				monthLabels.push({ label: `${month + 1}月`, week });
				lastLabelWeek = week;
			} else if (monthLabels.length === 1 && lastLabelWeek === 0) {
				monthLabels[0] = { label: `${month + 1}月`, week };
				lastLabelWeek = week;
			}
			lastMonth = month;
		}

		const dayItems = byDay.get(dateKey) ?? [];
		const count = dayItems.length;
		if (count > 0) {
			totalEntries += count;
			activeDays += 1;
		}

		const singleHref = count === 1 ? dayItems[0]?.url : undefined;
		const cell: HeatmapCell = {
			dateKey,
			week,
			dayOfWeek,
			count,
			level: countToLevel(count),
			titles: dayItems.map((item) => item.title),
			...(singleHref ? { href: singleHref } : {}),
		};
		cells.push(cell);
	}

	return {
		cells,
		weeksCount,
		monthLabels,
		totalEntries,
		activeDays,
		startKey: utcToDateKey(startUtc),
		endKey,
	};
}
