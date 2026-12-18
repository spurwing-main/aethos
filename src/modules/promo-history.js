import { persistentStorage, tabStorage } from '../utils/storage.js';

const shownKey = 'aethos_promopops_shown';
const suppressKey = 'aethos_promopop_suppress_until';
const cacheKey = 'aethos_promopop_shown_cache';

export function shownPromos() {
	try {
		const shown = JSON.parse(tabStorage.getItem(shownKey));
		return Array.isArray(shown) ? shown : [];
	} catch {
		return [];
	}
}

export function markPromoShown(id) {
	const shown = shownPromos();
	if (!shown.includes(id)) tabStorage.setItem(shownKey, JSON.stringify([...shown, id]));
}

// A new tab has its own session. Carry dismissal across the CTA navigation
// even when a redirect strips the popups=suppressed parameter.
export function rememberPromoClick(id) {
	const now = Date.now();
	persistentStorage.setItem(suppressKey, String(now + 15000));
	persistentStorage.setItem(cacheKey, JSON.stringify({ id, until: now + 30000 }));
}

export function importPromoHistory() {
	const raw = persistentStorage.getItem(cacheKey);
	if (!raw) return;
	persistentStorage.removeItem(cacheKey);
	try {
		const cached = JSON.parse(raw);
		if (typeof cached?.id === 'string' && cached.id.trim() && parseInt(cached.until, 10) > Date.now()) {
			markPromoShown(cached.id.trim());
		}
	} catch {
		// Older tabs stored an unquoted popup ID.
		if (raw.trim()) markPromoShown(raw.trim());
	}
}

export function promosSuppressed() {
	return parseInt(persistentStorage.getItem(suppressKey), 10) > Date.now();
}
