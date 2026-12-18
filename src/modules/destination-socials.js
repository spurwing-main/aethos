export function initDestinationSocials(root = document, settings = window.aethos.settings) {
	const menu = root.querySelector(".footer_menu.is-socials");

	// check menu exists
	if (!menu) {
		return;
	}

	// check dest has socials
	if (!settings.destinationFacebook && !settings.destinationInstagram) {
		return;
	}

	// remove existing items
	const existingItems = menu.querySelectorAll(".footer_link");
	const existingParent = existingItems[0]?.parentElement;
	if (!existingParent) return;
	existingItems.forEach((item) => {
		item.remove();
	});

	// add new items
	function createSocialLink(href, text) {
		const link = document.createElement("a");
		link.classList.add("footer_link");
		link.href = href;
		link.textContent = text;
		link.target = "_blank";
		link.rel = "noopener";
		return link;
	}

	if (settings.destinationFacebook) {
		const fbLink = createSocialLink(settings.destinationFacebook, "Facebook");
		existingParent.appendChild(fbLink);
	}

	if (settings.destinationInstagram) {
		const igLink = createSocialLink(settings.destinationInstagram, "Instagram");
		existingParent.appendChild(igLink);
	}
}
