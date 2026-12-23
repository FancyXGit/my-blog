const DRAWER_ANIMATION_MS = 300;
const SHOW_SCROLL_BTN_AFTER = 240;

interface DrawerOptions {
	panelId: string;
	backdropId: string;
	triggerIds: string[];
	closeId: string;
	desktopMinWidth: number;
	offscreenClass: string;
	openEventName: string;
	closeOnEvents: string[];
	closeOnLinkClick?: boolean;
}

function setupResponsiveDrawer(options: DrawerOptions) {
	const panel = document.getElementById(options.panelId);
	if (!panel) return;

	const backdrop = document.getElementById(options.backdropId);
	const closeBtn = document.getElementById(options.closeId);
	const triggers = options.triggerIds
		.map((id) => document.getElementById(id))
		.filter((el): el is HTMLElement => el !== null);
	const desktopQuery = window.matchMedia(`(min-width: ${options.desktopMinWidth}px)`);

	let isOpen = false;
	let hideTimer: number | undefined;

	const setExpanded = (expanded: boolean) => {
		for (const trigger of triggers) {
			trigger.setAttribute("aria-expanded", String(expanded));
		}
	};

	const resetImmediate = () => {
		window.clearTimeout(hideTimer);
		isOpen = false;
		setExpanded(false);
		panel.classList.remove("block", "translate-x-0", "opacity-100");
		panel.classList.add("hidden", options.offscreenClass, "opacity-0");
		backdrop?.classList.remove("opacity-100");
		backdrop?.classList.add("hidden", "opacity-0");
		document.body.classList.remove("overflow-hidden");
	};

	const close = () => {
		if (!isOpen) return;
		window.clearTimeout(hideTimer);
		isOpen = false;
		setExpanded(false);

		panel.classList.remove("translate-x-0", "opacity-100");
		panel.classList.add(options.offscreenClass, "opacity-0");
		backdrop?.classList.remove("opacity-100");
		backdrop?.classList.add("opacity-0");
		document.body.classList.remove("overflow-hidden");

		hideTimer = window.setTimeout(() => {
			if (isOpen) return;
			panel.classList.remove("block");
			panel.classList.add("hidden");
			backdrop?.classList.add("hidden");
		}, DRAWER_ANIMATION_MS);
	};

	const open = () => {
		if (desktopQuery.matches || isOpen) return;
		window.clearTimeout(hideTimer);
		isOpen = true;
		setExpanded(true);

		document.dispatchEvent(new CustomEvent(options.openEventName));
		document.body.classList.add("overflow-hidden");

		backdrop?.classList.remove("hidden");
		panel.classList.remove("hidden");
		panel.classList.add("block", options.offscreenClass, "opacity-0");

		requestAnimationFrame(() => {
			if (!isOpen) return;
			panel.classList.remove(options.offscreenClass, "opacity-0");
			panel.classList.add("translate-x-0", "opacity-100");
			backdrop?.classList.remove("opacity-0");
			backdrop?.classList.add("opacity-100");
		});
	};

	const toggle = () => {
		if (isOpen) {
			close();
		} else {
			open();
		}
	};

	for (const trigger of triggers) {
		trigger.addEventListener("click", toggle);
	}
	closeBtn?.addEventListener("click", close);
	backdrop?.addEventListener("click", close);

	if (options.closeOnLinkClick) {
		for (const link of panel.querySelectorAll('a[href^="#"]')) {
			link.addEventListener("click", () => {
				if (!desktopQuery.matches) close();
			});
		}
	}

	for (const eventName of options.closeOnEvents) {
		document.addEventListener(eventName, close);
	}

	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape" && isOpen) close();
	});

	desktopQuery.addEventListener("change", (event) => {
		if (event.matches && isOpen) resetImmediate();
	});
}

function setupScrollButtons() {
	const scrollBtn = document.getElementById("to-top-button") as HTMLButtonElement | null;
	if (!scrollBtn) return;

	const likeBtn = document.getElementById("like-button") as HTMLButtonElement | null;

	const updateScrollButtons = () => {
		const show = String(window.scrollY > SHOW_SCROLL_BTN_AFTER);
		scrollBtn.dataset.show = show;
		if (likeBtn) {
			likeBtn.dataset.show = show;
		}
	};

	scrollBtn.addEventListener("click", () => {
		const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
			? "auto"
			: "smooth";
		document.documentElement.scrollTo({ behavior, top: 0 });
	});

	updateScrollButtons();
	window.addEventListener("scroll", updateScrollButtons, { passive: true });
}

export function initReadingPanels() {
	setupResponsiveDrawer({
		panelId: "series-panel",
		backdropId: "series-backdrop",
		triggerIds: ["toggle-panel", "toggle-panel-mobile"],
		closeId: "close-panel",
		desktopMinWidth: 1280,
		offscreenClass: "-translate-x-full",
		openEventName: "series-panel-open",
		closeOnEvents: ["mobile-drawer-open", "toc-panel-open"],
	});

	setupResponsiveDrawer({
		panelId: "toc-panel",
		backdropId: "toc-backdrop",
		triggerIds: ["toggle-toc", "toggle-toc-mobile"],
		closeId: "close-toc",
		desktopMinWidth: 1024,
		offscreenClass: "translate-x-full",
		openEventName: "toc-panel-open",
		closeOnEvents: ["mobile-drawer-open", "series-panel-open"],
		closeOnLinkClick: true,
	});

	setupScrollButtons();
}
