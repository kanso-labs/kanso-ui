import * as stylex from '@stylexjs/stylex'

import {
  colors,
  motion,
  radii,
  shadows,
  spacing,
  stateLayerOpacity,
  typography,
} from '../tokens/design.tokens.stylex'

// The destinations NavigationBar and NavigationRail both draw: Kanso's bar
// destination — see `kansoBarItemStyles` — and the rail's two Material
// Design forms. Apart from either component so the two cannot drift, and
// outside `src/components` for the reason src/row gives.
//
// The rail's collapsed destination puts its icon in the page's 56dp by 32dp
// active indicator with the label 4dp under it, in label medium. Its
// expanded one is a 56dp pill holding the icon and the label side by side,
// 16dp in at either end with 8dp between them, in label large.
//
// The rail's current destination's pill is the secondary container, with
// its icon in on secondary container and, under the pill, its label in
// secondary; every other is on surface variant. A label set inside the pill,
// as the expanded rail sets it, takes on secondary container instead — the
// library's own call. Secondary over secondary container is not a pair a
// scheme is held to, and the Poster scheme's came to 4:1, short of the 4.5:1
// text needs; on secondary container is the pair every scheme guarantees.
//
// The rail's hover, focus and pressed layers are the on secondary container
// role over whatever the pill is, at the pages' 8%, 10% and 10%, drawn on
// the pill — the indicator in a collapsed destination, the whole destination
// in an expanded one. They are applied in that order, so where two hold the
// later wins, as the pages draw one layer at a time. A focused destination's
// ring goes around the same pill; ./index.tsx says whose ring it is.
//
// A change from one of those states to another fades, over the short
// duration on the standard curve, rather than landing in one frame, in
// every form. The current destination's pill fill does more: it grows out
// from the pill's centre as its destination becomes current and shrinks
// back into it as it stops being current — see `fill`. A press also draws
// the library's ripple over the pressed layer, clipped to the pill: inside
// the indicator where the indicator is the pill, which positions it, and
// across the whole destination in an expanded one, whose indicator is left
// unpositioned so the ripple fills the link and takes the indicator's pill
// corner.
//
// Under forced colours the mode paints the pill over in its background,
// which left the current destination looking like every other. The pill
// takes a 2px border in `Highlight` there, which the mode keeps, and in the
// rail a focused destination's ring doubles its weight, so the two marks
// differ in shape and not in colour alone — see `ringWeight`.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// The layers a pill draws over its ground, in on secondary container at the
// pages' opacities. Over the current destination they are drawn over its
// fill — see `fill` — which composites to the same colour the page gives a
// layer over the secondary container.
const HOVERED_OVER_NOTHING = `color-mix(in srgb, ${colors.onSecondaryContainer} calc(${stateLayerOpacity.hover} * 100%), transparent)`
const FOCUSED_OVER_NOTHING = `color-mix(in srgb, ${colors.onSecondaryContainer} calc(${stateLayerOpacity.focus} * 100%), transparent)`
const PRESSED_OVER_NOTHING = `color-mix(in srgb, ${colors.onSecondaryContainer} calc(${stateLayerOpacity.pressed} * 100%), transparent)`

// The fill's width as it starts to grow, as a share of the whole, and how
// it fades: in over the first fifth of the move as it grows, and out over
// the last fifth as it shrinks. react-native-kanso-ui's rail draws the same
// figures. The fade is an easing over the move's whole duration rather than
// a shorter, delayed transition, so the opacity and the transform share one
// timeline: a change that reverses the move part-way reverses both
// together, where a delay would hold a shrunken fill in view for as long as
// it lasted.
const GROWN_FROM = 0.4
const FADE_IN = 'linear(0, 1 20%, 1)'
const FADE_OUT = 'linear(0, 0 80%, 1)'

// A browser without `linear()` drops the whole timing-function list that
// names it, which would leave the fade on the default `ease`. There the fade
// is a fifth of the duration instead, delayed to the last fifth as the fill
// shrinks.
const NO_LINEAR = '@supports not (transition-timing-function: linear(0, 1))'
const FADE = `calc(${motion.durationLong2} * 0.2)`
const FADE_OUT_AFTER = `calc(${motion.durationLong2} * 0.8)`

const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

// What every destination draws whatever its form.
const navigationItemStyles = stylex.create({
  // The pill's ground and the colours of the icon and the label, faded from
  // one state to the next, and at once for a reader who asked for less
  // motion. On the link, the indicator and the label alike: the pill is the
  // link or the indicator by form, and each of the three sets its own
  // colour.
  fade: {
    transitionDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationShort2,
    },
    transitionProperty: 'background-color, color',
    transitionTimingFunction: motion.easingStandard,
  },
  // The current destination's pill fill, drawn on whichever element is the
  // pill — the indicator, or the whole destination in an expanded rail —
  // under its layers and its icon. Each form gives its colour as its own
  // `fill`. It is there in every destination, scaled to `GROWN_FROM` of its
  // width and transparent, so it has somewhere to grow from: as its
  // destination becomes current it grows from the centre to the pill's
  // width, the indicator Material Design's navigation bar and rail draw,
  // over the long duration on the emphasized curve, the move
  // react-native-kanso-ui's rail makes. A `transform` and an `opacity`, so
  // the compositor runs it and a busy page does not hold it up.
  //
  // It sits under the pill's own background, where the state layers are
  // drawn, at `zIndex: -1` in the stacking context the list item opens —
  // see `navigationListStyles.item`. In the pill's own stacking context it
  // would cover them.
  //
  // At once for a reader who asked for less motion.
  fill: {
    '::before': {
      borderRadius: 'inherit',
      boxSizing: 'border-box',
      content: '""',
      inset: 0,
      opacity: 0,
      pointerEvents: 'none',
      position: 'absolute',
      transform: `scaleX(${GROWN_FROM})`,
      transitionDelay: {
        default: '0s',
        [NO_LINEAR]: {
          default: `0s, ${FADE_OUT_AFTER}`,
          [REDUCED_MOTION]: '0s',
        },
      },
      transitionDuration: {
        default: motion.durationLong2,
        [NO_LINEAR]: {
          default: `${motion.durationLong2}, ${FADE}`,
          [REDUCED_MOTION]: '0s',
        },
        [REDUCED_MOTION]: '0s',
      },
      transitionProperty: 'transform, opacity',
      transitionTimingFunction: {
        default: `${motion.easingEmphasized}, ${FADE_OUT}`,
        [NO_LINEAR]: motion.easingEmphasized,
      },
      zIndex: -1,
    },
  },
  fillCurrent: {
    '::before': {
      opacity: 1,
      transform: 'none',
      transitionDelay: '0s',
      transitionTimingFunction: {
        default: `${motion.easingEmphasized}, ${FADE_IN}`,
        [NO_LINEAR]: motion.easingEmphasized,
      },
    },
  },
  // An icon at the pages' 24dp. An icon drawn in `em` takes its size from
  // here.
  icon: {
    alignItems: 'center',
    display: 'flex',
    fontSize: '24px',
    justifyContent: 'center',
  },
  // A destination React Aria disables: the 38% every disabled control takes,
  // icon and label alike, and no layer.
  // `GrayText` under forced colours, where an enabled destination is
  // `LinkText`: without it a disabled one was `CanvasText`, told apart by hue
  // alone.
  itemDisabled: {
    color: {
      default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), transparent)`,
      [FORCED_COLORS]: 'GrayText',
    },
    cursor: 'default',
  },
  // At the size it was set in, the label never wraps: a destination's name
  // is a word or two, and one broken over two lines pushed its neighbours
  // apart. One cut short shows its full text on hover instead — see
  // `NavigationLabel` in ./index.tsx. Once the reader has enlarged their text
  // a vertical destination's label takes further lines instead — see each
  // form's `labelWhole`.
  //
  // It is clipped across and never down. `hidden` clipped both ways, and
  // also let a flex column squeeze the label below its own line: under a
  // reader's wider text spacing the bottom of every label was cut off. A
  // `clip` across leaves the line its height and the ellipsis where it was,
  // and the label's width is still measurable, which the bar and the
  // tooltip both read.
  label: {
    color: colors.onSurfaceVariant,
    overflowX: 'clip',
    overflowY: 'visible',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  link: {
    alignItems: 'center',
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
    cursor: 'pointer',
    display: 'flex',
    outlineStyle: 'none',
    position: 'relative',
    textDecorationLine: 'none',
  },
  // The pill's own colours, which carry the icon's.
  pill: {
    backgroundColor: 'transparent',
    borderRadius: radii.pill,
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
  },
  // The focus ring's weight, applied after whichever ring a form draws.
  // Under forced colours the current destination is marked by a 2px border
  // in `Highlight`, and a ring around the pill beside it read as the same
  // mark in another colour: `Highlight` and the `LinkText` the mode draws a
  // link's ring in are all but alike under High Contrast White. The ring is
  // twice as heavy there, so the two differ in shape as well, and a focused
  // current destination shows both, the border inside the ring. Everywhere
  // else it is the 3px every ring here draws, spelled again because StyleX
  // replaces a property whole.
  ringWeight: {
    outlineWidth: { default: '3px', [FORCED_COLORS]: '6px' },
  },
})

// The list a bar or a rail holds its destinations in, and the item each
// destination sits in — see `NavigationList` in ./index.tsx. The list clears
// the margin, padding and markers a `<ul>` comes with, and each form gives
// the space between its destinations as its `list`. The item takes the
// destination's place in the bar's row or the rail's column, which each form
// gives as its `listItem`, and the link fills it.
const navigationListStyles = stylex.create({
  // A stacking context of its own, which the pill's fill is drawn at the
  // bottom of — see `navigationItemStyles.fill`.
  item: {
    boxSizing: 'border-box',
    display: 'flex',
    isolation: 'isolate',
  },
  list: {
    boxSizing: 'border-box',
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
})

// Kanso's navigation bar destination, from its NavigationBar page and the
// `k-navbar` classes: a 56 by 32 pill holding the 24px icon, and the label
// 4px under it at 12/16, weight 500, the two in `ink-muted`. The current
// destination's pill is `ink` with its icon in `on-ink`, and its label is
// `ink` at weight 700, so fill, weight and colour all change and the state
// never rests on colour alone.
//
// Hover, focus and press lay Kanso's 8%, 10% and 12% layers on the pill, in
// the pill's own content colour — `ink-muted` at rest, `on-ink` over the
// current pill — one at a time, the furthest state winning. The page fills
// a hovered pill with `surface-sunken` instead; the library draws Kanso's
// shared layer there, as every family moved to Kanso does, which lands on
// nearly the same grey and reaches a focused and a pressed pill too. The
// focus ring is Kanso's 2px `focus-ring`, 2px outside the destination and
// following its 12px corners.
//
// Under forced colours the mode paints the pill over in its background, so
// the current one takes a 2px border in `Highlight`, which the mode keeps.
// The ring goes around the whole destination, label and all, so the two
// marks differ in shape and not in colour alone.
const kansoBarItemStyles = stylex.create({
  // The label is under the icon, so the badge places its own mark.
  badgeMark: {},
  disabled: {
    color: {
      default: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`,
      [FORCED_COLORS]: 'GrayText',
    },
    cursor: 'default',
  },
  // The pill's fill — see `navigationItemStyles.fill`.
  fill: {
    '::before': {
      backgroundColor: colors.ink,
    },
  },
  // The pill, which places the ripple and clips it to its corners.
  indicator: {
    alignItems: 'center',
    blockSize: '32px',
    borderRadius: '16px',
    boxSizing: 'border-box',
    color: colors.inkMuted,
    display: 'flex',
    flexShrink: 0,
    inlineSize: '56px',
    justifyContent: 'center',
    position: 'relative',
  },
  indicatorCurrent: {
    borderColor: { default: null, [FORCED_COLORS]: 'Highlight' },
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: null, [FORCED_COLORS]: '2px' },
    color: colors.onInk,
  },
  // A destination fills its column of the bar and is at least the 52px the
  // bar's padding leaves of its 72, and taller where its label's line is,
  // under a reader's wider text spacing. The label is held 4px in from
  // either side of the column, so a label cut short never touches the next.
  item: {
    borderRadius: radii.kansoMd,
    color: colors.inkMuted,
    flexDirection: 'column',
    flexGrow: 1,
    gap: spacing.kansoXs,
    justifyContent: 'center',
    minBlockSize: '52px',
    minInlineSize: 0,
    paddingInline: spacing.kansoXs,
  },
  itemCurrent: {
    color: colors.ink,
  },
  label: {
    color: colors.inkMuted,
    fontFamily: typography.tCaptionFont,
    fontSize: typography.tCaptionSize,
    fontWeight: typography.weightMedium,
    letterSpacing: typography.tCaptionTracking,
    lineHeight: typography.tCaptionLineHeight,
    maxInlineSize: '100%',
  },
  labelCurrent: {
    color: colors.ink,
    fontWeight: typography.weightBold,
  },
  // A label the reader has enlarged past its column: on as many lines as it
  // needs, centred under the icon, a word longer than the column broken
  // inside itself — hyphenated where the page's language allows. The
  // destination grows with it, and the bar with the destination.
  labelWhole: {
    hyphens: 'auto',
    overflowWrap: 'anywhere',
    textAlign: 'center',
    whiteSpace: 'normal',
  },
  // The destinations share the bar's width equally, and meet.
  list: {
    display: 'grid',
    gridAutoColumns: 'minmax(0, 1fr)',
    gridAutoFlow: 'column',
  },
  listItem: {
    minInlineSize: 0,
  },
})

// Kanso's navigation pane destination, from its NavigationPane page and the
// `k-pane` classes: a 44px row with 12px corners, 16px in at its start and
// 12px at its end, holding a 22px icon — or a project's avatar — and its
// label 12px after it, at 14/20 and weight 500, the two in `ink-muted` on
// the pane's `paper`. A trailing figure sits at the row's end in mono, 13/18
// at 500, in `ink`, and a count's mark just before it.
//
// The current destination is lifted to `kanso-surface` with `shadow-1`,
// carries the 3 by 18 `accent` selection bar 4px inside its start edge, and
// sets its label in `ink` at weight 600 — with its `currentIcon`, four cues,
// never colour alone. The bar is the pane's one use of `accent`.
//
// Hover, focus and press lay Kanso's 8%, 10% and 12% layers over the row in
// `ink`, the label taking `ink` with them, one at a time, the furthest state
// winning. The page fills a hovered row with `surface-sunken` instead; the
// library draws Kanso's shared layer there, as every family moved to Kanso
// does, which lands on nearly the same grey and reaches a focused and a
// pressed row too. The ring is Kanso's 2px `focus-ring`, 2px outside the
// row. The pane has no motion: no fade between states and no ripple, since
// the current row changes with the page.
//
// Under forced colours the mode drops the shadow and paints the surface
// over, so the current row takes a 2px border in `Highlight`; its selection
// bar keeps its own colour there, out of the mode's reach.
const kansoPaneItemStyles = stylex.create({
  // The pane draws a count at the row's end — see `count` — so nothing is
  // asked of a mark on the icon, where only the dot is drawn.
  badgeMark: {},
  // A count at the row's end, after the label and before a trailing figure,
  // where Kanso puts a row's figures. On the icon's corner, as the bar's
  // taller pill takes it, it covered most of the 22px icon and ran into the
  // label's first letter; between the two it pushed that row's label off the
  // column every other label starts on. In the flow it wears no ring, as a
  // badge in a line of text does.
  count: {
    alignItems: 'center',
    display: 'flex',
    flexShrink: 0,
  },
  disabled: {
    color: {
      default: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`,
      [FORCED_COLORS]: 'GrayText',
    },
    cursor: 'default',
  },
  icon: {
    fontSize: '22px',
  },
  // The icon's box, which places a badge's mark, in the row's colour.
  indicator: {
    alignItems: 'center',
    color: 'inherit',
    display: 'flex',
    flexShrink: 0,
    justifyContent: 'center',
    position: 'relative',
  },
  indicatorCurrent: {},
  item: {
    blockSize: '44px',
    borderRadius: radii.kansoMd,
    color: colors.inkMuted,
    flexDirection: 'row',
    flexGrow: 1,
    gap: spacing.kansoMd,
    minInlineSize: 0,
    paddingInlineEnd: spacing.kansoMd,
    paddingInlineStart: spacing.kansoLg,
  },
  // The selection bar is drawn before the row's content, centred on the
  // label: 13px down a 44px row, and halfway down one an enlarged label has
  // made taller.
  itemCurrent: {
    '--kui-color-ring': colors.kansoSurface,
    '::before': {
      backgroundColor: colors.accent,
      blockSize: '18px',
      borderRadius: '2px',
      content: '""',
      forcedColorAdjust: 'none',
      inlineSize: '3px',
      insetBlockStart: 'calc(50% - 9px)',
      insetInlineStart: spacing.kansoXs,
      position: 'absolute',
    },
    backgroundColor: colors.kansoSurface,
    borderColor: { default: null, [FORCED_COLORS]: 'Highlight' },
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: null, [FORCED_COLORS]: '2px' },
    boxShadow: shadows.kanso1,
    color: colors.ink,
  },
  // Under enlarged text the row is 44px at least and grows with a label on
  // more than one line, as the bar's destination does — see `labelWhole`.
  itemEnlarged: {
    blockSize: 'auto',
    minBlockSize: '44px',
    paddingBlock: spacing.kansoSm,
  },
  itemFocused: {
    color: colors.ink,
  },
  itemFocusedCurrent: {},
  itemHovered: {
    color: colors.ink,
  },
  itemHoveredCurrent: {},
  itemPressed: {
    color: colors.ink,
  },
  itemPressedCurrent: {},
  // Kanso's 14/20 at 500, which is none of its type roles — `t-body` is
  // 15/20 and `t-label` 13/18 — so the figures are the page's own, written
  // here, and a scheme's role overrides do not reach them.
  label: {
    color: 'inherit',
    flexGrow: 1,
    fontFamily: typography.tBodyFont,
    fontSize: '14px',
    fontWeight: typography.weightMedium,
    letterSpacing: 0,
    lineHeight: '20px',
    minInlineSize: 0,
  },
  labelCurrent: {
    fontWeight: typography.weightSemibold,
  },
  // A label the reader has enlarged past the pane: on as many lines as it
  // needs rather than cut short, a word longer than the row broken inside
  // itself, hyphenated where the page's language allows. The row grows with
  // it — see `itemEnlarged`.
  labelWhole: {
    hyphens: 'auto',
    overflowWrap: 'anywhere',
    whiteSpace: 'normal',
  },
  // The destinations 4px apart, as the page stacks them.
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoXs,
  },
  listItem: {
    flexDirection: 'column',
    minInlineSize: 0,
  },
  // The trailing figure, which a call site colours by wrapping it: mono at
  // 500 in `t-label`'s 13/18.
  trailing: {
    color: colors.ink,
    flexShrink: 0,
    fontFamily: typography.fontFamilyMono,
    fontSize: typography.tLabelSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.weightMedium,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
    marginInlineStart: 'auto',
  },
})

// The collapsed rail's destination: always vertical, the pitch from one to
// the next the rail's 4dp gap.
const collapsedItemStyles = stylex.create({
  // The label is under the icon, so the badge places its own mark.
  badgeMark: {},
  // The pill's fill — see `navigationItemStyles.fill`.
  fill: {
    '::before': {
      backgroundColor: colors.secondaryContainer,
    },
  },
  // The pill, which places the ripple.
  indicator: {
    alignItems: 'center',
    blockSize: '32px',
    borderRadius: radii.pill,
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    inlineSize: '56px',
    justifyContent: 'center',
    position: 'relative',
  },
  indicatorCurrent: {
    borderColor: { default: null, [FORCED_COLORS]: 'Highlight' },
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: null, [FORCED_COLORS]: '2px' },
    color: colors.onSecondaryContainer,
  },
  indicatorFocused: {
    backgroundColor: FOCUSED_OVER_NOTHING,
  },
  indicatorFocusedCurrent: {
    backgroundColor: FOCUSED_OVER_NOTHING,
  },
  indicatorHovered: {
    backgroundColor: HOVERED_OVER_NOTHING,
  },
  indicatorHoveredCurrent: {
    backgroundColor: HOVERED_OVER_NOTHING,
  },
  indicatorPressed: {
    backgroundColor: PRESSED_OVER_NOTHING,
  },
  indicatorPressedCurrent: {
    backgroundColor: PRESSED_OVER_NOTHING,
  },
  // The page's 64dp destination: 6dp above the indicator and below the
  // label. Nothing either side, so the label has the rail's whole 96dp.
  // Set in by 4dp, a twelve-letter label a pixel over the 88dp left was cut
  // short; at the 16dp a horizontal destination is set in by, a two-word one
  // was. Nothing stands beside a label in a column of destinations, so no
  // inset kept two of them apart; a label cut short ends at the rail's edge.
  //
  // It keeps its height in a rail too short for every destination, which
  // scrolls them instead — see NavigationRail.
  item: {
    flexDirection: 'column',
    flexShrink: 0,
    gap: spacing.xs,
    inlineSize: '100%',
    justifyContent: 'center',
    paddingBlock: spacing.xsPlus,
    paddingInline: 0,
  },
  itemCurrent: {},
  itemFocused: {},
  itemFocusedCurrent: {},
  itemHovered: {},
  itemHoveredCurrent: {},
  itemPressed: {},
  itemPressedCurrent: {},
  label: {
    fontFamily: typography.labelMediumFont,
    fontSize: typography.labelMediumSize,
    fontWeight: typography.labelMediumWeight,
    letterSpacing: typography.labelMediumTracking,
    lineHeight: typography.labelMediumLineHeight,
    maxInlineSize: '100%',
  },
  labelCurrent: {
    color: colors.secondary,
  },
  // A label the reader has enlarged past the rail's 96dp, which the bar's
  // vertical form shares: on as many lines as it needs, centred under the
  // icon, a word longer than the rail broken inside itself. The destination
  // grows with it, and a rail too short for them all scrolls.
  labelWhole: {
    hyphens: 'auto',
    overflowWrap: 'anywhere',
    textAlign: 'center',
    whiteSpace: 'normal',
  },
  list: {
    gap: spacing.xs,
  },
  // The rail's width, and its height kept in a rail too short for every
  // destination.
  listItem: {
    flexShrink: 0,
    inlineSize: '100%',
  },
})

// The expanded rail's destination: always horizontal, a 56dp pill as wide as
// what it holds.
const expandedItemStyles = stylex.create({
  // A count badge's mark in the flow beside the icon, for the reason the
  // bar's horizontal form gives: it overhangs the icon on the label's side by
  // up to about 24px, against the 8dp between the two here.
  badgeMark: {
    alignSelf: 'flex-start',
    // In the flow it wears no ring, as a badge in a line of text does.
    boxShadow: 'none',
    insetInlineStart: 0,
    marginInlineStart: '-12px',
    position: 'relative',
  },
  // The pill's fill, drawn across the whole destination — see
  // `navigationItemStyles.fill`.
  fill: {
    '::before': {
      backgroundColor: colors.secondaryContainer,
    },
  },
  // Just the icon's box. The pill is the whole destination, which places the
  // ripple.
  indicator: {
    alignItems: 'center',
    display: 'flex',
    flexShrink: 0,
  },
  indicatorCurrent: {
    color: colors.onSecondaryContainer,
  },
  indicatorFocused: {},
  indicatorFocusedCurrent: {},
  indicatorHovered: {},
  indicatorHoveredCurrent: {},
  indicatorPressed: {},
  indicatorPressedCurrent: {},
  // The page's 56dp whatever the rail's height: a rail too short for every
  // destination scrolls them rather than squashing each below the 48dp
  // target — see NavigationRail.
  item: {
    alignSelf: 'flex-start',
    blockSize: '56px',
    borderRadius: radii.pill,
    flexDirection: 'row',
    flexShrink: 0,
    gap: spacing.sm,
    maxInlineSize: '100%',
    paddingInline: spacing.lg,
  },
  itemCurrent: {
    borderColor: { default: null, [FORCED_COLORS]: 'Highlight' },
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: null, [FORCED_COLORS]: '2px' },
  },
  itemFocused: {
    backgroundColor: FOCUSED_OVER_NOTHING,
  },
  itemFocusedCurrent: {
    backgroundColor: FOCUSED_OVER_NOTHING,
  },
  itemHovered: {
    backgroundColor: HOVERED_OVER_NOTHING,
  },
  itemHoveredCurrent: {
    backgroundColor: HOVERED_OVER_NOTHING,
  },
  itemPressed: {
    backgroundColor: PRESSED_OVER_NOTHING,
  },
  itemPressedCurrent: {
    backgroundColor: PRESSED_OVER_NOTHING,
  },
  label: {
    fontFamily: typography.labelLargeFont,
    fontSize: typography.labelLargeSize,
    fontWeight: typography.labelLargeWeight,
    letterSpacing: typography.labelLargeTracking,
    lineHeight: typography.labelLargeLineHeight,
  },
  labelCurrent: {
    color: colors.onSecondaryContainer,
  },
  // A pill is as wide as its label, so enlarged text widens it rather than
  // breaking the label.
  labelWhole: {},
  // The pills meet, as the page draws them.
  list: {},
  // As wide as the pill, from the leading edge, and its height kept in a
  // rail too short for every destination.
  listItem: {
    alignSelf: 'flex-start',
    flexShrink: 0,
    maxInlineSize: '100%',
  },
})

export {
  collapsedItemStyles,
  expandedItemStyles,
  kansoBarItemStyles,
  kansoPaneItemStyles,
  navigationItemStyles,
  navigationListStyles,
}
