import { renderSplit, revertSplit } from './split-text.js';

export function initTranslation(root = document, aethos = window.aethos) {
	aethos.translation.init(root);
}

export function createTranslation(aethos) {
	let waiting = false;
	let changeTimer;
	let provider;

	function updateLabels(root, language) {
		for (const label of root.querySelectorAll('[aethos-lang-current="true"]')) {
			label.textContent = language;
		}
	}

	return {
		splitTextElements: new Map(),
		isWeglotReady: false,
		currentLanguage: 'en',

		init(root = document) {
			if (this.isWeglotReady || waiting) return;
			waiting = true;
			// Weglot may arrive after the bundle. Never make page reveal wait on it.
			let delay = 100;
			const connect = () => {
				const api = window.Weglot;
				if (typeof api?.getCurrentLang !== 'function' || typeof api.on !== 'function') {
					// Retain late-script support with one check, backing off if blocked.
					setTimeout(connect, delay);
					delay = Math.min(delay * 2, 2000);
					return;
				}
				waiting = false;
				provider = api;
				try {
					this.currentLanguage = api.getCurrentLang() || 'en';
					this.setupWeglotListener(root);
				} catch (error) {
					aethos.log('Weglot unavailable', error);
					return;
				}
				this.isWeglotReady = true;
				updateLabels(root, this.currentLanguage);
				this.checkAllElementsForSync();
			};
			connect();
		},

		setupWeglotListener(root = document) {
			if (!provider || this.isWeglotReady) return;
			provider.on('languageChanged', (language, previous) => {
				this.currentLanguage = language;
				updateLabels(root, language);
				clearTimeout(changeTimer);
				// Allow Weglot to finish updating ordinary content first.
				changeTimer = setTimeout(() => this.handleLanguageChange(language, previous), 100);
			});
		},

		registerElement(element, splitInstance, animationData) {
			if (!element) return;
			if (this.splitTextElements.has(element)) return this.splitTextElements.get(element);
			const data = {
				element, splitInstance, animationData, timeline: null,
				originalEnglishText: element.textContent,
				hiddenElement: this.createHiddenElement(element),
				request: 0,
			};
			this.splitTextElements.set(element, data);
			this.checkElementForSync(data);
			return data;
		},

		createHiddenElement(element) {
			const hidden = document.createElement('div');
			hidden.textContent = element.textContent;
			hidden.className = 'weglot-exclude weglot-hidden-translation';
			hidden.setAttribute('data-translation-lang', 'en');
			hidden.setAttribute('data-wg-notranslate', 'true');
			hidden.setAttribute('data-original-english', 'true');
			hidden.setAttribute('aria-hidden', 'true');
			hidden.style.cssText = 'position:absolute!important;left:-9999px!important;top:-9999px!important;' +
				'visibility:hidden!important;pointer-events:none!important;opacity:0!important;' +
				'width:1px!important;height:1px!important';
			document.body.appendChild(hidden);
			return hidden;
		},

		checkAllElementsForSync() {
			this.splitTextElements.forEach(data => this.checkElementForSync(data));
		},

		checkElementForSync(data) {
			if (!this.isWeglotReady) return;
			if ((data.element.getAttribute('data-translation-lang') || 'en') !== this.currentLanguage) {
				this.translateElement(data, this.currentLanguage);
			}
		},

		handleLanguageChange(language) {
			this.splitTextElements.forEach(data => this.translateElement(data, language));
		},

		async translateElement(data, language) {
			if (!this.isWeglotReady) return;
			const request = ++data.request;
			const source = data.originalEnglishText || data.hiddenElement.textContent;
			if (!source) return;
			if (language === 'en') {
				this.updateElementContent(data, source, 'en');
				return;
			}

			let text;
			try {
				const response = await provider.translate({
					words: [{ t: 1, w: source }], languageTo: language,
				});
				text = Array.isArray(response) ? response[0] : response?.words?.[0]?.w;
			} catch (error) {
				aethos.log('Weglot translation failed', error);
			}
			// A slow result (including a failed one) cannot replace a newer choice.
			if (request !== data.request || language !== this.currentLanguage) return;
			if (typeof text === 'string' && text.length) this.updateElementContent(data, text, language);
			else this.updateElementContent(data, source, 'en');
		},

		updateElementContent(data, text, language) {
			const { element } = data;
			if (element.textContent !== text) {
				const progress = revertSplit(data);
				element.textContent = text;
				this.recreateSplitAndAnimation(data, progress);
			}
			element.setAttribute('data-translation-lang', language);
			data.hiddenElement.setAttribute('data-translation-source-lang', language);
		},

		recreateSplitAndAnimation: renderSplit,
		recreateSplitTextAnimation: renderSplit,
		recreateSplitTextBasicAnimation: renderSplit,

		unregisterElement(element) {
			const data = this.splitTextElements.get(element);
			if (!data) return;
			data.request++;
			revertSplit(data);
			data.hiddenElement.remove();
			this.splitTextElements.delete(element);
		},

		debug() {
			console.log('Translation', this.currentLanguage, this.isWeglotReady, this.splitTextElements);
		},
	};
}
