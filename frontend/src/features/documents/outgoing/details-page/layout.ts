/**
 * Layout classes shared by the page and its skeleton, so they can't drift apart.
 * Tailwind picks these up because it scans every source file.
 */

/**
 * From `xl` up the page is one viewport tall (minus the app chrome), so
 * nothing sits below the fold. 8rem ≈ app header + main padding; tune it if the
 * page scrolls a few pixels or leaves a gap at the bottom.
 */
export const FIT_HEIGHT = "xl:h-[calc(100dvh-8rem)] xl:min-h-[540px]";

/**
 * Body grid: PDF on the left, details on the right at xl.
 * `xl:max-h-[48rem]` caps both panels on tall screens (the page just ends
 * there instead of stretching). Raise or lower it to taste.
 */
export const BODY_GRID =
  "grid gap-4 xl:min-h-0 xl:max-h-[48rem] xl:flex-1 xl:grid-cols-[minmax(0,1fr)_24rem] xl:grid-rows-[minmax(0,1fr)] 2xl:grid-cols-[minmax(0,1fr)_28rem]";

/**
 * The PDF cell. Below xl it has its own bounded height (page scrolls); from xl
 * up it fills the grid cell and inherits the cap from BODY_GRID.
 */
export const FILE_AREA =
  "h-[60dvh] max-h-[48rem] min-h-[360px] min-w-0 xl:col-start-1 xl:row-start-1 xl:h-full xl:max-h-none xl:min-h-0";

/** One cap for both panels: 70vh, but never taller than BODY_GRID's 48rem. */
export const PANEL_MAX_H = "max-h-[min(70vh,48rem)]";

/** Same cap for the PDF scroll area, minus ~3rem for FilePreview's toolbar. */
export const PREVIEW_MAX_H = "max-h-[calc(min(70vh,48rem)_-_3rem)]";
