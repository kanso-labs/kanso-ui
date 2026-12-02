import type { Ref } from 'react'
import type { FocusableElement, PressEvent } from 'react-aria-components'

import { useState } from 'react'
import { ButtonContext, useSlottedContext } from 'react-aria-components'

import type { ButtonDOMProps } from '.'

import { useRipple } from '../hooks/useRipple'
import { ariaAttributesOf } from '../render/aria'
import { refCallback } from '../render/ref'

// The hook half of `src/button`, apart from ./index.tsx so that file exports
// components alone — which is what keeps fast refresh working for it, the
// same arrangement `src/drag` uses.

/** What {@link useButtonBase} takes off a button's props for itself. */
type ButtonBaseInput = Pick<
  ButtonDOMProps,
  | 'isDisabled'
  | 'onClick'
  | 'onContextMenu'
  | 'onKeyDown'
  | 'onKeyUp'
  | 'onPointerCancel'
  | 'onPointerDown'
  | 'onPointerLeave'
  | 'onPointerUp'
  | 'slot'
> & {
  disableRipple?: boolean
  ref?: Ref<HTMLAnchorElement | HTMLButtonElement>
}

/**
 * What a button does past React Aria, whichever of its elements it renders:
 * the disabled state a parent's context sets, the ripple, and the `aria-*`
 * props and keyboard handlers React Aria would drop or wrap. Hands back the
 * props it did not take, for the element.
 *
 * Shared by ButtonBase and by IconButton's toggle, which is React Aria's
 * `ToggleButton` rather than either element ButtonBase renders.
 */
function useButtonBase<Props extends ButtonBaseInput>(
  input: Props,
  isPending: boolean,
) {
  const {
    disableRipple = false,
    isDisabled,
    onClick,
    onContextMenu,
    onKeyDown,
    onKeyUp,
    onPointerCancel,
    onPointerDown,
    onPointerLeave,
    onPointerUp,
    ref,
    ...props
  } = input

  // A parent's context may disable the button — React Aria's own fields
  // disable the buttons they hold with them, a number field's stepper at the
  // end of its range and a search field's clear button with the field — and
  // React Aria takes a prop over its context, so a default of `false` here
  // would keep the button enabled whatever the parent said. The call site's
  // own prop still wins where it is given; the context is read for the
  // ripple, which has to know before the render state does.
  const context = useSlottedContext(ButtonContext, input.slot)
  const disabled = isDisabled ?? context?.isDisabled ?? false

  // The rest of the props (className/style, etc.) are handed back rather
  // than given to the ripple: `className` and `style` there may be functions
  // of render state, which the ripple's own handler-only merge doesn't need
  // to know about. It is also why ButtonBase merges the styles through
  // mergeStatefulStyles rather than the plain mergeStyles. The ripple is off
  // while disabled: React Aria still forwards pointer events to a disabled
  // element, and a press that changes nothing should not look like one.
  //
  // Off while pending for the same reason, and for a second one. React Aria
  // nulls out the handlers it derived itself while pending — the click among
  // them — but not the separate copy of the global pointer events that
  // carries ours, so a press still reached the ripple and started it while
  // the click that would have ended it never arrived. The ripple stayed at
  // its pressed opacity until some later press completed a cycle of its own.
  const ripple = useRipple<FocusableElement>(
    !disableRipple && !disabled && !isPending,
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
    // The actions family presses at Kanso's opacity, the one its flat pressed
    // layer uses with the ripple off or a key held, so a press reads the same
    // either way. Everything that renders through here is in that family.
    'kanso',
  )

  return {
    disabled,
    element: { aria: ariaAttributesOf(props), onKeyDown, onKeyUp },
    props,
    // The element is a button, a link or IconButton's toggle, so the ref is
    // typed as a link or a button and handed to each as the callback all
    // three accept — see src/render/ref.ts.
    ref: refCallback(ref),
    ripple,
  }
}

/**
 * Whether a button's ripple draws the press in progress, which is when its
 * flat pressed layer stays off: the ripple is on and no key holds the button
 * down, since the ripple answers a key only once it is released. Shared by
 * every button in the actions family, so each presses at one 12% layer.
 */
function useButtonRipples(
  disableRipple: boolean | undefined,
  onPressStart: ((event: PressEvent) => void) | undefined,
  onPressEnd: ((event: PressEvent) => void) | undefined,
) {
  const { press, pressType } = usePressType(onPressStart, onPressEnd)
  return {
    press,
    ripples: disableRipple !== true && pressType !== 'keyboard',
  }
}

/**
 * Whether the button is being pressed right now, by a pointer or a key, as
 * opposed to reported pressed. React Aria's `DialogTrigger` and
 * `MenuTrigger` hand their trigger `isPressed` through its press context for
 * as long as the overlay is open, and `Select` and the pickers do the same
 * through `ButtonContext`, so the render state's `isPressed` cannot tell an
 * open overlay from a press. A press still reports its own start and end
 * through `onPressChange`, which is what this follows. The call site's own
 * handler is called as well.
 */
function useOwnPress(
  onPressChange: ((isPressed: boolean) => void) | undefined,
) {
  const [isPressing, setPressing] = useState(false)

  return {
    isPressing,
    onPressChange: (isPressed: boolean) => {
      setPressing(isPressed)
      onPressChange?.(isPressed)
    },
  }
}

/**
 * How the press in progress was made, and the handlers that follow it, for a
 * host that draws its flat pressed layer only where the ripple does not. The
 * ripple grows under a pointer; a key, or a screen reader's virtual press,
 * reaches it as no pointer at all, so those draw the flat layer in its place.
 * Without this the two stacked under a pointer, two 12% layers reading as
 * about 23%. The call site's own handlers are called as well.
 */
function usePressType(
  onPressStart: ((event: PressEvent) => void) | undefined,
  onPressEnd: ((event: PressEvent) => void) | undefined,
) {
  const [pressType, setPressType] = useState<null | PressEvent['pointerType']>(
    null,
  )

  return {
    press: {
      onPressEnd: (event: PressEvent) => {
        setPressType(null)
        onPressEnd?.(event)
      },
      onPressStart: (event: PressEvent) => {
        setPressType(event.pointerType)
        onPressStart?.(event)
      },
    },
    pressType,
  }
}

/**
 * A toggle's state, for a button that is a toggle on its own rather than in
 * a selecting group: the call site's `isSelected` where it holds the state,
 * otherwise the button's own, starting from `defaultSelected`. `toggle` is
 * what a press calls, and reports the new state through `onChange` either
 * way. Called whether or not the button is a toggle, so that becoming one
 * changes no hook order.
 */
function useSelection({
  defaultSelected,
  isSelected,
  onChange,
}: {
  defaultSelected?: boolean | undefined
  isSelected?: boolean | undefined
  onChange?: ((isSelected: boolean) => void) | undefined
}) {
  const [own, setOwn] = useState(defaultSelected ?? false)
  const selected = isSelected ?? own

  return {
    selected,
    toggle: () => {
      setOwn(!selected)
      onChange?.(!selected)
    },
  }
}

export {
  useButtonBase,
  useButtonRipples,
  useOwnPress,
  usePressType,
  useSelection,
}
