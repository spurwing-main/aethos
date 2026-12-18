export function getActiveLink(links, currentPath) {
	if (!links || !currentPath) return;

	// Helper to normalize a path by removing a trailing slash (unless the path is just "/")
	function normalizePath(path) {
		if (!path) return path;
		return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
	}

	const normalizedCurrentPath = normalizePath(currentPath);

	return links.find((link) => {
		let linkPath;
		try {
			linkPath = new URL(link.href, window.location.origin).pathname;
		} catch (error) {
			// If the URL is invalid or relative, skip it.
			return false;
		}

		let normalizedLinkPath = normalizePath(linkPath);

		// --- Case 1: Legacy "pretty URL" conversion ---
		// If the link uses the legacy pattern (e.g. "/destination-retreats/ericeira")
		// convert it to the pretty URL equivalent ("/destinations/ericeira/retreats")
		if (normalizedLinkPath.startsWith("/destination-")) {
			// Split the path parts (ignoring empty strings)
			const parts = normalizedLinkPath.split("/").filter(Boolean);
			if (parts.length >= 2) {
				// Extract the subpage from the first part.
				// e.g. "destination-retreats" becomes "retreats"
				const legacyPart = parts[0];
				const subpage = legacyPart.substring("destination-".length);
				const destination = parts[1];
				// Include any additional segments if present.
				const extra = parts.slice(2).join("/");
				normalizedLinkPath = normalizePath(
					`/destinations/${destination}/${subpage}${extra ? "/" + extra : ""}`,
				);
			}
		}

		// --- Case 2: Room page special handling ---
		// If the current page is a room ("/rooms/xxx"), then we want the "Stay" menu link,
		// which is of the form "/destinations/yyy/stay", to be considered active.
		if (normalizedCurrentPath.startsWith("/rooms/")) {
			// Use a regex to check if the link's path matches "/destinations/<destination>/stay"
			if (/^\/destinations\/[^\/]+\/stay\/?$/.test(normalizedLinkPath)) {
				return true;
			}
		}

		// --- Default: Direct path comparison ---
		return normalizedLinkPath === normalizedCurrentPath;
	});
}
