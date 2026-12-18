import { afterEach, expect, it, vi } from 'vitest';
import { initListingLinks } from './listing-links.js';
import { initExperienceFilterLinks } from './experience-filter-links.js';
import { initListingVibes } from './listing-vibes.js';
import { initDestinationSocials } from './destination-socials.js';
import { initMap } from './map.js';
import { bootModules } from '../boot.js';
import { modules } from './index.js';

afterEach(() => {
	document.body.replaceChildren();
	document.documentElement.removeAttribute('data-modules-ready');
	window.history.replaceState(null, '', '/');
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

it('updates local listing links again after navigation injects content, preserving language, query and hash', () => {
	window.history.replaceState(null, '', '/fr/explore');
	const site = { helpers: { splitLanguagePath(pathname) {
		const prefix = pathname.match(/^\/(fr|it)(?=\/)/)?.[0] || '';
		return { prefix, path: pathname.slice(prefix.length) };
	} } };
	document.body.innerHTML = '<a aethos-destination-slug="milan" href="/listings/yoga%20class?cat=spa#time"></a>' +
		'<a aethos-destination-slug="milan" href="https://other.test/listings/foo"></a>';
	initListingLinks(document, site);
	document.body.insertAdjacentHTML('beforeend', '<a aethos-destination-slug="rome" href="/it/listings/walk"></a>');
	initListingLinks(document, site);
	expect([...document.links].map(link => link.getAttribute('href'))).toEqual([
		'/fr/listing?cat=spa&slug=yoga+class&dest=milan#time',
		'https://other.test/listings/foo',
		'/it/listing?slug=walk&dest=rome',
	]);
});

it('encodes the first three experience categories and respects the supplied root', () => {
	const block = '<div aethos-experience-category="Yoga, Food & Drink, Spa, Other" aethos-destination-slug="rome">' +
		'<div class="button"><a class="button_link" href="/original"></a></div></div>';
	document.body.innerHTML = block + '<main>' + block + '</main>';
	initExperienceFilterLinks(document.querySelector('main'));
	expect([...document.links].map(link => link.getAttribute('href'))).toEqual([
		'/original', '/destinations/rome/all-experiences?category=Yoga%2CFood%20%26%20Drink%2CSpa',
	]);
});

it('replaces destination footer socials only when CMS data exists', () => {
	document.body.innerHTML = '<div class="footer_menu is-socials"><div><a class="footer_link" href="/fallback">Original</a></div></div>';
	initDestinationSocials(document, {});
	expect(document.links[0].textContent).toBe('Original');
	const settings = { destinationInstagram: 'https://example.test/ig', destinationFacebook: 'https://example.test/fb' };
	initDestinationSocials(document, settings);
	initDestinationSocials(document, settings);
	expect([...document.links].map(a => [a.textContent, a.pathname, a.rel])).toEqual([
		['Facebook', '/fb', 'noopener'], ['Instagram', '/ig', 'noopener'],
	]);
});

it('starts CMS Filter after all listing tags settle, including a failed request', async () => {
	document.body.innerHTML = '<div aethos-vibes="target" aethos-item-slug="one"></div>' +
		'<div aethos-vibes="target" aethos-item-slug="two">Original</div>';
	const started = vi.fn();
	vi.stubGlobal('fsAttributes', { cmsfilter: { init: started } });
	const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
	let finish;
	vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: false, status: 404 })
		.mockReturnValueOnce(new Promise(resolve => { finish = resolve; })));
	const loading = initListingVibes();
	await Promise.resolve();
	expect(started).not.toHaveBeenCalled();
	finish({ ok: true, text: async () => '<section aethos-vibes="source"><b>Beach</b></section>' });
	await loading;
	expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/listings/one', '/listings/two']);
	expect(document.body.lastElementChild.innerHTML).toBe('<b>Beach</b>');
	expect(errors).toHaveBeenCalledOnce();
	expect(started).toHaveBeenCalledOnce();
});

it('starts the deferred filter even when there are no listing cards', async () => {
	const init = vi.fn();
	vi.stubGlobal('fsAttributes', { cmsfilter: { init } });
	await initListingVibes();
	expect(init).toHaveBeenCalledOnce();
});

it('does not delay module readiness behind a listing request', async () => {
	document.body.innerHTML = '<div aethos-vibes="target" aethos-item-slug="late"></div>';
	vi.stubGlobal('aethos', { settings: { dev: { all: true } } });
	const init = vi.fn();
	vi.stubGlobal('fsAttributes', { cmsfilter: { init } });
	let resolve;
	vi.stubGlobal('fetch', () => new Promise(done => { resolve = done; }));
	await bootModules(modules.filter(m => m.name === 'loadVibes'));
	expect(document.documentElement.hasAttribute('data-modules-ready')).toBe(true);
	expect(init).not.toHaveBeenCalled();
	resolve({ ok: true, text: async () => '<div aethos-vibes="source">Relax</div>' });
	await vi.waitFor(() => expect(init).toHaveBeenCalledOnce());
});

it('skips an absent Leaflet dependency and keeps the map configuration', async () => {
	document.body.innerHTML = '<div class="map"></div><div class="map-data"></div>';
	const site = { map: { tileIds: { default: 'custom' } } };
	await initMap(document, site);
	expect(site.map.destinations).toEqual([]);
	expect(site.map.tileIds.default).toBe('custom');
	expect(site.map.map).toBeUndefined();
});
