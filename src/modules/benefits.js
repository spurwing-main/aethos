const mounted = new WeakSet();

function resizeOpenItems() {
	for (const content of document.querySelectorAll('.mem-benefits.is-open .mem-benefits_list-wrap')) {
		content.style.height = 'auto';
	}
}

export function initBenefits(root = document) {
	for (const item of root.querySelectorAll('.mem-benefits')) {
		const content = item.querySelector('.mem-benefits_list-wrap');
		if (!content || mounted.has(item)) continue;
		mounted.add(item);
		content.style.height = '0px';

		let animating = false;
		item.addEventListener('click', () => {
			if (animating) return;
			const open = item.classList.toggle('is-open');
			item.setAttribute('aria-expanded', String(open));
			if (!window.gsap) {
				content.style.height = open ? 'auto' : '0px';
				return;
			}

			animating = true;
			const options = {
				height: open ? content.scrollHeight : 0,
				duration: 0.6,
				ease: 'power4.inOut',
				onComplete() {
					animating = false;
					if (open) content.style.height = 'auto';
				},
			};
			if (open) gsap.fromTo(content, { height: 0 }, options);
			else gsap.to(content, options);
		});
		window.addEventListener('resize', resizeOpenItems);
	}
}
