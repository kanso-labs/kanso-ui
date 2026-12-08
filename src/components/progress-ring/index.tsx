'use client'

import type {
  ComponentPropsWithoutRef,
  ReactElement,
  RefAttributes,
} from 'react'

import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef } from 'react'
import { useLocale } from 'react-aria-components'
import { announce } from 'react-aria/private/live-announcer/LiveAnnouncer'

import { CheckCircleGlyph, PauseGlyph } from '../../glyphs'
import { listSeparatorOf } from '../../i18n'
import { mergeStyles } from '../../styles/merge'
import { colors, motion, typography } from '../../tokens/design.tokens.stylex'
import StatusMark from '../status-mark'

// A large ring with what it measures written inside: a clock counting down a
// session, or an amount toward a goal for the day. Kanso has no page for it
// and Material Design's progress indicators stop at a ring with nothing
// inside, so the measurements are the ones Kanso's design canvas draws, and
// the type and colour roles are Kanso's. It is a part of its own rather
// than a ProgressIndicator: that one is for work the app is doing, a 24 to
// 40px spinner with nothing inside, and this one holds content, has states
// told by a glyph and a word, and is never a loading indicator.
//
// - `md` is the canvas's phone ring: 280px across with a 14px stroke and the
//   number at 64/72. `lg` is its wide-window ring: 340px with a 16px stroke
//   and the number at 76/84. The stroke sits inside the box and flush with
//   it, where the canvas insets it 5px: the box is the ring, so a call site
//   sizing or placing it places the ring itself.
// - The track is the whole circle in `container`; the arc runs over it from
//   twelve o'clock, clockwise, for the value's share of the scale.
// - Inside, centred and stacked 4px apart: the eyebrow in `t-label` and
//   `ink-muted`, the number in Roboto Mono at weight 400 with -1px tracking
//   and tabular figures in `ink`, and one line under it in `t-body-small` and
//   `ink-muted`.
//
// The number's type is Kanso's `t-figure-hero` for `md` and
// `t-figure-hero-large` for `lg`. Neither style sets tabular figures, so the
// number sets them itself, as Figure does.
//
// The three states are told by more than colour, as the canvas draws them:
//
// - `active`: the arc in `accent` with round caps, and the eyebrow opens on
//   the accent pill StatusMark draws for the thing happening now.
// - `paused`: the arc in `ink`, and the eyebrow opens on a pause glyph with
//   its word in `ink` at 600.
// - `done`: the whole circle in `ink`, whatever the value, and the eyebrow
//   opens on a check in a circle with its word in `ink` at 600.
//
// The drawing and everything inside are hidden from assistive technology,
// and the root says it all in the call site's words, joined by the locale's
// list joiner. As a `timer` it is `role="timer"` with `aria-live="off"`,
// since a timer is a live region by its role and would otherwise speak every
// second, named by the label, the eyebrow, the spoken value and the line
// under it. As an `amount` it is `role="progressbar"`, as Meter is, for the
// reason Meter gives: screen readers announce `meter` unevenly and every one
// announces a progress bar with its value, and it is the one React Native
// has. Its name is the label and its value text the eyebrow, the spoken
// value and the line under it.
//
// The ring never speaks a tick. When its `status` changes after the first
// render it says so once, politely, through React Aria's live announcer: its
// label and the eyebrow's words, "Practice session, Paused". Nothing is
// said as it mounts, and nothing when only the value moves.
//
// The arc moves to a new value, and changes colour with the state, over the
// short motion duration on the standard easing; under reduced motion both
// are immediate. Right to left, nothing is mirrored: a clock runs clockwise
// everywhere, and a ring filling toward a goal is read as a clock face; the
// words inside follow the locale's direction. Under forced colours the strokes
// keep their own system colours with the adjustment off, so the arc and the
// track stay apart: the arc in `Highlight` while active and `CanvasText`
// otherwise, the track in `GrayText`.
//
// Enlarged text enlarges the ring with it. Its diameter is written in `em` of
// the number's size, 280/64 and 340/76, so a text zoom that doubles the
// number doubles the ring around it and nothing inside clips. It never grows
// past its container's width. The number's size is capped, in container
// query units, at what fits the ring's width for its count of characters,
// and its line height with it, so a longer number, or one in a ring held to
// its container, is set smaller rather than running into the stroke.

const FORCED_COLORS = '@media (forced-colors: active)'
const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

// Each size's diameter and stroke, from the canvas. The circle is drawn in
// a `viewBox` of the diameter, so the stroke scales with the ring.
const GEOMETRY = {
  lg: { diameter: 340, stroke: 16 },
  md: { diameter: 280, stroke: 14 },
} as const

const styles = stylex.create({
  arc: {
    fill: 'none',
    stroke: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    transitionDuration: {
      default: motion.durationShort3,
      [REDUCED_MOTION]: '0s',
    },
    transitionProperty: 'stroke-dasharray, stroke',
    transitionTimingFunction: motion.easingStandard,
  },
  arcInk: {
    stroke: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
  },
  // What every span and circle inside sets, since the library ships no
  // reset.
  boxed: {
    boxSizing: 'border-box',
  },
  caption: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.tBodySmallWeight,
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
  },
  // What is written inside, centred over the ring and kept clear of the
  // stroke.
  content: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    inset: 0,
    justifyContent: 'center',
    paddingInline: '12%',
    position: 'absolute',
    textAlign: 'center',
  },
  drawing: {
    blockSize: '100%',
    boxSizing: 'border-box',
    display: 'block',
    forcedColorAdjust: 'none',
    inlineSize: '100%',
    insetBlockStart: 0,
    insetInlineStart: 0,
    position: 'absolute',
    transform: 'rotate(-90deg)',
  },
  eyebrow: {
    alignItems: 'center',
    boxSizing: 'border-box',
    color: colors.inkMuted,
    display: 'inline-flex',
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.tLabelWeight,
    gap: '4px',
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
  },
  glyph: {
    blockSize: '18px',
    boxSizing: 'border-box',
    color: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
    flexShrink: 0,
    inlineSize: '18px',
  },
  // The line height is the style's, held to the same share of the number's
  // own size, so a number capped below its style keeps the stack tight.
  number: {
    boxSizing: 'border-box',
    color: colors.ink,
    fontVariantNumeric: 'tabular-nums',
    letterSpacing: typography.tFigureHeroTracking,
    lineHeight: `min(${typography.tFigureHeroLineHeight}, ${String(72 / 64)}em)`,
    whiteSpace: 'nowrap',
  },
  numberLg: {
    letterSpacing: typography.tFigureHeroLargeTracking,
    lineHeight: `min(${typography.tFigureHeroLargeLineHeight}, ${String(84 / 76)}em)`,
  },
  root: {
    aspectRatio: '1',
    boxSizing: 'border-box',
    containerType: 'inline-size',
    // The number's face and size are set on the ring, by its size below, so
    // its diameter can be written in `em` of them.
    maxInlineSize: '100%',
    position: 'relative',
  },
  rootLg: {
    fontFamily: typography.tFigureHeroLargeFont,
    fontSize: typography.tFigureHeroLargeSize,
    fontWeight: typography.tFigureHeroLargeWeight,
    inlineSize: `${String(340 / 76)}em`,
  },
  rootMd: {
    fontFamily: typography.tFigureHeroFont,
    fontSize: typography.tFigureHeroSize,
    fontWeight: typography.tFigureHeroWeight,
    inlineSize: `${String(280 / 64)}em`,
  },
  track: {
    fill: 'none',
    stroke: { default: colors.container, [FORCED_COLORS]: 'GrayText' },
  },
  word: {
    boxSizing: 'border-box',
    color: colors.ink,
    fontWeight: 600,
  },
})

// The number's size: the style's, capped so the number fits the share of the
// ring's width it may take, FIT of it, which leaves the corners of the
// figures clear of the stroke. Roboto Mono gives every character an advance
// of 0.6em, so the number is that times its characters wide, and the cap is
// written from the count: up to six characters, "28:00" or "10,000", keep
// their style's size at rest in either size; "1:28:00" is set smaller; and
// at 200% text in a ring held to its container each is set to what the ring
// can hold. The advance is Roboto Mono's alone: digits it lacks, such as
// Arabic-Indic ones, fall back to another face whose widths the cap does
// not know, which a five-character number still fits.
const FIT = 0.83
const ADVANCE = 0.6

const dynamic = stylex.create({
  number: (characters: number) => ({
    fontSize: `min(1em, calc(100cqi * ${String(FIT / (Math.max(1, characters) * ADVANCE))}))`,
  }),
})

type ProgressRingKind = 'amount' | 'timer'

type ProgressRingProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'aria-label' | 'aria-labelledby' | 'children' | 'role'
> & {
  /** The one line under the number, such as "Ends 3:00 pm". */
  caption?: string
  /**
   * What the ring says to assistive technology. `amount`, the default, is a
   * value toward a goal, read as a progress bar with its value; `timer` is a
   * clock, read as a timer that does not speak as it counts. The drawing is
   * the same.
   * @default 'amount'
   */
  kind?: ProgressRingKind
  /** The ring's name, such as "Practice session". */
  label: string
  /**
   * The end of the scale.
   * @default 100
   */
  maxValue?: number
  /**
   * The start of the scale.
   * @default 0
   */
  minValue?: number
  /**
   * `md` is a 280px ring for a phone, `lg` a 340px one for a wide window.
   * Both grow with enlarged text, up to their container's width.
   * @default 'md'
   */
  size?: ProgressRingSize
  /**
   * How it stands: `active`, the arc in the accent; `paused`, the arc in
   * ink with a pause glyph; `done`, the whole ring in ink with a check. A
   * change after the first render is announced once, with `statusLabel`.
   * @default 'active'
   */
  status?: ProgressRingStatus
  /**
   * The words above the number, such as "Running", "Paused" or "Done". The
   * glyph beside them is hidden, so with `paused` and `done` they should say
   * the state.
   */
  statusLabel?: string
  /**
   * How far the arc runs, between `minValue` and `maxValue`.
   * @default 0
   */
  value?: number
  /** The number drawn inside, such as "28:00". */
  valueLabel: string
  /**
   * What a screen reader hears for the number, where the drawn one reads
   * badly: "28 minutes left" for "28:00". Defaults to `valueLabel`.
   */
  valueText?: string
}

type ProgressRingSize = 'lg' | 'md'

type ProgressRingStatus = 'active' | 'done' | 'paused'

/**
 * A large ring with its value written inside: a clock counting down, or an
 * amount toward a goal. The arc is in the accent while active, in ink with a
 * pause glyph while paused, and a whole ring in ink with a check when done.
 *
 * ```tsx
 * <ProgressRing
 *   caption="Ends 3:00 pm"
 *   kind="timer"
 *   label="Practice session"
 *   maxValue={50}
 *   statusLabel="Running"
 *   value={22}
 *   valueLabel="28:00"
 *   valueText="28 minutes left"
 * />
 * ```
 */
function ProgressRing({
  caption,
  kind = 'amount',
  label,
  maxValue = 100,
  minValue = 0,
  size = 'md',
  status = 'active',
  statusLabel,
  value = 0,
  valueLabel,
  valueText,
  ...props
}: ProgressRingProps & RefAttributes<HTMLDivElement>): ReactElement {
  const { locale } = useLocale()
  const separator = listSeparatorOf(locale)
  const spoken = valueText ?? valueLabel

  // Says a change of state once, and nothing as the ring mounts.
  const said = useRef(status)
  useEffect(() => {
    if (said.current === status) {
      return
    }
    said.current = status
    announce([label, statusLabel].filter(Boolean).join(separator), 'polite')
  }, [label, separator, status, statusLabel])

  const span = maxValue - minValue
  const share =
    status === 'done'
      ? 1
      : span > 0
        ? Math.min(1, Math.max(0, (value - minValue) / span))
        : 0
  const { diameter, stroke } = GEOMETRY[size]
  const centre = diameter / 2
  const radius = (diameter - stroke) / 2

  const words = (parts: (string | undefined)[]) =>
    parts.filter((part) => part !== undefined && part !== '').join(separator)

  const semantics =
    kind === 'timer'
      ? {
          'aria-label': words([label, statusLabel, spoken, caption]),
          'aria-live': 'off' as const,
          role: 'timer',
        }
      : {
          'aria-label': label,
          'aria-valuemax': maxValue,
          'aria-valuemin': minValue,
          'aria-valuenow': Math.min(maxValue, Math.max(minValue, value)),
          'aria-valuetext': words([statusLabel, spoken, caption]),
          role: 'progressbar',
        }

  const opening =
    status === 'active' ? (
      <StatusMark shape="pill" state="now" />
    ) : status === 'paused' ? (
      <PauseGlyph {...stylex.props(styles.glyph)} />
    ) : (
      <CheckCircleGlyph {...stylex.props(styles.glyph)} />
    )

  return (
    <div
      data-status={status}
      {...props}
      {...semantics}
      {...mergeStyles(
        stylex.props(
          styles.root,
          size === 'lg' ? styles.rootLg : styles.rootMd,
        ),
        props,
      )}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${String(diameter)} ${String(diameter)}`}
        {...stylex.props(styles.drawing)}
      >
        <circle
          cx={centre}
          cy={centre}
          data-track=""
          r={radius}
          strokeWidth={stroke}
          {...stylex.props(styles.boxed, styles.track)}
        />
        {share > 0 ? (
          <circle
            cx={centre}
            cy={centre}
            data-arc=""
            pathLength={100}
            r={radius}
            strokeDasharray={`${String(share * 100)} 100`}
            strokeLinecap={status === 'done' ? 'butt' : 'round'}
            strokeWidth={stroke}
            {...stylex.props(
              styles.boxed,
              styles.arc,
              status !== 'active' && styles.arcInk,
            )}
          />
        ) : null}
      </svg>
      <div aria-hidden="true" {...stylex.props(styles.content)}>
        {statusLabel === undefined ? null : (
          <span {...stylex.props(styles.eyebrow)}>
            {opening}
            <span
              {...stylex.props(
                styles.boxed,
                status !== 'active' && styles.word,
              )}
            >
              {statusLabel}
            </span>
          </span>
        )}
        <span
          data-number=""
          {...stylex.props(
            styles.number,
            size === 'lg' && styles.numberLg,
            dynamic.number(valueLabel.length),
          )}
        >
          {valueLabel}
        </span>
        {caption === undefined ? null : (
          <span {...stylex.props(styles.caption)}>{caption}</span>
        )}
      </div>
    </div>
  )
}

export type {
  ProgressRingKind,
  ProgressRingProps,
  ProgressRingSize,
  ProgressRingStatus,
}

export default ProgressRing
