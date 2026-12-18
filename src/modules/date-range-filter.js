const mounted = new WeakSet();

export function initDateRangeFilter(root = document) {
	if (mounted.has(root) || !root.querySelector("[data-date-range]")) return;
	mounted.add(root);

	const SEL = {
		ITEM: '[data-date-range="list-item"]',
		DATE: '[fs-cmsfilter-field="date"]',
		TAG: '[data-date-range="tag"]',
		TAG_TEXT: '[data-date-range="text"]',
		CLEAR: '[data-date-range="clear"]',
		APPLY: '[data-date-range="apply"]',
		EMPTY: ".empty",
	};

	const range = { from: null, to: null };
	const pad = (n) => String(n).padStart(2, "0");
	const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	const extractDate = (str) => (str.match(/(\d{4}-\d{2}-\d{2})/) || [])[1] || null;
	const inRange = (d, f, t) => d && (!f || d >= f) && (!t || d <= t);

	let urlParamsInitiallyLoaded = false;

	const updateTag = (f, t) => {
		const tag = root.querySelector(SEL.TAG),
			text = root.querySelector(SEL.TAG_TEXT);
		if (!tag || !text) {
			console.warn("[updateTag] Missing tag or text element.");
			return;
		}
		if (!f && !t) {
			tag.style.display = "none";
			return;
		}
		text.textContent = f && t ? `${f} - ${t}` : f || t;
		tag.style.display = "";
	};

	const filterItems = () => {
		const { from, to } = range;
		const items = root.querySelectorAll(SEL.ITEM);
		let hidden = 0;
		items.forEach((item) => {
			const raw = item.querySelector(SEL.DATE)?.textContent || "";
			const dates = raw
				.split(",")
				.map((d) => extractDate(d.trim()))
				.filter(Boolean);
			const vis = (!from && !to) || dates.some((d) => inRange(d, from, to));
			item.style.display = vis ? "" : "none";
			if (!vis) hidden++;
		});
		updateTag(from, to);
		const empty = root.querySelector(SEL.EMPTY);
		if (empty) empty.style.display = items.length && hidden === items.length ? "" : "none";
	};

	const clear = () => {
		range.from = range.to = null;
		window.datePicker?.clear?.();
		filterItems();
	};

	root.querySelectorAll(SEL.APPLY).forEach((b) => b.addEventListener("click", filterItems));
	root.querySelectorAll(SEL.CLEAR).forEach((b) => b.addEventListener("click", clear));

	const sendAvailableDates = () => {
		if (!window.datePicker?.setAvailable) return;
		const els = root.querySelectorAll(SEL.DATE);
		if (!els.length) return;
		const unique = new Set();
		els.forEach((el) =>
			el.textContent.split(",").forEach((ch) => {
				const d = extractDate(ch.trim());
				if (d) unique.add(d);
			}),
		);
		if (!unique.size) return;
		const arr = [...unique].sort();
		window.datePicker.setAvailable(arr);
	};

	const applyUrlParams = () => {
		if (urlParamsInitiallyLoaded) return;

		const params = new URLSearchParams(window.location.search);
		const startParam = params.get("start-date");
		const endParam = params.get("end-date");

		const isValidDate = (str) => /^\d{4}-\d{2}-\d{2}$/.test(str);
		range.from = startParam && isValidDate(startParam) ? startParam : null;
		range.to = endParam && isValidDate(endParam) ? endParam : null;

		urlParamsInitiallyLoaded = true;
		filterItems();
	};

	document.addEventListener("date-range-change", (e) => {
		const { start, end } = e.detail || {};
		range.from = start ? fmt(start) : null;
		range.to = end ? fmt(end) : null;
	});

	document.addEventListener(
		"date-picker-ready",
		() => {
			setTimeout(() => {
				if (root.querySelector(SEL.DATE)) sendAvailableDates();
			}, 50);
		},
		{ once: true },
	);

	let firstRenderDone = false;
	window.addEventListener("cmsFilterRendered", () => {
		if (!firstRenderDone) {
			firstRenderDone = true;
			sendAvailableDates();
			applyUrlParams();
		}
		filterItems();
	});

	setTimeout(() => {
		sendAvailableDates();
		applyUrlParams();
	}, 0);
}
