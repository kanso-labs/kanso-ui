import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import SpotlightCard from '.'
import {
  composite,
  contrastOf,
  drawn,
  SCHEMES,
  settle,
} from '../../styles/contrast.testing'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'

const ICON = <svg data-testid="icon" />

const STATUS_ICON = <svg data-testid="status-icon" />

/** The alpha of a computed colour. */
function alphaOf(colour: string) {
  const parts = (colour.match(/[\d.]+/g) ?? []).map(Number)
  return parts[3] ?? 1
}

function card(props: { onPress?: () => void; status?: string } = {}) {
  return (
    <SpotlightCard
      eyebrow="1 of 3"
      icon={ICON}
      meta="Supporting line"
      status={'status' in props ? props.status : 'Late'}
      statusIcon={STATUS_ICON}
      title="Headline"
    >
      <SpotlightCard.Action onPress={props.onPress}>
        First action
      </SpotlightCard.Action>
      <SpotlightCard.Action variant="tonal">Second action</SpotlightCard.Action>
      <SpotlightCard.Action variant="outlined">
        Third action
      </SpotlightCard.Action>
    </SpotlightCard>
  )
}

/** The red, green and blue of a computed colour, 0 to 255. */
function channels(colour: string) {
  const parts = colour
    .match(/[\d.]+/g)!
    .slice(0, 3)
    .map(Number)
  return colour.startsWith('color(')
    ? parts.map((part) => Math.round(part * 255))
    : parts
}

function focusByKeyboard(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  act(() => {
    element.focus()
  })
  expect(element.matches(':focus-visible')).toBe(true)
}

/** The colour of a state layer: the first colour in `background-image`. */
function layerOf(element: Element) {
  const image = settle(element).backgroundImage
  const colour = /color\(srgb[^)]*\)|rgba?\([^)]*\)/u.exec(image)?.[0]
  if (colour === undefined) {
    throw new Error(`expected a state layer, got ${image}`)
  }
  return colour
}

describe('SpotlightCard', () => {
  describe('roles and names', () => {
    it('is a region named by its title, a level-two heading', () => {
      render(card())
      const region = screen.getByRole('region', { name: 'Headline' })
      expect(region.tagName).toBe('SECTION')
      const heading = screen.getByRole('heading', { level: 2 })
      expect(heading.textContent).toBe('Headline')
      expect(region.getAttribute('aria-labelledby')).toBe(heading.id)
    })

    it('takes the heading level it is given', () => {
      render(
        <SpotlightCard headingLevel={3} title="Headline">
          <SpotlightCard.Action>First action</SpotlightCard.Action>
        </SpotlightCard>,
      )
      expect(screen.getByRole('heading', { level: 3 }).textContent).toBe(
        'Headline',
      )
    })

    it('reads the title before the actions, and the actions in order', () => {
      const view = render(card())
      const text = view.container.textContent
      expect(text.indexOf('Headline')).toBeLessThan(text.indexOf('First'))
      expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
        'First action',
        'Second action',
        'Third action',
      ])
    })

    it('makes each action a real button named by its label', async () => {
      const onPress = vi.fn<() => void>()
      render(card({ onPress }))
      const button = screen.getByRole('button', { name: 'First action' })
      expect(button.tagName).toBe('BUTTON')
      expect(button.getAttribute('type')).toBe('button')
      await userEvent.click(button)
      expect(onPress).toHaveBeenCalledTimes(1)
    })

    it('tabs through the three actions in order', async () => {
      render(card())
      const [first, second, third] = screen.getAllByRole('button')
      await userEvent.tab()
      expect(document.activeElement).toBe(first)
      await userEvent.tab()
      expect(document.activeElement).toBe(second)
      await userEvent.tab()
      expect(document.activeElement).toBe(third)
    })

    it('hides the icons from assistive technology', () => {
      render(card())
      expect(
        screen.getByTestId('icon').parentElement!.getAttribute('aria-hidden'),
      ).toBe('true')
      expect(
        screen
          .getByTestId('status-icon')
          .parentElement!.getAttribute('aria-hidden'),
      ).toBe('true')
    })

    it('says how late in words, and leaves the status out on time', () => {
      const late = render(card())
      expect(screen.getByText('Late')).toBeTruthy()
      late.unmount()
      render(card({ status: undefined }))
      expect(screen.queryByText('Late')).toBeNull()
      expect(screen.queryByTestId('status-icon')).toBeNull()
    })
  })

  describe('the look', () => {
    it("draws Kanso's container: 28px corner, 20px padding, 16px rows", () => {
      const view = render(card())
      const style = getComputedStyle(view.container.firstElementChild!)
      expect(style.borderTopLeftRadius).toBe('28px')
      expect(style.paddingTop).toBe('20px')
      expect(style.paddingInlineStart).toBe('20px')
      expect(style.rowGap).toBe('16px')
      expect(style.boxSizing).toBe('border-box')
    })

    it('draws the title in the voice face at 32/38 and a 56px lead', () => {
      render(card())
      const title = getComputedStyle(screen.getByRole('heading'))
      expect(title.fontSize).toBe('32px')
      expect(title.lineHeight).toBe('38px')
      expect(title.fontWeight).toBe('300')
      expect(title.fontFamily).toContain('Roboto Serif')
      const lead = screen.getByTestId('icon').parentElement!
      expect(lead.getBoundingClientRect().width).toBe(56)
      expect(lead.getBoundingClientRect().height).toBe(56)
    })

    it('draws the main action across the card at 56px, the others two-up at 48px', () => {
      const view = render(card())
      const [first, second, third] = screen.getAllByRole('button')
      const actions = first.parentElement!.getBoundingClientRect()
      expect(first.getBoundingClientRect().height).toBe(56)
      expect(first.getBoundingClientRect().width).toBe(actions.width)
      expect(second.getBoundingClientRect().height).toBe(48)
      expect(third.getBoundingClientRect().height).toBe(48)
      expect(second.getBoundingClientRect().top).toBe(
        third.getBoundingClientRect().top,
      )
      expect(second.getBoundingClientRect().width).toBe(
        third.getBoundingClientRect().width,
      )
      expect(
        second.getBoundingClientRect().top -
          first.getBoundingClientRect().bottom,
      ).toBe(16)
      expect(getComputedStyle(first).borderTopLeftRadius).toBe('999px')
      view.unmount()
    })

    it('gives a lone second action the whole row', () => {
      render(
        <SpotlightCard title="Headline">
          <SpotlightCard.Action>First action</SpotlightCard.Action>
          <SpotlightCard.Action variant="tonal">
            Second action
          </SpotlightCard.Action>
        </SpotlightCard>,
      )
      const [first, second] = screen.getAllByRole('button')
      expect(second.getBoundingClientRect().width).toBe(
        first.getBoundingClientRect().width,
      )
    })

    it('rings a focused action in on-spotlight, 2px wide and 2px out', () => {
      const view = render(card())
      const section = view.container.firstElementChild!
      const button = screen.getByRole('button', { name: 'First action' })
      focusByKeyboard(button)
      const style = getComputedStyle(button)
      expect(style.outlineStyle).toBe('solid')
      expect(style.outlineWidth).toBe('2px')
      expect(style.outlineOffset).toBe('2px')
      expect(style.outlineColor).toBe(getComputedStyle(section).color)
    })

    it('lays a layer at 8% on hover and 12% on a press', () => {
      render(card())
      for (const button of screen.getAllByRole('button')) {
        expect(getComputedStyle(button).backgroundImage).toBe('none')
        fireEvent.pointerOver(button, { pointerType: 'mouse' })
        expect(alphaOf(layerOf(button))).toBeCloseTo(0.08, 2)
        fireEvent.keyDown(button, { key: ' ' })
        expect(alphaOf(layerOf(button))).toBeCloseTo(0.12, 2)
        expect(getComputedStyle(button).transform).toBe(
          'matrix(0.98, 0, 0, 0.98, 0, 0)',
        )
        fireEvent.keyUp(button, { key: ' ' })
        fireEvent.pointerOut(button, { pointerType: 'mouse' })
      }
    })

    it('draws the tonal layer in the spotlight colour, the others in the label colour', () => {
      const view = render(card())
      const fill = getComputedStyle(view.container.firstElementChild!)
        .backgroundColor.match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number)
      const [first, tonal] = screen.getAllByRole('button')
      fireEvent.pointerOver(tonal, { pointerType: 'mouse' })
      expect(channels(layerOf(tonal))).toEqual(fill)
      fireEvent.pointerOver(first, { pointerType: 'mouse' })
      expect(channels(layerOf(first))).toEqual(
        channels(getComputedStyle(first).color),
      )
    })

    it('takes no disabled or pending state', () => {
      render(
        <SpotlightCard title="Headline">
          {/* @ts-expect-error: an action that does not apply is left out */}
          <SpotlightCard.Action isDisabled>First action</SpotlightCard.Action>
        </SpotlightCard>,
      )
      expect(screen.getByRole('button')).toBeTruthy()
    })
  })

  describe('motion', () => {
    it('fades the next item in over 300ms, and swaps it at once when reduced', () => {
      render(card())
      const title = screen.getByRole('heading')
      const row = title.parentElement!.parentElement!
      expect(getComputedStyle(row).animationDuration).toBe('0.3s')
      expect(getComputedStyle(row).animationName).not.toBe('none')
      expect(reducedMotionOf(row, 'animation-name').reduced).toBe('none')
    })

    it('scales a press with a transition, and neither when reduced', () => {
      render(card())
      const button = screen.getByRole('button', { name: 'First action' })
      expect(getComputedStyle(button).transitionDuration).toBe('0.15s')
      expect(getComputedStyle(button).transitionProperty).toBe('transform')
      expect(reducedMotionOf(button, 'transition-duration').reduced).toBe('0s')
      fireEvent.keyDown(button, { key: ' ' })
      expect(reducedMotionOf(button, 'transform').reduced).toBe('none')
      fireEvent.keyUp(button, { key: ' ' })
    })
  })

  describe('forced colours', () => {
    const FORCED_COLORS = 'forced-colors: active'

    it('keeps the card, the status and every action drawn as borders', () => {
      const view = render(card())
      const section = view.container.firstElementChild!
      expect(
        declarationsHeld(section, FORCED_COLORS).get('border-top-style'),
      ).toBe('solid')
      expect(
        declarationsHeld(screen.getByText('Late'), FORCED_COLORS).get(
          'border-top-style',
        ),
      ).toBe('solid')
      for (const button of screen.getAllByRole('button')) {
        expect(getComputedStyle(button).borderTopStyle).toBe('solid')
        expect(
          declarationsHeld(button, FORCED_COLORS).get('border-top-color'),
        ).toBe('buttontext')
      }
    })

    it('rings a focused action in Highlight', () => {
      render(card())
      const button = screen.getByRole('button', { name: 'First action' })
      expect(declarationsHeld(button, FORCED_COLORS).get('outline-color')).toBe(
        'highlight',
      )
    })
  })
})

/** The spotlight fill, which every pair inside the card sits on. */
function fillOf(root: HTMLElement) {
  return getComputedStyle(root.querySelector('section')!).backgroundColor
}

/** A text colour over what it sits on, composited when it is translucent. */
function textContrast(colour: string, ground: string) {
  return contrastOf(composite(colour, ground), ground)
}

describe.each(SCHEMES)('SpotlightCard in %s', (_name, scheme) => {
  it('draws the title, the eyebrow and the meta at 4.5:1', () => {
    drawn(scheme, card(), (root) => {
      const fill = fillOf(root)
      for (const text of ['Headline', '1 of 3', 'Supporting line']) {
        const colour = getComputedStyle(screen.getByText(text)).color
        expect(textContrast(colour, fill)).toBeGreaterThanOrEqual(4.5)
      }
    })
  })

  it('draws the status at 4.5:1 on its own fill', () => {
    drawn(scheme, card(), () => {
      const status = getComputedStyle(screen.getByText('Late'))
      expect(
        textContrast(status.color, status.backgroundColor),
      ).toBeGreaterThanOrEqual(4.5)
    })
  })

  it('draws the lead icon at 3:1 on its disc, and the disc at 3:1', () => {
    drawn(scheme, card(), (root) => {
      const lead = getComputedStyle(screen.getByTestId('icon').parentElement!)
      expect(
        contrastOf(lead.color, lead.backgroundColor),
      ).toBeGreaterThanOrEqual(3)
      expect(
        contrastOf(lead.backgroundColor, fillOf(root)),
      ).toBeGreaterThanOrEqual(3)
    })
  })

  it.each(['First action', 'Second action', 'Third action'])(
    'draws the label of %s at 4.5:1 at rest, hovered and pressed',
    (name) => {
      drawn(scheme, card(), (root) => {
        const button = screen.getByRole('button', { name })
        const fill = fillOf(root)
        const own = getComputedStyle(button).backgroundColor
        const ground = alphaOf(own) === 1 ? own : composite(own, fill)
        const label = getComputedStyle(button).color
        expect(textContrast(label, ground)).toBeGreaterThanOrEqual(4.5)

        fireEvent.pointerOver(button, { pointerType: 'mouse' })
        const hovered = composite(layerOf(button), ground)
        expect(textContrast(label, hovered)).toBeGreaterThanOrEqual(4.5)

        fireEvent.keyDown(button, { key: ' ' })
        const pressed = composite(layerOf(button), ground)
        expect(textContrast(label, pressed)).toBeGreaterThanOrEqual(4.5)
        fireEvent.keyUp(button, { key: ' ' })
        fireEvent.pointerOut(button, { pointerType: 'mouse' })
      })
    },
  )

  it('draws the main action and the outlined edge at 3:1 on the fill', () => {
    drawn(scheme, card(), (root) => {
      const fill = fillOf(root)
      const main = screen.getByRole('button', { name: 'First action' })
      expect(
        contrastOf(getComputedStyle(main).backgroundColor, fill),
      ).toBeGreaterThanOrEqual(3)
      const outlined = screen.getByRole('button', { name: 'Third action' })
      expect(
        contrastOf(
          composite(getComputedStyle(outlined).borderTopColor, fill),
          fill,
        ),
      ).toBeGreaterThanOrEqual(3)
    })
  })

  it('rings a focused action at 3:1 on the fill', () => {
    drawn(scheme, card(), (root) => {
      const button = screen.getByRole('button', { name: 'Second action' })
      focusByKeyboard(button)
      expect(
        contrastOf(getComputedStyle(button).outlineColor, fillOf(root)),
      ).toBeGreaterThanOrEqual(3)
    })
  })
})
