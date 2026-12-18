export function initHiddenFormFields(root = document, settings = window.aethos.settings) {
	const language = (navigator.language || navigator.userLanguage).substring(0, 2);
	for (const field of root.querySelectorAll('input[name="USERLANGUAGE"]')) field.value = language;
	for (const field of root.querySelectorAll('input[name="PAGETITLE"]')) field.value = document.title;
	for (const field of root.querySelectorAll('input[name="PAGEURL"]')) field.value = location.href;

	// Club and destination forms can supply a page-specific override in Webflow.
	if (!settings.destinationSlug) return;
	for (const field of root.querySelectorAll('input[name="PAGEDESTINATION"]')) {
		if (!field.value) field.value = settings.destinationSlug;
	}
}
