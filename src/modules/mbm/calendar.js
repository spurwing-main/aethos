const pad = (value) => String(value).padStart(2, '0');
export const dateKey = (day) => `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
export const addDays = (day, amount) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + amount);
const monthStart = (day) => new Date(day.getFullYear(), day.getMonth(), 1);
const weekday = (day) => (day.getDay() + 6) % 7;

function moveMonth(day, amount) {
	const target = new Date(day.getFullYear(), day.getMonth() + amount, 1);
	const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
	target.setDate(Math.min(day.getDate(), last));
	return target;
}

export function bindCalendar(host, template, { getValue, getOpeningDate, getMinimum, onChange }) {
	const dayLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' });
	const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
	const monthLabel = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
	const calendar = host.querySelector('.mbm-calendar');
	calendar.append(template.content.cloneNode(true));
	const grid = calendar.querySelector('.mbm-days');
	const heading = calendar.querySelector('.mbm-month');
	const previous = calendar.querySelector('[data-month-step="-1"]');
	const clear = calendar.querySelector('.mbm-clear');
	const triggers = Array.from(host.querySelectorAll('.mbm-date'));
	let trigger;
	let cursor;

	function close({ restore = false } = {}) {
		if (!trigger) return false;
		const opener = trigger;
		trigger = null;
		opener.setAttribute('aria-expanded', 'false');
		calendar.hidden = true;
		if (restore) opener.focus();
		return true;
	}

	function focusDay() {
		grid.querySelector('[tabindex="0"]')?.focus();
	}

	function render() {
		const month = monthStart(cursor);
		const min = getMinimum(trigger.name);
		const value = getValue(trigger.name);
		const currentMonth = monthLabel.format(month);
		if (heading.textContent !== currentMonth) heading.textContent = currentMonth;
		previous.disabled = month <= monthStart(min);
		clear.hidden = !value;

		const cells = document.createDocumentFragment();
		for (let index = 0; index < weekday(month); index++) {
			cells.append(document.createElement('span'));
		}
		for (let day = month; day.getMonth() === month.getMonth(); day = addDays(day, 1)) {
			const cell = document.createElement('button');
			cell.type = 'button';
			cell.dataset.date = dateKey(day);
			cell.textContent = String(day.getDate());
			cell.setAttribute('aria-label', dayLabel.format(day));
			cell.setAttribute('aria-pressed', String(value ? dateKey(value) === dateKey(day) : false));
			if (dateKey(day) === dateKey(new Date())) cell.setAttribute('aria-current', 'date');
			cell.disabled = day < min;
			cell.tabIndex = +day === +cursor ? 0 : -1;
			cells.append(cell);
		}
		grid.replaceChildren(cells);
	}

	function goTo(day, focus) {
		const min = getMinimum(trigger.name);
		cursor = day < min ? min : day;
		render();
		if (focus) focusDay();
	}

	for (const button of triggers) {
		button.addEventListener('click', () => {
			if (trigger === button) {
				close({ restore: true });
				return;
			}
			close();
			trigger = button;
			button.setAttribute('aria-expanded', 'true');
			const label = button.querySelector('.mbm-date-label') ?? button.firstElementChild;
			calendar.setAttribute('aria-label', label.textContent + ' calendar');
			calendar.hidden = false;
			goTo(getValue(button.name) ?? getOpeningDate(button.name) ?? getMinimum(button.name), true);
		});
	}

	host.addEventListener('focusout', (event) => {
		if (event.relatedTarget && !host.contains(event.relatedTarget)) close();
	});
	calendar.addEventListener('click', (event) => {
		const control = event.target.closest('button');
		if (!trigger || !control) return;
		if (control.dataset.monthStep) {
			goTo(moveMonth(cursor, Number(control.dataset.monthStep)), false);
			if (control.disabled) focusDay();
			return;
		}
		if (control !== clear && !control.dataset.date) return;
		const day =
			control === clear
				? null
				: new Date(cursor.getFullYear(), cursor.getMonth(), Number(control.textContent));
		onChange(trigger.name, day);
		close({ restore: true });
	});
	grid.addEventListener('keydown', (event) => {
		const moves = {
			ArrowLeft: -1,
			ArrowRight: 1,
			ArrowUp: -7,
			ArrowDown: 7,
			Home: -weekday(cursor),
			End: 6 - weekday(cursor),
		};
		let target;
		if (Object.hasOwn(moves, event.key)) target = addDays(cursor, moves[event.key]);
		if (event.key === 'PageUp') target = moveMonth(cursor, event.shiftKey ? -12 : -1);
		if (event.key === 'PageDown') target = moveMonth(cursor, event.shiftKey ? 12 : 1);
		if (!target) return;
		event.preventDefault();
		goTo(target, true);
	});

	return {
		close,
		sync() {
			for (const button of triggers) {
				const value = getValue(button.name);
				button.querySelector('.mbm-date-value').textContent = value
					? dateLabel.format(value)
					: button.dataset.mbmDatePlaceholder ?? 'Select date';
			}
		},
	};
}
