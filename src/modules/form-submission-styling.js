const mounted = new WeakSet();

function onSubmit(event) {
	const form = event.currentTarget;
	form.classList.add('is-submitted');
	if (form.classList.contains('footer-form')) {
		// Allow Webflow to swap the form and success message first.
		setTimeout(() => {
			for (const content of document.querySelectorAll('.footer-form_success-content')) {
				content.style.opacity = '1';
			}
		}, 1500);
	}
}

function resetProposalHeights() {
	for (const form of document.querySelectorAll('.proposal-form.is-submitted')) {
		form.classList.remove('is-submitted');
	}
}

export function initFormSubmissionStyling(root = document) {
	for (const content of root.querySelectorAll('.footer-form_success-content')) {
		if (mounted.has(content)) continue;
		content.style.opacity = '0';
		mounted.add(content);
	}
	for (const form of root.querySelectorAll('form')) form.addEventListener('submit', onSubmit);
	if (root.querySelector('.proposal-form')) window.addEventListener('resize', resetProposalHeights);
}
