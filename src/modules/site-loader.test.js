import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { initSiteLoader, shouldRunSiteLoader } from './site-loader.js';

let site;
beforeEach(() => {
	vi.useFakeTimers();
	document.body.innerHTML = '<div class="site-loader"><div class="site-loader_lottie"></div></div>';
	site = {
		log: vi.fn(), settings: { siteLoader: 'enabled' },
		helpers: { pauseScroll: vi.fn(), shouldRunSiteLoader: options => shouldRunSiteLoader(site, options) },
		functions: { showHC: vi.fn() },
	};
	vi.stubGlobal('gsap', { set: vi.fn(), to: vi.fn() });
	vi.stubGlobal('requestAnimationFrame', callback => setTimeout(callback, 16));
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	history.replaceState(null, '', '/');
	localStorage.clear();
	document.body.replaceChildren();
});

it('respects the 30 minute visit window, query overrides and prior recovery', () => {
	expect(shouldRunSiteLoader(site)).toBe(true);
	localStorage.setItem('aethos_last_visit', Date.now().toString());
	expect(shouldRunSiteLoader(site)).toBe(false);
	vi.advanceTimersByTime(30 * 60 * 1000);
	expect(shouldRunSiteLoader(site)).toBe(true);
	history.replaceState(null, '', '/?suppressLoader');
	expect(shouldRunSiteLoader(site)).toBe(false);
	history.replaceState(null, '', '/?forceLoader');
	site.settings.siteLoader = 'disabled';
	expect(shouldRunSiteLoader(site)).toBe(true);
	site.recovered = true;
	expect(shouldRunSiteLoader(site)).toBe(false);
});

it('leaves scroll and HotelChamp alone when skipping the hero video intro', () => {
	document.body.insertAdjacentHTML('beforeend', '<div class="section-hero-home"><div aethos-vimeo-id="123"></div></div>');
	site.settings.siteLoader = 'disabled';
	initSiteLoader(document, site);
	expect(gsap.to).toHaveBeenCalledWith(document.querySelector('.site-loader'), expect.objectContaining({ delay: 1 }));
	expect(site.loader.isActive).toBe(false);
	expect(site.helpers.pauseScroll).not.toHaveBeenCalled();
	expect(site.functions.showHC).not.toHaveBeenCalled();
});

it.each(['header', 'header-bar_inner', 'Lottie'])('recovers without a late scroll lock when missing %s', missing => {
	document.body.insertAdjacentHTML('beforeend', '<header class="header"><div class="header-bar_inner"></div>' +
		'<div class="header-bar_logo-wrap"></div><div class="header-bar_middle"><svg class="logo"></svg></div></header>');
	const loadAnimation = vi.fn();
	if (missing !== 'Lottie') document.querySelector('.' + missing).remove();
	vi.stubGlobal('lottie', missing === 'Lottie' ? undefined : { loadAnimation });
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const finished = vi.fn();
	document.addEventListener('aethos:loaderEnd', finished);
	try {
		initSiteLoader(document, site);
		vi.advanceTimersByTime(8100);
		expect(loadAnimation).not.toHaveBeenCalled();
		expect(site.loader.isActive).toBe(false);
		expect(finished).toHaveBeenCalledOnce();
		expect(site.helpers.pauseScroll.mock.calls).toEqual([[false]]);
		expect(site.functions.showHC.mock.calls).toEqual([[false], [true]]);
		expect(gsap.set).toHaveBeenCalledWith('.header-bar', { y: 0 });
		expect(gsap.set).toHaveBeenCalledWith(document.querySelector('.site-loader'), { display: 'none' });
	} finally {
		warn.mockRestore();
		document.removeEventListener('aethos:loaderEnd', finished);
	}
});

it.each(['data_failed', 'timeout'])('releases scroll and HotelChamp once after Lottie %s', reason => {
	document.body.insertAdjacentHTML('beforeend', '<header class="header"><div class="header-bar_inner"></div>' +
		'<div class="header-bar_logo-wrap"></div><div class="header-bar_middle"><svg class="logo"></svg></div></header>');
	const handlers = {};
	vi.stubGlobal('lottie', { loadAnimation: vi.fn(() => ({
		addEventListener(name, fn) { handlers[name] = fn; },
	})) });
	const finished = vi.fn();
	document.addEventListener('aethos:loaderEnd', finished);
	try {
		initSiteLoader(document, site);
		initSiteLoader(document, site);
		vi.advanceTimersByTime(50);
		expect(site.loader.isActive).toBe(true);
		expect(lottie.loadAnimation).toHaveBeenCalledOnce();
		if (reason === 'data_failed') handlers.data_failed();
		vi.advanceTimersByTime(8100);
		handlers.DOMLoaded();
		expect(site.loader.isActive).toBe(false);
		expect(finished).toHaveBeenCalledOnce();
		expect(site.helpers.pauseScroll.mock.calls).toEqual([[true], [false]]);
		expect(site.functions.showHC.mock.calls).toEqual([[false], [true]]);
		expect(gsap.set).toHaveBeenCalledWith(document.querySelector('.site-loader'), { display: 'none' });
	} finally {
		document.removeEventListener('aethos:loaderEnd', finished);
	}
});
