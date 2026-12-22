import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { anchoredStyle, useAnchoredPosition } from '../../lib/useAnchoredPosition';

/**
 * The LunaPOS floating panel every picker, dropdown and menu opens.
 *
 * Portalled to the body and placed against its trigger (4px away, 8px clear
 * of the viewport, flipped above when that fits better), so a scrolling
 * dialog or table never clips it. Closes on a press outside both panel and
 * trigger, and on Escape, which it stops so a dialog around it stays open
 * and which hands focus back to the trigger.
 *
 * `width` fixes the panel's width; otherwise `matchWidth` sizes it to the
 * trigger, and `minWidth` keeps a narrow trigger's list readable. `maxHeight`
 * caps it below whatever room the viewport leaves.
 *
 * Once placed it takes focus: an element marked `data-autofocus`, else the
 * selected option, else the first control. Not before — it is hidden for the
 * frame it is measured in, and a hidden element cannot hold focus.
 */
export default function Floating({
	open,
	anchorRef,
	onClose,
	width,
	minWidth,
	maxHeight,
	matchWidth = width == null,
	flush = false,
	className = '',
	naturalHeight,
	deps = [],
	children,
	...rest
}) {
	const popRef = useRef(null);
	const place = useAnchoredPosition({
		open,
		anchorRef,
		popRef,
		matchWidth: matchWidth && !minWidth,
		naturalHeight,
		deps,
	});

	const placed = !!place;
	useLayoutEffect(() => {
		if (!placed) return;
		const p = popRef.current;
		const target =
			p?.querySelector('[data-autofocus]') ??
			p?.querySelector('[aria-selected="true"]:not(:disabled), [aria-pressed="true"]:not(:disabled)') ??
			p?.querySelector('button:not(:disabled), input:not(:disabled), [tabindex="0"]');
		if (!target) return undefined;
		target.focus({ preventScroll: true });
		keepInView(target);
		// A panel still becoming visible refuses focus; one frame later it takes it.
		if (document.activeElement === target) return undefined;
		const id = requestAnimationFrame(() => target.focus({ preventScroll: true }));
		return () => cancelAnimationFrame(id);
	}, [placed]);

	useEffect(() => {
		if (!open) return undefined;
		const onDown = (e) => {
			if (popRef.current?.contains(e.target)) return;
			if (anchorRef.current?.contains(e.target)) return;
			onClose();
		};
		// Escape is caught on the window, in the capture phase, wherever focus
		// is: the dialogs around these listen on the document, and would
		// otherwise close along with the panel.
		const onKey = (e) => {
			if (e.key !== 'Escape') return;
			e.stopPropagation();
			e.preventDefault();
			onClose();
			anchorRef.current?.focus();
		};
		document.addEventListener('mousedown', onDown);
		window.addEventListener('keydown', onKey, true);
		return () => {
			document.removeEventListener('mousedown', onDown);
			window.removeEventListener('keydown', onKey, true);
		};
	}, [open, anchorRef, onClose]);

	if (!open) return null;

	const style = anchoredStyle(place);
	if (width != null) style.width = width;
	if (minWidth != null) {
		style.width = undefined;
		style.minWidth = Math.max(
			minWidth,
			anchorRef.current?.getBoundingClientRect().width ?? 0,
		);
	}
	style.maxWidth = 'calc(100vw - 16px)';
	if (maxHeight != null && place) style.maxHeight = Math.min(place.maxHeight, maxHeight);

	return createPortal(
		<div
			ref={popRef}
			style={style}
			// Above dialogs (z-100) and the PO panel.
			className={`lp-pop ${flush ? 'lp-flush' : ''} z-[120] animate-fade-in ${className}`}
			{...rest}>
			{children}
		</div>,
		document.body,
	);
}

/** The chevron a trigger wears; it turns over while its panel is open. */
export function Chevron() {
	return (
		<span className="lp-chevron" aria-hidden="true">
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
				<path d="M6 9l6 6l6 -6" />
			</svg>
		</span>
	);
}

/** The checkmark that ends a selected option. */
export function Check() {
	return (
		<svg className="lp-check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<path d="M5 12l5 5l10 -10" />
		</svg>
	);
}

export function SearchIcon() {
	return (
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<path d="M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" />
			<path d="M21 21l-6 -6" />
		</svg>
	);
}

/**
 * Scroll `el` into view within its own scrolling list only. scrollIntoView
 * would also scroll the page behind a fixed panel, moving its trigger away.
 */
export function keepInView(el) {
	let box = el.parentElement;
	while (box && box.scrollHeight <= box.clientHeight) box = box.parentElement;
	if (!box || box === document.body || box === document.documentElement) return;
	const top = el.offsetTop - box.offsetTop;
	if (top < box.scrollTop) box.scrollTop = top;
	else if (top + el.offsetHeight > box.scrollTop + box.clientHeight)
		box.scrollTop = top + el.offsetHeight - box.clientHeight;
}

/** Arrow keys, Home and End across the enabled options inside `root`. */
export function moveFocus(e, root, selector = '.lp-option:not(:disabled)') {
	const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
	if (!keys.includes(e.key) || !root) return false;
	const rows = [...root.querySelectorAll(selector)];
	if (!rows.length) return false;
	e.preventDefault();
	const at = rows.indexOf(document.activeElement);
	let next;
	if (e.key === 'Home') next = 0;
	else if (e.key === 'End') next = rows.length - 1;
	else if (e.key === 'ArrowDown') next = at < 0 ? 0 : (at + 1) % rows.length;
	else next = at < 0 ? rows.length - 1 : (at - 1 + rows.length) % rows.length;
	rows[next].focus({ preventScroll: true });
	keepInView(rows[next]);
	return true;
}
