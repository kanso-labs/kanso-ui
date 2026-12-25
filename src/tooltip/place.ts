import { TOOLTIP_OFFSET } from './styles'

// The room React Aria leaves between an overlay and the window's edge, which
// Tooltip takes as it comes and this keeps.
const WINDOW_PADDING = 12

/**
 * Puts the tooltip 4px below its button and centred on it, or above it where
 * the room below is too little and there is more above, and moves it along
 * where it would pass the window's edge. The one placement a reason's tooltip
 * has, worked out to the pixel React Aria's `useOverlayPosition` gives a
 * `Tooltip` with no placement of its own; `./index.test.tsx` holds the two
 * together.
 *
 * The tooltip is measured from its place at the container's corner and moved
 * by the difference, so it does not matter what it is positioned against: a
 * body with a margin, a `ThemeScope`'s container, a page scrolled down.
 */
function placeTooltip(tooltip: HTMLElement, button: Element) {
  tooltip.style.left = '0px'
  tooltip.style.top = '0px'
  const from = tooltip.getBoundingClientRect()
  const anchor = button.getBoundingClientRect()
  const { offsetHeight: height, offsetWidth: width } = tooltip

  // What a pinched-in reader sees of the page, where the browser says.
  const seen = window.visualViewport
  const page = document.documentElement
  const windowTop = seen?.offsetTop ?? 0
  const windowLeft = seen?.offsetLeft ?? 0
  const windowBottom = windowTop + (seen?.height ?? page.clientHeight)
  const windowRight = windowLeft + (seen?.width ?? page.clientWidth)

  const margin = WINDOW_PADDING + TOOLTIP_OFFSET
  const below = Math.max(0, windowBottom - anchor.bottom - margin)
  const above = Math.max(0, anchor.top - windowTop - margin)
  // On whole pixels, away from the button either way, as React Aria rounds.
  const top =
    height > below && above > below
      ? Math.ceil(anchor.top - TOOLTIP_OFFSET) - height
      : Math.floor(anchor.bottom + TOOLTIP_OFFSET)

  // The start of the tooltip wins where it is wider than the window.
  const left = Math.max(
    windowLeft + WINDOW_PADDING,
    Math.min(
      anchor.left + (anchor.width - width) / 2,
      windowRight - WINDOW_PADDING - width,
    ),
  )

  tooltip.style.left = `${left - from.left}px`
  tooltip.style.top = `${top - from.top}px`
}

export { placeTooltip }
