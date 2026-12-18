import { createBookingDialog, renderTickets } from './tiquo-booking.js';
import { withTiquo } from './tiquo-sdk.js';
import { combinedListings } from './tiquo-listing-filters.js';

// Tiquo grouped listings — opt in with the test embed. Each flow declares
// whether its categories are events or its services are individual appointments.
function mount(root, sdk) {
	const status = root.querySelector('[role="status"]');
	const retry = root.querySelector('[data-retry]');
	const template = root.querySelector('template');
	const dialog = root.querySelector('dialog');
	const openBooking = dialog && createBookingDialog(dialog, sdk);
	const combined = root.querySelector('[data-results]') ? combinedListings(root, sdk) : null;
	const lists = combined?.lists ?? [...root.querySelectorAll('[data-flow]')].map(section => {
		const info = document.createElement('p');
		const grid = document.createElement('div');
		info.className = 'tql-info';
		grid.className = 'tql-grid';
		section.append(info, grid);
		return { info, grid, flow: section.dataset.flow, kind: section.dataset.kind };
	});
	let revision = 0;

	function card(list, item, options, currency) {
		const event = list.kind === 'events';
		const article = template.content.firstElementChild.cloneNode(true);
		article.dataset[event ? 'categoryId' : 'serviceId'] = item.id;
		const img = article.querySelector('img');
		const src = item.image || item.images?.[0] || options[0].image;
		if (src && /^https:\/\//i.test(src)) {
			img.onerror = () => { img.hidden = true; };
			img.src = src;
			img.hidden = false;
		}
		const name = item.name.trim();
		article.querySelector('h3').textContent = name;
		article.querySelector('.tql-meta:not([data-place])').textContent = event
			? 'Event · ' + options.length + (options.length === 1 ? ' ticket type' : ' ticket types')
			: 'Appointment';
		const text = item.description?.trim() || item.shortDescription?.trim();
		if (text) article.querySelector('details p').textContent = text;
		else article.querySelector('details').remove();

		renderTickets(article.querySelector('ul'), options, currency, event);
		const button = article.querySelector('button');
		if (button && openBooking) {
			button.setAttribute('aria-label', 'Open booking for ' + name);
			button.onclick = () => openBooking(list.flow, item, event);
		}
		return article;
	}

	function render(list, catalog) {
		const services = new Map(catalog.services.map(s => [s.id, s]));
		const cards = new Map();
		const linked = new Set();
		function add(item, options) {
			const article = card(list, item, options, catalog.currency);
			cards.set(item.id, { item, options, article });
		}
		if (list.kind === 'events') {
			for (const category of catalog.categories) {
				const tickets = [...new Set(category.serviceIds)].map(id => services.get(id)).filter(Boolean);
				if (!tickets.length) continue;
				add(category, tickets);
				tickets.forEach(ticket => linked.add(ticket.id));
			}
		} else if (list.kind === 'services') {
			for (const service of services.values()) {
				add(service, [service]);
			}
		} else {
			throw new Error('Unknown listing type');
		}
		if (combined) {
			list.cards = [...cards.values()];
			list.unlinked = list.kind === 'events' ? services.size - linked.size : 0;
			list.serviceCount = services.size;
			return;
		}
		list.grid.replaceChildren(...[...cards.values()].map(c => c.article));
		list.info.textContent = cards.size
			? cards.size + (cards.size === 1 ? ' card' : ' cards') + ' · ' + services.size + (services.size === 1 ? ' service' : ' services')
			: 'No listings returned.';
		if (list.kind === 'events' && linked.size < services.size) {
			list.info.textContent += ' Unlinked services omitted: ' + (services.size - linked.size) + '.';
		}
	}

	function load(targets) {
		const current = ++revision;
		const started = performance.now();
		if (dialog?.open) dialog.close();
		retry.hidden = true;
		status.textContent = 'Loading listings…';
		for (const list of targets) {
			if (combined) {
				list.cards = [];
				list.unlinked = list.serviceCount = 0;
			} else {
				list.grid.replaceChildren();
				list.info.textContent = 'Loading…';
			}
			list.failed = false;
		}
		combined?.loading();
		Promise.all(targets.map(async list => {
			const start = performance.now();
			let timer;
			try {
				// Don't let a single stalled catalogue block the entire combined list.
				const request = sdk.getFlowServices(list.flow);
				const catalog = combined ? await Promise.race([
					request,
					new Promise((_, reject) => {
						timer = setTimeout(() => reject(new Error('Flow timed out')), 10000);
					})
				]) : await request;
				if (current === revision) {
					list.ms = Math.round(performance.now() - start);
					render(list, catalog);
				}
			} catch {
				if (current !== revision) return;
				list.failed = true;
				if (!combined) list.info.textContent = 'This list could not load.';
			} finally {
				clearTimeout(timer);
			}
		})).then(() => {
			if (current !== revision) return;
			const failed = lists.filter(list => list.failed);
			retry.hidden = !failed.length;
			if (combined) {
				combined.show(started);
				return;
			}
			const count = lists.reduce((sum, list) => sum + list.grid.childElementCount, 0);
			status.textContent = count + (count === 1 ? ' listing' : ' listings') +
				' across ' + (lists.length - failed.length) + ' of ' + lists.length + ' flows loaded.';
		});
	}
	retry.onclick = () => load(lists.filter(list => list.failed));
	// The SDK immediately supplies the current viewer, then reports auth changes.
	sdk.onAuthStateChange(() => load(lists));
}

export function initTiquoListings(scope = document) {
	for (const root of scope.querySelectorAll('[data-aethos-listings]')) {
		if (root.dataset.mounted || !root.querySelector('[data-flow]')) continue;
		const template = root.querySelector('template');
		const details = root.dataset.eventPage && template?.content.querySelector('[data-view-event]');
		const booking = root.querySelector('dialog button') && root.querySelector('dialog [data-booking]');
		if (!template || !root.querySelector('[role="status"]') ||
			!root.querySelector('[data-retry]') || !(details || booking)) continue;
		withTiquo(root, '[role="status"]', sdk => {
			root.dataset.mounted = 'true';
			mount(root, sdk);
		});
	}
}
