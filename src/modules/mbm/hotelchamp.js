import { isBookingDate } from './booking-date.js';

function localCalendarDate(value) {
	if (!isBookingDate(value)) return null;
	const [year, month, day] = value.split('-').map(Number);
	const local = new Date(2000, 0, 1, 12);
	local.setFullYear(year, month - 1, day);
	return local.getFullYear() === year && local.getMonth() === month - 1 && local.getDate() === day
		? local
		: null;
}

export function hotelchampOptions(payload, properties) {
	const { destinationKey, propertyId, checkIn, checkOut } = payload;
	if (typeof propertyId !== 'string' || !propertyId.trim() || properties.get(destinationKey) !== propertyId)
		return null;
	const checkin = localCalendarDate(checkIn);
	const checkout = localCalendarDate(checkOut);
	return checkin && checkout && checkOut > checkIn ? { propertyId, checkin, checkout } : null;
}

export async function searchHotelchamp(options, adapter, { signal, retry }) {
	signal.throwIfAborted();
	const ready = await adapter.ensureLoaded({ retry });
	signal.throwIfAborted();
	const ibe = ready && adapter.getIbe();
	if (typeof ibe?.search !== 'function') throw new Error('Hotelchamp search is unavailable');
	ibe.search(options);
}
const stateSelector = '#hc-ibe-root[data-hc-ibe-widget-state]';
const released = new Set(['inactive', 'hidden', 'closed', 'minimised', 'finished']);

export function hotelchampOverlay(doc = document) {
	const state = () => doc.querySelector(stateSelector)?.getAttribute('data-hc-ibe-widget-state');
	return {
		isOpen: () => state() === 'visible',
		focusOverlay() {
			const host = doc.querySelector(stateSelector);
			if (!host || host.contains(doc.activeElement)) return;
			const controls = (host.shadowRoot ?? host).querySelectorAll("button:enabled, iframe, [tabindex='0']");
			[...controls].find((control) => control.getClientRects().length)?.focus({ preventScroll: true });
		},
		watch(report) {
			let previous;
			const update = () => {
				const current = state();
				if (current === previous) return;
				previous = current;
				if (current === 'visible') report(true);
				if (released.has(current)) report(false);
			};
			const observer = new MutationObserver(update);
			observer.observe(doc.body, {
				childList: true,
				subtree: true,
				attributes: true,
				attributeFilter: ['data-hc-ibe-widget-state'],
			});
			update();
			return () => observer.disconnect();
		},
	};
}
