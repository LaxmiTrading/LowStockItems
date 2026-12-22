import DatePicker from '../DatePicker';
import TimePicker from './TimePicker';

/**
 * A date and a time side by side, speaking the same 'YYYY-MM-DDTHH:MM' local
 * string an <input type="datetime-local"> did, so the forms around it and
 * their conversion to an instant are unchanged.
 *
 * `min` is in that format too: days before its date are closed off, and on
 * that day so are the earlier times. Choosing a date with no time yet fills
 * in `defaultTime`.
 */
export default function DateTimeField({
	value,
	onChange,
	min,
	invalid,
	disabled,
	defaultTime = '10:00',
	label = 'Date and time',
}) {
	const [date = '', time = ''] = (value || '').split('T');
	const [minDate, minTime] = (min || '').split('T');

	const set = (d, t) => onChange(d ? `${d}T${t || defaultTime}` : '');

	return (
		<div className="flex items-center gap-2 flex-wrap">
			<div className="flex-1 min-w-[150px] max-w-[220px]">
				<DatePicker
					value={date}
					min={minDate || undefined}
					invalid={invalid}
					disabled={disabled}
					ariaLabel={`${label}: date`}
					onChange={(d) => {
						// Moving onto the minimum day can make the chosen time too
						// early; it is lifted to the minimum rather than left invalid.
						const t = d === minDate && minTime && time && time < minTime ? minTime.slice(0, 5) : time;
						set(d, t);
					}}
				/>
			</div>
			<TimePicker
				value={time.slice(0, 5)}
				min={date && date === minDate ? minTime?.slice(0, 5) : undefined}
				invalid={invalid}
				disabled={disabled || !date}
				ariaLabel={`${label}: time`}
				onChange={(t) => set(date, t)}
			/>
		</div>
	);
}
