import { useMemo, useState } from 'react';
import { reachableFrom } from '../../lib/poFollowups';
import { toneDot, toneStyle } from '../../lib/tones';

/**
 * The stages an order can move to from where it stands.
 *
 * Only the moves the pipeline allows are offered — the server refuses the
 * rest anyway, and a menu that offers what will then be refused is worse than
 * a short one. An administrator can show every stage; the move is then made
 * as an override and recorded on the timeline as one.
 *
 * Renders only the list; the caller supplies the popover around it, because
 * the panel header and the table's action submenu position it differently.
 */
export default function StatusMenu({
	workflow,
	currentStatusId,
	isAdmin,
	busy,
	onPick,
}) {
	const [override, setOverride] = useState(false);

	const options = useMemo(() => {
		if (!workflow) return [];
		if (override) {
			return workflow.statuses.filter(
				(s) => !s.archived && s.id !== currentStatusId,
			);
		}
		return reachableFrom(workflow, currentStatusId);
	}, [workflow, currentStatusId, override]);

	return (
		<div className="min-w-[220px]">
			<div className="lp-menuhead">Move to</div>
			<div className="lp-options max-h-[300px]">
			{!workflow ? (
				<div className="lp-emptyrow">Loading…</div>
			) : options.length === 0 ? (
				<div className="lp-emptyrow max-w-[240px] leading-relaxed">
					{currentStatusId
						? 'The pipeline allows no move from this stage.'
						: 'No stage is marked as the default, so there is nowhere to start.'}
				</div>
			) : (
				options.map((s) => (
					<button
						key={s.id}
						type="button"
						disabled={busy}
						onClick={() => onPick(s.id, override)}
						className="lp-option">
						<span className={`w-2 h-2 rounded-full flex-shrink-0 ${toneDot(s.tone)}`} style={toneStyle(s.tone)} />
						<span className="truncate">{s.name}</span>
					</button>
				))
			)}
			</div>

			{isAdmin && workflow && (
				<label className="flex items-center gap-2 px-3.5 min-h-[40px] border-t border-line bg-surface-2 cursor-pointer select-none text-[12.5px] text-muted hover:text-body">
					<input
						type="checkbox"
						checked={override}
						onChange={(e) => setOverride(e.target.checked)}
						className="cursor-pointer"
					/>
					Show every stage (override)
				</label>
			)}
		</div>
	);
}
