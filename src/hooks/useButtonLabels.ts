import type { RefObject } from 'react'

import { useLayoutEffect, useState, useSyncExternalStore } from 'react'

import type { LabelParts } from '../button/context'

// What an app bar needs for the buttons at its end that give up their label
// once it has collapsed — `collapsesLabel` in Button.
//
// The room beside the slot is worked out for the buttons without their labels
// from the start, and handed to the row as the width of the slot's column,
// `--app-bar-end`. While a label shows, the slot is wider than its column and
// reaches over the empty middle of the top bar. So what stands in that middle
// once the bar has collapsed has one width through every frame of a label going
// or coming back, and is measured against it once.
//
// The width is read off the slot, less what each label takes of it at that
// moment, so it comes to the same in either form and in any frame between them.
// Nothing here answers to a size it has set itself.

type ButtonLabelsState = {
  /**
   * Whether any of the labels is one the page draws, gone or not. A button the
   * page's own styles hide has none that could stand over the title.
   */
  isDrawn: boolean
  /** Whether the page is scrolled past where the bar's titles change over. */
  isPast: boolean
  /**
   * Whether the row has no room for the labels on one line even at the top of
   * the page, as large text in a narrow pane may leave it. The buttons are
   * their icons there too: a label that wrapped would make the top bar taller
   * with it than without, and the page would change height as it went.
   */
  isTight: boolean
  /** Whether a change is drawn moving, from the bar's first frame on. */
  moves: boolean
  /** Whether there is a label to give up. */
  some: boolean
  /** Whether the bar's headline travels to the title's place. */
  travels: boolean
}

type LabelsRefs = {
  /** The slot the buttons are in. */
  endRef: RefObject<HTMLElement | null>
  /** Fits what the top bar's middle holds, called once its room changes. */
  refitRef: RefObject<(() => void) | null>
  rowRef: RefObject<HTMLElement | null>
  /** The slot at the other end, where there is one. */
  startRef: RefObject<HTMLElement | null>
}

const AT_REST: ButtonLabelsState = {
  isDrawn: false,
  isPast: false,
  isTight: false,
  moves: false,
  some: false,
  travels: false,
}

// How far a width read twice may differ, in pixels, by what a browser rounds.
const ROUNDING = 0.1

/** One bar's labels, and what is known of them. */
function createLabels() {
  const labels = new Set<LabelParts>()
  const listeners = new Set<() => void>()
  let state = AT_REST
  let sizes: ResizeObserver | undefined

  // Read by React as a store, which draws a change before the next paint
  // whatever told of it, from the bar's second render on: what the first one's
  // effects tell is looked for in useButtonLabels. A bar with no such button is
  // never drawn again for it.
  const update = (change: Partial<ButtonLabelsState>) => {
    const next = { ...state, ...change }
    const isSame =
      next.isDrawn === state.isDrawn &&
      next.isPast === state.isPast &&
      next.isTight === state.isTight &&
      next.moves === state.moves &&
      next.some === state.some &&
      next.travels === state.travels
    if (isSame) {
      return
    }
    const isSeen = next.some || state.some
    state = next
    if (isSeen) {
      for (const listener of listeners) {
        listener()
      }
    }
  }

  const onPass = (passes: Pick<ButtonLabelsState, 'isPast' | 'travels'>) => {
    update(passes)
  }

  const register = (parts: LabelParts) => {
    labels.add(parts)
    sizes?.observe(parts.text)
    update({ some: true })
    return () => {
      labels.delete(parts)
      sizes?.unobserve(parts.text)
      update({ some: labels.size > 0 })
    }
  }

  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  /** Keeps the column right while there is a label, until the returned call. */
  const watch = ({ endRef, refitRef, rowRef, startRef }: LabelsRefs) => {
    const end = endRef.current
    const row = rowRef.current
    if (end === null || row === null) {
      return undefined
    }
    let column = Number.NaN

    /** Returns whether the column has changed. */
    const measure = () => {
      // A bar that is not drawn, or one in jsdom, which has no layout.
      if (!isDrawn(end)) {
        return false
      }
      const width = lengthOf(end, 'width')
      const drawn = [...labels].filter(({ box }) => isDrawn(box))
      let shown = 0
      let whole = 0
      for (const { box, lead, text } of drawn) {
        shown += lengthOf(box, 'width') + lengthOf(lead, 'padding-inline-start')
        whole += widthOf(text) + lengthOf(text, 'padding-inline-end')
      }
      const rest = width - shown + marginsOf(end)
      const start = startRef.current
      const room =
        lengthOf(row, 'width') -
        lengthOf(row, 'padding-inline-start') -
        lengthOf(row, 'padding-inline-end') -
        (start === null ? 0 : lengthOf(start, 'width') + marginsOf(start))
      update({
        isDrawn: drawn.length > 0,
        isTight: rest + whole > room + ROUNDING,
      })
      if (Math.abs(rest - column) <= ROUNDING) {
        return false
      }
      column = rest
      row.style.setProperty('--app-bar-end', `${rest}px`)
      return true
    }
    const remeasure = () => {
      const isOther = measure()
      // A label is given its own width for as long as it takes to read it,
      // which is no change to answer.
      changes.takeRecords()
      if (isOther) {
        refitRef.current?.()
      }
    }

    measure()
    // The row with its window, the slots with what they hold, and a label with
    // the font it is set in, which its slot does not show while it is gone.
    sizes = new ResizeObserver(remeasure)
    sizes.observe(row)
    sizes.observe(end)
    if (startRef.current !== null) {
      sizes.observe(startRef.current)
    }
    for (const { text } of labels) {
      sizes.observe(text)
    }
    // An action that comes, goes or is drawn otherwise, before the row is laid
    // out with it. One that only the layout tells of is answered in its own
    // frame too, which a browser may report as a resize loop: a frame later,
    // the title would be under the action for that long.
    const changes = new MutationObserver(remeasure)
    changes.observe(end, {
      attributeFilter: ['class', 'style'],
      characterData: true,
      childList: true,
      subtree: true,
    })
    // The first form is not a change, nor is one the page makes as it opens, by
    // going to where it was left.
    const frame = requestAnimationFrame(() => {
      update({ moves: true })
    })
    return () => {
      cancelAnimationFrame(frame)
      changes.disconnect()
      sizes?.disconnect()
      sizes = undefined
      row.style.removeProperty('--app-bar-end')
      update({ isDrawn: false, isTight: false, moves: false })
    }
  }

  return { onPass, read: () => state, register, subscribe, watch }
}

/** Whether the page gives the element a box, be it one of no width. */
function isDrawn(element: Element) {
  return element.getClientRects().length > 0
}

/** A length in an element's own pixels, whatever draws it larger. */
function lengthOf(element: Element, property: string) {
  return (
    Number.parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0
  )
}

function marginsOf(element: Element) {
  return (
    lengthOf(element, 'margin-inline-start') +
    lengthOf(element, 'margin-inline-end')
  )
}

function readAtRest() {
  return AT_REST
}

/**
 * The store of the bar's labels, with what is known of them now. `collapses`
 * is whether the bar is one that collapses at all.
 */
function useButtonLabels({
  collapses,
  endRef,
  refitRef,
  rowRef,
  startRef,
}: LabelsRefs & { collapses: boolean }) {
  const [labels] = useState(createLabels)
  const state = useSyncExternalStore(labels.subscribe, labels.read, readAtRest)
  // React subscribes to a store only after a paint, and by then the buttons and
  // the page have told of themselves. A look before it has a bar that arrives
  // collapsed show its icons in its first frame. It is the same state, and no
  // render, in a bar with no such button.
  const [, look] = useState(labels.read)
  useLayoutEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- before the paint
    look(labels.read())
  }, [labels])
  const watches = collapses && state.some
  useLayoutEffect(
    () =>
      watches
        ? labels.watch({ endRef, refitRef, rowRef, startRef })
        : undefined,
    [endRef, labels, refitRef, rowRef, startRef, watches],
  )
  return {
    ...state,
    onPass: labels.onPass,
    register: labels.register,
    some: watches,
  }
}

/** A label's own width on one line, whatever room it has been given. */
function widthOf(text: HTMLElement) {
  text.style.setProperty('inline-size', 'max-content')
  text.style.setProperty('white-space', 'nowrap')
  const width = lengthOf(text, 'width')
  text.style.removeProperty('inline-size')
  text.style.removeProperty('white-space')
  return width
}

export { useButtonLabels }
