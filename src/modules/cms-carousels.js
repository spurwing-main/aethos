import { mountImageCarousel } from './image-carousels.js';

const scheduled = new WeakSet();

// Some CMS templates load their nested images from the component's resource page.
export function initCmsCarousels(root = document) {
	for (const section of root.querySelectorAll('[aethos-cms-carousel="enabled"]')) {
		const carousel = section.querySelector('.cms-carousel');
		if (!carousel || scheduled.has(carousel)) continue;

		const slug = section.getAttribute('aethos-cms-carousel-slug');
		const path = section.getAttribute('aethos-cms-carousel-path');
		const setup = () => mountImageCarousel(section, {
			list: '.cms-carousel_inner',
			slide: '.cms-carousel_list-item',
			controls: 'room-card',
			max: parseInt(section.getAttribute('aethos-cms-carousel-max'), 10) || 8,
		});
		if (!slug || !path || !window.ScrollTrigger || typeof Splide !== 'function') {
			setup();
			continue;
		}

		scheduled.add(carousel);
		ScrollTrigger.create({
			trigger: section,
			start: 'top 150%',
			once: true,
			async onEnter() {
				try {
					const response = await fetch(path + '/' + slug);
					if (!response.ok) throw new Error('Carousel request failed (' + response.status + ')');
					const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
					const inner = doc.querySelector('.page-resources .cms-carousel_inner');
					if (!inner) {
						scheduled.delete(carousel);
						return;
					}
					carousel.replaceChildren(inner);
					setup();
				} catch (error) {
					scheduled.delete(carousel);
					console.error('Error fetching carousel:', error);
				}
			},
		});
	}
}
