import { getCollection } from "astro:content";
import { canonicalOrigin, siteConfig } from "@/site.config";
import { collectionDateSort } from "@/utils/date";
import rss from "@astrojs/rss";

export const GET = async () => {
	const notes = (await getCollection("note")).sort(collectionDateSort);

	return rss({
		title: siteConfig.title,
		description: siteConfig.description,
		site: canonicalOrigin,
		customData: "<copyright>© FancyXGit · CC BY-NC-SA 4.0</copyright>",
		items: notes.map((note) => ({
			title: note.data.title,
			...(note.data.description ? { description: note.data.description } : {}),
			pubDate: note.data.publishDate,
			link: `notes/${note.id}/`,
		})),
	});
};
