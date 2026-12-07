import type { StyleXStyles } from '@stylexjs/stylex'

import { createContext } from 'react'

// What a component drawing a badge can say about where its large mark goes.
// Apart from the badge itself for the reason src/row gives, and a module of
// its own rather than a part of the one place that uses it, since the badge
// imports it and that place imports the badge.

/**
 * A style laid over a large badge's mark by what the badge is drawn in,
 * after the mark's own, so it can move the mark out of its corner. A
 * navigation destination sets its label beside its icon in its horizontal
 * forms, and a count overhangs the icon by up to 24px on that side: the
 * destination puts the mark in the flow there, so the label starts after it
 * rather than under it. See src/navigation/styles.ts.
 */
const BadgeMarkContext = createContext<null | StyleXStyles>(null)

/**
 * The colours a badge's marks take from what they are drawn in, laid over
 * the mark's own `ink` fill and `on-ink` count. Null is those. A container
 * whose fill an `ink` mark would sink into provides a pair that holds on it,
 * as SpotlightCard does, and sets `--kui-color-ring` to its fill as every
 * container hosting a badge does. A container with a ground of its own
 * inside it provides null again, as Card does, so the marks it holds are
 * `ink` on its own ground once more.
 */
const BadgeColorsContext = createContext<null | StyleXStyles>(null)

export { BadgeColorsContext, BadgeMarkContext }
