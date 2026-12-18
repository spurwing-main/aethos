export function initEmptySections(root = document) {
	for (const section of root.querySelectorAll('.u-empty-section')) {
		if (section.querySelector('.w-dyn-empty')) section.style.display = 'none';
	}
}
