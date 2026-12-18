function normalizePath(path) {
	return path.length > 1 ? path.replace(/\/$/, '') : path;
}

// CMS lists accept relative paths and absolute URLs on this site.
function pageList(value) {
	const paths = [];
	for (const entry of (value || '').split(',')) {
		if (!entry.trim()) continue;
		try {
			const url = new URL(entry.trim(), location.origin);
			if (url.origin === location.origin) paths.push(normalizePath(url.pathname));
		} catch {
			// Skip malformed CMS entries.
		}
	}
	return paths;
}

export function selectPromo(root, settings, requestedId, shown) {
	const path = normalizePath(location.pathname);
	const eligible = [];
	for (const { dataset } of root.querySelectorAll('.promopop-data_item')) {
		const id = dataset.promopopId?.trim();
		if (!id || (requestedId && requestedId !== id)) continue;
		const hidden = (dataset.promopopHide || '').trim().toLowerCase();
		if (!requestedId && (shown.includes(id) || !['', 'false', 'no', 'off', '0'].includes(hidden))) continue;

		// Exclusions win even for explicit previews. A nonempty allowlist
		// replaces the normal theme and destination rules.
		if (pageList(dataset.promopopExcludedPages).includes(path)) continue;
		const allowed = pageList(dataset.promopopAllowedPages);
		if (allowed.length ? !allowed.includes(path) : !matchesPage(dataset, settings)) continue;
		if (requestedId) return id;
		eligible.push(id);
	}
	return eligible.length ? eligible[Math.floor(Math.random() * eligible.length)] : null;
}

function matchesPage({ promopopType, promopopDest }, { theme, destinationSlug }) {
	if (!promopopType) return true;
	if (theme === '' || theme === 'default') return promopopType === 'Masterbrand';
	if (theme === 'club') return promopopType === 'Club';
	return promopopType === 'Destination' && (promopopDest || '') === destinationSlug;
}

export function isLocalAnchor(href) {
	if (!href) return false;
	try {
		const url = new URL(href, location.href);
		return url.origin === location.origin && normalizePath(url.pathname) === normalizePath(location.pathname) && !!url.hash;
	} catch {
		return false;
	}
}
