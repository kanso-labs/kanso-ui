import { dark, light } from '@kanso-labs/kanso-ui-core'
import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import css from '@kanso-labs/kanso-ui-core/tokens.css?raw'
import { describe, expect, it } from 'vitest'

import { colorScheme } from '../color-scheme'
import { productThemeStyle } from '../product-theme'
import {
  colors,
  motion,
  radii,
  shadows,
  sizing,
  spacing,
  stateLayerOpacity,
  typography,
} from './design.tokens.stylex'

// The generated StyleX theme as text. A glob rather than a `?raw` import,
// which the linter would resolve to the module itself and find no default
// export in.
const [theme = ''] = Object.values(
  import.meta.glob<string>('./design.tokens.stylex.ts', {
    eager: true,
    import: 'default',
    query: '?raw',
  }),
)

/** The block of `css` that opens at `selector`, up to its first `}`. */
function blockAt(selector: string) {
  const start = css.indexOf(selector)
  return css.slice(start, css.indexOf('}', start))
}

/** The custom properties a source names, once each. */
function propertiesIn(source: string, pattern: RegExp) {
  return new Set([...source.matchAll(pattern)].map((match) => match[1]))
}

const DECLARATION = /^\s*(--kui-[\w-]+):/gmu

// Every group a component reads, under the prefix of the custom properties it
// falls back through: `colors.onSurface` is `--kui-color-on-surface`, and
// `spacing.kanso2xs` is `--kui-spacing-kanso-2xs`.
const GROUPS = [
  ['--kui-color-', colors],
  ['--kui-motion-', motion],
  ['--kui-radius-', radii],
  ['--kui-shadow-', shadows],
  ['--kui-sizing-', sizing],
  ['--kui-spacing-', spacing],
  ['--kui-state-layer-opacity-', stateLayerOpacity],
  ['--kui-typography-', typography],
] as const

// The families with a value per scheme, which kanso-ui-core's `dark` map and
// its products' maps restate.
const SCHEMED = ['--kui-color-', '--kui-shadow-']

/** Whether a property has a value per scheme. */
function isSchemed(name: string) {
  return SCHEMED.some((prefix) => name.startsWith(prefix))
}

// The CSS property each family is computed through, so a value is compared
// by what the browser makes of it: the stylesheet writes `rgba(0, 0, 0,
// 0.06)` as `#0000000f`, `500ms` as `.5s` and an alias as a `var()`, and the
// maps write neither.
const PROPERTIES: [RegExp, string][] = [
  [/^--kui-color-/u, 'color'],
  [/^--kui-shadow-/u, 'box-shadow'],
  [/^--kui-radius-/u, 'border-top-left-radius'],
  [/^--kui-(?:sizing|spacing)-/u, 'width'],
  [/^--kui-state-layer-opacity-/u, 'opacity'],
  [/^--kui-motion-duration-/u, 'transition-duration'],
  [/^--kui-motion-easing-/u, 'transition-timing-function'],
  [/^--kui-typography-(?:font-family-|.*-font$)/u, 'font-family'],
  [/^--kui-typography-(?:weight-|.*-weight$)/u, 'font-weight'],
  [/^--kui-typography-.*-size$/u, 'font-size'],
  [/^--kui-typography-.*-line-height$/u, 'line-height'],
  [/^--kui-typography-.*-tracking$/u, 'letter-spacing'],
]

type Scheme = 'dark' | 'light'

/**
 * What `value` computes to as `name`'s property, on a probe inside `parent`,
 * in `scheme` where one is given and in the scheme around it where not. A
 * value the property rejects is an error rather than an empty string, which
 * would match any other rejected value.
 */
function computed(
  name: string,
  value: string,
  scheme?: Scheme,
  parent: HTMLElement = document.body,
) {
  const property = propertyFor(name)
  const probe = document.createElement('div')
  if (scheme !== undefined) probe.style.colorScheme = scheme
  probe.style.setProperty(property, value)
  if (probe.style.getPropertyValue(property) === '') {
    throw new Error(`${property} rejects ${name}'s value, ${value}`)
  }
  parent.append(probe)
  const result = getComputedStyle(probe).getPropertyValue(property)
  probe.remove()
  return result
}

/** A map of kanso-ui-core's, computed, and only its per-scheme half if asked. */
function computedMap(
  map: Record<string, string | undefined>,
  scheme: Scheme,
  schemedOnly = false,
) {
  return Object.fromEntries(
    Object.entries(map)
      .filter(([name]) => !schemedOnly || isSchemed(name))
      .map(([name, value = '']) => [name, computed(name, value, scheme)]),
  )
}

/** The custom property each key of a group falls back through. */
function nameOf(prefix: string, key: string) {
  const kebab = key.replaceAll(/[A-Z]/gu, (m) => `-${m.toLowerCase()}`)
  return `${prefix}${kebab.replace(/^kanso(?=\d)/u, 'kanso-')}`
}

/** The CSS property `name` is computed through. */
function propertyFor(name: string) {
  const property = PROPERTIES.find(([pattern]) => pattern.test(name))?.[1]
  if (property === undefined) {
    throw new Error(`no CSS property to compute ${name} through`)
  }
  return property
}

/**
 * What each property the theme reads computes to inside an element given
 * `className`, as a component there would read it: in whatever scheme the
 * class pins, or none.
 */
function themeValues(
  className: string,
  schemedOnly = false,
  style: object = {},
) {
  const element = document.createElement('div')
  element.className = className
  for (const [property, value] of Object.entries(style)) {
    element.style.setProperty(property, String(value))
  }
  document.body.append(element)
  const values: Record<string, string> = {}
  for (const [prefix, group] of GROUPS) {
    if (schemedOnly && !isSchemed(prefix)) continue
    for (const [key, reference] of Object.entries(group)) {
      // StyleX's own key for the group, not a token.
      if (key.startsWith('__')) continue
      const name = nameOf(prefix, key)
      values[name] = computed(name, String(reference), undefined, element)
    }
  }
  element.remove()
  return values
}

// `tokens.css` and `KuiTheme` are kanso-ui-core's, which holds the two to each
// other. What is generated here is the StyleX theme every component reads, and
// each of its values falls back through one of those properties — so a token
// the package adds and scripts/build-tokens.mjs never maps, or one it maps
// under a name the stylesheet does not declare, is a property a consumer can
// set and no component reads.
describe('the StyleX theme', () => {
  // 348 from kanso-ui-core 0.5.0, which made Kanso the base: 91 colours, the
  // `kanso-` steps of spacing, radius, sizing, shadow and the state layers,
  // the `t-*` type styles, the `voice` family and the light and semibold
  // weights, 349 from 0.9.0, which added the `ring` colour role, and 359
  // from 0.10.0, which added the five properties of each of `t-figure-hero`
  // and `t-figure-hero-large`. A count that moves is a token added or
  // dropped upstream, and worth a look before the number here is moved with
  // it.
  it('reads every property tokens.css declares, and nothing else', () => {
    const declared = propertiesIn(blockAt(':root {'), DECLARATION)
    const read = propertiesIn(theme, /var\((--kui-[\w-]+),/gu)

    expect(declared.size).toBe(359)
    expect(read).toEqual(declared)
  })

  // The dark half is colours and shadows alone, the two groups split into
  // defaults and the vars a component reads, which is what lets a pinned
  // scheme carry its own shadows as well as its colours.
  it('gives every property tokens.css redeclares in dark a scheme of its own', () => {
    const redeclared = propertiesIn(
      blockAt('@media (prefers-color-scheme: dark) {\n  :root {'),
      DECLARATION,
    )
    const schemed = new Set(Object.keys(themeValues('', true)))

    expect(redeclared.size).toBeGreaterThan(0)
    expect([...redeclared].filter((name) => !schemed.has(name))).toEqual([])
  })
})

// The values themselves, against the maps kanso-ui-core publishes beside
// tokens.css and holds to it. Each is read as a component reads it, through
// the group every component uses, so a value the generator wrote wrong — a
// wrong path, a wrong alias, a literal `undefined` — fails here whether or not
// a component reads that token yet.
describe('the theme values', () => {
  // Every property, light being the map that states all of them; the
  // runner's OS asks for light.
  it('match the light map in every property', () => {
    const values = themeValues('')

    expect(new Set(Object.keys(values))).toEqual(new Set(Object.keys(light)))
    expect(values).toEqual(computedMap(light, 'light'))
  })

  it('match the dark map under a dark pin', () => {
    expect(themeValues(colorScheme.dark, true)).toEqual(
      computedMap(dark, 'dark', true),
    )
  })

  // The sample product's colours over each scheme, the shadows being the
  // scheme's own: a product changes colours alone. The declarations are the
  // theme's `changes`, and what a component reads under them is the theme's
  // whole map for that scheme.
  it.each(['light', 'dark'] as const)(
    "match the sample product's %s map",
    (scheme) => {
      const { productTheme } = demoProductThemes.violet
      const map = productTheme[scheme]
      const base = scheme === 'light' ? light : dark

      expect(
        themeValues(colorScheme[scheme], true, productThemeStyle(productTheme)),
      ).toEqual(computedMap(map, scheme, true))
      expect(computedMap(map, scheme, true)).not.toEqual(
        computedMap(base, scheme, true),
      )
    },
  )
})
