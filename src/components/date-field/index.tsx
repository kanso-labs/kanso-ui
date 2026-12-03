'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  DateValue,
  DateFieldProps as RACDateFieldProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  DateField as RACDateField,
  DateInput as RACDateInput,
} from 'react-aria-components'

import type { FieldVariant } from '../../field'

import { FieldBox, FieldMessage, FieldSegments } from '../../field'
import { warnFieldDeprecations } from '../../field/deprecated'
import {
  fieldStyles,
  invalidFrom,
  useFieldValidationBehavior,
} from '../../field/root'
import { renderSegment } from '../../segments'
import { segmentStyles } from '../../segments/styles'
import { mergeStatefulStyles } from '../../styles/merge'

// A date typed a segment at a time, rather than picked from a calendar. The
// box, label and message are the field chrome in `src/field`, shared with
// every other field, so a date field on a form is the same box as the text
// field beside it — which is what the date pickers page means by a date in a
// text field.
//
// Three things are this component's own.
//
// **Each segment is its own focus stop, and React Aria decides how many.**
// The order and the count come from the locale rather than from here: a
// reader under `I18nProvider` with a British locale gets day before month,
// and `granularity` of `minute` adds two more. So the segments are rendered
// from what React Aria hands the input, never written out.
//
// **A segment not yet filled is muted.** The placeholder text is the
// segment's own — `mm`, `dd`, `yyyy` — and it takes the muted role so a
// half-typed date reads as half-typed. The label sits above the box, as
// every field's does, so the placeholders never sit under it.
//
// **A focused segment is a filled shape rather than a ring.** A caret cannot
// show which of three spinbuttons has focus, since React Aria hides it — the
// segment is what has to say so, and it does it the way a selected row does.

type DateFieldProps<T extends DateValue = DateValue> = Omit<
  RACDateFieldProps<T>,
  'children' | 'className' | 'style'
> & {
  /** A function may compute the class from the field's render state. */
  className?: RACDateFieldProps<T>['className']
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
  /** A function may compute the style from the field's render state. */
  style?: RACDateFieldProps<T>['style']
  /**
   * An icon at the box's trailing end, at Kanso's 20px. An icon
   * drawn in `em` takes that size from the slot.
   */
  trailingIcon?: ReactNode
  /**
   * Which of Material Design's two text fields to draw. Kanso has one, a
   * bordered box, which both values draw, so this changes nothing and warns
   * in development.
   * @deprecated Kanso has one field, a bordered box; leave the prop out.
   */
  // oxlint-disable-next-line typescript/no-deprecated -- the deprecated prop and the warning about it name the deprecated type
  variant?: FieldVariant
}

/**
 * A date typed rather than picked: one segment per part, each its own focus
 * stop. The value is React Aria's — pass `value` with `onChange` to control
 * it, or `defaultValue` — as an `@internationalized/date` value from this
 * package's `./date` subpath.
 *
 * ```tsx
 * import { CalendarDate } from '@kanso-labs/kanso-ui/date'
 *
 * <DateField defaultValue={new CalendarDate(2026, 9, 15)} label="Label" />
 * ```
 *
 * How many segments there are and what order they come in is the reader's
 * locale, through React Aria's `I18nProvider` — `granularity` adds time
 * segments, and `minValue` and `maxValue` bound what may be typed.
 *
 * The box, label and message are the field chrome in `src/field`, shared
 * with every other field. The call site's `className` and `style` land on
 * the field as a whole, which is the element a layout positions.
 */
function DateField<T extends DateValue>({
  description,
  error,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  floatingLabel,
  isDisabled = false,
  label,
  leadingIcon,
  trailingIcon,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  variant,
  ...props
}: DateFieldProps<T> & RefAttributes<HTMLDivElement>) {
  const validationBehavior = useFieldValidationBehavior()
  warnFieldDeprecations('DateField', floatingLabel, variant)

  return (
    <RACDateField<T>
      isDisabled={isDisabled}
      isInvalid={invalidFrom(error)}
      validationBehavior={validationBehavior}
      {...props}
      {...mergeStatefulStyles(stylex.props(fieldStyles.root), props)}
    >
      <FieldBox
        isReadOnly={props.isReadOnly}
        isRequired={props.isRequired}
        label={label}
        leading={leadingIcon}
        trailing={trailingIcon}
      >
        <FieldSegments>
          <RACDateInput {...stylex.props(segmentStyles.input)}>
            {renderSegment}
          </RACDateInput>
        </FieldSegments>
      </FieldBox>
      <FieldMessage
        description={description}
        error={error}
        isDisabled={isDisabled}
      />
    </RACDateField>
  )
}

export type { DateFieldProps }

export default DateField
