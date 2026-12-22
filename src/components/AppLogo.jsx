// The app mark: an open box with a warning triangle rising out of it, white
// line art on blue. Drawn as SVG rather than shipped as an image, so it is
// crisp at every size and needs no request.
//
// Two shapes: the disc (icons, login) and the rounded-square tile the header
// lockup uses. The tile draws the box larger â€” in the lockup the art fills
// about three quarters of the tile's width, against about three fifths of the
// disc's, which has to leave room for the curve.
//
// public/logo.svg holds the same drawing for the install icons and push
// notifications â€” change one, change the other. The favicon sizes (16â€“64px)
// (16/32/48 in favicon.ico) use a simplified cut of it — no rim lines, a
// solid triangle — because at those sizes the full drawing smears.
export default function AppLogo({ size = 36, shape = 'circle', className = '' }) {
	const square = shape === 'square';
	const scale = square ? 1.18 : 1;
	// A line that reads at 512px is a hairline at 36: below 64px the stroke is
	// thickened so the box still holds its shape in the header and favicon.
	// Divided by the scale so the drawn line stays the same weight on both.
	const stroke = (size < 64 ? 2.8 : 1.8) / scale;
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 64 64"
			role="img"
			aria-label="LowStockItems"
			className={`flex-shrink-0 select-none ${className}`}>
			{square ? (
				// 14 of 64 is LunaPOS's 8px corner on its 36px logo tile.
				<rect width="64" height="64" rx="14" fill="#4186E6" />
			) : (
				<circle cx="32" cy="32" r="32" fill="#4186E6" />
			)}
			<g
				transform={square ? `translate(32 32) scale(${scale}) translate(-32 -32)` : undefined}
				fill="none"
				stroke="#fff"
				strokeWidth={stroke}
				strokeLinecap="round"
				strokeLinejoin="round">
				{/* Symmetric about x=32: the earlier drawing leaned right, its
				    front edge off-centre and one flap lower than the other. */}
				{/* Warning triangle and its exclamation mark */}
				<path d="M32 15.5L38 25.6H26Z" />
				<path d="M32 19v2.8" />
				<path d="M32 23.6h.01" />
				{/* Back rim, either side of the triangle */}
				<path d="M17 27.2l7.2-1.3" />
				<path d="M47 27.2l-7.2-1.3" />
				{/* Flaps */}
				<path d="M17 27.2L32 30.2L30.4 37.6L13.4 34.8Z" />
				<path d="M47 27.2L32 30.2L33.6 37.6L50.6 34.8Z" />
				{/* Body and front edge */}
				<path d="M17.5 35.6V45.2L32 48L46.5 45.2V35.6" />
				<path d="M32 30.2V48" />
			</g>
		</svg>
	);
}
