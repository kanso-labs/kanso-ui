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
  cloneElement,
  createContext,
  Fragment,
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

import { warnOnce } from '../../deprecation'
import { ChevronEndGlyph, ClockGlyph } from '../../glyphs'
import { settleDisclosurePanel } from '../../hooks/settleDisclosurePanel'
import { useRipple } from '../../hooks/useRipple'
import { listSeparatorOf, useMessages } from '../../i18n'
import { RowContent, type RowSlotStyles } from '../../row'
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
// The column grows with the time's text. It is set in `em` of the time's own
// size, 72/13 of it, so it is 72px at `t-figure-small`'s 13px and twice that
// when a theme or a large-text setting doubles the role. It is never narrower
// than 72px: a smaller time would leave 72/13em a 64th of a pixel short of 72px
// once the browser lays it out, enough to shift every mark and title off the
// pixels they were drawn on.
//
// Once that column would be wider than a quarter of the timeline, the whole
// timeline stacks, every row the same way, so the title keeps room for its
// words: the time column goes, the leading slot keeps only the mark column, and
// the time moves above its title as the row's first line, start-aligned, still
// `t-figure-small` in `ink-muted`. The row becomes a grid for it: the mark
// column beside both lines, the action beside both too, and the time and the
// title in the content column, the leading slot, the leading columns and the
// time column stepping aside with `display: contents` so the one time element
// is placed there rather than drawn twice. The now mark keeps its dot in the
// mark column and its line across the rest, with the pill at the start of the
// content column, on the line, sized to its words. The fold's trigger keeps its
// row, its title still lined up with the rows' titles. The reading order, the
// time, the title, then the supporting line, and every name stay as they were.
//
// The decision is CSS, so it holds from the first frame and after a server
// render. The timeline's contents are an inline-size container at the time's
// own font size, and a container query in that `em` stacks them below four
// columns: 288px at the default size, so a timeline narrower than that stacks
// even there, and four times 72/13em otherwise, so a theme or a browser's text
// size moves the threshold with the column. Nothing the timeline draws
// inherits that font size, since every text sets its own.
//
// A container takes no width from what it holds, so the timeline takes its
// width from its container, as a block does. Where its width comes from its
// content instead — a flex row, a centred column, an inline-block, a float,
// an `auto` grid track — it is five time columns wide, 360px at the default
// size, and no wider than its container: the container is the one item of a
// grid track from the stacked layout's narrowest to `1fr`, whose widest is
// the container's intrinsic five columns. So a parent narrower than five
// columns gets a timeline as wide as itself, stacked below four. A
// `max-content` track is the one exception: it asks not to be constrained,
// so it gets the five columns whatever its parent's width.
//
// The narrowest is one time column for the title, plus what the stacked
// layout draws around it: the row's inline padding either side, the mark
// column, and the gap on each side of the title's column. That is 144px at
// the default size and 216px at twice it, which is what a `min-content`
// track gets, stacked, with a title one time column wide. A parent narrower
// than that is overflowed rather than handed a title with no room.
//
// In either layout a time breaks only between its words, "11:20" over "AM",
// never inside the number. The pinned Node and the tests' Chromium join the
// two with a plain space, where the line breaks; some engines join them
// with a no-break space, U+202F or U+00A0, where it cannot — older Node and
// browsers, and Android 14's ICU among them. So where a time the timeline
// writes holds one of those beside its day period, the timeline writes a
// plain space there instead: the time then breaks between its words in every
// engine, and the space collapses at the end of the line whatever the
// alignment. A product's own `timeLabel` is drawn as given.
// `overflow-wrap: anywhere` stays as the last resort, for one word wider than
// its column, such as a long day period.
//
// The mark for now is a row on the same columns, 32px tall: in the time column,
// the time in a 24px pill of `accent` with `on-accent` text, mono at 12/16 and
// 600; across the rest, a 10px `accent` dot centred on the mark column and a
// 2px `accent` line from it to the end. The pill's inline padding is 6px rather
// than the 8px a Kanso pill takes, which is what holds "12:45 PM" on one line
// inside the 72px column. Its widest is the column's, so it grows with it, and
// breaks where a row's time does. A longer time — a long locale's, a
// `dayPeriod` written out — wraps between its words inside the column
// instead, the pill growing from its 24px and the dot and the line staying
// centred on it, so it never reaches past the timeline's edge. Kanso's pattern
// draws the accent in one place a screen, and on a timeline that place is now.
// A screen reader meets it as a list item in its place among the rows, reading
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
// with that one is the behaviour: the panel opens to the height React Aria
// writes to `--disclosure-panel-height` and closes again, through a
// transition on the panel itself, which React Aria waits for before marking
// it `hidden="until-found"` — so the closing animates and a closed fold stays
// searchable — and under `prefers-reduced-motion` the panel and the chevron
// snap. `settleDisclosurePanel` settles it when that transition is cancelled
// and keeps focus out while it closes, as it does for Disclosure. The trigger is Kanso's interactive row: its hover and
// focus layers, its inset ring and its ripple. Its title and its count sit on
// two lines, so its name joins them with the locale's own pause, "Earlier,
// 5 done", rather than leaving a reader to run them together.
//
// That name comes from what the trigger holds, not from an `aria-label`, so
// it holds the drawn words — WCAG 2.5.3, Label in Name — and a page
// translator reaches all of it. The pause is the list comma `Intl.ListFormat`
// writes, drawn after the title but unseen. It is hidden inline, at no size,
// rather than through React Aria's VisuallyHidden: that one is positioned,
// which makes it a block, and Chromium puts a space either side of a block in
// a name, "Earlier , 2 done". A space the separator opens with is hidden
// with the mark, since drawn it would be a place to break the line: Arabic's
// " و" then wrapped a title ending near the column's edge onto a third,
// empty line. A space it ends with stays a plain text node after the mark, at
// the end of the line, where it draws nothing.
// Chromium still puts a space at the break between the two drawn lines, so a
// separator with no space of its own reads with one there: "これより前、
// 2件完了", "سابقًا و تم إنجاز اثنين".
//
// A 1px `divider` hairline runs between every two rows, the fold's trigger
// and the rows inside the open fold among them, and none touches the now
// mark: the row after it draws none, since the mark already sets it apart.
//
// A row before now that is late, under way, still to come, missed, skipped
// or cautioning stays in view, above the mark, since it still says something
// the reader needs; only what is done folds away. The timeline reads each
// row's `time` and `state` for that, so its rows are its direct children,
// and it does not sort them: the order is the caller's, and the mark goes
// before the first row, in that order, at or after now. Fragments among the
// children are flattened, so rows mapped inside one still count; anything
// else is skipped, with a warning in development, rather than taken apart.
//
// The timeline owns no clock. `now` is the product's, which keeps a test and
// a server render the same as the browser's, and every time is written with
// `Intl.DateTimeFormat` in the I18nProvider's locale. A server and a browser
// in different time zones write different times for the same instant, so a
// server-rendered timeline names its zone in `formatOptions`. Options there
// that pick no field — a `timeZone` alone, a `hourCycle` — keep the default
// hour and minute, the way `Intl.DateTimeFormat` fills in its own; any that
// picks one replaces them, as a blind merge could not: `timeStyle` beside
// `hour` throws.
//
// Under forced colours the now mark's pill, dot and line are backgrounds,
// which the mode would repaint as the canvas, so they keep their shapes in
// `Highlight`, with `HighlightText` in the pill and the adjustment off. The
// marks are StatusMark's, which keeps its own there, and the trigger's ring
// names `Highlight` as every Kanso ring does.

const FORCED_COLORS = '@media (forced-colors: active)'

// Stacked: the time column would be wider than a quarter of the timeline.
// The column is the larger of 72px and 72/13em of the time's size, so four of
// it is the larger of 288px and 288/13em, and the timeline is narrower than
// that when it is narrower than either. The `em` is the timeline's own,
// which is the time's size — see the comment at the top. 288/13 is
// 22.15384…, written a hair under so the two halves agree at 13px.
const STACKED = '@container (width < 288px) or (width < 22.1538em)'

// The mark column, 16px: a row's and the now mark's alike.
const MARK_COLUMN = '16px'

// The time column: 72px at the time's default 13px, growing in proportion to
// it, and never narrower than 72px — see the comment at the top. Its `em` is
// the time's size wherever it is read.
const TIME_COLUMN = 'max(72px, calc(72em / 13))'

// What the stacked layout draws around a row's title: the row's inline
// padding either side, the mark column, and the gap either side of the
// title's column, 72px at the default spacing. The timeline is never
// narrower than this plus one time column for the title.
const STACKED_CHROME = `calc(2 * ${spacing.kansoLg} + ${MARK_COLUMN} + 2 * ${spacing.kansoMd})`

// How a time is written when the call site says nothing else: the hour and
// two-digit minutes, in the locale's own clock.
const DEFAULT_FORMAT: Intl.DateTimeFormatOptions = {
  hour: 'numeric',
  minute: '2-digit',
}

// The options that pick what a time shows. Any of them in `formatOptions`
// replaces the default; the rest — a zone, a clock, a calendar, a numbering
// system — say how and keep it. The same split `Intl.DateTimeFormat` makes
// when it fills in its own defaults.
const FIELDS = [
  'dateStyle',
  'day',
  'dayPeriod',
  'fractionalSecondDigits',
  'hour',
  'minute',
  'month',
  'second',
  'timeStyle',
  'weekday',
  'year',
] as const

// The options a timeline formats with: the call site's own when they pick a
// field, otherwise the default's fields with the call site's way of writing
// them.
function formatOf(
  options: Intl.DateTimeFormatOptions | undefined,
): Intl.DateTimeFormatOptions {
  if (options === undefined) {
    return DEFAULT_FORMAT
  }
  return FIELDS.some((field) => options[field] !== undefined)
    ? options
    : { ...DEFAULT_FORMAT, ...options }
}

// The no-break spaces an engine may write beside a day period — see the
// comment at the top.
const NO_BREAK_SPACE = /[\u00a0\u202f]/gu

// A time written in parts, with a plain space wherever a no-break space
// stands beside its day period.
function joined(parts: Intl.DateTimeFormatPart[]) {
  return parts
    .map(({ type, value }, index) =>
      type === 'literal' &&
      (parts[index - 1]?.type === 'dayPeriod' ||
        parts[index + 1]?.type === 'dayPeriod')
        ? value.replace(NO_BREAK_SPACE, ' ')
        : value,
    )
    .join('')
}

const styles = stylex.create({
  // The timeline's contents: the size container the query that stacks it
  // reads, five time columns wide where its width comes from its content.
  body: {
    boxSizing: 'border-box',
    containerType: 'inline-size',
    containIntrinsicInlineSize: 'max(360px, calc(360em / 13))',
    display: 'flex',
    flexDirection: 'column',
    minInlineSize: 0,
  },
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
    gridColumn: { default: null, [STACKED]: '1' },
    gridRow: { default: null, [STACKED]: '1' },
    inlineSize: '10px',
    marginInline: '3px',
  },
  // The fold, a column holding its trigger and its panel.
  earlier: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
  },
  // A row's hairline, drawn above it even as the first row of its list —
  // the first row inside the fold and the first in view under it, each of
  // which has a row above it all the same.
  hairline: {
    borderBlockStartWidth: '1px',
  },
  // The two leading columns: the time, then the mark. Stacked, it steps
  // aside, so a row's grid places the time and the mark itself, and the
  // fold's mark is its slot's own.
  lead: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: { default: 'flex', [STACKED]: 'contents' },
    gap: spacing.kansoMd,
  },
  // A row's leading slot, which steps aside when stacked, for the same
  // reason.
  leadSlot: {
    display: { default: 'flex', [STACKED]: 'contents' },
  },
  // The now mark's line, from the dot to the end of the row.
  // Stacked, it runs from the dot across the content column too, under the
  // pill, starting where it did: 3px back into the 10px dot.
  line: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    blockSize: '2px',
    borderRadius: '1px',
    boxSizing: 'border-box',
    flexGrow: 1,
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
    gridColumn: { default: null, [STACKED]: '1 / -1' },
    gridRow: { default: null, [STACKED]: '1' },
    marginInlineStart: { default: '-3px', [STACKED]: '10px' },
  },
  // A list of rows, with nothing of a list's own drawn.
  list: {
    boxSizing: 'border-box',
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  // A row's column holding its title and supporting line, under the time
  // when stacked.
  mainSlot: {
    gridColumn: { default: null, [STACKED]: '2' },
    gridRow: { default: null, [STACKED]: '2' },
  },
  // The mark column, 16px, its mark in the middle — stacked, beside both
  // the time and the title.
  markColumn: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    gridColumn: { default: null, [STACKED]: '1' },
    gridRow: { default: null, [STACKED]: '1 / span 2' },
    inlineSize: MARK_COLUMN,
    justifyContent: 'center',
  },
  // No hairline: the top of the timeline, and the row after the now mark,
  // which the mark already sets apart.
  noHairline: {
    borderBlockStartWidth: 0,
  },
  // The now mark: a row on the same columns, 32px tall, with nothing
  // between it and the rows either side.
  // Stacked, a grid of the mark column and the content column, the dot in
  // the first, the pill at the start of the second, the line across both.
  now: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: { default: 'flex', [STACKED]: 'grid' },
    gap: spacing.kansoMd,
    gridTemplateColumns: {
      default: null,
      [STACKED]: `${MARK_COLUMN} minmax(0, 1fr)`,
    },
    minBlockSize: '32px',
    paddingBlock: spacing.kansoXs,
    paddingInline: spacing.kansoLg,
  },
  // The mark column and the line after it, as one run.
  nowTrack: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: { default: 'flex', [STACKED]: 'contents' },
    flexGrow: 1,
    minInlineSize: 0,
  },
  // What React Aria hides while the fold is closed. Its block size follows
  // the height React Aria writes, and the transition sits here, on React
  // Aria's panel, because that is the element whose animations it waits for
  // before hiding the panel — Disclosure's. Clipped 4px past its edge, so a
  // focusable first row keeps its whole ring — Disclosure's too.
  panel: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    blockSize: 'var(--disclosure-panel-height, auto)',
    boxSizing: 'border-box',
    overflow: 'clip',
    overflowClipMargin: '4px',
    transitionDuration: motion.durationMedium2,
    transitionProperty: 'block-size',
    transitionTimingFunction: motion.easingEmphasized,
  },
  // A closing fold takes no press while it is still laid out — Disclosure's.
  panelCollapsed: {
    pointerEvents: 'none',
  },
  // The list comma in the fold's name, which the trigger reads and never
  // draws: inline, so it joins the title with no space of its own, at no
  // size and no line height, so it takes no room across the line or down
  // it, and clipped away besides. Forced colours change none of the three.
  pause: {
    boxSizing: 'border-box',
    clipPath: 'inset(50%)',
    fontSize: 0,
    lineHeight: 0,
  },
  // The time in the pill: Kanso's mono at 12/16 and 600, `on-accent` on
  // `accent`, at least 24px tall with 6px either side, so "12:45 PM" fits
  // the column on one line. A longer time wraps inside the column rather
  // than leaving it, centred line under line. Stacked, it sits at the start
  // of the content column, on the line and over it, as wide as its words.
  pill: {
    alignItems: 'center',
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    borderRadius: radii.kansoPill,
    boxSizing: 'border-box',
    color: { default: colors.onAccent, [FORCED_COLORS]: 'HighlightText' },
    display: 'inline-flex',
    fontFamily: typography.fontFamilyMono,
    fontSize: typography.tCaptionSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.weightSemibold,
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
    gridColumn: { default: null, [STACKED]: '2' },
    gridRow: { default: null, [STACKED]: '1' },
    justifyContent: 'center',
    justifySelf: { default: null, [STACKED]: 'start' },
    lineHeight: typography.tCaptionLineHeight,
    maxInlineSize: '100%',
    minBlockSize: '24px',
    minInlineSize: 0,
    overflowWrap: 'anywhere',
    paddingBlock: '4px',
    paddingInline: '6px',
    position: { default: null, [STACKED]: 'relative' },
    textAlign: 'center',
    zIndex: { default: null, [STACKED]: '1' },
  },
  // The pill's words, one flex item free to narrow, so they wrap inside the
  // pill rather than holding it open.
  pillText: {
    boxSizing: 'border-box',
    minInlineSize: 0,
  },
  // The timeline: one grid track around its contents, at least the stacked
  // layout's chrome and a time column for the title, and at most its
  // container — see the comment at the top. It is at the time's own size,
  // which is what the query's `em` reads; nothing it draws inherits that
  // size, since every text sets its own.
  root: {
    boxSizing: 'border-box',
    display: 'grid',
    fontSize: typography.tFigureSmallSize,
    gridTemplateColumns: `minmax(calc(${STACKED_CHROME} + ${TIME_COLUMN}), 1fr)`,
    maxInlineSize: '100%',
  },
  // A row, which stacks onto a grid: the mark column beside the time above
  // the title, and the action, the three columns a row has side by side.
  row: {
    alignContent: { default: null, [STACKED]: 'center' },
    display: { default: 'flex', [STACKED]: 'grid' },
    gridTemplateColumns: {
      default: null,
      [STACKED]: 'auto minmax(0, 1fr) auto',
    },
    rowGap: { default: null, [STACKED]: spacing.kanso2xs },
  },
  // The time column, its time at the end so the minutes align: 72px at the
  // time's default 13px, growing in proportion to it, and never narrower
  // than 72px — see the comment at the top. Its font size is the time's,
  // which is what its `em` reads. Stacked, it steps aside.
  timeColumn: {
    boxSizing: 'border-box',
    display: { default: 'flex', [STACKED]: 'contents' },
    flexShrink: 0,
    fontSize: typography.tFigureSmallSize,
    inlineSize: TIME_COLUMN,
    justifyContent: 'flex-end',
  },
  // The time as a row draws it, `t-figure-small` in `ink-muted`.
  timeText: {
    color: { default: colors.inkMuted, [FORCED_COLORS]: 'CanvasText' },
    fontFamily: typography.tFigureSmallFont,
    fontSize: typography.tFigureSmallSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.tFigureSmallWeight,
    gridColumn: { default: null, [STACKED]: '2' },
    gridRow: { default: null, [STACKED]: '1' },
    letterSpacing: typography.tFigureSmallTracking,
    lineHeight: typography.tFigureSmallLineHeight,
    overflowWrap: 'anywhere',
    textAlign: { default: 'end', [STACKED]: 'start' },
  },
  // A row's action, beside both the time and the title when stacked.
  trailSlot: {
    gridColumn: { default: null, [STACKED]: '3' },
    gridRow: { default: null, [STACKED]: '1 / span 2' },
  },
  // The fold's trigger: a button that is a whole row, so it reads from the
  // start rather than centring its label.
  trigger: {
    inlineSize: '100%',
    textAlign: 'start',
  },
})

// Where a row's parts go once it stacks.
const ROW_SLOTS: RowSlotStyles = {
  leading: styles.leadSlot,
  main: styles.mainSlot,
  trailing: styles.trailSlot,
}

/** Writes a time on the timeline, in its locale and its format. */
type TimeWriter = (time: Date) => string

// From the timeline to its rows: how a time is written.
const TimeWriterContext = createContext<null | TimeWriter>(null)

// From the timeline to each row: whether it draws a hairline above it — see
// the comment at the top.
const HairlineContext = createContext(true)

// The locale's list comma, in three parts — see `pauseOf`.
type Pause = { after: string; before: string; mark: string }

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
   * The state the mark shows, as StatusMark draws it at its default size:
   * `done`, `next`, `late`, `now` for the one thing under way, `missed`,
   * `skipped` or `caution`. A row before the timeline's `now` folds into its
   * earlier part only when it is `done`. The mark is hidden from assistive
   * technology, so say the state in `supporting` too.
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
  /**
   * `Timeline.Item`s, as its direct children, in time order. The timeline
   * does not sort them: the order is the caller's, and the now mark goes
   * before the first of them, in that order, at or after `now`. Fragments
   * among them are flattened; any other child is skipped, with a warning in
   * development.
   */
  children?: ReactNode
  /**
   * Whether the earlier part is open when it keeps its own state.
   * @default false
   */
  defaultEarlierExpanded?: boolean
  /**
   * The line beside the earlier part's title, from how many rows it holds.
   * Left unset, the library's own words, "5 done", in the I18nProvider's
   * locale. The fold is named by what it draws: the title, the locale's list
   * comma, read but not drawn, and this, "Earlier, 5 done".
   */
  earlierCount?: (count: number) => string
  /**
   * The earlier part's title. Left unset, the library's own word,
   * "Earlier", in the I18nProvider's locale.
   */
  earlierLabel?: string
  /**
   * How every time on the timeline is written, with `Intl.DateTimeFormat` in
   * the I18nProvider's locale: the hour and two-digit minutes unless told
   * otherwise. Options that pick no field — `timeZone`, `hourCycle`,
   * `hour12`, `timeZoneName`, `numberingSystem`, `calendar` — keep that
   * default; any of `weekday`, `year`, `month`, `day`, `dayPeriod`, `hour`,
   * `minute`, `second`, `fractionalSecondDigits`, `dateStyle` or `timeStyle`
   * replaces it. Name the `timeZone` here for a server render, so the server
   * and the browser write the same time.
   * @default { hour: 'numeric', minute: '2-digit' }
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
  pause,
  supporting,
}: {
  children: ReactNode
  defaultExpanded: boolean | undefined
  isExpanded: boolean | undefined
  label: string
  onExpandedChange: ((isExpanded: boolean) => void) | undefined
  pause: Pause
  supporting: string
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
              <span {...stylex.props(styles.pause)}>
                {pause.before}
                {pause.mark}
              </span>
              {pause.after}
            </RowContent>
            {ripple.surface}
          </RACButton>
          <RACDisclosurePanel
            {...stylex.props(styles.panel, !open && styles.panelCollapsed)}
            ref={settleDisclosurePanel}
          >
            <ul {...stylex.props(styles.list)}>{children}</ul>
          </RACDisclosurePanel>
        </>
      )}
    </RACDisclosure>
  )
}

// The fold's: no time, and a clock in the mark column.
function foldLead() {
  return leadOf(null, <ClockGlyph {...stylex.props(styles.clock)} />)
}

// Whether a child is a `Timeline.Item`, the one kind of row a timeline
// places.
function isRow(child: unknown): child is ReactElement<TimelineItemProps> {
  return isValidElement(child) && child.type === TimelineItem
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

// The locale's list comma, split for the fold's name: the mark and the
// space before it, drawn unseen together, and the space after it, which stays
// plain text — see the comment at the top.
function pauseOf(separator: string): Pause {
  const [, before = '', mark = '', after = ''] =
    /^(\s*)(.*?)(\s*)$/su.exec(separator) ?? []
  return { after, before, mark }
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

// The timeline's rows out of its children: Fragments flattened, keyed by
// where they came from as `Children.toArray` keys an array, and anything but
// a `Timeline.Item` skipped with a warning in development.
function rowsOf(children: ReactNode): ReactElement<TimelineItemProps>[] {
  return Children.toArray(children).flatMap((child) => {
    if (isRow(child)) {
      return [child]
    }
    if (isValidElement<{ children?: ReactNode }>(child)) {
      if (child.type === Fragment) {
        return rowsOf(child.props.children).map((row) =>
          cloneElement(row, { key: `${child.key ?? ''}${row.key ?? ''}` }),
        )
      }
    }
    warnOnce(
      'Timeline:children',
      'Timeline takes Timeline.Items as its direct children, in time order, or inside a Fragment; it skipped a child that is neither.',
    )
    return []
  })
}

// A run of rows, each drawing its hairline but the first, which draws one
// only when `first` says a row is above it.
function runOf(items: ReactElement<TimelineItemProps>[], first: boolean) {
  return items.map((item, index) => (
    <HairlineContext.Provider key={item.key} value={index > 0 || first}>
      {item}
    </HairlineContext.Provider>
  ))
}

/**
 * The day in time order: rows with a time, a status mark and a title, a mark
 * for now between them, and the done rows before now folded behind a
 * disclosure that says how many it holds. Pass `now`, and `Timeline.Item`s
 * in time order as its direct children; the timeline places the mark and
 * folds the earlier part itself, and writes every time in the
 * I18nProvider's locale. It does not sort the rows: the order is the
 * caller's, and the mark goes before the first row, in that order, at or
 * after `now`.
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
 * It takes its width from its container; where its width comes from its
 * content, it is five time columns wide and no wider than its container,
 * except in a `max-content` grid track, which asks not to be constrained.
 * It is never narrower than one time column for the title plus the stacked
 * layout's mark column, gaps and padding: 144px at the default size.
 */
function Timeline({
  children,
  defaultEarlierExpanded,
  earlierCount,
  earlierLabel,
  formatOptions,
  isEarlierExpanded,
  now,
  nowLabel,
  onEarlierExpandedChange,
  ...props
}: RefAttributes<HTMLDivElement> & TimelineProps) {
  const { locale } = useLocale()
  const messages = useMessages()
  const write = useMemo<TimeWriter>(() => {
    const formatter = new Intl.DateTimeFormat(locale, formatOf(formatOptions))
    return (time) => joined(formatter.formatToParts(time))
  }, [formatOptions, locale])

  // Where each row goes — see the comment at the top.
  const items = rowsOf(children)
  const before = (item: ReactElement<TimelineItemProps>) =>
    item.props.time.getTime() < now.getTime()
  const earlier = items.filter(
    (item) => before(item) && item.props.state === 'done',
  )
  const inView = items.filter((item) => !earlier.includes(item))
  const firstAfter = inView.findIndex((item) => !before(item))
  const markAt = firstAfter === -1 ? inView.length : firstAfter

  const nowTime = write(now)
  const title = earlierLabel ?? messages.earlier
  const count =
    earlierCount === undefined
      ? messages.doneCount(earlier.length)
      : earlierCount(earlier.length)
  const folds = earlier.length > 0

  return (
    <TimeWriterContext.Provider value={write}>
      <div {...props} {...mergeStyles(stylex.props(styles.root), props)}>
        <div {...stylex.props(styles.body)}>
          {folds ? (
            <EarlierPart
              defaultExpanded={defaultEarlierExpanded}
              isExpanded={isEarlierExpanded}
              label={title}
              onExpandedChange={onEarlierExpandedChange}
              pause={pauseOf(listSeparatorOf(locale))}
              supporting={count}
            >
              {runOf(earlier, true)}
            </EarlierPart>
          ) : null}
          <ul {...stylex.props(styles.list)}>
            {runOf(inView.slice(0, markAt), folds)}
            <li {...stylex.props(styles.now)}>
              <VisuallyHidden elementType="span">
                {nowLabel ?? messages.now(nowTime)}
              </VisuallyHidden>
              <span aria-hidden="true" {...stylex.props(styles.timeColumn)}>
                <span {...stylex.props(styles.pill)}>
                  <span {...stylex.props(styles.pillText)}>{nowTime}</span>
                </span>
              </span>
              <span aria-hidden="true" {...stylex.props(styles.nowTrack)}>
                <span {...stylex.props(styles.dot)} />
                <span {...stylex.props(styles.line)} />
              </span>
            </li>
            {runOf(inView.slice(markAt), false)}
          </ul>
        </div>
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
  const hairline = useContext(HairlineContext)

  return (
    <li
      {...props}
      {...mergeStyles(
        stylex.props(
          rowStyles.base,
          rowStyles.kanso,
          rowStyles.kansoHairline,
          styles.row,
          hairline ? styles.hairline : styles.noHairline,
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
        slotStyles={ROW_SLOTS}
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
