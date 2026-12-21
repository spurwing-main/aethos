import { availableDays, dayOffset, printDate, venueToday } from './tiquo-availability.js';

// The original Members Events embed has a filter grid but no date inputs.
function addMemberDates(controls) {
	const grid = controls.querySelector('.tql-facets');
	if (!grid || controls.querySelector('[data-from]')) return;
	grid.insertAdjacentHTML('beforeend', `
		<fieldset>
			<legend>Date</legend>
			<label class="tql-date">Start date<input type="date" data-from></label>
			<label class="tql-date">End date (optional)<input type="date" data-to></label>
			<p class="tql-info">Leave the end date blank for a single day. Checks availability for one person in local time.</p>
		</fieldset>`);
	controls.insertAdjacentHTML('beforeend', '<p role="alert" data-date-message></p>');
}

export function listingDates(controls, sdk, params, redraw) {
	if (controls.closest('[data-tq-demo]')) addMemberDates(controls);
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
	let checkedFlows;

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

	function check(entries, destinations, restore = false) {
		const flows = new Map();
		for (const entry of entries) {
			if (destinations?.size && !entry.facets.destination.some(place => destinations.has(place))) continue;
			const id = entry.list.flow;
			if (!flows.has(id)) flows.set(id, { remaining: new Set(), zone: entry.options[0].location?.timezone });
			flows.get(id).remaining.add(entry);
		}
		const flowKey = JSON.stringify([...flows.keys()]);
		if (!restore && from.value === start && to.value === end && matches && flowKey === checkedFlows) return;
		reset();
		checkedFlows = flowKey;
		if (!restore) {
			start = from.value;
			end = to.value;
		}
		if (!flows.size) return;
		// The same instant can still be today in London and tomorrow in Milan.
		try {
			for (const flow of flows.values()) flow.today = flow.zone && venueToday(flow.zone);
			const days = [...flows.values()].map(flow => flow.today);
			from.min = to.min = days.every(Boolean) ? days.sort()[0] : '';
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
		findMatches(flows, start, end || start, token).then(result => {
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

	async function findMatches(flows, first, last, token) {
		const result = new Map();
		await Promise.all([...flows].map(async ([flow, { remaining, today }]) => {
			for (let date = first < today ? today : first; date <= last && remaining.size; date = dayOffset(date, 7)) {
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
