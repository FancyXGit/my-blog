import type { Element, Root } from "hast";
import type { Plugin } from "unified";
import { SKIP, visit } from "unist-util-visit";

const hasClass = (node: Element, name: string) => {
	const value = node.properties?.className;
	if (Array.isArray(value)) return value.includes(name);
	if (typeof value === "string") return value.split(/\s+/).includes(name);
	return false;
};

/** Wraps inline KaTeX formulas outside tables so wide formulas can scroll on mobile. */
export const rehypeMathWrapper: Plugin<[], Root> = () => (tree) => {
	visit(tree, "element", (node: Element, index, parent) => {
		// Tables already scroll as a whole via rehypeTableWrapper.
		if (node.tagName === "table" || hasClass(node, "katex-display")) return SKIP;
		if (!hasClass(node, "katex") || !parent || index === undefined) return;
		const wrapper: Element = {
			type: "element",
			tagName: "span",
			properties: { className: ["math-inline-scroll"] },
			children: [node],
		};
		parent.children[index] = wrapper;
		return SKIP;
	});
};
