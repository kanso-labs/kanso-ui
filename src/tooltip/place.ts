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
 * by the difference, so it does not matter where what it is positioned against
 * has been moved to: a body with a margin, a page scrolled down, a `ThemeScope`
 * in a positioned or translated element. In the last it keeps to the window's
 * edges, where React Aria keeps to the container's. The difference is in the
 * window's pixels, so inside a scaled or zoomed element it lands off by the
 * scale, as Tooltip does.
 */
function placeTooltip(tooltip: HTMLElement, button: Element) {
  // What a pinched-in reader sees of the page, where the browser says. From
  // the page's corner rather than the window's, which WebKit misreports.
  const seen = window.visualViewport
  const page = document.documentElement
  const windowTop = Math.max(0, (seen?.pageTop ?? 0) - page.scrollTop)
  const windowLeft = Math.max(0, (seen?.pageLeft ?? 0) - page.scrollLeft)
  const windowHeight = seen?.height ?? page.clientHeight
  const windowRight = windowLeft + (seen?.width ?? page.clientWidth)
  const windowBottom = windowTop + windowHeight

  tooltip.style.left = '0px'
  tooltip.style.maxHeight = `${windowHeight}px`
  tooltip.style.top = '0px'
  const from = tooltip.getBoundingClientRect()
  const anchor = button.getBoundingClientRect()
  const { offsetHeight: height, offsetWidth: width } = tooltip

  const margin = WINDOW_PADDING + TOOLTIP_OFFSET
  const below = Math.max(0, windowBottom - anchor.bottom - margin)
  const above = Math.max(0, anchor.top - windowTop - margin)
  const isAbove = height > below && above > below
  // The edge beside the button, on a whole pixel of the container's, away from
  // the button either way, as React Aria rounds.
  const edge = isAbove
    ? Math.ceil(anchor.top - TOOLTIP_OFFSET - from.top)
    : Math.floor(anchor.bottom + TOOLTIP_OFFSET - from.top)
  // Its box ends at the window's edge where neither side holds all of it.
  const room = Math.max(
    0,
    isAbove
      ? edge + from.top - windowTop - WINDOW_PADDING
      : windowBottom - WINDOW_PADDING - edge - from.top,
  )

  // The start of the tooltip wins where it is wider than the window.
  const left = Math.max(
    windowLeft + WINDOW_PADDING,
    Math.min(
      anchor.left + (anchor.width - width) / 2,
      windowRight - WINDOW_PADDING - width,
    ),
  )

  tooltip.style.left = `${left - from.left}px`
  tooltip.style.maxHeight = `${room}px`
  tooltip.style.top = `${isAbove ? edge - Math.min(height, room) : edge}px`
}

export { placeTooltip }
