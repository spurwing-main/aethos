import { afterEach, expect, it, vi } from 'vitest';
import { initTiquoListings } from './tiquo-listings.js';
import { previewTiquoStyles } from './tiquo-styles.js';

const el = s => document.querySelector(s);
const shown = () => [...document.querySelectorAll('article:not([hidden]) h3')].map(h => h.textContent);
const apply = () => el('[data-apply]').click();
const ready = () => vi.waitFor(() => expect(el('[data-apply]').disabled).toBe(false));
async function setup(query = '') {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-10-24T23:30:00Z'));
	history.replaceState(null, '', '/tiquo/experiences?env=local' + query);
	document.body.innerHTML = `<section data-aethos-listings data-experiences data-event-page="/tiquo/event">
		<div data-flow="coast" data-kind="events"></div>
		<div data-sample="garden" data-category="Culture" data-vibe="Nature"></div>
		<fieldset data-controls disabled>
			<fieldset data-filter="category" data-labels="Culture|Wellbeing"><div data-options></div></fieldset>
			<fieldset data-filter="vibe" data-labels="Active|Calm|Nature"><div data-options></div></fieldset>
			<input data-examples type="checkbox"><input type="date" data-from><input type="date" data-to>
			<p data-date-message></p><button data-apply></button><button data-clear></button>
		</fieldset>
		<div role="status"></div><button data-retry></button><div data-report></div><div data-results></div><p data-empty></p>
		<template><article><img><p data-place></p><p class="tql-meta"></p><h3></h3><p data-match-date></p>
			<p data-classification></p><details><p></p></details><ul></ul><a data-view-event></a>
		</article></template></section>`;
	const location = { name: 'Coast', timezone: 'Europe/Lisbon' };
	window.Tiquo = {
		ready: fn => fn(), onAuthStateChange: fn => fn(),
		getFlowServices: vi.fn(async () => ({
			categories: [{ id: 'class', name: 'Yoga', serviceIds: ['guest','member'] },
				{ id: 'garden', name: 'Garden', serviceIds: ['public'] }],
			services: [
				{ id: 'guest', name: 'Guest', location, tags: ['category:Wellbeing', 'Active'] },
				{ id: 'member', name: 'Member', location, tags: ['vibe: Calm'] },
				{ id: 'public', name: 'General admission', location }
			]
		})),
		getFlowAvailability: vi.fn()
	};
	initTiquoListings();
	await vi.waitFor(() => expect(el('[data-controls]').disabled).toBe(false));
	return window.Tiquo.getFlowAvailability;
}

afterEach(() => {
	vi.useRealTimers();
	delete window.Tiquo;
	document.body.replaceChildren();
	document.head.querySelectorAll('link').forEach(link => link.remove());
	history.replaceState(null, '', '/');
});

it('scopes the catalogue, groups tickets and restores editorial prefilters independently of Tiquo category IDs', async () => {
	await setup('&category=wellbeing&vibe=Calm,Active&flow=ignored');
	expect(window.Tiquo.getFlowServices.mock.calls).toEqual([['coast']]);
	expect(shown()).toEqual(['Yoga']);
	expect(el('[data-from]').min).toBe('2026-10-25');
	expect(el('[value="Culture"]')).toBeNull();
	el('[data-examples]').click();
	el('[value="Culture"]').click();
	apply();
	expect(shown()).toEqual(['Garden']);
	const detail = new URL(el('article:not([hidden]) a').href);
	expect(detail.pathname).toBe('/tiquo/event');
	const query = detail.searchParams;
	expect(Object.fromEntries(query)).toMatchObject({ tqListing: 'experiences', flow: 'coast', categoryId: 'garden', category: 'Culture' });
	el('[data-clear]').click();
	expect(shown()).toEqual(['Yoga', 'Garden']);
	expect(window.Tiquo.getFlowServices).toHaveBeenCalledTimes(1);
});

it('checks inclusive venue dates in weekly windows and links to the first match', async () => {
	const get = await setup();
	el('[data-from]').value = '2026-10-25';
	el('[data-to]').value = '2026-11-01';
	get.mockResolvedValueOnce({ days: Array.from({length:7}, (_, i) => ({date: '2026-10-' + (25+i), serviceIds: ['other']})) })
		.mockResolvedValueOnce({days:[{date:'2026-11-01', serviceIds:['member']}]});
	apply();
	await ready();
	expect(get.mock.calls).toEqual([
		['coast', { dateFrom:'2026-10-25', dateTo:'2026-10-31', partySize:1 }],
		['coast', { dateFrom:'2026-11-01', dateTo:'2026-11-01', partySize:1 }]
	]);
	expect(shown()).toEqual(['Yoga']);
	expect(el('article a').href).toContain('tqDay=2026-11-01');
	el('[value="Active"]').click();
	apply();
	expect(get).toHaveBeenCalledTimes(2);
});

it('distinguishes errors from empty dates and discards stale results after Clear all', async () => {
	const get = await setup();
	el('[data-to]').value = '2026-10-25';
	apply();
	expect(el('[data-date-message]').textContent).toContain('start date');
	el('[data-from]').value = '2026-10-25';
	el('[data-to]').value = '2026-12-25';
	apply();
	expect(get).not.toHaveBeenCalled();
	el('[data-to]').value = '';
	get.mockResolvedValueOnce({partial:true});
	apply();
	await ready();
	expect(el('[data-date-message]').textContent).toContain('Could not verify');
	expect(el('[data-empty]').hidden).toBe(true);
	get.mockResolvedValueOnce({days:[{date:'2026-10-25', serviceIds:[]}]});
	apply();
	await ready();
	expect(el('[data-empty]').hidden).toBe(false);
	let resolve;
	get.mockReturnValueOnce(new Promise(done => { resolve = done; }));
	el('[data-from]').value = '2026-10-26';
	apply();
	el('[data-clear]').click();
	resolve({days:[{date:'2026-10-26', serviceIds:['public']}]});
	await new Promise(done => setTimeout(done,0));
	expect(shown()).toEqual(['Yoga', 'Garden']);
	expect(location.search).toBe('?env=local');
});

it('only disables the CSS pin after a local stylesheet loads', () => {
	const pin = document.createElement('link');
	pin.href = 'https://example.org/dist/styles.css';
	pin.rel = 'stylesheet';
	pin.dataset.aethosTiquoCss = '';
	pin.disabled = false;
	document.head.append(pin);
	previewTiquoStyles('https://example.org/dist/bundle.js');
	expect(el('[data-tiquo-preview]')).toBeNull();
	previewTiquoStyles('http://127.0.0.1:5508/bundle.js');
	el('[data-tiquo-preview]').dispatchEvent(new Event('error'));
	expect(pin.disabled).toBe(false);
	previewTiquoStyles('http://localhost:5509/bundle.js');
	expect(el('[data-tiquo-preview]').href).toBe('http://localhost:5509/styles.css');
	el('[data-tiquo-preview]').dispatchEvent(new Event('load'));
	expect(pin.disabled).toBe(true);
});
