import { accountPages } from './tiquo-account.js';
import { withTiquo } from './tiquo-sdk.js';

function element(tag, text, className) {
	const node = document.createElement(tag);
	if (text) node.textContent = text;
	if (className) node.className = className;
	return node;
}

function link(text, path) {
	const a = element('a', text);
	a.href = path;
	return a;
}

function sidebar(page) {
	const nav = element('nav', '', 'tqm-nav');
	nav.setAttribute('aria-label', 'Account');
	for (const [slug, title] of accountPages) {
		const a = link(title, '/tiquo/' + slug);
		if (slug === page) a.setAttribute('aria-current', 'page');
		nav.append(a);
	}
	const logout = element('button', 'Sign out');
	logout.type = 'button';
	logout.dataset.tiquoLogout = '';
	logout.dataset.tiquoLogoutLoading = 'Signing out…';
	logout.dataset.tiquoLogoutRedirect = '/tiquo/login';
	nav.append(logout);
	nav.hidden = true;
	return nav;
}

function date(value, timeZone = 'UTC', time = false) {
	if (!value) return '';
	if (time && /^\d{1,2}:\d{2}/.test(value)) return value.split(':').slice(0, 2).join(':').padStart(5, '0');
	const number = Number(value);
	const when = Number.isFinite(number) ? new Date(number < 1e10 ? number * 1000 : number) : new Date(value);
	if (!Number.isFinite(when.getTime())) return '';
	try {
		const options = time ? { hour: '2-digit', minute: '2-digit' } : { dateStyle: 'medium' };
		return when.toLocaleString('en-GB', { ...options, timeZone: timeZone || 'UTC' });
	} catch {
		return '';
	}
}

function money({ currency, total }) {
	if (!currency || total == null || !Number.isFinite(Number(total))) return '';
	try {
		return Number(total).toLocaleString('en-GB', { style: 'currency', currency });
	} catch {
		return '';
	}
}

const join = values => values.filter(Boolean).join(' · ');
const label = value => typeof value === 'string' ? value : value?.name;
const items = record => (record.items || []).map(label).filter(Boolean).join(', ');

function card(title, status, ...lines) {
	const block = element('article', '', 'tqm-card');
	if (status) block.append(element('p', String(status).replaceAll('_', ' '), 'tqm-status'));
	block.append(element('h3', title));
	for (const line of lines) if (line) block.append(element('p', line));
	return block;
}

function booking(item) {
	const { location, timezone, bookingNumber, startTime, endTime } = item;
	const managed = item.customerActions?.cancellationBlockedReason === 'managed_by_venue';
	const day = date(item.date || startTime, timezone);
	const end = date(endTime, timezone);
	const times = [date(startTime, timezone, true), date(endTime, timezone, true)].filter(Boolean);
	const schedule = day && end && day !== end ? day + ' – ' + end : join([day, times.join(' – ')]);
	return card(item.serviceCategoryName || item.serviceName || items(item) || 'Booking', item.status,
		schedule, join([label(location?.venue), label(location?.sublocation)]),
		bookingNumber && 'Booking ' + bookingNumber,
		managed && 'Contact the venue directly to change this booking.');
}

function order(item) {
	return card(item.orderNumber ? 'Order ' + item.orderNumber : 'Order', item.paymentStatus || item.status,
		items(item), join([date(item.createdAt), money(item)]));
}

function membership(item) {
	const start = date(item.startDate);
	const renewal = date(item.renewalDate);
	const end = date(item.endDate);
	return card(item.name || 'Membership', item.status, start && 'Start date · ' + start,
		renewal ? 'Renewal · ' + renewal : end && 'End date · ' + end);
}

function policy(item) {
	const details = element('details', '', 'tqm-card');
	details.append(element('summary', item.title || 'Policy'), element('p', item.content));
	return details;
}

async function fetchPanel(sdk, key, options) {
	switch (key) {
		case 'membership': {
			const { memberships } = await sdk.getMemberships();
			const current = memberships.filter(item => item.status === 'active' || (!item.status && item.isCurrent));
			return { rows: current.map(membership), empty: 'You have no active membership.' };
		}
		case 'policies': {
			const { policies } = await sdk.getPolicies();
			return { rows: policies.map(policy), empty: 'There are no policies to show.' };
		}
		case 'orders': {
			const { orders, nextCursor } = await sdk.getOrders(options);
			return { rows: orders.map(order), nextCursor, empty: 'No orders yet.' };
		}
		default: {
			const { bookings, nextCursor } = await sdk.getBookings({ ...options, range: key });
			return { rows: bookings.map(booking), nextCursor, empty: 'No ' + key + ' bookings.' };
		}
	}
}

function showPanel(panel, sdk) {
	const key = panel.dataset.tqPanel;
	const preview = panel.closest('[data-tq-preview]');
	if (preview) preview.hidden = false;
	// Each session owns its own nodes. Discard late results after sign-out or a switch.
	const rows = element('div', '', 'tqm-list');
	const state = element('div', '', 'tqm-feedback');
	state.setAttribute('role', 'status');
	panel.replaceChildren(rows, state);
	function action(text, cursor) {
		const button = element('button', text);
		button.type = 'button';
		button.onclick = () => load(cursor);
		state.append(button);
	}
	async function load(cursor) {
		state.textContent = 'Loading…';
		try {
			if (key === 'payment') {
				rows.replaceChildren();
				const frame = await sdk.embedPaymentMethods(rows, { minHeight: '360px' });
				if (frame) frame.title = 'Manage payment methods';
				state.replaceChildren();
				return;
			}
			const options = { limit: preview ? 3 : 10 };
			if (cursor) options.cursor = cursor;
			const result = await fetchPanel(sdk, key, options);
			if (rows.parentNode !== panel) return;
			rows.append(...result.rows);
			state.replaceChildren();
			if (!rows.childElementCount) {
				if (preview) preview.hidden = true;
				state.textContent = result.empty;
				if (key === 'membership') state.append(' ', link('Explore memberships', '/club'));
			}
			if (!preview && result.nextCursor && result.nextCursor !== cursor) action('Show more', result.nextCursor);
		} catch {
			state.textContent = 'Unable to load this section. ';
			action('Try again', cursor);
		}
	}
	load();
}

export function initTiquoPages(scope = document) {
	for (const root of scope.querySelectorAll('[data-tq-page]')) {
		const page = root.dataset.tqPage;
		const home = page === 'services';
		const body = root.querySelector('[data-tq-body]');
		const state = root.querySelector('[data-tq-state]');
		if ((!home && !accountPages.has(page)) || !body || !state || root.dataset.tqMounted) continue;
		root.dataset.tqMounted = 'true';
		const nav = home ? null : sidebar(page);
		if (nav) body.before(nav);
		const welcome = root.querySelector('[data-tq-welcome]');
		const panels = root.querySelectorAll('[data-tq-panel]');
		withTiquo(root, '[data-tq-state]', sdk => {
			let previous;
			sdk.onAuthStateChange(session => {
				const id = session?.customer?.id || session?.user?.id;
				body.hidden = !session;
				if (nav) nav.hidden = !session;
				state.replaceChildren();
				if (welcome) welcome.textContent = session ? ['Welcome', session.customer?.firstName].filter(Boolean).join(', ') : '';
				if (!session) {
					previous = undefined;
					for (const panel of panels) panel.replaceChildren();
					if (!home) {
						const login = link('Sign in', '/tiquo/login?returnTo=' + page);
						login.className = 'ap-link';
						state.append(login, ' to view your account.');
					}
					return;
				}
				if (id && previous === id) return;
				previous = id;
				for (const panel of panels) showPanel(panel, sdk);
			});
		});
	}
}
