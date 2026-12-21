import { listingDates } from './tiquo-listing-dates.js';

// The Webflow embed owns the editorial vocabulary. A service tag can be a
// label or a qualified label such as "interest:Music" or "type:Programming".
const split = value => (value || '').split('|').map(s => s.trim()).filter(Boolean);
const normal = value => value.trim().toLowerCase().replace(/\s*&\s*/g, ' and ').replace(/\s+/g, ' ');

// Illustrative labels for the clone only. Match the event, never a ticket name.
function demoLabels(name) {
	const interests = [
		['Culture', /literary|zine|tarot|garden|art of|gallery|museum/i],
		['Food and Drink', /dinner|lunch|supper|coffee|brunch|tasting/i],
		['Music', /\bdjs?\b|music|choir|afrobeats|rhythms|concert/i],
		['Social', /mixer|mixter|gathering|party|new year.s eve|coffee|family style/i],
		['Wellbeing', /yoga|pilates|workout|movement|muay thai|gym|strength|ritual|ceremony|sound bath|massage|treatment/i]
	].filter(([, pattern]) => pattern.test(name)).map(([label]) => label);
	let type = 'Programming';
	if (/co-?working|work ?space|meeting room|private office/i.test(name)) type = 'Private Work Spaces';
	else if (/sound bath|massage|treatment|facial/i.test(name)) type = 'Treatments';
	else if (/garden|tour|tasting|dinner|lunch|supper|zine|gym pass|ritual|tarot/i.test(name)) type = 'Experiences';
	return { interest: interests.join('|'), type };
}

function labels(field, tags, vocabulary, sample) {
	const terms = new Set(tags.filter(tag => typeof tag === 'string').map(normal));
	const actual = vocabulary.filter(label => {
		const key = normal(label);
		return terms.has(key) || terms.has(field + ':' + key) || terms.has(field + ': ' + key);
	});
	if (actual.length) return actual;
	const examples = split(sample).filter(label => vocabulary.includes(label));
	return examples.length ? examples : ['Unclassified'];
}

export function combinedListings(root, sdk) {
	const grid = root.querySelector('[data-results]');
	const status = root.querySelector('[role="status"]');
	const controls = root.querySelector('[data-controls]');
	const empty = root.querySelector('[data-empty]');
	const report = root.querySelector('[data-report]');
	const examples = root.querySelector('[data-examples]');
	const samples = new Map([...root.querySelectorAll('[data-sample]')].map(el => [el.dataset.sample, el.dataset]));
	const groups = [...controls.querySelectorAll('[data-filter]')];
	const flows = new Map();
	const warnings = [];
	for (const el of root.querySelectorAll('[data-flow]')) {
		const flow = el.dataset.flow.trim();
		if (!flow) continue;
		if (flows.has(flow)) {
			warnings.push('Repeated flow ignored · ' + flow);
			continue;
		}
		flows.set(flow, { ...el.dataset, flow, cards: [] });
	}
	const lists = [...flows.values()];
	const classified = groups.filter(group => group.hasAttribute('data-labels')).map(group => ({
		key: group.dataset.filter,
		vocab: split(group.dataset.labels)
	}));
	const demo = root.hasAttribute('data-tq-demo');
	const experiences = root.hasAttribute('data-experiences');
	const demoSamples = demo && !experiences && location.hostname === 'aethoshotels-tiquo.webflow.io';
	const paramKey = key => experiences ? key : 'tq-' + key;
	let entries = [];
	const selected = new Map();
	const page = root.dataset.eventPage;
	const params = new URLSearchParams(location.search);
	const dates = listingDates(controls, sdk, params, apply);
	if (page) {
		if (demoSamples) examples.closest('label').hidden = false;
		examples.checked = demoSamples ? params.get('tqSamples') !== '0' : !demo && params.get('tqSamples') === '1';
		for (const { dataset: { filter } } of groups) {
			const values = params.getAll(paramKey(filter));
			selected.set(filter, new Set(experiences ? values.flatMap(value => value.split(',')) : values));
		}
	}

	// Keep only applied selections, never an arbitrary return URL or login parameters.
	function updateLinks() {
		const current = new URL(location.href);
		const detail = new URL(page, location.origin);
		if (params.get('env') === 'local') detail.searchParams.set('env', 'local');
		if (experiences) detail.searchParams.set('tqListing', 'experiences');
		for (const url of [current, detail]) {
			dates?.write(url.searchParams);
			url.searchParams.delete('tqSamples');
			if (demoSamples && !examples.checked) url.searchParams.set('tqSamples', '0');
			if (!demo && examples.checked) url.searchParams.set('tqSamples', '1');
			for (const group of groups) {
				const key = group.dataset.filter;
				url.searchParams.delete(paramKey(key));
				for (const value of selected.get(key) || []) url.searchParams.append(paramKey(key), value);
			}
		}
		if (current.href !== location.href) history.replaceState(history.state, '', current);
		for (const entry of entries) {
			const { article, item, list } = entry;
			const link = article.querySelector('[data-view-event]');
			if (!link || list.kind !== 'events') continue;
			detail.searchParams.set('flow', list.flow);
			detail.searchParams.set('categoryId', item.id);
			const firstDate = dates?.firstDate(entry);
			if (firstDate) detail.searchParams.set('tqDay', firstDate);
			else detail.searchParams.delete('tqDay');
			link.href = detail.href;
			link.setAttribute('aria-label', 'View event for ' + item.name.trim());
			link.hidden = false;
		}
	}

	function apply() {
		if (page) updateLinks();
		const active = [...selected].filter(([, values]) => values.size);
		let visible = 0;
		for (const entry of entries) {
			const { article, facets } = entry;
			// Match any checked value within a group and every active group.
			article.hidden = (dates && !dates.includes(entry)) || active.some(([field, values]) =>
				!facets[field].some(value => values.has(value)));
			if (!article.hidden) visible++;
		}
		if (entries.length && (dates?.pending || dates?.error)) {
			status.textContent = dates.pending ? 'Checking availability…' : 'Date filter incomplete.';
			empty.hidden = true;
			return;
		}
		const failed = lists.filter(list => list.failed).length;
		status.textContent = visible + ' of ' + entries.length + (entries.length === 1 ? ' listing · ' : ' listings · ') +
			(lists.length - failed) + ' of ' + lists.length + (lists.length === 1 ? ' flow loaded' : ' flows loaded') +
			(failed ? ' · Results incomplete' : '') + (examples.checked ? ' · Sample labels on' : '');
		if (demo) {
			status.textContent = visible + (visible === 1 ? ' event' : ' events') +
				(failed ? ' · Some destinations could not be loaded.' : '');
		}
		empty.hidden = visible > 0;
		empty.textContent = entries.length ? 'No matching listings. Change your filters or clear all.'
			: failed ? 'No results loaded. Retry the failed flows.' : 'No listings returned.';
	}

	function buildFilters(changeLabelsOnly) {
		for (const group of groups) {
			const key = group.dataset.filter;
			if (changeLabelsOnly && !group.hasAttribute('data-labels')) continue;
			const values = new Map();
			for (const { facets } of entries) {
				for (const term of facets[key]) values.set(term, (values.get(term) || 0) + 1);
			}
			const active = new Set();
			const applied = new Set(Array.from(selected.get(key) || [], normal));
			const choices = group.querySelector('[data-options]');
			choices.replaceChildren();
			if (demo) values.delete('Unclassified');
			if (demo) group.hidden = !values.size;
			if (key === 'format') group.hidden = values.size < 2;
			if (values.size === 1 && values.has('Unclassified')) {
				choices.textContent = 'No matching labels in the catalogue.';
				selected.delete(key);
				continue;
			}
			for (const value of [...values.keys()].sort((a, b) => a.localeCompare(b))) {
				const label = document.createElement('label');
				const input = document.createElement('input');
				input.type = 'checkbox';
				input.value = value;
				input.checked = !group.hidden && applied.has(normal(value));
				if (input.checked) active.add(value);
				label.append(input, value + ' (' + values.get(value) + ')');
				choices.append(label);
			}
			selected.set(key, active);
		}
		if (!changeLabelsOnly) dates?.check(entries, selected.get('destination'), true);
		apply();
	}

	function classify(changeLabelsOnly = false) {
		for (const entry of entries) {
			const { article, options, list, item, facets } = entry;
			const tags = options.flatMap(service => service.tags || []);
			const sample = examples.checked && (samples.get(item.id) ??
				(demoSamples && list.kind === 'events' ? demoLabels(item.name) : undefined));
			article.querySelector('[data-classification]').textContent = classified.map(({ key, vocab }) => {
				facets[key] = labels(key, [...tags, ...split(list[key])], vocab, sample?.[key]);
				if (demo && facets[key][0] === 'Unclassified') return '';
				return key[0].toUpperCase() + key.slice(1) + ' · ' + facets[key].join(', ');
			}).filter(Boolean).join('\n');
		}
		buildFilters(changeLabelsOnly);
	}

	controls.querySelector('[data-apply]').onclick = () => {
		for (const group of groups) {
			const checked = group.querySelectorAll('input:checked');
			selected.set(group.dataset.filter, new Set([...checked].map(input => input.value)));
		}
		dates?.check(entries, selected.get('destination'));
		apply();
	};
	controls.querySelector('[data-clear]').onclick = () => {
		for (const input of controls.querySelectorAll('[data-filter] input')) input.checked = false;
		selected.clear();
		dates?.clear();
		apply();
	};
	examples.onchange = () => {
		// The tag vocabulary changes with this toggle. Retain the other draft filters.
		for (const { key } of classified) selected.delete(key);
		classify(true);
	};

	function loading() {
		dates?.reset();
		controls.disabled = true;
		empty.hidden = true;
		entries = [];
		grid.replaceChildren();
		report.replaceChildren();
		for (const group of groups) group.querySelector('[data-options]').replaceChildren();
	}

	function show(started) {
		const notes = [...warnings];
		const seen = new Set();
		const destinations = new Map();
		// Retain configuration order even when requests finish out of order.
		for (const list of lists) {
			const name = list.label || list.flow;
			if (list.failed) {
				notes.push(name + ' · Failed to load');
				continue;
			}
			notes.push(name + ' · ' + list.serviceCount + (list.serviceCount === 1 ? ' service / ' : ' services / ') +
				list.cards.length + (list.cards.length === 1 ? ' card / ' : ' cards / ') + list.ms + ' ms' +
				(list.unlinked ? ' · Unlinked services omitted: ' + list.unlinked : ''));
			for (const { item, options, article } of list.cards) {
				const event = list.kind === 'events';
				const places = new Set(options.map(service => {
					const loc = service.location;
					const label = list.destination || loc?.name || 'Unknown destination';
					const id = loc?.id || label;
					if (!destinations.has(id)) destinations.set(id, label);
					return destinations.get(id);
				}));
				const facets = { destination: [...places], format: [event ? 'Event' : 'Appointment'] };
				// Distinct flows may offer the same ID with different prices or access.
				const key = list.kind + '/' + item.id;
				if (seen.has(key)) notes.push('Repeated ID across flows · ' + item.name + ' · Check pricing and access before merging.');
				seen.add(key);
				article.dataset.sourceFlow = list.flow;
				article.querySelector('[data-place]').textContent = facets.destination.join(', ');
				entries.push({ list, item, options, article, facets });
			}
		}
		grid.replaceChildren(...entries.map(entry => entry.article));
		classify();
		controls.disabled = false;
		const elapsed = Math.round(performance.now() - started);
		report.textContent = ['Last load to render · ' + elapsed + ' ms (excludes images)', ...notes].join('\n');
	}

	return { lists, loading, show };
}
