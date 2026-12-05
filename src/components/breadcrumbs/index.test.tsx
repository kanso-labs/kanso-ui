import * as stylex from '@stylexjs/stylex'
import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import Breadcrumbs from '.'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import { colors, typography } from '../../tokens/design.tokens.stylex'

const FORCED_COLORS = 'forced-colors: active'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for without
// depending on the browser having applied a rule these tests are the first
// thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  current: { color: colors.ink, fontWeight: typography.weightSemibold },
  muted: { color: colors.inkMuted },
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
  current: classesOf(stylex.props(probeStyles.current)),
  muted: classesOf(stylex.props(probeStyles.muted)),
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

function setup(
  props: Partial<Parameters<typeof Breadcrumbs>[0]> = {},
  children?: Parameters<typeof Breadcrumbs>[0]['children'],
) {
  return render(
    <Breadcrumbs aria-label="Label" {...props}>
      {children ?? (
        <>
          <Breadcrumbs.Item href="#first" id="first">
            First item
          </Breadcrumbs.Item>
          <Breadcrumbs.Item href="#second" id="second">
            Second item
          </Breadcrumbs.Item>
          <Breadcrumbs.Item id="third">Third item</Breadcrumbs.Item>
        </>
      )}
    </Breadcrumbs>,
  )
}

describe('breadcrumbs', () => {
  describe('semantics', () => {
    it('is an ordered list in a landmark named by its label', () => {
      const view = setup()
      const landmark = view.getByRole('navigation', { name: 'Label' })
      const list = view.getByRole('list')

      expect(landmark.tagName).toBe('NAV')
      expect(landmark).toContainElement(list)
      expect(list.tagName).toBe('OL')
      expect(list.hasAttribute('aria-label')).toBe(false)
      expect(view.getAllByRole('listitem')).toHaveLength(3)
    })

    // Kanso's page names the landmark "Breadcrumbs", and React Aria's own
    // table has the word in every locale it ships.
    it('names the landmark Breadcrumbs when given no label', () => {
      const view = setup({ 'aria-label': undefined })

      expect(
        view.getByRole('navigation', { name: 'Breadcrumbs' }),
      ).toBeInTheDocument()
    })

    it('names the landmark by aria-labelledby where one is given', () => {
      const view = render(
        <>
          <h2 id="trail">Trail</h2>
          <Breadcrumbs aria-labelledby="trail">
            <Breadcrumbs.Item href="#first">First item</Breadcrumbs.Item>
            <Breadcrumbs.Item>Second item</Breadcrumbs.Item>
          </Breadcrumbs>
        </>,
      )

      expect(
        view.getByRole('navigation', { name: 'Trail' }),
      ).toBeInTheDocument()
    })

    it('keeps the ref and the class on the list', () => {
      let list: HTMLOListElement | null = null
      const view = setup({
        className: 'call-site',
        ref: (element: HTMLOListElement | null) => {
          list = element
        },
      })

      expect(list).toBe(view.getByRole('list'))
      expect(view.getByRole('list')).toHaveClass('call-site')
    })

    it('links every item but the last', () => {
      const view = setup()
      const links = view.getAllByRole('link')

      expect(links.map((link) => link.textContent)).toStrictEqual([
        'First item',
        'Second item',
      ])
    })

    // React Aria's own answer for the current item is a disabled link, which
    // takes the library's disabled treatment and fades the one item the trail
    // exists to name. This draws it as text carrying the current-page mark
    // instead.
    it('draws the last item as text announced as the current page', () => {
      const view = setup()
      const current = view.getByText('Third item')

      expect(current.tagName).toBe('SPAN')
      expect(current.getAttribute('aria-current')).toBe('page')
      expect(current.hasAttribute('role')).toBe(false)
    })

    it('renders an anchor for an item given an href', () => {
      const view = setup()
      const [first] = view.getAllByRole('link')

      expect(first.tagName).toBe('A')
      expect(first.getAttribute('href')).toBe('#first')
    })

    // A page routing on its own gives no href, and React Aria still announces
    // the item as a link so the trail reads the same either way.
    it('announces an item with no href as a link', () => {
      const view = setup(
        {},
        <>
          <Breadcrumbs.Item id="first">First item</Breadcrumbs.Item>
          <Breadcrumbs.Item id="second">Second item</Breadcrumbs.Item>
        </>,
      )
      const [first] = view.getAllByRole('link')

      expect(first.tagName).toBe('SPAN')
      expect(first.getAttribute('role')).toBe('link')
    })
  })

  describe('the chevron', () => {
    // One after every item but the current, which puts a separator between
    // each pair and none at the end.
    it('draws one between each pair and none after the last', () => {
      const view = setup()
      const items = view.getAllByRole('listitem')

      expect(
        items.map((item) => item.querySelectorAll('svg').length),
      ).toStrictEqual([1, 1, 0])
    })

    it('is hidden from a screen reader', () => {
      const view = setup()
      const [chevron] = [...view.container.querySelectorAll('svg')]

      expect(chevron.getAttribute('aria-hidden')).toBe('true')
    })

    // A disabled link fades to the disabled content colour, and the chevron
    // after it, drawn in the row's muted role, stood out between the faded
    // labels as though the trail were partly live. It fades with its link,
    // and keeps the row's colour while the trail is enabled.
    it('fades with the links of a disabled trail', () => {
      const view = setup({ isDisabled: true })
      const [first, second] = view.getAllByRole('link')
      const [firstChevron, secondChevron] = [
        ...view.container.querySelectorAll('svg'),
      ]
      const faded = getComputedStyle(first).color

      expect(faded).not.toBe(getComputedStyle(view.getByRole('list')).color)
      expect(getComputedStyle(firstChevron).color).toBe(faded)
      expect(getComputedStyle(secondChevron).color).toBe(
        getComputedStyle(second).color,
      )
    })

    // An `<svg>` keeps a colour of its own under forced colours, since the
    // user agent forces its colour only while it inherits one, so the faded
    // mix would reach the screen in place of a system colour. The chevron
    // names `GrayText` there, the colour a disabled link takes, so the trail
    // greys as a whole rather than leaving its chevrons in `CanvasText`.
    it('takes the disabled link’s GrayText under forced colours', () => {
      const view = setup({ isDisabled: true })
      const [chevron] = [...view.container.querySelectorAll('svg')]
      const [link] = view.getAllByRole('link')

      expect(declarationsHeld(chevron, FORCED_COLORS).get('color')).toBe(
        'graytext',
      )
      expect(declarationsHeld(link, FORCED_COLORS).get('color')).toBe(
        'graytext',
      )
    })

    it('keeps the row colour while the trail is enabled', () => {
      const view = setup()
      const [chevron] = [...view.container.querySelectorAll('svg')]

      expect(getComputedStyle(chevron).color).toBe(
        getComputedStyle(view.getByRole('list')).color,
      )
    })
  })

  describe('pressing an item', () => {
    it('reports the key that was pressed', () => {
      const onAction = vi.fn<(key: unknown) => void>()
      const view = setup({ onAction })

      fireEvent.click(view.getByText('First item'))

      expect(onAction).toHaveBeenCalledWith('first')
    })

    it('reports nothing for the current item', () => {
      const onAction = vi.fn<(key: unknown) => void>()
      const view = setup({ onAction })

      fireEvent.click(view.getByText('Third item'))

      expect(onAction).not.toHaveBeenCalled()
    })

    it('reports nothing while the trail is disabled', () => {
      const onAction = vi.fn<(key: unknown) => void>()
      const view = setup({ isDisabled: true, onAction })

      fireEvent.click(view.getByText('First item'))

      expect(onAction).not.toHaveBeenCalled()
    })
  })

  describe('keyboard', () => {
    it('reaches each link in turn', () => {
      const view = setup()
      const links = view.getAllByRole('link')

      expect(links.every((link) => link.getAttribute('tabindex') === '0')).toBe(
        true,
      )
      expect(view.getByText('Third item').hasAttribute('tabindex')).toBe(false)
    })
  })

  describe('appearance', () => {
    // Kanso: the row in `ink-muted`, and the current page in `ink` at weight
    // 600, so the weight and the missing rule tell it from the links.
    it('draws the row muted and the current item in ink at 600', () => {
      const view = setup()

      expect(hasClasses(view.getByRole('list'), CLASSES.muted)).toBe(true)
      expect(hasClasses(view.getByText('Third item'), CLASSES.current)).toBe(
        true,
      )
      expect(getComputedStyle(view.getByText('Third item')).fontWeight).toBe(
        '600',
      )
    })

    it('sets the row at 14/20 and weight 500, 6px apart', () => {
      const view = setup()
      const style = getComputedStyle(view.getByRole('list'))
      const item = getComputedStyle(view.getAllByRole('listitem')[0])

      expect(style.fontSize).toBe('14px')
      expect(style.lineHeight).toBe('20px')
      expect(style.fontWeight).toBe('500')
      expect(style.columnGap).toBe('6px')
      expect(item.columnGap).toBe('6px')
    })

    it('gives the links the row colour rather than one of their own', () => {
      const view = setup()
      const [first] = view.getAllByRole('link')
      const list = view.getByRole('list')

      expect(getComputedStyle(first).color).toBe(getComputedStyle(list).color)
    })

    // Kanso underlines a link in `outline` in every state, so the rule, not
    // the colour, tells it from the current page.
    it('underlines every link in outline, and the current page not at all', () => {
      const view = setup()
      const [first] = view.getAllByRole('link')
      const outline = probeColor(colors.outline)

      expect(getComputedStyle(first).textDecorationLine).toBe('underline')
      expect(getComputedStyle(first).textDecorationColor).toBe(outline)
      expect(
        getComputedStyle(view.getByText('Third item')).textDecorationLine,
      ).toBe('none')
    })

    it('makes every link at least 32px tall', () => {
      const view = setup()

      for (const link of view.getAllByRole('link')) {
        expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(32)
      }
    })

    it('draws the chevron at 18px', () => {
      const view = setup()
      const [chevron] = [...view.container.querySelectorAll('svg')]
      const box = chevron.getBoundingClientRect()

      expect([box.width, box.height]).toStrictEqual([18, 18])
    })

    // The trail wraps rather than scrolling or truncating, so a deep one in a
    // narrow column stays readable.
    it('wraps rather than running off the edge', () => {
      const view = setup()
      expect(getComputedStyle(view.getByRole('list')).flexWrap).toBe('wrap')
    })

    it('carries no list marker or indent of its own', () => {
      const view = setup()
      const style = getComputedStyle(view.getByRole('list'))

      expect(style.listStyleType).toBe('none')
      expect(style.paddingInlineStart).toBe('0px')
      expect(style.marginBlockStart).toBe('0px')
    })

    // Kanso's ring: 2px of focus-ring, 2px outside, on the link a Tab
    // reaches.
    it('rings a link reached by Tab', async () => {
      const view = setup()
      const [first] = view.getAllByRole('link')

      await userEvent.keyboard('{Tab}')
      const style = getComputedStyle(first)

      expect(document.activeElement).toBe(first)
      expect(style.outlineStyle).toBe('solid')
      expect(style.outlineWidth).toBe('2px')
      expect(style.outlineOffset).toBe('2px')
      expect(style.outlineColor).toBe(probeColor(colors.focusRing))
    })
  })
})

/** What the browser resolves a colour token to, read off a probe. */
function probeColor(token: string) {
  const probe = document.createElement('span')
  probe.style.color = token
  document.body.append(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}
