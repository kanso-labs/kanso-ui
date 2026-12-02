import type { CSSProperties, ReactElement } from 'react'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { colorScheme } from '../color-scheme'
import Button from '../components/button'
import Fab from '../components/fab'
import IconButton from '../components/icon-button'
import Link from '../components/link'
import { productThemeStyle } from '../product-theme'
import { colors } from '../tokens/design.tokens.stylex'

// The actions family's colour pairs, read off what the browser draws in each
// scheme the library is shown in: its own light and dark, and the sample
// product colour, kanso-ui-core's violet, over each. Kanso's boundaries and state indicators clear 3:1 against the
// page, and its labels 4.5:1 against their container, as WCAG 2.2 AA asks.
// The pairs are read from the rendered components rather than from the
// tokens, so a component that draws a pair in another role fails here even
// when every token is fine.

/** The classes and the declarations a scheme puts on the element around. */
type Scheme = { className: string; style?: CSSProperties }

// The sample product colour's declarations, kanso-ui-core's violet.
const VIOLET = productThemeStyle(demoProductThemes.violet.productTheme)

const SCHEMES: readonly (readonly [string, Scheme])[] = [
  ['light', { className: colorScheme.light }],
  ['dark', { className: colorScheme.dark }],
  ['Violet light', { className: colorScheme.light, style: VIOLET }],
  ['Violet dark', { className: colorScheme.dark, style: VIOLET }],
]

const probeStyles = stylex.create({
  paper: { backgroundColor: colors.paper },
  surface: { backgroundColor: colors.kansoSurface },
})

/** WCAG's contrast ratio between two `rgb()` colours. */
function contrastOf(one: string, two: string) {
  const a = luminanceOf(one)
  const b = luminanceOf(two)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** The computed style of `element` drawn inside the scheme's classes. */
function drawn(scheme: Scheme, element: ReactElement) {
  const view = render(
    <div {...scheme}>
      <div data-testid="paper" {...stylex.props(probeStyles.paper)} />
      <div data-testid="surface" {...stylex.props(probeStyles.surface)} />
      <div data-testid="subject">{element}</div>
    </div>,
  )
  const subject = view.getByTestId('subject').firstElementChild
  if (!(subject instanceof HTMLElement)) {
    throw new TypeError('expected the subject to render an element')
  }
  const style = getComputedStyle(subject)
  const result = {
    background: style.backgroundColor,
    border: style.borderTopColor,
    color: style.color,
    outline: style.outlineColor,
    paper: getComputedStyle(view.getByTestId('paper')).backgroundColor,
    surface: getComputedStyle(view.getByTestId('surface')).backgroundColor,
  }
  view.unmount()
  return result
}

/** WCAG's relative luminance of an opaque `rgb()` colour. */
function luminanceOf(colour: string) {
  const parts = (colour.match(/[\d.]+/g) ?? []).map(Number)
  // A translucent colour would be read here as though it were solid, which
  // would report a ratio nothing on screen has.
  if (parts.length !== 3 && parts[3] !== 1) {
    throw new Error(`expected an opaque colour, got ${colour}`)
  }
  const [r, g, b] = parts.slice(0, 3).map((part) => {
    const channel = part / 255
    return channel <= 0.039_28
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const ICON = <svg aria-hidden="true" />

describe.each(SCHEMES)('the actions family in %s', (_name, scheme) => {
  // The finding this family's move to Kanso fixed first: an outlined
  // control's edge was `outline-variant`, 1.23:1 against the page.
  describe('boundaries, 3:1 against the page', () => {
    it.each([
      ['an outlined Button', () => <Button variant="outlined">Label</Button>],
      [
        'an outlined IconButton',
        () => (
          <IconButton aria-label="Label" variant="outlined">
            {ICON}
          </IconButton>
        ),
      ],
    ])('draws the edge of %s', (_case, element) => {
      const style = drawn(scheme, element())
      expect(contrastOf(style.border, style.paper)).toBeGreaterThanOrEqual(3)
      expect(contrastOf(style.border, style.surface)).toBeGreaterThanOrEqual(3)
    })

    it("draws Kanso's focus ring", () => {
      const style = drawn(scheme, <Button>Label</Button>)
      expect(contrastOf(style.outline, style.paper)).toBeGreaterThanOrEqual(3)
    })
  })

  describe('labels, 4.5:1 against their container', () => {
    it.each([
      ['filled', () => <Button variant="filled">Label</Button>],
      ['accent', () => <Button variant="accent">Label</Button>],
      ['tonal', () => <Button variant="tonal">Label</Button>],
      ['critical', () => <Button variant="critical">Label</Button>],
      ['filled, selected', () => <Button defaultSelected>Label</Button>],
      [
        'tonal, selected',
        () => (
          <Button defaultSelected variant="tonal">
            Label
          </Button>
        ),
      ],
      [
        'outlined, selected',
        () => (
          <Button defaultSelected variant="outlined">
            Label
          </Button>
        ),
      ],
      ['an ink FAB', () => <Fab label="Label">{ICON}</Fab>],
      [
        'an accent FAB',
        () => (
          <Fab label="Label" tone="accent">
            {ICON}
          </Fab>
        ),
      ],
      [
        'a tonal ink FAB',
        () => (
          <Fab label="Label" variant="tonal">
            {ICON}
          </Fab>
        ),
      ],
      [
        'a tonal accent FAB',
        () => (
          <Fab label="Label" tone="accent" variant="tonal">
            {ICON}
          </Fab>
        ),
      ],
    ])('draws a %s label', (_case, element) => {
      const style = drawn(scheme, element())
      expect(contrastOf(style.color, style.background)).toBeGreaterThanOrEqual(
        4.5,
      )
    })

    it.each([
      ['an outlined Button', () => <Button variant="outlined">Label</Button>],
      ['a text Button', () => <Button variant="text">Label</Button>],
      ['a Link', () => <Link href="#first">Label</Link>],
    ])('draws %s on the page', (_case, element) => {
      const style = drawn(scheme, element())
      expect(contrastOf(style.color, style.paper)).toBeGreaterThanOrEqual(4.5)
    })
  })

  // A selected toggle differs from an unselected one by more than its fill
  // — its corner changes too, and a Button's label turns bold — and the fill
  // or edge that marks it clears 3:1 against the page. An outlined toggle is
  // marked by its edge, which turns ink around a container fill.
  describe('selected indicators, 3:1 against the page', () => {
    it.each([
      ['filled', 'background'],
      ['outlined', 'border'],
      ['tonal', 'border'],
    ] as const)('marks a selected %s toggle', (variant, part) => {
      const style = drawn(
        scheme,
        <Button defaultSelected variant={variant}>
          Label
        </Button>,
      )
      expect(contrastOf(style[part], style.paper)).toBeGreaterThanOrEqual(3)
    })

    it.each([
      ['filled', 'background'],
      ['outlined', 'border'],
      // A selected standard toggle has no container: its filled ink icon is
      // the mark, as Material Design's standard toggle draws it.
      ['standard', 'color'],
      ['tonal', 'border'],
    ] as const)('marks a selected %s IconButton', (variant, part) => {
      const style = drawn(
        scheme,
        <IconButton aria-label="Label" defaultSelected variant={variant}>
          {ICON}
        </IconButton>,
      )
      expect(contrastOf(style[part], style.paper)).toBeGreaterThanOrEqual(3)
    })

    // A standard toggle has no container either way, so its icon's colour
    // is what shows a selection at rest beside the corner: `ink-muted` while
    // off, `ink` once on. The icon that is off still clears 3:1 against the
    // page, as a control's icon has to.
    it('draws an unselected standard IconButton in ink-muted, on the page', () => {
      const style = drawn(
        scheme,
        <IconButton aria-label="Label" defaultSelected={false}>
          {ICON}
        </IconButton>,
      )
      expect(contrastOf(style.color, style.paper)).toBeGreaterThanOrEqual(3)
      expect(contrastOf(style.color, style.surface)).toBeGreaterThanOrEqual(3)
    })

    it('draws a selected standard IconButton in another colour than an unselected one', () => {
      const off = drawn(
        scheme,
        <IconButton aria-label="Label" defaultSelected={false}>
          {ICON}
        </IconButton>,
      )
      const on = drawn(
        scheme,
        <IconButton aria-label="Label" defaultSelected>
          {ICON}
        </IconButton>,
      )
      expect(on.color).not.toBe(off.color)
    })
  })
})
