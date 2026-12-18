async function populateVibes(target) {
	const slug = target.getAttribute('aethos-item-slug');
	if (!slug) return;
	const path = '/listings/' + slug;
	try {
		const response = await fetch(path);
		if (!response.ok) throw new Error('Listing request failed (' + response.status + ')');
		const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
		const source = doc.querySelector('[aethos-vibes="source"]');
		if (source) target.innerHTML = source.innerHTML;
		else console.warn('Missing listing vibes in', path);
	} catch (error) {
		console.error('Failed to load listing vibes from ' + path, error);
	}
}

export async function initListingVibes(root = document) {
	const targets = root.querySelectorAll('[aethos-vibes="target"]');
	await Promise.all(Array.from(targets, populateVibes));
	// Webflow prevents automatic CMS Filter startup, even on pages without vibe tags.
	return window.fsAttributes?.cmsfilter?.init?.();
}
