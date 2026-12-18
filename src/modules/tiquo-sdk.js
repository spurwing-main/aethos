// Wait independently of site startup, including when the deferred SDK is late.
const pending = new WeakSet();
export function withTiquo(root, statusSelector, mount) {
	if (pending.has(root)) return;
	pending.add(root);
	const status = root.querySelector(statusSelector);
	let finished = false;
	let poll;
	const timeout = setTimeout(fail, 8000);

	function finish() {
		finished = true;
		clearTimeout(poll);
		clearTimeout(timeout);
		pending.delete(root);
	}

	function fail(error) {
		finish();
		// The profile's normal status lives inside the signed-in panel.
		// Report failure outside that panel without changing its visibility.
		let message = status;
		if (status?.closest('[data-tiquo-show]')) {
			message = document.createElement('p');
			message.setAttribute('role', 'status');
			root.prepend(message);
		}
		if (message) message.textContent = 'Tiquo could not load. Refresh to try again.';
		if (error) console.error('[Tiquo] Could not start.', error);
	}

	function connect() {
		const sdk = window.Tiquo;
		if (typeof sdk?.ready !== 'function') {
			poll = setTimeout(connect, 100);
			return;
		}
		try {
			sdk.ready(() => {
				if (finished) return;
				finish();
				if (!root.isConnected) return;
				try {
					if (typeof sdk.onAuthStateChange !== 'function') throw new Error('Missing auth listener');
					mount(sdk);
				} catch (error) {
					fail(error);
				}
			});
		} catch (error) {
			fail(error);
		}
	}
	connect();
}
