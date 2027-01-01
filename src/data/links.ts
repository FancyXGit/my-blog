export interface FriendLink {
	name: string;
	description: string;
	url: string;
	avatar?: string;
}

export const friendLinks: FriendLink[] = [
	{
		name: "FancyFlow",
		description: "Drifting in the ocean all alone",
		url: "https://fancyflow.cn",
		avatar: "/cat.png",
	},
	{
		name: "Arthals' ink",
		description: "所见高山远木，阔云流风；所幸岁月盈余，了无拘束",
		url: "https://arthals.ink/",
		avatar: "https://cdn.arthals.ink/Arthals.png",
	},
	{
		name: "Nian's Blog",
		description: "一念起，万水千山",
		url: "https://alannian.top",
		avatar: "https://alannian.top/assets/avatar.jpg",
	},
	{
		name: "SmallKunKun",
		description: "Dream it. Chase it. Code it.",
		url: "https://kunkun.eu.org/",
		avatar:
			"https://kunkun.eu.org/images/asset/themes/fuwari/avatar.png?quality=80&width=400&v=1791180447",
	},
	{
		name: "Last Blog",
		description: "void of myself",
		url: "https://blog.imlast.top",
		avatar: "https://s2.loli.net/2024/01/08/aUYMZQjVfqLJTnr.jpg",
	},
	{
		name: "echeverra",
		description: "let's go, together!",
		url: "https://echeverra.cn",
		avatar: "https://echeverra.cn/favicon.jpg",
	},
];
