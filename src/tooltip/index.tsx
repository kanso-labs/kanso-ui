import type { ContextType, ReactNode, RefCallback, RefObject } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import {
  TooltipContext,
  TooltipTrigger,
  TooltipTriggerStateContext,
  useSlottedContext,
} from 'react-aria-components'
import { useUNSAFE_PortalContext as usePortalContext } from 'react-aria/PortalProvider'
import { FocusableContext } from 'react-aria/private/interactions/useFocusable'
import { useExitAnimation } from 'react-aria/private/utils/animation'
import {
  getPropagationTargets,
  nodeContains,
} from 'react-aria/private/utils/shadowdom/DOMFunctions'
import { useEffectEvent as useStableCallback } from 'react-aria/private/utils/useEffectEvent'
import { useTooltip } from 'react-aria/useTooltipTrigger'
import { createPortal } from 'react-dom'

import { useSettledExit } from '../hooks/useSettledExit'
import { mergeRefs } from '../render/ref'
import { overlay } from '../styles/overlay'
import { placeTooltip } from './place'
import { TOOLTIP_DELAY, tooltipStyles } from './styles'

// The tooltip an unavailable IconButton shows its reason in. It is Tooltip
// with its one arrangement fixed — below the button, or above it for want of
// room — and drawn from the same styles, so the two look and move alike.
//
// An AppBar's button that has given up its label shows its name in it too —
// `collapsesLabel` in Button — brought by the bar rather than by every Button.
//
// **It is here for its weight.** Every IconButton can be unavailable, so every
// page with one carries what this imports, and TextField and Snackbar bring an
// IconButton along. React Aria's trigger is light: when a tooltip opens and
// closes, how long a pointer rests, one open at a time across the page. Its
// surface is not, since it can sit on any side of anything, and brings the
// positioning a popover needs. So the trigger is React Aria's, and shares its
// timing with every other tooltip on the page, and the surface is this one,
// placed by ./place.ts.
//
// **It is not loaded on demand**, though it is needed only while a button is
// unavailable. The commonest reason is a lost connection, and a chunk first
// asked for then is one that cannot arrive: the button would be drawn as
// unavailable and never show a sighted reader why.

// How long after the visible part of the window changes size a scroll is taken
// for part of that change, as an on-screen keyboard pushes the page up, rather
// than for the reader leaving. React Aria's figure.
const RESIZE_SETTLES_AFTER = 500

type TriggerState = NonNullable<ContextType<typeof TooltipTriggerStateContext>>

/**
 * What closes the tooltip around the button and nothing that opens it, so one
 * already open as the button becomes unavailable still goes with the focus or
 * the pointer.
 */
function closersOf(around: ContextType<typeof FocusableContext>) {
  return around === null
    ? null
    : {
        onBlur: around.onBlur,
        onKeyDown: around.onKeyDown,
        onPointerDown: around.onPointerDown,
        onPointerLeave: around.onPointerLeave,
        ref: around.ref,
      }
}

/** The reason, portalled where every overlay goes, while there is one. */
function Reason({ label }: { label: ReactNode }) {
  const state = useContext(TooltipTriggerStateContext)
  const buttonRef = useSlottedContext(TooltipContext)?.triggerRef
  const { getContainer } = usePortalContext()
  // An exit cancelled partway would otherwise leave the tooltip on the page at
  // opacity 0, as Tooltip's would — see src/hooks/useSettledExit.ts.
  const settled = useSettledExit(state?.isOpen ?? false, {
    inertWhileLeaving: false,
    remountOnOpen: false,
  })

  // A button that becomes available with its tooltip open is left by a
  // trigger that no longer hears it, so the tooltip is closed here rather than
  // found open the next time there is a reason.
  const isStale = label === undefined && state?.isOpen === true
  useEffect(() => {
    if (isStale) {
      state.close(true)
    }
  }, [isStale, state])

  if (label === undefined || buttonRef === undefined || !state) {
    return null
  }
  return (
    <ReasonSurface
      buttonRef={buttonRef}
      getContainer={getContainer}
      key={settled.key}
      label={label}
      settledRef={settled.ref}
      state={state}
    />
  )
}

/**
 * The tooltip's surface, on the page while it is open and while it fades out.
 * It goes as the page scrolls the button from under it, as React Aria's does,
 * and stays while a pointer rests on it.
 */
function ReasonSurface({
  buttonRef,
  getContainer,
  label,
  settledRef,
  state,
}: {
  buttonRef: RefObject<Element | null>
  getContainer: (() => HTMLElement | null) | null | undefined
  label: ReactNode
  settledRef: RefCallback<HTMLElement>
  state: TriggerState
}) {
  const ref = useRef<HTMLDivElement>(null)
  const merged = useMemo(
    () => mergeRefs<HTMLDivElement>(settledRef, ref),
    [settledRef],
  )
  const { isOpen } = state
  const { tooltipProps } = useTooltip({}, state)
  // One tooltip giving way to the next goes at once, as React Aria has it.
  const isLeaving = useExitAnimation(ref, isOpen)
  const isExiting = isLeaving && !state.shouldSkipAnimation
  const close = useStableCallback(() => {
    state.close(true)
  })

  // Before the first paint, and again whenever either box or the window
  // changes size: a reason that changes, a font that arrives. A pinch leaves
  // it where it is, so it grows with the page under the reader's fingers.
  useLayoutEffect(() => {
    const tooltip = ref.current
    const button = buttonRef.current
    if (!isOpen || tooltip === null || button === null) {
      return undefined
    }
    const seen = window.visualViewport
    const scale = seen?.scale
    let settling: ReturnType<typeof setTimeout> | undefined

    const place = () => {
      if (seen?.scale === scale) {
        placeTooltip(tooltip, button)
      }
    }
    const onSeenResize = () => {
      clearTimeout(settling)
      settling = setTimeout(() => {
        settling = undefined
      }, RESIZE_SETTLES_AFTER)
      place()
    }
    const onSeenScroll = () => {
      if (settling !== undefined) {
        onSeenResize()
      }
    }
    const onScroll = ({ target }: Event) => {
      if (settling !== undefined) {
        onSeenResize()
        // Something else on the page scrolling leaves the button where it is.
      } else if (!(target instanceof Node) || nodeContains(target, button)) {
        close()
      }
    }

    place()
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    observer?.observe(tooltip)
    observer?.observe(button)
    window.addEventListener('resize', place)
    seen?.addEventListener('resize', onSeenResize)
    seen?.addEventListener('scroll', onSeenScroll)
    // The window, and each shadow root the button is in, whose own scrolls
    // stop at it.
    const scrolled = getPropagationTargets(button)
    for (const target of scrolled) {
      target.addEventListener('scroll', onScroll, true)
    }
    return () => {
      clearTimeout(settling)
      observer?.disconnect()
      window.removeEventListener('resize', place)
      seen?.removeEventListener('resize', onSeenResize)
      seen?.removeEventListener('scroll', onSeenScroll)
      for (const target of scrolled) {
        target.removeEventListener('scroll', onScroll, true)
      }
    }
  }, [buttonRef, close, isOpen])

  if (!isOpen && !isExiting) {
    return null
  }
  return createPortal(
    <div
      {...tooltipProps}
      data-exiting={isExiting || undefined}
      ref={merged}
      {...stylex.props(
        overlay.popup,
        tooltipStyles.container,
        tooltipStyles.placed,
        isExiting && tooltipStyles.exiting,
      )}
    >
      {label}
    </div>,
    getContainer?.() ?? document.body,
  )
}

/**
 * Opens a tooltip for the button inside it while there is a reason, and
 * otherwise leaves the button to a Tooltip around it. Either way the button
 * sits at the same place in the tree, so it stays the same element.
 */
function ReasonTooltip({
  children,
  isName = false,
  label,
}: {
  children: ReactNode
  /**
   * Whether the label is the button's own name rather than a word about it.
   * The button is then not described by it, or the name would be read twice.
   */
  isName?: boolean
  /** What the tooltip says, or undefined while there is nothing to say. */
  label: ReactNode
}) {
  // What a Tooltip around the button hands it, read before React Aria's
  // trigger below puts its own in the way.
  const around = useContext(FocusableContext)
  const isOwn = label !== undefined
  // React Aria's trigger takes up whatever trigger is around it, so without
  // this a focused button would open both, and the outer one would win.
  return (
    <FocusableContext value={isOwn ? closersOf(around) : null}>
      <TooltipTrigger delay={TOOLTIP_DELAY}>
        <TriggerScope around={around} isName={isName} isOwn={isOwn}>
          {children}
        </TriggerScope>
        <Reason label={label} />
      </TooltipTrigger>
    </FocusableContext>
  )
}

/** Hands the button its own tooltip's trigger, or the one around it. */
function TriggerScope({
  around,
  children,
  isName,
  isOwn,
}: {
  around: ContextType<typeof FocusableContext>
  children: ReactNode
  isName: boolean
  isOwn: boolean
}) {
  const trigger = useContext(FocusableContext)
  const own = isName ? { ...trigger, 'aria-describedby': undefined } : trigger
  return (
    <FocusableContext value={isOwn ? own : around}>{children}</FocusableContext>
  )
}

export { ReasonTooltip }
