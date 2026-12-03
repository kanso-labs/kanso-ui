import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render } from '@testing-library/react'
import { I18nProvider } from 'react-aria-components'
import { describe, expect, it, vi } from 'vitest'

import Slider from '.'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'
import { colors, stateLayerOpacity } from '../../tokens/design.tokens.stylex'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for
// without depending on the browser having applied a rule these tests are the
// first thing to use — see chip/index.test.tsx for the flake behind this.
const DISABLED_CONTENT = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`
const DISABLED_CONTAINER = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContainer} * 100%), transparent)`

const probeStyles = stylex.create({
  active: { backgroundColor: colors.accent },
  disabledActive: { backgroundColor: DISABLED_CONTENT },
  disabledInactive: { backgroundColor: DISABLED_CONTAINER },
  // A track 420 long, so a step of ten is 42 of it.
  frame: { inlineSize: '420px' },
  inactive: { backgroundColor: colors.container },
  stop: { backgroundColor: colors.inkMuted },
  stopActive: { backgroundColor: colors.onAccent },
  stopActiveDisabled: { backgroundColor: colors.kansoSurface },
  thumb: { backgroundColor: colors.ink },
  thumbDisabled: { backgroundColor: DISABLED_CONTENT },
  value: { color: colors.ink },
  valueDisabled: { color: colors.inkMuted },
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
  disabledActive: classesOf(stylex.props(probeStyles.disabledActive)),
  disabledInactive: classesOf(stylex.props(probeStyles.disabledInactive)),
  inactive: classesOf(stylex.props(probeStyles.inactive)),
  stop: classesOf(stylex.props(probeStyles.stop)),
  stopActive: classesOf(stylex.props(probeStyles.stopActive)),
  stopActiveDisabled: classesOf(stylex.props(probeStyles.stopActiveDisabled)),
  thumb: classesOf(stylex.props(probeStyles.thumb)),
  thumbDisabled: classesOf(stylex.props(probeStyles.thumbDisabled)),
  value: classesOf(stylex.props(probeStyles.value)),
  valueDisabled: classesOf(stylex.props(probeStyles.valueDisabled)),
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

// Hoisted so each is one stable array per render rather than a fresh one,
// which is what react-perf's no-new-array-as-prop is after.
const RANGE = [20, 60]
const THUMB_LABELS = ['Start', 'End']

/**
 * The track's parts, in order, and the handle around `input`. React Aria
 * wraps the range input in a visually hidden element inside the handle.
 */
function partsOf(input: HTMLElement) {
  const thumb = input.parentElement?.parentElement
  const track = thumb?.parentElement
  if (!(thumb instanceof HTMLElement) || !(track instanceof HTMLElement)) {
    throw new Error('expected the input to sit in a handle on the track')
  }
  const segments = [...track.children].filter(
    (child) => child.tagName === 'SPAN' && !child.contains(input),
  )
  return { segments, thumb, track }
}

function setup(props: Partial<Parameters<typeof Slider>[0]> = {}) {
  const view = render(<Slider defaultValue={40} label="Label" {...props} />)
  return {
    ...view,
    input: view.getByRole('slider', { name: 'Label' }),
  }
}

// A slider on a track 420 long, under a direction and a locale: React Aria
// mirrors the handle from the locale, and the stylesheet the parts from
// `dir`, so a right-to-left case sets both, as an app does.
function setupFramed(
  props: Partial<Parameters<typeof Slider>[0]> = {},
  {
    dir = 'ltr',
    locale = 'en-US',
  }: { dir?: 'ltr' | 'rtl'; locale?: string } = {},
) {
  const view = render(
    <I18nProvider locale={locale}>
      <div dir={dir} {...stylex.props(probeStyles.frame)}>
        <Slider defaultValue={40} label="Label" {...props} />
      </div>
    </I18nProvider>,
  )
  const [input] = view.getAllByRole('slider')
  return { ...view, input, ...partsOf(input) }
}

// The stops a part draws, as their centres along the track from its start,
// for those the part shows whole: a part clips what it holds, which is what
// hides a stop beside the handle.
function stopsIn(part: Element, track: HTMLElement, vertical = false) {
  const bounds = part.getBoundingClientRect()
  const from = track.getBoundingClientRect()
  return [...part.children]
    .filter((child) => !child.querySelector('svg'))
    .flatMap((stop) => {
      const box = stop.getBoundingClientRect()
      const whole = vertical
        ? box.top >= bounds.top - 0.5 && box.bottom <= bounds.bottom + 0.5
        : box.left >= bounds.left - 0.5 && box.right <= bounds.right + 0.5
      const centre = vertical
        ? from.bottom - (box.top + box.height / 2)
        : box.left + box.width / 2 - from.left
      return whole ? [{ centre: Math.round(centre), stop }] : []
    })
}

const ICON = (
  <svg aria-hidden="true" data-testid="icon" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="6" />
  </svg>
)

describe('slider', () => {
  describe('semantics', () => {
    // getByRole with a name resolves through the accessible name, so finding
    // the input this way is the label association itself.
    it('renders a slider named by its label', () => {
      const { input } = setup()
      expect(input.tagName).toBe('INPUT')
      expect(input.getAttribute('type')).toBe('range')
    })

    // React Aria names a handle by its own label and then the slider's, so
    // the first handle here is "Start Label".
    it('names each handle of a range', () => {
      const view = render(
        <Slider
          defaultValue={RANGE}
          label="Label"
          thumbLabels={THUMB_LABELS}
        />,
      )
      expect(view.getByRole('slider', { name: /^Start/ })).toHaveProperty(
        'value',
        '20',
      )
      expect(view.getByRole('slider', { name: /^End/ })).toHaveProperty(
        'value',
        '60',
      )
    })

    it('runs along the block axis when vertical', () => {
      const { input } = setup({ orientation: 'vertical' })
      expect(input.getAttribute('aria-orientation')).toBe('vertical')
    })
  })

  describe('value', () => {
    it('keeps its own value when uncontrolled and moves it a step at a time', () => {
      const { input } = setup({ step: 5 })
      expect(input).toHaveProperty('value', '40')
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(input).toHaveProperty('value', '45')
      fireEvent.keyDown(input, { key: 'End' })
      expect(input).toHaveProperty('value', '100')
    })

    // Controlled means the call site owns the value: a key reports it and
    // nothing moves until the prop comes back different.
    it('reports without moving when controlled', () => {
      const onChange = vi.fn<(value: number | number[]) => void>()
      const { input } = setup({ onChange, value: 40 })
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(onChange).toHaveBeenCalledWith(41)
      expect(input).toHaveProperty('value', '40')
    })

    it('keeps the handles of a range in order', () => {
      const view = render(
        <Slider
          defaultValue={RANGE}
          label="Label"
          thumbLabels={THUMB_LABELS}
        />,
      )
      const start = view.getByRole('slider', { name: /^Start/ })
      for (let step = 0; step < 50; step += 1) {
        fireEvent.keyDown(start, { key: 'ArrowRight' })
      }
      expect(start).toHaveProperty('value', '60')
    })

    it('is disabled through the input', () => {
      const { input } = setup({ isDisabled: true })
      expect(input).toHaveProperty('disabled', true)
    })
  })

  // Every state is a class chosen from React Aria's render state rather than
  // a selector, so each is pinned to the role it reaches for.
  describe('appearance', () => {
    // Accent is the one colour a product brings into the selection family,
    // and the slider's fill is where Kanso's page puts it.
    it('draws the part up to the thumb in accent and the rest in container', () => {
      const view = setupFramed()
      const [active, inactive] = view.segments

      expect(hasClasses(active, CLASSES.active)).toBe(true)
      expect(hasClasses(inactive, CLASSES.inactive)).toBe(true)
      expect(hasClasses(inactive, CLASSES.active)).toBe(false)
      expect(hasClasses(view.thumb, CLASSES.thumb)).toBe(true)
    })

    it('draws a range as an inactive part on each side of the accent', () => {
      const view = setupFramed({
        defaultValue: RANGE,
        thumbLabels: THUMB_LABELS,
      })
      const [before, active, after] = view.segments

      expect(view.segments).toHaveLength(3)
      expect(hasClasses(before, CLASSES.inactive)).toBe(true)
      expect(hasClasses(active, CLASSES.active)).toBe(true)
      expect(hasClasses(after, CLASSES.inactive)).toBe(true)
    })

    it('drops every part and the thumb to ink, and the value to ink-muted, while disabled', () => {
      const view = setupFramed({ isDisabled: true })
      const [active, inactive] = view.segments

      expect(hasClasses(active, CLASSES.disabledActive)).toBe(true)
      expect(hasClasses(inactive, CLASSES.disabledInactive)).toBe(true)
      expect(hasClasses(view.thumb, CLASSES.thumbDisabled)).toBe(true)
      expect(hasClasses(view.getByText('40'), CLASSES.valueDisabled)).toBe(true)
    })

    // Kanso's page never hides the value: it sits at the end of the head
    // row, beside the label, in the mono face, and it is what the slider
    // announces.
    it('shows the value at the end of the head row, always', () => {
      const view = setupFramed()
      const value = view.getByText('40')
      const label = view.getByText('Label')
      const root = view.track.parentElement?.getBoundingClientRect()

      expect(value.tagName).toBe('OUTPUT')
      expect(hasClasses(value, CLASSES.value)).toBe(true)
      expect(value.getBoundingClientRect().right).toBeCloseTo(
        root?.right ?? 0,
        0,
      )
      expect(value.getBoundingClientRect().top).toBeCloseTo(
        label.getBoundingClientRect().top,
        -1,
      )
      expect(getComputedStyle(value).fontVariantNumeric).toBe('tabular-nums')

      fireEvent.keyDown(view.input, { key: 'ArrowRight' })
      expect(view.getByText('41')).toBe(value)
    })

    it('reads a range as both of its ends', () => {
      const view = setupFramed({
        defaultValue: RANGE,
        thumbLabels: THUMB_LABELS,
      })

      expect(view.container.querySelector('output')?.textContent).toMatch(
        /20.*60/,
      )
    })

    // A keyboard's focus draws Kanso's ring round the thumb, and the halo
    // under it; a pointer's hover the halo alone.
    it('rings the thumb for a keyboard', () => {
      const view = setupFramed()
      expect(getComputedStyle(view.thumb).outlineStyle).toBe('none')

      fireEvent.keyDown(document.body, { key: 'Tab' })
      act(() => {
        view.input.focus()
      })

      const style = getComputedStyle(view.thumb)
      expect(style.outlineStyle).toBe('solid')
      expect(style.outlineWidth).toBe('2px')
      expect(style.outlineOffset).toBe('2px')
    })

    it('lays a halo round the thumb under a hovering pointer', () => {
      const view = setupFramed()
      const resting = getComputedStyle(view.thumb).boxShadow

      act(() => {
        fireEvent.pointerOver(view.thumb, { pointerType: 'mouse' })
      })

      expect(getComputedStyle(view.thumb).boxShadow).not.toBe(resting)
    })

    it('grows and haloes the thumb at once for a reader who asked for less motion', () => {
      const view = setupFramed()
      const { reduced, resting } = reducedMotionOf(
        view.thumb,
        'transition-duration',
      )

      expect(resting).toBeDefined()
      expect(resting).not.toBe('0s')
      expect(reduced).toBe('0s')
    })
  })

  describe('measurements', () => {
    // Kanso's slider: a 6px track with 3px corners, centred in a 48px row
    // that is the press target, and a 24px thumb centred on its value.
    it('draws a 6 track and a 24 thumb in a 48 row', () => {
      const view = setupFramed()
      const row = view.track.getBoundingClientRect()
      const part = view.segments[0].getBoundingClientRect()
      const thumb = view.thumb.getBoundingClientRect()

      expect(row.height).toBe(48)
      expect(part.height).toBe(6)
      expect(getComputedStyle(view.segments[0]).borderTopLeftRadius).toBe('3px')
      expect(part.top + part.height / 2).toBeCloseTo(
        row.top + row.height / 2,
        3,
      )
      expect([thumb.width, thumb.height]).toEqual([24, 24])
      expect(thumb.left + thumb.width / 2 - row.left).toBeCloseTo(168, 0)
      expect(thumb.top + thumb.height / 2).toBeCloseTo(
        row.top + row.height / 2,
        0,
      )
    })

    // The parts meet under the thumb, so the accent runs right up to it.
    it('runs the accent part to the middle of the thumb', () => {
      const view = setupFramed()
      const [active, inactive] = view.segments
      const row = view.track.getBoundingClientRect()

      expect(active.getBoundingClientRect().right - row.left).toBeCloseTo(
        168,
        0,
      )
      expect(inactive.getBoundingClientRect().left - row.left).toBeCloseTo(
        168,
        0,
      )
    })

    it('runs a vertical slider up a 48 column, the accent from the bottom', () => {
      const view = setupFramed({ orientation: 'vertical' })
      const column = view.track.getBoundingClientRect()
      const [active] = view.segments
      const part = active.getBoundingClientRect()

      expect(column.width).toBe(48)
      expect(part.width).toBe(6)
      expect(part.bottom).toBeCloseTo(column.bottom, 0)
      expect(part.height).toBeCloseTo(column.height * 0.4, 0)
    })
  })

  // `size` and `icon` are deprecated: each still compiles, warns once in
  // development, and draws Kanso's one slider.
  describe('deprecated props', () => {
    it.each(['sm', 'md', 'lg', 'xl'] as const)(
      'draws size %s as the one size',
      (size) => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined)
        const view = setupFramed({ size })

        expect(view.segments[0].getBoundingClientRect().height).toBe(6)
        expect(view.thumb.getBoundingClientRect().width).toBe(24)
      },
    )

    it('draws no icon', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      // oxlint-disable-next-line typescript/no-deprecated -- the deprecated prop under test
      const view = setupFramed({ icon: ICON })

      expect(view.queryByTestId('icon')).toBeNull()
    })
  })

  describe('stops', () => {
    it('draws none unless asked', () => {
      const view = setupFramed({ step: 10 })

      for (const part of view.segments) {
        expect(part.childElementCount).toBe(0)
      }
    })

    // The ends sit 1 in, centred across the 6px track; the rest at each 42.
    it('draws a stop at every step, but the one under the thumb', () => {
      const view = setupFramed({ showStops: true, step: 10 })
      const [active, inactive] = view.segments

      expect(stopsIn(active, view.track).map(({ centre }) => centre)).toEqual([
        3, 42, 84, 126,
      ])
      expect(stopsIn(inactive, view.track).map(({ centre }) => centre)).toEqual(
        [210, 252, 294, 336, 378, 417],
      )
    })

    it('draws the stops on the accent part in on-accent', () => {
      const view = setupFramed({ showStops: true, step: 10 })
      const [active, inactive] = view.segments

      for (const { stop } of stopsIn(active, view.track)) {
        expect(hasClasses(stop, CLASSES.stopActive)).toBe(true)
      }
      for (const { stop } of stopsIn(inactive, view.track)) {
        expect(hasClasses(stop, CLASSES.stop)).toBe(true)
      }
    })

    it('moves the stop it hides with the thumb', () => {
      const view = setupFramed({ showStops: true, step: 10 })

      fireEvent.keyDown(view.input, { key: 'ArrowRight' })

      expect(
        stopsIn(view.segments[0], view.track).map(({ centre }) => centre),
      ).toEqual([3, 42, 84, 126, 168])
      expect(
        stopsIn(view.segments[1], view.track).map(({ centre }) => centre),
      ).toEqual([252, 294, 336, 378, 417])
    })

    it('puts the first stop on the inactive part before a range', () => {
      const view = setupFramed({
        defaultValue: RANGE,
        showStops: true,
        step: 10,
        thumbLabels: THUMB_LABELS,
      })
      const [before, active, after] = view.segments

      expect(stopsIn(before, view.track).map(({ centre }) => centre)).toEqual([
        3, 42,
      ])
      expect(stopsIn(active, view.track).map(({ centre }) => centre)).toEqual([
        126, 168, 210,
      ])
      expect(stopsIn(after, view.track).map(({ centre }) => centre)).toEqual([
        294, 336, 378, 417,
      ])
    })

    it('starts the stops from the right, right to left', () => {
      const view = setupFramed(
        { showStops: true, step: 10 },
        { dir: 'rtl', locale: 'he-IL' },
      )
      const right = view.track.getBoundingClientRect().right
      const centres = [...view.segments[0].children].map((stop) => {
        const box = stop.getBoundingClientRect()
        return Math.round(right - (box.left + box.width / 2))
      })

      expect(centres.slice(0, 4)).toEqual([3, 42, 84, 126])
    })

    it('runs the stops up a vertical slider from the bottom', () => {
      const view = setupFramed({
        orientation: 'vertical',
        showStops: true,
        step: 10,
      })
      const length = view.track.getBoundingClientRect().height

      expect(
        stopsIn(view.segments[0], view.track, true).map(({ centre }) => centre),
      ).toEqual([
        3,
        ...[0.1, 0.2, 0.3].map((share) => Math.round(share * length)),
      ])
    })

    it('dims the stops while disabled', () => {
      const view = setupFramed({ isDisabled: true, showStops: true, step: 10 })
      const [active] = view.segments
      const [first] = stopsIn(active, view.track)

      expect(hasClasses(first.stop, CLASSES.stopActiveDisabled)).toBe(true)
    })

    // The accent part is `Highlight` under a forced palette, so its stops
    // take the text colour drawn on it.
    it('keeps the stops apart from their part under forced colours', () => {
      const view = setupFramed({ showStops: true, step: 10 })
      const [first] = stopsIn(view.segments[0], view.track)

      expect(
        declarationsHeld(first.stop, 'forced-colors: active').get(
          'background-color',
        ),
      ).toBe('highlighttext')
    })
  })
})
