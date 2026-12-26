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
// rather than on the trigger, opening the popup again. What held focus may be
// past taking it by then: a submenu's parent item is inert inside the menu
// closing with it, and an item a popover was opened from is gone with its
// menu. Focus then goes to the `triggerRef` the surface was given, or on to
// where the surface around that item hands its own, or to the surface's
// trigger — see `homesOf`. `pointer-events: none`, in the exit's own style, is
// the pointer's half.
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

/** What a surface has to hand focus back to, in the order it tries them. */
type Homes = {
  /** What held focus as the surface mounted, if anything outside it did. */
  before: HTMLElement | null
  ownTrigger: SettledExitOptions['ownTrigger']
  trigger: SettledExitOptions['trigger']
  /** The surface `before` was in, which has homes of its own. */
  within: Element | null
}

// Kept per surface, for one opened from another that leaves before it or
// with it.
const homes = new WeakMap<Element, Homes>()

// React Aria's own event, sent before it restores focus to an element.
const RESTORE_FOCUS_EVENT = 'react-aria-focus-scope-restore'

type SettledExitOptions = {
  /** Make the surface inert while it leaves. */
  inertWhileLeaving: boolean
  /** Told when the surface starts and stops leaving. */
  onLeavingChange?: ((isLeaving: boolean) => void) | undefined
  /**
   * The element the call site named as the trigger, for a surface whose own
   * trigger is not what opened it. It may be a box the surface is placed by,
   * which takes no focus and is passed over.
   */
  ownTrigger?: RefObject<Element | null> | undefined
  /** Mount a new surface on every opening. */
  remountOnOpen: boolean
  /**
   * The trigger React Aria hands the surface, for one that took focus before
   * it was attached, as one autofocusing a field does.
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
    for (const home of homesOf(surface)) {
      if (!takesFocus(home)) {
        continue
      }
      if (
        !home.dispatchEvent(
          new CustomEvent(RESTORE_FOCUS_EVENT, {
            bubbles: true,
            cancelable: true,
          }),
        )
      ) {
        return
      }
      home.focus({ preventScroll: true })
      if (owner.activeElement === home) {
        return
      }
    }
  })
}

/**
 * Where focus may go back to from a leaving surface, first choice first: what
 * held it, the trigger the call site named, the homes of the surface that held
 * it, then the surface's own trigger. That one comes last since a surface
 * opened from a menu's item was not opened by it, and React Aria returns focus
 * to the menu's. With nothing known to have held focus, it comes first: it is
 * then the likeliest to have opened the surface, and the one the call site
 * named may only be what the surface is placed by.
 */
function* homesOf(
  surface: Element,
  visited = new Set<Element>(),
): Generator<Element | null | undefined> {
  const own = homes.get(surface)
  if (own === undefined || visited.has(surface)) {
    return
  }
  visited.add(surface)
  if (own.before === null) {
    yield own.trigger?.current
  }
  yield own.before
  yield own.ownTrigger?.current
  if (own.within !== null) {
    yield* homesOf(own.within, visited)
  }
  yield own.trigger?.current
}

/** The nearest surface with homes of its own around an element. */
function surfaceAround(element: Element | null) {
  let around = element
  while (around !== null && !homes.has(around)) {
    around = around.parentElement
  }
  return around
}

/** Whether an element is on the page, reachable, and one that takes focus. */
function takesFocus(
  element: Element | null | undefined,
): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    element.isConnected &&
    element.closest('[inert]') === null &&
    (element.tabIndex >= 0 || element.hasAttribute('tabindex'))
  )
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
    ownTrigger,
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
    // What had focus as the surface mounted, before React Aria moved it in:
    // the trigger, where focus goes back to once the surface leaves. The
    // surface around it is read now, since the item a surface was opened from
    // may be taken out of its menu before then.
    const focused = surface.ownerDocument.activeElement
    const before =
      focused instanceof HTMLElement &&
      focused !== surface.ownerDocument.body &&
      !surface.contains(focused)
        ? focused
        : null
    homes.set(surface, {
      before,
      ownTrigger,
      trigger,
      within: surfaceAround(before),
    })
    const sync = () => {
      const isLeaving = surface.hasAttribute('data-exiting')
      if (inertWhileLeaving) {
        surface.inert = isLeaving
        // The browser moves focus off an inert element only at its next
        // rendering step, and a key pressed before then would still reach
        // it, so focus leaves at once and comes back a frame on. React Aria
        // stops containing focus in a surface once it is exiting, so nothing
        // pulls it back in.
        const inside = surface.ownerDocument.activeElement
        if (
          isLeaving &&
          inside instanceof HTMLElement &&
          surface.contains(inside)
        ) {
          inside.blur()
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
