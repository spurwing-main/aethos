// Function to get URL parameters
export function getParam(name) {
	const params = new URLSearchParams(window.location.search);
	return params.get(name);
}
