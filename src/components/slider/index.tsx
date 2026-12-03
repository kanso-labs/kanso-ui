'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  SliderProps as RACSliderProps,
  SliderRenderProps,
  SliderState,
  SliderThumbRenderProps,
  SliderTrackRenderProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  Slider as RACSlider,
  SliderOutput,
  SliderThumb,
  SliderTrack,
} from 'react-aria-components'

import { warnDeprecated } from '../../deprecation'
import { FieldLabel } from '../../field'
import { groupStyles } from '../../field/styles'
import { focus } from '../../styles/focus'
import { mergeStatefulStyles } from '../../styles/merge'
import {
  colors,
  motion,
  radii,
  shadows,
  spacing,
  stateLayerOpacity,
  typography,
} from '../../tokens/design.tokens.stylex'

// Kanso's Slider page (`k-slider`). A head row holds the label, `t-label` in
// `ink-muted`, at its start, and the value at its end, in the mono face at
// 14px and weight 500 in `ink` — always shown, since Kanso's page says the
// value should never be hidden. Under it, a 6px track with 3px corners: the
// part up to the thumb in `accent`, the one place Kanso's selection family
// lets a product's accent in, and the rest in `container`. The thumb is a
// 24px `ink` circle in a 3px `kanso-surface` ring, raised by
// `shadow-kanso-1`, centred in a 48px row that is the slider's press target.
// A range is the same track with two thumbs and the accent between them,
// and its value reads as both ends.
//
// The thumb's states lay `ink` round it at Kanso's 8% under a hovering
// pointer, 10% for a keyboard's focus and 12% while it is dragged, as a
// halo 8px wide — the 40dp state layer Material Design draws round a
// control, which Kanso's states guide keeps. The focus ring is Kanso's, 2px
// of `focus-ring` 2px outside the thumb. That departs from Kanso's page,
// whose ring goes round the whole 48px row: on the thumb it says which of a
// range's two thumbs has focus, which a ring round the row cannot. Material
// Design's expressive press is kept, as the owner asks, in Kanso's form: the
// thumb grows to 28px while it is dragged. Reduced motion takes the growth at
// once.
//
// Disabled, the accent part and the thumb drop to `ink` at Kanso's 38%, and
// the rest of the track to `ink` at 12%. The value drops to `ink-muted`
// rather than to 38%: it is text a reader may still want, in an `<output>`
// no disabled control exempts from WCAG's contrast minimum, and `ink-muted`
// holds 4.5:1 on the page while still reading quieter than `ink`.
//
// `showStops` keeps Material Design's stops: a 4px dot at every step, in
// `on-accent` on the accent part and `ink-muted` on the rest, so the reader
// can see where the thumb can land. Without it the track draws no dot.
//
// Two things Material Design had and Kanso does not keep working,
// deprecated, and warn once in development. `size` past `xs` drew a thicker
// track, up to 96dp; Kanso's slider has one size, and every `size` draws it.
// `icon` drew an icon inset in a thick track's active part, which a 6px
// track has no room for, so it is not drawn. The value indicator that rose
// over the thumb while it moved is gone too, since the value is always in
// the head row.
//
// React Aria's `Slider` is the root, `SliderOutput` the value in the head
// row, `SliderTrack` the strip the thumbs are placed along by percent, and
// `SliderThumb` each thumb around a visually hidden range input. The track's
// parts are drawn here from those percents rather than with `SliderFill`, so
// a range's accent sits between its thumbs. What `SliderOutput` shows is
// what the slider announces.
//
// Vertical, the same parts run along the block axis, with the accent part
// rising from the bottom, under the same head row.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// Kanso's measurements, which are constants of the component rather than
// steps of the consumer's spacing scale.
/** The track's thickness. */
const TRACK = 6
/** The thumb's diameter, and the one it grows to while dragged. */
const THUMB = 24
const THUMB_DRAGGED = 28
/** The row the thumb is centred in, which is the slider's press target. */
const ROW = 48
/** A stop's size, and how far an end stop sits in from the track's end. */
const STOP = 4
const STOP_INSET = (TRACK - STOP) / 2

// Kanso's disabled content and container, `ink` at 38% and 12%.
const DISABLED_CONTENT = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`
const DISABLED_CONTAINER = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContainer} * 100%), transparent)`

// The thumb's state layers, as a halo of `ink` 8px wide round it beside its
// shadow. Constants rather than a helper's return value, since the StyleX
// compiler evaluates a template literal at module scope and not a call.
const HALO_HOVER = `0 0 0 8px color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoHover} * 100%), transparent), ${shadows.kanso1}`
const HALO_FOCUS = `0 0 0 8px color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoFocus} * 100%), transparent), ${shadows.kanso1}`
const HALO_PRESSED = `0 0 0 8px color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent), ${shadows.kanso1}`

type SliderSize = 'lg' | 'md' | 'sm' | 'xl' | 'xs'

const styles = stylex.create({
  // The accent part of the track. `Highlight` under forced colours is what
  // keeps it apart from the rest beside it: that mode paints author
  // backgrounds in a system colour, so both parts would otherwise flatten to
  // the same one and the slider would say nothing about its value. A system
  // keyword is kept rather than repainted, which is what makes this the one
  // place a background is still the right property to reach for.
  active: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
  },
  activeDisabled: {
    backgroundColor: { default: DISABLED_CONTENT, [FORCED_COLORS]: 'GrayText' },
  },
  // The head row: the label at the start, the value at the end, on one
  // baseline. The value stays at the end when there is no label.
  head: {
    alignItems: 'baseline',
    boxSizing: 'border-box',
    columnGap: spacing.kansoMd,
    display: 'flex',
    justifyContent: 'space-between',
  },
  inactiveDisabled: {
    backgroundColor: DISABLED_CONTAINER,
  },
  root: {
    inlineSize: '100%',
  },
  // A vertical slider needs a height to run along; this is the one a call
  // site gets without asking, and `style` on the root sets another.
  rootVertical: {
    blockSize: '240px',
    inlineSize: 'auto',
  },
  // One part of the track: the 6px strip with 3px corners, centred in the
  // row, placed by the insets each part is given. It clips what it holds,
  // which is what keeps a stop under the thumb from showing past it.
  segment: {
    backgroundColor: { default: colors.container, [FORCED_COLORS]: 'Canvas' },
    blockSize: `${TRACK}px`,
    // The strip's own edge under forced colours, so the track is still a
    // shape rather than a run of page background. `Canvas` above empties it
    // deliberately: the rest of the track reads as the edge alone, and
    // `active` fills its share with `Highlight` over the top.
    borderColor: { default: null, [FORCED_COLORS]: 'ButtonText' },
    borderRadius: `${TRACK / 2}px`,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: null, [FORCED_COLORS]: '1px' },
    boxSizing: 'border-box',
    insetBlockStart: `${(ROW - TRACK) / 2}px`,
    overflow: 'hidden',
    position: 'absolute',
  },
  segmentVertical: {
    blockSize: 'auto',
    inlineSize: `${TRACK}px`,
    insetBlockStart: 'auto',
    insetInlineStart: `${(ROW - TRACK) / 2}px`,
  },
  // A stop: 4px, centred across the strip, in `ink-muted` on the rest of
  // the track.
  stop: {
    backgroundColor: {
      default: colors.inkMuted,
      [FORCED_COLORS]: 'ButtonText',
    },
    blockSize: `${STOP}px`,
    borderRadius: radii.circle,
    inlineSize: `${STOP}px`,
    insetBlockStart: `calc(50% - ${STOP / 2}px)`,
    position: 'absolute',
  },
  // A stop on the accent part.
  stopActive: {
    backgroundColor: {
      default: colors.onAccent,
      [FORCED_COLORS]: 'HighlightText',
    },
  },
  stopActiveDisabled: {
    backgroundColor: colors.kansoSurface,
  },
  stopDisabled: {
    backgroundColor: DISABLED_CONTENT,
  },
  // The stops at the track's two ends, centred in its round ends.
  stopEnd: {
    insetInlineEnd: `${STOP_INSET}px`,
  },
  stopEndVertical: {
    insetBlockStart: `${STOP_INSET}px`,
    insetInlineEnd: 'auto',
  },
  stopStart: {
    insetInlineStart: `${STOP_INSET}px`,
  },
  stopStartVertical: {
    insetBlockEnd: `${STOP_INSET}px`,
    insetBlockStart: 'auto',
    insetInlineStart: 'auto',
  },
  stopVertical: {
    insetBlockStart: 'auto',
    insetInlineStart: `calc(50% - ${STOP / 2}px)`,
  },
  // The thumb: Kanso's 24px `ink` circle in a 3px `kanso-surface` ring,
  // raised by `shadow-kanso-1`. React Aria places it by percent along the
  // track and centres it on that point; the 50% across the track is this
  // side's, since React Aria only sets the axis the thumb moves along.
  thumb: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    blockSize: `${THUMB}px`,
    // Under forced colours the ring is `ButtonText`, which keeps the thumb
    // apart from the `Highlight` part it marks the end of.
    borderColor: {
      default: colors.kansoSurface,
      [FORCED_COLORS]: 'ButtonText',
    },
    borderRadius: radii.circle,
    borderStyle: 'solid',
    borderWidth: '3px',
    boxShadow: shadows.kanso1,
    boxSizing: 'border-box',
    cursor: 'grab',
    inlineSize: `${THUMB}px`,
    insetBlockStart: '50%',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'inline-size, block-size, box-shadow',
    transitionTimingFunction: motion.easingStandard,
  },
  thumbDisabled: {
    backgroundColor: { default: DISABLED_CONTENT, [FORCED_COLORS]: 'GrayText' },
    boxShadow: 'none',
    cursor: 'not-allowed',
  },
  // Dragged: Material Design's expressive press in Kanso's form, the thumb
  // grown to 28px, with the pressed layer round it.
  thumbDragging: {
    blockSize: `${THUMB_DRAGGED}px`,
    boxShadow: HALO_PRESSED,
    cursor: 'grabbing',
    inlineSize: `${THUMB_DRAGGED}px`,
  },
  thumbFocused: {
    boxShadow: HALO_FOCUS,
  },
  thumbHovered: {
    boxShadow: HALO_HOVER,
  },
  // A vertical slider's thumb, centred across the track. React Aria sets
  // its `top` and translates it back by half its size on both axes, and the
  // translate is physical, so the other half of the centring is a physical
  // `left` too: a logical inset is the right edge under right-to-left, where
  // the same translate would carry the thumb a whole width off the track.
  thumbVertical: {
    insetBlockStart: 'auto',
    left: '50%',
  },
  // The strip the thumbs are placed along: Kanso's 48px row, so a press
  // anywhere on it lands on the slider.
  track: {
    blockSize: `${ROW}px`,
    boxSizing: 'border-box',
    cursor: 'pointer',
    inlineSize: '100%',
    position: 'relative',
  },
  trackDisabled: {
    cursor: 'not-allowed',
  },
  trackVertical: {
    blockSize: 'auto',
    flexGrow: 1,
    inlineSize: `${ROW}px`,
    minBlockSize: 0,
  },
  // The value, at the head row's end: the mono face at 14px and weight 500
  // in `ink`, with tabular figures so it holds still as it changes.
  value: {
    color: colors.ink,
    fontFamily: typography.fontFamilyMono,
    fontSize: typography.tBodySmallSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.weightMedium,
    lineHeight: typography.tBodySmallLineHeight,
    marginInlineStart: 'auto',
    whiteSpace: 'nowrap',
  },
  valueDisabled: {
    color: { default: colors.inkMuted, [FORCED_COLORS]: 'GrayText' },
  },
})

// Where each part of the track starts and ends, as insets from the track's
// two ends, and where a stop sits inside a part. Dynamic styles, since the
// percents come from the value at render time and StyleX compiles its
// classes ahead of time; each writes its insets to custom properties inline.
const placements = stylex.create({
  block: (start: string, end: string) => ({
    insetBlockEnd: start,
    insetBlockStart: end,
  }),
  inline: (start: string, end: string) => ({
    insetInlineEnd: end,
    insetInlineStart: start,
  }),
  stopBlock: (offset: string) => ({
    insetBlockEnd: offset,
  }),
  stopInline: (offset: string) => ({
    insetInlineStart: offset,
  }),
})

/** What a track draws besides its parts and thumbs. */
type Extras = {
  showStops: boolean
  vertical: boolean
}

/** One end of a part: a fraction of the track's length, and pixels on top. */
type Inset = { fraction: number; px: number }

/**
 * A part of the track, by the insets of its two ends from the track's, and
 * which of the three it is: the inactive part before a range's first handle,
 * the active part, or the inactive part after the last handle.
 */
type Part = {
  active: boolean
  end: Inset
  name: 'active' | 'after' | 'before'
  start: Inset
}

type SliderProps = Omit<RACSliderProps, 'children' | 'orientation'> & {
  /**
   * Deprecated: Kanso's 6px track has no room for an icon inset in it. It is
   * not drawn, and warns once in development.
   * @deprecated Leave it out; name what the slider sets in `label`.
   */
  icon?: ReactNode
  /**
   * What the slider sets. A slider that a row labels some other way leaves
   * it out and passes `aria-label` instead.
   */
  label?: string
  /**
   * Along which axis the handle moves. A vertical slider is 240px tall until
   * `style` on the root says otherwise.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical'
  /**
   * A stop at every step, so the reader can see where the thumb can land.
   * Meant for a slider with a handful of steps: each stop is a 4px dot, and
   * a fine step draws a crowd of them.
   * @default false
   */
  showStops?: boolean
  /**
   * Kanso's slider has one size, `xs`: a 6px track and a 24px thumb in a
   * 48px row. `sm`, `md`, `lg` and `xl` are deprecated; each draws `xs` and
   * warns once in development.
   * @default 'xs'
   */
  size?: SliderSize
  /**
   * A name for each thumb of a range slider, in order, since two thumbs
   * named by the same label cannot be told apart.
   */
  thumbLabels?: string[]
}

const AT_END: Inset = { fraction: 0, px: 0 }

// A part's start inset, at a thumb `fraction` of the way along. The parts
// meet under the thumb's centre, which covers the join.
function after(fraction: number): Inset {
  return { fraction, px: 0 }
}

// A part's end inset, at a thumb `fraction` of the way along.
function before(fraction: number): Inset {
  return { fraction: 1 - fraction, px: 0 }
}

// The head row: the label, Kanso's legend, and the value React Aria's
// `SliderOutput` formats and announces — both ends of a range.
function headContent(label: string | undefined) {
  return (
    <div {...stylex.props(styles.head)}>
      {label === undefined ? null : (
        <FieldLabel variant="legend">{label}</FieldLabel>
      )}
      <SliderOutput
        {...mergeStatefulStyles(
          ({ isDisabled }: SliderRenderProps) =>
            stylex.props(styles.value, isDisabled && styles.valueDisabled),
          {},
        )}
      />
    </div>
  )
}

function insetOf({ fraction, px }: Inset) {
  return `calc(${fraction * 100}% + ${px}px)`
}

// Where a stop at `fraction` of the way along the track starts inside a part.
// The part's own length is the `100%` the expression has to work from, and
// the track's is that plus both insets, so a fraction of the track is a
// share of the part's length plus their pixels.
function offsetIn({ end, start }: Part, fraction: number) {
  const share = 1 - start.fraction - end.fraction
  const scale = (fraction - start.fraction) / share
  return `calc(${scale} * (100% + ${start.px + end.px}px) - ${start.px + STOP / 2}px)`
}

// What a part holds: a stop at each step inside it, and the end stops where
// it reaches the track's ends.
function partContent(
  part: Part,
  extras: Extras,
  isDisabled: boolean,
  steps: number[],
) {
  const { showStops, vertical } = extras
  const stop = [
    styles.stop,
    vertical && styles.stopVertical,
    part.active && styles.stopActive,
    isDisabled &&
      (part.active ? styles.stopActiveDisabled : styles.stopDisabled),
  ]
  const from = part.start.fraction
  const to = 1 - part.end.fraction
  const length = 1 - part.start.fraction - part.end.fraction
  const inside =
    showStops && length > 0
      ? steps.filter((fraction) => fraction >= from && fraction <= to)
      : []
  const place = vertical ? placements.stopBlock : placements.stopInline
  const atStart = part.start.fraction === 0 && part.start.px === 0
  const atEnd = part.end.fraction === 0 && part.end.px === 0

  return (
    <>
      {showStops && atStart ? (
        <span
          {...stylex.props(
            ...stop,
            vertical ? styles.stopStartVertical : styles.stopStart,
          )}
        />
      ) : null}
      {inside.map((fraction) => (
        <span
          key={fraction}
          {...stylex.props(...stop, place(offsetIn(part, fraction)))}
        />
      ))}
      {showStops && atEnd ? (
        <span
          {...stylex.props(
            ...stop,
            vertical ? styles.stopEndVertical : styles.stopEnd,
          )}
        />
      ) : null}
    </>
  )
}

/**
 * A slider for one value, or for a range when the value is a pair. The value
 * is React Aria's: pass `value` with `onChange` to control it, or
 * `defaultValue` to let it keep its own, with `minValue`, `maxValue` and
 * `step` to shape it and `formatOptions` to say how it reads. Arrow keys
 * move a thumb by a step, Page Up and Page Down by ten, Home and End to the
 * ends. The value is always shown, at the end of the head row.
 *
 * The call site's `className` and `style` land on the slider as a whole,
 * which is the element a layout positions and the one that gives a vertical
 * slider its height.
 */
function Slider({
  // oxlint-disable-next-line typescript/no-deprecated -- read to warn and to keep the deprecated prop working
  icon,
  label,
  orientation = 'horizontal',
  showStops = false,
  size = 'xs',
  thumbLabels,
  ...props
}: RefAttributes<HTMLDivElement> & SliderProps) {
  const vertical = orientation === 'vertical'
  if (size !== 'xs') {
    warnDeprecated(
      'Slider',
      `size="${size}"`,
      "Kanso's slider has one size, which it is drawn at; leave `size` out",
    )
  }
  if (icon !== undefined && icon !== null) {
    warnDeprecated(
      'Slider',
      'icon',
      "Kanso's 6px track has no room for it and it is not drawn; name what the slider sets in `label`",
    )
  }

  return (
    <RACSlider
      orientation={orientation}
      {...props}
      {...mergeStatefulStyles(
        stylex.props(
          groupStyles.root,
          styles.root,
          vertical && styles.rootVertical,
        ),
        props,
      )}
    >
      {headContent(label)}
      <SliderTrack
        {...mergeStatefulStyles(
          (state: SliderTrackRenderProps) =>
            stylex.props(
              styles.track,
              vertical && styles.trackVertical,
              state.isDisabled && styles.trackDisabled,
            ),
          {},
        )}
      >
        {trackContent({ showStops, vertical }, thumbLabels)}
      </SliderTrack>
    </RACSlider>
  )
}

// The fractions of the way along the track that a step lands on, ends left
// out: those are drawn as the end stops, centred in the track's round ends.
function stepsOf(state: SliderState) {
  const min = state.getThumbMinValue(0)
  const max = state.getThumbMaxValue(state.values.length - 1)
  const fractions: number[] = []
  if (state.step <= 0) {
    return fractions
  }
  for (let index = 1; min + index * state.step < max; index++) {
    fractions.push(state.getValuePercent(min + index * state.step))
  }
  return fractions
}

function thumbStyles(vertical: boolean) {
  return (state: SliderThumbRenderProps) => {
    const interactive = !state.isDisabled
    return stylex.props(
      styles.thumb,
      vertical && styles.thumbVertical,
      interactive && state.isHovered && styles.thumbHovered,
      interactive && state.isFocusVisible && styles.thumbFocused,
      interactive && state.isDragging && styles.thumbDragging,
      state.isFocusVisible && focus.kansoRingVisible,
      state.isDisabled && styles.thumbDisabled,
    )
  }
}

// The track's parts and thumbs, from the slider's state: a `container` part
// before the first thumb of a range, the accent part up to or between the
// thumbs, and the `container` part after the last one.
function trackContent(extras: Extras, thumbLabels: string[] | undefined) {
  return ({ isDisabled, state }: SliderTrackRenderProps) => {
    const { showStops, vertical } = extras
    const fractions = state.values.map((_, index) =>
      state.getThumbPercent(index),
    )
    const first = fractions[0] ?? 0
    const last = fractions.at(-1) ?? 0
    const range = fractions.length > 1
    const parts: Part[] = [
      ...(range
        ? [
            {
              active: false,
              end: before(first),
              name: 'before',
              start: AT_END,
            } as const,
          ]
        : []),
      {
        active: true,
        end: before(last),
        name: 'active',
        start: range ? after(first) : AT_END,
      },
      { active: false, end: AT_END, name: 'after', start: after(last) },
    ]
    const steps = showStops ? stepsOf(state) : []
    const place = vertical ? placements.block : placements.inline

    return (
      <>
        {parts.map((part) => (
          <span
            key={part.name}
            {...stylex.props(
              styles.segment,
              vertical && styles.segmentVertical,
              part.active && styles.active,
              isDisabled &&
                (part.active ? styles.activeDisabled : styles.inactiveDisabled),
              place(insetOf(part.start), insetOf(part.end)),
            )}
          >
            {partContent(part, extras, isDisabled, steps)}
          </span>
        ))}
        {fractions.map((_, index) => (
          <SliderThumb
            aria-label={thumbLabels?.[index]}
            index={index}
            // oxlint-disable-next-line react/no-array-index-key -- a thumb's position is its identity
            key={index}
            {...mergeStatefulStyles(thumbStyles(vertical), {})}
          />
        ))}
      </>
    )
  }
}

export type { SliderProps, SliderSize }

export default Slider
