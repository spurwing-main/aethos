const mounted = new WeakSet();

function resizeOpenItems() {
	for (const content of document.querySelectorAll('.c-faq .faq-item.is-open .faq_content')) {
		content.style.height = 'auto';
	}
}

function toggle(item, content, open, sibling = false) {
	item.classList.toggle('is-open', open);
	if (!open) item.classList.remove('is-active');

	const height = open ? content.scrollHeight : 0;
	if (!window.gsap) {
		content.style.height = open ? 'auto' : '0px';
		return;
	}
	const options = { height, duration: 0.6, onComplete: () => window.ScrollTrigger?.refresh() };
	if (!sibling) options.ease = 'power4.inOut';
	if (open) gsap.fromTo(content, { height: 0 }, options);
	else gsap.to(content, options);
}

export function initFaq(root = document) {
	for (const section of root.querySelectorAll('.c-faq')) {
		for (const item of section.querySelectorAll('.faq-item')) {
			const content = item.querySelector('.faq_content');
			if (!content || mounted.has(item)) continue;
			mounted.add(item);
			content.style.height = '0px';
			item.addEventListener('click', () => {
				for (const other of section.querySelectorAll('.faq-item.is-open')) {
					if (other === item) continue;
					const panel = other.querySelector('.faq_content');
					if (panel) toggle(other, panel, false, true);
				}
				toggle(item, content, !item.classList.contains('is-open'));
			});
		}
		window.addEventListener('resize', resizeOpenItems);
	}
}
