import type { RefObject } from 'react'

import { useLayoutEffect, useState } from 'react'

import type { Places, Span } from './travellingTitle'

import { motionDurationMs, motionEasing } from '../tokens/values'
import {
  GONE,
  isSheer,
  laidOut,
  partsOf,
  placesOf,
  PROPERTIES,
  travelBetween,
} from './travellingTitle'

// What a pinned page head needs from script to follow the scroll. The
// movement itself needs none: the bar is `position: sticky` with a negative
// inset, so the page carries it away until its top row is what is left, and
// what the row holds is sticky inside it. The fades run on the scroller's own
// timeline. Five things CSS cannot say are here:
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
// - A headline that the top bar shows in the same words travels there, on the
//   same timeline — see ./travellingTitle.ts. Where its two ends are is read
//   here, and only when something that lays them out has changed. It takes a
//   browser with scroll timelines, since a place written on each scroll is a
//   frame behind the page, and a reader who has not asked for less motion. The
//   two titles fade across in place otherwise.

/** How far through the headline's first line the two titles change over. */
const HANDOVER = { end: 0.65, start: 0.25 } as const

/** The least of a page's end the two titles still change over in, in pixels. */
const LEAST_CHANGE = 8

// How much of the last line of the page's own subtitle the top bar has yet to
// cover as its own begins to come in, and as what is left of it begins to fade,
// where the headline travels. One is drawn of the two at any time, or for a few
// pixels a little of both, so a reader sees the one hand over to the other.
const COMES = 0.75
const FADES = 0.25

/** The least of the scroll the top bar's subtitle comes in over, in pixels. */
const LEAST_ARRIVAL = 2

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

// What a bar whose headline has not gone is handed for it.
const NOTHING: Record<string, string> = {}

// What turns off the two animations that move the headline.
const UNMOVED: Record<string, string> = { '--app-bar-still': 'none' }

// The same until the page scrolls. Chromium starts the headline's fade over as
// the two come back, and one that starts past its end is a frame late on the way
// up. So the title's fade starts over with it, by a range that changes too: apart
// they would leave a frame with neither title.
const YET_TO_MOVE: Record<string, string> = {
  ...UNMOVED,
  '--app-bar-swap-early': '1px',
}

// The ends of what may have moved the bar, one that is cut short included.
const ENDS = [
  'animationcancel',
  'animationend',
  'transitioncancel',
  'transitionend',
] as const

// When an animation lets go of what it moves: at its end, as it is taken away, and
// as one that has kept its last place gives way to another.
const LETS_GO = ['cancel', 'finish', 'remove'] as const

// What a keyframe says besides the properties it sets, and those that leave the
// element where it is. One that is not here only has the bar waited for longer.
const MOVES_NOTHING =
  /^(?:background.*|border.*radius|boxShadow|clipPath|.*color|composite|computedOffset|easing|.*filter|offset|opacity|outline.*|textShadow|visibility|(?:webkit)?mask.*)$/iu

/** How long the bar is waited for while something moves it, in ms. */
const MOVES_FOR = 2000

// How long it has to stay in one place, in ms, to be at rest whatever runs around
// it: past a step of a transition, and the turn of an animation that floats it.
const STANDS_FOR = 500

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

// What the words of a line are as wide as, and which way they run.
const FACE = [
  'direction',
  'font-family',
  'font-size',
  'font-stretch',
  'font-style',
  'font-weight',
  'letter-spacing',
  'line-height',
] as const

type FollowedScroll = {
  /** The headline's copy in the row, which is as tall as the row. */
  copyRef: RefObject<HTMLElement | null>
  /** Whether the bar follows its scroller at all. */
  follows: boolean
  /** The block under the row, holding the kicker, headline and subtitle. */
  headRef: RefObject<HTMLElement | null>
  /**
   * Told whether the page is scrolled past where the headline starts to give
   * way to its copy, and whether it travels there, at first and again as either
   * may have changed.
   */
  onPass: (passes: Passes) => void
  /** Whether the copy shows the headline's own words, so that it may travel. */
  travels: boolean
}

/** The bar's own elements, which every measure reads. */
type Parts = { bar: HTMLElement; copy: HTMLElement; head: HTMLElement }

type Passes = { isPast: boolean; travels: boolean }

/** Where the bar is: across, down what scrolls it, and how tall it is drawn. */
type Place = { across: number; down: number; tall: number }

/** What the bar follows, as offsets of its scroller. */
type Track = {
  /** Each fade, by the name its custom properties take. */
  fades: Record<'handover' | 'kicker' | 'rule', Span>
  /**
   * Whether the headline starts between two pixels along its line, as in a
   * centred column of an odd width.
   */
  isBetween: boolean
  /**
   * Whether the headline stays in its place, though it could travel, since the
   * page ends where that would leave it without a subtitle. Nothing for one
   * that could not.
   */
  isStuck?: boolean
  /** Whether that is to change once the page is at an end, its own or the bar's. */
  isWaiting: boolean
  /** The furthest the page scrolls. */
  limit: number
  /** How far the page scrolls from `start` until the row is what is left. */
  range: number
  /** The offset at which the bar begins to leave. */
  start: number
  /** What the headline does on its way to the top bar, where it travels. */
  travel?: {
    /** What the bar is handed once the headline has gone. */
    gone: Record<string, string>
    /** Where a title or a subtitle is part drawn, or one has yet to come. */
    parts: Span[]
    /** Where it gives way to its copy: one offset, or from the first of it. */
    swap: Span
  }
}

/**
 * What is animated of the bar and of what it is in, by the clock: on its way,
 * paused, or over and still kept.
 */
function animationsAround(bar: HTMLElement) {
  const animations: Animation[] = []
  for (
    let node: Element | null = bar;
    node !== null;
    node = node.parentElement
  ) {
    for (const animation of node.getAnimations()) {
      if (animation.timeline === document.timeline) {
        animations.push(animation)
      }
    }
  }
  return animations
}

/**
 * The span a page that scrolls no further than `limit` changes a headline that
 * travels for the title over. The headline is whole on its own at any offset
 * before that, so a page that ends inside the change has all of it by then, or
 * none of it where that leaves it too little room.
 */
function changingBy(limit: number, { from, to }: Span): Span {
  if (limit <= from || limit >= to) {
    return { from, to }
  }
  return limit - from < LEAST_CHANGE
    ? { from: limit, to: limit + to - from }
    : { from, to: limit }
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

/** Where the headline and the title it travels to are, if both can be read. */
function endsOf({ bar, copy, head }: Parts) {
  const row = head.parentElement
  const headline = headlineOf(head)
  // One that is not drawn is nowhere.
  if (row === null || headline === null || headline.offsetWidth === 0) {
    return undefined
  }
  const drawn = scaleOf(bar)
  const slots = Array.from(row.children).filter(
    (child) => child !== copy && child !== head,
  )
  // The top of a slot is the top bar's own, wherever the page is scrolled.
  const feet = slots.flatMap((slot) => {
    const { top } = slot.getBoundingClientRect()
    return Array.from(
      slot.children,
      (child) => (child.getBoundingClientRect().bottom - top) / drawn,
    )
  })
  const subtitle = subtitleOf(head)
  return placesOf(
    {
      bar,
      copy,
      foot: Math.max(0, ...feet),
      headline,
      row,
      small: copy.children.item(1),
      subtitle,
    },
    drawn,
  )
}

/**
 * What decides how wide the two titles are and where each of them starts, and
 * whether the bar's colour can hide what is too wide.
 */
function faceOf({ bar, copy, head }: Parts) {
  return [headlineOf(head), ...copy.children]
    .flatMap((line) => {
      if (line === null) {
        return []
      }
      const style = getComputedStyle(line)
      return FACE.map((property) => style.getPropertyValue(property))
    })
    .concat(String(isSheer(bar)))
    .join()
}

function follow(
  parts: Parts,
  mayTravel: boolean,
  onHold: (holds: boolean) => void,
  onPass: (passes: Passes) => void,
) {
  const { bar, copy, head } = parts
  const row = head.parentElement ?? bar
  const timelines = CSS.supports('animation-timeline: scroll()')
  const reportsEnd = 'onscrollend' in window
  const travels = mayTravel && timelines
  const reduces = travels ? window.matchMedia(REDUCED_MOTION) : undefined
  let scroller = scrollerOf(bar)
  // Neither end of the travel moves in the bar as the page scrolls or changes
  // length, so both are kept for a measure that only answers those.
  let places: Places | undefined
  const known = () => places
  const read = () => {
    places = reduces?.matches === false ? endsOf(parts) : undefined
    return places
  }
  let face = travels ? faceOf(parts) : ''
  let track = measure(parts, scroller, read, undefined)
  // Where the bar was as it was last measured whole. Nothing once a scroll has
  // had part of that read again, which may have been on the bar's way.
  let place = travels ? placeOf(bar, scroller) : undefined
  let settling: Animation | undefined
  let still: ReturnType<typeof setTimeout> | undefined
  let touches = 0
  // Where the page stood at its last scroll.
  let seen = scroller.scrollTop
  // Whether focus holds the page head open, and whether the reader has since
  // done anything that scrolls.
  let holds = false
  let asked = false
  // What the bar has been handed for a headline that has gone.
  let gone = NOTHING
  // And for one that is not to move, or not yet.
  let unmoved = NOTHING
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
    onPass({
      isPast: scroller.scrollTop - track.fades.handover.from >= 1,
      travels: track.travel !== undefined,
    })
    const { isBetween, start, travel } = track
    // A browser draws what an animation may move from a whole pixel, before it
    // has moved at all. So a headline that starts between two has none until
    // the page scrolls, for its words to stay where they are laid out. One on a
    // whole pixel keeps them, which spares it a frame as it leaves.
    const stays =
      isBetween && (travel === undefined || scroller.scrollTop <= start)
    unmoved = hand(
      bar,
      unmoved,
      !stays ? NOTHING : travel === undefined ? UNMOVED : YET_TO_MOVE,
    )
    // Written as the headline goes and as it comes back, and not in between.
    gone = hand(
      bar,
      gone,
      travel !== undefined && scroller.scrollTop >= travel.swap.to - 0.5
        ? travel.gone
        : NOTHING,
    )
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
    if (window.matchMedia(REDUCED_MOTION).matches) {
      return
    }
    // Read again, since something above the bar may have changed height.
    track = measure(parts, scroller, known, track)
    place = undefined
    const { fades, limit, range, start, travel } = track
    const from = scroller.scrollTop
    // A page that cannot scroll the bar away whole rests where it is left,
    // unless both titles are part drawn there, or the subtitles are. Its one end
    // is the top, which would keep its last lines out of reach.
    const ways =
      limit >= start + range
        ? [{ from: start, to: start + range }]
        : (travel?.parts ?? [fades.handover])
    const ends = ways.find((way) => from - way.from >= 1 && way.to - from >= 1)
    if (ends === undefined) {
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
    const before = seen
    seen = scroller.scrollTop
    // The page has grown or shrunk, which says how far the bar can leave.
    const { isWaiting, limit, range, start } = track
    if (
      scroller.scrollHeight - scroller.clientHeight !== limit ||
      (isWaiting &&
        (seen >= limit - 1 ||
          isAtEnd(seen, { from: start, to: start + range })))
    ) {
      track = measure(parts, scroller, known, track, before)
      place = travels ? placeOf(bar, scroller) : undefined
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
  // What the bar is in, up to the page's root, and how wide each of them was. A
  // scrollbar that comes or goes, a panel that opens after a column, a margin or
  // a padding moves a column in the middle, and resizes neither the bar nor what
  // comes before it. It narrows or widens what the column is in, which a page
  // that only grows does not.
  const page = document.scrollingElement ?? document.documentElement
  const isAround = ({ target }: ResizeObserverEntry) =>
    target !== bar && (target === page || target.contains(bar))
  const widths = new WeakMap<Element, number>()
  const isAsWide = ({ contentRect, target }: ResizeObserverEntry) => {
    const last = widths.get(target)
    widths.set(target, contentRect.width)
    return contentRect.width === last
  }
  // Asked once one of them is wider or narrower, is styled another way or has
  // come to the end of a transition or an animation, any of which may move
  // nothing. The bar's place is all that is read then, and in each frame until two
  // in a row have it the same: measured on its way, as in a panel that slides or
  // under a transform that goes, it would keep numbers of a page that is no more.
  let move = 0
  // Where it has stood since when, and when the first of those frames was.
  let last: Place | undefined
  let since = 0
  let began = 0
  // Whether one of them is wider or narrower than the bar was last measured in.
  // That is answered within the time the bar is waited for, on its way or not: no
  // more may come of it, and the headline is not to rest beside its pixels.
  let isOwed = false
  // What never comes to rest is let go otherwise, with the bar as it was. It is
  // asked for again at the next width, at the end of an animation, or once nothing
  // else has asked for a while. Something may ask in every frame, so that has an
  // end too, and a page that moves the bar for ever has it read half the time.
  let isGivenUp = false
  let quiet: ReturnType<typeof setTimeout> | undefined
  let waits = 0
  // A place that is read while an animation has hold of the bar, or may come to,
  // is not where it ends. So each that a look finds is heard from then on, played
  // again or not, whatever comes of the look. A script's own tells the page
  // nothing, and one that has ended may still keep the bar where it took it.
  const heard = new WeakSet<Animation>()
  const hearing = new AbortController()
  const hear = () => {
    for (const animation of animationsAround(bar)) {
      if (!heard.has(animation)) {
        heard.add(animation)
        for (const type of LETS_GO) {
          animation.addEventListener(type, askAgain, { signal: hearing.signal })
        }
      }
    }
  }
  const onMoving = (now: number) => {
    const next = placeOf(bar, scroller)
    const isStill = last !== undefined && isSamePlace(last, next)
    const isMoved = place === undefined || !isSamePlace(place, next, 1)
    move = 0
    began ||= now
    if (!isStill || since === 0) {
      since = now
    }
    // Two frames are alike at the turn of an animation too, and near its end.
    const isAtRest =
      isStill &&
      (!isMoved ||
        now - since >= STANDS_FOR ||
        !animationsAround(bar).some(mayCarry))
    if (!isAtRest && now - began < MOVES_FOR) {
      last = isStill ? last : next
      move = requestAnimationFrame(onMoving)
      return
    }
    const answers = isMoved && (isAtRest || isOwed)
    isGivenUp = !isAtRest
    isOwed = false
    last = undefined
    since = 0
    began = 0
    // Before anything is written.
    hear()
    if (answers) {
      remeasure()
    }
  }
  const askAgain = () => {
    clearTimeout(quiet)
    waits = 0
    isGivenUp = false
    ask()
  }
  const ask = (from?: Place) => {
    if (isGivenUp) {
      const now = performance.now()
      waits ||= now
      clearTimeout(quiet)
      quiet = setTimeout(askAgain, Math.min(STILL, waits + MOVES_FOR - now))
    } else if (move === 0) {
      last = from
      move = requestAnimationFrame(onMoving)
    }
  }
  // A transition that waits before it starts, or is longer than that, is still
  // over at its end. Each of these bubbles, from what is around the bar as from
  // anything else in the page. None of them leaves a shadow root, and what such a
  // root is in is not looked at, so they are heard at that root alone. A bar that
  // is made before it is put in the page is in neither yet, and comes to the page.
  const root = bar.getRootNode()
  const home = root instanceof ShadowRoot ? root : document
  // What runs on the scroll ends each time the scroll passes its end, as the
  // divider's own fade does, and has not come to rest there. So it only has the
  // bar's place compared: a scroll that has measured a longer page leaves none, and
  // to measure the bar once more as it is folded would have the headline rest beside
  // its pixels.
  const onEnded = (event: Event) => {
    const { target } = event
    if (
      target instanceof Element &&
      target.contains(bar) &&
      (place !== undefined || !isOnScroll(event, target))
    ) {
      askAgain()
    }
  }
  const sizes = new ResizeObserver((all) => {
    const entries = all.filter((entry) =>
      isAround(entry) ? !isAsWide(entry) : !isAsTall(entry),
    )
    if (entries.length === 0) {
      return
    }
    // A move waits a frame. In Firefox a page made too short to scroll is only
    // then back at its top for what runs on its scroll: measured before that, the
    // headline rests as it was drawn further down, all but gone. Safari has also
    // reported a loop for a scrollbar that is answered at once.
    if (entries.every(isAround)) {
      // Read here, where the page is laid out. One that has not moved is done.
      const at = move === 0 ? placeOf(bar, scroller) : undefined
      if (
        at === undefined ||
        place === undefined ||
        !isSamePlace(place, at, 1)
      ) {
        isOwed = true
        clearTimeout(quiet)
        waits = 0
        isGivenUp = false
        ask(at)
      }
      return
    }
    cancelAnimationFrame(frame)
    // A slot that has grown makes the whole row grow, which a browser reports
    // as a loop when it happens in answer to a resize, so that waits as well.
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
  /** Answers what has changed in the page, and returns whether it matters. */
  const answers = (records: MutationRecord[]) => {
    // What has left the page is reported as resized to nothing. The bar itself
    // leaves where it is only for another place in the page, or for good.
    const concerned = records.some(
      ({ addedNodes, removedNodes, target }) =>
        row.contains(target) ||
        Array.from(addedNodes).some(isBefore) ||
        (bar.isConnected &&
          Array.from(removedNodes).some((node) => node.contains(bar))),
    )
    if (!concerned) {
      return false
    }
    // Nothing is told of a focused element that is taken out of the page.
    if (!head.contains(document.activeElement)) {
      hold(false)
    }
    watch()
    return true
  }
  const changes = new MutationObserver((records) => {
    if (answers(records)) {
      remeasure()
    }
  })
  // A theme, a stylesheet or a direction that comes later may set the words in
  // another face or from the other side in a box of the same size. Anything
  // else that styles the page on its way, as a transition does in each frame,
  // is answered by a look at the face alone.
  const look = () => {
    if (faceOf(parts) !== face) {
      remeasure()
    }
  }
  // Those of what the bar holds come here as well.
  const onTurned = ({ target }: Event) => {
    if (target === bar) {
      look()
    }
  }
  // What the bar is in may move it and stay as wide, as a column that comes to
  // stand in the middle does. Asked in the next frame, by when that is laid out,
  // and measured in the one after it at the earliest. The bar's own style is what
  // it is handed here.
  const looks = new MutationObserver((records) => {
    look()
    const mayMove = records.some(
      ({ attributeName, target }) =>
        attributeName !== null &&
        !(target === bar && attributeName === 'style'),
    )
    if (mayMove) {
      ask()
    }
  })
  const watch = () => {
    sizes.disconnect()
    changes.disconnect()
    changes.observe(row, { childList: true })
    changes.observe(head, {
      characterData: travels,
      childList: true,
      subtree: true,
    })
    if (travels) {
      looks.disconnect()
      looks.observe(document.head, { childList: true })
      looks.observe(bar, { attributeFilter: ['class', 'dir', 'style'] })
    }
    for (const element of [bar, ...row.children]) {
      // The border box, since the bar's own padding is part of what is measured.
      sizes.observe(element, { box: 'border-box' })
    }
    // An icon in the headline may grow and leave each of those as large.
    if (travels) {
      for (const line of [headlineOf(head), copy.firstElementChild]) {
        for (const part of line === null ? [] : partsOf(line)) {
          sizes.observe(part, { box: 'border-box' })
        }
      }
    }
    // The page's own scrollbar moves what is in a shadow root as well, whose
    // edge is as far as what follows goes.
    if (travels) {
      sizes.observe(page)
    }
    // To the page's own root, past the scroller, which may come to be another.
    for (
      let node: Element = bar, parent = node.parentElement;
      parent !== null;
      node = parent, parent = node.parentElement
    ) {
      changes.observe(parent, { childList: true })
      if (travels) {
        sizes.observe(parent)
        looks.observe(parent, { attributeFilter: ['class', 'dir', 'style'] })
      }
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
    // Reading the ends puts an element in each for as long as it takes, which
    // is no change to answer. What came before it still is.
    answers(changes.takeRecords())
    face = travels ? faceOf(parts) : ''
    track = measure(parts, scroller, read, track)
    place = travels ? placeOf(bar, scroller) : undefined
    changes.takeRecords()
    draw()
    tell()
  }

  // Asked for once a font is on its way, as Safari never says that it came: it
  // sends `loading` and no `loadingdone`.
  let left = false
  const onLoaded = () => {
    if (!left) {
      remeasure()
    }
  }
  const onFont = () => {
    void document.fonts.ready.then(onLoaded)
  }
  if (travels) {
    reduces?.addEventListener('change', remeasure)
    // A stylesheet sets nothing until it has come, which is after its link has.
    // Its event does not bubble.
    document.head.addEventListener('load', look, { capture: true })
    // The bar's colour is on its way through a transition as it starts.
    bar.addEventListener('transitionend', onTurned)
    bar.addEventListener('transitioncancel', onTurned)
    for (const type of ENDS) {
      home.addEventListener(type, onEnded, { capture: true })
    }
    document.fonts.addEventListener('loading', onFont)
    if (document.fonts.status === 'loading') {
      onFont()
    }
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
    looks.disconnect()
    left = true
    reduces?.removeEventListener('change', remeasure)
    if (travels) {
      document.head.removeEventListener('load', look, { capture: true })
      bar.removeEventListener('transitionend', onTurned)
      bar.removeEventListener('transitioncancel', onTurned)
      for (const type of ENDS) {
        home.removeEventListener(type, onEnded, { capture: true })
      }
      document.fonts.removeEventListener('loading', onFont)
    }
    cancelAnimationFrame(frame)
    cancelAnimationFrame(move)
    clearTimeout(quiet)
    hearing.abort()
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

/** Hands the bar `next` in place of what it was handed before, and says so. */
function hand(
  bar: HTMLElement,
  last: Record<string, string>,
  next: Record<string, string>,
) {
  if (next !== last) {
    for (const name of Object.keys(last)) {
      bar.style.removeProperty(name)
    }
    for (const [name, value] of Object.entries(next)) {
      bar.style.setProperty(name, value)
    }
  }
  return next
}

/**
 * Where the page's own subtitle goes and the top bar's comes in, for a headline
 * that travels, on a page that scrolls no further than `limit`. The one goes
 * under the foot of the top bar by itself, and the other follows how much of it
 * is covered, by its last line: `line` is from the first of that to the whole.
 *
 * The top bar's never comes in over the headline, which is clear of its place
 * from `clear`. One of a single line is so just before it stands on the title,
 * at `dock`, and has its subtitle whole under it there.
 *
 * Nothing where such a page would end with neither whole: with its own part
 * covered, and the headline still in the way of the other.
 */
function handOver(
  limit: number,
  {
    clear,
    dock,
    first,
    line,
  }: Record<'clear' | 'dock' | 'first', number> & {
    line: Span
  },
): Record<'small' | 'subtitle', Span> | undefined {
  const length = line.to - line.from
  const from = Math.max(line.to - length * COMES, clear)
  const ends = from < dock ? dock : line.to
  const small = { from, to: Math.max(ends, from + LEAST_ARRIVAL) }
  const subtitle = { from: line.to - length * FADES, to: line.to }
  if (limit <= first || limit >= small.to) {
    return { small, subtitle }
  }
  return limit < clear + LEAST_ARRIVAL
    ? undefined
    : {
        small: {
          from: Math.max(clear, from + limit - small.to),
          to: limit,
        },
        subtitle,
      }
}

function headlineOf(head: HTMLElement) {
  return head.querySelector<HTMLElement>(':scope > :is(h1, h2, h3, h4, h5, h6)')
}

/** Whether an offset is at either end of a span, or past it. */
function isAtEnd(offset: number, { from, to }: Span) {
  return offset <= from + 0.5 || offset >= to - 0.5
}

/** Whether a place in the window is between two pixels, the page's or the screen's. */
function isBetweenPixels(place: number) {
  return [place, place * window.devicePixelRatio].some(
    (at) => Math.abs(at - Math.round(at)) > 0.01,
  )
}

/**
 * Whether what has ended is an animation that the scroll runs, by the timeline
 * beside its name. One that is no longer there, or whose name is there by the
 * clock as well, may have moved the bar.
 */
function isOnScroll(event: Event, target: Element) {
  if (!(event instanceof AnimationEvent)) {
    return false
  }
  const style = getComputedStyle(target, event.pseudoElement)
  const timelines = style.getPropertyValue('animation-timeline').split(', ')
  const own = style.animationName
    .split(', ')
    .flatMap((name, at) =>
      name === event.animationName ? timelines[at % timelines.length] : [],
    )
  return (
    own.length > 0 && !own.some((timeline) => /^(?:auto)?$/u.test(timeline))
  )
}

/** Whether two places are one, to `down` pixels along the page. */
function isSamePlace(one: Place, other: Place, down = 0.01) {
  return (
    Math.abs(one.across - other.across) <= 0.01 &&
    Math.abs(one.tall - other.tall) <= 0.01 &&
    Math.abs(one.down - other.down) <= down
  )
}

/** A length in an element's own pixels, whatever draws it larger. */
function lengthOf(element: Element, property: string) {
  return (
    Number.parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0
  )
}

/** Whether an animation of what the bar is in may be moving it now. */
function mayCarry({ effect, playState }: Animation) {
  return (
    playState === 'running' &&
    effect instanceof KeyframeEffect &&
    effect
      .getKeyframes()
      .some((frame) =>
        Object.keys(frame).some((name) => !MOVES_NOTHING.test(name)),
      )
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
 *
 * `before` is where the page stood before the scroll this answers, if any.
 */
function measure(
  { bar, copy, head }: Parts,
  scroller: Element,
  placesIn: () => Places | undefined,
  last: Track | undefined,
  before: number = scroller.scrollTop,
): Track {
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
  const { top } = bar.getBoundingClientRect()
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
  const headline = head.querySelector<HTMLElement>(':scope > :not(div)') ?? head
  // Where it is laid out, rather than where it has travelled to.
  const box = laidOut(headline, () => headline.getBoundingClientRect())
  const first = meets(box.top)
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
  const places = placesIn()
  /** An offset the headline is counted from, as one of the scroller's. */
  const offset = (way: number) => start + (way * drawn) / scrolled
  const way = places && travelBetween(places, { range, strip })
  const swap =
    way &&
    changingBy(limit, {
      from: offset(way.spans.swap.from),
      to: offset(way.spans.swap.to),
    })
  const own = subtitleOf(head)
  const under = own?.getBoundingClientRect()
  const subtitles =
    own && under && way && swap
      ? {
          // One of several lines is gone by the end of its fade.
          clear: places.lines > 1 ? swap.to : offset(way.clear),
          dock: places.lines > 1 ? 0 : offset(way.spans.dock.from),
          first: meets(under.top),
          line: {
            from: meets(
              under.bottom -
                Math.min(
                  under.height,
                  lengthOf(own, 'line-height') * drawn || under.height,
                ),
            ),
            to: meets(under.bottom),
          },
        }
      : undefined
  const handing = subtitles && handOver(limit, subtitles)
  // A page may come to end elsewhere while it rests on the way, as a list does
  // that is given a row. The headline would jump from the one way of leaving to
  // the other there, so that waits until the two draw the same: at either end
  // of the bar. That is where the reader was before this scroll as well, since
  // the length of a page is only looked at as it scrolls: one that has its
  // content after the bar would be on its way by then, and one made shorter is
  // brought to its new end by the browser. And it waits no longer than the end
  // of the page, where the headline is all but in the title's place.
  const isEnding = subtitles !== undefined && handing === undefined
  const now = scroller.scrollTop
  const mayTurn =
    [before, now].some((at) => isAtEnd(at, { from: start, to: end })) ||
    (isEnding && now >= limit - 1)
  const isStuck =
    way === undefined
      ? undefined
      : last?.isStuck === undefined || mayTurn
        ? isEnding
        : last.isStuck
  const travel = isStuck === true ? undefined : way
  const spans: Record<string, Span | undefined> = {
    ...fades,
    dock: undefined,
    small: undefined,
    subtitle: undefined,
    swap: undefined,
    travel: undefined,
  }
  if (travel === undefined) {
    for (const name of GONE) {
      bar.style.removeProperty(name)
    }
  }
  for (const name of PROPERTIES) {
    const value = travel?.properties[name]
    if (value === undefined) {
      bar.style.removeProperty(name)
    } else {
      bar.style.setProperty(name, value)
    }
  }
  const parts: Span[] = []
  if (travel !== undefined && swap !== undefined) {
    const { dock } = travel.spans
    spans.dock = { from: offset(dock.from), to: offset(dock.to) }
    // A step is drawn at the end of the headline's whole way, by the easing it
    // is handed: Chromium runs no animation of no length off the main thread.
    spans.swap = swap.to > swap.from ? swap : { from: start, to: swap.to }
    spans.travel = {
      from: offset(travel.spans.travel.from),
      to: offset(travel.spans.travel.to),
    }
    parts.push(swap)
    if (subtitles !== undefined) {
      const both = handing ?? handOver(Number.POSITIVE_INFINITY, subtitles)
      Object.assign(spans, both)
      const change = {
        from: subtitles.first,
        to: Math.max(subtitles.line.to, both?.small.to ?? 0),
      }
      if (change.from <= swap.to && change.to >= swap.from) {
        parts[0] = {
          from: Math.min(change.from, swap.from),
          to: Math.max(change.to, swap.to),
        }
      } else {
        parts.push(change)
      }
    }
  }
  const inBar = scrolled / drawn
  for (const [name, span] of Object.entries(spans)) {
    for (const side of ['from', 'to'] as const) {
      if (span === undefined) {
        bar.style.removeProperty(`--app-bar-${name}-${side}`)
      } else {
        bar.style.setProperty(
          `--app-bar-${name}-${side}`,
          `${span[side] * inBar}px`,
        )
      }
    }
  }
  return {
    fades,
    isBetween: isBetweenPixels(box.left),
    isStuck,
    isWaiting: isStuck !== undefined && isStuck !== isEnding,
    limit,
    range: end - start,
    start,
    ...(travel !== undefined &&
      swap !== undefined && {
        travel: {
          gone: travel.gone,
          parts,
          swap,
        },
      }),
  }
}

/**
 * Where the bar is, whatever the page is scrolled to. A bar that is stuck says
 * nothing of its place down the page, so what it is in does. Read with nothing
 * written, and no style asked for.
 */
function placeOf(bar: HTMLElement, scroller: Element): Place {
  const { height: tall, left: across } = bar.getBoundingClientRect()
  const parent = bar.parentElement
  if (parent === null || parent === scroller) {
    return { across, down: 0, tall }
  }
  const { top } = parent.getBoundingClientRect()
  if (scroller === document.scrollingElement) {
    return { across, down: top + scroller.scrollTop, tall }
  }
  const port = scroller.getBoundingClientRect()
  const drawn =
    scroller instanceof HTMLElement && scroller.offsetHeight > 0
      ? port.height / scroller.offsetHeight
      : 1
  return { across, down: (top - port.top) / drawn + scroller.scrollTop, tall }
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

function subtitleOf(head: HTMLElement) {
  return head.querySelector(':scope > p')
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
  travels,
}: FollowedScroll) {
  const [held, setHeld] = useState(false)
  useLayoutEffect(() => {
    const copy = copyRef.current
    const head = headRef.current
    const bar = head?.parentElement?.parentElement
    if (!follows || copy === null || head === null || bar == null) {
      return undefined
    }
    return follow({ bar, copy, head }, travels, setHeld, onPass)
  }, [copyRef, follows, headRef, onPass, travels])
  return held
}

export { HANDOVER, RULE_FADE, useFollowedScroll }
