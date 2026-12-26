import type { RefObject } from 'react'

import { useLayoutEffect } from 'react'

import { motionDurationMs, motionEasing } from '../tokens/values'

// What a pinned page head needs from script to follow the scroll. The
// movement itself needs none: the bar is `position: sticky` with a negative
// inset, so the page carries it away until its top row is what is left, and
// the row is sticky inside it. The fades run on the scroller's own timeline.
// Three things CSS cannot say are here:
//
// - The inset is the row's height less the bar's, and no CSS length reads an
//   element's own height, so it is measured whenever one of the two resizes.
//   Until then the bar uses its minimum height, which is exact for a headline
//   of one line. The offsets the fades run between are measured with it.
// - A browser without scroll timelines gets the fades from a passive scroll
//   listener, which reads the scroll offset and nothing else.
// - A touch that lets go part-way settles to the nearer end.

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

type FollowedScroll = {
  /** Whether the bar follows its scroller at all. */
  follows: boolean
  /** The block under the row, holding the kicker, headline and subtitle. */
  headRef: RefObject<HTMLElement | null>
  /** The row the slots sit in. */
  stripRef: RefObject<HTMLElement | null>
}

/** Two offsets of the scroller, in pixels, that a fade runs between. */
type Span = { from: number; to: number }

/** What the bar follows, as offsets of its scroller. */
type Track = {
  /** Each fade, by the name its custom properties take. */
  fades: Record<'handover' | 'kicker' | 'rule', Span>
  /** How far the page scrolls from `start` until the row is what is left. */
  range: number
  /** The offset at which the bar begins to leave. */
  start: number
}

function follow(bar: HTMLElement, strip: HTMLElement, head: HTMLElement) {
  const timelines = CSS.supports('animation-timeline: scroll()')
  const reportsEnd = 'onscrollend' in window
  let scroller = scrollerOf(bar)
  let track = measure(bar, strip, head, scroller)
  let settling: Animation | undefined
  let still: ReturnType<typeof setTimeout> | undefined
  let touches = 0
  // Whether the scroll under way began with a finger. Only that settles: an
  // arrow key moves about 40px, less than half of a tall page head, so
  // settling after one would take the reader back to the top at every press,
  // and an anchor or a restored offset is where the page was asked to be.
  let touched = false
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
    touched = false
    moved = false
    if (!answers) {
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    // Read again, since something above the bar may have changed height.
    track = measure(bar, strip, head, scroller)
    const { range, start } = track
    const from = scroller.scrollTop
    const gone = from - start
    // A page that cannot scroll the bar away whole rests where it is left:
    // the one end it has is the top, which would keep its last lines out of
    // reach.
    const reach = scroller.scrollHeight - scroller.clientHeight - start
    if (gone < 1 || range - gone < 1 || reach < range) {
      return
    }
    const distance = (gone < range / 2 ? 0 : range) - gone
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
    draw()
    if (settling !== undefined) {
      return
    }
    moved ||= touched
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
      touched = true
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
    touched = false
    moved = false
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
    target.addEventListener('touchend', onTouch, options)
    target.addEventListener('touchcancel', onTouch, options)
    for (const type of TAKEOVERS) {
      target.addEventListener(type, onTakeover, options)
    }
  }

  const remeasure = () => {
    // A pane can become the scroller where the window was, as a layout of
    // two panes does past its breakpoint.
    const next = scrollerOf(bar)
    if (next !== scroller) {
      stop()
      scroller = next
      bind()
    }
    track = measure(bar, strip, head, scroller)
    draw()
  }

  bind()
  draw()
  const sizes = new ResizeObserver(remeasure)
  for (const element of [bar, strip, head, bar.parentElement]) {
    if (element !== null) {
      // The border box, since the bar's own padding is part of what is measured.
      sizes.observe(element, { box: 'border-box' })
    }
  }
  window.addEventListener('resize', remeasure, { passive: true })

  return () => {
    stop()
    bound.abort()
    sizes.disconnect()
    window.removeEventListener('resize', remeasure)
    for (const name of Array.from(bar.style)) {
      if (name.startsWith('--app-bar-')) {
        bar.style.removeProperty(name)
      }
    }
  }
}

/**
 * Reads where the bar, its row and its headline stand, and hands the bar the
 * insets it sticks at. The room a page leaves above the row inside the bar,
 * as for a notch, is its padding, and stays with the row.
 */
function measure(
  bar: HTMLElement,
  strip: HTMLElement,
  head: HTMLElement,
  scroller: Element,
): Track {
  const style = getComputedStyle(bar)
  const above =
    Number.parseFloat(style.paddingBlockStart) +
    Number.parseFloat(style.borderBlockStartWidth)
  const below =
    Number.parseFloat(style.paddingBlockEnd) +
    Number.parseFloat(style.borderBlockEndWidth)
  const row = strip.getBoundingClientRect().height
  const range = Math.max(
    0,
    bar.getBoundingClientRect().height - above - below - row,
  )
  // A sticky element keeps clear of its scroller's padding.
  const padding = Number.parseFloat(
    getComputedStyle(scroller).paddingBlockStart,
  )
  bar.style.setProperty('--app-bar-top', `${-range}px`)
  bar.style.setProperty('--app-bar-inset', `${above}px`)

  // Where the bar would stand if it were not stuck.
  const { insetBlockStart, position } = bar.style
  bar.style.position = 'relative'
  bar.style.insetBlockStart = 'auto'
  const top = bar.getBoundingClientRect().top
  bar.style.position = position
  bar.style.insetBlockStart = insetBlockStart
  const port =
    scroller === document.scrollingElement
      ? 0
      : scroller.getBoundingClientRect().top + scroller.clientTop

  const start = top - port - padding + scroller.scrollTop
  // The offset at which something in the page head meets the row: what is
  // `y` below the head's top once the page has scrolled `y` past the start.
  const origin = head.getBoundingClientRect().top - start
  const kicker = head.querySelector(':scope > div')?.getBoundingClientRect()
  const headline = head.querySelector(':scope > :not(div)') ?? head
  const line = Number.parseFloat(getComputedStyle(headline).lineHeight) || 0
  const first = headline.getBoundingClientRect().top - origin
  const fades = {
    handover: {
      from: first + line * HANDOVER.start,
      to: first + line * HANDOVER.end,
    },
    kicker: {
      from: (kicker?.top ?? origin) - origin,
      to: (kicker?.bottom ?? origin) - origin,
    },
    rule: { from: start + range - RULE_FADE, to: start + range },
  }
  for (const [name, { from, to }] of Object.entries(fades)) {
    bar.style.setProperty(`--app-bar-${name}-from`, `${from}px`)
    bar.style.setProperty(`--app-bar-${name}-to`, `${to}px`)
  }
  return { fades, range, start }
}

/** The element whose scroll carries `bar`, the page's own by default. */
function scrollerOf(bar: HTMLElement): Element {
  const root = document.scrollingElement ?? document.documentElement
  for (
    let parent = bar.parentElement;
    parent !== null && parent !== document.body && parent !== root;
    parent = parent.parentElement
  ) {
    if (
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

/** Has the bar around `stripRef` follow what scrolls it — see the header. */
function useFollowedScroll({ follows, headRef, stripRef }: FollowedScroll) {
  useLayoutEffect(() => {
    const strip = stripRef.current
    const head = headRef.current
    const bar = strip?.parentElement
    if (!follows || strip === null || head === null || bar == null) {
      return undefined
    }
    return follow(bar, strip, head)
  }, [follows, headRef, stripRef])
}

export { HANDOVER, RULE_FADE, useFollowedScroll }
