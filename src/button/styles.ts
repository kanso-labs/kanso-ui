import * as stylex from '@stylexjs/stylex'

import { colors, motion, sizing, spacing } from '../tokens/design.tokens.stylex'

// Spelled here for the reason src/styles/kanso-disabled.ts gives.
const FORCED_COLORS = '@media (forced-colors: active)'

const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

// What ButtonBase draws inside every button, whatever the component's own
// container: the label, held in place while the button is pending, and the
// ring over it. Apart from ./index.tsx so that file exports components alone,
// which is what keeps fast refresh working for it.
const buttonBaseStyles = stylex.create({
  // While pending, the label stays in the flow so the button keeps its
  // width, and is hidden — `display: contents` leaves the layout exactly as
  // it was, and `visibility` is inherited, so the label's own parts go with
  // it.
  label: {
    display: 'contents',
  },
  labelPending: {
    visibility: 'hidden',
  },
  // The ring sits over the hidden label, centred in the button.
  pending: {
    alignItems: 'center',
    display: 'flex',
    inset: 0,
    justifyContent: 'center',
    position: 'absolute',
  },
  // A disabled button's content is `ink` at 38%, a translucent colour, and
  // the indeterminate ring's parts overlap where its halves meet and where
  // each cap rides an arc's end, so a translucent ring draws those overlaps
  // twice and shows darker there. A disabled button draws its ring in `ink`
  // itself and fades the whole ring once with `kansoDisabled.opacityContent`,
  // which comes to the same 38% with every overlap drawn once. Under forced
  // colours the ring is the mode's colour at full strength, as the label is.
  pendingDisabled: {
    color: { default: colors.ink, [FORCED_COLORS]: 'GrayText' },
  },
})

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
  // since a column on its own is never narrower than what it holds. Clipped across and never
  // down, so the line keeps its height and the button its own.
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

export { buttonBaseStyles, labelStyles, leadSizes, textSizes }
