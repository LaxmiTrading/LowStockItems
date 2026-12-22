import { useCallback, useId, useRef, useState } from 'react';
import Floating, { Check, Chevron, moveFocus } from './Floating';

/**
 * LunaPOS dropdown field, in place of a native <select>, whose open list
 * the browser draws and no stylesheet reaches.
 *
 * `options` is `[{ value, label, hint? , disabled? }]`. Arrow keys open it
 * from the trigger and move through it; typing a letter jumps to the next
 * option starting with it.
 */
export default function Select({
	value,
	onChange,
	options,
	placeholder = 'Select',
	ariaLabel,
	invalid,
	disabled,
	size,
	className = '',
	minWidth,
}) {
	const [open, setOpen] = useState(false);
	const triggerRef = useRef(null);
	const listRef = useRef(null);
	const selected = options.find((o) => o.value === value);
	const close = useCallback(() => setOpen(false), []);
	const panelId = useId();

	const pick = (v) => {
		onChange(v);
		setOpen(false);
		triggerRef.current?.focus();
	};

	const onTriggerKey = (e) => {
		if (['ArrowDown', 'ArrowUp'].includes(e.key) && !open) {
			e.preventDefault();
			setOpen(true);
		}
	};

	const onListKey = (e) => {
		if (moveFocus(e, listRef.current)) return;
		if (e.key === 'Tab') {
			setOpen(false);
			return;
		}
		if (e.key.length === 1 && /\S/.test(e.key)) {
			const rows = [...listRef.current.querySelectorAll('.lp-option:not(:disabled)')];
			const at = rows.indexOf(document.activeElement);
			const k = e.key.toLowerCase();
			for (let i = 1; i <= rows.length; i++) {
				const r = rows[(at + i) % rows.length];
				if (r.textContent.trim().toLowerCase().startsWith(k)) {
					r.focus();
					break;
				}
			}
		}
	};

	return (
		<>
			<button
				ref={triggerRef}
				type="button"
				disabled={disabled}
				aria-haspopup="listbox"
				aria-expanded={open}
				aria-controls={open ? panelId : undefined}
				aria-label={ariaLabel}
				data-invalid={invalid || undefined}
				onClick={() => setOpen((v) => !v)}
				onKeyDown={onTriggerKey}
				className={`lp-trigger ${size === 'sm' ? 'lp-sm' : ''} ${className}`}>
				<span className={`lp-label ${selected ? '' : 'lp-placeholder'}`}>
					{selected ? selected.label : placeholder}
				</span>
				<Chevron />
			</button>
			<Floating
				id={panelId}
				open={open}
				anchorRef={triggerRef}
				onClose={close}
				minWidth={minWidth}
				maxHeight={316}>
				<div
					ref={listRef}
					role="listbox"
					aria-label={ariaLabel}
					onKeyDown={onListKey}
					className="lp-options">
					{options.map((o) => (
						<button
							key={o.value}
							type="button"
							role="option"
							aria-selected={o.value === value}
							disabled={o.disabled}
							onClick={() => pick(o.value)}
							className="lp-option">
							<span className="min-w-0">
								{o.label}
								{o.hint && (
									<span className="block text-[11.5px] font-normal text-muted mt-0.5">
										{o.hint}
									</span>
								)}
							</span>
							{o.value === value && <Check />}
						</button>
					))}
				</div>
			</Floating>
		</>
	);
}
