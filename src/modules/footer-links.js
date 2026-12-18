export function initFooterLinks(root = document) {
	for (const link of root.querySelectorAll('a.footer_link[data-dest][href="/contact"]')) {
		const destination = link.getAttribute('data-dest');
		if (destination) link.href = '/destinations/' + encodeURIComponent(destination) + '/contact';
	}
}
