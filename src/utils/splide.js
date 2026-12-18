export function setSplideDefaults() {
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
}

// Looping carousels share the site defaults, with their own transport controls.
export function mountCarousel(element, options, beforeMount) {
	const instance = new Splide(element, {
		type: 'loop',
		perPage: 1,
		perMove: 1,
		autoplay: false,
		pagination: false,
		arrows: true,
		drag: true,
		...options,
	});
	beforeMount?.(instance);
	instance.mount();
	return instance;
}
