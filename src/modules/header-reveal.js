export function forceShowHeader(aethos, show) {
	aethos.nav.headerForcedShown = Boolean(show);
	if (aethos.nav.headerRevealAnim) {
		gsap.set('.header-bar', { clearProps: 'transform' });
		ScrollTrigger.refresh();
	}
}

export function initHeaderReveal(root = document, aethos = window.aethos) {
	if (!aethos.settings.dev.headerReveal || aethos.nav.headerRevealAnim) {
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
}
