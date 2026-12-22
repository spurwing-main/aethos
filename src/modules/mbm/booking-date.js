export function isBookingDate(value) {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000'))
		return false;
	const date = new Date(value + 'T12:00:00Z');
	return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function localCalendarDate(value) {
	if (!isBookingDate(value)) return null;
	const [year, month, day] = value.split('-').map(Number);
	const local = new Date(2000, 0, 1, 12);
	local.setFullYear(year, month - 1, day);
	return local.getFullYear() === year && local.getMonth() === month - 1 && local.getDate() === day
		? local
		: null;
}
