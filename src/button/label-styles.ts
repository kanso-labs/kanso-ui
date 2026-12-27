import * as stylex from '@stylexjs/stylex'

import type { DrawnSize } from './size'

import { motion, sizing, spacing } from '../tokens/design.tokens.stylex'

// Spelled here for the reason src/styles/kanso-disabled.ts gives.
const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

// Apart from ./styles.ts, which every button loads: these are for a button in
// an app bar, and the bar is what loads them.
//
// A label that goes and comes back — see ./collapsing-label.tsx. All of the
// width that goes is in two elements: the room before the icon, and the
// label's own box. What stays is the icon with the same room either side of
// it, so the bar can tell how wide the button ends from either form, or from
// any frame between them.
//
// They move over `duration-medium1` on the emphasized curve, which is what a
// bar held by `collapsed` changes its height on, and at once for a reader who
// asks for reduced motion.
const labelStyles = stylex.create({
  // One column that closes from the label's width to none, which a browser
  // can move between where it cannot from `auto`. Its least width is none too,
  // since a column on its own is never narrower than what it holds. Clipped
  // across and never down, so the line keeps its height and the button its own.
  box: {
    boxSizing: 'border-box',
    display: 'inline-grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    overflowX: 'clip',
    overflowY: 'visible',
    transitionDuration: {
      default: motion.durationMedium1,
      [REDUCED_MOTION]: '0s',
    },
    transitionProperty: 'grid-template-columns, opacity',
    transitionTimingFunction: motion.easingEmphasized,
  },
  // Out of sight and still the button's text, so its name does not change.
  boxCollapsed: {
    gridTemplateColumns: 'minmax(0, 0fr)',
    opacity: 0,
  },
  boxMeasured: {
    minInlineSize: 0,
  },
  // The icon's slot, with the room that goes before it.
  lead: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'inline-flex',
    flexShrink: 0,
    justifyContent: 'center',
    transitionDuration: {
      default: motion.durationMedium1,
      [REDUCED_MOTION]: '0s',
    },
    transitionProperty: 'padding-inline-start',
    transitionTimingFunction: motion.easingEmphasized,
  },
  leadCollapsed: {
    paddingInlineStart: 0,
  },
  // The first form a bar takes, as on a page that opens scrolled.
  still: {
    transitionDuration: '0s',
  },
  text: {
    boxSizing: 'border-box',
    minInlineSize: 0,
  },
  textMeasured: {
    inlineSize: 'max-content',
    whiteSpace: 'nowrap',
  },
})

// What each size's inline padding is past the room the icon alone has either
// side of it, which makes the button as wide as it is tall.
const LEAD = {
  lg: `calc(${spacing.kanso3xl} - (${sizing.kansoControlXl} - ${sizing.kansoIconLg}) / 2)`,
  md: `calc(${spacing.kansoXl} - (${sizing.kansoControlMd} - ${sizing.kansoIconMd}) / 2)`,
  xs: `calc(${spacing.kansoLg} - (${sizing.kansoControlSm} - ${sizing.kansoIconMd}) / 2)`,
} as const

const leadSizes = stylex.create({
  lg: { paddingInlineStart: LEAD.lg },
  md: { paddingInlineStart: LEAD.md },
  xs: { paddingInlineStart: LEAD.xs },
})

// The label's box holds the gap after the icon as well, so that goes with it.
const textSizes = stylex.create({
  lg: { paddingInlineEnd: LEAD.lg, paddingInlineStart: spacing.kansoSm },
  md: { paddingInlineEnd: LEAD.md, paddingInlineStart: spacing.kansoSm },
  xs: { paddingInlineEnd: LEAD.xs, paddingInlineStart: spacing.kansoXs },
})

// The button round such a label: the padding the icon alone has, which makes it
// as wide as it is tall, and no gap. The rest of the size's padding and the gap
// are in what goes with the label, so the button is as wide as any other while
// its label shows. Without it, it is narrower than the touch target, so the
// press area reaches past the sides as well.
const PADDINGS = {
  lg: `(${sizing.kansoControlXl} - ${sizing.kansoIconLg}) / 2`,
  md: `(${sizing.kansoControlMd} - ${sizing.kansoIconMd}) / 2`,
  xs: `(${sizing.kansoControlSm} - ${sizing.kansoIconMd}) / 2`,
} as const

// Button's own `TARGET_SIZE` and `EDGE_WIDTH`.
const TARGET_SIZE = '48px'
const EDGE = '1px'

const collapsingSizes = stylex.create({
  lg: { gap: 0, paddingInline: `calc(${PADDINGS.lg})` },
  md: {
    '::before': {
      insetInline: `min(0px, calc((100% - ${TARGET_SIZE}) / 2))`,
    },
    gap: 0,
    paddingInline: `calc(${PADDINGS.md})`,
  },
  xs: { gap: 0, paddingInline: `calc(${PADDINGS.xs})` },
})

const collapsingEdgedSizes = stylex.create({
  lg: { paddingInline: `calc(${PADDINGS.lg} - ${EDGE})` },
  md: { paddingInline: `calc(${PADDINGS.md} - ${EDGE})` },
  xs: { paddingInline: `calc(${PADDINGS.xs} - ${EDGE})` },
})

/** What a button with such a label lays over its size's own styles. */
function collapsingStyles(size: DrawnSize, isEdged: boolean) {
  return [collapsingSizes[size], isEdged && collapsingEdgedSizes[size]]
}

export { collapsingStyles, labelStyles, leadSizes, textSizes }
