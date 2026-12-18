import { importPromoHistory, markPromoShown, promosSuppressed, rememberPromoClick, shownPromos } from './promo-history.js';
import { isLocalAnchor, selectPromo } from './promo-rules.js';

const mounted = new WeakSet();

export function initPromoPopup(root = document, aethos = window.aethos) {
	const params = new URLSearchParams(location.search);
	const requestedId = params.get('popup-id')?.trim();
	importPromoHistory();
	if (!requestedId && (params.get('popups')?.trim().toLowerCase() === 'suppressed' || promosSuppressed())) return;

	const holder = root.querySelector('.promopop-holder');
	if (!holder || mounted.has(holder)) return;
	const bg = holder.querySelector('.promopop-holder_bg');
	if (!bg) return;
	mounted.add(holder);

	// Leave page readiness independent of the intro, promotion fetch and images.
	showWhenReady().catch(error => aethos.log('[PromoPop] startup failed', error));

	async function showWhenReady() {
		await waitForIntro(aethos);
		const id = selectPromo(root, aethos.settings, requestedId, shownPromos());
		if (!id) return;
		const popup = await fetchPopupHTML(id);
		if (!popup) return;
		makePopupLinksExternal(popup);
		await imagesLoaded(popup);
		setTimeout(() => {
			const enquiry = aethos.proposalModal;
			if (!holder.isConnected || enquiry?.open || enquiry?.pending || enquiry?.requested) return;
			openPopup(popup, id);
		}, 2500);
	}

	function openPopup(popupEl, id) {
		const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
		let closing = false;
		aethos.helpers.closePromoForProposal = closePopup;
		holder.appendChild(popupEl);

		popupEl.addEventListener(
			"click",
			(e) => {
				const actionEl = e.target.closest(
					"a[href], .button[href], .button_link[href], [data-promopop-cta][href], [data-promopop-anchor-href]",
				);
				const btn = e.target.closest(".button");
				if (closing || (!actionEl && !btn) || e.target.closest('.promopop_close')) return;
				rememberPromoClick(id);

				// Extract href from the clicked CTA, falling back to the inner button link.
				const linkEl =
					actionEl &&
					actionEl.matches(
						"a[href], .button_link[href], [data-promopop-cta][href], [data-promopop-anchor-href]",
					)
						? actionEl
						: btn?.querySelector(".button_link");
				const href = linkEl
					? linkEl.getAttribute("data-promopop-anchor-href") || linkEl.getAttribute("href")
					: actionEl?.getAttribute("href") || null;
				const anchorTarget = getLocalAnchorTarget(href);

				// Extract text from .button-text-sm inside the button
				const textEl = btn?.querySelector(".button-text-sm");
				const label = textEl
					? textEl.textContent.trim()
					: (actionEl?.textContent || "").trim() || null;

				// Push event to GTM
				trackPopup("promopop_cta_click", {
					popup_id: id,
					cta_href: href,
					cta_label: label,
				});

				aethos.log(`[PromoPop] CTA clicked: ${label} (${href})`, "info");

				if (anchorTarget) {
					e.preventDefault();
					const hash = anchorTarget.id
						? `#${encodeURIComponent(anchorTarget.id)}`
						: linkEl?.hash || href || "";

					closePopup({
						onClosed: () => {
							history.pushState(
								null,
								"",
								`${window.location.pathname}${window.location.search}${hash}`,
							);
							const performScroll = () => scrollToAnchorTarget(anchorTarget);
							requestAnimationFrame(() => {
								requestAnimationFrame(() => {
									setTimeout(performScroll, 300);
								});
							});
						},
					});
					return;
				}

				closePopup();
			},
			true,
		);

		const closeBtn = popupEl.querySelector(".promopop_close");

		holder.style.display = "flex";

		if (isIOS) {
			aethos.helpers.lockScrollIOS();
			addTouchBlocker();
		} else {
			aethos.helpers.pauseScroll(true);
		}

		document.documentElement.classList.add("promopop-open");

		const close = () => closePopup();

		bg.addEventListener("click", close, { once: true });
		if (closeBtn) closeBtn.addEventListener("click", close, { once: true });

		aethos.log("[PromoPop] opened:" + id);

		// push event to GTM
		trackPopup("promopop_shown", {
			popup_id: id,
			popup_name: popupEl.dataset.promopopName || null,
			popup_type: popupEl.dataset.promopopType || null,
		});

		// A CTA, backdrop and enquiry can all request closure during one fade.
		// Share a single completion so the enquiry takes over only after unlock.
		function closePopup({ onClosed } = {}) {
			if (closing) return aethos.helpers.promoClosePromise;
			closing = true;
			bg.removeEventListener('click', close);
			aethos.helpers.closePromoForProposal = null;
			document.documentElement.classList.remove('promopop-open');
			trackPopup('promopop_closed', { popup_id: id });

			let finish;
			const closed = new Promise(resolve => { finish = resolve; });
			aethos.helpers.promoClosePromise = closed;
			gsap.to(holder, {
				autoAlpha: 0,
				duration: 0.3,
				onComplete() {
					holder.style.display = 'none';
					if (isIOS) {
						aethos.helpers.unlockScrollIOS();
						removeTouchBlocker();
					} else {
						aethos.helpers.pauseScroll(false);
					}
					markPromoShown(id);
					popupEl.remove();
					aethos.helpers.promoClosePromise = null;
					finish();
					requestAnimationFrame(() => {
						ScrollTrigger.refresh();
						onClosed?.();
					});
				},
			});
			return closed;
		}
	}

	// push events to GTM dataLayer
	function trackPopup(eventName, data = {}) {
		window.dataLayer = window.dataLayer || [];
		window.dataLayer.push({
			event: eventName,
			...data,
		});
		aethos.log(`[PromoPop] tracking: ${eventName}`, "info");
	}

	function withPopupsSuppressed(href) {
		const raw = (href || "").trim();
		if (!raw) return href;

		// Don’t touch non-navigational / special protocols
		if (
			raw.startsWith("#") ||
			/^mailto:/i.test(raw) ||
			/^tel:/i.test(raw) ||
			/^javascript:/i.test(raw)
		) {
			return href;
		}

		let u;
		try {
			u = new URL(raw, window.location.origin);
		} catch {
			return href;
		}

		// Only mutate same-site URLs
		if (u.origin !== window.location.origin) return href;

		u.searchParams.set("popups", "suppressed");

		// Preserve absolute vs relative style
		if (/^https?:\/\//i.test(raw)) return u.href;
		return `${u.pathname}${u.search}${u.hash}`;
	}

	function getLocalAnchorTarget(href) {
		if (!isLocalAnchor(href)) return null;
		try {
			const id = decodeURIComponent(new URL(href, location.href).hash.slice(1));
			return document.getElementById(id) || document.getElementsByName(id)[0] || null;
		} catch {
			return null;
		}
	}

	function scrollToAnchorTarget(anchorTarget) {
		if (!anchorTarget) return;

		const offsetY = document.querySelector(".header")?.offsetHeight || 0;

		gsap.to(window, {
			scrollTo: {
				y: anchorTarget,
				offsetY,
				autoKill: false,
			},
			duration: 2,
			ease: "power1.out",
		});
	}

	async function fetchPopupHTML(id) {
		try {
			const res = await fetch(`/pop-ups/${id}`);
			if (!res.ok) throw new Error("Failed to fetch popup");
			const html = await res.text();

			const temp = document.createElement("div");
			temp.innerHTML = html;

			return temp.querySelector(".c-promopop");
		} catch (err) {
			aethos.log("[PromoPop] load error:" + err);
			return null;
		}
	}

	// Update links
	function makePopupLinksExternal(popupEl) {
		// Webflow buttons sometimes store href on nested elements; rewrite all likely targets.
		const hrefEls = popupEl.querySelectorAll(
			"a[href], .button[href], .button_link[href], [data-promopop-cta][href]",
		);
		hrefEls.forEach((el) => {
			const oldHref = el.getAttribute("href");
			const local = isLocalAnchor(oldHref);

			if (el.tagName === "A" && !local) {
				el.setAttribute("target", "_blank");
				el.setAttribute("rel", "noopener");
			} else if (local) {
				el.setAttribute("data-promopop-anchor-href", oldHref || "");
				el.removeAttribute("href");
				el.removeAttribute("target");
				el.removeAttribute("rel");
			}

			const newHref = withPopupsSuppressed(oldHref);
			if (!local && newHref && newHref !== oldHref) el.setAttribute("href", newHref);
		});
	}

	function imagesLoaded(root) {
		const imgs = [...root.querySelectorAll("img")];
		if (!imgs.length) return Promise.resolve();

		return Promise.all(
			imgs.map((img) => {
				// prefer currentSrc if available (srcset support), fallback to src
				const src = img.currentSrc || img.src;
				if (!src) return Promise.resolve();

				// If the image is already complete, resolve immediately
				if (img.complete && img.naturalWidth !== 0) return Promise.resolve();

				// Otherwise create a new Image to force load (works for detached nodes)
				return new Promise((res) => {
					const probe = new Image();
					probe.onload = probe.onerror = () => res();
					probe.src = src;
					// In case the browser has it cached and 'complete' is already true
					if (probe.complete) {
						res();
					}
				});
			}),
		);
	}

	function addTouchBlocker() {
		document.addEventListener("touchmove", prevent, { passive: false });
	}
	function removeTouchBlocker() {
		document.removeEventListener("touchmove", prevent);
	}
	function prevent(e) {
		// Keep the page locked, but allow the popup's own scroll container to move on iOS.
		if (e.target instanceof Element && e.target.closest(".promopop_inner")) return;
		e.preventDefault();
	}
}

function waitForIntro(aethos) {
	const events = [];
	if (aethos.loader?.isActive) events.push('aethos:loaderEnd');
	if (aethos.transition?.isActive) events.push('aethos:transitionEnd');
	if (!events.length) return Promise.resolve();
	return new Promise(resolve => {
		const timer = setTimeout(finish, 10000);
		const pending = new Set(events);
		function complete(event) {
			pending.delete(event.type);
			if (!pending.size) finish();
		}
		function finish() {
			clearTimeout(timer);
			for (const name of events) document.removeEventListener(name, complete);
			resolve();
		}
		for (const name of events) document.addEventListener(name, complete);
	});
}
