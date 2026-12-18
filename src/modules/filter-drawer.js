function toggleDrawer(event) {
	event.currentTarget.closest('.card-grid-header')?.classList.toggle('is-open');
}

export function initFilterDrawer(root = document) {
	for (const button of root.querySelectorAll('.grid-header_filter-btn')) {
		button.addEventListener('click', toggleDrawer);
	}
}
