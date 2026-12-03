'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  ClassNameOrFunction,
  StyleOrFunction,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'

import type { ButtonDOMProps, ButtonState } from '../../button'

import { ButtonBase } from '../../button'
import { useButtonRipples } from '../../button/hooks'
import { warnDeprecatedSize } from '../../button/size'
import { fabStyles, fabTones } from '../../fab/styles'
import { useClippedTitle } from '../../hooks/useClippedTitle'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { stateLayers } from '../../styles/state-layer'

// Kanso's floating action button, from its Fab page and the `k-fab`
// classes: the one action people take most on a phone screen, raised over
// the content on `shadow-kanso-2`, the level Kanso gives what floats. It is
// 56px tall with a `radius-kanso-lg` corner and a 24px icon; given a label
// it is the extended FAB, the label in `t-label-strong` at 16px after the
// icon, 16px in from the start and 20px from the end. Kanso has one size, so
// `lg` and `xl` are deprecated and draw it too.
//
// The label stays on one line. One wider than the box the FAB is placed in
// is cut short with an ellipsis rather than wrapped onto lines the fixed
// height has no room for, and the FAB keeps inside that box. Its full text
// stays the button's name, and shows in the browser's tooltip on hover once
// it is cut short — see `useClippedTitle`.
//
// The colours, by `tone` and `variant`: `filled` draws the tone itself,
// Kanso's `ink` FAB by default or its `accent` one, and `tonal` the tone's
// quieter pair, `container` or `accent-soft`. The accent FAB is for a screen
// whose one highlighted action it is, with no spotlight card and no accent
// button beside it. `primary`, `secondary` and `tertiary` are deprecated —
// see src/fab/styles.ts for what they draw.
//
// The hover, focus and pressed layers are the label colour at Kanso's 8%,
// 10% and 12%, drawn as an image over the container, so one style serves
// every pair. Nothing lifts on hover. A press is the layer alone, as
// Material Design's FAB has it: Kanso's page shrinks a pressed FAB to 96%,
// which this one leaves out, as Button leaves out Kanso's 98%. Focus is
// Kanso's ring, 2px in the `focus-ring` role, 2px outside. Kanso gives no
// disabled FAB; a disabled one takes the disabled look every Kanso button
// takes, `ink` at 12% behind a label at 38%, and drops its shadow.
//
// Under forced colours the shadow goes and the container is painted over, so
// the button is drawn as a 1px `ButtonText` rule, as Button's are.
//
// What every button does past its own styles — the ripple, the link form, a
// parent's disabled state — is `src/button`'s, shared with Button and
// IconButton. The styles below are `src/fab`'s, shared with FabMenu's FAB.

type FabProps = Omit<ButtonDOMProps, 'aria-label' | 'isPending'> & {
  /**
   * What the FAB does, in words. A FAB without a `label` is an icon alone,
   * which has no name of its own, so give it this; with a `label` the label
   * is its name.
   */
  'aria-label'?: string
  /** The FAB's icon, drawn at Kanso's 24px. */
  children?: ReactNode
  /** A function may compute the class from the FAB's render state. */
  className?: ClassNameOrFunction<ButtonState>
  /**
   * Disables the press ripple, and draws the flat pressed layer in its
   * place. The hover and focus layers are unaffected.
   * @default false
   */
  disableRipple?: boolean
  /**
   * Where the FAB leads. Given one, it is rendered as a link — an `<a>`,
   * announced as the link it is — with the same styles and ripple.
   */
  href?: string
  /**
   * A label after the icon, which makes this the extended FAB: as tall as
   * the size, as wide as what it holds. Kept to one line, it ends in an
   * ellipsis when the FAB's container is narrower than it, and shows its
   * full text in a tooltip on hover.
   */
  label?: ReactNode
  /** The link's `rel`, when `href` is set. */
  rel?: string
  /**
   * Kanso's one size, `md`, 56px. `lg` and `xl` are deprecated and draw it
   * too.
   * @default 'md'
   */
  size?: FabSize
  /** A function may compute the style from the FAB's render state. */
  style?: StyleOrFunction<ButtonState>
  /** The link's `target`, when `href` is set. */
  target?: string
  /**
   * The colour the FAB is drawn in: `ink`, Kanso's FAB, or `accent`, the
   * product's colour, for a screen whose one highlighted action it is.
   * `primary` is deprecated and draws `accent`; `secondary` and `tertiary`
   * are deprecated and draw `ink`.
   * @default 'ink'
   */
  tone?: FabTone
  /**
   * `filled` draws the tone itself, Kanso's FAB; `tonal` draws its quieter
   * pair, `container` for ink and `accent-soft` for accent.
   * @default 'filled'
   */
  variant?: FabVariant
}

type FabSize = 'lg' | 'md' | 'xl'

type FabTone = 'accent' | 'ink' | 'primary' | 'secondary' | 'tertiary'

type FabVariant = 'filled' | 'tonal'

/**
 * A screen's primary action, raised over its content. Its icon is its
 * children; given a `label` it is the extended FAB, with the label after the
 * icon. Given `href` it is a link with the same appearance.
 *
 * ```tsx
 * <Fab aria-label="Label">
 *   <PlusIcon />
 * </Fab>
 * ```
 */
function Fab({
  children,
  label,
  // Kanso has one size, so the deprecated two draw it too, with a warning.
  size = 'md',
  tone = 'ink',
  variant = 'filled',
  ...props
}: FabProps & RefAttributes<HTMLAnchorElement | HTMLButtonElement>) {
  if (size !== 'md') {
    warnDeprecatedSize('Fab', size, 'md')
  }
  const clipped = useClippedTitle(label)
  // Whether the ripple draws the press, so the flat pressed layer stays off
  // — see src/button/hooks.ts.
  const { press, ripples } = useButtonRipples(
    props.disableRipple,
    props.onPressStart,
    props.onPressEnd,
  )

  return (
    <ButtonBase
      {...props}
      {...press}
      classes={fabClasses(label !== undefined, tone, variant, ripples)}
    >
      {children === undefined ? null : (
        <span {...stylex.props(fabStyles.icon)}>{children}</span>
      )}
      {label === undefined ? null : (
        <span {...clipped} {...stylex.props(fabStyles.label)}>
          {label}
        </span>
      )}
    </ButtonBase>
  )
}

// The FAB's classes, from React Aria's render state: the layers from what it
// reports rather than from `:hover` and `:active`, for Button's reasons — see
// its header. The flat pressed layer draws only where the ripple does not,
// with `disableRipple` or a key held down, and the hover layer gives way to
// a press, so a press is one 12% layer.
// Built by a call rather than written inline at the prop, which
// is what react-perf's no-new-function-as-prop is after.
function fabClasses(
  isExtended: boolean,
  tone: FabTone,
  variant: FabVariant,
  ripples: boolean,
) {
  return (state: ButtonState) =>
    stylex.props(
      fabStyles.base,
      focus.kansoRing,
      fabTones[variant][tone],
      isExtended ? fabStyles.labelled : fabStyles.iconOnly,
      isExtended && fabStyles.extended,
      state.isHovered && !state.isPressed && stateLayers.hovered,
      state.isFocusVisible && stateLayers.focused,
      state.isPressed && !ripples && stateLayers.pressed,
      state.isPressed && fabStyles.pressed,
      state.isDisabled && fabStyles.disabled,
      state.isDisabled && kansoDisabled.backgroundContainerClear,
      state.isDisabled && kansoDisabled.colorContentGray,
    )
}

export type { FabProps, FabSize, FabTone, FabVariant }

export default Fab
