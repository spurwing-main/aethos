import { createSevenRoomsUrl } from './sevenrooms.js';
import { hotelchampOptions, searchHotelchamp } from './hotelchamp.js';

export function mountBookingService(
	root,
	{
		background,
		properties,
		restaurants,
		hotelchamp,
		sevenRoomsConsent,
		navigateFrame = (frame, url) => {
			frame.src = url;
		},
		hotelchampOpenTimeout = 7000,
	},
) {
	const dialog = root.querySelector('dialog');
	const heading = dialog.querySelector('h2');
	const status = dialog.querySelector('[role="status"]');
	const close = dialog.querySelector('[data-close]');
	if (!close.hasAttribute('aria-label'))
		close.setAttribute('aria-label', close.textContent.trim() || 'Close booking service');
	const retry = dialog.querySelector('[data-retry]');
	const contactLink = dialog.querySelector('[data-contact]');
	const frame = dialog.querySelector('iframe');
	const actions = dialog.querySelector('.mbm-service-actions');
	const fallback = root.ownerDocument.createElement('div');
	fallback.className = 'mbm-service-fallback';
	const spinner = root.ownerDocument.createElement('span');
	spinner.className = 'mbm-service-spinner';
	spinner.setAttribute('aria-hidden', 'true');
	spinner.hidden = true;
	status.before(fallback);
	fallback.append(spinner, status, actions);
	const backgroundElements = Array.isArray(background) ? background : [background];
	const continueLink = root.ownerDocument.createElement('a');
	continueLink.dataset.sevenroomsContinue = '';
	continueLink.textContent = 'Continue on SevenRooms';
	let active;
	function setStatus(message, canRetry) {
		status.textContent = message;
		status.hidden = !message;
		retry.hidden = !canRetry;
	}
	function showServiceDialog(session) {
		if (dialog.open) return;
		session.wasInert = backgroundElements.map((element) => element.inert);
		backgroundElements.forEach((element) => {
			element.inert = true;
		});
		root.dataset.active = session.type;
		dialog.showModal();
		close.focus({ preventScroll: true });
	}
	function releaseServiceDialog(session) {
		if (!session.wasInert) return false;
		dialog.close();
		delete root.dataset.active;
		backgroundElements.forEach((element, index) => {
			element.inert = session.wasInert[index];
		});
		session.wasInert = null;
		return true;
	}
	function dismiss() {
		if (!active) return;
		const session = active;
		active = null;
		session.controller?.abort();
		session.unwatch?.();
		clearTimeout(session.timer);
		frame.removeAttribute('src');
		frame.removeAttribute('data-mbm-frame-ready');
		frame.hidden = true;
		spinner.hidden = true;
		continueLink.removeAttribute('href');
		continueLink.remove();
		contactLink.removeAttribute('href');
		contactLink.hidden = true;
		status.textContent = '';
		releaseServiceDialog(session);
		session.opener?.focus({ preventScroll: true });
	}
	const fallbackMessage =
		"If the booking form doesn't appear, go directly to SevenRooms or contact the restaurant.";
	function setRestaurantFallbacks(visible, pending = false) {
		const focused = root.ownerDocument.activeElement;
		fallback.hidden = !visible;
		spinner.hidden = !pending;
		contactLink.hidden = !contactLink.hasAttribute('href');
		frame.toggleAttribute('data-mbm-frame-ready', !visible);
		setStatus(visible ? fallbackMessage : '', false);
		if (!visible && (focused === continueLink || focused === contactLink))
			close.focus({ preventScroll: true });
	}
	function clearRestaurantFrame() {
		const focused = root.ownerDocument.activeElement;
		frame.removeAttribute('src');
		frame.hidden = true;
		setRestaurantFallbacks(true);
		if (focused === frame) continueLink.focus({ preventScroll: true });
	}
	function startRestaurant(session) {
		continueLink.href = session.url;
		contactLink.before(continueLink);
		if (sevenRoomsConsent?.isGranted() !== true) {
			clearRestaurantFrame();
			return;
		}

		setRestaurantFallbacks(true, true);
		const controller = new AbortController();
		session.controller = controller;
		const listenerOptions = { signal: controller.signal };
		const providerOrigin = new URL(session.url).origin;
		let frameLoaded = false;
		let providerOpened = false;
		const activeFrame = () => active === session && !controller.signal.aborted && frame.hasAttribute('src');
		function showReadyFrame() {
			if (!frameLoaded || !providerOpened) return;
			clearTimeout(session.timer);
			providerOpened = false;
			setRestaurantFallbacks(false);
		}
		function failed() {
			if (active !== session || controller.signal.aborted) return;
			controller.abort();
			clearTimeout(session.timer);
			clearRestaurantFrame();
		}
		window.addEventListener(
			'message',
			(event) => {
				if (
					!activeFrame() ||
					!sevenRoomsConsent.isGranted() ||
					event.source !== frame.contentWindow ||
					event.origin !== providerOrigin ||
					!event.data ||
					typeof event.data !== 'object' ||
					event.data.topic !== 'open'
				)
					return;
				providerOpened = true;
				showReadyFrame();
			},
			listenerOptions,
		);
		frame.addEventListener(
			'load',
			() => {
				if (!activeFrame() || frame.contentDocument?.URL === 'about:blank') return;
				if (frameLoaded && !providerOpened) setRestaurantFallbacks(true);
				frameLoaded = true;
				showReadyFrame();
			},
			listenerOptions,
		);
		frame.addEventListener('error', failed, listenerOptions);
		session.unwatch = sevenRoomsConsent.watch(() => {
			if (active !== session || sevenRoomsConsent.isGranted()) return;
			controller.abort();
			clearTimeout(session.timer);
			clearRestaurantFrame();
		});
		try {
			navigateFrame(frame, session.url);
			frame.hidden = false;
			session.timer = setTimeout(() => {
				if (activeFrame()) setRestaurantFallbacks(true);
			}, 10000);
		} catch {
			failed();
		}
	}
	async function openHotel(session, isRetry) {
		session.controller?.abort();
		session.unwatch?.();
		clearTimeout(session.timer);
		const controller = new AbortController();
		session.controller = controller;
		function showFailure(message) {
			if (active !== session || controller.signal.aborted || session.providerOpen) return;
			if (!dialog.open && document.querySelector('dialog:modal')) {
				dismiss();
				return;
			}
			fallback.hidden = false;
			setStatus(message, true);
			showServiceDialog(session);
		}
		session.unwatch = hotelchamp.watch((visible) => {
			if (active !== session || controller.signal.aborted) return;
			if (visible) {
				session.providerOpen = true;
				session.payload = null;
				clearTimeout(session.timer);
				if (releaseServiceDialog(session)) hotelchamp.focusOverlay();
			} else if (session.providerOpen) {
				dismiss();
			}
		});
		if (active !== session || session.providerOpen) return;
		session.timer = setTimeout(() => {
			showFailure('Hotelchamp did not confirm that it opened. Try again or close this window.');
		}, hotelchampOpenTimeout);
		try {
			const options = hotelchampOptions(session.payload, properties);
			await searchHotelchamp(options, hotelchamp, { signal: controller.signal, retry: isRetry });
		} catch {
			if (!controller.signal.aborted) {
				clearTimeout(session.timer);
				showFailure('We could not open Hotelchamp. Try again or close this window.');
			}
		}
	}
	function isBusy() {
		return Boolean(active) || hotelchamp.isOpen();
	}
	close.addEventListener('click', dismiss);
	dialog.addEventListener('cancel', (event) => {
		event.preventDefault();
		dismiss();
	});
	retry.addEventListener('click', () => {
		if (active?.type !== 'stay' || retry.hidden) return;
		releaseServiceDialog(active);
		active.opener?.focus({ preventScroll: true });
		void openHotel(active, true);
	});
	return {
		isBusy,
		open(payload, { opener, contact = null }) {
			if (isBusy() || document.querySelector('dialog:modal')) return false;
			const session = { type: payload.type, opener };
			if (payload.type === 'stay') {
				if (!hotelchampOptions(payload, properties)) return false;
				const { destinationKey, propertyId, checkIn, checkOut } = payload;
				session.payload = { destinationKey, propertyId, checkIn, checkOut };
				heading.textContent = 'Hotel booking';
			} else if (payload.type === 'restaurant') {
				session.url = createSevenRoomsUrl(payload, restaurants);
				if (!session.url) return false;
				heading.textContent = 'Restaurant booking';
				if (contact) {
					contactLink.href = contact.url;
					contactLink.textContent = contact.label;
					contactLink.hidden = false;
				}
			} else {
				return false;
			}
			active = session;
			if (session.type === 'stay') {
				void openHotel(session, false);
			} else {
				showServiceDialog(session);
				startRestaurant(session);
			}
			return true;
		},
	};
}
