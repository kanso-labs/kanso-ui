import type { KeyboardEvent, KeyboardEventHandler } from 'react'

/**
 * A key handler that plays a ripple on Enter or Space, once, on the host
 * itself rather than on a control inside it, after running the call site's
 * own handler, which can stop it with `preventDefault`. A key reaches a host
 * as no pointer at all, so this is how a press from the keyboard draws the
 * one pressed layer the host has, the ripple's — see `pseudoLayers` in
 * src/styles/state-layer.ts.
 *
 * A link host plays it on Enter alone, since Space does not follow a link —
 * it scrolls the page — and a press drawn for it would be a press of
 * nothing.
 */
function playOnKey<E extends Element>(
  play: () => void,
  onKeyDown: KeyboardEventHandler<E> | undefined,
): KeyboardEventHandler<E> {
  return (event: KeyboardEvent<E>) => {
    onKeyDown?.(event)
    if (
      !event.defaultPrevented &&
      !event.repeat &&
      event.target === event.currentTarget &&
      (event.key === 'Enter' ||
        (event.key === ' ' &&
          !(event.currentTarget instanceof HTMLAnchorElement)))
    ) {
      play()
    }
  }
}

export { playOnKey }
