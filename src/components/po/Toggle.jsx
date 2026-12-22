// LunaPOS switch: a 40x22 track with an 18px knob that travels 18px in 150ms.
//
// The drawn switch is small, so an invisible pseudo-element pads the hit area
// out to 44px. Without it the switch is a 22px target on a phone, which is a
// tap that misses as often as it lands.
export default function Toggle({ on, onChange, disabled }) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={!!on}
			disabled={disabled}
			onClick={onChange}
			className={`w-10 h-[22px] rounded-full relative flex-shrink-0 border-none p-0 transition-colors duration-150 ease-smooth before:content-[''] before:absolute before:-inset-x-[2px] before:-inset-y-[11px] ${
				disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
			} ${
				on
					? 'bg-brand'
					: 'bg-muted-4 hover:bg-muted-3'
			}`}>
			<span
				className="absolute top-0.5 w-[18px] h-[18px] rounded-full bg-white shadow-[0_1px_2px_rgb(var(--c-shadow)/0.35)] transition-[left] duration-150 ease-smooth"
				style={{ left: on ? 20 : 2 }}
			/>
		</button>
	);
}
