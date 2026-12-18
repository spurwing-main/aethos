import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bootModules } from '../boot.js';
import { modules } from './index.js';
import { selectPromo, isLocalAnchor } from './promo-rules.js';
import { importPromoHistory, markPromoShown, promosSuppressed, rememberPromoClick, shownPromos } from './promo-history.js';
import { updateThemeOnStaticPages } from './site-setup.js';

const destination = { theme: 'country', destinationSlug: 'monterosa' };
const pick = (id, shown = [], settings = destination) => selectPromo(document, settings, id, shown);

beforeEach(() => {
	history.replaceState(null, '', '/destinations/monterosa/?utm_source=fixture');
	document.body.innerHTML = '<div class="promopop-data_item" data-promopop-id="stay" ' +
		'data-promopop-type="Destination" data-promopop-dest="monterosa"></div>';
});

afterEach(() => {
	document.body.replaceChildren();
	document.documentElement.removeAttribute('data-modules-ready');
	history.replaceState(null, '', '/');
	sessionStorage.clear();
	localStorage.clear();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

it('separates destination, Club and masterbrand promotions', () => {
	expect(pick()).toBe('stay');
	expect(pick(null, [], { ...destination, destinationSlug: 'milan' })).toBeNull();
	const item = document.body.firstChild;
	for (const [type, theme] of [['Masterbrand', 'default'], ['Club', 'club']]) {
		item.dataset.promopopType = type;
		expect(pick()).toBeNull();
		expect(pick(null, [], { theme })).toBe('stay');
	}
});

it('applies page exclusions before allowlists and explicit preview requests', () => {
	const item = document.body.firstChild;
	item.dataset.promopopType = 'Club';
	item.dataset.promopopAllowedPages = 'https://other.example/path, ' + location.origin + '/destinations/monterosa#details';
	expect(pick()).toBe('stay');
	item.dataset.promopopExcludedPages = '/destinations/monterosa/?foo=bar';
	expect(pick('stay')).toBeNull();
});

it('previews a hidden or dismissed promotion by ID without substituting another', () => {
	expect(pick('other')).toBeNull();
	expect(pick(null, ['stay'])).toBeNull();
	document.body.firstChild.dataset.promopopHide = 'true';
	expect(pick()).toBeNull();
	expect(pick('stay', ['stay'])).toBe('stay');
});

it('keeps same-page anchors separate from other pages with the same fragment', () => {
	expect(isLocalAnchor('#offers')).toBe(true);
	expect(isLocalAnchor('/destinations/monterosa#offers')).toBe(true);
	expect(isLocalAnchor('/destinations/milan#offers')).toBe(false);
	expect(isLocalAnchor('https://other.example/destinations/monterosa#offers')).toBe(false);
});

it('imports a promotion once across tabs and honours both expiry windows', () => {
	vi.useFakeTimers();
	rememberPromoClick('stay');
	expect(promosSuppressed()).toBe(true);
	vi.advanceTimersByTime(16000);
	expect(promosSuppressed()).toBe(false);
	importPromoHistory();
	markPromoShown('stay');
	expect(shownPromos()).toEqual(['stay']);
	sessionStorage.clear();
	importPromoHistory();
	expect(shownPromos()).toEqual([]);
	rememberPromoClick('expired');
	vi.advanceTimersByTime(31000);
	importPromoHistory();
	expect(shownPromos()).toEqual([]);
});

it('keeps the static theme helper opt-in and resolves the destination from the path', () => {
	document.body.innerHTML = '<div class="page-wrap"></div><div class="dest-data_item" ' +
		'aethos-destination-slug="monterosa" aethos-theme="country"></div>';
	const page = document.querySelector('.page-wrap');
	expect(page.hasAttribute('aethos-theme')).toBe(false);
	updateThemeOnStaticPages();
	expect(page.getAttribute('aethos-theme')).toBe('country');
});

const finalSteps = modules.filter(m => ['proposalModal', 'promopop', 'siteReady'].includes(m.name));

it('registers one enquiry before promotions and signals startup without waiting for a popup fetch', async () => {
	expect(finalSteps.map(m => m.name)).toEqual(['proposalModal', 'promopop', 'siteReady']);
	expect(new Set(modules.map(m => m.name)).size).toBe(modules.length);
	const site = { settings: { ...destination, dev: { all: true } }, boot: {}, log: vi.fn() };
	vi.stubGlobal('aethos', site);
	vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
	document.body.insertAdjacentHTML('beforeend', '<div class="promopop-holder"><div class="promopop-holder_bg"></div></div>');
	await bootModules(finalSteps);
	await bootModules(finalSteps);
	expect(fetch).toHaveBeenCalledExactlyOnceWith('/pop-ups/stay');
	expect(site.aethosScriptsLoaded).toBe(true);
});

it('leaves Webflow recovery enabled if required startup fails or the site is disabled', async () => {
	const site = { settings: { dev: { all: false } }, boot: {} };
	vi.stubGlobal('aethos', site);
	await bootModules(finalSteps);
	expect(site.aethosScriptsLoaded).toBeUndefined();
	site.settings.dev.all = true;
	const error = vi.spyOn(console, 'error').mockImplementation(() => {});
	const root = document.createElement('main');
	vi.spyOn(root, 'querySelector').mockImplementationOnce(() => { throw new Error('broken fixture'); });
	await bootModules(finalSteps, root);
	expect(error).toHaveBeenCalledWith('[site] proposalModal did not start.', expect.any(Error));
	expect(site.boot.requiredFailed).toBe(true);
	expect(site.aethosScriptsLoaded).toBeUndefined();
});
