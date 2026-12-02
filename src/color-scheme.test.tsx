import type { CSSProperties } from 'react'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { colorScheme, themeScope } from './color-scheme'
import { productThemeStyle } from './product-theme'
import {
  colors,
  motion,
  radii,
  shadows,
  sizing,
  spacing,
  stateLayerOpacity,
  tokenScope,
  typography,
} from './tokens/design.tokens.stylex'

// The scheme's primary in tokens.json, light and dark, which are what
// a pinned scheme has to land on whatever the OS asks for.
const LIGHT_PRIMARY = 'rgb(26, 26, 26)'
const DARK_PRIMARY = 'rgb(236, 236, 236)'

const probeStyles = stylex.create({
  colors: { color: colors.primary },
  motion: { transitionDuration: motion.durationShort1 },
  radii: { borderTopLeftRadius: radii.sm },
  shadows: { boxShadow: shadows.elevation1 },
  sizing: { blockSize: sizing.controlMd },
  spacing: { paddingTop: spacing.md },
  stateLayerOpacity: { opacity: stateLayerOpacity.hover },
  typography: { fontFamily: typography.bodyLargeFont },
})

const OVERRIDE: CSSProperties & Record<'--kui-color-primary', string> = {
  '--kui-color-primary': 'rgb(1, 2, 3)',
}

// The sample product colour, kanso-ui-core's violet, and its primary — its
// accent — in each scheme.
const { productTheme: VIOLET } = demoProductThemes.violet
const VIOLET_PRIMARY = {
  dark: 'rgb(205, 176, 245)',
  light: 'rgb(107, 63, 160)',
}

// The first elevation in each scheme, which Kanso draws deeper in dark.
const ELEVATION1 = {
  dark: 'rgba(0, 0, 0, 0.5) 0px 1px 2px 0px',
  light:
    'rgba(0, 0, 0, 0.06) 0px 1px 2px 0px, rgba(0, 0, 0, 0.04) 0px 2px 8px 0px',
}

type Layer = { className?: string; style?: CSSProperties }

/** The primary colour a probe reads inside `outer`, and `inner` within it. */
function primaryUnder(outer: string, inner = '', style = {}) {
  const view = render(
    <div className={outer} style={style}>
      <div className={inner}>
        <span data-testid="probe" {...stylex.props(probeStyles.colors)} />
      </div>
    </div>,
  )
  const colour = getComputedStyle(view.getByTestId('probe')).color
  view.unmount()
  return colour
}

/** The primary colour a probe reads inside a chain of elements, outermost first. */
function readThrough(...layers: Layer[]) {
  const probe = (
    <span data-testid="probe" {...stylex.props(probeStyles.colors)} />
  )
  const tree = layers.reduceRight(
    (inner, layer) => <div {...layer}>{inner}</div>,
    probe,
  )
  const view = render(tree)
  const colour = getComputedStyle(view.getByTestId('probe')).color
  view.unmount()
  return colour
}

/** The first elevation a probe reads inside `outer`, and `inner` within it. */
function shadowUnder(outer: string, inner = '') {
  const view = render(
    <div className={outer}>
      <div className={inner}>
        <span data-testid="probe" {...stylex.props(probeStyles.shadows)} />
      </div>
    </div>,
  )
  const shadow = getComputedStyle(view.getByTestId('probe')).boxShadow
  view.unmount()
  return shadow
}

// One custom property per var group the scope declares again, each moved
// well clear of its default, and the computed property a probe reads it
// through. Typography's is the plain face rather than a style's own font,
// since a style reaches it through an alias, and the alias has to resolve on
// the scope as well.
const GROUP_PROBES = [
  ['colors', '--kui-color-primary', 'rgb(1, 2, 3)', 'color'],
  ['motion', '--kui-motion-duration-short1', '900ms', 'transition-duration'],
  ['radii', '--kui-radius-sm', '13px', 'border-top-left-radius'],
  [
    'shadows',
    '--kui-shadow-elevation1',
    'rgb(1, 2, 3) 1px 2px 3px 0px',
    'box-shadow',
  ],
  ['sizing', '--kui-sizing-control-md', '77px', 'height'],
  ['spacing', '--kui-spacing-md', '17px', 'padding-top'],
  ['stateLayerOpacity', '--kui-state-layer-opacity-hover', '0.37', 'opacity'],
  [
    'typography',
    '--kui-typography-font-family-plain',
    'Courier',
    'font-family',
  ],
] as const

/** What `property` reads on a probe for `group`, inside `className`. */
function groupUnder(
  className: string,
  group: (typeof GROUP_PROBES)[number][0],
  style: Record<string, string>,
  property: string,
) {
  const view = render(
    <div style={style}>
      <div className={className}>
        <div data-testid="probe" {...stylex.props(probeStyles[group])} />
      </div>
    </div>,
  )
  const value = getComputedStyle(view.getByTestId('probe')).getPropertyValue(
    property,
  )
  view.unmount()
  return value
}

describe('colorScheme', () => {
  it('names two classes, one per scheme', () => {
    expect(colorScheme.dark).not.toBe('')
    expect(colorScheme.light).not.toBe('')
    expect(colorScheme.dark).not.toBe(colorScheme.light)
  })

  // The runner's OS asks for light, so the dark class has to be what
  // turns it dark.
  it('pins the dark scheme against a light OS', () => {
    expect(primaryUnder(colorScheme.dark)).toBe(DARK_PRIMARY)
  })

  // Nested inside the dark class, which stands in for a dark OS, since no
  // test can set the media query: the light class is what turns it back.
  it('pins the light scheme inside a dark one', () => {
    expect(primaryUnder(colorScheme.dark, colorScheme.light)).toBe(
      LIGHT_PRIMARY,
    )
  })

  // The shadows take a value per scheme too, so a pinned dark page draws the
  // dark ones rather than the OS's light ones.
  it('pins the dark shadows against a light OS', () => {
    expect(shadowUnder(colorScheme.dark)).toBe(ELEVATION1.dark)
  })

  it('pins the light shadows inside a dark scheme', () => {
    expect(shadowUnder(colorScheme.dark, colorScheme.light)).toBe(
      ELEVATION1.light,
    )
  })

  // The same paint and `color-scheme` as ThemeScope with `scheme` set, since
  // they are the same classes in two forms.
  it.each([
    ['dark', 'rgb(18, 18, 18)', 'rgb(236, 236, 236)'],
    ['light', 'rgb(250, 250, 250)', 'rgb(26, 26, 26)'],
  ] as const)(
    'paints the %s surface and sets its color-scheme',
    (scheme, background, text) => {
      const view = render(
        <div className={colorScheme[scheme]} data-testid="pinned" />,
      )
      const style = getComputedStyle(view.getByTestId('pinned'))

      expect(style.backgroundColor).toBe(background)
      expect(style.color).toBe(text)
      expect(style.colorScheme).toBe(scheme)
    },
  )

  // A pinned scheme reads the same `--kui-color-*` the OS's one does, so an
  // app's own override still applies under it. A bare value in the class
  // would win over the override instead.
  // Each is a scope as well as a pin, so on an element smaller than `<html>`
  // the overrides around it reach inside, colours or not.
  it.each(['dark', 'light'] as const)(
    'scopes the subtree under the %s scheme',
    (scheme) => {
      expect(
        groupUnder(
          colorScheme[scheme],
          'radii',
          { '--kui-radius-sm': '13px' },
          'border-top-left-radius',
        ),
      ).toBe('13px')
    },
  )

  it.each(['dark', 'light'] as const)(
    'keeps an app override under the %s scheme',
    (scheme) => {
      expect(primaryUnder(colorScheme[scheme], '', OVERRIDE)).toBe(
        'rgb(1, 2, 3)',
      )
    },
  )
})

describe('productThemeStyle', () => {
  const style = productThemeStyle(VIOLET)

  // Each colour the product moves, as one value that follows the scheme: the
  // two of `changes`, or the one where both schemes agree.
  it("declares each of the theme's changes as a light-dark() pair", () => {
    const light: Readonly<Partial<Record<string, string>>> =
      VIOLET.changes.light
    const dark: Readonly<Partial<Record<string, string>>> = VIOLET.changes.dark
    const expected = Object.fromEntries(
      Object.keys(light).map((property) => [
        property,
        light[property] === dark[property]
          ? light[property]
          : `light-dark(${light[property]}, ${dark[property]})`,
      ]),
    )
    expect(Object.keys(light).length).toBeGreaterThan(0)
    expect(style).toEqual(expected)
    expect(style['--kui-color-primary']).toBe('light-dark(#6b3fa0, #cdb0f5)')
  })

  it('hands back the same object for the same theme', () => {
    expect(productThemeStyle(VIOLET)).toBe(style)
  })

  // The runner's OS asks for light.
  it("follows the OS with the product's colours in", () => {
    expect(readThrough({ className: themeScope, style })).toBe(
      VIOLET_PRIMARY.light,
    )
  })

  // What a class switching on prefers-color-scheme alone cannot do: it would
  // draw the product's light primary on a dark pinned page.
  it('follows a dark pin around it against a light OS', () => {
    expect(
      readThrough(
        { className: colorScheme.dark },
        { className: themeScope, style },
      ),
    ).toBe(VIOLET_PRIMARY.dark)
  })

  it('follows a pin on its own element', () => {
    expect(readThrough({ className: colorScheme.dark, style })).toBe(
      VIOLET_PRIMARY.dark,
    )
  })

  // A pin names no colour, so one inside the product keeps it, whichever way
  // the schemes nest.
  it.each([
    ['light', 'dark'],
    ['dark', 'light'],
  ] as const)(
    'keeps the product under a %s pin inside a %s one',
    (inner, outer) => {
      expect(
        readThrough(
          { className: colorScheme[outer], style },
          { className: colorScheme[inner] },
        ),
      ).toBe(VIOLET_PRIMARY[inner])
    },
  )

  it('keeps the product under a scope inside it', () => {
    expect(
      readThrough(
        { className: colorScheme.dark, style },
        { className: themeScope },
      ),
    ).toBe(VIOLET_PRIMARY.dark)
  })

  // The product's colours are overrides themselves, so one nearer the
  // component wins over them, and one beside them on the same element is
  // merged after them.
  it('keeps an app override set inside it or after it', () => {
    expect(
      readThrough(
        { className: colorScheme.dark, style },
        { className: themeScope, style: OVERRIDE },
      ),
    ).toBe('rgb(1, 2, 3)')
    expect(primaryUnder(colorScheme.dark, '', { ...style, ...OVERRIDE })).toBe(
      'rgb(1, 2, 3)',
    )
  })
})

describe('themeScope', () => {
  it('names a class', () => {
    expect(themeScope).not.toBe('')
  })

  // The list above is the test's half of the generator's SCOPED_GROUPS, so a
  // group added there without a probe here fails rather than passing unread.
  // The one more is the colour defaults, which take no override of their own:
  // what declaring them again is for, a pin below `:root` reaching them once
  // `light-dark()` is lowered, is probed by scripts/check-package.mjs.
  it('has a probe for every group it declares again', () => {
    expect(tokenScope).toHaveLength(GROUP_PROBES.length + 1)
  })

  // The override sits on the element around the scope, the harder of the
  // two places: on the scope itself it is in scope there just the same.
  it.each(GROUP_PROBES)(
    'resolves a %s override declared around it',
    (group, property, value, read) => {
      expect(groupUnder(themeScope, group, { [property]: value }, read)).toBe(
        value === '900ms' ? '0.9s' : value,
      )
    },
  )

  // What the scope is for, and so what proves the cases above are its work:
  // with no scope, the tokens a probe reads resolved on `:root`, and an
  // override on an element below it reaches nothing.
  it.each(GROUP_PROBES)(
    'leaves a %s override on a plain element unread',
    (group, property, value, read) => {
      expect(groupUnder('', group, { [property]: value }, read)).not.toBe(
        value === '900ms' ? '0.9s' : value,
      )
    },
  )

  it('follows the OS when nothing around it pins a scheme', () => {
    expect(primaryUnder(themeScope)).toBe(LIGHT_PRIMARY)
  })

  // A scope declares the colours again but not the defaults they fall back
  // to, which is what keeps a scope inside a dark page dark.
  it('keeps the scheme pinned around it', () => {
    expect(primaryUnder(colorScheme.dark, themeScope)).toBe(DARK_PRIMARY)
  })

  it('keeps an override under the scheme pinned around it', () => {
    expect(primaryUnder(colorScheme.dark, themeScope, OVERRIDE)).toBe(
      'rgb(1, 2, 3)',
    )
  })
})
