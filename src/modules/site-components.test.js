import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bootModules } from '../boot.js';
import { modules } from './index.js';
import { initFaq } from './faq.js';
import { initBenefits } from './benefits.js';
import { initMembershipBenefits } from './membership-benefits.js';
import { initRetreatOutline } from './retreat-outline.js';

const el = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];

beforeEach(() => {
	vi.stubGlobal('ScrollTrigger', { refresh: vi.fn() });
	const animate = (node, options) => {
		if (options.display) node.style.display = options.display;
		if ('height' in options) node.style.height = options.height + 'px';
		options.onComplete?.();
	};
	vi.stubGlobal('gsap', {
		to: vi.fn(animate),
		fromTo: vi.fn((node, start, end) => animate(node, end)),
	});
});

afterEach(() => {
	document.body.replaceChildren();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

it('closes only sibling FAQs, refreshes layout and resizes the open answer', () => {
	const item = '<div class="faq-item"><div class="faq_content">Answer</div></div>';
	document.body.innerHTML = '<section class="c-faq">' + item + item + '</section>' +
		'<section class="c-faq">' + item + '</section>';
	initFaq();
	initFaq();
	const [one, two, three] = all('.faq-item');
	Object.defineProperty(two.firstChild, 'scrollHeight', { value: 85 });
	one.click();
	three.click();
	two.click();
	expect(all('.is-open')).toEqual([two, three]);
	expect(one.firstChild.style.height).toBe('0px');
	expect(two.firstChild.style.height).toBe('85px');
	expect(ScrollTrigger.refresh).toHaveBeenCalledTimes(4);
	window.dispatchEvent(new Event('resize'));
	expect(two.firstChild.style.height).toBe('auto');
	two.click();
	expect(all('.is-open')).toEqual([three]);
});

it('ignores rapid benefit clicks during animation and keeps aria-expanded in sync', () => {
	document.body.innerHTML = '<button class="mem-benefits"><span class="mem-benefits_list-wrap"></span></button>';
	initBenefits();
	initBenefits();
	gsap.fromTo.mockImplementationOnce(() => {});
	const button = el('button');
	button.click();
	button.click();
	expect(button.getAttribute('aria-expanded')).toBe('true');
	expect(gsap.fromTo).toHaveBeenCalledOnce();
	gsap.fromTo.mock.calls[0][2].onComplete();
	expect(el('span').style.height).toBe('auto');
	button.click();
	expect(button.getAttribute('aria-expanded')).toBe('false');
	expect(el('span').style.height).toBe('0px');
});

it('keeps the answers and benefits accessible without GSAP', () => {
	vi.stubGlobal('gsap', undefined);
	document.body.innerHTML = '<div class="c-faq"><button class="faq-item"><span class="faq_content"></span></button></div>' +
		'<button class="mem-benefits"><span class="mem-benefits_list-wrap"></span></button>';
	initFaq();
	initBenefits();
	for (const button of all('button')) {
		button.click();
		expect(button.firstChild.style.height).toBe('auto');
		button.click();
		expect(button.firstChild.style.height).toBe('0px');
	}
});

it('keeps retreat outlines independent and handles days without matching media', () => {
	const outline = '<section class="c-outline"><i class="outline_day">A</i><i class="outline_day">B</i>' +
		'<i class="outline_media-item">Image</i><i class="outline_body-item">One</i><i class="outline_body-item">Two</i></section>';
	document.body.innerHTML = outline + outline;
	initRetreatOutline();
	initRetreatOutline();
	const days = all('.outline_day');
	for (const i of [0, 2, 1]) days[i].dispatchEvent(new Event('mouseenter'));
	expect(all('.is-active').map(item => item.textContent)).toEqual(['B', 'Two', 'A', 'Image', 'One']);
});

it('builds membership tabs once with unique controls, wrapped keyboard focus and reduced motion', () => {
	vi.stubGlobal('matchMedia', () => ({ matches: true }));
	vi.stubGlobal('ResizeObserver', class { observe() {} });
	const markup = '<section class="membership-benefits"><div class="membership-benefits_tabs"></div>' +
		'<div class="membership-benefits_content">' + ['First', 'Second', 'Third'].map(name =>
			'<div class="membership-benefits_panel"><h3 class="membership-benefits_name">' + name + '</h3></div>'
		).join('') + '</div></section>';
	document.body.innerHTML = '<main>' + markup + '</main>' + markup + markup.replace('First', '');
	const content = el('.membership-benefits_content');
	content.animate = vi.fn();
	initMembershipBenefits(el('main'));
	initMembershipBenefits();
	const tabs = all('[role=tab]');
	expect(tabs).toHaveLength(6);
	expect(new Set(tabs.map(t => t.id)).size).toBe(6);
	for (const tab of tabs) {
		const panel = document.getElementById(tab.getAttribute('aria-controls'));
		expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
	}
	tabs[0].focus();
	for (const [key, index] of [['ArrowLeft', 2], ['ArrowRight', 0], ['End', 2], ['Home', 0]]) {
		document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key }));
		expect(document.activeElement).toBe(tabs[index]);
		expect(tabs[index].getAttribute('aria-selected')).toBe('true');
		expect(all('main [role=tabpanel]:not([hidden])')).toEqual([all('main [role=tabpanel]')[index]]);
	}
	tabs[1].click();
	expect(tabs[1].tabIndex).toBe(0);
	expect(tabs[3].tabIndex).toBe(0);
	expect(content.animate).not.toHaveBeenCalled();
});

it('isolates a failing component and keeps later modules running', async () => {
	vi.stubGlobal('aethos', { settings: { dev: { all: true } }, boot: {} });
	const error = vi.spyOn(console, 'error').mockImplementation(() => {});
	const root = document.createElement('section');
	root.innerHTML = '<div class="mem-benefits"><div class="mem-benefits_list-wrap"></div></div>';
	vi.spyOn(root, 'querySelectorAll').mockImplementationOnce(() => { throw new Error('fixture'); });
	await bootModules(modules.filter(m => ['faq', 'benefits'].includes(m.name)), root);
	expect(error).toHaveBeenCalledWith('[site] faq did not start.', expect.any(Error));
	expect(aethos.boot.requiredFailed).toBeUndefined();
	root.firstChild.click();
	expect(root.firstChild.getAttribute('aria-expanded')).toBe('true');
});
