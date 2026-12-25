import type { Root } from "mdast";
import type { Plugin } from "unified";
import { EXIT, visit } from "unist-util-visit";

/**
 * Flags pages containing remark-math nodes (`math` / `inlineMath`) on
 * `data.astro.frontmatter.hasMath` so layouts only load KaTeX CSS on demand.
 */
export const remarkHasMath: Plugin<[], Root> = () => (tree, file) => {
	let hasMath = false;

	visit(tree, (node) => {
		if (node.type === "math" || node.type === "inlineMath") {
			hasMath = true;
			return EXIT;
		}
		return undefined;
	});

	file.data.astro ??= {};
	const astroData = file.data.astro as { frontmatter?: Record<string, unknown> };
	astroData.frontmatter ??= {};
	astroData.frontmatter.hasMath = hasMath;
};
