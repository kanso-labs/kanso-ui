import * as stylex from '@stylexjs/stylex'

import { colors } from '../tokens/design.tokens.stylex'

// What pinning a scheme does, beside the shadow theme that pins the shadows.
// `color-scheme` is the pin itself: every colour token is `light-dark()`,
// resolved against the `color-scheme` of the element that uses it, so setting
// it here turns every colour under the element to the scheme, and it is what
// native controls, scrollbars, autofill and spellcheck follow as well. It
// names no colour, which is what lets a product's colour theme compose with
// it from either side.
//
// The element also paints its own surface and text in that scheme. A pinned
// dark scope on a light page otherwise left its own background transparent
// and its text the page's, so a `Text` inside drew the dark scheme's on
// surface over the light page, 1.23:1.
//
// Surface and on surface rather than background and on background: the two
// pairs hold the same colours in both of the library's schemes, and surface
// is the pair content is drawn on. Shared by `ThemeScope` and the
// `colorScheme` classes in src/color-scheme.ts, which are the same classes in
// two forms; an unpinned scope applies neither, so it paints nothing and
// inherits the scheme around it.
const pinnedScheme = stylex.create({
  dark: {
    backgroundColor: colors.surface,
    color: colors.onSurface,
    colorScheme: 'dark',
  },
  light: {
    backgroundColor: colors.surface,
    color: colors.onSurface,
    colorScheme: 'light',
  },
})

export { pinnedScheme }
