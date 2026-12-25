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
// focus goes back at once to what held it as the surface mounted — the
// trigger, where React Aria would have returned it when the surface went.
// `pointer-events: none`, in the exit's own style, is the pointer's half.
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
    const sync = () => {
      const isLeaving = surface.hasAttribute('data-exiting')
      if (inertWhileLeaving) {
        surface.inert = isLeaving
        // The browser moves focus off an inert element only at its next
        // rendering step, and a key pressed before then would still reach
        // it, so focus leaves at once, for where React Aria would have
        // returned it at the end of the exit. React Aria stops containing
        // focus in a surface once it is exiting, so nothing pulls it back.
        const focused = surface.ownerDocument.activeElement
        if (
          isLeaving &&
          focused instanceof HTMLElement &&
          surface.contains(focused)
        ) {
          if (restoreTo?.isConnected) {
            restoreTo.focus({ preventScroll: true })
          } else {
            focused.blur()
          }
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
