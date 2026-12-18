// Privacy settings can block access even to the storage properties themselves.
function optionalStorage(key) {
	return {
		getItem(name) { try { return window[key].getItem(name); } catch { return null; } },
		setItem(name, value) { try { window[key].setItem(name, value); } catch {} },
		removeItem(name) { try { window[key].removeItem(name); } catch {} },
	};
}
export const persistentStorage = optionalStorage("localStorage");
export const tabStorage = optionalStorage("sessionStorage");
