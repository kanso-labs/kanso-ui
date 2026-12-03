'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  TokenFieldProps as RACTokenFieldProps,
  TokenInputProps as RACTokenInputProps,
  TokenInputRenderProps,
  TokenRenderProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useId, useLayoutEffect, useRef } from 'react'
import {
  Token as RACToken,
  TokenField as RACTokenField,
  TokenInput as RACTokenInput,
  TokenFieldValue,
} from 'react-aria-components'

import type { FieldVariant } from '../../field'

import { chipLabel } from '../../chip'
import { tokenStyles } from '../../chip/styles'
import { FieldBox, FieldMessage } from '../../field'
import { warnFieldDeprecations } from '../../field/deprecated'
import { fieldStyles, invalidFrom } from '../../field/root'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStatefulStyles } from '../../styles/merge'
import { colors, typography } from '../../tokens/design.tokens.stylex'

// The chips page's input chips inside a text field: a field whose value is
// text with pills in it — a tag input, a mention field, a structured search
// box. The box, label, supporting line and error are the field chrome in
// `src/field`, shared with every other field; the pill is the chip module's
// in `src/chip`, shared with Chip and ChipGroup. What is here is React Aria's
// `TokenField` around them.
//
// The value is React Aria's `TokenFieldValue`, a list of text and token
// segments rather than a string, and this component does not wrap it. What
// counts as a token is the whole question a token field exists to answer — a
// hash tag, an @ mention, a chosen contact — and a wrapper would be a second
// place to decide it. The class is re-exported from the package so a call
// site can subclass it and override `tokenize`.
//
// Three things are worth knowing.
//
// **The editable area is not an input.** React Aria draws a contenteditable
// element, since a token cannot live inside an `<input>`. So the box is drawn
// `multiline` and grows with what it holds, from Kanso's 48px.
//
// **The box's whole height is the editable area.** A press anywhere in the
// box has to put the caret in the text, so the box is not covered by a press
// target the way Select's is; React Aria's own element fills the control's
// place and takes the press.
//
// **A token is drawn by the call site, or by this.** `renderToken` takes a
// segment and returns what the pill holds; without it the pill holds the
// segment's own text. Either way the pill is the page's, so a token here and
// a chip elsewhere cannot drift.
//
// The box, label and message are Kanso's field, the chrome every field
// shares; the tokens inside are drawn as chips. Disabled, the text takes the
// colour a disabled TextField's value does, Kanso's disabled content, and
// each token the disabled chip's content colour and outline, so the value
// fades with the label and the box. Both name `GrayText` under forced
// colours, since the mode greys a native disabled control by itself and
// neither is one.

// A token's pill is 32dp tall inside a body line of 24, so the control's
// line makes room for it or the pills overlap once the value wraps. Stated
// once because the control's floor and its line have to agree, and the
// clearance under the label is measured from it.
const TOKEN_LINE = '32px'

const styles = stylex.create({
  // The editable area: the input's type, wrapping rather than scrolling, and
  // tall enough for one line before anything is typed.
  //
  // Laid out as text rather than as a flex row. A flex container makes each
  // segment an item, which puts a gap either side of a space that is already
  // in the value and leaves the caret with nowhere to be between two of
  // them; the tokens are inline-flex already, so ordinary inline flow puts
  // them on the line and wraps them with the words around them.
  input: {
    boxSizing: 'border-box',
    color: colors.ink,
    display: 'block',
    fontFamily: typography.tBodyFont,
    fontSize: typography.tBodySize,
    fontWeight: typography.tBodyWeight,
    inlineSize: '100%',
    letterSpacing: typography.tBodyTracking,
    lineHeight: TOKEN_LINE,
    minBlockSize: TOKEN_LINE,
    // The box around it draws the focus indicator, so a second ring on the
    // control inside would be two treatments for one focus. It carries the
    // room above and below the control — `boxMultiline` in
    // src/field/styles.ts — so a padding here as well would double it.
    outlineStyle: 'none',
    // Wrapped text keeps its spaces, which is what makes a caret between two
    // of them land where it looks like it should.
    whiteSpace: 'pre-wrap',
  },
  // A token's own pill sits on the value's line rather than filling it, and
  // the caret has to be able to land either side of it.
  token: {
    verticalAlign: 'middle',
  },
})

type TokenFieldProps<T extends TokenFieldValue = TokenFieldValue> = {
  /** A function may compute the class from the field's render state. */
  className?: RACTokenFieldProps<T>['className']
  /**
   * A hint shown under the field. Replaced by `error` when there is one, so
   * the two never stack.
   */
  description?: string
  /**
   * The problem with the current value, in words. Its presence is what puts
   * the field in its error state — the 2px `critical` border and the
   * message after its `error` icon both
   * follow from it.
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
   * What the field is for. Required rather than optional: a field with no
   * label is a box a screen reader cannot name.
   */
  label: string
  /**
   * An icon at the start of the box, before the value: Kanso's 20px icon, in
   * `ink-muted`. An icon drawn in `em` takes that size from the slot.
   */
  leadingIcon?: ReactNode
  /**
   * What each token holds. Given a segment, return what to draw inside its
   * pill; without it the pill holds the segment's own text.
   */
  renderToken?: (segment: TokenSegment) => ReactNode
  /** A function may compute the style from the field's render state. */
  style?: RACTokenFieldProps<T>['style']
  /**
   * An icon at the end of the box, after the value: Kanso's 20px trailing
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
} & Omit<RACTokenFieldProps<T>, 'children' | 'className' | 'style'>

// One token, as React Aria hands it to the editable area's render function.
// Taken from that prop rather than imported, since the type lives in
// `react-stately`, which this package does not depend on directly.
type TokenSegment = Parameters<RACTokenInputProps['children']>[0]

// The editable area's class, from its render state. Built by a call rather
// than written inline at the prop, for the reason `changeHandler` gives.
function inputClassName({ isDisabled }: TokenInputRenderProps) {
  return (
    stylex.props(styles.input, isDisabled && kansoDisabled.colorContentGray)
      .className ?? ''
  )
}

// What each token draws. Built by a call rather than written inline at the
// prop, which is what react-perf's no-new-function-as-prop is after; the
// React Compiler memoises the result on its input.
// A token is the chip it looks like: unselected at rest, and the selected
// chip — Material's selected input chip — once the selection covers it. A
// click selects the whole token, since React Aria gives it
// `user-select: all`, and so does the keyboard's selection running across
// it; either way it is the token Backspace removes next, and this is what
// says so.
// Disabled comes last so it wins, since StyleX replaces a property whole.
function tokenClassName({ isDisabled, isSelected }: TokenRenderProps) {
  return (
    stylex.props(
      tokenStyles.base,
      focus.ring,
      isSelected ? tokenStyles.selected : tokenStyles.unselected,
      styles.token,
      isDisabled && tokenStyles.disabled,
      isDisabled &&
        (isSelected
          ? tokenStyles.disabledSelected
          : tokenStyles.disabledUnselected),
    ).className ?? ''
  )
}

function tokenContent(renderToken: TokenFieldProps['renderToken']) {
  return (segment: TokenSegment) => (
    <RACToken className={tokenClassName}>
      {chipLabel(
        renderToken === undefined ? segment.text : renderToken(segment),
      )}
    </RACToken>
  )
}

/**
 * A labelled field whose value is text with inline tokens — a tag input, a
 * mention field, a structured search box. Its value is React Aria's
 * `TokenFieldValue`: pass `value` with `onChange` to control it, or
 * `defaultValue` to let it keep its own.
 *
 * ```tsx
 * const [value, setValue] = useState(new TokenFieldValue([]))
 *
 * <TokenField label="Label" onChange={setValue} value={value} />
 * ```
 *
 * What counts as a token is the call site's: subclass `TokenFieldValue` and
 * override `tokenize`, which the package re-exports for that. `renderToken`
 * decides what each pill holds; without it, the segment's own text.
 *
 * The box, label, supporting line and error are the field chrome in
 * `src/field`, and the pill is the chip module's, shared with Chip and
 * ChipGroup.
 *
 * The call site's `className` and `style` land on the field as a whole,
 * which is the element a layout positions.
 */
function TokenField<T extends TokenFieldValue = TokenFieldValue>({
  description,
  error,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  floatingLabel,
  label,
  leadingIcon,
  renderToken,
  trailingIcon,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  variant,
  ...props
}: RefAttributes<HTMLDivElement> & TokenFieldProps<T>) {
  warnFieldDeprecations('TokenField', floatingLabel, variant)

  // The error, said to a screen reader. React Aria's token field wires up a
  // description slot and no error one, so it generates no error id and its
  // editable area is never told the message exists. The field names the
  // message itself and adds it to the area's `aria-describedby`, which React
  // Aria merges with the description's id and with any the call site passed.
  //
  // `aria-invalid` cannot take the same road: the token input filters it out
  // of the props it is given, so it is written onto the area once React Aria
  // has drawn it, and taken off again when the error goes.
  const errorId = useId()
  const invalid = invalidFrom(error) === true
  const describedBy =
    [props['aria-describedby'], invalid ? errorId : undefined]
      .filter(Boolean)
      .join(' ') || undefined
  const area = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (invalid) {
      area.current?.setAttribute('aria-invalid', 'true')
    } else {
      area.current?.removeAttribute('aria-invalid')
    }
  }, [invalid])

  return (
    <RACTokenField<T>
      {...props}
      aria-describedby={describedBy}
      {...mergeStatefulStyles(stylex.props(fieldStyles.root), props)}
    >
      <FieldBox
        // React Aria's `TextField` hands its group the field's disabled and
        // invalid state through context; its `TokenField` does not, so the
        // box is told outright or its label and its border never turn.
        isDisabled={props.isDisabled}
        isInvalid={invalidFrom(error)}
        isReadOnly={props.isReadOnly}
        label={label}
        leading={leadingIcon}
        multiline
        trailing={trailingIcon}
      >
        <RACTokenInput<T> className={inputClassName} ref={area}>
          {tokenContent(renderToken)}
        </RACTokenInput>
      </FieldBox>
      <FieldMessage
        description={description}
        error={error}
        errorId={errorId}
        isDisabled={props.isDisabled}
      />
    </RACTokenField>
  )
}

export type { TokenFieldProps, TokenSegment }

export default TokenField
