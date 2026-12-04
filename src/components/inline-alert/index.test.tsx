import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { useCallback, useMemo, useState } from 'react'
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
import Button from '../button'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
const probeStyles = stylex.create({
  caution: { backgroundColor: colors.cautionSoft },
  critical: { backgroundColor: colors.criticalSoft },
  info: { backgroundColor: colors.accentSoft },
  positive: { backgroundColor: colors.positiveSoft },
})

const LIST_ITEM = <li />

const RETRY = { label: 'Try again' }

const NARROW = { inlineSize: '320px' }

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
function Fixable({ live = false }: { live?: boolean }) {
  const [fixed, setFixed] = useState(false)
  const fix = useCallback(() => {
    setFixed(true)
  }, [])
  const retry = useMemo(() => ({ label: 'Try again', onPress: fix }), [fix])
  return (
    <InlineAlert
      action={fixed ? undefined : retry}
      data-testid="alert"
      live={live}
      title={fixed ? 'Saved' : "Couldn't save the file."}
      tone={fixed ? 'positive' : 'critical'}
    />
  )
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

/** The alert's direct parts hidden from assistive technology. */
function hiddenParts(alert: HTMLElement) {
  return [...alert.children].filter(
    (child) => child.getAttribute('aria-hidden') === 'true',
  )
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
      const view = render(
        <InlineAlert data-testid="alert" style={NARROW} title="Headline">
          {'Supporting line. '.repeat(20)}
        </InlineAlert>,
      )
      const alert = view.getByTestId('alert')
      const icon = alert.querySelector('svg')!
      const box = icon.getBoundingClientRect()
      expect(box.width).toBe(20)
      expect(box.height).toBe(20)
      // The detail wraps, and the icon stays beside its first line.
      const body = alert.querySelector('strong')!.parentElement!
      expect(body.getBoundingClientRect().height).toBeGreaterThan(40)
      expect(box.top).toBe(body.getBoundingClientRect().top)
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

    // Kanso's page: swap the icon only for a closer one in the same tone.
    it("draws its own icon in the tone's box and colour", () => {
      const { alert } = setup({
        icon: (
          <svg data-testid="own" height="1em" viewBox="0 0 24 24" width="1em">
            <circle cx="12" cy="12" r="10" />
          </svg>
        ),
        tone: 'caution',
      })
      const own = alert.querySelector('[data-testid="own"]')!
      const slot = own.parentElement!
      expect(alert.firstElementChild).toBe(slot)
      expect(slot.getAttribute('aria-hidden')).toBe('true')
      expect(own.getBoundingClientRect().width).toBe(20)
      expect(own.getBoundingClientRect().height).toBe(20)
      const tone = render(
        <InlineAlert title="Headline" tone="caution" />,
      ).container.querySelector('svg')!
      expect(getComputedStyle(slot).color).toBe(getComputedStyle(tone).color)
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

    it('takes no tab index of its own', () => {
      expect(setup().alert.hasAttribute('tabindex')).toBe(false)
    })
  })

  // A live region is announced when what is in it changes, so a live alert
  // is mounted with its role and its words hidden from assistive technology,
  // and reveals them a frame later.
  describe('the live region', () => {
    it('keeps the words in the document while it mounts the region', async () => {
      const view = setup({
        action: RETRY,
        live: true,
        tone: 'caution',
      })
      const { alert } = view
      expect(alert.getAttribute('role')).toBe('status')
      expect(alert.getAttribute('aria-atomic')).toBe('true')
      // The words are there to query and to paint from the first render.
      expect(view.getByText('Headline')).toBeTruthy()
      expect(alert.textContent).toBe('Headline Supporting line.Try again')
      const body = view.getByText('Headline').parentElement!
      const action = view.getByText('Try again').closest('span[aria-hidden]')
      // The icon is always hidden; the body and the action are hidden with it
      // for the first frame alone, and together.
      expect(body.getAttribute('aria-hidden')).toBe('true')
      expect(action).not.toBeNull()
      expect(hiddenParts(alert)).toHaveLength(3)
      await waitFor(() => {
        expect(body.hasAttribute('aria-hidden')).toBe(false)
      })
      expect(action!.hasAttribute('aria-hidden')).toBe(false)
      expect(hiddenParts(alert)).toHaveLength(1)
      expect(view.getByRole('status').textContent).toContain(
        'Headline Supporting line.',
      )
    })

    it('reveals an alert that is there on load at once', () => {
      const { alert } = setup({ action: RETRY })
      expect(alert.hasAttribute('aria-atomic')).toBe(false)
      expect(hiddenParts(alert)).toHaveLength(1)
      expect(alert.textContent).toBe('Headline Supporting line.Try again')
    })

    // A critical alert turning positive changes its role; the new role is in
    // place before the words that go with it are revealed.
    it('puts a new role in place before its words', async () => {
      const view = setup({ live: true, tone: 'critical' })
      const body = view.getByText('Headline').parentElement!
      await waitFor(() => {
        expect(body.hasAttribute('aria-hidden')).toBe(false)
      })
      view.rerender(
        <InlineAlert data-testid="alert" live title="Saved" tone="positive">
          Supporting line.
        </InlineAlert>,
      )
      expect(view.alert.getAttribute('role')).toBe('status')
      expect(view.alert.textContent).toBe('Saved Supporting line.')
      expect(body.getAttribute('aria-hidden')).toBe('true')
      await waitFor(() => {
        expect(body.hasAttribute('aria-hidden')).toBe(false)
      })
    })
  })

  // The action is the library's Button, Kanso's ink button at 32px, never a
  // button of the alert's own.
  describe('the action', () => {
    it("is the library's ink button at its small size", () => {
      const onPress = vi.fn<() => void>()
      const view = setup({ action: { label: 'Try again', onPress } })
      const action = view.getByRole('button', { name: 'Try again' })
      // The classes the library's own Button draws at that size and variant,
      // which a button of the alert's own would not carry.
      const own = render(
        <Button size="xs" variant="filled">
          Try again
        </Button>,
      ).getAllByRole('button', { name: 'Try again' })[1]

      expect(action.className).toBe(own.className)
      expect(action.getBoundingClientRect().height).toBe(32)
      fireEvent.click(action)
      expect(onPress).toHaveBeenCalledOnce()
    })

    it('leads somewhere when it has an href', () => {
      const view = setup({ action: { href: '/first', label: 'Open' } })
      const link = view.getByRole('link', { name: 'Open' })
      expect(link.getAttribute('href')).toBe('/first')
    })

    it('sits at the end of the line, centred on it', () => {
      const view = setup({ action: { label: 'Try again' } })
      const action = view.getByRole('button', { name: 'Try again' })
      const wrapper = action.parentElement!
      expect(getComputedStyle(wrapper).alignSelf).toBe('center')
      const alert = view.alert.getBoundingClientRect()
      expect(alert.right - action.getBoundingClientRect().right).toBeCloseTo(
        16,
        0,
      )
    })

    it('draws no action without one', () => {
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
      const alert = view.getByTestId('alert')
      expect(document.activeElement).toBe(alert)
      // Focusable for the handoff alone, and no longer once focus moves on.
      expect(alert.getAttribute('tabindex')).toBe('-1')
      act(() => {
        alert.blur()
      })
      expect(alert.hasAttribute('tabindex')).toBe(false)
    })

    // The path the handoff protects: a keyboard reaching the action and
    // pressing it.
    it('hands focus over when the keyboard presses the action', async () => {
      const view = render(<Fixable />)
      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Try again' }),
      )
      await userEvent.keyboard('{Enter}')

      expect(view.queryByRole('button')).toBeNull()
      expect(document.activeElement).toBe(view.getByTestId('alert'))
    })

    // A live alert turning positive changes its role as the action goes, so
    // its words are hidden for a frame in the same commit that hands focus
    // over. Focus has to land on the alert and stay there, with the words in
    // place and then announced under the new role.
    it('hands focus over in a live alert turning positive', async () => {
      const view = render(<Fixable live />)
      const alert = view.getByTestId('alert')
      await waitFor(() => {
        expect(
          view
            .getByText("Couldn't save the file.")
            .parentElement!.hasAttribute('aria-hidden'),
        ).toBe(false)
      })
      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Try again' }),
      )
      await userEvent.keyboard('{Enter}')

      expect(view.queryByRole('button')).toBeNull()
      expect(document.activeElement).toBe(alert)
      expect(alert.getAttribute('role')).toBe('status')
      // The words are in the document at once, hidden for the frame alone.
      const body = view.getByText('Saved').parentElement!
      await waitFor(() => {
        expect(body.hasAttribute('aria-hidden')).toBe(false)
      })
      expect(view.getByRole('status').textContent).toBe('Saved')
      expect(document.activeElement).toBe(alert)
    })

    // A reader who clicked away from the action has moved on, and the
    // action going later must not pull focus back to the alert.
    it('leaves focus alone when the reader clicked away first', async () => {
      const view = setup({ action: { label: 'Try again' } })
      act(() => {
        view.getByRole('button', { name: 'Try again' }).focus()
      })
      await userEvent.click(document.body)
      expect(document.activeElement).toBe(document.body)

      view.rerender(
        <InlineAlert data-testid="alert" title="Headline">
          Supporting line.
        </InlineAlert>,
      )
      expect(document.activeElement).toBe(document.body)
    })

    it('leaves focus alone when the action goes without it', () => {
      const view = setup({ action: { label: 'Try again' } })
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
      const { alert } = setup({ tabIndex: -1 })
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
// the action's label on its own fill, at rest and under the hover, pressed
// and focus layers.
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
        <InlineAlert action={RETRY} title="Headline" tone={tone} />,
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
          const hovered = layerOf(action)
          expect(hovered).toBeDefined()
          expect(
            contrastOf(ink, composite(hovered!, fill)),
          ).toBeGreaterThanOrEqual(4.5)

          await userEvent.unhover(action)

          // Focused from the keyboard, then pressed with Space held down.
          act(() => {
            action.blur()
          })
          await userEvent.keyboard('{Tab}')
          expect(document.activeElement).toBe(action)
          const focused = layerOf(action)
          expect(focused).toBeDefined()
          expect(
            contrastOf(ink, composite(focused!, fill)),
          ).toBeGreaterThanOrEqual(4.5)

          await userEvent.keyboard('{ >}')
          const pressed = layerOf(action)
          expect(pressed).toBeDefined()
          expect(pressed).not.toBe(focused)
          const pressedContrast = contrastOf(ink, composite(pressed!, fill))
          await userEvent.keyboard('{/ }')
          expect(pressedContrast).toBeGreaterThanOrEqual(4.5)
        },
      )
    },
  )
})
