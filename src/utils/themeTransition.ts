let transitionSeq = 0;
let activeNamedEl: HTMLElement | null = null;

interface RippleTransitionOptions {
	originEl: HTMLElement;
	transitionName?: string;
}

export function runThemeRippleTransition(
	update: () => void,
	{ originEl, transitionName }: RippleTransitionOptions,
) {
	const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	const isMobileOrCoarse =
		window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;
	const startViewTransition = document.startViewTransition?.bind(document);

	if (!startViewTransition || prefersReducedMotion || isMobileOrCoarse) {
		update();
		return;
	}

	const rect = originEl.getBoundingClientRect();
	const x = rect.left + rect.width / 2;
	const y = rect.top + rect.height / 2;
	const endRadius = Math.hypot(
		Math.max(x, window.innerWidth - x),
		Math.max(y, window.innerHeight - y),
	);

	const root = document.documentElement;
	const seq = ++transitionSeq;

	if (activeNamedEl && activeNamedEl !== originEl) {
		activeNamedEl.style.viewTransitionName = "";
		activeNamedEl = null;
	}

	root.dataset.themeTransition = "true";
	if (transitionName) {
		originEl.style.viewTransitionName = transitionName;
		activeNamedEl = originEl;
	}

	const transition = startViewTransition(() => {
		update();
	});

	transition.ready
		.then(() => {
			root.animate(
				{
					clipPath: [
						`circle(0px at ${x}px ${y}px)`,
						`circle(${endRadius}px at ${x}px ${y}px)`,
					],
				},
				{
					duration: 500,
					easing: "cubic-bezier(0.22, 1, 0.36, 1)",
					fill: "both",
					pseudoElement: "::view-transition-new(root)",
				},
			);
		})
		.catch(() => {
			// Ignored when a rapid click supersedes the active transition.
		});

	transition.finished
		.catch(() => {
			// Ignored when aborted by a newer transition.
		})
		.finally(() => {
			if (seq === transitionSeq) {
				if (activeNamedEl) {
					activeNamedEl.style.viewTransitionName = "";
					activeNamedEl = null;
				}
				delete root.dataset.themeTransition;

				// Nudge iOS Safari to re-sample the top status bar after the view transition ends.
				requestAnimationFrame(() => {
					const meta = document.querySelector("meta[name='theme-color']");
					if (!meta) return;
					const freshMeta = meta.cloneNode(true);
					meta.replaceWith(freshMeta);
				});
			}
		});
}
