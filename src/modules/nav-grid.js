import { debounce } from '../utils/debounce.js';

const mounted = new WeakSet();

export function initNavGridObserver(root = document, aethos = window.aethos) {

	const navGrid = root.querySelector(".nav_bg");

	if (!navGrid || mounted.has(navGrid)) return;
	mounted.add(navGrid);

	// Create a MutationObserver instance with a debounced callback
	const observer = new MutationObserver(
		debounce(() => {
			requestAnimationFrame(() => {
				aethos.log("Refreshing ScrollTrigger");
				ScrollTrigger.refresh();
			});
		}, 500), // Adjust the debounce delay as necessary
	);

	// Function to enable or disable the observer based on viewport size
	const handleViewportChange = (e) => {
		if (e.matches) {
			// Mobile view (<= 767px)
			observer.observe(navGrid, {
				attributes: true,
				attributeFilter: ["style"],
			});
			aethos.log("MutationObserver enabled for .nav_bg on mobile.");
		} else {
			// Disable observer on larger screens
			observer.disconnect();
			aethos.log("MutationObserver disconnected on desktop.");
		}
	};

	// Set up matchMedia for viewport changes
	const mediaQuery = window.matchMedia("(max-width: 767px)");
	mediaQuery.addEventListener("change", handleViewportChange);

	// Initialize observer on load if already in mobile view
	handleViewportChange(mediaQuery);
}
