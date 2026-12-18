export function initClubMemberships(root = document, aethos = window.aethos) {
	//only animate on tablet and above
	let mm = gsap.matchMedia();
	// get all sections on page
	let sections = root.querySelectorAll(".c-memberships");

	const clubNavTop = root.querySelector(".club-nav_top");

	sections.forEach((section) => {
		// get sticky image container
		const imgContainer = section.querySelector(".memberships_img-sticky");
		const header = section.querySelector(".memberships_header");
		const sectionParent = section.closest(".s-memberships");
		if (!imgContainer || !header || !sectionParent) return;
		const paddingBottom = gsap.getProperty(sectionParent, "paddingBottom");

		// get all items
		let items = section.querySelectorAll(".memberships-item");
		items.forEach((item, index) => {
			const img = item.querySelector(".memberships-item_img-wrap");
			if (!img) return;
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
}
