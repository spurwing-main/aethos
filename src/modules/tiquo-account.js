import { withTiquo } from './tiquo-sdk.js';

const login = '/tiquo/login';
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

// Only an event and its listing context can round-trip through login. Never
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

export function initTiquoAccount(scope = document) {
	const account = scope.querySelector('[data-tq-account]');
	const page = scope.querySelector('[data-tq-login-page]');
	const root = account || page;
	if (!root || root.dataset.tqMounted) return;
	root.dataset.tqMounted = 'true';
	const path = location.pathname.replace(/\/$/, '');
	const params = new URLSearchParams(location.search);
	const render = account && accountMenu(account, path, params);
	const form = path === login && scope.querySelector('form[data-tiquo-form="passwordless-login"]');
	if (form) {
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
	withTiquo(root, '[data-tq-status]', sdk => {
		let redirecting = false;
		sdk.onAuthStateChange(session => {
			render?.(session);
			if (form && session && !redirecting) {
				redirecting = true;
				location.replace(destination(params));
			}
		});
	});
}
