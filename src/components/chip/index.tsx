'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  ButtonRenderProps,
  FocusableElement,
  ButtonProps as RACButtonProps,
  ToggleButtonProps as RACToggleButtonProps,
  ToggleButtonRenderProps,
} from 'react-aria-components'

import { Button, ToggleButton } from 'react-aria-components'

import {
  chipGlyph,
  chipLabel,
  chipPropsFor,
  chipTrailingIcon,
} from '../../chip'
import { warnDeprecated } from '../../deprecation'
import { usePressType } from '../../hooks/usePressType'
import { useRipple } from '../../hooks/useRipple'
import {
  ariaAttributesOf,
  buttonRenderer,
  toggleButtonRenderer,
} from '../../render/aria'
import { mergeStatefulStyles } from '../../styles/merge'

// Kanso's Chip page (`k-chip`): the pill, its check, its layers and its
// disabled treatment are the chip module's in `src/chip`, shared with the
// chips a ChipGroup draws; what is here is React Aria's button around them.
// Kanso has three chips — filter, assist and input — and two of them are
// drawn here, with Material Design's dropdown filter chip beside them;
// `variant` picks the button:
//
// - **A filter chip**, the default, is React Aria's `ToggleButton`: a
//   two-state button announced through `aria-pressed`, which fills with
//   `ink` and draws the check once selected.
// - **A dropdown chip** is a menu's trigger, and React Aria's `Button`: a
//   press opens the menu and toggles nothing, so a toggle's `aria-pressed`
//   would announce a pressed button that is also a collapsed menu. It draws
//   the filter chip's pill, and its selected look is the call site's
//   `isSelected`, drawn rather than announced, since what the menu has
//   chosen is the menu's to say.
// - **An assist chip** is React Aria's `Button`: an action, so nothing is
//   announced as pressed and nothing is ever selected.
//
// Kanso's third, the input chip, is ChipGroup's removable chip.
//
// Two things Material Design had and Kanso does not keep working, deprecated,
// and warn once in development. `elevated` drew the chip on a raised
// container; it is drawn outlined, as every Kanso chip is. And
// `variant="suggestion"`, an action the product generates, is drawn as the
// assist chip it always matched in all but its label's colour.
//
// Two of the call site's props go on the element through `src/render/aria`
// rather than through that spread, as `Button` and `IconButton` do. React
// Aria builds a button's attributes from an allowlist that holds only the
// labelling `aria-*` and the state it manages itself, so any other one — a
// shortcut, an owned element — is dropped before it reaches the DOM. And it
// wraps a keyboard handler it is given so that the event stops there unless
// the handler asks otherwise, which is its convention rather than the DOM's;
// on the element the handler bubbles, so an Escape pressed on a chip inside
// a dialog still reaches the dialog.
//
// A press ripples, as it does on every other pressable control here, at
// Kanso's 12%, and the flat pressed layer is left for a key, so the two never
// stack.
//
// The press target departs from Kanso's 48px up and down. Kanso's
// `k-chip::before` reaches 48px each way; a chip here reaches halfway across
// the 8px chips wrap apart, so a 40px target, because a full reach on two
// rows of chips laid one row's targets over the other's and a press just
// under a chip went to the one below it. The 32px chip clears WCAG 2.2's
// 24px minimum by itself. Across, it is at least 48px.
//
// The remove button of ChipGroup's input chip departs from Kanso's 48px too,
// where the group selects. In a group that selects nothing it reaches
// Kanso's 48px across, back over its own chip alone. In a group that selects,
// that reach lay over the end of the label, so a press meant to select the
// chip removed it; there it stops at the label, a 30px target. See `target`,
// `remove` and `removeBesideLabel` in src/chip/styles.ts.

/**
 * An assist chip: an action, drawn as a plain button. `suggestion` is
 * deprecated and draws the assist chip.
 */
type ChipActionProps = ChipBaseProps &
  Omit<RACButtonProps, 'children' | 'isPending'> & {
    // Described on the filter chip's `variant` alone: the table joins the
    // descriptions of both, and the one sentence there covers all three.
    variant: 'assist' | 'suggestion'
  }

/**
 * What every chip takes, whichever button it is. Declared once rather than on
 * each member of the union, so each prop has one description: the props table
 * joins the descriptions of a prop the members declare apart.
 */
type ChipBaseProps = {
  /**
   * The chip's label. A node rather than React Aria's node-or-function, since
   * a filter chip puts its own check before whatever this is and a function
   * would be handed a `defaultChildren` the chip never rendered. ChipGroup's
   * chip narrows it the same way, for the same reason. Required: the page
   * draws no chip without one, and a chip with none is an empty button to a
   * screen reader.
   */
  children: ReactNode
  /**
   * Deprecated: Kanso draws every chip outlined. The chip is drawn outlined
   * whatever this says, and warns once in development.
   * @deprecated Leave it out; Kanso's chips are outlined.
   * @default false
   */
  elevated?: boolean
  /**
   * An icon before the label, in Kanso's 18px slot and the chip's own colour.
   * On a filter chip the check takes its place while the chip is selected, so
   * the chip keeps its width. An icon drawn in `em` takes its size from the
   * slot.
   */
  icon?: ReactNode
}

/** A dropdown chip: a menu's trigger, drawn as a filter chip. */
type ChipDropdownProps = ChipBaseProps &
  ChipSelectableProps &
  Omit<RACButtonProps, 'children' | 'isPending'> & {
    // Described on the filter chip's `variant`, for the action chip's reason.
    variant: 'dropdown'
  }

/** A filter chip: a two-state button, the default. */
type ChipFilterProps = ChipBaseProps &
  ChipSelectableProps &
  Omit<RACToggleButtonProps, 'children' | 'isSelected'> & {
    /**
     * `filter`, the default, for a two-state button; `dropdown` for a
     * dropdown filter chip, which opens a menu and so is a plain button
     * rather than a toggle; `assist` for an action the chip's context
     * suggests, which is never selected. `suggestion` is deprecated, draws
     * the assist chip and warns once in development.
     * @default 'filter'
     */
    variant?: 'filter'
  }

// What a chip tells `chipPropsFor` beside its render state.
type ChipOptions = {
  reserve: boolean
  rippling: boolean
  trailing: boolean
}

type ChipProps = ChipActionProps | ChipDropdownProps | ChipFilterProps

/**
 * What the filter chip and the dropdown chip take and the action chips do
 * not: both draw the pill a selection changes. Declared once, for the reason
 * `ChipBaseProps` is.
 */
type ChipSelectableProps = {
  /**
   * Draws the chip selected: the `ink` fill, and the check in front of the
   * label. On a filter chip it is the toggle's state, announced
   * through `aria-pressed`: pass it with `onChange` to control it. On a
   * dropdown chip it is drawn only, for a menu that has a choice, and the
   * chip's label is the place to name that choice.
   */
  isSelected?: boolean
  /**
   * An icon after the label, in the same 18px slot and the chip's own
   * colour, which is the dropdown filter chip: an arrow here
   * says the chip opens a menu. It stays while the chip is selected. An
   * icon drawn in `em` takes its size from the slot.
   */
  trailingIcon?: ReactNode
}

/** Which chip a Chip is. `suggestion` is deprecated and draws `assist`. */
type ChipVariant = 'assist' | 'dropdown' | 'filter' | 'suggestion'

function ActionChip({
  children,
  // oxlint-disable-next-line typescript/no-deprecated -- read to warn and to keep the deprecated prop working
  elevated,
  icon,
  onClick,
  onContextMenu,
  onKeyDown,
  onKeyUp,
  onPointerCancel,
  onPointerDown,
  onPointerLeave,
  onPointerUp,
  render,
  variant,
  ...props
}: ChipActionProps & RefAttributes<HTMLButtonElement>) {
  if (variant === 'suggestion') {
    warnDeprecated(
      'Chip',
      'variant="suggestion"',
      'Kanso has one action chip; use variant="assist", which it is drawn as',
    )
  }
  const element = { aria: ariaAttributesOf(props), onKeyDown, onKeyUp }
  warnElevated(elevated)
  // Off while disabled, as on the filter chip. `onClick` goes through the
  // ripple too: on a mouse press the ripple ends on the click, so a call
  // site's own handler spread beside it would leave it pressed.
  const ripple = useRipple<FocusableElement>(
    props.isDisabled !== true,
    {
      onClick,
      onContextMenu,
      onPointerCancel,
      onPointerDown,
      onPointerLeave,
      onPointerUp,
    },
    false,
    false,
    'kanso',
  )
  // How the press in progress was made: a pointer's is the ripple's to draw,
  // and the flat pressed layer is left for a key.
  const { press, pressType } = usePressType(
    props.onPressStart,
    props.onPressEnd,
  )

  return (
    <Button
      render={buttonRenderer(element, render)}
      {...ripple.handlers}
      {...props}
      {...press}
      {...mergeStatefulStyles(
        actionChipClasses(pressType !== 'keyboard'),
        props,
      )}
    >
      {actionChipContent(children, icon, ripple.surface)}
    </Button>
  )
}

// An action chip's classes: the unselected pill, which it always is.
function actionChipClasses(rippling: boolean) {
  return (state: ButtonRenderProps) =>
    chipPropsFor({ ...state, isSelected: false }, { rippling })
}

// What an action chip draws: its icon, if any, then the label, and the
// ripple over both. Built by a call for the reason `chipContent` is.
function actionChipContent(
  children: ReactNode,
  icon: ReactNode,
  surface: ReactNode,
) {
  return (state: ButtonRenderProps) => (
    <>
      {chipGlyph(
        { isDisabled: state.isDisabled, isSelected: false },
        icon,
        false,
      )}
      {chipLabel(children)}
      {surface}
    </>
  )
}

/**
 * A chip. By default a filter chip, which is a two-state button, so its
 * selected state is React Aria's `isSelected`: pass it with `onChange` to
 * control it, or `defaultSelected` to let it keep its own state. Selection is
 * announced through `aria-pressed` rather than a role of its own.
 *
 * This is the chip on its own. A set of chips with a selection rule, one at a
 * time or several, is a `ChipGroup`, which keeps the rule, moves between the
 * chips with the arrow keys and labels the set.
 *
 * `variant="dropdown"` is the dropdown filter chip: placed first
 * inside a `Menu`, it opens the menu, and a `trailingIcon` arrow after its
 * label says so. It is a menu button rather than a toggle, so it announces no
 * pressed state; `isSelected` draws it selected once the menu has a choice,
 * and its label is where to name that choice.
 *
 * `variant="assist"` draws Kanso's action chip instead: a plain button,
 * pressed with `onPress`, never selected. `variant="suggestion"` is
 * deprecated and draws the same.
 *
 * ```tsx
 * const [selected, setSelected] = useState(false)
 *
 * <Chip isSelected={selected} onChange={setSelected}>
 *   Label
 * </Chip>
 * <Chip icon={<AddIcon />} onPress={onAdd} variant="assist">
 *   Label
 * </Chip>
 * ```
 */
function Chip(props: ChipProps & RefAttributes<HTMLButtonElement>) {
  if (isAction(props)) {
    return <ActionChip {...props} />
  }
  if (isDropdown(props)) {
    return <DropdownChip {...props} />
  }
  return <FilterChip {...props} />
}

// What the chip draws, from React Aria's render state: the check while it is
// selected or its icon while it is not, then the label and any trailing
// icon, and the ripple over them all. Built by a call rather than written inline at the prop, which is what
// react-perf's no-new-function-as-prop is after; the React Compiler memoises
// the result on its inputs.
function chipContent(
  children: ReactNode,
  icon: ReactNode,
  trailingIcon: ReactNode,
  surface: ReactNode,
) {
  return (state: ToggleButtonRenderProps) => (
    <>
      {chipGlyph(state, icon)}
      {chipLabel(children)}
      {chipTrailingIcon(trailingIcon)}
      {surface}
    </>
  )
}

function DropdownChip({
  children,
  // oxlint-disable-next-line typescript/no-deprecated -- read to warn and to keep the deprecated prop working
  elevated,
  icon,
  isSelected = false,
  onClick,
  onContextMenu,
  onKeyDown,
  onKeyUp,
  onPointerCancel,
  onPointerDown,
  onPointerLeave,
  onPointerUp,
  render,
  trailingIcon,
  // Taken out so it is not handed to the button: the chip is always the
  // dropdown here, and the pill it draws is the filter chip's.
  variant: _variant,
  ...props
}: ChipDropdownProps & RefAttributes<HTMLButtonElement>) {
  const element = { aria: ariaAttributesOf(props), onKeyDown, onKeyUp }
  warnElevated(elevated)
  // Off while disabled, and taking `onClick`, for the action chip's reasons.
  const ripple = useRipple<FocusableElement>(
    props.isDisabled !== true,
    {
      onClick,
      onContextMenu,
      onPointerCancel,
      onPointerDown,
      onPointerLeave,
      onPointerUp,
    },
    false,
    false,
    'kanso',
  )
  // How the press in progress was made: a pointer's is the ripple's to draw,
  // and the flat pressed layer is left for a key.
  const { press, pressType } = usePressType(
    props.onPressStart,
    props.onPressEnd,
  )

  return (
    <Button
      render={buttonRenderer(element, render)}
      {...ripple.handlers}
      {...props}
      {...press}
      {...mergeStatefulStyles(
        dropdownChipClasses(isSelected, {
          reserve: icon === undefined || icon === null,
          rippling: pressType !== 'keyboard',
          trailing: trailingIcon !== undefined && trailingIcon !== null,
        }),
        props,
      )}
    >
      {dropdownChipContent(
        children,
        icon,
        trailingIcon,
        isSelected,
        ripple.surface,
      )}
    </Button>
  )
}

// A dropdown chip's classes: the filter chip's pill, selected as the call
// site says rather than as a press leaves it.
function dropdownChipClasses(isSelected: boolean, options: ChipOptions) {
  return (state: ButtonRenderProps) =>
    chipPropsFor({ ...state, isSelected }, options)
}

// What a dropdown chip draws: what a filter chip draws, from the call site's
// `isSelected` rather than a toggle's state.
function dropdownChipContent(
  children: ReactNode,
  icon: ReactNode,
  trailingIcon: ReactNode,
  isSelected: boolean,
  surface: ReactNode,
) {
  return (state: ButtonRenderProps) => (
    <>
      {chipGlyph({ isDisabled: state.isDisabled, isSelected }, icon)}
      {chipLabel(children)}
      {chipTrailingIcon(trailingIcon)}
      {surface}
    </>
  )
}

function FilterChip({
  children,
  // oxlint-disable-next-line typescript/no-deprecated -- read to warn and to keep the deprecated prop working
  elevated,
  icon,
  onClick,
  onContextMenu,
  onKeyDown,
  onKeyUp,
  onPointerCancel,
  onPointerDown,
  onPointerLeave,
  onPointerUp,
  render,
  trailingIcon,
  variant: _variant,
  ...props
}: ChipFilterProps & RefAttributes<HTMLButtonElement>) {
  const element = { aria: ariaAttributesOf(props), onKeyDown, onKeyUp }
  warnElevated(elevated)
  // Off while disabled: React Aria still forwards pointer events to a
  // disabled element, and a press that changes nothing should not look like
  // one. Typed as Button's ripple is, since React Aria types a toggle
  // button's pointer events against a <div> rather than the <button> it
  // renders. `onClick` goes through it for the action chip's reason.
  const ripple = useRipple<FocusableElement>(
    props.isDisabled !== true,
    {
      onClick,
      onContextMenu,
      onPointerCancel,
      onPointerDown,
      onPointerLeave,
      onPointerUp,
    },
    false,
    false,
    'kanso',
  )
  // How the press in progress was made: a pointer's is the ripple's to draw,
  // and the flat pressed layer is left for a key.
  const { press, pressType } = usePressType(
    props.onPressStart,
    props.onPressEnd,
  )

  return (
    <ToggleButton
      render={toggleButtonRenderer(element, render)}
      {...ripple.handlers}
      {...props}
      {...press}
      {...mergeStatefulStyles(
        filterChipClasses({
          reserve: icon === undefined || icon === null,
          rippling: pressType !== 'keyboard',
          trailing: trailingIcon !== undefined && trailingIcon !== null,
        }),
        props,
      )}
    >
      {chipContent(children, icon, trailingIcon, ripple.surface)}
    </ToggleButton>
  )
}

// A filter chip's classes, from its render state.
function filterChipClasses(options: ChipOptions) {
  return (state: ToggleButtonRenderProps) => chipPropsFor(state, options)
}

function isAction(props: ChipProps): props is ChipActionProps {
  return props.variant === 'assist' || props.variant === 'suggestion'
}

// Whether a chip is the dropdown chip, a guard for the same reason.
function isDropdown(props: ChipProps): props is ChipDropdownProps {
  return props.variant === 'dropdown'
}

// Whether a chip is one of the two action chips. A guard rather than a
// comparison at the call, since TypeScript does not narrow the union through
// React Aria's mapped prop types on `variant` alone.
// Says once, in development, that `elevated` is deprecated: Kanso's chips are
// outlined, and the chip is drawn outlined whatever it says.
function warnElevated(elevated: boolean | undefined) {
  if (elevated === true) {
    warnDeprecated(
      'Chip',
      'elevated',
      "Kanso's chips are outlined and the chip is drawn so; leave the prop out",
    )
  }
}

export type {
  ChipActionProps,
  ChipDropdownProps,
  ChipFilterProps,
  ChipProps,
  ChipVariant,
}

export default Chip
