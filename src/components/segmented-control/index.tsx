'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  FocusableElement,
  Key,
  ToggleButtonGroupProps as RACToggleButtonGroupProps,
  ToggleButtonProps as RACToggleButtonProps,
  SharedElementRenderProps,
  ToggleButtonRenderProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import {
  SelectionIndicator as RACSelectionIndicator,
  ToggleButton as RACToggleButton,
  ToggleButtonGroup as RACToggleButtonGroup,
} from 'react-aria-components'

import type { LabelledByAttribute } from '../../render/name'

import { warnDeprecated } from '../../deprecation'
import { CheckGlyph } from '../../glyphs'
import { usePressType } from '../../hooks/usePressType'
import { useRipple } from '../../hooks/useRipple'
import { useToggleGroupDisabled } from '../../hooks/useToggleGroupDisabled'
import { ariaAttributesOf, toggleButtonRenderer } from '../../render/aria'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStatefulStyles } from '../../styles/merge'
import { layerVars, rippleTiming } from '../../styles/state-layer.stylex'
import { toggleGroupRenderer, useRadioItem } from '../../toggle-group'
import {
  colors,
  motion,
  radii,
  shadows,
  spacing,
  stateLayerOpacity,
  typography,
} from '../../tokens/design.tokens.stylex'

// Kanso's SegmentedControl page (`k-seg`): two to five segments in one
// sunken pill, of which one or several are chosen. The track is
// `surface-sunken` with 4px of padding and 2px between segments; a segment is
// a 36px pill with 16px of inline padding and its label in `t-body-small`'s
// 14px at weight 500, in `ink-muted`. The chosen segment is lifted out of the
// track: `kanso-surface` inside a 1px `outline` edge with `shadow-kanso-1`,
// and its label turns `ink` at weight 600. Those are its two cues — the
// lifted, outlined surface and the heavier, darker label — and neither is a
// hue, so the choice reads in greyscale and is ink in every product. Every
// label keeps the width its heavier weight takes, so choosing a segment
// moves nothing.
//
// What a screen reader hears follows the selection mode, and React Aria
// decides it rather than this component. Choosing one of the segments is a
// radio group, so the track is a `radiogroup` and each segment a `radio`
// reporting `aria-checked`; choosing several is a `toolbar` of buttons each
// reporting `aria-pressed`. That is the right mapping for both, and it is
// why the mode is a word on the group rather than two components.
//
// React Aria stops at the name, though: its single mode is announced as a
// radio group and behaves as a toolbar. So that mode takes the rest of the
// radio group pattern from the ARIA Authoring Practices, a deliberate
// departure from React Aria's `ToggleButtonGroup` that a single-selecting
// ButtonGroup shares, through src/toggle-group, in three parts. The chosen
// segment cannot be pressed off, since a radio group always holds a choice
// and the page's single-select set always keeps one segment chosen;
// `disallowEmptySelection={false}` gives React Aria's default back. The
// arrow keys choose as they move, wrapping at either end, with Home and End
// choosing the first and last segment. And the chosen segment is the set's
// one Tab stop, so Tab lands on the choice. Under React Aria the arrows
// moved focus alone and stopped at the ends, so a screen reader reached each
// radio without it being checked, choosing one took a separate Space, and
// Tab entered on the first segment whichever was chosen. Choosing several
// keeps React Aria's toolbar keys, where the arrows only move between
// buttons and Space toggles one.
//
// Six things are this component's own.
//
// **The segments are one track, not a row of buttons.** The track is the
// sunken pill and each segment a pill inside it, with a transparent 1px edge
// the chosen container draws its outline on. Under forced colours every
// segment draws that edge in `ButtonText`, so each keeps a visible boundary
// in a mode that paints the track's fill away.
//
// **Every segment is the same width**, which departs from Kanso. Kanso's
// default set, `k-seg`, is as wide as its labels, and only `k-seg--fill`
// gives equal segments; here the track is always a grid of equal columns, as
// it was before the set moved to Kanso, so a set's segments line up whatever
// their labels. The container itself is still as wide as its widest label
// asks, plus the room described next, and a `className` width makes it fill.
//
// **A chosen segment draws no check.** Kanso's page has none, since the
// lifted surface and the label's weight already say which is chosen.
// Material Design's check is still drawn where `showSelectedIcon` asks for
// it, which is deprecated and warns in development: in the icon slot, so a
// segment given an `icon` shows the icon while unselected and the check once
// chosen.
//
// A segment with an `icon` and no label is drawn that way whatever the set
// says. It keeps its icon when chosen, since the icon is all that tells it
// from its neighbours, and a check in its place would hide which of them is
// the chosen one.
//
// Under forced colours a fill is painted in the page's own `Canvas`, so the
// chosen container is `Highlight` with its label in `HighlightText` — the
// pair the mode gives whatever is chosen — and a disabled chosen one keeps
// a `GrayText` ring rather than a fill, which leaves its `GrayText` label
// readable.
//
// **A label never changes width with the choice.** A chosen label is
// heavier, and a heavier run of text is wider, so every label holds an
// invisible copy of its text at the chosen weight under it, and takes
// whichever of the two is wider. A label that is not plain text has no copy
// to hold and is drawn as it is.
//
// Every segment that could ever draw that slot keeps room for it whether
// or not it is drawing one. Sized by what it drew, the slot made the widest
// segment whichever one was chosen, and the whole track changed width with
// the choice — moving every label, and moving the ground under the chosen
// container while it was sliding across it. The mechanism is Angular
// Material's button toggle: the slot opens from 0 to 18dp and the space it
// lands in opens beside it, both over `durationShort2`. Here that space is
// two spacers either side of the label, which trade it between them: half
// on each side while nothing is drawn, so a bare label stays centred, and
// all of it on the leading side, where the slot sits, once something is.
// Their total never changes, so neither does the segment's width. Angular
// Material has no case of the first kind, since its toggles are sized by
// their own content rather than by the widest of them.
//
// That room gives way before the label does. A track with room to spare is
// the widest label plus 26dp per segment, which is what the widest column
// already measured while its own segment was the chosen one. A track
// squeezed below that — long labels on a phone — gives the reserve back
// first, then the 8px of Kanso's 16px padding beyond the 8px a segment
// always keeps, and then the glyphs themselves. A label shows whole in a
// segment 16px wider than it, or 42px while a glyph is drawn beside it, plus
// the segment's edge, so on a phone a check or an icon is what cuts a label
// that would otherwise fit. Once any segment's label would be cut beside its
// glyph, the whole set stops drawing them: no check and no icons, and the
// chosen segment's lifted surface and heavier label say which it is. The whole set rather than the one segment, since a
// set choosing several would otherwise draw one chosen segment one way and
// the next another. And any segment rather than the chosen one, since a
// check that would cut a label only once its segment is chosen is the same
// cut a moment later, and choosing should not turn the glyphs off or on.
// Only past that is a label cut short, with an ellipsis
// and a `title` that shows it whole. The track's width still never depends
// on the choice: squeezed, its columns are the container's, shared equally,
// and the glyphs giving way frees room inside them without moving them.
//
// Angular Material delays the check's own transition by 45ms so the space
// opens before the glyph arrives. That is dropped rather than carried as a
// literal: there is no motion token for it, and the slot here opens from its
// centre rather than its leading edge, so the check and the label never
// cross even when the two run together.
//
// **The chosen container is an element of its own, and it moves.** It is
// React Aria's `SelectionIndicator`, a shared element rendered inside every
// segment and drawn in the chosen one: on a change it keeps the old one
// until it has finished moving, so two exist while it slides. No
// `SharedElementTransition` is rendered here, because `ToggleButtonGroup`
// wraps its children in one already — worth saying, since the primitive
// throws outside a scope wherever else it is used.
//
// It is Kanso's chosen container: it covers the segment, which is the box a
// background painted, so the fill, its edge and its shadow are what travel —
// Material Design's expressive slide, kept in Kanso's colours where Kanso's
// page draws the change at once. Three things follow. It is drawn behind the segments rather
// than inside one, or a container crossing a neighbour would pass over that
// neighbour's label and the rule beside it. Its corners have to match
// whichever segment it is in, which the segment hands down as a custom
// property, because a child cannot read its own parent's place in the track.
// And the state layers move onto a layer of their own above it, since a
// container that slides away would otherwise take the hover with it and off
// the segment under the pointer.
//
// **Choosing several animates differently, rather than the same way twice.**
// A shared element is one element: it can move between segments, but with
// several chosen there is no single segment for it to be at. So
// `selectionMode="multiple"` names only `opacity` in the transition, nothing
// positional is snapshotted, and each container fades in and out where it
// is; `single` names `translate` and `border-radius` as well, and the one
// container travels between segments.
//
// **The states are Kanso's.** Hover, focus and press lay the label's own
// colour over the segment at 8%, 10% and 12%, the press drawn by the ripple
// under a pointer and by the flat layer for a key, never both. The focus
// ring is Kanso's, 2px of `focus-ring` 2px outside the segment.
//
// Vertical is React Aria's and is not passed through, since Kanso's page
// draws one row and a column of segments is a different shape — the equal
// columns would have to mean something else.

// Whether a chosen segment draws the check. A context rather than a prop on
// each segment, since it is the set's decision and repeating it on every
// segment is how the two drift.
const ShowSelectedIconContext = createContext(false)

// Which of the two animations the chosen container plays. Read from a
// context for the same reason, and because React Aria's own state context
// holds the mode in a shape this would have to narrow before using.
const SelectionModeContext = createContext<SelectionMode>('single')

// Whether the set has stopped drawing glyphs because one would cut a label,
// and how a segment says whether its own would. The segments measure, since
// each holds its own label; the set decides, since the decision is the whole
// set's. See the header.
const CrowdingContext = createContext<Crowding>({
  crowded: false,
  report: () => undefined,
})

interface Crowding {
  crowded: boolean
  report: (key: Key, crowded: boolean) => void
}

type Ripple = ReturnType<typeof useRipple<FocusableElement>>

type SelectionMode = NonNullable<RACToggleButtonGroupProps['selectionMode']>

// Kanso's 18px icon slot, and the room a segment keeps for it: the slot
// plus the gap between it and the label. Half of that room sits on each side
// of the label while nothing is drawn, which is what keeps a bare label
// centred; see `labelReserved`.
const GLYPH_SIZE = '18px'
const GLYPH_RESERVE = `calc(${GLYPH_SIZE} + ${spacing.kansoSm})`
const GLYPH_RESERVE_HALF = `calc((${GLYPH_SIZE} + ${spacing.kansoSm}) / 2)`

// The part of Kanso's 16px padding a segment gives back on a narrow track:
// the padding is 8px, and the rest sits in the spacers, which shrink.
const PADDING_GIVE = `calc(${spacing.kansoLg} - ${spacing.kansoSm})`

// Kanso's segment, 36px tall inside the track's 4px of padding, and the pill
// radius taken down to what the browser draws at that height — see
// `segment`.
const SEGMENT_HEIGHT = '36px'
const SEGMENT_RADIUS = `min(${radii.kansoPill}, 18px)`

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// The segment's own spelling of `RETURNING` in src/styles/state-layer.ts:
// its layer is the ripple's earlier sibling rather than its host, so it
// reads the ripple's mark across from it.
const returnIn = stylex.keyframes({
  from: { [layerVars.returning]: 0 },
  to: { [layerVars.returning]: 1 },
})

const RIPPLE_FADING = ':has(~ [data-ripple-shown="fading"])'

const RETURNING = {
  animationDuration: {
    default: null,
    [RIPPLE_FADING]: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: rippleTiming.fadeOut,
    },
  },
  animationName: { default: null, [RIPPLE_FADING]: returnIn },
  animationTimingFunction: { default: null, [RIPPLE_FADING]: 'linear' },
  [layerVars.returning]: {
    ':has(~ [data-ripple-shown="pressed"])': 0,
    default: 1,
  },
}

const styles = stylex.create({
  // The check, or the icon a segment carries: the page's 18dp icon, at the
  // end of the leading spacer, so it sits against the label it marks.
  //
  // `fontSize` as well as the box, so a glyph drawn in `em` or an icon font
  // lands at the same size an SVG does, exactly as the field chrome sizes
  // the icons it is handed.
  //
  // The slot is 0 wide and clips until something is drawn in it, so the
  // check wipes out from the centre rather than appearing at full size. It
  // is kept in the DOM either way: this is Angular Material's button toggle,
  // whose comment records that adding and removing the element is what broke
  // layouts there before the transition was added.
  glyph: {
    '@media (prefers-reduced-motion: reduce)': {
      transitionDuration: '0s',
    },
    alignItems: 'center',
    blockSize: GLYPH_SIZE,
    boxSizing: 'border-box',
    display: 'inline-flex',
    flexShrink: 0,
    fontSize: GLYPH_SIZE,
    inlineSize: 0,
    justifyContent: 'center',
    overflow: 'hidden',
    // Neither the check nor an icon is a press target; the segment is.
    pointerEvents: 'none',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'inline-size, margin-inline-end',
    transitionTimingFunction: motion.easingStandard,
  },
  glyphDrawn: {
    inlineSize: GLYPH_SIZE,
  },
  // 8px between a glyph and the label beside it.
  glyphGap: {
    marginInlineEnd: spacing.kansoSm,
  },
  // Sized rather than filling the slot, so that a slot part-way through its
  // transition clips the glyph instead of squashing it.
  glyphSvg: {
    blockSize: '100%',
    flexShrink: 0,
    inlineSize: GLYPH_SIZE,
  },
  // The chosen container, drawn as an element rather than as the segment's
  // own background so that it can move between segments.
  //
  // `inset` is negative by the segment's border width, so the element covers
  // the border box — where a background paints, and so where this one has to
  // paint to look the same standing still. `zIndex` then puts it behind the
  // segments rather than inside one, which is what the negative inset needs
  // and what a slide needs too: the labels and the track's rules are drawn
  // over it, so a container crossing a neighbour passes behind its label
  // instead of over it, and the rules stay unbroken. See `root` for the one
  // line that keeps "behind" inside the track.
  //
  // The corners come from the segment through custom properties rather than
  // `inherit`, and the difference is the whole reason they exist: `inherit`
  // would hand over the token's own 9999px, and the browser clamps that to
  // half the box before drawing it. A clamped value cannot be interpolated —
  // a transition from 9999px to 0 holds the clamped shape for 99.8% of its
  // run and then collapses in the last frame — so the segment passes down a
  // value already taken down to what it draws.
  //
  // Kanso's lifted segment: `kanso-surface`, a 1px `outline` edge drawn over
  // the segment's own transparent one, and `shadow-kanso-1`.
  indicator: {
    backgroundColor: {
      default: colors.kansoSurface,
      [FORCED_COLORS]: 'Highlight',
    },
    borderColor: { default: colors.outline, [FORCED_COLORS]: 'Highlight' },
    borderEndEndRadius: 'var(--segment-indicator-radius-end)',
    borderEndStartRadius: 'var(--segment-indicator-radius-start)',
    borderStartEndRadius: 'var(--segment-indicator-radius-end)',
    borderStartStartRadius: 'var(--segment-indicator-radius-start)',
    borderStyle: 'solid',
    borderWidth: '1px',
    boxShadow: shadows.kanso1,
    boxSizing: 'border-box',
    inset: '-1px',
    // Neither this nor the state layer is a press target; the segment is.
    pointerEvents: 'none',
    position: 'absolute',
    zIndex: -1,
  },
  // The container a chosen segment keeps while disabled. Kanso's page names
  // no disabled segment, and dropping this one would take with it one of the
  // two things saying which segment is chosen — so it stays, flat, with its
  // edge at Kanso's 12%.
  indicatorDisabled: {
    backgroundColor: {
      default: colors.kansoSurface,
      [FORCED_COLORS]: 'Canvas',
    },
    borderWidth: { default: '1px', [FORCED_COLORS]: '2px' },
    boxShadow: 'none',
  },
  // Arriving with nowhere to move from, and leaving with nowhere to move to.
  // React Aria marks both states on the element, and the container fades
  // through them rather than appearing and vanishing at full strength.
  indicatorHidden: {
    opacity: 0,
  },
  // Choosing several. Naming `opacity` alone is what keeps each container
  // where it is: React Aria's shared element snapshots the properties a
  // transition names, so with nothing positional among them there is no
  // position to move from.
  indicatorInPlace: {
    '@media (prefers-reduced-motion: reduce)': {
      transitionDuration: '0s',
    },
    transitionDuration: motion.durationShort2,
    transitionProperty: 'opacity',
    transitionTimingFunction: motion.easingStandard,
  },
  // Choosing one. `transitionProperty` is what makes the container slide
  // rather than jump, and it is load-bearing in a way nothing here shows:
  // the shared element snapshots only the properties a transition names, and
  // takes `none` as "this element does not animate". Drop the line and the
  // container still draws, in the right place, without ever moving.
  //
  // `translate` is the one React Aria computes itself, from the gap between
  // where the container was and where it now is. `border-radius` is the
  // plain kind, and it is named as the shorthand so all four corners
  // interpolate: the ends of the track are round and the joins are square,
  // so a container crossing between them changes shape as it goes.
  //
  // Reduced motion zeroes the duration rather than dropping the transition,
  // which would take the snapshot with it and leave the container no longer
  // positioned correctly.
  indicatorSliding: {
    '@media (prefers-reduced-motion: reduce)': {
      transitionDuration: '0s',
    },
    transitionDuration: motion.durationMedium1,
    transitionProperty: 'translate, border-radius, opacity',
    transitionTimingFunction: motion.easingEmphasized,
  },
  // The label truncates rather than wrapping: the track is one row, and a
  // second line would push its neighbours out of shape.
  //
  // It holds its own width while the spacers beside it give theirs back —
  // `flexShrink: 0` is what puts the label last — and the most it can take
  // is the segment's content box, which is where it starts to be cut.
  //
  // `scrollMarginInlineStart` lays nothing out: nothing scrolls the label
  // into view. It is the glyph's room, resolved to pixels where
  // `useLabelFit` can read it, so the measurement takes the room from the
  // tokens rather than repeating it as a number.
  label: {
    '@media (prefers-reduced-motion: reduce)': {
      transitionDuration: '0s',
    },
    flexShrink: 0,
    maxInlineSize: '100%',
    minInlineSize: 0,
    overflow: 'hidden',
    scrollMarginInlineStart: GLYPH_RESERVE,
    textOverflow: 'ellipsis',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'max-inline-size',
    transitionTimingFunction: motion.easingStandard,
    whiteSpace: 'nowrap',
  },
  // Beside a glyph: the content box less the glyph and its gap, which the
  // leading spacer keeps however narrow the segment is.
  labelBeside: {
    maxInlineSize: `calc(100% - ${GLYPH_RESERVE})`,
  },
  // A chosen label under forced colours, which draws a `Canvas` backplate
  // behind text to keep it readable on whatever the author painted — and on
  // a `Highlight` container that backplate put `HighlightText` on white, so
  // the chosen segment's label vanished into a blank box. Opted out, the
  // label sits on the container it was coloured for, as a selected list
  // row's does.
  labelChosen: {
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
  },
  // The invisible copy of the label at the chosen weight, under it, which is
  // what keeps the label as wide as it will be once chosen — see the header.
  // A block of no height, so it widens the label and draws nothing.
  labelReserve: {
    '::after': {
      blockSize: 0,
      content: 'attr(data-label)',
      display: 'block',
      fontWeight: typography.weightSemibold,
      overflow: 'hidden',
      visibility: 'hidden',
    },
  },
  // The track: equal columns, each as wide as the widest segment asks for,
  // which is the page's segment width of the container over their number.
  // A grid rather than a flex row because `1fr` columns are equal where
  // `flex: 1` only shares out what is left over.
  //
  // `isolation` is what keeps the chosen container and the state layer
  // inside the track. Both are drawn behind the segments with a negative
  // `zIndex`, and a segment is a positioning context rather than a stacking
  // one, so without a stacking context here "behind" would mean behind
  // whatever the page happens to provide — and the two would disappear under
  // it.
  //
  // Kanso's sunken pill: `surface-sunken`, 4px round the segments and 2px
  // between them. Under forced colours its fill is painted away, and the
  // segments' own edges are what draw the set.
  root: {
    backgroundColor: colors.surfaceSunken,
    borderRadius: radii.kansoPill,
    boxSizing: 'border-box',
    columnGap: spacing.kanso2xs,
    display: 'inline-grid',
    gridAutoColumns: '1fr',
    gridAutoFlow: 'column',
    isolation: 'isolate',
    padding: spacing.kansoXs,
  },
  // One segment: Kanso's 36px pill, with a transparent 1px edge.
  //
  // The two custom properties are that shape again, taken down to the 18px
  // the browser draws it at — half the segment's height — so that the chosen
  // container can interpolate between them. See `indicator`.
  //
  // There is no `gap`: the label and the two spacers either side of it are
  // the only children laid out in flow, since the chosen container, the
  // state layer and the ripple are all positioned, and the 8px between a
  // glyph and its label is the glyph's own margin — see `spacer`. The
  // padding is 8px of Kanso's 16; the spacers hold the rest.
  segment: {
    '--segment-indicator-radius-end': SEGMENT_RADIUS,
    '--segment-indicator-radius-start': SEGMENT_RADIUS,
    // A 48px target over a 36px segment: a transparent box reaching 6px past
    // the top and bottom, past the track's own 4px of padding. Not across,
    // since the segments sit 2px apart and a reach there would lay each
    // one's target over its neighbour's. A pixel longer than the arithmetic,
    // since the box is placed from inside the segment's 1px border.
    '::before': {
      content: '""',
      insetBlock: `calc((${SEGMENT_HEIGHT} - 48px) / 2 - 1px)`,
      insetInline: 0,
      position: 'absolute',
    },
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    alignItems: 'center',
    backgroundColor: 'transparent',
    blockSize: SEGMENT_HEIGHT,
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'ButtonText' },
    borderRadius: radii.kansoPill,
    borderStyle: 'solid',
    borderWidth: '1px',
    boxSizing: 'border-box',
    cursor: 'pointer',
    display: 'inline-flex',
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.weightMedium,
    justifyContent: 'center',
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
    minInlineSize: 0,
    paddingBlock: 0,
    paddingInline: spacing.kansoSm,
    // The ripple fills and clips to this, and the chosen container and the
    // state layer are placed against it, so it only has to be a positioning
    // context.
    position: 'relative',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'color',
    transitionTimingFunction: motion.easingStandard,
  },
  // Disabled: everything in it at Kanso's 38%. The container is
  // `indicatorDisabled`, since that is the element it is drawn on.
  segmentDisabled: {
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'GrayText' },
    cursor: 'not-allowed',
  },
  // Chosen: the label in `ink` at weight 600, the second of the two cues.
  segmentSelected: {
    color: { default: colors.ink, [FORCED_COLORS]: 'HighlightText' },
    fontWeight: typography.weightSemibold,
  },
  segmentUnselected: {
    color: colors.inkMuted,
  },
  // The two spacers either side of the label, which hold the room a glyph
  // needs — see the header. Each is at least the 8px of Kanso's padding
  // the segment does not keep, and everything in them is given back before
  // the label is cut. A width rather than a `flex-basis`, since an empty
  // element's own size is what the track's columns are measured from.
  spacer: {
    '@media (prefers-reduced-motion: reduce)': {
      transitionDuration: '0s',
    },
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 1,
    inlineSize: PADDING_GIVE,
    justifyContent: 'flex-end',
    minInlineSize: 0,
    transitionDuration: motion.durationShort2,
    transitionProperty: 'inline-size, min-inline-size',
    transitionTimingFunction: motion.easingStandard,
  },
  // Nothing drawn: half the reserve on each side, so the label sits in the
  // middle of the segment. A whole reserve on the leading side alone would
  // hold the track just as still, and is what an earlier version did — it
  // leaves every unchosen label 13px off centre.
  spacerHalf: {
    inlineSize: `calc(${PADDING_GIVE} + ${GLYPH_RESERVE_HALF})`,
  },
  // The leading spacer beside a drawn glyph: the whole reserve, which is
  // exactly what centres the glyph and the label together, and of which the
  // glyph and its gap are never given back.
  spacerHolding: {
    inlineSize: `calc(${PADDING_GIVE} + ${GLYPH_RESERVE})`,
    minInlineSize: GLYPH_RESERVE,
  },
  // The leading spacer of a segment with an icon and no label: the icon
  // alone, matched by the trailing spacer's padding, so the icon is centred.
  spacerIcon: {
    inlineSize: `calc(${PADDING_GIVE} + ${GLYPH_SIZE})`,
    minInlineSize: GLYPH_SIZE,
  },
  // The hover, focus and press layers. Behind the segments with the chosen
  // container, and written after it so it is drawn over it, which is what
  // leaves a hover on the segment under the pointer when the container has
  // slid off to another one.
  //
  // A state layer is the content's own colour at the state's opacity, and
  // the segment's `color` is already that colour in every state — chosen or
  // not — so the layer is `currentColor` at the opacity rather than a
  // `color-mix` per state and per container. The three states come from
  // React Aria's render state rather than from `:hover`, `:active` and
  // `:focus-visible`, because two of those three match the segment and not
  // this element, and it also leaves the layer inert while the segment is
  // disabled: React Aria reports none of the three for a control that
  // cannot be pressed.
  stateLayer: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    backgroundColor: 'currentColor',
    borderRadius: 'inherit',
    boxSizing: 'border-box',
    inset: '-1px',
    opacity: 0,
    pointerEvents: 'none',
    position: 'absolute',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'opacity',
    transitionTimingFunction: motion.easingStandard,
    zIndex: -1,
  },
  // Kanso's 10%, 8% and 12%. The pressed layer is the flat one, for a press
  // the ripple is not drawing. Hover and focus step aside while the ripple,
  // the layer's later sibling, is pressed, and ease back in over its fade,
  // so a release never stacks the layer it brings back under the fading
  // ripple and never leaves the ground lighter than the layer either — see
  // `RIPPLE_PRESSED` in src/styles/state-layer.ts, spelled here for the
  // reason `FORCED_COLORS` is there.
  stateLayerFocus: {
    ...RETURNING,
    opacity: `calc(${stateLayerOpacity.kansoFocus} * ${layerVars.returning})`,
  },
  stateLayerHover: {
    ...RETURNING,
    opacity: `calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning})`,
  },
  stateLayerPressed: {
    opacity: stateLayerOpacity.kansoPressed,
  },
})

type SegmentedControlProps = LabelledByAttribute &
  Omit<
    RACToggleButtonGroupProps,
    'className' | 'disallowEmptySelection' | 'orientation' | 'style'
  > & {
    /** A function may compute the class from the set's render state. */
    className?: RACToggleButtonGroupProps['className']
    /**
     * Whether the chosen segment stays chosen when it is pressed again. On
     * by default while one is chosen, since a radio group always holds a
     * choice; `false` lets a press clear it, as React Aria's own default
     * does. Off by default while several may be, where any of them can be
     * turned off.
     * @default true while one is chosen, false while several may be
     */
    disallowEmptySelection?: boolean
    /**
     * Deprecated: Kanso's chosen segment draws no check, since its lifted
     * surface and heavier label say which it is. `true` still draws Material
     * Design's check before a chosen segment's label, in place of its icon,
     * and warns once in development.
     * @deprecated Leave it out; Kanso draws no check.
     * @default false
     */
    showSelectedIcon?: boolean
    /** A function may compute the style from the set's render state. */
    style?: RACToggleButtonGroupProps['style']
  }

type SegmentedControlSegmentProps = Omit<
  RACToggleButtonProps,
  'children' | 'className' | 'id' | 'style'
> & {
  /** The segment's label. */
  children?: ReactNode
  /** A function may compute the class from the segment's render state. */
  className?: RACToggleButtonProps['className']
  /**
   * Disables the press ripple. The hover and pressed state layers are
   * unaffected.
   * @default false
   */
  disableRipple?: boolean
  /**
   * An icon before the label, in Kanso's 18px size. Replaced by the check
   * while the segment is chosen only where the set asks for the deprecated
   * check. An icon drawn
   * in `em` takes that size from the slot.
   *
   * Given with no label, the icon is the segment, centred in it and kept
   * while chosen; name the segment with `aria-label` then.
   */
  icon?: ReactNode
  /**
   * The key selection is reported by. Required, because React Aria joins a
   * toggle to its group's selection by this key alone: a segment without one
   * keeps a pressed state of its own, so a set where one is chosen could hold
   * two, and it is announced as a pressed button rather than a radio.
   */
  id: Key
  /** A function may compute the style from the segment's render state. */
  style?: RACToggleButtonProps['style']
}

/**
 * What the glyph slot draws: the check on a chosen segment, or the segment's
 * own icon. `null` for a segment with neither, which leaves the slot empty
 * and closed rather than unrendered. Returns a node rather than letting the
 * type be inferred, since `ReactNode` is a union that includes a promise and
 * an inferred one has to be `async`.
 */
function glyphFor(
  state: ToggleButtonRenderProps,
  icon: ReactNode,
  marked: boolean,
): ReactNode {
  if (state.isSelected && marked) {
    return <CheckGlyph {...stylex.props(styles.glyphSvg)} />
  }
  return icon ?? null
}

// Whether a segment has a label, rather than an icon alone. An empty string
// and a `false` from a condition at the call site are no label either.
function hasLabel(children: ReactNode) {
  return (
    children !== undefined &&
    children !== null &&
    children !== false &&
    children !== ''
  )
}

// The chosen container's class, from the segment's own state and the shared
// element's. A function, because React Aria hands the indicator the entering
// and leaving states the fade is drawn from, and those are the only two the
// element knows about itself.
function indicatorClassName(
  isDisabled: boolean,
  selectionMode: SelectionMode,
): (state: SharedElementRenderProps) => string {
  return (state) =>
    stylex.props(
      styles.indicator,
      selectionMode === 'multiple'
        ? styles.indicatorInPlace
        : styles.indicatorSliding,
      isDisabled && styles.indicatorDisabled,
      isDisabled && kansoDisabled.borderContainerGray,
      (state.isEntering || state.isExiting) && styles.indicatorHidden,
    ).className ?? ''
}

// What a segment draws, from React Aria's render state. Built by a call
// rather than written inline at the prop, which is what react-perf's
// no-new-function-as-prop is after; the React Compiler memoises the result
// on its inputs.
function segmentContent(
  children: ReactNode,
  icon: ReactNode,
  ripple: Ripple,
  selectionMode: SelectionMode,
  marked: boolean,
  crowded: boolean,
  labelRef: (element: HTMLSpanElement | null) => void,
  labelTitle: string | undefined,
  rippling: boolean,
) {
  const labelled = hasLabel(children)
  // The label's text, for the copy at the chosen weight it keeps under it;
  // undefined for a label that is not plain text.
  const labelText = typeof children === 'string' ? children : undefined
  // Whether this segment can ever draw a glyph, and so whether it keeps room
  // for one. A set that draws no check and a segment with no icon of its own
  // never needs the slot, and reserving it there would be dead space in
  // every segment of the track. Read from the set's choice rather than from
  // what is drawn now, so a crowded set keeps the same reserve to give back.
  const reserves = marked || icon !== undefined
  // A crowded set draws no glyph beside a label, and its chosen container is
  // the one a set without a check draws. An icon alone is untouched.
  const checks = marked && !crowded
  const shown = crowded && labelled ? undefined : icon

  return (state: ToggleButtonRenderProps) => {
    const glyph = glyphFor(state, shown, checks)
    const drawn = glyph !== null

    return (
      <>
        <RACSelectionIndicator
          className={indicatorClassName(state.isDisabled, selectionMode)}
        />
        <span
          {...stylex.props(
            styles.stateLayer,
            state.isHovered &&
              !(state.isPressed && rippling) &&
              styles.stateLayerHover,
            state.isFocusVisible && styles.stateLayerFocus,
            state.isPressed && !rippling && styles.stateLayerPressed,
          )}
        />
        <span
          {...stylex.props(
            styles.spacer,
            reserves &&
              (drawn
                ? labelled
                  ? styles.spacerHolding
                  : styles.spacerIcon
                : styles.spacerHalf),
          )}
        >
          {reserves && (
            <span
              {...stylex.props(
                styles.glyph,
                drawn && styles.glyphDrawn,
                drawn && labelled && styles.glyphGap,
              )}
            >
              {glyph}
            </span>
          )}
        </span>
        {labelled && (
          <span
            data-label={labelText}
            ref={labelRef}
            title={labelTitle}
            {...stylex.props(
              styles.label,
              labelText !== undefined && styles.labelReserve,
              drawn && styles.labelBeside,
              state.isSelected && !state.isDisabled && styles.labelChosen,
            )}
          >
            {children}
          </span>
        )}
        <span
          {...stylex.props(
            styles.spacer,
            reserves && !drawn && styles.spacerHalf,
          )}
        />
        {ripple.surface}
      </>
    )
  }
}

/**
 * A row of two to five joined segments, of which one — or with
 * `selectionMode="multiple"`, several — is chosen. Selection is React Aria's:
 * pass `selectedKeys` with `onSelectionChange` to control it, or
 * `defaultSelectedKeys` to let it keep its own. Give every segment an `id`,
 * which is the key selection is reported by.
 *
 * ```tsx
 * <SegmentedControl aria-label="Label" defaultSelectedKeys={['first']}>
 *   <SegmentedControl.Segment id="first">First item</SegmentedControl.Segment>
 *   <SegmentedControl.Segment id="second">Second item</SegmentedControl.Segment>
 * </SegmentedControl>
 * ```
 *
 * Name the set with `aria-label` or `aria-labelledby`, one of which the
 * props require — nothing here labels it for you, and a set with no name is
 * a group a screen reader cannot announce. What it is announced as follows the selection mode: choosing one
 * is a radio group, choosing several a toolbar of two-state buttons. So does
 * how the chosen container moves: it slides between segments while one is
 * chosen, and fades in place while several may be.
 *
 * Choosing one behaves as a radio group too, which React Aria's
 * `ToggleButtonGroup` does not. The chosen segment stays chosen when it is
 * pressed again, unless `disallowEmptySelection` is `false`. The arrow keys
 * move to a segment and choose it, wrapping at either end, and Home and End
 * choose the first and last. Tab lands on the chosen segment, the set's one
 * Tab stop. Choosing several keeps React Aria's keys: the arrows move
 * between segments, and Space or Enter toggles the focused one.
 *
 * The call site's `className` and `style` land on the track, which is the
 * element a layout positions.
 */
function SegmentedControl({
  disallowEmptySelection,
  render,
  selectionMode = 'single',
  // oxlint-disable-next-line typescript/no-deprecated -- read to warn and to keep the deprecated prop working
  showSelectedIcon = false,
  ...props
}: RefAttributes<HTMLDivElement> & SegmentedControlProps) {
  const single = selectionMode === 'single'
  if (showSelectedIcon) {
    warnDeprecated(
      'SegmentedControl',
      'showSelectedIcon',
      "Kanso's chosen segment is lifted and its label heavier, with no check; leave the prop out",
    )
  }
  // The segments whose label a glyph would cut, by key. The set is crowded
  // while it holds any.
  const [crowding, setCrowding] = useState<ReadonlySet<Key>>(NONE_CROWDED)
  // Kept the same across renders, so a segment's report does not run again
  // each time the set's answer changes.
  const report = useCallback((key: Key, crowds: boolean) => {
    setCrowding((current) => {
      if (current.has(key) === crowds) {
        return current
      }
      const next = new Set(current)
      if (crowds) {
        next.add(key)
      } else {
        next.delete(key)
      }
      return next
    })
  }, [])
  const crowded = crowding.size > 0
  const crowdingValue = useMemo(() => ({ crowded, report }), [crowded, report])

  return (
    <ShowSelectedIconContext value={showSelectedIcon}>
      <SelectionModeContext value={selectionMode}>
        <CrowdingContext value={crowdingValue}>
          <RACToggleButtonGroup
            {...props}
            disallowEmptySelection={disallowEmptySelection ?? single}
            render={toggleGroupRenderer(render, single)}
            selectionMode={selectionMode}
            {...mergeStatefulStyles(stylex.props(styles.root), props)}
          />
        </CrowdingContext>
      </SelectionModeContext>
    </ShowSelectedIconContext>
  )
}

const NONE_CROWDED: ReadonlySet<Key> = new Set()

interface LabelFit {
  crowds: boolean
  title: string | undefined
}

/**
 * One segment. Its `id` is what selection is reported by, and its label is
 * what names it. A chosen segment draws a check before the label; an
 * unchosen one draws whatever `icon` holds, if anything.
 */
function SegmentedControlSegment({
  children,
  disableRipple = false,
  icon,
  onClick,
  onContextMenu,
  onKeyDown,
  onKeyUp,
  onPointerCancel,
  onPointerDown,
  onPointerLeave,
  onPointerUp,
  render,
  ...props
}: RefAttributes<HTMLButtonElement> & SegmentedControlSegmentProps) {
  const selectionMode = useContext(SelectionModeContext)
  // Whether this segment draws the check when chosen: the set's choice,
  // unless the segment has no label — see the header.
  const marked = useContext(ShowSelectedIconContext) && hasLabel(children)
  const [label, setLabel] = useState<HTMLSpanElement | null>(null)
  const fit = useLabelFit(label)
  const { crowded, report } = useContext(CrowdingContext)
  // Each segment tells the set whether its own glyph would cut its label,
  // and takes the answer back for the whole set. Only a segment that could
  // ever draw one says so: a long label beside a slot it never fills is not
  // a reason for its neighbours to drop theirs. Withdrawn as the segment
  // goes, so a set that loses its one crowded segment draws glyphs again.
  const crowds = fit.crowds && (marked || icon !== undefined)
  useEffect(() => {
    report(props.id, crowds)
    return () => {
      report(props.id, false)
    }
  }, [crowds, props.id, report])
  // The `aria-*` props React Aria would drop and the keyboard handlers it
  // would wrap go on the element itself, as they do on Chip, Button and
  // IconButton; see src/render/aria.tsx.
  const element = { aria: ariaAttributesOf(props), onKeyDown, onKeyUp }
  // Off while disabled, as in Button: a control that cannot be pressed
  // should not answer a press with an animation. A disabled set disables
  // its segments through React Aria's group state rather than their props,
  // so the group is read as well.
  const disabledByGroup = useToggleGroupDisabled(props.id)
  const radio = useRadioItem(props.id)
  // The call site's pointer handlers go through the ripple, which calls
  // them after its own. Spread beside the ripple's, one of the two sets
  // would write over the other.
  const ripple = useRipple<FocusableElement>(
    !disableRipple && props.isDisabled !== true && !disabledByGroup,
    {
      onClick,
      onContextMenu,
      onPointerCancel,
      onPointerDown,
      onPointerLeave,
      onPointerUp,
    },
    false,
    false,
    'kanso',
  )
  // How the press in progress was made: a pointer's is the ripple's to draw,
  // and the flat pressed layer is left for a key.
  const { press, pressType } = usePressType(
    props.onPressStart,
    props.onPressEnd,
  )

  return (
    <RACToggleButton
      // The radio group's key and Tab stop while one segment is chosen; see
      // src/toggle-group.
      {...radio}
      render={toggleButtonRenderer(element, render)}
      {...ripple.handlers}
      {...props}
      {...press}
      {...mergeStatefulStyles(segmentStyles, props)}
    >
      {segmentContent(
        children,
        icon,
        ripple,
        selectionMode,
        marked,
        crowded,
        setLabel,
        fit.title,
        !disableRipple && pressType !== 'keyboard',
      )}
    </RACToggleButton>
  )
}

// StyleX cannot target `[data-selected]` on the element it is styling, so a
// segment's state comes from the render state React Aria hands its
// className. The disabled styles are applied last so their label colour,
// `kansoDisabled.colorContentGray`, wins over both of the others.
function segmentStyles(state: ToggleButtonRenderProps) {
  return stylex.props(
    styles.segment,
    focus.kansoRing,
    state.isSelected ? styles.segmentSelected : styles.segmentUnselected,
    state.isDisabled && styles.segmentDisabled,
    state.isDisabled && kansoDisabled.colorContentGray,
  )
}

// Two readings of a label against its segment. `title` is the label's text
// while the segment is cutting it short, for a `title` that shows it whole,
// and undefined while it fits. `crowds` is whether the label would be cut
// beside a glyph, which is what the set stops drawing glyphs for.
//
// `crowds` compares the label's own width with the segment's content box
// less the glyph's room, and neither of those depends on whether a glyph is
// drawn, so the set dropping its glyphs cannot flip the answer back. The
// label's width is read off a range over its text rather than its
// `scrollWidth`, which rounds up to a whole pixel and would call a label
// that fits by a fraction cut.
//
// Measured again whenever the label's box, the segment's box or the label's
// text changes, and once the fonts arrive, since a label still held at the
// segment's width keeps its box while its text grows or shrinks inside it.
function useLabelFit(label: HTMLElement | null): LabelFit {
  const [fit, setFit] = useState<LabelFit>(FITS)

  useLayoutEffect(() => {
    const segment = label?.parentElement
    if (label === null || segment === null || segment === undefined) {
      return undefined
    }

    const measure = () => {
      const cut = label.scrollWidth > label.clientWidth
      const title =
        cut && label.textContent !== '' ? label.textContent : undefined
      // A label already cut is crowded too: Chromium measures a range over
      // text an ellipsis has cut at the cut width, so a label a fraction of a
      // pixel too wide beside its glyph read as fitting and stayed cut.
      const crowds =
        cut ||
        textWidthOf(label) +
          Number.parseFloat(getComputedStyle(label).scrollMarginInlineStart) >
          contentWidthOf(segment)
      setFit((current) =>
        current.title === title && current.crowds === crowds
          ? current
          : { crowds, title },
      )
    }

    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(label)
    resize.observe(segment)
    const relabel = new MutationObserver(measure)
    relabel.observe(label, {
      characterData: true,
      childList: true,
      subtree: true,
    })
    document.fonts.addEventListener('loadingdone', measure)

    return () => {
      resize.disconnect()
      relabel.disconnect()
      document.fonts.removeEventListener('loadingdone', measure)
    }
  }, [label])

  return fit
}

const FITS: LabelFit = { crowds: false, title: undefined }

// The width a segment lays its label out in: its box less its rule and its
// padding, the box the label's `100%` resolves against.
function contentWidthOf(segment: HTMLElement) {
  const style = getComputedStyle(segment)
  return (
    segment.getBoundingClientRect().width -
    [
      style.borderInlineStartWidth,
      style.borderInlineEndWidth,
      style.paddingInlineStart,
      style.paddingInlineEnd,
    ].reduce((sum, length) => sum + Number.parseFloat(length), 0)
  )
}

// How wide a label's text is laid out, whether or not the label shows it
// all: a range measures the text's own boxes, which run on past a label
// that clips them.
function textWidthOf(label: HTMLElement) {
  const range = document.createRange()
  range.selectNodeContents(label)
  return range.getBoundingClientRect().width
}

SegmentedControl.Segment = SegmentedControlSegment

export type { SegmentedControlProps, SegmentedControlSegmentProps }

export { SegmentedControlSegment }

export default SegmentedControl
