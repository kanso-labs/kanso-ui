import type { RefObject } from 'react'

import { useLayoutEffect, useState } from 'react'
import { flushSync } from 'react-dom'

// Keeps the short headline of an app bar whole in the one line it has, and
// says when that cannot be done. At large text, in a wide face or beside wide
// slots it is wider than the room those leave, so its type gives up what it
// takes to fit, down to the smallest size the bar's styles allow.
//
// Where even that size is too wide, the line shows the headline instead, cut
// at its end as any title is. A figure without its last digits reads as
// another figure, while cut words still read as cut words. UIKit does both:
// a label shrinks to a smallest size (`adjustsFontSizeToFitWidth`,
// `minimumScaleFactor`), and a Back button too wide for its title takes
// another one (`UINavigationItem.BackButtonDisplayMode.default`).
//
// CSS alone would nearly do the first: `min()` of the type size and a share of
// the container, as ProgressRing sets its number. But that needs to know how
// wide the words are in the face they are set in, and a text-only zoom, as
// Firefox has, enlarges whatever size a style comes to, that limit included.
// So the words are measured as the browser draws them, and what they have to
// give up is handed back as a share of their size, `--app-bar-fit`.

type FigureRoom = {
  /** The block between the slots, whose first line holds the words. */
  blockRef: RefObject<HTMLElement | null>
  /** Whether the words are to fit at all. */
  fits: boolean
  /**
   * The words again, out of sight, while the line shows the headline: what is
   * measured to tell when there is room for them. It is there only then.
   */
  spareRef: RefObject<HTMLElement | null>
}

// What the words are kept clear of the end by, so that a width rounded up
// never costs them their last character.
const SPARE = 0.99

// How often the words give up some of their size before they are set at the
// smallest there is.
const PASSES = 4

/**
 * Sets `--app-bar-fit` on the block while `fits`: how much of the words' own
 * type size leaves them room, 1 at the most. Returns whether no size does, so
 * that the line shows the headline in their place.
 */
function useFigureRoom({ blockRef, fits, spareRef }: FigureRoom) {
  const [isTooWide, setIsTooWide] = useState(false)
  useLayoutEffect(() => {
    const block = blockRef.current
    if (!fits || block === null) {
      return undefined
    }
    // What this finds depends on the room and the words alone, never on which
    // of the two the line shows, so one answer cannot undo the last.
    const measure = () => {
      const line = spareRef.current ?? block.firstElementChild
      block.style.removeProperty('--app-bar-fit')
      if (line === null) {
        return false
      }
      const words = document.createRange()
      words.selectNodeContents(line)
      // Both widths are read as drawn, so a zoom or a transform makes no
      // difference.
      const room = block.getBoundingClientRect().width
      const taken = () => words.getBoundingClientRect().width
      // More than once, since a browser that rounds the width of each letter
      // draws smaller type wider than its size says. The styles hold any
      // share to their smallest size, which is what the last pass asks for.
      let share = 1
      for (let pass = 1; pass <= PASSES; pass += 1) {
        const width = taken()
        if (width <= room) {
          return false
        }
        share = pass === PASSES ? 0 : ((share * room) / width) * SPARE
        block.style.setProperty('--app-bar-fit', String(share))
      }
      if (taken() <= room) {
        return false
      }
      block.style.removeProperty('--app-bar-fit')
      return true
    }
    setIsTooWide(measure())
    // Drawn with the change that asked for it, so no frame shows the words cut
    // or the headline where there is room for them.
    const update = () => {
      const next = measure()
      if (next !== (spareRef.current !== null)) {
        flushSync(() => {
          setIsTooWide(next)
        })
      }
    }
    // Wider or narrower with the window and the slots, taller with the text,
    // whose line height grows with it.
    const sizes = new ResizeObserver(update)
    sizes.observe(block)
    // Neither changes with other words, with a font that comes late, or with
    // a theme or a stylesheet that sets the same line height.
    const changes = new MutationObserver(update)
    changes.observe(block, {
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
    const updateStill = () => {
      if (!left) {
        update()
      }
    }
    const updateLoaded = () => {
      void document.fonts.ready.then(updateStill)
    }
    document.fonts.addEventListener('loading', updateLoaded)
    updateLoaded()
    return () => {
      left = true
      sizes.disconnect()
      changes.disconnect()
      document.fonts.removeEventListener('loading', updateLoaded)
      block.style.removeProperty('--app-bar-fit')
    }
  }, [blockRef, fits, spareRef])
  return fits && isTooWide
}

export { useFigureRoom }
