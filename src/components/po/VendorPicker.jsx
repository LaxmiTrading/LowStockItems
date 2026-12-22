import { useCallback, useId, useState, useRef, useEffect, useMemo } from 'react';
import Floating, { Check, Chevron, SearchIcon } from '../ui/Floating';

// Vendor dropdown per the design canvas: a 38px trigger with a chevron, and a
// panel whose search box sits above the results. Fully keyboard driven —
// ArrowUp/ArrowDown move the highlight, Enter picks, Escape closes.
export default function VendorPicker({ vendors, loading, value, onChange }) {
	const [open, setOpen] = useState(false);
	const [search, setSearch] = useState('');
	const [active, setActive] = useState(0);
	const triggerRef = useRef(null);
	const inputRef = useRef(null);
	const panelId = useId();
	const close = useCallback(() => setOpen(false), []);
	const listRef = useRef(null);

	const selected = vendors.find((v) => v.contact_id === value);

	const results = useMemo(() => {
		const q = search.toLowerCase().trim();
		const list = q
			? vendors.filter(
					(v) =>
						(v.contact_name || '').toLowerCase().includes(q) ||
						(v.company_name || '').toLowerCase().includes(q),
				)
			: vendors;
		return list.slice(0, 100);
	}, [vendors, search]);

	useEffect(() => {
		if (open) setTimeout(() => inputRef.current?.focus(), 40);
	}, [open]);

	// A new search means the old highlight index is meaningless.
	useEffect(() => setActive(0), [search]);

	// Keep the highlighted row in view as the arrows walk past the fold.
	useEffect(() => {
		if (!open || !listRef.current) return;
		const el = listRef.current.querySelector(`[data-idx="${active}"]`);
		el?.scrollIntoView({ block: 'nearest' });
	}, [active, open, results.length]);

	const pick = (v) => {
		onChange(v.contact_id);
		setOpen(false);
		setSearch('');
	};

	const onKeyDown = (e) => {
		if (e.key === 'Escape') {
			setOpen(false);
			return;
		}
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			setActive((i) => (results.length ? (i + 1) % results.length : 0));
			return;
		}
		if (e.key === 'ArrowUp') {
			e.preventDefault();
			setActive((i) =>
				results.length ? (i - 1 + results.length) % results.length : 0,
			);
			return;
		}
		if (e.key === 'Home') {
			e.preventDefault();
			setActive(0);
			return;
		}
		if (e.key === 'End') {
			e.preventDefault();
			setActive(Math.max(0, results.length - 1));
			return;
		}
		if (e.key === 'Enter') {
			e.preventDefault();
			const v = results[active];
			if (v) pick(v);
		}
	};

	return (
		<div>
			<button
				ref={triggerRef}
				aria-controls={open ? panelId : undefined}
				onClick={() => !loading && setOpen((v) => !v)}
				onKeyDown={(e) => {
					if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
						e.preventDefault();
						setOpen(true);
					}
				}}
				aria-haspopup="listbox"
				aria-expanded={open}
				type="button"
				className="lp-trigger">
				<span className={`lp-label ${selected ? '' : 'lp-placeholder'}`}>
					{loading
						? 'Loading vendors…'
						: selected
							? selected.contact_name
							: 'Select a vendor'}
				</span>
				<Chevron />
			</button>

			<Floating
				id={panelId}
				open={open && !loading}
				anchorRef={triggerRef}
				onClose={close}
				width={430}
				className="!overflow-hidden"
				naturalHeight={(pop) => {
					const l = listRef.current;
					return l ? l.scrollHeight + pop.offsetHeight - l.offsetHeight : pop.scrollHeight;
				}}
				deps={[results.length]}>
					<div>
						<div className="lp-query">
							<SearchIcon />
							<input
								ref={inputRef}
								value={search}
								onChange={(e) => setSearch(e.target.value)}
								onKeyDown={onKeyDown}
								placeholder="Search"
								aria-label="Search vendors"
							/>
						</div>
					</div>

					<div ref={listRef} className="min-h-0 max-h-[300px] overflow-auto grid gap-0.5" role="listbox">
						{results.length === 0 ? (
							<div className="lp-emptyrow">No vendors match “{search}”</div>
						) : (
							results.map((v, i) => {
								const isActive = i === active;
								return (
									<div
										key={v.contact_id}
										data-idx={i}
										role="option"
										aria-selected={v.contact_id === value}
										data-active={isActive}
										onMouseEnter={() => setActive(i)}
										onClick={() => pick(v)}
										className="lp-searchrow">
										<span className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold flex-shrink-0 bg-surface-2 text-muted border border-line">
											{(v.contact_name || '?').charAt(0).toUpperCase()}
										</span>
										<span className="min-w-0 flex-1">
											<span className="block truncate font-bold text-[13px] text-heading">
												{v.contact_name}
											</span>
											{v.company_name && (
												<span className="lp-moreline !block truncate">{v.company_name}</span>
											)}
										</span>
										{v.contact_id === value && <Check />}
									</div>
								);
							})
						)}
					</div>
			</Floating>
		</div>
	);
}
