'use client'

import type { ReactNode, RefAttributes, RefObject } from 'react'
import type {
  PopoverRenderProps,
  SelectProps as RACSelectProps,
  SelectRenderProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useContext, useRef, useState } from 'react'
import {
  Select as RACSelect,
  SelectValue as RACSelectValue,
  SelectStateContext,
} from 'react-aria-components'

import type { FieldBoxProps, FieldVariant } from '../../field'

import { OptionRowContext } from '../../collection/context'
import { FieldBox, FieldMessage, FieldTrigger, FieldValue } from '../../field'
import { warnFieldDeprecations } from '../../field/deprecated'
import {
  fieldStyles,
  invalidFrom,
  useFieldValidationBehavior,
} from '../../field/root'
import { ChevronEndGlyph } from '../../glyphs'
import { OverlayScope } from '../../overlay'
import { Popup } from '../../overlay/popup'
import { RowOnValueLineContext } from '../../row/context'
import { mergeStatefulStyles } from '../../styles/merge'
import { overlay, popupOrigin } from '../../styles/overlay'
import {
  colors,
  motion,
  radii,
  shadows,
  sizing,
} from '../../tokens/design.tokens.stylex'
import ListBox from '../list-box'

// Kanso's Select: a field that opens a list rather than taking a keystroke.
// Everything above the list is Kanso's field, the chrome in `src/field` —
// the label above, the 48px box with its 1px `outline` border, the
// supporting line and the error treatment every other field draws — with
// Kanso's `expand_more` at the end, 20px in `ink`, and the hand as the
// pointer. The list is ListBox on Kanso's menu surface, `k-menu`'s `surface`,
// `radius-md` and `shadow-2`, its options drawn as the menu's rows.
// `OptionRowContext` around the list is what tells ListBox so. What is here
// is React Aria's `Select` around the two, and the three things that are this
// component's own.
//
// **The list is React Aria's, not the platform's**, and that is a departure
// from Kanso's page, which draws a native `<select>` so the platform's
// picker opens. The library keeps React Aria's: it is what lets an option
// hold more than a line of text, lets the list take the field's width and
// the page's tokens, and keeps a Select inside a `Form` validating as every
// other field does. React Aria gives it the listbox role and the keyboard
// Kanso's page lists — Space or Alt+Down to open, the arrows to move, typing
// to jump, Enter to pick, Escape to close without a change.
//
// **The whole box opens the list.** The chrome's `FieldTrigger` covers the
// box rather than sitting on the value's line, so the padding and the icons
// all open it, which is what a native select does. It draws nothing itself:
// the box already carries the border and the focus ring, and the ring stays
// while the list is open, since the box is told the field still has focus.
//
// **The list is the field's width.** It is drawn under the field and as wide
// as it, which React Aria reports as `--trigger-width` — of whatever it is
// anchored to. Left alone that is the button, which fills the box's value
// column rather than the box, so the list came out narrower than the field
// by the icons either side of it. Pointing the popover's `triggerRef` at the
// box is what makes the two agree. The overlay's own 112 to 280 range is a
// menu opened from a button rather than from a field, so it goes.
//
// The chevron points down while the list is closed and up while it is open,
// turned on the popup's step — Material Design's turn, which Kanso keeps.

// Hoisted, and the chevron built by a call, so neither is a new element on
// every render — which is what react-perf's jsx-no-jsx-as-prop is after.
const TRIGGER = <FieldTrigger />

function chevronFor(isOpen: boolean) {
  return (
    <ChevronEndGlyph
      {...stylex.props(styles.chevron, isOpen && styles.chevronOpen)}
    />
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

const styles = stylex.create({
  // The page's trailing icon. It points down closed and up open, turned
  // rather than swapped, so the two states are one glyph.
  //
  // Turned on the same step as the surface it opens: the popup's entry
  // animation is `durationShort3`, so the turn and the arrival settle
  // together rather than the glyph finishing first. That is also the step
  // every other chevron here takes — Disclosure's, Tree's and
  // NavigationTree's — and the standard easing is theirs too.
  chevron: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    blockSize: sizing.kansoIconMd,
    inlineSize: sizing.kansoIconMd,
    transform: 'rotate(90deg)',
    transitionDuration: motion.durationShort3,
    transitionProperty: 'transform',
    transitionTimingFunction: motion.easingStandard,
  },
  chevronOpen: {
    transform: 'rotate(-90deg)',
  },
  // The list, under the field and as wide as it. The overlay's own width
  // range belongs to a menu opened from a button, so it is replaced here.
  // It carries no padding of its own: the ListBox inside already stands its
  // first and last options the menus page's 8dp off the container's edge,
  // and padding the surface as well doubled that to 16.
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
  // What is drawn on the value's line, cut short with an ellipsis before the
  // chevron. On React Aria's element rather than the chrome's `FieldValue`
  // around it, which is a flex container, and `text-overflow` does not
  // reach a flex item's text — ComboBox does the same. That reaches a
  // placeholder, which is React Aria's own text; a chosen option is drawn as
  // its row, whose headline `RowOnValueLineContext` cuts short instead.
  valueText: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
})

type SelectProps<T extends object = object> = {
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
   * What the field is for. Required rather than optional: a select with no
   * label is a box a screen reader cannot name.
   */
  label: string
  /**
   * An icon at the start of the box, before the value: Kanso's 20px icon, in
   * `ink-muted`. An icon drawn in `em` takes that size from the slot.
   */
  leadingIcon?: ReactNode
  /**
   * The options. `ListBox.Item` for each, and `ListBox.Section` to group
   * them — the list inside is a ListBox, and takes everything one does.
   */
  options?: ReactNode
  /**
   * Which of Material Design's two text fields to draw. Kanso has one, a
   * bordered box, which both values draw, so this changes nothing and warns
   * in development.
   * @deprecated Kanso has one field, a bordered box; leave the prop out.
   */
  // oxlint-disable-next-line typescript/no-deprecated -- the deprecated prop and the warning about it name the deprecated type
  variant?: FieldVariant
} & Omit<
  RACSelectProps<T>,
  | 'children'
  | 'defaultSelectedKey'
  | 'isInvalid'
  | 'onSelectionChange'
  | 'selectedKey'
  | 'validationBehavior'
>

/**
 * A labelled field that opens a list to choose from. Its value is React
 * Aria's: pass `value` with `onChange` to control it, or `defaultValue` to
 * let it keep its own. The value is an option's `id`, so give every option
 * one. React Aria's older `selectedKey` names are deprecated and are left
 * out of this component's props rather than passed through.
 *
 * ```tsx
 * <Select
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
 * The box, label, supporting line and error are the field chrome in
 * `src/field`, shared with every other field; the list is ListBox on the
 * overlay surface every anchored panel here draws.
 *
 * The call site's `className` and `style` land on the field as a whole,
 * which is the element a layout positions.
 */
function Select<T extends object = object>({
  container,
  description,
  error,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  floatingLabel,
  isDisabled = false,
  label,
  leadingIcon,
  options,
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  variant,
  ...props
}: RefAttributes<HTMLDivElement> & SelectProps<T>) {
  const validationBehavior = useFieldValidationBehavior()
  warnFieldDeprecations('Select', floatingLabel, variant)
  // What the list is anchored to and takes its width from — see the note at
  // the top of the file.
  const boxRef = useRef<HTMLDivElement>(null)
  // Whether the list is playing its exit, which keeps the box's ring on
  // until focus is back on it — see `isFocused` below.
  const [isListLeaving, setListLeaving] = useState(false)

  return (
    <RACSelect<T>
      isDisabled={isDisabled}
      isInvalid={invalidFrom(error)}
      validationBehavior={validationBehavior}
      {...props}
      {...mergeStatefulStyles(stylex.props(fieldStyles.root), props)}
    >
      {selectContent(
        label,
        leadingIcon,
        description,
        error,
        options,
        container,
        boxRef,
        isListLeaving,
        setListLeaving,
      )}
    </RACSelect>
  )
}

/**
 * The label, and the box with what has been chosen, drawn on its value's
 * line. The chrome's `FieldValue` is the styled element and React Aria's
 * `SelectValue` sits inside it, since the wrapper is the box's flex item.
 *
 * Whether anything is chosen is read here, off React Aria's select state, so
 * the placeholder is drawn in `ink-muted`. The chrome does not look the state
 * up itself: it is shared by every field, and importing the context there
 * made React Aria's `Select` module, with the overlays it pulls in, part of
 * every bundle holding a field.
 */
function SelectBox(props: Omit<FieldBoxProps, 'children'>) {
  const state = useContext(SelectStateContext)
  const chosen = (state?.selectionManager.selectedKeys.size ?? 0) > 0

  return (
    <FieldBox {...props}>
      <FieldValue isDisabled={props.isDisabled} isPlaceholder={!chosen}>
        <RowOnValueLineContext value>
          <RACSelectValue {...stylex.props(styles.valueText)} />
        </RowOnValueLineContext>
      </FieldValue>
    </FieldBox>
  )
}

// What the field draws, from React Aria's render state. Built by a call
// rather than written inline at the prop, which is what react-perf's
// no-new-function-as-prop is after; the React Compiler memoises the result
// on its inputs.
//
// The state is read for the chevron alone — which way it points — since
// everything else the box shows it reads from its own focus and validity.
function selectContent(
  label: string,
  leadingIcon: ReactNode,
  description: string | undefined,
  error: string | undefined,
  options: ReactNode,
  container: Element | undefined,
  boxRef: RefObject<HTMLDivElement | null>,
  isListLeaving: boolean,
  onListLeavingChange: (isLeaving: boolean) => void,
) {
  return (state: SelectRenderProps) => (
    <>
      <SelectBox
        // React Aria's `TextField` hands its group the field's disabled and
        // invalid state through context; its `Select` does not, so the box is
        // told outright or its label and its border never turn.
        isDisabled={state.isDisabled}
        // Opening the list moves focus into it, out of the box, so the box
        // is told it is focused while the list is open — otherwise its ring
        // went out as the list it opened arrived. And while the list plays
        // its exit, since focus leaves the closing list at once and comes
        // back to the box a frame later, as React Aria restores it — see
        // src/hooks/useSettledExit.ts — and the ring otherwise went out for
        // that frame and came back.
        isFocused={state.isOpen || isListLeaving}
        isInvalid={state.isInvalid}
        isRequired={state.isRequired}
        label={label}
        leading={leadingIcon}
        ref={boxRef}
        trailing={chevronFor(state.isOpen)}
        trigger={TRIGGER}
      />
      <FieldMessage
        description={description}
        error={error}
        isDisabled={state.isDisabled}
      />
      <OverlayScope>
        <Popup
          className={listClassName}
          onLeavingChange={onListLeavingChange}
          triggerRef={boxRef}
          // oxlint-disable-next-line typescript/no-deprecated -- its replacement, UNSAFE_PortalProvider, is not exported by react-aria-components
          UNSTABLE_portalContainer={container}
        >
          <OptionRowContext value="menu">
            <ListBox>{options}</ListBox>
          </OptionRowContext>
        </Popup>
      </OverlayScope>
    </>
  )
}

export type { SelectProps }

export default Select
