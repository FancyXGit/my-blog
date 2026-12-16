import type { Element, Root } from "hast";
import type { Plugin } from "unified";
import { SKIP, visit } from "unist-util-visit";

/** Wraps markdown tables in a scroll container so wide tables aren't clipped on narrow screens. */
export const rehypeTableWrapper: Plugin<[], Root> = () => (tree) => {
	visit(tree, "element", (node: Element, index, parent) => {
		if (node.tagName !== "table" || !parent || index === undefined) return;
		const wrapper: Element = {
			type: "element",
			tagName: "div",
			properties: { className: ["table-scroll"] },
			children: [node],
		};
		parent.children[index] = wrapper;
		return SKIP;
	});
};
