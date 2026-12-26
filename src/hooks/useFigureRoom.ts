import type { RefObject } from 'react'

import { useLayoutEffect } from 'react'

// Keeps a figure whole in the one line an app bar has for its short headline.
// At large text it is wider than the room the slots leave, which stay as wide
// as they were, so the type stops growing where the room ends.
//
// CSS alone would nearly do: `min()` of the type size and a share of the
// container, as ProgressRing sets its number. But a text-only zoom, as
// Firefox has, enlarges whatever size a style comes to, that limit included.
// So the size the browser draws is read, and what it has to give up is handed
// back as a share of it, `--app-bar-fit`.

/**
 * The room a figure of twelve characters takes, in its own type size, with a
 * little to spare: "US$ 1,245.32" is 6.2em wide in the family `t-section` is
 * set in, and 6.9em in a wide serif drawn in its place. The type gives up no
 * more than this asks, so words longer than a figure are cut rather than
 * shrunk until they fit.
 */
const FIGURE_ROOM = 7.1

// What the words are kept clear of the end by, so that a width rounded up
// never costs them their last character.
const SPARE = 0.99

/**
 * Sets `--app-bar-fit` on the block of `ref`, while `fits`: how much of its
 * first line's own type size leaves the line room, 1 at the most.
 */
function useFigureRoom(ref: RefObject<HTMLElement | null>, fits: boolean) {
  useLayoutEffect(() => {
    const block = ref.current
    const line = block?.firstElementChild
    if (!fits || block === null || line == null) {
      return undefined
    }
    const measure = () => {
      block.style.removeProperty('--app-bar-fit')
      const words = document.createRange()
      words.selectNodeContents(line)
      const taken = words.getBoundingClientRect().width
      // Both as drawn, so a zoom or a transform makes no difference.
      const ofWords = (block.getBoundingClientRect().width / taken) * SPARE
      const { fontSize } = getComputedStyle(line)
      const ofFigure =
        Number.parseFloat(getComputedStyle(block).width) /
        (FIGURE_ROOM * Number.parseFloat(fontSize))
      const share = Math.max(ofWords, ofFigure)
      if (taken > 0 && share < 1) {
        block.style.setProperty('--app-bar-fit', String(share))
      }
    }
    measure()
    // Wider or narrower with the window and the slots, taller with the text,
    // whose line height grows with it.
    const sizes = new ResizeObserver(measure)
    sizes.observe(block)
    // Other words, or another font, change neither.
    const changes = new MutationObserver(measure)
    changes.observe(line, {
      characterData: true,
      childList: true,
      subtree: true,
    })
    document.fonts.addEventListener('loadingdone', measure)
    return () => {
      sizes.disconnect()
      changes.disconnect()
      document.fonts.removeEventListener('loadingdone', measure)
      block.style.removeProperty('--app-bar-fit')
    }
  }, [fits, ref])
}

export { useFigureRoom }
