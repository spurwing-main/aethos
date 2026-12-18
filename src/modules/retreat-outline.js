const mounted = new WeakSet();

export function initRetreatOutline(root = document) {
	for (const outline of root.querySelectorAll('.c-outline')) {
		if (mounted.has(outline)) continue;
		const days = outline.querySelectorAll('.outline_day');
		if (!days.length) continue;
		mounted.add(outline);
		const media = outline.querySelectorAll('.outline_media-item');
		const bodies = outline.querySelectorAll('.outline_body-item');
		days.forEach((day, index) => {
			day.addEventListener('mouseenter', () => {
				for (const items of [days, media, bodies]) {
					items.forEach((item, i) => item.classList.toggle('is-active', i === index));
				}
			});
		});
	}
}
