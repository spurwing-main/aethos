import { afterEach, expect, it, vi } from 'vitest';
import { initDestinationNav } from './destination-navigation.js';
import { initNavigation } from './navigation.js';
import { initBookingToggle, initDropdownClose } from './booking-controls.js';
import { modules } from './index.js';

afterEach(() => {
	document.body.replaceChildren();
	document.body.className = '';
	document.body.removeAttribute('style');
	vi.unstubAllGlobals();
});

it('forceClose on cached Back clears open menus, header lock and scroll lock', () => {
	document.body.innerHTML = '<button class="nav-btn"></button>';
	vi.stubGlobal('gsap', {
		set: vi.fn(),
		timeline: () => ({
			to() { return this; }, set() { return this; },
			play: vi.fn(), clear: vi.fn(), progress: vi.fn(), isActive: () => false,
		}),
	});
	vi.stubGlobal('ScrollTrigger', { refresh: vi.fn() });
	const nav = { closeSubnav: vi.fn(), forceShowHeader(show) { this.headerForcedShown = show; } };
	const helpers = { getProp: vi.fn(), pauseScroll: vi.fn() };
	const site = { nav, helpers, log: vi.fn(), settings: {}, breakpoints: {} };
	initNavigation(document, site);
	initNavigation(document, site);
	document.querySelector('.nav-btn').click();
	expect(nav.headerForcedShown).toBe(true);
	expect(helpers.pauseScroll).toHaveBeenCalledExactlyOnceWith(true);
	document.body.classList.add('dest-nav-open', 'club-nav-open', 'other');
	nav.forceClose();
	expect(document.body.className).toBe('other');
	expect(nav.closeSubnav).toHaveBeenCalledOnce();
	expect(nav.headerForcedShown).toBe(false);
	expect(nav.isNavOpen).toBe(false);
	expect(helpers.pauseScroll).toHaveBeenLastCalledWith(false);
});

it('destination navigation fetch runs independently of page readiness', () => {
	document.body.innerHTML = '<div class="dest-header"><div class="dest-nav-wrap"></div></div>';
	const site = { settings: { destinationSlug: 'monterosa', dev: { all: true } }, log: vi.fn() };
	vi.stubGlobal('aethos', site);
	vi.stubGlobal('gsap', {});
	vi.stubGlobal('ScrollTrigger', {});
	vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
	const module = modules.find(item => item.name === 'destinationNavigation');
	expect(module.init(document.body)).toBeUndefined();
	module.init(document.body);
	expect(fetch).toHaveBeenCalledExactlyOnceWith('/destinations/monterosa');
});

it.each([390, 1280])('booking dropdown releases scroll at %i px and dispatches one close', async width => {
	vi.stubGlobal('innerWidth', width);
	document.body.innerHTML = '<div class="w-dropdown"><button class="booking_dd-toggle"></button><button class="booking_close"></button></div>';
	const toggle = document.querySelector('.booking_dd-toggle');
	const close = vi.fn(() => toggle.classList.remove('w--open'));
	toggle.parentElement.addEventListener('w-close', close);
	const pauseScroll = vi.fn();
	for (let i = 0; i < 2; i++) {
		initDropdownClose();
		initBookingToggle(document, { helpers: { pauseScroll } });
	}
	toggle.classList.add('w--open');
	await Promise.resolve();
	if (width === 390) {
		expect(document.body.style.overflow).toBe('hidden');
		expect(document.body.style.touchAction).toBe('none');
	} else expect(pauseScroll).toHaveBeenCalledExactlyOnceWith(true);
	document.querySelector('.booking_close').click();
	await Promise.resolve();
	expect(close).toHaveBeenCalledOnce();
	expect(document.body.style.overflow).toBe('');
	expect(document.body.style.touchAction).toBe('');
	if (width === 390) expect(pauseScroll).not.toHaveBeenCalled();
	else expect(pauseScroll.mock.calls).toEqual([[true], [false]]);
});

it('mobile Back belongs to its own destination submenu and child clicks do not toggle the parent', async () => {
	const timelines = [];
	vi.stubGlobal('ScrollTrigger', { refresh: vi.fn() });
	vi.stubGlobal('gsap', {
		set: vi.fn(),
		matchMedia: () => ({ add: (query, setup) => { if (query.includes('max-width')) setup(); } }),
		timeline: () => {
			const timeline = {
				set() { return this; }, fromTo() { return this; },
				play: vi.fn(), reverse: vi.fn(),
			};
			timelines.push(timeline);
			return timeline;
		},
	});
	const root = document.createElement('div');
	root.innerHTML = '<div class="site-header"><div class="dest-nav"><div class="dest-nav_top"></div></div></div>';
	const menu = root.querySelector('.dest-nav_top');
	for (const id of ['stay', 'eat']) {
		menu.insertAdjacentHTML('beforeend',
			'<div class="dest-nav_item" aethos-nav-id="' + id + '">' +
			'<span class="dest-nav_link-text">Menu</span>' +
			'<div class="dest-nav_bottom"><button class="dest-nav_back">Back</button></div></div>' +
			'<div class="dest-nav_item" aethos-nav-level="secondary" aethos-nav-parent-id="' + id + '"></div>');
	}
	const site = {
		settings: { destinationSlug: 'monterosa' }, nav: {}, log: vi.fn(),
		functions: { listingLinks: vi.fn() }, breakpoints: { tab: 991 },
	};
	await initDestinationNav(root, site);
	const [first, second] = menu.children;
	first.click();
	second.click();
	expect(timelines[0].reverse).toHaveBeenCalledOnce();
	second.querySelector('.is-clone').click();
	expect(timelines[1].reverse).not.toHaveBeenCalled();
	second.querySelector('.dest-nav_back').click();
	expect(timelines[1].reverse).toHaveBeenCalledOnce();
	expect(timelines[1].play).toHaveBeenCalledOnce();
	expect(site.nav.closeSubnav).toBeUndefined();
});
