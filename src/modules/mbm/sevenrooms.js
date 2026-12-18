import { isBookingDate } from './booking-date.js';

const origin = 'https://www.sevenrooms.com';
const modern = /^\/explore\/([a-z0-9_-]+)\/reservations\/create\/search\/?$/;
const legacy = /^\/reservations\/([a-z0-9_-]+)(?:\/[a-zA-Z0-9_-]+)?\/?$/;
const searchKeys = new Set([
	'date',
	'start_time',
	'party_size',
	'default_date',
	'default_time',
	'default_party_size',
	'defaultDate',
	'defaultTime',
	'defaultPartySize',
]);

function approvedRoute(key, destinationKey, href, approved) {
	const record = approved.get(key);
	if (
		!record ||
		record.destinationKey !== destinationKey ||
		href !== record.href ||
		typeof href !== 'string' ||
		!href.startsWith(origin + '/') ||
		/[\x00-\x20\x7f\\]/.test(href)
	)
		return null;
	const path = href.slice(origin.length).split(/[?#]/, 1)[0];
	const current = path.match(modern);
	const previous = path.match(legacy);
	const matched = current ?? previous;
	if (!matched || matched[1] !== record.venue) return null;
	return {
		url: new URL(href),
		names: current
			? ['date', 'start_time', 'party_size']
			: ['default_date', 'default_time', 'default_party_size'],
	};
}

export function validateSevenRoomsUrl(record, approved) {
	return Boolean(approvedRoute(record.key, record.destinationKey, record.sevenRoomsUrl, approved));
}

export function createSevenRoomsUrl(payload, approved) {
	const { restaurantKey, destinationKey, sevenRoomsUrl, date, time, guests } = payload;
	const route = approvedRoute(restaurantKey, destinationKey, sevenRoomsUrl, approved);
	if (
		!route ||
		!isBookingDate(date) ||
		typeof time !== 'string' ||
		!/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
		!Number.isSafeInteger(guests) ||
		guests < 1
	)
		return null;

	// Decode keys for matching. Keep the original bytes, duplicates and order of
	// every approved parameter that does not carry one of the three search fields.
	const existing = route.url.search
		.slice(1)
		.split('&')
		.filter((pair) => {
			const key = new URLSearchParams(pair).keys().next().value;
			return pair && !searchKeys.has(key);
		});
	const values = [date, time, String(guests)];
	const search = new URLSearchParams(route.names.map((name, index) => [name, values[index]]));
	route.url.search = [...existing, search.toString()].join('&');
	return route.url.href;
}
