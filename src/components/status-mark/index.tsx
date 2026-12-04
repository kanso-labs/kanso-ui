'use client'

import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { Children } from 'react'

import type { RenderComponentProps } from '../../render/useRender'

import { useRender } from '../../render/useRender'
import { mergeStyles } from '../../styles/merge'
import { colors, spacing, typography } from '../../tokens/design.tokens.stylex'

// Kanso's status mark (`k-mark`, with its `k-status` label): a small shape
// before the words that say what a row is and what state it is in. Material
// Design has no counterpart; the shapes are Material Design's expressive
// ones, and the label follows the status line Kanso draws it in.
//
// The shape is the type, and each product maps its own types to the four:
// a 10px circle, a 14 by 8 pill with 4px corners, an 8px square turned 45°
// with 1.5px corners and 1px either side, so it takes the room its corners
// reach, and a 9px square with 2.5px corners. `size="lg"`, for a legend, a
// key or an empty state, draws them at 16, 22 by 12, 12 and 14. The fill is
// the state: `done` is filled `ink`, `next` is empty inside a 1.5px `ink`
// border, `late` is `caution` and `now` is `accent`, the one thing
// happening now and the only place the accent goes.
//
// Done, late and now differ in colour alone, so the label says the state in
// words, and the mark is hidden from assistive technology: a screen reader
// reads "First item · late", never a shape. A mark with no label stands
// beside words a row already draws, such as its supporting line.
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
// adjustment off, in `CanvasText`, and `next` keeps its border in the same.

const FORCED_COLORS = '@media (forced-colors: active)'

const styles = stylex.create({
  circle: { blockSize: '10px', borderRadius: '50%', inlineSize: '10px' },
  circleLg: { blockSize: '16px', inlineSize: '16px' },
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
  done: {
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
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
    backgroundColor: {
      default: colors.caution,
      [FORCED_COLORS]: 'CanvasText',
    },
  },
  mark: {
    boxSizing: 'border-box',
    display: 'inline-block',
    flexGrow: 0,
    flexShrink: 0,
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
  },
  next: {
    backgroundColor: 'transparent',
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
    borderStyle: 'solid',
    borderWidth: '1.5px',
  },
  now: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'CanvasText' },
  },
  pill: { blockSize: '8px', borderRadius: '4px', inlineSize: '14px' },
  pillLg: { blockSize: '12px', borderRadius: '6px', inlineSize: '22px' },
  square: { blockSize: '9px', borderRadius: '2.5px', inlineSize: '9px' },
  squareLg: { blockSize: '14px', borderRadius: '3.5px', inlineSize: '14px' },
})

type StatusMarkProps = {
  /**
   * The words beside the mark: the type and the state, such as "First item ·
   * late". Leave it out only where the row around the mark already says
   * both.
   */
  children?: ReactNode
  /**
   * What kind of thing the row is, mapped by the product to one of the four
   * shapes and kept to that mapping everywhere. Defaults to `circle`.
   */
  shape?: StatusMarkShape | undefined
  /**
   * `md`, the default, for rows and status lines, and `lg` for legends, keys
   * and empty states.
   */
  size?: StatusMarkSize | undefined
  /**
   * The state the fill shows: `done`, the default, filled `ink`; `next`,
   * outlined; `late`, `caution`; and `now`, `accent`, for the one thing
   * happening now. Say the state in the label too.
   */
  state?: StatusMarkState | undefined
} & Omit<RenderComponentProps<'span'>, 'children'>

type StatusMarkShape = 'circle' | 'diamond' | 'pill' | 'square'

type StatusMarkSize = 'lg' | 'md'

type StatusMarkState = 'done' | 'late' | 'next' | 'now'

const SHAPES = {
  circle: [styles.circle, styles.circleLg],
  diamond: [styles.diamond, styles.diamondLg],
  pill: [styles.pill, styles.pillLg],
  square: [styles.square, styles.squareLg],
} as const

const STATES = {
  done: styles.done,
  late: styles.late,
  next: styles.next,
  now: styles.now,
} as const

/**
 * A small shape before a label that says what kind of thing a row is and
 * what state it is in. The shape is the type and the fill the state; the
 * label says both in words, and the mark itself is hidden from assistive
 * technology. It is never a target: the row around it is.
 *
 * ```tsx
 * <StatusMark shape="square" state="late">First item · late</StatusMark>
 * ```
 */
function StatusMark({
  children,
  render,
  shape = 'circle',
  size = 'md',
  state = 'done',
  ...props
}: StatusMarkProps) {
  const [base, large] = SHAPES[shape]
  const mark = (
    <span
      aria-hidden="true"
      {...stylex.props(
        styles.mark,
        base,
        size === 'lg' && large,
        STATES[state],
      )}
    />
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
