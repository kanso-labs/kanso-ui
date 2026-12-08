'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  MeterRenderProps,
  MeterProps as RACMeterProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useId } from 'react'
import { Meter as RACMeter, useLocale } from 'react-aria-components'

import { warnDeprecated } from '../../deprecation'
import { CheckCircleGlyph, ErrorGlyph } from '../../glyphs'
import { useMessages } from '../../i18n'
import { IndicatorLabels } from '../../indicator'
import { indicatorStyles } from '../../indicator/styles'
import { mergeStatefulStyles } from '../../styles/merge'
import { colors, sizing, typography } from '../../tokens/design.tokens.stylex'

// Kanso's Meter page (`k-meter`): how much of a known total is done or used.
// A head row holds the label at its start and the value at its end — the row
// ProgressIndicator draws too, from `src/indicator` — and under it a 4px
// track in `container` with 2px corners, filled from the start in `accent`
// for the value's share. Kanso's page draws no stop at the end and no gap
// after the fill, and neither does this: the written value says how far, so
// the bar's length is never the only cue.
//
// The page's variants are props here.
//
// - `segments` draws one segment per item, up to eight, 2px apart, each a
//   2px-cornered piece of the track. Done ones take the tone, the rest
//   `container`. It is for a small count, where a continuous fill would make
//   the reader estimate a share of something that is whole numbers.
// - `late` hatches that many segments after the done ones in `caution` and
//   `caution-stripe`, at 135°. The hatch is a pattern, so it reads without
//   colour, and the caption turns `caution` at weight 700 to say "late" in
//   words, which the page asks for beside every hatched segment. With no
//   caption of the call site's, the meter writes the library's own, "1 late",
//   so a hatch is never drawn without its word.
// - `tone="ink"` fills in `ink`, for a bar that compares people rather than
//   counting towards a goal, which is the one place the page lets go of the
//   accent.
// - `size="lg"` is the page's thick meter, 8px with 4px corners, for a share
//   of a whole.
// - `target` draws the page's marker, 2px across the track at that value: in
//   the fill's own content colour where it crosses the fill, and in `ink`
//   where it falls on the empty track, so it always shows.
//
// `negative` and `positive` are this library's, kept from before the move:
// a measurement can be good or bad where progress is not, and the caller
// decides which. They fill in Kanso's `negative` and `positive`, and each
// draws a glyph before the value, an exclamation mark in a filled circle and
// a check in one, so the tone reads without its colour; the two circles are
// one outline with a different mark inside, which is what tells them apart
// in grey and under a forced palette.
//
// The fill does not animate, as the page says: a meter reports a value, and
// one that slid to each new value would draw something no one asked for.
//
// The role is `progressbar`, as Kanso's page asks: ARIA's `meter` is closer
// in meaning, but screen readers announce it unevenly, while every one of
// them announces a progress bar with its value. It is also the only one of
// the two React Native has, so the two libraries expose the same thing.
// The value text is `valueLabel`, as `aria-valuetext`, unless `valueText`
// says what is heard apart from what is drawn. A segmented meter draws its
// value in figures, "2/4", which a screen reader would read as a fraction or a
// date, so with neither prop it says the count in the library's own words
// instead, "2 of 4, 1 late", the page's sentence. Every locale says its
// count in words — "4件中2件" in Japanese, "4 közül 2" in Hungarian, "2
// neljästä" in Finnish — joined to the late count by the locale's own list
// comma. React Aria's `Meter` writes
// `meter` after everything it is handed, so the role and the spoken value go
// on through its `render`, which receives the element's props last and
// returns the element they make.
//
// That sentence already says how many are late, so the caption the meter
// writes for itself is drawn for a sighted reader and left out of the
// description, rather than heard twice. A caption of the call site's, or the
// library's beside a value text of the call site's, describes the meter as
// any caption does.
//
// A meter with a `target` keeps that value role, where Kanso's page gives
// two values `role="img"` and the whole sentence in `aria-label`: `img`
// drops the value, its bounds and its changes, so a reader would hear a
// fixed sentence where a value moves. The target has to reach a screen
// reader in words instead, which is why `target` asks for it in
// `valueLabel`.
//
// Under forced colours every part here is a background, which that mode
// paints in a system colour. The fill and the done segments take
// `Highlight`, the track and the empty segments keep a `CanvasText` edge
// drawn as an outline inside them, the hatch is drawn in `CanvasText` on
// `Canvas` with the mode's adjustment turned off so the pattern survives,
// and the marker is `CanvasText`.

const FORCED_COLORS = '@media (forced-colors: active)'

// The hatch a late segment is drawn in, the page's 2px stripes at 135°.
const HATCH = `repeating-linear-gradient(135deg, ${colors.caution} 0 2px, ${colors.cautionStripe} 2px 4px)`
const HATCH_FORCED =
  'repeating-linear-gradient(135deg, CanvasText 0 2px, Canvas 2px 4px)'

// The most segments the page draws; past that a count reads better as a
// continuous fill.
const MAX_SEGMENTS = 8

type MeterProps = Omit<RACMeterProps, 'children' | 'className' | 'style'> & {
  /**
   * A short line under the bar, in `t-caption` and `ink-muted`, which a
   * screen reader hears as the meter's description. With `late` set it is
   * drawn in `caution` at weight 700, and it should say how many are late in
   * words: left unset, it is the library's own "1 late", in the
   * I18nProvider's locale. `null` draws no caption at all.
   */
  caption?: ReactNode
  /** A function may compute the class from the meter's render state. */
  className?: RACMeterProps['className']
  /**
   * What is being measured, shown above the bar. A screen reader reads it
   * as the meter's name; a meter whose surroundings name it takes
   * `aria-label` instead and leaves this out.
   */
  label?: ReactNode
  /**
   * How many segments after the done ones are late, drawn hatched in
   * `caution`. Read only with `segments`. The meter says it in words twice
   * over unless told otherwise: in the caption, "1 late", and in the value a
   * screen reader hears, "2 of 4, 1 late".
   */
  late?: number
  /**
   * Draws one segment per item rather than a continuous fill, for a count
   * of up to eight. The segments the value fills are done; pass `maxValue`
   * as the count and `value` as how many are done. The value is then drawn
   * as the count, "2/4", and heard as "2 of 4", unless `valueLabel` or
   * `valueText` says otherwise.
   */
  segments?: number
  /**
   * Whether the value is shown beside the label.
   * @default true
   */
  showValue?: boolean
  /**
   * How thick the bar is: `md` is Kanso's 4px meter, `lg` its thick 8px one,
   * for a share of a whole.
   * @default 'md'
   */
  size?: MeterSize
  /** A function may compute the style from the meter's render state. */
  style?: RACMeterProps['style']
  /**
   * A value on the meter's scale to mark across the bar with a 2px line,
   * such as a target or an even share. Not drawn on a segmented meter. A
   * screen reader hears no marker, so name the target in words: in
   * `caption`, which describes the meter, as "Target 50%", or in
   * `valueLabel`, as "64%, target 50%".
   */
  target?: number
  /**
   * Which colour fills the bar. `accent` is Kanso's, for progress towards a
   * goal; `ink` is for a bar that compares people rather than counting
   * towards something. `negative` and `positive` say the value is bad or
   * good, and each draws a glyph before the value, an exclamation mark for
   * `negative` and a check for `positive`, so the tone reads without its
   * colour. A screen reader hears neither glyph, so say the status in
   * `label` or `valueLabel` as well.
   *
   * `primary` is deprecated: it is Material Design's name for what is now
   * `accent`, and draws the accent.
   * @default 'accent'
   */
  tone?: MeterTone
  /**
   * What a screen reader hears as the value, as `aria-valuetext`, where it
   * should differ from what is drawn: the product's own words, such as "2 of
   * 4 steps, 1 late", beside a drawn "2/4". Nothing drawn changes. Left
   * unset, a segmented meter says its count in the library's words, "2 of
   * 4, 1 late", and any other meter says the value it draws.
   */
  valueText?: string
}

type MeterSize = 'lg' | 'md'

type MeterTone = 'accent' | 'ink' | 'negative' | 'positive' | 'primary'

const styles = stylex.create({
  caption: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    fontFamily: typography.tCaptionFont,
    fontSize: typography.tCaptionSize,
    fontWeight: typography.tCaptionWeight,
    letterSpacing: typography.tCaptionTracking,
    lineHeight: typography.tCaptionLineHeight,
  },
  // Kanso's `k-meter__caption--caution`, the words beside a hatched segment.
  captionLate: {
    color: colors.caution,
    fontWeight: typography.weightBold,
  },
  empty: {
    backgroundColor: colors.container,
    outlineColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    outlineOffset: { default: null, [FORCED_COLORS]: '-1px' },
    outlineStyle: { default: null, [FORCED_COLORS]: 'solid' },
    outlineWidth: { default: null, [FORCED_COLORS]: '1px' },
  },
  fill: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    blockSize: '100%',
    borderRadius: '2px',
    boxSizing: 'border-box',
    flexShrink: 0,
  },
  // How far the continuous fill reaches. A dynamic style, since StyleX
  // compiles its classes ahead of time and the number is the value.
  fillAt: (percentage: number) => ({
    inlineSize: `${percentage}%`,
  }),
  fillInk: {
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
  },
  fillNegative: {
    backgroundColor: { default: colors.negative, [FORCED_COLORS]: 'Highlight' },
  },
  fillPositive: {
    backgroundColor: { default: colors.positive, [FORCED_COLORS]: 'Highlight' },
  },
  late: {
    backgroundImage: { default: HATCH, [FORCED_COLORS]: HATCH_FORCED },
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
  },
  // The marker: 2px across the track, centred on its value.
  marker: {
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
    boxSizing: 'border-box',
    inlineSize: '2px',
    insetBlock: 0,
    marginInlineStart: '-1px',
    position: 'absolute',
  },
  markerAt: (percentage: number) => ({
    insetInlineStart: `${percentage}%`,
  }),
  // Where the marker crosses the fill, it takes the fill's content colour.
  markerOnAccent: {
    backgroundColor: { default: colors.onAccent, [FORCED_COLORS]: 'Canvas' },
  },
  markerOnInk: {
    backgroundColor: { default: colors.onInk, [FORCED_COLORS]: 'Canvas' },
  },
  markerOnNegative: {
    backgroundColor: { default: colors.onNegative, [FORCED_COLORS]: 'Canvas' },
  },
  markerOnPositive: {
    backgroundColor: { default: colors.onPositive, [FORCED_COLORS]: 'Canvas' },
  },
  segment: {
    blockSize: '100%',
    borderRadius: '2px',
    boxSizing: 'border-box',
    flexBasis: 0,
    flexGrow: 1,
    minInlineSize: 0,
  },
  // The glyph before the value, centred on the line rather than set on the
  // baseline the figure sits on, which an svg has none of.
  status: {
    alignSelf: 'center',
    blockSize: sizing.kansoIconSm,
    boxSizing: 'border-box',
    flexShrink: 0,
    inlineSize: sizing.kansoIconSm,
  },
  statusNegative: {
    color: colors.negative,
  },
  statusPositive: {
    color: colors.positive,
  },
  // The track: 4px with 2px corners, in `container` unless it is segmented,
  // where the segments draw their own. It clips the fill and the marker.
  track: {
    blockSize: '4px',
    borderRadius: '2px',
    boxSizing: 'border-box',
    display: 'flex',
    gap: '2px',
    inlineSize: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  trackLg: {
    blockSize: '8px',
    borderRadius: '4px',
  },
})

type DrawnTone = Exclude<MeterTone, 'primary'>

const FILLS = {
  accent: null,
  ink: styles.fillInk,
  negative: styles.fillNegative,
  positive: styles.fillPositive,
} as const

const MARKERS_ON_FILL = {
  accent: styles.markerOnAccent,
  ink: styles.markerOnInk,
  negative: styles.markerOnNegative,
  positive: styles.markerOnPositive,
} as const

// What a locale writes between the items of a list it has not finished, its
// comma: the middle literal of a three-item `conjunction` list in the
// `narrow` style. Neither shorter route does. A two-item list joins with the
// locale's word for "and" in most locales, "2 of 4 and 1 late", and the
// `unit` style joins with a bare space in English, "2 of 4 1 late", and with
// nothing at all in Japanese. Where `Intl.ListFormat` is missing, or a
// locale's list has no literal between its items, it is ", ". Kept per
// locale, as `messagesFor` keeps its messages, so a page of meters asks
// once.
const separators = new Map<string, string>()

function listSeparatorOf(locale: string) {
  const known = separators.get(locale)
  if (known !== undefined) {
    return known
  }
  const separator =
    typeof Intl.ListFormat === 'function'
      ? (new Intl.ListFormat(locale, { style: 'narrow', type: 'conjunction' })
          .formatToParts(['0', '1', '2'])
          .find((part) => part.type === 'literal')?.value ?? ', ')
      : ', '
  separators.set(locale, separator)
  return separator
}

/**
 * How much of a known total is done or used: minutes against a goal, items
 * done out of a few, a share of a whole. Pass `value` between `minValue` and
 * `maxValue`, and `formatOptions` or `valueLabel` to say how the number
 * reads. `segments` draws a small count one segment per item, with `late`
 * hatching the ones that are late, and `target` marks a value across the
 * bar. A segmented meter says its count in words, "2 of 4, 1 late", and
 * writes "1 late" under the hatch, both in the I18nProvider's locale;
 * `valueText` and `caption` take the product's own words. For work the app
 * is doing, reach for ProgressIndicator instead — a meter has no
 * indeterminate state, because a measurement always has a value.
 *
 * ```tsx
 * <Meter label="Label" late={1} maxValue={4} segments={4} value={2} />
 * ```
 *
 * The call site's `className` and `style` land on the meter as a whole,
 * which is the element a layout positions.
 */
function Meter({
  caption,
  label,
  late,
  maxValue = 100,
  minValue = 0,
  render,
  segments,
  showValue = true,
  size = 'md',
  target,
  tone = 'accent',
  value = 0,
  valueLabel,
  valueText,
  ...props
}: MeterProps & RefAttributes<HTMLDivElement>) {
  if (tone === 'primary') {
    warnDeprecated('Meter', 'tone="primary"', 'Write tone="accent"')
  }
  const { locale } = useLocale()
  const messages = useMessages()
  // A segmented meter counts items, so its value reads as Kanso writes it,
  // done out of the count, rather than as React Aria's percentage. The
  // count runs from `minValue` and is clamped to the range, as React Aria
  // clamps `aria-valuenow` and the bar draws it.
  const numbers = new Intl.NumberFormat(locale)
  const done = Math.min(Math.max(value, minValue), maxValue) - minValue
  const total = maxValue - minValue
  const ownWords = valueLabel === undefined && segments !== undefined
  const counted = ownWords
    ? `${numbers.format(done)}/${numbers.format(total)}`
    : valueLabel
  // How many are late, as many as the count leaves room for after the done
  // ones, which is as many as the bar can hatch.
  const lateCount =
    segments === undefined
      ? 0
      : Math.min(Math.max(0, Math.round(late ?? 0)), Math.max(0, total - done))
  // What a screen reader hears — see the comment at the top.
  const spoken =
    valueText ??
    (ownWords
      ? [
          messages.countOf(done, total),
          ...(lateCount > 0 ? [messages.late(lateCount)] : []),
        ].join(listSeparatorOf(locale))
      : undefined)
  const drawn: DrawnTone = tone === 'primary' ? 'accent' : tone
  const captionId = useId()
  const ownCaption = caption === undefined && lateCount > 0
  const shownCaption = ownCaption ? messages.late(lateCount) : caption
  const hasCaption = shownCaption !== undefined && shownCaption !== null
  // The library's caption beside the library's sentence says nothing the
  // value has not — see the comment at the top.
  const describes =
    hasCaption && !(ownCaption && valueText === undefined && ownWords)
  const range = maxValue - minValue
  const targetShare =
    target === undefined || range === 0
      ? undefined
      : Math.min(100, Math.max(0, ((target - minValue) / range) * 100))

  return (
    <RACMeter
      maxValue={maxValue}
      minValue={minValue}
      value={value}
      valueLabel={counted}
      {...props}
      // After the spread, so a wrapper forwarding an unset description
      // still has the caption describe the meter.
      aria-describedby={
        describes
          ? [props['aria-describedby'], captionId].filter(Boolean).join(' ')
          : props['aria-describedby']
      }
      {...mergeStatefulStyles(stylex.props(indicatorStyles.root), props)}
      render={meterElement(render, spoken)}
    >
      {meterContent({
        caption: hasCaption ? shownCaption : undefined,
        captionHidden: hasCaption && !describes,
        captionId,
        label,
        late,
        segments,
        showValue,
        size,
        targetShare,
        tone: drawn,
      })}
    </RACMeter>
  )
}

// What the meter draws, from React Aria's render state. Built by a call
// rather than written inline at the prop, which is what react-perf's
// no-new-function-as-prop is after; the React Compiler memoises the result
// on its inputs.
function meterContent({
  caption,
  captionHidden,
  captionId,
  label,
  late,
  segments,
  showValue,
  size,
  targetShare,
  tone,
}: {
  caption: ReactNode
  captionHidden: boolean
  captionId: string
  label: ReactNode
  late: number | undefined
  segments: number | undefined
  showValue: boolean
  size: MeterSize
  targetShare: number | undefined
  tone: DrawnTone
}) {
  const count =
    segments === undefined
      ? undefined
      : Math.min(MAX_SEGMENTS, Math.max(1, Math.round(segments)))
  const lateCount = count === undefined ? 0 : Math.max(0, Math.round(late ?? 0))

  return (state: MeterRenderProps) => {
    const done =
      count === undefined ? 0 : Math.round((state.percentage / 100) * count)
    return (
      <>
        <IndicatorLabels
          label={label}
          status={statusOf(tone)}
          value={showValue ? state.valueText : undefined}
        />
        <div
          {...stylex.props(
            styles.track,
            size === 'lg' && styles.trackLg,
            count === undefined && styles.empty,
          )}
        >
          {count === undefined ? (
            <>
              <span
                {...stylex.props(
                  styles.fill,
                  styles.fillAt(state.percentage),
                  FILLS[tone],
                )}
              />
              {targetShare === undefined ? null : (
                <span
                  {...stylex.props(
                    styles.marker,
                    styles.markerAt(targetShare),
                    targetShare <= state.percentage && MARKERS_ON_FILL[tone],
                  )}
                />
              )}
            </>
          ) : (
            Array.from({ length: count }, (_, index) => (
              <span
                key={index}
                {...stylex.props(
                  styles.segment,
                  index < done
                    ? [styles.fill, FILLS[tone]]
                    : index < done + lateCount
                      ? styles.late
                      : styles.empty,
                )}
              />
            ))
          )}
        </div>
        {caption === undefined ? null : (
          <span
            aria-hidden={captionHidden || undefined}
            id={captionId}
            {...stylex.props(
              styles.caption,
              lateCount > 0 && styles.captionLate,
            )}
          >
            {caption}
          </span>
        )}
      </>
    )
  }
}

// The element React Aria renders, with `progressbar` written last, over the
// `meter` it writes, and the spoken value over the drawn one where the two
// differ — see the comment at the top. A call site's own `render` is handed
// the same props.
function meterElement(
  render: RACMeterProps['render'],
  spoken: string | undefined,
) {
  return (
    domProps: Parameters<NonNullable<RACMeterProps['render']>>[0],
    values: Parameters<NonNullable<RACMeterProps['render']>>[1],
  ) => {
    const withRole = {
      ...domProps,
      ...(spoken === undefined ? {} : { 'aria-valuetext': spoken }),
      role: 'progressbar',
    }
    return render ? render(withRole, values) : <div {...withRole} />
  }
}

// The glyph a tone draws before the value — see the comment at the top.
function statusOf(tone: DrawnTone) {
  if (tone === 'negative') {
    return (
      <ErrorGlyph {...stylex.props(styles.status, styles.statusNegative)} />
    )
  }
  if (tone === 'positive') {
    return (
      <CheckCircleGlyph
        {...stylex.props(styles.status, styles.statusPositive)}
      />
    )
  }
  return undefined
}

export type { MeterProps, MeterSize, MeterTone }

export default Meter
