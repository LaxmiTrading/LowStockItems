import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ColorWheel from './ColorWheel';
import Select from '../ui/Select';
import { savePipeline } from '../../lib/poFollowups';
import { PALETTE, isCustomTone, normaliseTone, toneDot, toneStyle } from '../../lib/tones';
import { anchoredStyle, useAnchoredPosition } from '../../lib/useAnchoredPosition';

const CHASE_ANCHORS = [
	{ value: 'stage', label: 'entering this stage' },
	{ value: 'promise', label: 'the promised dispatch date' },
];

// The Tailwind 500-ish value behind each palette dot, so the wheel opens on a
// stage's current colour rather than on white. Only a starting point: moving
// the wheel stores a custom colour, and a preset stays a name.
const PALETTE_HEX = {
	slate: '#94a3b8', red: '#ef4444', orange: '#f97316', amber: '#f59e0b',
	yellow: '#facc15', green: '#22c55e', teal: '#14b8a6', cyan: '#06b6d4',
	blue: '#3b82f6', indigo: '#6366f1', violet: '#8b5cf6', pink: '#ec4899',
};
const hexFor = (tone) => PALETTE_HEX[normaliseTone(tone)] ?? PALETTE_HEX.slate;

let keySeq = 0;
const newKey = () => `new-${++keySeq}`;

/** The live stages in order, shaped for editing — with exactly one default. */
function rowsFrom(workflow) {
	const live = (workflow?.statuses ?? [])
		.filter((s) => !s.archived)
		.sort((a, b) => a.sortOrder - b.sortOrder);

	let defaultTaken = false;
	const rows = live.map((s) => {
		const isDefault = Boolean(s.isInitial) && !defaultTaken;
		if (isDefault) defaultTaken = true;
		return {
			key: s.id,
			id: s.id,
			name: s.name,
			tone: normaliseTone(s.tone),
			isDefault,
			outcome: isDefault ? null : (s.outcome ?? (s.isTerminal ? 'won' : null)),
			// Held as a string so the number box can be emptied while typing.
			// '' means this stage never chases on its own.
			chaseAfterDays:
				s.chaseAfterDays === null || s.chaseAfterDays === undefined
					? ''
					: String(s.chaseAfterDays),
			chaseAnchor: s.chaseAnchor === 'promise' ? 'promise' : 'stage',
			chaseNote: s.chaseNote ?? '',
		};
	});
	if (!defaultTaken && rows.length > 0) {
		rows[0] = { ...rows[0], isDefault: true, outcome: null };
	}
	return rows;
}

const icon = {
	up: <path d="M12 19V5M5 12l7-7 7 7" />,
	down: <path d="M12 5v14M19 12l-7 7-7-7" />,
	trophy: (
		<>
			<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
			<path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
			<path d="M4 22h16" />
			<path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
			<path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
			<path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
		</>
	),
	lost: (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="m15 9-6 6" />
			<path d="m9 9 6 6" />
		</>
	),
	trash: (
		<>
			<path d="M3 6h18" />
			<path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
			<path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
		</>
	),
	plus: <path d="M12 5v14M5 12h14" />,
	close: <path d="M6 6l12 12M18 6L6 18" />,
};

function Svg({ children, size = 16, width = 2 }) {
	return (
		<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
			{children}
		</svg>
	);
}

/**
 * Customize Pipeline: every stage in one list, edited freely and saved once.
 *
 * Nothing is written until Save Changes, so reordering, renaming and
 * rethinking the default can be tried and abandoned with Cancel.
 */
export default function PipelineModal({ workflow, onClose, onSaved }) {
	const [rows, setRows] = useState(() => rowsFrom(workflow));
	const [errors, setErrors] = useState({});
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState(null);
	const [paletteFor, setPaletteFor] = useState(null);
	const paletteAnchor = useRef(null);
	const palettePop = useRef(null);
	const focusKey = useRef(null);
	const originalIds = useRef(rowsFrom(workflow).map((r) => r.id));

	useEffect(() => {
		const prev = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = prev;
		};
	}, []);

	useEffect(() => {
		const onKey = (e) => {
			if (e.key !== 'Escape') return;
			if (paletteFor) setPaletteFor(null);
			else if (!saving) onClose();
		};
		const onDown = (e) => {
			if (paletteFor && !e.target.closest('[data-palette]')) setPaletteFor(null);
		};
		document.addEventListener('keydown', onKey);
		document.addEventListener('mousedown', onDown);
		return () => {
			document.removeEventListener('keydown', onKey);
			document.removeEventListener('mousedown', onDown);
		};
	}, [onClose, saving, paletteFor]);

	// A stage added with an empty name is for typing into straight away.
	useEffect(() => {
		if (!focusKey.current) return;
		document.getElementById(`stage-${focusKey.current}`)?.focus();
		focusKey.current = null;
	}, [rows]);

	const clearError = (key) =>
		setErrors((current) => {
			if (!current[key]) return current;
			const next = { ...current };
			delete next[key];
			return next;
		});

	const update = (key, patch) => {
		setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
		clearError(key);
	};

	const move = (index, delta) =>
		setRows((rs) => {
			const target = index + delta;
			if (target < 0 || target >= rs.length) return rs;
			const next = [...rs];
			[next[index], next[target]] = [next[target], next[index]];
			return next;
		});

	// One default, like a radio. The default is where orders start, so it
	// cannot also be how a chase ended.
	const makeDefault = (key) =>
		setRows((rs) =>
			rs.map((r) => ({
				...r,
				isDefault: r.key === key,
				outcome: r.key === key ? null : r.outcome,
			})),
		);

	const toggleOutcome = (key, value) =>
		setRows((rs) =>
			rs.map((r) => {
				if (r.key !== key) return r;
				const outcome = r.outcome === value ? null : value;
				// Mirrors po_followup_statuses_chase_sane: a stage that ends the
				// chase has nothing left to chase for. Cleared here so the save is
				// never refused for something the dialog could have prevented.
				return outcome
					? { ...r, outcome, chaseAfterDays: '', chaseNote: '' }
					: { ...r, outcome };
			}),
		);

	const setChase = (key, patch) =>
		setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

	const remove = (key) => {
		setRows((rs) => {
			const next = rs.filter((r) => r.key !== key);
			if (next.length > 0 && !next.some((r) => r.isDefault)) {
				next[0] = { ...next[0], isDefault: true, outcome: null };
			}
			return next;
		});
		clearError(key);
	};

	const add = () => {
		const key = newKey();
		focusKey.current = key;
		setRows((rs) => [
			...rs,
			{
				key,
				id: null,
				name: '',
				tone: PALETTE[rs.length % PALETTE.length].id,
				isDefault: rs.length === 0,
				outcome: null,
			},
		]);
	};

	const validate = () => {
		const next = {};
		const seen = new Set();
		for (const r of rows) {
			const name = r.name.trim();
			if (!name) {
				next[r.key] = 'Give this stage a name.';
				continue;
			}
			const lower = name.toLowerCase();
			if (seen.has(lower)) next[r.key] = `"${name}" is already a stage.`;
			seen.add(lower);

			// Mirrors the server's rule, so a typo is caught inline rather than
			// coming back as a banner after the round trip.
			if (r.chaseAfterDays !== '') {
				const days = Number(r.chaseAfterDays);
				if (!Number.isInteger(days) || days < 0 || days > 365) {
					next[r.key] = 'Chase after a whole number of days, 0 to 365.';
				}
			}
		}
		setErrors(next);
		return Object.keys(next).length === 0;
	};

	const save = async () => {
		if (saving || !validate()) return;
		setSaving(true);
		setError(null);
		try {
			const result = await savePipeline(
				rows.map((r) => ({
					id: r.id,
					name: r.name.trim(),
					tone: r.tone,
					isDefault: r.isDefault,
					outcome: r.outcome,
					chaseAfterDays: r.chaseAfterDays === '' ? null : Number(r.chaseAfterDays),
					chaseAnchor: r.chaseAnchor,
					chaseNote: r.chaseNote.trim() || null,
				})),
			);
			onSaved(result);
		} catch (e) {
			setError(e.message || 'Could not save the pipeline.');
			setSaving(false);
		}
	};

	const removedCount = originalIds.current.filter(
		(id) => !rows.some((r) => r.id === id),
	).length;

	// Portalled and placed against the swatch that opened it: with the wheel it
	// is taller than a stage row or two, and drawn inside the list it was cut
	// off by the dialog's scrolling body for any stage near the bottom.
	const palettePlace = useAnchoredPosition({
		open: paletteFor !== null,
		anchorRef: paletteAnchor,
		popRef: palettePop,
		deps: [paletteFor],
	});
	const paletteRow = rows.find((r) => r.key === paletteFor);

	// Into the swatches once placed, on the colour in use, so the keyboard
	// starts where the pointer would.
	const palettePlaced = !!palettePlace;
	useEffect(() => {
		if (!palettePlaced) return;
		const p = palettePop.current;
		(p?.querySelector('[aria-pressed="true"]') ?? p?.querySelector('button'))?.focus({
			preventScroll: true,
		});
	}, [palettePlaced]);

	const iconButton = (active, activeClasses) =>
		`w-8 h-8 rounded flex items-center justify-center border cursor-pointer flex-shrink-0 transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${
			active
				? activeClasses
				: 'bg-transparent border-transparent text-body-3 hover:bg-surface-2 hover:text-heading'
		}`;

	return createPortal(
		<div
			className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-fade-in"
			style={{ background: 'rgb(var(--c-overlay) / 0.42)' }}
			onClick={(e) => {
				if (e.target === e.currentTarget && !saving) onClose();
			}}>
			<div
				role="dialog"
				aria-modal="true"
				aria-label="Customize pipeline"
				className="animate-pop-in w-[540px] max-w-full max-h-[92vh] flex flex-col bg-surface rounded-lg shadow-float overflow-hidden">
				<div className="flex items-center justify-between gap-3 px-6 pt-5 pb-4 flex-shrink-0">
					<h2 className="text-[18px] font-black text-heading m-0">Customize Pipeline</h2>
					<button
						onClick={onClose}
						disabled={saving}
						aria-label="Close"
						className="w-8 h-8 rounded flex items-center justify-center bg-transparent border-none cursor-pointer text-muted hover:text-heading hover:bg-surface-2 disabled:opacity-50">
						<Svg size={16}>{icon.close}</Svg>
					</button>
				</div>

				<div className="flex-1 min-h-0 overflow-y-auto px-6 pb-2">
					<ol className="list-none m-0 p-0 flex flex-col gap-2.5">
						{rows.map((r, index) => (
							<li key={r.key} className="border border-line rounded-lg px-2.5 py-2">
								<div className="flex items-center gap-2">
									<div className="flex flex-col flex-shrink-0">
										<button
											type="button"
											onClick={() => move(index, -1)}
											disabled={index === 0}
											aria-label={`Move ${r.name || 'this stage'} up`}
											className="w-6 h-[18px] flex items-center justify-center bg-transparent border-none cursor-pointer text-body-3 hover:text-heading disabled:text-muted-4 disabled:cursor-default">
											<Svg size={15}>{icon.up}</Svg>
										</button>
										<button
											type="button"
											onClick={() => move(index, 1)}
											disabled={index === rows.length - 1}
											aria-label={`Move ${r.name || 'this stage'} down`}
											className="w-6 h-[18px] flex items-center justify-center bg-transparent border-none cursor-pointer text-body-3 hover:text-heading disabled:text-muted-4 disabled:cursor-default">
											<Svg size={15}>{icon.down}</Svg>
										</button>
									</div>

									<div className="flex-shrink-0" data-palette>
										<button
											ref={paletteFor === r.key ? paletteAnchor : undefined}
											type="button"
											onClick={() => setPaletteFor((k) => (k === r.key ? null : r.key))}
											aria-label={`Colour of ${r.name || 'this stage'}`}
											aria-expanded={paletteFor === r.key}
											aria-controls={paletteFor === r.key ? 'stage-colour-panel' : undefined}
											className="w-7 h-7 rounded-full flex items-center justify-center bg-transparent border-none cursor-pointer hover:bg-surface-2 aria-expanded:shadow-[var(--ring)]">
											<span className={`w-[18px] h-[18px] rounded-full ${toneDot(r.tone)}`} style={toneStyle(r.tone)} />
										</button>
									</div>

									<input
										id={`stage-${r.key}`}
										value={r.name}
										maxLength={60}
										placeholder="Stage name"
										onChange={(e) => update(r.key, { name: e.target.value })}
										className={`flex-1 min-w-0 h-9 rounded border px-3 text-[13.5px] bg-surface text-body outline-none transition-colors focus:border-brand ${
											errors[r.key] ? 'border-danger' : 'border-line-2'
										}`}
									/>

									<button
										type="button"
										onClick={() => makeDefault(r.key)}
										title={r.isDefault ? 'Every purchase order starts here' : 'Make this the starting stage'}
										aria-pressed={r.isDefault}
										className={`h-7 px-2 rounded text-[11.5px] font-bold border cursor-pointer flex-shrink-0 transition-colors ${
											r.isDefault
												? 'bg-brand-bg text-link border-brand-border'
												: 'bg-surface-2 text-muted border-transparent hover:text-body-2'
										}`}>
										Default
									</button>

									<button
										type="button"
										onClick={() => toggleOutcome(r.key, 'won')}
										disabled={r.isDefault}
										aria-pressed={r.outcome === 'won'}
										title={r.isDefault ? 'The default stage cannot be an outcome' : 'Won — the chase ended well'}
										className={iconButton(r.outcome === 'won', 'bg-ok border-ok text-white')}>
										<Svg size={16}>{icon.trophy}</Svg>
									</button>

									<button
										type="button"
										onClick={() => toggleOutcome(r.key, 'lost')}
										disabled={r.isDefault}
										aria-pressed={r.outcome === 'lost'}
										title={r.isDefault ? 'The default stage cannot be an outcome' : 'Lost — the order fell through'}
										className={iconButton(r.outcome === 'lost', 'bg-danger border-danger text-white')}>
										<Svg size={16}>{icon.lost}</Svg>
									</button>

									<button
										type="button"
										onClick={() => remove(r.key)}
										disabled={rows.length === 1}
										aria-label={`Remove ${r.name || 'this stage'}`}
										title={rows.length === 1 ? 'A pipeline needs at least one stage' : 'Remove this stage'}
										className={iconButton(false, '')}>
										<Svg size={16} width={1.9}>{icon.trash}</Svg>
									</button>
								</div>

								{errors[r.key] && (
									<div className="text-[11.5px] font-bold text-danger mt-1.5 ml-[70px] animate-fade-in">
										{errors[r.key]}
									</div>
								)}

								{/* The chase, on a line of its own: the row above is already
								    eight controls wide in a 540px dialog. Hidden on a stage
								    that ends the chase, which has nothing left to chase for. */}
								{!r.outcome && (
									<div className="ml-[70px] mt-2 flex flex-col gap-1.5">
										<div className="flex items-center gap-1.5 flex-wrap text-[12px] text-body-3">
											<span>Chase if still here after</span>
											<input
												type="number"
												min={0}
												max={365}
												value={r.chaseAfterDays}
												placeholder="—"
												aria-label={`Days before chasing ${r.name || 'this stage'}`}
												onChange={(e) =>
													setChase(r.key, { chaseAfterDays: e.target.value })
												}
												className="w-[56px] h-7 rounded border border-line-2 px-2 text-[12.5px] bg-surface text-body outline-none focus:border-brand num"
											/>
											<span>days, counted from</span>
											<div className="w-[210px] max-w-full">
												<Select
													size="sm"
													value={r.chaseAnchor}
													ariaLabel={`What those days are counted from for ${r.name || 'this stage'}`}
													onChange={(chaseAnchor) => setChase(r.key, { chaseAnchor })}
													options={CHASE_ANCHORS}
												/>
											</div>
										</div>

										{r.chaseAfterDays !== '' && (
											<input
												value={r.chaseNote}
												maxLength={160}
												placeholder="What the reminder should say (optional)"
												aria-label={`Reminder wording for ${r.name || 'this stage'}`}
												onChange={(e) => setChase(r.key, { chaseNote: e.target.value })}
												className="w-full h-7 rounded border border-line-2 px-2 text-[12px] bg-surface text-body outline-none focus:border-brand"
											/>
										)}
									</div>
								)}
							</li>
						))}
					</ol>

					<button
						type="button"
						onClick={add}
						className="mt-2.5 w-full h-11 rounded-lg border border-line-2 bg-surface text-body-2 font-bold text-[13px] cursor-pointer flex items-center justify-center gap-2 hover:bg-surface-2">
						<Svg size={15}>{icon.plus}</Svg>
						Add Stage
					</button>

					<p className="text-[11.5px] text-muted-2 mt-3 mb-1 leading-relaxed">
						New stages can be reached from every open stage; narrow that under
						Allowed moves.
						{removedCount > 0 &&
							` ${removedCount === 1 ? 'A removed stage' : 'Removed stages'} that orders still sit on will be kept for their history.`}
					</p>
				</div>

				<div className="px-6 py-4 flex-shrink-0">
					{error && (
						<div className="px-3 py-2.5 mb-3 rounded border bg-danger-bg border-danger-border text-danger text-[12.5px] font-bold">
							{error}
						</div>
					)}
					<div className="flex justify-end gap-2.5">
						<button
							type="button"
							onClick={onClose}
							disabled={saving}
							className="h-10 px-4 rounded-lg border border-line-2 bg-surface text-body-2 font-bold text-[13.5px] cursor-pointer hover:bg-surface-2 disabled:opacity-50">
							Cancel
						</button>
						<button
							type="button"
							onClick={save}
							disabled={saving}
							className="h-10 px-5 rounded-lg border border-brand bg-brand hover:bg-brand-600 active:bg-brand-700 text-white font-bold text-[13.5px] cursor-pointer disabled:opacity-60 flex items-center gap-2">
							{saving && (
								<span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
							)}
							{saving ? 'Saving…' : 'Save Changes'}
						</button>
					</div>
				</div>
			</div>

			{paletteRow &&
				createPortal(
					<div
						ref={palettePop}
						id="stage-colour-panel"
						data-palette
						style={anchoredStyle(palettePlace)}
						className="lp-pop z-[120] !p-3 animate-fade-in">
						<div className="text-[11px] uppercase text-muted mb-1.5">Presets</div>
						<div className="grid grid-cols-6 gap-1">
							{PALETTE.map((p) => (
								<button
									key={p.id}
									type="button"
									title={p.label}
									aria-label={p.label}
									onClick={() => {
										update(paletteRow.key, { tone: p.id });
										setPaletteFor(null);
									}}
									aria-pressed={paletteRow.tone === p.id}
									className={`w-7 h-7 rounded-full flex items-center justify-center bg-transparent cursor-pointer border-2 ${
										paletteRow.tone === p.id ? 'border-brand' : 'border-transparent hover:border-line-2'
									}`}>
									<span className={`w-[18px] h-[18px] rounded-full ${p.dot}`} />
								</button>
							))}
						</div>

						<div className="flex items-center justify-between mt-3 mb-2 pt-3 border-t border-line">
							<span className="text-[11px] uppercase text-muted">Custom</span>
							{isCustomTone(paletteRow.tone) && (
								<span className="text-[10.5px] font-bold text-brand">In use</span>
							)}
						</div>
						{/* Changes the stage live while dragging; the popover stays open
						    until a click outside or Escape, since a wheel is adjusted
						    rather than clicked once. */}
						<ColorWheel
							key={paletteRow.key}
							value={isCustomTone(paletteRow.tone) ? paletteRow.tone : hexFor(paletteRow.tone)}
							onChange={(hex) => update(paletteRow.key, { tone: hex })}
						/>
					</div>,
					document.body,
				)}
		</div>,
		document.body,
	);
}
