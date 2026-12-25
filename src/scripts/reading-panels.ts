const DRAWER_ANIMATION_MS = 300;
const SHOW_SCROLL_BTN_AFTER = 240;

interface PanelOptions {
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

function setupReadingPanel(options: PanelOptions) {
	const panel = document.getElementById(options.panelId);
	if (!panel) return;

	const backdrop = document.getElementById(options.backdropId);
	const closeBtn = document.getElementById(options.closeId);
	const triggers = options.triggerIds
		.map((id) => document.getElementById(id))
		.filter((el): el is HTMLElement => el !== null);
	const desktopQuery = window.matchMedia(`(min-width: ${options.desktopMinWidth}px)`);

	let isDrawerOpen = false;
	let isDesktopCollapsed = false;
	let hideTimer: number | undefined;

	const setExpanded = (expanded: boolean) => {
		for (const trigger of triggers) {
			trigger.setAttribute("aria-expanded", String(expanded));
		}
	};

	const applyDesktopState = () => {
		panel.dataset.collapsed = String(isDesktopCollapsed);
		setExpanded(!isDesktopCollapsed);
	};

	const resetDrawerImmediate = () => {
		window.clearTimeout(hideTimer);
		isDrawerOpen = false;
		panel.classList.remove("block", "translate-x-0", "opacity-100");
		panel.classList.add("hidden", options.offscreenClass, "opacity-0");
		backdrop?.classList.remove("opacity-100");
		backdrop?.classList.add("hidden", "opacity-0");
		document.body.classList.remove("overflow-hidden");
	};

	const closeDrawer = () => {
		if (!isDrawerOpen) return;
		window.clearTimeout(hideTimer);
		isDrawerOpen = false;
		setExpanded(false);

		panel.classList.remove("translate-x-0", "opacity-100");
		panel.classList.add(options.offscreenClass, "opacity-0");
		backdrop?.classList.remove("opacity-100");
		backdrop?.classList.add("opacity-0");
		document.body.classList.remove("overflow-hidden");

		hideTimer = window.setTimeout(() => {
			if (isDrawerOpen) return;
			panel.classList.remove("block");
			panel.classList.add("hidden");
			backdrop?.classList.add("hidden");
		}, DRAWER_ANIMATION_MS);
	};

	const openDrawer = () => {
		if (desktopQuery.matches || isDrawerOpen) return;
		window.clearTimeout(hideTimer);
		isDrawerOpen = true;
		setExpanded(true);

		document.dispatchEvent(new CustomEvent(options.openEventName));
		document.body.classList.add("overflow-hidden");

		backdrop?.classList.remove("hidden");
		panel.classList.remove("hidden");
		panel.classList.add("block", options.offscreenClass, "opacity-0");

		requestAnimationFrame(() => {
			if (!isDrawerOpen) return;
			panel.classList.remove(options.offscreenClass, "opacity-0");
			panel.classList.add("translate-x-0", "opacity-100");
			backdrop?.classList.remove("opacity-0");
			backdrop?.classList.add("opacity-100");
		});
	};

	const toggle = () => {
		if (desktopQuery.matches) {
			isDesktopCollapsed = !isDesktopCollapsed;
			applyDesktopState();
			return;
		}
		if (isDrawerOpen) {
			closeDrawer();
		} else {
			openDrawer();
		}
	};

	for (const trigger of triggers) {
		trigger.addEventListener("click", toggle);
	}
	closeBtn?.addEventListener("click", () => {
		if (desktopQuery.matches) {
			isDesktopCollapsed = true;
			applyDesktopState();
		} else {
			closeDrawer();
		}
	});
	backdrop?.addEventListener("click", closeDrawer);

	if (options.closeOnLinkClick) {
		for (const link of panel.querySelectorAll('a[href^="#"]')) {
			link.addEventListener("click", () => {
				if (!desktopQuery.matches) closeDrawer();
			});
		}
	}

	for (const eventName of options.closeOnEvents) {
		document.addEventListener(eventName, closeDrawer);
	}

	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape" && isDrawerOpen) closeDrawer();
	});

	desktopQuery.addEventListener("change", (event) => {
		if (event.matches) {
			if (isDrawerOpen) resetDrawerImmediate();
			applyDesktopState();
		} else {
			delete panel.dataset.collapsed;
			setExpanded(isDrawerOpen);
		}
	});

	// Initialize button state on load
	if (desktopQuery.matches) {
		applyDesktopState();
	} else {
		setExpanded(false);
	}
}

function setupScrollButtons() {
	const scrollBtns = Array.from(
		document.querySelectorAll<HTMLButtonElement>("[data-to-top], #to-top-button"),
	);
	if (scrollBtns.length === 0) return;

	const likeBtn = document.getElementById("like-button") as HTMLButtonElement | null;
	const progressRings = Array.from(
		document.querySelectorAll<SVGGeometryElement>("[data-progress-ring]"),
	);

	const updateScrollButtons = () => {
		const scrollY = window.scrollY;
		const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
		const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
		const percent = Math.round(progress * 100);
		const dashOffset = (100 - progress * 100).toFixed(2);
		const show = String(scrollY > SHOW_SCROLL_BTN_AFTER);

		for (const btn of scrollBtns) {
			btn.dataset.show = show;
			btn.title = `回到顶部 · ${percent}%`;
		}
		for (const ring of progressRings) {
			ring.style.strokeDashoffset = dashOffset;
			ring.style.opacity = progress > 0.005 ? "1" : "0";
		}
		if (likeBtn) {
			likeBtn.dataset.show = show;
		}
	};

	let rafId = 0;
	const scheduleUpdate = () => {
		if (rafId) return;
		rafId = requestAnimationFrame(() => {
			rafId = 0;
			updateScrollButtons();
		});
	};

	const scrollToTop = () => {
		const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
			? "auto"
			: "smooth";
		document.documentElement.scrollTo({ behavior, top: 0 });
	};

	for (const btn of scrollBtns) {
		btn.addEventListener("click", scrollToTop);
	}

	updateScrollButtons();
	window.addEventListener("scroll", scheduleUpdate, { passive: true });
	window.addEventListener("resize", scheduleUpdate, { passive: true });
}

function setupStickyTitle() {
	const sentinel = document.getElementById("sticky-title-sentinel");
	const titleBar = document.getElementById("sticky-title-bar");
	if (!sentinel || !titleBar || typeof IntersectionObserver === "undefined") return;

	const observer = new IntersectionObserver(
		(entries) => {
			const entry = entries[0];
			if (!entry) return;
			const stuck = !entry.isIntersecting && entry.boundingClientRect.top < 32;
			titleBar.dataset.stuck = String(stuck);
		},
		{ rootMargin: "-32px 0px 0px 0px", threshold: 0 },
	);

	observer.observe(sentinel);
}

export function initReadingPanels() {
	setupReadingPanel({
		panelId: "series-panel",
		backdropId: "series-backdrop",
		triggerIds: ["toggle-panel", "toggle-panel-mobile"],
		closeId: "close-panel",
		desktopMinWidth: 1280,
		offscreenClass: "-translate-x-full",
		openEventName: "series-panel-open",
		closeOnEvents: ["mobile-drawer-open", "toc-panel-open", "links-menu-open"],
	});

	setupReadingPanel({
		panelId: "toc-panel",
		backdropId: "toc-backdrop",
		triggerIds: ["toggle-toc", "toggle-toc-mobile"],
		closeId: "close-toc",
		desktopMinWidth: 1024,
		offscreenClass: "translate-x-full",
		openEventName: "toc-panel-open",
		closeOnEvents: ["mobile-drawer-open", "series-panel-open", "links-menu-open"],
		closeOnLinkClick: true,
	});

	setupScrollButtons();
	setupStickyTitle();
}
