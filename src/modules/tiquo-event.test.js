import { afterEach, expect, it, vi } from 'vitest';
import { initTiquoEvent } from './tiquo-event.js';

const el = s => document.querySelector(s);
const event = { id: 'concert', name: 'Concert', images: ['https://example.org/1', 'https://example.org/2'],
	description: 'Music & <em>more</em>', serviceIds: ['ticket', 'ticket', 'hidden'] };
const catalog = { currency: 'GBP', categories: [event], services: [
	{ id: 'other', name: 'Other event', price: 5 },
	{ id: 'ticket', name: 'Member', accessRestricted: true, price: 15, location: { name: 'London', timezone: 'Europe/London' } }
] };
const week = { days: Array.from({ length: 7 }, (_, i) => ({
	date: '2026-12-2' + i, serviceIds: i === 2 ? ['ticket'] : ['other']
})) };

function start(query = 'flow=one&categoryId=concert', overrides = {}) {
	history.replaceState(null, '', '/tiquo/event?' + query);
	document.body.innerHTML = `<section data-aethos-event>
		<a data-back href="/tiquo/services"></a><p data-state></p><button data-retry></button>
		<article hidden><h1></h1><p data-place></p><p data-copy></p>
		<figure><img><div data-gallery-nav><button data-prev-image></button><button data-next-image></button><span data-counter></span></div></figure>
		<ul data-tickets></ul><button data-book></button>
		<button data-prev-week></button><button data-next-week></button><button data-retry-week></button>
		<p data-range></p><p data-week-status></p><ul data-dates></ul></article>
		<dialog><button></button><span class="tql-meta"></span><div data-booking></div></dialog>
	</section>`;
	const dlg = el('dialog');
	dlg.showModal = () => { dlg.open = true; };
	dlg.close = () => { dlg.open = false; dlg.dispatchEvent(new Event('close')); };
	const sdk = {
		ready: fn => fn(), onAuthStateChange: fn => { sdk.refresh = fn; fn(); },
		getFlowServices: vi.fn(async () => catalog), getFlowAvailability: vi.fn(async () => week),
		embedCustomerFlow: vi.fn(), ...overrides
	};
	window.Tiquo = sdk;
	initTiquoEvent();
	return sdk;
}

afterEach(() => {
	document.body.replaceChildren();
	document.title = '';
	delete window.Tiquo;
	history.replaceState(null, '', '/');
});

it('matches the category, deduplicates visible tickets and locks the event without fixing a ticket', async () => {
	const sdk = start('flow=one&categoryId=concert&env=local&tq-destination=London&return=https://example.org&token=ignore');
	await vi.waitFor(() => expect(el('[data-dates]').childElementCount).toBe(1));
	expect(el('[data-dates]').textContent).toContain('22 Dec');
	expect(el('[data-back]').getAttribute('href')).toBe(location.origin + '/tiquo/services?tq-destination=London&env=local');
	expect(el('[data-copy]').children).toHaveLength(0);
	expect(el('[data-tickets]').childElementCount).toBe(1);
	expect(el('[data-tickets]').textContent).toContain('£15');
	expect(el('[data-tickets]').textContent).toContain('Restricted access');
	el('[data-next-image]').click();
	expect(el('img').src).toBe('https://example.org/2');
	el('img').dispatchEvent(new Event('error'));
	expect(el('img').src).toBe('https://example.org/1');
	expect(el('[data-gallery-nav]').hidden).toBe(true);
	expect(sdk.embedCustomerFlow).not.toHaveBeenCalled();
	el('[data-book]').click();
	expect(sdk.embedCustomerFlow.mock.calls[0][0]).toBe('https://book.tiquo.app/embed/one?categoryId=concert&lockCategory=true');
});

it('rejects incomplete or malformed links before making requests', () => {
	const sdk = start('flow=../other');
	expect(sdk.getFlowServices).not.toHaveBeenCalled();
	expect(el('[data-state]').textContent).toContain('listings');
});

it('removes the booking window and old details when a changed session has no matching tickets', async () => {
	const sdk = start();
	await vi.waitFor(() => expect(el('article').hidden).toBe(false));
	el('[data-book]').click();
	sdk.getFlowServices.mockResolvedValueOnce({ ...catalog, services: [] });
	await sdk.refresh();
	expect(el('dialog').open).toBe(false);
	expect(el('article').hidden).toBe(true);
	expect(el('[data-state]').textContent).toContain('unavailable');
	expect(sdk.getFlowAvailability).toHaveBeenCalledTimes(1);
});

it('treats a partial week as unknown and ignores a stale response after paging', async () => {
	let resolve;
	const pending = new Promise(done => { resolve = done; });
	const fetch = vi.fn().mockResolvedValueOnce({ ...week, partial: true })
		.mockReturnValueOnce(pending).mockResolvedValueOnce({ ...week, days: week.days.map(d => ({...d, serviceIds:['other']})) });
	start(undefined, { getFlowAvailability: fetch });
	await vi.waitFor(() => expect(el('[data-week-status]').textContent).toContain('Could not confirm'));
	el('[data-retry-week]').click();
	el('[data-next-week]').click();
	await vi.waitFor(() => expect(el('[data-week-status]').textContent).toContain('No dates'));
	resolve(week);
	await pending;
	await new Promise(done => setTimeout(done, 0));
	expect(el('[data-dates]').children).toHaveLength(0);
	const windows = fetch.mock.calls.map(([,options]) => options);
	expect(Date.parse(windows[2].dateFrom) - Date.parse(windows[0].dateFrom)).toBe(7 * 86400000);
});

it('returns to Members Events with the date range, without the individual match date', () => {
	start('flow=one&categoryId=concert&tq-type=Programming&dateFrom=2026-12-21&dateTo=2026-12-27&tqDay=2026-12-22');
	expect(el('[data-back]').href).toBe(location.origin + '/tiquo/services?tq-type=Programming&dateFrom=2026-12-21&dateTo=2026-12-27');
});

it('returns to the destination listing with its filters and omits tracking parameters', () => {
	start('flow=one&categoryId=concert&tqListing=experiences&category=Culture&vibe=Nature&_gl=ignored');
	expect(el('[data-back]').href).toBe(location.origin + '/tiquo/experiences?category=Culture&vibe=Nature');
});
