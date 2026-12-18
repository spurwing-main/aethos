export function prepareHotelChampLinks(aethos) {
	// Resolve booking shortcuts before any other link rewriting or handlers.
	// This does not wait for Hotelchamp or start loading it.
	aethos.helpers.getHotelChampShortLink = function (href) {
		const value = (href || "").trim();
		if (!value.includes("reservenow")) return null;
		try {
			const url = new URL(value, window.location.href);
			if (
				url.origin !== window.location.origin ||
				!/^\/reservenow\/?$/.test(url.pathname) ||
				url.hash
			)
				return null;
			const params = new URLSearchParams({ p: "base", c: "search", fo: "true" });
			for (const [key, value] of url.searchParams) {
				if (key !== "p" && key !== "c" && key !== "fo") params.append(key, value);
			}
			return `#?${params.toString()}`;
		} catch {
			return null;
		}
	};
	document.querySelectorAll("a[href]").forEach((link) => {
		const href = aethos.helpers.getHotelChampShortLink(link.getAttribute("href"));
		if (href) link.setAttribute("href", href);
	});
}

export function registerHotelChamp(aethos, hotelChampEntryUrl) {
	aethos.functions.hc = function () {
		if (aethos.hotelChampLazy.bound) return;
		aethos.hotelChampLazy.bound = true;
		const hcLog = (...args) => {
			try {
				console.log("[HC]", ...args);
			} catch {
				// ignore
			}
		};

		hcLog("init hc() intent handlers");

		// Delegate so it works for buttons added later (CMS, dynamic content, etc)
		const SELECTOR = ".button.reservenow";

		// Named fragments work on clicks and arrivals. Native query and earlier
		// fragment spellings remain supported for existing authored links.
		function getBookingLink(href, { nativeArrival = false } = {}) {
			const value = (href || "").trim();
			if (!value) return null;
			try {
				const url = new URL(value, window.location.href);
				if (url.protocol !== "http:" && url.protocol !== "https:") return null;
				const marker = !nativeArrival && url.hash.match(/^#reservenow(?:\?(.*))?$/);
				const fragment = !nativeArrival && url.hash.match(/^#\/?\?(.*)$/);
				// Ordinary anchors must not inherit booking state from the page URL.
				if (value.startsWith("#") && !marker && !fragment) return null;
				// Explicit fragment options outrank any remembered state before #.
				const params = marker
					? new URLSearchParams(marker[1] || "")
					: fragment
						? new URLSearchParams(fragment[1])
						: url.searchParams;
				if (
					!marker &&
					(params.get("p") !== "base" ||
						params.get("c") !== "search" ||
						params.get("fo") !== "true")
				)
					return null;
				const rateId = params.get("pr");
				const propertyId = params.get("propertyId");
				const promoCode = params.has("promoCode") ? params.get("promoCode") : params.get("pc");
				const options = {};
				if (rateId !== null) options.promotionalRateId = rateId;
				if (propertyId !== null) options.propertyId = propertyId;
				if (promoCode !== null) options.promoCode = promoCode;
				// Native arrivals keep their original recognition rules; HC owns
				// interpreting those URLs. Validate optional API fields on clicks.
				const valid =
					(rateId === null || /^\d+$/.test(rateId)) &&
					(nativeArrival ||
						((propertyId === null || propertyId.trim().length > 0) &&
							(promoCode === null || promoCode.trim().length > 0)));
				return { url, rateId, options, valid, marker: Boolean(marker) };
			} catch {
				return null;
			}
		}

		function getBookingTrigger(target) {
			const button = target?.closest?.(SELECTOR);
			// Webflow may put the class on a wrapper and href on its nested anchor.
			const link = target?.closest?.("a[href]") || button?.querySelector("a[href]");
			let href = link?.getAttribute("href") ?? button?.getAttribute("href");
			// Catch shortcuts inserted after the initial pass (CMS/popups/etc).
			const shortLink = aethos.helpers.getHotelChampShortLink(href);
			if (shortLink) {
				href = shortLink;
				(link || button).setAttribute("href", href);
			}
			if (link && (link.hasAttribute("download") || (link.target && link.target !== "_self")))
				return null;
			const booking = getBookingLink(href);
			if (booking) {
				const samePage =
					booking.url.origin === window.location.origin &&
					booking.url.pathname.replace(/\/+$/, "") === window.location.pathname.replace(/\/+$/, "");
				// Explicit URLs outrank reservenow: another page/hotel must navigate,
				// and an invalid explicit rate must not fall back to generic booking.
				if (!booking.valid || !samePage) return null;
			}
			if (!booking && !button) return null;
			return { element: button || link, href, booking };
		}

		function clearNativeOpeningState() {
			const url = new URL(window.location.href);
			const before = url.search;
			// Only remove HC opening intent; keep campaign/destination context.
			url.searchParams.delete("pr");
			url.searchParams.delete("fo");
			if (url.searchParams.get("p") === "base") {
				url.searchParams.delete("p");
				url.searchParams.delete("c");
			}
			if (url.search !== before) {
				window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
			}
		}

		let markerArrivalVersion = 0;
		// Cached documents retain pending promises. Leaving the page cancels the
		// open request, but the loaded script can still serve a fresh click on Back.
		let pageVersion = 0;
		const cancelOpening = () => { pageVersion++; };
		document.addEventListener("aethos:transitionStart", cancelOpening);
		window.addEventListener("pagehide", cancelOpening);

		async function openBooking(
			booking,
			{ reason = "click", suppressLoading = true, isCurrent } = {},
		) {
			const version = pageVersion;
			if (booking?.marker) clearNativeOpeningState();
			if (suppressLoading && typeof aethos?.functions?.showHC === "function") {
				aethos.functions.showHC(false);
			}
			hcLog("open: ensureHotelChampLoaded() start", { reason });
			const ok = await aethos.helpers.ensureHotelChampLoaded();
			// A navigation or explicit click may supersede an automatic arrival
			// while the shared script is loading. HC removing the hash does not.
			if (version !== pageVersion || (isCurrent && !isCurrent())) return false;
			if (ok && window.__HC__?.ibe?.search) {
				const options = booking?.options;
				hcLog("opening HC", {
					reason,
					rateId: options?.promotionalRateId || null,
					propertyId: options?.propertyId || null,
				});
				if (options && Object.keys(options).length) window.__HC__.ibe.search(options);
				else window.__HC__.ibe.search();
				// Automatic opens leave an existing intro visibility guard alone.
				if (suppressLoading && typeof aethos?.functions?.showHC === "function")
					aethos.functions.showHC(true);
				return true;
			}
			if (suppressLoading && !aethos.loader?.isActive) aethos.functions.showHC(true);
			hcLog("open: HC not ready; not opening", {
				reason,
				ok,
				hasSearch: Boolean(window.__HC__?.ibe?.search),
			});
			return false;
		}

		function openMarkerFromLocation(href) {
			const version = ++markerArrivalVersion;
			const booking = getBookingLink(href);
			if (!booking?.marker) return false;
			if (!booking.valid) {
				// An invalid explicit marker must not fall back to a stale offer.
				clearNativeOpeningState();
				return true;
			}
			void openBooking(booking, {
				reason: "fragment-arrival",
				suppressLoading: false,
				isCurrent: () => version === markerArrivalVersion,
			}).catch((err) => hcLog("fragment arrival: failed to open", err));
			return true;
		}

		// Prewarm stages:
		// - fetch: download module bytes (modulepreload)
		// - execute: execute/init HC module (ensureHotelChampLoaded)
		let prewarmStage = 0; // 0=none, 1=fetch started, 2=execute started
		function prewarmFetch() {
			if (prewarmStage >= 1) return;
			prewarmStage = 1;
			hcLog("prewarm(fetch): preloadHotelChamp() start");
			try {
				aethos.helpers.preloadHotelChamp();
			} catch (err) {
				hcLog("prewarm(fetch): preloadHotelChamp() failed", err);
			}
		}
		function prewarmExecute(reason = "") {
			if (prewarmStage >= 2) return;
			prewarmStage = 2;
			hcLog("prewarm(execute): ensureHotelChampLoaded() start", { reason });
			Promise.resolve()
				.then(() => aethos.helpers.ensureHotelChampLoaded())
				.catch((err) => hcLog("prewarm(execute): ensureHotelChampLoaded() failed", err));
		}
		function shouldExecuteOnIntent(pointerType) {
			// Desktop intent: execute on hover for mouse/pen (keeps lazy semantics, removes HC loading UI)
			if (pointerType === "mouse" || pointerType === "pen") return true;
			// Fallback: if browser reports hover + fine pointer, treat as desktop.
			try {
				return window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
			} catch {
				return false;
			}
		}

		// Hover intent (bubbles; unlike pointerenter)
		document.addEventListener(
			"pointerover",
			(e) => {
				if (!getBookingTrigger(e.target)) return;
				if (shouldExecuteOnIntent(e.pointerType)) prewarmExecute("pointerover");
				else prewarmFetch();
			},
			{ capture: true },
		);

		// Pointer down intent (gives an extra head start before click)
		document.addEventListener(
			"pointerdown",
			(e) => {
				if (!getBookingTrigger(e.target)) return;
				if (shouldExecuteOnIntent(e.pointerType)) prewarmExecute("pointerdown");
				else prewarmFetch();
			},
			{ capture: true },
		);

		// Touch intent (bubbles)
		document.addEventListener(
			"touchstart",
			(e) => {
				if (!getBookingTrigger(e.target)) return;
				// On touch devices we keep this as fetch-only;
				// mobile gets execute-on-first-interaction anywhere (below).
				prewarmFetch();
			},
			{ passive: true, capture: true },
		);

		// Only opted-in general bookings can open the demo instead of HotelChamp.
		document.addEventListener(
			"click",
			async (e) => {
				// Normalise dynamic shortcuts even when the browser owns the click.
				const trigger = getBookingTrigger(e.target);
				if (
					!trigger ||
					e.defaultPrevented ||
					e.button !== 0 ||
					e.metaKey ||
					e.ctrlKey ||
					e.shiftKey ||
					e.altKey
				)
					return;

				hcLog("click: reserve button", {
					href: trigger.href || null,
					text: (trigger.element.textContent || "").trim().slice(0, 80) || null,
				});

				e.preventDefault();
				markerArrivalVersion++;
				if (aethos.helpers.openMasterBookingModal?.(e.target, trigger)) return;
				await openBooking(trigger.booking);
			},
			{ capture: true },
		);

		// Desktop: execute HC on first interaction anywhere (mouse/trackpad move), once.
		// This keeps lazy semantics (not on page view) but avoids quick-click showing HC loader.
		try {
			const isDesktopHoverFine = window.matchMedia
				? window.matchMedia("(hover: hover) and (pointer: fine)").matches
				: window.innerWidth >= 768;
			if (isDesktopHoverFine) {
				aethos.hotelChampLazy = aethos.hotelChampLazy || { loadPromise: null };
				if (!aethos.hotelChampLazy.desktopInteractionWarmBound) {
					aethos.hotelChampLazy.desktopInteractionWarmBound = true;
					document.addEventListener(
						"pointermove",
						(e) => {
							// only for real desktop pointers
							if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
							prewarmExecute("pointermove-anywhere");
						},
						{ passive: true, capture: true, once: true },
					);
				}
			}
		} catch (err) {
			hcLog("desktop warm: failed to set up", err);
		}

		// Mobile: execute HC on first interaction anywhere (once)
		// This keeps "lazy" semantics (not on page view), but reduces first-tap latency.
		try {
			const isMobile = window.matchMedia
				? window.matchMedia("(max-width: 767px)").matches
				: window.innerWidth < 768;
			if (isMobile) {
				aethos.hotelChampLazy = aethos.hotelChampLazy || { loadPromise: null };
				const startWarm = (reason) => {
					if (aethos.hotelChampLazy.interactionWarmStarted) return;
					if (window.__HC__?.ibe?.search) return;
					aethos.hotelChampLazy.interactionWarmStarted = true;
					hcLog("mobile warm: first interaction → ensureHotelChampLoaded()", { reason });
					Promise.resolve()
						.then(() => aethos.helpers.ensureHotelChampLoaded())
						.catch((err) => hcLog("mobile warm: ensureHotelChampLoaded() failed", err));
				};

				// First touch anywhere
				document.addEventListener("touchstart", () => startWarm("touchstart"), {
					passive: true,
					capture: true,
					once: true,
				});

				// First *user* scroll anywhere (guard against early non-user scroll events)
				const scrollBoundAt = Date.now();
				const onFirstScroll = () => {
					if (Date.now() - scrollBoundAt < 1000) return;
					window.removeEventListener("scroll", onFirstScroll, false);
					startWarm("scroll");
				};
				window.addEventListener("scroll", onFirstScroll, { passive: true });
			}
		} catch (err) {
			hcLog("mobile warm: failed to set up", err);
		}

		// Supplied Hotelchamp booking links already express booking intent. Load now,
		// rather than waiting for mouse/touch activity, so HC can read its native
		// URL parameters and open the selected package. HC owns that opening;
		// calling search() here as well could open the booking engine twice.
		// Only native query parameters are understood by HC's own auto-opener.
		window.addEventListener("hashchange", (event) => {
			const next = new URL(event.newURL);
			// Multiple hash assignments can queue events for an obsolete marker.
			if (
				next.origin !== window.location.origin ||
				next.pathname !== window.location.pathname ||
				next.hash !== window.location.hash
			)
				return;
			openMarkerFromLocation(event.newURL);
		});
		if (!openMarkerFromLocation(hotelChampEntryUrl)) {
			const deepLink = getBookingLink(hotelChampEntryUrl, { nativeArrival: true });
			if (deepLink?.valid) prewarmExecute("deep-link");
		}
	};

	// HotelChamp lazy loader (loads HC on user intent or a native booking deep link)
	// State is stored on aethos.hotelChampLazy
	aethos.hotelChampLazy = aethos.hotelChampLazy || {
		loadPromise: null,
	};

	// Fetch-only warmup for HC module (does not execute)
	aethos.helpers.preloadHotelChamp = function preloadHotelChamp({
		src = "https://ibe.hotelchamp.io/pub/latest/index.js",
	} = {}) {
		const hcLog = (...args) => {
			try {
				console.log("[HC]", ...args);
			} catch {
				// ignore
			}
		};

		// If HC is already ready, no need to preload.
		if (window.__HC__?.ibe?.search) {
			hcLog("preloadHotelChamp: already ready");
			return;
		}

		// Avoid duplicates.
		const existing =
			document.querySelector('link[data-aethos-hc-preload="true"]') ||
			document.querySelector(`link[rel="modulepreload"][href="${src}"]`);
		if (existing) {
			hcLog("preloadHotelChamp: already present");
			return;
		}

		// modulepreload = fetch-only for module graphs in supporting browsers.
		const link = document.createElement("link");
		link.rel = "modulepreload";
		link.href = src;
		link.crossOrigin = "anonymous";
		link.dataset.aethosHcPreload = "true";
		document.head.appendChild(link);
		hcLog("preloadHotelChamp: inserted modulepreload", { src });
	};

	aethos.helpers.ensureHotelChampLoaded = function ensureHotelChampLoaded({
		src = "https://ibe.hotelchamp.io/pub/latest/index.js",
		timeoutMs = 10000,
		pollIntervalMs = 50,
	} = {}) {
		const hcLog = (...args) => {
			try {
				console.log("[HC]", ...args);
			} catch {
				// ignore
			}
		};

		// already available
		if (window.__HC__?.ibe?.search) {
			hcLog("ensureHotelChampLoaded: already ready");
			return Promise.resolve(true);
		}

		// already in-flight
		if (aethos.hotelChampLazy.loadPromise) {
			hcLog("ensureHotelChampLoaded: reusing in-flight promise");
			return aethos.hotelChampLazy.loadPromise;
		}

		// ensure config object exists (head embed should set propertyGroupId etc)
		window.__HC__ = window.__HC__ || {};
		window.__HC__.ibe = window.__HC__.ibe || {};
		hcLog("ensureHotelChampLoaded: starting load", { src, timeoutMs, pollIntervalMs });

		aethos.hotelChampLazy.loadPromise = new Promise((resolve) => {
			let resolved = false;
			const finish = (ok, meta = {}) => {
				if (resolved) return;
				resolved = true;
				hcLog("ensureHotelChampLoaded: finished", { ok, ...meta });
				resolve(ok);
			};

			// if the script tag already exists, don’t inject again
			const existing =
				document.querySelector('script[data-aethos-hc="true"]') ||
				document.querySelector(`script[type="module"][src="${src}"]`);

			if (!existing) {
				hcLog("ensureHotelChampLoaded: injecting module script");
				const s = document.createElement("script");
				s.type = "module";
				s.async = true;
				s.crossOrigin = "anonymous";
				s.src = src;
				s.dataset.aethosHc = "true";
				s.addEventListener("error", (e) => {
					finish(false, { reason: "script-error", error: e?.message || null });
				});
				document.head.appendChild(s);
			} else {
				hcLog("ensureHotelChampLoaded: script already present; waiting", {
					matched: existing.getAttribute("data-aethos-hc") ? "data-aethos-hc" : "src",
				});
			}

			const start = Date.now();
			const poll = setInterval(() => {
				if (window.__HC__?.ibe?.search) {
					clearInterval(poll);
					finish(true, { ms: Date.now() - start });
					return;
				}

				if (Date.now() - start >= timeoutMs) {
					clearInterval(poll);
					finish(false, { reason: "timeout", ms: Date.now() - start });
				}
			}, pollIntervalMs);
		});

		return aethos.hotelChampLazy.loadPromise;
	};

	aethos.functions.showHC = function (show = true) {
		if (show === true) {
			aethos.log("showing HC");
			document.body.classList.remove("hc-hidden");
		} else {
			aethos.log("hiding HC");
			document.body.classList.add("hc-hidden");
		}
	};
}

// Called after destination setup and before animation plugin registration.
export function startHotelChamp(aethos) {
	aethos.functions.hc();
}
