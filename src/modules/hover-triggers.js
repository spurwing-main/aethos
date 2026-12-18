export function initHoverTriggers(root = document) {
	const hover_triggers = root.querySelectorAll(".hover-trigger");
	hover_triggers.forEach((trigger) => {
		const parent = trigger.closest(".hover-trigger-parent");
		if (!parent) return;
		trigger.addEventListener("mouseover", function () {
			trigger.classList.add("is-active");
			parent.classList.add("is-child-active");
		});
		trigger.addEventListener("mouseout", function () {
			trigger.classList.remove("is-active");
			parent.classList.remove("is-child-active");
		});
	});
}
