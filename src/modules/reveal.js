export function initFadeUp(root = document) {
	const getAnimAttr = (el, attr, defaultValue) => {
		const value = el.getAttribute(attr);
		return value !== null ? parseFloat(value) : defaultValue;
	};

	// For elements that are their own trigger
	const self_targets = root.querySelectorAll(".anim_fade-up_self");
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
	const triggers = root.querySelectorAll(".anim_fade-up_trigger");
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
}

export function initStagger(root = document) {
	/* get all stagger sections on page */
	/* we use a wrapper section to help us associate trigger to items easily, ie where the trigger is not necessarily a parent of the animated items */
	let stagger_sections = root.querySelectorAll(".anim-stagger-in_sect");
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

		gsap.set(items, { y: 20 });

		tl.to(items, { y: 0, duration: 0.5, stagger: 0.25 });
		tl.to(items, { autoAlpha: 1, duration: 2, stagger: 0.25 }, "<"); // opacity anim is slightly longer
	});
}
