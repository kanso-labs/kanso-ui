import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render } from '@testing-library/react'
import { useCallback, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import InlineAlert from '.'
import {
  composite,
  contrastOf,
  drawn,
  drawnAsync,
  SCHEMES,
  settle,
} from '../../styles/contrast.testing'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
const probeStyles = stylex.create({
  caution: { backgroundColor: colors.cautionSoft },
  critical: { backgroundColor: colors.criticalSoft },
  info: { backgroundColor: colors.accentSoft },
  positive: { backgroundColor: colors.positiveSoft },
})

const LIST_ITEM = <li />

const TONES = ['caution', 'critical', 'info', 'positive'] as const

const FORCED = 'forced-colors: active'

function classesOf(props: { className?: string | undefined }) {
  const classes = (props.className ?? '').split(' ').filter(Boolean)
  if (classes.length === 0) {
    throw new Error('expected the probe style to generate at least one class')
  }
  return classes
}

// An alert that turns positive once its action fixes it, taking the action
// away with it.
function Fixable() {
  const [fixed, setFixed] = useState(false)
  const fix = useCallback(() => {
    setFixed(true)
  }, [])
  return (
    <InlineAlert
      actionLabel={fixed ? undefined : 'Try again'}
      data-testid="alert"
      onAction={fix}
      title={fixed ? 'Saved' : "Couldn't save the file."}
      tone={fixed ? 'positive' : 'critical'}
    />
  )
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

/**
 * The colour a state layer lays over `element`: the first colour of its
 * `background-image`, where the library draws a layer so it composes with a
 * fill rather than replacing it.
 */
function layerOf(element: Element) {
  const image = settle(element).backgroundImage
  return /color\(srgb[^)]*\)|rgba?\([^)]*\)/u.exec(image)?.[0]
}

function setup(props: Partial<Parameters<typeof InlineAlert>[0]> = {}) {
  const view = render(
    <InlineAlert data-testid="alert" title="Headline" {...props}>
      Supporting line.
    </InlineAlert>,
  )
  return { ...view, alert: view.getByTestId('alert') }
}

/** The path the alert's icon draws, which is its shape. */
function shapeOf(alert: HTMLElement) {
  return alert.querySelector('svg path')?.getAttribute('d') ?? null
}

describe('inline alert', () => {
  describe('structure', () => {
    it('draws the icon, the bold lead and the detail, in that order', () => {
      const { alert } = setup()
      const icon = alert.firstElementChild!
      const body = icon.nextElementSibling!
      expect(icon.tagName.toLowerCase()).toBe('svg')
      expect(body.textContent).toBe('Headline Supporting line.')
      const lead = body.querySelector('strong')
      expect(lead?.textContent).toBe('Headline')
      expect(getComputedStyle(lead!).fontWeight).toBe('700')
    })

    it('draws the detail alone without a lead', () => {
      const view = render(
        <InlineAlert data-testid="alert">Supporting line.</InlineAlert>,
      )
      const alert = view.getByTestId('alert')
      expect(alert.querySelector('strong')).toBeNull()
      expect(alert.textContent).toBe('Supporting line.')
    })

    it('renders as another element when given one', () => {
      const { alert } = setup({ render: LIST_ITEM })
      expect(alert.tagName).toBe('LI')
    })

    it('passes attributes through to the element', () => {
      const { alert } = setup({ id: 'first' })
      expect(alert.id).toBe('first')
    })
  })

  // Kanso's `k-alert`: 12px in with 16 at the end, 10px between the parts,
  // `radius-md`, text 14 on 20, and a 20px icon.
  describe("Kanso's metrics", () => {
    it('pads, spaces and rounds the container', () => {
      const style = getComputedStyle(setup().alert)
      expect(style.paddingTop).toBe('12px')
      expect(style.paddingBottom).toBe('12px')
      expect(style.paddingLeft).toBe('12px')
      expect(style.paddingRight).toBe('16px')
      expect(style.columnGap).toBe('10px')
      expect(style.borderTopLeftRadius).toBe('12px')
      expect(style.fontSize).toBe('14px')
      expect(style.lineHeight).toBe('20px')
      expect(style.boxSizing).toBe('border-box')
    })

    it('draws a 20px icon at the top of the line', () => {
      const icon = setup().alert.querySelector('svg')!
      const box = icon.getBoundingClientRect()
      expect(box.width).toBe(20)
      expect(box.height).toBe(20)
    })

    it('pads the start in the writing direction', () => {
      const view = render(
        <div dir="rtl">
          <InlineAlert data-testid="alert" title="Headline" />
        </div>,
      )
      const style = getComputedStyle(view.getByTestId('alert'))
      expect(style.paddingRight).toBe('12px')
      expect(style.paddingLeft).toBe('16px')
    })
  })

  describe('tones', () => {
    it.each(TONES)('fills a %s alert with its soft role', (tone) => {
      const { alert } = setup({ tone })
      expect(
        hasClasses(alert, classesOf(stylex.props(probeStyles[tone]))),
      ).toBe(true)
    })

    it('is info by default', () => {
      const { alert } = setup()
      expect(hasClasses(alert, classesOf(stylex.props(probeStyles.info)))).toBe(
        true,
      )
    })

    // The icon's shape says the tone as well as its colour.
    it('draws a different icon for each tone', () => {
      const shapes = TONES.map((tone) => {
        const { alert, unmount } = setup({ tone })
        const shape = shapeOf(alert)
        unmount()
        return shape
      })
      expect(new Set(shapes).size).toBe(4)
      expect(shapes).not.toContain(null)
    })

    it('hides the icon from assistive technology', () => {
      const icon = setup({ tone: 'caution' }).alert.querySelector('svg')
      expect(icon?.getAttribute('aria-hidden')).toBe('true')
    })

    // The words stay in the dark `on-…-soft` colour; caution and critical
    // draw their icon in the bright one, which a graphic may be.
    it.each([
      ['caution', true],
      ['critical', true],
      ['info', false],
      ['positive', false],
    ] as const)('draws the %s icon apart from the words: %s', (tone, apart) => {
      const { alert } = setup({ tone })
      const icon = getComputedStyle(alert.querySelector('svg')!).color
      expect(icon !== getComputedStyle(alert).color).toBe(apart)
    })
  })

  // Kanso's page: an alert there on load takes no role; one added afterwards
  // takes `status`, or `alert` when it is critical.
  describe('roles', () => {
    it('takes no role by default', () => {
      expect(setup({ tone: 'critical' }).alert.getAttribute('role')).toBeNull()
    })

    it.each(['caution', 'info', 'positive'] as const)(
      'takes the status role when a %s alert is live',
      (tone) => {
        expect(setup({ live: true, tone }).alert.getAttribute('role')).toBe(
          'status',
        )
      },
    )

    it('takes the alert role when a critical alert is live', () => {
      expect(
        setup({ live: true, tone: 'critical' }).alert.getAttribute('role'),
      ).toBe('alert')
    })

    it('stays out of the tab order', () => {
      expect(setup().alert.tabIndex).toBe(-1)
    })
  })

  // The action is the library's Button, Kanso's ink button at 32px, never a
  // button of the alert's own.
  describe('the action', () => {
    it("is the library's ink button at its small size", () => {
      const onAction = vi.fn<() => void>()
      const view = setup({ actionLabel: 'Try again', onAction })
      const action = view.getByRole('button', { name: 'Try again' })

      expect(action.getBoundingClientRect().height).toBe(32)
      fireEvent.click(action)
      expect(onAction).toHaveBeenCalledOnce()
    })

    it('sits at the end of the line, centred on it', () => {
      const view = setup({ actionLabel: 'Try again' })
      const action = view.getByRole('button', { name: 'Try again' })
      const wrapper = action.parentElement!
      expect(getComputedStyle(wrapper).alignSelf).toBe('center')
      const alert = view.alert.getBoundingClientRect()
      expect(alert.right - action.getBoundingClientRect().right).toBeCloseTo(
        16,
        0,
      )
    })

    it('draws no action without a label', () => {
      expect(setup().alert.querySelector('button')).toBeNull()
    })

    // The alert turning positive once it is fixed takes its action away, and
    // focus would fall to the page with it.
    it('hands focus to the alert when its focused action goes', () => {
      const view = render(<Fixable />)
      const action = view.getByRole('button', { name: 'Try again' })
      act(() => {
        action.focus()
      })
      fireEvent.click(action)

      expect(view.queryByRole('button')).toBeNull()
      expect(document.activeElement).toBe(view.getByTestId('alert'))
    })

    it('leaves focus alone when the action goes without it', () => {
      const view = setup({ actionLabel: 'Try again' })
      view.rerender(
        <InlineAlert data-testid="alert" title="Headline">
          Supporting line.
        </InlineAlert>,
      )
      expect(document.activeElement).toBe(document.body)
    })
  })

  describe('forced colours', () => {
    it('keeps an edge where the fill is dropped', () => {
      const held = declarationsHeld(setup().alert, FORCED)
      expect(held.get('border-top-style')).toBe('solid')
      expect(held.get('border-top-width')).toBe('1px')
      expect(held.get('border-top-color')?.toLowerCase()).toBe('canvastext')
    })
  })

  // It takes focus only from an action that has gone, and a ring would mark
  // a box nothing acts on.
  describe('focus', () => {
    it('draws no ring while it holds focus', () => {
      const { alert } = setup()
      act(() => {
        alert.focus()
      })
      expect(document.activeElement).toBe(alert)
      expect(getComputedStyle(alert).outlineStyle).toBe('none')
    })
  })
})

// WCAG 2.2 AA, read off what is drawn, in every scheme the library is shown
// in: 4.5:1 for the words on their fill, 3:1 for the icon, and 4.5:1 for
// the action's label on its own fill, at rest and under the hover layer.
describe.each(SCHEMES)('an inline alert in %s', (_name, scheme) => {
  it.each(TONES)('sets a %s alert readable on its fill', (tone) => {
    drawn(
      scheme,
      <InlineAlert title="Headline" tone={tone}>
        Supporting line.
      </InlineAlert>,
      (root) => {
        const alert = root.firstElementChild!
        const fill = getComputedStyle(alert).backgroundColor
        const lead = alert.querySelector('strong')!
        const body = lead.parentElement!
        const icon = alert.querySelector('svg')!
        expect(
          contrastOf(getComputedStyle(lead).color, fill),
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrastOf(getComputedStyle(body).color, fill),
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrastOf(getComputedStyle(icon).color, fill),
        ).toBeGreaterThanOrEqual(3)
      },
    )
  })

  it.each(TONES)(
    "keeps the action's label at 4.5:1 on a %s alert, hovered too",
    async (tone) => {
      await drawnAsync(
        scheme,
        <InlineAlert actionLabel="Try again" title="Headline" tone={tone} />,
        async (root) => {
          const alert = root.firstElementChild!
          const action = root.querySelector('button')!
          // The innermost span carrying the words, inside the button's own.
          const label = [...action.querySelectorAll('span')].find(
            (span) =>
              span.textContent === 'Try again' &&
              span.querySelector('span') === null,
          )!
          const fill = getComputedStyle(action).backgroundColor
          const ink = getComputedStyle(label).color
          expect(contrastOf(ink, fill)).toBeGreaterThanOrEqual(4.5)
          // The button stands apart from the alert it sits on.
          expect(
            contrastOf(fill, getComputedStyle(alert).backgroundColor),
          ).toBeGreaterThanOrEqual(3)

          await userEvent.hover(action)
          const layer = layerOf(action)
          expect(layer).toBeDefined()
          expect(
            contrastOf(ink, composite(layer!, fill)),
          ).toBeGreaterThanOrEqual(4.5)
          await userEvent.unhover(action)
        },
      )
    },
  )
})
