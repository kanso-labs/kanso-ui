import type { ReactNode } from 'react'

import { useCallback, useLayoutEffect, useRef } from 'react'

import type { PanelParts } from './initial-focus'

import { PanelPartsContext, placeInitialFocus } from './initial-focus'

/**
 * Wraps a panel's content, inside the element with the dialog role, and places
 * focus as the panel mounts: in a layout effect, which runs after its parts'
 * own layout effects have registered them, and before React Aria's dialog
 * runs its focus effect.
 *
 * The dialog is found from the parts rather than from a ref on it. React
 * commits a tree from its leaves up, so the ref of the element around this
 * one is still unset when this effect runs, while the parts inside it are
 * set. A panel with neither part leaves focus to React Aria, which focuses
 * the dialog itself.
 */
function PanelFocus({
  alert,
  children,
}: {
  alert: boolean
  children: ReactNode
}) {
  const parts = useRef<PanelParts>({ body: null, footer: null })
  const register = useCallback(
    (name: keyof PanelParts, element: HTMLElement | null) => {
      parts.current[name] = element
    },
    [],
  )
  useLayoutEffect(() => {
    // As the panel opens. A part that mounts later is the call site's to
    // focus, and focus already inside is left where it is.
    const { body, footer } = parts.current
    const dialog = (body ?? footer)?.closest<HTMLElement>(
      '[role="dialog"], [role="alertdialog"]',
    )
    placeInitialFocus(dialog ?? null, parts.current, { alert })
  }, [alert])
  return <PanelPartsContext value={register}>{children}</PanelPartsContext>
}

export { PanelFocus }
