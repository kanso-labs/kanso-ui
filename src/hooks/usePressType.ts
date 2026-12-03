import type { PressEvent } from 'react-aria-components'

import { useState } from 'react'

/**
 * How the press in progress was made, and the handlers that follow it, for a
 * host that draws its flat pressed layer only where the ripple does not. The
 * ripple grows under a pointer; a key, or a screen reader's virtual press,
 * reaches it as no pointer at all, so those draw the flat layer in its place.
 * Without this the two stacked under a pointer, two 12% layers reading as
 * about 23%. The call site's own handlers are called as well.
 *
 * The actions family's buttons draw through it, and so does the selection
 * family: a checkbox, a radio, a switch, a chip and a segment each press at
 * one 12% layer whichever way the press is made.
 */
function usePressType(
  onPressStart: ((event: PressEvent) => void) | undefined,
  onPressEnd: ((event: PressEvent) => void) | undefined,
) {
  const [pressType, setPressType] = useState<null | PressEvent['pointerType']>(
    null,
  )

  return {
    press: {
      onPressEnd: (event: PressEvent) => {
        setPressType(null)
        onPressEnd?.(event)
      },
      onPressStart: (event: PressEvent) => {
        setPressType(event.pointerType)
        onPressStart?.(event)
      },
    },
    pressType,
  }
}

export { usePressType }
