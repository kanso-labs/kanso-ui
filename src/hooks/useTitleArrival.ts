import type { RefObject } from 'react'

import { useLayoutEffect, useState } from 'react'

type TitleArrival = {
  /** The headline's copy in the top bar, whose first line is the title. */
  copyRef: RefObject<HTMLElement | null>
  /** Whether the title is there, or on its way in. */
  isComing: boolean
}

/**
 * Returns whether the top bar's title is drawn whole, for the headline that
 * stands in its place until it is. A title that a button's label was over comes
 * in on a clock of its own — see `labelled` in the app bar — so where the page
 * is scrolled does not say.
 *
 * What is waited for is the title's own transition, which is over too where it
 * is given up part-way, as for a bar that is hidden meanwhile. There is none
 * where nothing moves, and the title is drawn at once.
 */
function useTitleArrival({ copyRef, isComing }: TitleArrival) {
  const [isDrawn, setIsDrawn] = useState(false)
  useLayoutEffect(() => {
    const title = copyRef.current?.firstElementChild
    if (!isComing || title == null) {
      return undefined
    }
    let left = false
    const arrive = async () => {
      await Promise.allSettled(
        title.getAnimations().map(async ({ finished }) => finished),
      )
      if (!left) {
        setIsDrawn(true)
      }
    }
    void arrive()
    return () => {
      left = true
      setIsDrawn(false)
    }
  }, [copyRef, isComing])
  return isComing && isDrawn
}

export { useTitleArrival }
