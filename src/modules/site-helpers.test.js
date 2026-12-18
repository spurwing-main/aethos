import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bootModules } from '../boot.js';
import { modules } from './index.js';
import { initCustomFormSubmit } from './custom-form-submit.js';
import { initFormSubmissionStyling } from './form-submission-styling.js';
import { initHiddenFormFields } from './hidden-form-fields.js';
import { formatDateRange, initDateRanges, initDateSuffixes } from './date-formatting.js';
import { initCopyrightYear } from './copyright-year.js';
import { initFooterLinks } from './footer-links.js';
import { initScrollbarWidth } from './scrollbar-width.js';
import { getProp } from '../utils/get-prop.js';
import { debounce } from '../utils/debounce.js';
import { getParam } from '../utils/url.js';
import { menuUnderline } from '../utils/menu-underline.js';
import { persistentStorage, tabStorage } from '../utils/storage.js';

const el = selector => document.querySelector(selector);

beforeEach(() => {
	window.history.replaceState(null, '', '/?dest=ericeira');
	document.title = 'Example';
});

afterEach(() => {
	document.body.replaceChildren();
	document.documentElement.style.removeProperty('--scrollbar-width');
	document.documentElement.removeAttribute('data-modules-ready');
	window.history.replaceState(null, '', '/');
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

it.each([
	['2026-02-01', '2026-02-01', 'Feb 01, 2026'],
	['2026-02-01', '2026-02-09', 'Feb 1 - 9, 2026'],
	['2026-02-27', '2026-03-01', 'Feb 27 - Mar 1, 2026'],
	['2026-12-29', '2027-01-02', 'Dec 29, 2026 - Jan 02, 2027'],
])('keeps the existing range for %s to %s', (start, end, expected) => {
	expect(formatDateRange(start + 'T12:00:00', end + 'T12:00:00')).toBe(expected);
});

it('formats scoped dates and ordinal exceptions once, preserving authored placeholders', () => {
	document.body.innerHTML = '<span class="date" aethos-date-start="2026-01-02T12:00:00">outside</span>' +
		'<main><i class="date" aethos-date-start="2026-01-02T12:00:00"></i><b class="date">TBC</b>' +
		[1,2,3,4,11,12,13,21,22,23,111].map(n => '<em data-date-suffix="true">' + n + '</em>').join('') + '</main>';
	for (let n = 0; n < 2; n++) {
		initDateRanges(el('main'));
		initDateSuffixes(el('main'));
	}
	expect(el('span').textContent).toBe('outside');
	expect(el('i').textContent).toBe('Jan 02, 2026');
	expect(el('b').textContent).toBe('TBC');
	expect([...document.querySelectorAll('em')].map(e => e.textContent))
		.toEqual(['1st','2nd','3rd','4th','11th','12th','13th','21st','22nd','23rd','111th']);
});

it('uses the resolved destination without overwriting an authored value', () => {
	document.body.innerHTML = '<input name="USERLANGUAGE"><input name="PAGETITLE"><input name="PAGEURL">' +
		'<input name="PAGEDESTINATION"><input name="PAGEDESTINATION" value="Override">';
	initHiddenFormFields(document, { destinationSlug: 'monterosa' });
	expect([...document.querySelectorAll('input')].map(e => e.value))
		.toEqual([navigator.language.slice(0, 2), 'Example', location.href, 'monterosa', 'Override']);
});

it('forwards nested clicks to the same form once and respects disabled native buttons', () => {
	document.body.innerHTML = '<form><span data-custom-submit="trigger"><b>Go</b></span>' +
		'<button type="button" data-custom-submit="target"></button></form>';
	const click = vi.fn();
	el('button').addEventListener('click', click);
	initCustomFormSubmit();
	initCustomFormSubmit();
	el('button').disabled = true;
	el('b').click();
	expect(click).not.toHaveBeenCalled();
	el('button').disabled = false;
	el('b').click();
	expect(click).toHaveBeenCalledOnce();
});

it('keeps footer timing and resets only proposal heights on resize', () => {
	vi.useFakeTimers();
	document.body.innerHTML = '<form class="proposal-form"></form><form class="footer-form"></form>' +
		'<div class="footer-form_success-content"></div>';
	initFormSubmissionStyling();
	initFormSubmissionStyling();
	for (const form of document.forms) form.dispatchEvent(new Event('submit'));
	expect(document.querySelectorAll('.is-submitted')).toHaveLength(2);
	window.dispatchEvent(new Event('resize'));
	expect(el('.proposal-form').classList.contains('is-submitted')).toBe(false);
	expect(el('.footer-form').classList.contains('is-submitted')).toBe(true);
	vi.advanceTimersByTime(1499);
	expect(el('.footer-form_success-content').style.opacity).toBe('0');
	expect(vi.getTimerCount()).toBe(1);
	vi.advanceTimersByTime(1);
	expect(el('.footer-form_success-content').style.opacity).toBe('1');
});

it('updates the year and only the intended footer contacts', () => {
	document.body.innerHTML = '<i class="u-current-year"></i><a class="footer_link" data-dest="a b" href="/contact"></a>' +
		'<a class="footer_link" data-dest="test" href="/other"></a>';
	initCopyrightYear();
	initFooterLinks();
	expect(el('i').textContent).toBe(String(new Date().getFullYear()));
	expect([...document.links].map(a => a.pathname)).toEqual(['/destinations/a%20b/contact', '/other']);
});

it('keeps CSS width, underline offset and property lookup contracts', () => {
	initScrollbarWidth();
	expect(getProp('--scrollbar-width')).toBe(window.innerWidth - document.documentElement.offsetWidth + 'px');
	document.body.innerHTML = '<nav><div><button></button></div></nav>';
	const nav = el('nav'), button = el('button');
	nav.getBoundingClientRect = () => ({ left: 16 });
	button.getBoundingClientRect = () => ({ left: 46 });
	Object.defineProperty(button, 'offsetWidth', { value: 80 });
	menuUnderline(nav, button, '--w', '--x', 'div', false);
	expect(getProp('--w', nav)).toBe('80px');
	expect(getProp('--x', nav)).toBe('30px');
	expect(el('div').classList.contains('no-transition')).toBe(false);
});

it('debounces with the last arguments and receiver', () => {
	vi.useFakeTimers();
	const record = vi.fn(), caller = { update: debounce(record, 25) };
	caller.update('first');
	caller.update('last');
	vi.advanceTimersByTime(25);
	expect(record).toHaveBeenCalledOnce();
	expect(record).toHaveBeenCalledWith('last');
	expect(record.mock.contexts[0]).toBe(caller);
});

it('keeps URL lookup and handles inaccessible storage', () => {
	expect(getParam('dest')).toBe('ericeira');
	expect(getParam('missing')).toBeNull();
	for (const method of ['getItem', 'setItem', 'removeItem']) {
		vi.spyOn(Storage.prototype, method).mockImplementation(() => { throw new Error('blocked'); });
	}
	for (const store of [persistentStorage, tabStorage]) {
		store.setItem('x', 'v');
		expect(store.getItem('x')).toBeNull();
		store.removeItem('x');
	}
});

it('keeps the public methods while ?all=off suppresses all site DOM work', async () => {
	window.history.replaceState(null, '', '/?all=off');
	document.body.innerHTML = '<span class="u-current-year">placeholder</span><input name="PAGEURL">';
	const a = { boot: {}, functions: {}, helpers: {}, anim: {}, settings: {}, map: {}, nav: {}, themes: {}, destinations: {}, log() {} };
	vi.stubGlobal('aethos', a);
	const error = vi.spyOn(console, 'error').mockImplementation(() => {});
	await bootModules(modules);
	expect(error).not.toHaveBeenCalled();
	expect(a.aethosScriptsLoaded).toBeUndefined();
	expect(el('span').textContent).toBe('placeholder');
	expect(el('input').value).toBe('');
	expect(a.helpers.getProp).toBe(getProp);
	a.functions.hiddenFormFields();
	expect(el('input').value).toBe(location.href);
	a.functions.updateCopyrightYear();
	expect(el('span').textContent).toBe(String(new Date().getFullYear()));
});
