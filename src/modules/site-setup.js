import { getParam } from '../utils/url.js';
import { prepareHotelChampLinks } from './hotelchamp.js';

export function prepareSite(aethos) {
	// Capture campaign intent before provider startup can change the URL.
	const hotelChampEntryUrl = window.location.href;
	prepareHotelChampLinks(aethos);
	aethos.settings.dev = aethos.settings.dev || {};

	// Update settings based on parameters, default to true
	aethos.settings.dev.splide = getParam("splide") !== "off";
	aethos.settings.dev.smooth = getParam("smooth") !== "off";
	aethos.settings.dev.headerReveal = getParam("headerReveal") !== "off";
	aethos.settings.dev.all = getParam("all") !== "off";
	aethos.log("Updated aethos.settings.dev:", aethos.settings.dev);

	/******/
	/***  INITIAL SET UP - SETTINGS AND LINKS ***/
	/******/

	// Get themes
	(function getThemes() {
		// City Theme
		aethos.themes.city = {
			dark: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--terracotta--dark")
				.trim(),
			medium: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--terracotta--medium")
				.trim(),
			light: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--terracotta--light")
				.trim(),
			background: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--terracotta--bg")
				.trim(),
		};

		// Coast Theme
		aethos.themes.coast = {
			dark: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--sky--dark")
				.trim(),
			medium: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--sky--medium")
				.trim(),
			light: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--sky--light")
				.trim(),
			background: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--sky--bg")
				.trim(),
		};

		// Country Theme
		aethos.themes.country = {
			dark: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--leaf--dark")
				.trim(),
			medium: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--leaf--medium")
				.trim(),
			light: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--leaf--light")
				.trim(),
			background: getComputedStyle(document.documentElement)
				.getPropertyValue("--color--leaf--bg")
				.trim(),
		};
	})();

	/* load aethos settings */
	(function loadSettings() {
		const pageWrap = document.querySelector(".page-wrap");

		if (pageWrap) {
			aethos.settings.pageWrap = pageWrap;
			aethos.settings.pageBg = pageWrap.getAttribute("aethos-page-bg") || "";
			aethos.settings.pageName = pageWrap.getAttribute("aethos-page-name") || "";
			aethos.settings.siteLoader = pageWrap.getAttribute("aethos-site-loader") || "";
			aethos.settings.destinationSlug = pageWrap.getAttribute("aethos-destination-slug") || "";
			aethos.settings.destinationStatus = pageWrap.getAttribute("aethos-destination-status") || "";
			const themeAttribute = pageWrap.getAttribute("aethos-theme");
			aethos.settings.theme = themeAttribute ? themeAttribute.toLowerCase() : "";

			// Log settings without circular references
			const loggableSettings = { ...aethos.settings };
			delete loggableSettings.pageWrap;
			aethos.log(`Page settings loaded: ${JSON.stringify(loggableSettings)}`);
		} else {
			aethos.log("No .page-wrap element found.");
		}
	})();

	/* load destination data */
	(function loadDestinationData() {
		const destinations = document.querySelectorAll(".dest-data_item");

		destinations.forEach((item) => {
			const slug = item.getAttribute("aethos-destination-slug");
			const theme = item.getAttribute("aethos-theme");
			const name = item.getAttribute("aethos-destination-name") || slug;
			const status = item.getAttribute("aethos-status") || "active";
			const instagram = item.getAttribute("aethos-destination-ig");
			const facebook = item.getAttribute("aethos-destination-fb");

			aethos.destinations[slug] = {
				name: name,
				slug: slug,
				theme: theme,
				status: status,
				instagram: instagram,
				facebook: facebook,
			};

			if (slug == aethos.settings.destinationSlug) {
				aethos.settings.destinationName = name;
				aethos.settings.destinationTheme = theme;
				aethos.settings.destinationStatus = status;
				aethos.settings.destinationInstagram = instagram;
				aethos.settings.destinationFacebook = facebook;
			}
		});

		aethos.log("Destination data loaded");
	})();

	/* load destination data if we have a destination param - e.g. on a listing page */
	(function loadDestinationDataFromParam() {
		const destinationParam = getParam("dest");
		// if we don't have a destination slug in settings but we have a destination param, use the param to get the destination data
		if (!aethos.settings.destinationSlug && destinationParam) {
			const destination = aethos.destinations[destinationParam];
			if (Object.prototype.hasOwnProperty.call(aethos.destinations, destinationParam) && destination) {
				aethos.settings.destinationSlug = destination.slug;
				aethos.settings.destinationName = destination.name;
				aethos.settings.destinationTheme = destination.theme;
				aethos.settings.destinationStatus = destination.status;
				aethos.settings.destinationInstagram = destination.instagram;
				aethos.settings.destinationFacebook = destination.facebook;

				aethos.log("Destination data loaded from destination param");
			}
		}
	})();

	/* redirect if destination is coming soon */
	(function checkIfComingSoon() {
		// Construct the destination homepage URL
		const destinationHomepageUrl = `/destinations/${aethos.settings.destinationSlug}`;

		// Check if we need to redirect
		if (
			aethos.settings.destinationStatus == "coming soon" &&
			aethos.settings.destinationSlug &&
			window.location.pathname !== destinationHomepageUrl
		) {
			// Redirect to the destination homepage
			window.location.href = destinationHomepageUrl;
		}
	})();

	/** update any relative destination links - links of the form ./something on a destination page will be updated to /destinations/destination-name/something */
	(function updateRelativeLinks() {
		if (!aethos || !aethos.settings) {
			console.warn("Aethos settings not found. Skipping relative links update.");
			return;
		}

		const destinationSlug = aethos.settings.destinationSlug;

		if (!destinationSlug) {
			aethos.log(
				"Destination slug not found. Assuming this is not a destination page. Skipping relative links update.",
			);
			return;
		}

		const relativeLinks = document.querySelectorAll(
			'a[aethos-relative-link][href^="./"], a[aethos-relative-link][href^="http://./"], a[aethos-relative-link][href^="https://./"]',
		);

		if (relativeLinks.length === 0) {
			aethos.log(
				"No links with aethos-relative-link attribute and './', 'http://./', or 'https://./' href found.",
			);
			return;
		}

		relativeLinks.forEach((link) => {
			const originalHref = link.getAttribute("href");
			if (!originalHref) {
				console.warn("Href attribute is missing on one of the links. Skipping this link.", link);
				return;
			}

			// Determine the relative path by handling "./", "http://./", and "https://./" cases
			let relativePath;
			if (originalHref.startsWith("https://./")) {
				relativePath = originalHref.substring(9); // Removes "https://./"
			} else if (originalHref.startsWith("http://./")) {
				relativePath = originalHref.substring(8); // Removes "http://./"
			} else {
				relativePath = originalHref.substring(2); // Removes "./"
			}

			// Construct the new href with the destination slug
			const newHref = `/destinations/${destinationSlug}/${relativePath.replace(/^\/+/, "")}`;

			// Update the href of the link
			link.setAttribute("href", newHref);

			// Log success message for each updated link
			aethos.log(`Link updated successfully: ${originalHref} ➔ ${newHref}`);
		});
	})();

	// Open all external links in a new tab
	// NB we need to do this after updateRelativeLinks() because we need to have processed relative links first
	(function openExternalLinksInNewTab() {
		const links = document.querySelectorAll("a[href^='https://'], a[href^='http://']");
		const host = window.location.hostname;

		links.forEach((link) => {
			let url;
			try {
				url = new URL(link.href);
			} catch {
				// A malformed authored URL must not abort the rest of site setup.
				aethos.log("Skipping invalid link URL:", link.getAttribute("href"));
				return;
			}
			if (url.hostname === host) return;

			link.setAttribute("target", "_blank");
			link.setAttribute("rel", "noopener");
		});
	})();

	return hotelChampEntryUrl;
}

// Explicit helper for static Webflow pages. Only change the theme on request.
export function updateThemeOnStaticPages(aethos = window.aethos) {
	const parts = window.location.pathname.split('/');
	const index = parts.indexOf('destinations');
	const slug = index < 0 ? '' : parts[index + 1];
	if (!slug) return;
	const destination = [...document.querySelectorAll('.dest-data_item[aethos-destination-slug]')]
		.find(item => item.getAttribute('aethos-destination-slug') === slug);
	const theme = destination?.getAttribute('aethos-theme');
	if (theme) document.querySelector('.page-wrap')?.setAttribute('aethos-theme', theme);
}
