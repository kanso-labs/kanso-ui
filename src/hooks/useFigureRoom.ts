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

// How often the words are measured again after giving up some of their size.
const PASSES = 4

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
      const size = Number.parseFloat(getComputedStyle(line).fontSize)
      const width = Number.parseFloat(getComputedStyle(block).width)
      const least = Math.min(1, width / (FIGURE_ROOM * size))
      const words = document.createRange()
      words.selectNodeContents(line)
      // Both widths are read as drawn, so a zoom or a transform makes no
      // difference. More than once, since a browser that rounds the width of
      // each letter draws smaller type wider than its size says.
      const room = block.getBoundingClientRect().width
      let share = 1
      for (let pass = 0; pass < PASSES && share > least; pass += 1) {
        const taken = words.getBoundingClientRect().width
        if (taken <= room) {
          return
        }
        share = Math.max(least, ((share * room) / taken) * SPARE)
        block.style.setProperty('--app-bar-fit', String(share))
      }
    }
    measure()
    // Wider or narrower with the window and the slots, taller with the text,
    // whose line height grows with it.
    const sizes = new ResizeObserver(measure)
    sizes.observe(block)
    // Neither changes with other words, with a font that comes late, or with
    // a theme or a stylesheet that sets the same line height.
    const changes = new MutationObserver(measure)
    changes.observe(line, {
      characterData: true,
      childList: true,
      subtree: true,
    })
    changes.observe(document.head, { childList: true })
    // From outside the bar, whose own style changes as the page scrolls.
    for (
      let around = block.parentElement?.parentElement?.parentElement;
      around != null;
      around = around.parentElement
    ) {
      changes.observe(around, { attributeFilter: ['class', 'style'] })
    }
    // Asked for once a font is on its way, as Safari never says that it came:
    // it sends `loading` and no `loadingdone`.
    let left = false
    const measureStill = () => {
      if (!left) {
        measure()
      }
    }
    const measureLoaded = () => {
      void document.fonts.ready.then(measureStill)
    }
    document.fonts.addEventListener('loading', measureLoaded)
    measureLoaded()
    return () => {
      left = true
      sizes.disconnect()
      changes.disconnect()
      document.fonts.removeEventListener('loading', measureLoaded)
      block.style.removeProperty('--app-bar-fit')
    }
  }, [fits, ref])
}

export { useFigureRoom }
