'use client'

import type { DateDuration } from '@internationalized/date'
import type { ReactNode, RefAttributes } from 'react'
import type {
  DateValue,
  DateRangePickerProps as RACDateRangePickerProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useLayoutEffect, useState } from 'react'
import {
  Button as RACButton,
  DateInput as RACDateInput,
  DateRangePicker as RACDateRangePicker,
  Dialog as RACDialog,
  Group as RACGroup,
} from 'react-aria-components'

import type { FieldVariant } from '../../field'

import { FieldBox, FieldMessage, FieldSegments } from '../../field'
import { warnFieldDeprecations } from '../../field/deprecated'
import {
  fieldStyles,
  invalidFrom,
  useFieldValidationBehavior,
} from '../../field/root'
import { CalendarGlyph } from '../../glyphs'
import { useDockedMonths } from '../../hooks/useDockedMonths'
import { OverlayScope } from '../../overlay'
import { Popup } from '../../overlay/popup'
import { renderSegment } from '../../segments'
import { segmentStyles } from '../../segments/styles'
import { focus } from '../../styles/focus'
import { mergeStatefulStyles } from '../../styles/merge'
import { overlay } from '../../styles/overlay'
import {
  datePopoverClassName,
  picker,
  triggerClassName,
} from '../../styles/picker'
import { colors, spacing } from '../../tokens/design.tokens.stylex'
import RangeCalendar from '../range-calendar'

// `DatePicker` picking two dates rather than one. Every part it draws is
// already here — the segments from `src/segments`, the trigger and the
// overlay from `src/styles/picker`, the calendar from `RangeCalendar` — so
// the two pickers cannot come apart. What a range adds is a second segment
// group and the dash between them.
//
// The date pickers page draws a range as a configuration of the *modal*
// picker: a full-screen selector with a header and two text fields, plus a
// modal date input variant. It carries no docked range picker and no range
// token of its own — its token set is `docked.*` and `modal.*`, and neither
// names a range. So the docked shape here follows the docked single picker,
// the same choice `RangeCalendar` records for the band it draws.
//
// Two things are this component's own.
//
// **The dash is decoration, not content.** It reads as a range to someone
// looking, and React Aria has already told a screen reader which group is
// which — every segment is named "Start Date" or "End Date" — so repeating
// it aloud would be a third telling. It is `aria-hidden` and takes the muted
// role, which is what keeps it quieter than the dates either side.
//
// **Both segment groups and the trigger sit in one React Aria `Group`.** The
// box draws once around all three, so a reader tabs start, end, trigger
// rather than meeting three controls in a row.
//
// **Two empty dates fit on one line in a 320px field.** They take 259px in
// English, and a 320px field once left them 240px: the calendar trigger took
// a 40px slot, and 8px stood either side of the dash. The trigger now takes
// the 20px of Kanso's trailing icon and reaches over the padding and the gap
// beside it, and the dash stands Kanso's 4px from the dates, so the line has
// 260px. Every segment is a place to type, so none is hidden, and the
// placeholders keep their full `mm/dd/yyyy`, which says how many digits each
// part takes.
//
// **The end date takes a line of its own where the two do not fit on one.**
// That still happens in a narrower field, and in a locale whose dates are
// longer: shortening the placeholders would not hold for every locale. So
// the two groups wrap, the
// dash stays after the start date, and the box grows by a line, as a text
// area's does, from Kanso's 48px. Where both fit, nothing moves: the box is
// 48px and the dates share their line.
//
// The wrap is decided by the line's width, and typing never undoes it. A date
// is narrower filled than empty — `9` where `mm` was — so a field between the
// two widths, which is where a 375 to 400px phone puts it, would otherwise
// lift the end date back up beside the start and shrink the box while the
// start date was being typed. So the end date goes onto its own line whenever
// the three stop fitting, and comes back only when the line's width changes
// or a font arrives — see `useEndDateWrap`.

const styles = stylex.create({
  // The two segment groups and the dash, free to wrap, with the end date on
  // a line of its own once they do not fit — see the header. No gap between
  // the lines, which are the segments' own line height apart, as a text
  // area's are.
  //
  // Free to wrap even while everything fits. The field is never narrower
  // than the narrowest its segments can be drawn, and a line that cannot
  // wrap is narrowest at its whole length, so the end date would never be
  // short of room on it.
  //
  // Kanso's 4px between the dates and the dash, where the picker line's own
  // is 8px: the room that, with the trigger's, keeps two empty dates on one
  // line in a 320px field — see the header.
  group: {
    columnGap: spacing.kansoXs,
    flexWrap: 'wrap',
    rowGap: 0,
  },
  // What keeps the end date on that line while it would fit beside the start
  // again, since a wrap alone moves it down only while it does not. A line of
  // its own, full width and no height, so the end date starts the next.
  lineBreak: {
    blockSize: 0,
    boxSizing: 'border-box',
    flexBasis: '100%',
  },
  // The dash between the two segment groups. In the segments' own type,
  // which it takes from the line around it — t-body, or t-body-small in a
  // compact field — so it sits on their line, and in `ink-muted`, as the
  // field's affixes are, so the dates either side stay the thing being read.
  separator: {
    color: colors.inkMuted,
    flexShrink: 0,
  },
  // The start date and the dash after it, which never part: the dash says
  // the first line is the start of a range, and wrapped on its own it left
  // the start date with nothing after it and the end date a line further
  // down still.
  start: {
    alignItems: 'center',
    display: 'flex',
    flexShrink: 0,
    gap: spacing.kansoXs,
  },
})

type DateRangePickerProps<T extends DateValue = DateValue> = Omit<
  RACDateRangePickerProps<T>,
  'children' | 'className' | 'style'
> & {
  /** A function may compute the class from the picker's render state. */
  className?: RACDateRangePickerProps<T>['className']
  /**
   * Where to portal the calendar. Defaults to the container of the `ThemeScope`
   * around it, which keeps the calendar on that scope's tokens, or to the end
   * of `<body>` where there is none. A subtree themed through the `themeScope`
   * class has no container of its own, so point this inside it, or the calendar
   * renders outside and keeps the page's tokens.
   */
  container?: Element
  /** Supporting text under the field. */
  description?: string
  /**
   * The message shown instead of the description, which also marks the
   * field invalid.
   *
   * Outside a `Form` the message line arrives with the message, so the
   * field grows when this does and moves what is under it. A `Form` holds
   * that space from the start; so does a permanent `description`.
   */
  error?: string
  /**
   * Whether the label floated in Material Design's text field. Kanso's label
   * sits above the box in every state, so this changes nothing and warns in
   * development.
   * @deprecated Kanso's label sits above the field in every state; leave the
   * prop out.
   */
  floatingLabel?: boolean
  /** What the field is for. Always rendered; never a placeholder. */
  label: string
  /**
   * An icon at the box's leading end, at Kanso's 20px. An icon drawn
   * in `em` takes that size from the slot.
   */
  leadingIcon?: ReactNode
  /**
   * What is drawn between the two segment groups. Decoration — a screen
   * reader is told which group is which by React Aria.
   * @default '–'
   */
  separator?: string
  /**
   * Whether the calendar's header draws the month and the year as menu
   * buttons, each opening a list of them in the grid's place — see
   * `RangeCalendar`.
   * @default false
   */
  showMonthYearMenus?: boolean
  /** A function may compute the style from the picker's render state. */
  style?: RACDateRangePickerProps<T>['style']
  /**
   * What the button that opens the calendar is called, for a screen reader.
   * Left out, React Aria names it in the reader's locale — "Calendar" in
   * English, followed by the field's own label.
   */
  triggerLabel?: string
  /**
   * Which of Material Design's two text fields to draw. Kanso has one, a
   * bordered box, which both values draw, so this changes nothing and warns
   * in development.
   * @deprecated Kanso has one field, a bordered box; leave the prop out.
   */
  // oxlint-disable-next-line typescript/no-deprecated -- the deprecated prop and the warning about it name the deprecated type
  variant?: FieldVariant
  /**
   * How much of the calendar shows at once: `{ months: 2 }` draws two
   * months side by side, which is what a range is usually picked from.
   * Below the expanded breakpoint, where two do not fit, they stack instead
   * — see `RangeCalendar` — in the modal; docked, above the medium
   * breakpoint, the calendar shows one month at a time there, since two
   * stacked are taller than the room under the field.
   * @default { months: 1 }
   */
  visibleDuration?: DateDuration
}

// Built by a call rather than written inline at the prop, which is what
// react-perf's no-jsx-as-prop is after — the same reason Select builds its
// chevron this way.
function calendarTrigger(triggerLabel: string | undefined) {
  return (
    <RACButton aria-label={triggerLabel} className={triggerClassName}>
      <CalendarGlyph {...stylex.props(picker.triggerGlyph)} />
    </RACButton>
  )
}

/**
 * A date range typed into a field, or picked from a calendar behind a
 * button. The value is React Aria's — pass `value` with `onChange` to
 * control it, or `defaultValue` — as a `{ start, end }` pair of
 * `@internationalized/date` values from this package's `./date` subpath.
 *
 * ```tsx
 * import { CalendarDate } from '@kanso-labs/kanso-ui/date'
 *
 * <DateRangePicker
 *   defaultValue={{
 *     end: new CalendarDate(2026, 9, 20),
 *     start: new CalendarDate(2026, 9, 15),
 *   }}
 *   label="Label"
 * />
 * ```
 *
 * The segments are `DateField`'s and the calendar is `RangeCalendar`, so
 * `granularity`, `minValue`, `maxValue` and `isDateUnavailable` all behave
 * as they do there. Above the medium breakpoint the calendar is docked to
 * the field; below it, it opens centred, the same swap `DatePicker` makes.
 *
 * The call site's `className` and `style` land on the picker as a whole,
 * which is the element a layout positions.
 */
function DateRangePicker<T extends DateValue>({
  container,
  description,
  error,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  floatingLabel,
  isDisabled = false,
  label,
  leadingIcon,
  separator = '–',
  showMonthYearMenus = false,
  triggerLabel,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  variant,
  visibleDuration,
  ...props
}: DateRangePickerProps<T> & RefAttributes<HTMLDivElement>) {
  const validationBehavior = useFieldValidationBehavior()
  warnFieldDeprecations('DateRangePicker', floatingLabel, variant)
  const months = useDockedMonths(visibleDuration)
  const [group, setGroup] = useState<HTMLDivElement | null>(null)
  const wrapped = useEndDateWrap(group)

  return (
    <RACDateRangePicker<T>
      isDisabled={isDisabled}
      isInvalid={invalidFrom(error)}
      validationBehavior={validationBehavior}
      {...props}
      {...mergeStatefulStyles(stylex.props(fieldStyles.root), props)}
    >
      <FieldBox
        // React Aria hands this box's group `aria-disabled` rather than
        // `isDisabled`, so the label is told outright as well.
        isDisabled={isDisabled}
        isReadOnly={props.isReadOnly}
        isRequired={props.isRequired}
        label={label}
        leading={leadingIcon}
        // Grows by a line while the end date is on one of its own, and is
        // Kanso's 48px otherwise — see the header.
        multiline
        // In the chrome's trailing slot rather than on the segments' line —
        // see the same prop on DatePicker for what that slot does and why
        // the trigger still opens from there.
        trailing={calendarTrigger(triggerLabel)}
      >
        <FieldSegments>
          <RACGroup
            ref={setGroup}
            {...stylex.props(picker.group, styles.group)}
          >
            <span {...stylex.props(styles.start)}>
              <RACDateInput slot="start" {...stylex.props(segmentStyles.input)}>
                {renderSegment}
              </RACDateInput>
              <span aria-hidden="true" {...stylex.props(styles.separator)}>
                {separator}
              </span>
            </span>
            {wrapped && (
              <span aria-hidden="true" {...stylex.props(styles.lineBreak)} />
            )}
            <RACDateInput slot="end" {...stylex.props(segmentStyles.input)}>
              {renderSegment}
            </RACDateInput>
          </RACGroup>
        </FieldSegments>
      </FieldBox>
      <FieldMessage
        description={description}
        error={error}
        isDisabled={isDisabled}
      />
      <OverlayScope>
        <Popup
          className={datePopoverClassName}
          // oxlint-disable-next-line typescript/no-deprecated -- its replacement, UNSAFE_PortalProvider, is not exported by react-aria-components
          UNSTABLE_portalContainer={container}
        >
          <RACDialog {...stylex.props(overlay.popupDialog, focus.ring)}>
            <RangeCalendar
              aria-label={label}
              showMonthYearMenus={showMonthYearMenus}
              visibleDuration={months}
            />
          </RACDialog>
        </Popup>
      </OverlayScope>
    </RACDateRangePicker>
  )
}

/**
 * Whether the end date takes a line of its own: whenever the start date, the
 * dash and the end date are wider together than the line they sit on.
 *
 * Decided afresh when the line's width changes or a font finishes loading,
 * and otherwise only ever turned on, so a date narrowing as it is typed
 * never moves the end date back up mid-entry — see the header. Read off the
 * three parts' own widths rather than the line's overflow, since a wrapped
 * line overflows nothing.
 */
function useEndDateWrap(group: HTMLElement | null) {
  const [wrapped, setWrapped] = useState(false)

  useLayoutEffect(() => {
    if (group === null) {
      return undefined
    }
    let decidedAt: null | number = null
    const measure = () => {
      const room = group.getBoundingClientRect().width
      // React Aria's hidden inputs sit in the group too, and so does the
      // break while the end date is held down. Neither takes a line's height,
      // and neither is a part the line has to hold.
      const parts = [...group.children].filter(
        (part) => part.getBoundingClientRect().height > 0,
      )
      const gap = Number.parseFloat(getComputedStyle(group).columnGap) || 0
      const needs = parts.reduce(
        (sum, part) => sum + part.getBoundingClientRect().width,
        gap * (parts.length - 1),
      )
      const fits = needs <= room + 0.5
      if (room !== decidedAt) {
        decidedAt = room
        setWrapped(!fits)
      } else if (!fits) {
        setWrapped(true)
      }
    }
    const redecide = () => {
      decidedAt = null
      measure()
    }
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(group)
    for (const part of group.children) {
      resize.observe(part)
    }
    document.fonts.addEventListener('loadingdone', redecide)
    return () => {
      resize.disconnect()
      document.fonts.removeEventListener('loadingdone', redecide)
    }
  }, [group])

  return wrapped
}

export type { DateRangePickerProps }

export default DateRangePicker
