// Reserve the scrollbar width when the booking overlay opens.
export function initScrollbarWidth() {
	const html = document.documentElement;
	html.style.setProperty('--scrollbar-width', (window.innerWidth - html.offsetWidth) + 'px');
}
