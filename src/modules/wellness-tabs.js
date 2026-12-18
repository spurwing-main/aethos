export function initWellnessTabs(root = document) {
	const tabMenu = root.querySelector(".well-tabs_menu");
	if (!tabMenu) return;

	const tabs = tabMenu.querySelectorAll(".well-tabs_link");
	const dropdownToggleLabel = root.querySelector(".well-tabs_dd-toggle .label-heading");

	function updateUnderline() {
		const activeTab = tabMenu.querySelector(".well-tabs_link.is-active");
		if (!activeTab) return;

		const menuRect = tabMenu.getBoundingClientRect();
		const activeTabRect = activeTab.getBoundingClientRect();
		const offsetX = activeTabRect.left - menuRect.left;

		tabMenu.style.setProperty("--tabs-underline-width", `${activeTabRect.width}px`);
		tabMenu.style.setProperty("--tabs-underline-offset-x", `${offsetX}px`);
	}

	function updateDropdownLabel(tab) {
		const tabLabel = tab.querySelector(".label-heading")?.textContent;
		if (dropdownToggleLabel && tabLabel) {
			dropdownToggleLabel.textContent = tabLabel;
		}
	}

	function setActiveTab(tab) {
		tabs.forEach((t) => t.classList.remove("is-active"));
		tab.classList.add("is-active");
	}

	tabs.forEach((tab) => {
		tab.addEventListener("click", (event) => {
			event.preventDefault();
			const clickedTab = event.target.closest(".well-tabs_link");
			if (!clickedTab) return;

			setActiveTab(clickedTab);
			updateUnderline();
			updateDropdownLabel(clickedTab);
		});
	});

	const initialTab = tabMenu.querySelector(".well-tabs_link.is-active") || tabs[0];
	if (initialTab) {
		setActiveTab(initialTab);
		updateUnderline();
		updateDropdownLabel(initialTab);
	}

	let resizeTimeout;
	window.addEventListener("resize", () => {
		clearTimeout(resizeTimeout);
		resizeTimeout = setTimeout(updateUnderline, 100);
	});
}
