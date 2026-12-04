import * as stylex from '@stylexjs/stylex'

import {
  colors,
  motion,
  radii,
  spacing,
  typography,
} from '../tokens/design.tokens.stylex'

// The label row Kanso's Meter and ProgressIndicator pages both draw above
// their bar (`k-meter__head`), and the line Material Design's progress
// indicators page draws, which ProgressIndicator keeps for its two
// expressive forms, the wave and the buffer.
//
// The head row is Kanso's: the label in `t-label`, 13px on 18 at weight 500,
// in `ink-muted`, at the start, and the value at the end in the mono face at
// 14px on 20 and weight 500, in `ink`, with tabular figures so a number that
// changes does not shift. The row and the bar under it are 6px apart, which
// is Kanso's literal gap on both pages rather than a step of the spacing
// scale.
//
// Material Design's line names three parts — the active indicator in primary,
// the track in secondary container, and the stop indicator in primary at the
// end — at 4dp thick with 4dp between them. The row is a flex line. The
// active indicator takes the value's share of the row less the stop and the
// gap before it, and the track takes the rest, so the stop ends the row at
// every value.
//
// The gap between the active indicator and the track is never wider than
// either of them, which is Compose's rule: it grows from nothing at 0, so an
// empty line is the whole track from the row's start, and it closes again
// over the last 4dp, where the track has no room left, so a full line ends
// 4dp before the stop. A gap kept beside a part with no width is a space
// with nothing on one side of it.
//
// Under forced colours every part here is a background, which that mode
// paints in a system colour, so the line drew nothing at all. The active
// indicator and the stop take `Highlight` there, as the slider's filled part
// does, and the track keeps a `CanvasText` edge, drawn as an outline inside
// it so it takes no room from the line.
//
// The line takes Kanso's colours: the active indicator and the stop in
// `accent`, the track in `container`, as Kanso's own bar is. `tone` is the
// line's colour. `accent` is that pair. `inherit` instead takes the colour
// around it for both, and gives the track a quarter of it, which is what
// makes a ring legible inside a filled button, where the accent is the
// button's own fill.
//
// Apart from ./index.tsx so that file exports components alone, which is
// what keeps fast refresh working for it.

/** The thickness of every part, and the room the page leaves between them. */
export const THICKNESS = 4
export const GAP = 4

/**
 * What the page gives a value that changes to move over. The duration is the
 * motion scale's own step rather than a constant beside it — src/tokens/
 * values.ts keeps a number in JS only where one has to reach
 * `element.animate()` or a timer, and nothing here does.
 */
export const DETERMINATE_EASING = 'cubic-bezier(0.4, 0, 0.6, 1)'

export type IndicatorTone = 'accent' | 'inherit'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

export const indicatorStyles = stylex.create({
  // The active indicator: the percentage's own share of the row.
  //
  // Its width is what moves when the value changes, which lays the row out
  // again on every frame. Material animates a `scaleX` from a `left center`
  // origin instead, which the compositor runs on its own, and it can because
  // its line has neither a gap nor a stop indicator: its bar is the whole
  // row, and the scale factor is the value.
  //
  // The page's line has both, and both are fixed 4dp lengths. A scale factor
  // is a unitless ratio, so putting the track's start at `value% + 4dp`
  // needs the row's width in pixels, which no CSS the row itself can carry
  // knows. Scaling the active indicator alone would also flatten the pill it
  // is drawn as — a 9999px radius under `scaleX(0.05)` is a tenth of a pixel
  // across — so the ends would square off as the value fell. The width stays
  // for those two reasons rather than for want of trying the transform.
  active: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    blockSize: '100%',
    borderRadius: radii.pill,
    boxSizing: 'border-box',
    flexShrink: 0,
    transitionDuration: motion.durationMedium1,
    transitionProperty: 'inline-size, margin-inline-end',
    transitionTimingFunction: DETERMINATE_EASING,
  },
  // How far along the active indicator has come: the value's share of the
  // row less the stop and the gap before it, which the line draws at every
  // value. A share of the whole row would run the row 8dp long at the
  // maximum, with the stop drawn past its end. The margin after it is the
  // gap before the track: the page's 4dp, cut to what the active indicator
  // has taken and to what it has left, so it is never wider than the part
  // either side of it. A dynamic style, since StyleX compiles its classes
  // ahead of time and the number is the value.
  activeAt: (percentage: number) => ({
    inlineSize: `calc((100% - ${GAP + THICKNESS}px) * ${percentage / 100})`,
    marginInlineEnd: `min(${GAP}px, (100% - ${GAP + THICKNESS}px) * ${percentage / 100}, (100% - ${GAP + THICKNESS}px) * ${(100 - percentage) / 100})`,
  }),
  // Drawn on something that already carries a colour. The active indicator
  // takes the colour it inherits, and the track a quarter of it. The fill
  // repeats the forced-colours branch every tone carries, since a fill
  // written without it would replace `active`'s whole.
  inheritActive: {
    backgroundColor: { default: 'currentColor', [FORCED_COLORS]: 'Highlight' },
    stroke: { default: 'currentColor', [FORCED_COLORS]: 'Highlight' },
  },
  // The ring's track under forced colours is `CanvasText`, as its own
  // track's is — see `arcTrack` in the progress indicator.
  inheritTrack: {
    backgroundColor: 'color-mix(in srgb, currentColor 25%, transparent)',
    stroke: {
      default: 'color-mix(in srgb, currentColor 25%, transparent)',
      [FORCED_COLORS]: 'CanvasText',
    },
  },
  // Kanso's `t-label` in `ink-muted`: the label's own look, and the value's
  // until `value` sets it in the mono face.
  label: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.tLabelWeight,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
  },
  // The label and the value either end of a line above the indicator.
  labels: {
    alignItems: 'baseline',
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.kansoSm,
    justifyContent: 'space-between',
  },
  // The label's own part of the line. It gives way, and breaks a word wider
  // than the room rather than widening the line — a file name or a compound
  // otherwise pushed the value off the end and the page with it. Not
  // hyphenated, since such a word is as often a name as a compound.
  labelText: {
    minInlineSize: 0,
    overflowWrap: 'anywhere',
  },
  // The three parts. The page's 4dp between them is a margin after the
  // active indicator and another before the stop rather than the row's
  // `gap`, since the first narrows at either end of the range — see
  // `activeAt`.
  line: {
    alignItems: 'center',
    blockSize: `${THICKNESS}px`,
    boxSizing: 'border-box',
    display: 'flex',
    inlineSize: '100%',
  },
  // The label row and the bar, stacked, Kanso's 6px apart.
  root: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    inlineSize: '100%',
  },
  // The stop indicator: the page draws it at the end of the track, in the
  // same colour as the active indicator, with the page's 4dp before it at
  // every value.
  stop: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    blockSize: `${THICKNESS}px`,
    borderRadius: radii.circle,
    boxSizing: 'border-box',
    flexShrink: 0,
    inlineSize: `${THICKNESS}px`,
    marginInlineStart: `${GAP}px`,
  },
  // The track: whatever the active indicator and the gaps leave. Given
  // something to hold it becomes a row of its own; empty it is drawn solid.
  track: {
    blockSize: '100%',
    borderRadius: radii.pill,
    boxSizing: 'border-box',
    display: 'flex',
    flexGrow: 1,
    minInlineSize: 0,
    // The track's edge under forced colours. An outline inside the track
    // rather than a border, since a border would hold the track open at 2px
    // when the value leaves it none, and push the stop past the row again.
    outlineColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    outlineOffset: { default: null, [FORCED_COLORS]: '-1px' },
    outlineStyle: { default: null, [FORCED_COLORS]: 'solid' },
    outlineWidth: { default: null, [FORCED_COLORS]: '1px' },
    overflow: 'hidden',
  },
  trackSolid: {
    backgroundColor: colors.container,
  },
  // The value: whole, on one line, and at the end of the line whether or not
  // a label is beside it — a lone child of a spaced-between line otherwise
  // sat at its start. Kanso's `k-meter__value`: the mono face at 14px on 20
  // and weight 500, in `ink`, with tabular figures. A flex line of its own,
  // so a meter's status glyph sits before the figure 8px from it. Its items
  // sit on their baseline, which is what keeps the figure on the label's: an
  // item that opts out, as the glyph does, leaves the line's baseline to the
  // text.
  value: {
    alignItems: 'baseline',
    color: colors.ink,
    display: 'flex',
    flexShrink: 0,
    fontFamily: typography.fontFamilyMono,
    fontSize: typography.tBodySmallSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.weightMedium,
    gap: spacing.kansoSm,
    lineHeight: typography.tBodySmallLineHeight,
    marginInlineStart: 'auto',
    whiteSpace: 'nowrap',
  },
})
