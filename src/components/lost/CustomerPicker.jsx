import { useCallback, useId, useState, useRef, useEffect, useMemo } from 'react';
import Floating, { Check, Chevron, SearchIcon } from '../ui/Floating';

/**
 * Customer dropdown: avatar initial, name, grey company line. Keyboard driven
 * like the vendor picker — arrows move the highlight, Enter picks, Escape
 * closes.
 *
 * A name that matches nothing is still recorded as typed: Enter on an empty
 * result list commits it. That used to be a pinned action at the foot of the
 * list as well, which is gone.
 *
 * The magnifier beside the field opens the advanced search.
 */
export default function CustomerPicker({
	customers,
	loading,
	error,
	value,
	onChange,
	onFreeText,
	onOpenAdvanced,
	invalid,
}) {
	const [open, setOpen] = useState(false);
	const [search, setSearch] = useState('');
	const [active, setActive] = useState(0);
	const triggerRef = useRef(null);
	const inputRef = useRef(null);
	const panelId = useId();
	const close = useCallback(() => setOpen(false), []);
	const listRef = useRef(null);

	const selected = customers.find((c) => c.contact_id === value);

	const results = useMemo(() => {
		const q = search.toLowerCase().trim();
		const list = q
			? customers.filter(
					(c) =>
						(c.contact_name || '').toLowerCase().includes(q) ||
						(c.company_name || '').toLowerCase().includes(q) ||
						(c.email || '').toLowerCase().includes(q),
				)
			: customers;
		return list.slice(0, 100);
	}, [customers, search]);

	useEffect(() => {
		if (open) setTimeout(() => inputRef.current?.focus(), 40);
	}, [open]);

	useEffect(() => setActive(0), [search]);

	useEffect(() => {
		if (!open || !listRef.current) return;
		listRef.current
			.querySelector(`[data-idx="${active}"]`)
			?.scrollIntoView({ block: 'nearest' });
	}, [active, open, results.length]);

	const pick = (c) => {
		onChange(c.contact_id, c);
		setOpen(false);
		setSearch('');
	};

	const commitFreeText = () => {
		const text = search.trim();
		if (!text) {
			inputRef.current?.focus();
			return;
		}
		onFreeText(text);
		setSearch('');
		setOpen(false);
	};

	const onKeyDown = (e) => {
		if (e.key === 'Escape') return setOpen(false);
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			setActive((i) => (results.length ? (i + 1) % results.length : 0));
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			setActive((i) =>
				results.length ? (i - 1 + results.length) % results.length : 0,
			);
		} else if (e.key === 'Enter') {
			e.preventDefault();
			if (results[active]) pick(results[active]);
			else commitFreeText();
		}
	};

	return (
		<div className="flex items-start">
			<div className="flex-1 min-w-0">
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
					data-invalid={invalid || undefined}
					className="lp-trigger !rounded-r-none">
					<span className={`lp-label ${selected ? '' : 'lp-placeholder'}`}>
						{loading
							? 'Loading customers…'
							: selected
								? selected.contact_name
								: 'Select or add a customer'}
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
									aria-label="Search customers"
								/>
							</div>
						</div>

						<div ref={listRef} className="min-h-0 max-h-[300px] overflow-auto grid gap-0.5" role="listbox">
							{error ? (
								<div className="lp-emptyrow !text-danger">{error}</div>
							) : results.length === 0 ? (
								<div className="lp-emptyrow">
									{search ? `No customers match “${search}”` : 'No customers'}
								</div>
							) : (
								results.map((c, i) => {
									const isActive = i === active;
									return (
										<div
											key={c.contact_id}
											data-idx={i}
											role="option"
											aria-selected={c.contact_id === value}
											data-active={isActive}
											onMouseEnter={() => setActive(i)}
											onClick={() => pick(c)}
											className="lp-searchrow">
											<span className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold flex-shrink-0 bg-surface-2 text-muted border border-line">
												{(c.contact_name || '?').charAt(0).toUpperCase()}
											</span>
											<span className="min-w-0 flex-1">
												<span className="block truncate font-bold text-[13px] text-heading">
													{c.contact_name}
												</span>
												{c.company_name && (
													<span className="lp-moreline !block truncate">{c.company_name}</span>
												)}
											</span>
											{c.contact_id === value && <Check />}
										</div>
									);
								})
							)}
						</div>
				</Floating>
			</div>

			<button
				onClick={onOpenAdvanced}
				title="Advanced customer search"
				aria-label="Advanced customer search"
				type="button"
				className="w-9 h-9 rounded-r-lg border border-brand bg-brand hover:bg-brand-600 active:bg-brand-700 text-white flex items-center justify-center cursor-pointer flex-shrink-0">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
					<path d="M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" />
					<path d="M21 21l-6 -6" />
				</svg>
			</button>
		</div>
	);
}
