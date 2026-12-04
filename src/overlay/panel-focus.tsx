import type { ReactNode } from 'react'

import { useCallback, useEffect, useRef } from 'react'

import type { PanelParts, RestingEdge } from './initial-focus'

import { PanelPartsContext, placeInitialFocus } from './initial-focus'

/**
 * Wraps a panel's content, inside the element with the dialog role, and places
 * focus as the panel mounts: in a passive effect, which runs after every
 * layout effect of the commit and before React Aria's dialog runs its own
 * focus effect, which is a passive effect of an element around this one.
 *
 * **After every layout effect, because that is when the panel's focus scope
 * joins React Aria's tree of scopes.** The `FocusScope` around a modal
 * registers itself in a layout effect, and React runs layout effects from
 * the leaves up, so a layout effect here ran before it. A panel opened from
 * inside another one then moved focus while the outer panel's scope still
 * took the new one for somewhere outside it, and the outer scope, which
 * contains focus, pulled it straight back. With focus outside the new panel,
 * React Aria's dialog then focused itself, deferred after a screen reader's
 * click, which is the late focus this placement is there to prevent. By the
 * passive effects the new scope is the outer one's child, and the outer one
 * leaves focus where it lands.
 *
 * The dialog is found from the parts rather than from a ref on it. React
 * commits a tree from its leaves up, so the ref of the element around this
 * one may still be unset when this effect runs, while the parts inside it,
 * which register in layout effects, are set. A panel with neither part leaves
 * focus to React Aria, which focuses the dialog itself.
 *
 * `restingEdge` is for a panel that rests with only part of itself on screen,
 * and says where that part ends; see ./initial-focus.ts.
 */
function PanelFocus({
  alert,
  children,
  restingEdge,
}: {
  alert: boolean
  children: ReactNode
  restingEdge?: RestingEdge | undefined
}) {
  const parts = useRef<PanelParts>({ body: null, footer: null })
  const register = useCallback(
    (name: keyof PanelParts, element: HTMLElement | null) => {
      parts.current[name] = element
    },
    [],
  )
  useEffect(() => {
    // As the panel opens. A part that mounts later is the call site's to
    // focus, and focus already inside is left where it is.
    const { body, footer } = parts.current
    const dialog = (body ?? footer)?.closest<HTMLElement>(
      '[role="dialog"], [role="alertdialog"]',
    )
    placeInitialFocus(dialog ?? null, parts.current, { alert, restingEdge })
  }, [alert, restingEdge])
  return <PanelPartsContext value={register}>{children}</PanelPartsContext>
}

export { PanelFocus }
