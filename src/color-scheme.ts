import * as stylex from '@stylexjs/stylex'

import { pinnedScheme } from './styles/scheme'
import {
  productDailyTheme,
  shadowDefaultsDarkTheme,
  shadowDefaultsLightTheme,
  tokenScope,
} from './tokens/design.tokens.stylex'

// The library's tokens resolve once, on `:root`, and follow the reader's OS
// unless something says otherwise: each colour is `light-dark()`, resolved
// against the `color-scheme` around the component using it, and the stylesheet
// sets `color-scheme: light dark` on `:root`. These are
// the classes that say otherwise, for a page that cannot or would rather not
// render `ThemeScope`: `themeScope` resolves every token again on the element
// it lands on, and each `colorScheme` class does that and pins the scheme
// too. All three were generated for Storybook first, where the Theme control
// uses the scheme pair; nothing in the package named them, so an app with a
// switch of its own had to restate every colour token under its own
// selector, twice — dark for a light OS, light for a dark one.
//
// A server module like the entry, since it is a handful of strings.

/**
 * The class that lets an element theme what is inside it. A `--kui-*`
 * override declared on that element, or on one around it, reaches every
 * component rendered inside, where on any element but `<html>` it would
 * otherwise reach none — the tokens resolve on `:root` and are inherited from
 * there already resolved. The scheme is inherited from around it, so a scope
 * inside a dark page stays dark.
 *
 * Overlays are portalled to the body, outside the element, so they keep the
 * page's tokens; `ThemeScope` is the same class with a portal container of
 * its own, which takes them along.
 */
const themeScope = stylex.props(tokenScope).className ?? ''

/**
 * The classes that pin the library to its light or its dark scheme, whatever
 * the reader's OS asks for — for an app with a theme switch of its own. Put
 * one on the `<html>` element, where overlays portalled to the body still sit
 * inside it; with neither there, the library follows the OS as it always has.
 * Each is also a {@link themeScope}, so either on a smaller element pins and
 * scopes the subtree under it, and either can sit inside the other.
 *
 * A pin sets `color-scheme`, which every colour follows, and the scheme's
 * shadows, since Kanso draws them deeper in dark. It names no colour, so it
 * composes with a {@link productTheme} on the same element, around it or
 * inside it.
 *
 * Shaped as an object of class names, one per scheme. Each name is several
 * classes separated by spaces, so add one with
 * `classList.add(...colorScheme.dark.split(' '))`, or with `className`.
 *
 * A `--kui-color-*` or `--kui-shadow-*` override still applies under either,
 * declared on the same element or above it. A pin has no effect on a page
 * that loads `tokens.css`, which declares every `--kui-color-*` on `:root`
 * under `prefers-color-scheme`: those declarations are overrides, and an
 * override wins over the scheme.
 *
 * Either also paints the element's surface and text in its scheme, as
 * `ThemeScope` does with `scheme` set. On `<html>` that makes the page's own
 * background and text colour the scheme's; an app's own stylesheet still wins
 * over both, since the library's rules sit in a cascade layer.
 *
 * In a browser without `light-dark()` — before Chrome 123, Safari 17.5 and
 * Firefox 120 — the colours follow the OS whatever is pinned.
 */
const colorScheme = {
  dark:
    stylex.props(tokenScope, shadowDefaultsDarkTheme, pinnedScheme.dark)
      .className ?? '',
  light:
    stylex.props(tokenScope, shadowDefaultsLightTheme, pinnedScheme.light)
      .className ?? '',
}

/** The products {@link productTheme} draws, `daily` today. */
type ThemeProduct = 'daily'

/**
 * The classes that draw the library in a product's colours: Daily's ai, an
 * indigo, in place of the base's ink, in whichever scheme is in force. Put
 * one on the `<html>` element beside a {@link colorScheme} class, or alone to
 * follow the OS. Each is also a {@link themeScope}.
 *
 * A product is a switch the colours read, inherited like the scheme, and
 * it names no scheme, so it composes with any pin: the one on its own
 * element, one around it, and one inside it, which keeps the product's
 * colours. On `<html>`, swapping the scheme is swapping the `colorScheme`
 * class alone. On a smaller element, use `ThemeScope` instead: the two
 * classes share the scope's own, so removing a pin's from that element
 * strips the product's scope with it, which `<html>` never needs.
 *
 * It is kanso-ui-core's `.kui-theme-daily` class in a form that follows a
 * pinned scheme. That class, from `tokens.css`, switches on
 * `prefers-color-scheme` alone, so on a page pinned to dark against a light
 * OS it draws Daily's light primary on dark grounds; and a page loading
 * `tokens.css` keeps the base's colours under this class, for the reason
 * {@link colorScheme} gives. `ThemeScope` takes the same choice as its
 * `product` prop.
 *
 * Each name is several classes separated by spaces, and a `--kui-*` override
 * still applies under it.
 */
const productTheme: Record<ThemeProduct, string> = {
  daily: stylex.props(tokenScope, productDailyTheme).className ?? '',
}

export type { ThemeProduct }

export { colorScheme, productTheme, themeScope }
