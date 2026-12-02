import type { KuiTheme, ProductTheme } from '@kanso-labs/kanso-ui-core'
import type { CSSProperties } from 'react'

// A product's own colour. Kanso is ink and paper, and a product brings one
// colour of its own: kanso-ui-core's `defineProductTheme` turns the product's
// palette into a `ProductTheme`, checked against Kanso's contrast targets, and
// `ThemeScope`'s `productTheme` draws everything inside in it. This module is
// the half that needs no component: the declarations that prop makes, for a
// page that themes `<html>` itself, and kanso-ui-core's functions and types,
// re-exported, since kanso-ui-core is a devDependency no consumer installs —
// the build writes them into dist.
//
// A server module like the entry, since it is plain functions over data.

/** A product's declarations, which go wherever a `style` does. */
type ProductThemeStyle = CSSProperties & KuiTheme

// One style per theme object, as kanso-ui-core asks: a theme is built once, at
// module scope, so its identity is what a render hands in again.
const productStyles = new WeakMap<ProductTheme, ProductThemeStyle>()

/**
 * A product's colours as `--kui-*` declarations, for the element whose
 * subtree draws in them — the declarations `ThemeScope` makes from its
 * `productTheme`, for a page that themes `<html>` itself instead.
 *
 * Each colour the product moves is one `light-dark()` of its light and its
 * dark value, so it follows the `color-scheme` in force where a component
 * draws it: the OS's, or a `colorScheme` pin on the same element,
 * around it or inside it. Swapping the scheme is swapping the pin alone.
 *
 * ```tsx
 * const theme = defineProductTheme(palette)
 *
 * <html className={colorScheme.dark} style={productThemeStyle(theme)}>
 * ```
 *
 * Without React, set each on the element with `style.setProperty`. Off
 * `<html>`, the element needs the `themeScope` class too, for the
 * reason that class gives; `ThemeScope` is both at once, and takes the
 * overlays along.
 *
 * They are overrides, so they win over the defaults a pin chooses between,
 * and over `tokens.css` where a page loads it. A `--kui-*` property set
 * nearer the component than these still wins over them. In a browser without
 * `light-dark()` — before Chrome 123, Safari 17.5 and Firefox 120 — a colour
 * the product gives a value per scheme draws nothing, so set those from the
 * theme's `light` or `dark` map there instead.
 *
 * Returns the same object for the same theme, so it is cheap to call in a
 * render. It is frozen, since every scope handed that theme shares it.
 */
function productThemeStyle(theme: ProductTheme): ProductThemeStyle {
  const known = productStyles.get(theme)
  if (known !== undefined) {
    return known
  }
  const light: Readonly<Partial<Record<string, string>>> = theme.changes.light
  const dark: Readonly<Partial<Record<string, string>>> = theme.changes.dark
  const style: Record<string, string> = {}
  for (const [property, lightValue] of Object.entries(light)) {
    const darkValue = dark[property] ?? lightValue
    if (lightValue === undefined || darkValue === undefined) {
      continue
    }
    style[property] =
      lightValue === darkValue
        ? lightValue
        : `light-dark(${lightValue}, ${darkValue})`
  }
  const frozen = Object.freeze(style)
  productStyles.set(theme, frozen)
  return frozen
}

export {
  defineProductTheme,
  productRoles,
  ProductThemeError,
} from '@kanso-labs/kanso-ui-core'
export type { ProductThemeStyle }
export type {
  ContrastFailure,
  ProductColors,
  ProductPalette,
  ProductRole,
  ProductTheme,
  Scheme,
} from '@kanso-labs/kanso-ui-core'

export { productThemeStyle }
