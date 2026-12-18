const observed = new WeakSet();

function closeDropdown(event) {
	event.currentTarget.closest('.w-dropdown')?.dispatchEvent(new Event('w-close', { bubbles: true }));
}

export function modalClose(selector, root = document) {
	for (const button of root.querySelectorAll(selector)) {
		button.addEventListener('click', closeDropdown);
		button.addEventListener('touchstart', closeDropdown, { passive: true });
	}
}

export function initDropdownClose(root = document) {
	modalClose('.lang-switcher_close, .booking_close', root);
}

export function initBookingToggle(root = document, aethos = window.aethos) {
	const targetElement = root.querySelector(".booking_dd-toggle");

	if (!targetElement || observed.has(targetElement)) return;
	observed.add(targetElement);

	const observer = new MutationObserver((mutationsList) => {
		mutationsList.forEach((mutation) => {
			if (mutation.attributeName === "class") {
				const isOpen = targetElement.classList.contains("w--open");

				if (window.innerWidth > 767) {
					// Pause GSAP Smooth Scroll on Desktop
					aethos.helpers.pauseScroll(isOpen);
				} else {
					// Disable Scrolling on Mobile
					document.body.style.overflow = isOpen ? "hidden" : "";
					document.body.style.touchAction = isOpen ? "none" : "";
				}
			}
		});
	});

	observer.observe(targetElement, {
		attributes: true,
		attributeFilter: ["class"],
	});
}
