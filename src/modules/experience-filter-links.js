export function initExperienceFilterLinks(root = document) {
	const blocks = root.querySelectorAll("[aethos-experience-category]");

	blocks.forEach((block) => {
		// Get the filter slug(s) and destination slug
		let experienceCategories = block.getAttribute("aethos-experience-category");
		const destinationSlug = block.getAttribute("aethos-destination-slug");

		// Check if the filter slug or destination slug are missing or empty
		if (!experienceCategories || !destinationSlug) {
			console.warn("Missing filter or destination slug for block:", block);
			return; // Skip this block if either attribute is missing
		}

		// Find the button within the block
		const button = block.querySelector(".button .button_link");
		if (!button) {
			console.warn("No button found in block:", block);
			return; // Skip if no button is found
		}

		// Process categories - split by comma, trim, and limit to 3 categories
		let categoriesArray = experienceCategories
			.split(",")
			.map((cat) => cat.trim())
			.slice(0, 3);

		// Encode each category for URL and join with commas
		const encodedCategories = categoriesArray.map((cat) => encodeURIComponent(cat)).join("%2C");

		// Set the button href with the correct link
		try {
			button.href = `/destinations/${destinationSlug}/all-experiences?category=${encodedCategories}`;
		} catch (error) {
			console.error("Error setting href for button:", error);
		}
	});
}
