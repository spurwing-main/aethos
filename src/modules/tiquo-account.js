import { withTiquo } from './tiquo-sdk.js';

const login = '/tiquo/login';
const register = '/tiquo/register';
const events = '/tiquo/services';
export const accountPages = new Map([
	['profile', 'Profile'], ['membership', 'Membership'], ['bookings', 'Orders & bookings'],
	['payment', 'Payment'], ['policies', 'Policies']
]);
const event = '/tiquo/event';
const eventKeys = [
	'flow', 'categoryId', 'tqListing', 'tqDay', 'tqSamples', 'category', 'vibe',
	'dateFrom', 'dateTo', 'tq-destination', 'tq-interest', 'tq-type', 'tq-format'
];

// Only known account pages or an event and its listing context can round-trip. Never
// forward arbitrary URLs, email addresses, OTPs or third-party tracking state.
function eventQuery(params) {
	if (!['flow', 'categoryId'].every(key => /^[\w-]{1,128}$/.test(params.get(key) || ''))) return;
	const query = new URLSearchParams();
	for (const key of eventKeys) {
		for (const value of params.getAll(key)) query.append(key, value);
	}
	return query;
}

function loginLink(path, params) {
	if (path === login || path === register) {
		const target = params.get('returnTo');
		if (accountPages.has(target)) return login + '?returnTo=' + target;
		if (target !== 'event') return login;
		path = event;
	}
	const section = path.split('/').pop();
	if (accountPages.has(section) && path === '/tiquo/' + section) return login + '?returnTo=' + section;
	const query = path === event && eventQuery(params);
	return query ? login + '?returnTo=event&' + query : login;
}

function destination(params) {
	const target = params.get('returnTo');
	if (accountPages.has(target)) return '/tiquo/' + target;
	const query = target === 'event' && eventQuery(params);
	return query ? event + '?' + query : events;
}

function accountMenu(account, path, params) {
	const menu = account.querySelector('details');
	const label = account.querySelector('[data-tq-name]');
	const signIn = account.querySelector('[data-tq-login]');
	const toggle = menu?.querySelector('summary');
	if (!toggle || !signIn || !label) return;
	signIn.href = loginLink(path, params);
	const dismiss = e => {
		if (menu.open && !menu.contains(e.target)) menu.open = false;
	};
	document.addEventListener('click', dismiss);
	document.addEventListener('focusin', dismiss);
	menu.addEventListener('keydown', e => {
		if (menu.open && e.key === 'Escape') {
			menu.open = false;
			toggle.focus();
		}
	});
	return session => {
		const customer = session?.customer;
		const name = [customer?.firstName, customer?.lastName].filter(Boolean).join(' ').trim()
			|| customer?.displayName?.trim() || 'My account';
		if (menu.hidden !== !session || label.textContent !== name) menu.open = false;
		menu.hidden = !session;
		signIn.hidden = !!session;
		if (label.textContent !== name) label.textContent = name;
		toggle.setAttribute('aria-label', name === 'My account' ? name : 'My account, ' + name);
	};
}

// Stop on either entry screen only if the verified account still needs a first name.
// Tiquo creates and links a missing customer profile through updateProfile.
function profileCompletion(form, sdk, proceed) {
	const first = form.querySelector('#tq-first');
	const last = form.querySelector('#tq-last');
	const family = form.querySelector('[data-tq-family]');
	const feedback = form.querySelector('[data-tq-feedback]');
	const button = form.querySelector('[type="submit"]');
	let owner;
	let revision = 0;

	function busy(value) {
		button.disabled = first.readOnly = last.readOnly = value;
		button.textContent = value ? 'Saving…' : 'Save and continue';
	}
	form.addEventListener('submit', async e => {
		e.preventDefault();
		if (form.hidden || button.disabled) return;
		const firstName = first.value.trim();
		if (!firstName) {
			feedback.textContent = 'Enter your first name.';
			first.focus();
			return;
		}
		const request = revision;
		const patch = { firstName };
		if (!family.hidden && last.value.trim()) patch.lastName = last.value.trim();
		feedback.textContent = '';
		busy(true);
		try {
			const result = await sdk.updateProfile(patch);
			// The SDK can also notify the session listener before this promise resolves.
			if (request !== revision) return;
			const customer = result?.data?.customer || result?.customer;
			if (customer?.firstName?.trim()) proceed();
			else feedback.textContent = 'We could not confirm the update. Refresh to check your profile.';
		} catch {
			if (request === revision) feedback.textContent = 'We couldn’t save your details. Please try again.';
		} finally {
			if (request === revision) busy(false);
		}
	});
	return session => {
		const id = session?.user?.id || session?.customer?.id || session;
		if (!session || owner !== id) {
			revision++;
			owner = id;
			form.reset();
			feedback.textContent = '';
			busy(false);
		}
		const missing = session && !session.customer?.firstName?.trim();
		const opening = form.hidden && missing;
		form.hidden = !missing;
		if (missing) {
			family.hidden = !!session.customer?.lastName?.trim();
			if (opening) first.focus();
		} else if (session) proceed();
	};
}

export function initTiquoAccount(scope = document) {
	const account = scope.querySelector('[data-tq-account]');
	const page = scope.querySelector('[data-tq-login-page]');
	const root = account || page;
	if (!root || root.dataset.tqMounted) return;
	root.dataset.tqMounted = 'true';
	const path = location.pathname.replace(/\/$/, '');
	const params = new URLSearchParams(location.search);
	const render = account && accountMenu(account, path, params);
	const form = path === register ? scope.querySelector('form[data-tiquo-form="passwordless-signup"]')
		: path === login && scope.querySelector('form[data-tiquo-form="passwordless-login"]');
	const completion = page?.querySelector('[data-tq-completion]');
	if (form) {
		const switchLink = page?.querySelector('[data-tq-switch]');
		const entry = loginLink(path, params);
		if (switchLink) switchLink.href = path === register ? entry : entry.replace(login, register);
		form.addEventListener('tiquo:otp-sent', () => form.querySelector('[data-tiquo-member="token"]')?.focus());
		// The original native login block predates the /tiquo/ folder.
		const section = form.closest('.tiquo-section');
		for (const link of section?.querySelectorAll('[data-tiquo-logout]') || []) {
			link.dataset.tiquoLogoutRedirect = login;
		}
		const step = form.querySelector('[data-tiquo-passwordless="step-2"]');
		if (step) {
			let change = step.querySelector('[data-tq-change-email]');
			if (!change) {
				change = document.createElement('button');
				change.type = 'button';
				change.dataset.tqChangeEmail = '';
				change.textContent = 'Use a different email';
				step.append(change);
			}
			// A fresh SDK instance clears the pending challenge and retains the return route.
			change.addEventListener('click', () => location.reload());
		}
	}

	// A back/forward-cache snapshot can belong to a previous signed-in customer.
	window.addEventListener('pageshow', e => {
		if (e.persisted) location.reload();
	});
	withTiquo(page || root, '[data-tq-status]', sdk => {
		let redirecting = false;
		function proceed() {
			if (redirecting) return;
			redirecting = true;
			location.replace(destination(params));
		}
		const complete = form && completion && profileCompletion(completion, sdk, proceed);
		sdk.onAuthStateChange(session => {
			render?.(session);
			if (complete) complete(session);
			else if (form && session) proceed();
		});
	});
}
