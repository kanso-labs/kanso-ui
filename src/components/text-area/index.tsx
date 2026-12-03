'use client'

import type { ReactNode, Ref, RefAttributes } from 'react'
import type { TextFieldProps as RACTextFieldProps } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { TextField as RACTextField } from 'react-aria-components'

import type { FieldVariant } from '../../field'

import { FieldBox, FieldMessage, FieldTextArea } from '../../field'
import { warnFieldDeprecations } from '../../field/deprecated'
import {
  fieldStyles,
  invalidFrom,
  useFieldValidationBehavior,
} from '../../field/root'
import { mergeStatefulStyles } from '../../styles/merge'

// Kanso's multiline text field, `textarea.k-field__input`: the same label,
// box, icons and message as TextField, holding a text area rather than an
// input. Kanso's page gives it 96px at least, with 12px above and below the
// text and 14px beside it, and lets the person drag it taller — which is the
// handle a field that does not `autosize` draws. One that does grows with
// its text instead, and has nothing to drag. The icons sit on the first
// line.
//
// Its own component rather than a prop of TextField, so `rows` and
// `autosize` stay off TextField's type and `numeric` stays off this one.

type TextAreaProps = Omit<
  RACTextFieldProps,
  'children' | 'isInvalid' | 'validationBehavior'
> & {
  /**
   * Whether the field grows with the text it holds, from `rows` up. `false`
   * keeps it at `rows`, scrolls the text inside, and lets the person drag
   * it taller, as Kanso's text area does.
   * @default true
   */
  autosize?: boolean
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
   * The problem with the current value, in words. Its presence is what puts
   * the field in its error state — the 2px `critical` border, the message
   * after its `error` icon, and `aria-invalid` all follow from it.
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
   * A ref to the field's own `<textarea>`, which is the element a call site
   * moves focus to — after a server's error, say. `ref` is the field as a
   * whole.
   */
  inputRef?: Ref<HTMLTextAreaElement>
  /**
   * What the field is for. Required rather than optional: a text area with
   * no label is a box a screen reader cannot name.
   */
  label: string
  /**
   * An icon at the start of the box, before the text: Kanso's 20px icon, in
   * `ink-muted`. An icon drawn in `em` takes that size from the slot.
   */
  leadingIcon?: ReactNode
  /**
   * An example value, shown in `ink-muted` while the field is empty, as
   * Kanso's page draws it — "Ada Lovelace", say. It never stands in for the
   * label, which stays above the box: it vanishes at the first keystroke and
   * translation tools often skip it. Rules and instructions belong in
   * `description`.
   */
  placeholder?: string
  /**
   * How many lines of text the field shows: the least it shows while it
   * grows, or all it shows when it does not.
   * @default 3
   */
  rows?: number
  /**
   * An icon at the end of the box, after the text: Kanso's 20px trailing
   * icon, in `ink`.
   * An icon drawn in `em` takes that size from the slot.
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
 * A labelled multi-line input. Its value is React Aria's: pass `value` with
 * `onChange` to control it, or `defaultValue` to let it keep its own — and
 * `onChange` is handed the string, not the event. The call site's
 * `className` and `style` land on the field as a whole, which is the element
 * a layout positions.
 *
 * The text fields page's configurations are props: `leadingIcon` and
 * `trailingIcon` at the box's ends, and `characterCount` opposite the
 * supporting text, counting against `maxLength`.
 *
 * The box, label, control and message are the field chrome in `src/field`,
 * shared with every other field; this component is what React Aria's
 * `TextField` puts around them.
 */
function TextArea({
  autosize = true,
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
  placeholder,
  rows = 3,
  trailingIcon,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  variant,
  ...props
}: RefAttributes<HTMLDivElement> & TextAreaProps) {
  const validationBehavior = useFieldValidationBehavior()
  warnFieldDeprecations('TextArea', floatingLabel, variant)

  return (
    <RACTextField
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
        multiline="area"
        trailing={trailingIcon}
      >
        <FieldTextArea
          autosize={autosize}
          placeholder={placeholder}
          ref={inputRef}
          rows={rows}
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

export type { TextAreaProps }

export default TextArea
