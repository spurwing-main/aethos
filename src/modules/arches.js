export function initArch(root = document, aethos = window.aethos) {
	// Get all arch triggers on the page
	let arch_triggers = root.querySelectorAll(".anim-arch_trigger");

	arch_triggers.forEach((trigger) => {
		// Get the clip paths and related elements
		let arch_path = root.querySelector("#shape-arch path");
		let arch_path_bg = root.querySelector("#shape-arch-bg path");
		let arch_arch = trigger.querySelectorAll(".anim-arch_arch");
		let arch_logo = trigger.querySelector(".contact-hero_media-logo");

		if (!arch_path || !arch_path_bg || !arch_arch.length) return;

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
}

export function initShortArch(root = document) {
	/* get all arch triggers on page */
	let arch_triggers = root.querySelectorAll(".anim-arch-short_trigger");
	arch_triggers.forEach((trigger) => {
		let arch_path_short = root.querySelector("#shape-arch-short path"); // short front img SVG clip path - used on Destination Homepage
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
}
