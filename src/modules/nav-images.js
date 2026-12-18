const mounted = new WeakSet();

export function initNavImages(root = document) {
	const navLinkTriggers = root.querySelectorAll(".anim-nav-img_trigger[data-link-id]");
	const navLinkImgs = root.querySelectorAll(".anim-nav-img_target[data-link-id]");
	const navLinkImgDefault = root.querySelector(".nav_img-wrap.is-default");
	if (navLinkImgDefault) {
		navLinkImgDefault?.classList.add("is-active");
	}

	navLinkTriggers.forEach((link) => {
		if (mounted.has(link)) return;
		mounted.add(link);
		link.addEventListener("mouseenter", () => {
			const linkId = link.getAttribute("data-link-id");
			let imageFound = false;

			navLinkImgs.forEach((img) => {
				if (img.getAttribute("data-link-id") === linkId) {
					img.classList.add("is-active");
					imageFound = true;
				} else {
					img.classList.remove("is-active");
				}
			});

			// Toggle default image visibility
			navLinkImgDefault?.classList.toggle("is-active", !imageFound);
		});

		link.addEventListener("mouseleave", () => {
			navLinkImgs.forEach((img) => img.classList.remove("is-active"));
			navLinkImgDefault?.classList.add("is-active");
		});
	});
}
