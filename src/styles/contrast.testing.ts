import type { CSSProperties, ReactElement } from 'react'

import { demoProductThemes, demoThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { createElement } from 'react'

import { colorScheme, themeScope } from '../color-scheme'
import { productThemeStyle } from '../product-theme'
import { colors } from '../tokens/design.tokens.stylex'

// What the contrast suites share: the four schemes the library is shown in —
// its own light and dark, and the sample product colour, kanso-ui-core's
// violet, over each — and WCAG's arithmetic, read off the colours the
// browser computes rather than off the tokens, so a component drawing a pair
// in another role fails even when every token is fine.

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

// Each demo scheme kanso-ui-core ships, a `--kui-*` map declared over the
// token scope as `ThemeScope` declares one. Their colours reach a component
// through the showcase alone, where axe neither hovers nor presses, so a pair
// a scheme moves is held to its ratio here beside the four above.
const DEMO_SCHEMES: readonly (readonly [string, Scheme])[] = Object.entries(
  demoThemes,
).map(([name, { theme }]): [string, Scheme] => [
  name,
  {
    className: themeScope,
    // A `--kui-*` map is the custom properties it declares, which React
    // writes on the element as they are, as `ThemeScope` writes them.
    style: Object.fromEntries(Object.entries(theme)),
  },
])

const probeStyles = stylex.create({
  accent: { backgroundColor: colors.accent },
  ink: { backgroundColor: colors.ink },
  paper: { backgroundColor: colors.paper },
  surface: { backgroundColor: colors.kansoSurface },
})

/** The roles a scheme resolves to, as the browser computes them. */
type Probes = { accent: string; ink: string; paper: string; surface: string }

/**
 * The channels of a computed colour, 0 to 255, and its alpha. Chromium
 * computes a `color-mix()` in srgb as `color(srgb r g b / a)`, its channels 0
 * to 1, and everything else as `rgb()` or `rgba()`.
 */
function channelsOf(colour: string) {
  const parts = (colour.match(/[\d.]+/g) ?? []).map(Number)
  if (colour.startsWith('color(srgb')) {
    const [r, g, b, a = 1] = parts
    return { a, b: b * 255, g: g * 255, r: r * 255 }
  }
  const [r, g, b, a = 1] = parts
  return { a, b, g, r }
}

/** A translucent `layer` laid over an opaque `ground`, as an `rgb()` colour. */
function composite(layer: string, ground: string) {
  const top = channelsOf(layer)
  const under = channelsOf(ground)
  const mix = (one: number, two: number) =>
    Math.round(one * top.a + two * (1 - top.a))
  return `rgb(${mix(top.r, under.r)}, ${mix(top.g, under.g)}, ${mix(top.b, under.b)})`
}

/** WCAG's contrast ratio between two opaque colours. */
function contrastOf(one: string, two: string) {
  const a = luminanceOf(one)
  const b = luminanceOf(two)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/**
 * Renders `element` inside the scheme, beside probes of the roles the
 * assertions compare with, and hands both to `read` before unmounting.
 */
function drawn<T>(
  scheme: Scheme,
  element: ReactElement,
  read: (root: HTMLElement, probes: Probes) => T,
): T {
  const { probes, root, unmount } = mount(scheme, element)
  const result = read(root, probes)
  unmount()
  return result
}

/**
 * `drawn` for a reading that has to wait, such as one behind a real pointer
 * hovering through `userEvent.hover`, which is the only way a `:hover` rule
 * applies. Unmounts once `read` settles, whether it passes or throws.
 */
async function drawnAsync<T>(
  scheme: Scheme,
  element: ReactElement,
  read: (root: HTMLElement, probes: Probes) => Promise<T>,
): Promise<T> {
  const { probes, root, unmount } = mount(scheme, element)
  try {
    return await read(root, probes)
  } finally {
    unmount()
  }
}

/** WCAG's relative luminance of an opaque colour. */
function luminanceOf(colour: string) {
  const { a, b, g, r } = channelsOf(colour)
  // A translucent colour would be read here as though it were solid, which
  // would report a ratio nothing on screen has.
  if (a !== 1) {
    throw new Error(`expected an opaque colour, got ${colour}`)
  }
  const [red, green, blue] = [r, g, b].map((part) => {
    const channel = part / 255
    return channel <= 0.039_28
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** Renders `element` inside the scheme, beside the probes `drawn` reads. */
function mount(scheme: Scheme, element: ReactElement) {
  const view = render(
    createElement(
      'div',
      scheme,
      probe('accent'),
      probe('ink'),
      probe('paper'),
      probe('surface'),
      createElement('div', { 'data-testid': 'subject' }, element),
    ),
  )
  const colourOf = (id: keyof Probes) =>
    getComputedStyle(view.getByTestId(id)).backgroundColor
  const probes = {
    accent: colourOf('accent'),
    ink: colourOf('ink'),
    paper: colourOf('paper'),
    surface: colourOf('surface'),
  }
  return {
    probes,
    root: view.getByTestId('subject'),
    unmount: () => {
      view.unmount()
    },
  }
}

/** A swatch of one role, for `drawn` to read back. */
function probe(id: keyof Probes) {
  return createElement('div', {
    'data-testid': id,
    ...stylex.props(probeStyles[id]),
  })
}

/** Finishes `element`'s transitions, so a computed colour is where it rests. */
function settle(element: Element) {
  for (const animation of element.getAnimations()) {
    animation.finish()
  }
  return getComputedStyle(element)
}

export type { Probes, Scheme }

export {
  channelsOf,
  composite,
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  drawnAsync,
  SCHEMES,
  settle,
}
