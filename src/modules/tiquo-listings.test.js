import { afterEach, expect, it, vi } from 'vitest';
import { initTiquoListings } from './tiquo-listings.js';

const el = selector => document.querySelector(selector);
const cards = () => [...document.querySelectorAll('[data-results] article:not([hidden])')];
const titles = () => cards().map(card => card.querySelector('h3').textContent);
const select = value => el('input[value="' + value + '"]').click();
const loaded = () => vi.waitFor(() => expect(el('[data-controls]').disabled).toBe(false));

function start(flows, fetch, demo = false) {
	document.body.innerHTML = `<div data-aethos-listings>
		${flows.map(([id, kind]) => `<div data-flow="${id}" data-kind="${kind}"></div>`).join('')}
		<span data-sample="class" data-interest="Music" data-type="Programming"></span>
		<span data-sample="tour" data-interest="Culture" data-type="Experiences"></span>
		<fieldset data-controls>
			<div class="tql-facets">
			<fieldset data-filter="destination"><div data-options></div></fieldset>
			<fieldset data-filter="interest" data-labels="Music|Culture|Food and Drink"><div data-options></div></fieldset>
			<fieldset data-filter="type" data-labels="Experiences|Programming"><div data-options></div></fieldset>
			<fieldset data-filter="format"><div data-options></div></fieldset>
			</div>
			<label hidden><input type="checkbox" data-examples></label><button data-apply></button><button data-clear></button>
		</fieldset>
		<div role="status"></div><button data-retry></button><div data-report></div>
		<div data-results></div><p data-empty></p>
		<dialog><button></button><div data-booking></div></dialog>
		<template><article><img><p data-place></p><p class="tql-meta"></p><h3></h3>
			<p data-classification></p><details><p></p></details><ul></ul><button></button><a data-view-event></a>
		</article></template>
	</div>`;
	if (demo) {
		const root = el('[data-aethos-listings]');
		root.dataset.tqDemo = '';
		root.dataset.eventPage = '/tiquo/event';
	}
	let refresh;
	window.Tiquo = {
		ready: fn => fn(),
		onAuthStateChange(fn) { refresh = fn; fn(); },
		getFlowServices: fetch
	};
	initTiquoListings();
	return refresh;
}

afterEach(() => {
	history.replaceState(null, '', '/');
	vi.useRealTimers();
	document.body.replaceChildren();
	delete window.Tiquo;
});

it('checks member dates by destination, including midnight differences and restored ranges', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-12-21T23:30:00Z'));
	history.replaceState(null, '', '/tiquo/services?dateFrom=2026-12-21');
	start([['Rome','events'],['London','events']], async id => ({
		categories: [{ id, name: id, serviceIds: ['ticket'] }],
		services: [{ id: 'ticket', name: 'Member', location: { name: id, timezone: 'Europe/' + id } }]
	}), true);
	const get = window.Tiquo.getFlowAvailability = vi.fn(async (id, {dateFrom, dateTo}) => ({
		days: [...new Set([dateFrom, dateTo])].map(date => ({date, serviceIds: ['ticket']}))
	}));
	const ready = () => vi.waitFor(() => expect(el('[data-apply]').disabled).toBe(false));
	await loaded();
	await ready();
	expect(el('[data-from]').min).toBe('2026-12-21');
	expect(titles()).toEqual(['London']);
	expect(get.mock.calls).toEqual([['London', {dateFrom:'2026-12-21', dateTo:'2026-12-21', partySize:1}]]);
	el('[data-to]').value = '2026-12-22';
	el('[data-apply]').click();
	await ready();
	expect(titles()).toEqual(['Rome', 'London']);
	expect(get).toHaveBeenCalledWith('Rome', {dateFrom:'2026-12-22', dateTo:'2026-12-22', partySize:1});
	const link = new URL(cards()[0].querySelector('a').href);
	expect(Object.fromEntries(link.searchParams)).toMatchObject({
		dateFrom: '2026-12-21', dateTo: '2026-12-22', tqDay: '2026-12-22'
	});
	get.mockClear();
	select('London');
	el('[data-apply]').click();
	await ready();
	expect(get.mock.calls.map(([flow]) => flow)).toEqual(['London']);
	expect(titles()).toEqual(['London']);
	el('[data-clear]').click();
	expect(location.search).toBe('');
	expect(el('[data-from]').value).toBe('');
	expect(el('[data-to]').value).toBe('');
	expect(titles()).toEqual(['Rome', 'London']);
});

it('uses demo labels per missing field, preserving real ticket tags, filters and the catalogue', async () => {
	const catalogue = {
		currency: 'GBP',
		categories: [
			{ id: 'a', name: 'Dinner with DJs', serviceIds: ['a1','a2'] },
			{ id: 'b', name: 'Literary salon', serviceIds: ['b1'] }
		],
		services: [
			{ id: 'a1', name: 'Member', price: 0, location: london },
			{ id: 'a2', name: 'Guest', price: 10, location: london, tags: ['type:Programming'] },
			{ id: 'b1', name: 'Member', price: 0, location: london, tags: ['interest:Music'] }
		]
	};
	const original = JSON.stringify(catalogue);
	start([['a','events']], async () => catalogue, true);
	await loaded();
	expect(cards()[0].textContent).toContain('Food and Drink, Music');
	expect(cards()[0].textContent).toContain('Type · Programming');
	expect(cards()[1].textContent).not.toContain('Culture');
	select('Food and Drink');
	select('Programming');
	el('[data-apply]').click();
	expect(titles()).toEqual(['Dinner with DJs']);
	select('Music');
	el('[data-apply]').click();
	expect(titles()).toEqual(['Dinner with DJs', 'Literary salon']);
	el('[data-examples]').click();
	expect(el('input[value="Food and Drink"]')).toBeNull();
	expect(el('input[value="Music"]')).toBeTruthy();
	expect(el('input[value="Programming"]')).toBeTruthy();
	expect(JSON.stringify(catalogue)).toBe(original);
});

const london = { id: 'a', name: 'London' };
const events = {
	currency: 'GBP',
	categories: [{ id: 'class', name: 'Class', serviceIds: ['one', 'two', 'two'] }],
	services: [
		{ id: 'one', name: 'Member', price: 5, accessRestricted: true, location: london, tags: ['interest: Food & Drink'] },
		{ id: 'two', name: 'Guest', price: 9, location: london, tags: ['type:Experiences', 'Culture'] }
	]
};
const tour = { id: 'tour', name: 'Tour', price: 0, location: london };
const services = { currency: 'EUR', services: [tour, {
	id: 'lesson', name: 'Class', price: 20, location: { id: 'b', name: 'Lisbon' }
}] };

it('combines flows, keeps grouped tickets, currencies and stable order, and never refetches on filtering', async () => {
	const fetch = vi.fn(async id => id === 'a' ? events : services);
	start([['a','events'], ['b','services'], ['a','events']], fetch);
	await loaded();
	expect(titles()).toEqual(['Class', 'Tour', 'Class']);
	expect(cards()[0].querySelectorAll('li')).toHaveLength(2);
	expect(cards()[0].textContent).toMatch(/£5.*Restricted access|Restricted access.*£5/);
	expect(cards()[2].textContent).toContain('€20');
	expect(el('[data-report]').textContent).toContain('Repeated flow');
	select('London');
	expect(titles()).toHaveLength(3);
	el('[data-apply]').click();
	expect(titles()).toEqual(['Class', 'Tour']);
	select('Lisbon');
	select('Appointment');
	el('[data-apply]').click();
	expect(titles()).toEqual(['Tour', 'Class']);
	select('Experiences');
	el('[data-apply]').click();
	expect(titles()).toEqual([]);
	expect(el('[data-empty]').hidden).toBe(false);
	el('[data-clear]').click();
	expect(titles()).toHaveLength(3);
	expect(el('[data-empty]').hidden).toBe(true);
	expect(fetch).toHaveBeenCalledTimes(2);
});

it('matches tags across tickets, limits labels to the vocabulary and keeps examples opt-in', async () => {
	start([['a','events'],['b','services']], async id => id === 'a' ? events : services);
	await loaded();
	expect(el('input[value="Music"]')).toBeNull();
	expect(cards()[1].textContent).toContain('Unclassified');
	select('Food and Drink');
	select('Experiences');
	el('[data-apply]').click();
	expect(titles()).toEqual(['Class']);
	el('[data-examples]').click();
	expect(el('[role=status]').textContent).toContain('Sample labels on');
	expect(cards()[0].textContent).not.toContain('Music');
	expect(cards()[1].textContent).toContain('Culture');
	select('Culture');
	el('[data-apply]').click();
	expect(titles()).toEqual(['Class','Tour']);
	el('[data-examples]').click();
	expect(cards()[1].textContent).toContain('Unclassified');
});

it('keeps successful lists, retries only failed requests and flags repeated cross-flow IDs', async () => {
	const fetch = vi.fn().mockResolvedValueOnce(events).mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce(events);
	start([['a','events'],['b','events']], fetch);
	await loaded();
	expect(titles()).toEqual(['Class']);
	expect(el('[role=status]').textContent).toContain('incomplete');
	el('[data-retry]').click();
	await loaded();
	expect(fetch.mock.calls.flat()).toEqual(['a','b','b']);
	expect(cards().map(c => c.dataset.sourceFlow)).toEqual(['a','b']);
	expect(el('[data-report]').textContent).toContain('Repeated ID');
	expect(el('[data-retry]').hidden).toBe(true);
});

it('distinguishes empty catalogues from timeouts and hides redundant filters', async () => {
	vi.useFakeTimers();
	const plain = { ...events, services: events.services.map(s => ({ ...s, tags: [] })) };
	const fetch = vi.fn().mockResolvedValueOnce(plain)
		.mockResolvedValueOnce({ categories: [], services: [] })
		.mockReturnValueOnce(new Promise(() => {}));
	start([['a','events'],['b','events'],['c','events']], fetch);
	await vi.advanceTimersByTimeAsync(10000);
	expect(titles()).toEqual(['Class']);
	expect(el('[role=status]').textContent).toContain('2 of 3 flows loaded');
	expect(el('[data-report]').textContent).toContain('b · 0 services / 0 cards');
	expect(el('[data-report]').textContent).toContain('c · Failed to load');
	expect(el('[data-filter="format"]').hidden).toBe(true);
	expect(el('[data-filter="interest"]').textContent).toContain('No matching labels');
	expect(el('[data-retry]').hidden).toBe(false);
});

it('clears previous cards on auth changes and ignores late responses from older requests', async () => {
	let finish;
	const pending = new Promise(resolve => { finish = resolve; });
	const fetch = vi.fn().mockResolvedValueOnce(events).mockReturnValueOnce(pending)
		.mockResolvedValueOnce({categories:[], services:[]});
	const refresh = start([['a','events']], fetch);
	await loaded();
	refresh();
	expect(titles()).toEqual([]);
	refresh();
	await loaded();
	finish(events);
	await pending;
	expect(titles()).toEqual([]);
	expect(el('[data-empty]').textContent).toContain('No listings returned');
});
