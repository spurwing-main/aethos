// A local JS bundle may preview CSS without replacing the Webflow link.
export function previewTiquoStyles(source = import.meta.url) {
	const url = new URL(source);
	if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) return;
	const pin = document.querySelector('link[data-aethos-tiquo-css]');
	if (!pin || document.querySelector('link[data-tiquo-preview]')) return;
	const href = new URL('./styles.css', url).href;
	if (pin.href === href) return;
	const local = document.createElement('link');
	local.rel = 'stylesheet';
	local.href = href;
	local.dataset.tiquoPreview = '';
	const timer = setTimeout(fallback, 3000);
	function fallback() {
		clearTimeout(timer);
		local.onload = local.onerror = null;
		local.remove();
	}
	local.onerror = fallback;
	local.onload = () => {
		clearTimeout(timer);
		pin.disabled = true;
	};
	pin.after(local);
}
