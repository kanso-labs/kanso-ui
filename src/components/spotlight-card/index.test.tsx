import { demoThemes } from '@kanso-labs/kanso-ui-core/themes'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useCallback, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import SpotlightCard from '.'
import { settle as frames } from '../../hooks/useEnlargedText.testing'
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
import { ThemeScope } from '../../theme-scope'

const ICON = <svg data-testid="icon" />

const STATUS_ICON = <svg data-testid="status-icon" />

// A title given as an element rather than as text.
const ELEMENT_TITLE = <span>Headline</span>

// A phone's 360px, the card's 20px padding either side leaving its rows 320.
const PHONE = { inlineSize: '360px' }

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

/**
 * The title's type roles at twice their size, as a reader's enlarged text
 * draws them, and every length left alone. Returns what puts them back.
 */
function enlargeTitle() {
  const sheet = document.createElement('style')
  sheet.textContent = `
    :root {
      --kui-typography-t-body-line-height: 40px;
      --kui-typography-t-body-size: 30px;
      --kui-typography-t-title-line-height: 76px;
      --kui-typography-t-title-size: 64px;
    }
  `
  act(() => {
    document.head.append(sheet)
  })
  return () => {
    act(() => {
      sheet.remove()
    })
  }
}

/**
 * Sizes the card's wrapper so the title's widest word, `word`, is 35px
 * narrower than the main row and so 35px wider than the room beside the
 * 56px disc and its 14px gap, then waits for the card to measure it.
 */
async function fitBetween(word: string) {
  const heading = screen.getByRole('heading')
  const probe = document.createElement(heading.tagName)
  probe.className = heading.className
  probe.textContent = word
  probe.style.position = 'absolute'
  probe.style.inlineSize = 'max-content'
  document.body.append(probe)
  const width = probe.getBoundingClientRect().width
  probe.remove()
  const wrapper = heading.closest('section')!.parentElement!
  act(() => {
    // The card's 20px padding either side, around a row 35px wider than the
    // word.
    wrapper.style.inlineSize = `${Math.ceil(width) + 40 + 35}px`
  })
  await frames()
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

/** A queue of items behind one card, each action resolving the next. */
function Queue() {
  const [item, setItem] = useState(1)
  const next = useCallback(() => {
    setItem((n) => n + 1)
  }, [])
  return (
    <SpotlightCard
      eyebrow={`${item} of 3`}
      itemKey={item}
      title={`Item ${item}`}
    >
      <SpotlightCard.Action onPress={next}>First action</SpotlightCard.Action>
      <SpotlightCard.Action variant="tonal">Second action</SpotlightCard.Action>
    </SpotlightCard>
  )
}

function titled(
  title: string,
  itemKey?: string,
  { lang, meta = 'Supporting line' }: { lang?: string; meta?: string } = {},
) {
  return (
    <div lang={lang} style={PHONE}>
      <SpotlightCard icon={ICON} itemKey={itemKey} meta={meta} title={title} />
    </div>
  )
}

/**
 * Where the title sits against the lead disc, and how many lines each of its
 * words is drawn across: a word on more than one is broken inside itself.
 */
function titleLayout() {
  const heading = screen.getByRole('heading')
  const disc = screen.getByTestId('icon').parentElement!
  const node = heading.firstChild!
  const words: { lines: number; word: string }[] = []
  let start = 0
  for (const word of node.textContent!.split(' ')) {
    const range = document.createRange()
    range.setStart(node, start)
    range.setEnd(node, start + word.length)
    const tops = new Set(
      [...range.getClientRects()].map((rect) => Math.round(rect.top)),
    )
    words.push({ lines: tops.size, word })
    start += word.length + 1
  }
  const title = heading.getBoundingClientRect()
  const lead = disc.getBoundingClientRect()
  return {
    below: lead.top >= title.bottom,
    // The disc beside the title: the two overlap in the block direction.
    beside: lead.top < title.bottom && lead.bottom > title.top,
    broken: words.filter(({ lines }) => lines > 1).map(({ word }) => word),
    lead,
    lines: Math.round(
      title.height / Number.parseFloat(getComputedStyle(heading).lineHeight),
    ),
    row: disc.parentElement!.getBoundingClientRect(),
  }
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
      // Button's round corner, half the height.
      expect(getComputedStyle(first).borderTopLeftRadius).toBe('28px')
      expect(getComputedStyle(second).borderTopLeftRadius).toBe('24px')
      expect(getComputedStyle(third).borderTopLeftRadius).toBe('24px')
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

    it('lays a layer at 8% on hover, 10% on focus and 12% on a press', () => {
      render(card())
      for (const button of screen.getAllByRole('button')) {
        expect(getComputedStyle(button).backgroundImage).toBe('none')
        fireEvent.pointerOver(button, { pointerType: 'mouse' })
        expect(alphaOf(layerOf(button))).toBeCloseTo(0.08, 2)
        fireEvent.pointerOut(button, { pointerType: 'mouse' })
        focusByKeyboard(button)
        expect(alphaOf(layerOf(button))).toBeCloseTo(0.1, 2)
        fireEvent.keyDown(button, { key: ' ' })
        expect(alphaOf(layerOf(button))).toBeCloseTo(0.12, 2)
        fireEvent.keyUp(button, { key: ' ' })
        act(() => {
          button.blur()
        })
      }
    })

    it("morphs a pressed action's corner, as Button does, rather than scaling it", () => {
      render(card())
      for (const button of screen.getAllByRole('button')) {
        const resting = Number.parseFloat(
          getComputedStyle(button).borderTopLeftRadius,
        )
        fireEvent.keyDown(button, { key: ' ' })
        const pressed = settle(button)
        expect(Number.parseFloat(pressed.borderTopLeftRadius)).toBeLessThan(
          resting,
        )
        expect(pressed.transform).toBe('none')
        fireEvent.keyUp(button, { key: ' ' })
      }
    })

    it('ripples from the pointer as Button does, the tonal action too', () => {
      render(card())
      for (const button of screen.getAllByRole('button')) {
        expect(button.querySelector('span[aria-hidden="true"]')).not.toBeNull()
      }
    })

    it('draws every layer in the label colour, the tonal action too', () => {
      render(card())
      for (const button of screen.getAllByRole('button')) {
        const label = channels(getComputedStyle(button).color)
        fireEvent.pointerOver(button, { pointerType: 'mouse' })
        expect(channels(layerOf(button))).toEqual(label)
        fireEvent.pointerOut(button, { pointerType: 'mouse' })
        focusByKeyboard(button)
        expect(channels(layerOf(button))).toEqual(label)
        act(() => {
          button.blur()
        })
      }
    })

    it('drops a disabled or pending state handed to it, and still presses', async () => {
      const onPress = vi.fn<() => void>()
      render(
        <SpotlightCard title="Headline">
          {/* @ts-expect-error: an action that does not apply is left out */}
          <SpotlightCard.Action isDisabled isPending onPress={onPress}>
            First action
          </SpotlightCard.Action>
        </SpotlightCard>,
      )
      const button = screen.getByRole('button', { name: 'First action' })
      expect(button.hasAttribute('disabled')).toBe(false)
      expect(button.hasAttribute('aria-busy')).toBe(false)
      // By keyboard, for the reason the next item's tests give.
      await userEvent.tab()
      await userEvent.keyboard('{Enter}')
      expect(onPress).toHaveBeenCalledTimes(1)
    })
  })

  // A title's widest word, measured whole, decides whether it shares the
  // main row with the disc: past the room beside the disc it takes the row,
  // the disc below it, at the size it was set in. The card is sized from the
  // word as this browser draws it, so the word is wider than the room beside
  // the disc and narrower than the row whatever the fonts installed.
  describe("the title's row", () => {
    let restore: (() => void) | undefined

    afterEach(() => {
      restore?.()
      restore = undefined
    })

    it('never shares its row with the disc while a word of it is broken, at a phone width with large text', async () => {
      restore = enlargeTitle()
      render(titled('Settings'))
      await fitBetween('Settings')
      const heading = screen.getByRole('heading')
      expect(getComputedStyle(heading).fontSize).toBe('64px')
      const layout = titleLayout()
      expect(layout.broken.length > 0 && layout.beside).toBe(false)
      expect(layout.broken).toEqual([])
      expect(layout.below).toBe(true)
      // The disc at the row's start edge, below the title, which fits the
      // row and so is not hyphenated.
      expect(layout.lead.left).toBe(layout.row.left)
      expect(getComputedStyle(heading).hyphens).toBe('manual')
    })

    it('puts the disc at the start edge below it, right to left', async () => {
      restore = enlargeTitle()
      render(<div dir="rtl">{titled('Settings')}</div>)
      await fitBetween('Settings')
      const layout = titleLayout()
      expect(layout.broken).toEqual([])
      expect(layout.below).toBe(true)
      expect(layout.lead.right).toBe(layout.row.right)
    })

    it('takes the row at 32px as well, the row wrapping with the title first', async () => {
      render(titled('Responsibilities'))
      await fitBetween('Responsibilities')
      const heading = screen.getByRole('heading')
      expect(getComputedStyle(heading).fontSize).toBe('32px')
      const row = screen.getByTestId('icon').parentElement!.parentElement!
      expect(getComputedStyle(row).flexWrap).toBe('wrap-reverse')
      const layout = titleLayout()
      expect(layout.broken).toEqual([])
      expect(layout.below).toBe(true)
    })

    it('stays beside the disc where it only wraps between words, unhyphenated', async () => {
      render(titled('Headline with several short words'))
      await frames()
      const layout = titleLayout()
      expect(layout.lines).toBeGreaterThan(1)
      expect(layout.broken).toEqual([])
      expect(layout.beside).toBe(true)
      expect(getComputedStyle(screen.getByRole('heading')).hyphens).toBe(
        'manual',
      )
    })

    it('stays beside the disc on one line where it fits', async () => {
      render(titled('Headline'))
      await frames()
      const layout = titleLayout()
      expect(layout.lines).toBe(1)
      expect(layout.beside).toBe(true)
    })

    it('hyphenates a word wider than the whole row, in the page language, rather than overflow', async () => {
      restore = enlargeTitle()
      render(
        titled('Benachrichtigungseinstellungen', undefined, { lang: 'de' }),
      )
      await frames()
      const heading = screen.getByRole('heading')
      const style = getComputedStyle(heading)
      expect(style.hyphens).toBe('auto')
      expect(style.overflowWrap).toBe('break-word')
      expect(style.fontSize).toBe('64px')
      const layout = titleLayout()
      expect(layout.below).toBe(true)
      expect(heading.getBoundingClientRect().width).toBe(layout.row.width)
      expect(heading.scrollWidth).toBeLessThanOrEqual(heading.clientWidth)
    })

    it('keeps the disc beside a title that fits, whatever the meta line holds', async () => {
      // One word wider than the whole row, in the meta rather than the title.
      const meta = 'Benachrichtigungseinstellungsübersichtsseitenvorlage'
      render(titled('Headline', undefined, { meta }))
      await frames()
      const layout = titleLayout()
      expect(layout.beside).toBe(true)
      const line = screen.getByText(meta)
      expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth)
      expect(line.getBoundingClientRect().right).toBeLessThanOrEqual(
        layout.row.right,
      )
    })

    it('measures the next item that takes the card', async () => {
      restore = enlargeTitle()
      const view = render(titled('Benachrichtigungseinstellungen', 'first'))
      await frames()
      view.rerender(titled('Headline', 'second'))
      await frames()
      expect(getComputedStyle(screen.getByRole('heading')).hyphens).toBe(
        'manual',
      )
      view.rerender(titled('Benachrichtigungseinstellungen', 'third'))
      await frames()
      expect(getComputedStyle(screen.getByRole('heading')).hyphens).toBe('auto')
    })

    it('sizes the row by an unseen, unhyphenated copy of a text title only', () => {
      const view = render(titled('Headline'))
      const copy = [...view.container.querySelectorAll('[aria-hidden]')].find(
        (element) => element.textContent === 'Headline',
      )!
      const style = getComputedStyle(copy)
      expect(style.visibility).toBe('hidden')
      expect(style.hyphens).toBe('manual')
      expect(style.overflowWrap).toBe('normal')
      expect(copy.getBoundingClientRect().height).toBe(0)
      view.rerender(<SpotlightCard icon={ICON} title={ELEMENT_TITLE} />)
      expect(
        [...view.container.querySelectorAll('[aria-hidden]')].some(
          (element) => element.textContent === 'Headline',
        ),
      ).toBe(false)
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

    it("moves a pressed corner on Button's transition, and at once when reduced", () => {
      render(card())
      for (const button of screen.getAllByRole('button')) {
        const style = getComputedStyle(button)
        expect(style.transitionProperty).toContain('border-radius')
        expect(style.transitionDuration).toContain('0.15s')
        expect(reducedMotionOf(button, 'transition-duration').reduced).toBe(
          '0s',
        )
      }
    })
  })

  describe('the next item', () => {
    it('keeps keyboard focus on the action pressed as the next item takes the card', async () => {
      render(<Queue />)
      const button = screen.getByRole('button', { name: 'First action' })
      await userEvent.tab()
      expect(document.activeElement).toBe(button)
      await userEvent.keyboard('{Enter}')
      expect(screen.getByRole('heading').textContent).toBe('Item 2')
      const region = screen.getByRole('region', { name: 'Item 2' })
      expect(region.contains(document.activeElement)).toBe(true)
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'First action' }),
      )
    })

    it('fades the text in again for the next item', async () => {
      render(<Queue />)
      const before = screen.getByRole('heading').parentElement!.parentElement!
      // By keyboard: a real click leaves the page out of the keyboard
      // modality the focus tests after this one rely on.
      await userEvent.tab()
      await userEvent.keyboard('{Enter}')
      const after = screen.getByRole('heading').parentElement!.parentElement!
      expect(after).not.toBe(before)
      expect(getComputedStyle(after).animationName).not.toBe('none')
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
        const held = declarationsHeld(button, FORCED_COLORS)
        expect(
          held.get('border-top-style') ??
            getComputedStyle(button).borderTopStyle,
        ).toBe('solid')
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
        const element =
          text === 'Headline'
            ? screen.getByRole('heading')
            : screen.getByText(text)
        const colour = getComputedStyle(element).color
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
    'draws the label of %s at 4.5:1 at rest, hovered, focused and pressed',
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
        fireEvent.pointerOut(button, { pointerType: 'mouse' })

        focusByKeyboard(button)
        const focused = composite(layerOf(button), ground)
        expect(textContrast(label, focused)).toBeGreaterThanOrEqual(4.5)

        fireEvent.keyDown(button, { key: ' ' })
        const pressed = composite(layerOf(button), ground)
        expect(textContrast(label, pressed)).toBeGreaterThanOrEqual(4.5)
        fireEvent.keyUp(button, { key: ' ' })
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

// The tonal action's label over its layered fill, read from what the browser
// draws, under every demo scheme as well as the library's own four. This is
// the check the Storybook a11y run cannot make: axe's colour-contrast rule
// does not resolve the ground under Button's label, which sits in a
// `display: contents` span, so a tonal label below 4.5:1 in a demo scheme
// passed it.
describe.each(Object.entries(demoThemes))(
  'SpotlightCard tonal action in the %s demo scheme',
  (_name, demo) => {
    it('draws its label at 4.5:1 at rest, hovered, focused and pressed', () => {
      const view = render(<ThemeScope theme={demo.theme}>{card()}</ThemeScope>)
      try {
        const fill = fillOf(view.container)
        const button = screen.getByRole('button', { name: 'Second action' })
        const own = getComputedStyle(button).backgroundColor
        const ground = alphaOf(own) === 1 ? own : composite(own, fill)
        const label = getComputedStyle(button).color
        const ratios = { rest: textContrast(label, ground) } as Record<
          string,
          number
        >

        fireEvent.pointerOver(button, { pointerType: 'mouse' })
        ratios.hovered = textContrast(label, composite(layerOf(button), ground))
        fireEvent.pointerOut(button, { pointerType: 'mouse' })

        focusByKeyboard(button)
        ratios.focused = textContrast(label, composite(layerOf(button), ground))

        fireEvent.keyDown(button, { key: ' ' })
        ratios.pressed = textContrast(label, composite(layerOf(button), ground))
        fireEvent.keyUp(button, { key: ' ' })

        // Every state at once, so a failure names each one below 4.5:1.
        expect(
          Object.entries(ratios).filter(([, ratio]) => ratio < 4.5),
        ).toEqual([])
      } finally {
        view.unmount()
      }
    })
  },
)
