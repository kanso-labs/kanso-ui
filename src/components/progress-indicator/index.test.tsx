import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'

import type { ProgressIndicatorProps } from '.'

import ProgressIndicator from '.'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for without
// depending on the browser having applied a rule these tests are the first
// thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  active: { backgroundColor: colors.accent },
  // The arcs are drawn with a stroke rather than filled, so their roles
  // hash to different classes from the linear parts'.
  activeArc: { stroke: colors.accent },
  // The colour of something an indicator can sit inside, such as a filled
  // button's label.
  ink: { color: colors.onPrimary },
  // A row of a known width, for the gaps a share of it decides: 400 left
  // once the stop and the gap before it are taken.
  measured: { inlineSize: '408px' },
  // A narrower row, for the caps following a resize.
  narrow: { inlineSize: '250px' },
  track: { backgroundColor: colors.container },
  trackArc: { stroke: colors.container },
  // Wider than the wave reaches, for the line that draws flat beyond it.
  wide: { inlineSize: '2100px' },
})

function classesOf(props: { className?: string | undefined }) {
  const classes = (props.className ?? '').split(' ').filter(Boolean)
  // An empty list would make every `every` below vacuously true, so it is a
  // broken assertion rather than a passing one.
  if (classes.length === 0) {
    throw new Error('expected the probe style to generate at least one class')
  }
  return classes
}

const CLASSES = {
  active: classesOf(stylex.props(probeStyles.active)),
  activeArc: classesOf(stylex.props(probeStyles.activeArc)),
  track: classesOf(stylex.props(probeStyles.track)),
  trackArc: classesOf(stylex.props(probeStyles.trackArc)),
}

/** The two arcs of a circular indicator: the track, then the active one. */
// Running text at the size the page's body copy is set in.
const lineStyles = stylex.create({
  text: { fontSize: '16px', lineHeight: '24px' },
})

/** A stretch of the row, from its start to its end in pixels. */
type Span = [number, number]

function arcsOf(bar: HTMLElement) {
  const svg = bar.querySelector('svg')
  const [track, active] = [...(svg?.children ?? [])]
  if (
    !(svg instanceof SVGElement) ||
    !(track instanceof SVGElement) ||
    !(active instanceof SVGElement)
  ) {
    throw new Error('expected the indicator to draw two arcs')
  }
  return { active, svg, track }
}

/** The middle of a round cap's dot, in the page's pixels. */
function dotMiddleOf(cap: Element) {
  const dot = cap.querySelector('svg')
  if (dot === null) {
    throw new Error('expected the cap to draw its dot')
  }
  const { bottom, left, right, top } = dot.getBoundingClientRect()
  return { x: (left + right) / 2, y: (top + bottom) / 2 }
}

/** The layer the buffer's dots are drawn on, inside the room they fill. */
function dotsLayerOf(dots: HTMLElement) {
  const layer = dots.firstElementChild
  if (!(layer instanceof HTMLElement)) {
    throw new Error('expected the dots to be drawn on a layer')
  }
  return layer
}

/**
 * What is drawn of an indeterminate line's track, as spans across the row:
 * every part of it that paints a fill and is not faded out, cut to each box
 * between it and the row that clips what it holds.
 */
function drawnTrackOf(track: Element, row: Element) {
  const box = row.getBoundingClientRect()
  const spans: Span[] = []
  for (const part of [track, ...track.querySelectorAll('*')]) {
    if (
      getComputedStyle(part).backgroundColor === 'rgba(0, 0, 0, 0)' ||
      isFadedOut(part, row)
    ) {
      continue
    }
    let [start, end] = spanOf(part, box)
    for (
      let clip: Element | null = part.parentElement;
      clip !== null && row.contains(clip);
      clip = clip.parentElement
    ) {
      if (getComputedStyle(clip).overflowX !== 'visible') {
        const [clipStart, clipEnd] = spanOf(clip, box)
        start = Math.max(start, clipStart)
        end = Math.min(end, clipEnd)
      }
    }
    if (end > start) {
      spans.push([start, end])
    }
  }
  return spans
}

/**
 * What one window onto the indeterminate wave shows across the row: the
 * stretch both of its clips let through, from the one that starts it to the
 * one inside it that ends it.
 */
function drawnWindowOf(window: Element, box: DOMRect): Span[] {
  const [start] = spanOf(window, box)
  const [, end] = spanOf(
    window.firstElementChild?.firstElementChild ?? null,
    box,
  )
  return start < end ? [[start, end]] : []
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

/** Whether an element, or anything between it and `row`, is faded out. */
function isFadedOut(element: Element, row: Element) {
  for (
    let part: Element | null = element;
    part !== null && row.contains(part);
    part = part.parentElement
  ) {
    if (getComputedStyle(part).opacity === '0') {
      return true
    }
  }
  return false
}

function lengthOf(spans: Span[]) {
  return spans.reduce((total, [start, end]) => total + end - start, 0)
}

/**
 * The three parts of Material Design's line, which the expressive forms
 * draw, in the order the page draws them. A wavy line holds it as the first
 * of its row's two children, under the wave.
 */
function linearPartsOf(bar: HTMLElement) {
  const outer = bar.lastElementChild
  const row =
    outer?.querySelector(':scope > svg') === null
      ? outer
      : outer?.firstElementChild
  if (!(row instanceof HTMLElement)) {
    throw new Error('expected the indicator to draw a row')
  }
  const [active, track, stop] = [...row.children]
  if (
    !(active instanceof HTMLElement) ||
    !(track instanceof HTMLElement) ||
    !(stop instanceof HTMLElement)
  ) {
    throw new Error('expected the active indicator, the track and the stop')
  }
  return { active, row, stop, track }
}

/** Spans in order, with the ones that touch or overlap joined into one. */
function merged(spans: Span[]) {
  const joined: Span[] = []
  // `toSorted` is ES2023 and the library compiles to ES2022, so the spread
  // makes the copy instead.
  // oxlint-disable-next-line unicorn/no-array-sort -- the spread is the copy
  for (const [start, end] of [...spans].sort((a, b) => a[0] - b[0])) {
    const last = joined.at(-1)
    if (last !== undefined && start <= last[1]) {
      last[1] = Math.max(last[1], end)
    } else {
      joined.push([start, end])
    }
  }
  return joined
}

/**
 * How much of the row two sets of spans disagree on: what either covers and
 * the other does not, in pixels.
 */
function mismatchOf(first: Span[], second: Span[]) {
  const a = merged(first)
  const b = merged(second)
  let shared = 0
  for (const [aStart, aEnd] of a) {
    for (const [bStart, bEnd] of b) {
      shared += Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart))
    }
  }
  return lengthOf(a) + lengthOf(b) - 2 * shared
}

/** The two numbers a dash pattern holds: the dash, then the gap. */
function patternOf(value: string) {
  return value
    .split(/[\s,]+/u)
    .filter(Boolean)
    .map((number) => Number.parseFloat(number))
}

/** Where an element is drawn across the row, transforms and all. */
function spanOf(element: Element | null, box: DOMRect): Span {
  if (element === null) {
    throw new Error('expected an element to measure')
  }
  const { left, right } = element.getBoundingClientRect()
  return [left - box.left, right - box.left]
}

/** The part of `spans` inside a row `width` wide, which is what it shows. */
function visibleIn(spans: Span[], width: number) {
  return spans
    .map(([start, end]): Span => [Math.max(start, 0), Math.min(end, width)])
    .filter(([start, end]) => end > start)
}

/** What is left of `spans` once every one of `holes` is taken out of it. */
function without(spans: Span[], holes: Span[]) {
  let left = spans
  for (const [holeStart, holeEnd] of holes) {
    left = left.flatMap(([start, end]): Span[] =>
      [
        [start, Math.min(end, holeStart)] as Span,
        [Math.max(start, holeEnd), end] as Span,
      ].filter(([from, to]) => to > from),
    )
  }
  return left
}

const REDUCED_MOTION = 'prefers-reduced-motion: reduce'

// Material's arc, and the curve the arc's growth and travel share.
const ARC_MS = 1333
const EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'

type RingHalf = {
  capTurn: HTMLElement
  circle: SVGCircleElement
  dot: SVGCircleElement
  held: HTMLElement
  rotors: HTMLDivElement[]
  wave: SVGPathElement | undefined
  window: HTMLElement
}

/** How far a transform turns, in degrees, from -180 to 180. */
function angleOf(transform: string) {
  const matrix = new DOMMatrix(transform === 'none' ? '' : transform)
  return (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI
}

/**
 * How much of the circle the indeterminate arc covers, out of 100, when the
 * left window's edge is turned this far: it runs from there to the top, and
 * as far again past it.
 */
function arcLength(edge: number) {
  const from = ((edge % 360) + 360) % 360
  return ((2 * (270 - from)) / 360) * 100
}

/** The wavy indeterminate line's row of bars, under its wave. */
function barsRowOf(name: string, view: ReturnType<typeof render>) {
  const row = view.getByRole('progressbar', { name }).lastElementChild
    ?.firstElementChild
  if (!(row instanceof HTMLElement)) {
    throw new Error('expected the wavy line to draw its row of bars')
  }
  return row
}

/** One half of the indeterminate ring: its window and cap, and their parts. */
function halfOf(half: Element | null): RingHalf {
  const window = half?.children.item(0)
  const capTurn = half?.children.item(1)
  const held = window?.firstElementChild
  const circle = held?.querySelector('circle')
  const dot = capTurn?.querySelector('svg circle')
  if (
    !(window instanceof HTMLElement) ||
    !(held instanceof HTMLElement) ||
    !(capTurn instanceof HTMLElement) ||
    !(circle instanceof SVGCircleElement) ||
    !(dot instanceof SVGCircleElement)
  ) {
    throw new Error('expected a window, the circle it holds and a cap')
  }
  // The cap's layers, outermost first, are its place on the circle, then on
  // the wavy ring a turn, an arm, a turn and an arm: the turns are the odd
  // ones.
  const rotors = [...capTurn.querySelectorAll('div')].filter(
    (_, index) => index % 2 === 1,
  )
  const wave = held.querySelector('path') ?? undefined
  return { capTurn, circle, dot, held, rotors, wave, window }
}

/**
 * The indeterminate wavy line's parts: the flat row, the wave over it with
 * its two windows and four caps — the primary bar's start and end, then the
 * secondary's — and the still bar reduced motion draws instead.
 */
function indeterminateWaveOf(bar: HTMLElement) {
  const [flat, wave, still] = [...(bar.lastElementChild?.children ?? [])]
  if (
    !(flat instanceof HTMLElement) ||
    !(wave instanceof HTMLElement) ||
    !(still instanceof HTMLElement)
  ) {
    throw new Error('expected the flat row, the wave and the still bar')
  }
  if (wave.children.length !== 6) {
    throw new Error('expected two windows and four caps over the wave')
  }
  const [primary, secondary, ...caps] = [...wave.children]
  return { caps, flat, still, wave, windows: [primary, secondary] }
}

/** The track and the one bar it holds. */
function kansoLineOf(bar: HTMLElement) {
  const track = bar.lastElementChild
  if (!(track instanceof HTMLElement) || track.children.length !== 1) {
    throw new Error('expected the track to hold the bar alone')
  }
  const fill = track.firstElementChild
  if (!(fill instanceof HTMLElement)) {
    throw new Error('expected the bar')
  }
  return { fill, track }
}

function keyframesOf(element: Element) {
  return element
    .getAnimations()
    .flatMap((animation) =>
      animation.effect instanceof KeyframeEffect
        ? animation.effect.getKeyframes()
        : [],
    )
}

/**
 * How far a cap's dot stands off the wave, in pixels: the wave is read where
 * the dot's middle is across the row, from the path itself.
 */
function offWave(cap: Element, window: Element) {
  const path = window.querySelector('path')
  const svg = path?.ownerSVGElement
  if (path === null || svg === null || svg === undefined) {
    throw new Error('expected the window to show the wave')
  }
  const origin = svg.getBoundingClientRect()
  const dot = dotMiddleOf(cap)
  const across = dot.x - origin.left
  // The path runs left to right, so its length finds a place across it by
  // halving. 24 halvings of a path a few thousand long land within a
  // thousandth of a pixel, and each costs a walk along the path, which is
  // what keeps this test inside its time on a loaded runner.
  let low = 0
  let high = path.getTotalLength()
  for (let step = 0; step < 24; step++) {
    const middle = (low + high) / 2
    if (path.getPointAtLength(middle).x < across) {
      low = middle
    } else {
      high = middle
    }
  }
  return Math.abs(path.getPointAtLength(low).y + origin.top - dot.y)
}

function radians(degrees: number) {
  return (degrees * Math.PI) / 180
}

/** How far a keyframe's `rotate()` turns, whole turns and all. */
function ratioOf(transform: string) {
  return Number.parseFloat(
    /rotate\((?<turn>-?[\d.]+)deg\)/u.exec(transform)?.groups?.turn ?? 'NaN',
  )
}

/** The indeterminate ring's parts, outermost first, and each half's. */
function ringOf(bar: HTMLElement) {
  const box = bar.lastElementChild
  const track = box?.firstElementChild?.firstElementChild
  const turning = box?.lastElementChild
  const travel = turning?.firstElementChild
  if (
    !(box instanceof HTMLElement) ||
    !(track instanceof SVGCircleElement) ||
    !(turning instanceof HTMLElement) ||
    !(travel instanceof HTMLElement)
  ) {
    throw new Error('expected the ring, its track and its turns')
  }
  const halves: [RingHalf, RingHalf] = [
    halfOf(travel.children.item(0)),
    halfOf(travel.children.item(1)?.firstElementChild ?? null),
  ]
  return { box, halves, track, travel, turning }
}

/**
 * What `read` finds at 41 moments across `duration`, every animation in the
 * indicator held at each in turn, the middle one at half of it.
 */
function sampled<T>(indicator: Element, duration: number, read: () => T) {
  const animations = indicator.getAnimations({ subtree: true })
  const readings: T[] = []
  for (let step = 0; step <= 40; step++) {
    for (const animation of animations) {
      animation.pause()
      animation.currentTime = (duration * step) / 40
    }
    readings.push(read())
  }
  return readings
}

function setup(props: Partial<Parameters<typeof ProgressIndicator>[0]> = {}) {
  const view = render(<ProgressIndicator label="Label" value={40} {...props} />)
  return { ...view, bar: view.getByRole('progressbar', { name: 'Label' }) }
}

/** The wavy line's row: the flat line, then the wave drawn over it. */
function wavyLineOf(bar: HTMLElement) {
  const row = bar.lastElementChild
  const [line, svg] = [...(row?.children ?? [])]
  if (
    !(row instanceof HTMLElement) ||
    !(line instanceof HTMLElement) ||
    !(svg instanceof SVGSVGElement) ||
    !(svg.firstElementChild instanceof SVGPathElement)
  ) {
    throw new Error('expected the flat line and the wave over it')
  }
  const [active] = [...line.children]
  if (!(active instanceof HTMLElement)) {
    throw new Error('expected the flat line to draw its active indicator')
  }
  return { active, line, path: svg.firstElementChild, row, svg }
}

/** An angle brought into -180 to 180. */
function wrapped(degrees: number) {
  return ((((degrees + 180) % 360) + 360) % 360) - 180
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('progress indicator', () => {
  describe('semantics', () => {
    // getByRole with a name resolves through the accessible name, so finding
    // the bar this way is the label association itself.
    it('renders a progress bar named by its label', () => {
      const { bar } = setup()
      expect(bar.getAttribute('aria-valuenow')).toBe('40')
      expect(bar.getAttribute('aria-valuemin')).toBe('0')
      expect(bar.getAttribute('aria-valuemax')).toBe('100')
    })

    it('takes a name from aria-label instead', () => {
      const view = render(<ProgressIndicator aria-label="Loading" value={40} />)
      expect(view.getByRole('progressbar', { name: 'Loading' })).not.toBeNull()
    })

    // An indeterminate bar has no value at all, which is what a screen
    // reader reads as work of unknown length.
    it('carries no value while indeterminate', () => {
      const view = render(<ProgressIndicator isIndeterminate label="Label" />)
      const bar = view.getByRole('progressbar', { name: 'Label' })
      expect(bar.getAttribute('aria-valuenow')).toBeNull()
    })

    it('shows the value beside the label when asked', () => {
      const view = setup({ showValue: true })
      expect(view.getByText('40%')).not.toBeNull()
    })

    it('shows no value while indeterminate, even when asked', () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" showValue />,
      )
      expect(view.queryByText('0%')).toBeNull()
    })

    // The value reads in the page's locale, which is the runner's en-US.
    it('reads the value in the format it is given', () => {
      const view = setup({
        formatOptions: { style: 'decimal' },
        showValue: true,
      })
      expect(view.getByText('40')).not.toBeNull()
    })
  })

  // `primary` is Material Design's name for what is now `accent`, so it
  // draws the accent and says so once in development, which the suites run
  // as: `process.env.NODE_ENV` is `test` here, not `production`.
  describe('the deprecated primary tone', () => {
    it('draws tone primary as the accent and warns once', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const view = render(
        <>
          <ProgressIndicator label="First" tone="primary" value={40} />
          <ProgressIndicator label="Second" tone="primary" value={40} />
        </>,
      )
      const { fill } = kansoLineOf(
        view.getByRole('progressbar', { name: 'First' }),
      )

      expect(hasClasses(fill, CLASSES.active)).toBe(true)
      expect(warn).toHaveBeenCalledOnce()
      expect(warn.mock.calls.flat().join(' ')).toContain(
        'ProgressIndicator\'s tone="primary" is deprecated',
      )
    })

    it('warns about nothing for the accent', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      setup({ tone: 'accent' })
      expect(warn).not.toHaveBeenCalled()
    })
  })

  // Kanso's bar (`k-progress`): a 4px track in `container` with 2px
  // corners, and the bar in `accent` from its start for the value's share,
  // with no stop at the end and no gap after the bar.
  describe("Kanso's line", () => {
    it("draws Kanso's track and bar", () => {
      const { bar } = setup({ value: 25 })
      const { fill, track } = kansoLineOf(bar)
      const trackStyle = getComputedStyle(track)
      const box = track.getBoundingClientRect()

      expect(box.height).toBe(4)
      expect(trackStyle.borderTopLeftRadius).toBe('2px')
      expect(trackStyle.overflow).toBe('hidden')
      expect(hasClasses(track, CLASSES.track)).toBe(true)
      expect(hasClasses(fill, CLASSES.active)).toBe(true)
      expect(getComputedStyle(fill).borderTopLeftRadius).toBe('2px')
      expect(fill.getBoundingClientRect().left).toBeCloseTo(box.left, 1)
      expect(fill.getBoundingClientRect().width).toBeCloseTo(box.width / 4, 0)
    })

    it('starts the bar at the inline start, right to left', () => {
      const view = render(
        <div dir="rtl">
          <ProgressIndicator label="Label" value={25} />
        </div>,
      )
      const { fill, track } = kansoLineOf(
        view.getByRole('progressbar', { name: 'Label' }),
      )

      expect(fill.getBoundingClientRect().right).toBeCloseTo(
        track.getBoundingClientRect().right,
        1,
      )
    })

    it('fills the whole track at the maximum', () => {
      const { bar } = setup({ value: 100 })
      const { fill, track } = kansoLineOf(bar)

      expect(fill.getBoundingClientRect().width).toBeCloseTo(
        track.getBoundingClientRect().width,
        0,
      )
    })

    // A wavy or buffered line is Material Design's, and the plain one is
    // what every other line draws, a buffer on an indeterminate one
    // included, since the buffer is drawn only beside a value.
    it.each([
      ['a plain line', {}],
      [
        'an indeterminate line given a buffer',
        { buffer: 70, isIndeterminate: true },
      ],
    ])('draws %s as Kanso does', (_what, props) => {
      const { bar } = setup(props)
      expect(() => kansoLineOf(bar)).not.toThrow()
      expect(bar.querySelector('svg')).toBeNull()
    })

    // Kanso's `k-slide`: a bar 40% of the track, sliding across it every
    // 1.4s on the standard easing.
    it('slides a 40% bar across the track while indeterminate', () => {
      const view = render(<ProgressIndicator isIndeterminate label="Label" />)
      const { fill, track } = kansoLineOf(
        view.getByRole('progressbar', { name: 'Label' }),
      )
      const style = getComputedStyle(fill)

      expect(style.animationName).not.toBe('none')
      expect(style.animationDuration).toBe('1.4s')
      expect(style.animationIterationCount).toBe('infinite')
      expect(style.animationTimingFunction).toBe('cubic-bezier(0.2, 0, 0, 1)')
      expect(fill.getBoundingClientRect().width).toBeCloseTo(
        track.getBoundingClientRect().width * 0.4,
        0,
      )
    })

    // The slide's keyframes are physical, so the track is mirrored under a
    // right-to-left writing mode and the bar crosses in the reading
    // direction.
    it('slides in the writing direction', () => {
      const view = render(
        <>
          <ProgressIndicator isIndeterminate label="Left to right" />
          <div dir="rtl">
            <ProgressIndicator isIndeterminate label="Right to left" />
          </div>
        </>,
      )
      const trackOf = (name: string) =>
        kansoLineOf(view.getByRole('progressbar', { name })).track

      expect(getComputedStyle(trackOf('Left to right')).transform).toBe('none')
      expect(getComputedStyle(trackOf('Right to left')).transform).toBe(
        'matrix(-1, 0, 0, 1, 0, 0)',
      )
    })

    // Under reduced motion the bar stands still as the whole track, at 66%
    // rather than Kanso's 40% so it clears 3:1 against the page.
    it('stands still as the whole track under reduced motion', () => {
      const view = render(<ProgressIndicator isIndeterminate label="Label" />)
      const { fill } = kansoLineOf(
        view.getByRole('progressbar', { name: 'Label' }),
      )
      const held = declarationsHeld(fill, REDUCED_MOTION)

      expect(held.get('animation-name')).toBe('none')
      expect(held.get('width')).toBe('100%')
      expect(held.get('opacity')).toBe('0.66')
      // And at rest it is neither, so the rule is what changes it.
      expect(getComputedStyle(fill).opacity).toBe('1')
    })

    // The bar moves to a new value over the motion scale's medium step, and
    // at once under reduced motion.
    it('moves to a new value, at once under reduced motion', () => {
      const { bar } = setup()
      const { fill } = kansoLineOf(bar)

      expect(getComputedStyle(fill).transitionProperty).toBe('inline-size')
      expect(getComputedStyle(fill).transitionDuration).toBe('0.25s')
      expect(reducedMotionOf(fill, 'transition-duration').reduced).toBe('0s')
    })

    // Under forced colours the bar is `Highlight` and the track keeps a
    // `CanvasText` edge, drawn inside it.
    it('keeps the bar and the track under forced colours', () => {
      const { bar } = setup()
      const { fill, track } = kansoLineOf(bar)
      const forced = 'forced-colors: active'

      expect(
        declarationsHeld(fill, forced).get('background-color')?.toLowerCase(),
      ).toBe('highlight')
      const edge = declarationsHeld(track, forced)
      expect(edge.get('outline-color')?.toLowerCase()).toBe('canvastext')
      expect(edge.get('outline-style')).toBe('solid')
      expect(edge.get('outline-offset')).toBe('-1px')
    })
  })

  // Material Design's line, which the wave and the buffer draw: the page's
  // anatomy and measurements, in Kanso's colours. Read off the wavy line,
  // whose flat drawing is this line under the wave.
  describe('the expressive line', () => {
    // The page's anatomy: the active indicator, the track, and the stop
    // indicator at the end, in accent, container and accent.
    it("draws the three parts in Kanso's roles", () => {
      const { bar } = setup({ shape: 'wavy' })
      const { active, stop, track } = linearPartsOf(bar)

      expect(hasClasses(active, CLASSES.active)).toBe(true)
      expect(hasClasses(track, CLASSES.track)).toBe(true)
      expect(hasClasses(stop, CLASSES.active)).toBe(true)
    })

    // The page's measurements: 4dp thick, with 4dp between the parts and a
    // 4dp stop indicator.
    it("is 4 thick with the page's 4 between its parts", () => {
      const { bar } = setup({ shape: 'wavy' })
      const { active, row, stop, track } = linearPartsOf(bar)
      const [activeBox, trackBox, stopBox] = [active, track, stop].map((part) =>
        part.getBoundingClientRect(),
      )

      expect(row.getBoundingClientRect().height).toBe(4)
      expect(trackBox.left - activeBox.right).toBeCloseTo(4, 1)
      expect(stopBox.left - trackBox.right).toBeCloseTo(4, 1)
      expect(stopBox.width).toBe(4)
      expect(stopBox.height).toBe(4)
    })

    // The share is of the row less the stop indicator and the gap before
    // it, which the line draws at every value.
    it("gives the active indicator the value's share of the row", () => {
      const { bar } = setup({ shape: 'wavy', value: 25 })
      const { active, row } = linearPartsOf(bar)
      const room = row.getBoundingClientRect().width - 4 - 4

      expect(active.getBoundingClientRect().width).toBeCloseTo(room * 0.25, 0)
    })

    it.each([99, 100])(
      'keeps the stop at the end of the row at %i',
      (value) => {
        const { bar } = setup({ shape: 'wavy', value })
        const { row, stop } = linearPartsOf(bar)

        expect(stop.getBoundingClientRect().right).toBeCloseTo(
          row.getBoundingClientRect().right,
          0,
        )
      },
    )

    it('leaves the track what the value has not taken', () => {
      const full = setup({ shape: 'wavy', value: 100 })
      expect(
        linearPartsOf(full.bar).track.getBoundingClientRect().width,
      ).toBeCloseTo(0, 0)
      full.unmount()

      const empty = setup({ shape: 'wavy', value: 0 })
      const { active, row, track } = linearPartsOf(empty.bar)
      expect(active.getBoundingClientRect().width).toBe(0)
      // The row's width, less the stop indicator and the gap before it.
      expect(track.getBoundingClientRect().width).toBeCloseTo(
        row.getBoundingClientRect().width - 4 - 4,
        0,
      )
    })

    // No gap is kept beside a part with no width. An empty line is the
    // whole track from the row's start, and a full one is the active
    // indicator alone, the page's 4dp short of the stop.
    it('starts the track at the start of the row at 0', () => {
      const { bar } = setup({ shape: 'wavy', value: 0 })
      const { row, track } = linearPartsOf(bar)

      expect(track.getBoundingClientRect().left).toBeCloseTo(
        row.getBoundingClientRect().left,
        1,
      )
    })

    it('ends a full active indicator 4 before the stop', () => {
      const { bar } = setup({ shape: 'wavy', value: 100 })
      const { active, stop } = linearPartsOf(bar)

      expect(
        stop.getBoundingClientRect().left -
          active.getBoundingClientRect().right,
      ).toBeCloseTo(4, 1)
    })

    // Between the two, the gap grows from nothing over the first 4dp of the
    // range and closes again over the last, never wider than the part
    // either side of it.
    it.each([
      [0.5, 2],
      [50, 4],
      [99.5, 2],
    ])('keeps a gap at %f on a row 408 wide of %f', (value, gap) => {
      const view = render(
        <div {...stylex.props(probeStyles.measured)}>
          <ProgressIndicator label="Label" shape="wavy" value={value} />
        </div>,
      )
      const { active, track } = linearPartsOf(
        view.getByRole('progressbar', { name: 'Label' }),
      )

      expect(
        track.getBoundingClientRect().left -
          active.getBoundingClientRect().right,
      ).toBeCloseTo(gap, 1)
    })
  })

  describe('circular', () => {
    it("draws a 40 ring with two arcs in the page's roles", () => {
      const { bar } = setup({ variant: 'circular' })
      const { active, svg, track } = arcsOf(bar)

      expect(svg.getBoundingClientRect().width).toBe(40)
      expect(svg.getBoundingClientRect().height).toBe(40)
      expect(active.getAttribute('stroke-width')).toBe('4')
      expect(hasClasses(active, CLASSES.activeArc)).toBe(true)
      expect(hasClasses(track, CLASSES.trackArc)).toBe(true)
    })

    // A length rather than a step of the size scale, since a ring sized to
    // the type around it is what the prop is for.
    it('draws the ring at the diameter it is given', () => {
      const { bar } = setup({ diameter: '24px', variant: 'circular' })
      const { svg } = arcsOf(bar)

      expect(svg.getBoundingClientRect().width).toBe(24)
      expect(svg.getBoundingClientRect().height).toBe(24)
    })

    // The root is the ring's size rather than the room it is given, and
    // sits in a line like a word, with nothing around it laying it out.
    it('is as wide as its ring in a plain block', () => {
      const view = render(
        <div>
          <ProgressIndicator
            aria-label="Label"
            diameter="24px"
            value={40}
            variant="circular"
          />
        </div>,
      )

      expect(view.getByRole('progressbar').getBoundingClientRect().width).toBe(
        24,
      )
    })

    it('sits beside a second ring in a plain block', () => {
      const view = render(
        <div>
          <ProgressIndicator
            aria-label="First item"
            diameter="24px"
            value={40}
            variant="circular"
          />
          <ProgressIndicator
            aria-label="Second item"
            diameter="24px"
            isIndeterminate
            variant="circular"
          />
        </div>,
      )
      const [first, second] = view
        .getAllByRole('progressbar')
        .map((bar) => bar.getBoundingClientRect())

      expect(second.top).toBe(first.top)
      expect(second.left).toBeGreaterThanOrEqual(first.right)
    })

    // Its middle on the text's, as an inline icon's is, rather than its
    // bottom on the baseline, which lifts it above the words beside it.
    it('centres a ring on the line of text it sits in', () => {
      const view = render(
        <div {...stylex.props(lineStyles.text)}>
          <span>First item</span>{' '}
          <ProgressIndicator
            aria-label="Label"
            diameter="2em"
            value={40}
            variant="circular"
          />
        </div>,
      )
      const text = view.getByText('First item').getBoundingClientRect()
      const ring = view.getByRole('progressbar').getBoundingClientRect()

      expect(ring.left).toBeGreaterThan(text.right)
      expect(
        Math.abs((ring.top + ring.bottom) / 2 - (text.top + text.bottom) / 2),
      ).toBeLessThanOrEqual(3)
    })

    // The label row spans the indicator, so the value ends it, as it ends
    // a line's, even where the ring is wider than the label and the value.
    it('ends the label row with the value above a wider ring', () => {
      const { bar } = setup({
        diameter: '120px',
        showValue: true,
        variant: 'circular',
      })
      const value = bar.querySelector('span:last-child')

      expect(bar.getBoundingClientRect().width).toBe(120)
      expect(value?.textContent).toBe('40%')
      expect(value?.getBoundingClientRect().right).toBe(
        bar.getBoundingClientRect().right,
      )
    })

    it('takes the diameter as a CSS length', () => {
      expectTypeOf<ProgressIndicatorProps['diameter']>().toEqualTypeOf<
        string | undefined
      >()
      expectTypeOf<ProgressIndicatorProps>().not.toHaveProperty('size')
    })

    // The arcs are cut from one circle: the active one runs from the top for
    // the value's share, and the track picks up past it. Both end in round
    // caps, half the 4 stroke past each dash, so the dashes stand 8 apart to
    // leave the page's 4 between what is drawn — at either end of the
    // active arc.
    it.each([
      [25, 'flat'],
      [50, 'flat'],
      [25, 'wavy'],
      [50, 'wavy'],
    ] as const)(
      "cuts the arcs at %i, with the page's gap between their caps, %s",
      (value, shape) => {
        const { bar } = setup({ shape, value, variant: 'circular' })
        const { active, svg, track } = arcsOf(bar)
        // The wavy ring's circle is pulled in for the wave's crests.
        const circumference = 2 * Math.PI * (shape === 'wavy' ? 16.7 : 18)
        const share = (circumference * value) / 100
        const [trackDash] = patternOf(
          track.getAttribute('stroke-dasharray') ?? '',
        )
        const trackOffset = Number.parseFloat(
          track.getAttribute('stroke-dashoffset') ?? '',
        )

        expect(
          Number.parseFloat(active.getAttribute('stroke-dasharray') ?? ''),
        ).toBeCloseTo(share, 1)
        expect(active.getAttribute('stroke-linecap')).toBe('round')
        expect(track.getAttribute('stroke-linecap')).toBe('round')
        // From the active dash's end to the track's start.
        expect(-trackOffset - share).toBeCloseTo(8, 1)
        // From the track's end back round to the active dash's start.
        expect(circumference + trackOffset - trackDash).toBeCloseTo(8, 1)
        // The wave is cut and capped as the flat arc it is drawn over.
        for (const wave of svg.querySelectorAll('path')) {
          expect(wave.getAttribute('stroke-dasharray')).toBe(
            active.getAttribute('stroke-dasharray'),
          )
          expect(wave.getAttribute('stroke-linecap')).toBe('round')
        }
        expect(svg.querySelectorAll('path')).toHaveLength(
          shape === 'wavy' ? 1 : 0,
        )
      },
    )

    // Empty, the ring is the whole track. A dash of no length still draws
    // its round caps, as a dot, so the active arc takes flat ones and draws
    // nothing, and the track closes the circle rather than stopping either
    // side of where the dot was.
    it('draws an empty ring as the whole track', () => {
      const { bar } = setup({ value: 0, variant: 'circular' })
      const { active, track } = arcsOf(bar)
      const circumference = 2 * Math.PI * 18

      expect(active.getAttribute('stroke-linecap')).toBe('butt')
      expect(
        patternOf(track.getAttribute('stroke-dasharray') ?? '')[0],
      ).toBeCloseTo(circumference, 1)
      expect(
        Number.parseFloat(track.getAttribute('stroke-dashoffset') ?? ''),
      ).toBeCloseTo(0, 1)
    })

    // Full, the track has nothing left to draw, and takes flat caps so it
    // does not leave a dot in the track's colour at the top of the ring.
    it('draws a full ring as the active arc alone', () => {
      const { bar } = setup({ value: 100, variant: 'circular' })
      const { active, track } = arcsOf(bar)

      expect(active.getAttribute('stroke-linecap')).toBe('round')
      expect(
        patternOf(track.getAttribute('stroke-dasharray') ?? '')[0],
      ).toBeCloseTo(0, 1)
      expect(track.getAttribute('stroke-linecap')).toBe('butt')
    })
  })

  // The indeterminate ring is built from parts that only turn, so the
  // compositor runs all of it and a busy main thread cannot stop it.
  describe('the indeterminate ring', () => {
    // The compositor runs a transform or an opacity without the main thread,
    // so an indicator built from them keeps moving through a long task. A
    // dash pattern or a dash offset is not on that list, and an arc animated
    // by either stood still while a script ran. Every animation each
    // indeterminate form starts is read here, keyframe by keyframe, so a
    // property the compositor cannot take fails whichever part it lands on.
    it.each([
      ['the flat ring', { variant: 'circular' }],
      ['the wavy ring', { shape: 'wavy', variant: 'circular' }],
      ['the flat line', {}],
      ['the wavy line', { shape: 'wavy' }],
    ] as const)('animates %s by transforms alone', (_, props) => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" {...props} />,
      )
      const animations = view
        .getByRole('progressbar', { name: 'Label' })
        .getAnimations({ subtree: true })
      // No animation at all would pass the loop below without reading it.
      expect(animations).not.toHaveLength(0)
      // Chromium composites no `rotate` or `translate` written on its own
      // when it lands on an SVG element, so every part that moves is HTML.
      for (const animation of animations) {
        if (!(animation.effect instanceof KeyframeEffect)) continue
        expect(animation.effect.target).not.toBeInstanceOf(SVGElement)
      }

      const timing = new Set([
        'composite',
        'computedOffset',
        'easing',
        'offset',
      ])
      const animated = new Set(
        animations.flatMap((animation) => {
          if (!(animation.effect instanceof KeyframeEffect)) return []
          return animation.effect
            .getKeyframes()
            .flatMap((keyframe) =>
              Object.keys(keyframe).filter((key) => !timing.has(key)),
            )
        }),
      )
      // `translate`, `rotate` and `scale` are transforms written on their
      // own, which the compositor takes as it takes `transform`.
      const transforms = new Set(['rotate', 'scale', 'transform', 'translate'])
      expect(animated.size).toBeGreaterThan(0)
      expect([...animated].filter((p) => !transforms.has(p))).toEqual([])
    })

    it.each(['flat', 'wavy'] as const)(
      'draws one arc over a whole ring of track, %s',
      (shape) => {
        const view = render(
          <ProgressIndicator
            isIndeterminate
            label="Label"
            shape={shape}
            variant="circular"
          />,
        )
        const ring = ringOf(view.getByRole('progressbar', { name: 'Label' }))

        expect(ring.box.getBoundingClientRect().width).toBe(40)
        expect(hasClasses(ring.track, CLASSES.trackArc)).toBe(true)
        expect(ring.track.getAttribute('stroke-dasharray')).toBeNull()
        for (const half of ring.halves) {
          // The circle the window shows is drawn whole, in the accent.
          expect(hasClasses(half.circle, CLASSES.activeArc)).toBe(true)
          expect(half.circle.getAttribute('stroke-dasharray')).toBeNull()
          expect(hasClasses(half.dot, CLASSES.activeArc)).toBe(true)
        }
        // Material's own timings: the rotation, scaled from the arc by
        // 360/306; the travel, four arcs to a cycle; and the arc.
        expect(getComputedStyle(ring.turning).animationDuration).toBe('1.568s')
        expect(getComputedStyle(ring.travel).animationDuration).toBe('5.332s')
        for (const half of ring.halves) {
          expect(getComputedStyle(half.window).animationDuration).toBe('1.333s')
          // Only the wave needs holding still: the flat ring's circle looks
          // the same at every turn, so nothing turns it back.
          expect(getComputedStyle(half.held).animationName === 'none').toBe(
            shape === 'flat',
          )
          expect(getComputedStyle(half.held).animationDuration).toBe(
            shape === 'wavy' ? '1.333s' : '0s',
          )
          expect(getComputedStyle(half.capTurn).animationDuration).toBe(
            '1.333s',
          )
        }
      },
    )

    it('keeps the ring at the diameter it is given', () => {
      const view = render(
        <ProgressIndicator
          diameter="24px"
          isIndeterminate
          label="Label"
          variant="circular"
        />,
      )
      const ring = ringOf(view.getByRole('progressbar', { name: 'Label' }))

      expect(ring.box.getBoundingClientRect().width).toBe(24)
      for (const half of ring.halves) {
        expect(half.window.getBoundingClientRect().width).toBeLessThanOrEqual(
          24 * Math.SQRT2,
        )
      }
    })

    // Material steps the arc round the circle in eight increments of 135
    // degrees rather than at a constant rate, each eased with the curve the
    // growth uses, so it settles at each place and springs to the next. Three
    // turns to the cycle is what lets the loop start again where it ended.
    it('steps the arc round the circle and ends where it started', () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" variant="circular" />,
      )
      const { travel } = ringOf(
        view.getByRole('progressbar', { name: 'Label' }),
      )
      const turns = keyframesOf(travel).map((keyframe) =>
        ratioOf(String(keyframe.transform)),
      )

      expect(getComputedStyle(travel).animationTimingFunction).toBe(EASING)
      expect(turns).toEqual([0, 135, 270, 405, 540, 675, 810, 945, 1080])
      expect((turns.at(-1) ?? 1) % 360).toBe(0)
    })

    // Material grows the arc to 270 degrees, 75 of the circle's 100. Its 10
    // degrees at the short end draws as a dot under the page's round caps,
    // so the arc stops at 8 of 100 instead. Read off the window's edge, held
    // at moments across one growth and shrink.
    it('grows the arc from 8 to 75 of the circle and back', () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" variant="circular" />,
      )
      const indicator = view.getByRole('progressbar', { name: 'Label' })
      const [left] = ringOf(indicator).halves
      const lengths = sampled(indicator, ARC_MS, () =>
        arcLength(angleOf(getComputedStyle(left.window).transform)),
      )

      expect(Math.min(...lengths)).toBeCloseTo(8, 1)
      expect(Math.max(...lengths)).toBeCloseTo(75, 1)
      expect(lengths.at(0)).toBeCloseTo(8, 1)
      expect(lengths[lengths.length >> 1]).toBeCloseTo(75, 1)
    })

    // The window turns and the circle inside it turns back as far, so the
    // circle, and the wave drawn on it, hold still while the edge moves.
    it('holds the circle still inside each window', () => {
      const view = render(
        <ProgressIndicator
          isIndeterminate
          label="Label"
          shape="wavy"
          variant="circular"
        />,
      )
      const indicator = view.getByRole('progressbar', { name: 'Label' })
      const { halves } = ringOf(indicator)
      const net = sampled(indicator, ARC_MS, () =>
        halves.map(
          (half) =>
            angleOf(getComputedStyle(half.window).transform) +
            angleOf(getComputedStyle(half.held).transform),
        ),
      ).flat()

      for (const angle of net) {
        expect(Math.abs(wrapped(angle))).toBeLessThan(0.01)
      }
    })

    // The window turns about the ring's middle, and on the wavy ring the
    // circle inside turns back about the same point, so the circle the arc
    // is cut from stays centred on the ring whatever either has turned to. A
    // pivot anywhere else swings the circle off the track while the angles
    // above still add up.
    it.each(['flat', 'wavy'] as const)(
      'keeps the %s circle centred on the ring as the window turns',
      (shape) => {
        const view = render(
          <ProgressIndicator
            isIndeterminate
            label="Label"
            shape={shape}
            variant="circular"
          />,
        )
        const indicator = view.getByRole('progressbar', { name: 'Label' })
        const ring = ringOf(indicator)
        const misses = sampled(indicator, ARC_MS, () => {
          const box = ring.box.getBoundingClientRect()
          return ring.halves.map((half) => {
            const circle = half.circle.getBoundingClientRect()
            return Math.hypot(
              circle.left + circle.width / 2 - (box.left + box.width / 2),
              circle.top + circle.height / 2 - (box.top + box.height / 2),
            )
          })
        }).flat()

        expect(Math.max(...misses)).toBeLessThan(0.05)
      },
    )

    // While the arc grows, the layer turns it as far as its leading end runs
    // ahead, so the trailing end barely moves, and the other way about while
    // it shrinks — Material's choreography, measured on the screen, with the
    // steady rotation on top of both taken out.
    it('holds one end nearly still while the other runs', () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" variant="circular" />,
      )
      const indicator = view.getByRole('progressbar', { name: 'Label' })
      const ring = ringOf(indicator)
      const [left] = ring.halves
      const ends = sampled(indicator, ARC_MS, () => {
        const layer = angleOf(getComputedStyle(ring.travel).transform)
        const edge = angleOf(getComputedStyle(left.window).transform)
        return { head: layer + 180 - edge, tail: layer + edge }
      })
      const middle = ends.length >> 1
      const travelled = (from: number, to: number, end: 'head' | 'tail') =>
        ends
          .slice(from, to)
          .reduce(
            (total, sample, index, all) =>
              index === 0
                ? 0
                : total + wrapped(sample[end] - (all[index - 1]?.[end] ?? 0)),
            0,
          )

      // Growing: the tail creeps the 14.4 degrees the 8 floor leaves
      // between the growth and the step, and the head runs 255.6.
      expect(travelled(0, middle + 1, 'tail')).toBeCloseTo(14.4, 0)
      expect(travelled(0, middle + 1, 'head')).toBeCloseTo(255.6, 0)
      // Shrinking: the other way about.
      expect(travelled(middle, ends.length, 'head')).toBeCloseTo(14.4, 0)
      expect(travelled(middle, ends.length, 'tail')).toBeCloseTo(255.6, 0)
    })

    // A window cuts the arc straight across, and the page's ends are round,
    // so a dot of the stroke's width rides each end: on the circle on the
    // flat ring, and on the wave, wherever its crests have got to, on the
    // wavy one.
    it.each(['flat', 'wavy'] as const)(
      'rides a round cap on each end of the %s arc',
      (shape) => {
        const view = render(
          <ProgressIndicator
            isIndeterminate
            label="Label"
            shape={shape}
            variant="circular"
          />,
        )
        const indicator = view.getByRole('progressbar', { name: 'Label' })
        const ring = ringOf(indicator)
        // A disc of the stroke's width: a circle of a quarter of it, stroked
        // half of it wide.
        for (const half of ring.halves) {
          expect(half.dot.getAttribute('r')).toBe('1')
          expect(half.dot.getAttribute('stroke-width')).toBe('2')
        }
        const misses = sampled(indicator, ARC_MS, () => {
          const box = ring.box.getBoundingClientRect()
          const middle = {
            x: box.left + box.width / 2,
            y: box.top + box.height / 2,
          }
          const layer =
            angleOf(getComputedStyle(ring.turning).transform) +
            angleOf(getComputedStyle(ring.travel).transform)
          const edge = angleOf(
            getComputedStyle(ring.halves[0].window).transform,
          )
          // The wave is drawn as a cosine about the top, so its distance from
          // the middle at the edge is the same at either end.
          const reach =
            shape === 'wavy' ? 16.7 + 1.3 * Math.cos(radians(8 * edge)) : 18
          return ring.halves.map((half, index) => {
            const angle = radians(layer + (index === 0 ? edge : 180 - edge))
            const dot = half.dot.getBoundingClientRect()
            const drawn = {
              x: dot.left + dot.width / 2,
              y: dot.top + dot.height / 2,
            }
            return Math.hypot(
              drawn.x - (middle.x + reach * Math.cos(angle)),
              drawn.y - (middle.y + reach * Math.sin(angle)),
            )
          })
        }).flat()

        expect(Math.max(...misses)).toBeLessThan(0.05)
      },
    )

    // The two halves mirror each other about the top, so the wave has to as
    // well, or its crests would break where the halves meet: it is drawn a
    // quarter of a wave on from the determinate ring's, a cosine about three
    // o'clock, which is what the caps are placed by too.
    it('draws the wave mirrored about the top', () => {
      const view = render(
        <ProgressIndicator
          isIndeterminate
          label="Label"
          shape="wavy"
          variant="circular"
        />,
      )
      const [left] = ringOf(
        view.getByRole('progressbar', { name: 'Label' }),
      ).halves
      const { wave } = left
      if (wave === undefined) {
        throw new Error('expected the wavy ring to draw its wave')
      }
      const total = wave.getTotalLength()

      for (let index = 0; index < 160; index++) {
        const point = wave.getPointAtLength((total * index) / 160)
        const angle = Math.atan2(point.y - 20, point.x - 20)
        expect(Math.hypot(point.x - 20, point.y - 20)).toBeCloseTo(
          16.7 + 1.3 * Math.cos(8 * angle),
          1,
        )
      }
      expect(getComputedStyle(wave).opacity).toBe('1')
      expect(declarationsHeld(wave, REDUCED_MOTION).get('display')).toBe('none')
      expect(getComputedStyle(left.circle).opacity).toBe('0')
      expect(declarationsHeld(left.circle, REDUCED_MOTION).get('opacity')).toBe(
        '1',
      )
    })
  })

  // Kanso's spinner under reduced motion turns once every 2.4s, and the arc
  // holds still at a quarter of the circle rather than growing and
  // travelling round it.
  describe('the ring under reduced motion', () => {
    it.each(['flat', 'wavy'] as const)(
      'turns slowly with its arc held at a quarter, %s',
      (shape) => {
        const view = render(
          <ProgressIndicator
            isIndeterminate
            label="Label"
            shape={shape}
            variant="circular"
          />,
        )
        const ring = ringOf(view.getByRole('progressbar', { name: 'Label' }))

        expect(reducedMotionOf(ring.turning, 'animation-duration')).toEqual({
          reduced: '2.4s',
          resting: '1.568s',
        })
        expect(
          declarationsHeld(ring.travel, REDUCED_MOTION).get('animation-name'),
        ).toBe('none')
        for (const half of ring.halves) {
          const window = declarationsHeld(half.window, REDUCED_MOTION)
          const held = declarationsHeld(half.held, REDUCED_MOTION)
          expect(window.get('animation-name')).toBe('none')
          // The edge a quarter of the circle short of the top, which is 45
          // degrees each side of it: a quarter of the circle in all.
          expect(arcLength(angleOf(window.get('transform') ?? ''))).toBeCloseTo(
            25,
            6,
          )
          // The wave is turned back as far, so it holds still. The flat
          // ring's circle is not turned at all, under reduced motion or not.
          expect(held.size).toBe(shape === 'wavy' ? 2 : 0)
          expect(held.get('animation-name')).toBe(
            shape === 'wavy' ? 'none' : undefined,
          )
          expect(
            wrapped(
              angleOf(window.get('transform') ?? '') +
                angleOf(held.get('transform') ?? ''),
            ),
          ).toBeCloseTo(
            shape === 'wavy'
              ? 0
              : wrapped(angleOf(window.get('transform') ?? '')),
            6,
          )
        }
      },
    )

    // Drawn flat, the wavy ring's caps have to sit on the circle: the two
    // rotors stand at right angles to the radius and back, adding to nothing.
    it("puts the wavy ring's caps back on the circle", () => {
      const view = render(
        <ProgressIndicator
          isIndeterminate
          label="Label"
          shape="wavy"
          variant="circular"
        />,
      )
      const [left] = ringOf(
        view.getByRole('progressbar', { name: 'Label' }),
      ).halves
      const rise = left.rotors.at(0)
      const back = left.rotors.at(1)
      if (rise === undefined || back === undefined) {
        throw new Error("expected the two rotors lifting the wavy ring's cap")
      }
      const turned = (element: Element) =>
        angleOf(
          declarationsHeld(element, REDUCED_MOTION).get('transform') ?? '',
        )

      expect(declarationsHeld(rise, REDUCED_MOTION).get('animation-name')).toBe(
        'none',
      )
      // Each arm is half the amplitude long; where the second ends is what
      // the cap is moved by.
      const first = radians(turned(rise))
      const second = first + radians(turned(back))
      expect(0.65 * (Math.cos(first) + Math.cos(second))).toBeCloseTo(0, 6)
      expect(0.65 * (Math.sin(first) + Math.sin(second))).toBeCloseTo(0, 6)
    })
  })

  describe('the determinate ring', () => {
    // Both arcs move with the value — `arcsFor` cuts the track's dash and
    // its offset from the same percentage — so easing one and not the other
    // shut the 4dp gap between them for a frame on every change.
    it('eases the track arc as it eases the active one', () => {
      const view = render(
        <ProgressIndicator label="Label" value={40} variant="circular" />,
      )
      const [track, active] = [
        ...(view
          .getByRole('progressbar', { name: 'Label' })
          .querySelector('svg')?.children ?? []),
      ]
      if (!(track instanceof SVGElement) || !(active instanceof SVGElement)) {
        throw new Error('expected the ring to draw two arcs')
      }

      for (const arc of [track, active]) {
        const style = getComputedStyle(arc)
        expect(style.transitionDuration).toBe('0.5s')
        expect(style.transitionProperty).toBe(
          'stroke-dasharray, stroke-dashoffset',
        )
      }
    })
  })

  describe('buffer', () => {
    // Material Web's buffer: the track is solid up to it and dotted beyond,
    // and the dots scroll by one pitch of their pattern.
    it('splits the track at the buffer and dots the rest', () => {
      const { bar } = setup({ buffer: 70, value: 20 })
      const { track } = linearPartsOf(bar)
      const [solid, dots] = [...track.children]
      if (!(solid instanceof HTMLElement) || !(dots instanceof HTMLElement)) {
        throw new Error('expected the track to hold the buffer and the dots')
      }

      // 70 of the way along, with 20 already taken, is five eighths of the
      // track that is left.
      const width = track.getBoundingClientRect().width
      expect(solid.getBoundingClientRect().width).toBeCloseTo(width * 0.625, 0)
      expect(dots.getBoundingClientRect().width).toBeCloseTo(width * 0.375, 0)
      expect(getComputedStyle(dotsLayerOf(dots)).animationName).not.toBe('none')
    })

    // The dots are drawn on a layer a pitch wider than the room they fill,
    // which moves back by that pitch, so they scroll by a transform the
    // compositor runs rather than by a background position it repaints.
    it('scrolls the dots by a transform alone', () => {
      const { bar } = setup({ buffer: 70, value: 20 })
      const [, dots] = [...linearPartsOf(bar).track.children]
      if (!(dots instanceof HTMLElement)) {
        throw new Error('expected the track to hold the dots')
      }
      const layer = dotsLayerOf(dots)

      expect(getComputedStyle(dots).overflow).toBe('hidden')
      expect(layer.getBoundingClientRect().width).toBeCloseTo(
        dots.getBoundingClientRect().width + 10,
        1,
      )
      const animation = layer.getAnimations().at(0)
      if (!(animation?.effect instanceof KeyframeEffect)) {
        throw new Error('expected the dots to scroll')
      }
      const keyframes = animation.effect.getKeyframes()
      expect(keyframes.map((keyframe) => keyframe.transform)).toEqual([
        'translateX(0px)',
        'translateX(-10px)',
      ])
      expect(
        keyframes.flatMap((keyframe) =>
          Object.keys(keyframe).filter(
            (key) =>
              !['composite', 'computedOffset', 'easing', 'offset'].includes(
                key,
              ),
          ),
        ),
      ).toEqual(['transform', 'transform'])
    })

    // Material's dots scroll toward the inline start, so under a
    // right-to-left writing mode they move the other way across the screen,
    // and the layer still covers the whole of their room as it does.
    it.each([
      ['ltr', -1],
      ['rtl', 1],
    ] as const)(
      'scrolls the dots toward the inline start, %s',
      (direction, sign) => {
        const view = render(
          <div dir={direction}>
            <ProgressIndicator buffer={70} label="Label" value={20} />
          </div>,
        )
        const bar = view.getByRole('progressbar', { name: 'Label' })
        const [, dots] = [...linearPartsOf(bar).track.children]
        if (!(dots instanceof HTMLElement)) {
          throw new Error('expected the track to hold the dots')
        }
        const layer = dotsLayerOf(dots)
        const animation = layer.getAnimations().at(0)
        if (animation === undefined) {
          throw new Error('expected the dots to scroll')
        }
        const room = dots.getBoundingClientRect()
        const at = (time: number) => {
          animation.pause()
          animation.currentTime = time
          return layer.getBoundingClientRect()
        }

        const start = at(0)
        const end = at(249)
        expect(Math.sign(end.left - start.left)).toBe(sign)
        expect(Math.abs(end.left - start.left)).toBeGreaterThan(9)
        for (const box of [start, end]) {
          expect(box.left).toBeLessThanOrEqual(room.left + 0.01)
          expect(box.right).toBeGreaterThanOrEqual(room.right - 0.01)
        }
      },
    )

    // Under `inherit` the track is a quarter of the colour around it, and the
    // buffer is part of the track: the solid stretch and the dots take that
    // same quarter rather than the page's secondary container.
    it('draws the buffer in the inherited track colour', () => {
      const view = render(
        <div {...stylex.props(probeStyles.ink)}>
          <ProgressIndicator label="Page" shape="wavy" value={20} />
          <ProgressIndicator
            label="Plain"
            shape="wavy"
            tone="inherit"
            value={20}
          />
          <ProgressIndicator
            buffer={70}
            label="Buffered"
            tone="inherit"
            value={20}
          />
        </div>,
      )
      const trackOf = (name: string) =>
        linearPartsOf(view.getByRole('progressbar', { name })).track
      const inherited = getComputedStyle(trackOf('Plain')).backgroundColor
      // Guards the comparison: the page's own track must not already be this
      // colour, or the assertions would hold however the buffer was drawn.
      expect(inherited).not.toBe(
        getComputedStyle(trackOf('Page')).backgroundColor,
      )

      const [solid, dots] = [...trackOf('Buffered').children]
      if (!(solid instanceof HTMLElement) || !(dots instanceof HTMLElement)) {
        throw new Error('expected the track to hold the buffer and the dots')
      }
      expect(getComputedStyle(solid).backgroundColor).toBe(inherited)
      expect(getComputedStyle(dotsLayerOf(dots)).backgroundImage).toContain(
        inherited,
      )
    })

    // At rest the dots scroll a pitch every 250ms. Under reduced motion they
    // hold still rather than slowing, as the indeterminate shapes do, since
    // on a determinate line it is the value that says work is going on.
    it('stops the dots under reduced motion', () => {
      const { bar } = setup({ buffer: 70, value: 20 })
      const [, track] = [...linearPartsOf(bar).track.children]
      if (!(track instanceof HTMLElement)) {
        throw new Error('expected the track to hold the dots')
      }
      const dots = dotsLayerOf(track)

      const resting = getComputedStyle(dots)
      expect(resting.animationDuration).toBe('0.25s')
      expect(resting.animationIterationCount).toBe('infinite')
      const name = reducedMotionOf(dots, 'animation-name')
      expect(name.resting).toBe(resting.animationName)
      expect(name.resting).not.toBe('none')
      expect(name.reduced).toBe('none')
      expect(
        reducedMotionOf(dots, 'animation-duration').reduced,
      ).toBeUndefined()
    })

    it('leaves the track solid without one', () => {
      const { bar } = setup({ shape: 'wavy' })
      const { track } = linearPartsOf(bar)
      expect(track.children).toHaveLength(0)
      expect(hasClasses(track, CLASSES.track)).toBe(true)
    })

    it('ignores a buffer while indeterminate', () => {
      const view = render(
        <ProgressIndicator buffer={70} isIndeterminate label="Label" />,
      )
      const bar = view.getByRole('progressbar', { name: 'Label' })
      expect(bar.querySelectorAll('[class]')).not.toHaveLength(0)
      expect(bar.textContent).toBe('Label')
    })
  })

  // The wavy line's own indeterminate motion, which is Material Design's:
  // the plain line's slide is under "Kanso's line".
  describe('motion', () => {
    // Material Web's indeterminate line is two bars, each translated and
    // scaled at once over 2s; a determinate one only moves when its value
    // does.
    it('animates only while indeterminate', () => {
      const still = setup({ shape: 'wavy' })
      expect(
        getComputedStyle(linearPartsOf(still.bar).active).animationName,
      ).toBe('none')
      still.unmount()

      const moving = render(
        <ProgressIndicator isIndeterminate label="Label" shape="wavy" />,
      )
      const [, primary, secondary] = [...barsRowOf('Label', moving).children]
      if (
        !(primary instanceof HTMLElement) ||
        !(secondary instanceof HTMLElement)
      ) {
        throw new Error('expected the two bars')
      }

      for (const bar of [primary, secondary]) {
        expect(getComputedStyle(bar).animationName).not.toBe('none')
        expect(getComputedStyle(bar).animationDuration).toBe('2s')
        const inner = bar.firstElementChild
        if (!(inner instanceof HTMLElement)) {
          throw new Error('expected each bar to hold its inner bar')
        }
        expect(getComputedStyle(inner).animationName).not.toBe('none')
        // The page draws every part of the line as a pill, and the bars of
        // the indeterminate one are no exception.
        expect(getComputedStyle(inner).borderTopLeftRadius).not.toBe('0px')
      }
    })

    // The sweep has to travel the way the text does. Material's keyframes
    // translate one way only, so the bars are placed and moved in physical
    // terms and the row is mirrored instead — which means the bars start at
    // the same offset in both directions, and the row alone knows about the
    // writing mode. `:dir()` is an ordinary pseudo-class, so a wrapper with
    // `dir` is all it takes to read both.
    it('sweeps in the writing direction', () => {
      const view = render(
        <>
          <ProgressIndicator
            isIndeterminate
            label="Left to right"
            shape="wavy"
          />
          <div dir="rtl">
            <ProgressIndicator
              isIndeterminate
              label="Right to left"
              shape="wavy"
            />
          </div>
        </>,
      )
      const row = barsRowOf('Right to left', view)
      const bar = row.children[1]
      if (!(bar instanceof HTMLElement)) {
        throw new Error('expected the row to hold its primary bar')
      }

      // The row carries the mirror, so the sweep turns over as a whole.
      expect(getComputedStyle(barsRowOf('Left to right', view)).transform).toBe(
        'none',
      )
      expect(getComputedStyle(row).transform).toBe('matrix(-1, 0, 0, 1, 0, 0)')

      // And the bar's start is physical, so it does not flip underneath that
      // mirror and cancel it out. A logical inset would resolve to the right
      // edge here, leaving `left` as `auto`, while Material's keyframes kept
      // translating the one way they know — away from the row to be crossed.
      expect(getComputedStyle(bar).left.startsWith('-')).toBe(true)
    })

    // The determinate line keeps the page's 4dp between its parts, and so
    // does the indeterminate one, as Compose's draws it: the track is the
    // pieces the bars leave, before, between and after them, each 4dp clear
    // of the bar beside it. Frozen at moments across the cycle, what is drawn
    // of the track is the row less each bar and the gap either side of it.
    // The wave's dashes are where those bars are — see "moves each dash with
    // its flat bar" — so the track leaves the same gaps under the wave.
    it('leaves the gap between each bar and the track', () => {
      const view = render(
        <div {...stylex.props(probeStyles.measured)}>
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      const row = barsRowOf('Label', view)
      const [track, ...bars] = [...row.children]
      if (!(track instanceof HTMLElement) || bars.length !== 2) {
        throw new Error('expected the track and the two bars')
      }
      const animations = row.getAnimations({ subtree: true })
      expect(animations.length).toBeGreaterThan(0)

      let barsSeen = 0
      for (let time = 0; time < 2000; time += 100) {
        for (const animation of animations) {
          animation.pause()
          animation.currentTime = time
        }
        const box = row.getBoundingClientRect()
        const holes = bars
          .map((bar) => spanOf(bar.firstElementChild, box))
          .filter(([start, end]) => end > 0 && start < box.width)
          .map(([start, end]): Span => [start - 4, end + 4])
        barsSeen += holes.length
        const expected = without([[0, box.width]], holes)
        const drawn = drawnTrackOf(track, row)

        // Within half a pixel, for the rounding of a box measured mid-move;
        // the moment rides along so a failure names it.
        expect({ close: mismatchOf(drawn, expected) < 0.5, time }).toEqual({
          close: true,
          time,
        })
      }
      // A cycle with no bar in sight would pass whatever the track drew.
      expect(barsSeen).toBeGreaterThan(10)
    })

    // Under reduced motion the wavy line's bars and wave give way to Kanso's
    // still bar, which is otherwise not drawn.
    it("stands still as Kanso's bar under reduced motion", () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" shape="wavy" />,
      )
      const outer = view.getByRole('progressbar', {
        name: 'Label',
      }).lastElementChild
      const [bars, wave, still] = [...(outer?.children ?? [])]
      if (
        !(bars instanceof HTMLElement) ||
        !(still instanceof HTMLElement) ||
        !(wave instanceof HTMLElement)
      ) {
        throw new Error('expected the bars, the still bar and the wave')
      }
      const fill = still.firstElementChild?.firstElementChild
      if (!(fill instanceof HTMLElement)) {
        throw new Error("expected the still bar to hold Kanso's bar")
      }

      expect(getComputedStyle(still).display).toBe('none')
      expect(getComputedStyle(bars).display).not.toBe('none')
      expect(declarationsHeld(still, REDUCED_MOTION).get('display')).toBe(
        'block',
      )
      expect(declarationsHeld(bars, REDUCED_MOTION).get('display')).toBe('none')
      expect(declarationsHeld(wave, REDUCED_MOTION).get('display')).toBe('none')
      expect(declarationsHeld(fill, REDUCED_MOTION).get('opacity')).toBe('0.66')
    })
  })

  describe('wavy', () => {
    it('draws no wave in the flat shape', () => {
      const { bar } = setup()
      expect(bar.querySelector('path')).toBeNull()
    })

    // The page's wavy line is 10 tall, the wave's 3 either side of the
    // middle plus its stroke, with the flat track through the middle.
    it('draws a wave over the line in a 10 tall row', () => {
      const { bar } = setup({ shape: 'wavy' })
      const { line, path, row, svg } = wavyLineOf(bar)

      expect(row.getBoundingClientRect().height).toBe(10)
      expect(line.getBoundingClientRect().height).toBe(4)
      expect(svg.getAttribute('aria-hidden')).toBe('true')
      expect(path.getAttribute('stroke-width')).toBe('4')
      expect(path.getBBox().height).toBeCloseTo(6, 0)
      expect(hasClasses(path, CLASSES.activeArc)).toBe(true)
    })

    // A crest every 40, and long enough to cross any row it draws in.
    it("runs the wave far enough at the page's wavelength", () => {
      const { bar } = setup({ shape: 'wavy' })
      const { path } = wavyLineOf(bar)
      const box = path.getBBox()

      expect(box.width).toBeGreaterThanOrEqual(2048)
      expect(path.getPointAtLength(0).y).toBeCloseTo(5, 1)
      // Every half wavelength along, the wave is back at the middle.
      const crossings = [20, 40, 60].map((x) => {
        const length = path.getTotalLength() * (x / box.width)
        return path.getPointAtLength(length).y
      })
      for (const y of crossings) {
        expect(y).toBeCloseTo(5, 0)
      }
    })

    // The wave stands in for the flat active indicator, so it is cut to
    // the same length, less the half stroke each round cap adds.
    it("cuts the wave to the active indicator's length", () => {
      const { bar } = setup({ shape: 'wavy', value: 50 })
      const { active, path } = wavyLineOf(bar)
      const dash = Number.parseFloat(getComputedStyle(path).strokeDasharray)

      expect(dash).toBeCloseTo(active.getBoundingClientRect().width - 4, 0)
    })

    // Material's rule: the wave stands between a tenth of the way and 95%,
    // and the flat active indicator is drawn either side of that.
    it.each([
      [5, false],
      [10, false],
      [11, true],
      [50, true],
      [94, true],
      [95, false],
      [100, false],
    ])('at %i, the wave stands: %s', (value, standing) => {
      const { bar } = setup({ shape: 'wavy', value })
      const { active, path } = wavyLineOf(bar)

      expect(getComputedStyle(path).opacity).toBe(standing ? '1' : '0')
      expect(getComputedStyle(active).opacity).toBe(standing ? '0' : '1')
    })

    // A reader who has asked for reduced motion sees the flat shape: the
    // wave goes, and the flat active indicator beneath it comes back.
    it('draws the line flat under reduced motion', () => {
      const { bar } = setup({ shape: 'wavy', value: 50 })
      const { active, svg } = wavyLineOf(bar)

      // Read off the page at rest, since the walk would count the rule for
      // a row wider than the wave as holding too.
      expect(getComputedStyle(svg).display).toBe('block')
      expect(getComputedStyle(active).opacity).toBe('0')
      expect(declarationsHeld(svg, REDUCED_MOTION).get('display')).toBe('none')
      expect(declarationsHeld(active, REDUCED_MOTION).get('opacity')).toBe('1')
    })

    it('draws a line wider than the wave flat', () => {
      const view = render(
        <div {...stylex.props(probeStyles.wide)}>
          <ProgressIndicator label="Label" shape="wavy" value={50} />
        </div>,
      )
      const bar = view.getByRole('progressbar', { name: 'Label' })
      const { active, svg } = wavyLineOf(bar)

      expect(getComputedStyle(svg).display).toBe('none')
      expect(getComputedStyle(active).opacity).toBe('1')
    })

    // The indeterminate line's two bars become two windows onto a wave of
    // half the wavelength, moved by the bars' own keyframes, with a round
    // cap riding each end of each window.
    it('shows the wave through a window per bar while indeterminate', () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" shape="wavy" />,
      )
      const { caps, flat, wave, windows } = indeterminateWaveOf(
        view.getByRole('progressbar', { name: 'Label' }),
      )

      for (const window of windows) {
        // Each clip and the frame inside it move by the bar's travel and the
        // shift of the end it cuts at, over the bars' 2s.
        const clip = getComputedStyle(window)
        expect(clip.overflow).toBe('hidden')
        expect(clip.animationName.split(',')).toHaveLength(2)
        expect(clip.animationDuration).toBe('2s, 2s')
        const path = window.querySelector('path')
        if (path === null) {
          throw new Error('expected the window to show the wave')
        }
        // The window cuts the wave, and the caps round it.
        expect(getComputedStyle(path).strokeLinecap).toBe('butt')
        expect(getComputedStyle(path).strokeDasharray).toBe('none')
        // Two crests where the determinate wave has one: half its
        // wavelength along, the wave is back at the middle.
        const midway = path.getPointAtLength(
          path.getTotalLength() * (10 / path.getBBox().width),
        )
        expect(midway.y).toBeCloseTo(5, 0)
      }
      for (const cap of caps) {
        const dot = cap.querySelector('circle')
        if (dot === null) {
          throw new Error('expected the cap to draw its dot')
        }
        // A disc the stroke's width across, drawn as a ring whose stroke
        // fills it, as the ring's caps are.
        expect(dot.getAttribute('r')).toBe('1')
        expect(dot.getAttribute('stroke-width')).toBe('2')
        expect(hasClasses(dot, CLASSES.activeArc)).toBe(true)
      }

      // The flat bars are out of sight under the wave; reduced motion draws
      // Kanso's still bar instead of either — see "stands still as Kanso's
      // bar under reduced motion".
      const [, primary, secondary] = [...flat.children]
      for (const bar of [primary, secondary]) {
        if (!(bar instanceof HTMLElement)) {
          throw new Error('expected the two flat bars')
        }
        expect(getComputedStyle(bar).opacity).toBe('0')
      }
      expect(declarationsHeld(wave, REDUCED_MOTION).get('display')).toBe('none')
    })

    // Each window and its caps stand in for a flat bar, so they are drawn
    // where that bar is: entering and leaving where the bar does, and gone at
    // the end of a cycle rather than left mid-row. Frozen at moments across
    // the cycle, what each window and its two caps draw of the row is what
    // its bar draws.
    it('moves each window and its caps with its flat bar', () => {
      const view = render(
        <div {...stylex.props(probeStyles.measured)}>
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      const indicator = view.getByRole('progressbar', { name: 'Label' })
      const { caps, flat, windows } = indeterminateWaveOf(indicator)
      const [, ...bars] = [...flat.children]
      expect(bars).toHaveLength(2)
      const animations = indicator.getAnimations({ subtree: true })

      let windowsSeen = 0
      for (let time = 0; time < 2000; time += 100) {
        for (const animation of animations) {
          animation.pause()
          animation.currentTime = time
        }
        const box = flat.getBoundingClientRect()
        for (const [index, window] of windows.entries()) {
          const bar = visibleIn(
            [spanOf(bars[index]?.firstElementChild ?? null, box)],
            box.width,
          )
          // The arms turn the dot's box with them, so a dot is measured from
          // its middle, a disc the stroke's width across.
          const ends = caps.slice(index * 2, index * 2 + 2).map((cap): Span => {
            const { x } = dotMiddleOf(cap)
            return [x - box.left - 2, x - box.left + 2]
          })
          const drawn = visibleIn(
            [...drawnWindowOf(window, box), ...ends],
            box.width,
          )
          windowsSeen += drawnWindowOf(window, box).length > 0 ? 1 : 0

          // Within a pixel; the moment and the window ride along so a
          // failure names them.
          expect({
            close: mismatchOf(drawn, bar) < 1,
            time,
            window: index,
          }).toEqual({ close: true, time, window: index })
        }
      }
      // A cycle with no window in sight would pass whatever the bars did.
      expect(windowsSeen).toBeGreaterThan(10)
    })

    // A dash's round cap sits on the wave, and so does each dot: frozen at
    // moments across the cycle, every dot in the row stands where the wave
    // is under its middle, at the width the row is drawn at and again once
    // the row is resized, which the caps learn of by measuring it.
    it('keeps each cap on the wave as the row changes width', async () => {
      const view = render(
        <div {...stylex.props(probeStyles.measured)}>
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      const indicator = view.getByRole('progressbar', { name: 'Label' })

      const furthest = () => {
        const { caps, flat, windows } = indeterminateWaveOf(indicator)
        const animations = indicator.getAnimations({ subtree: true })
        let worst = 0
        let seen = 0
        for (let time = 0; time < 2000; time += 100) {
          for (const animation of animations) {
            animation.pause()
            animation.currentTime = time
          }
          const box = flat.getBoundingClientRect()
          for (const [index, cap] of caps.entries()) {
            const { x } = dotMiddleOf(cap)
            const window = windows.at(Math.floor(index / 2))
            if (window === undefined || x < box.left || x > box.right) {
              continue
            }
            seen++
            worst = Math.max(worst, offWave(cap, window))
          }
        }
        // A cycle with no cap in the row would pass wherever they stood.
        expect(seen).toBeGreaterThan(20)
        return worst
      }

      expect(furthest()).toBeLessThan(0.25)

      // The row takes its new width at once and the caps learn it from the
      // observer a frame later, so the wait is on the ratio the caps are
      // handed, and the sweep runs once, after it has changed.
      const handedRatio = () =>
        getComputedStyle(
          indeterminateWaveOf(indicator).caps[0] ?? indicator,
        ).getPropertyValue('--progress-wave-ratio')
      const before = handedRatio()
      view.rerender(
        <div {...stylex.props(probeStyles.narrow)}>
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      await vi.waitFor(() => {
        expect(indicator.getBoundingClientRect().width).toBe(250)
        expect(handedRatio()).not.toBe(before)
      })
      expect(furthest()).toBeLessThan(0.25)
    })

    // The compositor keeps the keyframe values a running animation started
    // with, so a new ratio reaches the caps only through new animations: the
    // caps are mounted afresh, at the time the windows have reached, so they
    // stay with their bars rather than starting the cycle over.
    it("starts the caps afresh on a new ratio, at the windows' time", async () => {
      const view = render(
        <div {...stylex.props(probeStyles.measured)}>
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      const indicator = view.getByRole('progressbar', { name: 'Label' })
      const [first] = indeterminateWaveOf(indicator).caps
      // Far enough into the cycle that a cap starting over would show.
      await new Promise((resolve) => setTimeout(resolve, 400))

      view.rerender(
        <div {...stylex.props(probeStyles.narrow)}>
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      await vi.waitFor(() => {
        expect(indeterminateWaveOf(indicator).caps[0]).not.toBe(first)
      })
      const { caps, windows } = indeterminateWaveOf(indicator)
      const windowAnimation = windows[0]?.getAnimations({ subtree: true }).at(0)
      const time = Number(windowAnimation?.currentTime)
      expect(time).toBeGreaterThan(300)
      const capAnimations = caps.flatMap((cap) =>
        cap.getAnimations({ subtree: true }),
      )
      expect(capAnimations.length).toBeGreaterThan(0)
      for (const animation of capAnimations) {
        // One start on one timeline, so the same time to the millisecond,
        // however many frames the new caps waited for.
        expect(animation.startTime).toBe(windowAnimation?.startTime)
        expect(Math.abs(Number(animation.currentTime) - time)).toBeLessThan(1)
      }
    })

    // A new animation waits for its first frame before it plays, and a
    // current time set in that wait holds until the frame arrives, so caps
    // set that way start behind the windows by however long the frame took.
    // Read as the caps mount, before any frame can pass, they have to be
    // playing already, from the windows' start.
    it('starts the new caps with no wait for a frame', async () => {
      const view = render(
        <div {...stylex.props(probeStyles.measured)}>
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      const indicator = view.getByRole('progressbar', { name: 'Label' })
      const { caps, wave, windows } = indeterminateWaveOf(indicator)
      await vi.waitFor(() => {
        for (const cap of caps) {
          expect(getComputedStyle(cap).visibility).toBe('visible')
        }
      })
      await new Promise((resolve) => setTimeout(resolve, 100))

      // React mounts the new caps and runs its layout effects in one task;
      // a mutation observer reads them in the microtask after it, which no
      // frame can come between.
      const mounted = new Promise<
        { pending: boolean; startTime: CSSNumberish | null }[]
      >((resolve) => {
        const observer = new MutationObserver(() => {
          observer.disconnect()
          resolve(
            [...wave.children]
              .slice(2)
              .flatMap((cap) => cap.getAnimations({ subtree: true }))
              .map(({ pending, startTime }) => ({ pending, startTime })),
          )
        })
        observer.observe(wave, { childList: true })
      })
      view.rerender(
        <div {...stylex.props(probeStyles.narrow)}>
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      const capAnimations = await mounted
      const startTime = windows[0]
        ?.getAnimations({ subtree: true })
        .at(0)?.startTime

      expect(startTime).toEqual(expect.any(Number))
      expect(capAnimations.length).toBeGreaterThan(0)
      for (const animation of capAnimations) {
        expect(animation).toEqual({ pending: false, startTime })
      }
    })

    // Until the row is measured the caps have no ratio to turn by, and would
    // run along the wave's trough, as server-rendered markup does until it
    // hydrates; they are not drawn until the observer has placed them.
    it('draws no cap until the row has been measured', async () => {
      const view = render(
        <div hidden>
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      const indicator = view.getByRole('progressbar', {
        hidden: true,
        name: 'Label',
      })
      const { caps } = indeterminateWaveOf(indicator)
      expect(caps).toHaveLength(4)
      for (const cap of caps) {
        expect(getComputedStyle(cap).visibility).toBe('hidden')
      }

      view.rerender(
        <div>
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      await vi.waitFor(() => {
        for (const cap of indeterminateWaveOf(indicator).caps) {
          expect(getComputedStyle(cap).visibility).toBe('visible')
        }
      })
    })

    it('mirrors the indeterminate wave under a right-to-left writing mode', () => {
      const view = render(
        <div dir="rtl">
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      const { wave } = indeterminateWaveOf(
        view.getByRole('progressbar', { name: 'Label' }),
      )

      expect(getComputedStyle(wave).transform).toBe('matrix(-1, 0, 0, 1, 0, 0)')
    })

    it('mirrors the wave under a right-to-left writing mode', () => {
      const view = render(
        <div dir="rtl">
          <ProgressIndicator label="Label" shape="wavy" value={50} />
        </div>,
      )
      const { svg } = wavyLineOf(
        view.getByRole('progressbar', { name: 'Label' }),
      )

      expect(getComputedStyle(svg).transform).toBe('matrix(-1, 0, 0, 1, 0, 0)')
    })

    // Material Design's wavy ring is 48 across with a 1.6 wave; Kanso's
    // range stops at 40, so it is drawn at 40 with the wave scaled by the
    // same 40/48, either side of a circle pulled in by that much so the
    // crests stay inside the box.
    it('draws a 40 ring with a wave over the active arc', () => {
      const { bar } = setup({ shape: 'wavy', value: 50, variant: 'circular' })
      const svg = bar.querySelector('svg')
      const [track, active, wave] = [...(svg?.children ?? [])]
      if (
        !(svg instanceof SVGSVGElement) ||
        !(track instanceof SVGCircleElement) ||
        !(active instanceof SVGCircleElement) ||
        !(wave instanceof SVGPathElement)
      ) {
        throw new Error('expected the track, the active arc and the wave')
      }

      expect(svg.getBoundingClientRect().width).toBe(40)
      expect(svg.getAttribute('viewBox')).toBe('0 0 40 40')
      expect(track.getAttribute('r')).toBe('16.7')
      // Measured as the circle it runs round, and cut by the same dash.
      const circumference = 2 * Math.PI * 16.7
      expect(Number(wave.getAttribute('pathLength'))).toBeCloseTo(
        circumference,
        3,
      )
      expect(wave.getAttribute('stroke-dasharray')).toBe(
        active.getAttribute('stroke-dasharray'),
      )
      // Eight crests, each 1.3 out from the circle, and eight troughs 1.3 in.
      const total = wave.getTotalLength()
      const radii = Array.from({ length: 720 }, (_, index) => {
        const point = wave.getPointAtLength((total * index) / 720)
        return Math.hypot(point.x - 20, point.y - 20)
      })
      expect(Math.max(...radii)).toBeCloseTo(18, 1)
      expect(Math.min(...radii)).toBeCloseTo(15.4, 1)
      const crests = radii.filter(
        (radius, index) =>
          radius > 17.9 &&
          radius >= (radii.at(index - 1) ?? 0) &&
          radius > (radii[(index + 1) % radii.length] ?? 0),
      )
      expect(crests).toHaveLength(8)
      expect(getComputedStyle(wave).opacity).toBe('1')
      expect(declarationsHeld(wave, REDUCED_MOTION).get('display')).toBe('none')
      expect(reducedMotionOf(active, 'opacity')).toEqual({
        reduced: '1',
        resting: '0',
      })
    })

    it('keeps the ring at the diameter it is given', () => {
      const { bar } = setup({
        diameter: '24px',
        shape: 'wavy',
        variant: 'circular',
      })
      expect(bar.querySelector('svg')?.getBoundingClientRect().width).toBe(24)
    })
  })
})
