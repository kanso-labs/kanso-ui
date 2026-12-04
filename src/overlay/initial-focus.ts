// Where focus goes when a modal panel opens: a Dialog or a Sheet. Kanso's
// Dialog page moves focus into the dialog, to Cancel, and never to a
// destructive action, and its Sheet page moves it to the sheet's first
// control. React Aria focuses the element with the dialog role instead, and
// does it late, so the panel places focus itself, as it mounts.
//
// **Late is the second reason.** React Aria's dialog focuses itself through
// `focusSafely`, and after a screen reader's click — a click whose `detail`
// is 0, which React Aria reads as a virtual cursor — that defers the focus
// until every CSS transition on the page has ended. It then focuses the
// dialog if focus is still where it was or has fallen to the body. A
// transition is always running somewhere just after a press: the button that
// was pressed morphs its corner. So the deferred focus could land after a
// menu opened from the dialog had closed, in the frame between the menu's
// removal, which leaves focus on the body, and React Aria handing focus back
// to the menu's trigger: the dialog took focus, and the hand-back, which only
// restores focus that is on the body or inside the menu, then did nothing.
// React Aria's dialog skips its own focus when focus is already inside it, so
// a panel that places focus as it mounts never queues the deferred one. See
// the test "keeps focus where a menu returned it after a virtual click" in
// src/components/dialog/stacking.test.tsx.
//
// `PanelFocus`, in ./panel-focus.tsx, is the component that does it; this
// module holds what it and the parts share.
//
// The order:
//
// 1. Something inside already holding focus keeps it: a field given
//    `autoFocus` is the call site's own choice.
// 2. An alert dialog asks a question, and its answers are its footer: focus
//    goes to the footer's first control that is not destructive, which is
//    Cancel when the actions are written in Kanso's order, Cancel first.
// 3. Otherwise the first control in the body, then the first in the footer,
//    then the first anywhere in the panel, the close button among them.
// 4. Nothing to focus leaves the panel to React Aria, which focuses the
//    element with the dialog role.
//
// A destructive control is a `Button` with `variant="critical"`, which marks
// itself with `data-critical`. It is skipped at every step, so a dialog whose
// only action is destructive opens with focus on the dialog itself, never on
// the action.
//
// Focus moves without scrolling. A sheet arrives by scrolling its panel in
// from off the window, and a focus that scrolled the panel into view would cut
// that short; a dialog is centred and needs no scroll either.

import type { RefObject } from 'react'

import { createContext, useContext, useLayoutEffect } from 'react'

// What can take focus from the Tab key. `[tabindex]` is read again below,
// since a negative one cannot.
const FOCUSABLE = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  '[contenteditable="true"]',
  '[tabindex]',
].join(', ')

/** The parts of a panel focus may be placed in, as each has mounted. */
type PanelParts = {
  body: HTMLElement | null
  footer: HTMLElement | null
}

function firstIn(part: HTMLElement | null) {
  if (part === null) {
    return null
  }
  for (const element of part.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    if (isCandidate(element)) {
      return element
    }
  }
  return null
}

function isCandidate(element: HTMLElement) {
  if (
    element.tabIndex < 0 ||
    element.matches(':disabled') ||
    element.closest('[inert]') !== null ||
    element.closest('[data-critical]') !== null
  ) {
    return false
  }
  // Drawn, so a control a breakpoint hides — a sheet's handle on a side
  // sheet — is passed over.
  return (
    element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility !== 'hidden'
  )
}

/**
 * Places focus inside `dialog`, the element with the dialog role, by the order
 * in the header. Returns the element it focused, or null where it left focus
 * to React Aria.
 */
function placeInitialFocus(
  dialog: HTMLElement | null,
  parts: PanelParts,
  { alert }: { alert: boolean },
) {
  if (dialog === null || dialog.contains(document.activeElement)) {
    return null
  }
  const target = alert
    ? (firstIn(parts.footer) ?? firstIn(dialog))
    : (firstIn(parts.body) ?? firstIn(parts.footer) ?? firstIn(dialog))
  target?.focus({ preventScroll: true })
  return target
}

// Where a panel's body and footer register their elements, so the panel can
// look in them first.
const PanelPartsContext = createContext<
  ((name: keyof PanelParts, element: HTMLElement | null) => void) | null
>(null)

/** Registers a body or a footer, drawn on `ref`, with its panel. */
function usePanelPart(
  name: keyof PanelParts,
  ref: RefObject<HTMLElement | null>,
) {
  const register = useContext(PanelPartsContext)
  useLayoutEffect(() => {
    if (register === null) {
      return undefined
    }
    register(name, ref.current)
    return () => {
      register(name, null)
    }
  }, [name, ref, register])
}

export type { PanelParts }

export { PanelPartsContext, placeInitialFocus, usePanelPart }
