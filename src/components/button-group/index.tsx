'use client'

import type { CSSProperties, ReactNode, RefAttributes } from 'react'
import type { ToggleButtonGroupProps as RACToggleButtonGroupProps } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { Children, isValidElement, useCallback, useState } from 'react'
import {
  ButtonContext,
  Group as RACGroup,
  ToggleButtonGroup as RACToggleButtonGroup,
} from 'react-aria-components'

import type { ButtonState } from '../../button'
import type { ButtonGroupItem } from '../../button/context'
import type { DrawnSize } from '../../button/size'
import type { ButtonShape, ButtonSize } from '../button'

import { ButtonGroupItemContext } from '../../button/context'
import { drawnSize } from '../../button/size'
import { mergeStyles } from '../../styles/merge'
import { toggleGroupRenderer } from '../../toggle-group'
import { radii, sizing, spacing } from '../../tokens/design.tokens.stylex'

// Kanso's button group, from its ButtonGroup page, with Material Design's
// expressive group's shapes and press around Buttons and IconButtons placed
// inside: the standard group, buttons set apart by Kanso's `space-kanso-sm`,
// 8px, across and down when the row wraps, and the connected group, buttons
// `space-kanso-2xs`, 2px, apart whose inner corners tighten — 4px at `xs` and
// 8px above — while the group's two ends keep the buttons' own round. A
// square connected group takes the same corner at its ends. The deprecated
// `xl` and `xxl` draw `lg`, as Button's do — see src/button/size.ts. The group draws nothing itself; it
// hands each button its size, its corners and its part in the press
// interaction through src/button/context.ts.
//
// **A press is felt across a standard group.** The pressed button widens by
// 15% of its width — the share Material Design's own group widens it by —
// and its neighbours narrow to make the room, so the group's width holds:
// both neighbours by half the gain each, or the one neighbour of a button at
// the group's end by all of it. Button takes the change as inline padding
// and IconButton as width, and both move it on the emphasized curve. Kanso's own
// page asks a group not to change its buttons' size; this is Material
// Design's expressive press, kept as the shape and motion Kanso takes from
// it.
//
// **A connected group answers a press and a selection in the corner
// instead.** Its buttons stay where they are; a pressed one's inner corners
// tighten to half their resting corner, and a selected one's round off
// entirely. Buttons under 48px in a connected group keep a 48px minimum
// width, which is their touch target.
//
// Given `selectionMode` the group is React Aria's `ToggleButtonGroup`, which
// makes every button in it a toggle and reports the selection by the
// buttons' `id`s: a radio group for `single`, a toolbar for `multiple`.
// Without it the group is React Aria's plain `Group`.
//
// React Aria announces `single` as a radio group and behaves as a toolbar,
// so that mode takes the rest of the radio group pattern from
// src/toggle-group, as SegmentedControl does. The checked button cannot be
// pressed off, unless `disallowEmptySelection` is `false`; it is the group's
// one Tab stop, so Tab lands on the choice; and the arrow keys move the
// choice as they move focus, wrapping at either end, with Home and End
// choosing the first and last button. `multiple` keeps React Aria's toolbar
// keys, where the arrows only move between buttons and Space toggles one.

// The press interaction's share, from Material Design's own button group.
const EXPANDED_RATIO = 0.15

const DISABLED = { isDisabled: true }

const styles = stylex.create({
  group: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'inline-flex',
    flexWrap: 'nowrap',
  },
  // The touch target `xs` and `md` buttons keep in a connected group.
  minimum: {
    minInlineSize: '48px',
  },
})

// The space between buttons, by variant: Kanso's 8px at every size, and 2px
// in a connected group.
const gaps = stylex.create({
  connected: { gap: spacing.kanso2xs },
  standard: { gap: spacing.kansoSm, rowGap: spacing.kansoSm },
})

// A connected button's corners on each side, set from the button's place in
// the group and its state.
const corners = stylex.create({
  shape: (start: string, end: string) => ({
    borderEndEndRadius: end,
    borderEndStartRadius: start,
    borderStartEndRadius: end,
    borderStartStartRadius: start,
  }),
})

// The inner corner each size rests at, and the corner it presses to, half
// of it. The 2px at `xs` is not a step of the radius scale and is written
// out.
const INNER = {
  lg: radii.kansoSm,
  md: radii.kansoSm,
  xs: radii.kansoXs,
}

// The round end at each size: half the button's height, or the pill where
// that is smaller, as Button's own round corner is. Not the pill's 9999px
// alone: CSS scales every corner of a box down together when two on one side
// add up to more than the side is long, so a 9999px end beside an 8px inner
// corner shrank the inner one to nothing. Half the height fits as written.
// `min()` leaves the pill in charge below that, so a scheme that squares its
// pill squares the group's ends with its Buttons. A label that wraps makes a
// button taller than this, and its ends a little less than round.
const ROUND = {
  lg: `min(${radii.kansoPill}, calc(${sizing.kansoControlXl} / 2))`,
  md: `min(${radii.kansoPill}, calc(${sizing.kansoControlMd} / 2))`,
  xs: `min(${radii.kansoPill}, calc(${sizing.kansoControlSm} / 2))`,
}

const INNER_PRESSED = {
  lg: radii.kansoXs,
  md: radii.kansoXs,
  xs: '2px',
}

type ButtonGroupProps = Omit<
  RACToggleButtonGroupProps,
  | 'children'
  | 'className'
  | 'disallowEmptySelection'
  | 'selectionMode'
  | 'style'
> &
  RefAttributes<HTMLDivElement> & {
    /** The buttons: Buttons and IconButtons, each with an `id` in a group that selects. */
    children?: ReactNode
    /** The class for the group's own element. */
    className?: string
    /**
     * Whether the checked button stays checked when it is pressed again. On
     * by default while the group selects one, since a radio group always
     * holds a choice; `false` lets a press clear it, as React Aria's own
     * default does. Off by default while it selects several, where any of
     * them can be turned off.
     * @default true while the group selects one, false while it selects several
     */
    disallowEmptySelection?: boolean
    /**
     * Makes the group select, as React Aria's `ToggleButtonGroup`: `single`
     * for one at a time, `multiple` for any number. Left out, the group's
     * buttons are plain buttons.
     */
    selectionMode?: RACToggleButtonGroupProps['selectionMode']
    /**
     * The shape a connected group gives its two ends: `round`, the pill, or
     * `square`, the size's corner, which its inner corners take as well.
     * @default 'round'
     */
    shape?: ButtonShape
    /**
     * The size every button in the group takes, unless it names its own, and
     * the size the group shapes them for. `xl` and `xxl` are deprecated and
     * render at `lg`, as Button's do.
     * @default 'md'
     */
    size?: ButtonSize
    /** The style for the group's own element. */
    style?: CSSProperties
    /**
     * `standard` sets the buttons 8px apart and widens a pressed one;
     * `connected` sets them 2px apart with tighter inner corners.
     * @default 'standard'
     */
    variant?: ButtonGroupVariant
  }

type ButtonGroupVariant = 'connected' | 'standard'

type Press = { delta: number; index: number }

/**
 * A row of Buttons and IconButtons drawn as the button groups page's
 * standard or connected group. Given `selectionMode`, its buttons are
 * toggles whose selection the group keeps, by their `id`s. Selecting one at
 * a time behaves as a radio group, which React Aria's `ToggleButtonGroup`
 * does not: the checked button stays checked when pressed again, Tab lands
 * on it, and the arrow keys check the button they move to, wrapping at
 * either end.
 *
 * ```tsx
 * <ButtonGroup aria-label="Label" selectionMode="single" variant="connected">
 *   <Button id="first">First item</Button>
 *   <Button id="second">Second item</Button>
 *   <Button id="third">Third item</Button>
 * </ButtonGroup>
 * ```
 */
function ButtonGroup({
  children,
  className,
  disallowEmptySelection,
  ref,
  selectionMode,
  shape = 'round',
  size,
  style,
  variant = 'standard',
  ...props
}: ButtonGroupProps) {
  const [press, setPress] = useState<null | Press>(null)
  const items = Children.toArray(children).filter(isValidElement)
  const drawn = drawnSize(size ?? 'md', 'ButtonGroup')
  const groupProps = mergeStyles(stylex.props(styles.group, gaps[variant]), {
    className,
    style,
  })
  const endPress = useCallback(() => {
    setPress(null)
  }, [])

  const content = items.map((child, index) => (
    <ButtonGroupItemContext
      key={child.key ?? index}
      value={itemFor({
        count: items.length,
        endPress,
        index,
        press,
        setPress,
        shape,
        size: size === undefined ? undefined : drawn,
        variant,
      })}
    >
      {child}
    </ButtonGroupItemContext>
  ))

  if (selectionMode !== undefined) {
    const single = selectionMode === 'single'
    return (
      <RACToggleButtonGroup
        ref={ref}
        selectionMode={selectionMode}
        {...props}
        disallowEmptySelection={disallowEmptySelection ?? single}
        render={toggleGroupRenderer(props.render, single)}
        {...groupProps}
      >
        {content}
      </RACToggleButtonGroup>
    )
  }

  // A plain group disables its buttons through React Aria's own context,
  // which Button and IconButton read; a selecting one does it itself.
  return (
    <RACGroup
      aria-label={props['aria-label']}
      aria-labelledby={props['aria-labelledby']}
      ref={ref}
      {...groupProps}
    >
      {props.isDisabled === true ? (
        <ButtonContext value={DISABLED}>{content}</ButtonContext>
      ) : (
        content
      )}
    </RACGroup>
  )
}

// A connected button's corners: the group's ends keep the outer shape, and
// every edge it shares with a neighbour takes the inner corner, tighter while
// pressed and round once selected — a press wins over a selection.
function connectedStyles(
  index: number,
  count: number,
  size: DrawnSize,
  shape: ButtonShape,
  state: ButtonState,
) {
  const outer = shape === 'square' ? INNER[size] : ROUND[size]
  const inner = state.isPressed
    ? INNER_PRESSED[size]
    : state.isSelected === true
      ? ROUND[size]
      : INNER[size]
  const start = index === 0 ? outer : inner
  const end = index === count - 1 ? outer : inner

  return [
    corners.shape(start, end),
    (size === 'xs' || size === 'md') && styles.minimum,
  ]
}

// One button's part in the group: its size, its corners in a connected
// group, and its share of a press in a standard one.
function itemFor({
  count,
  endPress,
  index,
  press,
  setPress,
  shape,
  size,
  variant,
}: {
  count: number
  endPress: () => void
  index: number
  press: null | Press
  setPress: (press: Press) => void
  shape: ButtonShape
  size: DrawnSize | undefined
  variant: ButtonGroupVariant
}): ButtonGroupItem {
  const sized = size ?? 'md'
  if (variant === 'connected') {
    return {
      shift: 0,
      size,
      styles: (state: ButtonState) =>
        connectedStyles(index, count, sized, shape, state),
    }
  }

  return {
    onPressEnd: endPress,
    onPressStart: (width: number) => {
      setPress({ delta: width * EXPANDED_RATIO, index })
    },
    shift: shiftFor(index, count, press),
    size,
  }
}

// How far a standard group moves one button's width while a press is held:
// the pressed button gains the whole share, and its neighbours give it up —
// half each, or all of it from the one neighbour of a button at an end.
function shiftFor(index: number, count: number, press: null | Press) {
  if (press === null) {
    return 0
  }
  if (index === press.index) {
    return press.delta
  }
  if (Math.abs(index - press.index) !== 1) {
    return 0
  }
  const atEnd = press.index === 0 || press.index === count - 1
  return -(atEnd ? press.delta : press.delta / 2)
}

export type { ButtonGroupProps, ButtonGroupVariant }

export default ButtonGroup
