import { expect, it, vi } from 'vitest';
import { initPageTransition } from './page-transition.js';

it('only animates a change of theme for Tiquo links and keeps other destination transitions', () => {
	const settings = { theme: 'club' };
	const timeline = { to() {}, fromTo() {}, set() {}, play: vi.fn() };
	vi.stubGlobal('gsap', { set() {}, timeline: () => timeline });
	vi.stubGlobal('lottie', { loadAnimation: () => ({
		renderer: { elements: [], renderFrame() {} }, goToAndStop() {}, totalFrames: 20,
	}) });
	vi.useFakeTimers();
	document.body.innerHTML = '<div class="page-transition"><div class="page-transition_lottie"></div></div><a>Next</a>';
	const link = document.querySelector('a');
	const click = (from, to, theme, slug = '') => {
		history.replaceState(null, '', from);
		Object.assign(settings, { theme, destinationSlug: slug });
		link.href = to;
		timeline.play.mockClear();
		link.click();
		return timeline.play.mock.calls.length;
	};
	try {
		initPageTransition(document, {
			log() {}, settings, destinations: { lisbon: { theme: 'city' } },
			functions: { showHC() {} }, helpers: { pauseScroll() {} },
		});
		for (const page of ['login','register','services','event','experiences','profile','membership','bookings','payment','policies']) {
			expect(click('/tiquo/services', '/tiquo/' + page + '?dest=lisbon', 'club')).toBe(0);
		}
		expect(click('/tiquo/experiences', '/tiquo/event?flow=test', 'coast', 'ericeira')).toBe(0);
		expect(click('/club', '/tiquo/login', 'club')).toBe(0);
		expect(click('/tiquo/profile', '/club', 'club')).toBe(0);
		expect(click('/tiquo/login', '/', 'club')).toBe(1);
		expect(click('/', '/tiquo/register', 'default')).toBe(1);
		expect(click('/tiquo/login', '/tiquo-other', 'club')).toBe(1);
		expect(click('/destinations/milan', '/destinations/lisbon', 'city', 'milan')).toBe(1);
	} finally {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	}
});
