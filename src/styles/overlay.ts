import type { PopoverRenderProps } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'

import {
  colors,
  media,
  motion,
  radii,
  shadows,
  spacing,
} from '../tokens/design.tokens.stylex'
import { layers } from './layers.stylex'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// What every overlay shares, drawn once. Popover's anchored surface and its
// entry, Sheet's scrim, and the element that carries the dialog role inside
// each of them; the coverage plan brings a dozen more overlays — Menu, Select,
// ComboBox, Tooltip, the date pickers, Dialog — and each would otherwise have
// written the same surface and the same scrim a second time. Geometry stays
// with the component: how wide a popover is, which edge a sheet is pinned to,
// where a dialog sits, are each overlay's own decision.
//
// Every one of these is portalled to the end of the body, which is why each
// component takes a `container` prop and documents the same caveat: an app
// that scopes its StyleX theme to a subtree has to point the portal inside it,
// or the surface renders outside the theme and falls back to the page's
// scheme and tokens.
//
// Portalled to the end of the body, an element with no `z-index` paints level
// with the page's own unlayered content, so a modal's scrim takes a layer
// from src/styles/layers.stylex.ts, which sets the order every overlay
// stacks in over the page.
//
// An anchored surface leaves as it arrived, the other way round and quicker:
// back down to the scale it grew from as it fades, over `duration-short2`
// on the accelerating curve, against an entry of `duration-short3` on the
// decelerating one. That is how Material Design has a surface leave — the
// person has already moved on, so it gets out of the way faster than it
// came. React Aria keeps a closing surface mounted only while an animation
// is running on it, so for those 150ms it is still on the page: it takes
// `pointer-events: none` from the moment it starts to leave, so a press
// meanwhile reaches what lies beneath rather than a surface that is going
// away, and `Popup` in src/overlay/popup.tsx, which every such surface
// renders through, makes it inert and settles an exit that is interrupted
// or cancelled. A sheet leaves with movement of another kind, and none of
// it is a CSS animation: its panel is moved by scrolling, since a scroll is
// what a swipe makes, so it scrolls out as it scrolled in — see
// src/components/sheet/index.tsx.

// The scrim settles before the panel it sits behind arrives: shorter than
// any panel's entry, so the two do not finish together.
const fadeIn = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
})

// An anchored surface grows from the edge it is anchored by rather than from
// its own centre, which is what makes it read as coming out of the trigger.
// The origin is a separate style, chosen from the placement React Aria
// reports, so the same keyframes serve all four sides.
//
// It grows from 80% of its size. Kanso's motion tokens hold durations and
// curves but no scale, so the figure is Material Design's: its menu grows
// from and shrinks back to 0.8 (`ClosedScaleTarget` in Compose Material 3's
// `Menu.kt`, and `scale(0.8)` on MDC Web's menu surface). The figure is for
// a surface coming out of its trigger; one that fills the window instead
// sets `--popup-scale-from` to a scale of its own, which the keyframes read,
// as SearchView does at full screen.
const scaleIn = stylex.keyframes({
  from: { opacity: 0, transform: 'scale(var(--popup-scale-from, 0.8))' },
  to: { opacity: 1, transform: 'scale(1)' },
})

// The same path back, for a surface React Aria is holding on the page while
// it closes.
const scaleOut = stylex.keyframes({
  from: { opacity: 1, transform: 'scale(1)' },
  to: { opacity: 0, transform: 'scale(var(--popup-scale-from, 0.8))' },
})

const overlay = stylex.create({
  // The scrim behind a sheet: the scrim's colour and its fade, and none of
  // its place. React Aria draws the sheet's scrim inside the layer the panel
  // shares and positions it there itself, and a layer of its own would put it
  // over the panel rather than behind it.
  //
  // The fade is the reduced motion one. Otherwise the sheet hands React Aria
  // a swipe animation for the scrim, which darkens it as the panel scrolls in
  // and lifts it as the panel scrolls out, and React Aria sets that inline
  // over this one — so the scrim keeps its documented duration under reduced
  // motion, as `scrim` below does, and follows the panel the rest of the
  // time.
  backdrop: {
    animationDuration: motion.durationShort2,
    animationName: fadeIn,
    animationTimingFunction: motion.easingStandard,
    backgroundColor: colors.scrim,
    boxSizing: 'border-box',
  },
  fromBottom: { transformOrigin: 'bottom center' },
  fromLeft: { transformOrigin: 'left center' },
  fromRight: { transformOrigin: 'right center' },
  fromTop: { transformOrigin: 'top center' },
  // The ring on a modal panel's body while it is a tab stop, which it is only
  // while its content runs past it and nothing inside it takes focus — see
  // useScrollStop. Drawn inside the body
  // rather than around it, since the body runs to the panel's edges and the
  // panel clips whatever passes them.
  //
  // Kanso's ring, `focus-ring` at 2px, as every Kanso surface draws it, and
  // `Highlight` under forced colours for the reason src/styles/focus.ts
  // gives.
  modalBodyRing: {
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '-2px',
    outlineStyle: { ':focus-visible': 'solid', default: 'none' },
    outlineWidth: '2px',
  },
  // The element with the dialog role inside a modal panel. It fills the panel
  // and lays the panel's parts out as a column, and shows no ring of its own
  // when React Aria focuses it, since the scrim already marks the panel out.
  //
  // `minBlockSize: 0` is what lets the body scroll. A panel only capped by a
  // max height — the basic dialog, the bottom sheet — has no definite height
  // for `100%` to resolve against, and a flex item's minimum is its content,
  // so without it the element grew to the whole body and the panel clipped
  // the rest, actions included. Allowed to shrink, it stops at the panel's
  // cap and the body takes the overflow.
  modalDialog: {
    blockSize: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    minBlockSize: 0,
    outlineStyle: 'none',
  },
  // The anchored surface itself, without its padding: a menu's items run to
  // its edges where a popover's content is inset, so each consumer adds its
  // own. React Aria measures the room between the anchor and the edge of the
  // viewport and sets it as the max height inline, so the surface scrolls
  // rather than running off the screen.
  popup: {
    // A badge's ring, in the surface's fill, and its own `ink` mark,
    // whatever ground the surface was opened from — see
    // src/components/badge. A surface laying a fill of its own over this
    // one sets the ring with it.
    '--badge-count-color': 'initial',
    '--badge-mark-color': 'initial',
    '--kui-color-ring': colors.surfaceContainer,
    // Reduced motion zeroes the duration, which lands the surface in its
    // settled state with the scale never drawn. What it cannot do is swap the
    // keyframes for a fade, which is the kinder answer and the one a sheet
    // and a dialog would want more than this does: StyleX rejects the same
    // at-rule twice in one property, so an `animationName` already keyed
    // the breakpoint — as theirs are — has nowhere to put the preference,
    // and keyed flat the preference loses, since StyleX sorts a width query
    // into a later layer than this one. Four overlays answering the
    // preference the same way is worth more than this one answering it
    // better, and the scrim behind a sheet or a dialog still fades, so the
    // arrival is not silent. A popup needs less: it opens under the thing
    // that was just pressed.
    animationDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationShort3,
    },
    animationName: scaleIn,
    // Decelerating, so the surface arrives quickly and settles.
    animationTimingFunction: motion.easingEmphasizedDecelerate,
    backgroundColor: colors.surfaceContainer,
    // What the surface's edge becomes under forced colours, where the
    // `boxShadow` below is gone. That mode drops box shadows outright and
    // paints the fill in `Canvas`, the colour it paints the page in, so the
    // surface would be the page's own colour laid over the page with nothing
    // at its edge — a menu's items running straight into whatever the page
    // draws behind them. A border is a property the mode keeps, and a
    // `CanvasText` one is how the browser draws the edge of its own popover
    // and dialog. Inside the size rather than around it, since the surface is
    // `border-box`, so a select's list stays the width of its field. None of
    // it is drawn while forced colours are off.
    borderColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderRadius: radii.md,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: null, [FORCED_COLORS]: '1px' },
    boxShadow: shadows.elevation2,
    boxSizing: 'border-box',
    color: colors.onSurface,
    overflowY: 'auto',
    // A scroll that reaches the surface's end stays inside it. Left to chain,
    // the next swipe or wheel turn scrolled the page instead, and React Aria
    // closes a non-modal surface — a popover, a combo box's list — when its
    // anchor scrolls, so one flick past the end lost the surface. The page
    // still scrolls when it is scrolled directly.
    overscrollBehavior: 'contain',
  },
  // The element with the dialog role inside an anchored surface. React Aria
  // focuses the dialog itself when nothing inside it takes focus, so it is a
  // focusable element and needs a ring for the case where a keyboard put it
  // there — the same treatment Tabs gives its panel.
  popupDialog: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.sm,
  },
  // A closing surface, laid over `popup` by every consumer from the
  // `isExiting` React Aria reports — see the note on exits at the top of
  // this module. The fill mode holds it at the end of the path for the frame
  // between the animation ending and React Aria unmounting it, so it does
  // not flash back to full size. Reduced motion zeroes it, as it zeroes the
  // entry, so the surface goes at once. Keyframes start from their own first
  // frame rather than from where the surface is, so an interruption jumps: a
  // surface closed partway through its entrance starts its exit from full
  // size, and one reopened partway through its exit starts its entrance from
  // nothing, as Menu's surface does.
  popupExiting: {
    animationDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationShort2,
    },
    animationFillMode: 'forwards',
    animationName: scaleOut,
    // Accelerating, so the surface gathers speed as it goes.
    animationTimingFunction: motion.easingEmphasizedAccelerate,
    pointerEvents: 'none',
  },
  // The scrim is the scrim role as it is: the token carries its own alpha, 0.4
  // in light and 0.6 in dark, so it is not mixed down again here.
  //
  // Every modal draws one, a modal opened over another included, and that is
  // deliberate: each dims what is behind it, so the modal beneath is set back
  // behind the one above it as the page is behind the first, and the page
  // behind both is dimmed twice over. `Nested` in
  // src/components/dialog/index.stories.tsx shows it.
  //
  // The one animation here that keeps its duration under reduced motion, and
  // deliberately: a cross-fade moves nothing, and `popup` above is already
  // leaning on this one still playing — with every panel arriving instantly,
  // the ground darkening is the whole of what says an overlay opened. Left to
  // follow the rest, the four overlays would appear with no cue at all.
  scrim: {
    animationDuration: motion.durationShort2,
    animationName: fadeIn,
    animationTimingFunction: motion.easingStandard,
    backgroundColor: colors.scrim,
    boxSizing: 'border-box',
    inset: 0,
    position: 'fixed',
    // Above the page's own layered content, and the panel with it, since it
    // is the scrim's child — see src/styles/layers.stylex.ts.
    zIndex: layers.modal,
  },
})

// The origin for a surface docked to its anchor above the breakpoint and
// centred in the window below it, as the date and colour pickers and
// SearchView are. Docked, it is the edge the surface is anchored by, as
// `popupOrigin` gives every anchored overlay, and the two maps agree side for
// side. Below the breakpoint it is the surface's own centre, since there it
// sits in the middle of the window anchored to nothing. A map of its own
// rather than `popupOrigin` with a reset after it: StyleX resolves a property
// whole, so a later `transformOrigin` keyed on the breakpoint alone would
// drop the docked origin rather than add to it.
const dockedOrigins = stylex.create({
  bottom: {
    transformOrigin: { default: 'top center', [media.belowMedium]: 'center' },
  },
  left: {
    transformOrigin: { default: 'right center', [media.belowMedium]: 'center' },
  },
  right: {
    transformOrigin: { default: 'left center', [media.belowMedium]: 'center' },
  },
  top: {
    transformOrigin: {
      default: 'bottom center',
      [media.belowMedium]: 'center',
    },
  },
})

// Which side the surface opened on, and the origin its entry grows from.
// Keyed on the placement React Aria reports rather than the one asked for,
// since the surface flips to the opposite side when there is no room on its
// own; `center` is the placement React Aria reports for an anchor it could
// not place beside, and grows from the top like the default.
const origins = {
  bottom: overlay.fromTop,
  center: overlay.fromTop,
  left: overlay.fromRight,
  right: overlay.fromLeft,
  top: overlay.fromBottom,
}

/** Where along that side it lines up with the anchor. */
type OverlayAlign = 'center' | 'end' | 'start'

/**
 * Which side of the anchor a surface opens on. `start` and `end` are the
 * inline sides by the writing direction, the right and the left in a
 * right-to-left layout; `left` and `right` stay where they are in either.
 */
type OverlaySide = 'bottom' | 'end' | 'left' | 'right' | 'start' | 'top'

/**
 * The origin a surface docked above the breakpoint and centred below it
 * grows from, for the placement React Aria reports. `null` and `center`
 * grow from the top as `bottom` does.
 */
function dockedOrigin(placement: PopoverRenderProps['placement']) {
  return placement === null || placement === 'center'
    ? dockedOrigins.bottom
    : dockedOrigins[placement]
}

/**
 * React Aria's placement, from the side and the alignment a call site names.
 * Its own vocabulary pairs a side with `top`/`bottom` on the inline sides and
 * `start`/`end` on the block ones; a call site should not have to know which
 * of the two it is asking for, so this maps one onto the other. The inline
 * sides take in `start` and `end`, which React Aria turns into the left or
 * the right by the locale's direction as it places the surface, so what it
 * reports, and what `popupOrigin` reads, is always a physical side.
 *
 * Shared by every anchored overlay rather than kept in one, since which side
 * a surface opens on is the same question for a popover, a menu and a
 * tooltip.
 */
function placementOf(side: OverlaySide, align: OverlayAlign) {
  if (align === 'center') {
    return side
  }
  if (side === 'top' || side === 'bottom') {
    return `${side} ${align}` as const
  }
  return `${side} ${align === 'start' ? 'top' : 'bottom'}` as const
}

/**
 * The origin an anchored surface grows from, for the placement React Aria
 * reports through its render state. `null`, before the surface has been
 * placed, grows from the top as `bottom` does.
 */
function popupOrigin(placement: PopoverRenderProps['placement']) {
  return origins[placement ?? 'bottom']
}

export type { OverlayAlign, OverlaySide }

export { dockedOrigin, overlay, placementOf, popupOrigin }
