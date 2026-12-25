import { getAllPosts } from "@/data/post";
import { canonicalOrigin, siteConfig } from "@/site.config";
import { collectionDateSort } from "@/utils/date";
import rss from "@astrojs/rss";

export const GET = async () => {
	const posts = (await getAllPosts()).sort(collectionDateSort);

	return rss({
		title: siteConfig.title,
		description: siteConfig.description,
		site: canonicalOrigin,
		customData: "<copyright>© FancyXGit · CC BY-NC-SA 4.0</copyright>",
		items: posts.map((post) => ({
			title: post.data.title,
			description: post.data.description,
			pubDate: post.data.publishDate,
			link: `posts/${post.id}/`,
			...(post.data.tags.length > 0 ? { categories: post.data.tags } : {}),
		})),
	});
};
