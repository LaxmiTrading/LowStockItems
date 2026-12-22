import { useState, useRef, useEffect, useMemo, useId } from 'react';

const money = (v) =>
	'₹' +
	Number(v || 0).toLocaleString('en-IN', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});

/**
 * The item cell's search-and-pick dropdown, per the design canvas: each result
 * shows name, a grey SKU / purchase-rate line, and a right-aligned Stock on
 * Hand that is green when positive and red at or below zero.
 *
 * Real Zoho items only — there is no free-text path here, so a line can never
 * reference something the catalogue does not know about.
 *
 * Keyboard-driven on the same terms as the vendor dropdown: ArrowUp/ArrowDown
 * move the highlight, Home/End jump to the ends, Enter picks, Escape closes.
 */
export default function ItemPicker({ items, loading, error, onPick }) {
	const [search, setSearch] = useState('');
	const [open, setOpen] = useState(false);
	const [pos, setPos] = useState(null);
	const [active, setActive] = useState(0);
	const wrapRef = useRef(null);
	const inputRef = useRef(null);
	const listRef = useRef(null);
	// Each row has its own picker, so the listbox id must be unique per one.
	const listId = useId();

	const results = useMemo(() => {
		const q = search.toLowerCase().trim();
		const list = q
			? items.filter(
					(i) =>
						(i.name || '').toLowerCase().includes(q) ||
						(i.sku || '').toLowerCase().includes(q),
				)
			: items;
		return list.slice(0, 100);
	}, [items, search]);

	useEffect(() => {
		const onDown = (e) => {
			if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
		};
		document.addEventListener('mousedown', onDown);
		return () => document.removeEventListener('mousedown', onDown);
	}, []);

	// Fixed positioning so the panel escapes the table's overflow container.
	useEffect(() => {
		if (!open) return undefined;
		const place = () => {
			const el = inputRef.current;
			if (!el) return;
			const r = el.getBoundingClientRect();
			// LunaPOS's item lookup: 480px, kept 8px inside the viewport.
			const width = Math.min(480, window.innerWidth - 16);
			const below = window.innerHeight - r.bottom;
			const up = below < 370 && r.top > below;
			setPos({
				left: Math.min(Math.max(8, r.left), window.innerWidth - width - 8),
				top: up ? undefined : r.bottom + 4,
				bottom: up ? window.innerHeight - r.top + 4 : undefined,
				width,
			});
		};
		place();
		window.addEventListener('scroll', place, true);
		window.addEventListener('resize', place);
		return () => {
			window.removeEventListener('scroll', place, true);
			window.removeEventListener('resize', place);
		};
	}, [open]);

	// A new search means the old highlight index points at nothing meaningful.
	useEffect(() => setActive(0), [search]);

	// Keep the highlighted row in view as the arrows walk past the fold.
	useEffect(() => {
		if (!open || !listRef.current) return;
		listRef.current
			.querySelector(`[data-idx="${active}"]`)
			?.scrollIntoView({ block: 'nearest' });
	}, [active, open, results.length]);

	const choose = (it) => {
		onPick(it);
		setSearch('');
		setOpen(false);
	};

	const onKeyDown = (e) => {
		if (e.key === 'Escape') {
			setOpen(false);
			return;
		}
		// Arrowing at a closed list opens it rather than doing nothing.
		if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
			e.preventDefault();
			setOpen(true);
			return;
		}
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			setActive((i) => (results.length ? (i + 1) % results.length : 0));
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			setActive((i) =>
				results.length ? (i - 1 + results.length) % results.length : 0,
			);
		} else if (e.key === 'Home') {
			e.preventDefault();
			setActive(0);
		} else if (e.key === 'End') {
			e.preventDefault();
			setActive(Math.max(0, results.length - 1));
		} else if (e.key === 'Enter') {
			e.preventDefault();
			const it = results[active];
			if (it) choose(it);
		}
	};

	return (
		<div ref={wrapRef} className="relative">
			<input
				ref={inputRef}
				value={search}
				onChange={(e) => {
					setSearch(e.target.value);
					setOpen(true);
				}}
				onFocus={() => setOpen(true)}
				onKeyDown={onKeyDown}
				role="combobox"
				aria-expanded={open}
				aria-controls={listId}
				aria-autocomplete="list"
				placeholder={
					loading && items.length === 0
						? 'Loading items…'
						: 'Type or click to select an item.'
				}
				className="w-full h-9 border border-line-2 rounded-lg px-2.5 text-[13px] outline-none text-body bg-surface transition-colors hover:bg-surface-2 focus:bg-surface focus:border-brand focus:shadow-[var(--ring)] placeholder:text-muted"
			/>

			{open && pos && (
				<div
					style={{
						position: 'fixed',
						left: pos.left,
						top: pos.top,
						bottom: pos.bottom,
						width: pos.width,
					}}
					className="lp-pop z-50 animate-fade-in !overflow-hidden">
					<div
						id={listId}
						ref={listRef}
						className="max-h-[346px] overflow-auto grid gap-0.5"
						role="listbox">
						{error ? (
							<div className="lp-emptyrow !text-danger">{error}</div>
						) : loading && items.length === 0 ? (
							<div className="lp-emptyrow">Loading items…</div>
						) : results.length === 0 ? (
							<div className="lp-emptyrow">No matches found</div>
						) : (
							results.map((it, i) => {
								const stock = Number(
									it.available_stock ?? it.stock_on_hand ?? 0,
								);
								const isActive = i === active;
								return (
									<div
										key={it.item_id}
										data-idx={i}
										role="option"
										aria-selected={isActive}
										data-active={isActive}
										onMouseEnter={() => setActive(i)}
										onClick={() => choose(it)}
										className="lp-searchrow justify-between">
										<div className="min-w-0">
											<div className="text-[13px] font-bold text-heading truncate">
												{it.name}
											</div>
											<div className="lp-moreline">
												<span>SKU · {it.sku || '—'}</span>
												<span aria-hidden="true">|</span>
												<span className="num">Rate · {money(it.purchase_rate ?? it.rate)}</span>
											</div>
										</div>
										<div className="text-right whitespace-nowrap pl-3.5">
											<div className="text-[12px] text-muted">Stock on hand</div>
											<div
												className={`num text-[13px] font-bold mt-1 ${
													stock > 0 ? 'text-ok' : 'text-danger'
												}`}>
												{stock.toFixed(2)} {it.unit || 'box'}
											</div>
										</div>
									</div>
								);
							})
						)}
					</div>

				</div>
			)}
		</div>
	);
}
