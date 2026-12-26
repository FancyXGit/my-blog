import type { CollectionEntry } from "astro:content";
import { siteConfig } from "@/site.config";

export function getFormattedDate(
	date: Date | undefined,
	options?: Intl.DateTimeFormatOptions,
): string {
	if (date === undefined) {
		return "Invalid Date";
	}

	return new Intl.DateTimeFormat(siteConfig.date.locale, {
		...(siteConfig.date.options as Intl.DateTimeFormatOptions),
		...options,
	}).format(date);
}

export function collectionDateSort(
	a: CollectionEntry<"post" | "note">,
	b: CollectionEntry<"post" | "note">,
) {
	const dateDiff = b.data.publishDate.getTime() - a.data.publishDate.getTime();
	if (dateDiff !== 0) return dateDiff;

	const orderA = "orderInSeries" in a.data ? a.data.orderInSeries : undefined;
	const orderB = "orderInSeries" in b.data ? b.data.orderInSeries : undefined;
	if (orderA !== orderB) {
		if (orderA === undefined) return 1;
		if (orderB === undefined) return -1;
		return orderB - orderA;
	}

	return a.id.localeCompare(b.id);
}
