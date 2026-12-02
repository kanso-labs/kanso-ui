import * as stylex from '@stylexjs/stylex'

import {
  colors,
  motion,
  radii,
  shadows,
  sizing,
  spacing,
  stateLayerOpacity,
  typography,
} from '../tokens/design.tokens.stylex'

// The FAB's styles, shared by Fab and by the FAB that opens FabMenu, which is
// the same button until its menu opens. Apart from either component, and
// outside `src/components`, for the reason src/row gives. See Fab's header
// for the values and where they come from.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

const fabStyles = stylex.create({
  base: {
    alignItems: 'center',
    // The container's rule under forced colours — see Fab's header.
    borderColor: { default: null, [FORCED_COLORS]: 'ButtonText' },
    borderRadius: radii.kansoLg,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: 0, [FORCED_COLORS]: '1px' },
    boxShadow: shadows.kanso2,
    boxSizing: 'border-box',
    cursor: 'pointer',
    display: 'inline-flex',
    flexShrink: 0,
    justifyContent: 'center',
    padding: 0,
    position: 'relative',
    // `href` makes a FAB an <a>, and an <a> arrives underlined.
    textDecoration: 'none',
    // The pressed corner moves on the emphasized curve, over the step
    // Button's pressed corner takes, and at once for a reader who asks for
    // reduced motion — see `pressed`.
    transitionDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationShort2,
    },
    transitionProperty: 'border-radius',
    transitionTimingFunction: motion.easingEmphasized,
  },
  // Kanso gives no disabled FAB, since logging is always possible; one
  // takes the disabled look every Kanso button takes, and drops its shadow.
  disabled: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContainer} * 100%), transparent)`,
      [FORCED_COLORS]: 'transparent',
    },
    backgroundImage: 'none',
    borderColor: { default: null, [FORCED_COLORS]: 'GrayText' },
    boxShadow: 'none',
    color: {
      default: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`,
      [FORCED_COLORS]: 'GrayText',
    },
    cursor: 'not-allowed',
  },
  // The extended FAB: Kanso's 16px at the start and 20px at the end around
  // the icon and the label, its label in `t-label-strong` at the size
  // `t-body-strong` carries, 16px, as Kanso's `k-fab` sets it, and kept
  // inside the box it is placed in, so a label wider than that box is cut
  // short rather than pushing the FAB past its edge.
  extended: {
    fontFamily: typography.tLabelStrongFont,
    fontSize: typography.tBodyStrongSize,
    fontWeight: typography.tLabelStrongWeight,
    gap: spacing.kansoSm,
    letterSpacing: typography.tLabelStrongTracking,
    lineHeight: typography.tLabelStrongLineHeight,
    maxInlineSize: '100%',
    paddingInlineEnd: spacing.kansoXl,
    paddingInlineStart: spacing.kansoLg,
  },
  // The slot the icon is drawn in, at Kanso's 24px, which an icon drawn in
  // `em` follows.
  icon: {
    alignItems: 'center',
    display: 'inline-flex',
    flexShrink: 0,
    fontSize: sizing.kansoIconLg,
    justifyContent: 'center',
  },
  // The FAB with no label: Kanso's 56px rounded square.
  iconOnly: {
    blockSize: sizing.kansoControlXl,
    inlineSize: sizing.kansoControlXl,
  },
  // The extended FAB's label, on one line: allowed to wrap, a long one broke
  // onto lines the fixed height had no room for. Cut short across with an
  // ellipsis instead, and never down, so a reader's wider text spacing keeps
  // the bottom of the line, as src/navigation's labels are. `minInlineSize`
  // lets it shrink below its text, which a flex item clipped by `clip`
  // otherwise will not.
  label: {
    minInlineSize: 0,
    overflowX: 'clip',
    overflowY: 'visible',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  // The extended FAB is as tall as the icon-only one, and as wide as what
  // it holds.
  labelled: {
    blockSize: sizing.kansoControlXl,
  },
  // A press tightens the corner from `radius-kanso-lg` to `radius-kanso-md`,
  // Kanso's Fab page's change of shape as well as tone. Kanso's 96% shrink is
  // not drawn: the family keeps Material Design's morph in its place, as
  // Button does.
  pressed: {
    borderRadius: radii.kansoMd,
  },
})

// The colour pairs, by variant and tone. Kanso's FAB is `ink`, or `accent`
// where it is the screen's one highlighted action; `tonal` draws the tone's
// quieter pair, `container` for ink and `accent-soft` for accent. The three
// deprecated tones draw the Kanso tone nearest to what they meant: `primary`
// the product's colour, `secondary` and `tertiary` ink.
const filled = stylex.create({
  accent: { backgroundColor: colors.accent, color: colors.onAccent },
  ink: { backgroundColor: colors.ink, color: colors.onInk },
})

const tonal = stylex.create({
  accent: {
    backgroundColor: colors.accentSoft,
    color: colors.onAccentSoft,
  },
  ink: { backgroundColor: colors.container, color: colors.ink },
})

const fabTones = {
  filled: {
    accent: filled.accent,
    ink: filled.ink,
    primary: filled.accent,
    secondary: filled.ink,
    tertiary: filled.ink,
  },
  tonal: {
    accent: tonal.accent,
    ink: tonal.ink,
    primary: tonal.accent,
    secondary: tonal.ink,
    tertiary: tonal.ink,
  },
}

export { fabStyles, fabTones }
