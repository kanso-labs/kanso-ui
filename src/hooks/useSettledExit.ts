import type { RefCallback, RefObject } from 'react'

import { useState } from 'react'

// What an anchored surface needs while it plays its exit, shared by every
// popup the library draws through React Aria's `Popover`, and by `Tooltip`
// for its cancelled exit.
//
// React Aria keeps a closing surface mounted while an animation runs on it,
// marked `data-exiting`, and unmounts it once every such animation has
// finished. Holding it for that long has three consequences, and this module
// answers each:
//
// **A closing surface takes no focus and is not announced.** React Aria
// moves focus back to the trigger only when the surface unmounts, so while
// it leaves, a key press would still reach the button or option focused in
// it, and a screen reader would still read it. `inert` comes on with
// `data-exiting`, which takes the surface out of the accessibility tree, and
// focus leaves it at once. It goes back a frame later to what held it as the
// surface mounted — the trigger, where React Aria would have returned it
// when the surface went — the way React Aria itself restores it: only if it
// is still on the body by then, and through the cancelable
// `react-aria-focus-scope-restore` event, which a trigger that opens on
// focus listens for so that focus coming back does not open it again. The
// frame is what lets the key press that closed the surface finish first, so
// the click Enter fires when no handler prevented it lands on the body
// rather than on the trigger, opening the popup again. A target inside
// another surface that is itself leaving — a submenu's parent item, inside
// the menu closing with it — is inert, so focus follows that surface's own
// target instead. `pointer-events: none`, in the exit's own style, is the
// pointer's half.
//
// **Reopening during the exit opens a new surface.** React Aria interrupts
// the exit and keeps the same surface, so whatever it does on mount — focus
// moved into a dialog, a list or a menu — never happens again, and the
// popup is open with focus outside it, where Escape and the arrow keys have
// nothing to act on. A new `key` on every opening mounts a new surface,
// which enters from the start and takes focus as a first opening does.
//
// **A cancelled exit still ends.** React Aria waits for the `finished`
// promise of the exit, and an animation cancelled rather than finished — an
// ancestor going `display: none` partway, as a tab, a pane or a `container`
// can do — rejects it, which React Aria swallows, so the surface would stay
// on the page at opacity 0, still a dialog or a list to assistive
// technology. `animationcancel` on the surface itself, while it is leaving
// and nothing else is running on it, mounts a new surface in its place,
// which, closed, renders nothing; React Aria then returns focus as it would
// at the end of the exit. The check is on the element React Aria waits on,
// and on nothing running there, since a reversal also cancels the animation
// it replaces while leaving a new one running. Disclosure's panel settles a
// cancelled transition the same way — see src/hooks/settleDisclosurePanel.ts.

// What each surface hands focus back to, for one nested in another that
// leaves with it.
const restoreTargets = new WeakMap<Element, HTMLElement | null>()

// React Aria's own event, sent before it restores focus to an element.
const RESTORE_FOCUS_EVENT = 'react-aria-focus-scope-restore'

type SettledExitOptions = {
  /** Make the surface inert while it leaves. */
  inertWhileLeaving: boolean
  /** Told when the surface starts and stops leaving. */
  onLeavingChange?: ((isLeaving: boolean) => void) | undefined
  /** Mount a new surface on every opening. */
  remountOnOpen: boolean
  /**
   * The trigger, for a surface that took focus before it was attached, as
   * one autofocusing a field does.
   */
  trigger?: RefObject<Element | null> | undefined
}

/** Hands focus back from a leaving surface, a frame on, as React Aria does. */
function handBack(surface: HTMLElement) {
  const owner = surface.ownerDocument
  requestAnimationFrame(() => {
    if (
      owner.activeElement !== owner.body ||
      !surface.hasAttribute('data-exiting')
    ) {
      return
    }
    const target = restoreTarget(surface)
    if (
      target?.isConnected === true &&
      target.dispatchEvent(
        new CustomEvent(RESTORE_FOCUS_EVENT, {
          bubbles: true,
          cancelable: true,
        }),
      )
    ) {
      target.focus({ preventScroll: true })
    }
  })
}

/**
 * Where focus goes back to from a leaving surface: its own target, or, while
 * that sits in another leaving surface, the target that one goes back to.
 */
function restoreTarget(surface: Element): HTMLElement | null {
  const visited = new Set<Element>([surface])
  let target = restoreTargets.get(surface) ?? null
  let held = target?.closest('[inert]')
  while (
    held !== null &&
    held !== undefined &&
    restoreTargets.has(held) &&
    !visited.has(held)
  ) {
    visited.add(held)
    target = restoreTargets.get(held) ?? null
    held = target?.closest('[inert]')
  }
  return target
}

/**
 * The `key` and the callback ref for a surface React Aria holds on the page
 * while it leaves, from whether it is open.
 */
function useSettledExit(
  isOpen: boolean,
  {
    inertWhileLeaving,
    onLeavingChange,
    remountOnOpen,
    trigger,
  }: SettledExitOptions,
): { key: number; ref: RefCallback<HTMLElement> } {
  const [seen, setSeen] = useState({ generation: 0, isOpen })
  let { generation } = seen
  // Adjusted while rendering, as React has state derived from a prop
  // adjusted, so the opening render already mounts the new surface.
  if (seen.isOpen !== isOpen) {
    generation += isOpen && remountOnOpen ? 1 : 0
    setSeen({ generation, isOpen })
  }

  // Memoised by the React Compiler on the options it reads, so the ref holds
  // still across renders and is attached once per surface.
  const ref = (surface: HTMLElement | null) => {
    if (surface === null) {
      return undefined
    }
    // What had focus as the surface mounted, before React Aria moved it
    // in: the trigger, where focus goes back to once the surface leaves.
    // The trigger React Aria was handed stands in when focus had already
    // moved in, or had nowhere to come from.
    const before = surface.ownerDocument.activeElement
    const handed = trigger?.current
    const restoreTo =
      before instanceof HTMLElement &&
      before !== surface.ownerDocument.body &&
      !surface.contains(before)
        ? before
        : handed instanceof HTMLElement
          ? handed
          : null
    restoreTargets.set(surface, restoreTo)
    const sync = () => {
      const isLeaving = surface.hasAttribute('data-exiting')
      if (inertWhileLeaving) {
        surface.inert = isLeaving
        // The browser moves focus off an inert element only at its next
        // rendering step, and a key pressed before then would still reach
        // it, so focus leaves at once and comes back a frame on. React Aria
        // stops containing focus in a surface once it is exiting, so nothing
        // pulls it back in.
        const focused = surface.ownerDocument.activeElement
        if (
          isLeaving &&
          focused instanceof HTMLElement &&
          surface.contains(focused)
        ) {
          focused.blur()
          handBack(surface)
        }
      }
      onLeavingChange?.(isLeaving)
    }
    const onCancel = (event: AnimationEvent) => {
      if (
        event.target !== surface ||
        !surface.hasAttribute('data-exiting') ||
        surface.getAnimations().length > 0
      ) {
        return
      }
      setSeen((current) => ({
        ...current,
        generation: current.generation + 1,
      }))
    }
    const observer = new MutationObserver(sync)

    sync()
    surface.addEventListener('animationcancel', onCancel)
    observer.observe(surface, {
      attributeFilter: ['data-exiting'],
      attributes: true,
    })

    return () => {
      surface.removeEventListener('animationcancel', onCancel)
      observer.disconnect()
      if (inertWhileLeaving) {
        surface.inert = false
      }
      onLeavingChange?.(false)
    }
  }

  return { key: generation, ref }
}

export type { SettledExitOptions }

export { useSettledExit }
