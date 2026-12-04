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
// `PanelFocus`, in ./panel-focus.tsx, is the component that does it, in a
// passive effect for the reason it gives; this module holds what it and the
// parts share.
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
//
// **So a control the body does not show is passed over.** A long body whose
// first control is a link far down its text would otherwise take focus out of
// view, which is what WCAG 2.4.11, focus not obscured, rules out; scrolling
// the body down to it instead would skip the text above it, which is what the
// panel opened to say. Such a control is skipped at every step, as a
// destructive one is, so focus goes on to the footer, and to the dialog
// itself where there is nothing else. Tab reaches the control from there.
//
// **A panel that rests short of its own height passes over what lies below
// that.** A bottom sheet with snap points opens at its first, with only its
// top on screen; its body does not scroll there, so its box holds the whole
// body, and a control in its lower half lay inside it while sitting under the
// window's bottom edge. The panel hands `restingEdge` the line the window's
// bottom edge will rest on, and any control that reaches past it is skipped
// at every step, the footer's among them. What the sheet shows of itself
// there, its handle and title row, then takes focus.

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

/**
 * Where a panel's on-screen part will end once it rests, in the window's
 * coordinates as they are now, or null where all of the panel rests on screen.
 */
type RestingEdge = (dialog: HTMLElement) => null | number

function firstIn(
  part: HTMLElement | null,
  body: HTMLElement | null,
  edge: null | number,
) {
  if (part === null) {
    return null
  }
  for (const element of part.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    if (isCandidate(element) && isShownBy(body, element, edge)) {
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

// Whether all of `element` lies above the panel's resting edge, where it has
// one, and inside what the body shows of its content, or outside the body,
// where nothing scrolls it away. The body's is measured against its padding
// box, which is the edge a scrolling body clips at. Each box moves with the
// panel while it arrives, so both hold mid-way too.
function isShownBy(
  body: HTMLElement | null,
  element: HTMLElement,
  edge: null | number,
) {
  const { bottom: end, top: start } = element.getBoundingClientRect()
  if (edge !== null && end > edge) {
    return false
  }
  if (body === null || !body.contains(element)) {
    return true
  }
  const shown = body.getBoundingClientRect()
  const top = shown.top + body.clientTop
  const bottom = top + body.clientHeight
  return start >= top && end <= bottom
}

/**
 * Places focus inside `dialog`, the element with the dialog role, by the order
 * in the header. Returns the element it focused, or null where it left focus
 * to React Aria.
 */
function placeInitialFocus(
  dialog: HTMLElement | null,
  parts: PanelParts,
  { alert, restingEdge }: { alert: boolean; restingEdge?: RestingEdge },
) {
  if (dialog === null || dialog.contains(document.activeElement)) {
    return null
  }
  const { body, footer } = parts
  const edge = restingEdge?.(dialog) ?? null
  const target = alert
    ? (firstIn(footer, body, edge) ?? firstIn(dialog, body, edge))
    : (firstIn(body, body, edge) ??
      firstIn(footer, body, edge) ??
      firstIn(dialog, body, edge))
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

export type { PanelParts, RestingEdge }

export { PanelPartsContext, placeInitialFocus, usePanelPart }
