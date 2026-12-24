/**
 * One shell for every campus hub modal.
 *
 * These had drifted to seven different widths (max-w-md through max-w-6xl) and
 * five different heights, so each card in the quick actions menu opened a panel
 * of a different shape. The size lives here now: change it once and every
 * modal follows.
 */

/**
 * The overlay is exactly the part of the screen you can see.
 *
 * Every modal centres its panel in this box, so making the box the part of the
 * screen you can actually see is enough on its own: the panel re-centres in
 * the visible band and stops short of the keyboard, and a search field pinned
 * to the panel's bottom comes with it. Measured before, at 375x812, the map
 * modal's field sat at 692-738 — under the keyboard the moment it was tapped,
 * on a fixed panel with nothing to scroll.
 *
 * Given the visible band's top and height rather than an inset from the
 * bottom, because the bottom of the layout viewport is the one measurement iOS
 * will not report honestly while the keyboard is up.
 *
 * The page behind is untouched. Only this box knows the keyboard is there.
 */
export const MODAL_OVERLAY =
  'fixed inset-x-0 top-[var(--viewport-top,0px)] h-[var(--viewport-height,100dvh)] z-[100] flex items-center justify-center p-4 tiny:p-2 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200';

/**
 * The panel: every campus window (Safety, Print) is this exact box. Its height
 * hugs the content, because a fixed height around a few lines leaves half the
 * panel empty on a phone.
 *
 * `dvh`, not `vh`: `vh` measures the viewport with the browser chrome hidden
 * and the keyboard away, which is not a size any phone actually shows.
 */
export const MODAL_PANEL =
  'relative w-full max-w-4xl max-h-[85dvh] flex flex-col bg-background rounded-2xl border border-border shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden';
