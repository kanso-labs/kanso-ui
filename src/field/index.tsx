import type {
  HTMLAttributes,
  InputEventHandler,
  ReactNode,
  Ref,
  RefAttributes,
} from 'react'
import type {
  ButtonProps,
  GroupProps,
  GroupRenderProps,
  InputProps,
  InputRenderProps,
  LabelProps,
  TextAreaProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { memo, useContext, useId } from 'react'
import {
  FieldError,
  FieldErrorContext,
  Group,
  GroupContext,
  Input,
  InputContext,
  Label,
  Button as RACButton,
  Text,
  TextArea,
  TextAreaContext,
  TextContext,
  useLocale,
  useSlottedContext,
  VisuallyHidden,
} from 'react-aria-components'

import { warnOnce } from '../deprecation'
import { ErrorGlyph } from '../glyphs'
import { useMessages } from '../i18n'
import { focus } from '../styles/focus'
import { kansoDisabled } from '../styles/kanso-disabled'
import { mergeStatefulStyles, mergeStyles } from '../styles/merge'
import { useCompactField } from './density'
import {
  focusesControl,
  forgetsCancelledPress,
  keepsPressedFocus,
} from './press'
import { useInsideForm } from './root'
import { fieldChromeStyles, groupStyles } from './styles'

// The chrome every field shares: the label above the box, the box with the
// control inside it, and the line of supporting text under it — Kanso's
// field, `k-field`, as its TextField and Select pages draw it. TextField drew
// all of it on its own until the coverage plan brought a dozen more fields,
// each of which would otherwise have written the same box a second time.
//
// Not a component of the library's own and not exported. Each field is still
// React Aria's field component — TextField, NumberField, DateField — and these
// are the parts it renders inside, which is what keeps the label association,
// the description and error wiring, and validation on React Aria's side.
//
// At Kanso's compact density — a field in a `Toolbar` — the same parts draw
// the box 40px tall in `t-body-small`, with the label inside it before the
// value, "Sort: Newest", and nothing above it. The label is still the
// control's name. The description under the box is drawn for assistive
// technology alone and is still the control's description; an error is drawn
// under the box while there is one. See ./density.ts.

type FieldBoxProps = {
  children?: ReactNode
  /**
   * Whether the field holds focus somewhere the box cannot see, so the box
   * draws its focused state — the ring and the `ink` border — without focus
   * inside it. A select's open list is the case: opening it moves focus into
   * the list, on an overlay outside the box, and left to `:focus-within`
   * the box went back to rest while its list was open.
   * @default false
   */
  isFocused?: boolean
  /**
   * Whether the field can be focused and read but not changed, which draws
   * the box on `surface-sunken`. React Aria hands a field's group its
   * disabled and invalid states, and not this one, so the field passes it.
   * @default false
   */
  isReadOnly?: boolean
  /**
   * Whether the field must be filled, which marks its label with an
   * asterisk. The field passes its own `isRequired` on, since the group the
   * box is reports none.
   * @default false
   */
  isRequired?: boolean
  /** What the field is for, drawn above the box. */
  label: string
  /** An icon at the start of the box, before the control. */
  leading?: ReactNode
  /**
   * Whether the box takes its height from the control inside it, from
   * Kanso's 48px: a token field's. `'area'` is a text area's, 96px at least,
   * as Kanso's page gives it whatever `rows` asks for.
   * @default false
   */
  multiline?: 'area' | boolean
  /**
   * The box's own element. A field whose box is what something else is
   * anchored to needs it — a select's list is positioned against the box and
   * takes its width from it, which is what makes the two the same width.
   */
  ref?: Ref<HTMLDivElement>
  /** An icon at the end of the box, after the control. */
  trailing?: ReactNode
  /**
   * A press target covering the whole box, for a field whose box opens
   * something rather than taking a keystroke — {@link FieldTrigger}. Drawn
   * in the box itself rather than in the column the control sits in, so the
   * padding and the icons open it too.
   */
  trigger?: ReactNode
} & Omit<GroupProps, 'children'>

// `prefix` is also an HTML attribute — the RDFa one, which nothing here
// wants — and React's element types carry it as a string, so it is left out
// of the props taken from React Aria to make room for the affix.
type FieldInputProps = Omit<InputProps, 'prefix'> & {
  /**
   * Runs the value left to right whatever the page's direction, still at the
   * start of the line, for a number the user types: under a right-to-left
   * page a leading minus otherwise lands after the digits.
   * @default false
   */
  leftToRight?: boolean
  /**
   * Renders the value in the mono face with tabular figures, for amounts and
   * other numbers meant to be compared down a column.
   * @default false
   */
  numeric?: boolean
  /** Text before the value on its line, in `ink-muted`. */
  prefix?: ReactNode
  /** Text after the value on its line, in `ink-muted`. */
  suffix?: ReactNode
}

// Flags rather than React Aria's render state, which is a new object on
// every render of the field — one per keystroke — so a label handed it
// re-rendered with every character, though its colour changes only when one
// of these does.
type FieldLabelProps = {
  /**
   * Whether the field is disabled, which fades the label.
   * @default false
   */
  isDisabled?: boolean
  /**
   * Whether the field is invalid, which colours a group's legend in
   * `critical`. A field's label above its box keeps its colour, as Kanso's
   * TextField page draws it; the box and the message say the error.
   * @default false
   */
  isInvalid?: boolean
  /**
   * Whether the field must be filled, which ends the label in an asterisk in
   * the label's own colour.
   * @default false
   */
  isRequired?: boolean
  /**
   * Where the label sits. `field` is above a field's box, in Kanso's
   * `t-label`. `group` is above a group of controls, in Material Design's
   * label-large, for the groups that have not moved to Kanso. `legend` is
   * the same place in Kanso's legend type and colour, for the selection
   * family. `inline` is inside a compact field's box, before its value, and
   * takes its type from what holds it there — see `FieldBox`.
   * @default 'field'
   */
  variant?: FieldLabelVariant
} & LabelProps

type FieldLabelVariant = 'field' | 'group' | 'inline' | 'legend'

interface FieldMessageProps {
  /**
   * Whether to count the characters the control holds at the end of the
   * line, against `maxLength` where there is one. The count is read off the
   * field's own input or text area context, and written in the locale's
   * digits and grouping.
   * @default false
   */
  characterCount?: boolean
  /**
   * How the limit is said to a screen reader, where there is a `maxLength`.
   * It is read with the field on focus rather than as the value changes, so
   * it names the limit and not what is left of it. Left out, it is the
   * sentence for it in the I18nProvider's locale — "Up to 20 characters" in
   * English, singular for a limit of one.
   */
  characterLimitLabel?: string | undefined
  /**
   * What a screen reader is told once the length reaches `maxLength`, where
   * the count is drawn. It is said as the limit starts refusing keystrokes,
   * and again only once the length has dropped below the limit and reached
   * it anew. Left out, it is the sentence for it in the I18nProvider's
   * locale — "Character limit reached" in English.
   */
  characterLimitReachedLabel?: string | undefined
  /**
   * A hint shown under the field. Replaced by `error` when there is one, so
   * the two never stack.
   */
  description?: string | undefined
  /** The problem with the current value, in words. */
  error?: string | undefined
  /**
   * The id the error takes, for a field that points `aria-describedby` at it
   * itself because its React Aria component generates no error id of its
   * own. Used only where the message is written out rather than slotted.
   */
  errorId?: string | undefined
  /**
   * Whether the line starts in from its column as the label of the control
   * beside it does: `true` by the 2px a checkbox's or a radio's label holds,
   * `'wide'` by the 12px a switch's does. For a selection control's line,
   * which sits in the label's column rather than under a box. Such a line
   * also fades in Kanso's disabled content, as the label beside it does.
   * @default false
   */
  indent?: 'wide' | boolean
  /**
   * Whether the line sits under a field's box, 6px below it as Kanso's page
   * spaces the label above it. Off for a group of controls, whose line sits
   * closer to the last of them.
   * @default true
   */
  inset?: boolean
  /**
   * Whether the field is disabled, which fades the description to the
   * colour its disabled label takes. An error keeps its own colour.
   * @default false
   */
  isDisabled?: boolean
  /** The limit the count is shown against. */
  maxLength?: number | undefined
  /**
   * Whether an empty line is kept inside a `Form`, where a message can
   * arrive after the fact. Off for a field no message can reach — a
   * checkbox in a group, whose group owns the one line — which would
   * otherwise keep a line nothing will ever fill.
   * @default true
   */
  reserve?: boolean
}

type FieldTextAreaProps = TextAreaProps & {
  /**
   * Whether the control grows with the text it holds, from the rows it asks
   * for. Off, it keeps its rows and scrolls.
   * @default false
   */
  autosize?: boolean
}

type FieldTriggerProps = ButtonProps

type FieldValueProps = HTMLAttributes<HTMLElement> & {
  /**
   * Whether the field is disabled, which fades the value or the placeholder
   * to Kanso's disabled content. The value sets its own colour, so the
   * column's faded one does not reach it by inheritance.
   * @default false
   */
  isDisabled?: boolean
  /**
   * Whether nothing has been chosen yet, so what is drawn is the placeholder
   * rather than a value.
   * @default false
   */
  isPlaceholder?: boolean
}

/**
 * The two looks Material Design's text fields came in, which Kanso's single
 * field replaces: every field draws the same bordered box whichever is
 * given, and the `variant` prop that takes it is deprecated on every field.
 * @deprecated Every field draws Kanso's bordered box; leave `variant` out.
 */
type FieldVariant = 'filled' | 'outlined'

// Written as calls rather than function literals at the prop, which is what
// react-perf's no-new-function-as-prop is after; the React Compiler memoises
// each result on its inputs.
function boxContent(
  children: ReactNode,
  inlineLabel: ReactNode,
  leading: ReactNode,
  trailing: ReactNode,
  trigger: ReactNode,
  baseline: boolean,
) {
  return (state: GroupRenderProps) => (
    <>
      {trigger}
      {leading === undefined ? null : (
        <span
          {...stylex.props(
            fieldChromeStyles.icon,
            fieldChromeStyles.iconLeading,
            state.isDisabled && kansoDisabled.colorContentGray,
          )}
        >
          {leading}
        </span>
      )}
      {inlineLabel}
      <div
        {...stylex.props(
          fieldChromeStyles.column,
          baseline && fieldChromeStyles.inlineBaseline,
          state.isDisabled && kansoDisabled.colorContentGray,
        )}
      >
        {children}
      </div>
      {trailing === undefined ? null : (
        <span
          {...stylex.props(
            fieldChromeStyles.icon,
            fieldChromeStyles.iconTrailing,
            state.isDisabled && kansoDisabled.colorContentGray,
          )}
        >
          {trailing}
        </span>
      )}
    </>
  )
}

function boxStyles(
  compact: boolean,
  isFocused: boolean,
  isReadOnly: boolean,
  multiline: 'area' | boolean,
  leading: boolean,
  trailing: boolean,
  trigger: boolean,
) {
  return (state: GroupRenderProps) => {
    const invalid = state.isInvalid && !state.isDisabled
    return stylex.props(
      fieldChromeStyles.box,
      focus.kansoFieldRing,
      // Each side's padding less the pixel an error's border takes, so the
      // value and the icons stay where they are as the border thickens.
      invalid && fieldChromeStyles.boxPaddedError,
      leading &&
        (invalid
          ? fieldChromeStyles.boxLeadingError
          : fieldChromeStyles.boxLeading),
      trailing &&
        (invalid
          ? fieldChromeStyles.boxTrailingError
          : fieldChromeStyles.boxTrailing),
      trigger && fieldChromeStyles.boxTrigger,
      isFocused && fieldChromeStyles.boxFocused,
      isFocused && focus.kansoFieldRingVisible,
      invalid && fieldChromeStyles.boxError,
      compact &&
        (invalid
          ? fieldChromeStyles.boxCompactError
          : fieldChromeStyles.boxCompact),
      // After the error, whose block padding is a single line's: a text
      // area pads its text by its own measure.
      multiline !== false && fieldChromeStyles.boxMultiline,
      multiline !== false && compact && fieldChromeStyles.boxMultilineCompact,
      multiline === 'area' && fieldChromeStyles.boxArea,
      multiline === 'area' && compact && fieldChromeStyles.boxAreaCompact,
      multiline === 'area' &&
        (invalid
          ? fieldChromeStyles.boxMultilineAreaError
          : fieldChromeStyles.boxMultilineArea),
      isReadOnly && fieldChromeStyles.boxReadOnly,
      state.isDisabled && fieldChromeStyles.boxDisabled,
      state.isDisabled && kansoDisabled.borderContainerGray,
    )
  }
}

/**
 * The control's `onInput`, which also commits the field's validation while it
 * shows an error, so an edit that fixes the value clears the error as it is
 * typed rather than once focus leaves.
 *
 * React Aria commits a field's validation — the moment a server's error is
 * cleared, or the browser's own is checked again — on the control's native
 * `change` event, and a text control fires that only on blur. So a reader
 * typing the fix saw the error, red and `aria-invalid`, until they tabbed
 * away from a value that was already right. Re-dispatching `change` on input
 * is what commits early, through React Aria's own listener.
 *
 * Only while the field is invalid. A valid field still commits on blur, so
 * nothing new is flagged in the middle of typing a value: an error is shown
 * late and taken back early. React's `onChange` does not run a second time
 * for it, since the value it tracks has not moved since the input.
 */
function commitWhileInvalid<E extends HTMLElement>(
  isInvalid: boolean,
  onInput: InputEventHandler<E> | undefined,
): InputEventHandler<E> {
  return (event) => {
    onInput?.(event)
    if (isInvalid) {
      event.currentTarget.dispatchEvent(new Event('change', { bubbles: true }))
    }
  }
}

/**
 * A field's label above its box, and the box a control sits in. The box is
 * React Aria's `Group`, so the field around it hands down `isDisabled` and
 * `isInvalid` through context and the box reports focus within it as render
 * state. A field that provides no group context — one built on a button
 * rather than an input — passes the two states itself.
 *
 * The label is outside the box, where Kanso's page puts it, so it reads the
 * disabled state off the same context the box does rather than off the box's
 * render state. Not every field fills that context with `isDisabled`:
 * React Aria's `NumberField`, `DatePicker` and `DateRangePicker` hand their
 * group the props their hooks wrote for it, which say `aria-disabled` alone
 * — React Aria's `Group` derives its own state from that, so the label does
 * too, and those fields pass `isDisabled` outright as well.
 *
 * At the compact density the label is drawn inside the box, before the
 * value, still React Aria's `Label` and so still the control's name — the
 * words a reader sees are the words they hear. The value is the part that
 * is cut short when the box is narrow, never the label. The field's
 * placeholder is never made to stand in for it.
 */
function FieldBox({
  children,
  isFocused = false,
  isReadOnly = false,
  isRequired = false,
  label,
  leading,
  multiline = false,
  trailing,
  trigger,
  ...props
}: FieldBoxProps) {
  const group = useSlottedContext(GroupContext)
  const isDisabled =
    props.isDisabled ?? group?.isDisabled ?? isTrue(group?.['aria-disabled'])
  const compact = useCompactField()
  const messages = useMessages()

  const boxLabel = (
    <BoxLabel
      isDisabled={isDisabled}
      isRequired={isRequired}
      variant={compact ? 'inline' : 'field'}
    >
      {label}
    </BoxLabel>
  )

  return (
    <>
      {compact ? null : boxLabel}
      <Group
        {...props}
        // A box with a press target of its own has it covering the box, so it
        // is only a box without one that answers a press itself, and keeps
        // the control that press focused through the click it ends in.
        onClick={
          trigger === undefined
            ? keepsPressedFocus(props.onClick)
            : props.onClick
        }
        onPointerCancel={
          trigger === undefined
            ? forgetsCancelledPress(props.onPointerCancel)
            : props.onPointerCancel
        }
        onPointerDown={
          trigger === undefined
            ? focusesControl(props.onPointerDown)
            : props.onPointerDown
        }
        {...mergeStatefulStyles(
          boxStyles(
            compact,
            isFocused,
            isReadOnly,
            multiline,
            leading !== undefined,
            trailing !== undefined,
            trigger !== undefined,
          ),
          props,
        )}
      >
        {boxContent(
          children,
          compact ? (
            <span
              {...stylex.props(
                fieldChromeStyles.inlineLabel,
                multiline !== false && fieldChromeStyles.inlineBaseline,
                isDisabled && kansoDisabled.colorContentGray,
              )}
            >
              {boxLabel}
              {/*
                Beside the label rather than in it, and hidden, so the label's
                words alone are the control's name and the label's text — a
                test finding the field by its label finds it as it would
                anywhere else. The colon is how the box reads.
              */}
              <span aria-hidden="true">{messages.labelSeparator}</span>
            </span>
          ) : null,
          leading,
          trailing,
          trigger,
          compact && multiline !== false,
        )}
      </Group>
    </>
  )
}

/**
 * A field's text control, in a {@link FieldBox} or on its own. React Aria's
 * `Input`, which takes its label association, value and validation from the
 * field around it and reports its disabled state as render state.
 *
 * A prefix or a suffix describes the control, ahead of its description and
 * error, so a reader hears the unit or currency the value is read against —
 * as a sighted one sees it beside the value. As bare text beside the input
 * it was in no name and no description, and a reader heard the label alone.
 */
function FieldInput({
  leftToRight = false,
  numeric = false,
  prefix,
  suffix,
  ...props
}: FieldInputProps & RefAttributes<HTMLInputElement>) {
  const compact = useCompactField()
  const validation = useContext(FieldErrorContext)
  const prefixId = useId()
  const suffixId = useId()
  // React Aria hands the input its description and error ids through this
  // context, and a prop written on the input replaces them rather than
  // joining them, so they are read here and written back after the affixes.
  const field = useSlottedContext(InputContext)
  const describedBy = idsOf(
    prefix === undefined ? undefined : prefixId,
    suffix === undefined ? undefined : suffixId,
    field?.['aria-describedby'],
    props['aria-describedby'],
  )

  const control = (
    <Input
      {...props}
      aria-describedby={describedBy}
      onInput={commitWhileInvalid(
        validation?.isInvalid ?? false,
        props.onInput,
      )}
      {...mergeStatefulStyles(
        (state: InputRenderProps) =>
          stylex.props(
            fieldChromeStyles.input,
            compact && fieldChromeStyles.inputCompact,
            numeric && fieldChromeStyles.numeric,
            leftToRight && fieldChromeStyles.leftToRight,
            state.isDisabled && kansoDisabled.colorContentGray,
            state.isDisabled && kansoDisabled.placeholderContent,
          ),
        props,
      )}
    />
  )

  if (prefix === undefined && suffix === undefined) {
    return control
  }

  return (
    <span {...stylex.props(fieldChromeStyles.affixLine)}>
      {prefix === undefined ? null : (
        <span
          id={prefixId}
          {...stylex.props(
            fieldChromeStyles.affix,
            compact && fieldChromeStyles.inputCompact,
          )}
        >
          {prefix}
        </span>
      )}
      {control}
      {suffix === undefined ? null : (
        <span
          id={suffixId}
          {...stylex.props(
            fieldChromeStyles.affix,
            compact && fieldChromeStyles.inputCompact,
          )}
        >
          {suffix}
        </span>
      )}
    </span>
  )
}

/**
 * A date or a time's segments, in a {@link FieldBox}: React Aria's
 * `DateInput`, or the group holding a range's two. This is what carries the
 * control's type and its place on the line, as {@link FieldValue} does for a
 * value that was chosen.
 *
 * The line is never narrower than its segments, and the field grows to hold
 * it rather than clipping the value, since a date read in part reads wrong —
 * see `segments` in ./styles.ts.
 */
function FieldSegments({ children }: { children: ReactNode }) {
  const compact = useCompactField()
  return (
    <span
      // What the column and the field's root hold their width to.
      data-field-segments=""
      {...stylex.props(
        fieldChromeStyles.input,
        compact && fieldChromeStyles.inputCompact,
        fieldChromeStyles.segments,
        compact && fieldChromeStyles.segmentsCompact,
      )}
    >
      {children}
    </span>
  )
}

/**
 * A field's multi-line text control, in a {@link FieldBox} drawn `multiline`.
 * React Aria's `TextArea`, with the same label association, value and
 * validation {@link FieldInput} takes from the field around it.
 *
 * Given `autosize` it grows with its text from the rows it asks for. The
 * value it grows to fit is read off the field's context rather than
 * measured: the box holds a hidden replica of it in the control's own type,
 * in the same grid cell as the control, and the cell is as tall as whichever
 * of the two is taller. Without it the person can drag it taller, as Kanso's
 * text area allows.
 */
function FieldTextArea({
  autosize = false,
  ...props
}: FieldTextAreaProps & RefAttributes<HTMLTextAreaElement>) {
  const compact = useCompactField()
  const context = useSlottedContext(TextAreaContext)
  const validation = useContext(FieldErrorContext)
  const value = typeof context?.value === 'string' ? context.value : ''

  const control = (
    <TextArea
      {...props}
      onInput={commitWhileInvalid(
        validation?.isInvalid ?? false,
        props.onInput,
      )}
      {...mergeStatefulStyles(
        (state: InputRenderProps) =>
          stylex.props(
            fieldChromeStyles.input,
            compact && fieldChromeStyles.inputCompact,
            fieldChromeStyles.textArea,
            autosize && fieldChromeStyles.textAreaAutosize,
            autosize && fieldChromeStyles.autosizeCell,
            state.isDisabled && kansoDisabled.colorContentGray,
            state.isDisabled && kansoDisabled.placeholderContent,
          ),
        props,
      )}
    />
  )

  if (!autosize) {
    return control
  }

  // A trailing space keeps a final line break of the value as a line of the
  // replica, which is how the control renders it.
  return (
    <div {...stylex.props(fieldChromeStyles.autosize)}>
      {control}
      <div
        aria-hidden="true"
        {...stylex.props(
          fieldChromeStyles.input,
          compact && fieldChromeStyles.inputCompact,
          fieldChromeStyles.replica,
          fieldChromeStyles.autosizeCell,
        )}
      >
        {value}{' '}
      </div>
    </div>
  )
}

/**
 * The press target over a {@link FieldBox} whose whole surface opens
 * something — a select's list, a picker's calendar. React Aria's `Button`,
 * which takes the trigger's props from the field around it through context.
 *
 * It covers the box rather than sitting on its value's line, so the box's
 * own padding opens the field too. It draws nothing: the box already carries
 * the border and the focus ring, and the ring shows while this has focus
 * because it follows focus within.
 */
function FieldTrigger(props: FieldTriggerProps) {
  return (
    <RACButton
      {...props}
      {...mergeStatefulStyles(stylex.props(fieldChromeStyles.trigger), props)}
    />
  )
}

/**
 * A field's value where it was chosen rather than typed, in a
 * {@link FieldBox}. Put React Aria's own element inside it — a select's
 * `SelectValue` — and this is what carries the input's type and its place on
 * the line, truncating rather than wrapping. A date or a time is typed,
 * segment by segment, and takes {@link FieldSegments} instead.
 *
 * The wrapper is the styled one rather than React Aria's element, because
 * this is the box's flex item: styling the element inside instead left it
 * sizing itself against a parent that had already shrink-wrapped to it.
 *
 * `isPlaceholder` says nothing has been chosen, which takes `ink-muted`, as
 * an input's placeholder does, and `isDisabled` fades either to the disabled
 * content, as an input's own disabled state does.
 */
function FieldValue({
  isDisabled = false,
  isPlaceholder = false,
  ...props
}: FieldValueProps) {
  const compact = useCompactField()
  return (
    <span
      {...props}
      {...mergeStyles(
        stylex.props(
          fieldChromeStyles.input,
          compact && fieldChromeStyles.inputCompact,
          fieldChromeStyles.value,
          isPlaceholder && fieldChromeStyles.valuePlaceholder,
          isDisabled && kansoDisabled.colorContentGray,
        ),
        props,
      )}
    />
  )
}

/**
 * Element ids as one `aria-describedby`, in the order given, leaving out any
 * that are missing or already named — a list of several ids is split, since
 * the same one can arrive from the field and from the call site both — and
 * undefined when none are left, so the attribute is dropped rather than
 * written empty.
 */
function idsOf(...lists: (string | undefined)[]) {
  const ids = new Set(lists.flatMap((list) => list?.split(' ') ?? []))
  ids.delete('')
  return ids.size === 0 ? undefined : [...ids].join(' ')
}

// Whether an ARIA boolean attribute is set, in either of the forms React
// accepts for one.
function isTrue(value: 'false' | 'true' | boolean | undefined) {
  return value === true || value === 'true'
}

// The asterisk after a required field's label. Hidden from assistive
// technology: the control already says it is required, and read out as well
// the label would end in "star". It is in the label rather than beside it,
// so it takes the label's colour with it.
//
// A space before it, inside the hidden span so the name stays the label
// alone: run straight onto the last letter, it read as part of the word —
// "Headline*". A no-break space, so a label that wraps never leaves the
// asterisk alone on a line of its own.
const REQUIRED_MARK = <span aria-hidden="true">{'\u00A0*'}</span>

/**
 * The error's words after Kanso's `error` icon, for React Aria's
 * `FieldError`, which hands its children the field's validation: the message
 * the field was given, or whatever errors its validation carries — a
 * `Form`'s from a server, or the browser's own — joined as React Aria joins
 * them. Nothing at all where there are no words, so an icon is never drawn
 * alone.
 */
function errorContent(error: string | undefined) {
  return (validation: { validationErrors: string[] }) => (
    <ErrorWords>{error ?? validation.validationErrors.join(' ')}</ErrorWords>
  )
}

/**
 * Kanso's `error` icon before the message, 16px and `critical`: the shape
 * that says "error" without the colour. Hidden from the tree, since the
 * words after it are what a reader needs.
 */
function ErrorWords({ children }: { children: ReactNode }) {
  if (children === undefined || children === null || children === '') {
    return null
  }
  return (
    <>
      <ErrorGlyph {...stylex.props(fieldChromeStyles.messageErrorIcon)} />
      <span>{children}</span>
    </>
  )
}

/**
 * A field's label: its colour, and its type by `variant`. React Aria's
 * `Label`, which the field around it associates with its control through
 * context.
 */
function FieldLabel({
  children,
  isDisabled = false,
  isInvalid = false,
  isRequired = false,
  variant = 'field',
  ...props
}: FieldLabelProps) {
  return (
    <Label
      {...props}
      {...mergeStyles(
        stylex.props(
          fieldChromeStyles.label,
          variant === 'field' && fieldChromeStyles.fieldLabel,
          variant === 'group' && groupStyles.label,
          variant === 'legend' && groupStyles.kansoLabel,
          variant !== 'field' && isInvalid && fieldChromeStyles.labelError,
          isDisabled && kansoDisabled.colorContentGray,
        ),
        props,
      )}
    >
      {children}
      {isRequired ? REQUIRED_MARK : null}
    </Label>
  )
}

// The label above a box, skipped while its props hold. The box reads React
// Aria's group context, which a field hands down anew on every keystroke,
// so it renders once a character; the label it draws changes with none of
// that, and before this it rendered once a character too.
const BoxLabel = memo(FieldLabel)

/**
 * The line under a field: the error while there is one, the description
 * otherwise. The error goes through React Aria's `FieldError`, which renders
 * only while the field is invalid and falls back to whatever validation
 * errors the field carries when no message is given — which is how a `Form`
 * with server-side errors, or the browser's own, reaches it without any
 * field changing. The description steps aside for those too, which is what
 * the field's validation state is read for.
 */
function FieldMessage({
  characterCount = false,
  characterLimitLabel,
  characterLimitReachedLabel,
  description,
  error,
  errorId,
  indent = false,
  inset = true,
  isDisabled = false,
  maxLength,
  reserve = true,
}: FieldMessageProps) {
  const validation = useContext(FieldErrorContext)
  const invalid = error !== undefined || (validation?.isInvalid ?? false)
  const { locale } = useLocale()
  const messages = useMessages()
  const input = useSlottedContext(InputContext)
  const textArea = useSlottedContext(TextAreaContext)
  const insideForm = useInsideForm()
  const compact = useCompactField()
  // Read directly rather than through `useSlottedContext`, which throws for
  // a missing slot exactly as `Text` does — the throw is the thing being
  // avoided. What it is for is below, at `written`.
  const text = useContext(TextContext)

  // The limit, in words, for the description React Aria reads out with the
  // field. `maxLength` alone reaches the control as the native attribute,
  // which is not reliably announced, and the count beside the message is
  // hidden — so without this a reader is never told there is a limit.
  const limit =
    maxLength === undefined
      ? undefined
      : (characterLimitLabel ?? messages.characterLimit(maxLength))

  const hidden =
    limit === undefined ? null : (
      <VisuallyHidden elementType="span">
        <Text slot="description">{limit}</Text>
      </VisuallyHidden>
    )

  // Nothing to say: the field ends at its control. Inside a form the line is
  // drawn anyway, empty, since a form is where a message appears after the
  // fact — a server's answer, or the browser's own on submit — and every
  // field below this one would otherwise move by the line's height when it
  // does.
  //
  // Outside one the line is still there, collapsed out of the flow so the
  // field is no taller for it, because it holds the live region below: a
  // region has to be in the document before the error it announces arrives,
  // and one mounted with its text already in it is not read out. A limit to
  // announce rides in it the same way, rather than drawing the line for
  // something nobody can see.
  // At the compact density the line under a field's box is drawn for
  // assistive technology alone while the field is valid, since a bar has no
  // room under a control: the description is still the control's
  // description. An error is drawn, since one told to a screen reader alone
  // fails WCAG 3.3.1 for everyone reading the screen, so the bar grows by the
  // line while the field is invalid and no longer. A selection control's
  // line, beside rather than under a box, is drawn as ever.
  const underCompactBox = compact && inset && indent === false
  const hiddenLine = underCompactBox && !invalid
  // A sighted reader never sees that description, so a call site that wrote
  // an instruction there ("Use mm/dd/yyyy") has lost it for everyone but a
  // screen reader's user, which risks WCAG 3.3.2. Said once in development.
  if (underCompactBox && description !== undefined) {
    warnOnce(
      'compact-field-description',
      'a field in a Toolbar draws its description for assistive technology alone, so a sighted reader never sees it. Leave the description off a field in a bar, moving an instruction into its label or out of the bar, or pass fieldDensity="comfortable" to the Toolbar to draw it under the box.',
    )
  }

  const collapsed =
    !hiddenLine &&
    !invalid &&
    description === undefined &&
    !characterCount &&
    !(insideForm && reserve)

  const value = input?.value ?? textArea?.value ?? ''
  const length = String(value).length

  const hint = invalid ? undefined : description

  // The moment the limit starts discarding keystrokes, which neither the
  // hidden count nor the limit said on focus can tell a reader: typing past
  // it echoes nothing and adds nothing. Said only beside a drawn count, since
  // it is the spoken half of that count reaching its limit.
  //
  // The region is in the document from the start, empty, because one mounted
  // with its text already in it is not read out. It fills as the length
  // reaches the limit and empties as it drops below, so a reader hears it
  // once each time the limit is reached rather than on every refused key.
  const reached =
    characterCount && maxLength !== undefined && length >= maxLength
      ? (characterLimitReachedLabel ?? messages.characterLimitReached)
      : null

  // One slotted description, never two. React Aria hands every element in
  // its description slot the same generated id, so a second one puts a
  // duplicate id in the document and axe fails the story. The limit rides
  // inside the hint where there is one, and carries the whole slot where
  // there is not — hidden either way, since the count already draws it.
  //
  // Hidden by clipping rather than by leaving it out of the row, and the
  // difference is a gap: the row is a flex line with 16dp between its parts,
  // and an element with no width is still a part. Clipping takes it out of
  // flow, so a field with a limit and no hint has the line it had before.
  const described =
    hint === undefined ? (
      hidden
    ) : (
      <Text
        slot="description"
        {...stylex.props(
          fieldChromeStyles.message,
          // Faded in Kanso's disabled content, as the label it explains is:
          // `GrayText` under forced colours under a field's box, which the
          // mode does not grey for itself, and left to the mode beside a
          // selection control, whose label is left to it too.
          isDisabled &&
            (indent === false
              ? kansoDisabled.colorContentGray
              : kansoDisabled.colorContent),
        )}
      >
        {hint}
        {limit === undefined ? null : (
          // The space is load-bearing: a description is read as the text
          // content of one element, and two spans run together without it.
          <VisuallyHidden elementType="span">{` ${limit}`}</VisuallyHidden>
        )}
      </Text>
    )

  // Outside a field that validates there is nothing to hand React Aria's
  // `FieldError`, and it draws nothing without it — a group of chips is a
  // group rather than a form control, so the error it was given is written
  // out instead.
  //
  // Through the group's error slot where there is one, which is what makes
  // the message reach a screen reader at all: React Aria generates the id
  // its `aria-describedby` points at up front, then keeps it only while
  // something in the document carries it, so an element outside the slot is
  // drawn and never announced. The description beside it has always gone
  // through its own slot, which is why that half worked.
  //
  // Not every group has one. `TagGroup` wires up a description and an error;
  // `TokenField` wires up a description alone and generates no error id at
  // all, so the field names the message itself with `errorId` and points its
  // editable area at it — see TokenField.
  const errorSlot =
    text !== null &&
    typeof text === 'object' &&
    'slots' in text &&
    text.slots?.errorMessage !== undefined

  const messageStyles = stylex.props(
    fieldChromeStyles.message,
    fieldChromeStyles.messageError,
  )
  const written = errorSlot ? (
    <Text slot="errorMessage" {...messageStyles}>
      <ErrorWords>{error}</ErrorWords>
    </Text>
  ) : (
    <span id={errorId} {...messageStyles}>
      <ErrorWords>{error}</ErrorWords>
    </span>
  )

  return (
    <div
      // What a `Toolbar` reads to hold its controls level with this field's
      // box while the error below it makes the field taller.
      data-compact-error={underCompactBox && invalid ? '' : undefined}
      {...stylex.props(
        fieldChromeStyles.message,
        fieldChromeStyles.messageLine,
        indent === true && fieldChromeStyles.messageIndent,
        indent === 'wide' && fieldChromeStyles.messageIndentWide,
        inset && fieldChromeStyles.messageUnderBox,
        collapsed && fieldChromeStyles.messageLineCollapsed,
        hiddenLine && fieldChromeStyles.messageLineHidden,
      )}
    >
      {/*
       * The error, read out politely as it appears, since the move into
       * `aria-describedby` that associates it is not: a screen reader does
       * not re-read a description that changes under a control it is on,
       * and after a submit, focus is on the submit button rather than the
       * field. Typing-time, blur-time and a server's errors all arrive this
       * way.
       *
       * The error alone rather than the whole line, so the description
       * coming back once the error clears is not read out, and neither is
       * the limit beside it. Atomic, so a changed message is read whole.
       */}
      <span
        aria-atomic="true"
        aria-live="polite"
        {...stylex.props(fieldChromeStyles.messageRegion)}
      >
        {validation === null && error !== undefined ? (
          written
        ) : (
          <FieldError
            {...stylex.props(
              fieldChromeStyles.message,
              fieldChromeStyles.messageError,
            )}
          >
            {errorContent(error)}
          </FieldError>
        )}
      </span>
      {described}
      {characterCount ? (
        // Hidden from the tree, and the limit above is why. A count is the
        // one piece of supporting text that changes on every keystroke, and
        // a screen reader reading it back at that rate is worse than not
        // hearing it — the limit said once on focus is what a reader needs,
        // and this is the same fact drawn for whoever is looking. Reaching
        // the limit is said on its own, by the region after this one.
        <span
          aria-hidden="true"
          {...stylex.props(
            fieldChromeStyles.message,
            fieldChromeStyles.counter,
            invalid && fieldChromeStyles.messageError,
          )}
        >
          {countIn(locale, length, maxLength)}
        </span>
      ) : null}
      {characterCount && maxLength !== undefined ? (
        // `<output>` carries an implicit role of status, as CopyField's does.
        <VisuallyHidden elementType="output">{reached}</VisuallyHidden>
      ) : null}
    </div>
  )
}

/**
 * The same asterisk for a label that is not a field's own — a checkbox's, a
 * switch's — so every required control is marked by one element.
 */
function RequiredMark() {
  return REQUIRED_MARK
}

// The count in the reader's digits and grouping, as React Aria writes a
// number field's value and a meter's percentage beside it — Arabic-Indic
// under ar-EG, `1 200` under fr-FR, and `1,200` in English. One formatter per
// locale, for the reason Currency keeps its own: building one is about ten
// times dearer than reusing it, and the count changes on every keystroke.
const counterFormatters = new Map<string, Intl.NumberFormat>()

function countIn(
  locale: string,
  length: number,
  maxLength: number | undefined,
) {
  let formatter = counterFormatters.get(locale)
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(locale)
    counterFormatters.set(locale, formatter)
  }
  return maxLength === undefined
    ? formatter.format(length)
    : `${formatter.format(length)}/${formatter.format(maxLength)}`
}

export type {
  FieldBoxProps,
  FieldInputProps,
  FieldLabelProps,
  FieldLabelVariant,
  FieldMessageProps,
  FieldTextAreaProps,
  // oxlint-disable-next-line typescript/no-deprecated -- exported for as long as the deprecated `variant` prop takes it
  FieldVariant,
}

export {
  FieldBox,
  FieldInput,
  FieldLabel,
  FieldMessage,
  FieldSegments,
  FieldTextArea,
  FieldTrigger,
  FieldValue,
  RequiredMark,
}
