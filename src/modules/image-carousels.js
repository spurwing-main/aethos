import { mountCarousel } from '../utils/splide.js';

const mounted = new WeakSet();

export function mountImageCarousel(container, { list, slide, controls, max = Infinity }) {
	const media = container.querySelector(list);
	if (!media) return;
	const element = container.querySelector('.splide') || media.closest('.splide');
	if (element && mounted.has(element)) return;

	const pagination = container.querySelector('.' + controls + '_pagination');
	const counters = controls === 'room-card' ? container.querySelector('.room-card_counters') : null;
	const count = Math.min(media.querySelectorAll(slide).length, max);
	if (count < 2 || !element || typeof Splide !== 'function') {
		if (pagination) pagination.style.display = 'none';
		if (counters) counters.style.display = 'none';
		return;
	}

	const dots = [];
	if (pagination) {
		pagination.replaceChildren();
		for (let i = 0; i < count; i++) {
			const dot = document.createElement('div');
			dot.classList.add(controls + '_pagination-dot');
			if (i === 0) dot.classList.add('is-active');
			pagination.append(dot);
			dots.push(dot);
		}
		pagination.style.display = 'flex';
	}
	const active = counters?.querySelector('.room-card_counter-item.is-active');
	if (counters) {
		const total = counters.querySelector('.room-card_counter-item.is-total');
		if (total) total.textContent = count;
		counters.style.display = 'flex';
	}

	mountCarousel(element, {}, instance => {
		instance.on('move', index => {
			if (active) active.textContent = index + 1;
			dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
		});
		instance.on('destroy', () => mounted.delete(element));
	});
	mounted.add(element);
}

export function initImageCarousels(root = document) {
	for (const block of root.querySelectorAll('.block')) {
		mountImageCarousel(block, { list: '.block_media-list', slide: '.img-wrap', controls: 'block' });
	}
	for (const room of root.querySelectorAll('.room-card')) {
		mountImageCarousel(room, { list: '.room-card_media-list', slide: '.img-wrap', controls: 'room-card', max: 8 });
	}
}
