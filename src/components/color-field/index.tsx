'use client'

import type { ReactNode, Ref, RefAttributes } from 'react'
import type { ColorFieldProps as RACColorFieldProps } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { ColorField as RACColorField } from 'react-aria-components'

import type { FieldVariant } from '../../field'

import { FieldBox, FieldInput, FieldMessage } from '../../field'
import { warnFieldDeprecations } from '../../field/deprecated'
import {
  fieldStyles,
  invalidFrom,
  useFieldValidationBehavior,
} from '../../field/root'
import { mergeStatefulStyles } from '../../styles/merge'

// A colour typed rather than picked. React Aria renders a plain text input
// holding the colour's own notation, so this is the text fields page's box
// with nothing added — the same chrome `TextField` draws through, which is
// what makes a colour field on a form the same shape as the field beside
// it.
//
// Two things are worth knowing about what it holds.
//
// **`channel` turns it from a colour into a number.** Without one the field
// holds the whole colour — `#6750A4` — and parses what is typed. With one
// it holds that channel alone, as a number a reader can step, which is what
// a picker's three boxes beside a plane are.
//
// **A swatch is the natural leading icon.** The field's value is a colour,
// and the chrome already has a slot for something at the box's leading end;
// passing a `ColorSwatch` there is what makes the field show the colour it
// holds. It is left to the call site rather than drawn here, since a field
// inside a picker sits beside a swatch already.

type ColorFieldProps = {
  /** A function may compute the class from the field's render state. */
  className?: RACColorFieldProps['className']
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
  /**
   * A ref to the field's own `<input>`, which is the element a call site moves
   * focus to — after a server's error, say. `ref` is the field as a whole.
   */
  inputRef?: Ref<HTMLInputElement>
  /** What the field is for. Always rendered; never a placeholder. */
  label: string
  /**
   * An icon at the box's leading end, at Kanso's 20px. A
   * `ColorSwatch` shows the value. An icon drawn in `em` takes that size
   * from the slot.
   */
  leadingIcon?: ReactNode
  /** A function may compute the style from the field's render state. */
  style?: RACColorFieldProps['style']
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
} & Omit<RACColorFieldProps, 'children' | 'className' | 'style'>

/**
 * A colour typed into a field. The value is React Aria's — pass `value` with
 * `onChange` to control it, or `defaultValue` — as a CSS colour string or a
 * `Color` from `parseColor`, which this package re-exports.
 *
 * ```tsx
 * <ColorField defaultValue="#6750A4" label="Label" />
 * ```
 *
 * Without `channel` the field holds the whole colour and parses what is
 * typed; with one it holds that channel alone as a number. `colorSpace`
 * decides which space a channel belongs to, the same as on `ColorSlider`.
 *
 * The box, label and message are the field chrome in `src/field`, shared
 * with every other field. The call site's `className` and `style` land on
 * the field as a whole, which is the element a layout positions.
 */
function ColorField({
  description,
  error,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  floatingLabel,
  inputRef,
  isDisabled = false,
  label,
  leadingIcon,
  trailingIcon,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  variant,
  ...props
}: ColorFieldProps & RefAttributes<HTMLDivElement>) {
  const validationBehavior = useFieldValidationBehavior()
  warnFieldDeprecations('ColorField', floatingLabel, variant)

  return (
    <RACColorField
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
        <FieldInput ref={inputRef} />
      </FieldBox>
      <FieldMessage
        description={description}
        error={error}
        isDisabled={isDisabled}
      />
    </RACColorField>
  )
}

export type { ColorFieldProps }

export default ColorField
