import type { ReactNode, RefObject } from 'react'

import { useCallback, useLayoutEffect, useRef } from 'react'

import type { PanelParts } from './initial-focus'

import { PanelPartsContext, placeInitialFocus } from './initial-focus'

/**
 * Wraps a panel's content, inside the element with the dialog role, and places
 * focus as the panel mounts: in a layout effect, which runs after its parts'
 * own layout effects have registered them, and before React Aria's dialog
 * runs its focus effect.
 */
function PanelFocus({
  alert,
  children,
  dialog,
}: {
  alert: boolean
  children: ReactNode
  dialog: RefObject<HTMLElement | null>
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
    placeInitialFocus(dialog.current, parts.current, { alert })
  }, [alert, dialog])
  return <PanelPartsContext value={register}>{children}</PanelPartsContext>
}

export { PanelFocus }
