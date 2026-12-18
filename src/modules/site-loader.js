import { persistentStorage } from '../utils/storage.js';
import { getParam } from '../utils/url.js';

export function shouldRunSiteLoader(aethos, { loaderEl } = {}) {
	const loader = loaderEl || document.querySelector(".site-loader");
	if (!loader) return false;

	const urlParams = new URLSearchParams(window.location.search);
	const forceLoader = urlParams.has("forceLoader");
	const suppressLoader = urlParams.has("suppressLoader");

	const siteLoaderEnabled = aethos?.settings?.siteLoader === "enabled";

	if (aethos.recovered) return false;
	const lastVisit = persistentStorage.getItem("aethos_last_visit");
	const lastVisitMs = lastVisit ? Number.parseInt(lastVisit, 10) : NaN;
	const hasRecentVisit =
		Number.isFinite(lastVisitMs) && Date.now() - lastVisitMs < 30 * 60 * 1000; // 30 minutes in ms

	if (!forceLoader && (suppressLoader || !siteLoaderEnabled || hasRecentVisit)) return false;
	return true;
}

export function initSiteLoader(root = document, aethos = window.aethos) {
	if (aethos.loader?.isActive) return;
	aethos.loader = aethos.loader || {};
	aethos.loader.isActive = false;

	let loader = root.querySelector(".site-loader");
	if (!loader) {
		return;
	}

	if (!aethos.helpers.shouldRunSiteLoader({ loaderEl: loader })) {
		aethos.log("Page loader not running");
		// Store current visit time
		persistentStorage.setItem("aethos_last_visit", Date.now().toString());
		/* if the hero has a video (which we determine by the presence of a vimeo id), make the loader delay a bit to allow the video to load and avoid flash of unstyled content */
		const heroVideo = root.querySelector(
			".section-hero-home [aethos-vimeo-id]:not([aethos-vimeo-id=''])",
		);
		gsap.to(loader, { autoAlpha: 0, duration: 0.6, delay: heroVideo ? 1 : 0.2 });
		return;
	}

	// mark loader active and notify listeners
	aethos.loader.isActive = true;
	document.dispatchEvent(new CustomEvent("aethos:loaderStart"));

	// hide HC
	aethos.functions.showHC(false);

	// Store current visit time
	persistentStorage.setItem("aethos_last_visit", Date.now().toString());

	// Startup can succeed even if the separate Lottie file never arrives.
	let intro;
	const recoveryTimer = setTimeout(recoverIntro, 8000);
	function recoverIntro() {
		if (!aethos.loader.isActive) return;
		intro?.kill();
		gsap.set(".header-bar", { y: 0 });
		gsap.set(".section-hero-home, .hero-home_content", { autoAlpha: 1 });
		finishIntro();
	}

	requestAnimationFrame(() => {
		if (aethos.loader.isActive) aethos.helpers.pauseScroll(true);
	});

	let header = root.querySelector(".header");
	let lottie_container = root.querySelector(".site-loader_lottie");
	let header_logo_wrap = header?.querySelector(".header-bar_logo-wrap");
	let header_logo = header?.querySelector(".header-bar_middle svg.logo");
	let header_bar_inner = header?.querySelector(".header-bar_inner");

	// Check if any required element is missing
	if (!header || !lottie_container || !header_logo_wrap || !header_logo ||
		!header_bar_inner || typeof window.lottie?.loadAnimation !== 'function') {
		console.warn("One or more required elements are missing. Exiting...");
		recoverIntro();
		return;
	}

	let loader_lottie = lottie.loadAnimation({
		container: lottie_container,
		renderer: "svg",
		loop: false,
		autoplay: false,
		path: "https://cdn.prod.website-files.com/668fecec73afd3045d3dc567/67a389b78b1e2fe99b624193_aethoslogo_Siteloader_v4.json",
	});

	function runIntro() {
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

		gsap.set(".site-loader_img-clip", { display: "none" });
		gsap.set(lottie_container, { autoAlpha: 0 });

		loader_lottie.addEventListener("data_failed", recoverIntro);
		loader_lottie.addEventListener("DOMLoaded", () => {
			if (!aethos.loader.isActive || intro) return;
			const totalFrames = loader_lottie.totalFrames;

			const startFrameParamRaw =
				getParam("siteLoaderStartFrame") || undefined;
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
			const revealAt = remainingDuration + 0.75;

			// only play lottie until a certain point, defined by lottiePausePercent
			const pauseFrame = Math.round((totalFrames - 1) * lottiePausePercent);

			console.log(
				`Site loader v2: startFrame=${startFrame}, startProgress=${(startProgress * 100).toFixed(
					2,
				)}%, remainingDuration=${remainingDuration.toFixed(2)}, revealAt=${revealAt.toFixed(2)}`,
			);

			// pause at the desired start point, then fade in, then play
			loader_lottie.goToAndStop(startFrame, true);

			const tl = gsap.timeline({ paused: true, onComplete: finishIntro });
			intro = tl;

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
				revealAt,
			);

			// show content
			tl.to(
				".hero-home_content",
				{ autoAlpha: 1, duration: 1.5, ease: "power4.inOut" },
				revealAt - 0.25,
			);

			// bring in header buttons
			tl.to(".header-bar", { y: 0, duration: 1.5, ease: "power4.inOut" }, revealAt - 0.25);

			tl.to(loader, { autoAlpha: 0, duration: 0.5, ease: "power2.out" }, revealAt);

			tl.play();
		});
	}

	aethos.log("Page loader running (v2)");
	runIntro();

	// enable scrolling
	function finishIntro() {
		if (!aethos.loader.isActive) return;
		clearTimeout(recoveryTimer);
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
}
