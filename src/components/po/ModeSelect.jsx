import { useState, useRef, useEffect } from 'react';
import Checkbox from '../Checkbox';
import { Check, Chevron } from '../ui/Floating';

/**
 * Quantity-mode dropdown. A list rather than a stack of cards, so the inputs a
 * method needs sit immediately under the selection instead of far down the form.
 *
 * options: [{ id, n, name, desc, existing }]
 *
 * With `multiple`, the same dropdown ticks several methods instead of picking
 * one: `values` holds the chosen ids and `onChange` is a toggle. The panel then
 * stays open while you tick, since choosing one is rarely the whole intent.
 */
export default function ModeSelect({
	options,
	value,
	values,
	onChange,
	placeholder,
	multiple = false,
}) {
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(0);
	const wrapRef = useRef(null);
	const listRef = useRef(null);

	const chosen = multiple ? (values ?? []) : [];
	const isChosen = (o) => chosen.includes(o.id);
	const selected = options.find((o) => o.id === value);

	useEffect(() => {
		const onDown = (e) => {
			if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
		};
		document.addEventListener('mousedown', onDown);
		return () => document.removeEventListener('mousedown', onDown);
	}, []);

	// Open on the current selection so the arrows start from the right place.
	// Multi-select starts at the first thing already ticked, for the same reason.
	useEffect(() => {
		if (open) {
			const i = multiple
				? options.findIndex((o) => (values ?? []).includes(o.id))
				: options.findIndex((o) => o.id === value);
			setActive(i >= 0 ? i : 0);
		}
		// `values` is deliberately absent: re-running this on every tick would
		// throw the highlight back to the top of the list mid-selection.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [open, options, value, multiple]);

	useEffect(() => {
		if (!open || !listRef.current) return;
		listRef.current
			.querySelector(`[data-idx="${active}"]`)
			?.scrollIntoView({ block: 'nearest' });
	}, [active, open]);

	const pick = (o) => {
		onChange(o.id);
		// Ticking one of several is rarely the end of the job, so the panel stays.
		if (!multiple) setOpen(false);
	};

	const onKeyDown = (e) => {
		if (!open) {
			if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				setOpen(true);
			}
			return;
		}
		if (e.key === 'Escape') {
			setOpen(false);
		} else if (e.key === 'ArrowDown') {
			e.preventDefault();
			setActive((i) => (i + 1) % options.length);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			setActive((i) => (i - 1 + options.length) % options.length);
		} else if (e.key === 'Enter' || (multiple && e.key === ' ')) {
			e.preventDefault();
			const o = options[active];
			if (o) pick(o);
		}
	};

	return (
		<div ref={wrapRef} className="relative">
			<button
				onClick={() => setOpen((v) => !v)}
				onKeyDown={onKeyDown}
				aria-haspopup="listbox"
				aria-expanded={open}
				type="button"
				className="lp-trigger">
				{multiple ? (
					chosen.length === 0 ? (
						<span className="lp-label lp-placeholder">{placeholder}</span>
					) : (
						<span
							className="lp-label"
							title={options
								.filter(isChosen)
								.map((o) => `${o.n}. ${o.name}`)
								.join(' · ')}>
							{chosen.length} method{chosen.length !== 1 ? 's' : ''} selected
						</span>
					)
				) : selected ? (
					<span className="lp-label" title={selected.desc}>
						{selected.n}. {selected.name}
					</span>
				) : (
					<span className="lp-label lp-placeholder">{placeholder}</span>
				)}
				<Chevron />
			</button>

			{open && (
				<div
					ref={listRef}
					role="listbox"
					aria-multiselectable={multiple || undefined}
					className="lp-pop animate-fade-in absolute top-[calc(100%+4px)] left-0 right-0 z-40 max-h-[340px] gap-0.5">
					{options.map((o, i) => {
						const isActive = i === active;
						const on = multiple ? isChosen(o) : o.id === value;
						return (
							<div
								key={o.id}
								data-idx={i}
								role="option"
								aria-selected={on}
								data-active={isActive}
								onMouseEnter={() => setActive(i)}
								onClick={() => pick(o)}
								className="lp-option !items-start !py-2">
								{multiple && (
									<div className="pt-0.5 flex-shrink-0">
										<Checkbox
											checked={isChosen(o)}
											size={16}
											label={o.name}
											onChange={() => pick(o)}
										/>
									</div>
								)}
								<div className="min-w-0 flex-1">
									<div className="flex items-center gap-2 flex-wrap">
										<span className="text-[13px] font-bold">
											{o.n}. {o.name}
										</span>
										{o.existing && (
											<span className="text-[11px] font-bold rounded-full px-1.5 py-px border bg-surface-2 text-muted border-line">
												Existing
											</span>
										)}
									</div>
									<div className="text-[11.5px] font-normal mt-0.5 text-muted">
										{o.desc}
									</div>
								</div>
								{on && !multiple && <Check />}
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}
