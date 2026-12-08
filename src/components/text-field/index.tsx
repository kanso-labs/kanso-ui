'use client'

import type {
  FocusEvent,
  MouseEvent,
  ReactNode,
  Ref,
  RefAttributes,
  RefObject,
} from 'react'
import type { TextFieldProps as RACTextFieldProps } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef, useState } from 'react'
import { TextField as RACTextField } from 'react-aria-components'
import { flushSync } from 'react-dom'

import type { FieldVariant } from '../../field'

import { warnOnce } from '../../deprecation'
import { FieldBox, FieldInput, FieldMessage } from '../../field'
import { warnFieldDeprecations } from '../../field/deprecated'
import {
  fieldStyles,
  invalidFrom,
  useFieldValidationBehavior,
} from '../../field/root'
import { VisibilityGlyph, VisibilityOffGlyph } from '../../glyphs'
import { useMessages } from '../../i18n'
import { mergeRefs } from '../../render/ref'
import { mergeStatefulStyles } from '../../styles/merge'
import { sizing } from '../../tokens/design.tokens.stylex'
import IconButton from '../icon-button'

const styles = stylex.create({
  // The `xs` button is 32px around its 20px icon, 6px more on each side than
  // the icon alone, so it reaches 6px into the gap before it and the padding
  // after it, and its icon lands where a bare trailing icon sits — see
  // `trailingIcon`.
  toggle: {
    marginInline: `calc((${sizing.kansoIconMd} - ${sizing.kansoControlSm}) / 2)`,
  },
  // The guard around the toggle draws nothing: it is there for the press.
  toggleGuard: {
    display: 'contents',
  },
})

type PasswordToggleProps = {
  isDisabled: boolean
  label: string | undefined
  onChange: (shown: boolean) => void
  shown: boolean
}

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
   * Makes the field a one-time code of this many digits, the code a site
   * sends by text message or email to confirm a sign-in. The input takes
   * `autoComplete="one-time-code"`, which lets the phone offer a code it has
   * just received above its keyboard, the digit keypad, a `minLength` and
   * `maxLength` of the length and a `pattern` of that many digits, and the
   * `numeric` look, so the digits are mono, tabular and left to right in any
   * locale. Any of those the call site writes itself wins.
   *
   * What is typed or pasted goes in as the code's digits: a space or a
   * hyphen with them, as in "123 456" or "123-456", is dropped, so a code pasted
   * with its separator is not cut short by `maxLength` into the wrong one.
   * Anything else goes in as written. Once the reader has left the field, a
   * value that is not the code's length in digits shows "Enter the 6-digit
   * code" under it, in the I18nProvider's locale, after any `validate` of
   * the call site's own, which runs first.
   *
   * It is ignored on a password field: a code is read back, not kept
   * secret.
   */
  oneTimeCode?: number
  /**
   * Makes the field a password field with a button at its end that shows
   * and hides what was typed, as the text fields page's password field
   * draws it: an `xs` toggle whose eye is struck through while the password
   * is hidden. The toggle's `aria-pressed` says whether the password shows;
   * its name stays the same, `showPasswordLabel`.
   *
   * A pointer's press on it leaves focus, the caret and the selection in the
   * input, so a reader checking what they typed carries on typing. A
   * keyboard reaches it by Tab, after the input. While the password shows,
   * the input is plain text with spellcheck and autocorrect off, so what it
   * holds is not sent to a spelling service. `autoComplete` passes through
   * as written: `current-password` to sign in, `new-password` to set one.
   *
   * The button takes the trailing slot, so a `trailingIcon` beside it is not
   * drawn, and the field is a password field whatever `type` says; both warn
   * in development.
   * @default false
   */
  passwordToggle?: boolean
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
  /**
   * The name of the `passwordToggle` button, for a screen reader. Left out,
   * it is the words for it in the I18nProvider's locale — "Show password"
   * in English.
   */
  showPasswordLabel?: string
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

// What a `validate` returns, as React Aria reads it.
type ValidateResult = ReturnType<NonNullable<RACTextFieldProps['validate']>>

// Holds a pointer's press down on the toggle, so the browser does not move
// focus to it and away from the input: the caret, the selection and the
// on-screen keyboard all stay where they were. In the capture phase, since
// React Aria stops the press's propagation at the button. A keyboard reaches
// the button by Tab as it would any other, and keeps it.
function keepsFocus(event: MouseEvent) {
  event.preventDefault()
}

// What a one-time code puts on the input, for a code of `length` digits: the
// platform's own autofill for a code sent by text message, the digit keypad,
// and the length held both ways, so the field takes no more than the code
// and a short one is short to the browser, which is what a `native` form
// stops on. What the reader sees under the library's default `aria`
// validation is `codeValidation`'s message, since that validation reads no
// native validity.
function oneTimeCodeInput(length: number) {
  return {
    autoComplete: 'one-time-code',
    inputMode: 'numeric',
    maxLength: length,
    minLength: length,
    pattern: `[0-9]{${String(length)}}`,
  } as const
}

// The ways text arrives that a one-time code tidies: typed, pasted, and put
// in by the platform — a code a phone offers above its keyboard, or an
// autocorrection.
const CODE_INPUT_TYPES = new Set([
  'insertFromPaste',
  'insertReplacementText',
  'insertText',
])

// The check a one-time code adds to React Aria's validation, after the call
// site's own `validate`, whose error wins where it has one. An empty field is
// left to `isRequired`, and nothing is said until the reader has left the
// field once: a code is short at every keystroke until its last.
function codeValidation(
  length: number,
  message: string,
  left: boolean,
  validate: RACTextFieldProps['validate'],
) {
  return (value: string): ValidateResult => {
    const own = validate?.(value)
    if (isError(own)) {
      return own
    }
    if (
      !left ||
      value === '' ||
      (value.length === length && /^\d+$/u.test(value))
    ) {
      return own
    }
    return message
  }
}

// Whether what a `validate` returned is an error, as React Aria reads it: a
// message, or a list holding one.
function isError(result: ValidateResult) {
  if (typeof result === 'string') {
    return result !== ''
  }
  return Array.isArray(result) && result.length > 0
}

// Takes the spaces and hyphens out of what is about to go into a one-time
// code. A code pasted as "123 456" would otherwise reach `maxLength` with its
// separator and be cut to "123 45", the wrong code, with nothing to say so.
// Where what is left is digits, they are inserted here, no more of them than
// the length still allows, since `setRangeText` does not hold to
// `maxLength`, and an `input` event tells React and React Aria the value
// changed. Anything else is left to the browser, so the field's validation
// still says it is not a code. A normalised insert puts nothing on the
// browser's undo history and leaves what was there behind it, so undo
// stops at it.
function normalisesCode(event: InputEvent) {
  const input = event.target
  if (
    !(input instanceof HTMLInputElement) ||
    !CODE_INPUT_TYPES.has(event.inputType)
  ) {
    return
  }
  const text = event.data ?? event.dataTransfer?.getData('text/plain') ?? ''
  const digits = text.replaceAll(/[\s-]/gu, '')
  if (digits === text || !/^\d*$/u.test(digits)) {
    return
  }
  event.preventDefault()
  // A replacement goes where the selection is: a text control exposes no
  // target ranges, so `getTargetRanges()` has nothing to say where else.
  const start = input.selectionStart ?? input.value.length
  const end = input.selectionEnd ?? start
  const room =
    input.maxLength < 0
      ? digits.length
      : input.maxLength - (input.value.length - (end - start))
  const kept = digits.slice(0, Math.max(0, room))
  if (kept === '') {
    return
  }
  input.setRangeText(kept, start, end, 'end')
  input.dispatchEvent(
    new InputEvent('input', {
      bubbles: true,
      data: kept,
      inputType: event.inputType,
    }),
  )
}

// The button that shows and hides a password: an `xs` standard toggle in the
// trailing slot, the eye struck through while the password is hidden and
// open while it shows. One name, whichever it is — "Show password" — with
// `aria-pressed` saying whether it is on, which is how a toggle's state is
// told; a name that changed with it would say the opposite of `aria-pressed`
// half the time.
function PasswordToggle({
  isDisabled,
  label,
  onChange,
  shown,
}: PasswordToggleProps) {
  const messages = useMessages()
  return (
    <span onMouseDownCapture={keepsFocus} {...stylex.props(styles.toggleGuard)}>
      <IconButton
        aria-label={label ?? messages.showPassword}
        isDisabled={isDisabled}
        isSelected={shown}
        onChange={onChange}
        size="xs"
        {...stylex.props(styles.toggle)}
      >
        {shown ? <VisibilityGlyph /> : <VisibilityOffGlyph />}
      </IconButton>
    </span>
  )
}

// The toggle for the trailing slot. Built by a call rather than written at
// the prop, which is what react-perf's no-jsx-as-prop is after.
function passwordToggleOf(
  isDisabled: boolean,
  label: string | undefined,
  onChange: (shown: boolean) => void,
  shown: boolean,
) {
  return (
    <PasswordToggle
      isDisabled={isDisabled}
      label={label}
      onChange={onChange}
      shown={shown}
    />
  )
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
 * A password field takes `passwordToggle`, which draws that button for
 * itself, a show and hide toggle; a one-time code takes `oneTimeCode`, its
 * length, which sets up the input for a code sent by message:
 *
 * ```tsx
 * <TextField autoComplete="current-password" label="Password" passwordToggle />
 * <TextField label="Code" oneTimeCode={6} />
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
  oneTimeCode,
  passwordToggle = false,
  placeholder,
  prefix,
  showPasswordLabel,
  suffix,
  trailingIcon,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  variant,
  ...props
}: RefAttributes<HTMLDivElement> & TextFieldProps) {
  const validationBehavior = useFieldValidationBehavior()
  warnFieldDeprecations('TextField', floatingLabel, variant)
  warnConflicts(passwordToggle, oneTimeCode, trailingIcon, props.type)
  const input = useRef<HTMLInputElement>(null)
  const [shown, setShown] = usePasswordShown(input)
  const messages = useMessages()
  const [left, setLeft] = useState(false)
  const length =
    oneTimeCode === undefined || passwordToggle || props.type === 'password'
      ? undefined
      : oneTimeCode
  const code = length === undefined ? undefined : oneTimeCodeInput(length)
  const looksNumeric = numeric || code !== undefined
  useCodeNormalised(input, code !== undefined)

  // Once a one-time code has been left, its length is checked as it changes.
  const leaves = (event: FocusEvent<HTMLInputElement>) => {
    setLeft(true)
    props.onBlur?.(event)
  }
  // Emptying it starts it over, so a fresh code is not called short while
  // the reader types it, in the field's live region.
  const changes = (value: string) => {
    if (value === '') {
      setLeft(false)
    }
    props.onChange?.(value)
  }

  return (
    <RACTextField
      // The decimal keypad for a numeric field, unless the call site names
      // another below.
      inputMode={numeric ? 'decimal' : undefined}
      isDisabled={isDisabled}
      isInvalid={invalidFrom(error)}
      validationBehavior={validationBehavior}
      // A one-time code's input, under whatever the call site writes.
      {...code}
      {...props}
      {...(length === undefined
        ? null
        : {
            onBlur: leaves,
            onChange: changes,
            validate: codeValidation(
              length,
              messages.codeDigits(length),
              left,
              props.validate,
            ),
          })}
      // A password toggle's field is a password field, shown as text while
      // the toggle is on.
      {...(passwordToggle ? { type: shown ? 'text' : 'password' } : null)}
      {...mergeStatefulStyles(stylex.props(fieldStyles.root), props)}
    >
      <FieldBox
        isReadOnly={props.isReadOnly}
        isRequired={props.isRequired}
        label={label}
        leading={leadingIcon}
        trailing={
          passwordToggle
            ? passwordToggleOf(isDisabled, showPasswordLabel, setShown, shown)
            : trailingIcon
        }
      >
        <FieldInput
          leftToRight={looksNumeric}
          numeric={looksNumeric}
          placeholder={placeholder}
          prefix={prefix}
          ref={mergeRefs(input, inputRef ?? undefined)}
          suffix={suffix}
          // A shown password is plain text, which a browser would otherwise
          // spellcheck, and its enhanced spellcheck sends to a server.
          {...(passwordToggle
            ? { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }
            : null)}
        />
      </FieldBox>
      <FieldMessage
        characterCount={characterCount}
        characterLimitLabel={characterLimitLabel}
        characterLimitReachedLabel={characterLimitReachedLabel}
        description={description}
        error={error}
        isDisabled={isDisabled}
        // A code's own length is counted only beside a drawn count: said
        // alone, "Up to 6 characters" is a vaguer "6-digit code".
        maxLength={
          props.maxLength ?? (characterCount ? code?.maxLength : undefined)
        }
      />
    </RACTextField>
  )
}

// Listens for what is about to go into a one-time code's input, while the
// field is one. A native listener rather than React's `onBeforeInput`, which
// is built from older events and carries no `inputType`.
function useCodeNormalised(
  input: RefObject<HTMLInputElement | null>,
  isCode: boolean,
) {
  useEffect(() => {
    const element = input.current
    if (!isCode || element === null) {
      return undefined
    }
    element.addEventListener('beforeinput', normalisesCode)
    return () => {
      element.removeEventListener('beforeinput', normalisesCode)
    }
  }, [input, isCode])
}

/**
 * Whether the password shows, and the change of it. Changing an input's
 * `type` is not promised to keep its selection: Chromium keeps it, which is
 * where the tests run, so they cannot tell this apart from a browser doing it
 * itself. So the selection is read as the toggle turns and put back once the
 * input has its new type, where the input holds focus: a pointer's press
 * leaves it there, and the caret should be where the reader left it. The
 * change is flushed at once, rather than left to the next render, so the
 * selection goes back before anything else is painted.
 */
function usePasswordShown(input: RefObject<HTMLInputElement | null>) {
  const [shown, setShown] = useState(false)

  const change = (next: boolean) => {
    const element = input.current
    const start = element?.selectionStart ?? null
    const end = element?.selectionEnd ?? null
    const direction = element?.selectionDirection ?? 'none'
    flushSync(() => {
      setShown(next)
    })
    // Read from the input's own root, so an input inside a shadow root is
    // found there rather than as its host.
    const root = element?.getRootNode()
    const active =
      root instanceof Document || root instanceof ShadowRoot
        ? root.activeElement
        : null
    if (
      element !== null &&
      start !== null &&
      end !== null &&
      active === element
    ) {
      element.setSelectionRange(start, end, direction)
    }
  }

  return [shown, change] as const
}

// The combinations the two presets refuse. Each still draws something: the
// toggle wins over a trailing icon, since the slot holds one control, and a
// one-time code is left out of a password field, since a code is read back
// rather than kept secret.
function warnConflicts(
  passwordToggle: boolean,
  oneTimeCode: number | undefined,
  trailingIcon: ReactNode,
  type: string | undefined,
) {
  // A wrapper forwarding `null` draws nothing there, so it is not a conflict.
  if (passwordToggle && trailingIcon !== undefined && trailingIcon !== null) {
    warnOnce(
      'TextField:passwordToggle:trailingIcon',
      "TextField's passwordToggle takes the trailing slot, so its trailingIcon is not drawn; pass one or the other",
    )
  }
  if (passwordToggle && type !== undefined && type !== 'password') {
    warnOnce(
      'TextField:passwordToggle:type',
      `TextField's passwordToggle makes it a password field, so its type "${type}" is not used; leave type out`,
    )
  }
  if (oneTimeCode !== undefined && (passwordToggle || type === 'password')) {
    warnOnce(
      'TextField:oneTimeCode:password',
      "TextField's oneTimeCode is for a code read back from a message, not a password, so it is ignored on a password field",
    )
  }
}

export type { TextFieldProps }

export default TextField
