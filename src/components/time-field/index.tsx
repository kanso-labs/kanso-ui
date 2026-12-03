'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  TimeFieldProps as RACTimeFieldProps,
  TimeValue,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  DateInput as RACDateInput,
  TimeField as RACTimeField,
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

// A time typed a segment at a time. Every part of it is DateField's, from
// `src/segments` — the segment treatment, the muted placeholder, the filled
// focus and the punctuation between — so a time on a form and a date on the
// same form cannot come apart.
//
// What differs is the value it holds and nothing else. The time pickers page
// gives its input the text field's own box, which is what the shared field
// chrome already draws, so there is no measurement here that the date field's
// comment does not already name.
//
// **Twelve or twenty-four hours is the reader's locale, not a prop.** React
// Aria decides from the locale whether there is a day-period segment at all,
// so a field under `I18nProvider` with `en-GB` shows a 24-hour clock and the
// same field under `en-US` shows AM and PM. Nothing here overrides it, and
// `hourCycle` is React Aria's own for a page that has to.

type TimeFieldProps<T extends TimeValue = TimeValue> = Omit<
  RACTimeFieldProps<T>,
  'children' | 'className' | 'style'
> & {
  /** A function may compute the class from the field's render state. */
  className?: RACTimeFieldProps<T>['className']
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
  style?: RACTimeFieldProps<T>['style']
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
 * A time typed rather than picked: one segment per part, each its own focus
 * stop. The value is React Aria's — pass `value` with `onChange` to control
 * it, or `defaultValue` — as a `Time` from this package's `./date` subpath.
 *
 * ```tsx
 * import { Time } from '@kanso-labs/kanso-ui/date'
 *
 * <TimeField defaultValue={new Time(9, 30)} label="Label" />
 * ```
 *
 * Whether it shows a twelve or twenty-four hour clock is the reader's
 * locale, through React Aria's `I18nProvider`. `granularity` takes it down
 * to seconds, and `minValue` and `maxValue` bound what may be typed.
 *
 * The segments are `DateField`'s, and the box, label and message are the
 * field chrome in `src/field`. The call site's `className` and `style` land
 * on the field as a whole, which is the element a layout positions.
 */
function TimeField<T extends TimeValue>({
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
}: RefAttributes<HTMLDivElement> & TimeFieldProps<T>) {
  const validationBehavior = useFieldValidationBehavior()
  warnFieldDeprecations('TimeField', floatingLabel, variant)

  return (
    <RACTimeField<T>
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
    </RACTimeField>
  )
}

export type { TimeFieldProps }

export default TimeField
