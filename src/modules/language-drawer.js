const mounted = new WeakSet();

export function initLanguageDrawer(root = document, aethos = window.aethos) {
	const drawerWrap = root.querySelector(".lang-switcher-mob_drawer-wrap");
	const closeBtn = root.querySelector(".lang-switcher-mob_close");
	const toggleButton = root.querySelector(".lang-switcher-mob_bar"); // Add your toggle button selector

	if (!toggleButton || !drawerWrap || mounted.has(toggleButton)) return;
	mounted.add(toggleButton);

	// GSAP animation timeline for opening
	const openAnimation = gsap
		.timeline({ paused: true })
		.set([drawerWrap], { display: "block" }) // Ensure elements are visible
		.fromTo(
			drawerWrap,
			{ height: 0, opacity: 0 },
			{ height: "10rem", opacity: 1, duration: 0.4, ease: "quart.inOut" },
		)
		.fromTo(
			closeBtn,
			{ opacity: 0 },
			{ opacity: 1, duration: 0.4, ease: "quart.inOut" },
			"<", // Align with previous animation
		);

	// Event listeners
	toggleButton.addEventListener("click", () => {
		if (toggleButton.classList.contains("is-open")) {
			toggleButton.classList.remove("is-open");
			aethos.log("reverse");
			openAnimation.reverse();
		} else {
			toggleButton.classList.add("is-open");

			aethos.log("play");

			openAnimation.play();
		}
	});
}
