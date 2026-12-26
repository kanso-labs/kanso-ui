import type { RefAttributes } from 'react'
import type { PopoverProps } from 'react-aria-components'

import { useContext, useMemo } from 'react'
import {
  OverlayTriggerStateContext,
  PopoverContext,
  Popover as RACPopover,
  useSlottedContext,
} from 'react-aria-components'

import { useSettledExit } from '../hooks/useSettledExit'
import { mergeRefs } from '../render/ref'

type PopupProps = PopoverProps &
  RefAttributes<HTMLElement> & {
    /** Told when the surface starts and stops leaving. */
    onLeavingChange?: ((isLeaving: boolean) => void) | undefined
  }

/**
 * React Aria's `Popover`, with the settling `useSettledExit` gives a
 * surface that leaves — see src/hooks/useSettledExit.ts. Every anchored popup
 * renders its surface through this rather than through `Popover` itself.
 * It reads the open state from the trigger's context, as React Aria's own
 * does when it is given none.
 */
function Popup({ onLeavingChange, ref, ...props }: PopupProps) {
  const isOpen = useContext(OverlayTriggerStateContext)?.isOpen ?? false
  const trigger = useSlottedContext(PopoverContext)?.triggerRef
  const settled = useSettledExit(isOpen, {
    inertWhileLeaving: true,
    onLeavingChange,
    ownTrigger: props.triggerRef,
    remountOnOpen: true,
    trigger,
  })
  const merged = useMemo(
    () => mergeRefs<HTMLElement>(settled.ref, ref ?? undefined),
    [settled.ref, ref],
  )

  return <RACPopover key={settled.key} ref={merged} {...props} />
}

export type { PopupProps }

export { Popup }
