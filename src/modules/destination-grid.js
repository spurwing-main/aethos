export function updateDestinationCardFacilityLinks(filterInstance, renderedItems) {
	try {
		if (!filterInstance) return;

		const debugFacilityLinks =
			new URLSearchParams(window.location.search).get("debugFacilityLinks") === "1";
		const debugLog = (...args) => {
			if (!debugFacilityLinks) return;
			// eslint-disable-next-line no-console
			console.log("[facility-link]", ...args);
		};

		// Safety guard: only run on destinations grid.
		// This prevents accidental link rewriting on other cmsfilter lists elsewhere on the site.
		const isWithinDestinationsGrid = (() => {
			const getFirstRenderedElement = () => {
				if (!Array.isArray(renderedItems)) return null;
				for (const it of renderedItems) {
					const el = it?.element || it?.el || it;
					if (el && el.nodeType === 1) return el;
				}
				return null;
			};

			const firstEl = getFirstRenderedElement();
			const firstCard =
				firstEl?.closest?.(".card-grid_item.w-dyn-item") ||
				(firstEl?.matches?.(".card-grid_item.w-dyn-item") ? firstEl : null);
			if (firstCard?.closest?.(".c-destinations-grid")) return true;

			const root =
				filterInstance.formBlock ||
				filterInstance.form ||
				filterInstance.listInstance?.element ||
				filterInstance.listInstance?.list ||
				document;
			const listEl = root?.querySelector?.("[fs-cmsfilter-element='list']") || null;
			return Boolean(listEl?.closest?.(".c-destinations-grid"));
		})();

		if (!isWithinDestinationsGrid) {
			debugLog("skip-non-destinations-grid");
			return;
		}

		const normalize = (val) =>
			String(val || "")
				.trim()
				.toLowerCase();
		const getSingleFacilityValue = () => {
			const filtersData = filterInstance.filtersData;
			if (!Array.isArray(filtersData)) return null;

			const facilityData = filtersData.find((fd) => {
				const keys = Array.isArray(fd?.filterKeys) ? fd.filterKeys : [];
				const originalKeys = Array.isArray(fd?.originalFilterKeys) ? fd.originalFilterKeys : [];
				return keys.includes("facility") || originalKeys.includes("facility");
			});
			if (!facilityData?.values || !(facilityData.values instanceof Set)) return null;
			if (facilityData.values.size !== 1) return null;
			const raw = [...facilityData.values][0];
			return normalize(raw) || null;
		};

		const facilityValue = getSingleFacilityValue();
		debugLog("render", {
			facilityValue,
			renderedItemsType: Array.isArray(renderedItems) ? "array" : typeof renderedItems,
			renderedItemsLength: Array.isArray(renderedItems) ? renderedItems.length : null,
		});

		const cardItemsFromEvent = Array.isArray(renderedItems)
			? renderedItems
					.map((it) => it?.element || it?.el || it)
					.filter((el) => el && el.nodeType === 1)
					.map((el) => {
						if (el.matches?.(".card-grid_item.w-dyn-item")) return el;
						return el.closest?.(".card-grid_item.w-dyn-item") || null;
					})
					.filter(Boolean)
			: [];

		// DOM fallback only if the event didn't provide items.
		const cardItemsFromDOM = (() => {
			if (cardItemsFromEvent.length) return [];
			const root = filterInstance.formBlock || filterInstance.form || document;
			const listEl = root.querySelector?.("[fs-cmsfilter-element='list']") || null;
			debugLog("fallback", {
				used: true,
				root: root === document ? "document" : root?.className || root?.tagName,
				listFound: Boolean(listEl),
			});
			if (!listEl) return [];
			return Array.from(listEl.children).filter(
				(el) => el.classList?.contains("card-grid_item") && el.classList?.contains("w-dyn-item"),
			);
		})();

		const cardItems = (cardItemsFromEvent.length ? cardItemsFromEvent : cardItemsFromDOM).filter(
			(item, idx, arr) => arr.indexOf(item) === idx,
		);
		debugLog("cards", {
			fromEvent: cardItemsFromEvent.length,
			fromDOM: cardItemsFromDOM.length,
			total: cardItems.length,
		});

		const getRelativeLinkForFacility = (cardItem, facility) => {
			const candidates = Array.from(
				cardItem.querySelectorAll('[data-facility-link][fs-cmsfilter-field="facility"]'),
			);
			debugLog("candidates", { count: candidates.length, facility });

			const target = normalize(facility);
			for (const facilityEl of candidates) {
				if (normalize(facilityEl.textContent) !== target) continue;

				const relTrim = facilityEl.getAttribute("data-facility-link")?.trim();
				if (!relTrim) return null;
				return relTrim.startsWith("/") ? relTrim : `/${relTrim}`;
			}

			return null;
		};

		const joinPaths = (baseHref, relativePath) => {
			const base = String(baseHref || "");
			const relTrim = String(relativePath || "").trim();
			const rel = relTrim.startsWith("/") ? relTrim : `/${relTrim}`;

			try {
				const u = new URL(base, window.location.origin);
				const basePath = (u.pathname || "").replace(/\/+$/, "");
				return `${basePath}${rel}${u.search || ""}${u.hash || ""}`;
			} catch (e) {
				const [noHash, hash = ""] = base.split("#");
				const [noQuery, query = ""] = noHash.split("?");
				const basePath = String(noQuery || "").replace(/\/+$/, "");
				const q = query ? `?${query}` : "";
				const h = hash ? `#${hash}` : "";
				return `${basePath}${rel}${q}${h}`;
			}
		};

		let logged = 0;
		cardItems.forEach((cardItem) => {
			const isHidden =
				cardItem.hidden ||
				cardItem.getAttribute?.("aria-hidden") === "true" ||
				cardItem.style?.display === "none";
			if (isHidden) {
				if (debugFacilityLinks && logged < 5) {
					logged++;
					debugLog("skip-hidden", {
						tag: cardItem.tagName,
						className: cardItem.className,
						isConnected: cardItem.isConnected,
						inlineDisplay: cardItem.style?.display || "",
					});
				}
				return;
			}

			const linkCover = cardItem.querySelector("a.link-cover");
			if (!linkCover) return;

			const currentHref = linkCover.getAttribute("href") || "";
			if (!linkCover.dataset.aethosOriginalHref && currentHref) {
				linkCover.dataset.aethosOriginalHref = currentHref;
			}

			const originalHref = linkCover.dataset.aethosOriginalHref || currentHref;
			if (!originalHref) return;

			if (debugFacilityLinks && logged < 5) {
				logged++;
				debugLog("card", {
					tag: cardItem.tagName,
					className: cardItem.className,
					isConnected: cardItem.isConnected,
					currentHref,
					originalHref,
					facilityValue,
				});
			}

			// If there's not exactly one facility active, always restore.
			if (!facilityValue) {
				if (currentHref !== originalHref) linkCover.setAttribute("href", originalHref);
				return;
			}

			const relative = getRelativeLinkForFacility(cardItem, facilityValue);
			if (!relative) {
				debugLog("no-relative", { originalHref, facilityValue });
				if (currentHref !== originalHref) linkCover.setAttribute("href", originalHref);
				return;
			}

			const desiredHref = joinPaths(originalHref, relative);
			debugLog("set", { desiredHref, relative, originalHref });
			if (currentHref !== desiredHref) linkCover.setAttribute("href", desiredHref);
		});
	} catch (err) {
		console.error("Failed to update destination card facility links", err);
	}
}

function adjustHeight() {
	const grid = document.querySelector('.c-destinations-grid');
	if (grid && grid.scrollHeight > grid.clientHeight) {
		grid.style.minHeight = grid.scrollHeight + 'px';
	}
}

// Preserve the opt-in page helper without enabling it site-wide.
export function adjustDestinationGridHeight() {
	adjustHeight();
	window.addEventListener('resize', adjustHeight);
}
