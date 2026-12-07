import type {
  MouseEvent,
  MouseEventHandler,
  PointerEvent,
  PointerEventHandler,
  ReactNode,
} from 'react'

import * as stylex from '@stylexjs/stylex'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { RippleOpacity } from '../styles/ripple'

import {
  RIPPLE_FADE_OUT_MS,
  RIPPLE_SHOWN,
  rippleOpacity,
  rippleStyles,
} from '../styles/ripple'
import { motionDurationMs, motionEasing, spacingPx } from '../tokens/values'

// Every timing this file drives is a motion token, spent at the point of use
// below. They come from tokens/values rather than the StyleX theme because
// element.animate() and setTimeout both reject a token's var() form, and the
// same is true of the one geometry token: `PADDING` is added to a radius, and
// a var() would concatenate rather than add. See src/styles/ripple.ts for the
// opacity half of the mechanism, whose three timings are deliberately not
// tokens.

/** How far the ripple grows past the host's corners. `spacing.sm`. */
const PADDING = spacingPx.sm

// The rest are ratios and a pixel floor that no token group covers — spacing
// is layout rhythm, and nothing in the set holds bare geometric ratios.
const INITIAL_ORIGIN_SCALE = 0.2
const SOFT_EDGE_MINIMUM_SIZE = 75
const SOFT_EDGE_CONTAINER_RATIO = 0.35

// Static input, so this is computed once for every consumer of the module
// rather than once per component instance.
const surfaceProps = stylex.props(rippleStyles.surface)

/**
 * On touch: `Inactive -> TouchDelay -> WaitingForClick -> Inactive`, or
 * `Inactive -> TouchDelay -> Holding -> WaitingForClick -> Inactive` for a
 * held press.
 *
 * On mouse or pen: `Inactive -> WaitingForClick -> Inactive`.
 */
const RippleState = {
  /** A touch has been confirmed as a press (held past the touch delay). */
  Holding: 2,
  /** No press in progress. Touch down moves to TouchDelay; mouse/pen down moves to WaitingForClick. */
  Inactive: 0,
  /** Touch down received; waiting to see if it's a tap or a scroll/swipe. */
  TouchDelay: 1,
  /** The press has finished growing; waiting for the click that ends it. */
  WaitingForClick: 3,
} as const
type ReleaseHandlers<HostElement extends Element> = Omit<
  RippleEventHandlers<HostElement>,
  'onClick'
>

interface RippleEventHandlers<HostElement extends Element> {
  onClick?: MouseEventHandler<HostElement>
  onContextMenu?: MouseEventHandler<HostElement>
  onPointerCancel?: PointerEventHandler<HostElement>
  onPointerDown?: PointerEventHandler<HostElement>
  onPointerLeave?: PointerEventHandler<HostElement>
  onPointerUp?: PointerEventHandler<HostElement>
}

type RippleState = (typeof RippleState)[keyof typeof RippleState]

function isTouch(event: PointerEvent) {
  return event.pointerType === 'touch'
}

/**
 * Whether the reader has asked the OS for less motion.
 *
 * Growth is a Web Animations call, which makes it the one animation in the
 * library no `@media (prefers-reduced-motion: reduce)` branch can reach — see
 * src/styles/ripple.ts for the opacity half, which is CSS and carries one.
 *
 * Read at the press rather than once at mount, so a reader who changes the
 * setting is answered by their next press rather than by their next reload.
 * The press already reads layout through `getBoundingClientRect`, which costs
 * more than this does.
 */
function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Renders a press ripple that grows from the pointer's position, or from
 * the element's center for a keyboard or other non-pointer activation.
 *
 * Growth runs via the Web Animations API on a single reused element (no
 * per-click DOM nodes to clean up), over a fixed duration independent of how
 * long the element is held — a real press-and-hold keeps the ripple
 * growing until release, while a quick tap is still held visible for a
 * minimum duration so it plays a complete animation rather than a flicker.
 *
 * Merges its own handlers with `externalHandlers` (e.g. a component's own
 * consumer-supplied props — ripple's own run first, then the external
 * ones) and returns `handlers` to spread onto the interactive element and
 * `surface`, the node to render as a child. The host element must
 * establish a positioning context (`position: relative` or similar) so
 * `surface`, which fills it via `inset: 0`, clips to its bounds and
 * inherits its shape. A host can render `surface` in a positioned part of
 * itself instead, and the ripple then grows in that part alone, from where
 * the pointer is over it: a navigation destination draws it in its
 * indicator.
 *
 * Pass `enabled: false` to opt out — no ripple listeners are attached and
 * no surface is rendered, leaving `externalHandlers` and a component's own
 * hover/press state layer (if any) untouched.
 *
 * Pass `endsOnRelease` for a host that never hears its own click: a
 * collection row, whose clicks React Aria's press handling keeps for itself.
 * The press then ends when the pointer is released over the host rather than
 * on the click that would follow, still held for the minimum a short press
 * gets. A keyboard press reaches such a host as no pointer event at all, so
 * it draws no ripple there unless the host plays one.
 *
 * `play` is that: a whole press from the middle of the surface, as a click
 * with no pointer before it plays, for a host that learns of a press some
 * other way. A checkbox calls it for a key, which reaches its input rather
 * than the label its ripple listens on.
 *
 * `opacity` is how far a press fades in: `standard`, the library's pressed
 * state layer, unless the host names `kanso`, Kanso's — see
 * src/styles/ripple.ts. A host drawing a flat pressed layer of its own passes
 * the opacity that layer uses, so the two read alike.
 *
 * Pass `centred` for a host whose presses land beside its surface as well as
 * on it: a checkbox, whose label runs the width of its row. Every press then
 * grows from the middle of the surface, as a key's does. Following the
 * pointer, a press at the far end of the label grew from hundreds of pixels
 * away and reached the control only as the growth ended.
 *
 * `handlers`, `play` and `surface` are hand-memoized (not left to build-tool
 * optimization) so a consumer rendering many instances — a list of icon
 * buttons, say — can memoize around them too, and so stability doesn't
 * depend on any particular compiler being configured.
 */
// A host ending on the release never hears a click, so nothing is taken for
// one and none is handed back: the handlers are the pointer ones alone, which
// is also what a collection row's type admits.
function useRipple<HostElement extends Element = Element>(
  enabled: boolean,
  externalHandlers: ReleaseHandlers<HostElement>,
  endsOnRelease: true,
  centred?: boolean,
  opacity?: RippleOpacity,
): {
  handlers: ReleaseHandlers<HostElement>
  play: () => void
  surface: ReactNode
}
function useRipple<HostElement extends Element = Element>(
  enabled?: boolean,
  externalHandlers?: RippleEventHandlers<HostElement>,
  endsOnRelease?: false,
  centred?: boolean,
  opacity?: RippleOpacity,
): {
  handlers: RippleEventHandlers<HostElement>
  play: () => void
  surface: ReactNode
}
function useRipple<HostElement extends Element = Element>(
  enabled = true,
  externalHandlers: RippleEventHandlers<HostElement> = {},
  endsOnRelease = false,
  centred = false,
  opacity: RippleOpacity = 'standard',
): {
  handlers: RippleEventHandlers<HostElement>
  play: () => void
  surface: ReactNode
} {
  const [pressed, setPressed] = useState(false)
  // Whether the ripple is drawn at all: pressed, or fading once released.
  // Marked on the surface, with which of the two it is, where a host's own
  // layers read it — see `RIPPLE_SHOWN`.
  const [shown, setShown] = useState(false)
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const rippleRef = useRef<HTMLSpanElement>(null)
  const state = useRef<RippleState>(RippleState.Inactive)
  const growAnimation = useRef<Animation | undefined>(undefined)
  const rippleStartEvent = useRef<PointerEvent<HostElement> | undefined>(
    undefined,
  )
  const initialSize = useRef(0)
  const rippleScale = useRef('1')
  // Removes the listeners a press keeps on its host's document, while one is
  // in flight — see `listenBeyondHost`.
  const removeDocumentListeners = useRef<(() => void) | undefined>(undefined)

  // Whether `event` comes from the pointer a press would follow: the primary
  // one, and the one that started the press already in flight, if any.
  const isPressPointer = useCallback((event: PointerEvent<HostElement>) => {
    if (!event.isPrimary) {
      return false
    }
    const startEvent = rippleStartEvent.current
    return !startEvent || startEvent.pointerId === event.pointerId
  }, [])

  const shouldReactToEvent = useCallback(
    (event: PointerEvent<HostElement>) =>
      isPressPointer(event) && (isTouch(event) || event.buttons === 1),
    [isPressPointer],
  )

  const determineRippleSize = useCallback((rect: DOMRect) => {
    const { height, width } = rect
    const maxDimension = Math.max(height, width)
    const softEdgeSize = Math.max(
      SOFT_EDGE_CONTAINER_RATIO * maxDimension,
      SOFT_EDGE_MINIMUM_SIZE,
    )
    const size = Math.floor(maxDimension * INITIAL_ORIGIN_SCALE)
    const hypotenuse = Math.hypot(width, height)
    const maxRadius = hypotenuse + PADDING

    initialSize.current = size
    rippleScale.current = `${(maxRadius + softEdgeSize) / size}`
    return `${size}px`
  }, [])

  const getTranslationCoordinates = useCallback(
    (rect: DOMRect, positionEvent?: PointerEvent<HostElement>) => {
      const { height, left, top, width } = rect
      const size = initialSize.current
      const endPoint = {
        x: (width - size) / 2,
        y: (height - size) / 2,
      }

      const origin = positionEvent
        ? { x: positionEvent.clientX - left, y: positionEvent.clientY - top }
        : { x: width / 2, y: height / 2 }
      const startPoint = {
        x: origin.x - size / 2,
        y: origin.y - size / 2,
      }

      return { endPoint, startPoint }
    },
    [],
  )

  const startPressAnimation = useCallback(
    (target: Element, positionEvent?: PointerEvent<HostElement>) => {
      const ripple = rippleRef.current
      if (!ripple) {
        return
      }

      // Read once and share: the two helpers below both only need the
      // rect, and a second `getBoundingClientRect()` call back to back with
      // the first would be a redundant layout read.
      //
      // The surface's rect rather than the host's, since the ripple is placed
      // inside the surface. The two are one box wherever the surface fills
      // the host, which is every host but one drawing the surface in a part
      // of itself. Under forced colours the surface is not drawn and has no
      // box, so the host's stands in for a ripple nobody sees.
      const surface = ripple.parentElement?.getBoundingClientRect()
      const rect =
        surface && (surface.width > 0 || surface.height > 0)
          ? surface
          : target.getBoundingClientRect()
      const size = determineRippleSize(rect)
      // A host with no box has nowhere to draw: one hidden while it is
      // pressed, or a row whose press hides the pane it sits in, which is
      // gone before the click that plays the keyboard's ripple arrives.
      // The disc would start at 0px, and the scale it grows by divides by
      // that, which came out as `scale(Infinity)` — a keyframe the browser
      // rejects with a warning.
      if (initialSize.current === 0) {
        return
      }

      clearTimeout(fadeTimer.current)
      setPressed(true)
      setShown(true)
      growAnimation.current?.cancel()

      const { endPoint, startPoint } = getTranslationCoordinates(
        rect,
        centred ? undefined : positionEvent,
      )

      ripple.style.width = size
      ripple.style.height = size

      growAnimation.current = ripple.animate(
        {
          transform: [
            `translate(${startPoint.x}px, ${startPoint.y}px) scale(1)`,
            `translate(${endPoint.x}px, ${endPoint.y}px) scale(${rippleScale.current})`,
          ],
        },
        {
          // Growth runs over a fixed duration regardless of how long the
          // press is held, so the token is spent here rather than named as a
          // constant — element.animate() is one of the two places a StyleX
          // token could not have gone.
          //
          // Zeroed rather than skipped under reduced motion, which lands the
          // disc at its full size with the growth never drawn. Skipping the
          // call outright would leave `growAnimation` unset, and the release
          // below reads its `currentTime` to decide whether the press has
          // been visible long enough — so the press would still be shown, and
          // would stop being held for its minimum.
          duration: prefersReducedMotion() ? 0 : motionDurationMs.long1,
          easing: motionEasing.standard,
          fill: 'forwards',
        },
      )
    },
    [centred, determineRippleSize, getTranslationCoordinates],
  )

  // Lets the ripple go: its opacity fades over `RIPPLE_FADE_OUT_MS`, which
  // is how long it stays marked as shown. Under reduced motion the fade takes
  // no time, so neither does this.
  const release = useCallback(() => {
    setPressed(false)
    clearTimeout(fadeTimer.current)
    if (prefersReducedMotion()) {
      setShown(false)
      return
    }
    fadeTimer.current = setTimeout(() => {
      setShown(false)
    }, RIPPLE_FADE_OUT_MS)
  }, [])

  const endPressAnimation = useCallback(async () => {
    removeDocumentListeners.current?.()
    removeDocumentListeners.current = undefined
    rippleStartEvent.current = undefined
    state.current = RippleState.Inactive

    const animation = growAnimation.current
    const elapsed =
      typeof animation?.currentTime === 'number'
        ? animation.currentTime
        : Infinity

    // The floor on how briefly a ripple may be visible, so a quick tap reads
    // as a deliberate ripple rather than a flicker.
    if (elapsed >= motionDurationMs.medium1) {
      release()
      return
    }

    await new Promise((resolve) => {
      setTimeout(resolve, motionDurationMs.medium1 - elapsed)
    })

    if (growAnimation.current !== animation) {
      // A newer press started; let it own the pressed state instead.
      return
    }
    release()
  }, [release])

  // A press can end somewhere other than its host. React Aria's press
  // handling releases the capture a touch takes on its pointerdown, so that a
  // finger can leave the element, and a press that turns into a scroll — or
  // a finger that slides off and lifts — then ends with a pointercancel or
  // pointerup on whatever is under it, which the host never hears. Left to
  // the host's handlers alone, the ripple held at its pressed opacity until
  // the next press on that host finished a cycle.
  //
  // So the press listens on its host's document, in the capture phase, for
  // its own pointer, the way React Aria's own press handling does. An end the
  // host does hear is left to the host's handlers, which run after these.
  const listenBeyondHost = useCallback(
    (host: HostElement, pointerId: number) => {
      removeDocumentListeners.current?.()
      const document = host.ownerDocument

      const handleEnd = (event: globalThis.PointerEvent) => {
        if (
          event.pointerId !== pointerId ||
          event.composedPath().includes(host)
        ) {
          return
        }
        void endPressAnimation()
      }

      document.addEventListener('pointercancel', handleEnd, true)
      document.addEventListener('pointerup', handleEnd, true)
      removeDocumentListeners.current = () => {
        document.removeEventListener('pointercancel', handleEnd, true)
        document.removeEventListener('pointerup', handleEnd, true)
      }
    },
    [endPressAnimation],
  )

  // A host unmounted mid-press leaves nothing listening or counting behind
  // it.
  useEffect(
    () => () => {
      removeDocumentListeners.current?.()
      clearTimeout(fadeTimer.current)
    },
    [],
  )

  // Reads through a function so a stale narrowing of `state.current` from
  // before the `await` below isn't (incorrectly) carried across it — the
  // ref can change via a different handler while this one is suspended.
  const getState = useCallback(() => state.current, [])

  const handlePointerDownAsync = useCallback(
    async (event: PointerEvent<HostElement>) => {
      if (!shouldReactToEvent(event)) {
        return
      }

      rippleStartEvent.current = event
      const target = event.currentTarget
      listenBeyondHost(target, event.pointerId)

      if (!isTouch(event)) {
        state.current = RippleState.WaitingForClick
        startPressAnimation(target, event)
        return
      }

      // Delay so a scroll/swipe starting on the element doesn't flash a
      // ripple — only a held (or quickly released) touch counts as a press.
      state.current = RippleState.TouchDelay
      await new Promise((resolve) => {
        setTimeout(resolve, motionDurationMs.short2)
      })

      if (getState() !== RippleState.TouchDelay) {
        return
      }

      state.current = RippleState.Holding
      startPressAnimation(target, event)
    },
    [getState, listenBeyondHost, shouldReactToEvent, startPressAnimation],
  )

  const handlePointerDown = useCallback(
    (event: PointerEvent<HostElement>) => {
      void handlePointerDownAsync(event)
    },
    [handlePointerDownAsync],
  )

  const handlePointerUp = useCallback(
    (event: PointerEvent<HostElement>) => {
      // A mouse or pen release carries no pressed button, so the guard the
      // other handlers share turns it away, which is right while a click
      // follows to end the press. A host ending on the release matches it by
      // its pointer alone.
      if (endsOnRelease && !isTouch(event)) {
        if (
          isPressPointer(event) &&
          state.current === RippleState.WaitingForClick
        ) {
          void endPressAnimation()
        }
        return
      }

      if (!shouldReactToEvent(event)) {
        return
      }

      if (state.current === RippleState.Holding) {
        state.current = RippleState.WaitingForClick
      } else if (state.current === RippleState.TouchDelay) {
        // Released before the delay elapsed: treat as a completed tap.
        state.current = RippleState.WaitingForClick
        startPressAnimation(event.currentTarget, rippleStartEvent.current)
      }

      // The release is as far as such a host hears, so it is where the
      // press ends — see `endsOnRelease` above.
      if (endsOnRelease && state.current === RippleState.WaitingForClick) {
        void endPressAnimation()
      }
    },
    [
      endPressAnimation,
      endsOnRelease,
      isPressPointer,
      shouldReactToEvent,
      startPressAnimation,
    ],
  )

  const handlePointerLeave = useCallback(
    (event: PointerEvent<HostElement>) => {
      if (isTouch(event) || !shouldReactToEvent(event)) {
        return
      }
      if (state.current !== RippleState.Inactive) {
        void endPressAnimation()
      }
    },
    [endPressAnimation, shouldReactToEvent],
  )

  const handlePointerCancel = useCallback(
    (event: PointerEvent<HostElement>) => {
      if (!shouldReactToEvent(event)) {
        return
      }
      void endPressAnimation()
    },
    [endPressAnimation, shouldReactToEvent],
  )

  const handleClick = useCallback(
    (event: MouseEvent<HostElement>) => {
      if (state.current === RippleState.WaitingForClick) {
        void endPressAnimation()
        return
      }

      if (state.current === RippleState.Inactive) {
        // No pointerdown preceded this click — keyboard activation, a
        // programmatic `.click()`, or assistive-tech-synthesized activation.
        // Play a complete, centered press immediately.
        startPressAnimation(event.currentTarget)
        void endPressAnimation()
      }
    },
    [endPressAnimation, startPressAnimation],
  )

  // The element the surface is rendered in stands in for the host a click
  // would have named. With no surface rendered there is nothing to play, and
  // a press already in flight is left to the pointer that started it.
  const play = useCallback(() => {
    const host = rippleRef.current?.parentElement?.parentElement
    if (!host || state.current !== RippleState.Inactive) {
      return
    }
    startPressAnimation(host)
    void endPressAnimation()
  }, [endPressAnimation, startPressAnimation])

  const handleContextMenu = useCallback(() => {
    void endPressAnimation()
  }, [endPressAnimation])

  const {
    onClick: onClickProp,
    onContextMenu: onContextMenuProp,
    onPointerCancel: onPointerCancelProp,
    onPointerDown: onPointerDownProp,
    onPointerLeave: onPointerLeaveProp,
    onPointerUp: onPointerUpProp,
  } = externalHandlers

  const onClick = useCallback(
    (event: MouseEvent<HostElement>) => {
      handleClick(event)
      onClickProp?.(event)
    },
    [handleClick, onClickProp],
  )

  const onContextMenu = useCallback(
    (event: MouseEvent<HostElement>) => {
      handleContextMenu()
      onContextMenuProp?.(event)
    },
    [handleContextMenu, onContextMenuProp],
  )

  const onPointerCancel = useCallback(
    (event: PointerEvent<HostElement>) => {
      handlePointerCancel(event)
      onPointerCancelProp?.(event)
    },
    [handlePointerCancel, onPointerCancelProp],
  )

  const onPointerDown = useCallback(
    (event: PointerEvent<HostElement>) => {
      handlePointerDown(event)
      onPointerDownProp?.(event)
    },
    [handlePointerDown, onPointerDownProp],
  )

  const onPointerLeave = useCallback(
    (event: PointerEvent<HostElement>) => {
      handlePointerLeave(event)
      onPointerLeaveProp?.(event)
    },
    [handlePointerLeave, onPointerLeaveProp],
  )

  const onPointerUp = useCallback(
    (event: PointerEvent<HostElement>) => {
      handlePointerUp(event)
      onPointerUpProp?.(event)
    },
    [handlePointerUp, onPointerUpProp],
  )

  const handlers = useMemo(() => {
    const pointer = {
      onContextMenu,
      onPointerCancel,
      onPointerDown,
      onPointerLeave,
      onPointerUp,
    }
    return endsOnRelease ? pointer : { onClick, ...pointer }
  }, [
    endsOnRelease,
    onClick,
    onContextMenu,
    onPointerCancel,
    onPointerDown,
    onPointerLeave,
    onPointerUp,
  ])

  const surface = useMemo(
    () => (
      <span
        aria-hidden="true"
        {...surfaceProps}
        {...(shown ? { [RIPPLE_SHOWN]: pressed ? 'pressed' : 'fading' } : {})}
      >
        <span
          ref={rippleRef}
          {...stylex.props(
            rippleStyles.press,
            pressed && [rippleStyles.pressed, rippleOpacity[opacity]],
          )}
        />
      </span>
    ),
    [opacity, pressed, shown],
  )

  // Two separate memos rather than one branching on `enabled`, so that
  // whichever branch is actually active stays keyed only on its own
  // inputs — the enabled result doesn't get a new identity every time
  // `externalHandlers` does (a component typically passes a fresh object
  // literal each render), and vice versa.
  const enabledResult = useMemo(
    () => ({ handlers, play, surface }),
    [handlers, play, surface],
  )
  const disabledResult = useMemo(
    () => ({ handlers: externalHandlers, play, surface: null }),
    [externalHandlers, play],
  )

  return enabled ? enabledResult : disabledResult
}

export { useRipple }
