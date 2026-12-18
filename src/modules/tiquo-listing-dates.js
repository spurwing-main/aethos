import { availableDays, dayOffset, printDate, venueToday } from './tiquo-availability.js';

// A single destination uses the venue's calendar, irrespective of browser timezone.
export function listingDates(controls, sdk, params, redraw) {
	const from = controls.querySelector('[data-from]');
	const to = controls.querySelector('[data-to]');
	if (!from || !to) return null;
	const message = controls.querySelector('[data-date-message]');
	const button = controls.querySelector('[data-apply]');
	from.value = params.get('dateFrom') || '';
	to.value = params.get('dateTo') || '';
	let start = from.value;
	let end = to.value;
	let revision = 0;
	let matches = null;

	function reset() {
		revision++;
		matches = null;
		message.textContent = '';
		button.disabled = false;
	}

	function clear() {
		reset();
		start = end = from.value = to.value = '';
	}

	function write(query) {
		query.delete('dateFrom');
		query.delete('dateTo');
		if (start) query.set('dateFrom', start);
		if (end) query.set('dateTo', end);
	}

	function check(entries, restore = false) {
		if (!restore && from.value === start && to.value === end && matches) return;
		reset();
		if (!restore) {
			start = from.value;
			end = to.value;
		}
		if (!entries.length) return;
		const zone = entries[0].options[0].location?.timezone;
		try {
			if (zone) from.min = to.min = venueToday(zone);
		} catch {
			from.min = to.min = '';
		}
		if (!start && !end) return;
		// Limit this test to five weekly requests per flow, including URL restores.
		if (!start || !from.min || start < from.min || start.length !== 10 || (end && (end < start || end.length !== 10))) {
			message.textContent = !from.min ? 'Venue time zone unavailable. Clear dates to continue.'
				: 'Choose a start date of today or later and an end date on or after it.';
			return;
		}
		if (end && Date.parse(end) - Date.parse(start) > 34 * 86400000) {
			message.textContent = 'Choose up to 35 days for this test.';
			return;
		}
		const token = revision;
		button.disabled = true;
		findMatches(entries, start, end || start, token).then(result => {
			if (token !== revision) return;
			matches = result;
			button.disabled = false;
			redraw();
		}).catch(() => {
			if (token !== revision) return;
			button.disabled = false;
			message.textContent = 'Could not verify the full date range. Apply again or clear dates.';
			redraw();
		});
	}

	async function findMatches(entries, first, last, token) {
		const result = new Map();
		const flows = new Set(entries.map(entry => entry.list.flow));
		await Promise.all([...flows].map(async flow => {
			const remaining = new Set(entries.filter(entry => entry.list.flow === flow));
			for (let date = first; date <= last && remaining.size; date = dayOffset(date, 7)) {
				if (token !== revision) return;
				const until = dayOffset(date, 6);
				const days = await availableDays(sdk, flow, date, until < last ? until : last);
				for (const day of days) {
					const ids = new Set(day.serviceIds);
					for (const entry of remaining) {
						if (!entry.options.some(option => ids.has(option.id))) continue;
						result.set(entry, day.date);
						remaining.delete(entry);
					}
				}
			}
		}));
		return result;
	}

	function includes(entry) {
		const date = matches?.get(entry);
		const label = entry.article.querySelector('[data-match-date]');
		if (label) {
			label.hidden = !date;
			label.textContent = date ? 'Available · ' + printDate(date) : '';
		}
		return !!date || !(start || end);
	}
	return {
		check, clear, reset, write, includes,
		firstDate: entry => matches?.get(entry),
		get pending() { return button.disabled; },
		get error() { return !!message.textContent; }
	};
}
