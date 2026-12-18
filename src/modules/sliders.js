import { setSplideDefaults } from '../utils/splide.js';

const mounted = new WeakSet();
const variants = [
	{ selector: '.carousel', progress: true },
	{ selector: '.carousel-square_inner', arrows: true },
	{ selector: '.c-carousel-loose', progress: true },
];

function inViewport(element) {
	const rect = element.getBoundingClientRect();
	return rect.top < window.innerHeight && rect.bottom > 0 &&
		rect.left < window.innerWidth && rect.right > 0;
}

function bindProgress(splide, list, mobileWidth) {
	const wrapper = splide.root.querySelector('.progress');
	const bar = wrapper?.querySelector('.progress_bar');
	if (!bar) return;

	let observing = false;
	function update() {
		if (!observing) return;
		const { Layout, Move, Direction } = splide.Components;
		const distance = Layout.sliderSize() - splide.root.getBoundingClientRect().width;
		const fraction = distance > 0 ? Direction.orient(Move.getPosition()) / distance : 0;
		const offset = fraction * (wrapper.offsetWidth - bar.offsetWidth);
		bar.style.transform = 'translateX(' + offset + 'px)';
	}

	// Watch drag transforms once. CSS transitions also need a final measurement on moved.
	const observer = new MutationObserver(update);
	function disable() {
		observer.disconnect();
		observing = false;
		bar.style.transform = '';
	}
	function resize() {
		if (window.innerWidth <= mobileWidth) {
			if (observing) disable();
			return;
		}
		if (!observing) {
			observer.observe(list, { attributes: true, attributeFilter: ['style'] });
			observing = true;
		}
		update();
	}
	splide.on('mounted resized', resize);
	splide.on('move moved scrolled', update);
	// A fixed-width slider can cross the mobile breakpoint without changing size.
	splide.on('mounted', () => window.addEventListener('resize', resize));
	splide.on('destroy', () => {
		window.removeEventListener('resize', resize);
		disable();
	});
}

function bindDrag(splide) {
	const target = splide.root;
	let frame = 0;
	function onScroll() {
		if (frame) return;
		frame = requestAnimationFrame(() => {
			frame = 0;
			if (inViewport(target)) splide.options.drag = false;
		});
	}
	function onScrollEnd() {
		cancelAnimationFrame(frame);
		frame = 0;
		if (inViewport(target)) splide.options.drag = 'free';
	}
	function onClick(event) {
		if (splide.Components.Drag.isDragging()) {
			event.preventDefault();
			event.stopImmediatePropagation();
		}
	}

	window.addEventListener('scroll', onScroll);
	window.addEventListener('scrollend', onScrollEnd);
	target.addEventListener('click', onClick);
	splide.on('destroy', () => {
		cancelAnimationFrame(frame);
		window.removeEventListener('scroll', onScroll);
		window.removeEventListener('scrollend', onScrollEnd);
		target.removeEventListener('click', onClick);
	});
}

export function initSliders(root = document, aethos = window.aethos) {
	if (!aethos.settings.dev.splide || typeof Splide !== 'function') return;
	aethos.splides ??= [];
	setSplideDefaults();

	for (const { selector, arrows = false, progress } of variants) {
		for (const target of root.querySelectorAll(selector)) {
			if (mounted.has(target)) continue;
			const list = target.querySelector('.splide__track .splide__list');
			if (!list?.querySelector('.splide__slide')) {
				console.warn('Incomplete Splide structure for target:', target);
				continue;
			}

			const splide = new Splide(target, {
				type: 'slide',
				autoWidth: true,
				focus: 0,
				trimSpace: 'move',
				arrows,
			});
			if (progress) bindProgress(splide, list, aethos.breakpoints.mbl);
			splide.mount();
			mounted.add(target);
			aethos.splides.push(splide);
			bindDrag(splide);
			splide.on('destroy', () => {
				mounted.delete(target);
				const index = aethos.splides.indexOf(splide);
				if (index !== -1) aethos.splides.splice(index, 1);
			});
		}
	}
}
