import { withTiquo } from './tiquo-sdk.js';

// Tiquo grouped listings — opt in with the test embed. Each flow declares
// whether its categories are events or its services are individual appointments.
function priceLabel(service, currency) {
	const price = service.effectivePrice ?? service.price;
	if (service.priceType === 'free' || price === 0) return 'Free';
	if (!Number.isFinite(price)) return 'Check price';
	try {
		return new Intl.NumberFormat(document.documentElement.lang || 'en-GB', {
			style: 'currency', currency: service.currency || currency
		}).format(price);
	} catch {
		return 'Check price';
	}
}

function mount(root, sdk) {
	const status = root.querySelector('[role="status"]');
	const retry = root.querySelector('[data-retry]');
	const template = root.querySelector('template');
	const dialog = root.querySelector('dialog');
	const booking = dialog.querySelector('[data-booking]');
	const lists = [...root.querySelectorAll('[data-flow]')].map(section => {
		const info = document.createElement('p');
		const grid = document.createElement('div');
		info.className = 'tql-info';
		grid.className = 'tql-grid';
		section.append(info, grid);
		return { info, grid, flow: section.dataset.flow, kind: section.dataset.kind };
	});
	let revision = 0;

	dialog.querySelector('button').onclick = () => dialog.close();
	dialog.addEventListener('close', () => {
		if (!dialog.open) booking.replaceChildren();
	});

	async function openBooking(flow, item, event) {
		const host = document.createElement('div');
		const title = item.name.trim();
		dialog.querySelector('.tql-meta').textContent = title;
		booking.replaceChildren(host);
		dialog.showModal();
		dialog.scrollTop = 0;
		const failed = () => { host.textContent = 'Booking could not load. Close and try again.'; };
		const options = { minHeight: '360px', autoResize: true, onError: failed };
		try {
			let frame;
			if (event) {
				// Keep the event fixed, but let Tiquo offer all eligible ticket types.
				const url = new URL('https://book.tiquo.app/embed/' + encodeURIComponent(flow));
				url.searchParams.set('categoryId', item.id);
				url.searchParams.set('lockCategory', 'true');
				frame = await sdk.embedCustomerFlow(url.href, host, options);
			} else {
				frame = await sdk.embedServiceBooking(flow, item.id, host, options);
			}
			if (frame) frame.title = 'Book ' + title;
		} catch {
			failed();
		}
	}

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
		article.querySelector('.tql-meta').textContent = event
			? 'Event · ' + options.length + (options.length === 1 ? ' ticket type' : ' ticket types')
			: 'Appointment';
		const text = item.description?.trim() || item.shortDescription?.trim();
		if (text) article.querySelector('details p').textContent = text;
		else article.querySelector('details').remove();

		const ul = article.querySelector('ul');
		ul.setAttribute('aria-label', event ? 'Ticket types' : 'Appointment details');
		for (const service of options) {
			const row = document.createElement('li');
			row.className = 'tql-ticket';
			row.dataset.serviceId = service.id;
			const label = document.createElement('span');
			label.textContent = event ? service.name.trim()
				: service.duration ? service.duration + ' ' + (service.durationType || 'minutes') : 'Price';
			if (service.accessRestricted) {
				const note = document.createElement('small');
				note.textContent = 'Restricted access';
				label.append(note);
			}
			const price = document.createElement('span');
			price.textContent = priceLabel(service, currency);
			row.append(label, price);
			ul.append(row);
		}
		const button = article.querySelector('button');
		button.setAttribute('aria-label', 'Open booking for ' + name);
		button.onclick = () => openBooking(list.flow, item, event);
		return article;
	}

	function render(list, catalog) {
		const services = new Map(catalog.services.map(s => [s.id, s]));
		const cards = new Map();
		const linked = new Set();
		if (list.kind === 'events') {
			for (const category of catalog.categories) {
				const tickets = [...new Set(category.serviceIds)].map(id => services.get(id)).filter(Boolean);
				if (!tickets.length) continue;
				cards.set(category.id, card(list, category, tickets, catalog.currency));
				tickets.forEach(ticket => linked.add(ticket.id));
			}
		} else if (list.kind === 'services') {
			for (const service of services.values()) {
				cards.set(service.id, card(list, service, [service], catalog.currency));
			}
		} else {
			throw new Error('Unknown listing type');
		}
		list.grid.replaceChildren(...cards.values());
		list.info.textContent = cards.size
			? cards.size + (cards.size === 1 ? ' card' : ' cards') + ' · ' + services.size + (services.size === 1 ? ' service' : ' services')
			: 'No listings returned.';
		if (list.kind === 'events' && linked.size < services.size) {
			list.info.textContent += ' Unlinked services omitted: ' + (services.size - linked.size) + '.';
		}
	}

	function load(targets) {
		const current = ++revision;
		if (dialog.open) dialog.close();
		retry.hidden = true;
		status.textContent = 'Loading listings…';
		for (const list of targets) {
			list.grid.replaceChildren();
			list.info.textContent = 'Loading…';
			list.failed = false;
		}
		Promise.all(targets.map(async list => {
			try {
				const catalog = await sdk.getFlowServices(list.flow);
				if (current === revision) render(list, catalog);
			} catch {
				if (current !== revision) return;
				list.failed = true;
				list.info.textContent = 'This list could not load.';
			}
		})).then(() => {
			if (current !== revision) return;
			const count = lists.reduce((sum, list) => sum + list.grid.childElementCount, 0);
			const failed = lists.filter(list => list.failed);
			status.textContent = count + (count === 1 ? ' listing' : ' listings') +
				' across ' + (lists.length - failed.length) + ' of ' + lists.length + ' flows loaded.';
			retry.hidden = !failed.length;
		});
	}
	retry.onclick = () => load(lists.filter(list => list.failed));
	// The SDK immediately supplies the current viewer, then reports auth changes.
	sdk.onAuthStateChange(() => load(lists));
}

export function initTiquoListings(scope = document) {
	for (const root of scope.querySelectorAll('[data-aethos-listings]')) {
		if (root.dataset.mounted || !root.querySelector('[data-flow]')) continue;
		if (!root.querySelector('template') || !root.querySelector('[role="status"]') ||
			!root.querySelector('[data-retry]') || !root.querySelector('dialog button') ||
			!root.querySelector('dialog [data-booking]')) continue;
		withTiquo(root, '[role="status"]', sdk => {
			root.dataset.mounted = 'true';
			mount(root, sdk);
		});
	}
}
