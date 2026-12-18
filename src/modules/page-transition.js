import { persistentStorage } from '../utils/storage.js';

// The demo is one Club journey, even when a listing filters by destination.
const isTiquoPage = pathname => /^\/tiquo(?:\/|$)/.test(pathname);

// The Webflow footer owns persisted pageshow restoration. A cached page retains
// this listener and must not be mounted again on Back or Forward.
export function initPageTransition(root = document, aethos = window.aethos) {
	// clear localstorage - we use this to track whether we show second half of transition on a page load
	if (aethos.transition?.bound) return;
	persistentStorage.setItem("aethos_transition", "false");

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
	aethos.transition.element = root.querySelector(".page-transition");
	if (!aethos.transition.element || !window.lottie) return;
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
	aethos.transition.bound = true;
	const prefetchedLinks = new Set();

	// Add prefetch link to the head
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
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
			return;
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
			const fromTiquo = isTiquoPage(window.location.pathname);
			const currentTheme = fromTiquo ? "club" : aethos.settings.theme || "default";
			const currentDestination = aethos.settings.destinationSlug || "default";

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

			// Keep destination transitions on the main site. Demo links only compare themes.
			const destinationChanged = !fromTiquo && !isTiquoPage(destinationUrl.pathname)
				&& currentDestination !== targetDestination;
			if (currentTheme !== targetTheme || destinationChanged) {
				playPageTransition(currentTheme, targetTheme, () => {
					aethos.log("Navigating with transition:", destinationUrl.href);
					persistentStorage.setItem("aethos_transition", "true");
					setTimeout(() => {
						window.location.assign(destinationUrl.href);
					}, 0);
				});
			} else {
				aethos.log("Navigating without transition:", destinationUrl.href);
				persistentStorage.setItem("aethos_transition", "false");
				setTimeout(() => {
					window.location.assign(destinationUrl.href);
				}, 0);
			}
		}
	});

	function getThemeAndDestinationFromUrl(pathname, searchParams) {
		if (isTiquoPage(pathname) || pathname.startsWith("/club")) {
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
}
