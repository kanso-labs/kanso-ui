'use client'

import type { CalendarDate } from '@internationalized/date'
import type { ContextType, ReactElement, ReactNode, RefAttributes } from 'react'
import type {
  CalendarCellRenderProps,
  CalendarRenderProps,
  DateValue,
  CalendarProps as RACCalendarProps,
} from 'react-aria-components'

import {
  isSameDay,
  isSameMonth,
  isToday,
  toCalendarDate,
} from '@internationalized/date'
import * as stylex from '@stylexjs/stylex'
import { createContext, useContext, useRef } from 'react'
import { mergeProps, useCalendarCell, useFocusRing, useHover } from 'react-aria'
import {
  CalendarStateContext,
  Calendar as RACCalendar,
  Text as RACText,
  useLocale,
} from 'react-aria-components'

import { CalendarFrame, CalendarMonths } from '../../calendar'
import { GridOffsetContext } from '../../calendar/context'
import { calendarStyles, dateLayers, markerStyles } from '../../calendar/styles'
import { invalidFrom } from '../../field/root'
import { fieldChromeStyles } from '../../field/styles'
import { listSeparatorOf } from '../../i18n/list-separator'
import { focus } from '../../styles/focus'
import { mergeStatefulStyles } from '../../styles/merge'

// The date pickers page's docked calendar: a month grid with a circle on the
// selected date and an outline on today. Its values are that page's — a
// 360dp container on the high surface container, 48dp date cells with a 40dp
// state layer inside them, body-large for both the weekday row and the dates,
// primary for the selected circle and for today's outline.
//
// The page's container is 456dp tall, which this does not take: that height
// is a picker's, counting a headline and an action row the calendar itself
// does not draw. What is held instead is the grid, at six weeks — the most
// any month occupies — so the calendar keeps its height as the month moves
// and a shorter month leaves its last rows empty. `months` in
// `src/calendar/styles.ts` is where the room is reserved.
//
// `showMonthYearMenus` draws the page's docked header instead of one heading:
// the month's menu button between the chevrons that step it and the year's
// after them, each opening its list where the grid was. The parts are in
// `src/calendar`, shared with RangeCalendar.
//
// The calendar's own disabled, read-only and invalid states are drawn on its
// dates, from React Aria's calendar state rather than each date's, since
// that is the one place all three are known:
//
// - **Disabled** fades every date, the weekday row, the chevrons and the
//   menu buttons to the page's 38%, and keeps the date it holds as a
//   disabled filled circle — React Aria stops calling a disabled date
//   selected, which left the calendar looking empty.
// - **Read-only** keeps every date at full strength, since it still reports
//   a value, but drops the pointer and the state layers from the dates, which
//   a press no longer changes. The chevrons and the menus still move the
//   month, so they keep theirs.
// - **Invalid** draws the date held in the error and on error roles, and
//   `error` writes the reason under the months in the field's supporting
//   type and error colour. Each date React Aria marks invalid points
//   `aria-describedby` at it, so a screen reader hears why as well as that.
//
// Marked days are the library's own too: the page draws a date only as
// plain, today, selected or disabled. A product passes the kinds of mark it
// uses, each with its words and a shape, and the days that carry them. The
// shape is what tells kinds apart, never the colour alone, which only
// supports it:
//
// - **Dashes** are a 14 × 3px run of 3px dashes with 2px gaps, rounded at
//   their ends; a **dot** is a 4px circle. Both sit 4px above the foot of the
//   date's 40dp circle, centred, inside it — so they cover neither today's
//   outline, the selected fill, nor the focus ring, and the cell keeps its
//   48dp pitch. A day with both draws them side by side, 2px apart.
// - On a plain date a mark takes its kind's tone: on surface variant, or the
//   caution role. A selected, invalid or disabled date draws it in its own
//   text colour instead, which keeps it 3:1 on the fill and fades it with
//   the number; the shape still says which kind it is.
// - A date from the month either side carries no mark, since its own month's
//   grid draws it.
// - A marked day's name is React Aria's followed by each kind's words,
//   joined by the locale's list joiner — "Thursday, December 3, 2026, Was
//   due" — and the marks are hidden, so a reader hears the kind once. Where
//   the joiner is white space alone, as Thai's is, it is ", ", so the words
//   do not run together; see `listSeparatorOf`. React
//   Aria's `CalendarCell` takes no name of its own, so the date is drawn from
//   its `useCalendarCell` hook instead, with the cell's states and data
//   attributes kept as they were; see `DateCell`.
// - `showMarkerLegend` lists each kind under the months, its shape then its
//   words, in the field's supporting type. It is a list in reading order,
//   after the grid; it takes no focus. It sits inside React Aria's calendar
//   root, which is `role="application"`, as the error message does, so a
//   screen reader in browse mode barely reaches it and nothing ties it to the
//   grid. Nothing is lost by that: each marked day's name carries the same
//   words the legend draws, so the legend is for the eye.
// - The grid holds six weeks of room (see below), so in a five-week month an
//   empty row sits between the grid and the legend. That is deliberate: the
//   legend stays where it is as the month moves rather than jumping a row.
//
// Marks change nothing a reader can do: focus, selection and the keys are
// the same on a marked day as on any other.
//
// Five things are this component's own.
//
// **The year menu has no chevrons of its own.** The page draws a pair either
// side of it that step a year, which would need two names React Aria has no
// message for — the library writes a word of its own only behind a prop that
// can replace it, and it would take a pair on four components. The year list
// reaches any year within a century of the one shown in one press, or any
// the bounds allow where they are closer, and Shift with Page Up or Page
// Down steps a year from the keyboard.
//
// **The cell is a circle in a square.** The page gives the date a 48dp
// container and a 40dp state layer, which is a 40dp circle with 4dp of room
// around it. The circle is the element, centred in a 48dp column and a 48dp
// row — the pitch Compose lays its days at — and a transparent box reaching
// the 4dp past it on every side makes the whole square the press target,
// rather than a 48dp box with a 40dp box inside it. The chevrons and the
// month and year menu buttons reach a 48dp target the same way.
//
// **It narrows to its container.** The page's docked calendar is 360dp, and
// a compact window leaves 328dp between its margins, so the calendar is 360
// at most and the columns share whatever is left below that. Under about
// 304dp of content a column is narrower than its 40dp circle, and the
// circles of neighbouring dates meet.
//
// **A date from the month either side is faded because it is disabled, not
// because it is outside.** React Aria marks those cells `data-outside-month`
// and disables them in the same breath, so a treatment keyed on the first
// would never draw anything the second had not already drawn. The disabled
// fade is the page's 38% either way.
//
// **Today reads as today whether or not it is selected.** The page gives it
// an outline and the primary label; selected gives it a filled circle and the
// on-primary label. A selected today takes the fill, since a circle already
// says where you are and two rings would say it twice.
//
// **The month is moved by IconButton's shape rather than by IconButton.**
// React Aria wires `slot="previous"` and `slot="next"` on its own `Button`,
// and IconButton renders React Aria's `Button` too — so nesting one inside
// the slot would put two buttons where the page draws one. The chevrons take
// the standard icon button's 40dp square and its state layer instead.

/** A day that carries a kind of mark, named by its key in `markerKinds`. */
type CalendarMarker = {
  /**
   * The day. A `ZonedDateTime` marks the date in its own time zone, not in
   * the calendar's `timeZone`: 23:30 on the 10th in Tokyo marks the 10th.
   */
  date: DateValue
  kind: string
}

/** One kind of mark, in the product's words. */
type CalendarMarkerKind = {
  /**
   * The product's words for the kind, "Was due". Drawn in the legend, and
   * added to the name of every day that carries the kind.
   */
  label: string
  /**
   * What is drawn under the day's number. The shape is what tells kinds
   * apart, so two kinds in one calendar take two shapes.
   */
  shape: CalendarMarkerShape
  /**
   * The colour on a plain date. A selected, invalid or disabled date draws
   * its marks in its own text colour, whatever the tone.
   * @default 'neutral'
   */
  tone?: CalendarMarkerTone
}

/** What a marked day's mark looks like: a run of dashes, or a dot. */
type CalendarMarkerShape = 'dashes' | 'dot'

/**
 * The colour a mark takes on a plain date, which only supports its shape.
 * `neutral` is the calendar's quieter text role; `caution` is the role a
 * late thing takes.
 */
type CalendarMarkerTone = 'caution' | 'neutral'

type CalendarProps<T extends DateValue = DateValue> = {
  /** A function may compute the class from the calendar's render state. */
  className?: RACCalendarProps<T>['className']
  /**
   * The message shown under the months, which also marks the calendar
   * invalid: the date it holds turns to the error colours, and React Aria
   * points that date's description at the message. `isInvalid` on its own
   * marks the date with no message.
   */
  error?: string
  /**
   * The kinds of mark the calendar draws, keyed by the product's own id.
   * Their order is the legend's, and the order a marked day's words are
   * said in. Kinds are told apart by their shape, and the tone only adds to
   * it, so two kinds take two shapes: in development the calendar warns when
   * two share one.
   * @default {}
   */
  markerKinds?: Readonly<Record<string, CalendarMarkerKind>>
  /**
   * The marked days. A day may carry several kinds, each drawn and named
   * once; a kind missing from `markerKinds` is skipped. Marks change nothing
   * a reader can do: focus, selection and the keys are the same on a marked
   * day as on any other.
   * @default []
   */
  markers?: readonly CalendarMarker[]
  /**
   * Draws the legend under the months: each kind's shape, then its `label`.
   * @default false
   */
  showMarkerLegend?: boolean
  /**
   * Whether the header draws the month and the year as menu buttons, each
   * opening a list of them in the grid's place, as the docked date picker's
   * header does, rather than one heading between the chevrons. For a date
   * far from the one shown, such as a date of birth: the year list runs a
   * century either side of the year shown, or to `minValue` and `maxValue`
   * where they are closer.
   *
   * For one visible month. With `visibleDuration` of more than one, the
   * header is the plain one, whose heading names every month shown — the
   * menus name only the first, which would leave the others unlabelled.
   * @default false
   */
  showMonthYearMenus?: boolean
  /** A function may compute the style from the calendar's render state. */
  style?: RACCalendarProps<T>['style']
} & Omit<RACCalendarProps<T>, 'children' | 'className' | 'style'>

/** What a date's classes read off the calendar around it. */
type CalendarStates = {
  /**
   * Whether this date is the one a disabled calendar holds, inside its
   * bounds. A copy of it in a neighbouring month's grid is told apart by
   * React Aria's own `isOutsideMonth`.
   */
  isHeldWhileDisabled: boolean
  isReadOnly: boolean
}

/** The kinds each marked day carries, with their ids, keyed by its ISO date. */
type MarkedDays = ReadonlyMap<
  string,
  readonly { id: string; kind: CalendarMarkerKind }[]
>

/**
 * A month calendar for picking a date. The value is React Aria's: pass
 * `value` with `onChange` to control it, or `defaultValue` to let it keep its
 * own, both as an `@internationalized/date` value from this package's
 * `./date` subpath.
 *
 * ```tsx
 * import { today, getLocalTimeZone } from '@kanso-labs/kanso-ui/date'
 *
 * <Calendar aria-label="Label" defaultValue={today(getLocalTimeZone())} />
 * ```
 *
 * `minValue` and `maxValue` bound it, `isDateUnavailable` rules individual
 * dates out, and `visibleDuration` of `{ months: 2 }` draws two months side
 * by side, stacked below the expanded breakpoint with each month named over
 * its grid. Name it with `aria-label` or `aria-labelledby`; React Aria
 * composes the visible month into that name itself.
 *
 * The call site's `className` and `style` land on the container, which is the
 * element a layout positions.
 */
function Calendar<T extends DateValue>({
  error,
  markerKinds,
  markers,
  showMarkerLegend = false,
  showMonthYearMenus = false,
  ...props
}: CalendarProps<T> & RefAttributes<HTMLDivElement>) {
  const marked = markedDays(markerKinds, markers)
  const legend = showMarkerLegend ? Object.entries(markerKinds ?? {}) : []
  if (process.env.NODE_ENV !== 'production') {
    warnOnSharedShapes(markerKinds)
  }

  return (
    <RACCalendar<T>
      isInvalid={invalidFrom(error)}
      {...props}
      {...mergeStatefulStyles(stylex.props(calendarStyles.root), props)}
    >
      {({ isInvalid }: CalendarRenderProps) => (
        <>
          <MarkedDaysContext value={marked}>
            <CalendarFrame
              months={props.visibleDuration?.months ?? 1}
              showMonthYearMenus={showMonthYearMenus}
            >
              <CalendarMonths months={props.visibleDuration?.months ?? 1}>
                {gridCell}
              </CalendarMonths>
            </CalendarFrame>
          </MarkedDaysContext>
          {legend.length > 0 ? (
            <ul {...stylex.props(markerStyles.legend)}>
              {legend.map(([id, kind]) => (
                <li key={id} {...stylex.props(markerStyles.legendEntry)}>
                  <MarkRow inline>
                    <Mark kind={kind} toned />
                  </MarkRow>
                  {kind.label}
                </li>
              ))}
            </ul>
          ) : null}
          {/*
           * Through React Aria's error slot, which gives it the id an
           * invalid date's `aria-describedby` names. Drawn only while the
           * calendar is invalid: React Aria looks for the element when
           * `isInvalid` changes, which is when this appears and goes.
           */}
          {isInvalid && error !== undefined ? (
            <RACText
              slot="errorMessage"
              {...stylex.props(
                fieldChromeStyles.message,
                fieldChromeStyles.messageError,
              )}
            >
              {error}
            </RACText>
          ) : null}
        </>
      )}
    </RACCalendar>
  )
}

const NO_MARKS: MarkedDays = new Map()

// What a date's cell reads its marks from. A context rather than a prop,
// since React Aria calls the cell from inside its grid, where nothing of the
// calendar's own props reaches.
const MarkedDaysContext = createContext<MarkedDays>(NO_MARKS)

/** React Aria's state for a calendar of one date, as its context holds it. */
type CalendarStateValue = NonNullable<ContextType<typeof CalendarStateContext>>

// A date's classes, from React Aria's render state and the calendar's.
// StyleX cannot target `[data-selected]` on the element it is styling, so the
// state comes from what React Aria hands the className.
//
// The order matters. `selected` is applied after `today`, so a selected today
// takes the fill rather than the outline — a circle already says where you
// are, and two rings would say it twice — and `invalid` after `selected`,
// which it repaints. The hover and pressed layers come next, over whichever
// ground the date has, a press over a hover. A read-only calendar takes no
// hover layer, and React Aria reports no press there to draw one for.
// `unavailable` and `disabled` come last, and StyleX replaces a property
// whole, so they take the layers with them; the date a disabled calendar
// holds then puts its disabled circle back.
function cellClassName(
  state: CalendarCellRenderProps,
  calendar: CalendarStates,
) {
  return (
    stylex.props(
      calendarStyles.cell,
      focus.ring,
      state.isToday && calendarStyles.cellToday,
      state.isSelected && calendarStyles.cellSelected,
      state.isSelected && state.isInvalid && calendarStyles.cellInvalid,
      calendar.isReadOnly && calendarStyles.cellReadOnly,
      !calendar.isReadOnly && state.isHovered && hoveredLayer(state),
      state.isPressed && pressedLayer(state),
      state.isUnavailable && calendarStyles.cellUnavailable,
      state.isDisabled && calendarStyles.cellDisabled,
      calendar.isHeldWhileDisabled &&
        !state.isOutsideMonth &&
        calendarStyles.cellSelectedDisabled,
    ).className ?? ''
  )
}

/**
 * One date, drawn from React Aria's `useCalendarCell` rather than its
 * `CalendarCell`, which takes no name of its own: a marked day's name is
 * React Aria's followed by each kind's words, "Thursday, December 3, 2026,
 * Was due", joined by the locale's list joiner. Everything else is React
 * Aria's cell as it stands — the same `<td>`, the same button inside it with
 * the same keys and data attributes, and the same states handed to the
 * classes.
 *
 * What its classes need from the calendar is read from React Aria's calendar
 * state: whether it is read-only, and the date it holds, which React Aria
 * hides from the cell itself once the calendar is disabled.
 *
 * Held means what React Aria would have called selected with the calendar
 * enabled: the value, inside the bounds, and in its own month's grid rather
 * than a neighbour's, which the classes check.
 *
 * Every cell of the month renders again on each focus move. React Aria's
 * grid builds a new `CalendarDate` for every cell on every render, so `date`
 * is a new prop each time, and `CalendarStateContext` changes with each move.
 */
function DateCell({
  date,
  state,
}: {
  date: CalendarDate
  state: CalendarStateValue
}): ReactElement {
  const offset = useContext(GridOffsetContext)
  const marked = useContext(MarkedDaysContext)
  const { locale } = useLocale()
  const buttonRef = useRef<HTMLDivElement>(null)

  const isOutsideMonth =
    state.visibleDuration.days !== undefined ||
    state.visibleDuration.weeks !== undefined
      ? false
      : !isSameMonth(state.visibleRange.start.add(offset), date)
  const { buttonProps, cellProps, ...states } = useCalendarCell(
    { date, isOutsideMonth },
    state,
    buttonRef,
  )
  const { hoverProps, isHovered } = useHover({
    isDisabled: states.isDisabled || states.isUnavailable,
  })
  const { focusProps, isFocusVisible: isRingVisible } = useFocusRing()
  const isFocusVisible = isRingVisible && states.isFocused
  const isDateToday = isToday(date, state.timeZone)
  const isHeldWhileDisabled =
    state.isDisabled && !state.isInvalid(date) && holds(state.value, date)

  // A copy of a neighbouring month's date carries no marks: its own month's
  // grid draws them.
  const kinds = isOutsideMonth ? [] : (marked.get(dayKey(date)) ?? [])
  const name =
    kinds.length > 0
      ? [
          buttonProps['aria-label'],
          ...kinds.map(({ kind }) => kind.label),
        ].join(listSeparatorOf(locale))
      : buttonProps['aria-label']

  const isToned =
    !states.isSelected &&
    !states.isInvalid &&
    !states.isDisabled &&
    !isHeldWhileDisabled

  const renderState: CalendarCellRenderProps = {
    date,
    formattedDate: states.formattedDate,
    isDisabled: states.isDisabled,
    isFocused: states.isFocused,
    isFocusVisible,
    isHovered,
    isInvalid: states.isInvalid,
    isOutsideMonth,
    isOutsideVisibleRange: states.isOutsideVisibleRange,
    isPressed: states.isPressed,
    isSelected: states.isSelected,
    isSelectionEnd: false,
    isSelectionStart: false,
    isToday: isDateToday,
    isUnavailable: states.isUnavailable,
  }

  return (
    <td {...cellProps}>
      <div
        {...mergeProps(buttonProps, focusProps, hoverProps)}
        aria-label={name}
        className={cellClassName(renderState, {
          isHeldWhileDisabled,
          isReadOnly: state.isReadOnly,
        })}
        data-disabled={states.isDisabled || undefined}
        data-focus-visible={isFocusVisible || undefined}
        data-focused={states.isFocused || undefined}
        data-hovered={isHovered || undefined}
        data-invalid={states.isInvalid || undefined}
        data-outside-month={isOutsideMonth || undefined}
        data-outside-visible-range={states.isOutsideVisibleRange || undefined}
        data-pressed={states.isPressed || undefined}
        data-selected={states.isSelected || undefined}
        data-today={isDateToday || undefined}
        data-unavailable={states.isUnavailable || undefined}
        ref={buttonRef}
      >
        {states.formattedDate}
        {kinds.length > 0 ? (
          <MarkRow>
            {kinds.map(({ id, kind }) => (
              <Mark key={id} kind={kind} toned={isToned} />
            ))}
          </MarkRow>
        ) : null}
      </div>
    </td>
  )
}

function dayKey(date: DateValue) {
  return toCalendarDate(date).toString()
}

function gridCell(date: CalendarDate): ReactElement {
  return <StatefulDateCell date={date} />
}

// Whether a calendar's value includes a date: one date, or several where the
// calendar takes more than one.
function holds(
  value: CalendarDate | null | readonly (CalendarDate | null)[],
  date: CalendarDate,
) {
  const held = value !== null && 'length' in value ? value : [value]
  return held.some((entry) => entry !== null && isSameDay(entry, date))
}

function hoveredLayer(state: CalendarCellRenderProps) {
  if (!state.isSelected) {
    return dateLayers.plainHovered
  }
  return state.isInvalid
    ? dateLayers.invalidHovered
    : dateLayers.selectedHovered
}

/**
 * One kind's mark. `toned` draws it in its kind's tone; without it, it takes
 * the colour of what it sits in, which is how a selected, invalid or
 * disabled date keeps it readable on its own ground.
 */
function Mark({
  kind,
  toned,
}: {
  kind: CalendarMarkerKind
  toned: boolean
}): ReactElement {
  return (
    <span
      {...stylex.props(
        kind.shape === 'dot' ? markerStyles.dot : markerStyles.dashes,
        toned &&
          (kind.tone === 'caution'
            ? markerStyles.toneCaution
            : markerStyles.toneNeutral),
      )}
    />
  )
}

// The marked days as a lookup by date, each day's kinds in `markerKinds`
// order and each kind once. Keyed by the date in the Gregorian calendar,
// which is what `toString` writes whatever calendar the value was made in,
// so a day passed in one calendar system is found in a grid drawn in
// another.
function markedDays(
  kinds: CalendarProps['markerKinds'],
  markers: CalendarProps['markers'],
): MarkedDays {
  if (kinds === undefined || markers === undefined || markers.length === 0) {
    return NO_MARKS
  }
  const order = Object.keys(kinds)
  const byDay = new Map<string, Set<string>>()
  for (const { date, kind } of markers) {
    if (!Object.hasOwn(kinds, kind)) {
      if (process.env.NODE_ENV !== 'production') {
        warnOnce(
          `Calendar: the marker kind "${kind}" is not in markerKinds, so its day is drawn without it.`,
        )
      }
      continue
    }
    const day = dayKey(date)
    const held = byDay.get(day) ?? new Set<string>()
    held.add(kind)
    byDay.set(day, held)
  }
  return new Map(
    [...byDay].map(([day, held]) => [
      day,
      order
        .filter((key) => held.has(key))
        .map((key) => ({ id: key, kind: kinds[key] })),
    ]),
  )
}

/**
 * The marks of a date's kinds, side by side under its number, or one kind's
 * at the start of a legend entry. Hidden from assistive technology, which
 * hears the kinds' words in the date's name and the legend's text instead.
 */
function MarkRow({
  children,
  inline = false,
}: {
  children: ReactNode
  inline?: boolean
}): ReactElement {
  return (
    <span
      aria-hidden
      {...stylex.props(markerStyles.marks, inline && markerStyles.marksInline)}
    >
      {children}
    </span>
  )
}

function pressedLayer(state: CalendarCellRenderProps) {
  if (!state.isSelected) {
    return dateLayers.plainPressed
  }
  return state.isInvalid
    ? dateLayers.invalidPressed
    : dateLayers.selectedPressed
}

/**
 * The cell React Aria's grid asks for, once the calendar's state is there to
 * hand it. React Aria provides it above the grid, so it always is inside one.
 */
function StatefulDateCell({
  date,
}: {
  date: CalendarDate
}): null | ReactElement {
  const state = useContext(CalendarStateContext)
  return state === null ? null : <DateCell date={date} state={state} />
}

// Warns when two kinds share a shape, which leaves them told apart by colour
// alone. Once per pair, like the warning for an unknown kind.
function warnOnSharedShapes(kinds: CalendarProps['markerKinds']) {
  const byShape = new Map<CalendarMarkerShape, string>()
  for (const [id, { shape }] of Object.entries(kinds ?? {})) {
    const first = byShape.get(shape)
    if (first === undefined) {
      byShape.set(shape, id)
    } else {
      warnOnce(
        `Calendar: the marker kinds "${first}" and "${id}" share the shape "${shape}", so only their tone tells them apart. Give each kind its own shape.`,
      )
    }
  }
}

// Development warnings already given, so a calendar that renders again with
// fresh `markers` says each thing once rather than on every render.
const warned = new Set<string>()

function warnOnce(message: string) {
  if (!warned.has(message)) {
    warned.add(message)
    console.warn(message)
  }
}

export type {
  CalendarMarker,
  CalendarMarkerKind,
  CalendarMarkerShape,
  CalendarMarkerTone,
  CalendarProps,
}

export default Calendar
