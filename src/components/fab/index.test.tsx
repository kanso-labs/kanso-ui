import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import Fab from '.'
import { firePointer } from '../../hooks/useRipple.testing'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'
import {
  colors,
  radii,
  shadows,
  typography,
} from '../../tokens/design.tokens.stylex'

const FORCED_COLORS = 'forced-colors: active'

// Each pair compared by what it resolves to, so a test pins the role rather
// than the colour it happens to be today.
const probeStyles = stylex.create({
  accentFilled: { backgroundColor: colors.accent, color: colors.onAccent },
  accentTonal: {
    backgroundColor: colors.accentSoft,
    color: colors.onAccentSoft,
  },
  corner: { borderRadius: radii.kansoLg },
  inkFilled: { backgroundColor: colors.ink, color: colors.onInk },
  inkTonal: { backgroundColor: colors.container, color: colors.ink },
  label: { fontSize: typography.tBodyStrongSize },
  liftTwo: { boxShadow: shadows.kanso2 },
  // A container narrower than the long label below, as a phone's column is.
  narrow: { inlineSize: '200px' },
  pressedCorner: { borderRadius: radii.kansoMd },
})

// An icon as the README asks for one: `1em` square in `currentColor`, hidden
// from assistive technology. Hoisted, since react-perf rejects an element
// built at the prop.
const ICON = (
  <svg
    aria-hidden="true"
    data-testid="icon"
    fill="currentColor"
    height="1em"
    viewBox="0 0 24 24"
    width="1em"
  />
)

// Focus as a keyboard brings it, which is what React Aria reports as
// focus-visible and what the focus layer is drawn from.
function focusByKeyboard(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  act(() => {
    element.focus()
  })
}

// The boxes of the lines a label's text is laid out on, one per line: a
// flex item reports a single box of its own however many lines it holds.
function lineBoxes(element: HTMLElement) {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getClientRects()
}

// What a probe style resolves to in the page, with the probe torn down again.
function resolved(style: stylex.StyleXStyles) {
  const view = render(<div data-testid="probe" {...stylex.props(style)} />)
  const computed = getComputedStyle(view.getByTestId('probe'))
  const values = {
    background: computed.backgroundColor,
    color: computed.color,
    fontSize: computed.fontSize,
    radius: computed.borderTopLeftRadius,
    shadow: computed.boxShadow,
  }
  view.unmount()
  return values
}

// The label's text alone, measured from its glyphs: the button holds the
// icon and the ripple's surface beside it.
function textBox(element: HTMLElement) {
  const text = [...element.childNodes].find(
    (node) => node.nodeType === Node.TEXT_NODE,
  )
  if (text === undefined) {
    throw new Error('expected the label to hold its text directly')
  }
  const range = document.createRange()
  range.selectNode(text)
  return range.getBoundingClientRect()
}

describe('FAB', () => {
  describe('structure', () => {
    it('is a button named by its aria-label', () => {
      const view = render(<Fab aria-label="Label">{ICON}</Fab>)
      expect(view.getByRole('button', { name: 'Label' }).tagName).toBe('BUTTON')
    })

    it('takes its name from the label in the extended form', () => {
      const view = render(<Fab label="Label">{ICON}</Fab>)
      expect(view.getByRole('button', { name: 'Label' })).toBeDefined()
    })

    it('renders an anchor when given href', () => {
      const view = render(
        <Fab aria-label="Label" href="#first">
          {ICON}
        </Fab>,
      )
      const link = view.getByRole('link', { name: 'Label' })
      expect(link.tagName).toBe('A')
      expect(link).toHaveAttribute('href', '#first')
    })

    it('answers a press from the keyboard', () => {
      const onPress = vi.fn<() => void>()
      const view = render(
        <Fab aria-label="Label" onPress={onPress}>
          {ICON}
        </Fab>,
      )
      const button = view.getByRole('button')

      fireEvent.keyDown(button, { key: 'Enter' })
      fireEvent.keyUp(button, { key: 'Enter' })

      expect(onPress).toHaveBeenCalledTimes(1)
    })
  })

  // Kanso's one FAB, 56px, which the deprecated sizes draw too.
  describe('sizes', () => {
    // First, since the warning is given once per size for the page's life
    // and the table below draws both deprecated sizes.
    it('warns that a size other than md is deprecated', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      render(
        <Fab aria-label="Label" size="xl">
          {ICON}
        </Fab>,
      )
      expect(warn.mock.calls.flat().join(' ')).toContain('deprecated')
      warn.mockRestore()
    })

    it.each(['md', 'lg', 'xl'] as const)(
      'draws a %s FAB 56px square with a 24px icon',
      (size) => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const view = render(
          <Fab aria-label="Label" size={size}>
            {ICON}
          </Fab>,
        )
        const button = view.getByRole('button')
        const box = button.getBoundingClientRect()
        const glyph = view.getByTestId('icon').getBoundingClientRect()

        expect([box.width, box.height]).toEqual([56, 56])
        expect([glyph.width, glyph.height]).toEqual([24, 24])
        expect(getComputedStyle(button).borderTopLeftRadius).toBe(
          resolved(probeStyles.corner).radius,
        )
        warn.mockRestore()
      },
    )

    it('draws the extended FAB 56px tall, 16px in, 8px before its label', () => {
      const view = render(<Fab label="Label">{ICON}</Fab>)
      const button = view.getByRole('button')
      const computed = getComputedStyle(button)
      const icon = view.getByTestId('icon').getBoundingClientRect()
      const label = textBox(view.getByText('Label'))

      expect(button.getBoundingClientRect().height).toBe(56)
      expect(computed.paddingLeft).toBe('16px')
      expect(computed.paddingRight).toBe('20px')
      expect(label.left - icon.right).toBeCloseTo(8, 0)
      expect(computed.fontSize).toBe(resolved(probeStyles.label).fontSize)
      expect(computed.fontWeight).toBe('600')
    })

    it('leads the label from the other side under right-to-left', () => {
      const view = render(
        <div dir="rtl">
          <Fab label="Label">{ICON}</Fab>
        </div>,
      )
      const icon = view.getByTestId('icon').getBoundingClientRect()
      const label = textBox(view.getByText('Label'))

      expect(icon.left).toBeGreaterThan(label.right)
    })
  })

  // A label wider than the FAB's container wrapped onto lines the FAB's
  // fixed height had no room for. It stays on one line, cut short with an
  // ellipsis, and its full text stays reachable.
  describe('a long label', () => {
    const LONG = 'A label long enough to be cut short in a narrow column'

    function renderNarrow() {
      return render(
        <div {...stylex.props(probeStyles.narrow)}>
          <Fab label={LONG}>{ICON}</Fab>
        </div>,
      )
    }

    it('stays on one line, inside its container, ending in an ellipsis', () => {
      const view = renderNarrow()
      const button = view.getByRole('button')
      const label = view.getByText(LONG)
      const computed = getComputedStyle(label)
      const lines = new Set(
        [...lineBoxes(label)].map((rect) => Math.round(rect.top)),
      )

      expect(label).not.toBe(button)
      expect(lines.size).toBe(1)
      expect(button.getBoundingClientRect().width).toBeLessThanOrEqual(200)
      expect(label.scrollWidth).toBeGreaterThan(label.clientWidth)
      expect([computed.whiteSpace, computed.textOverflow]).toEqual([
        'nowrap',
        'ellipsis',
      ])
    })

    // Clipped across and never down, so a reader's wider text spacing
    // keeps the bottom of the line, as Navigation's labels do.
    it('clips across and never down', () => {
      const computed = getComputedStyle(renderNarrow().getByText(LONG))

      expect([computed.overflowX, computed.overflowY]).toEqual([
        'clip',
        'visible',
      ])
    })

    it('keeps the whole label as its name', () => {
      expect(
        renderNarrow().getByRole('button', { name: LONG }),
      ).toBeInTheDocument()
    })

    it('shows the whole label in a tooltip once it is cut short', () => {
      const label = renderNarrow().getByText(LONG)

      fireEvent.pointerOver(label)

      expect(label).toHaveAttribute('title', LONG)
    })

    it('leaves a label that fits untitled', () => {
      const view = render(<Fab label="Label">{ICON}</Fab>)
      const label = view.getByText('Label')

      fireEvent.pointerOver(label)

      expect(label).not.toHaveAttribute('title')
    })
  })

  describe('colour', () => {
    it.each([
      ['ink', 'filled', probeStyles.inkFilled],
      ['ink', 'tonal', probeStyles.inkTonal],
      ['accent', 'filled', probeStyles.accentFilled],
      ['accent', 'tonal', probeStyles.accentTonal],
      // Deprecated: primary draws the accent, secondary and tertiary ink.
      ['primary', 'filled', probeStyles.accentFilled],
      ['secondary', 'filled', probeStyles.inkFilled],
      ['tertiary', 'tonal', probeStyles.inkTonal],
    ] as const)('draws the %s tone %s', (tone, variant, pair) => {
      const expected = resolved(pair)
      const view = render(
        <Fab aria-label="Label" tone={tone} variant={variant}>
          {ICON}
        </Fab>,
      )
      const computed = getComputedStyle(view.getByRole('button'))

      expect(computed.backgroundColor).toBe(expected.background)
      expect(computed.color).toBe(expected.color)
    })

    it("is Kanso's ink FAB by default", () => {
      const expected = resolved(probeStyles.inkFilled)
      const view = render(<Fab aria-label="Label">{ICON}</Fab>)
      const computed = getComputedStyle(view.getByRole('button'))
      expect(computed.backgroundColor).toBe(expected.background)
      expect(computed.color).toBe(expected.color)
    })
  })

  describe('elevation and layers', () => {
    // Kanso's FAB rests at its second shadow, and a pointer changes the
    // layer alone, not the lift.
    it('rests on shadow-kanso-2 and keeps it under a pointer', () => {
      const rest = resolved(probeStyles.liftTwo).shadow
      expect(rest).not.toBe('none')

      const view = render(<Fab aria-label="Label">{ICON}</Fab>)
      const button = view.getByRole('button')
      expect(getComputedStyle(button).boxShadow).toBe(rest)

      fireEvent.pointerOver(button, { pointerType: 'mouse' })

      expect(getComputedStyle(button).boxShadow).toBe(rest)
      expect(getComputedStyle(button).backgroundImage).not.toBe('none')
    })

    it('lays the focus layer over the container for a keyboard', () => {
      const view = render(<Fab aria-label="Label">{ICON}</Fab>)
      const button = view.getByRole('button')
      expect(getComputedStyle(button).backgroundImage).toBe('none')

      focusByKeyboard(button)

      expect(getComputedStyle(button).backgroundImage).not.toBe('none')
      expect(getComputedStyle(button).outlineStyle).toBe('solid')
    })

    // Kanso's Fab page: a press tightens the corners from `radius-lg` to
    // `radius-md`, a change of shape as well as tone.
    it('tightens its corner to radius-kanso-md while pressed', () => {
      const rest = resolved(probeStyles.corner).radius
      const pressed = resolved(probeStyles.pressedCorner).radius
      expect(pressed).not.toBe(rest)

      const view = render(<Fab aria-label="Label">{ICON}</Fab>)
      const button = view.getByRole('button')
      expect(getComputedStyle(button).borderTopLeftRadius).toBe(rest)

      firePointer(button, 'pointerdown', { buttons: 1 })
      for (const animation of button.getAnimations()) {
        animation.finish()
      }

      expect(getComputedStyle(button).borderTopLeftRadius).toBe(pressed)
    })

    it('moves the corner over a transition, at once under reduced motion', () => {
      const view = render(<Fab aria-label="Label">{ICON}</Fab>)
      const button = view.getByRole('button')

      expect(getComputedStyle(button).transitionProperty).toContain(
        'border-radius',
      )
      const { reduced, resting } = reducedMotionOf(
        button,
        'transition-duration',
      )
      expect(resting).not.toBe('0s')
      expect(reduced).toBe('0s')
    })

    it('draws no layer and no shadow while disabled', () => {
      const view = render(
        <Fab aria-label="Label" isDisabled>
          {ICON}
        </Fab>,
      )
      const button = view.getByRole('button')
      fireEvent.pointerOver(button, { pointerType: 'mouse' })

      expect(getComputedStyle(button).boxShadow).toBe('none')
      expect(getComputedStyle(button).backgroundImage).toBe('none')
    })
  })

  // The mode drops the shadow and paints the container over, which left the
  // FAB an icon with nothing round it.
  describe('under forced colours', () => {
    it('draws its container as a ButtonText rule', () => {
      const view = render(<Fab aria-label="Label">{ICON}</Fab>)
      const rules = declarationsHeld(view.getByRole('button'), FORCED_COLORS)

      expect(rules.get('border-top-color')).toBe('buttontext')
      expect(rules.get('border-top-width')).toBe('1px')
    })
  })
})
