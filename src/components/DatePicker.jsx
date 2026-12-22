import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Floating from './ui/Floating';

const MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December',
];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * Build a YYYY-MM-DD string from local calendar parts.
 *
 * Deliberately not `new Date(y, m, d).toISOString().slice(0, 10)`: that converts
 * local midnight to UTC, so anywhere east of Greenwich (IST included) it yields
 * the *previous* day. Formatting the local parts directly avoids the shift.
 */
function ymd(y, m, d) {
	return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function parseYmd(s) {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
	if (!m) return null;
	return { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) };
}

/** 'YYYY-MM-DD' shown as DD/MM/YYYY; the value itself stays ISO. */
export function formatDmy(s) {
	const p = parseYmd(s);
	return p ? `${String(p.d).padStart(2, '0')}/${String(p.m + 1).padStart(2, '0')}/${p.y}` : '';
}

function todayYmd() {
	const t = new Date();
	return ymd(t.getFullYear(), t.getMonth(), t.getDate());
}

function addDays(s, n) {
	const p = parseYmd(s);
	const d = new Date(p.y, p.m, p.d + n);
	return ymd(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * LunaPOS calendar field: a 36px trigger showing DD/MM/YYYY, opening a 270px
 * Monday-first month grid. The title steps out to months, then to a block of
 * twelve years. Arrow keys move by day or week, Page Up and Down by month.
 *
 * `value` and `onChange` speak 'YYYY-MM-DD' (or '' for none). Days outside
 * `min`/`max` are closed off rather than failing later on save.
 */
export default function DatePicker({
	value,
	onChange,
	min,
	max,
	invalid,
	disabled,
	placeholder = 'DD/MM/YYYY',
	ariaLabel = 'Choose a date',
	className = '',
}) {
	const [open, setOpen] = useState(false);
	// mode 0: days, 1: months of `view.y`, 2: twelve years.
	const [mode, setMode] = useState(0);
	const [view, setView] = useState({ y: 0, m: 0 });
	// The day keyboard focus sits on, which may differ from the value.
	const [cursor, setCursor] = useState('');
	const triggerRef = useRef(null);
	const bodyRef = useRef(null);
	const close = useCallback(() => setOpen(false), []);
	const panelId = useId();

	const openPanel = () => {
		const start = parseYmd(value) ?? parseYmd(clampDay(todayYmd()));
		setView({ y: start.y, m: start.m });
		setCursor(ymd(start.y, start.m, start.d));
		setMode(0);
		setOpen(true);
	};

	function clampDay(s) {
		if (min && s < min) return min;
		if (max && s > max) return max;
		return s;
	}

	// Keep focus on the cursor day (or the chosen month or year) as it moves.
	useEffect(() => {
		if (!open) return;
		const id = requestAnimationFrame(() => {
			const root = bodyRef.current;
			if (!root) return;
			const el =
				(mode === 0 && root.querySelector(`[data-date="${cursor}"]`)) ||
				root.querySelector('[aria-pressed="true"]') ||
				root.querySelector('button:not(:disabled)');
			el?.focus({ preventScroll: true });
		});
		return () => cancelAnimationFrame(id);
		// Not on `view`: paging with the arrows keeps focus on the arrow.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [open, mode, cursor]);

	const commit = (iso) => {
		onChange(iso);
		setOpen(false);
		triggerRef.current?.focus();
	};

	const shift = (dir) => {
		if (mode === 0) {
			setView(({ y, m }) => {
				const n = m + dir;
				return n < 0 ? { y: y - 1, m: 11 } : n > 11 ? { y: y + 1, m: 0 } : { y, m: n };
			});
		} else {
			setView(({ y, m }) => ({ y: y + dir * (mode === 1 ? 1 : 12), m }));
		}
	};

	const onDayKey = (e) => {
		if (mode !== 0 || !cursor) return;
		const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
		let next = null;
		if (step) next = addDays(cursor, step);
		else if (e.key === 'PageUp' || e.key === 'PageDown') {
			const p = parseYmd(cursor);
			const d = new Date(p.y, p.m + (e.key === 'PageUp' ? -1 : 1), 1);
			const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
			next = ymd(d.getFullYear(), d.getMonth(), Math.min(p.d, last));
		} else return;
		e.preventDefault();
		next = clampDay(next);
		const p = parseYmd(next);
		setCursor(next);
		setView({ y: p.y, m: p.m });
	};

	const sel = parseYmd(value);
	const today = todayYmd();
	let title;
	let body;

	if (mode === 0) {
		title = `${MONTHS[view.m]} ${view.y}`;
		const first = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
		const days = new Date(view.y, view.m + 1, 0).getDate();
		const count = Math.ceil((first + days) / 7) * 7;
		body = [
			...WEEKDAYS.map((w, i) => (
				<span key={`w${i}`} aria-hidden="true">
					{w}
				</span>
			)),
		];
		for (let j = 0; j < count; j++) {
			const d = new Date(view.y, view.m, j + 1 - first);
			const iso = ymd(d.getFullYear(), d.getMonth(), d.getDate());
			const off = (min && iso < min) || (max && iso > max);
			body.push(
				<button
					key={iso}
					type="button"
					data-date={iso}
					disabled={!!off}
					tabIndex={iso === cursor ? 0 : -1}
					data-autofocus={iso === cursor || undefined}
					aria-label={`${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`}
					aria-pressed={iso === value}
					aria-current={iso === today ? 'date' : undefined}
					className={d.getMonth() !== view.m ? 'lp-outside' : ''}
					onClick={() => commit(iso)}>
					{d.getDate()}
				</button>,
			);
		}
	} else if (mode === 1) {
		title = String(view.y);
		body = MONTHS.map((name, i) => {
			const lastDay = ymd(view.y, i, new Date(view.y, i + 1, 0).getDate());
			const off = (min && lastDay < min) || (max && ymd(view.y, i, 1) > max);
			return (
				<button
					key={name}
					type="button"
					disabled={!!off}
					aria-label={`${name} ${view.y}`}
					aria-pressed={!!sel && sel.y === view.y && sel.m === i}
					onClick={() => {
						setView({ y: view.y, m: i });
						const p = parseYmd(cursor);
						const last = new Date(view.y, i + 1, 0).getDate();
						setCursor(clampDay(ymd(view.y, i, Math.min(p?.d ?? 1, last))));
						setMode(0);
					}}>
					{name.slice(0, 3)}
				</button>
			);
		});
	} else {
		const y0 = Math.floor(view.y / 12) * 12;
		title = `${y0} – ${y0 + 11}`;
		body = Array.from({ length: 12 }, (_, i) => {
			const y = y0 + i;
			const off = (min && `${y}-12-31` < min) || (max && `${y}-01-01` > max);
			return (
				<button
					key={y}
					type="button"
					disabled={!!off}
					aria-pressed={!!sel && sel.y === y}
					onClick={() => {
						setView({ y, m: view.m });
						setMode(1);
					}}>
					{y}
				</button>
			);
		});
	}

	return (
		<>
			<button
				ref={triggerRef}
				type="button"
				disabled={disabled}
				aria-haspopup="dialog"
				aria-expanded={open}
				aria-controls={open ? panelId : undefined}
				aria-label={ariaLabel}
				data-invalid={invalid || undefined}
				onClick={() => (open ? setOpen(false) : openPanel())}
				onKeyDown={(e) => {
					if (e.key === 'ArrowDown' && !open) {
						e.preventDefault();
						openPanel();
					}
				}}
				className={`lp-trigger ${className}`}>
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
					<path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12z" />
					<path d="M16 3v4" />
					<path d="M8 3v4" />
					<path d="M4 11h16" />
				</svg>
				<span className={`lp-label num ${value ? '' : 'lp-placeholder'}`}>
					{value ? formatDmy(value) : placeholder}
				</span>
			</button>
			<Floating
				id={panelId}
				open={open}
				anchorRef={triggerRef}
				onClose={close}
				width={270}
				role="dialog"
				aria-label={ariaLabel}
				deps={[mode, view]}>
				<div className="lp-calhead">
					<button type="button" aria-label="Previous period" onClick={() => shift(-1)}>
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
							<path d="M15 6l-6 6l6 6" />
						</svg>
					</button>
					<button
						type="button"
						className="lp-grow num"
						disabled={mode === 2}
						onClick={() => setMode((m) => Math.min(2, m + 1))}>
						{title}
					</button>
					<button type="button" aria-label="Next period" onClick={() => shift(1)}>
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
							<path d="M9 6l6 6l-6 6" />
						</svg>
					</button>
				</div>
				<div
					ref={bodyRef}
					onKeyDown={onDayKey}
					className={`lp-calbody ${mode ? 'lp-big' : ''}`}>
					{body}
				</div>
			</Floating>
		</>
	);
}
