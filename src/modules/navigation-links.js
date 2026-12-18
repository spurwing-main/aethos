function closeDestinations(event) {
	const dropdown = event.currentTarget.closest('.nav-link_dd');
	event.currentTarget.closest('.nav-link_dd-content')?.classList.remove('w--open');
	dropdown?.querySelector('.w-dropdown-toggle')?.classList.remove('w--open');
}

export function initNavigationLinks(root = document) {
	for (const back of root.querySelectorAll('.nav-dests_back')) {
		back.addEventListener('click', closeDestinations);
	}

	// convert any capitalised block IDs to lowercase - since we are using the Heading field of destination blocks to power section IDs
	root.querySelectorAll(".s-dest-block[id]").forEach((el) => {
		let originalId = el.id;
		let snakeCaseId = originalId
			.replace(/\s+/g, "_") // Replace spaces with underscores
			.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`) // Convert capitals to _lowercase
			.replace(/^_/, ""); // Remove leading underscore if necessary

		if (originalId !== snakeCaseId) {
			el.id = snakeCaseId;
		}
	});
}
