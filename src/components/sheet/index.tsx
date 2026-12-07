'use client'

import type {
  HTMLAttributes,
  KeyboardEvent,
  ReactNode,
  RefAttributes,
  RefObject,
} from 'react'
import type {
  ClassNameOrFunction,
  DialogProps,
  DialogTriggerProps,
  HeadingProps,
  ModalOverlayProps,
  PressEvent,
  SheetRenderProps,
  StyleOrFunction,
} from 'react-aria-components'
import type { OverlayTriggerState } from 'react-stately'

import * as stylex from '@stylexjs/stylex'
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'
import {
  Heading,
  HeadingContext,
  OverlayTriggerStateContext,
  Button as RACButton,
  Sheet as RACSheet,
  SheetContent as RACSheetContent,
  SheetBackdrop,
  SheetOverlay,
  SheetTrigger,
  useSlottedContext,
} from 'react-aria-components'

import { useHoldBottomEdge } from '../../hooks/useBottomEdge'
import { useScrollStop } from '../../hooks/useScrollStop'
import { useMessages } from '../../i18n'
import { OverlayScope } from '../../overlay'
import { usePanelPart } from '../../overlay/initial-focus'
import { PanelFocus } from '../../overlay/panel-focus'
import { mergeRefs } from '../../render/ref'
import { layers } from '../../styles/layers.stylex'
import { mergeStatefulStyles, mergeStyles } from '../../styles/merge'
import { overlay } from '../../styles/overlay'
import {
  colors,
  media,
  radii,
  shadows,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// Kanso's Sheet: a short task over the page, finished in one go, which rises
// from the bottom on a phone and opens from the side on a wide window. One
// component, two presentations: below 600px it is the bottom sheet, the
// window's whole width and only as tall as its content, with Kanso's 28px
// corner (`radius-3xl`) on its top two corners and the handle above its
// title; from 600px it is the side sheet, on the inline end, the window's
// whole height and 360px wide, never wider than the window less 32px, with
// the same corner on the two that face the content and no handle.
//
// Both are Kanso's `surface` under `ink`, with its highest shadow
// (`shadow-3`). Inside, the title row holds the title, in the voice face at
// `t-section`'s 22/28 and weight 300, and the Close button, 8px apart; then
// the content; then the actions, where Kanso's one main action spans the
// row. 16px separate the parts (`space-lg`). The bottom sheet keeps 20px at
// its sides (`space-xl`) and 24px below its actions (`space-2xl`), and the
// handle, a 36 by 4 bar in `outline`, sits 10px below its top edge; the
// side sheet keeps 24px all round. There are no hairlines between the parts.
//
// **It is React Aria's `Sheet`.** The panel sits on a scroller a viewport
// longer than the window along the axis it arrives on, and the browser's own
// scrolling moves it: a swipe toward the edge it rests on scrolls it out of
// view, which closes it — the bottom sheet's drag down, which Kanso's page
// draws, and the side sheet's slide off the edge. Which edge is a prop
// rather than a style, so the breakpoint is read here in JavaScript, as
// Dialog's full screen is, and the panel's styles are keyed on the edge React
// Aria reports rather than on the media query; the parts inside it, which
// React Aria does not tell, read the same query in their stylesheet. `end`
// is the right, or the left in a right-to-left locale: React Aria reads the
// locale's direction, not the document's, so a right-to-left page sets it
// through `I18nProvider`, as it does for anything drawn in a popover.
//
// **It moves at the browser's pace.** Kanso's page slides the sheet in over
// its medium duration on its entering curve. Here entry and exit are a
// smooth scroll, so they take the browser's own duration and easing: a
// scroll position is what a swipe moves, and timing it in CSS would leave the
// panel somewhere the scroller is not. That is a deliberate departure, kept
// for the drag Kanso's page asks for. Under reduced motion React Aria
// scrolls without smoothing, so the panel arrives and leaves in place, and
// the scrim fades, as Kanso's page asks. The scrim follows the scroll
// through the backdrop's swipe animation the rest of the time, darkening as
// the panel comes in and lifting as a swipe takes it out — see `backdrop` in
// src/styles/overlay.ts.
const scrimIn = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
})

// The window sizes the panel is drawn at as a bottom sheet: the medium
// breakpoint, as `media.belowMedium` spells it for the handle below.
const BOTTOM_SHEET = '(width < 600px)'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

// The room a focus ring needs outside its control, which a scrolling body
// keeps inside the edges it clips at: Kanso's ring is 2px wide at an offset of
// 2px. Dialog's `RING_ROOM`, spelled again because the StyleX compiler
// resolves a constant across files only out of a `.stylex.ts` module.
const RING_ROOM = '4px'

// The scrim's range along a sheet with snap points: from closed to the first
// of them, as React Aria counts its swipe animation's range in snap points.
const TO_THE_FIRST_SNAP_POINT = { end: 0 }

// React Aria's overlay is a layer holding the scrim and a scroller, the
// scroller holds the panel, and the panel holds the dialog. The styles are
// split the same way: the layer and the scrim, `panel` and the edge's own
// styles on the panel, and the overlay module's modal dialog style on the
// element that carries the role.
const styles = stylex.create({
  // The only part that scrolls. Header and footer keep their place while the
  // middle runs out of room, which is the whole reason the sheet is a column
  // rather than one scrolling box.
  //
  // At rest its 16px above and below are Kanso's gap between the parts. Last
  // in the panel, it takes the 24 the actions would have had below them.
  //
  // **It follows Dialog's rule: its clip edge is Kanso's gap from the part
  // beside it while its content runs past it.** It clips at its padding box,
  // so a gap kept in its padding is no gap to scrolled text, which ran to the
  // bottom of the title row, about 6px under the title's line. While it
  // scrolls, `scrolling` moves the gap out to a margin, so the edge it clips
  // at is 16px from the title row and from the actions, and keeps a focus
  // ring's room inside it, as Dialog's `body` and its `RING_ROOM` do. At rest
  // nothing is scrolled past the edge, and the gap stays in the padding. It is
  // a scroll container either way, for the reason Dialog's `body` gives.
  body: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    gap: spacing.kansoLg,
    // Spelled out rather than left to the scroll container's own zero, so
    // the body keeps the same size while `bodyHeld` takes the scrolling away.
    minBlockSize: 0,
    // A string with nowhere to break — a long address, a token — wraps
    // rather than running past the body's width, which made the body scroll
    // sideways.
    overflowWrap: 'anywhere',
    overflowY: 'auto',
    paddingBlockEnd: {
      ':last-child': spacing.kanso2xl,
      default: spacing.kansoLg,
    },
    paddingBlockStart: {
      ':first-child': spacing.kanso2xl,
      default: spacing.kansoLg,
    },
    paddingInline: {
      default: spacing.kanso2xl,
      [media.belowMedium]: spacing.kansoXl,
    },
  },
  // A bottom sheet resting short of its last snap point. Its body is no
  // scroll container until the sheet is expanded, so a swipe on the content
  // reaches React Aria's scroller and moves the sheet, rather than scrolling
  // the body inside a sheet that has more of itself to show. `clip` rather
  // than `hidden`, which would still be a scroll container: one a swipe
  // cannot move, but a focused control inside it could still scroll.
  bodyHeld: {
    overflowY: 'clip',
  },
  // The bottom sheet: full width, only as tall as its content up to 72px
  // short of the window, and rounded along its top.
  bottom: {
    // Its top edge under forced colours; see `panel`.
    borderBlockStartColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderBlockStartStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderBlockStartWidth: { default: null, [FORCED_COLORS]: '1px' },
    borderStartEndRadius: radii.kanso3xl,
    borderStartStartRadius: radii.kanso3xl,
    inlineSize: '100%',
    maxBlockSize: 'calc(100dvh - 72px)',
    // The safe area on the three edges it meets the screen by.
    paddingBlockEnd: 'env(safe-area-inset-bottom, 0px)',
    paddingLeft: 'env(safe-area-inset-left, 0px)',
    paddingRight: 'env(safe-area-inset-right, 0px)',
  },
  // The actions, under the body's 16px and 24px above the panel's bottom
  // edge. Kanso's sheet has one main action, which spans the row. More than
  // one stack 8px apart, each spanning it too, rather than sharing a row:
  // two long translated labels sharing a phone's row were squeezed into two
  // and three lines each.
  footer: {
    alignItems: 'stretch',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    gap: spacing.kansoSm,
    paddingBlockEnd: spacing.kanso2xl,
    paddingBlockStart: 0,
    paddingInline: {
      default: spacing.kanso2xl,
      [media.belowMedium]: spacing.kansoXl,
    },
  },
  // Kanso's handle: a 36 by 4 bar, 10px below the bottom sheet's top edge,
  // centred. Drawn on the bottom sheet alone — above the breakpoint the
  // panel is a side sheet, and the same markup draws nothing. The query is
  // the one `BOTTOM_SHEET` reads, so the two agree on which sheet this is.
  handle: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: { default: 'none', [media.belowMedium]: 'flex' },
    flexShrink: 0,
    justifyContent: 'center',
    paddingBlockStart: '10px',
  },
  // In `outline`, which holds 3:1 against the surface as a boundary does.
  // `CanvasText` under forced colours, which otherwise paints the bar in the
  // same `Canvas` as the panel it sits on. Kept by opting the bar out of the
  // mode, since a system colour named as a background is repainted too.
  handleBar: {
    backgroundColor: {
      default: colors.outline,
      [FORCED_COLORS]: 'CanvasText',
    },
    blockSize: '4px',
    borderRadius: '2px',
    boxSizing: 'border-box',
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
    inlineSize: '36px',
  },
  // The handle of a sheet with snap points: a button around the bar, at a
  // phone's 48px target, Kanso's least. It takes the row's height, so the
  // bar sits at the button's centre rather than 10px below the edge.
  //
  // Its focus ring is Kanso's, drawn just inside its edge, since the panel
  // clips what lies past its own top edge and the button starts there.
  handleButton: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    blockSize: '48px',
    borderRadius: radii.kansoPill,
    borderStyle: 'none',
    boxSizing: 'border-box',
    cursor: 'pointer',
    display: 'flex',
    inlineSize: '48px',
    justifyContent: 'center',
    margin: 0,
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '-2px',
    outlineStyle: { ':focus-visible': 'solid', default: 'none' },
    outlineWidth: '2px',
    padding: 0,
  },
  handleHolding: {
    paddingBlockStart: 0,
  },
  // Kanso's title row: the title and the Close button, 8px apart. 16px
  // under the handle on a bottom sheet, and 24px under the top edge of a
  // side sheet, which has no handle.
  header: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    gap: spacing.kansoSm,
    justifyContent: 'space-between',
    paddingBlockEnd: 0,
    paddingBlockStart: {
      default: spacing.kanso2xl,
      [media.belowMedium]: spacing.kansoLg,
    },
    paddingInline: {
      default: spacing.kanso2xl,
      [media.belowMedium]: spacing.kansoXl,
    },
  },
  // The layer the scrim and the panel are drawn in. React Aria positions it
  // over the whole page; what is the library's own is the layer it takes —
  // see src/styles/layers.stylex.ts.
  layer: {
    boxSizing: 'border-box',
    zIndex: layers.modal,
  },
  // What both presentations share. React Aria places the panel on its
  // scroller, against the edge it rests on, so none of this pins it.
  panel: {
    // A badge's ring, in this surface's fill, and its own `ink` mark,
    // whatever ground the surface was opened from — see
    // src/components/badge.
    '--badge-count-color': 'initial',
    '--badge-mark-color': 'initial',
    '--kui-color-ring': colors.kansoSurface,
    backgroundColor: colors.kansoSurface,
    // What the panel's edge becomes under forced colours is a border on the
    // content-facing edge alone, the one whose corners are rounded: that
    // mode drops box shadows outright and paints backgrounds in `Canvas`,
    // the panel's fill and the scrim behind it alike, so the panel would be
    // the page's own colour laid over the page's own colour with nothing at
    // its edge. A `CanvasText` border is what `popup` in
    // src/styles/overlay.ts draws for the same reason. The other edges meet
    // the edge of the screen, where a border would frame the viewport rather
    // than the panel. Inside the size rather than around it, since the panel
    // is `border-box`, and none of it is drawn while forced colours are off.
    // `bottom` and `side` each draw their own edge.
    boxShadow: shadows.kanso3,
    boxSizing: 'border-box',
    color: colors.ink,
    display: 'flex',
    flexDirection: 'column',
    // Clips the body's scroll to the rounded corners. `clip` rather than
    // `hidden`, which would make the panel a scroll container: the dialog
    // inside it is what React Aria's view timeline follows across the
    // scroller, and the timeline takes the nearest scroll container around
    // its subject, so the scrim's fade would read the panel instead and
    // stand still, or hold the scrim clear behind a tall bottom sheet.
    overflow: 'clip',
  },
  // The body while its content runs past it: its clip edges at Kanso's gap
  // from the parts beside it, with a focus ring's room inside them. An end
  // the panel's edge bounds keeps its 24. See `body`.
  scrolling: {
    marginBlockEnd: { ':last-child': 0, default: spacing.kansoLg },
    marginBlockStart: { ':first-child': 0, default: spacing.kansoLg },
    paddingBlockEnd: { ':last-child': spacing.kanso2xl, default: RING_ROOM },
    paddingBlockStart: { ':first-child': spacing.kanso2xl, default: RING_ROOM },
  },
  // The side sheet: 360px wide, never wider than the window less 32px, the
  // whole height of the window, and rounded down the edge that faces the
  // content.
  //
  // Logical corners and border, since React Aria gives the panel the
  // locale's direction: the content-facing edge is the inline start in
  // both, the left of a sheet on the right and the right of one on the left.
  side: {
    blockSize: '100%',
    borderEndStartRadius: radii.kanso3xl,
    borderInlineStartColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderInlineStartStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderInlineStartWidth: { default: null, [FORCED_COLORS]: '1px' },
    borderStartStartRadius: radii.kanso3xl,
    inlineSize: '360px',
    maxInlineSize: `calc(100% - ${spacing.kanso3xl})`,
    // The safe area on the top and the bottom, which it runs between; the
    // edge it rests against is `sideLeft`'s or `sideRight`'s.
    paddingBlockEnd: 'env(safe-area-inset-bottom, 0px)',
    paddingBlockStart: 'env(safe-area-inset-top, 0px)',
  },
  // The safe area on the edge a side sheet rests against. Physical, as the
  // edge is: a panel is portalled to the body, so a consumer's own safe-area
  // padding never reaches it, and `env()` reads 0 without
  // `viewport-fit=cover`, which leaves every other page as it was.
  sideLeft: {
    paddingLeft: 'env(safe-area-inset-left, 0px)',
  },
  sideRight: {
    paddingRight: 'env(safe-area-inset-right, 0px)',
  },
  // The task, in Kanso's voice face at `t-section`.
  //
  // It is the part of the header's row that gives way. As a flex item it
  // would otherwise keep its longest word's width as its least one, so a
  // single long word, which a German compound easily is, pushed the close
  // button past the panel's edge, where the panel clipped it; the headline
  // now shrinks and breaks that word instead, and the button keeps its size
  // and its place, as Dialog's does.
  title: {
    boxSizing: 'border-box',
    color: colors.ink,
    fontFamily: typography.tSectionFont,
    fontSize: typography.tSectionSize,
    fontWeight: typography.tSectionWeight,
    letterSpacing: typography.tSectionTracking,
    lineHeight: typography.tSectionLineHeight,
    margin: 0,
    minInlineSize: 0,
    overflowWrap: 'anywhere',
  },
})

// Whether the window is at the size the bottom sheet is drawn at, and whether
// its reader asked for less motion, each kept current. False on the server,
// where there is no window and nothing is open.
function isBottomSheet() {
  return window.matchMedia(BOTTOM_SHEET).matches
}

function isReducedMotion() {
  return window.matchMedia(REDUCED_MOTION).matches
}

/**
 * Moves the sheet whose handle was pressed to its next snap point, or from
 * the last back to the first. React Aria offers no call that moves a sheet,
 * so this scrolls its scroller as React Aria does to open the sheet at the
 * first: React Aria places a marker in the panel for each snap point, and a
 * scroll that rests a marker one viewport below the scroller's top leaves
 * that snap point showing. The markers are `[data-sheet-detent]`, in the
 * order the snap points were given, and they are React Aria's markup rather
 * than its API — a release that renames them leaves the handle pressing
 * nothing, which the handle's tests are there to say.
 *
 * Which snap point the sheet is at is the marker whose resting scroll lies
 * nearest the scroller's own, so a press after a swipe moves on from where
 * the swipe left the sheet.
 */
function moveToNextSnapPoint({ target }: PressEvent) {
  const scroller = target.closest('[data-sheet-scroll]')
  if (!(scroller instanceof HTMLElement)) {
    return
  }
  // Where the scroller's content starts, in the window's coordinates.
  const origin = scroller.getBoundingClientRect().top - scroller.scrollTop
  const stops = [...scroller.querySelectorAll('[data-sheet-detent]')].map(
    (marker) =>
      marker.getBoundingClientRect().top -
      origin -
      Number.parseFloat(getComputedStyle(marker).scrollMarginTop),
  )
  if (stops.length === 0) {
    return
  }
  const distances = stops.map((stop) => Math.abs(stop - scroller.scrollTop))
  const at = distances.indexOf(Math.min(...distances))
  scroller.scrollTo({
    behavior: isReducedMotion() ? 'auto' : 'smooth',
    top: stops[(at + 1) % stops.length],
  })
}

function onServer() {
  return false
}

// The panel's styles for the edge React Aria rests it on. `top` and `center`
// are positions React Aria offers and this never asks for.
function panelStyles({ position }: SheetRenderProps) {
  return stylex.props(
    styles.panel,
    position === 'bottom' ? styles.bottom : styles.side,
    position === 'left' && styles.sideLeft,
    position === 'right' && styles.sideRight,
  )
}

/**
 * Where the window's bottom edge will lie once a sheet with snap points rests
 * at its first, in the window's coordinates as they are now: on that snap
 * point's marker, which React Aria rests one viewport below the scroller's
 * top, leaving that much of the panel on screen — see `moveToNextSnapPoint`.
 * It is `[data-sheet-initial]`, React Aria's markup, which marks the snap
 * point the sheet opens at. The marker moves with the panel, so the line
 * holds while the panel is still arriving. Null without snap points, where
 * all of the panel rests on screen.
 */
function restingEdgeOf(dialog: HTMLElement) {
  const marker = dialog
    .closest('[data-sheet-scroll]')
    ?.querySelector('[data-sheet-initial]')
  return marker ? marker.getBoundingClientRect().top : null
}

function subscribeTo(query: string) {
  return (listener: () => void) => {
    const list = window.matchMedia(query)
    list.addEventListener('change', listener)
    return () => {
      list.removeEventListener('change', listener)
    }
  }
}

const subscribeToBottomSheet = subscribeTo(BOTTOM_SHEET)
const subscribeToReducedMotion = subscribeTo(REDUCED_MOTION)

// Where a bottom sheet with snap points rests: at its last, `expanded`, or
// short of it, `collapsed`. Content sets it from React Aria's render state,
// and the handle and the body read it. Null in a sheet without snap points,
// whose handle is decoration and whose body always scrolls.
type SnapState = 'collapsed' | 'expanded' | null

const SnapContext = createContext<SnapState>(null)

/**
 * The dialog's element, given a key handler for Escape. React Aria's sheet
 * has one switch for every way out, so where this sheet's two settings
 * disagree about Escape the handler answers for it: `close` closes the sheet
 * React Aria is holding open, and `hold` keeps Escape from the overlay that
 * would close it. Either way the key goes no further, as it would not have
 * from React Aria's own handler.
 */
function escapeKeyOn(
  escape: 'close' | 'hold',
  state: null | OverlayTriggerState,
  render: DialogProps['render'],
): NonNullable<DialogProps['render']> {
  return (props, renderProps) => {
    const next = {
      ...props,
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        props.onKeyDown?.(event)
        if (
          event.key !== 'Escape' ||
          event.nativeEvent.isComposing ||
          // A key from an overlay opened inside this one reaches here through
          // React's tree, though that overlay is portalled out over this one,
          // and is that overlay's to answer.
          !(
            event.target instanceof Node &&
            event.currentTarget.contains(event.target)
          )
        ) {
          return
        }
        event.stopPropagation()
        if (escape === 'close') {
          event.preventDefault()
          state?.close()
        }
      },
    }
    return render === undefined ? (
      <section {...next} />
    ) : (
      render(next, renderProps)
    )
  }
}

function hasSize(element: HTMLElement) {
  return element.clientWidth > 0 && element.clientHeight > 0
}

/**
 * Puts a panel against the edge it rests on, without the smooth scroll an
 * arrival takes: a bottom sheet, or a sheet on the right, at the end of its
 * scroller, and a sheet on the left at the start. React Aria stamps the edge
 * it resolved, by the writing direction, on the layer.
 */
function restAtEdge(layer: HTMLElement, scroller: HTMLElement) {
  const edge = layer.dataset.position
  if (edge === 'bottom') {
    scroller.scrollTo({ top: scroller.scrollHeight })
  } else {
    scroller.scrollTo({ left: edge === 'left' ? 0 : scroller.scrollWidth })
  }
}

/**
 * Rests a panel that opened before it could be laid out, once it can be.
 *
 * React Aria brings a panel in by scrolling its scroller to where it rests,
 * and counts the panel as arriving until that scroll ends. A scroller with no
 * size scrolls nowhere and never ends a scroll, which is what a sheet opened
 * inside something hidden has — a `container` in a tab panel or a route not
 * shown yet. Shown later, the panel was laid out where the scroll left it,
 * off the window, with its scrim over the page, and React Aria went on
 * waiting: focus never moved in, and a press on the trigger behind it closed
 * a sheet nobody had seen.
 *
 * So a layer whose scroller has no size as it mounts is watched until the
 * scroller first has one, and the panel is then put where it opens, which
 * ends the scroll React Aria is waiting on. A scroller with a size from the
 * start is left to React Aria, and nothing here runs again: a panel being
 * dragged or arriving always has a size. One whose scroll stops without
 * ending is `restIfArrivalStalls`'s. A ref callback rather than an
 * effect, since the layer mounts with the sheet's opening, which the trigger
 * rather than this part decides.
 */
function restOnceLaidOut(
  layer: HTMLDivElement | null,
): (() => void) | undefined {
  const scroller = layer?.querySelector('[data-sheet-scroll]')
  if (
    !(layer instanceof HTMLElement && scroller instanceof HTMLElement) ||
    hasSize(scroller)
  ) {
    return undefined
  }
  const observer = new ResizeObserver(() => {
    if (!hasSize(scroller)) {
      return
    }
    observer.disconnect()
    restWhereItOpens(layer, scroller)
  })
  observer.observe(scroller)
  return () => {
    observer.disconnect()
  }
}

// How long an arrival's scroll may go without moving before it counts as
// stalled, and how long an arrival may take at all. The slide is the
// browser's smooth scroll, a few hundred milliseconds; a frame or two of
// silence is a loaded machine, and 400 is well past both.
const ARRIVAL_STALL = 400
const ARRIVAL_LIMIT = 1500

/**
 * Rests a panel whose arrival stops without ending, as a scroll can.
 *
 * React Aria counts a panel as arriving until the smooth scroll that brings
 * it in ends, and holds focus back while it does. A smooth scroll the browser
 * drops or stops — a press inside the panel as it arrives, on a loaded
 * machine — never fires `scrollend`, and the panel stayed where the scroll
 * left it, off the window, with its scrim over the page and focus outside.
 *
 * So the arrival is watched for as long as React Aria marks the layer as
 * entering: from when it says so, which can be frames after the layer mounts
 * while it waits for a software keyboard, until it is done. Once the scroller
 * has gone this long without scrolling, or the arrival has taken longer than
 * any slide does, the panel is put where it opens and the scroller told its
 * scroll has ended, which is what React Aria waits on: a panel already at
 * rest scrolls nowhere and would end nothing. The watch goes on until React
 * Aria has finished, so a scroll it starts later is covered too, and a
 * finger holding the panel still that long while it arrives lets go of it.
 *
 * A sheet closed while it arrives is marked as leaving too, and is left
 * alone from then on: put back where it opens, it was drawn open after it
 * had closed. A scroller with no size is left to `restOnceLaidOut`.
 */
function restIfArrivalStalls(
  layer: HTMLDivElement | null,
): (() => void) | undefined {
  const scroller = layer?.querySelector('[data-sheet-scroll]')
  if (!(layer instanceof HTMLElement && scroller instanceof HTMLElement)) {
    return undefined
  }
  let limit: ReturnType<typeof setTimeout> | undefined
  let stall: ReturnType<typeof setTimeout> | undefined
  let watching = false
  const arriving = () =>
    layer.hasAttribute('data-entering') && !layer.hasAttribute('data-exiting')
  const rest = () => {
    if (!arriving()) {
      return
    }
    if (hasSize(scroller)) {
      restWhereItOpens(layer, scroller)
      scroller.dispatchEvent(new Event('scrollend'))
    }
    wait()
  }
  // Every scroll puts the stall off again.
  function wait() {
    clearTimeout(stall)
    stall = setTimeout(rest, ARRIVAL_STALL)
  }
  const unwatch = () => {
    watching = false
    clearTimeout(limit)
    clearTimeout(stall)
    scroller.removeEventListener('scroll', wait)
  }
  const follow = () => {
    if (arriving() && !watching) {
      watching = true
      scroller.addEventListener('scroll', wait, { passive: true })
      limit = setTimeout(rest, ARRIVAL_LIMIT)
      wait()
    } else if (!arriving() && watching) {
      unwatch()
    }
  }
  const observer = new MutationObserver(follow)
  observer.observe(layer, {
    attributeFilter: ['data-entering', 'data-exiting'],
  })
  follow()
  return () => {
    observer.disconnect()
    unwatch()
  }
}

/**
 * Puts a panel where it opens, as React Aria's arrival does: at its first
 * snap point where it has them, which React Aria marks inside the panel, and
 * otherwise against its edge. Only a bottom sheet takes snap points, and the
 * marker's top edge, less its scroll margin, is what React Aria lines up with
 * the top of the scroller.
 */
function restWhereItOpens(layer: HTMLElement, scroller: HTMLElement) {
  const first = layer.querySelector('[data-sheet-initial]')
  if (!(first instanceof HTMLElement)) {
    restAtEdge(layer, scroller)
    return
  }
  const margin = Number.parseFloat(getComputedStyle(first).scrollMarginTop) || 0
  scroller.scrollTo({
    top:
      first.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top +
      scroller.scrollTop -
      margin,
  })
}

/**
 * Kanso's sheet: a short task over the page, finished in one go without
 * leaving it — a bottom sheet below 600px, and the same sheet from the side
 * from 600px. Focus moves as it opens to the first control it shows, in its
 * body and then its footer — in a sheet resting at a snap point that shows
 * neither, to its handle, or to its close button where it has none — stays
 * inside while it is open, and goes back to what opened it. Close, Escape, a
 * press on the scrim and a drag all close it, so a drag is never the only
 * way. Use a `Dialog` for one question, and a page of its own for a long form.
 * Open state is React Aria's:
 * pass `isOpen` with `onOpenChange` to control it, or `defaultOpen` to let it
 * keep its own.
 *
 * Composed rather than configured by props, because a sheet's header, body,
 * and footer all take arbitrary content — the parts are `Sheet.Content`,
 * `Sheet.Header`, `Sheet.Title`, `Sheet.Body`, and `Sheet.Footer`. A
 * `Button` or `IconButton` placed directly inside `Sheet` opens it, and one
 * given `slot="close"` anywhere inside the content closes it; neither needs
 * a part of its own.
 *
 * ```tsx
 * <Sheet>
 *   <Button>Open</Button>
 *   <Sheet.Content>
 *     <Sheet.Handle />
 *     <Sheet.Header>
 *       <Sheet.Title>Add an item</Sheet.Title>
 *       <IconButton aria-label="Close" slot="close">
 *         <CloseIcon />
 *       </IconButton>
 *     </Sheet.Header>
 *     <Sheet.Body>
 *       <TextField label="Label" />
 *     </Sheet.Body>
 *     <Sheet.Footer>
 *       <Button onPress={add}>Add item</Button>
 *     </Sheet.Footer>
 *   </Sheet.Content>
 * </Sheet>
 * ```
 *
 * `Sheet` is the trigger's half, so a sheet nothing on the page opens — one
 * a route shows, or a menu item raises — leaves it out and passes `isOpen`
 * and `onOpenChange` to `Sheet.Content` instead. Wrapped in `Sheet` with no
 * button inside it, React Aria warns that its press responder found nothing
 * to press.
 *
 * ```tsx
 * <Sheet.Content isOpen={isOpen} onOpenChange={setOpen}>
 *   …
 * </Sheet.Content>
 * ```
 *
 * Tab stays inside an open sheet, so a `Snackbar` shown meanwhile is reached
 * with F6, which React Aria uses to move between landmarks. Tabbing on past
 * the snackbar's last control leads back into the sheet.
 */
function Sheet({ children, ...props }: SheetProps) {
  return <SheetTrigger {...props}>{children}</SheetTrigger>
}

function SheetBody({
  ref: callerRef,
  ...props
}: HTMLAttributes<HTMLDivElement> & RefAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null)
  const snap = useContext(SnapContext)
  // A body its content runs past is a tab stop named by the title, so a
  // keyboard can scroll it, when nothing inside it takes focus; a call
  // site's own name, role and tabIndex still win. See useScrollStop.
  const title = useSlottedContext(HeadingContext, 'title')
  const { scrolls, stop } = useScrollStop(ref, {
    label: props['aria-label'],
    title: title?.id,
  })
  // Where the sheet looks first for the control to focus as it opens.
  usePanelPart('body', ref)
  // The body measures itself through its own ref, and the call site's lands
  // on the same element.
  const merged = useMemo(
    () => mergeRefs(ref, callerRef ?? undefined),
    [callerRef],
  )

  return (
    <div
      {...stop}
      {...props}
      ref={merged}
      {...mergeStyles(
        stylex.props(
          styles.body,
          scrolls && styles.scrolling,
          snap === 'collapsed' && styles.bodyHeld,
          overlay.modalBodyRing,
        ),
        props,
      )}
    />
  )
}

/**
 * The panel itself, and the scrim behind it. Everything the sheet shows goes
 * in here; the trigger stays outside it, since the trigger lives in the page
 * while this is portalled out to the end of the body.
 *
 * A swipe toward the edge the panel rests on closes it — down on a bottom
 * sheet, toward the screen's edge on a side sheet — as do a press on the
 * scrim, Escape and a `slot="close"` button. `isDismissable` holds the first
 * two, and `isKeyboardDismissDisabled` holds Escape. React Aria's default for
 * the scrim is the reverse of this one: a sheet that ignores a tap outside it
 * reads as stuck.
 *
 * Inside `Sheet`, the open state is the trigger's. On its own, with no
 * trigger, it is this part's: `isOpen` with `onOpenChange` controls it, and
 * a swipe, a `slot="close"` button, Escape and the scrim all report through
 * `onOpenChange`, as they would to `Sheet`.
 *
 * The sheet draws at `z-index: 900`, the scrim and the panel over it, over
 * any page content layered below that, such as a sticky header. A
 * `Snackbar` draws at 1000, so a toast raised from inside the sheet is read
 * over it, and React Aria's popovers and menus draw above both.
 *
 * React Aria lays the sheet over the page from the page's own top-left
 * corner rather than fixing it to the window, so a `container` inside a
 * positioned element holds the sheet to that element instead.
 */
function SheetContent({
  children,
  className,
  container,
  defaultOpen,
  isDismissable = true,
  isKeyboardDismissDisabled = false,
  isOpen,
  onOpenChange,
  ref,
  snapPoints,
  style,
  ...props
}: RefAttributes<HTMLDivElement> & SheetContentProps) {
  const isBottom = useSyncExternalStore(
    subscribeToBottomSheet,
    isBottomSheet,
    onServer,
  )
  const isReduced = useSyncExternalStore(
    subscribeToReducedMotion,
    isReducedMotion,
    onServer,
  )
  const position = isBottom ? 'bottom' : 'end'
  // The heights are the bottom sheet's alone; a side sheet has one width.
  const heights =
    isBottom && snapPoints !== undefined && snapPoints.length > 0
      ? snapPoints
      : undefined
  const overlayRef = useRef<HTMLDivElement>(null)
  const layerRef = useMemo(() => mergeRefs(overlayRef, watchArrival), [])
  useRestOnTurn(overlayRef, position)
  // React Aria holds Escape whenever it holds the scrim and the swipe, so
  // the two settings disagreeing is where the dialog answers for Escape.
  let escape: 'close' | 'hold' | undefined
  if (isDismissable === isKeyboardDismissDisabled) {
    escape = isKeyboardDismissDisabled ? 'hold' : 'close'
  }

  return (
    <OverlayScope>
      <SheetOverlay
        defaultOpen={defaultOpen}
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        position={position}
        preventDismissal={!isDismissable}
        ref={layerRef}
        snapPoints={heights}
        // oxlint-disable-next-line typescript/no-deprecated -- its replacement, UNSAFE_PortalProvider, is not exported by react-aria-components
        UNSTABLE_portalContainer={container}
        {...stylex.props(styles.layer)}
      >
        <SheetBackdrop
          // The shared fade instead under reduced motion, where the panel
          // arrives without moving and the scrim is all that says so.
          swipeAnimation={isReduced ? undefined : scrimIn}
          // Whole once the panel reaches its first snap point rather than
          // only once all of it shows, so a collapsed sheet holds the page
          // behind the same scrim an expanded one does, and a swipe below
          // that point is what lifts it.
          swipeAnimationRange={
            heights === undefined ? undefined : TO_THE_FIRST_SNAP_POINT
          }
          {...stylex.props(overlay.backdrop)}
        />
        <RACSheet
          // The panel, where the call site's class and style land, rather than
          // the dialog inside it, which takes the rest of the props.
          ref={ref}
          {...mergeStatefulStyles(panelStyles, { className, style })}
        >
          {({ isExpanded }) => {
            let snap: SnapState = null
            if (heights !== undefined) {
              snap = isExpanded ? 'expanded' : 'collapsed'
            }
            return (
              <SnapContext value={snap}>
                <SheetDialog escape={escape} {...props}>
                  {children}
                </SheetDialog>
              </SnapContext>
            )
          }}
        </RACSheet>
      </SheetOverlay>
    </OverlayScope>
  )
}

// The element with the dialog role, inside the overlay so it can reach the
// open state React Aria holds there.
function SheetDialog({
  children,
  escape,
  render,
  ...props
}: DialogProps & { escape: 'close' | 'hold' | undefined }) {
  const state = useContext(OverlayTriggerStateContext)
  return (
    <RACSheetContent
      {...props}
      render={
        escape === undefined ? render : escapeKeyOn(escape, state, render)
      }
      {...stylex.props(overlay.modalDialog)}
    >
      {/* Focus goes to the first control the sheet shows as it opens, as
          Kanso's Sheet page asks, and to the handle when its first snap
          point shows none of its body and footer, or to Close in a sheet
          with no handle — see src/overlay/initial-focus.ts. */}
      {(renderProps) => (
        <PanelFocus
          alert={props.role === 'alertdialog'}
          restingEdge={restingEdgeOf}
        >
          {typeof children === 'function' ? children(renderProps) : children}
        </PanelFocus>
      )}
    </RACSheetContent>
  )
}

/**
 * The sheet's actions. The panel rests on the window's bottom edge in both
 * presentations, so they sit on that edge, and a toast rises clear of them
 * while the sheet is open rather than lying over its buttons. A side sheet's
 * are included: the toast is centred in the window, and on any window
 * narrower than about 1296px its 576 reach into the sheet's 360.
 */
function SheetFooter({
  ref: callerRef,
  ...props
}: HTMLAttributes<HTMLDivElement> & RefAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null)
  useHoldBottomEdge(ref, true)
  usePanelPart('footer', ref)
  // The footer measures itself through its own ref, and the call site's
  // lands on the same element.
  const merged = useMemo(
    () => mergeRefs(ref, callerRef ?? undefined),
    [callerRef],
  )

  return (
    <div
      {...props}
      ref={merged}
      {...mergeStyles(stylex.props(styles.footer), props)}
    />
  )
}

/**
 * Kanso's handle: a short bar above the sheet's
 * content, saying the panel is a bottom sheet that a swipe moves. Place it
 * first inside `Sheet.Content`; above the medium breakpoint the panel is a
 * side sheet and this draws nothing.
 *
 * On a sheet given `snapPoints` it is a button, the expressive form for a
 * handle that moves the sheet between heights: a press, from a
 * pointer, a keyboard or assistive technology, moves the sheet to its next
 * snap point, from the last back to the first, and `aria-expanded` says
 * whether it rests at the last. It is called "Drag handle" in the locale's
 * own words, and a call site's `aria-label` names it instead. Its 48 square
 * is a phone's least target, centred over the bar.
 *
 * On a sheet without them it is decoration, hidden from assistive
 * technology: the panel has one height, and the swipe the bar points at
 * takes it from anywhere on the panel, so a control here would offer
 * nothing a swipe, the scrim, Escape or a `slot="close"` button does not.
 */
function SheetHandle({
  'aria-label': label,
  ...props
}: HTMLAttributes<HTMLDivElement> & RefAttributes<HTMLDivElement>) {
  const snap = useContext(SnapContext)
  const messages = useMessages()
  const bar = <span {...stylex.props(styles.handleBar)} />

  if (snap === null) {
    return (
      <div
        aria-hidden="true"
        aria-label={label}
        {...props}
        {...mergeStyles(stylex.props(styles.handle), props)}
      >
        {bar}
      </div>
    )
  }

  return (
    <div
      {...props}
      {...mergeStyles(stylex.props(styles.handle, styles.handleHolding), props)}
    >
      <RACButton
        aria-expanded={snap === 'expanded'}
        aria-label={label ?? messages.dragHandle}
        onPress={moveToNextSnapPoint}
        {...stylex.props(styles.handleButton)}
      >
        {bar}
      </RACButton>
    </div>
  )
}

function SheetHeader(
  props: HTMLAttributes<HTMLDivElement> & RefAttributes<HTMLDivElement>,
) {
  return <div {...props} {...mergeStyles(stylex.props(styles.header), props)} />
}

/**
 * Names the sheet. Rendered through React Aria's title slot, which is what
 * points the dialog's `aria-labelledby` at it — a sheet without one announces
 * itself as an unnamed dialog.
 */
function SheetTitle(
  props: RefAttributes<HTMLHeadingElement> & SheetTitleProps,
) {
  return (
    <Heading
      slot="title"
      {...props}
      {...mergeStyles(stylex.props(styles.title), props)}
    />
  )
}

/**
 * Puts an open panel back where it rests when the window crosses the
 * breakpoint. Its scroller runs along the axis the panel arrives on, so a
 * side sheet turned into a bottom sheet kept the side sheet's scroll, which on
 * the new axis is the closed position: the panel stayed open below the
 * window, and its scrim went on holding the page. A panel resting against the
 * end of its scroller — a bottom sheet, a sheet on the right — goes to the
 * end, and a sheet on the left to the start, without the smooth scroll its
 * arrival takes, since it is not arriving.
 *
 * A layout effect, so the panel is back before the frame is drawn and before
 * React Aria's observer can see it gone; the parent's, so it runs after
 * React Aria has set the scroller up for the new edge.
 */
function useRestOnTurn(
  overlayRef: RefObject<HTMLDivElement | null>,
  position: 'bottom' | 'end',
) {
  const previous = useRef(position)

  useLayoutEffect(() => {
    if (previous.current === position) {
      return
    }
    previous.current = position
    const layer = overlayRef.current
    const scroller = layer?.querySelector('[data-sheet-scroll]')
    if (!(layer instanceof HTMLElement && scroller instanceof HTMLElement)) {
      return
    }
    restAtEdge(layer, scroller)
  }, [overlayRef, position])
}

/**
 * Both of the ways an arrival can be left unfinished, watched from the layer
 * as it mounts: a scroller with no size, and a scroll that stops without
 * ending.
 */
function watchArrival(layer: HTMLDivElement | null): () => void {
  const unsized = restOnceLaidOut(layer)
  const stalled = restIfArrivalStalls(layer)
  return () => {
    unsized?.()
    stalled?.()
  }
}

Sheet.Body = SheetBody
Sheet.Content = SheetContent
Sheet.Footer = SheetFooter
Sheet.Handle = SheetHandle
Sheet.Header = SheetHeader
Sheet.Title = SheetTitle

// The dialog's own props, plus the overlay's open state and dismissal
// settings and the panel's styling. A call site has no reason to know there
// are four elements: `className` and `style` reach the panel, which is the
// one worth restyling, the open state and the dismissal settings reach the
// overlay, and everything else lands on the dialog.
//
// The two dismissal settings are declared here rather than picked with their
// siblings, since React Aria's sheet has neither: one switch holds every way
// out of it, and these split the keyboard from the pointer as the rest of the
// library's modals do.
type SheetContentProps = Omit<DialogProps, 'className' | 'style'> &
  Pick<ModalOverlayProps, 'defaultOpen' | 'isOpen' | 'onOpenChange'> & {
    /** A function may compute the class from the panel's render state. */
    className?: ClassNameOrFunction<SheetRenderProps>
    /**
     * Where to portal the panel and scrim. Defaults to the container of the
     * `ThemeScope` around it, which keeps the sheet on that scope's tokens, or
     * to the end of `<body>` where there is none. A subtree themed through the
     * `themeScope` class has no container of its own, so point this inside it,
     * or the sheet renders outside and keeps the page's tokens.
     */
    container?: Element
    /**
     * Whether a press on the scrim, outside the panel, or a swipe toward the
     * edge it rests on closes the sheet. `true` here where React Aria's own
     * default for the scrim is `false`, since a sheet that ignores a tap
     * outside it reads as stuck. Escape is `isKeyboardDismissDisabled`'s, and
     * this says nothing about it.
     * @default true
     */
    isDismissable?: boolean
    /**
     * Whether Escape is kept from closing the sheet. The scrim and the swipe
     * are `isDismissable`'s, and this says nothing about them.
     * @default false
     */
    isKeyboardDismissDisabled?: boolean
    /**
     * The heights a bottom sheet rests at, each the amount of the panel
     * showing: a number of pixels, or a percentage of the panel's own
     * height. The sheet opens at the first, a swipe moves it between them,
     * and a press on `Sheet.Handle` moves it to the next, from the last
     * back to the first. React Aria's own prop, under its own name.
     *
     * End on `'100%'` for a sheet that can show all of itself: its body
     * scrolls only while the whole panel is showing, and short of that a
     * swipe on the body moves the sheet instead. The side sheet has one
     * width and ignores them.
     */
    snapPoints?: Array<number | string>
    /** A function may compute the style from the panel's render state. */
    style?: StyleOrFunction<SheetRenderProps>
  }

type SheetProps = Omit<DialogTriggerProps, 'children'> & {
  children?: ReactNode
}

type SheetTitleProps = HeadingProps

export type { SheetContentProps, SheetProps, SheetTitleProps }

export {
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHandle,
  SheetHeader,
  SheetTitle,
}

export default Sheet
