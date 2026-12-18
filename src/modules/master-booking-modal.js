import { readNativeCatalogue } from './mbm/catalogue.js';
import { mountBookingModal } from './mbm/drawer.js';
import { hotelchampOverlay } from './mbm/hotelchamp.js';
import { mountBookingService } from './mbm/service.js';
import { validateSevenRoomsUrl } from './mbm/sevenrooms.js';

// Preserve the original opt-in preview outside the Tiquo clone.
const coverage = new Map([
	['/', 'brand'],
	['/destinations/ericeira', 'destination'],
	['/rooms/ericeira-deluxe-room', 'room'],
	['/dining/milan-doping-dining', 'dining'],
	['/dining/milan-the-doping-mixology', 'dining'],
	['/dining/ericeira-onda-restaurant', 'dining'],
]);
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isDemoRequest(url, isClone) {
	const values = url.searchParams.getAll('mbm-demo');
	if (values.length) return values.length === 1 && values[0] === '1';
	// Temporary clone default. Set false in the clone head to return to opt-in.
	return isClone && window.aethosMbmDefault !== false;
}

function clonePageKind({ destination, room, dining }) {
	if (dining != null) return 'dining';
	if (room != null) return 'room';
	return destination ? 'destination' : 'brand';
}

function isGeneralBooking({ href, booking }) {
	if (href === '#') return !booking;
	return href === '#reservenow' && booking?.marker === true && Object.keys(booking.options).length === 0;
}

function pageContext(kind, { destination, room, dining }, destinations) {
	if (kind === 'brand') return !destination && room == null && dining == null ? { kind } : null;
	if (!destinations.has(destination)) return null;
	if (kind === 'room' && slug.test(room ?? '') && dining == null)
		return { kind, destinationKey: destination, roomKey: room };
	if (kind === 'dining' && slug.test(dining ?? '') && room == null) {
		return { kind, destinationKey: destination, restaurantKey: dining };
	}
	if (kind === 'destination' && room == null && dining == null) return { kind, destinationKey: destination };
	return null;
}

function single(root, selector) {
	const matches = root.querySelectorAll(selector);
	return matches.length === 1 ? matches[0] : null;
}

function validMount({ drawer, provider, calendar }) {
	if (
		!drawer?.matches('[hidden][inert]') ||
		!provider?.matches('[hidden][inert]') ||
		drawer.contains(provider) ||
		provider.contains(drawer) ||
		!calendar
	)
		return false;
	const serviceDialog = single(provider, 'dialog');
	const frame = serviceDialog && single(serviceDialog, 'iframe');
	return (
		serviceDialog?.showModal &&
		!serviceDialog.open &&
		frame?.matches('[hidden]:not([src]):not([srcdoc])') &&
		['h2', '[role="status"]', '[data-close]', '.mbm-service-actions', '[data-retry]', '[data-contact]'].every(
			(selector) => single(serviceDialog, selector),
		) &&
		['.mbm-days', '.mbm-month', '[data-month-step="-1"]', '.mbm-clear'].every((selector) =>
			single(calendar.content, selector),
		)
	);
}

// Register an optional handler on the existing booking path. Until the shared
// Webflow markup and catalogue are ready, HotelChamp owns every booking click.
export function initMasterBookingModal(doc = document) {
	const site = window.aethos;
	const url = new URL(window.location.href);
	const isClone = url.hostname === 'aethoshotels-tiquo.webflow.io';
	if (!isDemoRequest(url, isClone) || site.helpers.openMasterBookingModal) return;
	if (!isClone && !coverage.has(url.pathname)) return;

	const wrapper = single(doc, '.page-wrap');
	const shared = single(doc, '[data-mbm-shared]');
	const header = shared?.closest('.site-header');
	if (!wrapper || !shared?.matches('[hidden][inert]') || (!wrapper.contains(shared) && !header)) return;
	const drawer = single(shared, ':scope > [data-mbm-shared-drawer]');
	const provider = single(shared, ':scope > [data-mbm-shared-service]');
	const calendar = single(shared, 'template[data-mbm-shared-calendar]');
	if (!validMount({ drawer, provider, calendar })) return;

	const data = readNativeCatalogue(shared);
	if (!data?.catalogue.destinations.some((row) => row.stay) || !data.catalogue.restaurants.length) return;
	const attributes = {
		destination: wrapper.getAttribute('aethos-destination-slug'),
		room: wrapper.getAttribute('aethos-room-slug'),
		dining: wrapper.getAttribute('aethos-dining-slug'),
	};
	const kind = coverage.get(url.pathname) ?? clonePageKind(attributes);
	const context = pageContext(kind, attributes, data.destinationKeys);
	if (!context) return;

	let opener;
	const booking = mountBookingModal(drawer, {
		catalogue: { ...data.catalogue, context },
		calendarTemplate: calendar,
		validateDiningUrl: (record) => validateSevenRoomsUrl(record, data.approved),
		onSubmit(payload) {
			service.open(payload, { opener, contact: data.contacts.get(payload.restaurantKey) });
		},
	});
	if (!booking) return;
	const service = mountBookingService(provider, {
		background: header && !wrapper.contains(header) ? [wrapper, header] : wrapper,
		properties: data.properties,
		restaurants: data.approved,
		hotelchamp: {
			...hotelchampOverlay(doc),
			ensureLoaded: () => site.helpers.ensureHotelChampLoaded(),
			getIbe: () => window.__HC__?.ibe,
		},
		sevenRoomsConsent: window.aethosMbmSevenRoomsConsent,
	});

	// The header may itself become inert while the provider is open.
	doc.body.append(drawer, provider);
	provider.hidden = false;
	provider.inert = false;
	for (const row of data.catalogue.destinations) {
		if (row.stay?.issue) console.warn('[MBM] ' + row.stay.issue + ' for ' + row.key);
	}

	site.helpers.openMasterBookingModal = (target, trigger) => {
		const link = target?.closest?.('a[data-mbm-trigger="general"]');
		if (!link || !isGeneralBooking(trigger)) return false;
		if (service.isBusy()) return true;
		if (!booking.open(link)) return false;
		opener = link;
		return true;
	};
}
