let restore;

export function lockScrollIOS() {
	if (restore) return;
	const { scrollX, scrollY } = window;
	const { style } = document.body;
	const previous = ['position', 'top', 'left', 'right', 'width'].map(name =>
		[name, style.getPropertyValue(name), style.getPropertyPriority(name)],
	);
	const { dataset } = document.documentElement;
	const oldLock = dataset.scrollLock;
	dataset.scrollLock = String(scrollY);
	Object.assign(style, { position: 'fixed', top: '-' + scrollY + 'px', left: '0', right: '0', width: '100%' });
	restore = () => {
		for (const [name, value, priority] of previous) {
			if (value) style.setProperty(name, value, priority);
			else style.removeProperty(name);
		}
		if (oldLock === undefined) delete dataset.scrollLock;
		else dataset.scrollLock = oldLock;
		window.scrollTo(scrollX, scrollY);
	};
}

export function unlockScrollIOS() {
	restore?.();
	restore = null;
}
