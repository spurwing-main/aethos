function main() {
	// Capture campaign intent before provider startup can change the URL.
	const hotelChampEntryUrl = window.location.href;
	// Resolve booking shortcuts before any other link rewriting or handlers.
	// This does not wait for Hotelchamp or start loading it.
	aethos.helpers.getHotelChampShortLink = function (href) {
		const value = (href || "").trim();
		if (!value.includes("reservenow")) return null;
		try {
			const url = new URL(value, window.location.href);
			if (url.origin !== window.location.origin || !/^\/reservenow\/?$/.test(url.pathname) || url.hash) return null;
			const params = new URLSearchParams({ p: "base", c: "search", fo: "true" });
			for (const [key, value] of url.searchParams) {
				if (key !== "p" && key !== "c" && key !== "fo") params.append(key, value);
			}
			return `#?${params.toString()}`;
		} catch {
			return null;
		}
	};
	document.querySelectorAll("a[href]").forEach((link) => {
		const href = aethos.helpers.getHotelChampShortLink(link.getAttribute("href"));
		if (href) link.setAttribute("href", href);
	});

	aethos.settings.dev = aethos.settings.dev || {};

	// Function to get URL parameters
	function getParam(name) {
		const params = new URLSearchParams(window.location.search);
		return params.get(name);
	}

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
			if (destination) {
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

	/******/
	/*** HELPER FUNCTIONS ***/
	/******/

	/* helper to get a custom prop value */
	aethos.helpers.getProp = function (propName, element = document.documentElement) {
		const value = getComputedStyle(element).getPropertyValue(propName).trim();
		if (!value) {
			console.warn(`CSS property "${propName}" not found on the element.`);
			return "";
		} else {
			return value;
		}
	};

	/* pause smooth scroll if exists */
	aethos.helpers.pauseScroll = function (paused = true) {
		if (aethos.smoother) {
			aethos.smoother.paused(paused);
			aethos.log(`Smooth scroll has been ${paused ? "paused" : "resumed"}.`);
		}
	};

	/* helper: determine whether the site loader should run (no side effects) */
	aethos.helpers.shouldRunSiteLoader = function ({ loaderEl } = {}) {
		const loader = loaderEl || document.querySelector(".site-loader");
		if (!loader) return false;

		const urlParams = new URLSearchParams(window.location.search);
		const forceLoader = urlParams.has("forceLoader");
		const suppressLoader = urlParams.has("suppressLoader");

		const siteLoaderEnabled = aethos?.settings?.siteLoader === "enabled";

		const lastVisit = localStorage.getItem("aethos_last_visit");
		const lastVisitMs = lastVisit ? Number.parseInt(lastVisit, 10) : NaN;
		const hasRecentVisit =
			Number.isFinite(lastVisitMs) && Date.now() - lastVisitMs < 30 * 60 * 1000; // 30 minutes in ms

		if (!forceLoader && (suppressLoader || !siteLoaderEnabled || hasRecentVisit)) return false;
		return true;
	};

	/******/
	/*** GSAP INIT ***/
	/******/

	/* register GSAP plugins */
	gsap.registerPlugin(SplitText, ScrollTrigger, ScrollSmoother, ScrollToPlugin);

	/* hide empty target warnings */
	gsap.config({ nullTargetWarn: false });

	// gsap.registerPlugin(GSDevTools);
	// gsap.registerPlugin(Flip);

	/* set up GSAP smooth scroll */
	aethos.anim.smoothScroll = function () {
		if (!aethos.settings.dev.smooth) {
			return;
		}

		let mm = gsap.matchMedia();

		// add a media query. When it matches, the associated function will run
		mm.add("(min-width: 768px)", () => {
			aethos.smoother = ScrollSmoother.create({
				smooth: 1,
				effects: true,
				content: "#smooth-content",
				wrapper: "#smooth-wrapper",
				normalizeScroll: {
					allowNestedScroll: true,
				},
				onUpdate: () => {},
				onRefresh: () => {
					// Ensure the scroll trigger is refreshed once the smooth scroll has recalculated the height
					ScrollTrigger.refresh();
				},
				onFocusIn: () => {
					// Prevent focus on hc-ibe element
					var focused = document.activeElement;
					if (focused.tagName.toLowerCase() === "hc-ibe") {
						aethos.log('Blocked focus to "hc-ibe"');
						return false;
					}
				},
			});
			// kill smoother on mobile
			return () => {
				if (aethos.smoother) {
					aethos.smoother.kill();
				}
			};
		});
	};

	/******/
	/***  FUNCTIONS - TRANSITIONS & LOADER ***/
	/******/

	/* Page transitions */
	aethos.anim.pageTransition = function () {
		// clear localstorage - we use this to track whether we show second half of transition on a page load
		localStorage.setItem("aethos_transition", "false");

		aethos.transition = aethos.transition || {};
		aethos.transition.isActive = false; // boolean to track if a transition is in progress
		aethos.log("Running page transition setup");

		aethos.transition.themes = {
			city: {
				foreground: [0.733, 0.38, 0.341, 1.0], // Terracotta-dark (RGBA)
				background: "#d19393", // Terracotta-light (Hex)
			},
			coast: {
				foreground: [0.447, 0.506, 0.545, 1.0], // Sky-dark (RGBA)
				background: "#a3afb8", // Sky-light (Hex)
			},
			country: {
				foreground: [0.392, 0.545, 0.545, 1.0], // Leaf-dark (RGBA)
				background: "#97b7b6", // Leaf-light (Hex)
			},
			club: {
				foreground: [1, 1, 1, 1.0], // white (RGBA)
				background: "#1e1d1b", // Charcoal-extra dark (Hex)
			},
			default: {
				foreground: [0.0, 0.0, 0.0, 1.0], // Black (RGBA)
				background: "#ffffff", // white (Hex)
			},
		};
		// Transition elements
		aethos.transition.element = document.querySelector(".page-transition");
		aethos.transition.container =
			aethos.transition.element.querySelector(".page-transition_lottie");

		// Load the Lottie animation
		aethos.transition.lottie = lottie.loadAnimation({
			container: aethos.transition.container,
			renderer: "svg",
			loop: false,
			autoplay: false,
			path: "https://cdn.prod.website-files.com/668fecec73afd3045d3dc567/67508beb66c783b283415ad0_page-transition-logo-v3.json",
		});

		// Keep track of prefetched links
		const prefetchedLinks = new Set();

		// Add prefetch link to the head
		function prefetchLink(href) {
			if (!prefetchedLinks.has(href)) {
				const link = document.createElement("link");
				link.setAttribute("rel", "prefetch");
				link.setAttribute("href", href);
				document.head.appendChild(link);
				prefetchedLinks.add(href);
				aethos.log("Prefetching: " + href);
			}
		}

		function prerenderLink(href) {
			if (!prefetchedLinks.has(href)) {
				const link = document.createElement("link");
				link.setAttribute("rel", "prerender");
				link.setAttribute("href", href);
				document.head.appendChild(link);
				prefetchedLinks.add(href);
				aethos.log("Prerendering: " + href);
			}
		}

		// Set up link event listeners
		document.addEventListener("click", function (e) {
			// Booking and other delegated handlers may already own this click.
			// Modified clicks should retain the browser's native new-tab behaviour.
			if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
			const link = e.target.closest("a");

			if (!link) return; // Ignore clicks not on <a> elements
			if (link.hasAttribute("download") || (link.target && link.target !== "_self")) return;

			// Exclude links that are descendants of a `.pagination` element
			if (link.closest(".pagination")) {
				aethos.log("Link inside .pagination element. Skipping.");
				return;
			}

			// Exclude links that are descendants of a `.filters` element
			if (link.closest(".filters")) {
				aethos.log("Link inside .filters element. Skipping.");
				return;
			}

			const destinationHref = link.getAttribute("href");

			// Ignore links with empty href or href="#"
			if (!destinationHref || destinationHref === "#") {
				return;
			}
			let destinationUrl;
			try {
				destinationUrl = new URL(link.href);
			} catch {
				aethos.log("Skipping transition for invalid link URL:", destinationHref);
				return;
			}

			// Only trigger transition for internal links without hash targets or new tab links
			if (
				destinationUrl.hostname === window.location.hostname &&
				!link.hash &&
				link.target !== "_blank"
			) {
				e.preventDefault();

				// Prefetch the destination page
				prerenderLink(destinationUrl.href);

				// Determine current and target themes and destinations
				const currentTheme = aethos.settings.theme || "default";
				const currentDestination = aethos.settings.destinationSlug || "default"; // Track current destination

				const { targetTheme, targetDestination } = getThemeAndDestinationFromUrl(
					destinationUrl.pathname,
					new URLSearchParams(destinationUrl.search),
				);

				aethos.log(
					`Going from theme: ${currentTheme}, destination: ${currentDestination} -> theme: ${targetTheme}, destination: ${targetDestination}`,
				);

				// Skip transition if both destinations are unknown AND themes are the same
				if (
					currentDestination === "default" &&
					targetDestination === "default" &&
					currentTheme === targetTheme
				) {
					aethos.log(
						"Both current and target destinations are default, and themes are the same. Skipping transition.",
					);
					setTimeout(() => {
						window.location.assign(destinationUrl.href);
					}, 0);
					return;
				}

				// Play transition if themes or destinations are different
				if (currentTheme !== targetTheme || currentDestination !== targetDestination) {
					playPageTransition(currentTheme, targetTheme, () => {
						aethos.log("Navigating with transition:", destinationUrl.href);
						localStorage.setItem("aethos_transition", "true");
						setTimeout(() => {
							window.location.assign(destinationUrl.href);
						}, 0);
					});
				} else {
					aethos.log("Navigating without transition:", destinationUrl.href);
					localStorage.setItem("aethos_transition", "false");
					setTimeout(() => {
						window.location.assign(destinationUrl.href);
					}, 0);
				}
			}
		});

		function getThemeAndDestinationFromUrl(pathname, searchParams) {
			// Check for /club or /clubs at the start of the URL
			if (pathname.startsWith("/club") || pathname.startsWith("/clubs")) {
				return { targetTheme: "club", targetDestination: "default" };
			}

			// Check for /destinations/.../club
			const clubInDestinationsMatch = pathname.match(/^\/destinations\/[^\/]+\/club/);
			if (clubInDestinationsMatch) {
				return { targetTheme: "club", targetDestination: "default" };
			}

			// Check for /hotels/x or /destinations/x
			const hotelMatch = pathname.match(/^\/destinations\/([^\/]+)/);
			if (hotelMatch) {
				const slug = hotelMatch[1]; // Extract the destination slug
				if (!aethos.destinations?.[slug]) {
					return { targetTheme: "default", targetDestination: "default" };
				}
				const theme = aethos.destinations[slug].theme || "default";
				return { targetTheme: theme.toLowerCase(), targetDestination: slug };
			}

			// Check for URLs of the form /destination-SOMETHING/destination-name
			const destinationMatch = pathname.match(/^\/destination-[^\/]+\/([^\/]+)/);
			if (destinationMatch) {
				const slug = destinationMatch[1]; // Extract the destination name
				if (!aethos.destinations?.[slug]) {
					return { targetTheme: "default", targetDestination: "default" };
				}
				const theme = aethos.destinations[slug].theme || "default";
				return { targetTheme: theme.toLowerCase(), targetDestination: slug };
			}

			// Check for listing links with destination stored in search parameters
			if (searchParams) {
				const dest = searchParams.get("dest");
				if (dest) {
					if (!aethos.destinations?.[dest]) {
						return { targetTheme: "default", targetDestination: "default" };
					}
					const theme = aethos.destinations[dest].theme || "default";
					return { targetTheme: theme.toLowerCase(), targetDestination: dest };
				}
			}

			// Default theme and destination
			return { targetTheme: "default", targetDestination: "default" };
		}

		function playPageTransition(theme1, theme2, onComplete) {
			// mark transition active and notify listeners
			aethos.transition.isActive = true;
			document.dispatchEvent(
				new CustomEvent("aethos:transitionStart", { detail: { theme1, theme2 } }),
			);

			// Hide the Lottie container initially
			gsap.set(aethos.transition.container, { display: "none" });

			// Update the Lottie animation colors based on themes
			updateLottieColors(aethos.transition.lottie, theme1, theme2);

			// Force Lottie renderer to refresh with updated colors
			aethos.transition.lottie.goToAndStop(aethos.transition.lottie.totalFrames - 1, true);
			aethos.transition.lottie.renderer.renderFrame(aethos.transition.lottie.currentFrame);
			aethos.transition.lottie.goToAndStop(0, true);

			// Once colors are updated, start the animation
			startLottieAnimation(theme1, theme2, onComplete);
		}

		function startLottieAnimation(theme1, theme2, onComplete) {
			const version = "v2";
			const isV2 = version === "v2";

			// hide HC. It will be shown by default on new page load
			aethos.functions.showHC(false);

			// Display the transition overlay
			gsap.set(aethos.transition.element, { display: "flex" });

			// Disable scrolling
			aethos.helpers.pauseScroll(true);

			// Fade in transition element using CSS animations
			aethos.transition.element.classList.remove("fade-out");
			aethos.transition.element.classList.add("fade-in");

			// Create the GSAP timeline for the transition
			let tl = gsap.timeline({
				paused: true,
				delay: 0,
				onComplete: () => {
					// mark transition finished and notify listeners before calling navigation callback
					aethos.transition.isActive = false;
					document.dispatchEvent(
						new CustomEvent("aethos:transitionEnd", { detail: { theme1, theme2 } }),
					);
					aethos.log("Transition complete.");
					onComplete();
				},
			});

			// Play the Lottie animation
			let playhead = { frame: 0 };
			const fullEndFrame = Math.max(1, aethos.transition.lottie.totalFrames - 1);
			// v2 plays only the first half of the Lottie (skip second half)
			const v2CutoffRatio = 0.5;
			const endFrame = isV2 ? Math.max(1, Math.floor(fullEndFrame * v2CutoffRatio)) : fullEndFrame;
			const fullDuration = 3.16;
			// keep animation speed consistent by scaling duration to the frame range
			const lottieDuration = fullDuration * (endFrame / fullEndFrame);
			const lottieStartAt = 0.6;
			// v1 starts background morph at 1.6s; scale this offset for v2
			const bgMorphStartAt = lottieStartAt + (1.6 - lottieStartAt) * (endFrame / fullEndFrame);

			tl.to(
				playhead,
				{
					frame: endFrame,
					duration: lottieDuration,
					ease: "none",
					onUpdate: () => {
						aethos.transition.lottie.goToAndStop(playhead.frame, true);
					},
					onStart: () => aethos.log("Lottie animation started."),
					onComplete: () => aethos.log("Lottie animation completed."),
				},
				lottieStartAt,
			);

			tl.fromTo(
				aethos.transition.element,
				{ backgroundColor: aethos.transition.themes[theme1].background },
				{
					backgroundColor: aethos.transition.themes[theme2].background,
					duration: 1,
				},
				bgMorphStartAt,
			);

			tl.set(
				aethos.transition.container,
				{
					display: "block",
				},
				0.1,
			);

			// Play the timeline
			tl.play();
		}

		// Update Lottie colors based on themes
		function updateLottieColors(animation, currentTheme, destinationTheme) {
			const startColor =
				aethos.transition.themes[currentTheme].foreground ||
				aethos.transition.themes.default.foreground;
			const endColor =
				aethos.transition.themes[destinationTheme].foreground ||
				aethos.transition.themes.default.foreground;

			const elements = animation.renderer.elements;

			// Recursive function to traverse shapes
			function processShapes(shapes) {
				shapes.forEach((shape) => {
					// If the shape is a group, recursively process its items
					if (shape.ty === "gr") {
						processShapes(shape.it); // Process the group's items
					}

					// Handle animated fills
					else if (shape.ty === "fl" && shape.c && shape.c.a === 1) {
						const keyframes = shape.c.k;

						if (keyframes[0]) keyframes[0].s = startColor; // Start color
						if (keyframes[keyframes.length - 1]) keyframes[keyframes.length - 1].s = endColor; // End color
					}

					// Handle static fills
					else if (shape.ty === "fl" && shape.c && shape.c.a === 0) {
						shape.c.k = startColor; // Update static color directly
					}

					// Handle strokes
					else if (shape.ty === "st" && shape.c && shape.c.a === 0) {
						shape.c.k = startColor; // Update static stroke color
					}

					// Log unhandled shapes
					else {
					}
				});
			}

			// Process each element's shapes
			elements.forEach((element) => {
				if (element.data.ty === 4) {
					// Vector shape layer
					processShapes(element.data.shapes);
				}
			});
		}
	};

	/* site loader */
	aethos.anim.loader = function () {
		// loader state
		aethos.loader = aethos.loader || {};
		aethos.loader.isActive = false;

		let loader = document.querySelector(".site-loader");
		if (!loader) {
			return;
		}

		if (!aethos.helpers.shouldRunSiteLoader({ loaderEl: loader })) {
			aethos.log("Page loader not running");
			// Store current visit time
			localStorage.setItem("aethos_last_visit", Date.now().toString());
			/* if the hero has a video (which we determine by the presence of a vimeo id), make the loader delay a bit to allow the video to load and avoid flash of unstyled content */
			const heroVideo = document.querySelector(
				".section-hero-home [aethos-vimeo-id]:not([aethos-vimeo-id=''])",
			);
			if (heroVideo) {
				gsap.to(loader, { autoAlpha: 0, duration: 0.6, delay: 1 });
			} else {
				gsap.to(loader, { autoAlpha: 0, duration: 0.6, delay: 0.2 });
			}
			// var tl_hide = gsap.timeline();
			// tl_hide.to(loader, { autoAlpha: 0, duration: 0.3 });
			// tl_hide.set(loader, { display: "none" });
			return;
		}

		// version-specific logs happen below

		// mark loader active and notify listeners
		aethos.loader.isActive = true;
		document.dispatchEvent(new CustomEvent("aethos:loaderStart"));

		// hide HC
		aethos.functions.showHC(false);

		// Store current visit time
		localStorage.setItem("aethos_last_visit", Date.now().toString());

		requestAnimationFrame(() => {
			// Disable scrolling
			aethos.helpers.pauseScroll(true);
		});

		let header = document.querySelector(".header");
		let lottie_container = document.querySelector(".site-loader_lottie");
		let pageBg = aethos.helpers.getProp("--color--page-bg");
		let header_logo_wrap = header?.querySelector(".header-bar_logo-wrap");
		let header_logo = header?.querySelector(".header-bar_middle svg.logo");
		let header_bar_inner = header?.querySelector(".header-bar_inner");

		// Check if any required element is missing
		if (!header || !loader || !lottie_container || !header_logo_wrap || !header_logo) {
			console.warn("One or more required elements are missing. Exiting...");
			aethos.functions.showHC(true);
			aethos.helpers.pauseScroll(false);
			return; // Exit early
		}

		// get height of header logo
		let logo_h = aethos.helpers.getProp("--c--header--logo-h");

		// apply a tiny tweak to this to try to get Lottie logo to line up with header logo
		let logo_marginTop = "0.1rem";
		let adjusted_logo_h = "2.13rem";
		if (window.innerWidth < 768) {
			adjusted_logo_h = "1.563rem";
			adjusted_logo_h = header_bar_inner.offsetHeight + "px";
		}

		let loader_lottie = lottie.loadAnimation({
			container: lottie_container,
			renderer: "svg",
			loop: false,
			autoplay: false,
			path: "https://cdn.prod.website-files.com/668fecec73afd3045d3dc567/67a389b78b1e2fe99b624193_aethoslogo_Siteloader_v4.json",
		});

		function runLoaderV2() {
			const fallbackProgress = 0.38;
			const lottieFadeInDuration = 0.15;
			const lottiePausePercent = 0.85;

			// v2: no clip/mask reveal; hero fades in at full scale
			gsap.set(loader, { display: "flex" }); // show loader
			gsap.set(".header-bar", { y: "-100%" }); // hide header buttons offscreen at first
			gsap.set(".site-loader_lottie-spacer", { height: 0 }); // pushes logo up later
			gsap.set(".section-hero-home", { autoAlpha: 0 });
			gsap.set(".hero-home_content", { autoAlpha: 0 });
			gsap.set(".hero-home_media-wrap", { scale: 1 });
			// gsap.set(header_logo, { opacity: 0 });
			gsap.set(".site-loader_img-clip", { display: "none" });
			gsap.set(lottie_container, { autoAlpha: 0 });

			loader_lottie.addEventListener("DOMLoaded", () => {
				const totalFrames = loader_lottie.totalFrames;

				const startFrameParamRaw =
					(typeof getParam === "function" && getParam("siteLoaderStartFrame")) || undefined;
				const startFrameParam = startFrameParamRaw ? Number.parseInt(startFrameParamRaw, 10) : NaN;
				const startFrameSetting = Number.isFinite(aethos?.settings?.siteLoaderV2StartFrame)
					? aethos.settings.siteLoaderV2StartFrame
					: NaN;

				let startFrame = Number.isFinite(startFrameParam)
					? startFrameParam
					: Number.isFinite(startFrameSetting)
						? startFrameSetting
						: Math.round((totalFrames - 1) * fallbackProgress);

				startFrame = Math.max(0, Math.min(totalFrames - 1, startFrame));
				const startProgress = totalFrames > 1 ? startFrame / (totalFrames - 1) : 0;
				const remainingDuration = 3.5 * (1 - startProgress);
				const revealAt = Math.max(0, remainingDuration - 0) + 0.75;

				// only play lottie until a certain point, defined by lottiePausePercent
				const pauseFrame = Math.round((totalFrames - 1) * lottiePausePercent);

				console.log(
					`Site loader v2: startFrame=${startFrame}, startProgress=${(startProgress * 100).toFixed(
						2,
					)}%, remainingDuration=${remainingDuration.toFixed(2)}, revealAt=${revealAt.toFixed(2)}`,
				);

				// pause at the desired start point, then fade in, then play
				loader_lottie.goToAndStop(startFrame, true);

				let tl = gsap.timeline({ paused: true, onComplete: loaderEnds_v2 });

				// basic fade in of the (paused) lottie
				tl.to(
					lottie_container,
					{ autoAlpha: 1, duration: lottieFadeInDuration, ease: "power2.out" },
					0,
				);

				let playhead = { frame: startFrame };
				tl.to(
					playhead,
					{
						frame: pauseFrame,
						duration: remainingDuration,
						ease: "none",
						onUpdate: () => {
							loader_lottie.goToAndStop(playhead.frame, true);
						},
					},
					lottieFadeInDuration,
				);

				// change bg color near end
				tl.to(loader, { backgroundColor: "transparent", duration: 1.5 }, revealAt - 0.25);

				// hero fades in (no mask/multi-step reveal; already at full scale)
				tl.to(
					".section-hero-home",
					{ autoAlpha: 1, duration: 1.5, ease: "power4.inOut" },
					revealAt + 0,
				);

				// show content
				tl.to(
					".hero-home_content",
					{ autoAlpha: 1, duration: 1.5, ease: "power4.inOut" },
					revealAt - 0.25,
				);

				// bring in header buttons
				tl.to(".header-bar", { y: 0, duration: 1.5, ease: "power4.inOut" }, revealAt - 0.25);

				tl.to(loader, { autoAlpha: 0, duration: 0.5, ease: "power2.out" }, revealAt + 0);

				tl.play();
			});
		}

		aethos.log("Page loader running (v2)");
		runLoaderV2();

		// enable scrolling
		function loaderEnds_v2() {
			gsap.set(loader, { display: "none" }); // hide loader

			// resume scroll
			requestAnimationFrame(() => {
				aethos.helpers.pauseScroll(false);
			});

			// show HC
			aethos.functions.showHC(true);

			// mark loader finished and notify listeners
			aethos.loader.isActive = false;
			document.dispatchEvent(new CustomEvent("aethos:loaderEnd"));
		}
	};

	/******/
	/***  FUNCTIONS - NAV ***/
	/******/

	// nav open/close animations
	// replaces WF animation
	aethos.functions.nav = function () {
		// nav button
		const navBtn = document.querySelector(".nav-btn");
		if (!navBtn) return;

		// Elements - main nav
		const global_elements = {
			nav: document.querySelector(".nav"),
			bg: document.querySelector(".nav_bg"),
			bar: document.querySelector(".header-bar"),
			overlay: document.querySelector(".nav_links-overlay"),
			content1: document.querySelector(".nav_grid"),
			content2: document.querySelector(".nav_grid-secondary"),
			textSelector: ".nav-btn_text",
			barColor_closed: aethos.helpers.getProp("--color--page-bg"),
			barColor_open: aethos.helpers.getProp("--color--cream--light"),
		};

		// Elements - dest nav
		const dest_elements = {
			nav: document.querySelector(".dest-nav"),
			bg: document.querySelector(".dest-nav_bg"),
			bar: document.querySelector(".header-bar"),
			overlay: null,
			content1: document.querySelector(".dest-nav_content"),
			content2: null,
			textSelector: ".nav-btn_text",
			barColor_closed: aethos.helpers.getProp("--color--page-bg"),
			barColor_open: aethos.helpers.getProp("--color--cream--light"),
		};

		// Classes
		const classes = {
			global: aethos.helpers.globalNavClass || "nav-open",
			dest: aethos.helpers.destNavClass || "dest-nav-open",
			club: aethos.helpers.clubNavClass || "club-nav-open",
		};

		// GSAP timeline defaults
		const tlDefaults = { duration: 0.6, ease: "power4.inOut" };

		// Initialize timelines with defaults
		// GSAP Timelines
		const timelines = {
			open: gsap.timeline({ paused: true, defaults: tlDefaults }),
			close: gsap.timeline({ paused: true, defaults: tlDefaults }),
			burger: gsap.timeline({ paused: true, defaults: tlDefaults }),
		};
		aethos.nav.timelines = timelines; // For debugging

		// Initial state setup
		function setInitialStates(els) {
			aethos.log("Setting initial nav states");
			gsap.set([els.nav, els.content1, els.overlay], { display: "none" });
			gsap.set(els.bar, { backgroundColor: els.barColor_closed });
			gsap.set(els.bg, { display: "none", scaleY: 0, opacity: 0 });
			gsap.set(els.content2, { opacity: 0 });
			gsap.set(els.overlay, { y: 0 });
			gsap.set(els.textSelector, { y: 0 });
		}
		setInitialStates(global_elements);

		// Open nav animation
		function animateOpenNav(tl, els, barColor_open) {
			tl.clear();
			tl.set([els.nav, els.bg, els.overlay], { display: "block" })
				.to(els.textSelector, { y: "-100%" }, 0)
				.to(els.bg, { scaleY: 1, opacity: 1 }, 0)
				.to(els.bar, { backgroundColor: barColor_open }, 0)
				.to(els.overlay, { y: "-200%", duration: 2, ease: "none" }, 0.6)
				.to(els.content2, { opacity: 1, duration: 1.2, ease: "power3.inOut" }, 0.6)
				.set(els.content1, { display: "grid" }, 0.6);
		}

		// Close nav animation
		function animateCloseNav(tl, els, barColor_closed) {
			tl.clear();
			tl.to(els.overlay, { y: 0, duration: 0.75, ease: "none" }, 0)
				.to(els.content2, { opacity: 0 }, 0)
				.to(els.textSelector, { y: 0 }, 0)
				.to(els.bg, { scaleY: 0, duration: 0.8 }, 0.75)
				.set(els.content1, { display: "none" }, 0.75)
				.to(els.bg, { opacity: 0, duration: 0.8 }, 1.05)
				.to(
					els.bar,
					{
						backgroundColor: barColor_closed,
						duration: 0.8,
						ease: "power4.out",
					},
					1.05,
				)
				.set([els.nav, els.bg], { display: "none" }, 1.85);
		}

		// Initialize animations
		animateOpenNav(aethos.nav.timelines.open, global_elements, global_elements.barColor_open);
		animateCloseNav(aethos.nav.timelines.close, global_elements, global_elements.barColor_closed);

		// burger timeline - this was just a CSS animation but this fails for some reason on Masterbrand pages
		function setUpBurgerTimeline() {
			aethos.nav.timelines.burger.to(
				".nav-btn_icon-wrap > svg path:nth-child(1)",
				{
					rotate: 45,
					y: 7,
					duration: 0.4,
					ease: "easeInOut",
				},
				0,
			);

			aethos.nav.timelines.burger.to(
				".nav-btn_icon-wrap > svg path:nth-child(2)",
				{
					opacity: 0,
					duration: 0.2,
					ease: "easeInOut",
				},
				0,
			); // Fade out slightly earlier

			aethos.nav.timelines.burger.to(
				".nav-btn_icon-wrap > svg path:nth-child(3)",
				{
					rotate: -45,
					y: -7,
					duration: 0.4,
					ease: "easeInOut",
				},
				0,
			);
		}
		setUpBurgerTimeline();

		// Track nav state
		aethos.nav.isNavOpen = aethos.nav.isNavOpen || false;

		// Close nav
		aethos.nav.close = function () {
			aethos.log("close nav");
			// Play close animation
			aethos.nav.timelines.close.play(0);
			// remove class
			// aethos.nav.timelines.burger.reverse();
			document.body.classList.remove(classes.global);
			// enable scroll
			ScrollTrigger.refresh();
			aethos.helpers.pauseScroll(false);
			// update
			aethos.nav.isNavOpen = false;
			aethos.nav.forceShowHeader(false);
		};

		// Open nav
		aethos.nav.open = function () {
			aethos.log("open nav");
			// force open header
			aethos.nav.forceShowHeader(true);
			// Play open animation
			aethos.nav.timelines.open.play(0);
			// add class
			// aethos.nav.timelines.burger.play(0);
			document.body.classList.add(classes.global);
			// disable scroll
			ScrollTrigger.refresh();
			aethos.helpers.pauseScroll(true);
			// update
			aethos.nav.isNavOpen = true;
		};

		// Toggle nav
		aethos.nav.toggleNav = function () {
			aethos.log("isNavOpen: " + aethos.nav.isNavOpen);

			// if an animation is running, pause it
			if (aethos.nav.timelines.close.isActive()) {
				aethos.nav.timelines.close.pause();
			}
			if (aethos.nav.timelines.open.isActive()) {
				aethos.nav.timelines.open.pause();
			}

			// open or close nav
			if (aethos.nav.isNavOpen) {
				aethos.nav.close();
			} else {
				aethos.nav.open();
			}
		};

		// force close - used after back button
		aethos.nav.forceClose = function () {
			aethos.log("force close nav");
			// pause open if running
			if (aethos.nav.timelines.open.isActive()) {
				aethos.nav.timelines.open.pause();
			}
			// run close immediately
			aethos.nav.timelines.close.progress(1);
			// reset everything back to initial state in case browser preserves some inline styles
			setInitialStates(global_elements);
			// remove class
			document.body.classList.remove(classes.global);
			// update bool
			aethos.nav.isNavOpen = false;
			// turn on scroll
			aethos.helpers.pauseScroll(false);
		};

		// Remove existing event listener, if any
		navBtn.removeEventListener("click", aethos.nav.toggleNav);

		// Add event listener
		navBtn.addEventListener("click", aethos.nav.toggleNav);

		// close nav when window resized to mbl
		function handleResize(width) {
			// for default theme - mbl and smaller
			if (aethos.settings.theme == "default" || !aethos.settings.theme) {
				if (width <= aethos.breakpoints.mbl) {
					aethos.nav.close();
				}
			}
			// dest - remove dest nav class on tab and smaller on close
			if (
				aethos.settings.theme &&
				aethos.settings.theme !== "default" &&
				aethos.settings.theme !== "club"
			) {
				if (width <= aethos.breakpoints.tab) {
					document.body.classList.remove(classes.dest);
					document.body.classList.remove(classes.global);
				}
			}
			// club
			if (aethos.settings.theme == "club") {
				if (width <= aethos.breakpoints.tab) {
					document.body.classList.remove(classes.club);
					document.body.classList.remove(classes.global);
				}
			}
		}

		// Add resize event listener to handle window resizing - for width only
		var prevWidth = window.innerWidth;
		window.addEventListener("resize", function () {
			var width = window.innerWidth;
			if (width !== prevWidth) {
				prevWidth = width;
				handleResize(width);
			}
		});

		// Initial check in case the page loads in mobile size
		// currently disabled as this breaks back button/force close for some reason
		// handleResize();
	};

	/* Header hide/show */
	aethos.anim.headerReveal = function () {
		if (!aethos.settings.dev.headerReveal) {
			return;
		}

		aethos.nav.headerForcedShown = false;
		const hideThreshold = 100; // Distance to scroll before hiding is allowed
		const showThreshold = 50; // Distance from the top where the header is always shown

		// if we are on a non-destination page...

		// if (!aethos.settings.theme || aethos.settings.theme == "default") {

		// EDIT - we no longer handle different themes differently - we just hide/show all
		aethos.nav.headerRevealAnim = gsap
			.from(".headers", {
				yPercent: -100,
				paused: true,
				duration: 0.5,
			})
			.progress(1);

		let lastScrollY = window.scrollY;
		let scrollBuffer = 0;

		aethos.headerScrollTrigger = ScrollTrigger.create({
			start: "top -1px",
			end: "max",
			pin: ".site-header",
			pinSpacing: false,
			onUpdate: (self) => {
				// prevent header from hiding if it was forced to show
				if (aethos.nav.headerForcedShown) {
					return;
				}

				const currentScrollY = window.scrollY;
				const deltaY = currentScrollY - lastScrollY;

				if (currentScrollY <= showThreshold) {
					// **Always show header near top**
					aethos.nav.headerRevealAnim.play();
					scrollBuffer = 0;
				} else if (deltaY > 0 && currentScrollY > hideThreshold) {
					// **Only hide after scrolling past hideThreshold**
					aethos.nav.headerRevealAnim.reverse();
					scrollBuffer = 0;
				} else if (deltaY < 0) {
					// **Reveal header when scrolling up**
					scrollBuffer -= deltaY;
					if (scrollBuffer >= 50) {
						aethos.nav.headerRevealAnim.play();
						scrollBuffer = 0;
					}
				}

				lastScrollY = currentScrollY; // Update last scroll position
			},
		});
		// } else if (aethos.settings.theme == "club") {
		// 	aethos.headerScrollTrigger = ScrollTrigger.create({
		// 		start: "top -1px",
		// 		end: "max",
		// 		pin: ".club-header",
		// 	});
		// } else {
		// 	let mm = gsap.matchMedia();

		// 	aethos.headerScrollTrigger = ScrollTrigger.create({
		// 		start: "top -1px",
		// 		end: "max",
		// 		pin: ".dest-header",
		// 	});

		// 	// mm.add(`(max-width: ${aethos.breakpoints.mbl}px)`, () => {
		// 	// 	aethos.nav.headerRevealAnim = gsap
		// 	// 		.from(".header-bar", {
		// 	// 			yPercent: -100,
		// 	// 			paused: true,
		// 	// 			duration: 0.5,
		// 	// 		})
		// 	// 		.progress(1);

		// 	// 	let lastScrollY = window.scrollY;
		// 	// 	const scrollThreshold = 50;
		// 	// 	let scrollBuffer = 0;

		// 	// 	aethos.headerScrollTrigger2 = ScrollTrigger.create({
		// 	// 		start: "top -1px",
		// 	// 		end: "max",
		// 	// 		onUpdate: (self) => {
		// 	// 			if (aethos.nav.headerForcedShown) {
		// 	// 				return;
		// 	// 			}

		// 	// 			const currentScrollY = window.scrollY;
		// 	// 			const deltaY = currentScrollY - lastScrollY;

		// 	// 			if (deltaY > 0) {
		// 	// 				aethos.nav.headerRevealAnim.reverse();
		// 	// 				scrollBuffer = 0;
		// 	// 			} else if (deltaY < 0) {
		// 	// 				scrollBuffer -= deltaY;
		// 	// 				if (scrollBuffer >= scrollThreshold) {
		// 	// 					aethos.nav.headerRevealAnim.play();
		// 	// 					scrollBuffer = 0;
		// 	// 				}
		// 	// 			}

		// 	// 			lastScrollY = currentScrollY;
		// 	// 		},
		// 	// 	});
		// 	// });
		// }
	};

	// function to force show header
	aethos.nav.forceShowHeader = function (bool) {
		if (bool) {
			aethos.log("force show header ON");
			aethos.nav.headerForcedShown = true;
			// Ensure animation exists before playing
			if (aethos.nav.headerRevealAnim) {
				gsap.set(".header-bar", { clearProps: "transform" });
				ScrollTrigger.refresh();
			}
		} else {
			aethos.log("force show header OFF");
			aethos.nav.headerForcedShown = false;
			if (aethos.nav.headerRevealAnim) {
				gsap.set(".header-bar", { clearProps: "transform" });
				ScrollTrigger.refresh();
			}
		}
	};

	/* Show nav images on nav link hover */
	aethos.anim.NavImage = function () {
		const navLinkTriggers = document.querySelectorAll(".anim-nav-img_trigger[data-link-id]");
		const navLinkImgs = document.querySelectorAll(".anim-nav-img_target[data-link-id]");
		const navLinkImgDefault = document.querySelector(".nav_img-wrap.is-default");
		if (navLinkImgDefault) {
			navLinkImgDefault.classList.add("is-active");
		}

		navLinkTriggers.forEach((link) => {
			link.addEventListener("mouseenter", () => {
				const linkId = link.getAttribute("data-link-id");
				let imageFound = false;

				navLinkImgs.forEach((img) => {
					if (img.getAttribute("data-link-id") === linkId) {
						img.classList.add("is-active");
						imageFound = true;
					} else {
						img.classList.remove("is-active");
					}
				});

				// Toggle default image visibility
				navLinkImgDefault.classList.toggle("is-active", !imageFound);
			});

			link.addEventListener("mouseleave", () => {
				navLinkImgs.forEach((img) => img.classList.remove("is-active"));
				navLinkImgDefault.classList.add("is-active");
			});
		});
	};

	// Fetch the destination-specific nav
	aethos.functions.buildDestinationNav = async function () {
		// only run if this is a destination page
		if (!aethos.settings.destinationSlug) {
			return;
		}

		// set some constants
		const topMenu_selector = ".dest-nav_top";
		const bottomMenu_selector = ".dest-nav_bottom";
		const topMenu_underlineWidthProp = "--dest-nav-underline-width";
		const topMenu_underlineOffsetProp = "--dest-nav-underline-offset-x";
		const bottomMenu_underlineWidthProp = "--dest-nav-underline-width-bot";
		const bottomMenu_underlineOffsetProp = "--dest-nav-underline-offset-x-bot";
		const topMenu_listSelector = ".dest-nav_list"; // selector for the list of links in top
		const bottomMenu_listSelector = ".dest-nav_child-list"; // selector for the list of links in bottom
		const topLinkMatchString =
			":not(.w-condition-invisible) > .link-cover:not(.w-condition-invisible):not(.dest-nav_brand-link):not([href='']):not(.is-child)"; //Exclude invisible links and brand link, and empty hrefs, and child links
		const bottomLinkMatchString =
			":not(.w-condition-invisible) > .link-cover:not(.w-condition-invisible):not(.dest-nav_brand-link):not([href=''])"; // Exclude invisible links, brand link, and empty hrefs

		async function fetchDestinationNav(destinationSlug) {
			try {
				aethos.log(`Fetching navigation for destination: ${destinationSlug}`);

				// Fetch the destination-specific page
				const response = await fetch(`/destinations/${destinationSlug}`);
				if (!response.ok) throw new Error("Failed to fetch the destination nav");

				// Parse the response HTML to extract the .dest-nav element
				const responseText = await response.text();
				const tempDiv = document.createElement("div");
				tempDiv.innerHTML = responseText;
				const fetchedNav = tempDiv.querySelector(".dest-nav");

				if (!fetchedNav) throw new Error(".dest-nav element not found in the fetched page");

				aethos.log(`Successfully fetched navigation for destination: ${destinationSlug}`);
				return fetchedNav;
			} catch (error) {
				console.error(`Error fetching navigation: ${error.message}`);
				return null;
			}
		}

		async function setupNavigation() {
			return new Promise(async (resolve, reject) => {
				try {
					// Check if navigation already exists on the page
					let navElement = document.querySelector(".site-header .dest-nav");

					if (navElement) {
						aethos.log("Navigation already exists on the page. Skipping fetch.", "info");
					} else {
						// Retrieve the destination slug from aethos.settings
						const destinationSlug = aethos.settings.destinationSlug;

						if (!destinationSlug) {
							aethos.log("Destination slug not found in aethos.settings");
							return reject("Destination slug not found");
						}

						aethos.log(`Starting navigation setup for destination: ${destinationSlug}`);

						// Fetch the destination-specific navigation
						navElement = await fetchDestinationNav(destinationSlug);

						if (!navElement) {
							console.warn("Failed to retrieve the navigation");
							return reject("Failed to retrieve navigation");
						}

						// Insert the fetched nav into the .header element
						const headerElement = document.querySelector(".dest-header .dest-nav-wrap");
						if (!headerElement) {
							console.warn(".header element not found on the page");
							return reject(".header element not found");
						}

						// Keep the nav hidden during processing

						navElement.style.display = "none";
						headerElement.appendChild(navElement);
					}

					// Process the navigation
					aethos.log("Processing the navigation structure");
					processNavigation(navElement);

					// Show the navigation after processing
					navElement.style.display = "";
					aethos.log("Navigation processing complete. Navigation is now visible.");

					// run our links function again to ensure any new links in the nav have the right params for page transitions
					aethos.functions.listingLinks();

					// Resolve the promise when done
					resolve();
				} catch (error) {
					console.error(`Error during navigation setup: ${error}`);
					reject(error);
				}
			});
		}

		function processNavigation(navElement) {
			// Select all nav items within the fetched .dest-nav element
			const navItems = Array.from(navElement.querySelectorAll(".dest-nav_item"));

			// Separate primary and secondary items
			const primaryItems = [];
			const secondaryItems = [];

			navItems.forEach((item) => {
				const level = item.getAttribute("aethos-nav-level");
				const parentId = item.getAttribute("aethos-nav-parent-id");
				const bottomContainer = item.querySelector(".dest-nav_bottom");

				if (!level) {
					// If `aethos-nav-level` is blank, it's a primary item
					primaryItems.push({
						element: item,
						id: item.getAttribute("aethos-nav-id"),
						bottomContainer: bottomContainer,
					});
				} else if (level === "secondary") {
					// If `aethos-nav-level` is 'secondary', it's a secondary item
					secondaryItems.push({
						element: item,
						parentId: parentId || null, // Set to null if empty
					});
				}
			});

			// Reference to the .dest-nav_bottom container within the fetched nav
			const bottomContainer_global = navElement.querySelector(".dest-nav_bottom");

			if (!bottomContainer_global) {
				console.warn(".dest-nav_bottom element not found within the fetched nav");
				return;
			}

			// Process primary items
			primaryItems.forEach((primary) => {
				// Create a container for the secondary links related to this primary
				const childContainer = document.createElement("div");
				childContainer.classList.add("dest-nav_child-list");

				// Assign the primary ID to the child container
				if (primary.id) {
					childContainer.setAttribute("aethos-nav-id", primary.id);
					// aethos.log(
					// 	`Creating child container for primary item with ID: ${primary.id}`
					// );
				}

				// Function to create a clone of the primary item, but without appending it
				function clonePrimary(primary) {
					const clone = primary.element.cloneNode(true);
					const cloneTextEl = clone.querySelector(
						".dest-nav_link-text:not(.w-condition-invisible)",
					);
					cloneTextEl.innerHTML = "All " + cloneTextEl.innerHTML; // append 'All' to clone link text
					clone.classList.add("is-clone");
					primary.clonedElement = clone; // store reference to use later
					primary.cloned = true;
				}

				// Append secondary items that belong to this primary
				secondaryItems.forEach((secondary) => {
					if (secondary.parentId === primary.id) {
						// aethos.log(
						// 	`Appending secondary item to primary item with ID: ${primary.id}`
						// );

						childContainer.appendChild(secondary.element);
						primary.element.setAttribute("aethos-nav-children", "true");

						// Create clone if it hasn't been done yet
						if (!primary.cloned) {
							clonePrimary(primary);
						}
					}
				});

				// Append the clone to the end of the child container, if it exists
				if (primary.cloned && primary.clonedElement) {
					childContainer.appendChild(primary.clonedElement);
				}

				// Append the child container to the .dest-nav_bottom if it has children
				if (childContainer.children.length > 0) {
					primary.bottomContainer.appendChild(childContainer);
					// aethos.log(
					// 	`Child container for primary item with ID: ${primary.id} added to .dest-nav_bottom`
					// );
				}
			});

			// Hide any secondary items with no parent or invalid parent reference
			secondaryItems.forEach((secondary) => {
				if (
					!secondary.parentId ||
					!primaryItems.some((primary) => primary.id === secondary.parentId)
				) {
					// Hide the orphaned secondary link
					secondary.element.style.display = "none";
					console.warn(`Hiding orphaned secondary item with parent ID: ${secondary.parentId}`);
				}
			});

			// open Global Nav from Dest Nav
			const globalNavLink = navElement.querySelector(".dest-nav_link.is-global");
			const globalMenuButton = document.querySelector(".header .nav-btn");
			const destMenuButton = document.querySelector(".header .dest-nav-btn");
			if (globalNavLink && globalMenuButton && destMenuButton) {
				globalNavLink.addEventListener("click", (event) => {
					destMenuButton.click();
					globalMenuButton.click();
				});
			} else {
			}

			// when dest menu button is clicked, toggle a class on the <body> so we can keep track
			if (destMenuButton) {
				destMenuButton.addEventListener("click", () =>
					document.body.classList.toggle(aethos.helpers.destNavClass),
				);
			}
		}

		function setupUnderlines() {
			const menu_top = document.querySelector(topMenu_selector); // top menu
			const menus_bottom = Array.from(document.querySelectorAll(bottomMenu_selector)).filter(
				(menu) => menu.querySelector(".dest-nav_item"),
			); // all bottom menus that actually have links in
			const currentPath = window.location.pathname; // current page path
			let topActiveLink; // active link in top menu

			// Find the active link in the top menu
			const links_top = Array.from(menu_top.querySelectorAll(topLinkMatchString));
			topActiveLink = getActiveLink(links_top, currentPath);
			if (topActiveLink) {
				topActiveLink.classList.add("active");
				menuUnderline(
					menu_top,
					topActiveLink,
					topMenu_underlineWidthProp,
					topMenu_underlineOffsetProp,
					topMenu_listSelector,
					false,
				);
			} else {
				// set offset to a reasonable starting pos
				hoverFallback(menu_top, topMenu_underlineOffsetProp);
			}

			// look for active links in bottom menu
			menus_bottom.forEach((menu) => {
				let links = Array.from(menu.querySelectorAll(bottomLinkMatchString));
				let activeLink = getActiveLink(links, currentPath);

				// if there is an active link in this bottom menu...
				if (activeLink) {
					activeLink.classList.add("active");

					// temporarily show bottom menu so we can add underline correctly
					gsap.set(menu, { display: "grid", autoAlpha: 1 });

					menuUnderline(
						menu,
						activeLink,
						bottomMenu_underlineWidthProp,
						bottomMenu_underlineOffsetProp,
						bottomMenu_listSelector,
						false,
					);

					// rehide bottom menu
					gsap.set(menu, { display: "none", autoAlpha: 0 });

					// Also update the parent active link for the top menu, if available.
					const parentData = getParent(menu);
					if (parentData && parentData.link) {
						topActiveLink = parentData.link;
						topActiveLink.classList.add("active");
						menuUnderline(
							menu_top,
							topActiveLink,
							topMenu_underlineWidthProp,
							topMenu_underlineOffsetProp,
							topMenu_listSelector,
							false,
						);
					}
				}
				// if not, set fallback
				else {
					hoverFallback(menu, bottomMenu_underlineOffsetProp);
				}

				// **Add event listeners for this bottom menu using its own active link**
				addUnderlineEventListeners(menu, activeLink, "bottom", getParent(menu));

				// }
			});

			// now add underline hover behaviour
			addUnderlineEventListeners(menu_top, topActiveLink, "top");
		}

		function getParent(link_or_menu) {
			let parentItem = link_or_menu.closest(".dest-nav_item[aethos-nav-children='true']");
			if (!parentItem) {
				return;
			}
			let parentMenu = parentItem.closest(topMenu_selector); // should be same as menu_top
			if (!parentMenu) {
				return;
			}
			let parentLink = parentItem.querySelector(topLinkMatchString);
			let parent = { link: parentLink, menu: parentMenu };
			return parent;
		}

		function addUnderlineEventListeners(menu, activeLink, type, parent = false) {
			let underlineWidthProp, underlineOffsetProp, listClass;

			if (type === "top") {
				underlineWidthProp = topMenu_underlineWidthProp;
				underlineOffsetProp = topMenu_underlineOffsetProp;
				listClass = topMenu_listSelector;
			} else {
				underlineWidthProp = bottomMenu_underlineWidthProp;
				underlineOffsetProp = bottomMenu_underlineOffsetProp;
				listClass = bottomMenu_listSelector;
			}
			menu.addEventListener("mouseover", (event) => {
				// Only handle events on elements with the class 'link-cover'
				// and for the parent's menu, ignore child items.
				if (
					event.target.classList.contains("link-cover") &&
					!(type === "top" && event.target.classList.contains("is-child"))
				) {
					menuUnderline(menu, event.target, underlineWidthProp, underlineOffsetProp);
				}

				// if we are hovering over a bottom menu, trigger the parent item hover
				if (type === "bottom" && parent && parent.link) {
					menuUnderline(
						parent.menu,
						parent.link,
						topMenu_underlineWidthProp,
						topMenu_underlineOffsetProp,
					);
				}
			});

			menu.addEventListener("mouseleave", () => {
				if (activeLink) {
					menuUnderline(menu, activeLink, underlineWidthProp, underlineOffsetProp);
				} else {
					menu.style.setProperty(underlineWidthProp, "0");
				}
			});

			// on window resize, update the underline position
			window.addEventListener("resize", () => {
				if (activeLink) {
					menuUnderline(
						menu,
						activeLink,
						underlineWidthProp,
						underlineOffsetProp,
						listClass,
						false,
					);
				}
			});
		}

		function hoverFallback(menu, prop) {
			menu.style.setProperty(prop, `${window.innerWidth * 0.5}px`);
		}

		function showSubnavOnHover() {
			const primaryItems = document.querySelectorAll(
				".dest-nav_item[aethos-nav-children='true']", // get primary items with children
			);

			primaryItems.forEach((primaryItem) => {
				const primaryId = primaryItem.getAttribute("aethos-nav-id");

				// Find the corresponding sub-navigation container
				const subnav = primaryItem.querySelector(
					`.dest-nav_child-list[aethos-nav-id="${primaryId}"]`,
				);

				const subnav_wrapper = primaryItem.querySelector(".dest-nav_bottom");

				function setupSubnavTimeline() {
					gsap.set(subnav, { overflow: "hidden" });

					var tl = gsap
						.timeline({
							paused: true,
							// reversed: true,
							onReverseComplete: function () {
								gsap.set(subnav_wrapper, { autoAlpha: 0 });
							},
						})
						.set(subnav_wrapper, { display: "grid", autoAlpha: 1 })
						.fromTo(
							subnav,
							{ autoAlpha: 0, height: 0 },
							{
								autoAlpha: 1,
								height: "auto",
								duration: 0.2,
							},
						)
						.fromTo(
							subnav.querySelectorAll(".dest-nav_link"),
							{ autoAlpha: 0 },
							{
								autoAlpha: 1,
								duration: 0.15,
								stagger: 0.075,
							},
							0,
						);

					return tl;
				}

				if (subnav) {
					gsap.matchMedia().add(`(min-width: ${aethos.breakpoints.tab + 1}px)`, () => {
						aethos.log("setting up subnav hover");
						const tl = setupSubnavTimeline();

						// Desktop: toggle timeline on hover
						let isHovered = false;

						function toggleTimeline() {
							isHovered ? tl.play() : tl.reverse();
						}

						primaryItem.addEventListener("mouseenter", () => {
							isHovered = true;
							toggleTimeline();
						});

						primaryItem.addEventListener("mouseleave", () => {
							isHovered = false;

							toggleTimeline();
						});

						subnav.addEventListener("mouseenter", () => {
							isHovered = true;

							toggleTimeline();
						});

						subnav.addEventListener("mouseleave", () => {
							isHovered = false;

							toggleTimeline();
						});

						// Cleanup function for when the media query condition changes
						return () => {
							aethos.log("turning off subnav hover");
						};
					});

					gsap.matchMedia().add(`(max-width: ${aethos.breakpoints.tab}px)`, () => {
						const tl = setupSubnavTimeline();

						let isOpen = false;

						primaryItem.addEventListener("click", () => {
							isOpen = !isOpen;
							isOpen ? tl.play() : tl.reverse();
						});

						// Back button closes subnav
						const backBtn = document.querySelector(".dest-nav_back");
						if (backBtn) {
							backBtn.addEventListener("click", () => {
								gsap.set(subnavWrapper, { display: "none" });
								isOpen = false;
								tl.reverse();
							});
						}

						// Cleanup function for when the media query condition changes
						return () => {};
					});
				}
			});
		}

		// Run the setup and animation functions sequentially
		try {
			// Wait for the navigation setup to complete
			await setupNavigation();

			// refresh scrolltrigger pagewide
			ScrollTrigger.refresh();

			// Add navigation hover effects for top and bottom menus
			$(".dest-nav_bottom .link-cover").addClass("is-child"); // Patch to distinguish top and bottom items

			setupUnderlines();

			showSubnavOnHover();

			document.querySelector(".dest-nav").classList.add("is-ready");
			aethos.log("Destination nav setup complete");
		} catch (error) {
			console.error("Error setting up the destination navigation:", error);
		}
	};

	/* club nav */
	aethos.functions.clubNav = function () {
		// open Global Nav from Club Nav
		const globalNavLink = document.querySelector(".club-nav_item.is-global");
		const globalMenuButton = document.querySelector(".header .nav-btn");
		const clubMenuButton = document.querySelector(".header .club-nav-btn");
		if (globalNavLink && globalMenuButton && clubMenuButton) {
			globalNavLink.addEventListener("click", (event) => {
				clubMenuButton.click(); // close club nav
				globalMenuButton.click(); // open global nav
			});
		} else {
		}

		// when club menu button is clicked, toggle a class on the <body> so we can keep track
		if (clubMenuButton) {
			clubMenuButton.addEventListener("click", () =>
				document.body.classList.toggle(aethos.helpers.clubNavClass),
			);
		}
	};

	/******/
	/*** ANIMATION FUNCTIONS - GENERAL ***/
	/******/

	/* Basic slide and fade animation */
	aethos.anim.fadeUp = function () {
		const getAnimAttr = (el, attr, defaultValue) => {
			const value = el.getAttribute(attr);
			return value !== null ? parseFloat(value) : defaultValue;
		};

		// For elements that are their own trigger
		const self_targets = gsap.utils.toArray(".anim_fade-up_self");
		self_targets.forEach((target) => {
			// Fetch animation attributes with defaults
			const opacity_duration = getAnimAttr(target, "aethos-anim-duration-opacity", 1);
			const y_duration = getAnimAttr(target, "aethos-anim-duration-y", 0.8);
			const y = getAnimAttr(target, "aethos-anim-y", 20);
			const start = target.getAttribute("aethos-anim-scroll-start") ?? "top 80%";

			// Initial setup
			gsap.set(target, { y: y, opacity: 0 });

			// Create animation timeline
			gsap
				.timeline({
					scrollTrigger: {
						trigger: target,
						start: start,
						scrub: false,
					},
				})
				.to(target, { y: 0, duration: y_duration })
				.to(target, { opacity: 1, duration: opacity_duration }, "<");
		});

		// For elements that have a different trigger
		const triggers = gsap.utils.toArray(".anim_fade-up_trigger");
		triggers.forEach((trigger) => {
			// Fetch animation attributes with defaults
			const stagger = getAnimAttr(trigger, "aethos-anim-stagger", 0);
			const y = getAnimAttr(trigger, "aethos-anim-y", 20);
			const opacity_duration = getAnimAttr(trigger, "aethos-anim-duration-opacity", 1);
			const y_duration = getAnimAttr(trigger, "aethos-anim-duration-y", 0.8);
			const start = trigger.getAttribute("aethos-anim-scroll-start") ?? "top 70%";

			// Initial setup for target elements within the trigger
			const targets = trigger.querySelectorAll(".anim_fade-up_target");
			gsap.set(targets, { y: y, opacity: 0 });

			// Create animation timeline with stagger
			gsap
				.timeline({
					scrollTrigger: {
						trigger: trigger,
						start: start,
						scrub: false,
					},
				})
				.to(targets, { y: 0, duration: y_duration, stagger: stagger })
				.to(targets, { opacity: 1, duration: opacity_duration, stagger: stagger }, "<");
		});
	};

	/* arch animation */
	aethos.anim.arch = function () {
		// Get all arch triggers on the page
		let arch_triggers = document.querySelectorAll(".anim-arch_trigger");

		arch_triggers.forEach((trigger) => {
			// Get the clip paths and related elements
			let arch_path = document.querySelector("#shape-arch path");
			let arch_path_bg = document.querySelector("#shape-arch-bg path");
			let arch_arch = trigger.querySelectorAll(".anim-arch_arch");
			let arch_logo = trigger.querySelector(".contact-hero_media-logo");

			if (
				!arch_path ||
				!arch_path_bg ||
				arch_arch.length === 0 ||
				(!arch_logo && trigger.querySelector(".contact-hero_media-logo"))
			) {
				return;
			}

			gsap.set(arch_path, {
				transformOrigin: "bottom left",
			});

			let newPath_start =
				"M 0 0.36 C 0 0.16 0.22 0 0.5 0 H 0.5 C 0.78 0 1 0.16 1 0.36 V 1 H 0 V 0.36";
			let newPath_end =
				"M 0 0.56 C 0 0.36 0.22 0.2 0.5 0.2 H 0.5 C 0.78 0.2 1 0.36 1 0.56 V 0.8 H 0 V 0.56";

			gsap.set([arch_path_bg, arch_path], {
				attr: { d: newPath_start },
			});

			// Create the timeline
			let tl = gsap.timeline({
				scrollTrigger: {
					trigger: trigger,
					start: "20% 95%",
				},
			});

			let timeScale = 0.75;
			if (aethos.settings.pageName === "contact") {
				timeScale = 1.5;
			}
			tl.timeScale(timeScale);

			// Animations
			tl.from(arch_arch, {
				y: "90%",
				duration: 1.75,
				ease: "power1.inOut",
			});

			let y = 0.2;
			tl.from(
				[arch_path, arch_path_bg],
				{
					attr: {
						d: newPath_end,
					},
					y: y,
					duration: 1.5,
					ease: "power1.inOut",
				},
				"<+=0.4",
			);

			tl.from(
				arch_path,
				{
					scale: 0.9,
					duration: 1,
					ease: "power1.inOut",
				},
				"<+=0.4",
			);

			if (arch_logo) {
				tl.from(
					arch_logo,
					{
						opacity: 0,
						duration: 1,
						ease: "power1.inOut",
					},
					"<+=0.4",
				);
			}
		});
	};

	/* short arch animation on Destination Homepage */
	aethos.anim.arch_short = function () {
		/* get all arch triggers on page */
		let arch_triggers = document.querySelectorAll(".anim-arch-short_trigger");
		arch_triggers.forEach((trigger) => {
			let arch_path_short = document.querySelector("#shape-arch-short path"); // short front img SVG clip path - used on Destination Homepage
			let arch_arch = gsap.utils.toArray(".anim-arch-short_arch", trigger); // the actual clip elements inside the trigger
			gsap.set(arch_path_short, {
				transformOrigin: "bottom center",
			});

			// timeline and scroll trigger. Trigger element is the default position of the img wrapper, the same as the top of the text
			let tl = gsap.timeline({
				scrollTrigger: {
					trigger: trigger,
					start: "20% 95%",
					markers: false,
				},
			});

			// move whole element (incl bg image) up
			tl.from(arch_arch, {
				y: "90%",
				duration: 1.75,
				ease: "power1.inOut",
			});

			//  apply a transform up to clip path
			tl.from(
				arch_path_short,
				{
					y: 0.2,
					duration: 1.5,
					ease: "power1.inOut",
				},
				"<+=0.4",
			);

			// scale clip path up
			tl.from(
				arch_path_short,
				{
					scale: 0.9,
					duration: 1,
					ease: "power1.inOut",
				},
				"<+=0.4",
			);
		});
	};

	/* stagger in anim - used in Destination Homepage Intro second part */
	aethos.anim.staggerIn = function () {
		/* get all stagger sections on page */
		/* we use a wrapper section to help us associate trigger to items easily, ie where the trigger is not necessarily a parent of the animated items */
		let stagger_sections = document.querySelectorAll(".anim-stagger-in_sect");
		stagger_sections.forEach((section) => {
			// get trigger - either current section, or a descendent
			let trigger;
			if (section.classList.contains("anim-stagger-in_trigger")) {
				trigger = section;
			} else {
				trigger = section.querySelector(".anim-stagger-in_trigger");
			}
			let items = gsap.utils.toArray(".anim-stagger-in_item", section); // elements to animate

			// Check if the trigger element has the `aethos-trigger-start` attribute

			if (!trigger) {
				return;
			}
			let startValue = trigger.getAttribute("aethos-trigger-start") || "20% 80%";

			let tl = gsap.timeline({
				scrollTrigger: {
					trigger: trigger,
					start: startValue, // Use the attribute value if present, otherwise default to "20% 80%"
					markers: false,
				},
			});

			gsap.set(items, {
				y: 20,
				// autoAlpha: 0, // set with critical CSS
			});

			tl.to(items, { y: 0, duration: 0.5, stagger: 0.25 });
			tl.to(items, { autoAlpha: 1, duration: 2, stagger: 0.25 }, "<"); // opacity anim is slightly longer
		});
	};

	/* add class when filter drawer is opened/closed */
	aethos.anim.filterDrawerOpenClose = function () {
		document.querySelectorAll(".grid-header_filter-btn").forEach((trigger) => {
			trigger.addEventListener("click", function () {
				this.x = ((this.x || 0) + 1) % 2;
				if (this.x) {
					this.closest(".card-grid-header").classList.add("is-open");
				} else {
					this.closest(".card-grid-header").classList.remove("is-open");
				}
			});
		});
	};

	/* lets us detect when one child in a group is hovered over, so we can style the others - e.g. nav links on desktop */
	aethos.anim.HoverTrigger = function () {
		const hover_triggers = document.querySelectorAll(".hover-trigger");
		hover_triggers.forEach((trigger) => {
			const parent = trigger.closest(".hover-trigger-parent");
			trigger.addEventListener("mouseover", function () {
				trigger.classList.add("is-active");
				parent.classList.add("is-child-active");
			});
			trigger.addEventListener("mouseout", function () {
				trigger.classList.remove("is-active");
				parent.classList.remove("is-child-active");
			});
		});
	};

	/* animated text effect 1 */
	aethos.anim.splitText = function () {
		let typeSplit;
		const targetClass = "anim-split";
		const linesClass = "anim-split_line";
		const maskClass = "anim-split_line-mask";

		function runSplit() {
			// only run on desktop
			if (window.innerWidth < 768) {
				if (typeSplit) typeSplit.revert(); // Ensure no instance remains
				return;
			}

			// Revert any previous SplitText instance
			if (typeSplit) {
				typeSplit.revert();
			}

			// Get all target elements
			const targetElements = document.querySelectorAll("." + targetClass);

			if (targetElements.length === 0) return;

			// Create new SplitText instance
			typeSplit = new SplitText("." + targetClass, {
				types: "lines",
				linesClass: linesClass,
			});

			// Append masks to each line and register elements for translation
			targetElements.forEach((element) => {
				const elementLines = element.querySelectorAll("." + linesClass);
				elementLines.forEach((line) => {
					const mask = document.createElement("div");
					mask.className = maskClass;
					line.appendChild(mask);
				});

				// Register element with translation system
				if (aethos.translation) {
					aethos.translation.registerElement(element, typeSplit, {
						type: "splitText",
						targetClass: targetClass,
						linesClass: linesClass,
						maskClass: maskClass,
					});
				}
			});

			// Create the animation once
			createAnimation();
		}

		function createAnimation() {
			const triggers = document.querySelectorAll("." + targetClass);

			triggers.forEach((trigger) => {
				const lines = trigger.querySelectorAll("." + linesClass);
				const masks = trigger.querySelectorAll("." + maskClass);

				const timeline = gsap.timeline({
					scrollTrigger: {
						trigger: trigger,
						start: "top 90%",
						end: "bottom 10%",
						scrub: true,
					},
				});

				timeline.to(masks, {
					width: "0%",
					duration: 1,
					ease: "power2.out",
					stagger: 0.5,
				});

				// Update timeline reference in translation data
				const elementData = aethos.translation?.splitTextElements?.get(trigger);
				if (elementData) {
					elementData.timeline = timeline;
				}
			});
		}

		// Initialize translation system first
		if (aethos.translation && !aethos.translation.isWeglotReady) {
			aethos.translation.init();
		}

		// Run the split and animation once
		runSplit();

		// Revert split on window resize without reanimating
		let windowWidth = window.innerWidth;
		window.addEventListener("resize", () => {
			if (windowWidth !== window.innerWidth) {
				windowWidth = window.innerWidth;
				if (typeSplit) {
					// Unregister elements from translation system
					const targetElements = document.querySelectorAll("." + targetClass);
					targetElements.forEach((element) => {
						if (aethos.translation) {
							aethos.translation.unregisterElement(element);
						}
					});

					typeSplit.revert();
				}

				// Re-run split after resize
				setTimeout(runSplit, 100);
			}
		});
	};

	// /* animated text effect 2 */
	// aethos.anim.splitTextBasic = function () {
	// 	let typeSplit;
	// 	const targetClass = "anim-split-basic";

	// 	function runSplit() {
	// 		// Revert any previous SplitText instance
	// 		if (typeSplit) {
	// 			typeSplit.revert();
	// 		}

	// 		// Get all target elements
	// 		const targetElements = document.querySelectorAll("." + targetClass);

	// 		if (targetElements.length === 0) return;

	// 		// Create new SplitText instance
	// 		typeSplit = new SplitText("." + targetClass, {
	// 			type: "lines",
	// 		});

	// 		// Register elements with translation system and set up animations
	// 		targetElements.forEach((element) => {
	// 			// Register element with translation system
	// 			if (aethos.translation) {
	// 				aethos.translation.registerElement(element, typeSplit, {
	// 					type: "splitTextBasic",
	// 					targetClass: targetClass,
	// 				});
	// 			}

	// 			// Set up the animation
	// 			const timeline = gsap.from(element.split?.lines || typeSplit.lines, {
	// 				scrollTrigger: {
	// 					trigger: element,
	// 					start: "top 70%",
	// 					toggleActions: "play none none none",
	// 				},
	// 				opacity: 0,
	// 				duration: 1,
	// 				stagger: 1 / (element.split?.lines?.length || typeSplit.lines.length),
	// 			});

	// 			// Update timeline reference in translation data
	// 			const elementData = aethos.translation?.splitTextElements?.get(element);
	// 			if (elementData) {
	// 				elementData.timeline = timeline;
	// 			}
	// 		});
	// 	}

	// 	// Initialize translation system first
	// 	if (aethos.translation && !aethos.translation.isWeglotReady) {
	// 		aethos.translation.init();
	// 	}

	// 	// Run the split and animation once
	// 	runSplit();

	// 	// Revert split on window resize without reanimating
	// 	let windowWidth = window.innerWidth;
	// 	window.addEventListener("resize", () => {
	// 		if (windowWidth !== window.innerWidth) {
	// 			windowWidth = window.innerWidth;

	// 			// Unregister elements from translation system
	// 			const targetElements = document.querySelectorAll("." + targetClass);
	// 			targetElements.forEach((element) => {
	// 				if (aethos.translation) {
	// 					aethos.translation.unregisterElement(element);
	// 				}
	// 			});

	// 			if (typeSplit) {
	// 				typeSplit.revert();
	// 			}

	// 			// Re-run split after resize
	// 			setTimeout(runSplit, 100);
	// 		}
	// 	});
	// };

	aethos.anim.splitTextBasic = function () {
		const targetClass = "anim-split-basic";
		let splitInstances = [];
		let resizeTimeout;
		let lastWidth = window.innerWidth;

		// --- core split function ---
		function runSplit() {
			// Fully revert old instances
			splitInstances.forEach((inst) => inst.revert());
			splitInstances = [];

			const els = document.querySelectorAll("." + targetClass);
			if (!els.length) return;

			els.forEach((el) => {
				// new instance per element
				const inst = new SplitText(el, { type: "lines" });
				splitInstances.push(inst);

				// register with translation system (if present)
				if (aethos.translation) {
					aethos.translation.registerElement(el, inst, {
						type: "splitTextBasic",
						targetClass: targetClass,
					});
				}

				const lines = inst.lines;

				const tl = gsap.from(lines, {
					opacity: 0,
					duration: 1,
					stagger: 1 / lines.length,
					scrollTrigger: {
						trigger: el,
						start: "top 70%",
						toggleActions: "play none none none",
					},
				});

				// store timeline inside translation data (if used)
				const data = aethos.translation?.splitTextElements?.get(el);
				if (data) data.timeline = tl;
			});
		}

		// --- initial translation init ---
		if (aethos.translation && !aethos.translation.isWeglotReady) {
			aethos.translation.init();
		}

		// --- first run ---
		runSplit();

		// --- resize handling ---
		window.addEventListener("resize", () => {
			if (window.innerWidth === lastWidth) return;
			lastWidth = window.innerWidth;

			clearTimeout(resizeTimeout);
			resizeTimeout = setTimeout(() => {
				// unregister before revert
				if (aethos.translation) {
					const els = document.querySelectorAll("." + targetClass);
					els.forEach((el) => aethos.translation.unregisterElement(el));
				}

				// revert immediately
				splitInstances.forEach((inst) => inst.revert());
				splitInstances = [];

				// re-run
				runSplit();
			}, 200);
		});
	};

	/* Carousel Animations */
	aethos.anim.carousel = function () {
		/* Utility Functions */

		// Set up pagination dots
		function setupPagination(pagination, slideCount, dotClass) {
			pagination.innerHTML = ""; // Clear existing dots
			const dots = [];
			for (let i = 0; i < slideCount; i++) {
				const dot = document.createElement("div");
				dot.classList.add(dotClass);
				pagination.appendChild(dot);
				dots.push(dot);
				if (i === 0) {
					dot.classList.add("is-active"); // Make first dot active
				}
			}
			pagination.style.display = "flex"; // Make pagination visible
			return dots;
		}

		// Set up slide counters
		function setupCounters(counters, slideCount) {
			const totalCounter = counters.querySelector(".room-card_counter-item.is-total");
			const activeCounter = counters.querySelector(".room-card_counter-item.is-active");
			if (totalCounter) totalCounter.innerHTML = slideCount;
			counters.style.display = "flex"; // Make counters visible
			return activeCounter;
		}

		// Hide pagination and counters
		function hidePaginationAndCounters(pagination, counters) {
			if (pagination) pagination.style.display = "none";
			if (counters) counters.style.display = "none";
		}

		// Initialize Splide for a carousel
		function initializeSplide(carousel, pagination, counters, options = {}, beforeMount) {
			const splideInstance = new Splide(carousel, {
				type: "loop",
				perPage: 1,
				perMove: 1,
				autoplay: false,
				pagination: false,
				arrows: true,
				drag: true,
				...options,
			});

			splideInstance.on("move", (newIndex) => {
				if (counters) {
					const activeCounter = counters.querySelector(".room-card_counter-item.is-active");
					if (activeCounter) activeCounter.innerHTML = newIndex + 1;
				}
				if (pagination) {
					const dots = pagination.querySelectorAll(".room-card_pagination-dot");
					dots.forEach((dot, index) => dot.classList.toggle("is-active", index === newIndex));
				}
			});

			if (beforeMount) beforeMount(splideInstance);
			splideInstance.mount();
			aethos.log("Splide carousel initialized.");
			return splideInstance;
		}

		// Generic carousel initializer
		function initializeCarousel(container, config) {
			const mediaList = container.querySelector(config.mediaListSelector);
			if (!mediaList) return;

			const slides = Array.from(mediaList.querySelectorAll(config.slideSelector)).slice(
				0,
				config.maxSlides || Infinity,
			);
			const slideCount = slides.length;

			const pagination = container.querySelector(config.paginationSelector);
			const counters = container.querySelector(config.countersSelector);

			if (slideCount < 2) {
				hidePaginationAndCounters(pagination, counters);
				return;
			}

			const dots = pagination ? setupPagination(pagination, slideCount, config.dotClass) : null;
			const activeCounter = counters ? setupCounters(counters, slideCount) : null;

			const splideEl = container.querySelector(".splide") || mediaList.closest(".splide");
			if (splideEl) {
				initializeSplide(splideEl, pagination, counters);
			}
		}

		/* Carousel Types */

		// Block Carousel
		function blockCarousel() {
			document.querySelectorAll(".block").forEach((block) => {
				initializeCarousel(block, {
					mediaListSelector: ".block_media-list",
					slideSelector: ".img-wrap",
					paginationSelector: ".block_pagination",
					countersSelector: null,
					dotClass: "block_pagination-dot",
					maxSlides: Infinity, // No limit on slides
				});
			});
		}

		// Room Card Carousel
		function roomCardCarousel() {
			document.querySelectorAll(".room-card").forEach((roomCard) => {
				initializeCarousel(roomCard, {
					mediaListSelector: ".room-card_media-list",
					slideSelector: ".img-wrap",
					paginationSelector: ".room-card_pagination",
					countersSelector: ".room-card_counters",
					dotClass: "room-card_pagination-dot",
					maxSlides: 8, // Limit to 8 slides
				});
			});
		}

		// CMS Carousels
		// loads carousel elements from Components Block template page to (1) get around nesting limits and (2) improve performance
		function loadCMSCarousels() {
			document.querySelectorAll("[aethos-cms-carousel='enabled']").forEach((carouselSection) => {
				const slug = carouselSection.getAttribute("aethos-cms-carousel-slug");
				const path = carouselSection.getAttribute("aethos-cms-carousel-path");
				const maxSlides = parseInt(carouselSection.getAttribute("aethos-cms-carousel-max")) || 8;

				const carousel = carouselSection.querySelector(".cms-carousel");
				if (!carousel) return;

				const setupCarousel = (carouselInner) => {
					initializeCarousel(carouselSection, {
						mediaListSelector: ".cms-carousel_inner",
						slideSelector: ".cms-carousel_list-item",
						paginationSelector: ".room-card_pagination",
						countersSelector: ".room-card_counters",
						dotClass: "room-card_pagination-dot",
						maxSlides: maxSlides,
					});
				};

				if (slug && path) {
					ScrollTrigger.create({
						trigger: carouselSection,
						start: "top 150%",
						onEnter: () => {
							fetch(`${path}/${slug}`)
								.then((response) => response.text())
								.then((html) => {
									const parser = new DOMParser();
									const doc = parser.parseFromString(html, "text/html");
									const carouselInner = doc.querySelector(".page-resources .cms-carousel_inner");

									if (carouselInner) {
										carousel.innerHTML = "";
										carousel.appendChild(carouselInner);
										setupCarousel(carouselInner);
									}
								})
								.catch((error) => console.error("Error fetching carousel:", error));
						},
						once: true,
					});
				} else {
					setupCarousel(carousel.querySelector(".cms-carousel_inner"));
				}
			});
		}

		/* Gallery plus text: static slot or rendered CMS rich-text components. */
		function galleryTextCarousels() {
			const sectionSelector = ".s-gallery-text";
			const slideSelector = ".amenity-gallery-slide";
			const captionSelector = ".amenity-gallery-slide_content";
			const sections = document.querySelectorAll(sectionSelector);
			if (!sections.length) return;

			// State and control styles live in Header > Global Styles > css-components.

			sections.forEach((section) => {
				if (section._aethosGalleryText) return;
				const owned = (selector) => [...section.querySelectorAll(selector)].filter((el) => el.closest(sectionSelector) === section);
				const slider = owned(".gallery-text_slider")[0];
				const list = owned(".gallery-text_list")[0];
				const gallery = owned(".gallery-text_gallery")[0];
				if (!slider || !list || !gallery) return;
				const source = owned("[data-gallery-text-source]")[0];
				const visibleSlide = (slide) => !slide.hidden && !slide.classList.contains("w-condition-invisible") && getComputedStyle(slide).display !== "none";
				const sourceSlides = source ? [...source.querySelectorAll(slideSelector)].filter((slide) =>
					slide.closest(sectionSelector) === section && !slide.parentElement.closest(slideSelector) && visibleSlide(slide),
				) : [];
				if (sourceSlides.length) list.replaceChildren(...sourceSlides);
				if (source) source.hidden = true;
				const slides = [...list.children].filter((slide) => slide.matches(slideSelector) && visibleSlide(slide));
				// Hidden authored slides must be excluded from both Splide's index and the flex layout.
				[...list.children].filter((slide) => slide.matches(slideSelector) && !visibleSlide(slide))
					.forEach((slide) => slide.classList.remove("splide__slide"));
				let pagination = owned(".gallery-text_pagination")[0];
				const originalCaptions = new Map(owned(captionSelector).map((caption) =>
					[caption, { inert: caption.inert, ariaHidden: caption.getAttribute("aria-hidden") }],
				));
				const restoreCaptions = () => {
					originalCaptions.forEach((original, caption) => {
						caption.inert = original.inert;
						if (original.ariaHidden === null) caption.removeAttribute("aria-hidden");
						else caption.setAttribute("aria-hidden", original.ariaHidden);
						caption.removeAttribute("data-gallery-text-current");
					});
				};
				const fallback = () => {
					section.removeAttribute("data-gallery-text-ready");
					section.removeAttribute("data-gallery-text-hover");
					section.setAttribute("data-gallery-text-fallback", "");
					restoreCaptions();
					if (pagination) pagination.hidden = true;
				};
				if (!slides.length) {
					section.hidden = true;
					section.setAttribute("data-gallery-text-empty", "");
					if (pagination) pagination.hidden = true;
					return;
				}
				if (section.hasAttribute("data-gallery-text-empty")) {
					section.hidden = false;
					section.removeAttribute("data-gallery-text-empty");
				}
				if (slides.length < 2 || typeof Splide !== "function" || aethos.settings.dev.splide === false) {
					fallback();
					return;
				}
				section.removeAttribute("data-gallery-text-fallback");
				slides.forEach((slide) => slide.classList.add("splide__slide"));
				if (!pagination || pagination.tagName !== "UL") {
					const replacement = document.createElement("ul");
					if (pagination) {
						for (const { name, value } of [...pagination.attributes]) replacement.setAttribute(name, value);
						pagination.replaceWith(replacement);
					}
					pagination = replacement;
				}
				pagination.className = "gallery-text_pagination splide__pagination";
				pagination.replaceChildren();
				pagination.hidden = false;
				slider.append(pagination);
				const arrows = document.createElement("div");
				arrows.className = "gallery-text_arrows splide__arrows";
				for (const direction of ["prev", "next"]) {
					const button = document.createElement("button");
					button.type = "button";
					button.className = `splide__arrow splide__arrow--${direction}`;
					button.setAttribute("aria-label", direction === "prev" ? "Previous slide" : "Next slide");
					button.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.9939 11.9938L13.5689 19.9876L13.0001 19.3752L19.8563 11.9938L13.0001 4.61234L13.5689 4L20.9939 11.9938Z M20.547 11.5574L20.5471 11.5946V12.3879L3 12.3878L3.00001 11.5574L20.547 11.5574Z"/></svg>';
					arrows.append(button);
				}
				slider.append(arrows);
				const state = { splide: null, dragging: false, moving: false, current: null, frame: 0, destroyed: false };
				section._aethosGalleryText = state;
				const allCaptions = () => owned(captionSelector);
				const hideCaptions = () => {
					allCaptions().forEach((caption) => {
						if (caption.contains(document.activeElement)) slider.focus({ preventScroll: true });
						caption.removeAttribute("data-gallery-text-current");
						caption.setAttribute("aria-hidden", "true");
						caption.inert = true;
					});
				};
				const updateLayout = () => {
					if (state.destroyed) return;
					const frame = slider.getBoundingClientRect();
					const image = (state.current || slides[0]).querySelector(".amenity-gallery-slide_media");
					const height = image ? image.getBoundingClientRect().height : 0;
					gallery.style.setProperty("--gallery-text-media-height", `${height.toFixed(3)}px`);
					gallery.style.setProperty("--gallery-text-frame-width", `${frame.width.toFixed(3)}px`);
					const touchControls = window.matchMedia("(max-width:767px), (hover:none)").matches;
					gallery.style.setProperty("--gallery-text-controls-height", `${Math.max(touchControls ? 44 : 32, pagination.offsetHeight)}px`);
					const area = gallery.getBoundingClientRect();
					const gap = parseFloat(getComputedStyle(slides[0]).marginRight) || 0;
					const leftCentre = (area.left + Math.max(area.left, frame.left - gap)) / 2;
					const rightCentre = (area.right + Math.min(area.right, frame.right + gap)) / 2;
					gallery.style.setProperty("--gallery-text-prev-x", `${leftCentre - frame.left - 22}px`);
					gallery.style.setProperty("--gallery-text-next-x", `${rightCentre - frame.left - 22}px`);
				};
				const settle = () => {
					cancelAnimationFrame(state.frame);
					state.frame = requestAnimationFrame(() => {
						if (state.destroyed || state.dragging || state.moving) return;
						const frame = slider.getBoundingClientRect();
						const centre = frame.left + frame.width / 2;
						state.current = owned(slideSelector).filter((slide) => slide.closest(".gallery-text_list") === list && visibleSlide(slide))
							.reduce((nearest, slide) => {
								const rect = slide.getBoundingClientRect();
								const distance = Math.abs(rect.left + rect.width / 2 - centre);
								return rect.width && (!nearest || distance < nearest.distance) ? { slide, distance } : nearest;
							}, null)?.slide;
						hideCaptions();
						const caption = state.current?.querySelector(captionSelector);
						if (caption) {
							caption.inert = false;
							caption.removeAttribute("aria-hidden");
							caption.setAttribute("data-gallery-text-current", "");
						}
						updateLayout();
					});
				};
				const hover = (event) => {
					const frame = slider.getBoundingClientRect();
					const height = parseFloat(gallery.style.getPropertyValue("--gallery-text-media-height")) || 0;
					const overImage = event.clientY >= frame.top && event.clientY <= frame.top + height;
					const direction = overImage && event.clientX < frame.left ? "previous" : overImage && event.clientX > frame.right ? "next" : "";
					if (direction) section.setAttribute("data-gallery-text-hover", direction);
					else section.removeAttribute("data-gallery-text-hover");
				};
				const leave = () => section.removeAttribute("data-gallery-text-hover");
				const clickPreview = (event) => {
					if (event.defaultPrevented || state.dragging || state.moving) return;
					const image = event.target.closest(".amenity-gallery-slide_media");
					const slide = image?.closest(slideSelector);
					if (!slide || slide.closest(sectionSelector) !== section || slide === state.current) return;
					const frame = slider.getBoundingClientRect();
					const rect = slide.getBoundingClientRect();
					event.preventDefault();
					state.splide.go(rect.left + rect.width / 2 < frame.left + frame.width / 2 ? "<" : ">");
				};
				let observer;
				const cleanup = () => {
					if (state.destroyed) return;
					state.destroyed = true;
					cancelAnimationFrame(state.frame);
					observer?.disconnect();
					gallery.removeEventListener("pointermove", hover);
					gallery.removeEventListener("pointerleave", leave);
					gallery.removeEventListener("click", clickPreview);
					section.removeEventListener("load", updateLayout, true);
					window.removeEventListener("resize", settle);
					arrows.remove();
					delete section._aethosGalleryText;
					if (aethos.splides) aethos.splides = aethos.splides.filter((instance) => instance !== state.splide);
					fallback();
				};
				state.destroy = () => { try { state.splide?.destroy(true); } finally { cleanup(); } };
				try {
					slider.setAttribute("tabindex", "-1");
					const heading = owned(".gallery-text_header h2")[0];
					const label = heading?.textContent.trim() || "Gallery";
					section.setAttribute("data-gallery-text-ready", "");
					hideCaptions();
					initializeSplide(slider, null, null, {
						type: "loop", perPage: 1, perMove: 1, autoWidth: false, focus: "center", trimSpace: false,
						drag: true, snap: true, autoplay: false, pagination: true, arrows: true, updateOnMove: false,
						waitForTransition: true, speed: 500, gap: "2rem", label,
						breakpoints: { 767: { gap: "1rem" } },
						reducedMotion: { speed: 0, rewindSpeed: 0, autoplay: false },
					}, (instance) => {
						state.splide = instance;
						// `drag` also fires for vertical page scrolling; `dragging` confirms slider movement.
						instance.on("dragging", () => {
							if (!state.dragging) { state.dragging = true; hideCaptions(); }
						});
						instance.on("move scroll", () => { state.moving = true; hideCaptions(); });
						instance.on("dragged", () => {
							if (state.dragging) { state.dragging = false; settle(); }
						});
						instance.on("moved scrolled", () => { state.moving = false; settle(); });
						instance.on("mounted resized refresh", settle);
						instance.on("destroy", cleanup);
					});
					gallery.addEventListener("pointermove", hover);
					gallery.addEventListener("pointerleave", leave);
					gallery.addEventListener("click", clickPreview);
					section.addEventListener("load", updateLayout, true);
					window.addEventListener("resize", settle);
					if (typeof ResizeObserver === "function") {
						observer = new ResizeObserver(updateLayout);
						observer.observe(slider);
						observer.observe(pagination);
					}
					aethos.splides = aethos.splides || [];
					aethos.splides.push(state.splide);
					settle();
				} catch (error) {
					try { state.splide?.destroy(true); } catch (_) { /* Partially mounted library. */ }
					cleanup();
					console.warn("Gallery plus text kept its readable fallback:", error);
				}
			});
		}

		/* Initialize All Carousels */
		blockCarousel();
		roomCardCarousel();
		loadCMSCarousels();
		galleryTextCarousels();
	};

	aethos.anim.loadSliders = function () {
		if (!aethos.settings.dev.splide) {
			return;
		}

		/* Global Splide instances array */
		aethos.splides = [];

		/* Splide defaults */
		Splide.defaults = {
			perMove: 1,
			gap: "0rem",
			arrows: false,
			pagination: false,
			focus: "center",
			flickPower: 400,
			speed: 600,
			dragAngleThreshold: 60,
			autoWidth: false,
			rewind: false,
			rewindSpeed: 400,
			waitForTransition: false,
			updateOnMove: true,
			trimSpace: "move",
			type: "slide",
			drag: "free",
			snap: false,
			autoplay: false,
		};

		/* Helper: Check if an element is in the viewport */
		function isElementInViewport(el) {
			const rect = el.getBoundingClientRect();
			return (
				rect.top < window.innerHeight &&
				rect.bottom > 0 &&
				rect.left < window.innerWidth &&
				rect.right > 0
			);
		}

		/* Initialize Splide sliders */
		function initializeSplide({
			selector,
			options,
			useExtensions = false,
			useProgressBar = false,
		}) {
			const targets = document.querySelectorAll(selector);

			targets.forEach((target) => {
				const track = target.querySelector(".splide__track");
				const list = target.querySelector(".splide__list");
				const slides = target.querySelectorAll(".splide__slide");

				// Check if the required elements are present
				if (!track || !list || slides.length === 0) {
					console.warn(`Incomplete Splide structure for target:`, target);
					return; // Skip this target if any required element is missing
				}

				const splide = new Splide(target, options);

				// Progress Bar Logic
				let progressWrapper = target.querySelector(".progress");
				let bar = target.querySelector(".progress_bar");
				let observer;

				const updateProgressBar = () => {
					if (!list || !bar || !progressWrapper) return;

					const { Layout, Move, Direction, Slides } = splide.Components;
					const position = Direction.orient(Move.getPosition());
					const base = Layout.sliderSize();
					const containerW = target.getBoundingClientRect().width;
					const adjustedBase = base - containerW;

					const rate = position / adjustedBase;
					const maxTranslateX = progressWrapper.offsetWidth - bar.offsetWidth;
					const translateX = rate * maxTranslateX;

					bar.style.transform = `translateX(${translateX}px)`;
				};

				const enableProgressBar = () => {
					if (!list || !bar || !progressWrapper) return;

					let lastTransform = "";
					observer = new MutationObserver(() => {
						const currentTransform = list.style.transform;
						if (currentTransform !== lastTransform) {
							lastTransform = currentTransform;
							updateProgressBar();
						}
					});

					observer.observe(list, {
						attributes: true,
						attributeFilter: ["style"],
					});

					splide.on("mounted move", updateProgressBar);
				};

				const disableProgressBar = () => {
					if (observer) observer.disconnect();
					if (bar) bar.style.transform = "";
				};

				const handleResize = () => {
					if (window.innerWidth <= aethos.breakpoints.mbl) {
						disableProgressBar();
					} else if (useProgressBar) {
						enableProgressBar();
					}
				};

				// Initial progress bar setup
				if (useProgressBar) enableProgressBar();

				window.addEventListener("resize", handleResize);
				splide.on("destroy", () => {
					window.removeEventListener("resize", handleResize);
					disableProgressBar();
				});

				// Disable dragging while scrolling
				let isScrolling = false;
				window.addEventListener("scroll", () => {
					if (!isScrolling) {
						isScrolling = true;
						requestAnimationFrame(() => {
							if (isElementInViewport(target)) {
								splide.options.drag = false;
							}
							isScrolling = false;
						});
					}
				});

				window.addEventListener("scrollend", () => {
					if (isElementInViewport(target)) {
						splide.options.drag = "free";
					}
				});

				// Fix mobile drag triggering clicks
				target.addEventListener("click", (e) => {
					if (splide.Components.Drag.isDragging()) {
						e.preventDefault();
						e.stopImmediatePropagation();
					}
				});

				// Mount the Splide instance
				if (useExtensions) {
					splide.mount(window.splide.Extensions);
				} else {
					splide.mount();
				}

				// Store instance in global array
				aethos.splides.push(splide);
			});
		}

		/* Declare sliders with selectors and options */
		const sliders = [
			{
				selector: ".carousel",
				options: {
					type: "slide",
					autoWidth: true,
					focus: 0,
					trimSpace: "move",
				},
				useExtensions: false,
				useProgressBar: true,
			},
			{
				selector: ".carousel-square_inner",
				options: {
					type: "slide",
					autoWidth: true,
					focus: 0,
					trimSpace: "move",
					arrows: true,
				},
				useExtensions: false,
				useProgressBar: false,
			},
			{
				selector: ".c-carousel-loose",
				options: {
					type: "slide",
					autoWidth: true,
					focus: 0,
					trimSpace: "move",
					arrows: false,
				},
				useExtensions: false,
				useProgressBar: true,
			},
		];

		/* Loop through and initialize sliders */
		sliders.forEach(initializeSplide);
	};

	/* About page Values section */
	aethos.anim.values = function () {
		// only run for larger screen
		let mm = gsap.matchMedia();

		// get all values components on page
		let valuesSections = document.querySelectorAll(".values_inner");
		valuesSections.forEach((section) => {
			// dsk list
			let list_dsk = section.querySelector(".values_dsk .values_list");
			// mbl list
			let list_mbl = section.querySelector(".values_mbl .values_list");

			// assemble the component
			let values = list_dsk.querySelectorAll(".values_item");
			if (values.length != 0) {
				values.forEach((value) => {
					// clone the value
					let value_clone = value.cloneNode(true);
					// move clone to mbl list - this is the list we show on mbl only
					list_mbl.append(value_clone);

					// move the title, body and img to the respective lists
					section
						.querySelector(".values_title-list")
						.append(value.querySelector(".values_item-title"));
					section
						.querySelector(".values_body-list")
						.append(value.querySelector(".values_item-body"));
					section.querySelector(".values_img-list").append(value.querySelector(".values_item-img"));
				});
			}

			// only run for larger screen
			mm.add(`(min-width: ${aethos.breakpoints.mbl + 1}px)`, () => {
				// get elements to animate within this component
				let gsap_section = gsap.utils.selector(section);
				let titles = gsap_section(".values_item-title");
				let bodies = gsap_section(".values_item-body");
				let images = gsap_section(".values_item-img");

				// resize last img so we can fine control end of pinning.
				// We set last img to be the same height as the RHS content so the section unsticks when top of img is at same height as top of content.
				const values_pin = section.querySelector(".values_pin");
				const values_pin_top = section.querySelector(".values_pin-top");
				const values_pin_bottom = section.querySelector(".values_pin-bottom");

				function setLastImgHeight() {
					var h =
						gsap.getProperty(values_pin, "height") -
						gsap.getProperty(values_pin, "padding-top") -
						gsap.getProperty(values_pin, "padding-bottom");
					gsap.set(images[images.length - 1], {
						height: h,
					});
				}

				setLastImgHeight();

				// Track whether triggers have already been created
				let scrollTriggersCreated = false;

				// Check if the content is too tall for the viewport
				const checkContentHeight = () => {
					// Calculate the height of the pinned content and the viewport
					let pinHeight = values_pin_top.offsetHeight + values_pin_bottom.offsetHeight + 100;
					let viewportHeight = window.innerHeight;

					if (pinHeight > viewportHeight) {
						if (scrollTriggersCreated) {
							// Content too tall: kill scroll triggers and add class
							ScrollTrigger.getAll().forEach((trigger) => {
								if (trigger.trigger === section || section.contains(trigger.trigger)) {
									trigger.kill();
								}
							});
							scrollTriggersCreated = false;
						}
						section.classList.add("is-short");
						gsap.set(images[images.length - 1], { clearProps: "height" }); // reset height of last image
					} else {
						// Normal behavior: remove the class and set up scroll triggers
						section.classList.remove("is-short");

						if (!scrollTriggersCreated) {
							scrollTriggersCreated = true;

							setLastImgHeight(); // reset height again

							// Set the parent component to be pinned
							gsap.to(section, {
								scrollTrigger: {
									trigger: section, // trigger is the whole section
									id: "values",
									start: "top top",
									end: "bottom bottom",
									pin: ".values_pin", // we want to pin the RHS of the section - ie make it sticky
									pinSpacing: false,
								},
							});

							// Set up scroll triggers for each value
							values.forEach((value, index) => {
								let title = titles[index];
								let body = bodies[index];
								let image = images[index];

								let start = "top 70%";
								let end = "bottom 70%";
								let markers = false;
								if (index == 0) {
									start = "top 150%";
								}
								if (index == values.length - 1) {
									end = "bottom top";
								}

								// add a scrolltrigger for each image that toggles an active class on/off the corresponding title and body elements
								ScrollTrigger.create({
									id: "values-img-" + index,
									trigger: image,
									start: start,
									end: end,
									toggleClass: {
										targets: [title, body],
										className: "is-active",
									},
									scrub: true,
									markers: markers,
								});
							});
						}
					}
				};

				// Call on load and resize events
				checkContentHeight();
				window.addEventListener("resize", checkContentHeight);

				// Account for the height of the header
				const header = document.querySelector(".header");
				const headerOffset = () => {
					if (header) {
						return header.offsetHeight + 32; // Add extra spacing if needed
					} else {
						return 32; // Default offset if header is not present
					}
				};

				/* Click to scroll to each item */
				titles.forEach((title, index) => {
					title.addEventListener("click", (event) => {
						event.preventDefault(); // Prevent default anchor behavior
						let targetImage = images[index]; // Find the corresponding image
						gsap.to(window, {
							scrollTo: {
								y: targetImage,
								offsetY: headerOffset(), // Use the dynamic offset value
							},
							duration: 1,
							ease: "power2.inOut",
						});
					});
				});
			});
		});
	};

	/* sticky images and quotes in articles */
	aethos.anim.articleSticky = function () {
		let mm = gsap.matchMedia();
		mm.add(`(min-width: ${aethos.breakpoints.mbl + 1}px)`, () => {
			// only make sticky on large screens
			let parents = document.querySelectorAll(
				".article-grid:not(.w-condition-invisible)", // exclude any sections that are unused/hidden
			);

			parents.forEach((parent) => {
				let gsap_section = gsap.utils.selector(parent);

				let child = gsap_section(".article-sticky:not(.w-condition-invisible)"); // exclude any sticky quotes/imgs that are unused/hidden
				if (!child) {
					return;
				}
				if (!child[0]) {
					return;
				}
				ScrollTrigger.create({
					trigger: parent,
					start: "top 32px", // annoyingly doesn't seem possible to set this in rem
					end: () => `${parent.offsetHeight - child[0].offsetHeight}px 0px`,
					pin: child,
					invalidateOnRefresh: true,
					pinSpacing: false,
					// markers: true,
				});
			});
		});
	};

	/* sticky cards in journal */
	aethos.anim.journalSticky = function () {
		let mm = gsap.matchMedia();
		mm.add(`(min-width: ${aethos.breakpoints.mbl + 1}px) and (min-height: 651px)`, () => {
			// only make sticky on large screens

			// get sticky cards. We have already done the logic in CSS to identify the ones to be restyled as large, so we hook off a CSS variable rather than doing all this logic again
			let cards = document.querySelectorAll(".journal-card");
			let sticky_cards = []; // cards to make sticky
			cards.forEach((card) => {
				if (
					getComputedStyle(card).getPropertyValue("--c--journal-card--type") == "large" &&
					!card.getAttribute("data-scrollTrigger-processed")
				) {
					sticky_cards.push(card);
					card.setAttribute("data-scrollTrigger-processed", "true"); // tracking if we've already processed this card
				} else {
				}
			});

			sticky_cards.forEach((card) => {
				let card_wrapper = card.closest(".journal-grid_item");
				ScrollTrigger.create({
					trigger: card_wrapper,
					start: "top 32px", // annoyingly doesn't seem possible to set this in rem
					end: () => `${card_wrapper.offsetHeight - card.offsetHeight}px 0px`,
					pin: card,
					invalidateOnRefresh: true,
					pinSpacing: false,
				});
			});
		});
	};

	/* map */
	aethos.map.init = async function () {
		aethos.map.mapElement = document.querySelector(".map");
		aethos.map.destinations = [];

		// return if no map on page
		if (!aethos.map.mapElement) {
			return;
		}
		aethos.log("Map found, building...");

		aethos.settings.partnerApiURL =
			"https://aethos-partners.netlify.app/.netlify/functions/partners";

		// Determine theme and tile layer
		const theme = aethos.settings.theme;
		const tileId = aethos.map.tileIds[theme] || aethos.map.tileIds.default;
		const tileLayer = L.tileLayer(
			"https://api.mapbox.com/styles/v1/{id}/tiles/{z}/{x}/{y}?access_token={accessToken}",
			{ id: tileId, accessToken: aethos.map.accessToken },
		);

		// Prepare feature groups
		const aethosLayer = L.featureGroup();
		const partnerLayer = L.featureGroup();

		const primarySlug = aethos.map.mapElement.getAttribute("aethos-map-primary-dest");

		// Popup generator for Aethos locations
		const createPopupFooter = ({ name, slug, link, linkText }) => {
			const hasCustomLink = link?.trim() && linkText?.trim();
			if (!hasCustomLink && !slug) {
				return "";
			}

			const footerLink = hasCustomLink ? link : `/destinations/${slug}/contact`;
			const footerText = hasCustomLink ? linkText : "Contact";
			const ariaLabel = hasCustomLink ? `${linkText} Aethos ${name}` : `Contact Aethos ${name}`;
			let externalLinkAttributes = "";

			if (hasCustomLink) {
				try {
					const linkUrl = new URL(link, window.location.href);
					if (
						["http:", "https:"].includes(linkUrl.protocol) &&
						linkUrl.origin !== window.location.origin
					) {
						externalLinkAttributes = ' target="_blank" rel="noopener noreferrer"';
					}
				} catch (error) {
					aethos.log("Invalid map link:", link);
				}
			}

			return `<a class="popup_footer" href="${footerLink}" aria-label="${ariaLabel}"${externalLinkAttributes}>
          <div class="button-text-xs">${footerText}</div>
          <div class="popup_icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="icon">
              <path d="M20.9939 11.9938L13.5689 19.9876L13.0001 19.3752L19.8563 11.9938L13.0001 4.61234L13.5689 4L20.9939 11.9938Z" fill="currentColor"/>
              <path d="M20.547 11.5574L20.5471 11.5946V12.3879L3 12.3878L3.00001 11.5574L20.547 11.5574Z" fill="currentColor"/>
            </svg>
          </div>
        </a>`;
		};

		const createPopupContent = ({ imageUrl, address, name, slug, link, linkText }) => `
    <div class="popup">
      <div class="popup_media"><img src="${imageUrl}" alt="${name}" class="img-cover"></div>
      <div class="popup_content">
        <div class="popup_header"><div class="label-heading">${name}</div></div>
        <div class="popup_body"><div class="body-xxs">${address}</div></div>
        ${createPopupFooter({ name, slug, link, linkText })}
      </div>
    </div>
  `;

		// Shared marker configurations
		const defaultConfig = { radius: 7, fillOpacity: 1 };
		const partnerConfig = { ...defaultConfig, fillColor: "#000", color: null };
		// Leaflet creates marker elements when their layer is added to the map.
		// Name image pins and SVG circles from the same location data as the popup.
		const labelMarker = (marker, name) => {
			const activate = (event) => {
				if (event.key !== "Enter" && event.key !== " ") return;
				event.preventDefault();
				event.stopPropagation();
				marker.openPopup();
			};
			marker.on("add", () => {
				const element = marker.getElement();
				if (!element) return;
				element.setAttribute("aria-label", `Show details for ${name}`);
				// Leaflet already supplies image-pin keyboard behaviour; SVG paths need it.
				if (element.tagName.toLowerCase() === "path") {
					element.setAttribute("role", "button");
					element.setAttribute("tabindex", "0");
					element.addEventListener("keydown", activate);
				}
			});
		};

		// Collect destination elements
		const destinations = document.querySelectorAll(".map-data");
		if (destinations.length === 0) {
			aethos.log("No destination data found.");
			return;
		}

		// Add Aethos locations from DOM
		destinations.forEach((destEl) => {
			const parts = destEl.getAttribute("aethos-dest-latlong")?.split(",") ?? [];
			const [lat, long] = parts.map((part) => Number(part.trim() || NaN));
			const destination = { lat, long };
			const hasCombinedCoordinates = parts.length === 2 && Math.abs(lat) <= 90 && Math.abs(long) <= 180;
			if (!hasCombinedCoordinates) {
				destination.lat = parseFloat(destEl.getAttribute("aethos-dest-lat"));
				destination.long = parseFloat(destEl.getAttribute("aethos-dest-long"));
				if (!destination.lat || !destination.long) {
					return;
				}
			}
			destination.name = destEl.getAttribute("aethos-dest-name");
			const markerName = destination.name?.trim() || `${destination.lat}, ${destination.long}`;
			destination.address = destEl.getAttribute("aethos-dest-address");
			destination.imgSrc = destEl.getAttribute("aethos-dest-img");
			destination.theme = destEl.getAttribute("aethos-dest-theme") || "default";
			destination.slug = destEl.getAttribute("aethos-dest-slug");
			destination.mapLink = destEl.getAttribute("aethos-map-link");
			destination.mapLinkText = destEl.getAttribute("aethos-map-link-text");
			destination.themeColor = aethos.themes[destination.theme.toLowerCase()]?.dark || "#000"; // Default to black if theme is undefined

			// choose the primary destination
			if (primarySlug && primarySlug == destination.slug) {
				destination.isPrimary = true;
				aethos.map.primaryLatLong = [destination.lat, destination.long]; // so we know to focus map
			}

			if (theme === "club") {
				// Use custom icon for partner clubs
				// White circle + logo via CSS classes
				// const aethosIcon = L.divIcon({ className: "aethos-club-marker" });

				// custom icon
				var aethosIcon = L.icon({
					iconUrl:
						"https://cdn.prod.website-files.com/668fecec73afd3045d3dc567/68359395137805feff54e043_club-aethos-icon.svg",
					iconSize: [16, 16],
					iconAnchor: [8, 8],
					//popupAnchor: [0, -12],
				});

				destination.marker = L.marker([destination.lat, destination.long], {
					icon: aethosIcon,
					alt: markerName,
				});
			} else {
				// Themed circleMarker
				// const color = aethos.themes[data.themeKey.toLowerCase()]?.dark || "#000";
				const cfg = {
					...defaultConfig,
					fillColor: destination.themeColor,
					color: destination.themeColor,
				};
				destination.marker = L.circleMarker([destination.lat, destination.long], cfg);
			}

			labelMarker(destination.marker, markerName);
			destination.marker.bindPopup(
				createPopupContent({
					imageUrl: destination.imgSrc,
					address: destination.address,
					name: destination.name,
					slug: destination.slug,
					link: destination.mapLink,
					linkText: destination.mapLinkText,
				}),
				{ maxWidth: 300 },
			);

			aethosLayer.addLayer(destination.marker);
			aethos.map.destinations.push(destination);
		});

		// On club pages: fetch and add Partner Clubs
		if (theme === "club") {
			try {
				const response = await fetch(aethos.settings.partnerApiURL, { mode: "cors" }); // fetch partner club items via custom proxy

				const json = await response.json();
				const partners = Array.isArray(json.data) ? json.data : [];

				partners.forEach((item) => {
					const loc = item.location;
					if (!loc.latitude || !loc.longitude) return;

					const marker = L.circleMarker([loc.latitude, loc.longitude], partnerConfig);
					labelMarker(marker, loc.location_name?.trim() || `${loc.latitude}, ${loc.longitude}`);
					const popupHtml = `
          <div class="popup is-partner">
            <div class="popup_header is-partner">
				<div class="label-heading">${loc.location_name}</div>
			</div>
            <div class="popup_body is-partner"><div class="body-xxs">${
							loc.city_country || loc.country_name
						}</div></div>
          </div>
        `;
					marker.bindPopup(popupHtml, { maxWidth: 250 });
					partnerLayer.addLayer(marker);
				});
			} catch (err) {
				aethos.log("Error loading Partner Clubs:", err);
			}
		}

		// Initialize the map instance with conditional partnerLayer inclusion
		const initialLayers = [tileLayer, aethosLayer];
		if (theme === "club") initialLayers.push(partnerLayer);

		aethos.map.map = L.map(aethos.map.mapElement, {
			attributionControl: false,
			scrollWheelZoom: false,
			center: [0, 0],
			zoom: 0,
			layers: initialLayers,
			// worldCopyJump: true, // Disable world copy jump - not require as we are using maxBoundsViscosity
			maxBounds: [
				// southWest corner
				[-85.05112878, -180],
				// northEast corner
				[85.05112878, 180],
			],
			maxBoundsViscosity: 1.0, // Prevent map from panning outside bounds
		});

		// Fit or center map
		if (aethos.map.primaryLatLong) {
			aethos.map.map.setView(aethos.map.primaryLatLong, 11);
		} else {
			const bounds = aethosLayer.getBounds();
			if (theme === "club" && partnerLayer.getBounds().isValid()) {
				bounds.extend(partnerLayer.getBounds());
			}
			aethos.map.map.fitBounds(bounds);
		}

		// Add layer toggle for Partner Clubs
		if (theme === "club") {
			let addControl = false; // removed partner control toggle as per latest brief, but leaving code in place in case we want to add it back in future
			if (addControl) {
				// add custom control
				const partnerControl = document.createElement("div");
				partnerControl.setAttribute("aria-label", "Toggle Partner Clubs Layer");
				partnerControl.innerHTML = `
				<div class="club-map_radio-header">PARTNER CLUBS</div>
				<div class="club-map_radio-row">
					<div class="club-map_radio-field">
						<input type="radio" id="club-map-partners-hide" name="Club Map Partners Layer" class="club-map_radio" value="Hide">
						<label for="club-map-partners-hide" class="club-map_radio-label">Hide</label>
					</div>
					<div class="club-map_radio-field is-second-half">
						<input type="radio" id="club-map-partners-show" name="Club Map Partners Layer" class="club-map_radio" value="Show" checked>
						<label for="club-map-partners-show" class="club-map_radio-label">Show</label>
					</div>
				</div>`;
				partnerControl.className = "club-map_control";
				//add to DOM

				aethos.map.mapElement
					.querySelector(".leaflet-control-container")
					.appendChild(partnerControl);

				// add event listeners
				const hideRadio = partnerControl.querySelector("#club-map-partners-hide");
				const showRadio = partnerControl.querySelector("#club-map-partners-show");
				hideRadio.addEventListener("change", () => {
					if (hideRadio.checked) {
						aethos.map.map.removeLayer(partnerLayer);
					}
				});
				showRadio.addEventListener("change", () => {
					if (showRadio.checked) {
						aethos.map.map.addLayer(partnerLayer);
					}
				});
			}

			// set leaflet container background color to same as map sea, to avoid grey background on mobile
			gsap.set(".leaflet-container", { backgroundColor: "#434342" });
		}
	};

	/* update copyright */
	aethos.functions.updateCopyrightYear = function () {
		const year = new Date().getFullYear().toString();
		document.querySelectorAll(".u-current-year").forEach((el) => (el.textContent = year));
	};

	/* load in standard hero sections */
	aethos.anim.loadHero = function () {
		/* get all the animated sections */
		let sections = document.querySelectorAll(".anim-load-hero_parent");
		sections.forEach((section) => {
			let gsap_section = gsap.utils.selector(section); // gsap selector
			let content = gsap_section(".anim-load-hero_content"); // content element
			let media = gsap_section(".anim-load-hero_media"); // media element
			let content_bg = gsap_section(".anim-load-hero_content-bg"); // bg element behind content - already exists on page
			let section_bg_color = getComputedStyle(document.documentElement).getPropertyValue(
				"--color--sand--light",
			);

			if (aethos.settings.theme == "club") {
				section_bg_color = getComputedStyle(document.documentElement).getPropertyValue(
					"--color--charcoal--dark",
				);
			}

			/* decide if we are doing full animation or not */
			/* if we have a content element AND the layout IS inverted (ie we only do it if text is above image), then we do full anim. Otherwise we just do an img fade in */
			let doFullAnimation = false;
			if (section.querySelector('[aethos-hero-layout="inverted"]') && content) {
				aethos.log("Doing full hero animation");
				doFullAnimation = true;
			}

			let tl = gsap.timeline({
				scrollTrigger: {
					trigger: section,
					start: "top bottom",
					scrub: false,
				},
			});

			// if this hero has a content element - ie we are animating the content too, we do the bg colour anim as well. Otherwise, the only thing that animates is the img fade
			if (doFullAnimation) {
				tl.from(content_bg, { height: 0, duration: 0.8, ease: "power2.inOut" });

				tl.from(content, { autoAlpha: 0, duration: 0.6, ease: "power2.inOut" }, ">");

				tl.from(media, { autoAlpha: 0, duration: 0.8, ease: "power2.inOut" }, ">");
				tl.from(
					section,
					{
						backgroundColor: section_bg_color,
						duration: 0.6,
						ease: "power2.inOut",
					},
					"<",
				);
			} else {
				gsap.set(content, { autoAlpha: 1 });
				tl.from(media, { autoAlpha: 0, duration: 0.8, ease: "power2.inOut" }, ">");
			}
		});
	};

	/* load vibes into listing cards */
	aethos.functions.loadVibes = function () {
		const targets = document.querySelectorAll("[aethos-vibes='target']");
		const fetchPromises = []; // Array to store fetch promises

		targets.forEach((target) => {
			const slug = target.getAttribute("aethos-item-slug");
			// const type = target.getAttribute("aethos-item-type");
			let sourcePath = "/listings/" + slug;

			// Create a fetch promise for each target
			const fetchPromise = fetch(sourcePath)
				.then((response) => {
					if (!response.ok) {
						throw new Error(`Error fetching content from ${sourcePath}`);
					}
					return response.text();
				})
				.then((html) => {
					// Create a temporary DOM element to parse the HTML content
					const parser = new DOMParser();
					const doc = parser.parseFromString(html, "text/html");

					// Find the element with aethos-vibes='source' in the fetched document
					const sourceElement = doc.querySelector("[aethos-vibes='source']");

					if (sourceElement) {
						// Insert the sourceElement content into the target element
						target.innerHTML = sourceElement.innerHTML;
					} else {
						console.warn(`No element with aethos-vibes='source' found in ${sourcePath}`);
					}
				})
				.catch((error) => {
					console.error(`Failed to load content from ${sourcePath}:`, error);
				});

			// Add the fetch promise to the array
			fetchPromises.push(fetchPromise);
		});

		// When all fetch requests have completed, refresh the Finsweet filter
		Promise.all(fetchPromises)
			.then(() => {
				aethos.log("All vibes loaded. Initializing Finsweet filter...");
				window.fsAttributes.cmsfilter.init(); // Initialize the Finsweet filter
			})
			.catch((error) => {
				console.error("An error occurred while loading vibes:", error);
			});
	};

	/* Add direct links to experience filters */
	aethos.functions.addExperienceFilterLinks = function () {
		const blocks = document.querySelectorAll("[aethos-experience-category]");

		blocks.forEach((block) => {
			// Get the filter slug(s) and destination slug
			let experienceCategories = block.getAttribute("aethos-experience-category");
			const destinationSlug = block.getAttribute("aethos-destination-slug");

			// Check if the filter slug or destination slug are missing or empty
			if (!experienceCategories || !destinationSlug) {
				console.warn("Missing filter or destination slug for block:", block);
				return; // Skip this block if either attribute is missing
			}

			// Find the button within the block
			const button = block.querySelector(".button .button_link");
			if (!button) {
				console.warn("No button found in block:", block);
				return; // Skip if no button is found
			}

			// Process categories - split by comma, trim, and limit to 3 categories
			let categoriesArray = experienceCategories
				.split(",")
				.map((cat) => cat.trim())
				.slice(0, 3);

			// Encode each category for URL and join with commas
			const encodedCategories = categoriesArray.map((cat) => encodeURIComponent(cat)).join("%2C");

			// Set the button href with the correct link
			try {
				button.href = `/destinations/${destinationSlug}/all-experiences?category=${encodedCategories}`;
			} catch (error) {
				console.error("Error setting href for button:", error);
			}
		});
	};

	/* load Vimeo videos */
	aethos.functions.loadVideos = function () {
		const videoSections = document.querySelectorAll('[aethos-video="enabled"]');

		videoSections.forEach((section) => {
			const vimeoContainer = section.querySelector(".video-cover");

			if (!vimeoContainer) return;

			const vimeoId = section.getAttribute("aethos-vimeo-id");
			if (!vimeoId) return;

			const imgs = section.querySelectorAll(".img-cover"); // Fallback/thumbnail images

			let player; // Declare player for reuse
			let isInView = false;
			let hasPlayed = false;

			// Play scheduling helper (in-view guard)
			const schedulePlay = (callback) => {
				if (!isInView) return;
				callback();
			};

			// Debounce helper
			let debounceTimer;
			const debounce = (callback, delay = 300) => {
				clearTimeout(debounceTimer);
				debounceTimer = setTimeout(callback, delay);
			};

			const vimeoInnerContainer = document.createElement("div");
			vimeoInnerContainer.classList.add("video-cover");
			vimeoContainer.append(vimeoInnerContainer);
			gsap.set(vimeoInnerContainer, { opacity: 0 }); // Hide container at first
			vimeoContainer.classList.remove("video-cover"); // roundabout route to avoid having to replace all video-cover elements in WF - if we don't do this then the clever Vimeo covering CSS doesn't work for the inner container

			ScrollTrigger.create({
				trigger: section,
				start: "top 90%",
				end: "bottom 10%",
				onEnter: () => {
					isInView = true;
					if (!player) {
						debounce(() => {
							player = initVimeo(vimeoInnerContainer, vimeoId, imgs, schedulePlay, () => {
								hasPlayed = true;
							});
						});
					} else {
						debounce(() => {
							if (!isInView) return;
							if (hasPlayed) {
								player.play().catch((error) => {
									console.error(`Error resuming video ${vimeoId}:`, error);
								});
								return;
							}
							schedulePlay(() => {
								player.play().catch((error) => {
									console.error(`Error resuming video ${vimeoId}:`, error);
								});
							});
						});
					}
				},
				onLeave: () => {
					isInView = false;
					if (player) {
						debounce(() => {
							player.pause().catch((error) => {
								console.error(`Error pausing video ${vimeoId}:`, error);
							});
						});
					}
				},
				onEnterBack: () => {
					isInView = true;
					if (!player) {
						debounce(() => {
							player = initVimeo(vimeoInnerContainer, vimeoId, imgs, schedulePlay, () => {
								hasPlayed = true;
							});
						});
						return;
					}
					debounce(() => {
						if (!isInView) return;
						if (hasPlayed) {
							player.play().catch((error) => {
								console.error(`Error resuming video ${vimeoId}:`, error);
							});
							return;
						}
						schedulePlay(() => {
							player.play().catch((error) => {
								console.error(`Error resuming video ${vimeoId}:`, error);
							});
						});
					});
				},
				onLeaveBack: () => {
					isInView = false;
					if (player) {
						debounce(() => {
							player.pause().catch((error) => {
								console.error(`Error pausing video ${vimeoId}:`, error);
							});
						});
					}
				},
			});
		});

		function initVimeo(vimeoInnerContainer, vimeoId, imgs, schedulePlay, onFirstPlay) {
			const options = {
				id: vimeoId,
				byline: false,
				title: false,
				muted: true,
				controls: false,
				autoplay: false,
				loop: true,
				background: true,
				responsive: true,
			};

			const player = new Vimeo.Player(vimeoInnerContainer, options);

			player.on("loaded", function () {
				// Attempt to play the video (optionally delayed)
				schedulePlay(() => {
					player.play().catch((error) => {
						console.error(`Error playing video ${vimeoId}:`, error);
					});
				});

				// Transition from image to video
				// gsap.to(imgs, { opacity: 0, duration: 0.5 });
				gsap.to(vimeoInnerContainer, { opacity: 1, duration: 2 });
			});

			player.on("play", function () {
				onFirstPlay?.();
				aethos.log(`Video ${vimeoId} is playing.`);
			});

			player.on("pause", function () {
				aethos.log(`Video ${vimeoId} is paused.`);
			});

			player.on("error", function (error) {
				switch (error.name) {
					case "TypeError":
						console.error("Type error:", error);
						break;
					case "PasswordError":
						console.error("Password error:", error);
						break;
					case "PrivacyError":
						console.error("Privacy error:", error);
						break;
					default:
						console.error("An unknown error occurred:", error);
						break;
				}
			});

			return player; // Return the player object for later use
		}
	};

	aethos.functions.updateFooterLinks = function () {
		// Select all <a> elements with class "footer_link", a data-dest attribute, and href="/contact"
		const links = document.querySelectorAll('a.footer_link[data-dest][href="/contact"]');
		if (!links.length) return;

		links.forEach((link) => {
			const dest = link.getAttribute("data-dest"); // e.g. "mallorca"
			if (dest) {
				link.href = `/destinations/${encodeURIComponent(dest)}/contact`;
			}
		});
	};

	aethos.functions.dateRangePicker = function (selector, opts = {}) {
		if (window.datePicker) return window.datePicker; /* singleton */

		/* helpers */
		const pad = (n) => String(n).padStart(2, "0");
		const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
		const same = (a, b) => a?.toDateString() === b?.toDateString();
		const parse = (s) =>
			/^\d{4}-\d{2}-\d{2}/.test(s)
				? (() => {
						const [y, m, d] = s.slice(0, 10).split("-").map(Number);
						const dt = new Date(y, m - 1, d);
						return dt && dt.getMonth() + 1 === m && dt.getDate() === d ? dt : null;
					})()
				: null;

		const root = document.querySelector(selector);
		if (!root) {
			console.error("[DatePicker] container not found");
			return;
		}
		const { mode = "range", urlSync = false } = opts;

		/* available-date set */
		const availableSet = new Set();
		const normaliseAvail = (d) => {
			availableSet.clear();
			d.forEach((x) => availableSet.add(typeof x === "string" ? x : fmt(x)));
		};

		/* DOM refs */
		const cal = root.querySelector(".drp-calendar");
		const prev = root.querySelector(".drp-prev");
		const next = root.querySelector(".drp-next");
		const monthLbl = root.querySelector(".drp-month");
		const toggle = root.querySelector(".drp-inputs") || root;

		/* .drp-input boxes */
		[...root.querySelectorAll(".drp-input")].forEach((div, i) => {
			div.dataset.drpOutput ??= mode === "single" || i === 0 ? "start" : "end";
			div.dataset.drpPlaceholder ??= div.textContent.trim();
		});

		/* grid */
		const grid = root.querySelector(".drp_grid");
		while (grid.children.length < 42) grid.appendChild(document.createElement("div"));
		while (grid.children.length > 42) grid.removeChild(grid.lastChild);
		grid.querySelectorAll("div").forEach((c) => (c.className = "drp-day"));
		const cells = [...grid.children];

		/* state */
		let view = new Date();
		view.setDate(1);
		let start = null,
			end = null;

		/* ── preset from URL — supports ?start-date= & ?end-date= ─────────────── */
		const qs = new URLSearchParams(location.search);
		const paramStart = parse(qs.get("start-date"));
		const paramEnd = parse(qs.get("end-date"));
		const s = paramStart;
		const e = paramEnd;

		if (mode === "single") {
			if (s) start = s;
		} else {
			if (s && e) {
				start = s <= e ? s : e;
				end = s <= e ? e : s;
			} else if (s) {
				start = s;
			}
		}

		if (start) view = new Date(start.getFullYear(), start.getMonth(), 1);

		/* update outputs */
		const updateTargets = () => {
			document.querySelectorAll("[data-drp-output]").forEach((el) => {
				el.dataset.drpPlaceholder ??= "value" in el ? el.value : el.textContent.trim();
				const key = el.dataset.drpOutput;
				let val = "";
				if (start) {
					if (mode === "single") val = fmt(start);
					else {
						if (key === "start") val = fmt(start);
						if (key === "end") val = end ? fmt(end) : "";
						if (key === "combined") val = end ? `${fmt(start)} – ${fmt(end)}` : fmt(start);
					}
				}
				"value" in el
					? (el.value = val)
					: (el.textContent = val || el.dataset.drpPlaceholder || "");
			});
			if (urlSync) {
				const qs = new URLSearchParams(location.search);
				if (start) qs.set("start-date", fmt(start));
				else qs.delete("start-date");
				if (mode === "range") {
					if (end) qs.set("end-date", fmt(end));
					else qs.delete("end-date");
				} else {
					qs.delete("end-date");
				}
				const q = qs.toString();
				history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash);
			}
			document.dispatchEvent(new CustomEvent("date-range-change", { detail: { start, end } }));
		};

		/* render */
		const render = () => {
			const y = view.getFullYear(),
				m = view.getMonth();
			monthLbl.textContent = view.toLocaleString("default", { month: "long", year: "numeric" });
			const first = new Date(y, m, 1).getDay();
			const daysCur = new Date(y, m + 1, 0).getDate();
			const daysPre = new Date(y, m, 0).getDate();

			cells.forEach((cell, i) => {
				let d;
				cell.className = "drp-day";
				if (i < first) {
					d = new Date(y, m - 1, daysPre - first + i + 1);
					cell.classList.add("outside");
				} else if (i < first + daysCur) {
					d = new Date(y, m, i - first + 1);
				} else {
					d = new Date(y, m + 1, i - first - daysCur + 1);
					cell.classList.add("outside");
				}
				cell.dataset.date = fmt(d);
				cell.textContent = d.getDate();

				if (availableSet.size && !availableSet.has(cell.dataset.date))
					cell.classList.add("unavailable");
				if ((start && same(d, start)) || (end && same(d, end))) cell.classList.add("selected");
				if (start && end && d > start && d < end) cell.classList.add("in-range");
			});
			updateTargets();
		};

		const showCal = () => {
			cal.classList.add("show");
			toggle.setAttribute("aria-expanded", "true");
			render();
		};
		const hideCal = () => {
			cal.classList.remove("show");
			toggle.setAttribute("aria-expanded", "false");
		};

		const select = (d) => {
			if (mode === "single") {
				start = d;
				end = null;
				hideCal();
			} else {
				if (!start || end) {
					start = d;
					end = null;
				} else {
					if (d < start) {
						end = start;
						start = d;
					} else {
						end = d;
					}
					hideCal();
				}
			}
			view = new Date(d.getFullYear(), d.getMonth(), 1);
			render();
		};
		const hover = (d) => {
			if (mode === "single" || !start || end) return;
			cells.forEach((c) => {
				const cd = parse(c.dataset.date);
				c.classList.toggle("in-range", cd && ((cd > start && cd <= d) || (cd < start && cd >= d)));
			});
		};

		toggle.addEventListener("click", (e) => {
			e.stopPropagation();
			cal.classList.contains("show") ? hideCal() : showCal();
		});
		document.addEventListener("click", (e) => {
			if (!cal.classList.contains("show")) return;
			if (!cal.contains(e.target) && !toggle.contains(e.target)) hideCal();
		});
		document.addEventListener("keydown", (e) => {
			if (e.key === "Escape") hideCal();
		});
		prev?.addEventListener("click", () => {
			view.setMonth(view.getMonth() - 1);
			render();
		});
		next?.addEventListener("click", () => {
			view.setMonth(view.getMonth() + 1);
			render();
		});
		cells.forEach((c) => {
			c.addEventListener("click", () => select(parse(c.dataset.date)));
			if (mode === "range") {
				c.addEventListener("mouseenter", () => hover(parse(c.dataset.date)));
				c.addEventListener("mouseleave", render);
			}
		});

		render();

		const api = {
			setAvailable: (d) => {
				if (!Array.isArray(d)) return;
				aethos.log?.("[DatePicker] setAvailable", d.length);
				normaliseAvail(d);
				render();
			},
			clear: () => {
				start = end = null;
				view = new Date();
				view.setDate(1);
				render();
				hideCal();
				if (urlSync) {
					const qs = new URLSearchParams(location.search);
					qs.delete("start-date");
					qs.delete("end-date");
					const q = qs.toString();
					history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash);
				}
			},
			getStart: () => start,
			getEnd: () => end,
		};

		window.datePicker = api;
		root.drp = api;
		document.dispatchEvent(new CustomEvent("date-picker-ready", { detail: { api, root } }));
		return api;
	};

	window.dateRangePicker = aethos.functions.dateRangePicker;

	aethos.functions.dateRangeFilter = function () {
		if (!document.querySelector("[data-date-range]")) return;

		const SEL = {
			ITEM: '[data-date-range="list-item"]',
			DATE: '[fs-cmsfilter-field="date"]',
			TAG: '[data-date-range="tag"]',
			TAG_TEXT: '[data-date-range="text"]',
			CLEAR: '[data-date-range="clear"]',
			APPLY: '[data-date-range="apply"]',
			EMPTY: ".empty",
		};

		const range = { from: null, to: null };
		const pad = (n) => String(n).padStart(2, "0");
		const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
		const extractDate = (str) => (str.match(/(\d{4}-\d{2}-\d{2})/) || [])[1] || null;
		const inRange = (d, f, t) => d && (!f || d >= f) && (!t || d <= t);

		let urlParamsInitiallyLoaded = false;
		let manualSelectionMade = false;

		const updateTag = (f, t) => {
			const tag = document.querySelector(SEL.TAG),
				text = document.querySelector(SEL.TAG_TEXT);
			if (!tag || !text) {
				console.warn("[updateTag] Missing tag or text element.");
				return;
			}
			if (!f && !t) {
				tag.style.display = "none";
				return;
			}
			text.textContent = f && t ? `${f} - ${t}` : f || t;
			tag.style.display = "";
		};

		const filterItems = () => {
			const { from, to } = range;
			const items = document.querySelectorAll(SEL.ITEM);
			let hidden = 0;
			items.forEach((item) => {
				const raw = item.querySelector(SEL.DATE)?.textContent || "";
				const dates = raw
					.split(",")
					.map((d) => extractDate(d.trim()))
					.filter(Boolean);
				const vis = (!from && !to) || dates.some((d) => inRange(d, from, to));
				item.style.display = vis ? "" : "none";
				if (!vis) hidden++;
			});
			updateTag(from, to);
			const empty = document.querySelector(SEL.EMPTY);
			if (empty) empty.style.display = items.length && hidden === items.length ? "" : "none";
		};

		const clear = () => {
			range.from = range.to = null;
			manualSelectionMade = false;
			window.datePicker?.clear?.();
			filterItems();
		};

		document.querySelectorAll(SEL.APPLY).forEach((b) => b.addEventListener("click", filterItems));
		document.querySelectorAll(SEL.CLEAR).forEach((b) => b.addEventListener("click", clear));

		const sendAvailableDates = () => {
			if (!window.datePicker?.setAvailable) return;
			const els = document.querySelectorAll(SEL.DATE);
			if (!els.length) return;
			const unique = new Set();
			els.forEach((el) =>
				el.textContent.split(",").forEach((ch) => {
					const d = extractDate(ch.trim());
					if (d) unique.add(d);
				}),
			);
			if (!unique.size) return;
			const arr = [...unique].sort();
			window.datePicker.setAvailable(arr);
		};

		const applyUrlParams = () => {
			if (urlParamsInitiallyLoaded) return;

			const params = new URLSearchParams(window.location.search);
			const startParam = params.get("start-date");
			const endParam = params.get("end-date");

			const isValidDate = (str) => /^\d{4}-\d{2}-\d{2}$/.test(str);
			range.from = startParam && isValidDate(startParam) ? startParam : null;
			range.to = endParam && isValidDate(endParam) ? endParam : null;

			urlParamsInitiallyLoaded = true;
			filterItems();
		};

		document.addEventListener("date-range-change", (e) => {
			const { start, end } = e.detail || {};
			range.from = start ? fmt(start) : null;
			range.to = end ? fmt(end) : null;
			manualSelectionMade = true;
			//filterItems();
		});

		document.addEventListener(
			"date-picker-ready",
			() => {
				setTimeout(() => {
					if (document.querySelector(SEL.DATE)) sendAvailableDates();
				}, 50);
			},
			{ once: true },
		);

		let firstRenderDone = false;
		window.addEventListener("cmsFilterRendered", () => {
			if (!firstRenderDone) {
				firstRenderDone = true;
				sendAvailableDates();
				applyUrlParams();
			}
			filterItems();
		});

		setTimeout(() => {
			sendAvailableDates();
			applyUrlParams();
		}, 0);
	};

	aethos.functions.initDateRangePicker = function () {
		const generateNext30Days = () => {
			const dates = [];
			const today = new Date();
			for (let i = 0; i < 30; i++) {
				const d = new Date(today);
				d.setDate(today.getDate() + i);
				const pad = (n) => String(n).padStart(2, "0");
				dates.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
			}
			return dates;
		};

		const availableDates = generateNext30Days();

		/* Destination grid picker */
		const destEl = document.querySelector(".c-destinations-grid [data-date-range]");
		if (destEl) {
			const api = aethos.functions.dateRangePicker(".c-destinations-grid", {
				mode: "range",
				urlSync: true,
			});
			api?.setAvailable(availableDates);
		}

		const proposalForm = document.querySelector(".s-proposal");
		if (proposalForm) {
			const hasStart = proposalForm.querySelector('[data-drp-output="start"]');
			const hasEnd = proposalForm.querySelector('[data-drp-output="end"]');

			if (hasStart || hasEnd) {
				const mode = hasStart && hasEnd ? "range" : "single";
				aethos.functions.dateRangePicker(".s-proposal", { mode });
			}
		}
	};

	/* format dates */
	aethos.functions.formatDates = function () {
		let dateEls = document.querySelectorAll(".date:not([aethos-date-formatted='true'])"); // get all date elements on the page that haven't been formatted already

		dateEls.forEach((dateEl) => {
			var startDate = dateEl.getAttribute("aethos-date-start");
			var endDate = dateEl.getAttribute("aethos-date-end");
			if (!startDate) {
				return; // if no start date, return
			}
			if (!endDate) {
				endDate = startDate; // if end date is not set, assume single date
			}
			dateEl.innerHTML = formatDateRange(startDate, endDate); // update element
			dateEl.setAttribute("aethos-date-formatted", "true"); // mark as formatted
		});

		function formatDateRange(dateStr1, dateStr2) {
			// Helper function to format a single date
			function formatDate(date) {
				const options = { year: "numeric", month: "short", day: "2-digit" };
				return date.toLocaleDateString("en-US", options);
			}

			// Convert date strings to Date objects
			const date1 = new Date(dateStr1);
			const date2 = new Date(dateStr2);

			// Check if the two dates are the same
			if (date1.getTime() === date2.getTime()) {
				return formatDate(date1);
			}

			// Format date range
			const day1 = date1.getDate();
			const day2 = date2.getDate();

			const month1 = date1.toLocaleDateString("en-US", { month: "short" });
			const month2 = date2.toLocaleDateString("en-US", { month: "short" });

			const year1 = date1.getFullYear();
			const year2 = date2.getFullYear();

			if (year1 === year2) {
				if (month1 === month2) {
					// Same month and year: format as Nov 03 - 04, 2024
					return `${month1} ${day1} - ${day2}, ${year1}`;
				} else {
					// Different months, same year: format as Nov 30 - Dec 01, 2024
					return `${month1} ${day1} - ${month2} ${day2}, ${year1}`;
				}
			} else {
				// Different years: format as Nov 30, 2024 - Jan 01, 2025
				return `${formatDate(date1)} - ${formatDate(date2)}`;
			}
		}
	};

	// Function to apply theme based on destination slug in URL
	aethos.functions.updateThemeOnStaticPages = function () {
		// 1. Get the destination name from the URL
		const urlParts = window.location.pathname.split("/");
		const destinationName = urlParts[urlParts.indexOf("destinations") + 1]; // Assuming the URL has /destinations/<name>/

		if (!destinationName) {
			aethos.log("Destination name not found in URL.");
			return;
		}

		// 2. Get the hidden .dest-data_item element that has the matching data-dest-slug attribute
		const destinationElement = document.querySelector(
			`.dest-data_item[aethos-destination-slug="${destinationName}"]`,
		);

		if (!destinationElement) {
			aethos.log("Matching destination element not found.");
			return;
		}

		// 3. Get the theme from the data-theme attribute of the destination element
		const theme = destinationElement.getAttribute("aethos-theme");

		if (!theme) {
			aethos.log("Theme not found on the destination element.");
			return;
		}

		// 4. Get the .page-wrap element and update its data-theme attribute
		const pageWrap = document.querySelector(".page-wrap");

		if (!pageWrap) {
			aethos.log(".page-wrap element not found.");
			return;
		}

		pageWrap.setAttribute("aethos-theme", theme);
	};

	/* Retreat outline/itinerary component */
	aethos.functions.retreatOutline = function () {
		// Get all .c-outline components on the page
		const outlines = document.querySelectorAll(".c-outline");

		// Loop through each .c-outline component
		outlines.forEach((outline) => {
			// Get all .outline_day elements, .outline_media-item elements, and .outline_body-item elements in the current outline component
			const days = outline.querySelectorAll(".outline_day");
			const mediaItems = outline.querySelectorAll(".outline_media-item");
			const bodyItems = outline.querySelectorAll(".outline_body-item");

			// Loop through each .outline_day element
			days.forEach((day, index) => {
				// Add hover event listener to each .outline_day element
				day.addEventListener("mouseenter", () => {
					// Remove .is-active class from all days, media items, and body items
					days.forEach((el) => el.classList.remove("is-active"));
					mediaItems.forEach((el) => el.classList.remove("is-active"));
					bodyItems.forEach((el) => el.classList.remove("is-active"));

					// Add .is-active class to the hovered day, matching media item, and matching body item
					day.classList.add("is-active");
					if (mediaItems[index]) {
						mediaItems[index].classList.add("is-active");
					}
					if (bodyItems[index]) {
						bodyItems[index].classList.add("is-active");
					}
				});
			});
		});
	};

	// Replace listing links
	aethos.functions.listingLinks = function () {
		document
			.querySelectorAll("a[aethos-destination-slug]") // Select all links with the attribute
			.forEach((link) => {
				const destinationSlug = link.getAttribute("aethos-destination-slug");
				if (destinationSlug) {
					const currentHref = link.getAttribute("href");

					// Ignore external links
					if (!currentHref.startsWith("/") && !currentHref.startsWith(window.location.origin)) {
						return;
					}

					// Extract the last segment of the URL
					const slug = currentHref.split("/").pop();

					// Check if the link is for experiences, happenings, or wellness
					if (currentHref.startsWith("/listings/")) {
						const updatedHref = `/listing?slug=${slug}&dest=${destinationSlug}`;
						link.setAttribute("href", updatedHref);
					} else {
						// For other links, append the destination parameter
						const updatedHref = new URL(currentHref, window.location.origin);
						updatedHref.searchParams.set("dest", destinationSlug);
						link.setAttribute("href", updatedHref.pathname + updatedHref.search);
					}
				}
			});
	};

	// Hidden form fields
	aethos.functions.hiddenFormFields = function () {
		/* user language */
		const userLanguage = navigator.language || navigator.userLanguage;
		const languageFields = document.querySelectorAll('input[name="USERLANGUAGE"]');

		languageFields.forEach((field) => {
			field.value = userLanguage.substring(0, 2); // Optionally, only use the language code (e.g., 'en')
		});

		/* page title */
		const titleFields = document.querySelectorAll('input[name="PAGETITLE"]');

		titleFields.forEach((field) => {
			field.value = document.title;
		});

		/* page url */
		const urlFields = document.querySelectorAll('input[name="PAGEURL"]');

		urlFields.forEach((field) => {
			field.value = location.href;
		});

		// /* current destination */
		// /* EDIT - this is now set manually in component overrides so we can control on a page by page basis, e.g. setting a destination on club pages */
		// /* EDIT 2 - we were not manually setting this for footer forms, and there's no easy for a client to do this for static destination forms, so we are reverting to auto-setting this for empty fields */
		const destinationFields = document.querySelectorAll('input[name="PAGEDESTINATION"]');

		// if we know the current destination
		if (aethos.settings.destinationSlug) {
			destinationFields.forEach((field) => {
				if (field.value == "") {
					field.value = aethos.settings.destinationSlug;
				}
			});
		}
	};

	// modal close button
	aethos.functions.modalClose = function (closeClass) {
		const closeButtons = document.querySelectorAll(closeClass);

		closeButtons.forEach((button) => {
			const closeHandler = function () {
				let currentElement = button;

				// Traverse up the DOM to find the nearest .w-dropdown element
				while (currentElement && !currentElement.classList.contains("w-dropdown")) {
					currentElement = currentElement.parentElement;
				}

				if (currentElement) {
					// Trigger the Webflow 'w-close' event on the dropdown
					currentElement.dispatchEvent(new Event("w-close", { bubbles: true }));
				}
			};

			// Attach both click and touchstart events
			button.addEventListener("click", closeHandler);
			button.addEventListener("touchstart", closeHandler, { passive: true });
		});
	};

	// disable scroll when booking modal is open
	aethos.functions.observeBookingToggle = function () {
		const targetElement = document.querySelector(".booking_dd-toggle");

		if (!targetElement) return;

		const observer = new MutationObserver((mutationsList) => {
			mutationsList.forEach((mutation) => {
				if (mutation.attributeName === "class") {
					const isOpen = targetElement.classList.contains("w--open");

					if (window.innerWidth > 767) {
						// Pause GSAP Smooth Scroll on Desktop
						aethos.helpers.pauseScroll(isOpen);
					} else {
						// Disable Scrolling on Mobile
						document.body.style.overflow = isOpen ? "hidden" : "";
						document.body.style.touchAction = isOpen ? "none" : "";
					}
				}
			});
		});

		observer.observe(targetElement, {
			attributes: true,
			attributeFilter: ["class"],
		});
	};

	// Translation management system for split text elements
	aethos.translation = {
		splitTextElements: new Map(), // Maps element to its translation data
		isWeglotReady: false,
		currentLanguage: "en", // Track current language

		// Initialize translation system
		init: function () {
			if (typeof Weglot !== "undefined") {
				this.isWeglotReady = true;
				this.currentLanguage = Weglot.getCurrentLang() || "en";
				this.setupWeglotListener();
			} else {
				// Wait for Weglot to load
				const checkWeglot = () => {
					if (typeof Weglot !== "undefined") {
						this.isWeglotReady = true;
						this.currentLanguage = Weglot.getCurrentLang() || "en";
						this.setupWeglotListener();
						// Check existing elements for translation sync
						this.checkAllElementsForSync();
					} else {
						setTimeout(checkWeglot, 100);
					}
				};
				checkWeglot();
			}
		},

		// Set up Weglot language change listener
		setupWeglotListener: function () {
			Weglot.on("languageChanged", (newLang, prevLang) => {
				aethos.log("Language changed from", prevLang, "to", newLang);
				this.currentLanguage = newLang;
				// Add a small delay to ensure Weglot has processed other translations
				setTimeout(() => {
					this.handleLanguageChange(newLang, prevLang);
				}, 100);
			});
		},

		// Register a split text element for translation management
		registerElement: function (element, splitInstance, animationData) {
			if (!element) return;

			const elementData = {
				element: element,
				splitInstance: splitInstance,
				animationData: animationData,
				originalEnglishText: element.textContent, // Store the original English text
				hiddenElement: null,
				isAnimating: false,
				timeline: null,
			};

			// Create hidden translation element
			elementData.hiddenElement = this.createHiddenElement(element);

			this.splitTextElements.set(element, elementData);
			aethos.log("Registered split text element for translation:", element);

			// Check if we need to sync with current language
			if (this.isWeglotReady) {
				this.checkElementForSync(elementData);
			}
		},

		// Create hidden element for Weglot translation (always in English)
		createHiddenElement: function (originalElement) {
			const hiddenEl = document.createElement("div");
			hiddenEl.textContent = originalElement.textContent;

			// Exclude from automatic Weglot translation
			hiddenEl.classList.add("weglot-exclude");
			hiddenEl.classList.add("weglot-hidden-translation");

			// Mark as English content - this should always be the original English text
			hiddenEl.setAttribute("data-translation-lang", "en");
			hiddenEl.setAttribute("data-wg-notranslate", "true");
			hiddenEl.setAttribute("data-original-english", "true"); // Mark as containing original English

			hiddenEl.style.cssText = `
            position: absolute !important;
            left: -9999px !important;
            top: -9999px !important;
            visibility: hidden !important;
            pointer-events: none !important;
            opacity: 0 !important;
            width: 1px !important;
            height: 1px !important;
        `;
			hiddenEl.setAttribute("aria-hidden", "true");

			// Insert into document body
			document.body.appendChild(hiddenEl);

			return hiddenEl;
		},

		// Check all elements for translation sync
		checkAllElementsForSync: function () {
			this.splitTextElements.forEach((data) => {
				this.checkElementForSync(data);
			});
		},

		// Check if an element needs translation sync
		checkElementForSync: function (elementData) {
			const { element, hiddenElement } = elementData;

			if (!hiddenElement || !this.isWeglotReady) return;

			const elementLang = element.getAttribute("data-translation-lang") || "en";

			// If element's language doesn't match current site language, translate it
			if (elementLang !== this.currentLanguage) {
				aethos.log(
					`Element out of sync. Element: ${elementLang}, Current: ${this.currentLanguage}. Translating...`,
				);
				this.translateElement(elementData, this.currentLanguage);
			} else {
				aethos.log(`Element in sync with language: ${this.currentLanguage}`);
			}
		},

		// Handle language change for all registered elements
		handleLanguageChange: function (newLang, prevLang) {
			aethos.log("Processing translation for", this.splitTextElements.size, "elements");

			this.splitTextElements.forEach((data) => {
				this.translateElement(data, newLang);
			});
		},

		// Manually translate an element using Weglot's translate method
		translateElement: function (elementData, targetLang) {
			const { element, hiddenElement, originalEnglishText } = elementData;

			if (!this.isWeglotReady) {
				aethos.log("Cannot translate: Weglot not ready");
				return;
			}

			// If target language is English, use stored original text
			if (targetLang === "en") {
				// Use the stored original English text, fallback to hidden element if needed
				const originalText =
					originalEnglishText || hiddenElement?.textContent || element.textContent;
				aethos.log(`Translating back to English: "${originalText}"`);
				this.updateElementContent(elementData, originalText, targetLang);
				return;
			}

			// For non-English translations, we need the English source text
			const sourceText = originalEnglishText || hiddenElement?.textContent;

			if (!sourceText) {
				aethos.log("Cannot translate: no source English text available");
				return;
			}

			try {
				// Format the text according to Weglot API requirements
				const translatePayload = {
					words: [{ t: 1, w: sourceText }],
					languageTo: targetLang,
				};

				// Handle as a promise
				const translationPromise = Weglot.translate(translatePayload);

				translationPromise
					.then((response) => {
						// Check if response is an array with translated strings (new format)
						if (Array.isArray(response) && response.length > 0) {
							const translatedText = response[0]; // First (and only) translated string
							aethos.log(
								`Translation success: "${sourceText}" -> "${translatedText}" (${targetLang})`,
							);
							this.updateElementContent(elementData, translatedText, targetLang);
						}
						// Fallback: check if response has the old object format
						else if (
							response &&
							response.words &&
							Array.isArray(response.words) &&
							response.words.length > 0
						) {
							const translatedText = response.words[0].w;
							aethos.log(
								`Translation success (old format): "${sourceText}" -> "${translatedText}" (${targetLang})`,
							);
							this.updateElementContent(elementData, translatedText, targetLang);
						}
						// No valid translation found
						else {
							console.error("Translation failed: Invalid response format", response);
							// Fallback to original English text
							this.updateElementContent(elementData, sourceText, "en");
						}
					})
					.catch((error) => {
						console.error("Weglot translation promise error:", error);
						// Fallback to original English text
						this.updateElementContent(elementData, sourceText, "en");
					});
			} catch (error) {
				console.error("Weglot.translate method error:", error);
				// Fallback to original English text
				this.updateElementContent(elementData, sourceText, "en");
			}
		},

		// Update element content and recreate animations
		updateElementContent: function (elementData, translatedText, targetLang) {
			const { element, splitInstance } = elementData;
			const currentText = element.textContent;

			// Only proceed if the text has actually changed
			if (translatedText === currentText) {
				aethos.log("No content change needed");
				// Still update the language attribute
				element.setAttribute("data-translation-lang", targetLang);
				return;
			}

			aethos.log("Updating content from:", currentText, "to:", translatedText);

			// Store animation state if currently animating
			const wasAnimating = elementData.isAnimating;
			let animationProgress = 0;

			if (wasAnimating && elementData.timeline) {
				animationProgress = elementData.timeline.progress();
				elementData.timeline.kill();
			}

			// Revert split text
			if (splitInstance) {
				splitInstance.revert();
			}

			// Update element with translated text
			element.textContent = translatedText;

			// Mark both elements with current language
			element.setAttribute("data-translation-lang", targetLang);
			if (elementData.hiddenElement) {
				elementData.hiddenElement.setAttribute("data-translation-source-lang", targetLang);
			}

			// Re-split and re-animate
			this.recreateSplitAndAnimation(elementData, animationProgress);
		},

		// Recreate split text and animation after translation
		recreateSplitAndAnimation: function (elementData, progress = 0) {
			const { element, animationData } = elementData;

			// Recreate SplitText based on original animation type
			if (animationData.type === "splitText") {
				this.recreateSplitTextAnimation(elementData, progress);
			} else if (animationData.type === "splitTextBasic") {
				this.recreateSplitTextBasicAnimation(elementData, progress);
			}
		},

		// Recreate splitText animation (lines with masks)
		recreateSplitTextAnimation: function (elementData, progress) {
			const { element, animationData } = elementData;

			// Only run on desktop
			if (window.innerWidth < 768) return;

			// Create new SplitText instance
			const newSplit = new SplitText(element, {
				types: "lines",
				linesClass: animationData.linesClass,
			});

			// Append masks to each line
			const lines = element.querySelectorAll("." + animationData.linesClass);
			lines.forEach((line) => {
				const mask = document.createElement("div");
				mask.className = animationData.maskClass;
				line.appendChild(mask);
			});

			// Create new animation
			const masks = element.querySelectorAll("." + animationData.maskClass);
			const newTimeline = gsap.timeline({
				scrollTrigger: {
					trigger: element,
					start: "top 90%",
					end: "bottom 10%",
					scrub: true,
				},
			});

			newTimeline.to(masks, {
				width: "0%",
				duration: 1,
				ease: "power2.out",
				stagger: 0.5,
			});

			// Update element data
			elementData.splitInstance = newSplit;
			elementData.timeline = newTimeline;

			// Restore progress if was animating
			if (progress > 0) {
				newTimeline.progress(progress);
			}

			aethos.log("Recreated splitText animation for translated content");
		},

		// Recreate splitTextBasic animation (opacity stagger)
		recreateSplitTextBasicAnimation: function (elementData, progress) {
			const { element } = elementData;

			// Create new SplitText instance
			const newSplit = new SplitText(element, {
				type: "lines",
			});

			// Create new animation
			const newTimeline = gsap.from(newSplit.lines, {
				scrollTrigger: {
					trigger: element,
					start: "top 70%",
					toggleActions: "play none none none",
				},
				opacity: 0,
				duration: 1,
				stagger: 1 / newSplit.lines.length,
			});

			// Update element data
			elementData.splitInstance = newSplit;
			elementData.timeline = newTimeline;

			// Restore progress if was animating
			if (progress > 0 && newTimeline.scrollTrigger) {
				newTimeline.scrollTrigger.refresh();
			}

			aethos.log("Recreated splitTextBasic animation for translated content");
		},

		// Clean up element registration
		unregisterElement: function (element) {
			const elementData = this.splitTextElements.get(element);
			if (elementData) {
				// Remove hidden element
				if (elementData.hiddenElement && elementData.hiddenElement.parentNode) {
					elementData.hiddenElement.parentNode.removeChild(elementData.hiddenElement);
				}

				// Clean up timeline
				if (elementData.timeline) {
					elementData.timeline.kill();
				}

				this.splitTextElements.delete(element);
			}
		},

		// Debug method to check current state
		debug: function () {
			console.log("Translation debug info:");
			console.log("Weglot ready:", this.isWeglotReady);
			console.log("Current language:", this.currentLanguage);
			console.log("Registered elements:", this.splitTextElements.size);

			this.splitTextElements.forEach((data, element) => {
				console.log("Element:", element);
				console.log("Element lang:", element.getAttribute("data-translation-lang"));
				console.log("Original English text:", data.originalEnglishText);
				console.log("Current text:", element.textContent);
				console.log("Hidden element text:", data.hiddenElement?.textContent);
				console.log("---");
			});
		},
	};

	// Update elements with a certain attribute to the current language code on Weglot language change
	aethos.functions.langUpdate = function () {
		// Check if Weglot is defined
		if (!Weglot) {
			console.warn("Weglot is not available.");
			return;
		}

		// Get all elements with the attribute
		const currentLangEls = document.querySelectorAll("[aethos-lang-current='true']");

		// Listen for the Weglot language change event
		Weglot.on("languageChanged", function (newLang, prevLang) {
			aethos.log("The language on the page just changed to (code): " + newLang);

			// Update all elements with the attribute to the new language code
			currentLangEls.forEach((el) => {
				el.textContent = newLang;
			});
		});
	};

	/* update things when CMS load fires */
	aethos.functions.updateDestinationCardFacilityLinks = function (filterInstance, renderedItems) {
		try {
			if (!filterInstance) return;

			const debugFacilityLinks =
				new URLSearchParams(window.location.search).get("debugFacilityLinks") === "1";
			const debugLog = (...args) => {
				if (!debugFacilityLinks) return;
				// eslint-disable-next-line no-console
				console.log("[facility-link]", ...args);
			};

			// Safety guard: only run on destinations grid.
			// This prevents accidental link rewriting on other cmsfilter lists elsewhere on the site.
			const isWithinDestinationsGrid = (() => {
				const getFirstRenderedElement = () => {
					if (!Array.isArray(renderedItems)) return null;
					for (const it of renderedItems) {
						const el = it?.element || it?.el || it;
						if (el && el.nodeType === 1) return el;
					}
					return null;
				};

				const firstEl = getFirstRenderedElement();
				const firstCard =
					firstEl?.closest?.(".card-grid_item.w-dyn-item") ||
					(firstEl?.matches?.(".card-grid_item.w-dyn-item") ? firstEl : null);
				if (firstCard?.closest?.(".c-destinations-grid")) return true;

				const root =
					filterInstance.formBlock ||
					filterInstance.form ||
					filterInstance.listInstance?.element ||
					filterInstance.listInstance?.list ||
					document;
				const listEl = root?.querySelector?.("[fs-cmsfilter-element='list']") || null;
				return Boolean(listEl?.closest?.(".c-destinations-grid"));
			})();

			if (!isWithinDestinationsGrid) {
				debugLog("skip-non-destinations-grid");
				return;
			}

			const normalize = (val) =>
				String(val || "")
					.trim()
					.toLowerCase();
			const getSingleFacilityValue = () => {
				const filtersData = filterInstance.filtersData;
				if (!Array.isArray(filtersData)) return null;

				const facilityData = filtersData.find((fd) => {
					const keys = Array.isArray(fd?.filterKeys) ? fd.filterKeys : [];
					const originalKeys = Array.isArray(fd?.originalFilterKeys) ? fd.originalFilterKeys : [];
					return keys.includes("facility") || originalKeys.includes("facility");
				});
				if (!facilityData?.values || !(facilityData.values instanceof Set)) return null;
				if (facilityData.values.size !== 1) return null;
				const raw = [...facilityData.values][0];
				return normalize(raw) || null;
			};

			const facilityValue = getSingleFacilityValue();
			debugLog("render", {
				facilityValue,
				renderedItemsType: Array.isArray(renderedItems) ? "array" : typeof renderedItems,
				renderedItemsLength: Array.isArray(renderedItems) ? renderedItems.length : null,
			});

			const cardItemsFromEvent = Array.isArray(renderedItems)
				? renderedItems
						.map((it) => it?.element || it?.el || it)
						.filter((el) => el && el.nodeType === 1)
						.map((el) => {
							if (el.matches?.(".card-grid_item.w-dyn-item")) return el;
							return el.closest?.(".card-grid_item.w-dyn-item") || null;
						})
						.filter(Boolean)
				: [];

			// DOM fallback only if the event didn't provide items.
			const cardItemsFromDOM = (() => {
				if (cardItemsFromEvent.length) return [];
				const root = filterInstance.formBlock || filterInstance.form || document;
				const listEl = root.querySelector?.("[fs-cmsfilter-element='list']") || null;
				debugLog("fallback", {
					used: true,
					root: root === document ? "document" : root?.className || root?.tagName,
					listFound: Boolean(listEl),
				});
				if (!listEl) return [];
				return Array.from(listEl.children).filter(
					(el) => el.classList?.contains("card-grid_item") && el.classList?.contains("w-dyn-item"),
				);
			})();

			const cardItems = (cardItemsFromEvent.length ? cardItemsFromEvent : cardItemsFromDOM).filter(
				(item, idx, arr) => arr.indexOf(item) === idx,
			);
			debugLog("cards", {
				fromEvent: cardItemsFromEvent.length,
				fromDOM: cardItemsFromDOM.length,
				total: cardItems.length,
			});

			const getRelativeLinkForFacility = (cardItem, facility) => {
				const candidates = Array.from(
					cardItem.querySelectorAll('[data-facility-link][fs-cmsfilter-field="facility"]'),
				);
				debugLog("candidates", { count: candidates.length, facility });

				const target = normalize(facility);
				for (const facilityEl of candidates) {
					if (normalize(facilityEl.textContent) !== target) continue;

					const relTrim = facilityEl.getAttribute("data-facility-link")?.trim();
					if (!relTrim) return null;
					return relTrim.startsWith("/") ? relTrim : `/${relTrim}`;
				}

				return null;
			};

			const joinPaths = (baseHref, relativePath) => {
				const base = String(baseHref || "");
				const relTrim = String(relativePath || "").trim();
				const rel = relTrim.startsWith("/") ? relTrim : `/${relTrim}`;

				try {
					const u = new URL(base, window.location.origin);
					const basePath = (u.pathname || "").replace(/\/+$/, "");
					return `${basePath}${rel}${u.search || ""}${u.hash || ""}`;
				} catch (e) {
					const [noHash, hash = ""] = base.split("#");
					const [noQuery, query = ""] = noHash.split("?");
					const basePath = String(noQuery || "").replace(/\/+$/, "");
					const q = query ? `?${query}` : "";
					const h = hash ? `#${hash}` : "";
					return `${basePath}${rel}${q}${h}`;
				}
			};

			let logged = 0;
			cardItems.forEach((cardItem) => {
				const isHidden =
					cardItem.hidden ||
					cardItem.getAttribute?.("aria-hidden") === "true" ||
					cardItem.style?.display === "none";
				if (isHidden) {
					if (debugFacilityLinks && logged < 5) {
						logged++;
						debugLog("skip-hidden", {
							tag: cardItem.tagName,
							className: cardItem.className,
							isConnected: cardItem.isConnected,
							inlineDisplay: cardItem.style?.display || "",
						});
					}
					return;
				}

				const linkCover = cardItem.querySelector("a.link-cover");
				if (!linkCover) return;

				const currentHref = linkCover.getAttribute("href") || "";
				if (!linkCover.dataset.aethosOriginalHref && currentHref) {
					linkCover.dataset.aethosOriginalHref = currentHref;
				}

				const originalHref = linkCover.dataset.aethosOriginalHref || currentHref;
				if (!originalHref) return;

				if (debugFacilityLinks && logged < 5) {
					logged++;
					debugLog("card", {
						tag: cardItem.tagName,
						className: cardItem.className,
						isConnected: cardItem.isConnected,
						currentHref,
						originalHref,
						facilityValue,
					});
				}

				// If there's not exactly one facility active, always restore.
				if (!facilityValue) {
					if (currentHref !== originalHref) linkCover.setAttribute("href", originalHref);
					return;
				}

				const relative = getRelativeLinkForFacility(cardItem, facilityValue);
				if (!relative) {
					debugLog("no-relative", { originalHref, facilityValue });
					if (currentHref !== originalHref) linkCover.setAttribute("href", originalHref);
					return;
				}

				const desiredHref = joinPaths(originalHref, relative);
				debugLog("set", { desiredHref, relative, originalHref });
				if (currentHref !== desiredHref) linkCover.setAttribute("href", desiredHref);
			});
		} catch (err) {
			console.error("Failed to update destination card facility links", err);
		}
	};

	/* update things when CMS load fires */
	aethos.functions.handleCMSFilter = function () {
		window.fsAttributes = window.fsAttributes || [];
		window.fsAttributes.push([
			"cmsfilter",
			(filterInstances) => {
				aethos.log("cmsfilter Successfully loaded!");

				// The callback passes a `filterInstances` array with all the `CMSFilters` instances on the page.
				const [filterInstance] = filterInstances;

				// Check if filterInstance exists before proceeding
				if (filterInstance) {
					// The `renderitems` event runs whenever the list renders items after filtering.
					filterInstance.listInstance.on("renderitems", (renderedItems) => {
						aethos.log("CMS filter - render items - add event");
						aethos.functions.updateDestinationCardFacilityLinks(filterInstance, renderedItems);
						window.dispatchEvent(
							new CustomEvent("cmsFilterRendered", {
								detail: { items: renderedItems },
							}),
						);
						aethos.helpers.refreshSticky(true); // hard refresh
					});

					// aethos.functions.clearSelect("destination", "all");
				} else {
					aethos.log("No CMSFilters instances found on the page.");
				}
			},
		]);
	};

	/* update things when CMS load fires */
	aethos.functions.handleCMSLoad = function () {
		window.fsAttributes = window.fsAttributes || [];
		window.fsAttributes.push([
			"cmsload",
			(listInstances) => {
				aethos.log("cmsload Successfully loaded!");

				// The callback passes a `listInstances` array with all the `CMSList` instances on the page.
				const [listInstance] = listInstances;

				// Check if listInstance exists before proceeding
				if (listInstance) {
					// The `renderitems` event runs whenever the list renders items after switching pages.
					listInstance.on("renderitems", (renderedItems) => {
						aethos.log("CMS load - render items");
						aethos.helpers.refreshSticky(); // soft refresh - only process new items
					});
				} else {
					aethos.log("No CMSList instances found on the page.");
				}
			},
		]);
	};

	/* handle date formatting */
	aethos.functions.dateSuffixes = function () {
		/* dates */
		// "suffixMe" function definition
		function suffixMe(num) {
			// remainder operations dealing with edge case
			const j = num % 10,
				k = num % 100;
			// return respective suffix accordingly
			if (j == 1 && k != 11) {
				return `${num}st`;
			} else if (j == 2 && k != 12) {
				return `${num}nd`;
			} else if (j == 3 && k != 13) {
				return `${num}rd`;
			} else {
				return `${num}th`;
			}
		}

		// create array of numbers
		const numbers = Array.from(document.querySelectorAll("[data-date-suffix='true']"));
		// apply function definition for each number
		numbers.forEach((number) => {
			const suffix = suffixMe(Number(number.textContent));
			// override original number with its newly return suffixed number
			number.textContent = suffix;
			number.setAttribute("data-date-suffix", "false");
		});
	};

	/* handle destination subscribe form names */
	/* no longer using this as we capture destination in a hidden field */
	// aethos.functions.updateSubscribeFormName = function () {
	// 	return;
	// 	// Find all forms with a data-destination attribute
	// 	const forms = document.querySelectorAll("form[data-destination]");

	// 	// Helper function to capitalize the first letter of a word
	// 	function capitalizeFirstLetter(string) {
	// 		return string.charAt(0).toUpperCase() + string.slice(1).toLowerCase();
	// 	}

	// 	forms.forEach(function (form) {
	// 		let destinationName = form.getAttribute("data-destination");

	// 		// Capitalize the destination name
	// 		destinationName = capitalizeFirstLetter(destinationName);

	// 		// Update data-name attribute in the required format
	// 		form.setAttribute(
	// 			"data-name",
	// 			`Destination Subscribe - ${destinationName}`
	// 		);
	// 	});
	// };

	/* hide empty sections */
	aethos.functions.hideEmptySections = function () {
		$(".u-empty-section").has(".w-dyn-empty").css("display", "none");
	};

	/* assorted small patches */
	aethos.functions.patches = function () {
		/* patch for nav to allow back button to close Destinations dd correctly */
		/* Based on https://www.sygnal.com/lessons/close-dropdown-menu-on-anchor-link-click */
		$(".nav-dests_back").click(function () {
			aethos.log("dest back btn click");
			$(this).closest(".nav-link_dd-content").removeClass("w--open");
			$(this).closest(".nav-link_dd .w-dropdown-toggle").removeClass("w--open");
		});
		/*
				// add placeholders to date fields
				const dateFields = document.querySelectorAll(".proposal-form_field.is-date-placeholder");
		
				dateFields.forEach((dateField) => {
					// Initialize placeholder
					const placeholder = dateField.dataset.placeholder;
					if (!dateField.value) {
						dateField.type = "text";
						dateField.placeholder = placeholder;
					}
		
					// Handle focus: Show the date picker
					dateField.addEventListener("focus", () => {
						if (dateField.type !== "date") {
							dateField.type = "date"; // Change type to "date"
							setTimeout(() => {
								dateField.showPicker(); // Trigger the picker after a brief delay
							}, 10); // Short timeout to ensure Safari processes the type change
						}
					});
		
					// Handle blur: Restore placeholder if no value is entered
					dateField.addEventListener("blur", () => {
						if (!dateField.value) {
							dateField.type = "text";
							dateField.placeholder = placeholder;
						}
					});
				});
				*/

		// convert any capitalised block IDs to lowercase - since we are using the Heading field of destination blocks to power section IDs
		document.querySelectorAll(".s-dest-block[id]").forEach((el) => {
			let originalId = el.id;
			let snakeCaseId = originalId
				.replace(/\s+/g, "_") // Replace spaces with underscores
				.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`) // Convert capitals to _lowercase
				.replace(/^_/, ""); // Remove leading underscore if necessary

			if (originalId !== snakeCaseId) {
				el.id = snakeCaseId;
			}
		});
	};

	/* club - memberships */
	aethos.anim.clubMemberships = function () {
		//only animate on tablet and above
		let mm = gsap.matchMedia();
		// get all sections on page
		let sections = document.querySelectorAll(".c-memberships");

		const clubNavTop = document.querySelector(".club-nav_top");

		sections.forEach((section) => {
			// get sticky image container
			const imgContainer = section.querySelector(".memberships_img-sticky");
			const header = section.querySelector(".memberships_header");
			const sectionParent = section.closest(".s-memberships");
			const paddingBottom = gsap.getProperty(sectionParent, "paddingBottom");

			// get all items
			let items = section.querySelectorAll(".memberships-item");
			items.forEach((item, index) => {
				const img = item.querySelector(".memberships-item_img-wrap");
				// move img into sticky container
				imgContainer.append(img);

				// hide all but first image
				if (index == 0) {
					img.style.display = "block";
					img.style.opacity = 1;
				} else {
					img.style.display = "none";
					img.style.opacity = 0;
				}

				mm.add(`(min-width: ${aethos.breakpoints.mbl + 1}px)`, () => {
					// change image on scroll
					gsap.to(img, {
						display: "block",
						opacity: 1,
						scrollTrigger: {
							trigger: item,
							start: "top center",
							end: "top 30%", // End animation when the section is 25% from the bottom of the viewport
							scrub: true, // Smooth animation as you scroll
							toggleActions: "play none none reverse", // Play when entering, reverse when leaving
							// markers: true,
						},
					});
				});
			});
			mm.add(`(min-width: ${aethos.breakpoints.mbl + 1}px)`, () => {
				// account for height of club nav
				const updateStart = (includeExtra = true) => {
					if (clubNavTop) {
						const clubNavHeight = clubNavTop.offsetHeight || 0; // Get the height of `.club-nav_top`
						return `top ${clubNavHeight + (includeExtra ? 32 : 0)}px`; // Add 32px if includeExtra is true
					} else {
						return `top ${includeExtra ? 32 : 0}px`;
					}
				};

				// make image wrap sticky
				ScrollTrigger.create({
					trigger: section,
					start: () => updateStart(true), // Include the extra 32px
					end: () => `${section.offsetHeight - imgContainer.offsetHeight - paddingBottom}px 0px`,
					pin: imgContainer,
					invalidateOnRefresh: true,
					pinSpacing: false,
				});

				// make header sticky
				ScrollTrigger.create({
					trigger: section,
					start: () => updateStart(false), // Only account for the nav height
					end: () => `${section.offsetHeight - imgContainer.offsetHeight}px 0px`,
					pin: header,
					invalidateOnRefresh: true,
					pinSpacing: false,
				});
			});
		});
	};

	/* FAQ */
	aethos.anim.faq = function () {
		// get all sections on page
		let sections = document.querySelectorAll(".c-faq");

		sections.forEach((section) => {
			// Initialize all FAQ content elements with height: 0 on page load
			section.querySelectorAll(".faq_content").forEach((content) => {
				content.style.height = "0px";
			});

			// FAQ toggle functionality
			section.querySelectorAll(".faq-item").forEach((faq) => {
				const toggle = faq.querySelector(".faq-item_header");
				const content = faq.querySelector(".faq_content");

				faq.addEventListener("click", function () {
					// Close other open items
					section.querySelectorAll(".faq-item").forEach((other_faq) => {
						if (other_faq !== faq && other_faq.classList.contains("is-open")) {
							other_faq.classList.remove("is-active", "is-open");
							const otherContent = other_faq.querySelector(".faq_content");
							gsap.to(otherContent, {
								height: 0,
								duration: 0.6,
								// onComplete: () => other_faq.classList.remove("is-active"),
								onComplete: () => {
									ScrollTrigger.refresh();
								},
							});
						}
					});

					// Toggle open/close functionality for clicked item
					if (faq.classList.contains("is-open")) {
						// Close content using GSAP and remove active classes
						gsap.to(content, {
							height: 0,
							duration: 0.6,
							ease: "power4.inOut",
							onComplete: () => {
								ScrollTrigger.refresh();
							},
							// onComplete: () => faq.classList.remove("is-active"),
						});
						faq.classList.remove("is-active", "is-open");
					} else {
						// Add active classes
						faq.classList.add("is-open");

						// Open content using GSAP
						const contentHeight = content.scrollHeight; // Get natural height
						gsap.fromTo(
							content,
							{ height: 0 },
							{
								height: contentHeight,
								duration: 0.6,
								ease: "power4.inOut",
								onComplete: () => {
									ScrollTrigger.refresh();
								},
							},
						);

						// gsap.fromTo(
						// 	content,
						// 	{ height: 0 },
						// 	{
						// 		height: "auto",
						// 		duration: 0.6,
						// 		ease: "power4.inOut",
						// 		onComplete: () => {
						// 			ScrollTrigger.refresh();
						// 		},
						// 	}
						// );
					}
				});
			});

			// on resize, update height of open items
			window.addEventListener("resize", () => {
				document.querySelectorAll(".faq-item.is-open .faq_content").forEach((content) => {
					content.style.height = "auto";
				});
			});
		});
	};

	/* mobile lang slider */
	aethos.anim.mblLangSlider = function () {
		const drawerWrap = document.querySelector(".lang-switcher-mob_drawer-wrap");
		const overlay = document.querySelector(".lang-switcher-mob_overlay"); // currently not using
		const closeBtn = document.querySelector(".lang-switcher-mob_close");
		const toggleButton = document.querySelector(".lang-switcher-mob_bar"); // Add your toggle button selector

		// GSAP animation timeline for opening
		const openAnimation = gsap
			.timeline({ paused: true })
			.set([drawerWrap], { display: "block" }) // Ensure elements are visible
			.fromTo(
				drawerWrap,
				{ height: 0, opacity: 0 },
				{ height: "10rem", opacity: 1, duration: 0.4, ease: "quart.inOut" },
			)
			.fromTo(
				closeBtn,
				{ opacity: 0 },
				{ opacity: 1, duration: 0.4, ease: "quart.inOut" },
				"<", // Align with previous animation
			);

		// Event listeners
		toggleButton.addEventListener("click", () => {
			if (toggleButton.classList.contains("is-open")) {
				toggleButton.classList.remove("is-open");
				aethos.log("reverse");
				openAnimation.reverse();
			} else {
				toggleButton.classList.add("is-open");

				aethos.log("play");

				openAnimation.play();
			}
		});
	};

	/* when a proposal form is submitted, we want to preserve the height of the section to avoid it becoming very short. */
	/* CSS will override WF's default display: none so form height doesn't change */
	aethos.functions.formSubmissionStyling = function () {
		const proposalForms = document.querySelectorAll(".proposal-form");
		const forms = document.querySelectorAll("form");

		// fade in success message on footer forms
		gsap.set(".footer-form_success-content", { opacity: 0 });

		forms.forEach((form) => {
			form.addEventListener("submit", () => {
				// Add the '.is-submitted' class to the form
				form.classList.add("is-submitted");

				if (form.classList.contains("footer-form")) {
					setTimeout(() => {
						gsap.set(".footer-form_success-content", { opacity: "1" });
					}, 1500); // large delay before fading in content to let WF forms do their thing
				}
			});
		});

		// for proposal forms, on resize, remove this class to allow flexible heights
		window.addEventListener("resize", () => {
			proposalForms.forEach((form) => {
				form.classList.remove("is-submitted");
			});
		});
	};

	/* benefits */
	aethos.anim.benefits = function () {
		// Set height: 0 on page load
		gsap.set(".mem-benefits_list-wrap", { height: 0 });

		// Toggle functionality
		const items = document.querySelectorAll(".mem-benefits");

		items.forEach((item) => {
			const content = item.querySelector(".mem-benefits_list-wrap");

			// Prevent rapid clicks from causing animation glitches
			let isAnimating = false;

			item.addEventListener("click", function () {
				if (isAnimating) return; // Ignore if already animating
				isAnimating = true;

				if (item.classList.contains("is-open")) {
					// Close content using GSAP and remove active classes
					gsap.to(content, {
						height: 0,
						duration: 0.6,
						ease: "power4.inOut",
						onComplete: () => {
							isAnimating = false;
						},
					});
					item.classList.remove("is-open");
					item.setAttribute("aria-expanded", "false");
				} else {
					// Add active classes
					item.classList.add("is-open");
					item.setAttribute("aria-expanded", "true");

					// Calculate natural height and animate
					const contentHeight = content.scrollHeight; // Get natural height
					gsap.fromTo(
						content,
						{ height: 0 },
						{
							height: contentHeight,
							duration: 0.6,
							ease: "power4.inOut",
							onComplete: () => {
								isAnimating = false;
								content.style.height = "auto"; // Reset height to auto after animation
							},
						},
					);
				}
			});
		});

		// Handle window resize to recalculate heights
		window.addEventListener("resize", () => {
			items.forEach((item) => {
				const content = item.querySelector(".mem-benefits_list-wrap");
				if (item.classList.contains("is-open")) {
					content.style.height = `auto`;
				}
			});
		});
	};

	/* calculator */
	aethos.functions.calc = function () {
		const form = document.querySelector(".calc");
		if (!form) {
			return;
		}
		const result = document.querySelector(".calc-result");
		const backButton = document.querySelector(".calc-result_back");
		const clubSelect = document.querySelector('select[name="Club"]');
		const otherClubsRadio = document.querySelectorAll('input[name="other-clubs"]');
		const partnerClubsRadioFieldset = document.querySelector(".calc_partner-clubs");
		const partnerClubsRadio = document.querySelectorAll('input[name="partner-clubs"]');
		const submitButton = document.querySelector(".calc_submit .button");
		const calcDataElements = document.querySelectorAll(".calc-data");
		const benefitsContainer = document.querySelector(".calc-result_benefits");

		let selectedClub = null;
		let selectedPlan = null;
		let price = null;
		let fee = null;
		let bodyText = null;

		// Function to enable/disable the button
		function buttonEnabled() {
			const clubSelected = !!selectedClub;
			const otherClubsSelected = Array.from(otherClubsRadio).some((radio) => radio.checked);
			const otherClubsYes = Array.from(otherClubsRadio).find(
				(radio) => radio.value === "yes" && radio.checked,
			);
			const partnerClubsSelected = Array.from(partnerClubsRadio).some((radio) => radio.checked);

			if (clubSelected && otherClubsSelected && (otherClubsYes || partnerClubsSelected)) {
				submitButton.removeAttribute("disabled");
			} else {
				submitButton.setAttribute("disabled", true);
			}
		}

		// Function to get calc data based on the selected club
		const getCalcData = (club) => {
			return Array.from(calcDataElements).find(
				(el) => el.getAttribute("aethos-calc-name") === club,
			);
		};

		// Function to reset visibility and values
		const resetForm = () => {
			partnerClubsRadioFieldset.style.display = "none";
			buttonEnabled();
		};

		// Function to populate benefits
		const loadBenefits = async () => {
			// Remove any existing benefits
			benefitsContainer.innerHTML = "";

			try {
				const response = await fetch(`/memberships/${selectedPlan.toLowerCase()}`);
				if (!response.ok) throw new Error("Failed to load benefits");

				const pageHtml = await response.text();
				const parser = new DOMParser();
				const doc = parser.parseFromString(pageHtml, "text/html");
				const benefits = doc.querySelectorAll(".calc-result_benefit");

				if (benefits.length) {
					benefits.forEach((benefit) => {
						benefitsContainer.appendChild(benefit.cloneNode(true));
					});
				} else {
					benefitsContainer.textContent = "";
				}
			} catch (error) {
				console.error("Error loading benefits:", error);
				benefitsContainer.textContent = "";
			}
		};

		// Function to display the result
		const showResult = async () => {
			const resultTitle = result.querySelector('[aethos-calc-result="title"]');
			const resultBody = result.querySelector('[aethos-calc-result="body"]');
			const resultPrice = result.querySelector('[aethos-calc-result="price"]');
			const resultFee = result.querySelector('[aethos-calc-result="fee"]');

			resultTitle.textContent = `Aethos ${selectedPlan} ${selectedClub}`;
			resultBody.textContent = bodyText;
			resultPrice.textContent = price;
			resultFee.textContent = fee;

			await loadBenefits();
			/* if no price, hide footer */
			if (!price) {
				document.querySelector(".calc-result_footer").style.display = "none";
			}

			form.style.display = "none";
			result.style.display = "flex";
		};

		// Event listener for club selection
		clubSelect.addEventListener("change", (e) => {
			selectedClub = e.target.value;
			buttonEnabled();
		});

		// Event listener for other clubs radio
		otherClubsRadio.forEach((radio) => {
			radio.addEventListener("change", (e) => {
				if (e.target.value === "yes") {
					partnerClubsRadioFieldset.style.display = "none";
					selectedPlan = "Pioneer";
				} else {
					gsap.fromTo(
						partnerClubsRadioFieldset,
						{
							display: "none",
							opacity: 0,
						},
						{
							display: "block",
							opacity: 1,
						},
					);
					// partnerClubsRadioFieldset.style.display = "block";
				}
				buttonEnabled();
			});
		});

		// Event listener for partner clubs radio
		partnerClubsRadio.forEach((radio) => {
			radio.addEventListener("change", (e) => {
				selectedPlan = e.target.value === "yes" ? "Adventurer" : "Explorer";
				buttonEnabled();
			});
		});

		// Event listener for form submission
		submitButton.addEventListener("click", async (e) => {
			e.preventDefault();

			if (!selectedClub || !selectedPlan) {
				alert("Please complete all required fields.");
				return;
			}

			const calcData = getCalcData(selectedClub);
			if (!calcData) {
				alert("Data for the selected club is unavailable.");
				return;
			}

			price = calcData.getAttribute(`aethos-calc-${selectedPlan.toLowerCase()}-price`);
			fee = calcData.getAttribute(`aethos-calc-${selectedPlan.toLowerCase()}-fee`);
			bodyText = calcData.getAttribute(`aethos-calc-${selectedPlan.toLowerCase()}-body`);

			await showResult();
		});

		// Event listener for back button
		backButton.addEventListener("click", () => {
			result.style.display = "none";
			form.style.display = "block";
			resetForm();
		});

		// Initial reset
		resetForm();
	};

	/* underline effect on hover for club nav */
	/* simplified version of the destination nav hover code */
	aethos.anim.addClubNavHover = function () {
		const menus = document.querySelectorAll(".club-nav");
		const underlineWidthProp = "--club-nav-underline-width";
		const underlineOffsetProp = "--club-nav-underline-offset-x";
		const listClass = ".club-nav_list";

		menus.forEach((menu) => {
			// Find the active link and set the underline position initially
			const links = Array.from(menu.querySelectorAll(".club-nav_item a"));
			const currentPath = window.location.pathname;
			let activeLink = getActiveLink(links, currentPath);

			if (activeLink) {
				activeLink.classList.add("active");
			}

			// Set underline for the active link
			if (activeLink) {
				menuUnderline(
					menu,
					activeLink,
					underlineWidthProp,
					underlineOffsetProp,
					listClass,
					false, // no transition for active link initially
				);
			} else {
				// set offset to a reasonable starting pos
				menu.style.setProperty(underlineOffsetProp, `${window.innerWidth * 0.5}px`);
			}

			menu.addEventListener("mouseover", (event) => {
				if (event.target.classList.contains("club-nav_link-text")) {
					// trigger hover on this item
					menuUnderline(menu, event.target, underlineWidthProp, underlineOffsetProp);
				}
			});

			menu.addEventListener("mouseleave", () => {
				if (activeLink) {
					menuUnderline(menu, activeLink, underlineWidthProp, underlineOffsetProp);
				} else {
					menu.style.setProperty(underlineWidthProp, "0");
				}
			});

			// on window resize, update the underline position
			window.addEventListener("resize", () => {
				if (activeLink) {
					menuUnderline(
						menu,
						activeLink,
						underlineWidthProp,
						underlineOffsetProp,
						listClass,
						false,
					);
				}
			});
		});
	};

	aethos.anim.wellTabsUnderline = function () {
		const tabMenu = document.querySelector(".well-tabs_menu");
		if (!tabMenu) return;

		const tabs = tabMenu.querySelectorAll(".well-tabs_link");
		const dropdownToggleLabel = document.querySelector(".well-tabs_dd-toggle .label-heading");

		function updateUnderline() {
			const activeTab = tabMenu.querySelector(".well-tabs_link.is-active");
			if (!activeTab) return;

			const menuRect = tabMenu.getBoundingClientRect();
			const activeTabRect = activeTab.getBoundingClientRect();
			const offsetX = activeTabRect.left - menuRect.left;

			tabMenu.style.setProperty("--tabs-underline-width", `${activeTabRect.width}px`);
			tabMenu.style.setProperty("--tabs-underline-offset-x", `${offsetX}px`);
		}

		function updateDropdownLabel(tab) {
			const tabLabel = tab.querySelector(".label-heading")?.textContent;
			if (dropdownToggleLabel && tabLabel) {
				dropdownToggleLabel.textContent = tabLabel;
			}
		}

		function setActiveTab(tab) {
			tabs.forEach((t) => t.classList.remove("is-active"));
			tab.classList.add("is-active");
		}

		tabs.forEach((tab) => {
			tab.addEventListener("click", (event) => {
				event.preventDefault();
				const clickedTab = event.target.closest(".well-tabs_link");
				if (!clickedTab) return;

				setActiveTab(clickedTab);
				updateUnderline();
				updateDropdownLabel(clickedTab);
			});
		});

		const initialTab = tabMenu.querySelector(".well-tabs_link.is-active") || tabs[0];
		if (initialTab) {
			setActiveTab(initialTab);
			updateUnderline();
			updateDropdownLabel(initialTab);
		}

		let resizeTimeout;
		window.addEventListener("resize", () => {
			clearTimeout(resizeTimeout);
			resizeTimeout = setTimeout(updateUnderline, 100);
		});
	};

	// Debounce utility function
	function debounce(func, wait) {
		let timeout;
		return function (...args) {
			clearTimeout(timeout);
			timeout = setTimeout(() => func.apply(this, args), wait);
		};
	}
	// Function to observe changes in the .nav_bg element
	aethos.functions.observeNavGridChanges = function () {
		if (!window.matchMedia("(max-width: 767px)").matches) return;

		const navGrid = document.querySelector(".nav_bg");

		if (!navGrid) {
			console.error(".nav_bg element not found");
			return;
		}

		// Create a MutationObserver instance with a debounced callback
		const observer = new MutationObserver(
			debounce(() => {
				requestAnimationFrame(() => {
					aethos.log("Refreshing ScrollTrigger");
					ScrollTrigger.refresh();
				});
			}, 500), // Adjust the debounce delay as necessary
		);

		// Function to enable or disable the observer based on viewport size
		const handleViewportChange = (e) => {
			if (e.matches) {
				// Mobile view (<= 767px)
				observer.observe(navGrid, {
					attributes: true,
					attributeFilter: ["style"],
				});
				aethos.log("MutationObserver enabled for .nav_bg on mobile.");
			} else {
				// Disable observer on larger screens
				observer.disconnect();
				aethos.log("MutationObserver disconnected on desktop.");
			}
		};

		// Set up matchMedia for viewport changes
		const mediaQuery = window.matchMedia("(max-width: 767px)");
		mediaQuery.addEventListener("change", handleViewportChange);

		// Initialize observer on load if already in mobile view
		handleViewportChange(mediaQuery);
	};

	aethos.functions.updateDestinationSocials = function () {
		var social_menu = document.querySelector(".footer_menu.is-socials");

		// check menu exists
		if (!social_menu) {
			return;
		}

		// check dest has socials
		if (!aethos.settings.destinationFacebook && !aethos.settings.destinationInstagram) {
			return;
		}

		// remove existing items
		var existingItems = social_menu.querySelectorAll(".footer_link");
		var existingParent;
		existingItems.forEach((item) => {
			existingParent = item.parentElement; // get parent, so we know where to put new items
			item.remove();
		});

		// add new items
		function createSocialLink(href, text) {
			var link = document.createElement("a");
			link.classList.add("footer_link");
			link.href = href;
			link.textContent = text;
			link.target = "_blank";
			link.rel = "noopener";
			return link;
		}

		if (aethos.settings.destinationFacebook) {
			var fbLink = createSocialLink(aethos.settings.destinationFacebook, "Facebook");
			existingParent.appendChild(fbLink);
		}

		if (aethos.settings.destinationInstagram) {
			var igLink = createSocialLink(aethos.settings.destinationInstagram, "Instagram");
			existingParent.appendChild(igLink);
		}
	};

	function getActiveLink(links, currentPath) {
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

	function menuUnderline(
		menu,
		target,
		underlineWidthProp,
		underlineOffsetProp,
		listClass = "", // class of the list element, needed to disable transitioning
		withTransition = true, // if false, we don't transition
	) {
		const menuRect = menu.getBoundingClientRect();
		const targetRect = target.getBoundingClientRect();
		// Calculate the offset relative to the menu
		const offsetX = targetRect.left - menuRect.left;

		// if we are NOT transitioning, disable transition
		// https://medium.com/building-blocks/how-to-skip-css-transitions-with-jquery-e0155d06e82e
		if (!withTransition) {
			const list = menu.querySelector(listClass);
			if (list) {
				list.classList.add("no-transition");
				update();
				list.offsetHeight; // trigger reflow
				list.classList.remove("no-transition");
			} else {
				console.warn("listClass element not found in", menu);
			}
		} else {
			update();
		}

		function update() {
			// Set underline width and position properties
			menu.style.setProperty(underlineWidthProp, `${target.offsetWidth}px`);
			menu.style.setProperty(underlineOffsetProp, `${offsetX}px`);
		}
	}

	aethos.functions.adjustDestinationGridHeight = function () {
		function adjustHeight() {
			const grid = document.querySelector(".c-destinations-grid");
			if (!grid) return; // Exit if element is not found
			aethos.log("Adjusting grid height");
			// Check if the grid content overflows
			if (grid.scrollHeight > grid.clientHeight) {
				grid.style.minHeight = `${grid.scrollHeight}px`; // Set minHeight dynamically
			}
		}

		adjustHeight();

		window.addEventListener("resize", adjustHeight);
	};

	aethos.functions.hc = function () {
		const hcLog = (...args) => {
			try {
				console.log("[HC]", ...args);
			} catch {
				// ignore
			}
		};

		hcLog("init hc() intent handlers");

		// Delegate so it works for buttons added later (CMS, dynamic content, etc)
		const SELECTOR = ".button.reservenow";

		// Named fragments work on clicks and arrivals. Native query and earlier
		// fragment spellings remain supported for existing authored links.
		function getBookingLink(href, { nativeArrival = false } = {}) {
			const value = (href || "").trim();
			if (!value) return null;
			try {
				const url = new URL(value, window.location.href);
				if (url.protocol !== "http:" && url.protocol !== "https:") return null;
				const marker = !nativeArrival && url.hash.match(/^#reservenow(?:\?(.*))?$/);
				const fragment = !nativeArrival && url.hash.match(/^#\/?\?(.*)$/);
				// Ordinary anchors must not inherit booking state from the page URL.
				if (value.startsWith("#") && !marker && !fragment) return null;
				// Explicit fragment options outrank any remembered state before #.
				const params = marker ? new URLSearchParams(marker[1] || "") : fragment ? new URLSearchParams(fragment[1]) : url.searchParams;
				if (!marker && (params.get("p") !== "base" || params.get("c") !== "search" || params.get("fo") !== "true")) return null;
				const rateId = params.get("pr");
				const propertyId = params.get("propertyId");
				const promoCode = params.has("promoCode") ? params.get("promoCode") : params.get("pc");
				const options = {};
				if (rateId !== null) options.promotionalRateId = rateId;
				if (propertyId !== null) options.propertyId = propertyId;
				if (promoCode !== null) options.promoCode = promoCode;
				// Native arrivals keep their original recognition rules; HC owns
				// interpreting those URLs. Validate optional API fields on clicks.
				const valid = (rateId === null || /^\d+$/.test(rateId)) &&
					(nativeArrival || ((propertyId === null || propertyId.trim().length > 0) &&
						(promoCode === null || promoCode.trim().length > 0)));
				return { url, rateId, options, valid, marker: Boolean(marker) };
			} catch {
				return null;
			}
		}

		function getBookingTrigger(target) {
			const button = target?.closest?.(SELECTOR);
			// Webflow may put the class on a wrapper and href on its nested anchor.
			const link = target?.closest?.("a[href]") || button?.querySelector("a[href]");
			let href = link?.getAttribute("href") ?? button?.getAttribute("href");
			// Catch shortcuts inserted after the initial pass (CMS/popups/etc).
			const shortLink = aethos.helpers.getHotelChampShortLink(href);
			if (shortLink) {
				href = shortLink;
				(link || button).setAttribute("href", href);
			}
			if (link && (link.hasAttribute("download") || (link.target && link.target !== "_self"))) return null;
			const booking = getBookingLink(href);
			if (booking) {
				const samePage = booking.url.origin === window.location.origin &&
					booking.url.pathname.replace(/\/+$/, "") === window.location.pathname.replace(/\/+$/, "");
				// Explicit URLs outrank reservenow: another page/hotel must navigate,
				// and an invalid explicit rate must not fall back to generic booking.
				if (!booking.valid || !samePage) return null;
			}
			if (!booking && !button) return null;
			return { element: button || link, href, booking };
		}

		function clearNativeOpeningState() {
			const url = new URL(window.location.href);
			const before = url.search;
			// Only remove HC opening intent; keep campaign/destination context.
			url.searchParams.delete("pr");
			url.searchParams.delete("fo");
			if (url.searchParams.get("p") === "base") {
				url.searchParams.delete("p");
				url.searchParams.delete("c");
			}
			if (url.search !== before) {
				window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
			}
		}

		let markerArrivalVersion = 0;
		async function openBooking(booking, { reason = "click", suppressLoading = true, isCurrent } = {}) {
			if (booking?.marker) clearNativeOpeningState();
			if (suppressLoading && typeof aethos?.functions?.showHC === "function") {
				aethos.functions.showHC(false);
			}
			hcLog("open: ensureHotelChampLoaded() start", { reason });
			const ok = await aethos.helpers.ensureHotelChampLoaded();
			// A navigation or explicit click may supersede an automatic arrival
			// while the shared script is loading. HC removing the hash does not.
			if (isCurrent && !isCurrent()) return false;
			if (ok && window.__HC__?.ibe?.search) {
				const options = booking?.options;
				hcLog("opening HC", { reason, rateId: options?.promotionalRateId || null, propertyId: options?.propertyId || null });
				if (options && Object.keys(options).length) window.__HC__.ibe.search(options);
				else window.__HC__.ibe.search();
				// Automatic opens leave an existing intro visibility guard alone.
				if (suppressLoading && typeof aethos?.functions?.showHC === "function") aethos.functions.showHC(true);
				return true;
			}
			hcLog("open: HC not ready; not opening", { reason, ok, hasSearch: Boolean(window.__HC__?.ibe?.search) });
			return false;
		}

		function openMarkerFromLocation(href) {
			const version = ++markerArrivalVersion;
			const booking = getBookingLink(href);
			if (!booking?.marker) return false;
			if (!booking.valid) {
				// An invalid explicit marker must not fall back to a stale offer.
				clearNativeOpeningState();
				return true;
			}
			void openBooking(booking, {
				reason: "fragment-arrival", suppressLoading: false,
				isCurrent: () => version === markerArrivalVersion,
			})
				.catch((err) => hcLog("fragment arrival: failed to open", err));
			return true;
		}

		// Prewarm stages:
		// - fetch: download module bytes (modulepreload)
		// - execute: execute/init HC module (ensureHotelChampLoaded)
		let prewarmStage = 0; // 0=none, 1=fetch started, 2=execute started
		function prewarmFetch() {
			if (prewarmStage >= 1) return;
			prewarmStage = 1;
			hcLog("prewarm(fetch): preloadHotelChamp() start");
			try {
				aethos.helpers.preloadHotelChamp();
			} catch (err) {
				hcLog("prewarm(fetch): preloadHotelChamp() failed", err);
			}
		}
		function prewarmExecute(reason = "") {
			if (prewarmStage >= 2) return;
			prewarmStage = 2;
			hcLog("prewarm(execute): ensureHotelChampLoaded() start", { reason });
			Promise.resolve()
				.then(() => aethos.helpers.ensureHotelChampLoaded())
				.catch((err) => hcLog("prewarm(execute): ensureHotelChampLoaded() failed", err));
		}
		function shouldExecuteOnIntent(pointerType) {
			// Desktop intent: execute on hover for mouse/pen (keeps lazy semantics, removes HC loading UI)
			if (pointerType === "mouse" || pointerType === "pen") return true;
			// Fallback: if browser reports hover + fine pointer, treat as desktop.
			try {
				return window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
			} catch {
				return false;
			}
		}

		// Hover intent (bubbles; unlike pointerenter)
		document.addEventListener(
			"pointerover",
			(e) => {
				if (!getBookingTrigger(e.target)) return;
				if (shouldExecuteOnIntent(e.pointerType)) prewarmExecute("pointerover");
				else prewarmFetch();
			},
			{ capture: true },
		);

		// Pointer down intent (gives an extra head start before click)
		document.addEventListener(
			"pointerdown",
			(e) => {
				if (!getBookingTrigger(e.target)) return;
				if (shouldExecuteOnIntent(e.pointerType)) prewarmExecute("pointerdown");
				else prewarmFetch();
			},
			{ capture: true },
		);

		// Touch intent (bubbles)
		document.addEventListener(
			"touchstart",
			(e) => {
				if (!getBookingTrigger(e.target)) return;
				// On touch devices we keep this as fetch-only;
				// mobile gets execute-on-first-interaction anywhere (below).
				prewarmFetch();
			},
			{ passive: true, capture: true },
		);

		const mbm = (() => {
			const optIn = new URLSearchParams(location.search).getAll("mbm-demo");
			if (optIn.length !== 1 || optIn[0] !== "1") return null;
			var BookingModal = (() => {
			  var __defProp = Object.defineProperty;
			  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
			  var __getOwnPropNames = Object.getOwnPropertyNames;
			  var __hasOwnProp = Object.prototype.hasOwnProperty;
			  var __export = (target, all) => {
			    for (var name in all)
			      __defProp(target, name, { get: all[name], enumerable: true });
			  };
			  var __copyProps = (to, from, except, desc) => {
			    if (from && typeof from === "object" || typeof from === "function") {
			      for (let key of __getOwnPropNames(from))
			        if (!__hasOwnProp.call(to, key) && key !== except)
			          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
			    }
			    return to;
			  };
			  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
			
			  // booking-modal.mjs
			  var booking_modal_exports = {};
			  __export(booking_modal_exports, {
			    mount: () => mount
			  });
			
			  // ../phase-3-interface/calendar.js
			  var dayLabel = new Intl.DateTimeFormat("en-GB", { dateStyle: "full" });
			  var dateLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
			  var monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
			  var pad = (value) => String(value).padStart(2, "0");
			  var dateKey = (day) => `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
			  var addDays = (day, amount) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + amount);
			  var monthStart = (day) => new Date(day.getFullYear(), day.getMonth(), 1);
			  var weekday = (day) => (day.getDay() + 6) % 7;
			  function moveMonth(day, amount) {
			    const target = new Date(day.getFullYear(), day.getMonth() + amount, 1);
			    const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
			    target.setDate(Math.min(day.getDate(), last));
			    return target;
			  }
			  function bindCalendar(host, template, { getValue, getMinimum, onChange }) {
			    const calendar = host.querySelector(".mbm-calendar");
			    calendar.append(template.content.cloneNode(true));
			    const grid = calendar.querySelector(".mbm-days");
			    const heading = calendar.querySelector(".mbm-month");
			    const previous = calendar.querySelector('[data-month-step="-1"]');
			    const clear = calendar.querySelector(".mbm-clear");
			    const triggers = Array.from(host.querySelectorAll(".mbm-date"));
			    let trigger;
			    let cursor;
			    function close({ restore = false } = {}) {
			      if (!trigger)
			        return false;
			      const opener = trigger;
			      trigger = null;
			      opener.setAttribute("aria-expanded", "false");
			      calendar.hidden = true;
			      if (restore)
			        opener.focus();
			      return true;
			    }
			    function focusDay() {
			      grid.querySelector('[tabindex="0"]')?.focus();
			    }
			    function render() {
			      const month = monthStart(cursor);
			      const min = getMinimum(trigger.name);
			      const value = getValue(trigger.name);
			      const currentMonth = monthLabel.format(month);
			      if (heading.textContent !== currentMonth)
			        heading.textContent = currentMonth;
			      previous.disabled = month <= monthStart(min);
			      clear.hidden = !value;
			      const cells = document.createDocumentFragment();
			      for (let index = 0; index < weekday(month); index++) {
			        cells.append(document.createElement("span"));
			      }
			      for (let day = month; day.getMonth() === month.getMonth(); day = addDays(day, 1)) {
			        const cell = document.createElement("button");
			        cell.type = "button";
			        cell.dataset.date = dateKey(day);
			        cell.textContent = String(day.getDate());
			        cell.setAttribute("aria-label", dayLabel.format(day));
			        cell.setAttribute("aria-pressed", String(value ? dateKey(value) === dateKey(day) : false));
			        if (dateKey(day) === dateKey(new Date()))
			          cell.setAttribute("aria-current", "date");
			        cell.disabled = day < min;
			        cell.tabIndex = +day === +cursor ? 0 : -1;
			        cells.append(cell);
			      }
			      grid.replaceChildren(cells);
			    }
			    function goTo(day, focus) {
			      const min = getMinimum(trigger.name);
			      cursor = day < min ? min : day;
			      render();
			      if (focus)
			        focusDay();
			    }
			    for (const button of triggers) {
			      button.addEventListener("click", () => {
			        if (trigger === button) {
			          close({ restore: true });
			          return;
			        }
			        close();
			        trigger = button;
			        button.setAttribute("aria-expanded", "true");
			        const label = button.querySelector(".mbm-date-label") ?? button.firstElementChild;
			        calendar.setAttribute("aria-label", label.textContent + " calendar");
			        calendar.hidden = false;
			        goTo(getValue(button.name) ?? getMinimum(button.name), true);
			      });
			    }
			    host.addEventListener("focusout", (event) => {
			      if (event.relatedTarget && !host.contains(event.relatedTarget))
			        close();
			    });
			    calendar.addEventListener("click", (event) => {
			      const control = event.target.closest("button");
			      if (!trigger || !control || control.disabled)
			        return;
			      if (control.dataset.monthStep) {
			        goTo(moveMonth(cursor, Number(control.dataset.monthStep)), false);
			        if (control.disabled)
			          focusDay();
			        return;
			      }
			      if (control !== clear && !control.dataset.date)
			        return;
			      const day = control === clear ? null : new Date(cursor.getFullYear(), cursor.getMonth(), Number(control.textContent));
			      onChange(trigger.name, day);
			      close({ restore: true });
			    });
			    grid.addEventListener("keydown", (event) => {
			      const moves = {
			        ArrowLeft: -1,
			        ArrowRight: 1,
			        ArrowUp: -7,
			        ArrowDown: 7,
			        Home: -weekday(cursor),
			        End: 6 - weekday(cursor)
			      };
			      let target;
			      if (Object.hasOwn(moves, event.key))
			        target = addDays(cursor, moves[event.key]);
			      if (event.key === "PageUp")
			        target = moveMonth(cursor, event.shiftKey ? -12 : -1);
			      if (event.key === "PageDown")
			        target = moveMonth(cursor, event.shiftKey ? 12 : 1);
			      if (!target)
			        return;
			      event.preventDefault();
			      goTo(target, true);
			    });
			    return {
			      close,
			      sync() {
			        for (const button of triggers) {
			          const value = getValue(button.name);
			          button.querySelector(".mbm-date-value").textContent = value ? dateLabel.format(value) : button.dataset.mbmDatePlaceholder ?? "Select date";
			        }
			      }
			    };
			  }
			
			  // ../phase-3-interface/mbm.js
			  var includedModes = /* @__PURE__ */ new Set(["booking-enabled", "message-only"]);
			  var order = (row) => Number.isFinite(row.order) ? row.order : Infinity;
			  var byOrder = (a, b) => order(a) - order(b) || a.key.localeCompare(b.key, "en");
			  var textValue = (value) => typeof value === "string" ? value.trim() : "";
			  var today = () => addDays(new Date(), 0);
			  var instance = 0;
			  function prepareCatalogue({ context = {}, destinations, restaurants }) {
			    const locations = [...destinations].sort(byOrder);
			    const byDestination = new Map(locations.map((destination) => [destination.key, destination]));
			    const idCounts = /* @__PURE__ */ new Map();
			    for (const destination of locations) {
			      const id = textValue(destination.stay?.propertyId);
			      if (id)
			        idCounts.set(id, (idCounts.get(id) ?? 0) + 1);
			    }
			    const hotels = new Map(locations.filter((destination) => destination.stay?.listed === true || idCounts.get(textValue(destination.stay?.propertyId)) === 1).map((destination) => [destination.key, destination]));
			    const dining = new Map(restaurants.filter((venue) => includedModes.has(venue.mode) && byDestination.has(venue.destinationKey)).map((venue) => [venue.key, venue]));
			    const { kind, restaurantKey, destinationKey } = context;
			    const pageVenue = kind === "dining" ? dining.get(restaurantKey) : null;
			    const boundDestination = ["destination", "room", "dining"].includes(kind) ? byDestination.get(destinationKey) : null;
			    const pageDestination = boundDestination ?? (pageVenue ? byDestination.get(pageVenue.destinationKey) : null);
			    const diningPageRestaurant = pageVenue?.destinationKey === pageDestination?.key ? pageVenue?.key ?? "" : "";
			    const defaultHotel = hotels.has(pageDestination?.key) ? pageDestination.key : "";
			    const orderedDestinations = locations.filter((destination) => destination !== pageDestination);
			    if (pageDestination)
			      orderedDestinations.unshift(pageDestination);
			    return { hotels, dining, orderedDestinations, pageDestination, diningPageRestaurant, defaultHotel, defaultTab: kind === "dining" ? 1 : 0 };
			  }
			  function contactInfo(value) {
			    if (!textValue(value))
			      return null;
			    try {
			      const link = new URL(value);
			      if (link.protocol === "https:" && !link.username && !link.password)
			        return { url: link.href, label: "View contact details" };
			      if (link.protocol === "mailto:" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(link.pathname)) {
			        return { url: link.href, label: "Email" };
			      }
			      if (link.protocol === "tel:" && /^\+?\d[\d().-]+$/.test(link.pathname))
			        return { url: link.href, label: "Call" };
			    } catch {
			      return null;
			    }
			    return null;
			  }
			  function readPanel(form) {
			    return {
			      form,
			      fields: form.elements,
			      dates: form.querySelector("[data-mbm-dates]"),
			      status: form.querySelector("[data-mbm-status]"),
			      submit: form.querySelector('button[type="submit"]'),
			      contact: form.querySelector("[data-mbm-contact]"),
			      message: form.querySelector("[data-mbm-message]")
			    };
			  }
			  function scopeIds(dialog) {
			    const prefix = "mbm-" + ++instance + "-";
			    for (const element of dialog.querySelectorAll("[id], [for], [aria-labelledby], [aria-controls]")) {
			      if (element.id)
			        element.id = prefix + element.id;
			      for (const name of ["for", "aria-labelledby", "aria-controls"]) {
			        if (element.hasAttribute(name))
			          element.setAttribute(name, prefix + element.getAttribute(name));
			      }
			    }
			    dialog.setAttribute("aria-labelledby", prefix + dialog.getAttribute("aria-labelledby"));
			  }
			  function diningTimeOptions(component) {
			    const toMinutes = (value) => {
			      const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value?.trim() ?? "");
			      return time ? Number(time[1]) * 60 + Number(time[2]) : null;
			    };
			    const defaultStart = 7 * 60;
			    const defaultEnd = 23 * 60;
			    let start = toMinutes(component?.getAttribute("data-mbm-restaurant-time-start")) ?? defaultStart;
			    let end = toMinutes(component?.getAttribute("data-mbm-restaurant-time-end")) ?? defaultEnd;
			    if (start > end) {
			      start = defaultStart;
			      end = defaultEnd;
			    }
			    const step = 30;
			    return Array.from({ length: Math.floor((end - start) / step) + 1 }, (_, index) => {
			      const minutes = start + index * step;
			      const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
			      const minute = String(minutes % 60).padStart(2, "0");
			      return hour + ":" + minute;
			    });
			  }
			  function setDiningOptions(field, values, selected, prompt) {
			    let select = field;
			    if (field instanceof HTMLInputElement) {
			      select = field.ownerDocument.createElement("select");
			      const inputAttributes = ["type", "inputmode", "min", "max", "step", "value"];
			      for (const { name, value } of field.attributes) {
			        if (!inputAttributes.includes(name))
			          select.setAttribute(name, value);
			      }
			      field.replaceWith(select);
			    }
			    const options = values.map((value) => new Option(value, value, value === selected, value === selected));
			    if (prompt)
			      options.unshift(new Option(prompt, "", true, true));
			    select.replaceChildren(...options);
			  }
			  function mountBookingModal(root, { catalogue, calendarTemplate, validateDiningUrl, onSubmit }) {
			    const dialog = root?.querySelector("[data-mbm-dialog]");
			    const tablist = dialog?.querySelector('[role="tablist"]');
			    const tabs = Array.from(tablist?.querySelectorAll('[role="tab"]') ?? []);
			    const closeButton = dialog?.querySelector("[data-mbm-close]");
			    if (!dialog?.showModal || !closeButton || tabs.length !== 2 || !calendarTemplate?.content || !Array.isArray(catalogue?.destinations) || !Array.isArray(catalogue?.restaurants) || typeof validateDiningUrl !== "function" || typeof onSubmit !== "function" || !root.matches("[hidden][inert]"))
			      return null;
			    const forms = tabs.map((tab) => dialog.querySelector("#" + CSS.escape(tab.getAttribute("aria-controls"))));
			    if (forms.some((form) => !(form instanceof HTMLFormElement)))
			      return null;
			    const [stay, dining] = forms.map(readPanel);
			    const { time: timeField, guests: guestsField } = dining.fields;
			    if (!stay.fields.hotel || !dining.fields.restaurant || !dining.contact ||
			      [timeField, guestsField].some((field) => !(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) ||
			      [stay, dining].some((panel) => !panel.dates?.querySelector(".mbm-calendar") || !panel.status || !panel.submit))
			      return null;
			    const diningTimes = diningTimeOptions(root.closest("[data-mbm-shared]"));
			    const diningGuests = Array.from({ length: 20 }, (_, index) => String(index + 1));
			    setDiningOptions(timeField, diningTimes, "", "Select time");
			    setDiningOptions(guestsField, diningGuests, "2");
			    const { time, guests } = dining.fields;
			    const timingPair = time.closest(".mbm-pair");
			    const timingControls = timingPair?.contains(guests)
			      ? [timingPair]
			      : [time.closest(".mbm-field") ?? time, guests.closest(".mbm-field") ?? guests];
			    const diningBookingControls = [dining.dates, ...timingControls, dining.submit];
			    const data = prepareCatalogue(catalogue);
			    for (const destination of data.orderedDestinations) {
			      if (data.hotels.has(destination.key))
			        stay.fields.hotel.add(new Option(destination.label, destination.key));
			    }
			    const labelCounts = /* @__PURE__ */ new Map();
			    for (const venue of data.dining.values()) {
			      labelCounts.set(venue.label, (labelCounts.get(venue.label) ?? 0) + 1);
			    }
			    const approvedDining = new Set([...data.dining.values()].filter((venue) => venue.mode === "booking-enabled" && textValue(venue.sevenRoomsUrl) && validateDiningUrl(venue)).map((venue) => venue.key));
			    const mainRestaurants = new Map();
			    for (const destination of data.orderedDestinations) {
			      const venues = [...data.dining.values()].filter((venue) => venue.destinationKey === destination.key).sort(byOrder);
			      if (!venues.length)
			        continue;
			      const candidates = venues.length === 1 ? venues : venues.filter((venue) => venue.isMain);
			      if (candidates.length === 1 && approvedDining.has(candidates[0].key))
			        mainRestaurants.set(destination.key, candidates[0].key);
			      const group = document.createElement("optgroup");
			      group.label = destination.label;
			      for (const venue of venues) {
			        const location = destination.label.replace(/^Aethos /, "");
			        const label = labelCounts.get(venue.label) > 1 ? venue.label + " \xB7 " + location : venue.label;
			        group.append(new Option(label, venue.key));
			      }
			      dining.fields.restaurant.append(group);
			    }
			    const defaultRestaurant = catalogue.context?.kind === "dining"
			      ? data.diningPageRestaurant
			      : mainRestaurants.get(data.pageDestination?.key) ?? "";
			    let values = {};
			    let activeTab;
			    let opener;
			    let backdropDown = false;
			    const panels = [stay, dining];
			    function earliestCheckIn(hotel) {
			      const currentDay = today();
			      const reopeningDate = hotel?.stay.reopeningDate;
			      return reopeningDate && reopeningDate > currentDay ? reopeningDate : currentDay;
			    }
			    const calendars = panels.map((panel) => bindCalendar(panel.dates, calendarTemplate, {
			      getValue: (name) => values[name],
			      getMinimum(name) {
			        if (panel === dining)
			          return today();
			        const minimum = earliestCheckIn(data.hotels.get(stay.fields.hotel.value));
			        const { checkIn } = values;
			        return name === "checkOut" && checkIn && checkIn >= minimum ? addDays(checkIn, 1) : minimum;
			      },
			      onChange(name, value) {
			        values[name] = value;
			        if (name === "checkIn" && values.checkOut && (!value || values.checkOut <= value))
			          values.checkOut = null;
			        refresh();
			      }
			    }));
			    function staySearch() {
			      const hotel = data.hotels.get(stay.fields.hotel.value);
			      const { checkIn, checkOut } = values;
			      if (!hotel || hotel.stay.paused === true || !checkIn || !checkOut || checkIn < earliestCheckIn(hotel) || checkOut <= checkIn)
			        return null;
			      return { type: "stay", destinationKey: hotel.key, propertyId: hotel.stay.propertyId, checkIn: dateKey(checkIn), checkOut: dateKey(checkOut) };
			    }
			    function restaurantSearch() {
			      const venue = data.dining.get(dining.fields.restaurant.value);
			      const { time, guests } = dining.fields;
			      if (!approvedDining.has(venue?.key) || !values.date || values.date < today() || !time.validity.valid || !guests.validity.valid ||
			        !diningTimes.includes(time.value) || !diningGuests.includes(guests.value))
			        return null;
			      return {
			        type: "restaurant",
			        restaurantKey: venue.key,
			        destinationKey: venue.destinationKey,
			        date: dateKey(values.date),
			        time: time.value,
			        guests: Number(guests.value),
			        sevenRoomsUrl: venue.sevenRoomsUrl
			      };
			    }
			    function stayStatus(hotel, ready) {
			      const contextNotice = data.defaultHotel ? "" : data.pageDestination?.message;
			      const notice = textValue(hotel ? hotel.message : contextNotice);
			      if (hotel?.stay.issue)
			        return "Online booking is unavailable for this hotel.";
			      if (hotel?.stay.paused === true)
			        return notice || "Hotel bookings are temporarily paused.";
			      const instruction = ready ? "" : hotel ? "Select check-in and check-out dates." : "Select a hotel and your stay dates.";
			      return [notice, instruction].filter(Boolean).join(" ");
			    }
			    function diningStatus(venue, ready) {
			      if (!venue)
			        return "Select a restaurant, date, time and number of guests.";
			      const hasRichMessage = Boolean(dining.message && venue.messageFragment);
			      const textMessage = hasRichMessage ? "" : textValue(venue.message);
			      const unavailable = "Online booking is unavailable for this restaurant.";
			      if (venue.mode === "message-only")
			        return hasRichMessage ? "" : textMessage || unavailable;
			      const instruction = approvedDining.has(venue.key) ? ready ? "" : "Select a date, time and a guest count of at least one." : unavailable;
			      return [textMessage, instruction].filter(Boolean).join(" ");
			    }
			    function setStatus(panel, message) {
			      if (panel.status.textContent !== message)
			        panel.status.textContent = message;
			      panel.status.hidden = !message;
			    }
			    function showMessage(panel, fragment) {
			      if (!panel.message || panel.currentMessage === fragment)
			        return;
			      panel.currentMessage = fragment;
			      panel.message.replaceChildren(...fragment ? [fragment.cloneNode(true)] : []);
			      panel.message.hidden = !fragment;
			    }
			    function refresh() {
			      calendars.forEach((calendar) => calendar.sync());
			      const canStay = Boolean(staySearch());
			      const canDine = Boolean(restaurantSearch());
			      const hotel = data.hotels.get(stay.fields.hotel.value);
			      setStatus(stay, stayStatus(hotel, canStay));
			      showMessage(stay, (hotel ?? (!data.defaultHotel ? data.pageDestination : null))?.messageFragment);
			      const venue = data.dining.get(dining.fields.restaurant.value);
			      const messageOnly = venue?.mode === "message-only";
			      if (messageOnly)
			        calendars[1].close();
			      for (const control of diningBookingControls)
			        control.hidden = messageOnly;
			      setStatus(dining, diningStatus(venue, canDine));
			      showMessage(dining, venue?.messageFragment);
			      const contact = contactInfo(venue?.contactUrl);
			      dining.contact.hidden = !contact;
			      if (contact) {
			        dining.contact.href = contact.url;
			        if (dining.contact.textContent !== contact.label)
			          dining.contact.textContent = contact.label;
			      } else {
			        dining.contact.removeAttribute("href");
			        dining.contact.textContent = "";
			      }
			      stay.submit.disabled = !canStay;
			      dining.submit.disabled = !canDine;
			    }
			    function activate(index, { focus = false } = {}) {
			      calendars.forEach((calendar) => calendar.close());
			      activeTab = index;
			      tabs.forEach((tab, tabIndex) => {
			        const selected = tabIndex === index;
			        tab.setAttribute("aria-selected", String(selected));
			        tab.tabIndex = selected ? 0 : -1;
			        forms[tabIndex].hidden = !selected;
			      });
			      if (focus)
			        tabs[index].focus();
			    }
			    function dismiss({ handoff = false } = {}) {
			      calendars.forEach((calendar) => calendar.close());
			      const target = opener;
			      opener = null;
			      backdropDown = false;
			      dialog.toggleAttribute("data-mbm-handoff", handoff);
			      dialog.close();
			      dialog.inert = true;
			      if (target?.isConnected)
			        target.focus({ preventScroll: true });
			    }
			    tabs.forEach((tab, index) => tab.addEventListener("click", () => activate(index, { focus: true })));
			    tablist.addEventListener("keydown", (event) => {
			      const next = { ArrowLeft: 1 - activeTab, ArrowRight: 1 - activeTab, Home: 0, End: 1 };
			      if (!Object.hasOwn(next, event.key))
			        return;
			      event.preventDefault();
			      event.stopPropagation();
			      activate(next[event.key], { focus: true });
			    });
			    dialog.addEventListener("keydown", (event) => {
			      if (event.key === "Escape" && !event.defaultPrevented) {
			        event.preventDefault();
			        event.stopPropagation();
			        if (!calendars[activeTab].close({ restore: true }))
			          dismiss();
			      }
			      if (event.key !== "Tab")
			        return;
			      const focusable = [...dialog.querySelectorAll("button, select, input, a[href]")].filter((element) => element.tabIndex >= 0 && !element.matches(":disabled") && !element.closest("[hidden]"));
			      const first = focusable.at(0);
			      const last = focusable.at(-1);
			      if (event.shiftKey && document.activeElement === first) {
			        event.preventDefault();
			        last?.focus();
			      } else if (!event.shiftKey && document.activeElement === last) {
			        event.preventDefault();
			        first?.focus();
			      }
			    });
			    dialog.addEventListener("cancel", (event) => {
			      event.preventDefault();
			      if (!calendars[activeTab].close({ restore: true }))
			        dismiss();
			    });
			    closeButton.addEventListener("click", dismiss);
			    function onBackdrop(event) {
			      if (event.target !== dialog)
			        return false;
			      const bounds = dialog.getBoundingClientRect();
			      return event.clientX < bounds.left || event.clientX >= bounds.right || event.clientY < bounds.top || event.clientY >= bounds.bottom;
			    }
			    dialog.addEventListener("pointerdown", (event) => {
			      backdropDown = onBackdrop(event);
			    });
			    dialog.addEventListener("click", (event) => {
			      if (backdropDown && onBackdrop(event))
			        dismiss();
			      backdropDown = false;
			      if (dialog.open && !event.target.closest("[data-mbm-dates]"))
			        calendars[activeTab].close();
			    });
			    stay.fields.hotel.addEventListener("change", () => {
			      dining.fields.restaurant.value = mainRestaurants.get(stay.fields.hotel.value) ?? "";
			      const minimum = earliestCheckIn(data.hotels.get(stay.fields.hotel.value));
			      if (values.checkIn && values.checkIn < minimum) {
			        values.checkIn = null;
			        values.checkOut = null;
			      }
			      if (values.checkOut && values.checkOut < minimum)
			        values.checkOut = null;
			    });
			    panels.forEach((panel, index) => {
			      panel.form.addEventListener("input", refresh);
			      panel.form.addEventListener("change", refresh);
			      panel.form.addEventListener("submit", (event) => {
			        event.preventDefault();
			        if (!dialog.open || activeTab !== index)
			          return;
			        const payload = index === 0 ? staySearch() : restaurantSearch();
			        refresh();
			        if (!payload)
			          return;
			        dismiss({ handoff: true });
			        onSubmit(payload);
			      });
			    });
			    scopeIds(dialog);
			    root.hidden = false;
			    root.inert = false;
			    return {
			      open(trigger) {
			        if (dialog.open || document.querySelector("dialog:modal"))
			          return false;
			        forms.forEach((form) => form.reset());
			        values = {};
			        stay.fields.hotel.value = data.defaultHotel;
			        dining.fields.restaurant.value = defaultRestaurant;
			        activate(data.defaultTab);
			        refresh();
			        opener = trigger;
			        dialog.inert = false;
			        dialog.removeAttribute("data-mbm-handoff");
			        dialog.showModal();
			        dialog.scrollTop = 0;
			        tabs[activeTab].focus();
			        return true;
			      }
			    };
			  }
			
			  // ../phase-4-handoffs/booking-date.mjs
			  function isBookingDate(value) {
			    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000"))
			      return false;
			    const date = new Date(value + "T12:00:00Z");
			    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
			  }
			
			  // ../phase-4-handoffs/sevenrooms.mjs
			  var origin = "https://www.sevenrooms.com";
			  var modern = /^\/explore\/([a-z0-9_-]+)\/reservations\/create\/search\/?$/;
			  var legacy = /^\/reservations\/([a-z0-9_-]+)(?:\/[a-zA-Z0-9_-]+)?\/?$/;
			  var searchKeys = /* @__PURE__ */ new Set([
			    "date",
			    "start_time",
			    "party_size",
			    "default_date",
			    "default_time",
			    "default_party_size",
			    "defaultDate",
			    "defaultTime",
			    "defaultPartySize"
			  ]);
			  function approvedRoute(key, destinationKey, href, approved) {
			    const record = approved.get(key);
			    if (!record || record.destinationKey !== destinationKey || href !== record.href || typeof href !== "string" || !href.startsWith(origin + "/") || /[\x00-\x20\x7f\\]/.test(href))
			      return null;
			    const path = href.slice(origin.length).split(/[?#]/, 1)[0];
			    const current = path.match(modern);
			    const previous = path.match(legacy);
			    const matched = current ?? previous;
			    if (!matched || matched[1] !== record.venue)
			      return null;
			    return { url: new URL(href), names: current ? ["date", "start_time", "party_size"] : ["default_date", "default_time", "default_party_size"] };
			  }
			  function validateSevenRoomsUrl(record, approved) {
			    return Boolean(approvedRoute(record.key, record.destinationKey, record.sevenRoomsUrl, approved));
			  }
			  function createSevenRoomsUrl(payload, approved) {
			    const { restaurantKey, destinationKey, sevenRoomsUrl, date, time, guests } = payload;
			    const route = approvedRoute(restaurantKey, destinationKey, sevenRoomsUrl, approved);
			    if (!route || !isBookingDate(date) || typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !Number.isSafeInteger(guests) || guests < 1)
			      return null;
			    const existing = route.url.search.slice(1).split("&").filter((pair) => {
			      const key = new URLSearchParams(pair).keys().next().value;
			      return pair && !searchKeys.has(key);
			    });
			    const values = [date, time, String(guests)];
			    const search = new URLSearchParams(route.names.map((name, index) => [name, values[index]]));
			    route.url.search = [...existing, search.toString()].join("&");
			    return route.url.href;
			  }
			
			  // ../phase-4-handoffs/hotelchamp.mjs
			  function localCalendarDate(value) {
			    if (!isBookingDate(value))
			      return null;
			    const [year, month, day] = value.split("-").map(Number);
			    const local = new Date(2e3, 0, 1, 12);
			    local.setFullYear(year, month - 1, day);
			    return local.getFullYear() === year && local.getMonth() === month - 1 && local.getDate() === day ? local : null;
			  }
			  function hotelchampOptions(payload, properties) {
			    const { destinationKey, propertyId, checkIn, checkOut } = payload;
			    if (typeof propertyId !== "string" || !propertyId.trim() || properties.get(destinationKey) !== propertyId)
			      return null;
			    const checkin = localCalendarDate(checkIn);
			    const checkout = localCalendarDate(checkOut);
			    return checkin && checkout && checkOut > checkIn ? { propertyId, checkin, checkout } : null;
			  }
			  async function searchHotelchamp(options, adapter, { signal, retry }) {
			    signal.throwIfAborted();
			    const ready = await adapter.ensureLoaded({ retry });
			    signal.throwIfAborted();
			    const ibe = ready && adapter.getIbe();
			    if (typeof ibe?.search !== "function")
			      throw new Error("Hotelchamp search is unavailable");
			    ibe.search(options);
			  }
			  var stateSelector = "#hc-ibe-root[data-hc-ibe-widget-state]";
			  var released = /* @__PURE__ */ new Set(["inactive", "hidden", "closed", "minimised", "finished"]);
			  function hotelchampOverlay(doc = document) {
			    const state = () => doc.querySelector(stateSelector)?.getAttribute("data-hc-ibe-widget-state");
			    return {
			      isOpen: () => state() === "visible",
			      focusOverlay() {
			        const host = doc.querySelector(stateSelector);
			        if (!host || host.contains(doc.activeElement))
			          return;
			        const controls = (host.shadowRoot ?? host).querySelectorAll("button:enabled, iframe, [tabindex='0']");
			        [...controls].find((control) => control.getClientRects().length)?.focus({ preventScroll: true });
			      },
			      watch(report) {
			        let previous;
			        const update = () => {
			          const current = state();
			          if (current === previous)
			            return;
			          previous = current;
			          if (current === "visible")
			            report(true);
			          if (released.has(current))
			            report(false);
			        };
			        const observer = new MutationObserver(update);
			        observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-hc-ibe-widget-state"] });
			        update();
			        return () => observer.disconnect();
			      }
			    };
			  }
			
			  // ../phase-4-handoffs/service.mjs
			  function mountBookingService(root, {
			    background,
			    properties,
			    restaurants,
			    hotelchamp,
			    sevenRoomsConsent,
			    navigateFrame = (frame, url) => {
			      frame.src = url;
			    },
			    hotelchampOpenTimeout = 7e3
			  }) {
			    const dialog = root.querySelector("dialog");
			    const heading = dialog.querySelector("h2");
			    const status = dialog.querySelector('[role="status"]');
			    const close = dialog.querySelector("[data-close]");
			    if (!close.hasAttribute("aria-label"))
			      close.setAttribute("aria-label", close.textContent.trim() || "Close booking service");
			    const retry = dialog.querySelector("[data-retry]");
			    const contactLink = dialog.querySelector("[data-contact]");
			    const frame = dialog.querySelector("iframe");
			    const actions = dialog.querySelector(".mbm-service-actions");
			    const fallback = root.ownerDocument.createElement("div");
			    fallback.className = "mbm-service-fallback";
			    const spinner = root.ownerDocument.createElement("span");
			    spinner.className = "mbm-service-spinner";
			    spinner.setAttribute("aria-hidden", "true");
			    spinner.hidden = true;
			    status.before(fallback);
			    fallback.append(spinner, status, actions);
			    const backgroundElements = Array.isArray(background) ? background : [background];
			    const continueLink = root.ownerDocument.createElement("a");
			    continueLink.dataset.sevenroomsContinue = "";
			    continueLink.textContent = "Continue on SevenRooms";
			    let active;
			    function setStatus(message, canRetry) {
			      status.textContent = message;
			      status.hidden = !message;
			      retry.hidden = !canRetry;
			    }
			    function showServiceDialog(session) {
			      if (dialog.open)
			        return;
			      session.wasInert = backgroundElements.map((element) => element.inert);
			      backgroundElements.forEach((element) => {
			        element.inert = true;
			      });
			      root.dataset.active = session.type;
			      dialog.showModal();
			      close.focus({ preventScroll: true });
			    }
			    function releaseServiceDialog(session) {
			      if (!session.wasInert)
			        return false;
			      dialog.close();
			      delete root.dataset.active;
			      backgroundElements.forEach((element, index) => {
			        element.inert = session.wasInert[index];
			      });
			      session.wasInert = null;
			      return true;
			    }
			    function dismiss() {
			      if (!active)
			        return;
			      const session = active;
			      active = null;
			      session.controller?.abort();
			      session.unwatch?.();
			      clearTimeout(session.timer);
			      frame.removeAttribute("src");
			      frame.removeAttribute("data-mbm-frame-ready");
			      frame.hidden = true;
			      spinner.hidden = true;
			      continueLink.removeAttribute("href");
			      continueLink.remove();
			      contactLink.removeAttribute("href");
			      contactLink.hidden = true;
			      status.textContent = "";
			      releaseServiceDialog(session);
			      session.opener?.focus({ preventScroll: true });
			    }
			    const fallbackMessage = "If the booking form doesn't appear, go directly to SevenRooms or contact the restaurant.";
			    function setRestaurantFallbacks(visible, pending = false) {
			      const focused = root.ownerDocument.activeElement;
			      fallback.hidden = !visible;
			      spinner.hidden = !pending;
			      contactLink.hidden = !contactLink.hasAttribute("href");
			      frame.toggleAttribute("data-mbm-frame-ready", !visible);
			      setStatus(visible ? fallbackMessage : "", false);
			      if (!visible && (focused === continueLink || focused === contactLink))
			        close.focus({ preventScroll: true });
			    }
			    function clearRestaurantFrame() {
			      const focused = root.ownerDocument.activeElement;
			      frame.removeAttribute("src");
			      frame.hidden = true;
			      setRestaurantFallbacks(true);
			      if (focused === frame)
			        continueLink.focus({ preventScroll: true });
			    }
			    function startRestaurant(session) {
			      continueLink.href = session.url;
			      contactLink.before(continueLink);
			      if (sevenRoomsConsent?.isGranted() !== true) {
			        clearRestaurantFrame();
			        return;
			      }

			      setRestaurantFallbacks(true, true);
			      const controller = new AbortController();
			      session.controller = controller;
			      const listenerOptions = { signal: controller.signal };
			      const providerOrigin = new URL(session.url).origin;
			      let frameLoaded = false;
			      let providerOpened = false;
			      const activeFrame = () => active === session && !controller.signal.aborted && frame.hasAttribute("src");
			      function showReadyFrame() {
			        if (!frameLoaded || !providerOpened)
			          return;
			        clearTimeout(session.timer);
			        providerOpened = false;
			        setRestaurantFallbacks(false);
			      }
			      function failed() {
			        if (active !== session || controller.signal.aborted)
			          return;
			        controller.abort();
			        clearTimeout(session.timer);
			        clearRestaurantFrame();
			      }
			      window.addEventListener("message", (event) => {
			        if (!activeFrame() || !sevenRoomsConsent.isGranted() ||
			            event.source !== frame.contentWindow || event.origin !== providerOrigin ||
			            !event.data || typeof event.data !== "object" || event.data.topic !== "open")
			          return;
			        providerOpened = true;
			        showReadyFrame();
			      }, listenerOptions);
			      frame.addEventListener("load", () => {
			        if (!activeFrame() || frame.contentDocument?.URL === "about:blank")
			          return;
			        if (frameLoaded && !providerOpened)
			          setRestaurantFallbacks(true);
			        frameLoaded = true;
			        showReadyFrame();
			      }, listenerOptions);
			      frame.addEventListener("error", failed, listenerOptions);
			      session.unwatch = sevenRoomsConsent.watch(() => {
			        if (active !== session || sevenRoomsConsent.isGranted())
			          return;
			        controller.abort();
			        clearTimeout(session.timer);
			        clearRestaurantFrame();
			      });
			      try {
			        navigateFrame(frame, session.url);
			        frame.hidden = false;
			        session.timer = setTimeout(() => {
			          if (activeFrame())
			            setRestaurantFallbacks(true);
			        }, 10000);
			      } catch {
			        failed();
			      }
			    }
			    async function openHotel(session, isRetry) {
			      session.controller?.abort();
			      session.unwatch?.();
			      clearTimeout(session.timer);
			      const controller = new AbortController();
			      session.controller = controller;
			      function showFailure(message) {
			        if (active !== session || controller.signal.aborted || session.providerOpen)
			          return;
			        if (!dialog.open && document.querySelector("dialog:modal")) {
			          dismiss();
			          return;
			        }
			        fallback.hidden = false;
			        setStatus(message, true);
			        showServiceDialog(session);
			      }
			      session.unwatch = hotelchamp.watch((visible) => {
			        if (active !== session || controller.signal.aborted)
			          return;
			        if (visible) {
			          session.providerOpen = true;
			          session.payload = null;
			          clearTimeout(session.timer);
			          if (releaseServiceDialog(session))
			            hotelchamp.focusOverlay();
			        } else if (session.providerOpen) {
			          dismiss();
			        }
			      });
			      if (active !== session || session.providerOpen)
			        return;
			      session.timer = setTimeout(() => {
			        showFailure("Hotelchamp did not confirm that it opened. Try again or close this window.");
			      }, hotelchampOpenTimeout);
			      try {
			        const options = hotelchampOptions(session.payload, properties);
			        await searchHotelchamp(options, hotelchamp, { signal: controller.signal, retry: isRetry });
			      } catch {
			        if (!controller.signal.aborted) {
			          clearTimeout(session.timer);
			          showFailure("We could not open Hotelchamp. Try again or close this window.");
			        }
			      }
			    }
			    function isBusy() {
			      return Boolean(active) || hotelchamp.isOpen();
			    }
			    close.addEventListener("click", dismiss);
			    dialog.addEventListener("cancel", (event) => {
			      event.preventDefault();
			      dismiss();
			    });
			    retry.addEventListener("click", () => {
			      if (active?.type !== "stay" || retry.hidden)
			        return;
			      releaseServiceDialog(active);
			      active.opener?.focus({ preventScroll: true });
			      void openHotel(active, true);
			    });
			    return {
			      isBusy,
			      open(payload, { opener, contact = null }) {
			        if (isBusy() || document.querySelector("dialog:modal"))
			          return false;
			        const session = { type: payload.type, opener };
			        if (payload.type === "stay") {
			          if (!hotelchampOptions(payload, properties))
			            return false;
			          const { destinationKey, propertyId, checkIn, checkOut } = payload;
			          session.payload = { destinationKey, propertyId, checkIn, checkOut };
			          heading.textContent = "Hotel booking";
			        } else if (payload.type === "restaurant") {
			          session.url = createSevenRoomsUrl(payload, restaurants);
			          if (!session.url)
			            return false;
			          heading.textContent = "Restaurant booking";
			          if (contact) {
			            contactLink.href = contact.url;
			            contactLink.textContent = contact.label;
			            contactLink.hidden = false;
			          }
			        } else {
			          return false;
			        }
			        active = session;
			        if (session.type === "stay") {
			          void openHotel(session, false);
			        } else {
			          showServiceDialog(session);
			          startRestaurant(session);
			        }
			        return true;
			      }
			    };
			  }
			
			  // cms.mjs
			  var slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
			  function isDemoRequest(url) {
			    const values = url.searchParams.getAll("mbm-demo");
			    return values.length === 1 && values[0] === "1";
			  }
			  function isGeneralBooking(marker, href, booking) {
			    if (marker !== "general")
			      return false;
			    if (href === "#")
			      return !booking;
			    return href === "#reservenow" && booking?.marker === true && Object.keys(booking.options).length === 0;
			  }
			  function pageContext(kind, { destination, room, dining }, destinations) {
			    if (kind === "brand")
			      return !destination && room == null && dining == null ? { kind } : null;
			    if (!destinations.has(destination))
			      return null;
			    if (kind === "room" && slug.test(room ?? "") && dining == null)
			      return { kind, destinationKey: destination, roomKey: room };
			    if (kind === "dining" && slug.test(dining ?? "") && room == null) {
			      return { kind, destinationKey: destination, restaurantKey: dining };
			    }
			    if (kind === "destination" && room == null && dining == null)
			      return { kind, destinationKey: destination };
			    return null;
			  }
			
			  // native-catalogue-proof/readers.mjs
			  var slug2 = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
			  var hotelchampId = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
			  var modes = /* @__PURE__ */ new Map([
			    ["booking enabled", "booking-enabled"],
			    ["message only", "message-only"],
			    ["hidden", "hidden"],
			    ["online", "booking-enabled"],
			    ["paused", "message-only"],
			    ["walk-in", "message-only"],
			    ["enquiry", "message-only"],
			    ["excluded", "hidden"],
			    ["28968de640d75659e8f4c1a43886501f", "booking-enabled"],
			    ["58e44d750abe2acf11bba714204cafe9", "message-only"],
			    ["17d99d4c6d947aa8dac109a14568a4ec", "message-only"],
			    ["26047aa15c5d4424880cd1a9e5a864bd", "message-only"],
			    ["89f360b65b6e5c1446c84ba87ed4d87a", "hidden"]
			  ]);
			  var messageTags = /* @__PURE__ */ new Set(["p", "br", "strong", "em", "b", "i", "ul", "ol", "li", "a"]);
			  var blockedTags = "script,style,iframe,object,embed,template,svg,math,audio,video,picture,img,link,form";
			  var contactBase = "https://www.aethos.com/";
			  function hotelChoices(destinations) {
			    const counts = /* @__PURE__ */ new Map();
			    for (const { propertyId } of destinations) {
			      const id = propertyId?.trim().toLowerCase();
			      if (id)
			        counts.set(id, (counts.get(id) ?? 0) + 1);
			    }
			    const choices = /* @__PURE__ */ new Map();
			    for (const { key, propertyId, enabled, reopeningDate } of destinations) {
			      const id = propertyId?.trim();
			      if (!id)
			        continue;
			      const issue = !hotelchampId.test(id) ? "malformed Hotelchamp ID" : counts.get(id.toLowerCase()) !== 1 ? "ambiguous Hotelchamp ID" : null;
			      choices.set(key, { propertyId: id, listed: true, paused: enabled !== true || Boolean(issue), issue, reopeningDate });
			    }
			    return choices;
			  }
			  function safeHref(value) {
			    if (!value || /[\\\x00-\x20\x7f]|%0[ad]/i.test(value))
			      return null;
			    if (!/^(?:https:\/\/|mailto:|tel:|\/(?!\/))/i.test(value))
			      return null;
			    try {
			      const url = new URL(value, contactBase);
			      if (url.protocol === "https:" && !url.username && !url.password)
			        return url.href;
			      const address = decodeURIComponent(url.pathname);
			      if (url.protocol === "mailto:" && /^[^\s@,?]+@[^\s@,?]+\.[^\s@,?]+$/.test(address))
			        return url.href;
			      if (url.protocol === "tel:" && /^\+?\d[\d(). -]+$/.test(address) && !url.hash && !url.search)
			        return url.href;
			    } catch {
			      return null;
			    }
			    return null;
			  }
			  function cleanMessage(source, doc) {
			    if (!source)
			      return null;
			    const fragment = doc.createDocumentFragment();
			    function append(node, target) {
			      if (node.nodeType === 3) {
			        target.append(doc.createTextNode(node.textContent));
			        return;
			      }
			      if (node.nodeType !== 1 || node.matches(blockedTags))
			        return;
			      const name = node.localName;
			      const href = name === "a" ? safeHref(node.getAttribute("href")) : null;
			      const element = messageTags.has(name) && (name !== "a" || href) ? doc.createElement(name) : null;
			      if (href)
			        element.href = href;
			      if (element)
			        target.append(element);
			      for (const child of node.childNodes)
			        append(child, element ?? target);
			    }
			    for (const node of source.childNodes)
			      append(node, fragment);
			    return fragment.textContent.trim() ? fragment : null;
			  }
			  function parseMessage(markup, doc) {
			    if (!markup)
			      return null;
			    const container = doc.createElement("template");
			    container.innerHTML = markup;
			    return cleanMessage(container.content, doc);
			  }
			  function uniqueRows(rows) {
			    const keys = rows.map((row) => row.dataset.key);
			    return keys.every((key) => slug2.test(key ?? "")) && new Set(keys).size === keys.length;
			  }
			  function orderFrom(row) {
			    const value = row.dataset.order?.trim();
			    return value && Number.isFinite(Number(value)) ? Number(value) : null;
			  }
			  var cmsMonthNames = [
			    "January", "February", "March", "April", "May", "June",
			    "July", "August", "September", "October", "November", "December"
			  ];
			  function readReopeningDate(value) {
			    const text = value?.trim() ?? "";
			    const [date, timestamp] = text.split("T");
			    if (timestamp !== undefined && !Number.isFinite(Date.parse(text)))
			      return null;
			    const formatted = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(text);
			    const key = formatted
			      ? `${formatted[3]}-${pad(cmsMonthNames.indexOf(formatted[1]) + 1)}-${pad(formatted[2])}`
			      : date;
			    // Use the CMS calendar date in the guest's calendar without shifting it across time zones.
			    const local = localCalendarDate(key);
			    return local ? addDays(local, 0) : null;
			  }
			  function projectCatalogue(destinations, restaurants, approved) {
			    const stays = hotelChoices(destinations);
			    const destinationRows = destinations.map(({ key, label, order: order2, messageFragment }) => ({
			      key,
			      label,
			      order: order2,
			      messageFragment,
			      stay: stays.get(key)
			    }));
			    const properties = new Map(destinationRows.filter((row) => row.stay && !row.stay.paused).map((row) => [row.key, row.stay.propertyId]));
			    const restaurantRows = [];
			    const contacts = /* @__PURE__ */ new Map();
			    const destinationKeys = new Set(destinationRows.map((row) => row.key));
			    for (const row of restaurants) {
			      const { key, destinationKey, mode, messageFragment } = row;
			      if (!mode || mode === "hidden" || !destinationKeys.has(destinationKey))
			        continue;
			      const approval = approved.get(key);
			      const approvedContacts = approval?.destinationKey === destinationKey ? (approval.contactUrls ?? []).map(safeHref) : [];
			      for (const link of messageFragment?.querySelectorAll("a[href]") ?? []) {
			        const text = link.textContent.trim();
			        const url = link.href;
			        const providerPage = /(?:^|\.)sevenrooms\.com$/i.test(new URL(url).hostname);
			        if (text && approvedContacts.includes(url) && !providerPage) {
			          contacts.set(key, { label: text, url });
			          break;
			        }
			      }
			      restaurantRows.push(mode === "booking-enabled" ? row : { ...row, sevenRoomsUrl: null });
			    }
			    return { catalogue: { destinations: destinationRows, restaurants: restaurantRows }, destinationKeys, properties, contacts };
			  }
			  function readCatalogue(template, approved) {
			    if (template.localName !== "template" || !template.content)
			      return null;
			    const destinations = [...template.content.querySelectorAll("[data-mbm-destination]")];
			    const restaurants = [...template.content.querySelectorAll("[data-mbm-restaurant]")];
			    if (!destinations.length || !uniqueRows(destinations) || !uniqueRows(restaurants))
			      return null;
			    if ([...destinations, ...restaurants].some((row) => !row.dataset.label?.trim() || row.querySelectorAll("[data-mbm-copy]").length > 1))
			      return null;
			    const doc = template.ownerDocument;
			    const common = (row) => ({
			      key: row.dataset.key,
			      label: row.dataset.label.trim(),
			      order: orderFrom(row),
			      messageFragment: cleanMessage(row.querySelector("[data-mbm-copy]"), doc)
			    });
			    return projectCatalogue(destinations.map((row) => ({
			      ...common(row),
			      propertyId: row.dataset.propertyId,
			      enabled: row.dataset.enabled === "true",
			      reopeningDate: readReopeningDate(row.dataset.mbmReopeningDate)
			    })), restaurants.map((row) => ({
			      ...common(row),
			      destinationKey: row.dataset.destinationKey,
			      isMain: row.dataset.mbmMainRestaurant === "true",
			      mode: modes.get(row.dataset.mode?.trim().toLowerCase()),
			      sevenRoomsUrl: row.dataset.sevenroomsUrl ?? null
			    })), approved);
			  }
			
			  // native-catalogue-proof/catalogue.mjs
			  function listRows(list, kind, marker) {
			    if (!list?.matches('.w-dyn-list[data-mbm-list="' + kind + '"]') || list.children.length !== 1)
			      return null;
			    const items = list.firstElementChild;
			    if (!items.matches(".w-dyn-items") || items.children.length > 100)
			      return null;
			    const rows = [...items.children].map((item) => item.matches(".w-dyn-item") && item.children.length === 1 && item.firstElementChild.matches(marker) ? item.firstElementChild : null);
			    return rows.every(Boolean) && list.querySelectorAll(marker).length === rows.length ? rows : null;
			  }
			  function getApprovedValues(rows) {
			    const approved = /* @__PURE__ */ new Map();
			    for (const row of rows) {
			      const { key, destinationKey, sevenroomsUrl: href } = row.dataset;
			      const message = parseMessage(row.querySelector("[data-mbm-copy]")?.innerHTML, row.ownerDocument);
			      const contacts = [...message?.querySelectorAll("a[href]") ?? []].filter((link) => {
			        const url = new URL(link.href);
			        return link.textContent.trim() && ["mailto:", "tel:"].includes(url.protocol) && !url.search && !url.hash;
			      });
			      const entry = { destinationKey, contactUrls: contacts.length === 1 ? [contacts[0].href] : [] };
			      if (href?.startsWith("https://www.sevenrooms.com/")) {
			        const route = new URL(href);
			        entry.href = href;
			        entry.venue = route.pathname.split("/")[2];
			      }
			      approved.set(key, entry);
			      if (entry.href && !validateSevenRoomsUrl({ key, destinationKey, sevenRoomsUrl: href }, approved)) {
			        delete entry.href;
			        delete entry.venue;
			      }
			    }
			    return approved;
			  }
			  function readNativeCatalogue(root) {
			    const templates = root.querySelectorAll("template[data-mbm-catalogue]");
			    if (templates.length !== 1 || !templates[0].matches('template[data-mbm-catalogue="1"]'))
			      return null;
			    const template = templates[0];
			    if (template.parentElement !== root && !(template.parentElement.matches(".w-embed") && template.parentElement.parentElement === root))
			      return null;
			    const [destinations, restaurants] = template.content.children;
			    if (template.content.children.length !== 2 || !listRows(destinations, "destinations", "[data-mbm-destination]") || destinations.querySelector("[data-mbm-restaurant]") || restaurants.querySelector("[data-mbm-destination]"))
			      return null;
			    const dining = listRows(restaurants, "restaurants", "[data-mbm-restaurant]");
			    if (!dining)
			      return null;
			    const approved = getApprovedValues(dining);
			    const data = readCatalogue(template, approved);
			    return data && { ...data, approved };
			  }
			
			  // booking-modal.mjs
			  var coverage = /* @__PURE__ */ new Map([
			    ["/", "brand"],
			    ["/destinations/ericeira", "destination"],
			    ["/rooms/ericeira-deluxe-room", "room"],
			    ["/dining/milan-doping-dining", "dining"],
			    ["/dining/milan-the-doping-mixology", "dining"],
			    ["/dining/ericeira-onda-restaurant", "dining"]
			  ]);
			  function single(root, selector) {
			    const matches = root.querySelectorAll(selector);
			    return matches.length === 1 ? matches[0] : null;
			  }
			  function bookingMounts(doc, wrapper) {
			    const mounts = [];
			    const shared = single(doc, "[data-mbm-shared]");
			    const header = shared?.closest(".site-header");
			    if (shared?.matches("[hidden][inert]") && (wrapper.contains(shared) || header)) {
			      mounts.push({
			        shared: true,
			        outsideHeader: header && !wrapper.contains(header) ? header : null,
			        drawer: single(shared, ":scope > [data-mbm-shared-drawer]"),
			        provider: single(shared, ":scope > [data-mbm-shared-service]"),
			        calendar: single(shared, "template[data-mbm-shared-calendar]")
			      });
			    }
			    return mounts;
			  }
			  function validMount({ drawer, provider, calendar }) {
			    if (!drawer?.matches("[hidden][inert]") || !provider?.matches("[hidden][inert]") || drawer.contains(provider) || provider.contains(drawer) || !calendar)
			      return false;
			    const serviceDialog = single(provider, "dialog");
			    const frame = serviceDialog && single(serviceDialog, "iframe");
			    return serviceDialog?.showModal && !serviceDialog.open && frame?.matches("[hidden]:not([src]):not([srcdoc])") && ["h2", '[role="status"]', "[data-close]", ".mbm-service-actions", "[data-retry]", "[data-contact]"].every((selector) => single(serviceDialog, selector)) && [".mbm-days", ".mbm-month", '[data-month-step="-1"]', ".mbm-clear"].every((selector) => single(calendar.content, selector));
			  }
			  function mount({ site, window: win = window, document: doc = document }) {
			    const url = new URL(win.location.href);
			    if (!isDemoRequest(url))
			      return null;
			    const kind = coverage.get(url.pathname);
			    if (!kind)
			      return null;
			    const wrapper = single(doc, ".page-wrap");
			    if (!wrapper)
			      return null;
			    const mounts = bookingMounts(doc, wrapper).filter(validMount);
			    if (!mounts.length)
			      return null;
			    const data = readNativeCatalogue(mounts[0].drawer.parentElement);
			    if (!data || !data.catalogue.destinations.some((row) => row.stay) || !data.catalogue.restaurants.length)
			      return null;
			    const context = pageContext(kind, {
			      destination: wrapper.getAttribute("aethos-destination-slug"),
			      room: wrapper.getAttribute("aethos-room-slug"),
			      dining: wrapper.getAttribute("aethos-dining-slug")
			    }, data.destinationKeys);
			    if (!context)
			      return null;
			    const { approved } = data;
			    data.catalogue.context = context;
			    let service;
			    let opener;
			    let booking;
			    for (const { shared, outsideHeader, drawer, provider, calendar } of mounts) {
			      booking = mountBookingModal(drawer, {
			        catalogue: data.catalogue,
			        calendarTemplate: calendar,
			        validateDiningUrl: (record) => validateSevenRoomsUrl(record, approved),
			        onSubmit(payload) {
			          service.open(payload, { opener, contact: data.contacts.get(payload.restaurantKey) });
			        }
			      });
			      if (!booking)
			        continue;
			      if (shared)
			        doc.body.append(drawer, provider);
			      service = mountBookingService(provider, {
			        background: outsideHeader ? [wrapper, outsideHeader] : wrapper,
			        properties: data.properties,
			        restaurants: approved,
			        hotelchamp: {
			          ...hotelchampOverlay(doc),
			          ensureLoaded: () => site.helpers.ensureHotelChampLoaded(),
			          getIbe: () => win.__HC__?.ibe
			        },
			        sevenRoomsConsent: win.aethosMbmSevenRoomsConsent
			      });
			      provider.hidden = false;
			      provider.inert = false;
			      break;
			    }
			    if (!booking)
			      return null;
			    for (const row of data.catalogue.destinations) {
			      if (row.stay?.issue)
			        console.warn("[MBM] " + row.stay.issue + " for " + row.key);
			    }
			    return {
			      openGeneral(target, trigger) {
			        const link = target?.closest?.('a[data-mbm-trigger="general"]');
			        if (!link || !isGeneralBooking(link.dataset.mbmTrigger, trigger.href, trigger.booking))
			          return false;
			        if (service.isBusy())
			          return true;
			        if (!booking.open(link))
			          return false;
			        opener = link;
			        return true;
			      }
			    };
			  }
			  return __toCommonJS(booking_modal_exports);
			})();
			return BookingModal.mount({ site: aethos });
		})();

		// Click = ensure loaded, then open HC
		document.addEventListener(
			"click",
			async (e) => {
				// Normalise dynamic shortcuts even when the browser owns the click.
				const trigger = getBookingTrigger(e.target);
				if (!trigger || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

				hcLog("click: reserve button", {
					href: trigger.href || null,
					text: (trigger.element.textContent || "").trim().slice(0, 80) || null,
				});

				if (mbm?.openGeneral(e.target, trigger)) {
					e.preventDefault();
					return;
				}
				e.preventDefault();
				markerArrivalVersion++;
				await openBooking(trigger.booking);
			},
			{ capture: true },
		);

		// Desktop: execute HC on first interaction anywhere (mouse/trackpad move), once.
		// This keeps lazy semantics (not on page view) but avoids quick-click showing HC loader.
		try {
			const isDesktopHoverFine = window.matchMedia
				? window.matchMedia("(hover: hover) and (pointer: fine)").matches
				: window.innerWidth >= 768;
			if (isDesktopHoverFine) {
				aethos.hotelChampLazy = aethos.hotelChampLazy || { loadPromise: null };
				if (!aethos.hotelChampLazy.desktopInteractionWarmBound) {
					aethos.hotelChampLazy.desktopInteractionWarmBound = true;
					document.addEventListener(
						"pointermove",
						(e) => {
							// only for real desktop pointers
							if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
							prewarmExecute("pointermove-anywhere");
						},
						{ passive: true, capture: true, once: true },
					);
				}
			}
		} catch (err) {
			hcLog("desktop warm: failed to set up", err);
		}

		// Mobile: execute HC on first interaction anywhere (once)
		// This keeps "lazy" semantics (not on page view), but reduces first-tap latency.
		try {
			const isMobile = window.matchMedia
				? window.matchMedia("(max-width: 767px)").matches
				: window.innerWidth < 768;
			if (isMobile) {
				aethos.hotelChampLazy = aethos.hotelChampLazy || { loadPromise: null };
				const startWarm = (reason) => {
					if (aethos.hotelChampLazy.interactionWarmStarted) return;
					if (window.__HC__?.ibe?.search) return;
					aethos.hotelChampLazy.interactionWarmStarted = true;
					hcLog("mobile warm: first interaction → ensureHotelChampLoaded()", { reason });
					Promise.resolve()
						.then(() => aethos.helpers.ensureHotelChampLoaded())
						.catch((err) => hcLog("mobile warm: ensureHotelChampLoaded() failed", err));
				};

				// First touch anywhere
				document.addEventListener("touchstart", () => startWarm("touchstart"), {
					passive: true,
					capture: true,
					once: true,
				});

				// First *user* scroll anywhere (guard against early non-user scroll events)
				const scrollBoundAt = Date.now();
				const onFirstScroll = () => {
					if (Date.now() - scrollBoundAt < 1000) return;
					window.removeEventListener("scroll", onFirstScroll, false);
					startWarm("scroll");
				};
				window.addEventListener("scroll", onFirstScroll, { passive: true });
			}
		} catch (err) {
			hcLog("mobile warm: failed to set up", err);
		}

		// Supplied Hotelchamp booking links already express booking intent. Load now,
		// rather than waiting for mouse/touch activity, so HC can read its native
		// URL parameters and open the selected package. HC owns that opening;
		// calling search() here as well could open the booking engine twice.
		// Only native query parameters are understood by HC's own auto-opener.
		window.addEventListener("hashchange", (event) => {
			const next = new URL(event.newURL);
			// Multiple hash assignments can queue events for an obsolete marker.
			if (next.origin !== window.location.origin || next.pathname !== window.location.pathname || next.hash !== window.location.hash) return;
			openMarkerFromLocation(event.newURL);
		});
		if (!openMarkerFromLocation(hotelChampEntryUrl)) {
			const deepLink = getBookingLink(hotelChampEntryUrl, { nativeArrival: true });
			if (deepLink?.valid) prewarmExecute("deep-link");
		}
	};

	// HotelChamp lazy loader (loads HC on user intent or a native booking deep link)
	// State is stored on aethos.hotelChampLazy
	aethos.hotelChampLazy = aethos.hotelChampLazy || {
		loadPromise: null,
	};

	// Fetch-only warmup for HC module (does not execute)
	aethos.helpers.preloadHotelChamp = function preloadHotelChamp({
		src = "https://ibe.hotelchamp.io/pub/latest/index.js",
	} = {}) {
		const hcLog = (...args) => {
			try {
				console.log("[HC]", ...args);
			} catch {
				// ignore
			}
		};

		// If HC is already ready, no need to preload.
		if (window.__HC__?.ibe?.search) {
			hcLog("preloadHotelChamp: already ready");
			return;
		}

		// Avoid duplicates.
		const existing =
			document.querySelector('link[data-aethos-hc-preload="true"]') ||
			document.querySelector(`link[rel="modulepreload"][href="${src}"]`);
		if (existing) {
			hcLog("preloadHotelChamp: already present");
			return;
		}

		// modulepreload = fetch-only for module graphs in supporting browsers.
		const link = document.createElement("link");
		link.rel = "modulepreload";
		link.href = src;
		link.crossOrigin = "anonymous";
		link.dataset.aethosHcPreload = "true";
		document.head.appendChild(link);
		hcLog("preloadHotelChamp: inserted modulepreload", { src });
	};

	aethos.helpers.ensureHotelChampLoaded = function ensureHotelChampLoaded({
		src = "https://ibe.hotelchamp.io/pub/latest/index.js",
		timeoutMs = 10000,
		pollIntervalMs = 50,
	} = {}) {
		const hcLog = (...args) => {
			try {
				console.log("[HC]", ...args);
			} catch {
				// ignore
			}
		};

		// already available
		if (window.__HC__?.ibe?.search) {
			hcLog("ensureHotelChampLoaded: already ready");
			return Promise.resolve(true);
		}

		// already in-flight
		if (aethos.hotelChampLazy.loadPromise) {
			hcLog("ensureHotelChampLoaded: reusing in-flight promise");
			return aethos.hotelChampLazy.loadPromise;
		}

		// ensure config object exists (head embed should set propertyGroupId etc)
		window.__HC__ = window.__HC__ || {};
		window.__HC__.ibe = window.__HC__.ibe || {};
		hcLog("ensureHotelChampLoaded: starting load", { src, timeoutMs, pollIntervalMs });

		aethos.hotelChampLazy.loadPromise = new Promise((resolve) => {
			let resolved = false;
			const finish = (ok, meta = {}) => {
				if (resolved) return;
				resolved = true;
				hcLog("ensureHotelChampLoaded: finished", { ok, ...meta });
				resolve(ok);
			};

			// if the script tag already exists, don’t inject again
			const existing =
				document.querySelector('script[data-aethos-hc="true"]') ||
				document.querySelector(`script[type="module"][src="${src}"]`);

			if (!existing) {
				hcLog("ensureHotelChampLoaded: injecting module script");
				const s = document.createElement("script");
				s.type = "module";
				s.async = true;
				s.crossOrigin = "anonymous";
				s.src = src;
				s.dataset.aethosHc = "true";
				s.addEventListener("error", (e) => {
					finish(false, { reason: "script-error", error: e?.message || null });
				});
				document.head.appendChild(s);
			} else {
				hcLog("ensureHotelChampLoaded: script already present; waiting", {
					matched: existing.getAttribute("data-aethos-hc") ? "data-aethos-hc" : "src",
				});
			}

			const start = Date.now();
			const poll = setInterval(() => {
				if (window.__HC__?.ibe?.search) {
					clearInterval(poll);
					finish(true, { ms: Date.now() - start });
					return;
				}

				if (Date.now() - start >= timeoutMs) {
					clearInterval(poll);
					finish(false, { reason: "timeout", ms: Date.now() - start });
				}
			}, pollIntervalMs);
		});

		return aethos.hotelChampLazy.loadPromise;
	};

	aethos.functions.showHC = function (show = true) {
		if (show === true) {
			aethos.log("showing HC");
			document.body.classList.remove("hc-hidden");
		} else {
			aethos.log("hiding HC");
			document.body.classList.add("hc-hidden");
		}
	};

	aethos.functions.scrollbarWidth = function () {
		// sets a CSS variable we can use to fix layout shift when opening HC
		function updateProp() {
			document.documentElement.style.setProperty(
				"--scrollbar-width",
				window.innerWidth - document.documentElement.offsetWidth + "px",
			);
			// console.log(getComputedStyle(document.documentElement).getPropertyValue("--scrollbar-width"));
		}

		updateProp();

		// // update on resize - possibly not needed
		// window.addEventListener("resize", updateProp);
	};

	aethos.functions.promopop = function () {
		// // only run popups when explicitly enabled via URL (?popups=on)
		// const _urlParams = new URLSearchParams(window.location.search);
		// if (_urlParams.get("popups") !== "on") {
		// 	aethos.log("[PromoPop] skipped (use ?popups=on to enable)");
		// 	return;
		// }

		aethos.log("[PromoPop] initializing...");

		const urlParams = new URLSearchParams(window.location.search);
		const requestedPopupId = (urlParams.get("popup-id") || "").trim();
		const popupsMode = (urlParams.get("popups") || "").trim().toLowerCase();
		const sessionKey = "aethos_promopops_shown";

		// Fallback suppression: cross-tab, short-lived TTL in case query params get stripped
		// (e.g. redirects, client-side URL rewriting, or platform canonicalization)
		const suppressKey = "aethos_promopop_suppress_until";
		const shownCacheKey = "aethos_promopop_shown_cache";
		const shownCacheTtlMs = 30000;
		const disableShownTracking = false; // temporary testing flag
		let isSuppressedByTTL = false;
		try {
			const untilRaw = localStorage.getItem(suppressKey);
			const until = untilRaw ? parseInt(untilRaw, 10) : 0;
			if (Number.isFinite(until) && until > Date.now()) {
				isSuppressedByTTL = true;
			}
		} catch {
			// ignore
		}

		let shownCacheChecked = false;
		function consumeShownCacheId() {
			// One-time: read a popup id from localStorage and clear it.
			// Used to mark the popup as shown in a newly opened tab (sessionStorage is per-tab).
			if (shownCacheChecked) return "";
			shownCacheChecked = true;

			try {
				const raw = localStorage.getItem(shownCacheKey);
				if (!raw) return "";

				let id = "";
				let until = 0;

				console.log("Raw shown cache data:", raw);

				try {
					const parsed = JSON.parse(raw);
					if (parsed && typeof parsed === "object") {
						id = typeof parsed.id === "string" ? parsed.id.trim() : "";
						until =
							typeof parsed.until === "number" ? parsed.until : parseInt(parsed.until, 10) || 0;
					}
				} catch {
					// Backward-compatible: allow raw string id
					id = String(raw || "").trim();
					until = Date.now() + shownCacheTtlMs;
				}

				// always clear to avoid leaking state across unrelated navigations
				localStorage.removeItem(shownCacheKey);

				if (!id) return "";
				if (!Number.isFinite(until) || until <= Date.now()) {
					console.log("Shown cache id expired:", id);
					return "";
				}
				return id;
			} catch {
				return "";
			}
		}

		function importShownCacheIntoSession() {
			if (disableShownTracking) return;
			const cachedId = consumeShownCacheId();
			if (!cachedId) return;
			try {
				let shown = JSON.parse(sessionStorage.getItem(sessionKey)) || [];
				if (!Array.isArray(shown)) shown = [];
				if (shown.includes(cachedId)) return;
				shown.push(cachedId);
				sessionStorage.setItem(sessionKey, JSON.stringify(shown));
				aethos.log("[PromoPop] imported shown-cache id into session: " + cachedId);
			} catch {
				// ignore
			}
		}

		// Important: consume/import shown-cache before any early-return suppression.
		importShownCacheIntoSession();

		if ((popupsMode === "suppressed" || isSuppressedByTTL) && !requestedPopupId) {
			aethos.log("[PromoPop] skipped (popups=suppressed)");
			return;
		}

		const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);

		const holder = document.querySelector(".promopop-holder");
		if (!holder) {
			aethos.log("[PromoPop] skipped (no .promopop-holder found)");
			return;
		}

		const bg = holder.querySelector(".promopop-holder_bg");
		const bg_blur = holder.querySelector(".promopop-holder_bg-blur");
		const bg_color = holder.querySelector(".promopop-holder_bg-color");

		// push events to GTM dataLayer
		function trackPopup(eventName, data = {}) {
			window.dataLayer = window.dataLayer || [];
			window.dataLayer.push({
				event: eventName,
				...data,
			});
			aethos.log(`[PromoPop] tracking: ${eventName}`, "info");
		}

		function withPopupsSuppressed(href) {
			const raw = (href || "").trim();
			if (!raw) return href;

			// Don’t touch non-navigational / special protocols
			if (
				raw.startsWith("#") ||
				/^mailto:/i.test(raw) ||
				/^tel:/i.test(raw) ||
				/^javascript:/i.test(raw)
			) {
				return href;
			}

			let u;
			try {
				u = new URL(raw, window.location.origin);
			} catch {
				return href;
			}

			// Only mutate same-site URLs
			if (u.origin !== window.location.origin) return href;

			u.searchParams.set("popups", "suppressed");

			// Preserve absolute vs relative style
			if (/^https?:\/\//i.test(raw)) return u.href;
			return `${u.pathname}${u.search}${u.hash}`;
		}

		function getLocalAnchorTarget(href) {
			const raw = (href || "").trim();
			if (!raw) return null;

			const hashMatch = raw.match(/#(.+)$/);
			const hashId = hashMatch ? decodeURIComponent(hashMatch[1]) : "";
			if (hashId) {
				const localTarget =
					document.getElementById(hashId) || document.getElementsByName(hashId)[0] || null;
				if (localTarget) return localTarget;
			}

			try {
				const url = new URL(raw, window.location.href);
				if (url.origin !== window.location.origin || !url.hash) return null;

				const id = decodeURIComponent(url.hash.slice(1));
				if (!id) return null;

				return document.getElementById(id) || document.getElementsByName(id)[0] || null;
			} catch {
				if (!raw.startsWith("#")) return null;

				const id = decodeURIComponent(raw.slice(1));
				if (!id) return null;

				return document.getElementById(id) || document.getElementsByName(id)[0] || null;
			}
		}

		function isLocalAnchorHref(href) {
			const raw = (href || "").trim();
			if (!raw) return false;
			if (raw.startsWith("#")) return true;

			try {
				const url = new URL(raw, window.location.href);
				return (
					url.origin === window.location.origin &&
					normalizePath(url.pathname) === normalizePath(window.location.pathname) &&
					!!url.hash
				);
			} catch {
				return false;
			}
		}

		function scrollToAnchorTarget(anchorTarget) {
			if (!anchorTarget) return;

			const offsetY = document.querySelector(".header")?.offsetHeight || 0;

			// Use ScrollSmoother if present so we stay inside the site's scroll system.
			// if (aethos.smoother && typeof aethos.smoother.scrollTo === "function") {
			// 	aethos.smoother.scrollTo(anchorTarget, true, "top " + offsetY);
			// 	return;
			// }

			gsap.to(window, {
				scrollTo: {
					y: anchorTarget,
					offsetY,
					autoKill: false,
				},
				duration: 2,
				ease: "power1.out",
			});
		}

		// Wait for loader or page transition to finish (use flags/events set by loader & pageTransition)
		(function waitForStartup({ timeout = 10000 } = {}) {
			function waitIfActive(flagObj, eventName) {
				// if flag object exists and is active, wait for corresponding event
				if (flagObj && flagObj.isActive) {
					aethos.log("[PromoPop] waiting for " + eventName);
					return new Promise((res) => {
						document.addEventListener(eventName, () => res(), { once: true });
					});
				}
				// otherwise resolve immediately
				return Promise.resolve();
			}

			const p = Promise.all([
				waitIfActive(aethos.loader, "aethos:loaderEnd"),
				waitIfActive(aethos.transition, "aethos:transitionEnd"),
			]);

			// race with timeout so we never block indefinitely
			Promise.race([p, new Promise((res) => setTimeout(res, timeout))]).then(() => {
				aethos.log("[PromoPop] startup wait finished, running init()");
				// call the existing init() (declared later)
				try {
					init();
				} catch (err) {
					aethos.log("[PromoPop] init() failed to start: " + err);
				}
			});
		})();

		// Keep reference to the ScrollTrigger pin so we can kill it on close
		// let promopopPin = null;

		function getShownPopups() {
			if (disableShownTracking) return [];
			try {
				let shown = JSON.parse(sessionStorage.getItem(sessionKey)) || [];
				if (!Array.isArray(shown)) shown = [];

				const cachedId = consumeShownCacheId();
				aethos.log("Cached popup id from localStorage:", cachedId);
				if (cachedId && !shown.includes(cachedId)) {
					aethos.log("Importing cached popup id into sessionStorage:", cachedId);
					shown.push(cachedId);
					sessionStorage.setItem(sessionKey, JSON.stringify(shown));
					aethos.log("[PromoPop] imported shown-cache id into session: " + cachedId);
				}

				return shown;
			} catch {
				aethos.log("[PromoPop] failed to parse shown popups from sessionStorage");
				return [];
			}
		}

		function markAsShown(id) {
			if (disableShownTracking) return;
			const shown = getShownPopups();
			shown.push(id);
			sessionStorage.setItem(sessionKey, JSON.stringify(shown));

			aethos.log("[PromoPop] marked as shown: " + id);
		}

		function isHiddenPopupItem(item) {
			if (!item) return false;
			if (!item.hasAttribute("data-promopop-hide")) return false;
			const raw = item.getAttribute("data-promopop-hide");
			// Attribute present with no value counts as false
			if (raw === null || raw === "") return false;
			const v = String(raw).trim().toLowerCase();
			if (v === "0" || v === "false" || v === "no" || v === "off") return false;
			return true;
		}

		// Helper: normalize a path (strip query/hash, trim trailing slash except root)
		function normalizePath(p) {
			if (!p) return "";
			let out = p;
			// If a full URL slips in, reduce to pathname
			try {
				const u = new URL(p, window.location.origin);
				out = u.pathname || p;
			} catch {
				// leave as-is
			}
			out = out.split("?")[0].split("#")[0];
			if (!out.startsWith("/")) return "";
			if (out.length > 1 && out.endsWith("/")) out = out.slice(0, -1);
			return out;
		}

		// Helper: parse a comma-separated page list from CMS.
		// Ignores external URLs and reduces same-site absolute URLs to their pathname.
		function parsePageList(attrVal) {
			if (!attrVal || typeof attrVal !== "string") return [];
			const out = [];
			attrVal.split(",").forEach((raw) => {
				let s = raw.trim();
				if (!s) return;
				// Reduce to path
				try {
					if (/^https?:\/\//i.test(s)) {
						const u = new URL(s);
						// Only accept same-site URLs; external URLs are ignored
						if (u.origin === window.location.origin) {
							s = u.pathname;
						} else {
							return; // external, skip
						}
					} else {
						// If they added query/hash on a relative path, strip via URL
						const u = new URL(s, window.location.origin);
						s = u.pathname;
					}
				} catch {
					// Fallback: must start with "/" to be considered a path
					if (!s.startsWith("/")) return;
					s = s.split("?")[0].split("#")[0];
				}
				s = normalizePath(s);
				if (s) out.push(s);
			});
			// dedupe
			return Array.from(new Set(out));
		}

		function parseAllowedPages(attrVal) {
			return parsePageList(attrVal);
		}

		function parseExcludedPages(attrVal) {
			return parsePageList(attrVal);
		}

		// ---------------------------------------------------------
		// FILTER POPUPS BASED ON PAGE CONTEXT
		// ---------------------------------------------------------
		function getEligiblePopups({ includeHidden = false, onlyId = "" } = {}) {
			const items = [...document.querySelectorAll(".promopop-data_item")];
			if (!items.length) return [];

			aethos.log("[PromoPop] found " + items.length + " popups");

			const theme = aethos.settings.theme; // "" | "default" | "club" | destination-specific
			const destSlug = aethos.settings.destinationSlug;
			const isMasterbrand = theme === "" || theme === "default";
			const currentPath = normalizePath(window.location.pathname);

			return items.filter((item) => {
				const id = (item.dataset.promopopId || "").trim();
				if (onlyId && id !== onlyId) return false;
				if (!includeHidden && isHiddenPopupItem(item)) return false;

				// 3a: excluded-pages parsing
				const excludedAttr = item.dataset.promopopExcludedPages || "";
				const excludedPages = parseExcludedPages(excludedAttr);
				if (excludedPages.length > 0 && excludedPages.includes(currentPath)) {
					aethos.log(
						`[PromoPop] excluded popup "${id}" on "${currentPath}" via excluded-pages: ${excludedPages.join(", ")}`,
					);
					return false;
				}

				// 3a: allowed-pages parsing
				const allowedAttr = item.dataset.promopopAllowedPages || "";
				const allowedPages = parseAllowedPages(allowedAttr);

				// 3b/4: If allowedPages is non-empty, use it exclusively
				if (allowedPages.length > 0) {
					const allowed = allowedPages.includes(currentPath);
					aethos.log(
						`[PromoPop] popup "${id}" allowed-pages check on "${currentPath}": ${allowed ? "allowed" : "blocked"} (${allowedPages.join(", ")})`,
					);
					return allowed;
				}

				// Fall back to existing theme/destination rules
				const type = item.dataset.promopopType || "";
				const dest = item.dataset.promopopDest || "";

				// All pages (no type)
				if (!type) return true;

				// Masterbrand pages
				if (type === "Masterbrand" && isMasterbrand) return true;

				// Club pages
				if (type === "Club" && theme === "club") return true;

				// Destination pages
				if (type === "Destination" && theme !== "" && theme !== "default" && theme !== "club") {
					return dest === destSlug;
				}

				return false;
			});
		}

		// ---------------------------------------------------------
		// LOAD POPUP HTML
		// ---------------------------------------------------------
		async function fetchPopupHTML(id) {
			try {
				const res = await fetch(`/pop-ups/${id}`);
				if (!res.ok) throw new Error("Failed to fetch popup");
				const html = await res.text();

				const temp = document.createElement("div");
				temp.innerHTML = html;

				return temp.querySelector(".c-promopop");
			} catch (err) {
				aethos.log("[PromoPop] load error:" + err);
				return null;
			}
		}

		// Update links
		function makePopupLinksExternal(popupEl) {
			// Webflow buttons sometimes store href on nested elements; rewrite all likely targets.
			const hrefEls = popupEl.querySelectorAll(
				"a[href], .button[href], .button_link[href], [data-promopop-cta][href]",
			);
			hrefEls.forEach((el) => {
				const oldHref = el.getAttribute("href");
				const isLocalAnchor = isLocalAnchorHref(oldHref);

				if (el.tagName === "A" && !isLocalAnchor) {
					el.setAttribute("target", "_blank");
					el.setAttribute("rel", "noopener");
				} else if (isLocalAnchor) {
					el.setAttribute("data-promopop-anchor-href", oldHref || "");
					el.removeAttribute("href");
					el.removeAttribute("target");
					el.removeAttribute("rel");
				}

				const newHref = withPopupsSuppressed(oldHref);
				if (!isLocalAnchor && newHref && newHref !== oldHref) el.setAttribute("href", newHref);
			});
		}

		// ---------------------------------------------------------
		// OPEN / CLOSE
		// ---------------------------------------------------------
		function openPopup(popupEl, id) {
			// Enquiries own focus and scrolling until closed; skip this promotional display.
			if (aethos.proposalModal?.open || aethos.proposalModal?.pending) return;
			aethos.helpers.closePromoForProposal = () => new Promise(resolve => closePopup(id, { onClosed: resolve }));
			holder.appendChild(popupEl);

			popupEl.addEventListener(
				"click",
				(e) => {
					const actionEl = e.target.closest(
						"a[href], .button[href], .button_link[href], [data-promopop-cta][href], [data-promopop-anchor-href]",
					);
					const btn = e.target.closest(".button");
					if (!actionEl && !btn) return;

					// Cross-tab suppression fallback: set a short TTL before navigation happens.
					// This covers cases where query params are removed between click and promopop init.
					try {
						localStorage.setItem(suppressKey, String(Date.now() + 15000));
						localStorage.setItem(
							shownCacheKey,
							JSON.stringify({ id, until: Date.now() + shownCacheTtlMs }),
						);
					} catch {
						// ignore
					}

					// Extract href from the clicked CTA, falling back to the inner button link.
					const linkEl =
						actionEl &&
						actionEl.matches(
							"a[href], .button_link[href], [data-promopop-cta][href], [data-promopop-anchor-href]",
						)
							? actionEl
							: btn?.querySelector(".button_link");
					const href = linkEl
						? linkEl.getAttribute("data-promopop-anchor-href") || linkEl.getAttribute("href")
						: actionEl?.getAttribute("href") || null;
					const anchorTarget = getLocalAnchorTarget(href);

					// Extract text from .button-text-sm inside the button
					const textEl = btn?.querySelector(".button-text-sm");
					const label = textEl
						? textEl.textContent.trim()
						: (actionEl?.textContent || "").trim() || null;

					// Push event to GTM
					trackPopup("promopop_cta_click", {
						popup_id: id,
						cta_href: href,
						cta_label: label,
					});

					aethos.log(`[PromoPop] CTA clicked: ${label} (${href})`, "info");

					if (anchorTarget) {
						e.preventDefault();
						const hash = anchorTarget.id
							? `#${encodeURIComponent(anchorTarget.id)}`
							: linkEl?.hash || href || "";

						closePopup(id, {
							onClosed: () => {
								history.pushState(
									null,
									"",
									`${window.location.pathname}${window.location.search}${hash}`,
								);
								const performScroll = () => scrollToAnchorTarget(anchorTarget);
								requestAnimationFrame(() => {
									requestAnimationFrame(() => {
										setTimeout(performScroll, 300);
									});
								});
							},
						});
						return;
					}

					closePopup(id);
				},
				true,
			);

			const closeBtn = popupEl.querySelector(".promopop_close");

			holder.style.display = "flex";

			if (isIOS) {
				aethos.helpers.lockScrollIOS();
				addTouchBlocker();
			} else {
				aethos.helpers.pauseScroll(true);
			}

			document.documentElement.classList.add("promopop-open");

			const close = () => closePopup(id);

			bg.addEventListener("click", close, { once: true });
			if (closeBtn) closeBtn.addEventListener("click", close, { once: true });

			aethos.log("[PromoPop] opened:" + id);

			// push event to GTM
			trackPopup("promopop_shown", {
				popup_id: id,
				popup_name: popupEl.dataset.promopopName || null,
				popup_type: popupEl.dataset.promopopType || null,
			});
		}

		function closePopup(id, { onClosed } = {}) {
			aethos.helpers.closePromoForProposal = null;
			let resolveClosing;
			aethos.helpers.promoClosePromise = new Promise(resolve => { resolveClosing = resolve; });
			const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);

			document.documentElement.classList.remove("promopop-open");

			trackPopup("promopop_closed", {
				popup_id: id,
			});

			gsap.to(holder, {
				autoAlpha: 0,
				duration: 0.3,
				onComplete: () => {
					holder.style.display = "none";

					if (isIOS) {
						aethos.helpers.unlockScrollIOS();
						removeTouchBlocker();
					} else {
						aethos.helpers.pauseScroll(false);
					}

					markAsShown(id);
					holder.innerHTML = "";
					aethos.helpers.promoClosePromise = null;
					resolveClosing();

					requestAnimationFrame(() => {
						ScrollTrigger.refresh();

						if (typeof onClosed === "function") {
							onClosed();
						}
					});
				},
			});
		}

		// ---------------------------------------------------------
		// MAIN INITIALISATION
		// ---------------------------------------------------------
		async function init() {
			aethos.log("[PromoPop] init");

			async function showPopupById(id) {
				aethos.log("[PromoPop] Showing promopop:" + id);

				const popupEl = await fetchPopupHTML(id);
				if (!popupEl) return;

				aethos.log("[PromoPop] Fetched promopop element");

				// ensure all popup links open in new tabs
				makePopupLinksExternal(popupEl);

				// wait for images in the popup
				await imagesLoaded(popupEl);

				aethos.log("[PromoPop] Images loaded, opening promopop");

				// Show after delay
				setTimeout(() => {
					openPopup(popupEl, id);
				}, 2500);
			}

			// If popup-id is specified, try ONLY that popup (no fallback)
			if (requestedPopupId) {
				aethos.log("[PromoPop] popup-id requested: " + requestedPopupId);
				const eligibleRequested = getEligiblePopups({
					includeHidden: true,
					onlyId: requestedPopupId,
				});
				if (!eligibleRequested.length) {
					aethos.log("[PromoPop] popup-id not eligible on this page: " + requestedPopupId);
					return;
				}
				await showPopupById(requestedPopupId);
				return;
			}

			const eligible = getEligiblePopups();
			if (!eligible.length) return;
			aethos.log("[PromoPop] eligible popups found");

			const shown = getShownPopups();

			console.log("Already shown popups in this session:", shown);

			// remove already-shown popups
			const remaining = eligible.filter((item) => {
				const id = item.dataset.promopopId;
				return id && !shown.includes(id);
			});

			if (!remaining.length) {
				aethos.log("[PromoPop] no remaining eligible popups to show");
				return;
			}

			// pick random
			const choice = remaining[Math.floor(Math.random() * remaining.length)];
			const id = (choice?.dataset?.promopopId || "").trim();
			if (!id) return;

			await showPopupById(id);
		}

		// util: wait for images to load
		function imagesLoaded(root) {
			const imgs = [...root.querySelectorAll("img")];
			if (!imgs.length) return Promise.resolve();

			return Promise.all(
				imgs.map((img) => {
					// prefer currentSrc if available (srcset support), fallback to src
					const src = img.currentSrc || img.src;
					if (!src) return Promise.resolve();

					// If the image is already complete, resolve immediately
					if (img.complete && img.naturalWidth !== 0) return Promise.resolve();

					// Otherwise create a new Image to force load (works for detached nodes)
					return new Promise((res) => {
						const probe = new Image();
						probe.onload = probe.onerror = () => res();
						probe.src = src;
						// In case the browser has it cached and 'complete' is already true
						if (probe.complete) {
							res();
						}
					});
				}),
			);
		}

		function addTouchBlocker() {
			document.addEventListener("touchmove", prevent, { passive: false });
		}
		function removeTouchBlocker() {
			document.removeEventListener("touchmove", prevent);
		}
		function prevent(e) {
			// Keep the page locked, but allow the popup's own scroll container to move on iOS.
			if (e.target instanceof Element && e.target.closest(".promopop_inner")) return;
			e.preventDefault();
		}
	};

	aethos.helpers.lockScrollIOS = function () {
		const scrollY = window.scrollY;
		document.documentElement.dataset.scrollLock = scrollY; // store for later
		document.body.style.position = "fixed";
		document.body.style.top = `-${scrollY}px`;
		document.body.style.left = "0";
		document.body.style.right = "0";
		document.body.style.width = "100%";
	};
	aethos.helpers.unlockScrollIOS = function () {
		const scrollY = parseInt(document.documentElement.dataset.scrollLock || "0", 10);
		document.body.style.position = "";
		document.body.style.top = "";
		document.body.style.left = "";
		document.body.style.right = "";
		document.body.style.width = "";
		window.scrollTo(0, scrollY);
	};
	/* PROPOSAL MODAL START */
	// Explicit enhancement only. Keep the vendor wrapper intact, including scripts and success output.
	aethos.functions.proposalModal = function () {
		if (aethos.proposalModal) return aethos.proposalModal;
		const section = document.querySelector('[data-proposal-modal="enabled"]');
		if (!section || !section.id || !('inert' in HTMLElement.prototype)) return;
		// Designer can reinitialise the site namespace while an embed is still loading.
		if (section._aethosProposalModal) return (aethos.proposalModal = section._aethosProposalModal);
		if (getComputedStyle(section).getPropertyValue('--proposal-modal-ready').trim() !== '1') return;
		const content = section.querySelector('[data-proposal-modal-content]');
		if (!content || section.querySelector('form.proposal-form')) return;
		const state = { open: false, ready: false };
		aethos.proposalModal = state;
		section._aethosProposalModal = state;
		let overlay, title, scrollBody, invoker, restoreScroll, observer, timer;
		let backdropDown = false;
		let lastTimeInput = null;
		let lastDateInput = null;
		const inertState = new Map();
		const originalParent = content.parentNode;
		const originalNext = content.nextSibling;
		const heading = section.querySelector('h2,h3,h1');
		const visible = (el) => !!el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
		const focusable = (root) => [...root.querySelectorAll('a[href],button,input,select,textarea,iframe,[tabindex]')]
			.filter(el => el.tabIndex >= 0 && !el.disabled && !el.closest('[inert]') && visible(el));
		const isTargetHash = () => { try { return decodeURIComponent(location.hash.slice(1)) === section.id; } catch { return false; } };
		const busy = () => [document.documentElement,document.body].some(el=>el.matches('.promopop-open,.nav-open,.dest-nav-open,.club-nav-open,.booking-open,.lang-open,.lang-switcher-open')) ||
			!!document.querySelector('.booking_dd-toggle.w--open,.lang-switcher_dd-toggle.w--open') ||
			[...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].some(el => el !== overlay && !overlay?.contains(el) && visible(el) && getComputedStyle(el).opacity !== '0');
		function calendarWidget() {
			if (!lastDateInput || !content.contains(lastDateInput)) return null;
			const jq = window.TS?.jQuery;
			if (!jq?.fn?.datepicker) return null;
			try { return jq(lastDateInput).datepicker('widget')[0] || null; } catch { return null; }
		}
		function dismissCalendar() {
			const widget = calendarWidget();
			if (!widget) return;
			// Use the vendor's own jQuery instance and public Datepicker method.
			window.TS.jQuery(lastDateInput).datepicker('hide');
			widget.classList.remove('proposal-modal_calendar');
			widget.style.removeProperty('--proposal-calendar-left');
			widget.style.removeProperty('--proposal-calendar-top');
		}
		function positionCalendar(widget) {
			if (!widget.classList.contains('proposal-modal_calendar')) widget.classList.add('proposal-modal_calendar');
			const field = lastDateInput.getBoundingClientRect(), box = widget.getBoundingClientRect();
			const left = Math.max(8, Math.min(field.left, window.innerWidth - box.width - 8));
			const below = field.bottom + 4;
			const top = Math.max(8, Math.min(below + box.height <= window.innerHeight - 8 ? below : field.top - box.height - 4, window.innerHeight - box.height - 8));
			for (const [name,value] of [['--proposal-calendar-left',left+'px'],['--proposal-calendar-top',top+'px']]) {
				if (widget.style.getPropertyValue(name) !== value) widget.style.setProperty(name,value);
			}
		}
		function vendorRoots() {
			const roots = [];
			// Only the challenge frame belonging to a page with reCAPTCHA inside THIS form is exempted.
			if (content.querySelector('iframe[src*="/recaptcha/"],.g-recaptcha')) {
				document.querySelectorAll('iframe[src]').forEach(frame => {
					let url; try { url = new URL(frame.src); } catch { return; }
					if (!['www.google.com','www.recaptcha.net'].includes(url.hostname) || !/^\/recaptcha\/(api2|enterprise)\/bframe$/.test(url.pathname)) return;
					let root = frame; while (root.parentElement && root.parentElement !== document.body) root = root.parentElement;
					if (root.parentElement === document.body && root !== overlay && visible(root)) roots.push(root);
				});
			}
			if (lastTimeInput && content.contains(lastTimeInput)) document.querySelectorAll('body > .timeselect').forEach(el => { if (visible(el)) roots.push(el); });
			const calendar = calendarWidget();
			if (calendar && calendar.parentElement === document.body && visible(calendar)) {
				positionCalendar(calendar);
				roots.push(calendar);
			}
			return roots;
		}
		function isolate() {
			if (!state.open) return;
			const allowed = vendorRoots();
			for (const el of document.body.children) {
				if (el === overlay || /^(SCRIPT|STYLE|LINK)$/.test(el.tagName)) continue;
				if (!inertState.has(el)) inertState.set(el, el.inert);
				const next = allowed.includes(el) ? false : true;
				if (el.inert !== next) el.inert = next;
			}
		}
		function lockScroll() {
			const x = window.scrollX, y = window.scrollY;
			const props = ['position','top','left','right','width','overflow','padding-right'];
			const saved = props.map(p => [p, document.body.style.getPropertyValue(p), document.body.style.getPropertyPriority(p)]);
			const htmlOverflow = [document.documentElement.style.getPropertyValue('overflow'),document.documentElement.style.getPropertyPriority('overflow')];
			const smoother = aethos.smoother;
			const paused = smoother?.paused();
			const gap = window.innerWidth - document.documentElement.clientWidth;
			const padding = parseFloat(getComputedStyle(document.body).paddingRight) || 0;
			Object.assign(document.body.style, {position:'fixed',top:`-${y}px`,left:`-${x}px`,right:'0',width:'100%',overflow:'hidden',paddingRight:`${padding + gap}px`});
			document.documentElement.style.overflow = 'hidden';
			smoother?.paused(true);
			return () => {
				saved.forEach(([p,v,priority]) => v ? document.body.style.setProperty(p,v,priority) : document.body.style.removeProperty(p));
				if(htmlOverflow[0]) document.documentElement.style.setProperty('overflow',...htmlOverflow); else document.documentElement.style.removeProperty('overflow');
				smoother?.paused(paused);
				const oldBehavior = document.documentElement.style.scrollBehavior;
				document.documentElement.style.scrollBehavior = 'auto';
				window.scrollTo(x,y);
				document.documentElement.style.scrollBehavior = oldBehavior;
			};
		}
		function requestOpen(trigger) {
			if (!state.ready) {
				if (state.failed) { section.querySelector('.proposal-modal_fallback a')?.focus(); return true; }
				state.requestedTrigger = trigger;
				state.requested = true;
				if (!section.querySelector('.proposal-modal_status')) {
					const status = document.createElement('p'); status.className='proposal-modal_status'; status.setAttribute('role','status'); status.textContent='Loading enquiry form…'; section.append(status);
				}
				return true;
			}
			if (state.pending) return true;
			if (aethos.helpers.promoClosePromise || (document.documentElement.classList.contains('promopop-open') && aethos.helpers.closePromoForProposal)) {
				state.pending = true;
				Promise.resolve(aethos.helpers.promoClosePromise || aethos.helpers.closePromoForProposal()).then(() => {state.pending=false;open(trigger);},()=>{state.pending=false;});
				return true;
			}
			return open(trigger);
		}
		function open(trigger) {
			if (!state.ready || state.open || busy()) return false;
			invoker = trigger || document.activeElement;
			restoreScroll = lockScroll();
			state.open = true;
			overlay.hidden = false;
			document.documentElement.classList.add('proposal-modal-open');
			isolate();
			observer.observe(document.body, {childList:true,subtree:true,attributes:true,attributeFilter:['style','class']});
			title.focus({preventScroll:true});
			section.dispatchEvent(new CustomEvent('proposal-modal:open',{bubbles:true}));
			return true;
		}
		function close() {
			if (!state.open) return;
			// Keep the enclosing modal open while the vendor owns an active CAPTCHA challenge.
			if (vendorRoots().some(el => el.querySelector('iframe[src*="/bframe"]'))) return;
			dismissCalendar();
			state.open = false;
			observer.disconnect();
			overlay.hidden = true;
			document.documentElement.classList.remove('proposal-modal-open');
			inertState.forEach((value,el) => { el.inert = value; }); inertState.clear();
			restoreScroll?.();
			if (isTargetHash()) history.replaceState(history.state,'',location.pathname + location.search);
			if (invoker?.isConnected && !invoker.closest('[inert]')) invoker.focus({preventScroll:true});
			section.dispatchEvent(new CustomEvent('proposal-modal:close',{bubbles:true}));
		}
		function fail() {
			if (state.ready) return;
			clearTimeout(timer);
			// Keep watching: a slow vendor response can still recover after the fallback appears.
			state.failed = true;
			section.querySelector('.proposal-modal_status')?.remove();
			// Leave the original inline source in place, with a verified contact-page fallback.
			if (!section.querySelector('.proposal-modal_fallback')) {
				const p = document.createElement('p'); p.className = 'proposal-modal_fallback'; p.setAttribute('role','status');
				p.append('If the enquiry form does not load, please ');
				const a = document.createElement('a'); a.href = '/contact'; a.textContent = 'contact Aethos'; p.append(a); section.append(p);
			}
		}
		function enhance() {
			if (state.ready || !content.querySelector('form, [id^="tripleseat_embed_form"] :is(input:not([type="hidden"]),select,textarea,button)')) return;
			try {
				overlay = document.createElement('div'); overlay.className = 'proposal-modal'; overlay.hidden = true;
				overlay.innerHTML = '<section class="proposal-modal_panel" role="dialog" aria-modal="true"><header class="proposal-modal_header"><h2 class="proposal-modal_title" tabindex="-1"></h2><button class="proposal-modal_close" type="button" aria-label="Close enquiry form">×</button></header><div class="proposal-modal_body"></div></section>';
				title = overlay.querySelector('h2'); title.id = `${section.id}-modal-title`; title.textContent = heading?.textContent || 'Request a proposal';
				overlay.querySelector('[role="dialog"]').setAttribute('aria-labelledby',title.id);
				scrollBody = overlay.querySelector('.proposal-modal_body');
				// Preserve inherited theme tokens when leaving a themed smooth-content ancestor.
				const styles = getComputedStyle(section);
				for (let i=0;i<styles.length;i++) { const p=styles[i]; if(p.startsWith('--')) overlay.style.setProperty(p,styles.getPropertyValue(p)); }
				document.body.append(overlay);
				scrollBody.append(content);
				section.classList.add('proposal-modal-ready');
				state.ready = true; state.failed = false; clearTimeout(timer); observer.disconnect();
				section.querySelector('.proposal-modal_fallback')?.remove();
				section.querySelector('.proposal-modal_status')?.remove();
				overlay.querySelector('.proposal-modal_close').addEventListener('click',close);
				overlay.addEventListener('pointerdown',e => {backdropDown=e.target===overlay;});
				overlay.addEventListener('pointerup',e => {if(backdropDown && e.target===overlay) close();backdropDown=false;});
				overlay.addEventListener('focusin',e => {
					lastTimeInput=e.target.matches('input.timeselect_input')?e.target:null;
					if(e.target.matches('input.hasDatepicker')) lastDateInput=e.target;
				});
				scrollBody.addEventListener('scroll',() => {
					const calendar=calendarWidget();
					if(calendar&&visible(calendar)){
						const field=lastDateInput.getBoundingClientRect(), area=scrollBody.getBoundingClientRect();
						if(field.bottom<=area.top||field.top>=area.bottom)dismissCalendar();else positionCalendar(calendar);
					}
					if(lastTimeInput) { lastTimeInput.blur(); document.querySelectorAll('body > .timeselect').forEach(el=>{el.style.display='none';}); lastTimeInput=null; }
				},{passive:true});
				document.addEventListener('keydown',e => {
					if(!state.open) return;
					const vendors=vendorRoots();
					if(e.key==='Escape') {
						if(e.defaultPrevented)return;
						const calendar=calendarWidget();
						if(calendar&&visible(calendar)){e.preventDefault();e.stopImmediatePropagation();dismissCalendar();return;}
						if(vendors.length)return;e.preventDefault();close();
					}
					if(e.key==='Tab') {const els=[...focusable(overlay),...vendors.flatMap(focusable)];const index=els.indexOf(document.activeElement);if(!els.length){e.preventDefault();title.focus();}else if(index<0||(!e.shiftKey&&index===els.length-1)||(e.shiftKey&&index===0)){e.preventDefault();els[e.shiftKey?els.length-1:0].focus();}}
				},true);
				document.addEventListener('focusin',e=>{if(state.open&&!overlay.contains(e.target)&&!vendorRoots().some(root=>root.contains(e.target)))title.focus({preventScroll:true});});

				window.addEventListener('hashchange',()=>{if(isTargetHash())requestOpen();else if(state.open)close();});
				const requestedTrigger=state.requestedTrigger, wasRequested=state.requested;
				state.requested=false; state.requestedTrigger=null;
				if(wasRequested || isTargetHash())requestOpen(requestedTrigger);
			} catch(error) {
				originalParent.insertBefore(content,originalNext?.parentNode===originalParent?originalNext:null);
				overlay?.remove();section.classList.remove('proposal-modal-ready');state.ready=false;observer.disconnect();fail();
				console.warn('[Proposal modal] Kept inline after enhancement failed',error);
			}
		}
		document.addEventListener('click',e=>{
			if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
			const action=e.target.closest('a[href],button');
			const trigger=action?.closest('[data-proposal-modal-open]') || e.target.closest('[data-proposal-modal-open]') || action;if(!trigger)return;
			let matches=trigger.dataset.proposalModalOpen===section.id;
			if(!matches&&trigger.matches('a[href]')) {const url=new URL(trigger.href,location.href);try{matches=url.origin===location.origin&&url.pathname===location.pathname&&url.search===location.search&&decodeURIComponent(url.hash.slice(1))===section.id;}catch{}}
			if(matches&&requestOpen(action || trigger)){e.preventDefault();e.stopImmediatePropagation();}
		},true);
		window.addEventListener('resize',()=>{if(state.open)dismissCalendar();});
		observer = new MutationObserver(()=>state.ready?isolate():enhance());
		observer.observe(content,{childList:true,subtree:true});
		timer=setTimeout(fail,15000);
		enhance();
		return state;
	};
	/* PROPOSAL MODAL END */

	aethos.functions.customFormSubmit = function () {
		document.querySelectorAll("form").forEach((form) => {
			if (!form.querySelector("[data-custom-submit='trigger']")) return;

			form.addEventListener("click", (event) => {
				const trigger = event.target.closest("[data-custom-submit='trigger']");
				if (!trigger || !form.contains(trigger)) return;

				const nativeSubmit = form.querySelector("[data-custom-submit='target']");
				if (!nativeSubmit || nativeSubmit.disabled) return;

				event.preventDefault();
				nativeSubmit.click();
			});
		});
	};

	/******/
	/*** CALL FUNCTIONS ***/
	/******/

	if (!aethos.settings.dev.all) {
		return;
	}

	// Booking engine handlers should bind ASAP so early clicks are captured.
	aethos.hotelChampLazy = aethos.hotelChampLazy || { loadPromise: null };
	if (!aethos.hotelChampLazy.bound) {
		aethos.functions.hc();
		aethos.hotelChampLazy.bound = true;
	}

	aethos.anim.smoothScroll();
	aethos.anim.loader();
	aethos.functions.nav();
	aethos.functions.buildDestinationNav();
	aethos.functions.hiddenFormFields();
	aethos.functions.handleCMSLoad();
	aethos.functions.handleCMSFilter();
	aethos.functions.initDateRangePicker();
	aethos.functions.dateRangeFilter();
	aethos.functions.hideEmptySections();
	aethos.functions.updateDestinationSocials();
	aethos.anim.splitText();
	aethos.anim.splitTextBasic();
	aethos.anim.fadeUp();
	aethos.anim.staggerIn();
	aethos.functions.langUpdate();
	// Initialize translation system for split text
	if (aethos.translation) {
		aethos.translation.init();
	}
	aethos.functions.customFormSubmit();
	aethos.anim.filterDrawerOpenClose();
	aethos.anim.HoverTrigger();
	aethos.anim.arch();
	aethos.anim.arch_short();
	aethos.anim.NavImage();
	aethos.anim.loadSliders();
	aethos.anim.headerReveal();
	aethos.anim.values();
	aethos.anim.articleSticky();
	aethos.anim.journalSticky();
	aethos.map.init();
	aethos.anim.loadHero();
	aethos.functions.loadVibes();
	aethos.functions.addExperienceFilterLinks();
	aethos.functions.formatDates();
	aethos.functions.dateSuffixes();
	aethos.anim.clubMemberships();
	aethos.anim.faq();
	aethos.anim.benefits();
	aethos.functions.listingLinks();
	aethos.functions.loadVideos();
	aethos.anim.carousel();
	aethos.functions.patches();
	aethos.functions.retreatOutline();
	aethos.functions.calc();
	aethos.anim.addClubNavHover();
	aethos.functions.modalClose(".lang-switcher_close");
	aethos.functions.modalClose(".booking_close");
	aethos.anim.mblLangSlider();
	aethos.functions.formSubmissionStyling();
	aethos.anim.wellTabsUnderline();
	aethos.functions.clubNav();
	aethos.anim.pageTransition();
	aethos.functions.updateCopyrightYear();
	aethos.functions.observeNavGridChanges();
	aethos.functions.observeBookingToggle();
	aethos.functions.scrollbarWidth();
	aethos.functions.updateFooterLinks();
	aethos.functions.proposalModal();
	aethos.functions.promopop();

	aethos.aethosScriptsLoaded = true; // Confirms external script executed
}
