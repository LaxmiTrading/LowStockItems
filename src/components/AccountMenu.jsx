import { useCallback, useId, useRef, useState } from 'react';
import Floating, { moveFocus } from './ui/Floating';

const initials = (user) =>
	(user.displayName || user.email || '?').slice(0, 2).toUpperCase();

/**
 * The account avatar at the right of the header, as the Salon prototypes draw
 * it: a 36px circle that opens a menu with who is signed in and Log out.
 */
export default function AccountMenu({ user, onSignOut }) {
	const [open, setOpen] = useState(false);
	const anchorRef = useRef(null);
	const menuId = useId();
	const close = useCallback(() => setOpen(false), []);

	return (
		<>
			<button
				ref={anchorRef}
				onClick={() => setOpen((v) => !v)}
				aria-haspopup="menu"
				aria-expanded={open}
				aria-controls={open ? menuId : undefined}
				aria-label={`Account: ${user.displayName || user.email}`}
				title={user.email}
				className="w-9 h-9 rounded-full bg-avatar text-white flex items-center justify-center text-[12px] font-bold border-none cursor-pointer flex-shrink-0 aria-expanded:shadow-[var(--ring)]">
				{initials(user)}
			</button>

			{open && (
				<Floating
					id={menuId}
					open
					anchorRef={anchorRef}
					onClose={close}
					width={240}
					role="menu"
					aria-label="Account"
					onKeyDown={(e) => moveFocus(e, e.currentTarget, '[role="menuitem"]')}
					className="!p-1.5">
					<div className="flex items-center gap-2.5 px-2.5 py-2 mb-1 border-b border-line min-w-0">
						<span className="w-8 h-8 rounded-full bg-avatar text-white flex items-center justify-center text-[11px] font-bold flex-shrink-0">
							{initials(user)}
						</span>
						<span className="min-w-0">
							<span className="block text-[13px] font-medium text-heading truncate">
								{user.displayName}
							</span>
							<span className="block text-[12px] text-muted-2 truncate">{user.email}</span>
						</span>
					</div>
					<button
						role="menuitem"
						onClick={() => {
							close();
							onSignOut();
						}}
						className="lp-option lp-danger">
						<span className="flex items-center gap-2">
							<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
								<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
								<path d="M16 17l5-5-5-5" />
								<path d="M21 12H9" />
							</svg>
							Log out
						</span>
					</button>
				</Floating>
			)}
		</>
	);
}
