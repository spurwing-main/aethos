export function menuUnderline(
	menu,
	target,
	underlineWidthProp,
	underlineOffsetProp,
	listClass = "", // class of the list element, needed to disable transitioning
	withTransition = true, // if false, we don't transition
) {
	const menuRect = menu.getBoundingClientRect();
	const targetRect = target.getBoundingClientRect();
	// Calculate the offset relative to the menu
	const offsetX = targetRect.left - menuRect.left;

	// if we are NOT transitioning, disable transition
	// https://medium.com/building-blocks/how-to-skip-css-transitions-with-jquery-e0155d06e82e
	if (!withTransition) {
		const list = menu.querySelector(listClass);
		if (list) {
			list.classList.add("no-transition");
			update();
			list.offsetHeight; // trigger reflow
			list.classList.remove("no-transition");
		} else {
			console.warn("listClass element not found in", menu);
		}
	} else {
		update();
	}

	function update() {
		// Set underline width and position properties
		menu.style.setProperty(underlineWidthProp, `${target.offsetWidth}px`);
		menu.style.setProperty(underlineOffsetProp, `${offsetX}px`);
	}
}
