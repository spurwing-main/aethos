import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createTranslation, initTranslation } from './translation.js';
import { initSplitTextBasic } from './split-text.js';

let site, api, element, label, root;
function change(language) {
	api.on.mock.calls[0][1](language);
	return vi.advanceTimersByTimeAsync(100);
}

beforeEach(() => {
	vi.useFakeTimers();
	root = document.createElement('main');
	document.body.appendChild(root);
	root.innerHTML = '<span aethos-lang-current="true">en</span><p class="anim-split-basic">Hello</p>';
	element = document.querySelector('p');
	label = document.querySelector('span');
	api = {
		on: vi.fn(), getCurrentLang: () => 'en',
		translate: vi.fn(async () => ['Ciao']),
	};
	vi.stubGlobal('Weglot', api);
	vi.stubGlobal('SplitText', class {
		constructor(el) {
			const original = el.innerHTML;
			this.lines = [el];
			this.revert = () => { el.innerHTML = original; };
		}
	});
	vi.stubGlobal('gsap', {
		from: vi.fn(() => ({
			kill: vi.fn(), progress: vi.fn(() => 0.7), scrollTrigger: { kill: vi.fn() },
		})),
	});
	site = { log: vi.fn() };
	site.translation = createTranslation(site);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	document.body.replaceChildren();
});

it('connects once when Weglot arrives late and syncs existing headings and labels', async () => {
	vi.stubGlobal('Weglot', undefined);
	initTranslation(document, site);
	initTranslation(document, site);
	initSplitTextBasic(root, site);
	initSplitTextBasic(root, site);
	expect(site.translation.isWeglotReady).toBe(false);
	api.getCurrentLang = () => 'it';
	vi.stubGlobal('Weglot', api);
	await vi.advanceTimersByTimeAsync(300);
	initTranslation(document, site);
	expect(api.on).toHaveBeenCalledExactlyOnceWith('languageChanged', expect.any(Function));
	expect(api.translate).toHaveBeenCalledExactlyOnceWith({ languageTo: 'it', words: [{ t: 1, w: 'Hello' }] });
	expect(element.textContent).toBe('Ciao');
	expect(label.textContent).toBe('it');
	expect(document.querySelectorAll('.weglot-hidden-translation')).toHaveLength(1);
});

it('kills the old trigger and keeps translated text and progress on resize', async () => {
	initTranslation(document, site);
	initSplitTextBasic(root, site);
	const data = site.translation.splitTextElements.get(element);
	const initial = data.timeline;
	await change('it');
	expect(initial.scrollTrigger.kill).toHaveBeenCalledOnce();
	expect(initial.kill).toHaveBeenCalledOnce();
	const translated = data.timeline;
	vi.stubGlobal('innerWidth', 880);
	window.dispatchEvent(new Event('resize'));
	window.dispatchEvent(new Event('resize'));
	await vi.advanceTimersByTimeAsync(250);
	expect(translated.scrollTrigger.kill).toHaveBeenCalledOnce();
	expect(data.timeline.progress).toHaveBeenCalledWith(0.7);
	expect(data.originalEnglishText).toBe('Hello');
	expect(element.textContent).toBe('Ciao');
	expect(api.translate).toHaveBeenCalledOnce();
	await change('en');
	expect(element.textContent).toBe('Hello');
});

it('ignores a slow translation after a return to English or removal of a heading', async () => {
	let finish;
	api.translate.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
	initTranslation(document, site);
	initSplitTextBasic(root, site);
	await change('de');
	await change('en');
	finish(['Hallo']);
	await Promise.resolve();
	expect(element.textContent).toBe('Hello');
	expect(label.textContent).toBe('en');
	await change('it');
	site.translation.unregisterElement(element);
	finish(['Ciao']);
	await Promise.resolve();
	expect(element.textContent).toBe('Hello');
	expect(document.querySelector('.weglot-hidden-translation')).toBeNull();
	expect(site.translation.splitTextElements.size).toBe(0);
});

it('reads the older response format and falls back to English on failure', async () => {
	api.translate.mockResolvedValueOnce({ words: [{ w: 'Bonjour' }] }).mockRejectedValueOnce(new Error('offline'));
	initTranslation(document, site);
	initSplitTextBasic(root, site);
	await change('fr');
	expect(element.textContent).toBe('Bonjour');
	await change('de');
	expect(element.textContent).toBe('Hello');
	expect(element.dataset.translationLang).toBe('en');
});

it('keeps text usable if the provider fails during initialisation', () => {
	api.getCurrentLang = () => { throw new Error('not ready'); };
	initTranslation(document, site);
	initSplitTextBasic(root, site);
	expect(element.textContent).toBe('Hello');
	expect(site.translation.isWeglotReady).toBe(false);
	expect(gsap.from).toHaveBeenCalledOnce();
});
