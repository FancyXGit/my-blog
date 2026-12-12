import type { Element, Parent, Root } from "hast";
import type { Plugin } from "unified";

/** Block-level containers whose direct children may hold standalone images. */
const BLOCK_CONTAINERS = new Set([
	"aside",
	"blockquote",
	"dd",
	"details",
	"div",
	"dl",
	"li",
	"ol",
	"section",
	"summary",
	"table",
	"tbody",
	"td",
	"tfoot",
	"th",
	"thead",
	"tr",
	"ul",
]);

/** Returns the trimmed `alt` text of an image, or null when it is missing/blank. */
function captionOf(node: Element): string | null {
	if (node.tagName !== "img") return null;
	const alt = node.properties.alt;
	if (typeof alt !== "string") return null;
	const trimmed = alt.trim();
	return trimmed.length > 0 ? trimmed : null;
}

/** Returns the image inside a link that contains nothing but that image. */
function onlyImageLink(node: Element): Element | null {
	if (node.tagName !== "a") return null;
	let image: Element | null = null;
	for (const child of node.children) {
		if (child.type === "text" && child.value.trim() === "") continue;
		if (child.type === "element" && child.tagName === "img" && !image) {
			image = child;
			continue;
		}
		return null;
	}
	return image;
}

function makeFigure(media: Element, caption: string): Element {
	return {
		type: "element",
		tagName: "figure",
		properties: { className: ["body-figure"] },
		children: [
			media,
			{
				type: "element",
				tagName: "figcaption",
				// The caption repeats the image's `alt`; hide it from screen readers
				// so the description is not announced twice.
				properties: { "aria-hidden": "true" },
				children: [{ type: "text", value: caption }],
			},
		],
	};
}

function transform(parent: Parent) {
	const next: Parent["children"] = [];
	for (const child of parent.children) {
		if (child.type !== "element") {
			next.push(child);
			continue;
		}

		const caption = captionOf(child);
		if (caption) {
			next.push(makeFigure(child, caption));
			continue;
		}

		const linkedImage = onlyImageLink(child);
		const linkedCaption = linkedImage && captionOf(linkedImage);
		if (linkedCaption) {
			next.push(makeFigure(child, linkedCaption));
			continue;
		}

		if (BLOCK_CONTAINERS.has(child.tagName)) transform(child);
		next.push(child);
	}
	parent.children = next;
}

/**
 * Wraps standalone body images into `<figure>` + `<figcaption>` using their
 * `alt` text. Inline images (inside a paragraph with other content) are left
 * untouched, as are existing figures such as rehype-pretty-code blocks.
 */
export const rehypeImageCaption: Plugin<[], Root> = () => (tree) => {
	transform(tree);
};
