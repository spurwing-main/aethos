export function getProp(name, element = document.documentElement) {
	const value = getComputedStyle(element).getPropertyValue(name).trim();
	if (!value) console.warn('CSS property "' + name + '" not found on the element.');
	return value;
}
