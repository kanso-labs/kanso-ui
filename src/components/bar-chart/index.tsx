'use client'

import type {
  ComponentPropsWithoutRef,
  Key,
  ReactElement,
  RefAttributes,
} from 'react'

import * as stylex from '@stylexjs/stylex'
import { useLayoutEffect, useRef, useState } from 'react'
import { useLocale, VisuallyHidden } from 'react-aria-components'

import { CheckGlyph } from '../../glyphs'
import { listSeparatorOf } from '../../i18n'
import { mergeStyles } from '../../styles/merge'
import { colors, typography } from '../../tokens/design.tokens.stylex'

// A small series drawn as bars: the last seven days, a few weeks, a handful
// of builds. Kanso has no chart page, and Material Design none for a chart
// of this size, so the measurements are the ones Kanso's design canvas draws
// its week of bars at, and the type and colour roles are Kanso's.
//
// - One column per item, sharing the width equally, 8px apart. A column holds
//   a plot 140px tall, with the bar standing at its foot, and under it the
//   value and then the label.
// - The bar is up to 28px wide, with 6px corners at its top and 2px at its
//   foot, in `ink`. Its height is its share of the scale across 120px; the
//   20px above that is room for the check over a full bar. A value of zero
//   still draws a 2px stub, so an empty item reads as an item rather than a
//   gap in the series.
// - The current item, the one that is now, is in `accent`, and its label is
//   bold in `ink`. The accent is colour alone, so the label says it in words
//   too: the call site names the current item "Today" rather than "Sa".
// - The goal, when there is one, is a 2px dashed rule in `outline` across the
//   plot at the goal's height, drawn over the bars, and every bar at or past
//   it carries a 14px check in `ink` above it, 6px clear. Met is told by the
//   check, not by a colour.
// - The value is in the mono face with tabular figures, the label in the
//   plain one, both at `t-caption`'s 12/16 at 500; the value in `ink`, the
//   label in `ink-muted`.
// - The legend under the bars names the dashed rule and the check, in
//   `t-caption` and `ink-muted`.
//
// Where the columns cannot hold their words — a three-digit value at 200%
// text in a phone's width, a long label, a long series — the chart turns into
// rows rather than clipping them: one row per item, the label at its start,
// the bar growing from the start along the rest of the row with the check
// past its end, and the value at the row's end. The goal is then a dashed
// rule down the rows. What decides it is a measure, so it is the same rule for
// every cause: the widest value or label against a column's width. A server
// render and the first render draw columns, and the chart measures itself
// once it is mounted and whenever its width or its words change size. It
// never scrolls: the drawing is hidden from assistive technology, and a
// scroller inside it would be a focus stop with nothing in it.
//
// A screen reader reads a table, not the drawing. The table is visually
// hidden and comes first; the drawing and the legend are hidden from
// assistive technology, since the table says all they say. Its caption is the
// chart's `label` and the goal's words, and each row is the item's label, as
// a row header, and its value, followed by the goal's "met" words where it
// met the goal. The current item's header carries `aria-current`. A table
// rather than a toggle that shows one: a reader who navigates by structure
// reaches it without first finding and pressing a control, and one who
// wants a single item goes to it rather than hearing the whole series as one
// long label, which is what `role="img"` would give.
//
// Right to left, the columns follow the inline direction as a grid does, so
// the first item is at the right, and the rows draw their bars from the
// right. The check is not mirrored. Nothing moves: the bars are drawn at
// their height rather than growing into it. Under forced colours the bars
// are backgrounds, which that mode would paint away, so they keep their
// fill with the adjustment off, in `CanvasText`, and the current one in
// `Highlight`; its bold label still tells it without the colour.

// The plot's measurements, from the canvas: the room a full bar stands in,
// the room above it for the check, the bar's widest, the stub a zero value
// draws, and the gap between columns.
const PLOT = 120
const CHECK = 14
const CHECK_GAP = 6
const BAR = 28
const STUB = 2
const GAP = 8

const FORCED_COLORS = '@media (forced-colors: active)'

const styles = stylex.create({
  bar: {
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
    borderEndEndRadius: '2px',
    borderEndStartRadius: '2px',
    borderStartEndRadius: '6px',
    borderStartStartRadius: '6px',
    boxSizing: 'border-box',
    flexShrink: 0,
    forcedColorAdjust: 'none',
    inlineSize: '100%',
    maxInlineSize: `${BAR}px`,
  },
  barCurrent: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
  },
  // In a row the bar lies along the row, so its rounded end is the inline
  // end rather than the top.
  barRow: {
    blockSize: '16px',
    borderEndEndRadius: '6px',
    borderEndStartRadius: '2px',
    borderStartEndRadius: '6px',
    borderStartStartRadius: '2px',
    // It fills the share of the track its wrapper takes.
    flexGrow: 1,
    inlineSize: 'auto',
    maxInlineSize: 'none',
  },
  check: {
    blockSize: `${CHECK}px`,
    boxSizing: 'border-box',
    color: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
    flexShrink: 0,
    inlineSize: `${CHECK}px`,
  },
  // One item's column: the plot with its bar, then the value and the label.
  column: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    minInlineSize: 0,
  },
  columns: {
    alignItems: 'end',
    display: 'grid',
    gap: `${GAP}px`,
  },
  // The dashed rule across the columns, centred on the goal's height.
  goalAcross: {
    borderBlockStartColor: {
      default: colors.outline,
      [FORCED_COLORS]: 'CanvasText',
    },
    borderBlockStartStyle: 'dashed',
    borderBlockStartWidth: '2px',
    boxSizing: 'border-box',
    insetInlineEnd: 0,
    insetInlineStart: 0,
    pointerEvents: 'none',
    position: 'absolute',
  },
  // The dashed rule's piece in one row. The rows sit flush, so the pieces
  // meet into one rule down the chart.
  goalDown: {
    borderInlineStartColor: {
      default: colors.outline,
      [FORCED_COLORS]: 'CanvasText',
    },
    borderInlineStartStyle: 'dashed',
    borderInlineStartWidth: '2px',
    boxSizing: 'border-box',
    insetBlockEnd: 0,
    insetBlockStart: 0,
    pointerEvents: 'none',
    position: 'absolute',
  },
  label: {
    color: colors.inkMuted,
    fontFamily: typography.tCaptionFont,
    fontSize: typography.tCaptionSize,
    fontWeight: typography.tCaptionWeight,
    letterSpacing: typography.tCaptionTracking,
    lineHeight: typography.tCaptionLineHeight,
  },
  labelCurrent: {
    color: colors.ink,
    fontWeight: 700,
  },
  legend: {
    alignItems: 'center',
    boxSizing: 'border-box',
    color: colors.inkMuted,
    columnGap: '16px',
    display: 'flex',
    flexWrap: 'wrap',
    fontFamily: typography.tCaptionFont,
    fontSize: typography.tCaptionSize,
    fontWeight: typography.tCaptionWeight,
    letterSpacing: typography.tCaptionTracking,
    lineHeight: typography.tCaptionLineHeight,
    marginBlockStart: '12px',
    rowGap: '4px',
  },
  legendEntry: {
    alignItems: 'center',
    display: 'inline-flex',
    gap: '6px',
  },
  legendRule: {
    borderBlockStartColor: {
      default: colors.outline,
      [FORCED_COLORS]: 'CanvasText',
    },
    borderBlockStartStyle: 'dashed',
    borderBlockStartWidth: '2px',
    boxSizing: 'border-box',
    flexShrink: 0,
    inlineSize: '20px',
  },
  // The room a column's bar stands in, with the check above a met bar.
  plot: {
    alignItems: 'center',
    blockSize: `${PLOT + CHECK + CHECK_GAP}px`,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: `${CHECK_GAP}px`,
    inlineSize: '100%',
    justifyContent: 'flex-end',
  },
  root: {
    boxSizing: 'border-box',
    minInlineSize: 0,
  },
  // One item's row: the label, the bar along its track, the value.
  row: {
    display: 'contents',
  },
  rows: {
    alignItems: 'center',
    columnGap: '12px',
    display: 'grid',
    gridTemplateColumns: 'max-content minmax(0, 1fr) max-content',
  },
  // Wraps the columns or the rows, so the rule across can be placed over
  // them.
  stage: {
    boxSizing: 'border-box',
    position: 'relative',
  },
  // What the widths are measured on: the words at their own width, on one
  // line.
  text: {
    display: 'inline-block',
    whiteSpace: 'nowrap',
  },
  // The row's track: the bar from the start, the check past its end, and
  // the goal's piece.
  track: {
    alignItems: 'center',
    alignSelf: 'stretch',
    boxSizing: 'border-box',
    display: 'flex',
    gap: `${CHECK_GAP}px`,
    minBlockSize: '32px',
    paddingBlock: '4px',
    position: 'relative',
  },
  // The share of the track the bar takes in a row, leaving room for the
  // check past a full one.
  trackBar: {
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
  },
  value: {
    color: colors.ink,
    fontFamily: typography.tFigureSmallFont,
    fontSize: typography.tCaptionSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.tCaptionWeight,
    lineHeight: typography.tCaptionLineHeight,
  },
  valueRow: {
    textAlign: 'end',
  },
})

const dynamic = stylex.create({
  barBlock: (size: string) => ({ blockSize: size }),
  columns: (count: number) => ({
    gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
  }),
  goalAcross: (offset: string) => ({ insetBlockStart: offset }),
  goalDown: (offset: string) => ({ insetInlineStart: offset }),
  trackBar: (share: string) => ({ inlineSize: share }),
})

type BarChartGoal = {
  /**
   * The legend's words for the dashed rule, such as "100 min goal". The
   * table's caption carries them too, after the chart's `label`.
   */
  label: string
  /**
   * The legend's words for the check over a bar that met the goal, such as
   * "Goal met". A screen reader hears them after the value of every item
   * that met it.
   */
  metLabel: string
  /** Where the rule is drawn. An item at or past it has met the goal. */
  value: number
}

type BarChartItem = {
  /**
   * React's key for the item, for a series whose items move. Defaults to
   * its index.
   */
  id?: Key
  /**
   * Whether this is the one item that is now, drawn in the accent with its
   * label bold. Say it in the label too, as "Today", since the accent is
   * colour alone. A screen reader hears it as the current row.
   */
  isCurrent?: boolean
  /**
   * The words under the bar, such as "Mo", and the row's header in the
   * table a screen reader reads.
   */
  label: string
  /** The item's value, zero and up. A negative value is drawn as zero. */
  value: number
}

type BarChartProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
  /**
   * How a value is written, under its bar and in the table alike, such as
   * `(minutes) => \`${minutes} min\``. Defaults to the locale's plain
   * number.
   */
  formatValue?: (value: number) => string
  /**
   * The goal: a dashed rule across the bars at its value, a check over every
   * bar that reached it, and a legend naming both. Without it the chart
   * draws none of the three.
   */
  goal?: BarChartGoal
  /**
   * The bars, in reading order. A chart is for a small series, up to a
   * couple of weeks; past about fourteen items it turns into rows, and a
   * longer series wants another kind of chart.
   */
  items: readonly BarChartItem[]
  /**
   * The chart's name, such as "Minutes read, last 7 days": the caption of
   * the table a screen reader reads. It is not drawn, since the heading
   * around a chart already says it.
   */
  label: string
  /**
   * The value a full-height bar stands for, so two charts can share a
   * scale. Defaults to the largest of the values and the goal.
   */
  maxValue?: number
}

type Form = 'columns' | 'rows'

/**
 * A small series drawn as bars, with an optional goal: a dashed rule at its
 * value, a check over every bar that reached it, and a legend for both. One
 * item can be the current one, in the accent. A screen reader reads the
 * series as a table.
 *
 * ```tsx
 * <BarChart
 *   formatValue={(minutes) => `${minutes} min`}
 *   goal={{ label: '100 min goal', metLabel: 'Goal met', value: 100 }}
 *   items={[
 *     { label: 'Mo', value: 100 },
 *     { label: 'Tu', value: 72 },
 *     { isCurrent: true, label: 'Today', value: 40 },
 *   ]}
 *   label="Minutes read, last 7 days"
 * />
 * ```
 */
function BarChart({
  formatValue,
  goal,
  items,
  label,
  maxValue,
  ...props
}: BarChartProps & RefAttributes<HTMLDivElement>): ReactElement {
  const { locale } = useLocale()
  const separator = listSeparatorOf(locale)
  const numbers = new Intl.NumberFormat(locale)
  const write = formatValue ?? ((value: number) => numbers.format(value))
  const [form, setForm] = useState<Form>('columns')
  const stage = useRef<HTMLDivElement>(null)
  const count = items.length

  if (process.env.NODE_ENV !== 'production') {
    for (const item of items) {
      if (item.value < 0) {
        warnOnce(
          `BarChart: the item "${item.label}" has the negative value ${String(item.value)}, which is drawn as zero.`,
        )
      }
    }
  }

  // Whether the widest value or label fits a column's share of the width.
  // Measured on the words themselves, which are drawn at their own width on
  // one line in either form, so the answer is the same whichever is drawn.
  // It runs after every render, since new words can be wider with the same
  // count, and again whenever the drawing or one of its words changes size,
  // which a narrower container and enlarged text do. A form that changes
  // renders again, which measures the words it now draws.
  useLayoutEffect(() => {
    const element = stage.current
    if (element === null || count === 0) {
      return undefined
    }
    const words = [...element.querySelectorAll('[data-fit]')]
    const measure = () => {
      const column = (element.clientWidth - GAP * (count - 1)) / count
      const widest = Math.max(
        ...words.map((word) => word.getBoundingClientRect().width),
      )
      setForm(widest <= column ? 'columns' : 'rows')
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    for (const word of words) {
      observer.observe(word)
    }
    measure()
    return () => {
      observer.disconnect()
    }
  })

  const values = items.map((item) => Math.max(0, item.value))
  const scale = maxValue ?? Math.max(goal?.value ?? 0, ...values)
  const shareOf = (value: number) =>
    scale > 0 ? Math.min(1, Math.max(0, value) / scale) : 0
  const hasMet = (value: number) => goal !== undefined && value >= goal.value

  const caption =
    goal === undefined ? label : [label, goal.label].join(separator)

  const table = (
    <VisuallyHidden>
      <table>
        <caption>{caption}</caption>
        <tbody>
          {items.map((item, index) => (
            <tr key={item.id ?? index}>
              <th
                aria-current={item.isCurrent === true ? 'true' : undefined}
                scope="row"
              >
                {item.label}
              </th>
              <td>
                {hasMet(item.value)
                  ? [write(item.value), goal?.metLabel].join(separator)
                  : write(item.value)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </VisuallyHidden>
  )

  const check = <CheckGlyph {...stylex.props(styles.check)} />

  const valueOf = (item: BarChartItem, isRow: boolean) => (
    <span
      data-fit=""
      {...stylex.props(styles.text, styles.value, isRow && styles.valueRow)}
    >
      {write(item.value)}
    </span>
  )

  const labelOf = (item: BarChartItem) => (
    <span
      data-fit=""
      {...stylex.props(
        styles.text,
        styles.label,
        item.isCurrent === true && styles.labelCurrent,
      )}
    >
      {item.label}
    </span>
  )

  const goalShare = goal === undefined ? 0 : shareOf(goal.value)

  const drawing =
    form === 'columns' ? (
      <div
        {...stylex.props(styles.columns, dynamic.columns(Math.max(1, count)))}
      >
        {items.map((item, index) => {
          const height = Math.max(STUB, Math.round(shareOf(item.value) * PLOT))
          return (
            <div key={item.id ?? index} {...stylex.props(styles.column)}>
              <div {...stylex.props(styles.plot)}>
                {hasMet(item.value) ? check : null}
                <span
                  data-bar=""
                  {...stylex.props(
                    styles.bar,
                    item.isCurrent === true && styles.barCurrent,
                    dynamic.barBlock(`${String(height)}px`),
                  )}
                />
              </div>
              {valueOf(item, false)}
              {labelOf(item)}
            </div>
          )
        })}
        {goal === undefined ? null : (
          <span
            data-goal=""
            {...stylex.props(
              styles.goalAcross,
              dynamic.goalAcross(
                `${String(PLOT + CHECK + CHECK_GAP - Math.round(goalShare * PLOT) - 1)}px`,
              ),
            )}
          />
        )}
      </div>
    ) : (
      <div {...stylex.props(styles.rows)}>
        {items.map((item, index) => (
          <div key={item.id ?? index} {...stylex.props(styles.row)}>
            {labelOf(item)}
            <div {...stylex.props(styles.track)}>
              <span
                {...stylex.props(
                  styles.trackBar,
                  dynamic.trackBar(
                    `max(${String(STUB)}px, calc((100% - ${String(CHECK + CHECK_GAP)}px) * ${String(shareOf(item.value))}))`,
                  ),
                )}
              >
                <span
                  data-bar=""
                  {...stylex.props(
                    styles.bar,
                    styles.barRow,
                    item.isCurrent === true && styles.barCurrent,
                  )}
                />
              </span>
              {hasMet(item.value) ? check : null}
              {goal === undefined ? null : (
                <span
                  data-goal=""
                  {...stylex.props(
                    styles.goalDown,
                    dynamic.goalDown(
                      `calc((100% - ${String(CHECK + CHECK_GAP)}px) * ${String(goalShare)} - 1px)`,
                    ),
                  )}
                />
              )}
            </div>
            {valueOf(item, true)}
          </div>
        ))}
      </div>
    )

  return (
    <div
      data-form={form}
      {...props}
      {...mergeStyles(stylex.props(styles.root), props)}
    >
      {table}
      <div aria-hidden="true" ref={stage} {...stylex.props(styles.stage)}>
        {drawing}
      </div>
      {goal === undefined ? null : (
        <div aria-hidden="true" {...stylex.props(styles.legend)}>
          <span {...stylex.props(styles.legendEntry)}>
            <span data-goal="" {...stylex.props(styles.legendRule)} />
            {goal.label}
          </span>
          <span {...stylex.props(styles.legendEntry)}>
            {check}
            {goal.metLabel}
          </span>
        </div>
      )}
    </div>
  )
}

// Development warnings already given, so a chart that renders again with
// fresh `items` says each thing once rather than on every render.
const warned = new Set<string>()

function warnOnce(message: string) {
  if (!warned.has(message)) {
    warned.add(message)
    console.warn(message)
  }
}

export type { BarChartGoal, BarChartItem, BarChartProps }

export default BarChart
