'use client'

import type { ReactNode, Ref, RefAttributes } from 'react'
import type { TextFieldProps as RACTextFieldProps } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { TextField as RACTextField } from 'react-aria-components'

import type { FieldVariant } from '../../field'

import { FieldBox, FieldInput, FieldMessage } from '../../field'
import { warnFieldDeprecations } from '../../field/deprecated'
import {
  fieldStyles,
  invalidFrom,
  useFieldValidationBehavior,
} from '../../field/root'
import { mergeStatefulStyles } from '../../styles/merge'

type TextFieldProps = Omit<
  RACTextFieldProps,
  'children' | 'isInvalid' | 'prefix' | 'validationBehavior'
> & {
  /**
   * Whether to count the characters the field holds at the end of the
   * supporting line, against `maxLength` where there is one, as the text
   * fields page's character counter does. The count is written in the
   * `I18nProvider`'s digits and grouping.
   * @default false
   */
  characterCount?: boolean
  /**
   * How the limit is said to a screen reader, where there is a `maxLength`.
   * Read with the field on focus rather than as the value changes, so it
   * names the limit and not what is left of it. The visible count is hidden
   * from the tree, which is what this replaces. Left out, it is the
   * sentence for it in the I18nProvider's locale — "Up to 20 characters" in
   * English, singular for a limit of one.
   */
  characterLimitLabel?: string
  /**
   * What a screen reader is told once the length reaches `maxLength`, where
   * `characterCount` draws the count: the count is hidden from the tree, so
   * this is how a reader learns the field has stopped taking characters. It
   * is said once as the limit is reached, and again only after the length
   * has dropped below it. Left out, it is the sentence for it in the
   * I18nProvider's locale — "Character limit reached" in English.
   */
  characterLimitReachedLabel?: string
  /**
   * A hint shown under the field. Replaced by `error` when there is one, so
   * the two never stack.
   */
  description?: string
  /**
   * The problem with the current value, in words, written as the fix:
   * "Enter a number, like 12.50". Its presence is what puts the field in its
   * error state — the 2px `critical` border, the message after its `error`
   * icon, and `aria-invalid` all follow from it.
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
  /**
   * What the field is for, drawn above the box and always visible. Required
   * rather than optional: a text field with no label is a box a screen
   * reader cannot name, and a placeholder is no substitute — it vanishes at
   * the first keystroke.
   */
  label: string
  /**
   * An icon at the start of the box, before the value: Kanso's 20px icon,
   * in `ink-muted`. An icon drawn in `em` takes that size from the slot.
   */
  leadingIcon?: ReactNode
  /**
   * Renders the value in the mono face with tabular figures, for amounts and
   * other numbers meant to be compared down a column. The value runs left to
   * right whatever the page's direction, so a minus sign stays before the
   * digits under a right-to-left locale, and a phone shows the decimal
   * keypad. That keypad has no minus key on iOS or Android, so a field taking
   * negative amounts gives an `inputMode` of its own, which replaces it, or
   * is a `NumberField`, which picks a keypad for each platform.
   * @default false
   */
  numeric?: boolean
  /**
   * An example value, shown in `ink-muted` while the field is empty, as
   * Kanso's page draws it — "Ada Lovelace", say. It never stands in for the
   * label, which stays above the box: it vanishes at the first keystroke and
   * translation tools often skip it. Rules and instructions belong in
   * `description`.
   */
  placeholder?: string
  /** Text before the value on its line, in `ink-muted`. */
  prefix?: ReactNode
  /** Text after the value on its line, in `ink-muted`. */
  suffix?: ReactNode
  /**
   * An icon at the end of the box, after the value: Kanso's 20px trailing
   * icon, in `ink`. An icon drawn in `em` takes that size from the slot.
   *
   * It may be a control rather than a picture, such as an `IconButton` that
   * clears the field. A press on it is the button's own, where a press
   * anywhere else in the box focuses the input. The `xs` button is 32px
   * around its 20px icon, so an inline margin of -6px on each side puts the
   * icon where a bare one sits, and its target still reaches 48px.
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
 * A labelled single-line input, Kanso's text field: the label above a 48px
 * box with a 1px `outline` border, the value in `ink`, and a hint or an
 * error under it. Its value is React Aria's: pass `value` with
 * `onChange` to control it, or `defaultValue` to let it keep its own — and
 * `onChange` is handed the string, not the event. The call site's
 * `className` and `style` land on the field as a whole, which is the element
 * a layout positions.
 *
 * ```tsx
 * <TextField description="Supporting line" label="Label" />
 * ```
 *
 * The field's parts are props: `leadingIcon` and `trailingIcon` at the box's
 * ends, `prefix` and `suffix` on the value's line, and `characterCount`
 * opposite the supporting text, counting against `maxLength`. Material
 * Design's text field configurations, kept in Kanso's look. A trailing icon
 * that clears the field is an `IconButton` there, shown while the field
 * holds something:
 *
 * ```tsx
 * const [value, setValue] = useState('')
 *
 * <TextField
 *   label="Label"
 *   onChange={setValue}
 *   trailingIcon={
 *     value === '' ? undefined : (
 *       <IconButton aria-label="Clear" onPress={() => setValue('')}>
 *         <CloseIcon />
 *       </IconButton>
 *     )
 *   }
 *   value={value}
 * />
 * ```
 *
 * The box, label, input and message are drawn as every field in the library
 * draws them; this component is what React Aria's `TextField` puts around
 * them.
 */
function TextField({
  characterCount = false,
  characterLimitLabel,
  characterLimitReachedLabel,
  description,
  error,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  floatingLabel,
  inputRef,
  isDisabled = false,
  label,
  leadingIcon,
  numeric = false,
  placeholder,
  prefix,
  suffix,
  trailingIcon,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  variant,
  ...props
}: RefAttributes<HTMLDivElement> & TextFieldProps) {
  const validationBehavior = useFieldValidationBehavior()
  warnFieldDeprecations('TextField', floatingLabel, variant)

  return (
    <RACTextField
      // The decimal keypad for a numeric field, unless the call site names
      // another below.
      inputMode={numeric ? 'decimal' : undefined}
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
        <FieldInput
          leftToRight={numeric}
          numeric={numeric}
          placeholder={placeholder}
          prefix={prefix}
          ref={inputRef}
          suffix={suffix}
        />
      </FieldBox>
      <FieldMessage
        characterCount={characterCount}
        characterLimitLabel={characterLimitLabel}
        characterLimitReachedLabel={characterLimitReachedLabel}
        description={description}
        error={error}
        isDisabled={isDisabled}
        maxLength={props.maxLength}
      />
    </RACTextField>
  )
}

export type { TextFieldProps }

export default TextField
