import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import NavigationPane from '.'
import { enlargeText, settle } from '../../hooks/useEnlargedText.testing'
import { hasRipple } from '../../hooks/useRipple.testing'
import { declarationsHeld, transitionOf } from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'
import NavigationRail from '../navigation-rail'
import NavigationTree from '../navigation-tree'

const FORCED_COLORS = 'forced-colors: active'

const probeStyles = stylex.create({
  accent: { backgroundColor: colors.accent },
  ink: { color: colors.ink },
  inkMuted: { color: colors.inkMuted },
  paper: { backgroundColor: colors.paper },
  surface: { backgroundColor: colors.kansoSurface },
})

// Focus as a keyboard brings it, which is what React Aria reports as
// focus-visible and what the layer and the ring are drawn from.
function focusByKeyboard(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  act(() => {
    element.focus()
  })
}

function Icon() {
  return <svg aria-hidden="true" height="1em" viewBox="0 0 24 24" width="1em" />
}

/** The label a row draws for `text`. */
function labelOf(link: HTMLElement, text: string) {
  return within(link).getByText(text)
}

/** The alpha of the state layer `element` lays over itself, 0 for none. */
function layerAlphaOf(element: Element) {
  const image = getComputedStyle(element).backgroundImage
  const color = /color\(srgb[^)]*\)|rgba?\([^)]*\)/u.exec(image)?.[0]
  if (color === undefined) {
    return 0
  }
  const alpha =
    /\/\s*([\d.]+)\)$/u.exec(color)?.[1] ??
    /rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/u.exec(color)?.[1]
  return alpha === undefined ? 1 : Number(alpha)
}

function probe(style: stylex.StyleXStyles) {
  const view = render(<span data-testid="probe" {...stylex.props(style)} />)
  const computed = getComputedStyle(view.getByTestId('probe'))
  const read = { background: computed.backgroundColor, color: computed.color }
  view.unmount()
  return read
}

// Hoisted so each is one stable element per render, which is what
// react-perf's no-jsx-as-prop is after.
const ICON = <Icon />
const FILLED = <span data-testid="filled" />
const OUTLINED = <span data-testid="outlined" />
const FIGURE = <span data-testid="figure">+241.86</span>
const MEASURED_ICON = (
  <svg
    aria-hidden="true"
    data-testid="icon"
    height="1em"
    viewBox="0 0 24 24"
    width="1em"
  />
)

// Longer than the pane's 248px leaves a label at the size it was set in.
const LONG_LABEL = 'A destination named at greater length than the pane'

function LongPane() {
  return (
    <NavigationPane aria-label="Main">
      <NavigationPane.Item href="#first" icon={ICON}>
        First item
      </NavigationPane.Item>
      <NavigationPane.Item href="#long" icon={ICON}>
        {LONG_LABEL}
      </NavigationPane.Item>
    </NavigationPane>
  )
}

function Pane(props: Partial<Parameters<typeof NavigationPane>[0]>) {
  return (
    <NavigationPane aria-label="Main" selectedRoute="#second" {...props}>
      <NavigationPane.Item href="#first" icon={ICON}>
        First item
      </NavigationPane.Item>
      <NavigationPane.Item href="#second" icon={ICON}>
        Second item
      </NavigationPane.Item>
      <NavigationPane.Section title="Headline">
        <NavigationPane.Item
          aria-label="Third item, balance plus 241.86"
          href="#third"
          icon={ICON}
          trailing={FIGURE}
        >
          Third item
        </NavigationPane.Item>
      </NavigationPane.Section>
    </NavigationPane>
  )
}

describe('navigation pane', () => {
  describe('structure', () => {
    it('is a named navigation landmark of links in a list', () => {
      const view = render(<Pane />)
      const nav = view.getByRole('navigation', { name: 'Main' })
      const [list] = within(nav).getAllByRole('list')

      expect(within(list).getAllByRole('link')).toHaveLength(3)
    })

    it('marks the destination selectedRoute names as the current page', () => {
      const view = render(<Pane />)

      expect(
        view
          .getByRole('link', { name: 'Second item' })
          .getAttribute('aria-current'),
      ).toBe('page')
      expect(
        view
          .getByRole('link', { name: 'First item' })
          .getAttribute('aria-current'),
      ).toBeNull()
    })

    // A section is a list of its own named by its heading, so a reader is
    // told which section a row is in and how many it holds.
    it('heads a section with an h2 that names its list', () => {
      const view = render(<Pane />)
      const heading = view.getByRole('heading', { level: 2, name: 'Headline' })
      const section = view.getByRole('list', { name: 'Headline' })

      expect(heading).not.toBeNull()
      expect(within(section).getAllByRole('link')).toHaveLength(1)
    })

    it('names a row with a figure by the aria-label it is given', () => {
      const view = render(<Pane />)
      const link = view.getByRole('link', {
        name: 'Third item, balance plus 241.86',
      })

      expect(within(link).getByTestId('figure')).not.toBeNull()
    })

    it('draws currentIcon while current, and icon otherwise', () => {
      const view = render(
        <NavigationPane aria-label="Main" selectedRoute="#first">
          <NavigationPane.Item
            currentIcon={FILLED}
            href="#first"
            icon={OUTLINED}
          >
            First item
          </NavigationPane.Item>
        </NavigationPane>,
      )

      expect(view.queryByTestId('filled')).not.toBeNull()
      expect(view.queryByTestId('outlined')).toBeNull()
    })
  })

  describe('appearance', () => {
    it('is 248px on paper, 20px above and below and 12px at the sides', () => {
      const view = render(<Pane />)
      const nav = view.getByRole('navigation')
      const style = getComputedStyle(nav)

      expect(nav.getBoundingClientRect().width).toBe(248)
      expect(style.backgroundColor).toBe(probe(probeStyles.paper).background)
      expect([
        style.paddingTop,
        style.paddingRight,
        style.paddingBottom,
        style.paddingLeft,
      ]).toEqual(['20px', '12px', '20px', '12px'])
    })

    it('draws a 44px row, 16px in at its start, its label at 14/20 and 500 in ink-muted', () => {
      const view = render(<Pane />)
      const link = view.getByRole('link', { name: 'First item' })
      const style = getComputedStyle(link)
      const label = getComputedStyle(labelOf(link, 'First item'))

      expect(link.getBoundingClientRect().height).toBe(44)
      expect(link.getBoundingClientRect().width).toBe(224)
      expect(style.paddingLeft).toBe('16px')
      expect(style.paddingRight).toBe('12px')
      expect(style.borderTopLeftRadius).toBe('12px')
      expect(style.color).toBe(probe(probeStyles.inkMuted).color)
      expect([label.fontSize, label.lineHeight, label.fontWeight]).toEqual([
        '14px',
        '20px',
        '500',
      ])
    })

    it('stacks its rows 4px apart', () => {
      const view = render(<Pane />)
      const [first, second] = view.getAllByRole('link')

      expect(
        second.getBoundingClientRect().top -
          first.getBoundingClientRect().bottom,
      ).toBe(4)
    })

    it('sets the icon at 22px', () => {
      const view = render(<Pane />)
      const svg = view
        .getByRole('link', { name: 'First item' })
        .querySelector('svg')

      expect(svg?.getBoundingClientRect().width).toBe(22)
    })

    // Four cues, never colour alone: the surface and shadow, the accent
    // bar, the weight, and the filled icon a call site gives.
    it('lifts the current row onto the surface with a shadow, an accent bar and its label at 600', () => {
      const view = render(<Pane />)
      const current = view.getByRole('link', { name: 'Second item' })
      const style = getComputedStyle(current)
      const bar = getComputedStyle(current, '::before')

      expect(style.backgroundColor).toBe(probe(probeStyles.surface).background)
      expect(style.boxShadow).not.toBe('none')
      expect(style.color).toBe(probe(probeStyles.ink).color)
      expect(getComputedStyle(labelOf(current, 'Second item')).fontWeight).toBe(
        '600',
      )
      expect(bar.backgroundColor).toBe(probe(probeStyles.accent).background)
      expect([bar.width, bar.height, bar.top, bar.left]).toEqual([
        '3px',
        '18px',
        '13px',
        '4px',
      ])
    })

    it('draws no selection bar on a row that is not current', () => {
      const view = render(<Pane />)
      const other = view.getByRole('link', { name: 'First item' })

      expect(getComputedStyle(other, '::before').content).toBe('none')
      expect(getComputedStyle(other).boxShadow).toBe('none')
    })

    it('sets a trailing figure at the row end in mono, 13/18 at 500, in ink', () => {
      const view = render(<Pane />)
      const link = view.getByRole('link', {
        name: 'Third item, balance plus 241.86',
      })
      const figure = view.getByTestId('figure').parentElement
      if (figure === null) {
        throw new Error('expected the row to draw its figure in a slot')
      }
      const style = getComputedStyle(figure)

      expect(style.fontFamily).toMatch(/mono/iu)
      expect([style.fontSize, style.lineHeight, style.fontWeight]).toEqual([
        '13px',
        '18px',
        '500',
      ])
      expect(style.color).toBe(probe(probeStyles.ink).color)
      expect(
        link.getBoundingClientRect().right -
          figure.getBoundingClientRect().right,
      ).toBe(12)
    })

    it('heads a section at 13/18 and 600 in ink-muted, in line with the icons', () => {
      const view = render(<Pane />)
      const heading = view.getByRole('heading', { name: 'Headline' })
      const style = getComputedStyle(heading)
      const link = view.getByRole('link', { name: 'First item' })

      expect([style.fontSize, style.lineHeight, style.fontWeight]).toEqual([
        '13px',
        '18px',
        '600',
      ])
      expect(style.color).toBe(probe(probeStyles.inkMuted).color)
      expect(heading.getBoundingClientRect().left).toBe(
        link.getBoundingClientRect().left + 16,
      )
    })

    it("sets the badge's ring to the pane's paper, and the current row's surface", () => {
      const view = render(<Pane />)

      expect(
        getComputedStyle(view.getByRole('navigation')).getPropertyValue(
          '--kui-color-ring',
        ),
      ).not.toBe('')
      expect(
        getComputedStyle(
          view.getByRole('link', { name: 'Second item' }),
        ).getPropertyValue('--kui-color-ring'),
      ).not.toBe(
        getComputedStyle(view.getByRole('navigation')).getPropertyValue(
          '--kui-color-ring',
        ),
      )
    })
  })

  describe('between states', () => {
    it('lays the 8% layer under a hovering pointer and takes ink', () => {
      const view = render(<Pane />)
      const link = view.getByRole('link', { name: 'First item' })

      expect(layerAlphaOf(link)).toBe(0)
      fireEvent.pointerOver(link, { pointerType: 'mouse' })

      expect(layerAlphaOf(link)).toBeCloseTo(0.08, 3)
      expect(getComputedStyle(link).color).toBe(probe(probeStyles.ink).color)
    })

    it('lays the 10% layer and the ring, 2px outside, for a keyboard', () => {
      const view = render(<Pane />)
      const link = view.getByRole('link', { name: 'First item' })

      focusByKeyboard(link)
      const style = getComputedStyle(link)

      expect(layerAlphaOf(link)).toBeCloseTo(0.1, 3)
      expect(style.outlineStyle).toBe('solid')
      expect(style.outlineWidth).toBe('2px')
      expect(style.outlineOffset).toBe('2px')
    })

    it('lays the 12% layer while pressed, and only one', () => {
      const view = render(<Pane />)
      const link = view.getByRole('link', { name: 'First item' })

      fireEvent.pointerDown(link, {
        button: 0,
        pointerId: 1,
        pointerType: 'mouse',
      })
      const image = getComputedStyle(link).backgroundImage

      expect(layerAlphaOf(link)).toBeCloseTo(0.12, 3)
      expect(image.split('linear-gradient')).toHaveLength(2)
      fireEvent.pointerUp(link, {
        button: 0,
        pointerId: 1,
        pointerType: 'mouse',
      })
    })

    // Kanso's pane has no motion: the current row changes with the page. The
    // row, its icon's box and its label each move in no time at all, which
    // rules out every duration rather than the one the bar's fade takes.
    it('neither fades nor ripples', () => {
      const view = render(<Pane />)
      const link = view.getByRole('link', { name: 'First item' })
      const parts = [link, link.firstElementChild!, labelOf(link, 'First item')]

      for (const part of parts) {
        const { durations } = transitionOf(part)

        expect(durations.length).toBeGreaterThan(0)
        for (const duration of durations) {
          expect(duration).toBe('0s')
        }
      }
      fireEvent.pointerDown(link, {
        button: 0,
        pointerId: 1,
        pointerType: 'mouse',
      })
      expect(hasRipple(link)).toBe(false)
      fireEvent.pointerUp(link, {
        button: 0,
        pointerId: 1,
        pointerType: 'mouse',
      })
    })
  })

  // A count's mark sits at the row's end, after the label and before a
  // trailing figure, clear of both: on the icon's corner it covered the 22px
  // icon and ran into the label, and between the two it pushed its row's
  // label off the column every other label starts on.
  describe('badge', () => {
    it.each([
      [3, '3'],
      [5000, '999+'],
    ])(
      "keeps a count of %s at the row's end, clear of the label and the figure",
      (count, drawn) => {
        const view = render(
          <NavigationPane aria-label="Main">
            <NavigationPane.Item href="#first" icon={MEASURED_ICON}>
              First item
            </NavigationPane.Item>
            <NavigationPane.Item
              badge={count}
              badgeLabel="new"
              href="#second"
              icon={MEASURED_ICON}
              trailing="01"
            >
              Second item
            </NavigationPane.Item>
          </NavigationPane>,
        )
        const plain = view.getByRole('link', { name: 'First item' })
        const link = view.getByRole('link', { name: /Second item/ })
        const mark = link.querySelector(`[data-count="${drawn}"]`)!
        const box = mark.getBoundingClientRect()
        const label = labelOf(link, 'Second item').getBoundingClientRect()
        const figure = within(link).getByText('01').getBoundingClientRect()

        expect(box.width).toBeGreaterThan(0)
        // The label starts where a row without a count starts its own.
        expect(label.left).toBe(
          labelOf(plain, 'First item').getBoundingClientRect().left,
        )
        expect(box.left).toBeGreaterThanOrEqual(label.right)
        expect(box.right).toBeLessThanOrEqual(figure.left)
        // Inside the row, on its middle.
        const row = link.getBoundingClientRect()
        expect(box.top).toBeGreaterThanOrEqual(row.top)
        expect(box.bottom).toBeLessThanOrEqual(row.bottom)
        expect(
          Math.abs((box.top + box.bottom) / 2 - (row.top + row.bottom) / 2),
        ).toBeLessThan(1)
      },
    )
  })

  // WCAG 1.4.4: once the reader has enlarged their text, a label longer than
  // the pane takes further lines and the row grows to hold them, rather than
  // being cut short with its full text in a hover title alone.
  describe('under enlarged text', () => {
    let restore: (() => void) | undefined

    afterEach(() => {
      restore?.()
      restore = undefined
    })

    it('wraps a long label and grows its row', async () => {
      const view = render(<LongPane />)
      restore = enlargeText()
      await settle()
      const link = view.getByRole('link', { name: LONG_LABEL })
      const label = labelOf(link, LONG_LABEL)

      expect(getComputedStyle(label).whiteSpace).toBe('normal')
      expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth)
      expect(label.getBoundingClientRect().height).toBeGreaterThan(20)
      expect(link.getBoundingClientRect().height).toBeGreaterThan(44)
      expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        link.getBoundingClientRect().bottom,
      )
      // A short label's row keeps the pane's 44px.
      expect(
        view.getByRole('link', { name: 'First item' }).getBoundingClientRect()
          .height,
      ).toBe(44)
    })

    it('keeps the label to one 44px row at the size it was set in', () => {
      const view = render(<LongPane />)
      const link = view.getByRole('link', { name: LONG_LABEL })

      expect(getComputedStyle(labelOf(link, LONG_LABEL)).whiteSpace).toBe(
        'nowrap',
      )
      expect(link.getBoundingClientRect().height).toBe(44)
    })
  })

  describe('under forced colours', () => {
    it('borders the current row in Highlight', () => {
      const view = render(<Pane />)
      const rules = declarationsHeld(
        view.getByRole('link', { name: 'Second item' }),
        FORCED_COLORS,
      )

      expect(rules.get('border-top-color')).toBe('highlight')
      expect(rules.get('border-top-width')).toBe('2px')
    })
  })
})

// The pane replaces both, which keep working and say so once in a
// development build. Rendered here, the first time either is rendered in
// this file, since each warns once per page.
/* oxlint-disable typescript/no-deprecated -- the deprecated components, rendered to check that they warn */
describe('the components it replaces', () => {
  it('warns once that NavigationRail is deprecated, pointing at NavigationPane', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const view = render(
        <NavigationRail aria-label="Label">
          <NavigationRail.Item href="#first" icon={ICON}>
            First item
          </NavigationRail.Item>
        </NavigationRail>,
      )
      view.rerender(
        <NavigationRail aria-label="Label">
          <NavigationRail.Item href="#first" icon={ICON}>
            First item
          </NavigationRail.Item>
        </NavigationRail>,
      )

      expect(view.getByRole('link', { name: 'First item' })).not.toBeNull()
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0]?.[0]).toMatch(
        /NavigationRail is deprecated\. Use NavigationPane/u,
      )
    } finally {
      warn.mockRestore()
    }
  })

  it('warns once that NavigationTree is deprecated, pointing at NavigationPane', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const view = render(
        <NavigationTree aria-label="Label">
          <NavigationTree.Item href="#first" id="first" label="First item" />
        </NavigationTree>,
      )

      expect(view.getByRole('treegrid')).not.toBeNull()
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0]?.[0]).toMatch(
        /NavigationTree is deprecated\. Use NavigationPane/u,
      )
    } finally {
      warn.mockRestore()
    }
  })
})
/* oxlint-enable typescript/no-deprecated */
