// Use venue-local calendar dates. UTC arithmetic keeps the day stable across DST.
export function dayOffset(date, offset) {
	const d = new Date(date + 'T00:00:00Z');
	d.setUTCDate(d.getUTCDate() + offset);
	return d.toISOString().slice(0, 10);
}
export const printDate = date => new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', {
	timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
});

export async function request(getData) {
	let timer;
	try {
		return await Promise.race([getData(), new Promise((_, reject) => {
			timer = setTimeout(() => reject(new Error('Tiquo request timed out')), 15000);
		})]);
	} finally {
		clearTimeout(timer);
	}
}

export const venueToday = zone => new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(new Date());

export async function availableDays(sdk, flow, dateFrom, dateTo) {
	const result = await request(() => sdk.getFlowAvailability(flow, { dateFrom, dateTo, partySize: 1 }));
	const expected = 1 + (Date.parse(dateTo) - Date.parse(dateFrom)) / 86400000;
	if (result.partial || result.failedServiceIds?.length || result.days.length !== expected) {
		throw new Error('Incomplete availability');
	}
	return result.days;
}
