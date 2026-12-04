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

/**
 * Where a wave's dash is drawn across its row, round caps and all: the dash
 * is read off the path's computed pattern and offset, in the path's own
 * `pathLength`, and placed along the path itself, so a dash is measured where
 * the wave carries it rather than where its length alone would put it.
 */
function drawnDashOf(wave: SVGPathElement): Span[] {
  const style = getComputedStyle(wave)
  const [dash = 0] = patternOf(style.strokeDasharray)
  const start = -Number.parseFloat(style.strokeDashoffset)
  const end = start + dash
  const extent = Number(wave.getAttribute('pathLength'))
  const cap = Number(wave.getAttribute('stroke-width')) / 2
  if (end < 0 || start > extent) {
    return []
  }
  const xAt = (length: number) =>
    wave.getPointAtLength(
      (Math.min(Math.max(length, 0), extent) / extent) * wave.getTotalLength(),
    ).x
  return [[xAt(start) - cap, xAt(end) + cap]]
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

/** The wavy indeterminate line's row of bars, under its wave. */
function barsRowOf(name: string, view: ReturnType<typeof render>) {
  const row = view.getByRole('progressbar', { name }).lastElementChild
    ?.firstElementChild
  if (!(row instanceof HTMLElement)) {
    throw new Error('expected the wavy line to draw its row of bars')
  }
  return row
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

    // Indeterminate, the ring is one arc that grows and shrinks while its
    // start travels the circle, with the whole thing turning — Material's
    // three composed effects, on the same circle the determinate ring uses.
    it('composes the three effects while indeterminate', () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" variant="circular" />,
      )
      const bar = view.getByRole('progressbar', { name: 'Label' })
      const svg = bar.querySelector('svg')
      const [track, arc] = [...(svg?.children ?? [])]
      if (
        !(svg instanceof SVGElement) ||
        !(track instanceof SVGElement) ||
        !(arc instanceof SVGElement)
      ) {
        throw new Error('expected the ring to draw its track and one arc')
      }

      // One arc over a whole ring of track, as Kanso's spinner draws its
      // arc on a `container` ring, not the determinate pair.
      expect(svg.children).toHaveLength(2)
      expect(hasClasses(track, CLASSES.trackArc)).toBe(true)
      expect(track.getAttribute('stroke-dasharray')).toBeNull()
      // The dash lengths are percentages of a path normalised to 100.
      expect(arc.getAttribute('pathLength')).toBe('100')
      // Material's own timings: the arc, four of them to a cycle, and the
      // rotation scaled by 360/306.
      expect(getComputedStyle(arc).animationDuration).toBe('1.333s, 5.332s')
      expect(getComputedStyle(svg).animationDuration).toBe('1.568s')
    })

    // Material turns the arc's start in eight increments rather than at a
    // constant rate, each eased with the same curve the growth uses, so it
    // settles at each position and springs to the next.
    it('steps the arc around the circle rather than drifting it', () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" variant="circular" />,
      )
      const arc = view
        .getByRole('progressbar', { name: 'Label' })
        .querySelector('[pathLength="100"]')
      if (!(arc instanceof SVGElement)) {
        throw new Error('expected the ring to draw one arc')
      }

      // Two animations run on the arc — its growth and its travel — so the
      // computed value is one curve per animation. `linear` on the second is
      // the drift this replaced. Read whole rather than split on the comma,
      // since a cubic-bezier holds three of its own.
      const easing = 'cubic-bezier(0.4, 0, 0.2, 1)'
      expect(getComputedStyle(arc).animationTimingFunction).toBe(
        `${easing}, ${easing}`,
      )
    })

    // The page's rounded ends add half the stroke at each end of the dash,
    // so an arc shorter than about two stroke widths draws as a dot. The
    // floor is what keeps the shortest state reading as an arc.
    it('keeps the arc long enough to read as an arc', async () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" variant="circular" />,
      )
      const arc = view
        .getByRole('progressbar', { name: 'Label' })
        .querySelector('[pathLength="100"]')
      if (!(arc instanceof SVGElement)) {
        throw new Error('expected the ring to draw one arc')
      }

      // The growth runs on the document timeline, so the shortest state is
      // read by holding both animations at their own start rather than
      // waiting for the arc to come round to it.
      const running = arc.getAnimations()
      expect(running).not.toHaveLength(0)
      for (const animation of running) {
        animation.pause()
        animation.currentTime = 0
      }
      await Promise.all(
        running.map(async (animation) => {
          await animation.ready
        }),
      )

      const [dash] = getComputedStyle(arc).strokeDasharray.split(',')
      expect(Number.parseFloat(dash)).toBeGreaterThanOrEqual(8)
    })
  })

  // Kanso's spinner under reduced motion turns once every 2.4s, and the arc
  // holds still at a quarter of the circle rather than growing and
  // travelling round it.
  describe('the ring under reduced motion', () => {
    it('turns slowly with its arc held still', () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" variant="circular" />,
      )
      const svg = view
        .getByRole('progressbar', { name: 'Label' })
        .querySelector('svg')
      const arc = svg?.querySelector('[pathLength="100"]')
      if (!(svg instanceof SVGElement) || !(arc instanceof SVGElement)) {
        throw new Error('expected the ring and its arc')
      }

      expect(reducedMotionOf(svg, 'animation-duration').reduced).toBe('2.4s')
      expect(getComputedStyle(svg).animationDuration).toBe('1.568s')
      const held = declarationsHeld(arc, REDUCED_MOTION)
      expect(held.get('animation-name')).toBe('none')
      expect(held.get('stroke-dasharray')).toBe('25, 75')
    })
  })

  // The arc is a dash along a path normalised to 100, and a dash does not
  // wrap past the start of a closed path. A pattern repeating each 100 is
  // what carries an arc that has travelled late round the ring on through
  // the start; with a longer one it was cut off at the path's end, down to a
  // dot, and grew back from elsewhere, and the loop snapped at its seam.
  describe('the indeterminate arc', () => {
    it.each(['flat', 'wavy'] as const)(
      'repeats its dash pattern exactly once round the %s ring',
      async (shape) => {
        const view = render(
          <ProgressIndicator
            isIndeterminate
            label="Label"
            shape={shape}
            variant="circular"
          />,
        )
        const arcs = [
          ...view
            .getByRole('progressbar', { name: 'Label' })
            .querySelectorAll('[pathLength="100"]'),
        ]
        expect(arcs.length).toBeGreaterThan(0)

        for (const arc of arcs) {
          // Every keyframe of the growth, read off the running animation.
          const growth = arc
            .getAnimations()
            .flatMap((animation) =>
              animation.effect instanceof KeyframeEffect
                ? animation.effect.getKeyframes()
                : [],
            )
            .map((keyframe) => keyframe.strokeDasharray)
            .filter((value) => typeof value === 'string')
          expect(growth).not.toHaveLength(0)
          for (const value of growth) {
            const [dash, gap] = patternOf(value)
            expect(dash + gap).toBeCloseTo(100, 3)
          }

          // And between the keyframes, where the browser interpolates the
          // two numbers: held at points through the cycle, the pattern is
          // still the circle.
          const running = arc.getAnimations()
          for (const at of [0, 333, 667, 1000, 1333, 2500, 4792, 5328]) {
            for (const animation of running) {
              animation.pause()
              animation.currentTime = at
            }
            // oxlint-disable-next-line no-await-in-loop -- each time is held and read before the next is set
            await Promise.all(
              running.map(async (animation) => {
                await animation.ready
              }),
            )
            const [dash, gap] = patternOf(getComputedStyle(arc).strokeDasharray)
            expect(dash + gap).toBeCloseTo(100, 3)
            expect(dash).toBeGreaterThanOrEqual(8)
          }
        }
      },
    )

    // The travel ends three turns round, which only a period of 100 makes
    // the same place it started from.
    it('ends its travel where it started, so the loop has no seam', () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" variant="circular" />,
      )
      const arc = view
        .getByRole('progressbar', { name: 'Label' })
        .querySelector('[pathLength="100"]')
      if (!(arc instanceof SVGElement)) {
        throw new Error('expected the ring to draw one arc')
      }
      const offsets = arc
        .getAnimations()
        .flatMap((animation) =>
          animation.effect instanceof KeyframeEffect
            ? animation.effect.getKeyframes()
            : [],
        )
        .map((keyframe) => keyframe.strokeDashoffset)
        .filter((value) => typeof value === 'string')
        .map((value) => Number.parseFloat(value))

      expect(offsets.at(-1)).toBeDefined()
      expect((offsets.at(-1) ?? 1) % 100).toBe(-0)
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
      expect(getComputedStyle(dots).animationName).not.toBe('none')
    })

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
      expect(getComputedStyle(dots).backgroundImage).toContain(inherited)
    })

    // At rest the dots scroll a pitch every 250ms. Under reduced motion they
    // hold still rather than slowing, as the indeterminate shapes do, since
    // on a determinate line it is the value that says work is going on.
    it('stops the dots under reduced motion', () => {
      const { bar } = setup({ buffer: 70, value: 20 })
      const [, dots] = [...linearPartsOf(bar).track.children]
      if (!(dots instanceof HTMLElement)) {
        throw new Error('expected the track to hold the dots')
      }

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
        !(wave instanceof SVGSVGElement)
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

    // The indeterminate line's two bars become two dashes along a wave of
    // half the wavelength, moved by the bars' own keyframes.
    it('sweeps two dashes along a wave while indeterminate', () => {
      const view = render(
        <ProgressIndicator isIndeterminate label="Label" shape="wavy" />,
      )
      const row = view.getByRole('progressbar', {
        name: 'Label',
      }).lastElementChild
      const [bars, svg] = [...(row?.children ?? [])]
      if (!(bars instanceof HTMLElement) || !(svg instanceof SVGElement)) {
        throw new Error('expected the flat bars and the waves over them')
      }
      const waves = [...svg.children].filter(
        (wave) => wave instanceof SVGPathElement,
      )

      expect(waves).toHaveLength(2)
      // Three moves each: the bar's middle, the half scale before it added
      // on, and the dash's length.
      for (const wave of waves) {
        const style = getComputedStyle(wave)
        expect(style.animationName.split(',')).toHaveLength(3)
        expect(style.animationDuration).toBe('2s, 2s, 2s')
        expect(style.animationComposition).toBe('replace, add, replace')
      }
      // Two crests where the determinate wave has one: half its wavelength
      // along, the wave is back at the middle.
      const first = waves.at(0)
      if (first === undefined) {
        throw new Error('expected the primary wave')
      }
      const midway = first.getPointAtLength(
        first.getTotalLength() * (10 / first.getBBox().width),
      )
      expect(midway.y).toBeCloseTo(5, 0)

      // The flat bars are out of sight under the wave; reduced motion draws
      // Kanso's still bar instead of either — see "stands still as Kanso's
      // bar under reduced motion".
      const [, primary, secondary] = [...bars.children]
      for (const bar of [primary, secondary]) {
        if (!(bar instanceof HTMLElement)) {
          throw new Error('expected the two flat bars')
        }
        expect(getComputedStyle(bar).opacity).toBe('0')
      }
      expect(declarationsHeld(svg, REDUCED_MOTION).get('display')).toBe('none')
    })

    // Each dash stands in for a flat bar, so it is drawn where that bar is:
    // entering and leaving where the bar does, and gone at the end of a
    // cycle rather than left mid-row. Frozen at moments across the cycle,
    // what each dash draws of the row, round caps and all, is what its bar
    // draws.
    it('moves each dash with its flat bar', () => {
      const view = render(
        <div {...stylex.props(probeStyles.measured)}>
          <ProgressIndicator isIndeterminate label="Label" shape="wavy" />
        </div>,
      )
      const indicator = view.getByRole('progressbar', { name: 'Label' })
      const [flat, svg] = [...(indicator.lastElementChild?.children ?? [])]
      if (!(flat instanceof HTMLElement) || !(svg instanceof SVGElement)) {
        throw new Error('expected the flat row and the waves over it')
      }
      const [, ...bars] = [...flat.children]
      const waves = [...svg.children].filter(
        (wave) => wave instanceof SVGPathElement,
      )
      expect(bars).toHaveLength(2)
      expect(waves).toHaveLength(2)
      const animations = indicator.getAnimations({ subtree: true })

      let dashesSeen = 0
      for (let time = 0; time < 2000; time += 100) {
        for (const animation of animations) {
          animation.pause()
          animation.currentTime = time
        }
        const box = flat.getBoundingClientRect()
        for (const [index, wave] of waves.entries()) {
          const bar = visibleIn(
            [spanOf(bars[index]?.firstElementChild ?? null, box)],
            box.width,
          )
          const dash = visibleIn(drawnDashOf(wave), box.width)
          dashesSeen += dash.length

          // Within a pixel, for the wave's length along it being a little
          // uneven against its width across; the moment and the dash ride
          // along so a failure names them.
          expect({
            close: mismatchOf(dash, bar) < 1,
            dash: index,
            time,
          }).toEqual({ close: true, dash: index, time })
        }
      }
      // A cycle with no dash in sight would pass whatever the bars did.
      expect(dashesSeen).toBeGreaterThan(10)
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

    it('turns the wave round the ring while indeterminate', () => {
      const view = render(
        <ProgressIndicator
          isIndeterminate
          label="Label"
          shape="wavy"
          variant="circular"
        />,
      )
      const svg = view
        .getByRole('progressbar', { name: 'Label' })
        .querySelector('svg')
      const [, arc, wave] = [...(svg?.children ?? [])]
      if (!(arc instanceof SVGElement) || !(wave instanceof SVGElement)) {
        throw new Error('expected the track, the flat arc and the wave')
      }

      expect(wave.getAttribute('pathLength')).toBe('100')
      expect(getComputedStyle(wave).animationName).toBe(
        getComputedStyle(arc).animationName,
      )
      expect(declarationsHeld(arc, REDUCED_MOTION).get('opacity')).toBe('1')
      expect(getComputedStyle(arc).opacity).toBe('0')
    })
  })
})
