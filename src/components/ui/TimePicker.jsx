import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Floating, { Check, Chevron, SearchIcon, moveFocus } from './Floating';

function slots(step) {
	const out = [];
	for (let m = 0; m < 24 * 60; m += step) {
		out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
	}
	return out;
}

/** '930', '9:30', '0930' or '09.30' → '09:30'; anything else → null. */
function parseTyped(s) {
	const m = /^(\d{1,2})[:.]?(\d{2})$/.exec(s.trim());
	if (!m) return null;
	const h = Number(m[1]);
	const min = Number(m[2]);
	if (h > 23 || min > 59) return null;
	return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/**
 * LunaPOS time field: a compact 24-hour trigger whose floating list has a
 * search row, every `step` minutes and a checkmark on the chosen time.
 * Typing an exact time that is not on the list (14:07) offers it, so a
 * reminder is never forced onto the quarter hour.
 *
 * `value` and `onChange` speak 'HH:MM'. Times before `min` are disabled.
 */
export default function TimePicker({
	value,
	onChange,
	min,
	step = 15,
	invalid,
	disabled,
	ariaLabel = 'Time',
	placeholder = 'HH:MM',
	className = '',
}) {
	const [open, setOpen] = useState(false);
	const [term, setTerm] = useState('');
	const triggerRef = useRef(null);
	const listRef = useRef(null);
	const queryRef = useRef(null);
	const close = useCallback(() => setOpen(false), []);
	const panelId = useId();
	const all = useMemo(() => slots(step), [step]);

	useEffect(() => {
		if (!open) return;
		setTerm('');
		const id = requestAnimationFrame(() => {
			// Scroll the chosen time, or the nearest slot to it, into the middle.
			const list = listRef.current;
			const target =
				list?.querySelector('[aria-selected="true"]') ??
				[...(list?.querySelectorAll('.lp-option') ?? [])].find(
					(b) => b.dataset.time >= (value || '09:00'),
				);
			if (list && target) {
				list.scrollTop = target.offsetTop - list.clientHeight / 2 + target.offsetHeight / 2;
			}
		});
		return () => cancelAnimationFrame(id);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [open]);

	const typed = parseTyped(term);
	// Typed digits match from the start of the time: "14" is 14:00–14:45,
	// "9" and "930" are read as 09 and 09:30, never as 01:45 or 19:30.
	const digits = term.replace(/\D/g, '');
	const prefixes = digits
		? [digits, digits.length % 2 ? `0${digits}` : null].filter(Boolean)
		: [];
	const shown = digits
		? all.filter((t) => prefixes.some((p) => t.replace(':', '').startsWith(p)))
		: all;
	const list = typed && !all.includes(typed) ? [typed, ...shown] : shown;

	const pick = (t) => {
		onChange(t);
		setOpen(false);
		triggerRef.current?.focus();
	};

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
				onClick={() => setOpen((v) => !v)}
				onKeyDown={(e) => {
					if (e.key === 'ArrowDown' && !open) {
						e.preventDefault();
						setOpen(true);
					}
				}}
				className={`lp-trigger w-[110px] ${className}`}>
				<span className={`lp-label num ${value ? '' : 'lp-placeholder'}`}>
					{value || placeholder}
				</span>
				<Chevron />
			</button>
			<Floating
				id={panelId}
				open={open}
				anchorRef={triggerRef}
				onClose={close}
				width={172}
				role="dialog"
				aria-label={ariaLabel}
				naturalHeight={(pop) => {
					const l = listRef.current;
					return l ? l.scrollHeight + pop.offsetHeight - l.offsetHeight : pop.scrollHeight;
				}}
				deps={[term]}
				maxHeight={300}
				onKeyDown={(e) => {
					if (moveFocus(e, listRef.current)) return;
					if (e.key === 'Enter' && document.activeElement === queryRef.current && list[0]) {
						e.preventDefault();
						const first = list.find((t) => !(min && t < min));
						if (first) pick(first);
					}
				}}>
				<label className="lp-query">
					<SearchIcon />
					<input
						ref={queryRef}
						data-autofocus
						type="search"
						value={term}
						onChange={(e) => setTerm(e.target.value)}
						placeholder="Search"
						aria-label="Search times"
						autoComplete="off"
						inputMode="numeric"
					/>
				</label>
				<div ref={listRef} role="listbox" aria-label={ariaLabel} className="lp-options min-h-0 relative">
					{list.length === 0 && <div className="lp-emptyrow">No matches found</div>}
					{list.map((t) => (
						<button
							key={t}
							type="button"
							role="option"
							data-time={t}
							aria-selected={t === value}
							disabled={!!min && t < min}
							onClick={() => pick(t)}
							className="lp-option num whitespace-nowrap">
							{t}
							{t === value && <Check />}
						</button>
					))}
				</div>
			</Floating>
		</>
	);
}
