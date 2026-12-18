export function initArticleSticky(root = document, aethos = window.aethos) {
	let mm = gsap.matchMedia();
	mm.add(`(min-width: ${aethos.breakpoints.mbl + 1}px)`, () => {
		// only make sticky on large screens
		let parents = root.querySelectorAll(
			".article-grid:not(.w-condition-invisible)", // exclude any sections that are unused/hidden
		);

		parents.forEach((parent) => {
			let gsap_section = gsap.utils.selector(parent);

			let child = gsap_section(".article-sticky:not(.w-condition-invisible)"); // exclude any sticky quotes/imgs that are unused/hidden
			if (!child.length) return;
			ScrollTrigger.create({
				trigger: parent,
				start: "top 32px", // annoyingly doesn't seem possible to set this in rem
				end: () => `${parent.offsetHeight - child[0].offsetHeight}px 0px`,
				pin: child,
				invalidateOnRefresh: true,
				pinSpacing: false,
			});
		});
	});
}

export function initJournalSticky(root = document, aethos = window.aethos) {
	let mm = gsap.matchMedia();
	mm.add(`(min-width: ${aethos.breakpoints.mbl + 1}px) and (min-height: 651px)`, () => {
		// only make sticky on large screens

		// get sticky cards. We have already done the logic in CSS to identify the ones to be restyled as large, so we hook off a CSS variable rather than doing all this logic again
		let cards = root.querySelectorAll(".journal-card");
		let sticky_cards = []; // cards to make sticky
		cards.forEach((card) => {
			if (
				getComputedStyle(card).getPropertyValue("--c--journal-card--type") == "large" &&
				!card.getAttribute("data-scrollTrigger-processed")
			) {
				sticky_cards.push(card);
				card.setAttribute("data-scrollTrigger-processed", "true"); // tracking if we've already processed this card
			}
		});

		sticky_cards.forEach((card) => {
			let card_wrapper = card.closest(".journal-grid_item");
			ScrollTrigger.create({
				trigger: card_wrapper,
				start: "top 32px", // annoyingly doesn't seem possible to set this in rem
				end: () => `${card_wrapper.offsetHeight - card.offsetHeight}px 0px`,
				pin: card,
				invalidateOnRefresh: true,
				pinSpacing: false,
			});
		});
		return () => {
			for (const card of sticky_cards) card.removeAttribute("data-scrollTrigger-processed");
		};
	});
}
