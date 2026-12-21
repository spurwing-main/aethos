import { afterEach, expect, it, vi } from 'vitest';
import { initSmoothScroll } from './smooth-scroll.js';

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	document.body.replaceChildren();
});

it('leaves focus in the consent dialog and HotelChamp without scrolling to their hosts', () => {
	const site = { settings: { dev: { smooth: true } }, log: vi.fn() };
	vi.stubGlobal('gsap', { matchMedia: () => ({ add: (_, setup) => setup() }) });
	vi.stubGlobal('ScrollSmoother', { create: options => options });
	initSmoothScroll(document, site);
	const focus = site.smoother.onFocusIn;
	document.body.innerHTML = '<aside id="usercentrics-cmp-ui"></aside><hc-ibe tabindex="0"></hc-ibe>' +
		'<aside tabindex="0"></aside><input>';
	const [consent, hotel, sidebar, input] = document.body.children;
	const button = consent.attachShadow({ mode: 'open' }).appendChild(document.createElement('button'));
	button.focus();
	expect(document.activeElement).toBe(consent);
	expect(focus()).toBe(false);
	expect(consent.shadowRoot.activeElement).toBe(button);
	hotel.focus();
	expect(focus()).toBe(false);
	for (const target of [sidebar, input]) {
		target.focus();
		expect(focus()).not.toBe(false);
	}
	vi.spyOn(document, 'activeElement', 'get').mockReturnValue(null);
	expect(focus()).not.toBe(false);
});
