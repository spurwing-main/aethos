import { afterEach, expect, it, vi } from 'vitest';
import { forceShowHeader, initHeaderReveal } from './header-reveal.js';

afterEach(() => vi.unstubAllGlobals());

function setup(initialPosition) {
	const site = { nav: {}, loader: { isActive: false }, settings: { dev: { headerReveal: true } } };
	if (initialPosition !== undefined) site.smoother = { scrollTop: () => initialPosition };
	const tween = {
		progress(value) { this.visible = value === 1; return this; },
		play() { this.visible = true; },
		reverse() { this.visible = false; },
	};
	vi.stubGlobal('scrollY', 0);
	vi.stubGlobal('gsap', { from: () => tween, set: vi.fn() });
	vi.stubGlobal('ScrollTrigger', { create: options => options, refresh: vi.fn() });
	initHeaderReveal(document, site);
	return { site, update(position, native = position) {
		window.scrollY = native;
		site.headerScrollTrigger.onUpdate({ scroll: () => position });
		return tween.visible;
	} };
}

it('keeps the header visible through intro focus jumps and a delayed native scroll reset', () => {
	const { site, update } = setup();
	site.loader.isActive = true;
	expect(update(5336)).toBe(true);
	site.loader.isActive = false;
	expect(update(0, 5336)).toBe(true);
	expect(update(150)).toBe(false);
	expect(update(0, 150)).toBe(true);
});

it('starts from the smoother position and ignores fractional settling', () => {
	const { update } = setup(300.1);
	expect(update(300.2, 0)).toBe(true);
	expect(update(340, 0)).toBe(false);
	expect(update(290, 0)).toBe(true);
	expect(update(290.002, 0)).toBe(true);
});

it('keeps the normal hide, cumulative upward reveal and near-top thresholds', () => {
	const { update } = setup();
	expect([100, 300, 270, 250, 250.002, 320, 65, 110, 80, 50].map(y => update(y)))
		.toEqual([true, false, false, true, true, false, true, false, false, true]);
});

it('reveals a hidden header and tracks scroll while a menu forces it open', () => {
	const { site, update } = setup();
	expect(update(150)).toBe(false);
	forceShowHeader(site, true);
	expect(update(300)).toBe(true);
	expect(update(420)).toBe(true);
	forceShowHeader(site, false);
	expect(update(370)).toBe(true);
	expect(update(380)).toBe(false);
});
