import { localCalendarDate } from './booking-date.js';
import { addDays } from './calendar.js';
import { validateSevenRoomsUrl } from './sevenrooms.js';

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const hotelchampId = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
// Webflow can render either a label or the legacy option ID.
const modes = new Map([
	['booking enabled', 'booking-enabled'],
	['message only', 'message-only'],
	['hidden', 'hidden'],
	['online', 'booking-enabled'],
	['paused', 'message-only'],
	['walk-in', 'message-only'],
	['enquiry', 'message-only'],
	['excluded', 'hidden'],
	['28968de640d75659e8f4c1a43886501f', 'booking-enabled'],
	['58e44d750abe2acf11bba714204cafe9', 'message-only'],
	['17d99d4c6d947aa8dac109a14568a4ec', 'message-only'],
	['26047aa15c5d4424880cd1a9e5a864bd', 'message-only'],
	['89f360b65b6e5c1446c84ba87ed4d87a', 'hidden'],
]);
const messageTags = new Set(['p', 'br', 'strong', 'em', 'b', 'i', 'ul', 'ol', 'li', 'a']);
const blockedTags = 'script,style,iframe,object,embed,template,svg,math,audio,video,picture,img,link,form';
const contactBase = 'https://www.aethos.com/';
const cmsMonthNames = [
	'January', 'February', 'March', 'April', 'May', 'June',
	'July', 'August', 'September', 'October', 'November', 'December',
];

function hotelChoices(destinations) {
	const counts = new Map();
	for (const { propertyId } of destinations) {
		const id = propertyId?.trim().toLowerCase();
		if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
	}
	const choices = new Map();
	for (const { key, propertyId, enabled, reopeningDate } of destinations) {
		const id = propertyId?.trim();
		if (!id) continue;
		const issue = !hotelchampId.test(id)
			? 'malformed Hotelchamp ID'
			: counts.get(id.toLowerCase()) !== 1
				? 'ambiguous Hotelchamp ID'
				: null;
		choices.set(key, { propertyId: id, paused: enabled !== true || Boolean(issue), issue, reopeningDate });
	}
	return choices;
}

function safeHref(value) {
	if (!value || /[\\\x00-\x20\x7f]|%0[ad]/i.test(value)) return null;
	if (!/^(?:https:\/\/|mailto:|tel:|\/(?!\/))/i.test(value)) return null;
	try {
		const url = new URL(value, contactBase);
		if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
		const address = decodeURIComponent(url.pathname);
		if (url.protocol === 'mailto:' && /^[^\s@,?]+@[^\s@,?]+\.[^\s@,?]+$/.test(address)) return url.href;
		if (url.protocol === 'tel:' && /^\+?\d[\d(). -]+$/.test(address) && !url.hash && !url.search)
			return url.href;
	} catch {
		return null;
	}
	return null;
}

function cleanMessage(source, doc) {
	if (!source) return null;
	const fragment = doc.createDocumentFragment();
	function append(node, target) {
		if (node.nodeType === 3) {
			target.append(doc.createTextNode(node.textContent));
			return;
		}
		if (node.nodeType !== 1 || node.matches(blockedTags)) return;
		const name = node.localName;
		const href = name === 'a' ? safeHref(node.getAttribute('href')) : null;
		const element = messageTags.has(name) && (name !== 'a' || href) ? doc.createElement(name) : null;
		if (href) element.href = href;
		if (element) target.append(element);
		for (const child of node.childNodes) append(child, element ?? target);
	}
	for (const node of source.childNodes) append(node, fragment);
	return fragment.textContent.trim() ? fragment : null;
}

function uniqueRows(rows) {
	const keys = rows.map((row) => row.dataset.key);
	return keys.every((key) => slug.test(key ?? '')) && new Set(keys).size === keys.length;
}

function orderFrom(row) {
	const value = row.dataset.order?.trim();
	return value && Number.isFinite(Number(value)) ? Number(value) : null;
}

function readReopeningDate(value) {
	const text = value?.trim() ?? '';
	const [date, timestamp] = text.split('T');
	if (timestamp !== undefined && !Number.isFinite(Date.parse(text))) return null;
	const formatted = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(text);
	const key = formatted
		? [
				formatted[3],
				String(cmsMonthNames.indexOf(formatted[1]) + 1).padStart(2, '0'),
				formatted[2].padStart(2, '0'),
			].join('-')
		: date;
	// Preserve the CMS calendar day in the guest's calendar.
	const local = localCalendarDate(key);
	return local ? addDays(local, 0) : null;
}

function projectCatalogue(destinations, restaurants) {
	const stays = hotelChoices(destinations);
	const destinationRows = destinations.map(({ key, label, order, messageFragment }) => ({
		key,
		label,
		order,
		messageFragment,
		stay: stays.get(key),
	}));
	const properties = new Map(
		destinationRows
			.filter((row) => row.stay && !row.stay.paused)
			.map((row) => [row.key, row.stay.propertyId]),
	);
	const restaurantRows = [];
	const contacts = new Map();
	const approved = new Map();
	const destinationKeys = new Set(destinationRows.map((row) => row.key));
	for (const row of restaurants) {
		const { key, destinationKey, mode, messageFragment } = row;
		if (!mode || mode === 'hidden' || !destinationKeys.has(destinationKey)) continue;
		if (mode === 'booking-enabled') {
			// Derive the handoff only from the sanitised CMS record for this venue.
			const links = [...(messageFragment?.querySelectorAll('a[href]') ?? [])].filter((link) => {
				const url = new URL(link.href);
				return (
					link.textContent.trim() && ['mailto:', 'tel:'].includes(url.protocol) && !url.search && !url.hash
				);
			});
			if (links.length === 1) contacts.set(key, { label: links[0].textContent.trim(), url: links[0].href });
			const href = row.sevenRoomsUrl;
			if (href?.startsWith('https://www.sevenrooms.com/')) {
				approved.set(key, { destinationKey, href, venue: new URL(href).pathname.split('/')[2] });
				if (!validateSevenRoomsUrl(row, approved)) approved.delete(key);
			}
		}
		restaurantRows.push(mode === 'booking-enabled' ? row : { ...row, sevenRoomsUrl: null });
	}
	return {
		catalogue: { destinations: destinationRows, restaurants: restaurantRows },
		destinationKeys,
		properties,
		approved,
		contacts,
	};
}

function readCatalogue(destinations, restaurants, doc) {
	if (!destinations.length || !uniqueRows(destinations) || !uniqueRows(restaurants)) return null;
	if (
		[...destinations, ...restaurants].some(
			(row) => !row.dataset.label?.trim() || row.querySelectorAll('[data-mbm-copy]').length > 1,
		)
	)
		return null;

	const common = (row) => ({
		key: row.dataset.key,
		label: row.dataset.label.trim(),
		order: orderFrom(row),
		messageFragment: cleanMessage(row.querySelector('[data-mbm-copy]'), doc),
	});
	return projectCatalogue(
		destinations.map((row) => ({
			...common(row),
			propertyId: row.dataset.propertyId,
			enabled: row.dataset.enabled === 'true',
			reopeningDate: readReopeningDate(row.dataset.mbmReopeningDate),
		})),
		restaurants.map((row) => ({
			...common(row),
			destinationKey: row.dataset.destinationKey,
			mode: modes.get(row.dataset.mode?.trim().toLowerCase()),
			sevenRoomsUrl: row.dataset.sevenroomsUrl ?? null,
		})),
	);
}

function listRows(list, kind, marker) {
	if (!list?.matches('.w-dyn-list[data-mbm-list="' + kind + '"]') || list.children.length !== 1) return null;
	const items = list.firstElementChild;
	if (!items.matches('.w-dyn-items') || items.children.length > 100) return null;
	const rows = [...items.children].map((item) =>
		item.matches('.w-dyn-item') && item.children.length === 1 && item.firstElementChild.matches(marker)
			? item.firstElementChild
			: null,
	);
	return rows.every(Boolean) && list.querySelectorAll(marker).length === rows.length ? rows : null;
}

export function readNativeCatalogue(root) {
	const templates = root.querySelectorAll('template[data-mbm-catalogue]');
	if (templates.length !== 1 || !templates[0].matches('template[data-mbm-catalogue="1"]')) return null;
	const template = templates[0];
	if (
		template.parentElement !== root &&
		!(template.parentElement.matches('.w-embed') && template.parentElement.parentElement === root)
	)
		return null;
	if (template.content.children.length !== 2) return null;
	const [hotels, dining] = template.content.children;
	if (hotels.querySelector('[data-mbm-restaurant]') || dining.querySelector('[data-mbm-destination]'))
		return null;
	const destinations = listRows(hotels, 'destinations', '[data-mbm-destination]');
	const restaurants = listRows(dining, 'restaurants', '[data-mbm-restaurant]');
	if (!destinations || !restaurants) return null;
	return readCatalogue(destinations, restaurants, template.ownerDocument);
}
