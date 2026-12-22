// The Salon list toolbar: a 64px white bar under the global header, the page
// title on the left at 18/22 medium and the page's actions on the right,
// separated from the content by a hairline. It sits inside the page's padded
// container and cancels that padding, so the bar and its rule run edge to edge.
export default function PageToolbar({ title, children }) {
	return (
		<div className="-mx-4 sm:-mx-[22px] mb-[18px] min-h-16 px-4 sm:px-[22px] py-3 flex items-center gap-2.5 flex-wrap bg-surface border-b border-line">
			<h1 className="m-0 mr-auto text-[18px] leading-[22px] font-medium text-heading tracking-normal truncate min-w-0">
				{title}
			</h1>
			{children}
		</div>
	);
}
