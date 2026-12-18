// All Experiences and the proposal embed share one page-wide picker and output API.
export function dateRangePicker(selector, opts = {}) {
	if (window.datePicker) return window.datePicker; /* singleton */

	/* helpers */
	const pad = (n) => String(n).padStart(2, "0");
	const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	const same = (a, b) => a?.toDateString() === b?.toDateString();
	const parse = (s) =>
		/^\d{4}-\d{2}-\d{2}/.test(s)
			? (() => {
					const [y, m, d] = s.slice(0, 10).split("-").map(Number);
					const dt = new Date(y, m - 1, d);
					return dt && dt.getMonth() + 1 === m && dt.getDate() === d ? dt : null;
				})()
			: null;

	const root = typeof selector === "string" ? document.querySelector(selector) : selector;
	if (!root) {
		console.error("[DatePicker] container not found");
		return;
	}
	const { mode = "range", urlSync = false } = opts;

	/* available-date set */
	const availableSet = new Set();
	const normaliseAvail = (d) => {
		availableSet.clear();
		d.forEach((x) => availableSet.add(typeof x === "string" ? x : fmt(x)));
	};

	/* DOM refs */
	const cal = root.querySelector(".drp-calendar");
	const prev = root.querySelector(".drp-prev");
	const next = root.querySelector(".drp-next");
	const monthLbl = root.querySelector(".drp-month");
	const toggle = root.querySelector(".drp-inputs") || root;

	/* .drp-input boxes */
	[...root.querySelectorAll(".drp-input")].forEach((div, i) => {
		div.dataset.drpOutput ??= mode === "single" || i === 0 ? "start" : "end";
		div.dataset.drpPlaceholder ??= div.textContent.trim();
	});

	/* grid */
	const grid = root.querySelector(".drp_grid");
	if (!grid || !cal || !monthLbl) return;
	while (grid.children.length < 42) grid.appendChild(document.createElement("div"));
	while (grid.children.length > 42) grid.removeChild(grid.lastChild);
	grid.querySelectorAll("div").forEach((c) => (c.className = "drp-day"));
	const cells = [...grid.children];

	/* state */
	let view = new Date();
	view.setDate(1);
	let start = null,
		end = null;

	/* ── preset from URL — supports ?start-date= & ?end-date= ─────────────── */
	const qs = new URLSearchParams(location.search);
	const paramStart = parse(qs.get("start-date"));
	const paramEnd = parse(qs.get("end-date"));
	const s = paramStart;
	const e = paramEnd;

	if (mode === "single") {
		if (s) start = s;
	} else {
		if (s && e) {
			start = s <= e ? s : e;
			end = s <= e ? e : s;
		} else if (s) {
			start = s;
		}
	}

	if (start) view = new Date(start.getFullYear(), start.getMonth(), 1);

	/* update outputs */
	const updateTargets = () => {
		document.querySelectorAll("[data-drp-output]").forEach((el) => {
			el.dataset.drpPlaceholder ??= "value" in el ? el.value : el.textContent.trim();
			const key = el.dataset.drpOutput;
			let val = "";
			if (start) {
				if (mode === "single") val = fmt(start);
				else {
					if (key === "start") val = fmt(start);
					if (key === "end") val = end ? fmt(end) : "";
					if (key === "combined") val = end ? `${fmt(start)} – ${fmt(end)}` : fmt(start);
				}
			}
			"value" in el
				? (el.value = val)
				: (el.textContent = val || el.dataset.drpPlaceholder || "");
		});
		if (urlSync) {
			const qs = new URLSearchParams(location.search);
			if (start) qs.set("start-date", fmt(start));
			else qs.delete("start-date");
			if (mode === "range") {
				if (end) qs.set("end-date", fmt(end));
				else qs.delete("end-date");
			} else {
				qs.delete("end-date");
			}
			const q = qs.toString();
			history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash);
		}
		document.dispatchEvent(new CustomEvent("date-range-change", { detail: { start, end } }));
	};

	/* render */
	const render = () => {
		const y = view.getFullYear(),
			m = view.getMonth();
		monthLbl.textContent = view.toLocaleString("default", { month: "long", year: "numeric" });
		const first = new Date(y, m, 1).getDay();
		const daysCur = new Date(y, m + 1, 0).getDate();
		const daysPre = new Date(y, m, 0).getDate();

		cells.forEach((cell, i) => {
			let d;
			cell.className = "drp-day";
			if (i < first) {
				d = new Date(y, m - 1, daysPre - first + i + 1);
				cell.classList.add("outside");
			} else if (i < first + daysCur) {
				d = new Date(y, m, i - first + 1);
			} else {
				d = new Date(y, m + 1, i - first - daysCur + 1);
				cell.classList.add("outside");
			}
			cell.dataset.date = fmt(d);
			cell.textContent = d.getDate();

			if (availableSet.size && !availableSet.has(cell.dataset.date))
				cell.classList.add("unavailable");
			if ((start && same(d, start)) || (end && same(d, end))) cell.classList.add("selected");
			if (start && end && d > start && d < end) cell.classList.add("in-range");
		});
		updateTargets();
	};

	const showCal = () => {
		cal.classList.add("show");
		toggle.setAttribute("aria-expanded", "true");
		render();
	};
	const hideCal = () => {
		cal.classList.remove("show");
		toggle.setAttribute("aria-expanded", "false");
	};

	const select = (d) => {
		if (mode === "single") {
			start = d;
			end = null;
			hideCal();
		} else {
			if (!start || end) {
				start = d;
				end = null;
			} else {
				if (d < start) {
					end = start;
					start = d;
				} else {
					end = d;
				}
				hideCal();
			}
		}
		view = new Date(d.getFullYear(), d.getMonth(), 1);
		render();
	};
	const hover = (d) => {
		if (mode === "single" || !start || end) return;
		cells.forEach((c) => {
			const cd = parse(c.dataset.date);
			c.classList.toggle("in-range", cd && ((cd > start && cd <= d) || (cd < start && cd >= d)));
		});
	};

	toggle.addEventListener("click", (e) => {
		e.stopPropagation();
		cal.classList.contains("show") ? hideCal() : showCal();
	});
	document.addEventListener("click", (e) => {
		if (!cal.classList.contains("show")) return;
		if (!cal.contains(e.target) && !toggle.contains(e.target)) hideCal();
	});
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape") hideCal();
	});
	prev?.addEventListener("click", () => {
		view.setMonth(view.getMonth() - 1);
		render();
	});
	next?.addEventListener("click", () => {
		view.setMonth(view.getMonth() + 1);
		render();
	});
	cells.forEach((c) => {
		c.addEventListener("click", () => select(parse(c.dataset.date)));
		if (mode === "range") {
			c.addEventListener("mouseenter", () => hover(parse(c.dataset.date)));
			c.addEventListener("mouseleave", render);
		}
	});

	render();

	const api = {
		setAvailable: (d) => {
			if (!Array.isArray(d)) return;
			window.aethos?.log?.("[DatePicker] setAvailable", d.length);
			normaliseAvail(d);
			render();
		},
		clear: () => {
			start = end = null;
			view = new Date();
			view.setDate(1);
			render();
			hideCal();
			if (urlSync) {
				const qs = new URLSearchParams(location.search);
				qs.delete("start-date");
				qs.delete("end-date");
				const q = qs.toString();
				history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash);
			}
		},
		getStart: () => start,
		getEnd: () => end,
	};

	window.datePicker = api;
	root.drp = api;
	document.dispatchEvent(new CustomEvent("date-picker-ready", { detail: { api, root } }));
	return api;
}

export function initDateRangePicker(root = document) {
	if (window.datePicker) return;
	const generateNext30Days = () => {
		const dates = [];
		const today = new Date();
		for (let i = 0; i < 30; i++) {
			const d = new Date(today);
			d.setDate(today.getDate() + i);
			const pad = (n) => String(n).padStart(2, "0");
			dates.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
		}
		return dates;
	};

	/* Destination grid picker */
	const destEl = root.querySelector(".c-destinations-grid [data-date-range]");
	if (destEl) {
		const api = dateRangePicker(destEl.closest(".c-destinations-grid"), {
			mode: "range",
			urlSync: true,
		});
		api?.setAvailable(generateNext30Days());
	}

	const proposalForm = root.querySelector(".s-proposal");
	if (proposalForm) {
		const hasStart = proposalForm.querySelector('[data-drp-output="start"]');
		const hasEnd = proposalForm.querySelector('[data-drp-output="end"]');

		if (hasStart || hasEnd) {
			const mode = hasStart && hasEnd ? "range" : "single";
			dateRangePicker(proposalForm, { mode });
		}
	}
}
