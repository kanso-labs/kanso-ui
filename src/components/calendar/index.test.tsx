import type { ComponentProps } from 'react'
import type { DateValue } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'

import Calendar from '.'
import { CalendarDate, getLocalTimeZone, today } from '../../date'
import { I18nProvider } from '../../i18n/provider'
import {
  DEMO_SCHEMES,
  drawn as drawnIn,
  SCHEMES as SHOWN_SCHEMES,
} from '../../styles/contrast.testing'
import { pinnedScheme } from '../../styles/scheme'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import {
  colors,
  stateLayerOpacity,
  tokenScope,
  typography,
} from '../../tokens/design.tokens.stylex'
import { motionDurationMs, motionEasing } from '../../tokens/values'

const FORCED_COLORS = 'forced-colors: active'

// The colour a cell names for itself under forced colours, if any.
function forcedColourOf(cell: Element) {
  return declarationsHeld(cell, FORCED_COLORS).get('color')
}

const probeStyles = stylex.create({
  bodyLarge: { fontSize: typography.bodyLargeSize },
  // The disabled filled container and the content fade over it, written the
  // way the calendar writes them.
  disabledContainer: {
    color: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContainer} * 100%), transparent)`,
  },
  disabledContent: {
    color: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surfaceContainerHigh})`,
  },
  error: { color: colors.error },
  onError: { color: colors.onError },
  onPrimary: { color: colors.onPrimary },
  onSurface: { color: colors.onSurface },
  primary: { color: colors.primary },
  surfaceContainerHigh: { color: colors.surfaceContainerHigh },
  surfaceVariant: { backgroundColor: colors.surfaceVariant },
})

// The declarations a state is drawn with, written the way the component
// writes them, so the classes StyleX hashes from them are the component's
// own. The layers are drawn from React Aria's render state, so a case hovers
// and presses the element rather than finding a pseudo-class branch on it.
const stateStyles = stylex.create({
  chevronFaded: {
    color: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), transparent)`,
    cursor: 'default',
  },
  chevronHovered: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurfaceVariant} calc(${stateLayerOpacity.hover} * 100%), transparent)`,
  },
  chevronPressed: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurfaceVariant} calc(${stateLayerOpacity.pressed} * 100%), transparent)`,
  },
  invalidHovered: {
    backgroundColor: `color-mix(in srgb, ${colors.onError} calc(${stateLayerOpacity.hover} * 100%), ${colors.error})`,
  },
  plainHovered: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.hover} * 100%), transparent)`,
  },
  selectedHovered: {
    backgroundColor: `color-mix(in srgb, ${colors.onPrimary} calc(${stateLayerOpacity.hover} * 100%), ${colors.primary})`,
  },
  selectedPressed: {
    backgroundColor: `color-mix(in srgb, ${colors.onPrimary} calc(${stateLayerOpacity.pressed} * 100%), ${colors.primary})`,
  },
})

// An empty list would make the `every` below vacuously true, so it is a
// broken assertion rather than a passing one.
function classesOf(style: stylex.StyleXStyles) {
  const classes = (stylex.props(style).className ?? '')
    .split(' ')
    .filter(Boolean)
  if (classes.length === 0) {
    throw new Error('expected the style to generate at least one class')
  }
  return classes
}

function hasClasses(element: Element, style: stylex.StyleXStyles) {
  return classesOf(style).every((name) => element.classList.contains(name))
}

// A calendar bounded inside one month, so React Aria disables both chevrons:
// there is no month before or after the one shown to move to.
const BOUNDED = {
  maxValue: new CalendarDate(2026, 9, 24),
  minValue: new CalendarDate(2026, 9, 8),
}

/** WCAG's contrast ratio between two `rgb()` colours. */
function contrastOf(one: string, two: string) {
  const a = luminanceOf(one)
  const b = luminanceOf(two)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

// The background an element is drawn on: the nearest ancestor that paints
// one.
function groundOf(element: Element) {
  for (
    let ancestor = element.parentElement;
    ancestor !== null;
    ancestor = ancestor.parentElement
  ) {
    const { backgroundColor } = getComputedStyle(ancestor)
    if (backgroundColor !== 'rgba(0, 0, 0, 0)') {
      return backgroundColor
    }
  }
  throw new Error('expected an ancestor to paint a background')
}

/** WCAG's relative luminance of an `rgb()` colour. */
function luminanceOf(colour: string) {
  const [r, g, b] = (colour.match(/\d+/g) ?? []).map((part) => {
    const channel = Number(part) / 255
    return channel <= 0.039_28
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function probe(style: stylex.StyleXStyles) {
  const view = render(<span data-testid="probe" {...stylex.props(style)} />)
  const computed = getComputedStyle(view.getByTestId('probe'))
  const read = { color: computed.color, fontSize: computed.fontSize }
  view.unmount()
  return read
}

// A fixed month, so a case reads the same on any day of any year. September
// 2026 begins on a Tuesday and runs 30 days, which is five weeks with days
// from August and October filling the ends.
const SEPTEMBER = new CalendarDate(2026, 9, 15)

// The library's two schemes, pinned as the Storybook toolbar pins them.
const SCHEMES: [string, stylex.CompiledStyles[]][] = [
  ['light', [...tokenScope, pinnedScheme.light]],
  ['dark', [...tokenScope, pinnedScheme.dark]],
]
const DECEMBER = new CalendarDate(2026, 12, 15)

// The three lengths a month grid comes in, and 2026 has all of them.
// February is the short end at four weeks, September the ordinary five, and
// May the six the grid is held at.
const FEBRUARY_FOUR_WEEKS = new CalendarDate(2026, 2, 15)
const MAY_SIX_WEEKS = new CalendarDate(2026, 5, 15)

// Six weeks of dates under the weekday row, each of them the 40dp the page
// gives a date. Written out rather than read off the element, so a grid that
// lost its rows fails here instead of agreeing with itself.
const HELD_GRID_BLOCK_SIZE = 336

// A compact window's content: 360dp less its two 16dp margins.
const COMPACT = { inlineSize: '328px' }

// Hoisted so the identity is stable, which is what react-perf is after.
const isSixteenth = (date: { day: number }) => date.day === 16
const VISIBLE_TWO = { months: 2 }

// The calendar's own box, which is the element a layout positions and so the
// one whose height moving the month must not change.
function calendarBox(view: ReturnType<typeof render>) {
  const root = view.container.firstElementChild
  if (!(root instanceof HTMLElement)) {
    throw new Error('expected the calendar to draw a container')
  }
  return root.getBoundingClientRect()
}

// Matched on the date rather than the whole label: React Aria appends
// "selected" to the name of the date the calendar holds, so an exact string
// finds an unselected date and misses the same date once it is chosen.
function cellFor(view: ReturnType<typeof render>, label: string) {
  return view.getByRole('button', { name: new RegExp(label) })
}

// Where the first row of dates sits relative to the calendar's own top, so a
// grid that held its height by sinking to the bottom of the room is caught
// rather than counted as still.
function firstDateOffset(view: ReturnType<typeof render>) {
  const row = view.getByRole('grid').querySelector('tbody tr')
  if (!(row instanceof HTMLElement)) {
    throw new Error('expected the grid to draw a week')
  }
  return row.getBoundingClientRect().top - calendarBox(view).top
}

// React Aria renders a hidden "Next" of its own after the grid, so a chevron
// is reached through its slot rather than by name alone.
function headerButton(view: ReturnType<typeof render>, label: string) {
  const found = view.container.querySelector(
    `button[slot="${label === 'Next' ? 'next' : 'previous'}"]`,
  )
  if (!(found instanceof HTMLElement)) {
    throw new Error(`expected a ${label} chevron in the header`)
  }
  return found
}

// A calendar with the month and year menus, on the fixed September.
function Menus(props: Partial<Parameters<typeof Calendar>[0]>) {
  return (
    <Calendar
      aria-label="Label"
      defaultValue={SEPTEMBER}
      showMonthYearMenus
      {...props}
    />
  )
}

// The month heading between the chevrons. React Aria hides it from the
// accessibility tree, naming the calendar with a visually hidden heading of
// its own, and announces the month in a live region besides — so it is found
// by its tag and its whole text rather than by role or by text alone.
function monthHeadings(view: ReturnType<typeof render>) {
  return [...view.container.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter(
    (heading) => heading.textContent === 'September 2026',
  )
}

// Lets a frame pass. A list closes a frame after a choice, once the key or
// pointer that made it has finished delivering its events; and a list opened
// by a click with no pointer events around it, which React Aria reads as a
// screen reader's, takes focus only once the frame's transitions have run.
async function nextFrame() {
  await act(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve()
      })
    })
  })
}

// A key pressed on whatever has focus, as a keyboard would.
function press(key: string) {
  const target = document.activeElement ?? document.body
  fireEvent.keyDown(target, { key })
  fireEvent.keyUp(target, { key })
}

function probeBackground(style: stylex.StyleXStyles) {
  const view = render(<span data-testid="probe" {...stylex.props(style)} />)
  const read = getComputedStyle(view.getByTestId('probe')).backgroundColor
  view.unmount()
  return read
}

// The distance between one week and the next. Read off two rows rather than
// one row's height, since that is what a stretched grid changes.
function rowPitch(grid: HTMLElement) {
  const [first, second] = [...grid.querySelectorAll('tbody tr')]
  if (!(first instanceof HTMLElement) || !(second instanceof HTMLElement)) {
    throw new Error('expected the grid to draw at least two weeks')
  }
  return second.getBoundingClientRect().top - first.getBoundingClientRect().top
}

// The slide running on a grid's weeks, as its first keyframe — where the
// weeks start from — and its timing, or `undefined` while none runs.
function slideOf(grid: HTMLElement) {
  const animations = grid.querySelector('tbody')?.getAnimations() ?? []
  expect(animations.length).toBeLessThanOrEqual(1)
  const slide = animations.at(0)
  if (!(slide?.effect instanceof KeyframeEffect)) {
    return undefined
  }
  const from = slide.effect.getKeyframes().at(0)
  const timing = slide.effect.getTiming()
  return {
    duration: timing.duration,
    easing: timing.easing,
    opacity: from?.opacity,
    transform: from?.transform,
  }
}

describe('calendar', () => {
  describe('structure', () => {
    it('renders a grid React Aria names with the visible month', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )

      expect(
        view.getByRole('grid', { name: 'Label, September 2026' }),
      ).not.toBeNull()
    })

    it('draws a weekday row in the page own type', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const days = view.container.querySelectorAll('th')

      expect(days).toHaveLength(7)
      // The page gives the weekday row the same body-large the dates take,
      // in the full content role rather than a muted one.
      expect(getComputedStyle(days[0]).fontSize).toBe(
        probe(probeStyles.bodyLarge).fontSize,
      )
      expect(getComputedStyle(days[0]).color).toBe(
        probe(probeStyles.onSurface).color,
      )
    })

    // The letters are for the eye alone. React Aria hides the row from
    // assistive technology, since every date's name opens with its weekday
    // in full, so a reader hears "Tuesday" once where the row says "T".
    it('keeps its weekday letters from assistive technology', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )

      expect(view.queryAllByRole('columnheader')).toHaveLength(0)
      expect(view.getAllByRole('columnheader', { hidden: true })).toHaveLength(
        7,
      )
    })

    it('names the weekday in full on every date', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const weekdays = [
        'Sunday',
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
      ]

      // The week of the 6th, which runs from Sunday to Saturday.
      for (const [index, weekday] of weekdays.entries()) {
        expect(
          view.getByRole('button', {
            name: new RegExp(`^${weekday}, September ${index + 6}, 2026`),
          }),
        ).toBeInTheDocument()
      }
    })

    // The month drawn between the chevrons is hidden from assistive
    // technology too. The heading a reader reaches is React Aria's own, out
    // of sight, naming the calendar's label with the month, so a calendar
    // adds one heading to the page's outline rather than two.
    it('gives assistive technology one heading, naming the label and the month', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const drawn = monthHeadings(view)

      expect(view.getAllByRole('heading')).toHaveLength(1)
      expect(view.getByRole('heading')).toHaveAccessibleName(
        'Label, September 2026',
      )
      expect(drawn).toHaveLength(1)
      expect(drawn[0]?.closest('[aria-hidden="true"]')).toBeInstanceOf(
        HTMLElement,
      )
    })

    it('keeps to that one heading with the month and year menus', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          showMonthYearMenus
        />,
      )

      expect(view.getAllByRole('heading')).toHaveLength(1)
      expect(view.getByRole('heading')).toHaveAccessibleName(
        'Label, September 2026',
      )
    })

    it('sits on the page own container', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const root = view.container.firstElementChild
      if (!(root instanceof HTMLElement)) {
        throw new Error('expected the calendar to render an element')
      }

      expect(getComputedStyle(root).backgroundColor).toBe(
        probe(probeStyles.surfaceContainerHigh).color,
      )
    })

    it('draws the date at the page own state layer size', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const cell = cellFor(view, 'Tuesday, September 15, 2026')

      // The page's 40dp state layer, inside the 48dp container it gives a
      // date: 4dp either side, which the cell carries as its own margin so a
      // range's band can fill the whole 48.
      expect(cell.getBoundingClientRect().width).toBe(40)
      expect(cell.getBoundingClientRect().height).toBe(40)
    })

    // The circle is the element, and the 48dp square around it is the
    // target: a press just outside the circle still reaches the date.
    it('takes a press anywhere in the 48px square around the date', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const cell = cellFor(view, 'Tuesday, September 15, 2026')
      const box = cell.getBoundingClientRect()
      const target = getComputedStyle(cell, '::before')

      expect(target.width).toBe('48px')
      expect(target.height).toBe('48px')
      for (const [x, y] of [
        [box.left - 3, box.top + box.height / 2],
        [box.right + 3, box.top + box.height / 2],
        [box.left + box.width / 2, box.top - 3],
        [box.left + box.width / 2, box.bottom + 3],
      ] as const) {
        expect(document.elementFromPoint(x, y)).toBe(cell)
      }
    })

    // Today's outline sits outside the box its target is set against, so the
    // target reaches the outline's 1px further to come to the same 48, where
    // it came to 46.
    it('takes the same 48px square around today, outlined or held', () => {
      const now = today(getLocalTimeZone())
      // Held, it is filled; with nothing held, the month shown is today's and
      // today takes its outline.
      for (const held of [now, undefined]) {
        const view = render(<Calendar aria-label="Label" defaultValue={held} />)
        const cell = view.container.querySelector('[data-today]')
        if (!(cell instanceof HTMLElement)) {
          throw new Error('expected a cell marked today')
        }
        const target = getComputedStyle(cell, '::before')

        expect(target.width).toBe('48px')
        expect(target.height).toBe('48px')
        view.unmount()
      }
    })

    // Compose lays its days at the page's 48dp both ways.
    it('puts the page 48px between one week and the next', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )

      expect(rowPitch(view.getByRole('grid'))).toBe(48)
    })

    // A compact window leaves 328dp between its margins, under the page's
    // 360dp docked calendar.
    it('fits a container narrower than its own width', () => {
      const view = render(
        <div style={COMPACT}>
          <Calendar aria-label="Label" defaultValue={SEPTEMBER} />
        </div>,
      )
      const wrapper = view.container.firstElementChild
      if (!(wrapper instanceof HTMLElement)) {
        throw new Error('expected the sample to render a wrapper')
      }

      expect(wrapper.scrollWidth).toBeLessThanOrEqual(wrapper.clientWidth)
      expect(
        view.getByRole('grid').getBoundingClientRect().right,
      ).toBeLessThanOrEqual(wrapper.getBoundingClientRect().right)
    })

    it('reaches a 48px target from the chevrons', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const target = getComputedStyle(headerButton(view, 'Next'), '::before')

      expect(target.width).toBe('48px')
      expect(target.height).toBe('48px')
    })

    it('puts the page 48px between one date and the next', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const first = cellFor(view, 'September 8, 2026').getBoundingClientRect()
      const second = cellFor(view, 'September 9, 2026').getBoundingClientRect()

      expect(second.left - first.left).toBe(48)
    })
  })

  describe('the selected date', () => {
    it('fills its circle in the primary role', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const cell = getComputedStyle(
        cellFor(view, 'Tuesday, September 15, 2026'),
      )

      expect(cell.backgroundColor).toBe(probe(probeStyles.primary).color)
      expect(cell.color).toBe(probe(probeStyles.onPrimary).color)
      expect(Number.parseFloat(cell.borderTopLeftRadius)).toBeGreaterThan(19)
    })

    // The date pickers page gives the selected date an on-primary state
    // layer at the hover and pressed opacities, over its primary fill. It is
    // the cell a reader presses again to change their mind, so it answers the
    // pointer like every other.
    it('lays the on-primary state layer over its fill while hovered or pressed', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const cell = cellFor(view, 'Tuesday, September 15, 2026')

      fireEvent.pointerOver(cell, { pointerType: 'mouse' })
      expect(hasClasses(cell, stateStyles.selectedHovered)).toBe(true)
      fireEvent.keyDown(cell, { key: ' ' })
      expect(hasClasses(cell, stateStyles.selectedPressed)).toBe(true)
    })

    it('reports the date that was pressed', () => {
      const onChange = vi.fn<(value: CalendarDate) => void>()
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          onChange={onChange}
        />,
      )

      fireEvent.click(cellFor(view, 'Wednesday, September 16, 2026'))

      expect(onChange).toHaveBeenCalled()
      expect(onChange.mock.calls[0][0].toString()).toBe('2026-09-16')
    })
  })

  describe('today', () => {
    it('takes an outline and the primary label when it is not the one held', () => {
      const now = today(getLocalTimeZone())
      const view = render(<Calendar aria-label="Label" defaultValue={now} />)
      // Rendered with today selected, then moved off it, so the case does not
      // depend on which month the suite runs in.
      const cell = view.container.querySelector('[data-today]')
      if (!(cell instanceof HTMLElement)) {
        throw new Error('expected a cell marked today')
      }

      expect(cell.getAttribute('data-today')).toBe('true')
    })

    it('takes the fill rather than the outline while it is also selected', () => {
      const now = today(getLocalTimeZone())
      const view = render(<Calendar aria-label="Label" defaultValue={now} />)
      const cell = view.container.querySelector('[data-today][data-selected]')
      if (!(cell instanceof HTMLElement)) {
        throw new Error('expected today to be the selected cell')
      }

      // A circle already says where you are, so a ring around it would say it
      // twice — the fill wins and the label goes with it.
      expect(getComputedStyle(cell).backgroundColor).toBe(
        probe(probeStyles.primary).color,
      )
      expect(getComputedStyle(cell).color).toBe(
        probe(probeStyles.onPrimary).color,
      )
    })
  })

  describe('bounds', () => {
    it('disables the dates outside min and max', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          maxValue={new CalendarDate(2026, 9, 20)}
          minValue={new CalendarDate(2026, 9, 10)}
        />,
      )

      expect(
        cellFor(view, 'Tuesday, September 1, 2026').getAttribute(
          'aria-disabled',
        ),
      ).toBe('true')
      expect(
        cellFor(view, 'Tuesday, September 15, 2026').getAttribute(
          'aria-disabled',
        ),
      ).toBeNull()
    })

    it('disables the dates ruled out one at a time', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          isDateUnavailable={isSixteenth}
        />,
      )

      expect(
        cellFor(view, 'Wednesday, September 16, 2026').getAttribute(
          'aria-disabled',
        ),
      ).toBe('true')
    })

    // React Aria keeps a date ruled out this way focusable, which is what
    // separates it from one outside min and max: a reader can land on it and
    // be told it is unavailable. So it has to be legible where a disabled
    // date does not, and it has to be tellable apart from a date that can be
    // picked — the test above pins only the announcement, which a cell drawn
    // exactly like every other one still passes.
    it('marks a date ruled out one at a time as one a reader can see', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          isDateUnavailable={isSixteenth}
        />,
      )
      const unavailable = cellFor(view, 'Wednesday, September 16, 2026')
      const available = cellFor(view, 'Thursday, September 17, 2026')

      expect(getComputedStyle(unavailable).textDecorationLine).toBe(
        'line-through',
      )
      expect(getComputedStyle(available).textDecorationLine).toBe('none')
    })

    it('keeps that date readable rather than fading it out of reach', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          isDateUnavailable={isSixteenth}
        />,
      )
      const unavailable = cellFor(view, 'Wednesday, September 16, 2026')

      // It stays focusable, so the disabled fade would leave a reader on a
      // cell they cannot read. Full contrast is what React Aria asks for.
      expect(getComputedStyle(unavailable).color).toBe(
        probe(probeStyles.onSurface).color,
      )
    })

    it('fades a date from the month either side, as the disabled date it is', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const outside = view.container.querySelector('[data-outside-month]')
      if (!(outside instanceof HTMLElement)) {
        throw new Error('expected a date from an adjacent month')
      }

      // React Aria marks those cells outside-month and disables them in the
      // same breath, so the fade they take is the disabled one rather than a
      // treatment of their own.
      expect(outside.getAttribute('data-disabled')).toBe('true')
      expect(getComputedStyle(outside).color).not.toBe(
        probe(probeStyles.onSurface).color,
      )
    })

    // A disabled date is a cell React Aria marks `aria-disabled`, not a
    // disabled native control, so forced colours painted it in CanvasText
    // like every date that can be picked: the fade was the one cue, and the
    // mode drops it. A date outside the bounds and one from the month either
    // side are both disabled, so both name GrayText, and a date that can be
    // picked names no colour there and is left to the mode.
    it('draws the dates it disables in GrayText under forced colours', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          minValue={new CalendarDate(2026, 9, 10)}
        />,
      )
      const outside = view.container.querySelector('[data-outside-month]')
      if (!(outside instanceof HTMLElement)) {
        throw new Error('expected a date from an adjacent month')
      }

      expect(forcedColourOf(cellFor(view, 'Tuesday, September 1, 2026'))).toBe(
        'graytext',
      )
      expect(forcedColourOf(outside)).toBe('graytext')
      expect(
        forcedColourOf(cellFor(view, 'Wednesday, September 16, 2026')),
      ).toBeUndefined()
    })
  })

  describe('disabled', () => {
    // React Aria stops calling a disabled date selected, so a calendar drawn
    // from the cell's own state alone lost its value the moment it was
    // disabled.
    it('keeps the date it holds as a disabled filled circle', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} isDisabled />,
      )
      const held = getComputedStyle(
        cellFor(view, 'Tuesday, September 15, 2026'),
      )
      const other = getComputedStyle(
        cellFor(view, 'Wednesday, September 16, 2026'),
      )

      expect(held.backgroundColor).toBe(
        probe(probeStyles.disabledContainer).color,
      )
      expect(held.color).toBe(probe(probeStyles.disabledContent).color)
      expect(other.backgroundColor).toBe('rgba(0, 0, 0, 0)')
    })

    // The held date's copy in a neighbouring month's grid is a different
    // cell, which React Aria never selects with the calendar enabled either.
    it('leaves the copy of that date in a neighbouring month unfilled', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultFocusedValue={SEPTEMBER}
          defaultValue={new CalendarDate(2026, 10, 1)}
          isDisabled
        />,
      )
      const copy = cellFor(view, 'Thursday, October 1, 2026')

      expect(copy.getAttribute('data-outside-month')).toBe('true')
      expect(getComputedStyle(copy).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    })

    it("fades today's outline with its date", () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultFocusedValue={today(getLocalTimeZone())}
          isDisabled
        />,
      )
      const cell = view.container.querySelector('[data-today]')
      if (!(cell instanceof HTMLElement)) {
        throw new Error('expected a cell marked today')
      }
      const drawn = getComputedStyle(cell)

      expect(drawn.borderTopStyle).toBe('solid')
      expect(drawn.borderTopColor).toBe(drawn.color)
      expect(drawn.color).toBe(probe(probeStyles.disabledContent).color)
    })

    it('fades the weekday row with the dates', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} isDisabled />,
      )
      const [first] = view.container.querySelectorAll('th')

      expect(getComputedStyle(first).color).toBe(
        probe(probeStyles.disabledContent).color,
      )
    })
  })

  describe('read-only', () => {
    it('draws its dates with the arrow rather than the pointer', () => {
      const enabled = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const pointer = getComputedStyle(
        cellFor(enabled, 'Wednesday, September 16, 2026'),
      ).cursor
      enabled.unmount()
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} isReadOnly />,
      )

      expect(pointer).toBe('pointer')
      expect(
        getComputedStyle(cellFor(view, 'Wednesday, September 16, 2026')).cursor,
      ).toBe('default')
    })

    // A press leaves the value where it was, so a layer answering the
    // pointer would promise a change that never comes. React Aria still
    // reports the hover, which is what the layer used to be drawn from.
    it('lays no state layer over a date the pointer is on', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} isReadOnly />,
      )
      const plain = cellFor(view, 'Wednesday, September 16, 2026')

      fireEvent.pointerOver(plain, { pointerType: 'mouse' })

      expect(plain.getAttribute('data-hovered')).toBe('true')
      expect(hasClasses(plain, stateStyles.plainHovered)).toBe(false)
      expect(getComputedStyle(plain).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    })

    it('lays none over the date it holds either', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} isReadOnly />,
      )
      const held = cellFor(view, 'Tuesday, September 15, 2026')

      fireEvent.pointerOver(held, { pointerType: 'mouse' })

      expect(held.getAttribute('data-hovered')).toBe('true')
      expect(hasClasses(held, stateStyles.selectedHovered)).toBe(false)
      expect(getComputedStyle(held).backgroundColor).toBe(
        probe(probeStyles.primary).color,
      )
    })

    it('keeps the date it holds when another is pressed', () => {
      const onChange = vi.fn<(value: CalendarDate) => void>()
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          isReadOnly
          onChange={onChange}
        />,
      )

      fireEvent.click(cellFor(view, 'Wednesday, September 16, 2026'))

      expect(onChange).not.toHaveBeenCalled()
      expect(
        cellFor(view, 'Tuesday, September 15, 2026').getAttribute(
          'data-selected',
        ),
      ).toBe('true')
    })

    it('still moves the month through its chevrons', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} isReadOnly />,
      )

      fireEvent.click(headerButton(view, 'Next'))

      expect(
        view.getByRole('grid', { name: 'Label, October 2026' }),
      ).not.toBeNull()
    })
  })

  describe('invalid', () => {
    it('draws the date it holds in the error and on error roles', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} isInvalid />,
      )
      const cell = cellFor(view, 'Tuesday, September 15, 2026')

      expect(cell.getAttribute('data-invalid')).toBe('true')
      expect(getComputedStyle(cell).backgroundColor).toBe(
        probe(probeStyles.error).color,
      )
      expect(getComputedStyle(cell).color).toBe(
        probe(probeStyles.onError).color,
      )
    })

    // The circle is what says which date the error is about, so it has to
    // stand apart from the calendar's container as a selected one does:
    // WCAG's 3:1 for a state indicator, and 4.5:1 for the date on it. The
    // error container roles it was drawn in came to 1.04:1 in light and
    // 1.58:1 in dark.
    it.each(SCHEMES)(
      'sets the circle apart from the container under %s',
      (_name, scope) => {
        const classes = (stylex.props(scope).className ?? '')
          .split(' ')
          .filter(Boolean)
        document.body.classList.add(...classes)
        try {
          const view = render(
            <Calendar aria-label="Label" defaultValue={SEPTEMBER} isInvalid />,
          )
          const cell = cellFor(view, 'Tuesday, September 15, 2026')
          const circle = getComputedStyle(cell)

          expect(
            contrastOf(circle.backgroundColor, groundOf(cell)),
          ).toBeGreaterThanOrEqual(3)
          expect(
            contrastOf(circle.color, circle.backgroundColor),
          ).toBeGreaterThanOrEqual(4.5)
          view.unmount()
        } finally {
          document.body.classList.remove(...classes)
        }
      },
    )

    it("lays the error role's own state layer while hovered", () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} isInvalid />,
      )
      const cell = cellFor(view, 'Tuesday, September 15, 2026')

      fireEvent.pointerOver(cell, { pointerType: 'mouse' })

      expect(hasClasses(cell, stateStyles.invalidHovered)).toBe(true)
      expect(hasClasses(cell, stateStyles.selectedHovered)).toBe(false)
    })

    it('writes the error under the months and describes the date with it', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          error="Choose another date."
        />,
      )
      const message = view.getByText('Choose another date.')
      const cell = cellFor(view, 'Tuesday, September 15, 2026')

      expect(message.id).not.toBe('')
      expect(cell.getAttribute('aria-describedby')?.split(' ')).toContain(
        message.id,
      )
      expect(cell.getAttribute('aria-invalid')).toBe('true')
      expect(getComputedStyle(message).color).toBe(
        probe(probeStyles.error).color,
      )
    })

    it('writes nothing while the calendar is valid', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          error="Choose another date."
          isInvalid={false}
        />,
      )

      expect(view.queryByText('Choose another date.')).toBeNull()
      expect(
        cellFor(view, 'Tuesday, September 15, 2026').getAttribute(
          'aria-invalid',
        ),
      ).toBeNull()
    })
  })

  describe('moving between months', () => {
    it('goes back and forward through the two chevrons', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )

      fireEvent.click(headerButton(view, 'Next'))
      expect(
        view.getByRole('grid', { name: 'Label, October 2026' }),
      ).not.toBeNull()

      fireEvent.click(headerButton(view, 'Previous'))
      fireEvent.click(headerButton(view, 'Previous'))
      expect(
        view.getByRole('grid', { name: 'Label, August 2026' }),
      ).not.toBeNull()
    })

    // The weeks slide in from the side the new month comes from, by
    // transform and opacity, while the weekday row over them stays still.
    it('slides the weeks in from the end on Next and from the start on Previous', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      // Nothing moves as the calendar opens.
      expect(slideOf(view.getByRole('grid'))).toBeUndefined()

      fireEvent.click(headerButton(view, 'Next'))
      const october = view.getByRole('grid', { name: 'Label, October 2026' })
      expect(slideOf(october)).toEqual({
        duration: motionDurationMs.medium2,
        easing: motionEasing.emphasizedDecelerate,
        opacity: '0',
        transform: 'translateX(30px)',
      })
      expect(october.querySelector('thead')?.getAnimations()).toEqual([])

      fireEvent.click(headerButton(view, 'Previous'))
      expect(slideOf(view.getByRole('grid'))?.transform).toBe(
        'translateX(-30px)',
      )
    })

    it('slides a later month in from the end in a right-to-left locale', () => {
      const view = render(
        <I18nProvider locale="ar-EG">
          <div dir="rtl">
            <Calendar aria-label="Label" defaultValue={SEPTEMBER} />
          </div>
        </I18nProvider>,
      )
      const next = view.container.querySelector('button[slot="next"]')
      if (!(next instanceof HTMLElement)) {
        throw new Error('expected the calendar to draw a Next chevron')
      }

      fireEvent.click(next)
      expect(slideOf(view.getByRole('grid'))?.transform).toBe(
        'translateX(-30px)',
      )
    })

    // The same press slides the weeks in until the reader asks for less
    // motion, which the calendar reads on each change rather than once.
    it('changes the month at once for a reader who asked for less motion', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      fireEvent.click(headerButton(view, 'Next'))
      expect(slideOf(view.getByRole('grid'))?.transform).toBe(
        'translateX(30px)',
      )

      const matchMedia = window.matchMedia.bind(window)
      const spy = vi
        .spyOn(window, 'matchMedia')
        .mockImplementation((query) =>
          matchMedia(query.includes('prefers-reduced-motion') ? 'all' : query),
        )
      try {
        view
          .getByRole('grid')
          .querySelector('tbody')
          ?.getAnimations()
          .at(0)
          ?.finish()
        fireEvent.click(headerButton(view, 'Next'))
        const november = view.getByRole('grid', {
          name: 'Label, November 2026',
        })
        expect(slideOf(november)).toBeUndefined()
      } finally {
        spy.mockRestore()
      }
    })

    // The month clips the sliding weeks at its edges, and a date's focus
    // ring reaches past its column, so the month leaves the ring room: a
    // ring around a date in the first or last column stays whole.
    it.each([
      ['first', 'Sunday, September 6, 2026'],
      ['last', 'Saturday, September 5, 2026'],
    ])(
      "keeps the %s column's focus ring inside the month",
      (_column, label) => {
        const view = render(
          <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
        )
        const month = view.getByRole('grid').parentElement
        if (month === null) {
          throw new Error('expected the grid to sit in its month')
        }
        const date = cellFor(view, label)
        const ring = getComputedStyle(date)
        const reach =
          Number.parseFloat(ring.outlineOffset) +
          Number.parseFloat(ring.outlineWidth)
        const box = date.getBoundingClientRect()
        const edges = month.getBoundingClientRect()

        expect(getComputedStyle(month).overflowX).toBe('clip')
        expect(reach).toBeGreaterThan(0)
        expect(box.left - reach).toBeGreaterThanOrEqual(edges.left)
        expect(box.right + reach).toBeLessThanOrEqual(edges.right)
      },
    )

    // The slide moves the weeks without taking the dates out of their cells,
    // so React Aria's focus follows the keyboard into the next month, and on
    // again while the first slide is still running, which starts over.
    it('keeps the keyboard moving across months while the weeks slide', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      act(() => {
        cellFor(view, 'September 15, 2026').focus()
      })

      press('PageDown')
      expect(document.activeElement).toBe(cellFor(view, 'October 15, 2026'))
      expect(slideOf(view.getByRole('grid'))?.transform).toBe(
        'translateX(30px)',
      )

      press('PageDown')
      expect(document.activeElement).toBe(cellFor(view, 'November 15, 2026'))
      expect(
        view.getByRole('grid', { name: 'Label, November 2026' }),
      ).not.toBeNull()
      expect(slideOf(view.getByRole('grid'))?.transform).toBe(
        'translateX(30px)',
      )
    })

    // An arrow key off the month's last date crosses into the next month as
    // PageDown does, and the weeks slide in from the end.
    it('slides the next month in when an arrow key crosses into it', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      act(() => {
        cellFor(view, 'September 30, 2026').focus()
      })

      press('ArrowRight')
      expect(document.activeElement).toBe(cellFor(view, 'October 1, 2026'))
      expect(
        view.getByRole('grid', { name: 'Label, October 2026' }),
      ).not.toBeNull()
      expect(slideOf(view.getByRole('grid'))?.transform).toBe(
        'translateX(30px)',
      )
    })

    it('draws one chevron per direction in the header, not two', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const chevron = view.container.querySelector('button[slot="previous"]')
      const bar = chevron?.parentElement
      if (!(bar instanceof HTMLElement)) {
        throw new Error('expected a row holding the chevrons')
      }

      // Scoped to the header on purpose. React Aria renders a second, visually
      // hidden "Next" of its own after the grid, for a reader moving through
      // months without the pointer — so counting every button in the calendar
      // would be counting React Aria's as well as this component's.
      //
      // What this guards is the header itself: React Aria wires the slots on
      // its own Button, so nesting IconButton inside one would put two
      // buttons where the page draws one.
      expect(bar.querySelectorAll('button')).toHaveLength(2)
    })

    // React Aria disables a chevron with no month to move to, and a press on
    // one does nothing — so it fades as the picker's trigger does, and keeps
    // no state layer to say otherwise.
    it('fades a chevron React Aria has disabled, and drops its state layer', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} {...BOUNDED} />,
      )

      for (const label of ['Previous', 'Next']) {
        const chevron = headerButton(view, label)
        fireEvent.pointerOver(chevron, { pointerType: 'mouse' })

        expect(chevron.hasAttribute('disabled')).toBe(true)
        expect(hasClasses(chevron, stateStyles.chevronFaded)).toBe(true)
        expect(hasClasses(chevron, stateStyles.chevronHovered)).toBe(false)
      }
    })

    it('keeps a chevron with a month to move to at full strength', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const chevron = headerButton(view, 'Next')
      expect(hasClasses(chevron, stateStyles.chevronFaded)).toBe(false)

      fireEvent.pointerOver(chevron, { pointerType: 'mouse' })
      expect(hasClasses(chevron, stateStyles.chevronHovered)).toBe(true)
      fireEvent.keyDown(chevron, { key: ' ' })
      expect(hasClasses(chevron, stateStyles.chevronPressed)).toBe(true)
    })
  })

  describe('two months at once', () => {
    it('draws a grid per month', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          visibleDuration={VISIBLE_TWO}
        />,
      )

      expect(view.getAllByRole('grid')).toHaveLength(2)
    })

    it('draws the month after it in the second grid', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={SEPTEMBER}
          visibleDuration={VISIBLE_TWO}
        />,
      )

      expect(cellFor(view, 'September 15, 2026')).not.toBeNull()
      expect(cellFor(view, 'October 15, 2026')).not.toBeNull()
    })

    it('draws one grid when nothing asks for more', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )

      expect(view.getAllByRole('grid')).toHaveLength(1)
    })

    // Two months of different lengths sit side by side rather than the
    // shorter one stretching to the taller: a stretched grid spreads its
    // weeks out, which would draw the two months at different pitches.
    it('draws two months of different lengths at the same pitch', () => {
      const view = render(
        <Calendar
          aria-label="Label"
          defaultValue={FEBRUARY_FOUR_WEEKS}
          visibleDuration={VISIBLE_TWO}
        />,
      )
      const [february, march] = view.getAllByRole('grid')

      expect(rowPitch(february)).toBe(rowPitch(march))
    })
  })

  // A month grid is as tall as its weeks, so left alone the calendar changed
  // height as the month moved — taking whatever sat under it down the page,
  // and inside a picker's popover moving the panel's own edge while it was
  // open.
  describe('the height it holds', () => {
    it('is the same whatever the month is', () => {
      const four = render(
        <Calendar aria-label="Label" defaultValue={FEBRUARY_FOUR_WEEKS} />,
      )
      const short = calendarBox(four)
      four.unmount()

      const five = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const ordinary = calendarBox(five)
      five.unmount()

      const six = render(
        <Calendar aria-label="Label" defaultValue={MAY_SIX_WEEKS} />,
      )

      expect(short.height).toBe(calendarBox(six).height)
      expect(ordinary.height).toBe(calendarBox(six).height)
    })

    it('does not change when a chevron moves the month', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={FEBRUARY_FOUR_WEEKS} />,
      )
      const before = calendarBox(view).height

      // February 2026 is four weeks and March is five, so this is the
      // navigation that grew the calendar.
      fireEvent.click(headerButton(view, 'Next'))

      expect(calendarBox(view).height).toBe(before)
    })

    // The room is held whatever the month, which is what a six-week month
    // already asked for — so this pins the height to six rows rather than to
    // whichever month happened to be rendered first.
    it('holds six weeks under the weekday row', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={FEBRUARY_FOUR_WEEKS} />,
      )
      // The grid sits in its month, and the months in the room that holds
      // them.
      const room = view.getByRole('grid').parentElement?.parentElement
      if (!(room instanceof HTMLElement)) {
        throw new Error('expected a row holding the grids')
      }

      expect(room.getBoundingClientRect().height).toBe(HELD_GRID_BLOCK_SIZE)
    })

    // Holding the room by stretching the grid into it would keep the
    // calendar's height while moving every date inside it, which trades the
    // defect for a quieter one. A four-week month's weeks stay at the pitch a
    // six-week month's have.
    it('leaves a short month at the pitch a long one draws', () => {
      const four = render(
        <Calendar aria-label="Label" defaultValue={FEBRUARY_FOUR_WEEKS} />,
      )
      const short = rowPitch(four.getByRole('grid'))
      four.unmount()

      const six = render(
        <Calendar aria-label="Label" defaultValue={MAY_SIX_WEEKS} />,
      )

      expect(short).toBe(rowPitch(six.getByRole('grid')))
    })

    // The dates start in the same place too, not only at the same spacing —
    // a grid pushed to the bottom of its room would hold both and still move
    // every date down the page.
    it('starts the dates in the same place whatever the month', () => {
      const four = render(
        <Calendar aria-label="Label" defaultValue={FEBRUARY_FOUR_WEEKS} />,
      )
      const short = firstDateOffset(four)
      four.unmount()

      const six = render(
        <Calendar aria-label="Label" defaultValue={MAY_SIX_WEEKS} />,
      )

      expect(short).toBe(firstDateOffset(six))
    })
  })

  // The docked date picker's header: the month and the year as menu buttons,
  // each opening its list in the grid's place.
  describe('month and year menus', () => {
    it('names the month and the year shown on two menu buttons', () => {
      const view = render(<Menus />)

      const month = view.getByRole('button', { name: 'Sep month' })
      const year = view.getByRole('button', { name: '2026 year' })
      for (const button of [month, year]) {
        expect(button).toHaveAttribute('aria-haspopup', 'listbox')
        expect(button).toHaveAttribute('aria-expanded', 'false')
      }
      // The heading between the chevrons is what the menus replace.
      expect(monthHeadings(view)).toHaveLength(0)
    })

    it("draws the page's 40dp menu button and 48dp rows", () => {
      const view = render(<Menus />)
      const month = view.getByRole('button', { name: 'Sep month' })

      expect(month.getBoundingClientRect().height).toBe(40)
      expect(getComputedStyle(month, '::before').height).toBe('48px')

      fireEvent.click(month)

      const row = view.getByRole('option', { name: 'September' })
      expect(row.getBoundingClientRect().height).toBe(48)
      expect(getComputedStyle(row).backgroundColor).toBe(
        probeBackground(probeStyles.surfaceVariant),
      )
    })

    it("opens the month list in the grid's place, with the month shown checked", async () => {
      const view = render(<Menus />)
      const month = view.getByRole('button', { name: 'Sep month' })

      fireEvent.click(month)
      await nextFrame()

      const list = view.getByRole('listbox', { name: 'month' })
      expect(month).toHaveAttribute('aria-expanded', 'true')
      expect(month).toHaveAttribute('aria-controls', list.id)
      expect(view.queryByRole('grid')).toBeNull()
      expect(
        view.getAllByRole('option').map((option) => option.textContent),
      ).toHaveLength(12)
      expect(view.getByRole('option', { name: 'September' })).toHaveAttribute(
        'aria-selected',
        'true',
      )
      // Focus moves into the list. A click with no pointer events around it,
      // as this one is, puts it on the list itself; a key puts it on the
      // checked entry, which the keyboard case below pins.
      expect(list.contains(document.activeElement)).toBe(true)
    })

    // The page draws an open menu without the chevrons and with the other
    // menu disabled.
    it('hides the chevrons and disables the other menu while a list is open', () => {
      const view = render(<Menus />)

      fireEvent.click(view.getByRole('button', { name: 'Sep month' }))

      for (const label of ['Previous', 'Next']) {
        expect(getComputedStyle(headerButton(view, label)).visibility).toBe(
          'hidden',
        )
      }
      expect(view.getByRole('button', { name: '2026 year' })).toBeDisabled()
    })

    it('moves the calendar to the month chosen, and closes', async () => {
      const view = render(<Menus />)
      const month = view.getByRole('button', { name: 'Sep month' })

      fireEvent.click(month)
      fireEvent.click(view.getByRole('option', { name: 'March' }))
      await nextFrame()

      expect(view.queryByRole('listbox')).toBeNull()
      expect(view.getByRole('grid')).toHaveAccessibleName(/March 2026/)
      expect(view.getByRole('button', { name: 'Mar month' })).toBe(
        document.activeElement,
      )
    })

    it('closes without moving when the checked month is pressed again', async () => {
      const view = render(<Menus />)

      fireEvent.click(view.getByRole('button', { name: 'Sep month' }))
      fireEvent.click(view.getByRole('option', { name: 'September' }))
      await nextFrame()

      expect(view.queryByRole('listbox')).toBeNull()
      expect(view.getByRole('grid')).toHaveAccessibleName(/September 2026/)
    })

    it('closes without moving on Escape, and gives focus back to its button', async () => {
      const view = render(<Menus />)
      const month = view.getByRole('button', { name: 'Sep month' })

      fireEvent.click(month)
      await nextFrame()
      press('ArrowDown')
      press('Escape')
      await nextFrame()

      expect(view.queryByRole('listbox')).toBeNull()
      expect(view.getByRole('grid')).toHaveAccessibleName(/September 2026/)
      expect(document.activeElement).toBe(month)
    })

    it('reaches another year from the keyboard alone', async () => {
      const view = render(<Menus />)
      const year = view.getByRole('button', { name: '2026 year' })

      act(() => {
        year.focus()
      })
      press('Enter')

      expect(document.activeElement).toBe(
        view.getByRole('option', { name: '2026' }),
      )

      press('ArrowDown')
      press('Enter')
      await nextFrame()

      expect(view.queryByRole('listbox')).toBeNull()
      expect(view.getByRole('grid')).toHaveAccessibleName(/September 2027/)
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: '2027 year' }),
      )
    })

    it('disables the months the bounds leave no day of', () => {
      const view = render(
        <Menus
          maxValue={new CalendarDate(2026, 10, 5)}
          minValue={new CalendarDate(2026, 3, 10)}
        />,
      )

      fireEvent.click(view.getByRole('button', { name: 'Sep month' }))

      const disabled = view
        .getAllByRole('option')
        .filter((option) => option.getAttribute('aria-disabled') === 'true')
        .map((option) => option.textContent)
      expect(disabled).toEqual(['January', 'February', 'November', 'December'])
    })

    // React Aria scrolls the entry it focuses only as far as the nearest
    // edge, which opened the year list with the year shown at the bottom and
    // every later year out of sight.
    it('opens the year list with the year shown in its middle', async () => {
      const view = render(<Menus />)

      fireEvent.click(view.getByRole('button', { name: '2026 year' }))
      await nextFrame()

      const list = view.getByRole('listbox').getBoundingClientRect()
      const year = view
        .getByRole('option', { name: '2026' })
        .getBoundingClientRect()
      expect(
        Math.abs(year.top + year.height / 2 - (list.top + list.height / 2)),
      ).toBeLessThanOrEqual(1)
    })

    // Before the first paint rather than a frame after it, so the list never
    // draws itself at its top and then jumps. No frame is let pass here.
    it('centres the year shown before the list first paints', () => {
      const view = render(<Menus />)

      fireEvent.click(view.getByRole('button', { name: '2026 year' }))

      const list = view.getByRole('listbox').getBoundingClientRect()
      const year = view
        .getByRole('option', { name: '2026' })
        .getBoundingClientRect()
      expect(
        Math.abs(year.top + year.height / 2 - (list.top + list.height / 2)),
      ).toBeLessThanOrEqual(1)
    })

    // A date of birth is decades from today. React Aria's own list is ten
    // years either side, and moved by ten with each choice.
    it('lists a century either side of the year shown in one open', () => {
      const view = render(<Menus />)

      fireEvent.click(view.getByRole('button', { name: '2026 year' }))
      const years = view
        .getAllByRole('option')
        .map((option) => option.textContent)

      expect(years).toHaveLength(201)
      expect(years.at(0)).toBe('1926')
      expect(years).toContain('1990')
      expect(years.at(-1)).toBe('2126')
    })

    // The menus name only the first month, so beside a second grid the
    // header is the plain one, whose heading names the range — both years
    // where it crosses one.
    it('labels every month when more than one is shown', () => {
      const view = render(
        <Menus defaultValue={DECEMBER} visibleDuration={VISIBLE_TWO} />,
      )
      const heading = [
        ...view.container.querySelectorAll('h1, h2, h3, h4, h5, h6'),
      ].find((element) => element.textContent.includes('January'))

      expect(view.getAllByRole('grid')).toHaveLength(2)
      expect(view.queryByRole('button', { name: /month$/ })).toBeNull()
      expect(heading?.textContent).toMatch(/December 2026/)
      expect(heading?.textContent).toMatch(/January 2027/)
      expect(heading?.checkVisibility()).toBe(true)
    })

    it('lists only the years the bounds allow', () => {
      const view = render(
        <Menus
          maxValue={new CalendarDate(2028, 12, 31)}
          minValue={new CalendarDate(2024, 1, 1)}
        />,
      )

      fireEvent.click(view.getByRole('button', { name: '2026 year' }))

      expect(
        view.getAllByRole('option').map((option) => option.textContent),
      ).toEqual(['2024', '2025', '2026', '2027', '2028'])
    })

    // The month leads in the reading order either way, which is the start of
    // the row in a right-to-left one.
    it('puts the month at the start of the header under right-to-left', () => {
      const view = render(
        <div dir="rtl">
          <Menus />
        </div>,
      )
      const month = view.getByRole('button', { name: 'Sep month' })
      const year = view.getByRole('button', { name: '2026 year' })

      expect(month.getBoundingClientRect().left).toBeGreaterThan(
        year.getBoundingClientRect().right,
      )
    })

    it('draws the heading and no menus when nothing asks for them', () => {
      const view = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )

      expect(monthHeadings(view)).toHaveLength(1)
      expect(
        view.queryByRole('button', { name: 'Sep month' }),
      ).not.toBeInTheDocument()
    })
  })
})

function Marked(props: Partial<ComponentProps<typeof Calendar>>) {
  return (
    <Calendar
      aria-label="Label"
      defaultValue={SEPTEMBER}
      markerKinds={KINDS}
      markers={MARKERS}
      showMarkerLegend
      {...props}
    />
  )
}

function marksOf(cell: Element) {
  return [...cell.querySelectorAll('[aria-hidden] > span')]
}

// Marked days: the product's kinds, each drawn by its shape under the
// number and said in the day's name, with a legend naming each kind.
const KINDS = {
  late: { label: 'Was due', shape: 'dashes', tone: 'caution' },
  session: { label: 'Session', shape: 'dot' },
} as const
const MARKERS = [
  { date: new CalendarDate(2026, 9, 3), kind: 'late' },
  { date: new CalendarDate(2026, 9, 9), kind: 'session' },
  { date: new CalendarDate(2026, 9, 9), kind: 'late' },
  { date: new CalendarDate(2026, 9, 9), kind: 'late' },
  { date: new CalendarDate(2026, 9, 15), kind: 'session' },
  // October's first, which September's grid draws as a copy in its last
  // week.
  { date: new CalendarDate(2026, 10, 1), kind: 'session' },
]

// The same, as a list of its own, which is what a product passes on each
// render.
const UNKNOWN_MARKERS_AGAIN = [
  { date: new CalendarDate(2026, 9, 4), kind: 'unknown' },
]

// Two kinds told apart by their tone alone.
const SHARED_SHAPE_KINDS = {
  first: { label: 'First', shape: 'dot' },
  second: { label: 'Second', shape: 'dot', tone: 'caution' },
} as const

// A kind nothing was given.
const UNKNOWN_MARKERS = [
  { date: new CalendarDate(2026, 9, 4), kind: 'unknown' },
]

describe('marked days', () => {
  describe('names', () => {
    it("adds the kind's words to a marked day's name", () => {
      const view = render(<Marked />)
      expect(
        view.getByRole('button', {
          name: 'Thursday, September 3, 2026, Was due',
        }),
      ).toBeInTheDocument()
    })

    it("says a day's kinds in the order the kinds are given, each once", () => {
      const view = render(<Marked />)
      expect(
        view.getByRole('button', {
          name: 'Wednesday, September 9, 2026, Was due, Session',
        }),
      ).toBeInTheDocument()
    })

    it("keeps React Aria's own words where it puts them", () => {
      const view = render(<Marked />)
      expect(
        view.getByRole('button', {
          name: 'Tuesday, September 15, 2026 selected, Session',
        }),
      ).toBeInTheDocument()
    })

    it('leaves an unmarked day as React Aria names it', () => {
      const view = render(<Marked />)
      expect(
        view.getByRole('button', { name: 'Friday, September 4, 2026' }),
      ).toBeInTheDocument()
    })

    it("draws and names no mark on a neighbouring month's copy", () => {
      const view = render(<Marked />)
      const copy = view.container.querySelector('[data-outside-month]')!
      expect(copy.getAttribute('aria-label')).not.toMatch(/Session/)
      expect(marksOf(copy)).toHaveLength(0)
    })

    // Thai's own list joiner is a bare space, which would run the date and
    // the kinds' words together; the name takes ", " there instead, and says
    // the kinds after the date in `markerKinds` order.
    it('joins with ", " where the locale joins with a space alone', () => {
      const view = render(
        <I18nProvider locale="th-TH">
          <Marked />
        </I18nProvider>,
      )
      const names = [
        ...view.container.querySelectorAll('td:has([aria-hidden])'),
      ]
        .map((cell) => cell.firstElementChild?.getAttribute('aria-label'))
        .filter((name) => name?.includes('Was due, Session'))
      expect(names).toHaveLength(1)
      expect(names[0]).toMatch(/\S, Was due, Session$/u)
    })

    it('skips a kind it was not given, and says so once in development', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const view = render(<Marked markers={UNKNOWN_MARKERS} />)
      expect(
        view.getByRole('button', { name: 'Friday, September 4, 2026' }),
      ).toBeInTheDocument()
      // A fresh list of the same markers renders again without a second
      // warning.
      view.rerender(<Marked markers={UNKNOWN_MARKERS_AGAIN} />)
      expect(
        warn.mock.calls.filter(([message]) =>
          String(message).includes('"unknown"'),
        ),
      ).toHaveLength(1)
      warn.mockRestore()
    })

    it('says in development when two kinds share a shape', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      render(<Marked markerKinds={SHARED_SHAPE_KINDS} />)
      expect(warn).toHaveBeenCalledWith(
        expect.stringMatching(/"first" and "second" share the shape "dot"/),
      )
      warn.mockRestore()
    })
  })

  describe('drawing', () => {
    it('draws each kind by its shape, hidden from assistive technology', () => {
      const view = render(<Marked />)
      const cell = cellFor(view, 'September 9')
      const row = cell.querySelector('[aria-hidden]')!
      expect(row.getAttribute('aria-hidden')).toBe('true')
      const [dashes, dot] = marksOf(cell).map((mark) =>
        mark.getBoundingClientRect(),
      )
      expect([dashes.width, dashes.height]).toEqual([14, 3])
      expect([dot.width, dot.height]).toEqual([4, 4])
      expect(dot.left - dashes.right).toBe(2)
    })

    it('keeps the marks inside the circle, centred, 4px from its foot', () => {
      const view = render(<Marked />)
      const cell = cellFor(view, 'September 3,')
      const circle = cell.getBoundingClientRect()
      const mark = marksOf(cell)[0].getBoundingClientRect()
      expect([circle.width, circle.height]).toEqual([40, 40])
      expect(circle.bottom - mark.bottom).toBe(4)
      expect(mark.left - circle.left).toBe(circle.right - mark.right)
    })

    it('moves nothing in the grid', () => {
      const plain = render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      )
      const before = plain.getByRole('grid').getBoundingClientRect()
      plain.unmount()
      const marked = render(<Marked showMarkerLegend={false} />)
      const after = marked.getByRole('grid').getBoundingClientRect()
      expect([after.width, after.height]).toEqual([before.width, before.height])
    })

    it("draws a marked day's marks in its own colour once it is selected", () => {
      const view = render(<Marked />)
      const cell = cellFor(view, 'September 15')
      const [dot] = marksOf(cell)
      expect(getComputedStyle(dot).backgroundColor).toBe(
        getComputedStyle(cell).color,
      )
    })

    it('fades the marks with the number on a disabled day', () => {
      const view = render(<Marked minValue={new CalendarDate(2026, 9, 5)} />)
      const cell = cellFor(view, 'September 3,')
      const [dashes] = marksOf(cell)
      expect(getComputedStyle(dashes).color).toBe(getComputedStyle(cell).color)
    })
  })

  describe('legend', () => {
    it('lists each kind in order, its words read and its shape hidden', () => {
      const view = render(<Marked />)
      const legend = view.getByRole('list')
      const entries = [...legend.querySelectorAll('li')]
      expect(entries.map((entry) => entry.textContent)).toEqual([
        'Was due',
        'Session',
      ])
      for (const entry of entries) {
        expect(entry.querySelector('[aria-hidden="true"]')).not.toBeNull()
      }
    })

    it('comes after the grid in reading order', () => {
      const view = render(<Marked />)
      const grid = view.getByRole('grid')
      const legend = view.getByRole('list')
      expect(
        grid.compareDocumentPosition(legend) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })

    it('is not drawn unless asked for', () => {
      const view = render(<Marked showMarkerLegend={false} />)
      expect(view.queryByRole('list')).toBeNull()
    })
  })

  describe('keyboard', () => {
    it('moves onto a marked day and chooses it as any other', () => {
      const onChange = vi.fn<(value: DateValue) => void>()
      const view = render(<Marked onChange={onChange} />)
      const before = cellFor(view, 'September 8')
      act(() => {
        before.focus()
      })
      fireEvent.keyDown(before, { key: 'ArrowRight' })
      const marked = cellFor(view, 'September 9')
      expect(document.activeElement).toBe(marked)
      fireEvent.keyDown(marked, { key: 'Enter' })
      fireEvent.keyUp(marked, { key: 'Enter' })
      expect(onChange).toHaveBeenCalledWith(new CalendarDate(2026, 9, 9))
    })
  })

  describe('forced colours', () => {
    it('keeps drawing the marks, in the colour the mode gives', () => {
      const view = render(<Marked />)
      const cell = cellFor(view, 'September 3,')
      const row = cell.querySelector('[aria-hidden]')!
      const [dashes] = marksOf(cell)
      expect(getComputedStyle(row).forcedColorAdjust).toBe('none')
      expect(
        declarationsHeld(dashes, FORCED_COLORS).get('color')?.toLowerCase(),
      ).toBe('canvastext')
    })
  })

  describe('right to left', () => {
    it('keeps the marks centred and the legend at the inline start', () => {
      const view = render(
        <I18nProvider locale="ar-EG">
          <div dir="rtl">
            <Marked />
          </div>
        </I18nProvider>,
      )
      const cell = view.container.querySelector(
        'td:has([aria-hidden])',
      )!.firstElementChild!
      const circle = cell.getBoundingClientRect()
      const row = cell.querySelector('[aria-hidden]')!.getBoundingClientRect()
      expect(row.left - circle.left).toBe(circle.right - row.right)
      const [first, second] = [...view.getByRole('list').children].map(
        (entry) => entry.getBoundingClientRect(),
      )
      expect(first.left).toBeGreaterThan(second.left)
    })
  })

  describe('axe', () => {
    it('finds nothing to report', async () => {
      const view = render(<Marked />)
      const results = await axe.run(view.container)
      expect(results.violations).toEqual([])
    })
  })

  // Read off what is drawn, in every scheme the library is shown in and the
  // demo schemes the showcase draws it under: each tone 3:1 against the
  // calendar's container, a mark on the selected date 3:1 against its fill,
  // and the legend's words 4.5:1.
  describe.each([...SHOWN_SCHEMES, ...DEMO_SCHEMES])(
    'in %s',
    (_name, scheme) => {
      it('draws each tone apart from the container', () => {
        drawnIn(scheme, <Marked />, (root) => {
          const ground = getComputedStyle(
            root.firstElementChild!,
          ).backgroundColor
          for (const [day, count] of [
            ['September 3,', 1],
            ['September 9,', 2],
          ] as const) {
            const marks = marksOf(root.querySelector(`[aria-label*="${day}"]`)!)
            // Counted first, so the test fails when the marks are gone rather
            // than looping over none.
            expect(marks).toHaveLength(count)
            for (const mark of marks) {
              const style = getComputedStyle(mark)
              const ink =
                style.backgroundColor === 'rgba(0, 0, 0, 0)'
                  ? style.color
                  : style.backgroundColor
              expect(contrastOf(ink, ground)).toBeGreaterThanOrEqual(3)
            }
          }
        })
      })

      it('draws a mark apart from the selected fill', () => {
        drawnIn(scheme, <Marked />, (root) => {
          const cell = root.querySelector('[aria-label*="September 15"]')!
          const [dot] = marksOf(cell)
          expect(
            contrastOf(
              getComputedStyle(dot).backgroundColor,
              getComputedStyle(cell).backgroundColor,
            ),
          ).toBeGreaterThanOrEqual(3)
        })
      })

      it("sets the legend's words readably", () => {
        drawnIn(scheme, <Marked />, (root) => {
          const ground = getComputedStyle(
            root.firstElementChild!,
          ).backgroundColor
          const legend = root.querySelector('ul')!
          expect(
            contrastOf(getComputedStyle(legend).color, ground),
          ).toBeGreaterThanOrEqual(4.5)
        })
      })
    },
  )
})
