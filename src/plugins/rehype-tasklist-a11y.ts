import type { Element, ElementContent, Root } from "hast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

function extractText(nodes: ElementContent[]): string {
	let text = "";
	for (const node of nodes) {
		if (node.type === "text") {
			text += node.value;
		} else if (node.type === "element" && node.tagName !== "input") {
			text += extractText(node.children);
		}
	}
	return text.replace(/\s+/g, " ").trim();
}

/**
 * Adds an accessible `aria-label` to GFM task-list checkboxes so disabled
 * markdown task items satisfy WCAG label checks without altering layout.
 */
export const rehypeTasklistA11y: Plugin<[], Root> = () => (tree) => {
	visit(tree, "element", (node: Element, _index, parent) => {
		if (node.tagName !== "input") return;
		if (node.properties?.type !== "checkbox") return;
		if (node.properties["aria-label"] || node.properties.ariaLabel) return;

		const labelText =
			parent && parent.type === "element" ? extractText(parent.children) : "";
		const checked = Boolean(node.properties.checked);
		node.properties["aria-label"] =
			labelText || (checked ? "Completed task" : "Incomplete task");
	});
};
