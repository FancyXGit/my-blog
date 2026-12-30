const ZOOM_IMG_ATTR = "data-image-zoom-bound";
const MIN_SCALE = 1;
const MAX_SCALE = 4;
const CLICK_ZOOM_SCALE = 2.1;
const DRAG_THRESHOLD_PX = 5;
const SWIPE_THRESHOLD_PX = 56;

const CLOSE_ICON =
	'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
const PREV_ICON =
	'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>';
const NEXT_ICON =
	'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>';

interface LightboxSession {
	close: (restoreFocus?: boolean) => void;
}

let activeSession: LightboxSession | null = null;

function getCaptionText(img: HTMLImageElement): string {
	return (
		img.closest("figure")?.querySelector("figcaption")?.textContent?.trim() ||
		img.alt?.trim() ||
		""
	);
}

function getGalleryImages(sourceImg: HTMLImageElement): HTMLImageElement[] {
	const scope = sourceImg.closest(".prose") ?? document;
	const list = Array.from(scope.querySelectorAll<HTMLImageElement>("img")).filter((el) =>
		Boolean(el.currentSrc || el.src),
	);
	return list.length > 0 ? list : [sourceImg];
}

function openLightbox(triggerImg: HTMLImageElement) {
	const previouslyFocused =
		document.activeElement instanceof HTMLElement && document.activeElement !== document.body
			? document.activeElement
			: null;

	activeSession?.close(false);

	const gallery = getGalleryImages(triggerImg);
	let currentIndex = Math.max(0, gallery.indexOf(triggerImg));

	let scale = 1;
	let tx = 0;
	let ty = 0;
	let baseW = 0;
	let baseH = 0;
	let baseCx = window.innerWidth / 2;
	let baseCy = window.innerHeight / 2;
	let closed = false;

	// Pointer tracking (mouse drag, touch pan/swipe, two-finger pinch)
	const activePointers = new Map<number, { x: number; y: number }>();
	let dragPointerId: number | null = null;
	let dragStartX = 0;
	let dragStartY = 0;
	let dragOriginTx = 0;
	let dragOriginTy = 0;
	let didMove = false;
	let suppressNextClick = false;
	let pinchStartDist = 0;
	let pinchStartScale = 1;
	let pinchStartTx = 0;
	let pinchStartTy = 0;
	let pinchMidX = 0;
	let pinchMidY = 0;

	const overlay = document.createElement("div");
	overlay.className = "image-zoom-overlay";
	overlay.setAttribute("role", "dialog");
	overlay.setAttribute("aria-modal", "true");
	overlay.setAttribute("aria-label", "Image preview");

	// Top-left quiet HUD (counter when >1 image, zoom pill when zoomed)
	const hud = document.createElement("div");
	hud.className = "image-zoom-hud";

	const counterEl = document.createElement("span");
	counterEl.className = "image-zoom-counter";
	counterEl.hidden = gallery.length <= 1;
	hud.appendChild(counterEl);

	const zoomBadge = document.createElement("button");
	zoomBadge.type = "button";
	zoomBadge.className = "image-zoom-scale";
	zoomBadge.title = "Reset zoom (0)";
	zoomBadge.setAttribute("aria-label", "Reset zoom");
	zoomBadge.hidden = true;
	hud.appendChild(zoomBadge);

	overlay.appendChild(hud);

	// Top-right close button
	const closeBtn = document.createElement("button");
	closeBtn.type = "button";
	closeBtn.className = "image-zoom-close";
	closeBtn.setAttribute("aria-label", "Close image preview");
	closeBtn.title = "Close (Esc)";
	closeBtn.innerHTML = CLOSE_ICON;
	overlay.appendChild(closeBtn);

	// Prev / Next buttons (only when multiple images exist in the article)
	let prevBtn: HTMLButtonElement | null = null;
	let nextBtn: HTMLButtonElement | null = null;
	if (gallery.length > 1) {
		prevBtn = document.createElement("button");
		prevBtn.type = "button";
		prevBtn.className = "image-zoom-nav image-zoom-prev";
		prevBtn.setAttribute("aria-label", "Previous image");
		prevBtn.title = "Previous (←)";
		prevBtn.innerHTML = PREV_ICON;
		overlay.appendChild(prevBtn);

		nextBtn = document.createElement("button");
		nextBtn.type = "button";
		nextBtn.className = "image-zoom-nav image-zoom-next";
		nextBtn.setAttribute("aria-label", "Next image");
		nextBtn.title = "Next (→)";
		nextBtn.innerHTML = NEXT_ICON;
		overlay.appendChild(nextBtn);
	}

	// Centered stage so image resting coordinates never shift with caption height
	const stage = document.createElement("div");
	stage.className = "image-zoom-stage";

	const zoomed = document.createElement("img");
	zoomed.className = "image-zoom-img";
	zoomed.draggable = false;
	stage.appendChild(zoomed);
	overlay.appendChild(stage);

	const caption = document.createElement("p");
	caption.className = "image-zoom-caption";
	caption.hidden = true;
	overlay.appendChild(caption);

	const measureBase = () => {
		const prevTransition = zoomed.style.transition;
		const prevTransform = zoomed.style.transform;
		zoomed.style.transition = "none";
		zoomed.style.transform = "none";
		const rect = zoomed.getBoundingClientRect();
		baseW = rect.width;
		baseH = rect.height;
		baseCx = rect.left + rect.width / 2;
		baseCy = rect.top + rect.height / 2;
		zoomed.style.transform = prevTransform;
		zoomed.style.transition = prevTransition;
	};

	const clampPan = (nextTx: number, nextTy: number, nextScale: number) => {
		if (nextScale <= MIN_SCALE + 0.001) {
			return { x: 0, y: 0 };
		}
		const maxX = Math.max(0, (baseW * nextScale - window.innerWidth * 0.92) / 2);
		const maxY = Math.max(0, (baseH * nextScale - window.innerHeight * 0.92) / 2);
		return {
			x: Math.max(-maxX, Math.min(maxX, nextTx)),
			y: Math.max(-maxY, Math.min(maxY, nextTy)),
		};
	};

	const applyTransform = (animate = false) => {
		zoomed.classList.toggle("is-animating", animate);
		zoomed.style.transform =
			scale <= MIN_SCALE + 0.001 && tx === 0 && ty === 0
				? "translate3d(0px, 0px, 0px) scale(1)"
				: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0px) scale(${scale.toFixed(4)})`;

		const isZoomed = scale > MIN_SCALE + 0.01;
		overlay.dataset.zoomed = String(isZoomed);
		zoomBadge.hidden = !isZoomed;
		if (isZoomed) {
			zoomBadge.textContent = `${Math.round(scale * 100)}%`;
		}
	};

	const resetZoom = (animate = true) => {
		scale = 1;
		tx = 0;
		ty = 0;
		applyTransform(animate);
	};

	const zoomTo = (nextScale: number, anchorX: number, anchorY: number, animate = false) => {
		if (!baseW || !baseH) measureBase();
		const clampedScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, nextScale));
		if (clampedScale <= MIN_SCALE + 0.01) {
			resetZoom(animate);
			return;
		}
		const ratio = clampedScale / scale;
		const dx = anchorX - baseCx;
		const dy = anchorY - baseCy;
		const rawTx = dx - (dx - tx) * ratio;
		const rawTy = dy - (dy - ty) * ratio;
		const clamped = clampPan(rawTx, rawTy, clampedScale);
		scale = clampedScale;
		tx = clamped.x;
		ty = clamped.y;
		applyTransform(animate);
	};

	const finishSwitch = () => {
		if (closed) return;
		measureBase();
		applyTransform(false);
		zoomed.classList.remove("is-switching");
	};

	const showImage = (index: number, transition = false) => {
		const target = gallery[index];
		if (!target) return;
		currentIndex = index;

		scale = 1;
		tx = 0;
		ty = 0;
		applyTransform(false);

		const updateContent = () => {
			const nextSrc = target.currentSrc || target.src;
			zoomed.alt = target.alt || "";

			const text = getCaptionText(target);
			caption.textContent = text;
			caption.hidden = !text;

			if (gallery.length > 1) {
				counterEl.textContent = `${currentIndex + 1} / ${gallery.length}`;
				if (prevBtn) prevBtn.disabled = currentIndex === 0;
				if (nextBtn) nextBtn.disabled = currentIndex === gallery.length - 1;
			}

			zoomed.src = nextSrc;
			if (zoomed.complete && zoomed.naturalWidth > 0) {
				requestAnimationFrame(finishSwitch);
			}
		};

		if (transition) {
			zoomed.classList.add("is-switching");
			window.setTimeout(() => {
				if (!closed) updateContent();
			}, 90);
		} else {
			updateContent();
		}
	};

	const stepImage = (delta: number) => {
		const next = currentIndex + delta;
		if (next < 0 || next >= gallery.length) return;
		showImage(next, true);
	};

	// Event handlers
	const onWheel = (event: WheelEvent) => {
		event.preventDefault();
		const factor = Math.exp(-event.deltaY * 0.0022);
		zoomTo(scale * factor, event.clientX, event.clientY, false);
	};

	const onPointerDown = (event: PointerEvent) => {
		if (event.button !== 0 && event.pointerType === "mouse") return;
		event.preventDefault();
		zoomed.setPointerCapture(event.pointerId);
		activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

		if (activePointers.size === 1) {
			dragPointerId = event.pointerId;
			dragStartX = event.clientX;
			dragStartY = event.clientY;
			dragOriginTx = tx;
			dragOriginTy = ty;
			didMove = false;
			suppressNextClick = false;
			if (scale > MIN_SCALE + 0.01) {
				overlay.dataset.dragging = "true";
			}
		} else if (activePointers.size === 2) {
			if (!baseW || !baseH) measureBase();
			const [p0, p1] = Array.from(activePointers.values());
			if (!p0 || !p1) return;
			pinchStartDist = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
			pinchStartScale = scale;
			pinchStartTx = tx;
			pinchStartTy = ty;
			pinchMidX = (p0.x + p1.x) / 2;
			pinchMidY = (p0.y + p1.y) / 2;
			didMove = true;
			suppressNextClick = true;
			delete overlay.dataset.dragging;
		}
	};

	const onPointerMove = (event: PointerEvent) => {
		if (!activePointers.has(event.pointerId)) return;
		activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

		if (activePointers.size === 2) {
			const [p0, p1] = Array.from(activePointers.values());
			if (!p0 || !p1) return;
			const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
			const midX = (p0.x + p1.x) / 2;
			const midY = (p0.y + p1.y) / 2;
			const nextScale = Math.max(
				MIN_SCALE,
				Math.min(MAX_SCALE, pinchStartScale * (dist / pinchStartDist)),
			);
			const ratio = nextScale / pinchStartScale;
			const dx = pinchMidX - baseCx;
			const dy = pinchMidY - baseCy;
			const rawTx = dx - (dx - pinchStartTx) * ratio + (midX - pinchMidX);
			const rawTy = dy - (dy - pinchStartTy) * ratio + (midY - pinchMidY);
			const clamped = clampPan(rawTx, rawTy, nextScale);
			scale = nextScale;
			tx = clamped.x;
			ty = clamped.y;
			applyTransform(false);
			return;
		}

		if (dragPointerId !== event.pointerId) return;
		const moveX = event.clientX - dragStartX;
		const moveY = event.clientY - dragStartY;
		if (!didMove && Math.hypot(moveX, moveY) >= DRAG_THRESHOLD_PX) {
			didMove = true;
		}

		if (scale > MIN_SCALE + 0.01 && didMove) {
			const clamped = clampPan(dragOriginTx + moveX, dragOriginTy + moveY, scale);
			tx = clamped.x;
			ty = clamped.y;
			applyTransform(false);
		}
	};

	const onPointerUp = (event: PointerEvent) => {
		const wasDraggingSingle = activePointers.size === 1 && dragPointerId === event.pointerId;
		const moveX = event.clientX - dragStartX;
		const moveY = event.clientY - dragStartY;

		activePointers.delete(event.pointerId);
		if (zoomed.hasPointerCapture(event.pointerId)) {
			zoomed.releasePointerCapture(event.pointerId);
		}
		delete overlay.dataset.dragging;

		if (wasDraggingSingle) {
			dragPointerId = null;

			// Touch horizontal swipe to switch images when at 1x
			if (
				event.pointerType !== "mouse" &&
				scale <= MIN_SCALE + 0.01 &&
				gallery.length > 1 &&
				Math.abs(moveX) > SWIPE_THRESHOLD_PX &&
				Math.abs(moveX) > Math.abs(moveY) * 1.4
			) {
				suppressNextClick = true;
				stepImage(moveX < 0 ? 1 : -1);
				return;
			}

			if (didMove) {
				suppressNextClick = true;
			}
		} else if (activePointers.size === 1) {
			// Transition cleanly from 2-finger pinch back to 1-finger pan
			const remaining = Array.from(activePointers.entries())[0];
			if (!remaining) return;
			const [remainingId, pos] = remaining;
			dragPointerId = remainingId;
			dragStartX = pos.x;
			dragStartY = pos.y;
			dragOriginTx = tx;
			dragOriginTy = ty;
		} else {
			dragPointerId = null;
		}
	};

	const onImageClick = (event: MouseEvent) => {
		event.stopPropagation();
		if (suppressNextClick) {
			suppressNextClick = false;
			return;
		}
		if (scale > MIN_SCALE + 0.01) {
			resetZoom(true);
		} else {
			zoomTo(CLICK_ZOOM_SCALE, event.clientX, event.clientY, true);
		}
	};

	const onOverlayClick = (event: MouseEvent) => {
		if (event.target === overlay || event.target === stage) {
			close(true);
		}
	};

	const onResize = () => {
		measureBase();
		const clamped = clampPan(tx, ty, scale);
		tx = clamped.x;
		ty = clamped.y;
		applyTransform(false);
	};

	const getFocusableControls = (): HTMLButtonElement[] =>
		[closeBtn, zoomBadge, prevBtn, nextBtn].filter(
			(btn): btn is HTMLButtonElement => Boolean(btn && !btn.hidden && !btn.disabled),
		);

	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key === "Escape") {
			event.preventDefault();
			close(true);
		} else if (event.key === "ArrowLeft") {
			event.preventDefault();
			stepImage(-1);
		} else if (event.key === "ArrowRight") {
			event.preventDefault();
			stepImage(1);
		} else if (event.key === "+" || event.key === "=") {
			event.preventDefault();
			zoomTo(scale * 1.35, baseCx, baseCy, true);
		} else if (event.key === "-") {
			event.preventDefault();
			zoomTo(scale / 1.35, baseCx, baseCy, true);
		} else if (event.key === "0") {
			event.preventDefault();
			resetZoom(true);
		} else if (event.key === "Tab") {
			const controls = getFocusableControls();
			if (controls.length === 0) return;
			event.preventDefault();
			const idx = controls.indexOf(document.activeElement as HTMLButtonElement);
			const nextIdx =
				idx === -1
					? 0
					: (idx + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
			controls[nextIdx]?.focus();
		}
	};

	const prevBodyOverflow = document.body.style.overflow;

	const close = (restoreFocus = true) => {
		if (closed) return;
		closed = true;
		activeSession = null;

		overlay.classList.remove("is-open");
		document.body.style.overflow = prevBodyOverflow;

		document.removeEventListener("keydown", onKeyDown);
		window.removeEventListener("resize", onResize);

		window.setTimeout(() => overlay.remove(), 180);

		if (restoreFocus && previouslyFocused?.isConnected) {
			previouslyFocused.focus({ preventScroll: true });
		}
	};

	closeBtn.addEventListener("click", () => close(true));
	zoomBadge.addEventListener("click", () => resetZoom(true));
	prevBtn?.addEventListener("click", () => stepImage(-1));
	nextBtn?.addEventListener("click", () => stepImage(1));
	overlay.addEventListener("click", onOverlayClick);
	overlay.addEventListener("wheel", onWheel, { passive: false });
	zoomed.addEventListener("click", onImageClick);
	zoomed.addEventListener("pointerdown", onPointerDown);
	zoomed.addEventListener("pointermove", onPointerMove);
	zoomed.addEventListener("pointerup", onPointerUp);
	zoomed.addEventListener("pointercancel", onPointerUp);
	zoomed.addEventListener("load", finishSwitch);
	zoomed.addEventListener("error", finishSwitch);
	document.addEventListener("keydown", onKeyDown);
	window.addEventListener("resize", onResize, { passive: true });

	document.body.appendChild(overlay);
	document.body.style.overflow = "hidden";

	showImage(currentIndex, false);
	requestAnimationFrame(() => overlay.classList.add("is-open"));
	closeBtn.focus({ preventScroll: true });

	activeSession = { close };
}

export function bindImageLightbox(images?: NodeListOf<HTMLImageElement> | HTMLImageElement[]) {
	const list = images ?? document.querySelectorAll<HTMLImageElement>(".prose img");
	for (const img of list) {
		if (img.hasAttribute(ZOOM_IMG_ATTR)) continue;
		img.setAttribute(ZOOM_IMG_ATTR, "true");
		img.tabIndex = 0;
		img.setAttribute("role", "button");
		img.setAttribute("aria-haspopup", "dialog");
		const altText = (img.alt || "").trim();
		img.setAttribute("aria-label", altText ? `Zoom image: ${altText}` : "Zoom image");
		img.addEventListener("click", (event) => {
			event.preventDefault();
			openLightbox(img);
		});
		img.addEventListener("keydown", (event) => {
			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				openLightbox(img);
			}
		});
	}
}
