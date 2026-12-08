'use client'

import type {
  HTMLAttributes,
  LiHTMLAttributes,
  ReactElement,
  ReactNode,
  RefAttributes,
} from 'react'
import type { FocusableElement } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useMemo,
} from 'react'
import {
  Button as RACButton,
  Disclosure as RACDisclosure,
  DisclosurePanel as RACDisclosurePanel,
  useLocale,
  VisuallyHidden,
} from 'react-aria-components'

import type { StatusMarkShape, StatusMarkState } from '../status-mark'

import { ChevronEndGlyph, ClockGlyph } from '../../glyphs'
import { useRipple } from '../../hooks/useRipple'
import { useMessages } from '../../i18n'
import { RowContent } from '../../row'
import { rowStyles } from '../../row/styles'
import { focus } from '../../styles/focus'
import { mergeStyles } from '../../styles/merge'
import { pseudoLayers } from '../../styles/state-layer'
import {
  colors,
  motion,
  radii,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'
import StatusMark from '../status-mark'

// The day in time order, as Kanso's Timeline pattern draws it: rows with a
// time, a status mark and a title, a mark for now between them, and the part
// before now folded away. Material Design has no timeline, so the rows are
// Kanso's ListItem row, from `src/row` — its 60px floor, 16px in, 12px
// between the slots, its title and its meta line — with a leading slot of the
// timeline's own, and the fold is Disclosure's behaviour on the same row.
//
// The leading slot is two columns, the same on every row, so the times, the
// marks and the titles line up down the whole timeline: the time in
// `t-figure-small`, Kanso's mono at 13/18 with tabular digits, in `ink-muted`
// at the end of a 72px column, so the minutes align; then a 16px column with
// the StatusMark in its middle. 72px holds "12:45 PM" and every shorter time
// a locale writes; a longer one wraps inside the column rather than pushing
// the marks out of line.
//
// The mark for now is a row on the same columns, 32px tall: in the time
// column, the time in a 24px pill of `accent` with `on-accent` text, mono at
// 12/16 and 600; across the rest, a 10px `accent` dot centred on the mark
// column and a 2px `accent` line from it to the end. Kanso's pattern draws
// the accent in one place a screen, and on a timeline that place is now. A
// screen reader meets it as a list item in its place among the rows, reading
// `nowLabel`, "Now, 2:15 pm", while the drawn time is hidden from it so it is
// not read twice. It is not a control and takes no focus, so Tab passes it.
//
// The rows that come before now and are done fold behind a disclosure at the
// top, a row on the same columns with a clock in the mark column, "Earlier"
// as its title, how many rows it holds as its meta line, "5 done", and a
// chevron at the end. It is React Aria's Disclosure, drawn here rather than
// through the library's own `Disclosure`, since that one's header is a
// heading, which a fold inside a timeline is not, and its panel insets what
// it holds, which would pull the earlier rows off the columns. What it shares
// with that one is the behaviour: the panel opens to its own height through a
// grid row going from `0fr` to `1fr`, `hidden="until-found"` keeps it
// searchable while closed, and under `prefers-reduced-motion` the panel and
// the chevron snap. The trigger is Kanso's interactive row: its hover and
// focus layers, its inset ring and its ripple.
//
// A row before now that is late, under way or still to come stays in view,
// above the mark, since it still needs the reader; only what is done folds
// away. The timeline reads each row's `time` and `state` for that, so its
// rows are its direct children, in time order, and it does not sort them.
//
// The timeline owns no clock. `now` is the product's, which keeps a test and
// a server render the same as the browser's, and every time is written with
// `Intl.DateTimeFormat` in the I18nProvider's locale. A server and a browser
// in different time zones write different times for the same instant, so a
// server-rendered timeline names its zone in `formatOptions`.
//
// Under forced colours the now mark's pill, dot and line are backgrounds,
// which the mode would repaint as the canvas, so they keep their shapes in
// `Highlight`, with `HighlightText` in the pill and the adjustment off. The
// marks are StatusMark's, which keeps its own there, and the trigger's ring
// names `Highlight` as every Kanso ring does.

const FORCED_COLORS = '@media (forced-colors: active)'

// How a time is written when the call site says nothing else: the hour and
// two-digit minutes, in the locale's own clock.
const DEFAULT_FORMAT: Intl.DateTimeFormatOptions = {
  hour: 'numeric',
  minute: '2-digit',
}

const styles = stylex.create({
  // Points at what the fold opens, and turns a quarter to point down once it
  // is open, mirrored under a right-to-left writing mode — Disclosure's.
  chevron: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    blockSize: '24px',
    color: colors.inkMuted,
    flexShrink: 0,
    inlineSize: '24px',
    transform: { ':dir(rtl)': 'rotate(0deg) scaleX(-1)', default: 'none' },
    transitionDuration: motion.durationShort3,
    transitionProperty: 'transform',
    transitionTimingFunction: motion.easingStandard,
  },
  chevronExpanded: {
    transform: {
      ':dir(rtl)': 'rotate(-90deg) scaleX(-1)',
      default: 'rotate(90deg)',
    },
  },
  // The clock in the fold's mark column, the size of a large mark.
  clock: {
    blockSize: '16px',
    color: colors.inkMuted,
    flexShrink: 0,
    inlineSize: '16px',
  },
  // The now mark's dot, centred on the mark column.
  dot: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    blockSize: '10px',
    borderRadius: '50%',
    boxSizing: 'border-box',
    flexShrink: 0,
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
    inlineSize: '10px',
    marginInline: '3px',
  },
  // The fold, a column holding its trigger and its panel.
  earlier: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
  },
  // The two leading columns: the time, then the mark.
  lead: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.kansoMd,
  },
  // The now mark's line, from the dot to the end of the row.
  line: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    blockSize: '2px',
    borderRadius: '1px',
    boxSizing: 'border-box',
    flexGrow: 1,
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
    marginInlineStart: '-3px',
  },
  // A list of rows, with nothing of a list's own drawn.
  list: {
    boxSizing: 'border-box',
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  // The mark column, 16px, its mark in the middle.
  markColumn: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    inlineSize: '16px',
    justifyContent: 'center',
  },
  // The first row of a run draws no hairline above it: the top of the
  // timeline, of the fold, and the row after the now mark, which the mark
  // already sets apart.
  noHairline: {
    borderBlockStartWidth: 0,
  },
  // The now mark: a row on the same columns, 32px tall, with nothing
  // between it and the rows either side.
  now: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.kansoMd,
    minBlockSize: '32px',
    paddingInline: spacing.kansoLg,
  },
  // The mark column and the line after it, as one run.
  nowTrack: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexGrow: 1,
    minInlineSize: 0,
  },
  // What React Aria hides while the fold is closed. Clipped 4px past its
  // edge, so a focusable first row keeps its whole ring — Disclosure's.
  panel: {
    boxSizing: 'border-box',
    minBlockSize: 0,
    overflow: 'clip',
    overflowClipMargin: '4px',
  },
  // The time in the pill: Kanso's mono at 12/16 and 600, `on-accent` on
  // `accent`, 24px tall with 8px either side.
  pill: {
    alignItems: 'center',
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    blockSize: '24px',
    borderRadius: radii.kansoPill,
    boxSizing: 'border-box',
    color: { default: colors.onAccent, [FORCED_COLORS]: 'HighlightText' },
    display: 'inline-flex',
    fontFamily: typography.fontFamilyMono,
    fontSize: typography.tCaptionSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.weightSemibold,
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
    lineHeight: typography.tCaptionLineHeight,
    paddingInline: spacing.kansoSm,
    whiteSpace: 'nowrap',
  },
  root: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
  },
  // The time column, 72px, its time at the end so the minutes align.
  timeColumn: {
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    inlineSize: '72px',
    justifyContent: 'flex-end',
  },
  // The time as a row draws it, `t-figure-small` in `ink-muted`.
  timeText: {
    color: { default: colors.inkMuted, [FORCED_COLORS]: 'CanvasText' },
    fontFamily: typography.tFigureSmallFont,
    fontSize: typography.tFigureSmallSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.tFigureSmallWeight,
    letterSpacing: typography.tFigureSmallTracking,
    lineHeight: typography.tFigureSmallLineHeight,
    overflowWrap: 'anywhere',
    textAlign: 'end',
  },
  // The grid whose one row goes from nothing to the panel's own height.
  track: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    display: 'grid',
    gridTemplateRows: '0fr',
    transitionDuration: motion.durationMedium2,
    transitionProperty: 'grid-template-rows',
    transitionTimingFunction: motion.easingEmphasized,
  },
  trackExpanded: {
    gridTemplateRows: '1fr',
  },
  // The fold's trigger: a button that is a whole row, so it reads from the
  // start rather than centring its label.
  trigger: {
    inlineSize: '100%',
    textAlign: 'start',
  },
})

/** Writes a time on the timeline, in its locale and its format. */
type TimeWriter = (time: Date) => string

// From the timeline to its rows: how a time is written.
const TimeWriterContext = createContext<null | TimeWriter>(null)

// From the timeline to each row: whether it opens a run of rows, and so draws
// no hairline above it.
const FirstInRunContext = createContext(false)

type TimelineItemProps = {
  /**
   * One control at the end of the row, such as an IconButton for what the
   * row is about. The row itself is not a control.
   */
  action?: ReactNode
  /** The row's title — what is happening at that time. */
  children?: ReactNode
  /**
   * What kind of thing the row is, mapped by the product to one of
   * StatusMark's four shapes and kept to that mapping everywhere.
   * @default 'circle'
   */
  shape?: StatusMarkShape
  /**
   * The state the mark's fill shows: `done`, `next`, `late` or `now`, for
   * the one thing under way. A row before the timeline's `now` folds into
   * its earlier part only when it is `done`. The mark is hidden from
   * assistive technology, so say the state in `supporting` too.
   * @default 'next'
   */
  state?: StatusMarkState
  /**
   * The line under the title, Kanso's meta line: what kind of thing the row
   * is and its state in words, "First item · done".
   */
  supporting?: ReactNode
  /**
   * When the row is. The timeline places it against `now` by this and
   * writes it in its `formatOptions`, in the I18nProvider's locale.
   */
  time: Date
  /**
   * The product's own words in the time column in place of the time
   * written, such as "Tonight". The row is still placed by `time`.
   */
  timeLabel?: ReactNode
} & Omit<LiHTMLAttributes<HTMLLIElement>, 'children'>

type TimelineProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** `Timeline.Item`s, as its direct children, in time order. */
  children?: ReactNode
  /**
   * Whether the earlier part is open when it keeps its own state.
   * @default false
   */
  defaultEarlierExpanded?: boolean
  /**
   * The line beside the earlier part's title, from how many rows it holds.
   * Left unset, the library's own words, "5 done", in the I18nProvider's
   * locale.
   */
  earlierCount?: (count: number) => ReactNode
  /**
   * The earlier part's title. Left unset, the library's own word,
   * "Earlier", in the I18nProvider's locale.
   */
  earlierLabel?: ReactNode
  /**
   * How every time on the timeline is written, with `Intl.DateTimeFormat` in
   * the I18nProvider's locale: the hour and two-digit minutes unless told
   * otherwise. Name the `timeZone` here for a server render, so the server
   * and the browser write the same time.
   */
  formatOptions?: Intl.DateTimeFormatOptions
  /** Whether the earlier part is open, controlled. */
  isEarlierExpanded?: boolean
  /**
   * The moment the now mark stands for, which places it among the rows and
   * decides which fold away. The timeline keeps no clock of its own: move
   * it as time passes.
   */
  now: Date
  /**
   * What a screen reader hears at the now mark, in the product's words.
   * Left unset, the library's own, "Now, 2:15 pm", with the time written as
   * the timeline writes every other. The mark draws the time alone.
   */
  nowLabel?: string
  /** Called with whether the earlier part is open, as it opens or closes. */
  onEarlierExpandedChange?: (isExpanded: boolean) => void
}

// The fold's chevron, turned or not.
function chevronFor(isExpanded: boolean) {
  return (
    <ChevronEndGlyph
      {...stylex.props(styles.chevron, isExpanded && styles.chevronExpanded)}
    />
  )
}

// The fold over the rows before now that are done: React Aria's Disclosure,
// its trigger Kanso's interactive row on the timeline's columns — see the
// comment at the top.
function EarlierPart({
  children,
  defaultExpanded,
  isExpanded,
  label,
  onExpandedChange,
  supporting,
}: {
  children: ReactNode
  defaultExpanded: boolean | undefined
  isExpanded: boolean | undefined
  label: ReactNode
  onExpandedChange: ((isExpanded: boolean) => void) | undefined
  supporting: ReactNode
}) {
  // Kanso's pressed layer, the ripple a row draws. The trigger hears its own
  // click, so the press ends there as Disclosure's header's does.
  const ripple = useRipple<FocusableElement>(true, {}, false, false, 'kanso')

  return (
    <RACDisclosure
      {...stylex.props(styles.earlier)}
      defaultExpanded={defaultExpanded}
      isExpanded={isExpanded}
      onExpandedChange={onExpandedChange}
    >
      {({ isExpanded: open }) => (
        <>
          <RACButton
            {...stylex.props(
              rowStyles.base,
              rowStyles.kanso,
              rowStyles.kansoInteractive,
              focus.kansoRingInset,
              pseudoLayers.hoverAndFocus,
              styles.trigger,
            )}
            slot="trigger"
            {...ripple.handlers}
          >
            <RowContent
              leading={foldLead()}
              supporting={supporting}
              trailing={chevronFor(open)}
              variant="kanso"
            >
              {label}
            </RowContent>
            {ripple.surface}
          </RACButton>
          <div {...stylex.props(styles.track, open && styles.trackExpanded)}>
            <RACDisclosurePanel {...stylex.props(styles.panel)}>
              <ul {...stylex.props(styles.list)}>{children}</ul>
            </RACDisclosurePanel>
          </div>
        </>
      )}
    </RACDisclosure>
  )
}

// The fold's: no time, and a clock in the mark column.
function foldLead() {
  return leadOf(null, <ClockGlyph {...stylex.props(styles.clock)} />)
}

// The two leading columns, the time and the mark, which every row and the
// fold draw so they line up. Built by calls rather than written inline at the
// prop, which is what react-perf's jsx-no-jsx-as-prop is after; the React
// Compiler memoises each on its inputs.
function leadOf(time: ReactNode, mark: ReactNode) {
  return (
    <span {...stylex.props(styles.lead)}>
      <span {...stylex.props(styles.timeColumn)}>{time}</span>
      <span {...stylex.props(styles.markColumn)}>{mark}</span>
    </span>
  )
}

// A row's: its time, written, and its StatusMark.
function rowLead(
  shape: StatusMarkShape,
  state: StatusMarkState,
  time: Date,
  label: ReactNode,
) {
  return leadOf(
    <time dateTime={time.toISOString()} {...stylex.props(styles.timeText)}>
      {label}
    </time>,
    <StatusMark shape={shape} state={state} />,
  )
}

// A run of rows, its first marked as opening it, so it draws no hairline.
function runOf(items: ReactElement<TimelineItemProps>[]) {
  return items.map((item, index) => (
    <FirstInRunContext.Provider key={item.key} value={index === 0}>
      {item}
    </FirstInRunContext.Provider>
  ))
}

/**
 * The day in time order: rows with a time, a status mark and a title, a mark
 * for now between them, and the done rows before now folded behind a
 * disclosure that says how many it holds. Pass `now`, and `Timeline.Item`s
 * in time order as its direct children; the timeline places the mark and
 * folds the earlier part itself, and writes every time in the
 * I18nProvider's locale.
 *
 * ```tsx
 * <Timeline now={now}>
 *   <Timeline.Item state="done" supporting="First item · done" time={eight}>
 *     Headline
 *   </Timeline.Item>
 *   <Timeline.Item shape="square" supporting="Second item · next" time={three}>
 *     Headline
 *   </Timeline.Item>
 * </Timeline>
 * ```
 *
 * Put it under a heading that names it. The call site's `className` and
 * `style` land on the timeline as a whole, the element a layout positions.
 */
function Timeline({
  children,
  defaultEarlierExpanded,
  earlierCount,
  earlierLabel,
  formatOptions = DEFAULT_FORMAT,
  isEarlierExpanded,
  now,
  nowLabel,
  onEarlierExpandedChange,
  ...props
}: RefAttributes<HTMLDivElement> & TimelineProps) {
  const { locale } = useLocale()
  const messages = useMessages()
  const write = useMemo<TimeWriter>(() => {
    const formatter = new Intl.DateTimeFormat(locale, formatOptions)
    return (time) => formatter.format(time)
  }, [formatOptions, locale])

  // Where each row goes — see the comment at the top.
  const items = Children.toArray(children).filter(
    (child): child is ReactElement<TimelineItemProps> => isValidElement(child),
  )
  const before = (item: ReactElement<TimelineItemProps>) =>
    item.props.time.getTime() < now.getTime()
  const earlier = items.filter(
    (item) => before(item) && item.props.state === 'done',
  )
  const inView = items.filter((item) => !earlier.includes(item))
  const firstAfter = inView.findIndex((item) => !before(item))
  const markAt = firstAfter === -1 ? inView.length : firstAfter

  const nowTime = write(now)

  return (
    <TimeWriterContext.Provider value={write}>
      <div {...props} {...mergeStyles(stylex.props(styles.root), props)}>
        {earlier.length === 0 ? null : (
          <EarlierPart
            defaultExpanded={defaultEarlierExpanded}
            isExpanded={isEarlierExpanded}
            label={earlierLabel ?? messages.earlier}
            onExpandedChange={onEarlierExpandedChange}
            supporting={
              earlierCount === undefined
                ? messages.doneCount(earlier.length)
                : earlierCount(earlier.length)
            }
          >
            {runOf(earlier)}
          </EarlierPart>
        )}
        <ul {...stylex.props(styles.list)}>
          {runOf(inView.slice(0, markAt))}
          <li {...stylex.props(styles.now)}>
            <VisuallyHidden elementType="span">
              {nowLabel ?? messages.now(nowTime)}
            </VisuallyHidden>
            <span aria-hidden="true" {...stylex.props(styles.timeColumn)}>
              <span {...stylex.props(styles.pill)}>{nowTime}</span>
            </span>
            <span aria-hidden="true" {...stylex.props(styles.nowTrack)}>
              <span {...stylex.props(styles.dot)} />
              <span {...stylex.props(styles.line)} />
            </span>
          </li>
          {runOf(inView.slice(markAt))}
        </ul>
      </div>
    </TimeWriterContext.Provider>
  )
}

/**
 * One row of a timeline: its time, a StatusMark, a title with a line under
 * it, and one control at the end. Its timeline places it by `time` and
 * folds it away with the earlier part when it is before now and done.
 */
function TimelineItem({
  action,
  children,
  shape = 'circle',
  state = 'next',
  supporting,
  time,
  timeLabel,
  ...props
}: RefAttributes<HTMLLIElement> & TimelineItemProps) {
  const write = useContext(TimeWriterContext)
  const firstInRun = useContext(FirstInRunContext)

  return (
    <li
      {...props}
      {...mergeStyles(
        stylex.props(
          rowStyles.base,
          rowStyles.kanso,
          rowStyles.kansoHairline,
          firstInRun && styles.noHairline,
        ),
        props,
      )}
    >
      <RowContent
        leading={rowLead(
          shape,
          state,
          time,
          timeLabel ?? write?.(time) ?? time.toISOString(),
        )}
        supporting={supporting}
        trailing={action}
        variant="kanso"
      >
        {children}
      </RowContent>
    </li>
  )
}

Timeline.Item = TimelineItem

export type { TimelineItemProps, TimelineProps }

export { TimelineItem }

export default Timeline
