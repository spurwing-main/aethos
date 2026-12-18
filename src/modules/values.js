export function initValues(root = document, aethos = window.aethos) {
	// only run for larger screen
	let mm = gsap.matchMedia();

	// get all values components on page
	let valuesSections = root.querySelectorAll(".values_inner");
	valuesSections.forEach((section) => {
		// dsk list
		let list_dsk = section.querySelector(".values_dsk .values_list");
		// mbl list
		let list_mbl = section.querySelector(".values_mbl .values_list");

		// assemble the component
		if (!list_dsk || !list_mbl) return;
		let values = list_dsk.querySelectorAll(".values_item");
		if (!values.length) return;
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
			const header = root.querySelector(".header");
			const headerOffset = () => {
				if (header) {
					return header.offsetHeight + 32; // Add extra spacing if needed
				} else {
					return 32; // Default offset if header is not present
				}
			};

			/* Click to scroll to each item */
			const clicks = titles.map((title, index) => {
				const scroll = (event) => {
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
				};
				title.addEventListener("click", scroll);
				return () => title.removeEventListener("click", scroll);
			});
			return () => {
				window.removeEventListener("resize", checkContentHeight);
				clicks.forEach(remove => remove());
			};
		});
	});
}
