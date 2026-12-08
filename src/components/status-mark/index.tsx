'use client'

import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { Children } from 'react'

import type { RenderComponentProps } from '../../render/useRender'

import { CheckGlyph, CloseGlyph, MinusGlyph } from '../../glyphs'
import { useRender } from '../../render/useRender'
import { mergeStyles } from '../../styles/merge'
import { colors, spacing, typography } from '../../tokens/design.tokens.stylex'

// Kanso's status mark (`k-mark`, with its `k-status` label): a small shape
// before the words that say what a row is and what state it is in. Material
// Design has no counterpart; the shapes are Material Design's expressive
// ones, and the label follows the status line Kanso draws it in.
//
// The shape is the kind of thing, and each product maps its own kinds to the
// four. The state is how it stands, and any shape takes any state: a product
// that always draws a missed item as a square says so in its own code.
//
// Three sizes. `md`, the default, for rows and status lines: a 10px circle,
// a 14 by 8 pill with 4px corners, an 8px square turned 45° with 1.5px
// corners and 1px either side, so it takes the room its corners reach, and a
// 9px square with 2.5px corners. `lg`, for a legend, a key or an empty state,
// draws them at 16, 22 by 12, 12 and 14. `xl` is the large mark Kanso draws
// beside a day's items and on a detail page, a 24px box that holds a glyph:
// a 24px circle, a 24px square with 5px corners, a 24 by 14 pill with 7px
// corners and a 16px square turned 45° with 3px corners. The pill and the
// diamond are centred in the box, so a column of mixed shapes lines up.
//
// The state, at `md` and `lg`, whose outlines and strokes are 1.5px:
// - `done` is filled `ink`;
// - `next` is empty inside an `ink` outline;
// - `now` is `accent`, the one thing happening now and the only place the
//   accent goes;
// - `late` is a `caution` outline over the `caution` and `caution-stripe`
//   hatch at 135°, 2px stripes 2px apart, as Meter draws a late segment;
// - `missed`, past and not done, is an `ink` outline crossed by one stroke
//   from the top right corner to the bottom left;
// - `skipped`, chosen not to do, is an `ink-muted` outline with a bar across
//   its middle;
// - `caution`, which needs attention without being late, is filled
//   `caution`.
// On the diamond the bar and the hatch are turned back against its 45°, so
// they read on screen as they do on the other shapes, and the stroke runs
// upright, from its top corner to its bottom one: at the other shapes' angle
// it would run parallel to two edges and read as one of late's stripes. None
// of them mirrors in a right-to-left layout: a slash is not a direction.
//
// At `xl` the outlines are 2px, the hatch's gaps 3px, and the mark draws a
// glyph, 16px in a circle or a square, 14px in the pill and 12px in the
// diamond, weight 700 and unfilled. `done` draws a check in `on-ink`,
// `missed` a cross in `ink` and `skipped` a minus in `ink-muted`; `next`,
// `now` and `caution` draw none unless given one, in `ink`, `on-accent` and
// `on-ink` — `on-ink` is the role that clears 3:1 on `caution` in both
// schemes. `late` draws none at all: the hatch leaves it no room. The
// library's glyphs are kanso-ui-core's regular-weight paths, so they take a
// stroke of one grid unit in their own colour, which draws them at about
// the weight a Material Symbols glyph has at 700. A call site's glyph is an
// icon as every icon slot here takes it, `1em` square in `currentColor`; the
// slot sets the size and the weight 700 and unfilled axes, which a Material
// Symbols glyph drawn as text follows.
//
// A state is read by shape, pattern, glyph and words, and colour only
// reinforces them; done, now and caution differ in colour alone, so the
// label says the state in words, and the mark, glyph included, is hidden
// from assistive technology at every size: a screen reader reads "First item
// · missed", never a shape. A mark with no label stands beside words a row
// already draws, such as its supporting line.
//
// The label is `ink-muted` at 13px on 18 and weight 400, 8px after the mark,
// which is centred on the label as a whole, as Kanso's `k-status` centres
// it: on a label that wraps, the mark sits between its lines. The label is
// one span, so the row holds two flex items, the mark and the words: an
// element inside the label, such as a figure in `Code`, stays in the run of
// text with its spaces, rather than becoming an item of its own with the
// row's gap either side of it. Children that render nothing — `false`, an
// empty string — draw no label and no gap, so the mark stands alone. Kanso's
// preview writes "· " at the start of
// a label's state, and the stories here do too; the component writes no
// separator.
//
// Under forced colours a filled mark is a background, which that mode would
// repaint as the canvas, so the mark keeps its own colours there with the
// adjustment off: fills, outlines and strokes in `CanvasText`, `skipped` in
// `GrayText`, `now` in `Highlight`, the hatch in `CanvasText` on `Canvas` as
// Meter's is, and a glyph in `CanvasText` on an outline, `Canvas` on a fill
// and `HighlightText` on `now`'s, the colour that mode pairs with it. Done
// and caution then draw alike; the words beside them tell them apart.

const FORCED_COLORS = '@media (forced-colors: active)'

// The hatch a late mark is drawn in: 2px stripes at 135°, 2px apart at `md`
// and `lg` and 3px apart at `xl`, as the canvas draws them. On the diamond
// the angle is 90°, which its own 45° turns to 135° on screen. Under forced
// colours the stripes are `CanvasText` on `Canvas`, as Meter's are. StyleX
// reads each value as written, so every variant is spelt out.
const HATCH = `repeating-linear-gradient(135deg, ${colors.caution} 0 2px, ${colors.cautionStripe} 2px 4px)`
const HATCH_FORCED = `repeating-linear-gradient(135deg, CanvasText 0 2px, Canvas 2px 4px)`
const HATCH_DIAMOND = `repeating-linear-gradient(90deg, ${colors.caution} 0 2px, ${colors.cautionStripe} 2px 4px)`
const HATCH_DIAMOND_FORCED = `repeating-linear-gradient(90deg, CanvasText 0 2px, Canvas 2px 4px)`
const HATCH_XL = `repeating-linear-gradient(135deg, ${colors.caution} 0 2px, ${colors.cautionStripe} 2px 5px)`
const HATCH_XL_FORCED = `repeating-linear-gradient(135deg, CanvasText 0 2px, Canvas 2px 5px)`
const HATCH_XL_DIAMOND = `repeating-linear-gradient(90deg, ${colors.caution} 0 2px, ${colors.cautionStripe} 2px 5px)`
const HATCH_XL_DIAMOND_FORCED = `repeating-linear-gradient(90deg, CanvasText 0 2px, Canvas 2px 5px)`

// One 1.5px band through the middle of the mark, along the line the
// gradient's direction is square to: `to bottom` gives a level bar, `to
// bottom right` the line from the top right corner to the bottom left, and
// `to bottom left` the line from the top left corner to the bottom right.
// The diamond's 45° turns those two corner lines level and upright: the
// first is skipped's bar there, and the second is missed's slash, which
// runs from the diamond's top corner to its bottom one and so reads apart
// from both the bar and late's stripes. The directions are physical, so
// nothing here mirrors.
const SLASH = `linear-gradient(to bottom right, transparent calc(50% - 0.75px), ${colors.ink} calc(50% - 0.75px), ${colors.ink} calc(50% + 0.75px), transparent calc(50% + 0.75px))`
const SLASH_FORCED = `linear-gradient(to bottom right, transparent calc(50% - 0.75px), CanvasText calc(50% - 0.75px), CanvasText calc(50% + 0.75px), transparent calc(50% + 0.75px))`
const SLASH_DIAMOND = `linear-gradient(to bottom left, transparent calc(50% - 0.75px), ${colors.ink} calc(50% - 0.75px), ${colors.ink} calc(50% + 0.75px), transparent calc(50% + 0.75px))`
const SLASH_DIAMOND_FORCED = `linear-gradient(to bottom left, transparent calc(50% - 0.75px), CanvasText calc(50% - 0.75px), CanvasText calc(50% + 0.75px), transparent calc(50% + 0.75px))`
const BAR = `linear-gradient(to bottom, transparent calc(50% - 0.75px), ${colors.inkMuted} calc(50% - 0.75px), ${colors.inkMuted} calc(50% + 0.75px), transparent calc(50% + 0.75px))`
const BAR_FORCED = `linear-gradient(to bottom, transparent calc(50% - 0.75px), GrayText calc(50% - 0.75px), GrayText calc(50% + 0.75px), transparent calc(50% + 0.75px))`
const BAR_DIAMOND = `linear-gradient(to bottom right, transparent calc(50% - 0.75px), ${colors.inkMuted} calc(50% - 0.75px), ${colors.inkMuted} calc(50% + 0.75px), transparent calc(50% + 0.75px))`
const BAR_DIAMOND_FORCED = `linear-gradient(to bottom right, transparent calc(50% - 0.75px), GrayText calc(50% - 0.75px), GrayText calc(50% + 0.75px), transparent calc(50% + 0.75px))`

const styles = stylex.create({
  // The xl box: the mark is a flex box that centres its glyph.
  box: {
    alignItems: 'center',
    display: 'inline-flex',
    justifyContent: 'center',
  },
  caution: {
    backgroundColor: {
      default: colors.caution,
      [FORCED_COLORS]: 'CanvasText',
    },
  },
  circle: { blockSize: '10px', borderRadius: '50%', inlineSize: '10px' },
  circleLg: { blockSize: '16px', inlineSize: '16px' },
  circleXl: { blockSize: '24px', inlineSize: '24px' },
  diamond: {
    blockSize: '8px',
    borderRadius: '1.5px',
    inlineSize: '8px',
    marginInline: '1px',
    transform: 'rotate(45deg)',
  },
  diamondLg: {
    blockSize: '12px',
    borderRadius: '2px',
    inlineSize: '12px',
    marginInline: '2px',
  },
  diamondXl: {
    blockSize: '16px',
    borderRadius: '3px',
    inlineSize: '16px',
    marginBlock: '4px',
    marginInline: '4px',
  },
  done: {
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
  },
  // A glyph's colour on each state's ground, set on the mark so the glyph
  // takes it as `currentColor`.
  glyphOnAccent: {
    color: { default: colors.onAccent, [FORCED_COLORS]: 'HighlightText' },
  },
  glyphOnFill: {
    color: { default: colors.onInk, [FORCED_COLORS]: 'Canvas' },
  },
  glyphOnPaper: {
    color: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
  },
  glyphOnPaperMuted: {
    color: { default: colors.inkMuted, [FORCED_COLORS]: 'GrayText' },
  },
  label: {
    alignItems: 'center',
    boxSizing: 'border-box',
    color: colors.inkMuted,
    display: 'inline-flex',
    fontFamily: typography.fontFamilyPlain,
    fontSize: typography.tLabelSize,
    fontWeight: typography.weightRegular,
    gap: spacing.kansoSm,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
  },
  late: {
    backgroundImage: {
      default: HATCH,
      [FORCED_COLORS]: HATCH_FORCED,
    },
    borderColor: { default: colors.caution, [FORCED_COLORS]: 'CanvasText' },
  },
  lateDiamond: {
    backgroundImage: {
      default: HATCH_DIAMOND,
      [FORCED_COLORS]: HATCH_DIAMOND_FORCED,
    },
  },
  lateDiamondXl: {
    backgroundImage: {
      default: HATCH_XL_DIAMOND,
      [FORCED_COLORS]: HATCH_XL_DIAMOND_FORCED,
    },
  },
  lateXl: {
    backgroundImage: {
      default: HATCH_XL,
      [FORCED_COLORS]: HATCH_XL_FORCED,
    },
  },
  mark: {
    boxSizing: 'border-box',
    display: 'inline-block',
    flexGrow: 0,
    flexShrink: 0,
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
  },
  missed: {
    backgroundImage: {
      default: SLASH,
      [FORCED_COLORS]: SLASH_FORCED,
    },
    backgroundOrigin: 'border-box',
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
  },
  missedDiamond: {
    backgroundImage: {
      default: SLASH_DIAMOND,
      [FORCED_COLORS]: SLASH_DIAMOND_FORCED,
    },
  },
  next: {
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
  },
  now: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
  },
  // Every outlined state: an empty mark inside a border, 1.5px at md and lg
  // and 2px at xl.
  outline: {
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderWidth: '1.5px',
  },
  outlineXl: { borderWidth: '2px' },
  pill: { blockSize: '8px', borderRadius: '4px', inlineSize: '14px' },
  pillLg: { blockSize: '12px', borderRadius: '6px', inlineSize: '22px' },
  pillXl: {
    blockSize: '14px',
    borderRadius: '7px',
    inlineSize: '24px',
    marginBlock: '5px',
  },
  skipped: {
    backgroundImage: {
      default: BAR,
      [FORCED_COLORS]: BAR_FORCED,
    },
    backgroundOrigin: 'border-box',
    borderColor: { default: colors.inkMuted, [FORCED_COLORS]: 'GrayText' },
  },
  skippedDiamond: {
    backgroundImage: {
      default: BAR_DIAMOND,
      [FORCED_COLORS]: BAR_DIAMOND_FORCED,
    },
  },
  // At xl the glyph is the minus, so the outline is drawn alone.
  skippedXl: {
    borderColor: { default: colors.inkMuted, [FORCED_COLORS]: 'GrayText' },
  },
  square: { blockSize: '9px', borderRadius: '2.5px', inlineSize: '9px' },
  squareLg: { blockSize: '14px', borderRadius: '3.5px', inlineSize: '14px' },
  squareXl: { blockSize: '24px', borderRadius: '5px', inlineSize: '24px' },
})

// The slot a glyph is drawn in, and the library's own glyphs inside it.
const glyphStyles = stylex.create({
  // A call site's icon is `1em` square in `currentColor`; the slot sets the
  // size and Material Symbols' weight 700, unfilled.
  slot: {
    alignItems: 'center',
    blockSize: '16px',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    fontSize: '16px',
    fontVariationSettings: "'FILL' 0, 'wght' 700",
    inlineSize: '16px',
    justifyContent: 'center',
    lineHeight: 1,
  },
  // Turned back against the diamond's 45°, so it stands upright.
  slotDiamond: {
    blockSize: '12px',
    fontSize: '12px',
    inlineSize: '12px',
    transform: 'rotate(-45deg)',
  },
  slotPill: { blockSize: '14px', fontSize: '14px', inlineSize: '14px' },
  svg: { blockSize: '1em', flexShrink: 0, inlineSize: '1em' },
})

type StatusMarkProps = {
  /**
   * The words beside the mark: the kind and the state, such as "First item ·
   * missed". Leave it out only where the row around the mark already says
   * both: the mark is hidden from assistive technology, so the words are
   * what a screen reader reads.
   */
  children?: ReactNode
  /**
   * The glyph inside an `xl` mark, in place of the state's own: `done` draws
   * a check, `missed` a cross and `skipped` a minus, and the others none.
   * An icon, as the library's other icon props take one: drawn `1em` square
   * in `currentColor`, at 16px in a circle or a square, 14px in a pill and
   * 12px in a diamond, with a Material Symbols glyph set at weight 700 and
   * unfilled. The pill and the diamond fit their glyph with some inset, so
   * a glyph whose ink runs to the edge of its square can cross their
   * outline. `null`, `false` or `''` draws none. Replacing or removing the
   * glyph on `missed` or `skipped` leaves an outline that reads like `next`,
   * and the words beside the mark tell them apart. Ignored with `late`,
   * whose hatch leaves no room, and at `md` and `lg`. Hidden from assistive
   * technology with the rest of the mark.
   */
  glyph?: ReactNode
  /**
   * What kind of thing the row is, mapped by the product to one of the four
   * shapes and kept to that mapping everywhere. Any shape takes any state.
   * Defaults to `circle`.
   */
  shape?: StatusMarkShape | undefined
  /**
   * `md`, the default, for rows and status lines; `lg`, 16px, for legends,
   * keys and empty states; and `xl`, a 24px box that holds a glyph.
   */
  size?: StatusMarkSize | undefined
  /**
   * How it stands: `done`, the default, filled `ink`; `next`, outlined;
   * `late`, hatched in `caution`; `now`, `accent`, for the one thing
   * happening now; `missed`, past and not done, outlined and crossed;
   * `skipped`, chosen not to do, outlined in `ink-muted` with a bar; and
   * `caution`, which needs attention without being late, filled `caution`.
   * Say the state in the label too.
   */
  state?: StatusMarkState | undefined
} & Omit<RenderComponentProps<'span'>, 'children'>

type StatusMarkShape = 'circle' | 'diamond' | 'pill' | 'square'

type StatusMarkSize = 'lg' | 'md' | 'xl'

type StatusMarkState =
  | 'caution'
  | 'done'
  | 'late'
  | 'missed'
  | 'next'
  | 'now'
  | 'skipped'

const SHAPES = {
  circle: [styles.circle, styles.circleLg, styles.circleXl],
  diamond: [styles.diamond, styles.diamondLg, styles.diamondXl],
  pill: [styles.pill, styles.pillLg, styles.pillXl],
  square: [styles.square, styles.squareLg, styles.squareXl],
} as const

// Each state at `md` and `lg`.
const STATES = {
  caution: [styles.caution],
  done: [styles.done],
  late: [styles.outline, styles.late],
  missed: [styles.outline, styles.missed],
  next: [styles.outline, styles.next],
  now: [styles.now],
  skipped: [styles.outline, styles.skipped],
} as const

// Each state at `xl`, with the colour its glyph takes.
const STATES_XL = {
  caution: [styles.caution, styles.glyphOnFill],
  done: [styles.done, styles.glyphOnFill],
  late: [styles.outline, styles.outlineXl, styles.late, styles.lateXl],
  missed: [styles.outline, styles.outlineXl, styles.next, styles.glyphOnPaper],
  next: [styles.outline, styles.outlineXl, styles.next, styles.glyphOnPaper],
  now: [styles.now, styles.glyphOnAccent],
  skipped: [
    styles.outline,
    styles.outlineXl,
    styles.skippedXl,
    styles.glyphOnPaperMuted,
  ],
} as const

// What the diamond draws in place of a state's stroke, bar or hatch, turned
// back against its 45°; `null` where it draws what every shape does.
const DIAMOND = {
  caution: null,
  done: null,
  late: styles.lateDiamond,
  missed: styles.missedDiamond,
  next: null,
  now: null,
  skipped: styles.skippedDiamond,
} as const

const DIAMOND_XL = {
  caution: null,
  done: null,
  late: styles.lateDiamondXl,
  missed: null,
  next: null,
  now: null,
  skipped: null,
} as const

// The library's own glyphs, weighted up to about 700 by a stroke of one grid
// unit in their own colour.
const GLYPH_PROPS = {
  stroke: 'currentColor',
  strokeLinejoin: 'round',
  strokeWidth: 1,
  ...stylex.props(glyphStyles.svg),
} as const

const GLYPHS: Partial<Record<StatusMarkState, ReactNode>> = {
  done: <CheckGlyph {...GLYPH_PROPS} />,
  missed: <CloseGlyph {...GLYPH_PROPS} />,
  skipped: <MinusGlyph {...GLYPH_PROPS} />,
}

const SLOTS = {
  circle: null,
  diamond: glyphStyles.slotDiamond,
  pill: glyphStyles.slotPill,
  square: null,
} as const

/**
 * A small shape before a label that says what kind of thing a row is and
 * how it stands. The shape is the kind and the fill, outline, pattern or
 * glyph the state; the label says both in words, and the mark, glyph
 * included, is always hidden from assistive technology, so the words beside
 * it are what a screen reader reads. It is never a target: the row around
 * it is.
 *
 * ```tsx
 * <StatusMark shape="square" state="missed">First item · missed</StatusMark>
 * <StatusMark glyph={<FlagIcon />} size="xl" state="next">
 *   Second item · next
 * </StatusMark>
 * ```
 */
function StatusMark({
  children,
  glyph,
  render,
  shape = 'circle',
  size = 'md',
  state = 'done',
  ...props
}: StatusMarkProps) {
  const [base, large, extraLarge] = SHAPES[shape]
  const isXl = size === 'xl'
  const drawn =
    !isXl || state === 'late'
      ? null
      : glyph === undefined
        ? (GLYPHS[state] ?? null)
        : glyph
  const mark = (
    <span
      aria-hidden="true"
      {...stylex.props(
        styles.mark,
        base,
        size === 'lg' && large,
        isXl && [styles.box, extraLarge],
        isXl ? STATES_XL[state] : STATES[state],
        shape === 'diamond' && (isXl ? DIAMOND_XL[state] : DIAMOND[state]),
      )}
    >
      {drawn === null || drawn === false || drawn === '' ? null : (
        <span {...stylex.props(glyphStyles.slot, SLOTS[shape])}>{drawn}</span>
      )}
    </span>
  )
  return useRender({
    defaultTagName: 'span',
    props: {
      ...props,
      ...mergeStyles(stylex.props(styles.label), props),
      children: (
        <>
          {mark}
          {Children.toArray(children).every((child) => child === '') ? null : (
            <span>{children}</span>
          )}
        </>
      ),
    },
    render,
  })
}

export type {
  StatusMarkProps,
  StatusMarkShape,
  StatusMarkSize,
  StatusMarkState,
}

export default StatusMark
