function forwardSubmit(event) {
	const form = event.currentTarget;
	const trigger = event.target.closest('[data-custom-submit="trigger"]');
	if (!trigger || !form.contains(trigger)) return;

	const nativeSubmit = form.querySelector('[data-custom-submit="target"]');
	if (!nativeSubmit || nativeSubmit.disabled) return;
	event.preventDefault();
	nativeSubmit.click();
}

export function initCustomFormSubmit(root = document) {
	for (const form of root.querySelectorAll('form')) {
		if (form.querySelector('[data-custom-submit="trigger"]')) {
			form.addEventListener('click', forwardSubmit);
		}
	}
}
