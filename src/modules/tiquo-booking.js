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

export function renderTickets(ul, options, currency, event) {
	ul.replaceChildren();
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
}

export function createBookingDialog(dialog, sdk) {
	const booking = dialog.querySelector('[data-booking]');
	dialog.querySelector('button').onclick = () => dialog.close();
	dialog.addEventListener('close', () => {
		if (!dialog.open) booking.replaceChildren();
	});

	return async function openBooking(flow, item, event) {
		const host = document.createElement('div');
		if (dialog.open) return;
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
	};
}
