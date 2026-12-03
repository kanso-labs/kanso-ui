import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'

import { CheckGlyph } from '../glyphs'
import { focus } from '../styles/focus'
import { kansoDisabled } from '../styles/kanso-disabled'
import { stateLayers } from '../styles/state-layer'
import { ChipLabel } from './label'
import { chipLayers, chipStyles } from './styles'

interface RemoveState {
  isDisabled: boolean
  isHovered: boolean
  isPressed: boolean
}

/**
 * What a chip draws before its label: the check while it is selected, its own
 * icon while it is not, and for an unselected chip with no icon, a slot folded
 * to nothing that opens when it is selected. A chip that can never be selected
 * passes `selectable` as false and draws nothing there. Returns a node rather
 * than letting the type be inferred, since `ReactNode` is a union that
 * includes a promise and an inferred one has to be `async`.
 *
 * The check takes the icon's place rather than joining it, as Kanso's page
 * draws a filter chip. So a chip with an icon keeps its width when it is
 * chosen, and one without keeps it too, since the slot's room is the chip's
 * padding while it is folded — see `reserved` and the header of `./styles`.
 * The slot is kept mounted while folded so the check has somewhere to fade
 * from.
 *
 * Shared rather than written at each of the two call sites: Chip and
 * ChipGroup's chip draw the same pill from `./styles`, and a check written
 * twice is the drift that module exists to stop. Not a component of the
 * library's own and not exported from the package; see `src/row` for the
 * same arrangement around a list's row.
 */
function chipGlyph(
  state: { isDisabled: boolean; isSelected: boolean },
  icon?: ReactNode,
  selectable = true,
): ReactNode {
  const hasIcon = icon !== undefined && icon !== null
  if (!hasIcon && (selectable || state.isSelected)) {
    return (
      <span
        {...stylex.props(
          chipStyles.glyph,
          chipStyles.glyphOpening,
          !state.isSelected && chipStyles.glyphFolded,
        )}
      >
        <CheckGlyph {...stylex.props(chipStyles.glyphSvg)} />
      </span>
    )
  }
  if (state.isSelected) {
    return (
      <span {...stylex.props(chipStyles.glyph)}>
        <CheckGlyph {...stylex.props(chipStyles.glyphSvg)} />
      </span>
    )
  }
  if (!hasIcon) {
    return null
  }
  return <span {...stylex.props(chipStyles.glyph)}>{icon}</span>
}

/**
 * The label a chip draws, in a span of its own so it can be cut short with an
 * ellipsis rather than wrapped out of the pill; see the header of `./styles`.
 * A label cut short shows its full text in the browser's tooltip on hover —
 * see `useClippedTitle`. Shared for the reason `chipGlyph` is, by all three
 * components that draw the pill.
 */
function chipLabel(children: ReactNode): ReactNode {
  return <ChipLabel>{children}</ChipLabel>
}

/**
 * The pill's styles in the render state React Aria hands a chip's
 * `className`, for Chip's two buttons and ChipGroup's tag alike. StyleX
 * cannot target `[data-selected]` on the element it is styling, so the fill
 * is chosen here rather than in CSS — which is also why an uncontrolled chip
 * styles itself without keeping a copy of its state.
 *
 * Shared for the reason `chipGlyph` is: the order is the precedence. The
 * hover, focus and pressed layers come from the render state over the fill —
 * focus over hover, and a press over both — and disabled comes last so it
 * wins over all of them, since StyleX replaces a property whole. The pressed
 * layer is drawn only while `rippling` is false, for a press the ripple is
 * not drawing, so a press is Kanso's 12% once.
 *
 * `reserve` is whether the chip keeps the check's room while it is not
 * drawing it — a chip that can be selected and has no icon of its own — and
 * `removable` whether it ends in a remove button and `trailing` whether it
 * ends in a trailing icon: either keeps its end where it is, so the whole
 * room goes before the label and only the check moves. `inert` marks a chip a
 * press does nothing to, which draws the arrow rather than the pointer and
 * no layer.
 */
function chipPropsFor(
  state: {
    isDisabled: boolean
    isFocusVisible: boolean
    isHovered: boolean
    isPressed: boolean
    isSelected: boolean
  },
  {
    inert = false,
    removable = false,
    reserve = false,
    rippling = false,
    trailing = false,
  }: {
    inert?: boolean
    removable?: boolean
    reserve?: boolean
    rippling?: boolean
    trailing?: boolean
  } = {},
) {
  const layered = !state.isDisabled && !inert
  const keeping = reserve && !state.isSelected

  return stylex.props(
    chipStyles.base,
    inert && chipStyles.inert,
    chipStyles.target,
    focus.kansoRing,
    state.isSelected && chipStyles.selected,
    keeping &&
      (removable || trailing ? chipStyles.reservedStart : chipStyles.reserved),
    removable && chipStyles.withRemove,
    // A pointer pressing is over what it presses, so the hover layer gives
    // way to the ripple too, or the two would stack.
    layered &&
      state.isHovered &&
      !(state.isPressed && rippling) &&
      stateLayers.hovered,
    layered && state.isFocusVisible && stateLayers.focused,
    layered && state.isPressed && !rippling && stateLayers.pressed,
    state.isDisabled && chipStyles.disabled,
    state.isDisabled && kansoDisabled.colorContentGray,
    state.isDisabled &&
      (state.isSelected
        ? chipStyles.disabledSelected
        : chipStyles.disabledUnselected),
    state.isDisabled &&
      (state.isSelected
        ? kansoDisabled.backgroundContainer
        : kansoDisabled.borderContainerGray),
  )
}

/**
 * The close target's class, from its button's own render state, so its
 * hover and pressed layers follow React Aria's report rather than `:hover`
 * and `:active` — see `chipLayers` — and a disabled chip's close target
 * takes the chip's cursor. A function, which React Aria's `className` takes
 * alongside a string.
 *
 * This one is for a group that selects nothing, where the target reaches
 * Kanso's 48px back over its chip; `chipRemoveSelectingClassName` is for a
 * group that selects, where it stops at the label. See `remove` in
 * ./styles.ts.
 */
function chipRemoveClassName(state: RemoveState) {
  return removeClassNameOf(state, false)
}

/**
 * The close target's class in a group that selects: `chipRemoveClassName`,
 * with a reach that stops at the label, so a press on the label's end
 * selects the chip rather than removing it.
 */
function chipRemoveSelectingClassName(state: RemoveState) {
  return removeClassNameOf(state, true)
}

/**
 * What a chip draws after its label: its trailing icon, in the 18dp slot the
 * leading one takes, trimming the chip's padding at its own end instead. It
 * keeps the chip's content colour, which is the page's trailing icon role in
 * every state, and it stays while the chip is selected, since the check
 * takes the leading slot alone. Nothing at all for a chip with none. Beside
 * `chipGlyph` so the two slots are drawn from one box.
 */
function chipTrailingIcon(icon?: ReactNode): ReactNode {
  if (icon === undefined || icon === null) {
    return null
  }
  return (
    <span {...stylex.props(chipStyles.glyph, chipStyles.trailing)}>{icon}</span>
  )
}

/** The close target's class, reaching back to the label or 48px across. */
function removeClassNameOf(state: RemoveState, selects: boolean) {
  return (
    stylex.props(
      chipStyles.remove,
      selects && chipStyles.removeBesideLabel,
      state.isHovered && chipLayers.removeHovered,
      state.isPressed && chipLayers.removePressed,
      state.isDisabled && chipStyles.removeDisabled,
    ).className ?? ''
  )
}

export {
  chipGlyph,
  chipLabel,
  chipPropsFor,
  chipRemoveClassName,
  chipRemoveSelectingClassName,
  chipTrailingIcon,
}
