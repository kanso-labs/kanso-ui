import robotoFlex from '@fontsource-variable/roboto-flex/files/roboto-flex-latin-wght-normal.woff2'
import robotoMono from '@fontsource-variable/roboto-mono/files/roboto-mono-latin-wght-normal.woff2'
import * as stylex from '@stylexjs/stylex'
import { act, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { I18nProvider } from 'react-aria-components'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import type { BarChartProps } from '.'

import BarChart from '.'
import { enlargeText, settle } from '../../hooks/useEnlargedText.testing'
import {
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  SCHEMES,
} from '../../styles/contrast.testing'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'

const widths = stylex.create({
  narrow: { inlineSize: '160px' },
  phone: { inlineSize: '343px' },
  wide: { inlineSize: '480px' },
})

const WEEK = [
  { label: 'Su', value: 0 },
  { label: 'Mo', value: 100 },
  { label: 'Tu', value: 125 },
  { label: 'We', value: 75 },
  { label: 'Th', value: 100 },
  { label: 'Fr', value: 50 },
  { isCurrent: true, label: 'Today', value: 72 },
]

const DECIMAL = [{ label: 'First item', value: 1240.5 }]

const GOAL = { label: '100 min goal', metLabel: 'Goal met', value: 100 }

function barsOf(root: Element) {
  return [...root.querySelectorAll<HTMLElement>('[data-bar]')]
}

function chart(
  props: Partial<BarChartProps> = {},
  width: keyof typeof widths = 'wide',
) {
  return (
    <div {...stylex.props(widths[width])}>
      <BarChart
        data-testid="chart"
        goal={GOAL}
        items={WEEK}
        label="Minutes read, last 7 days"
        {...props}
      />
    </div>
  )
}

function checksOf(root: Element) {
  const stage = root.querySelector('[aria-hidden="true"]')
  return [...(stage?.querySelectorAll('svg') ?? [])]
}

/** Waits for the chart's ResizeObserver to have measured it. */
async function measured() {
  await settle()
}

function minutes(value: number) {
  return `${String(value)} min`
}

function setup(
  props: Partial<BarChartProps> = {},
  width: keyof typeof widths = 'wide',
) {
  const view = render(chart(props, width))
  const root = view.getByTestId('chart')
  return { ...view, root }
}

// Whether the columns fit is measured on the words, so the tests measure
// them in the faces the tokens name, the ones Storybook loads, rather than
// in whatever fallback the browser image has: the unit tests load no font
// of their own. Registered for this file and taken away after it.
const FACES = [
  new FontFace('Roboto Flex', `url(${robotoFlex}) format('woff2')`, {
    weight: '100 1000',
  }),
  new FontFace('Roboto Mono', `url(${robotoMono}) format('woff2')`, {
    weight: '100 700',
  }),
]

beforeAll(async () => {
  for (const face of FACES) {
    document.fonts.add(face)
  }
  await Promise.all(FACES.map(async (face) => face.load()))
})

afterAll(() => {
  for (const face of FACES) {
    document.fonts.delete(face)
  }
})

describe('bar chart', () => {
  describe('the table a screen reader reads', () => {
    it('captions the table with the label and the goal', () => {
      setup()
      const table = screen.getByRole('table', {
        name: 'Minutes read, last 7 days, 100 min goal',
      })
      expect(table).toBeTruthy()
    })

    it('captions it with the label alone without a goal', () => {
      setup({ goal: undefined })
      expect(
        screen.getByRole('table', { name: 'Minutes read, last 7 days' }),
      ).toBeTruthy()
    })

    it('reads one row per item, its label as the header and its value', () => {
      setup()
      const rows = screen.getAllByRole('row')
      expect(rows).toHaveLength(7)
      expect(
        rows.map((row) => [
          within(row).getByRole('rowheader').textContent,
          within(row).getByRole('cell').textContent,
        ]),
      ).toEqual([
        ['Su', '0'],
        ['Mo', '100, Goal met'],
        ['Tu', '125, Goal met'],
        ['We', '75'],
        ['Th', '100, Goal met'],
        ['Fr', '50'],
        ['Today', '72'],
      ])
    })

    it('marks the current row', () => {
      setup()
      const current = screen
        .getAllByRole('rowheader')
        .filter((header) => header.getAttribute('aria-current') === 'true')
      expect(current.map((header) => header.textContent)).toEqual(['Today'])
    })

    it('says nothing of a goal when there is none', () => {
      setup({ goal: undefined })
      expect(
        screen.getAllByRole('cell').map((cell) => cell.textContent),
      ).not.toContain('100, Goal met')
    })

    it('hides the drawing and the legend from assistive technology', () => {
      const { root } = setup()
      const hidden = [...root.children].filter(
        (child) => child.getAttribute('aria-hidden') === 'true',
      )
      expect(hidden).toHaveLength(2)
      expect(hidden.map((part) => part.textContent).join(' ')).toContain(
        'Goal met',
      )
    })

    it("joins a met value with the locale's own word", () => {
      render(
        <I18nProvider locale="ar-EG">
          <BarChart goal={GOAL} items={WEEK} label="Label" />
        </I18nProvider>,
      )
      const cells = screen.getAllByRole('cell')
      expect(cells[1].textContent).toBe('١٠٠ وGoal met')
    })

    it('writes values through formatValue, drawn and read alike', () => {
      const { root } = setup({ formatValue: minutes })
      expect(screen.getAllByRole('cell')[2].textContent).toBe(
        '125 min, Goal met',
      )
      const drawnWords = [...root.querySelectorAll('[data-fit]')].map(
        (word) => word.textContent,
      )
      expect(drawnWords).toContain('125 min')
    })

    it("writes values in the locale's numbers without a format", () => {
      render(
        <I18nProvider locale="de-DE">
          <BarChart items={DECIMAL} label="L" />
        </I18nProvider>,
      )
      expect(screen.getByRole('cell').textContent).toBe('1.240,5')
    })

    it('passes axe', async () => {
      const { container } = setup()
      const { violations } = await axe.run(container)
      expect(violations).toEqual([])
    })

    it('passes axe as rows', async () => {
      const { container } = setup({}, 'narrow')
      await measured()
      const { violations } = await axe.run(container)
      expect(violations).toEqual([])
    })
  })

  describe('the drawing', () => {
    // In the library's own scheme the accent is ink, so the current bar is
    // told apart under the sample product colour, and by its label always.
    it('draws one bar per item in ink, the current one in the accent', () => {
      drawn(SCHEMES[2][1], chart(), (root, { accent, ink }) => {
        const bars = barsOf(root)
        expect(bars).toHaveLength(7)
        const colours = bars.map((bar) => getComputedStyle(bar).backgroundColor)
        expect(colours.slice(0, 6)).toEqual(
          Array.from({ length: 6 }, () => ink),
        )
        expect(colours[6]).toBe(accent)
        expect(accent).not.toBe(ink)
      })
    })

    it('scales the bars across the 120px plot', () => {
      const { root } = setup()
      const heights = barsOf(root).map(
        (bar) => bar.getBoundingClientRect().height,
      )
      // 125 is the largest of the values and the goal.
      expect(heights).toEqual([2, 96, 120, 72, 96, 48, 69])
    })

    it('draws a 2px stub for a zero value', () => {
      const { root } = setup({ items: [{ label: 'Su', value: 0 }] })
      expect(barsOf(root)[0].getBoundingClientRect().height).toBe(2)
    })

    it('keeps a bar at most 28px wide, with 6px corners on top', () => {
      const { root } = setup({ items: WEEK.slice(0, 2) })
      const bar = barsOf(root)[1]
      const style = getComputedStyle(bar)
      expect(bar.getBoundingClientRect().width).toBe(28)
      expect(style.borderStartStartRadius).toBe('6px')
      expect(style.borderEndEndRadius).toBe('2px')
    })

    it('scales against maxValue when given one', () => {
      const { root } = setup({
        goal: undefined,
        items: [{ label: 'First item', value: 50 }],
        maxValue: 200,
      })
      expect(barsOf(root)[0].getBoundingClientRect().height).toBe(30)
    })

    it('draws a check over every bar that met the goal, and no other', () => {
      const { root } = setup()
      const stage = root.children[1]
      const columns = [...stage.firstElementChild!.children].filter(
        (column) => column.querySelector('[data-bar]') !== null,
      )
      expect(columns).toHaveLength(7)
      expect(
        columns.map((column) => column.querySelector('svg') !== null),
      ).toEqual([false, true, true, false, true, false, false])
    })

    it('draws the goal rule at the goal’s height, dashed and 2px', () => {
      const { root } = setup()
      const rule = root.children[1].querySelector<HTMLElement>('[data-goal]')
      expect(rule).not.toBeNull()
      const style = getComputedStyle(rule!)
      expect(style.borderTopStyle).toBe('dashed')
      expect(style.borderTopWidth).toBe('2px')
      // The rule's middle sits level with the top of a bar at the goal.
      const atGoal = barsOf(root)[1].getBoundingClientRect().top
      const top = rule!.getBoundingClientRect().top
      expect(Math.abs(top + 1 - atGoal)).toBeLessThanOrEqual(1)
    })

    it('draws no rule, check or legend without a goal', () => {
      const { root } = setup({ goal: undefined })
      expect(root.querySelector('[data-goal]')).toBeNull()
      expect(checksOf(root)).toHaveLength(0)
      expect(root.children).toHaveLength(2)
    })

    it('bolds the current label in ink', () => {
      const { root } = setup()
      const labels = [...root.querySelectorAll('[data-fit]')].filter(
        (word) => word.textContent === 'Today' || word.textContent === 'Fr',
      )
      const [plain, current] = labels.map((label) => getComputedStyle(label))
      expect(current.fontWeight).toBe('700')
      expect(plain.fontWeight).toBe('500')
      expect(current.color).not.toBe(plain.color)
    })

    it('sets the values in the mono face with tabular figures', () => {
      const { root } = setup()
      const value = [...root.querySelectorAll('[data-fit]')].find(
        (word) => word.textContent === '125',
      )
      const style = getComputedStyle(value!)
      expect(style.fontFamily).toContain('Mono')
      expect(style.fontVariantNumeric).toBe('tabular-nums')
    })

    it('draws and writes a negative value as zero, and warns once', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const items = [{ label: 'Negative item', value: -3 }]
      const { rerender, root } = setup({ items })
      rerender(chart({ items }))
      expect(barsOf(root)[0].getBoundingClientRect().height).toBe(2)
      expect(screen.getByRole('cell').textContent).toBe('0')
      expect(warn).toHaveBeenCalledTimes(1)
      warn.mockRestore()
    })

    it.each([Number.NaN, Number.POSITIVE_INFINITY])(
      'draws %s as zero, and the other bars to scale',
      (value) => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const { root } = setup({
          goal: undefined,
          items: [
            { label: 'First item', value },
            { label: 'Second item', value: 50 },
            { label: 'Third item', value: 100 },
          ],
        })
        const heights = barsOf(root).map(
          (bar) => bar.getBoundingClientRect().height,
        )
        expect(heights).toEqual([2, 60, 120])
        expect(screen.getAllByRole('cell')[0].textContent).toBe('0')
        expect(warn).toHaveBeenCalledTimes(1)
        warn.mockRestore()
      },
    )

    it.each([Number.NaN, Number.POSITIVE_INFINITY])(
      'leaves out a goal of %s, draws the bars to scale, and warns',
      (value) => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const { root } = setup({ goal: { ...GOAL, value } })
        const heights = barsOf(root).map(
          (bar) => bar.getBoundingClientRect().height,
        )
        expect(heights[2]).toBe(120)
        expect(heights[1]).toBe(96)
        expect(root.querySelector('[data-goal]')).toBeNull()
        expect(root.querySelector('[data-legend]')).toBeNull()
        expect(checksOf(root)).toHaveLength(0)
        expect(warn).toHaveBeenCalledTimes(1)
        warn.mockRestore()
      },
    )

    it('draws a goal below zero as zero, met by every item, and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { root } = setup({ goal: { ...GOAL, value: -5 } })
      expect(checksOf(root)).toHaveLength(7)
      const rule = root.querySelector<HTMLElement>('[data-goal]')!
      const plot = barsOf(root)[0].parentElement!.getBoundingClientRect()
      // The rule is centred on the foot of the plot.
      expect(rule.getBoundingClientRect().top).toBeCloseTo(plot.bottom - 1, 0)
      expect(warn).toHaveBeenCalledTimes(1)
      warn.mockRestore()
    })

    it('ignores a maxValue that is not above zero, and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { root } = setup({ goal: undefined, maxValue: 0 })
      expect(barsOf(root)[2].getBoundingClientRect().height).toBe(120)
      expect(warn).toHaveBeenCalledTimes(1)
      warn.mockRestore()
    })

    it('draws neither rule nor legend for an empty series with a goal', () => {
      const { root } = setup({ items: [] })
      expect(barsOf(root)).toHaveLength(0)
      expect(screen.queryAllByRole('row')).toHaveLength(0)
      expect(root.querySelector('[data-goal]')).toBeNull()
      expect(root.querySelector('[data-legend]')).toBeNull()
    })
  })

  describe('fit', () => {
    let restore: (() => void) | undefined

    afterEach(() => {
      restore?.()
      restore = undefined
    })

    it('draws columns while every word fits its column', async () => {
      const { root } = setup({}, 'phone')
      await measured()
      expect(root.dataset.form).toBe('columns')
    })

    it('turns into rows when a column cannot hold its words', async () => {
      const { root } = setup({}, 'narrow')
      await measured()
      expect(root.dataset.form).toBe('rows')
      expect(barsOf(root)).toHaveLength(7)
    })

    it('turns into rows at 200% text in a phone’s width', async () => {
      restore = enlargeText()
      const { root } = setup({}, 'phone')
      await measured()
      expect(root.dataset.form).toBe('rows')
      // Nothing is cut short, and nothing passes the chart's edge.
      for (const word of root.querySelectorAll<HTMLElement>('[data-fit]')) {
        expect(word.scrollWidth).toBeLessThanOrEqual(word.clientWidth + 1)
      }
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
    })

    it('wraps a value wider than its share rather than spilling out', async () => {
      const { root } = setup(
        {
          formatValue: (value) => `${String(value)} units of a long measure`,
          items: [
            { label: 'First item', value: 1 },
            { label: 'Second item', value: 2 },
          ],
        },
        'narrow',
      )
      await measured()
      expect(root.dataset.form).toBe('rows')
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
    })

    it('wraps a label wider than the chart rather than spilling out', async () => {
      const { root } = setup(
        {
          items: [
            { label: 'A label far wider than the chart it sits in', value: 1 },
            { label: 'Second item', value: 2 },
          ],
        },
        'narrow',
      )
      await measured()
      expect(root.dataset.form).toBe('rows')
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
      const right = root.getBoundingClientRect().right
      for (const bar of barsOf(root)) {
        expect(bar.getBoundingClientRect().right).toBeLessThanOrEqual(right)
      }
    })

    it('goes back to columns once the text is back to its size', async () => {
      restore = enlargeText()
      const { root } = setup({}, 'phone')
      await measured()
      act(() => {
        restore?.()
      })
      restore = undefined
      await measured()
      expect(root.dataset.form).toBe('columns')
    })

    it('draws the bars of rows along them, the check past a met one', async () => {
      const { root } = setup({}, 'narrow')
      await measured()
      const bars = barsOf(root)
      const widthsDrawn = bars.map((bar) => bar.getBoundingClientRect().width)
      expect(widthsDrawn[0]).toBe(2)
      expect(widthsDrawn[2]).toBeGreaterThan(widthsDrawn[1])
      expect(checksOf(root)).toHaveLength(3)
      // The rule's pieces, one per row, all at one place.
      const pieces = [...root.children[1].querySelectorAll('[data-goal]')]
      expect(pieces).toHaveLength(7)
      expect(
        new Set(pieces.map((piece) => piece.getBoundingClientRect().left)).size,
      ).toBe(1)
    })
  })

  describe('right to left', () => {
    it('puts the first item at the inline start, the right', () => {
      render(
        <I18nProvider locale="ar-EG">
          <div dir="rtl">{chart()}</div>
        </I18nProvider>,
      )
      const bars = barsOf(screen.getByTestId('chart'))
      expect(bars[0].getBoundingClientRect().left).toBeGreaterThan(
        bars[6].getBoundingClientRect().left,
      )
    })

    it('draws the bars of rows from the right', async () => {
      render(
        <I18nProvider locale="ar-EG">
          <div dir="rtl">{chart({}, 'narrow')}</div>
        </I18nProvider>,
      )
      await measured()
      const root = screen.getByTestId('chart')
      expect(root.dataset.form).toBe('rows')
      const [short, , long] = barsOf(root)
      expect(
        Math.abs(
          short.getBoundingClientRect().right -
            long.getBoundingClientRect().right,
        ),
      ).toBeLessThanOrEqual(1)
    })
  })

  describe('forced colours', () => {
    const FORCED = 'forced-colors: active'

    it('keeps the bars filled, the current one in Highlight', () => {
      const { root } = setup()
      const [plain, , , , , , current] = barsOf(root)
      expect(declarationsHeld(plain, FORCED).get('background-color')).toBe(
        'canvastext',
      )
      expect(declarationsHeld(current, FORCED).get('background-color')).toBe(
        'highlight',
      )
      expect(getComputedStyle(plain).forcedColorAdjust).toBe('none')
    })

    it('draws the rule and the checks in CanvasText', () => {
      const { root } = setup()
      const rule = root.querySelector('[data-goal]')!
      expect(declarationsHeld(rule, FORCED).get('border-top-color')).toBe(
        'canvastext',
      )
      const check = checksOf(root)[0]
      expect(declarationsHeld(check, FORCED).get('color')).toBe('canvastext')
    })
  })

  describe('reduced motion', () => {
    it('moves nothing, so has nothing to stop', () => {
      const { root } = setup()
      const bar = barsOf(root)[1]
      const style = getComputedStyle(bar)
      expect(style.transitionDuration).toBe('0s')
      expect(style.animationName).toBe('none')
      expect(reducedMotionOf(bar, 'transition-duration').reduced).toBe(
        undefined,
      )
    })
  })
})

// Every mark against the ground the chart sits on, at 3:1, and every word at
// 4.5:1, in every scheme the library is shown in. The marks are counted
// before they are read, so a chart that stopped drawing them fails rather
// than passing on an empty list.
describe.each([...SCHEMES, ...DEMO_SCHEMES])(
  'a bar chart in %s',
  (_n, scheme) => {
    it('draws its marks readable on the page', () => {
      drawn(scheme, chart(), (root, { paper, surface }) => {
        const bars = barsOf(root)
        const checks = checksOf(root)
        const rule = root.querySelector('[data-goal]')
        expect(bars).toHaveLength(7)
        expect(checks).toHaveLength(3)
        expect(rule).not.toBeNull()
        const marks = [
          ...bars.map((bar) => getComputedStyle(bar).backgroundColor),
          ...checks.map((check) => getComputedStyle(check).color),
          getComputedStyle(rule!).borderTopColor,
        ]
        expect(marks).toHaveLength(11)
        for (const ground of [paper, surface]) {
          for (const mark of marks) {
            expect(contrastOf(mark, ground)).toBeGreaterThanOrEqual(3)
          }
        }
      })
    })

    it('sets its words readable on the page', () => {
      drawn(scheme, chart(), (root, { paper, surface }) => {
        const words = [...root.querySelectorAll<HTMLElement>('[data-fit]')]
        const legend = root.querySelector('[data-testid="chart"] > :last-child')
        expect(legend).not.toBeNull()
        expect(words).toHaveLength(14)
        const colours = [
          ...words.map((word) => getComputedStyle(word).color),
          getComputedStyle(legend!).color,
        ]
        for (const ground of [paper, surface]) {
          for (const colour of colours) {
            expect(contrastOf(colour, ground)).toBeGreaterThanOrEqual(4.5)
          }
        }
      })
    })
  },
)
