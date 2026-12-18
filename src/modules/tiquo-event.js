import { availableDays, dayOffset, printDate, request, venueToday } from './tiquo-availability.js';
import { withTiquo } from './tiquo-sdk.js';
import { createBookingDialog, renderTickets } from './tiquo-booking.js';

function gallery(root, item, tickets) {
	const figure = root.querySelector('figure');
	const img = figure.querySelector('img');
	const controls = figure.querySelector('[data-gallery-nav]');
	const sources = urls => [...new Set(urls.filter(s => typeof s === 'string' && /^https:\/\//i.test(s)))];
	let images = sources([...(item.images || []), item.image]);
	if (!images.length) images = sources(tickets.flatMap(t => [t.image, ...(t.images || [])]));
	let index = 0;
	function show(step) {
		figure.hidden = !images.length;
		controls.hidden = images.length < 2;
		if (!images.length) {
			img.onerror = null;
			img.removeAttribute('src');
			return;
		}
		index = (index + step + images.length) % images.length;
		img.alt = item.name + ' · Image ' + (index + 1);
		img.src = images[index];
		figure.querySelector('[data-counter]').textContent = (index + 1) + ' / ' + images.length;
	}
	img.onerror = () => { images.splice(index, 1); show(0); };
	figure.querySelector('[data-prev-image]').onclick = () => show(-1);
	figure.querySelector('[data-next-image]').onclick = () => show(1);
	show(0);
}

function mount(root, sdk, flow, categoryId, firstDate) {
	const find = selector => root.querySelector(selector);
	const dialog = find('dialog');
	const openBooking = createBookingDialog(dialog, sdk);
	const article = find('article');
	const status = find('[data-state]');
	const retry = find('[data-retry]');
	const back = find('[data-prev-week]');
	const next = find('[data-next-week]');
	const retryWeek = find('[data-retry-week]');
	const dates = find('[data-dates]');
	const message = find('[data-week-status]');
	const initialTitle = document.title;
	let revision = 0;
	let week = null;

	function availability(tickets, zone, version) {
		const ids = new Set(tickets.map(t => t.id));
		let latest = 0;
		async function refresh() {
			const sequence = ++latest;
			const current = () => revision === version && sequence === latest;
			back.disabled = !week;
			dates.replaceChildren();
			retryWeek.hidden = true;
			find('[data-range]').textContent = '';
			message.textContent = 'Checking dates…';
			try {
				if (!zone || !sdk.getFlowAvailability) {
					back.hidden = next.hidden = true;
					message.textContent = 'Check available dates in the booking window.';
					return;
				}
				back.hidden = next.hidden = false;
				const today = venueToday(zone);
				// Start on the week containing this card's first match. Booking stays unselected.
				if (week === null) {
					const offset = (Date.parse(firstDate) - Date.parse(today)) / 86400000;
					week = offset > 0 && Number.isInteger(offset) && /^\d{4}-\d{2}-\d{2}$/.test(firstDate) ? Math.floor(offset / 7) : 0;
					back.disabled = !week;
				}
				const dateFrom = dayOffset(today, week * 7);
				const dateTo = dayOffset(dateFrom, 6);
				find('[data-range]').textContent = printDate(dateFrom) + ' – ' + printDate(dateTo);
				const days = await availableDays(sdk, flow, dateFrom, dateTo);
				if (!current()) return;
				// A day with capacity in the same flow may only apply to other events.
				const matches = days.filter(day => day.serviceIds.some(id => ids.has(id)));
				for (const day of matches) {
					const li = document.createElement('li');
					li.textContent = printDate(day.date);
					dates.append(li);
				}
				message.textContent = matches.length ? 'Dates with availability · ' + zone
					: 'No dates returned for this event this week. Try another week or check in Tiquo.';
			} catch {
				if (!current()) return;
				dates.replaceChildren();
				message.textContent = 'Could not confirm availability. Retry or check in Tiquo.';
				retryWeek.hidden = false;
			}
		}
		back.onclick = () => { week = Math.max(0, week - 1); refresh(); };
		next.onclick = () => { week++; refresh(); };
		retryWeek.onclick = refresh;
		refresh();
	}

	async function load() {
		const version = ++revision;
		if (dialog.open) dialog.close();
		article.hidden = retry.hidden = true;
		document.title = initialTitle;
		status.textContent = 'Loading event…';
		try {
			const catalog = await request(() => sdk.getFlowServices(flow));
			if (version !== revision) return;
			const item = catalog.categories.find(c => c.id === categoryId);
			const byId = new Map(catalog.services.map(t => [t.id, t]));
			const tickets = [...new Set(item?.serviceIds)].map(id => byId.get(id)).filter(Boolean);
			if (!item || !tickets.length) {
				status.textContent = 'This event is unavailable for your current session. Check the listings or sign in and retry.';
				retry.hidden = false;
				return;
			}
			const venue = tickets[0].location;
			find('h1').textContent = item.name;
			find('[data-place]').textContent = venue?.name || venue?.city || '';
			find('[data-copy]').textContent = item.description?.trim() || item.shortDescription?.trim() || '';
			gallery(root, item, tickets);
			renderTickets(find('[data-tickets]'), tickets, catalog.currency, true);
			find('[data-book]').onclick = () => openBooking(flow, item, true);
			document.title = item.name + ' | Aethos';
			status.textContent = '';
			article.hidden = false;
			availability(tickets, venue?.timezone, version);
		} catch {
			if (version !== revision) return;
			status.textContent = 'The event could not load. Please try again.';
			retry.hidden = false;
		}
	}
	retry.onclick = load;
	sdk.onAuthStateChange(load);
}

export function initTiquoEvent(scope = document) {
	for (const root of scope.querySelectorAll('[data-aethos-event]')) {
		if (root.dataset.mounted) continue;
		const params = new URLSearchParams(location.search);
		const flow = params.get('flow');
		const categoryId = params.get('categoryId');
		const link = root.querySelector('[data-back]');
		const experiences = params.get('tqListing') === 'experiences';
		const back = experiences ? new URL('/tiquo/experiences', location.origin) : new URL(link.href);
		if (experiences) link.textContent = '← Back to experiences';
		const filters = experiences ? ['category', 'vibe', 'dateFrom', 'dateTo']
			: ['tq-destination', 'tq-type', 'tq-interest', 'tq-format'];
		for (const key of [...filters, 'tqSamples']) {
			for (const value of params.getAll(key)) back.searchParams.append(key, value);
		}
		if (params.get('env') === 'local') back.searchParams.set('env', 'local');
		link.href = back.href;
		if (![flow, categoryId].every(value => value && /^[a-zA-Z0-9_-]{1,128}$/.test(value))) {
			root.querySelector('[data-state]').textContent = 'Open an event from the listings to see its details.';
			continue;
		}
		withTiquo(root, '[data-state]', sdk => {
			root.dataset.mounted = 'true';
			mount(root, sdk, flow, categoryId, experiences ? params.get('tqDay') : null);
		});
	}
}
