const mounted = new WeakSet();

export function initNavigation(root = document, aethos = window.aethos) {
	// nav button
	const navBtn = root.querySelector(".nav-btn");
	if (!navBtn || mounted.has(navBtn)) return;

	// Elements - main nav
	const global_elements = {
		nav: root.querySelector(".nav"),
		bg: root.querySelector(".nav_bg"),
		bar: root.querySelector(".header-bar"),
		overlay: root.querySelector(".nav_links-overlay"),
		content1: root.querySelector(".nav_grid"),
		content2: root.querySelector(".nav_grid-secondary"),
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
		document.body.classList.remove(classes.global, classes.dest, classes.club);
		aethos.nav.closeSubnav?.();
		aethos.nav.headerForcedShown = false;
		aethos.nav.isNavOpen = false;
		// turn on scroll
		aethos.helpers.pauseScroll(false);
	};

	mounted.add(navBtn);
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
}
