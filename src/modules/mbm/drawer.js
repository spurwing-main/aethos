import { addDays, bindCalendar, dateKey } from './calendar.js';

const includedModes = new Set(['booking-enabled', 'message-only']);
const order = (row) => (Number.isFinite(row.order) ? row.order : Infinity);
const byOrder = (a, b) => order(a) - order(b) || a.key.localeCompare(b.key, 'en');
const textValue = (value) => (typeof value === 'string' ? value.trim() : '');
const today = () => addDays(new Date(), 0);
let instance = 0;

function prepareCatalogue({ context = {}, destinations, restaurants }) {
	const locations = [...destinations].sort(byOrder);
	const byDestination = new Map(locations.map((destination) => [destination.key, destination]));
	const hotels = new Map(locations.filter((row) => row.stay).map((row) => [row.key, row]));
	const dining = new Map(
		restaurants
			.filter((venue) => includedModes.has(venue.mode) && byDestination.has(venue.destinationKey))
			.map((venue) => [venue.key, venue]),
	);
	const { kind, restaurantKey, destinationKey } = context;
	const pageVenue = kind === 'dining' ? dining.get(restaurantKey) : null;
	const boundDestination = ['destination', 'room', 'dining'].includes(kind)
		? byDestination.get(destinationKey)
		: null;
	const pageDestination =
		boundDestination ?? (pageVenue ? byDestination.get(pageVenue.destinationKey) : null);
	const defaultRestaurant = pageVenue?.destinationKey === pageDestination?.key ? pageVenue?.key ?? '' : '';
	const defaultHotel = hotels.has(pageDestination?.key) ? pageDestination.key : '';
	const orderedDestinations = locations.filter((destination) => destination !== pageDestination);
	if (pageDestination) orderedDestinations.unshift(pageDestination);
	return {
		hotels,
		dining,
		orderedDestinations,
		pageDestination,
		defaultRestaurant,
		defaultHotel,
		defaultTab: kind === 'dining' ? 1 : 0,
	};
}

function readPanel(form) {
	return {
		form,
		fields: form.elements,
		dates: form.querySelector('[data-mbm-dates]'),
		status: form.querySelector('[data-mbm-status]'),
		submit: form.querySelector('button[type="submit"]'),
		contact: form.querySelector('[data-mbm-contact]'),
		message: form.querySelector('[data-mbm-message]'),
	};
}

function scopeIds(dialog) {
	const prefix = 'mbm-' + ++instance + '-';
	for (const element of dialog.querySelectorAll('[id], [for], [aria-labelledby], [aria-controls]')) {
		if (element.id) element.id = prefix + element.id;
		for (const name of ['for', 'aria-labelledby', 'aria-controls']) {
			if (element.hasAttribute(name)) element.setAttribute(name, prefix + element.getAttribute(name));
		}
	}
	dialog.setAttribute('aria-labelledby', prefix + dialog.getAttribute('aria-labelledby'));
}

function diningTimeOptions(component) {
	const toMinutes = (value) => {
		const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value?.trim() ?? '');
		return time ? Number(time[1]) * 60 + Number(time[2]) : null;
	};
	const defaultStart = 7 * 60;
	const defaultEnd = 23 * 60;
	let start = toMinutes(component?.getAttribute('data-mbm-restaurant-time-start')) ?? defaultStart;
	let end = toMinutes(component?.getAttribute('data-mbm-restaurant-time-end')) ?? defaultEnd;
	if (start > end) {
		start = defaultStart;
		end = defaultEnd;
	}
	const step = 30;
	return Array.from({ length: Math.floor((end - start) / step) + 1 }, (_, index) => {
		const minutes = start + index * step;
		const hour = String(Math.floor(minutes / 60)).padStart(2, '0');
		const minute = String(minutes % 60).padStart(2, '0');
		return hour + ':' + minute;
	});
}

function setDiningOptions(field, values, selected, prompt) {
	let select = field;
	if (field instanceof HTMLInputElement) {
		select = field.ownerDocument.createElement('select');
		const inputAttributes = ['type', 'inputmode', 'min', 'max', 'step', 'value'];
		for (const { name, value } of field.attributes) {
			if (!inputAttributes.includes(name)) select.setAttribute(name, value);
		}
		field.replaceWith(select);
	}
	const options = values.map((value) => new Option(value, value, value === selected, value === selected));
	if (prompt) options.unshift(new Option(prompt, '', true, true));
	select.replaceChildren(...options);
}

export function mountBookingModal(root, { catalogue, calendarTemplate, validateDiningUrl, onSubmit }) {
	const dialog = root?.querySelector('[data-mbm-dialog]');
	const tablist = dialog?.querySelector('[role="tablist"]');
	const tabs = Array.from(tablist?.querySelectorAll('[role="tab"]') ?? []);
	const closeButton = dialog?.querySelector('[data-mbm-close]');
	if (
		!dialog?.showModal ||
		!closeButton ||
		tabs.length !== 2 ||
		!calendarTemplate?.content ||
		!Array.isArray(catalogue?.destinations) ||
		!Array.isArray(catalogue?.restaurants) ||
		typeof validateDiningUrl !== 'function' ||
		typeof onSubmit !== 'function' ||
		!root.matches('[hidden][inert]')
	)
		return null;
	const forms = tabs.map((tab) => dialog.querySelector('#' + CSS.escape(tab.getAttribute('aria-controls'))));
	if (forms.some((form) => !(form instanceof HTMLFormElement))) return null;
	const [stay, dining] = forms.map(readPanel);
	const { time: timeField, guests: guestsField } = dining.fields;
	if (
		!stay.dates?.querySelector('.mbm-date[name="checkIn"]') ||
		!stay.dates?.querySelector('.mbm-date[name="checkOut"]') ||
		!dining.dates?.querySelector('.mbm-date[name="date"]')
	)
		return null;
	if (
		!(stay.fields.hotel instanceof HTMLSelectElement) ||
		!(dining.fields.restaurant instanceof HTMLSelectElement) ||
		!dining.contact ||
		[timeField, guestsField].some(
			(field) => !(field instanceof HTMLInputElement || field instanceof HTMLSelectElement),
		) ||
		[stay, dining].some(
			(panel) =>
				!panel.dates?.querySelector('.mbm-calendar') ||
				!panel.status ||
				!panel.submit ||
				[...panel.dates.querySelectorAll('.mbm-date')].some(
					(button) => !button.querySelector('.mbm-date-value'),
				),
		)
	)
		return null;
	const diningTimes = diningTimeOptions(root.closest('[data-mbm-shared]'));
	const diningGuests = Array.from({ length: 20 }, (_, index) => String(index + 1));
	setDiningOptions(timeField, diningTimes, '', 'Select time');
	setDiningOptions(guestsField, diningGuests, '2');
	const { time, guests } = dining.fields;
	const timingPair = time.closest('.mbm-pair');
	const timingControls = timingPair?.contains(guests)
		? [timingPair]
		: [time.closest('.mbm-field') ?? time, guests.closest('.mbm-field') ?? guests];
	const diningBookingControls = [dining.dates, ...timingControls, dining.submit];
	const data = prepareCatalogue(catalogue);
	for (const destination of data.orderedDestinations) {
		if (data.hotels.has(destination.key))
			stay.fields.hotel.add(new Option(destination.label, destination.key));
	}
	const labelCounts = new Map();
	for (const venue of data.dining.values()) {
		labelCounts.set(venue.label, (labelCounts.get(venue.label) ?? 0) + 1);
	}
	for (const destination of data.orderedDestinations) {
		const venues = [...data.dining.values()]
			.filter((venue) => venue.destinationKey === destination.key)
			.sort(byOrder);
		if (!venues.length) continue;
		const group = document.createElement('optgroup');
		group.label = destination.label;
		for (const venue of venues) {
			const location = destination.label.replace(/^Aethos /, '');
			const label = labelCounts.get(venue.label) > 1 ? venue.label + ' · ' + location : venue.label;
			group.append(new Option(label, venue.key));
		}
		dining.fields.restaurant.append(group);
	}
	const approvedDining = new Set(
		[...data.dining.values()]
			.filter(
				(venue) =>
					venue.mode === 'booking-enabled' && textValue(venue.sevenRoomsUrl) && validateDiningUrl(venue),
			)
			.map((venue) => venue.key),
	);
	let values = {};
	let activeTab;
	let opener;
	let backdropDown = false;
	const panels = [stay, dining];
	const calendars = panels.map((panel) =>
		bindCalendar(panel.dates, calendarTemplate, {
			getValue: (name) => values[name],
			getOpeningDate: (name) =>
				panel === stay && (name === 'checkIn' || !values.checkIn)
					? data.hotels.get(stay.fields.hotel.value)?.stay.reopeningDate
					: null,
			getMinimum: (name) => (name === 'checkOut' && values.checkIn ? addDays(values.checkIn, 1) : today()),
			onChange(name, value) {
				values[name] = value;
				if (name === 'checkIn' && values.checkOut && (!value || values.checkOut <= value))
					values.checkOut = null;
				refresh();
			},
		}),
	);
	function staySearch() {
		const hotel = data.hotels.get(stay.fields.hotel.value);
		const { checkIn, checkOut } = values;
		if (
			!hotel ||
			hotel.stay.paused === true ||
			!checkIn ||
			!checkOut ||
			checkIn < today() ||
			checkOut <= checkIn
		)
			return null;
		return {
			type: 'stay',
			destinationKey: hotel.key,
			propertyId: hotel.stay.propertyId,
			checkIn: dateKey(checkIn),
			checkOut: dateKey(checkOut),
		};
	}
	function restaurantSearch() {
		const venue = data.dining.get(dining.fields.restaurant.value);
		const { time, guests } = dining.fields;
		if (
			!approvedDining.has(venue?.key) ||
			!values.date ||
			values.date < today() ||
			!time.validity.valid ||
			!guests.validity.valid ||
			!diningTimes.includes(time.value) ||
			!diningGuests.includes(guests.value)
		)
			return null;
		return {
			type: 'restaurant',
			restaurantKey: venue.key,
			destinationKey: venue.destinationKey,
			date: dateKey(values.date),
			time: time.value,
			guests: Number(guests.value),
			sevenRoomsUrl: venue.sevenRoomsUrl,
		};
	}
	function stayStatus(hotel, ready) {
		const contextNotice = data.defaultHotel ? '' : data.pageDestination?.message;
		const notice = textValue(hotel ? hotel.message : contextNotice);
		if (hotel?.stay.issue) return 'Online booking is unavailable for this hotel.';
		if (hotel?.stay.paused === true) return notice || 'Hotel bookings are temporarily paused.';
		const instruction = ready
			? ''
			: hotel
				? 'Select check-in and check-out dates.'
				: 'Select a hotel and your stay dates.';
		return [notice, instruction].filter(Boolean).join(' ');
	}
	function diningStatus(venue, ready) {
		if (!venue) return 'Select a restaurant, date, time and number of guests.';
		const hasRichMessage = Boolean(dining.message && venue.messageFragment);
		const textMessage = hasRichMessage ? '' : textValue(venue.message);
		const unavailable = 'Online booking is unavailable for this restaurant.';
		if (venue.mode === 'message-only') return hasRichMessage ? '' : textMessage || unavailable;
		const instruction = approvedDining.has(venue.key)
			? ready
				? ''
				: 'Select a date, time and a guest count of at least one.'
			: unavailable;
		return [textMessage, instruction].filter(Boolean).join(' ');
	}
	function setStatus(panel, message) {
		if (panel.status.textContent !== message) panel.status.textContent = message;
		panel.status.hidden = !message;
	}
	function showMessage(panel, fragment) {
		if (!panel.message || panel.currentMessage === fragment) return;
		panel.currentMessage = fragment;
		panel.message.replaceChildren(...(fragment ? [fragment.cloneNode(true)] : []));
		panel.message.hidden = !fragment;
	}
	function refresh() {
		calendars.forEach((calendar) => calendar.sync());
		const canStay = Boolean(staySearch());
		const canDine = Boolean(restaurantSearch());
		const hotel = data.hotels.get(stay.fields.hotel.value);
		setStatus(stay, stayStatus(hotel, canStay));
		showMessage(stay, (hotel ?? (!data.defaultHotel ? data.pageDestination : null))?.messageFragment);
		const venue = data.dining.get(dining.fields.restaurant.value);
		const messageOnly = venue?.mode === 'message-only';
		if (messageOnly) calendars[1].close();
		for (const control of diningBookingControls) control.hidden = messageOnly;
		setStatus(dining, diningStatus(venue, canDine));
		showMessage(dining, venue?.messageFragment);
		// Contact links in the current CMS are part of the sanitised message.
		dining.contact.hidden = true;
		stay.submit.disabled = !canStay;
		dining.submit.disabled = !canDine;
	}
	function activate(index, { focus = false } = {}) {
		calendars.forEach((calendar) => calendar.close());
		activeTab = index;
		tabs.forEach((tab, tabIndex) => {
			const selected = tabIndex === index;
			tab.setAttribute('aria-selected', String(selected));
			tab.tabIndex = selected ? 0 : -1;
			forms[tabIndex].hidden = !selected;
		});
		if (focus) tabs[index].focus();
	}
	function dismiss({ handoff = false } = {}) {
		calendars.forEach((calendar) => calendar.close());
		const target = opener;
		opener = null;
		backdropDown = false;
		dialog.toggleAttribute('data-mbm-handoff', handoff);
		dialog.close();
		dialog.inert = true;
		if (target?.isConnected) target.focus({ preventScroll: true });
	}
	tabs.forEach((tab, index) => tab.addEventListener('click', () => activate(index, { focus: true })));
	tablist.addEventListener('keydown', (event) => {
		const next = { ArrowLeft: 1 - activeTab, ArrowRight: 1 - activeTab, Home: 0, End: 1 };
		if (!Object.hasOwn(next, event.key)) return;
		event.preventDefault();
		event.stopPropagation();
		activate(next[event.key], { focus: true });
	});
	dialog.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && !event.defaultPrevented) {
			event.preventDefault();
			event.stopPropagation();
			if (!calendars[activeTab].close({ restore: true })) dismiss();
		}
		if (event.key !== 'Tab') return;
		const focusable = [...dialog.querySelectorAll('button, select, input, a[href]')].filter(
			(element) => element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[hidden]'),
		);
		const first = focusable.at(0);
		const last = focusable.at(-1);
		if (event.shiftKey && document.activeElement === first) {
			event.preventDefault();
			last?.focus();
		} else if (!event.shiftKey && document.activeElement === last) {
			event.preventDefault();
			first?.focus();
		}
	});
	dialog.addEventListener('cancel', (event) => {
		event.preventDefault();
		if (!calendars[activeTab].close({ restore: true })) dismiss();
	});
	closeButton.addEventListener('click', dismiss);
	function onBackdrop(event) {
		if (event.target !== dialog) return false;
		const bounds = dialog.getBoundingClientRect();
		return (
			event.clientX < bounds.left ||
			event.clientX >= bounds.right ||
			event.clientY < bounds.top ||
			event.clientY >= bounds.bottom
		);
	}
	dialog.addEventListener('pointerdown', (event) => {
		backdropDown = onBackdrop(event);
	});
	dialog.addEventListener('click', (event) => {
		if (backdropDown && onBackdrop(event)) dismiss();
		backdropDown = false;
		if (dialog.open && !event.target.closest('[data-mbm-dates]')) calendars[activeTab].close();
	});
	panels.forEach((panel, index) => {
		panel.form.addEventListener('input', refresh);
		panel.form.addEventListener('change', refresh);
		panel.form.addEventListener('submit', (event) => {
			event.preventDefault();
			if (!dialog.open || activeTab !== index) return;
			const payload = index === 0 ? staySearch() : restaurantSearch();
			refresh();
			if (!payload) return;
			dismiss({ handoff: true });
			onSubmit(payload);
		});
	});
	scopeIds(dialog);
	root.hidden = false;
	root.inert = false;
	return {
		open(trigger) {
			if (dialog.open || document.querySelector('dialog:modal')) return false;
			forms.forEach((form) => form.reset());
			values = {};
			stay.fields.hotel.value = data.defaultHotel;
			dining.fields.restaurant.value = data.defaultRestaurant;
			activate(data.defaultTab);
			refresh();
			opener = trigger;
			dialog.inert = false;
			dialog.removeAttribute('data-mbm-handoff');
			dialog.showModal();
			dialog.scrollTop = 0;
			tabs[activeTab].focus();
			return true;
		},
	};
}
