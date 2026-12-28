/* oxlint-disable */
import type { RefObject } from 'react'

import { useLayoutEffect, useState } from 'react'

import { motionDurationMs, motionEasing } from '../tokens/values'

// What a pinned page head needs from script to follow the scroll. The
// movement itself needs none: the bar is `position: sticky` with a negative
// inset, so the page carries it away until its top row is what is left, and
// what the row holds is sticky inside it. The fades run on the scroller's own
// timeline. Four things CSS cannot say are here:
//
// - The inset is the row's height less the bar's, and no CSS length reads an
//   element's own height, so it is measured whenever one of the two resizes.
//   Until then the bar uses its minimum height, which is exact for a headline
//   of one line. The offsets the fades run between are measured with it.
// - A browser without scroll timelines gets the fades from a passive scroll
//   listener. In every browser that listener also checks the page's length,
//   and measures again where it has changed.
// - A touch that lets go part-way settles to the nearer end.
// - The keyboard's focus in the page head holds it open, until the reader
//   scrolls on, and focus anywhere in the bar leaves the page where it is.

/** How far through the headline's first line the two titles change over. */
const HANDOVER = { end: 0.65, start: 0.25 } as const

/** The end of the collapse the divider comes in over, in pixels. */
const RULE_FADE = 8

// How long a page with no `scrollend` event has to stand still before it
// counts as stopped, and how long a lifted finger has to start a fling, in
// ms: past the gap between two frames of a fling.
const STILL = 120

// The other ways a page is scrolled, each of which takes over from a settle.
const TAKEOVERS = ['keydown', 'pointerdown', 'wheel'] as const

// Keys that move focus or only hold another down, and so scroll nothing the
// reader asked for: Tab brings what it reaches into view by itself.
const STILL_KEYS = new Set(['Alt', 'Control', 'Meta', 'Shift', 'Tab'])

type FollowedScroll = {
  /** The headline's copy in the row, which is as tall as the row. */
  copyRef: RefObject<HTMLElement | null>
  /** Whether the bar follows its scroller at all. */
  follows: boolean
  /** The block under the row, holding the kicker, headline and subtitle. */
  headRef: RefObject<HTMLElement | null>
  /**
   * Told whether the page is scrolled past where the headline starts to give
   * way to its copy, at first and again as that may have changed.
   */
  onPass: (isPast: boolean) => void
}

/** The bar's own elements, which every measure reads. */
type Parts = { bar: HTMLElement; copy: HTMLElement; head: HTMLElement }

/** Two offsets of the scroller, in pixels, that a fade runs between. */
type Span = { from: number; to: number }

/** What the bar follows, as offsets of its scroller. */
type Track = {
  /** Each fade, by the name its custom properties take. */
  fades: Record<'handover' | 'kicker' | 'rule', Span>
  /** The furthest the page scrolls. */
  limit: number
  /** How far the page scrolls from `start` until the row is what is left. */
  range: number
  /** The offset at which the bar begins to leave. */
  start: number
}

/**
 * The span a page that scrolls no further than `limit` changes titles over.
 * One that ends inside it would rest with both titles part drawn, so there
 * they change by its end, or not at all where it ends nearer the start.
 */
function endingBy(limit: number, { from, to }: Span): Span {
  if (limit <= from || limit >= to) {
    return { from, to }
  }
  const length = to - from
  return limit < from + length / 2
    ? { from: limit, to: limit + length }
    : { from: limit - length, to: limit }
}

function follow(
  parts: Parts,
  onHold: (holds: boolean) => void,
  onPass: (isPast: boolean) => void,
) {
  const { bar, copy, head } = parts
  const row = head.parentElement ?? bar
  const timelines = CSS.supports('animation-timeline: scroll()')
  const reportsEnd = 'onscrollend' in window
  let scroller = scrollerOf(bar)
  let track = measure(parts, scroller)
  let settling: Animation | undefined
  let still: ReturnType<typeof setTimeout> | undefined
  let touches = 0
  // Where the page stood at its last scroll.
  let seen = scroller.scrollTop
  // Whether focus holds the page head open, and whether the reader has since
  // done anything that scrolls.
  let holds = false
  let asked = false
  // Whether Tab is what is moving focus, rather than a script.
  let tabbing = false
  // Whether a finger is dragging, or has let go of a drag. Only that settles: an
  // arrow key moves about 40px, less than half of a tall page head, so
  // settling after one would take the reader back to the top at every press,
  // and an anchor or a restored offset is where the page was asked to be,
  // also right after a tap.
  let dragged = false
  // Whether that finger has moved the page, or stopped a settle: a tap on a
  // page resting part-way moves nothing.
  let moved = false

  const draw = () => {
    if (timelines) {
      return
    }
    for (const [name, span] of Object.entries(track.fades)) {
      bar.style.setProperty(
        `--app-bar-${name}`,
        String(shareOf(scroller.scrollTop, span)),
      )
    }
  }

  // By a pixel, since a page may end where the change starts, and rest at a
  // fraction past it.
  const tell = () => {
    onPass(scroller.scrollTop - track.fades.handover.from >= 1)
  }

  const hold = (next: boolean) => {
    if (holds !== next) {
      holds = next
      onHold(next)
    }
  }

  const stop = () => {
    settling?.cancel()
    settling = undefined
    clearTimeout(still)
  }

  const settle = () => {
    if (touches > 0) {
      return
    }
    const answers = moved
    dragged = false
    moved = false
    if (!answers) {
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    // Read again, since something above the bar may have changed height.
    track = measure(parts, scroller)
    const { fades, limit, range, start } = track
    // A page that cannot scroll the bar away whole rests where it is left,
    // unless both titles are part drawn there. Its one end is the top, which
    // would keep its last lines out of reach.
    const ends =
      limit < start + range
        ? fades.handover
        : { from: start, to: start + range }
    const from = scroller.scrollTop
    if (from - ends.from < 1 || ends.to - from < 1) {
      return
    }
    const nearer = from < (ends.from + ends.to) / 2 ? ends.from : ends.to
    const distance = nearer - from
    // An animation of nothing, for the token's curve: the browser reports
    // the eased progress, and the page is scrolled by it.
    const animation = bar.animate(null, {
      duration: motionDurationMs.medium1,
      easing: motionEasing.standard,
      fill: 'forwards',
    })
    settling = animation
    let expected = from
    const step = () => {
      // Moved by something else in the meantime, which wins.
      if (
        settling !== animation ||
        Math.abs(scroller.scrollTop - expected) > 2
      ) {
        animation.cancel()
        return
      }
      const progress = animation.effect?.getComputedTiming().progress ?? 1
      expected = from + distance * progress
      scroller.scrollTo({ behavior: 'instant', top: expected })
      if (progress < 1) {
        requestAnimationFrame(step)
      } else {
        stop()
      }
    }
    requestAnimationFrame(step)
  }

  const wait = () => {
    clearTimeout(still)
    still = setTimeout(settle, STILL)
  }

  const onScroll = () => {
    seen = scroller.scrollTop
    // The page has grown or shrunk, which says how far the bar can leave.
    if (scroller.scrollHeight - scroller.clientHeight !== track.limit) {
      track = measure(parts, scroller)
    }
    draw()
    tell()
    if (asked) {
      hold(false)
    }
    if (settling !== undefined) {
      return
    }
    moved ||= dragged
    // A fling is still going, so the wait a lifted finger began is over.
    clearTimeout(still)
    if (!reportsEnd) {
      wait()
    }
  }
  const onTouch = (event: Event) => {
    touches = event instanceof TouchEvent ? event.touches.length : 0
    if (event.type === 'touchstart') {
      moved ||= settling !== undefined
      stop()
      dragged = false
    } else if (event.type === 'touchmove') {
      dragged = true
      asked = true
    } else if (touches === 0) {
      // A finger that only stopped a settle, or held the page still before
      // it left, scrolls nothing more, so no event follows it.
      wait()
    }
  }
  const onTakeover = (event: Event) => {
    // A finger is a pointer as well, and `onTouch` answers it.
    if (event instanceof PointerEvent && event.pointerType === 'touch') {
      return
    }
    stop()
    dragged = false
    moved = false
    if (!(event instanceof KeyboardEvent && STILL_KEYS.has(event.key))) {
      asked = true
    }
  }

  // A link in the page head that the row covers, or that has left the page,
  // would hold a focus nobody sees, so the bar stands open for it. The
  // headline does not, nor anything else only script focuses: an app does so
  // on arriving, and the focus stays while the page is read.
  const onFocus = ({ target }: FocusEvent) => {
    if (!(target instanceof Element)) {
      return
    }
    const shows = target.matches(
      ':focus-visible:not(h1, h2, h3, h4, h5, h6, [tabindex="-1"])',
    )
    hold(shows && head.contains(target))
    asked = false
    // The browser scrolls to where a link in the page head is in the page,
    // though the bar now shows it where the page stands. It scrolls for the
    // top bar too, which is in view but under the scroller's scroll padding.
    // Put back before it is painted, for Tab alone: an app that focuses the
    // bar from script may scroll the page as well, and has `preventScroll`.
    // A bar further down the page than the reader is has to be scrolled to.
    const top = seen
    if (!shows || !tabbing || top < track.start) {
      return
    }
    requestAnimationFrame(() => {
      if (!asked) {
        scroller.scrollTo({ behavior: 'instant', top })
      }
    })
  }
  const onBlur = () => {
    hold(false)
  }

  const onKey = (event: KeyboardEvent) => {
    tabbing = event.type === 'keydown' && event.key === 'Tab'
  }

  let bound = new AbortController()
  const bind = () => {
    bound.abort()
    bound = new AbortController()
    const options = { passive: true, signal: bound.signal }
    // The page's own scroll is reported on the document rather than on the
    // element that scrolls, and a touch anywhere on the page scrolls it.
    const target: EventTarget =
      scroller === document.scrollingElement ? document : scroller
    target.addEventListener('scroll', onScroll, options)
    target.addEventListener('scrollend', settle, options)
    target.addEventListener('touchstart', onTouch, options)
    target.addEventListener('touchmove', onTouch, options)
    target.addEventListener('touchend', onTouch, options)
    target.addEventListener('touchcancel', onTouch, options)
    for (const type of TAKEOVERS) {
      target.addEventListener(type, onTakeover, options)
    }
  }

  let frame = 0
  const isSlot = ({ target }: ResizeObserverEntry) =>
    target.parentElement === row && target !== copy && target !== head
  // A slot that is only wider or narrower, as one is in every frame of a label
  // going, is as tall as it was, and moves nothing measured here.
  const heights = new WeakMap<Element, number>()
  const isAsTall = (entry: ResizeObserverEntry) => {
    const height = entry.borderBoxSize[0].blockSize
    const last = heights.get(entry.target)
    heights.set(entry.target, height)
    return isSlot(entry) && height === last
  }
  const sizes = new ResizeObserver((all) => {
    const entries = all.filter((entry) => !isAsTall(entry))
    if (entries.length === 0) {
      return
    }
    cancelAnimationFrame(frame)
    // A slot that has grown makes the whole row grow, which a browser reports
    // as a loop when it happens in answer to a resize, so that waits a frame.
    // Nothing else does, or the bar would be painted once where it was.
    if (entries.some(isSlot)) {
      frame = requestAnimationFrame(remeasure)
    } else {
      remeasure()
    }
  })
  // Whether a node stands before the bar in the page. Resizing, coming or
  // going there moves the bar, and resizes neither it nor a scroller of its
  // own height. What comes after the bar, as the rows of a list, does not.
  const isBefore = (node: Node) =>
    (node.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  const changes = new MutationObserver((records) => {
    // What has left the page is reported as resized to nothing.
    const concerned = records.some(
      ({ addedNodes, target }) =>
        row.contains(target) || Array.from(addedNodes).some(isBefore),
    )
    if (!concerned) {
      return
    }
    // Nothing is told of a focused element that is taken out of the page.
    if (!head.contains(document.activeElement)) {
      hold(false)
    }
    watch()
    remeasure()
  })
  const watch = () => {
    sizes.disconnect()
    changes.disconnect()
    changes.observe(row, { childList: true })
    changes.observe(head, { childList: true, subtree: true })
    for (const element of [bar, ...row.children]) {
      // The border box, since the bar's own padding is part of what is measured.
      sizes.observe(element, { box: 'border-box' })
    }
    // To the page's own root, past the scroller, which may come to be another.
    for (
      let node: Element = bar, parent = node.parentElement;
      parent !== null;
      node = parent, parent = node.parentElement
    ) {
      changes.observe(parent, { childList: true })
      for (
        let before = node.previousElementSibling;
        before !== null;
        before = before.previousElementSibling
      ) {
        sizes.observe(before, { box: 'border-box' })
      }
    }
  }

  const remeasure = () => {
    // A pane can become the scroller where the window was, as a layout of
    // two panes does past its breakpoint.
    const next = scrollerOf(bar)
    if (next !== scroller) {
      stop()
      scroller = next
      seen = next.scrollTop
      bind()
    }
    track = measure(parts, scroller)
    draw()
    tell()
  }

  bind()
  draw()
  tell()
  watch()
  bar.addEventListener('focusin', onFocus)
  bar.addEventListener('focusout', onBlur)
  window.addEventListener('keydown', onKey, { capture: true })
  window.addEventListener('keyup', onKey, { capture: true })
  window.addEventListener('resize', remeasure, { passive: true })

  return () => {
    stop()
    hold(false)
    bound.abort()
    sizes.disconnect()
    changes.disconnect()
    cancelAnimationFrame(frame)
    bar.removeEventListener('focusin', onFocus)
    bar.removeEventListener('focusout', onBlur)
    window.removeEventListener('keydown', onKey, { capture: true })
    window.removeEventListener('keyup', onKey, { capture: true })
    window.removeEventListener('resize', remeasure)
    for (const name of Array.from(bar.style)) {
      if (name.startsWith('--app-bar-')) {
        bar.style.removeProperty(name)
      }
    }
  }
}

/** A length in an element's own pixels, whatever draws it larger. */
function lengthOf(element: Element, property: string) {
  return (
    Number.parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0
  )
}

/**
 * Reads where the bar, its row and its headline stand, and hands the bar the
 * insets it sticks at. The room a page leaves above the row inside the bar,
 * as for a notch, is its padding, and stays with the row.
 *
 * Three scales meet here, and `zoom` or a transform sets them apart: what
 * `getBoundingClientRect` reads is as drawn, a scroll offset is in the
 * scroller's own pixels and what the bar is handed is in the bar's.
 */
function measure({ bar, copy, head }: Parts, scroller: Element): Track {
  const above = lengthOf(bar, 'padding-top') + lengthOf(bar, 'border-top-width')
  const below =
    lengthOf(bar, 'padding-bottom') + lengthOf(bar, 'border-bottom-width')
  // The row's least height covers its two lines of text. A slot taller than
  // them is what CSS cannot carry over to the rest of the row.
  const row = head.parentElement ?? bar
  bar.style.removeProperty('--app-bar-slots')
  const strip = Math.max(
    ...Array.from(row.children, (child) =>
      child === head ? 0 : lengthOf(child, 'height'),
    ),
  )
  if (strip > lengthOf(copy, 'height')) {
    bar.style.setProperty('--app-bar-slots', `${strip}px`)
  }
  const range = Math.max(0, lengthOf(bar, 'height') - above - below - strip)
  bar.style.setProperty('--app-bar-top', `${-range}px`)
  bar.style.setProperty('--app-bar-inset', `${above}px`)

  const isRoot = scroller === document.scrollingElement
  const drawn = scaleOf(bar)
  // The page's own scroll is in the pixels it is drawn in, zoomed or not.
  const scrolled = isRoot ? 1 : scaleOf(scroller)
  // Where the bar would stand if it were not stuck.
  const { insetBlockStart, position } = bar.style
  bar.style.position = 'relative'
  bar.style.insetBlockStart = 'auto'
  const top = bar.getBoundingClientRect().top
  bar.style.position = position
  bar.style.insetBlockStart = insetBlockStart
  // A sticky element keeps clear of its scroller's padding, except the
  // page's own.
  const port = isRoot
    ? 0
    : scroller.getBoundingClientRect().top +
      (scroller.clientTop + lengthOf(scroller, 'padding-top')) * scrolled
  const start = scroller.scrollTop + (top - port) / scrolled

  // The offset at which something in the page head meets the row: what is
  // `y` below the row once the page has scrolled `y` past the start.
  const foot = row.getBoundingClientRect().top + strip * drawn
  const meets = (edge: number) => start + (edge - foot) / scrolled
  const kicker = head.querySelector(':scope > div')?.getBoundingClientRect()
  const headline = head.querySelector(':scope > :not(div)') ?? head
  const first = meets(headline.getBoundingClientRect().top)
  const line = (lengthOf(headline, 'line-height') * drawn) / scrolled
  const end = start + (range * drawn) / scrolled
  const limit = scroller.scrollHeight - scroller.clientHeight
  const fades = {
    handover: endingBy(limit, {
      from: first + line * HANDOVER.start,
      to: first + line * HANDOVER.end,
    }),
    kicker: {
      from: meets(kicker?.top ?? foot),
      to: meets(kicker?.bottom ?? foot),
    },
    rule: { from: end - RULE_FADE, to: end },
  }
  for (const [name, { from, to }] of Object.entries(fades)) {
    const inBar = scrolled / drawn
    bar.style.setProperty(`--app-bar-${name}-from`, `${from * inBar}px`)
    bar.style.setProperty(`--app-bar-${name}-to`, `${to * inBar}px`)
  }
  return { fades, limit, range: end - start, start }
}

/** How much larger than its own pixels an element is drawn. */
function scaleOf(element: Element) {
  const outside =
    getComputedStyle(element).boxSizing === 'border-box'
      ? 0
      : lengthOf(element, 'padding-top') +
        lengthOf(element, 'padding-bottom') +
        lengthOf(element, 'border-top-width') +
        lengthOf(element, 'border-bottom-width')
  const height = lengthOf(element, 'height') + outside
  return height === 0 ? 1 : element.getBoundingClientRect().height / height || 1
}

/** The element whose scroll carries `bar`, the page's own by default. */
function scrollerOf(bar: HTMLElement): Element {
  const root = document.scrollingElement ?? document.documentElement
  for (
    let parent = bar.parentElement;
    parent !== null && parent !== root;
    parent = parent.parentElement
  ) {
    // The body's overflow is the page's, unless the page has one of its own.
    const isPage =
      parent === document.body &&
      getComputedStyle(document.documentElement).overflowY === 'visible'
    if (
      !isPage &&
      /auto|hidden|overlay|scroll/u.test(getComputedStyle(parent).overflowY)
    ) {
      return parent
    }
  }
  return root
}

/** How far `offset` is through a span, held between 0 and 1. */
function shareOf(offset: number, { from, to }: Span) {
  return Math.min(1, Math.max(0, (offset - from) / Math.max(1, to - from)))
}

/**
 * Has the bar around `headRef` follow what scrolls it — see the header — and
 * returns whether focus is holding its page head open.
 */
function useFollowedScroll({
  copyRef,
  follows,
  headRef,
  onPass,
}: FollowedScroll) {
  const [held, setHeld] = useState(false)
  useLayoutEffect(() => {
    const copy = copyRef.current
    const head = headRef.current
    const bar = head?.parentElement?.parentElement
    if (!follows || copy === null || head === null || bar == null) {
      return undefined
    }
    return follow({ bar, copy, head }, setHeld, onPass)
  }, [copyRef, follows, headRef, onPass])
  return held
}

export { HANDOVER, RULE_FADE, useFollowedScroll }
