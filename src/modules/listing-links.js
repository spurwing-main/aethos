export function initListingLinks(root = document, aethos = window.aethos) {
	const page = aethos.helpers.splitLanguagePath(window.location.pathname);

	root.querySelectorAll("a[aethos-destination-slug][href]").forEach((link) => {
		const destination = link.getAttribute("aethos-destination-slug");
		const href = link.getAttribute("href");
		if (!destination || !/^(?:\/|https?:\/\/)/i.test(href)) return;

		let url;
		try {
			url = new URL(href, window.location.href);
		} catch {
			return;
		}
		if (url.origin !== window.location.origin) return;

		const target = aethos.helpers.splitLanguagePath(url.pathname);
		const listing = target.path.match(/^\/listings\/([^/]+)\/?$/);
		if (listing) {
			let slug;
			try {
				slug = decodeURIComponent(listing[1]);
			} catch {
				return;
			}
			url.pathname = (target.prefix || page.prefix) + "/listing";
			url.searchParams.set("slug", slug);
		}
		url.searchParams.set("dest", destination);
		link.setAttribute("href", url.pathname + url.search + url.hash);
	});
}
