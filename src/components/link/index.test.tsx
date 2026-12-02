import * as stylex from '@stylexjs/stylex'
import { fireEvent, render } from '@testing-library/react'
import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'

import Link from '.'
import {
  declarationsHeld,
  rulesReaching,
} from '../../styles/stylesheet.testing'
import { colors, stateLayerOpacity } from '../../tokens/design.tokens.stylex'

// Compared against elements styled straight from the tokens rather than hex
// literals, so the assertions pin which role a tone reaches for without also
// pinning what that role currently resolves to.
const probeStyles = stylex.create({
  // The same declaration the component writes for its disabled state, so it
  // hashes to the same atomic class — see chip/index.test.tsx for the pattern.
  disabledColor: {
    color: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`,
  },
  focusRing: { color: colors.focusRing },
  primary: { color: colors.accent },
})

const harnessStyles = stylex.create({
  prose: {
    color: 'rgb(10, 20, 30)',
    fontFamily: 'Georgia, serif',
    fontSize: '29px',
  },
})

function classesOf(props: { className?: string | undefined }) {
  const classes = (props.className ?? '').split(' ').filter(Boolean)
  // An empty list would make `every` below vacuously true, so it is a broken
  // assertion rather than a passing one.
  if (classes.length === 0) {
    throw new Error('expected the probe style to generate at least one class')
  }
  return classes
}

const DISABLED_CLASSES = classesOf(stylex.props(probeStyles.disabledColor))

/**
 * A pointer of `pointerType` moving onto the link. React derives
 * `onPointerEnter` from the bubbling `pointerover`, which is what React
 * Aria's hover listens to.
 */
function pointerOnto(link: HTMLElement, pointerType: 'mouse' | 'touch') {
  fireEvent.pointerOver(link, { pointerId: 1, pointerType })
}

function primaryColor() {
  const probe = render(
    <div data-testid="probe" {...stylex.props(probeStyles.primary)} />,
  )
  const value = getComputedStyle(probe.getByTestId('probe')).color
  probe.unmount()
  return value
}

/** The computed colour a probe styled with `style` resolves to. */
function probeColor(style: stylex.StyleXStyles) {
  const probe = render(<div data-testid="probe" {...stylex.props(style)} />)
  const value = getComputedStyle(probe.getByTestId('probe')).color
  probe.unmount()
  return value
}

function setup(props: Partial<Parameters<typeof Link>[0]> = {}) {
  const view = render(
    <Link data-testid="link" href="#first" {...props}>
      Label
    </Link>,
  )
  return { ...view, link: view.getByTestId('link') }
}

describe('link', () => {
  describe('structure', () => {
    it('renders an anchor carrying its href and children', () => {
      const { link } = setup()
      expect(link.tagName).toBe('A')
      expect(link.getAttribute('href')).toBe('#first')
      expect(link.textContent).toBe('Label')
    })

    it('passes attributes through to the element', () => {
      const { link } = setup({ rel: 'noreferrer', target: '_blank' })
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noreferrer')
    })

    // React Aria's `render` is a function handed the anchor's props, which is
    // how a router's own link component takes the place of the plain <a>.
    it('hands its props to a render function from the call site', () => {
      const { link } = setup({
        render: (props) => createElement('a', { ...props, 'data-wrapped': '' }),
      })
      expect(link.tagName).toBe('A')
      expect(link.getAttribute('href')).toBe('#first')
      expect(link.hasAttribute('data-wrapped')).toBe(true)
    })

    // An anchor with nowhere to go is not a link to a browser, so React Aria
    // renders a span and gives it the role instead.
    it('renders a span announced as a link when it has no href', () => {
      const view = render(<Link data-testid="link">Label</Link>)
      const link = view.getByTestId('link')
      expect(link.tagName).toBe('SPAN')
      expect(link.getAttribute('role')).toBe('link')
      expect(link.hasAttribute('href')).toBe(false)
    })
  })

  describe('disabled', () => {
    it('renders a span announced as a disabled link', () => {
      const { link } = setup({ isDisabled: true })
      expect(link.tagName).toBe('SPAN')
      expect(link.getAttribute('role')).toBe('link')
      expect(link.hasAttribute('href')).toBe(false)
      expect(link.getAttribute('aria-disabled')).toBe('true')
    })

    // No `:disabled` matches a span, so the colour has to come from the render
    // state — and it has to replace the tone's colour outright.
    it('takes the disabled colour in place of its tone', () => {
      const { link } = setup({ isDisabled: true })
      expect(
        DISABLED_CLASSES.every((name) => link.classList.contains(name)),
      ).toBe(true)

      const view = render(
        <Link data-testid="enabled" href="#first">
          Label
        </Link>,
      )
      const enabled = view.getByTestId('enabled')
      expect(
        DISABLED_CLASSES.some((name) => enabled.classList.contains(name)),
      ).toBe(false)
    })

    // Forced colours repaint the faded mix in the colour of enabled text, so
    // a disabled link read as a live one there. It names `GrayText`, as
    // every other disabled control does, for its text and for its rule.
    it('draws in GrayText under forced colours', () => {
      const { link } = setup({ isDisabled: true, underline: 'always' })
      const forced = declarationsHeld(link, 'forced-colors: active')

      expect(forced.get('color')).toBe('graytext')
      expect(forced.get('text-decoration-color')).toBe('graytext')
    })

    it('leaves an enabled link to the mode', () => {
      const { link } = setup()
      const forced = declarationsHeld(link, 'forced-colors: active')

      expect(forced.get('color')).toBeUndefined()
      expect(forced.get('text-decoration-color')).toBeUndefined()
    })
  })

  describe('behaviour', () => {
    it('reports a press', () => {
      const onPress = vi.fn<() => void>()
      const { link } = setup({ onPress })
      fireEvent.click(link)
      expect(onPress).toHaveBeenCalledOnce()
    })

    // React Aria forwards only the labelling `aria-*` props on its own, so
    // a link marked current or in control of something would lose the mark.
    it('forwards aria attributes React Aria would drop', () => {
      const { link } = setup({ 'aria-current': 'page', 'aria-expanded': true })
      expect(link.getAttribute('aria-current')).toBe('page')
      expect(link.getAttribute('aria-expanded')).toBe('true')
    })

    // React Aria's own keyboard handlers stop propagation, which is its
    // convention rather than the DOM's; put on the element directly, an
    // Escape pressed on a link inside a dialog still reaches the dialog.
    it('keeps its keyboard handlers on the element, where they bubble', () => {
      const inner = vi.fn<() => void>()
      const outer = vi.fn<() => void>()
      const view = render(
        <div onKeyDown={outer} role="presentation">
          <Link href="#first" onKeyDown={inner}>
            Label
          </Link>
        </div>,
      )
      fireEvent.keyDown(view.getByRole('link'), { key: 'Escape' })
      expect(inner).toHaveBeenCalledOnce()
      expect(outer).toHaveBeenCalledOnce()
    })
  })

  // A link is a run of words inside something else, so it must not impose a
  // size or a face on the sentence it interrupts.
  describe('typography', () => {
    it('takes its type from the surrounding text', () => {
      const view = render(
        <div {...stylex.props(harnessStyles.prose)}>
          <Link data-testid="link" href="#first">
            Label
          </Link>
        </div>,
      )
      const computed = getComputedStyle(view.getByTestId('link'))
      expect(computed.fontSize).toBe('29px')
      expect(computed.fontFamily).toContain('Georgia')
    })

    it('takes the surrounding colour when told to inherit', () => {
      const view = render(
        <div {...stylex.props(harnessStyles.prose)}>
          <Link data-testid="link" href="#first" tone="inherit">
            Label
          </Link>
        </div>,
      )
      expect(getComputedStyle(view.getByTestId('link')).color).toBe(
        'rgb(10, 20, 30)',
      )
    })
  })

  describe('tone', () => {
    it('marks itself out from the surrounding text by default', () => {
      const expected = primaryColor()
      const view = render(
        <div {...stylex.props(harnessStyles.prose)}>
          <Link data-testid="link" href="#first">
            Label
          </Link>
        </div>,
      )
      const actual = getComputedStyle(view.getByTestId('link')).color
      expect(actual).toBe(expected)
      // Without this the assertion above would also pass if primary happened
      // to resolve to the prose colour the harness sets.
      expect(actual).not.toBe('rgb(10, 20, 30)')
    })
  })

  // Colour alone fails anyone who cannot separate the two hues, so the rule
  // has to be there without hovering.
  describe('underline', () => {
    it('draws the rule at rest by default', () => {
      const { link } = setup()
      expect(getComputedStyle(link).textDecorationLine).toBe('underline')
    })

    it('holds the rule back until hover when asked', () => {
      const { link } = setup({ underline: 'hover' })
      expect(getComputedStyle(link).textDecorationLine).toBe('none')
    })

    it('draws no rule at all when asked', () => {
      const { link } = setup({ underline: 'none' })
      expect(getComputedStyle(link).textDecorationLine).toBe('none')
    })

    // Kanso's rule: 1px, 3px under the text, in the link's own colour, so
    // where the accent is ink the rule is what tells the link from its
    // sentence, and it clears the contrast the text itself does.
    it("draws Kanso's rule in the link's own colour", () => {
      const { link } = setup()
      const style = getComputedStyle(link)
      expect(style.textDecorationColor).toBe(probeColor(probeStyles.primary))
      expect(style.textDecorationThickness).toBe('1px')
      expect(style.textUnderlineOffset).toBe('3px')
    })

    it('draws the rule in the surrounding colour when told to inherit', () => {
      const view = render(
        <div {...stylex.props(harnessStyles.prose)}>
          <Link data-testid="link" href="#first" tone="inherit">
            Label
          </Link>
        </div>,
      )
      const style = getComputedStyle(view.getByTestId('link'))
      expect(style.textDecorationLine).toBe('underline')
      expect(style.textDecorationColor).toBe('rgb(10, 20, 30)')
    })
  })

  // Hover is React Aria's render state rather than `:hover`: a tap leaves a
  // touch screen's emulated pointer over what was tapped, which kept a
  // tapped link lit until the next tap.
  describe('hover', () => {
    // Kanso's hover thickens the rule and leaves the colour, so colour is
    // never the only thing that changes.
    it('thickens the rule under a mouse and keeps its colour', () => {
      const expected = primaryColor()
      const { link } = setup()

      pointerOnto(link, 'mouse')

      const style = getComputedStyle(link)
      expect(style.textDecorationLine).toBe('underline')
      expect(style.textDecorationThickness).toBe('2px')
      expect(style.color).toBe(expected)
    })

    it('draws a rule held back until hover under a mouse', () => {
      const { link } = setup({ tone: 'inherit', underline: 'hover' })

      pointerOnto(link, 'mouse')

      expect(getComputedStyle(link).textDecorationLine).toBe('underline')
    })

    it('stays at rest under a touch', () => {
      const { link } = setup({ tone: 'inherit', underline: 'hover' })

      pointerOnto(link, 'touch')

      const style = getComputedStyle(link)
      expect(style.textDecorationLine).toBe('none')
      expect(style.textDecorationThickness).toBe('1px')
    })

    // Its cursor says it cannot be followed, and an underline coming on
    // under the pointer said the opposite.
    it('draws no rule under a pointer on a disabled link', () => {
      const { link } = setup({ isDisabled: true, underline: 'hover' })

      pointerOnto(link, 'mouse')

      expect(getComputedStyle(link).textDecorationLine).toBe('none')
    })

    it.each([
      ['an underlined link', { underline: 'always' }],
      ['a link underlined on hover', { underline: 'hover' }],
      [
        'a disabled link underlined on hover',
        { isDisabled: true, underline: 'hover' },
      ],
    ] as const)('reaches %s through no `:hover` rule', (_case, props) => {
      const { link } = setup(props)
      const viaHover = rulesReaching(link).filter(
        (rule) => rule.pseudo === 'hover',
      )
      expect(viaHover).toEqual([])
    })
  })

  describe('focus', () => {
    // Keyboard focus has to be visible, and the ring is the only thing that
    // shows it — the colour and underline are already there at rest.
    it('shows a ring on keyboard focus and none at rest', () => {
      const { link } = setup()
      expect(getComputedStyle(link).outlineStyle).toBe('none')

      link.focus()
      expect(document.activeElement).toBe(link)
      const style = getComputedStyle(link)
      expect(style.outlineStyle).toBe('solid')
      expect(style.outlineWidth).toBe('2px')
      expect(style.outlineOffset).toBe('2px')
      expect(style.outlineColor).toBe(probeColor(probeStyles.focusRing))
    })
  })
})
