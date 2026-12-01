import { daily, dark, light } from '@kanso-labs/kanso-ui-core'
import css from '@kanso-labs/kanso-ui-core/tokens.css?raw'
import * as stylex from '@stylexjs/stylex'
import { describe, expect, it } from 'vitest'

import {
  colorDefaults,
  colorDefaultsDailyDarkTheme,
  colorDefaultsDailyLightTheme,
  colorDefaultsDailyTheme,
  colorDefaultsDarkTheme,
  colorDefaultsLightTheme,
  shadowDefaults,
  shadowDefaultsDarkTheme,
  shadowDefaultsLightTheme,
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

// The defaults group and key a per-scheme property is generated under:
// `--kui-color-kanso-surface` is `colorDefaults.kansoSurface`, and
// `--kui-shadow-kanso-1` is `shadowDefaults.kanso1`.
const SCHEMED = [
  ['--kui-color-', colorDefaults],
  ['--kui-shadow-', shadowDefaults],
] as const

/**
 * A colour or a shadow as the browser computes it, since the stylesheet
 * writes `rgba(0, 0, 0, 0.06)` as `#0000000f` and the maps do not.
 */
function computed(name: string, value: string) {
  const property = name.startsWith('--kui-shadow-') ? 'box-shadow' : 'color'
  const probe = document.createElement('div')
  probe.style.setProperty(property, value)
  document.body.append(probe)
  const result = getComputedStyle(probe).getPropertyValue(property)
  probe.remove()
  return result
}

/** The per-scheme half of one of kanso-ui-core's maps. */
function schemedIn(map: Record<string, string | undefined>) {
  return Object.fromEntries(
    Object.entries(map)
      .filter(([name]) => SCHEMED.some(([prefix]) => name.startsWith(prefix)))
      .map(([name, value = '']) => [name, computed(name, value)]),
  )
}

/** The value each per-scheme property takes on an element given `className`. */
function schemedValues(className = '') {
  const element = document.createElement('div')
  element.className = className
  document.body.append(element)
  const style = getComputedStyle(element)
  const values: Record<string, string> = {}
  for (const [prefix, group] of SCHEMED) {
    for (const [key, reference] of Object.entries(group)) {
      // StyleX's own key for the group, not a token.
      if (key.startsWith('__')) continue
      const name = /var\((--[\w-]+)/u.exec(String(reference))?.[1] ?? ''
      const property = `${prefix}${key.replaceAll(/[A-Z]|(?<=kanso)\d/gu, (m) => `-${m.toLowerCase()}`)}`
      values[property] = computed(property, style.getPropertyValue(name))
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
  // weights. A count that moves is a token added or dropped upstream, and
  // worth a look before the number here is moved with it.
  it('reads every property tokens.css declares, and nothing else', () => {
    const declared = propertiesIn(blockAt(':root {'), DECLARATION)
    const read = propertiesIn(theme, /var\((--kui-[\w-]+),/gu)

    expect(declared.size).toBe(348)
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
    const schemed = new Set(Object.keys(schemedValues()))

    expect(redeclared.size).toBeGreaterThan(0)
    expect([...redeclared].filter((name) => !schemed.has(name))).toEqual([])
  })
})

// The values themselves, against the maps kanso-ui-core publishes beside
// tokens.css and holds to it.
describe('the scheme themes', () => {
  it.each([
    ['light', light, [colorDefaultsLightTheme, shadowDefaultsLightTheme]],
    ['dark', dark, [colorDefaultsDarkTheme, shadowDefaultsDarkTheme]],
  ] as const)('pin the %s colours and shadows', (_, map, classes) => {
    expect(schemedValues(stylex.props(classes).className)).toEqual(
      schemedIn(map),
    )
  })

  // Daily's colours over each pinned scheme, the shadows being the scheme's
  // own: Daily changes colours alone.
  it.each([
    ['light', daily.light, colorDefaultsDailyLightTheme, light],
    ['dark', daily.dark, colorDefaultsDailyDarkTheme, dark],
  ] as const)("pin Daily's %s colours", (scheme, map, product, base) => {
    const shadows =
      scheme === 'dark' ? shadowDefaultsDarkTheme : shadowDefaultsLightTheme

    expect(schemedValues(stylex.props(product, shadows).className)).toEqual(
      schemedIn(map),
    )
    expect(schemedIn(map)).not.toEqual(schemedIn(base))
  })

  // The runner's OS asks for light, so the theme that follows it has to draw
  // Daily's light half.
  it("follow the OS with Daily's colours in", () => {
    expect(
      schemedValues(
        stylex.props(colorDefaultsDailyTheme, shadowDefaultsLightTheme)
          .className,
      ),
    ).toEqual(schemedIn(daily.light))
  })
})
