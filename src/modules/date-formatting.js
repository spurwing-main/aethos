function formatDay(date) {
	return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' });
}

export function formatDateRange(start, end = start) {
	const first = new Date(start);
	const last = new Date(end);
	if (first.getTime() === last.getTime()) return formatDay(first);

	const year = first.getFullYear();
	if (year !== last.getFullYear()) return formatDay(first) + ' - ' + formatDay(last);

	const month = first.toLocaleDateString('en-US', { month: 'short' });
	const lastMonth = last.toLocaleDateString('en-US', { month: 'short' });
	const endLabel = month === lastMonth ? '' : lastMonth + ' ';
	return month + ' ' + first.getDate() + ' - ' + endLabel + last.getDate() + ', ' + year;
}

export function initDateRanges(root = document) {
	for (const element of root.querySelectorAll(".date:not([aethos-date-formatted='true'])")) {
		const start = element.getAttribute('aethos-date-start');
		if (!start) continue;
		element.textContent = formatDateRange(start, element.getAttribute('aethos-date-end') || start);
		element.setAttribute('aethos-date-formatted', 'true');
	}
}

function ordinal(number) {
	const lastTwo = number % 100;
	if (lastTwo === 11 || lastTwo === 12 || lastTwo === 13) return number + 'th';
	switch (number % 10) {
		case 1: return number + 'st';
		case 2: return number + 'nd';
		case 3: return number + 'rd';
		default: return number + 'th';
	}
}

export function initDateSuffixes(root = document) {
	for (const element of root.querySelectorAll('[data-date-suffix="true"]')) {
		element.textContent = ordinal(Number(element.textContent));
		element.setAttribute('data-date-suffix', 'false');
	}
}
