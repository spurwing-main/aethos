export function initGsap() {
	gsap.registerPlugin(SplitText, ScrollTrigger, ScrollSmoother, ScrollToPlugin);
	gsap.config({ nullTargetWarn: false });
}

export function pauseScroll(aethos, paused = true) {
	aethos.smoother?.paused(paused);
}

export function initSmoothScroll(root = document, aethos = window.aethos) {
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
				// Keep focus in the fixed consent dialog without scrolling to its shadow host.
				const focused = document.activeElement;
				if (focused?.id === "usercentrics-cmp-ui") return false;

				if (focused?.tagName === "HC-IBE") {
					aethos.log('Blocked focus to "hc-ibe"');
					return false;
				}
			},
		});
		// kill smoother on mobile
		return () => {
			if (aethos.smoother) {
				aethos.smoother.kill();
				aethos.smoother = null;
			}
		};
	});
}
