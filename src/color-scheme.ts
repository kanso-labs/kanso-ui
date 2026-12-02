import * as stylex from '@stylexjs/stylex'

import { pinnedScheme } from './styles/scheme'
import {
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
 * composes with a product's colours, from `productThemeStyle` or
 * `ThemeScope`'s `productTheme`, on the same element, around it or inside it.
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

export { colorScheme, themeScope }
