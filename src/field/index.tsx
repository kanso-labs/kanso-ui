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
import { createContext, useContext, useId } from 'react'
import {
  FieldError,
  FieldErrorContext,
  Group,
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

import { useMessages } from '../i18n'
import { kansoDisabled } from '../styles/kanso-disabled'
import { mergeStatefulStyles, mergeStyles } from '../styles/merge'
import { spacing } from '../tokens/design.tokens.stylex'
import {
  focusesControl,
  forgetsCancelledPress,
  keepsPressedFocus,
} from './press'
import { useInsideForm } from './root'
import {
  fieldChromeStyles,
  groupStyles,
  OUTLINE_FOCUSED_WIDTH,
  OUTLINE_WIDTH,
} from './styles'

// The chrome every field shares: the filled box with its label at the top, the
// control inside it, and the line of supporting text under it. TextField drew
// all of it on its own until the coverage plan brought a dozen more fields,
// each of which would otherwise have written the same box a second time.
//
// Not a component of the library's own and not exported. Each field is still
// React Aria's field component — TextField, NumberField, DateField — and these
// are the parts it renders inside, which is what keeps the label association,
// the description and error wiring, and validation on React Aria's side.
//
// Neither the notch nor the label can select on the state that drives them.
// Both are children of the box and the state is the box's, and the filled
// label reads it in CSS only because it changes type alone, which the box
// hands down inherited — where the notch changes what it holds and the
// label changes where it sits, and neither of those inherits. So the box's
// content computes that state in React instead: focus from the box's own
// render state, and a value from the control's context, which is where the
// character counter reads it too. The border's colour is the box's,
// inherited, which is what carries the hover, focus, error and disabled
// roles to it.

// What a control needs to know about the box around it: how the label is
// drawn, and whether the control clears it with a margin — it does under
// the filled box's label, and not under the outlined box's, whose label
// sits on the outline rather than over the value.
interface BoxControl {
  label: BoxLabel
  underLabel: boolean
}

// How the box draws its label, for the control inside it — see the context
// below.
type BoxLabel = 'fixed' | 'floating' | 'none'

type FieldBoxProps = Omit<GroupProps, 'children'> & {
  children?: ReactNode
  /**
   * How much of the inline end of the column the control's own parts take,
   * beside the control, as a CSS length: a number field's steppers. The
   * label, and the outlined box's notch with it, stop that far short of the
   * column's end, so a long label is cut short beside them rather than
   * drawn under them. A part in `trailing` needs none of this, since it sits
   * outside the column.
   * @default '0px'
   */
  endInset?: string
  /**
   * Whether the label sits in the empty box and floats to the top once the
   * field is focused or holds a value, as the text fields page draws it.
   * `false` keeps it small at the top in every state.
   * @default true
   */
  floatingLabel?: boolean
  /**
   * Whether the field holds focus somewhere the box cannot see, so the box
   * draws its focused state — the floated label, the focused indicator and
   * the label's colour — without focus inside it. A select's open list is
   * the case: opening it moves focus into the list, on an overlay outside
   * the box, and left to `:focus-within` the label fell back onto the
   * placeholder the select still showed.
   * @default false
   */
  isFocused?: boolean
  /**
   * Whether the control is holding anything, for a field whose control the
   * chrome cannot ask. It reads an input and a text area; a control that is
   * neither — a select's chosen value, a token field's editable area — says
   * so here, and the floating label floats on it.
   */
  isPopulated?: boolean
  /**
   * Whether the field must be filled, which marks its label with an
   * asterisk. The field passes its own `isRequired` on, since the group the
   * box is reports none.
   * @default false
   */
  isRequired?: boolean
  /** What the field is for. */
  label: string
  /** An icon at the start of the box, before the label and the control. */
  leading?: ReactNode
  /**
   * Whether the box takes its height from the control inside it rather
   * than the page's 56dp, for a text area.
   * @default false
   */
  multiline?: boolean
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
   * in the box itself rather than in the column the label and the control
   * share, so the padding and the icons open it too.
   */
  trigger?: ReactNode
  /**
   * The filled box, or the outlined one: no fill, an outline that thickens
   * and takes the primary role while focused, and the label cutting it once
   * it floats.
   * @default 'filled'
   */
  variant?: FieldVariant
}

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
  /**
   * Text before the value on its line, shown while the field is focused or
   * holds a value.
   */
  prefix?: ReactNode
  /**
   * Text after the value on its line, shown while the field is focused or
   * holds a value.
   */
  suffix?: ReactNode
}

// The colour follows these. Disabled wins over error, and error over focus,
// so a focused invalid field keeps its error colour. Hover counts only while
// focus is elsewhere, as the box's own colours do.
//
// Flags rather than React Aria's render state, which is a new object on
// every render of the field — one per keystroke — so a label handed it
// re-rendered with every character, though its colour changes only when one
// of these does.
type FieldLabelProps = LabelProps & {
  /**
   * Whether the field is disabled, which fades the label.
   * @default false
   */
  isDisabled?: boolean
  /**
   * Whether the field has focus, which colours the label primary.
   * @default false
   */
  isFocused?: boolean
  /**
   * Whether the pointer is over the field, which darkens an outlined box's
   * label or an invalid one's while focus is elsewhere.
   * @default false
   */
  isHovered?: boolean
  /**
   * Whether the field is invalid, which colours the label in the error role.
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
   * Whether the label sits in an outlined box, whose label darkens to on
   * surface while the box is hovered, as its outline does. A filled box's
   * label keeps its colour on hover.
   * @default false
   */
  outlined?: boolean
  /**
   * Where the label sits. `field` is inside a box, positioned and typed by
   * whatever renders it. `group` is above a group of controls, which has no
   * box to float a label in, so this one carries its type itself. `legend`
   * is the same place in Kanso's legend type and colour, for the selection
   * family, which has moved to Kanso.
   * @default 'field'
   */
  variant?: FieldLabelVariant
}

type FieldLabelVariant = 'field' | 'group' | 'legend'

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
   * Whether the line is indented to a box's inline padding, so it starts
   * where a value above it does. Off for a field with no box to line up with.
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
   * Whether the field has focus. A hidden placeholder appears while it does,
   * the way an input's does.
   * @default false
   */
  isFocused?: boolean
  /**
   * Whether nothing has been chosen yet, so what is drawn is the placeholder
   * rather than a value.
   * @default false
   */
  isPlaceholder?: boolean
}

type FieldVariant = 'filled' | 'outlined'

// A control under a floating label carries a placeholder so the box can
// tell when it is populated, shown only while focused. The default is what
// a control rendered outside any box gets — a search bar's, which has no
// label over it and shows its placeholder in every state. The four a box
// provides are hoisted so each is one stable object.
const OUTSIDE_BOX: BoxControl = { label: 'none', underLabel: false }
const BOX_CONTROLS = {
  filled: {
    fixed: { label: 'fixed', underLabel: true },
    floating: { label: 'floating', underLabel: true },
  },
  outlined: {
    fixed: { label: 'fixed', underLabel: false },
    floating: { label: 'floating', underLabel: false },
  },
} satisfies Record<FieldVariant, Record<'fixed' | 'floating', BoxControl>>

const BoxContext = createContext<BoxControl>(OUTSIDE_BOX)

// Written as calls rather than function literals at the prop, which is what
// react-perf's no-new-function-as-prop is after; the React Compiler memoises
// each result on its inputs.
function boxContent(
  label: string,
  children: ReactNode,
  endInset: string,
  floatingLabel: boolean,
  isFocused: boolean,
  isPopulated: boolean | undefined,
  isRequired: boolean,
  leading: ReactNode,
  multiline: boolean,
  trailing: ReactNode,
  trigger: ReactNode,
  variant: FieldVariant,
) {
  return (state: GroupRenderProps) => (
    <BoxContent
      endInset={endInset}
      floatingLabel={floatingLabel}
      isDisabled={state.isDisabled}
      isFocused={isFocused}
      isFocusWithin={state.isFocusWithin}
      isHovered={state.isHovered}
      isInvalid={state.isInvalid}
      isPopulated={isPopulated}
      isRequired={isRequired}
      label={label}
      leading={leading}
      multiline={multiline}
      trailing={trailing}
      trigger={trigger}
      variant={variant}
    >
      {children}
    </BoxContent>
  )
}

/**
 * What a box holds: its icons, its label and the control between them, plus
 * the outline when it has one. A component rather than the render function
 * itself, so it can read whether the control holds a value — which is what
 * the outlined box's notch and label follow, and what CSS cannot express
 * for them. See the outlined variant's note above.
 *
 * It takes the four flags it reads off the box's render state rather than
 * the state itself, for the reason `FieldLabelProps` gives: the state is a
 * new object on every keystroke, and handed down it re-rendered the label
 * and the outline with each one. It still re-renders on every keystroke
 * itself, since it reads the value; what it hands down holds.
 */
function BoxContent({
  children,
  endInset,
  floatingLabel,
  isDisabled,
  isFocused,
  isFocusWithin,
  isHovered,
  isInvalid,
  isPopulated,
  isRequired,
  label,
  leading,
  multiline,
  trailing,
  trigger,
  variant,
}: {
  children: ReactNode
  endInset: string
  floatingLabel: boolean
  isDisabled: boolean
  isFocused: boolean
  isFocusWithin: boolean
  isHovered: boolean
  isInvalid: boolean
  isPopulated: boolean | undefined
  isRequired: boolean
  label: string
  leading: ReactNode
  multiline: boolean
  trailing: ReactNode
  trigger: ReactNode
  variant: FieldVariant
}) {
  const read = useFieldPopulated()
  const populated = isPopulated ?? read
  const outlined = variant === 'outlined'
  const focused = isFocusWithin || isFocused
  const floated = !floatingLabel || focused || populated

  return (
    <BoxContext
      value={BOX_CONTROLS[variant][floatingLabel ? 'floating' : 'fixed']}
    >
      {outlined ? (
        <fieldset
          aria-hidden="true"
          {...stylex.props(
            fieldChromeStyles.outline,
            // Ahead of the icons' paddings, which name one side each where
            // this names both.
            focused && fieldChromeStyles.outlineFocused,
            leading !== undefined &&
              (focused
                ? fieldChromeStyles.outlineLeadingFocused
                : fieldChromeStyles.outlineLeading),
            trailing !== undefined &&
              (focused
                ? fieldChromeStyles.outlineTrailingFocused
                : fieldChromeStyles.outlineTrailing),
            endInset !== '0px' &&
              fieldChromeStyles.outlineEndInset(
                `calc(${spacing.lg} - ${spacing.xs} - ${focused ? OUTLINE_FOCUSED_WIDTH : OUTLINE_WIDTH} + ${endInset})`,
              ),
          )}
        >
          <legend
            {...stylex.props(
              fieldChromeStyles.outlineNotch,
              floated && fieldChromeStyles.outlineNotchOpen,
            )}
          >
            {floated ? (
              <>
                {label}
                {isRequired ? REQUIRED_MARK : null}
              </>
            ) : null}
          </legend>
        </fieldset>
      ) : null}
      {trigger}
      {leading === undefined ? null : (
        <span
          {...stylex.props(
            fieldChromeStyles.icon,
            multiline && fieldChromeStyles.iconMultiline,
            outlined && fieldChromeStyles.iconOutlined,
            isDisabled && fieldChromeStyles.iconDisabled,
          )}
        >
          {leading}
        </span>
      )}
      <div
        {...stylex.props(
          fieldChromeStyles.column,
          floatingLabel && fieldChromeStyles.columnFloating,
          isDisabled &&
            (floatingLabel
              ? fieldChromeStyles.columnDisabledFloating
              : fieldChromeStyles.columnDisabled),
        )}
      >
        <FieldLabel
          isDisabled={isDisabled}
          isFocused={focused}
          isHovered={isHovered}
          isInvalid={isInvalid}
          isRequired={isRequired}
          outlined={outlined}
          {...stylex.props(
            fieldChromeStyles.boxLabel,
            floatingLabel && floated && fieldChromeStyles.boxLabelFloated,
            outlined && fieldChromeStyles.boxLabelOutlined,
            outlined && floated && fieldChromeStyles.boxLabelOutlinedFloated,
            endInset !== '0px' &&
              fieldChromeStyles.boxLabelEndInset(
                outlined
                  ? `calc(100% + 2 * ${spacing.xs} - ${endInset})`
                  : `calc(100% - ${endInset})`,
              ),
          )}
        >
          {label}
        </FieldLabel>
        {children}
      </div>
      {trailing === undefined ? null : (
        <span
          {...stylex.props(
            fieldChromeStyles.icon,
            multiline && fieldChromeStyles.iconMultiline,
            outlined && fieldChromeStyles.iconOutlined,
            isInvalid &&
              (isHovered && !focused
                ? fieldChromeStyles.iconErrorHovered
                : fieldChromeStyles.iconError),
            isDisabled && fieldChromeStyles.iconDisabled,
          )}
        >
          {trailing}
        </span>
      )}
    </BoxContext>
  )
}

function boxStyles(
  floatingLabel: boolean,
  isFocused: boolean,
  multiline: boolean,
  leading: boolean,
  trailing: boolean,
  variant: FieldVariant,
) {
  const outlined = variant === 'outlined'

  return (state: GroupRenderProps) =>
    stylex.props(
      fieldChromeStyles.box,
      floatingLabel
        ? fieldChromeStyles.boxFloating
        : fieldChromeStyles.boxFixed,
      multiline && fieldChromeStyles.boxMultiline,
      leading && fieldChromeStyles.boxLeading,
      trailing && fieldChromeStyles.boxTrailing,
      outlined && fieldChromeStyles.boxOutlined,
      outlined && floatingLabel && fieldChromeStyles.boxOutlinedFloating,
      outlined && multiline && fieldChromeStyles.boxOutlinedMultiline,
      state.isInvalid &&
        (outlined
          ? fieldChromeStyles.boxOutlinedError
          : fieldChromeStyles.boxError),
      outlined &&
        state.isHovered &&
        (state.isInvalid
          ? fieldChromeStyles.boxOutlinedErrorHovered
          : fieldChromeStyles.boxOutlinedHovered),
      !outlined &&
        state.isHovered &&
        (state.isInvalid
          ? fieldChromeStyles.boxErrorHovered
          : fieldChromeStyles.boxHovered),
      isFocused && focusedStyle(outlined, state.isInvalid),
      state.isDisabled &&
        (outlined
          ? fieldChromeStyles.boxOutlinedDisabled
          : fieldChromeStyles.boxDisabled),
    )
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
 * The box a control sits in, filled or outlined, with its label. React
 * Aria's `Group`, so
 * the field around it hands down `isDisabled` and `isInvalid` through context
 * and the box reports focus within it as render state, which is what the
 * label's colour follows. A field that provides no group context — one built
 * on a button rather than an input — passes the two states itself.
 */
function FieldBox({
  children,
  endInset = '0px',
  floatingLabel = true,
  isFocused = false,
  isPopulated,
  isRequired = false,
  label,
  leading,
  multiline = false,
  trailing,
  trigger,
  variant = 'filled',
  ...props
}: FieldBoxProps) {
  return (
    <Group
      {...props}
      // A box with a press target of its own has it covering the box, so it
      // is only a box without one that answers a press itself, and keeps
      // the control that press focused through the click it ends in.
      onClick={
        trigger === undefined ? keepsPressedFocus(props.onClick) : props.onClick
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
          floatingLabel,
          isFocused,
          multiline,
          leading !== undefined,
          trailing !== undefined,
          variant,
        ),
        props,
      )}
    >
      {boxContent(
        label,
        children,
        endInset,
        floatingLabel,
        isFocused,
        isPopulated,
        isRequired,
        leading,
        multiline,
        trailing,
        trigger,
        variant,
      )}
    </Group>
  )
}

/**
 * A field's text control, in a {@link FieldBox} or on its own. React Aria's
 * `Input`, which takes its label association, value and validation from the
 * field around it and reports its disabled state as render state.
 *
 * In a box it clears the label at the top, and under a floating label it
 * always carries a placeholder, since that is what the box reads to tell a
 * populated control from an empty one: its own where it was given one, a
 * blank otherwise. Outside a box it has no label over it and shows the
 * placeholder it was given in every state.
 *
 * A prefix or a suffix describes the control, ahead of its description and
 * error, so a reader hears the unit or currency the value is read against —
 * as a sighted one sees it beside the value. As bare text beside the input
 * it was in no name and no description, and a reader heard the label alone.
 */
function FieldInput({
  leftToRight = false,
  numeric = false,
  placeholder,
  prefix,
  suffix,
  ...props
}: FieldInputProps & RefAttributes<HTMLInputElement>) {
  const box = useContext(BoxContext)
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
      placeholder={placeholder ?? (box.label === 'floating' ? ' ' : undefined)}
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
            box.underLabel && fieldChromeStyles.inputUnderLabel,
            box.label === 'floating' &&
              fieldChromeStyles.inputUnderFloatingLabel,
            numeric && fieldChromeStyles.numeric,
            leftToRight && fieldChromeStyles.leftToRight,
            state.isInvalid && fieldChromeStyles.inputInvalid,
            state.isDisabled && fieldChromeStyles.inputDisabled,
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
            box.underLabel && fieldChromeStyles.inputUnderLabel,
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
            box.underLabel && fieldChromeStyles.inputUnderLabel,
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
 * control's type and its place on the line, clearing the label at the top,
 * as {@link FieldValue} does for a value that was chosen.
 *
 * The line is never narrower than its segments, and the field grows to hold
 * it rather than clipping the value, since a date read in part reads wrong —
 * see `segments` in ./styles.ts.
 */
function FieldSegments({ children }: { children: ReactNode }) {
  const box = useContext(BoxContext)

  return (
    <span
      // What the column and the field's root hold their width to.
      data-field-segments=""
      {...stylex.props(
        fieldChromeStyles.input,
        fieldChromeStyles.segments,
        box.underLabel && fieldChromeStyles.inputUnderLabel,
      )}
    >
      {children}
    </span>
  )
}

/**
 * A field's multi-line text control, in a {@link FieldBox} drawn `multiline`.
 * React Aria's `TextArea`, with the same label association, value and
 * validation {@link FieldInput} takes from the field around it, and the same
 * placeholder under a floating label.
 *
 * Given `autosize` it grows with its text from the rows it asks for. The
 * value it grows to fit is read off the field's context rather than
 * measured: the box holds a hidden replica of it in the control's own type,
 * in the same grid cell as the control, and the cell is as tall as whichever
 * of the two is taller.
 */
function FieldTextArea({
  autosize = false,
  placeholder,
  ...props
}: FieldTextAreaProps & RefAttributes<HTMLTextAreaElement>) {
  const box = useContext(BoxContext)
  const context = useSlottedContext(TextAreaContext)
  const validation = useContext(FieldErrorContext)
  const value = typeof context?.value === 'string' ? context.value : ''

  const control = (
    <TextArea
      placeholder={placeholder ?? (box.label === 'floating' ? ' ' : undefined)}
      {...props}
      onInput={commitWhileInvalid(
        validation?.isInvalid ?? false,
        props.onInput,
      )}
      {...mergeStatefulStyles(
        (state: InputRenderProps) =>
          stylex.props(
            fieldChromeStyles.input,
            box.underLabel && fieldChromeStyles.inputUnderLabel,
            box.label === 'floating' &&
              fieldChromeStyles.inputUnderFloatingLabel,
            fieldChromeStyles.textArea,
            autosize && fieldChromeStyles.textAreaAutosize,
            autosize && fieldChromeStyles.autosizeCell,
            state.isInvalid && fieldChromeStyles.inputInvalid,
            state.isDisabled && fieldChromeStyles.inputDisabled,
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
          box.underLabel && fieldChromeStyles.inputUnderLabel,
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
 * the fill, the underline and the focus indicator, and it lights up while
 * this has focus because the indicator follows focus within.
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
 * the line, clearing the label at the top and truncating rather than
 * wrapping. A date or a time is typed, segment by segment, and takes
 * {@link FieldSegments} instead.
 *
 * The wrapper is the styled one rather than React Aria's element, because
 * this is the box's flex item: styling the element inside instead left it
 * sizing itself against a parent that had already shrink-wrapped to it.
 *
 * `isPlaceholder` says nothing has been chosen, which takes the muted role;
 * under a floating label it is hidden until the field is focused, exactly as
 * an input's placeholder is.
 */
function FieldValue({
  isFocused = false,
  isPlaceholder = false,
  ...props
}: FieldValueProps) {
  const box = useContext(BoxContext)
  const hidden = isPlaceholder && box.label === 'floating' && !isFocused

  return (
    <span
      {...props}
      {...mergeStyles(
        stylex.props(
          fieldChromeStyles.input,
          fieldChromeStyles.value,
          box.underLabel && fieldChromeStyles.inputUnderLabel,
          isPlaceholder && fieldChromeStyles.valuePlaceholder,
          hidden && fieldChromeStyles.valuePlaceholderHidden,
        ),
        props,
      )}
    />
  )
}

// What `:focus-within` draws on the box, for a box told it is focused — see
// `isFocused`. The error's own colour wins over primary, as it does there.
function focusedStyle(outlined: boolean, invalid: boolean) {
  if (outlined) {
    return invalid
      ? fieldChromeStyles.boxOutlinedErrorFocused
      : fieldChromeStyles.boxOutlinedFocused
  }
  return invalid
    ? fieldChromeStyles.boxErrorFocused
    : fieldChromeStyles.boxFocused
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

/**
 * Whether the control in this box is holding anything, read off React
 * Aria's context for whichever control the field renders. The filled box
 * reads the same thing in CSS through `:placeholder-shown`; this is for
 * what CSS cannot express — see the outlined variant's note above.
 */
function useFieldPopulated() {
  const input = useSlottedContext(InputContext)
  const textArea = useSlottedContext(TextAreaContext)
  // A field whose value is chosen rather than typed holds no input at all,
  // and tells its box through `isPopulated` instead, as Select does. Reading
  // React Aria's select state here would make its `Select` module, and the
  // overlays it pulls in, a dependency of every field.
  const value = input?.value ?? textArea?.value ?? ''
  return String(value).length > 0
}

/**
 * A field's label: the colour alone, positioned and given its type by whatever
 * renders it. React Aria's `Label`, which the field around it associates with
 * its control through context.
 */
// The asterisk after a required field's label, which is how the text fields
// page marks one, and Material Design's own web text field draws it unless
// told not to. Hidden from assistive technology: the control already says it
// is required, and read out as well the label would end in "star". It is in
// the label rather than beside it, so it floats and takes the label's colour
// with it — the error role once the field is invalid.
const REQUIRED_MARK = <span aria-hidden="true">*</span>

function FieldLabel({
  children,
  isDisabled = false,
  isFocused = false,
  isHovered = false,
  isInvalid = false,
  isRequired = false,
  outlined = false,
  variant = 'field',
  ...props
}: FieldLabelProps) {
  const hovered = !isDisabled && !isFocused && isHovered

  return (
    <Label
      {...props}
      {...mergeStyles(
        stylex.props(
          fieldChromeStyles.label,
          variant === 'group' && groupStyles.label,
          variant === 'legend' && groupStyles.kansoLabel,
          isDisabled && fieldChromeStyles.labelDisabled,
          isInvalid && fieldChromeStyles.labelError,
          !isDisabled &&
            !isInvalid &&
            isFocused &&
            fieldChromeStyles.labelFocused,
          hovered && isInvalid && fieldChromeStyles.labelErrorHovered,
          hovered && !isInvalid && outlined && fieldChromeStyles.labelHovered,
        ),
        props,
      )}
    >
      {children}
      {isRequired ? REQUIRED_MARK : null}
    </Label>
  )
}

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
  const collapsed =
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
          // A selection control's line fades in Kanso's disabled content, as
          // the control's label beside it does.
          isDisabled &&
            (indent === false
              ? fieldChromeStyles.messageDisabled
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
      {error}
    </Text>
  ) : (
    <span id={errorId} {...messageStyles}>
      {error}
    </span>
  )

  return (
    <div
      {...stylex.props(
        fieldChromeStyles.message,
        fieldChromeStyles.messageLine,
        indent === true && fieldChromeStyles.messageIndent,
        indent === 'wide' && fieldChromeStyles.messageIndentWide,
        inset && fieldChromeStyles.messageInset,
        collapsed && fieldChromeStyles.messageLineCollapsed,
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
            {error}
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
