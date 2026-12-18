export function initCopyrightYear(root = document) {
	const year = String(new Date().getFullYear());
	for (const element of root.querySelectorAll('.u-current-year')) element.textContent = year;
}
