import { debounce } from '../utils/debounce.js';

const masked = {
	type: 'splitText', targetClass: 'anim-split',
	linesClass: 'anim-split_line', maskClass: 'anim-split_line-mask',
};
const basic = { type: 'splitTextBasic', targetClass: 'anim-split-basic' };

export function revertSplit(data) {
	const progress = data.timeline?.progress() || 0;
	data.timeline?.scrollTrigger?.kill();
	data.timeline?.kill();
	data.splitInstance?.revert();
	data.timeline = null;
	data.splitInstance = null;
	return progress;
}

// Each target owns its split. Reverting one translated heading must not revert
// neighbouring headings or leave a ScrollTrigger attached to discarded lines.
export function renderSplit(data, progress = 0) {
	const { element, animationData } = data;
	if (animationData.type === 'splitText') {
		if (window.innerWidth < 768) return;
		const { linesClass, maskClass } = animationData;
		// Preserve the original desktop line, word and character wrappers.
		data.splitInstance = new SplitText(element, { type: 'chars,words,lines', linesClass });
		const masks = data.splitInstance.lines.map(line => {
			const mask = document.createElement('div');
			mask.className = maskClass;
			line.appendChild(mask);
			return mask;
		});
		data.timeline = gsap.timeline({
			scrollTrigger: { trigger: element, start: 'top 90%', end: 'bottom 10%', scrub: true },
		});
		data.timeline.to(masks, { width: '0%', duration: 1, ease: 'power2.out', stagger: 0.5 });
	} else {
		data.splitInstance = new SplitText(element, { type: 'lines' });
		const { lines } = data.splitInstance;
		if (!lines.length) return;
		data.timeline = gsap.from(lines, {
			opacity: 0, duration: 1, stagger: 1 / lines.length,
			scrollTrigger: { trigger: element, start: 'top 70%', toggleActions: 'play none none none' },
		});
	}
	if (progress > 0) data.timeline.progress(progress);
}

function mount(root, translation, effect, delay) {
	const selector = '.' + effect.targetClass;
	function rebuild() {
		for (const element of root.querySelectorAll(selector)) {
			let data = translation.splitTextElements.get(element);
			if (!data) {
				if (effect === masked && window.innerWidth < 768) continue;
				data = translation.registerElement(element, null, effect);
			}
			renderSplit(data, revertSplit(data));
		}
	}

	rebuild();
	let width = window.innerWidth;
	const onResize = debounce(rebuild, delay);
	window.addEventListener('resize', () => {
		if (width === window.innerWidth) return;
		width = window.innerWidth;
		onResize();
	});
}

const maskedRoots = new WeakSet();
const basicRoots = new WeakSet();

export function initSplitText(root = document, aethos = window.aethos) {
	if (maskedRoots.has(root)) return;
	maskedRoots.add(root);
	mount(root, aethos.translation, masked, 100);
}

export function initSplitTextBasic(root = document, aethos = window.aethos) {
	if (basicRoots.has(root)) return;
	basicRoots.add(root);
	mount(root, aethos.translation, basic, 200);
}
