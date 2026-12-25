'use client'

import type {
  ReactElement,
  ReactNode,
  Ref,
  RefAttributes,
  RefObject,
} from 'react'
import type {
  PopoverRenderProps,
  ComboBoxProps as RACComboBoxProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useContext, useRef } from 'react'
import {
  ComboBoxStateContext,
  Button as RACButton,
  ComboBox as RACComboBox,
  ComboBoxValue as RACComboBoxValue,
} from 'react-aria-components'

import type { FieldVariant } from '../../field'

import { OptionRowContext } from '../../collection/context'
import { FieldBox, FieldInput, FieldMessage, FieldValue } from '../../field'
import { warnFieldDeprecations } from '../../field/deprecated'
import {
  fieldStyles,
  invalidFrom,
  useFieldValidationBehavior,
} from '../../field/root'
import { ChevronEndGlyph } from '../../glyphs'
import { OverlayScope } from '../../overlay'
import { Popup } from '../../overlay/popup'
import { focus } from '../../styles/focus'
import { mergeStatefulStyles } from '../../styles/merge'
import { overlay, popupOrigin } from '../../styles/overlay'
import {
  colors,
  motion,
  radii,
  shadows,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'
import ListBox from '../list-box'

// A text field that filters a list as it is typed, in Kanso's Select look,
// since Kanso has no page of its own for it. Everything above the list is
// Kanso's field, the chrome in `src/field` — the same label, box, supporting
// line and error treatment every other field draws — and the list is ListBox
// on Kanso's menu surface, positioned and sized against the box exactly as
// Select's is, and drawn as Select's is: its options are the menu's rows,
// through `OptionRowContext`.
//
// It is Select's shape with two differences.
//
// The control is a real input, so the box is not a press target — typing has
// to reach the input — and only the chevron at the end opens the list. That
// is what the page draws too: an autocomplete text field is a text field,
// with a button on it.
//
// And the field is an element tree rather than a function of React Aria's
// render state, which every other component here writes. React Aria builds a
// combo box's collection by walking its children for options, and a function
// is opaque to that walk: with one, the collection is empty until the list
// has been opened, so a `defaultSelectedKey` resolves to no text and the
// field starts blank. What needed the render state — whether the list is
// open — reads the combo box's own state from context instead.
//
// Two more things are this component's own.
//
// **Filtering is React Aria's, and stays theirs.** `defaultFilter` takes a
// predicate, and the package re-exports `useFilter` for a locale-aware one;
// `items` with `useAsyncList` is how a list that is fetched rather than
// listed gets in. None of that is wrapped, because a combo box's whole job
// is which options it shows and a wrapper would be a second place to decide
// it.
//
// **A value that is not in the list is allowed or refused, not corrected.**
// `allowsCustomValue` is React Aria's, and with it off the input reverts to
// the last chosen option on blur rather than keeping text that means nothing.
//
// **A search that matches nothing keeps the list open, saying so.** React
// Aria closes a list its filter has emptied unless `allowsEmptyCollection`
// says otherwise, and with it closed the field held its text with no list
// and no word about why — a list that broke and one with no matches looked
// the same. So the default here is `true`, and the ListBox inside draws the
// empty state every ListBox does, a muted "No results" row in the
// I18nProvider's locale, as it does under an Autocomplete. `false` is the
// call site's for a field that would rather close.
//
// Choosing more than one is `selectionMode="multiple"`, which draws the
// chosen options before the input on its line, through React Aria's
// `ComboBoxValue`. For a field that draws
// each of them as a removable chip, the coverage plan has TokenField.

// Hoisted so it is not a new element on every render, which is what
// react-perf's jsx-no-jsx-as-prop is after.
const TOGGLE = <ComboToggle />

// Kanso's press target, a literal for the reason IconButton's `TARGET_SIZE`
// gives.
const TARGET_SIZE = '48px'

// How far the toggle's press target reaches past the box's gap before it,
// over the end of the input's line: half of what the target adds to the
// 20px glyph, less the gap and the pixel the trailing slot stands off by.
// The input keeps that much at its end as padding, as NumberField's
// `STACK_ROOM` does for its steppers, so its text never runs under the
// target, and a press at the end of a long value places the caret there
// rather than opening the list.
const TOGGLE_ROOM = `max(0px, calc((${TARGET_SIZE} - ${sizing.kansoIconMd}) / 2 - ${spacing.kansoMd} - 1px))`

const styles = stylex.create({
  // The value's line when more than one option may be chosen: the chosen
  // options, then the input taking what is left. The options are as wide as
  // their text and give way first, ending in an ellipsis where the line runs
  // out; the input keeps three of the value's ems at least, a few
  // characters of `t-body`, so there is always somewhere to type. Written
  // from the type's size rather than in `em`, which the grid would resolve
  // on its own font rather than the input's. A grid rather than a flex row,
  // because each of the two fills its own track at the width the chrome
  // already gives it.
  chosenLine: {
    columnGap: spacing.kansoSm,
    display: 'grid',
    gridTemplateColumns: `minmax(0, max-content) minmax(calc(3 * ${typography.tBodySize}), 1fr)`,
  },
  // The chosen options' text, cut short with an ellipsis. On React Aria's
  // element rather than the chrome's `FieldValue` around it, which is a flex
  // container, and `text-overflow` does not reach a flex item's text.
  chosenText: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  // The input, its text kept clear of the toggle's reach.
  input: {
    paddingInlineEnd: TOGGLE_ROOM,
  },
  // The list, under the field and as wide as it: Kanso's menu surface,
  // `k-menu` — `surface`, `radius-md` and `shadow-2` — as Select's is. The
  // overlay's own width range belongs to a menu opened from a button, so it
  // is replaced here. It carries no padding of its own: the ListBox inside
  // already stands its first and last options off the container's edge, and
  // padding the surface as well doubled that.
  list: {
    // A badge's ring, in this surface's fill, and its own `ink` mark,
    // whatever ground the surface was opened from — see
    // src/components/badge.
    '--badge-count-color': 'initial',
    '--badge-mark-color': 'initial',
    '--kui-color-ring': colors.kansoSurface,
    backgroundColor: colors.kansoSurface,
    borderRadius: radii.kansoMd,
    boxShadow: shadows.kanso2,
    inlineSize: 'var(--trigger-width)',
    maxBlockSize: 'inherit',
    maxInlineSize: 'none',
    minInlineSize: 0,
    overflowY: 'auto',
  },
  // The button that opens the list: Kanso's 20px trailing icon, pressable.
  // Drawn as nothing but the glyph, since the box around it already carries
  // the border and its ring, with a press target of Kanso's 48px drawn out of
  // flow around it — the box's full height, and over the box's padding and
  // the end of the input's line beside it.
  toggle: {
    '::before': {
      content: '""',
      inset: `calc((${sizing.kansoIconMd} - ${TARGET_SIZE}) / 2)`,
      position: 'absolute',
    },
    alignItems: 'center',
    backgroundColor: 'transparent',
    blockSize: sizing.kansoIconMd,
    borderRadius: radii.kansoPill,
    borderWidth: 0,
    boxSizing: 'border-box',
    color: 'inherit',
    cursor: 'pointer',
    display: 'inline-flex',
    inlineSize: sizing.kansoIconMd,
    justifyContent: 'center',
    padding: 0,
    position: 'relative',
  },
  // Turned on the same step as the surface it opens: the popup's entry
  // animation is `durationShort3`, so the turn and the arrival settle
  // together rather than the glyph finishing first. That is also the step
  // every other chevron here takes — Disclosure's, Tree's and
  // NavigationTree's — and the standard easing is theirs too.
  toggleGlyph: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    blockSize: sizing.kansoIconMd,
    inlineSize: sizing.kansoIconMd,
    transform: 'rotate(90deg)',
    transitionDuration: motion.durationShort3,
    transitionProperty: 'transform',
    transitionTimingFunction: motion.easingStandard,
  },
  toggleGlyphOpen: {
    transform: 'rotate(-90deg)',
  },
})

type ComboBoxProps<
  T extends object = object,
  M extends ComboBoxSelectionMode = 'single',
> = {
  /**
   * Whether the list stays open when a search leaves nothing in it, showing
   * the ListBox's "No results" row, rather than closing.
   * @default true
   */
  allowsEmptyCollection?: boolean
  /**
   * Where to portal the list. Defaults to the container of the `ThemeScope`
   * around it, which keeps the list on that scope's tokens, or to the end of
   * `<body>` where there is none. A subtree themed through the `themeScope`
   * class has no container of its own, so point this inside it, or the list
   * renders outside and keeps the page's tokens.
   */
  container?: Element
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
   * A ref to the field's own `<input>`, which is the element a call site moves
   * focus to — after a server's error, say. `ref` is the field as a whole.
   */
  inputRef?: Ref<HTMLInputElement>
  /**
   * What the field is for. Required rather than optional: a combo box with
   * no label is a box a screen reader cannot name.
   */
  label: string
  /**
   * An icon at the start of the box, before the value: Kanso's 20px icon, in
   * `ink-muted`. An icon drawn in `em` takes that size from the slot.
   */
  leadingIcon?: ReactNode
  /**
   * The options. `ListBox.Item` for each, and `ListBox.Section` to group
   * them — the list inside is a ListBox, and takes everything one does. With
   * `items` or `defaultItems`, a function from an item to its option, which
   * React Aria calls for each item the list shows.
   */
  options?: ((item: T) => ReactElement) | ReactNode
  /**
   * Which of Material Design's two text fields to draw. Kanso has one, a
   * bordered box, which both values draw, so this changes nothing and warns
   * in development.
   * @deprecated Kanso has one field, a bordered box; leave the prop out.
   */
  // oxlint-disable-next-line typescript/no-deprecated -- the deprecated prop and the warning about it name the deprecated type
  variant?: FieldVariant
} & Omit<
  RACComboBoxProps<T, M>,
  | 'allowsEmptyCollection'
  | 'children'
  | 'defaultSelectedKey'
  | 'isInvalid'
  | 'onSelectionChange'
  | 'selectedKey'
  | 'validationBehavior'
>

// React Aria's combo box takes its own two-value selection mode rather than
// the collection-wide one, which also has `none`; that type is local to its
// module, so the two values are named again here.
type ComboBoxSelectionMode = 'multiple' | 'single'

/**
 * The chosen options, drawn before the input on its line when more than one
 * may be chosen. The chrome's `FieldValue` is the styled element and React
 * Aria's `ComboBoxValue` sits inside it, as it does in Select.
 */
function ChosenValues({ isDisabled }: { isDisabled: boolean }) {
  return (
    <FieldValue isDisabled={isDisabled}>
      <RACComboBoxValue {...stylex.props(styles.chosenText)} />
    </FieldValue>
  )
}

/**
 * A labelled text field that filters a list as it is typed. Its value is
 * React Aria's: pass `value` with `onChange` to control which option is
 * chosen, `inputValue` with `onInputChange` to control the text, or the
 * `default` forms of either to let it keep its own. React Aria's older
 * `selectedKey` names are deprecated and are left out of this component's
 * props rather than passed through.
 *
 * ```tsx
 * <ComboBox
 *   label="Label"
 *   options={
 *     <>
 *       <ListBox.Item id="first">First item</ListBox.Item>
 *       <ListBox.Item id="second">Second item</ListBox.Item>
 *     </>
 *   }
 * />
 * ```
 *
 * Filtering is React Aria's: `defaultFilter` takes a predicate, `useFilter`
 * is re-exported for a locale-aware one, and `items` with `useAsyncList`
 * feeds a list that is fetched rather than listed. `allowsCustomValue` lets
 * the field keep text that matches nothing. A search that matches nothing
 * keeps the list open on a "No results" row; `allowsEmptyCollection={false}`
 * closes it instead.
 *
 * The box, label, input, supporting line and error are the field chrome in
 * `src/field`, shared with every other field; the list is ListBox on the
 * overlay surface every anchored panel here draws.
 *
 * The call site's `className` and `style` land on the field as a whole,
 * which is the element a layout positions.
 */
function ComboBox<
  T extends object = object,
  M extends ComboBoxSelectionMode = 'single',
>({
  allowsEmptyCollection = true,
  container,
  description,
  error,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  floatingLabel,
  inputRef,
  isDisabled = false,
  label,
  leadingIcon,
  options,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  variant,
  ...props
}: ComboBoxProps<T, M> & RefAttributes<HTMLDivElement>) {
  const validationBehavior = useFieldValidationBehavior()
  warnFieldDeprecations('ComboBox', floatingLabel, variant)
  // What the list is anchored to and takes its width from: the box, not the
  // button inside it, which is a 20px icon.
  const boxRef = useRef<HTMLDivElement>(null)

  return (
    <RACComboBox<T, M>
      allowsEmptyCollection={allowsEmptyCollection}
      isDisabled={isDisabled}
      isInvalid={invalidFrom(error)}
      validationBehavior={validationBehavior}
      {...props}
      {...mergeStatefulStyles(stylex.props(fieldStyles.root), props)}
    >
      <ComboBoxBox
        boxRef={boxRef}
        inputRef={inputRef}
        isDisabled={isDisabled}
        isInvalid={invalidFrom(error)}
        isReadOnly={props.isReadOnly ?? false}
        isRequired={props.isRequired ?? false}
        label={label}
        leadingIcon={leadingIcon}
        multiple={props.selectionMode === 'multiple'}
      />
      <FieldMessage
        description={description}
        error={error}
        isDisabled={isDisabled}
      />
      <OverlayScope>
        <Popup
          className={listClassName}
          triggerRef={boxRef}
          // oxlint-disable-next-line typescript/no-deprecated -- its replacement, UNSAFE_PortalProvider, is not exported by react-aria-components
          UNSTABLE_portalContainer={container}
        >
          <OptionRowContext value="menu">
            <ListBox<T>>{options}</ListBox>
          </OptionRowContext>
        </Popup>
      </OverlayScope>
    </RACComboBox>
  )
}

/**
 * The label and the box with what it holds: the input, and with more than
 * one option allowed, the chosen options before it on its line.
 */
function ComboBoxBox({
  boxRef,
  inputRef,
  isDisabled,
  isInvalid,
  isReadOnly,
  isRequired,
  label,
  leadingIcon,
  multiple,
}: {
  boxRef: RefObject<HTMLDivElement | null>
  inputRef: Ref<HTMLInputElement> | undefined
  isDisabled: boolean
  isInvalid: boolean | undefined
  isReadOnly: boolean
  isRequired: boolean
  label: string
  leadingIcon: ReactNode
  multiple: boolean
}) {
  return (
    <FieldBox
      // React Aria's `TextField` hands its group the field's disabled and
      // invalid state through context; its `ComboBox` does not, so the box
      // is told outright or its label and its border never turn.
      isDisabled={isDisabled}
      isInvalid={isInvalid}
      isReadOnly={isReadOnly}
      isRequired={isRequired}
      label={label}
      leading={leadingIcon}
      ref={boxRef}
      trailing={TOGGLE}
    >
      {multiple ? (
        <span {...stylex.props(styles.chosenLine)}>
          <ChosenValues isDisabled={isDisabled} />
          <FieldInput ref={inputRef} {...stylex.props(styles.input)} />
        </span>
      ) : (
        <FieldInput ref={inputRef} {...stylex.props(styles.input)} />
      )}
    </FieldBox>
  )
}

/**
 * The button that opens the list. It takes its press behaviour from the
 * combo box around it through React Aria's button context, and reads whether
 * the list is open from the combo box's state rather than from a render prop
 * — the whole field cannot be a render function, since React Aria builds its
 * collection by walking the children and a function is opaque to that walk.
 */
function ComboToggle() {
  const state = useContext(ComboBoxStateContext)

  return (
    <RACButton {...stylex.props(styles.toggle, focus.kansoRing)}>
      <ChevronEndGlyph
        {...stylex.props(
          styles.toggleGlyph,
          state?.isOpen === true && styles.toggleGlyphOpen,
        )}
      />
    </RACButton>
  )
}

// The list's classes, from React Aria's render state: it grows from the
// edge it is anchored by, as every anchored overlay does, so a list that
// opens above the field grows upward, and shrinks back into it as it closes.
function listClassName(state: PopoverRenderProps) {
  return (
    stylex.props(
      overlay.popup,
      styles.list,
      popupOrigin(state.placement),
      state.isExiting && overlay.popupExiting,
    ).className ?? ''
  )
}

export type { ComboBoxProps, ComboBoxSelectionMode }

export default ComboBox
