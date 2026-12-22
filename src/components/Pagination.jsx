import { useCallback, useState, useRef, useEffect } from 'react';
import Floating, { Check, Chevron, moveFocus } from './ui/Floating';

const SIZES = [25, 50, 100, 200];

/**
 * The Salon prototypes' paging control: "Showing [N per page]" on the left,
 * 36px circular page buttons on the right, the current page filled blue and
 * unavailable arrows disabled. Wraps onto two lines on a narrow screen.
 */
function pageList(count, current) {
	// Every page when there are few; otherwise the ends, the neighbours of the
	// current page, and a gap marker wherever pages are skipped.
	if (count <= 7) return Array.from({ length: count }, (_, i) => i);
	const keep = new Set([0, count - 1, current - 1, current, current + 1]);
	if (current <= 2) [1, 2, 3].forEach((i) => keep.add(i));
	if (current >= count - 3) [count - 4, count - 3, count - 2].forEach((i) => keep.add(i));
	const pages = [...keep].filter((i) => i >= 0 && i < count).sort((a, b) => a - b);
	const out = [];
	pages.forEach((p, i) => {
		if (i && p - pages[i - 1] > 1) out.push(`gap-${p}`);
		out.push(p);
	});
	return out;
}

const circle =
	'w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-medium num border cursor-pointer transition-colors duration-150';
export default function Pagination({
	total,
	page,
	pageSize,
	onPageChange,
	onPageSizeChange,
}) {
	const [open, setOpen] = useState(false);
	const wrapRef = useRef(null);
	const closeMenu = useCallback(() => setOpen(false), []);

	useEffect(() => {
		const onDown = (e) => {
			// Floating panels are portalled out of this subtree.
			if (e.target.closest?.('.lp-pop')) return;
			if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
		};
		document.addEventListener('mousedown', onDown);
		return () => document.removeEventListener('mousedown', onDown);
	}, []);

	const pageCount = Math.max(1, Math.ceil(total / pageSize));
	const safePage = Math.min(page, pageCount - 1);

	return (
		<div className="flex items-center justify-between gap-x-4 gap-y-3 flex-wrap">
			<div className="flex items-center gap-2.5">
				<span className="text-[13px] text-muted-2">Showing</span>
				<div ref={wrapRef} className="relative">
					<button
						onClick={() => setOpen((v) => !v)}
						aria-haspopup="listbox"
						aria-expanded={open}
						aria-controls={open ? 'page-size-panel' : undefined}
						className="lp-trigger !w-auto !text-heading !font-medium">
						<span><span className="num">{pageSize}</span> per page</span>
						<Chevron />
					</button>

					{open && (
						<Floating
							id="page-size-panel"
							open
							anchorRef={wrapRef}
							onClose={closeMenu}
							minWidth={150}
							role="listbox"
							aria-label="Rows per page"
							onKeyDown={(e) => moveFocus(e, e.currentTarget)}
							className="gap-0.5 !p-1.5">
							{SIZES.map((n) => (
								<button
									key={n}
									onClick={() => {
										onPageSizeChange(n);
										onPageChange(0);
										setOpen(false);
									}}
									role="option"
									aria-selected={n === pageSize}
									className="lp-option whitespace-nowrap">
									<span><span className="num">{n}</span> per page</span>
									{n === pageSize && <Check />}
								</button>
							))}
						</Floating>
					)}
				</div>
			</div>

			<nav aria-label="Pages" className="flex items-center gap-2">
				<button
					onClick={() => onPageChange(Math.max(0, safePage - 1))}
					disabled={safePage === 0}
					aria-label="Previous page"
					className={`${circle} border-line-2 bg-surface text-body-3 hover:bg-surface-2 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-surface`}>
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
						<path d="m15 18-6-6 6-6" />
					</svg>
				</button>
				{pageList(pageCount, safePage).map((p) =>
					typeof p === 'string' ? (
						<span key={p} className="w-5 text-center text-muted-2" aria-hidden="true">
							…
						</span>
					) : (
						<button
							key={p}
							onClick={() => onPageChange(p)}
							aria-label={`Page ${p + 1}`}
							aria-current={p === safePage ? 'page' : undefined}
							className={`${circle} ${
								p === safePage
									? 'border-brand bg-brand text-white'
									: 'border-line-2 bg-surface text-heading hover:bg-surface-2'
							}`}>
							{p + 1}
						</button>
					),
				)}
				<button
					onClick={() => onPageChange(Math.min(pageCount - 1, safePage + 1))}
					disabled={safePage >= pageCount - 1}
					aria-label="Next page"
					className={`${circle} border-line-2 bg-surface text-body-3 hover:bg-surface-2 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-surface`}>
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
						<path d="m9 18 6-6-6-6" />
					</svg>
				</button>
			</nav>
		</div>
	);
}
