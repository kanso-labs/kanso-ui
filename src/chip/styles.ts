import * as stylex from '@stylexjs/stylex'

import {
  colors,
  motion,
  radii,
  sizing,
  spacing,
  stateLayerOpacity,
  typography,
} from '../tokens/design.tokens.stylex'

// The pill Kanso's Chip page draws (`k-chip`), shared by the two components
// that draw one: Chip, which is a filter chip on its own, a dropdown filter
// chip or an assist chip; and ChipGroup's chip, which is one of a set that
// can also be removed, Kanso's input chip. A 32px pill with a 1px `outline`
// edge and nothing behind it, 12px of inline padding, and the label in
// `t-body-small`'s 14px at weight 500 in `ink`. Selected, the pill fills with
// `ink`, its edge the same, the label turns `on-ink`, and the check stands
// before the label: the fill and the check are the two cues, and the check is
// a shape, so a selection reads in greyscale. Selected is ink in every
// product: Kanso's page says not to colour chips, so a product's accent never
// reaches one.
//
// TokenField's token draws the pill as it did before this family moved, from
// `tokenStyles` below: a token is part of a field rather than of the
// selection family, and moves with the fields.
//
// **A selection moves nothing.** A chip that can be selected and has no icon
// of its own keeps the room the check takes, whether or not it is drawing
// it: unselected, that room is shared out as padding either side of the
// label, so a bare label sits in the middle of its pill; selected, the check
// takes it at the leading end. The two add up to the same, so the chip keeps
// its width and the chips after it in a row stay where they are. A chip given
// an icon keeps its width the same way, since the check takes the icon's
// place in the same slot. A chip that can never be selected — an assist chip,
// or one in a group that does not select — has no room to keep.
//
// The states are Kanso's layers, the label's own colour laid over the pill at
// 8% under a hovering pointer, 10% for a keyboard's focus and 12% while
// pressed — `src/styles/state-layer.ts`. The press is that 12% once: the flat
// pressed layer is drawn for a press the ripple is not drawing — a key — and
// gives way to the ripple, which reaches the same 12%, while it draws. The
// focus ring is Kanso's, 2px of `focus-ring` 2px outside the pill.
//
// **A disabled chip is translucent**, its content `ink` at Kanso's 38% and
// its edge `ink` at 12%, over whatever is behind it; a selected one keeps a
// fill of `ink` at 12% and its check, so it still reads as selected. Kanso's
// page draws no disabled chip and asks for one that cannot apply to be left
// out, so this is for the call site that keeps one.
//
// **A label with no room on one line is cut short, never wrapped.** The
// container is a fixed 32px, so a second line has nowhere to go but out of
// the pill: a chip in a room narrower than its label drew the rest below its
// own edge, and a chip in a group's row ran past the row's end instead. The
// pill is held to the room it is in, and the label sits in a span of its own
// that ends in an ellipsis where the pill does — a span, because a flex
// container ignores `text-overflow`. The whole label stays in the DOM, so a
// screen reader still reads all of it.
//
// Disabled is applied from render state rather than from `:disabled`. Chip is
// a button and would match the pseudo-class; a chip in a group is React
// Aria's `Tag`, which is a div and never will. One mechanism serves both, and
// StyleX replaces a property whole, so the disabled styles take the layers
// of whichever state they are applied over.
//
// **A filter chip can carry an icon after its label as well**, Material
// Design's trailing icon, which is what draws its dropdown filter chip: an
// arrow saying the chip opens a menu. It takes the same 18px slot at the
// other end, in the chip's own colour. The check never displaces it.
//
// **The press ripple takes the chip's corner from here** wherever the chip
// is a ChipGroup's. The ripple clips itself to its host's corner by
// inheriting it, and React Aria puts a cell between a group's chip and its
// content, so what the ripple would inherit is the cell's square corner.
// `surfaceCorners` restates the chip's own corner on a box the ripple sits
// in.
//
// Apart from any component so a chip in a group and a chip on its own cannot
// drift; see `src/row` for the same arrangement around a list's row.

// The press area a phone asks for around the 32px chip, across. A literal for
// the reason IconButton's `TARGET_SIZE` gives.
const TARGET_SIZE = '48px'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// Kanso's 6px between the icon slot and the label, which no step of the
// spacing scale holds, and the 2px its icon sits into the leading padding.
const GAP = '6px'
const ICON_SIZE = '18px'
const ICON_TUCK = '2px'

// The room the check takes at the leading end — its slot, less the tuck, and
// the gap after it — shared out half and half either side of the label while
// it is not drawn. See the header.
const RESERVE_HALF = `calc((${ICON_SIZE} - ${ICON_TUCK} + ${GAP}) / 2)`

// Kanso's disabled content and container, `ink` at 38% and 12%.
const DISABLED_CONTENT = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`
const DISABLED_CONTAINER = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContainer} * 100%), transparent)`

const chipStyles = stylex.create({
  base: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    alignItems: 'center',
    backgroundColor: 'transparent',
    blockSize: sizing.kansoControlSm,
    borderColor: colors.outline,
    borderRadius: radii.kansoPill,
    borderStyle: 'solid',
    borderWidth: '1px',
    boxSizing: 'border-box',
    color: colors.ink,
    cursor: 'pointer',
    display: 'inline-flex',
    flexShrink: 0,
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.weightMedium,
    gap: GAP,
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
    // Never wider than the room it is in, which is what leaves the label a
    // width to be cut short at. See the header.
    maxInlineSize: '100%',
    paddingBlock: 0,
    paddingInline: spacing.kansoMd,
    transitionDuration: motion.durationShort2,
    transitionProperty: 'background-color, border-color, color, padding',
    transitionTimingFunction: motion.easingStandard,
  },
  // The content at 38%, over whatever is behind it, which every disabled
  // chip takes. `GrayText` under forced colours: a chip is an aria-disabled
  // element rather than a native control, which the mode leaves in
  // `CanvasText` like an enabled one.
  disabled: {
    color: { default: DISABLED_CONTENT, [FORCED_COLORS]: 'GrayText' },
    cursor: 'not-allowed',
  },
  // A selected chip, disabled: a fill of `ink` at 12%, under its check.
  disabledSelected: {
    backgroundColor: DISABLED_CONTAINER,
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'GrayText' },
  },
  disabledUnselected: {
    backgroundColor: 'transparent',
    borderColor: { default: DISABLED_CONTAINER, [FORCED_COLORS]: 'GrayText' },
  },
  // The check a selected chip carries, or the icon an unselected one does:
  // Kanso's 18px icon, before the label, tucked 2px into the padding, in a
  // slot of its own so the SVG has a box to fill. `fontSize` as well as the
  // box, so a glyph drawn in `em` or an icon font lands at the size an SVG
  // does. Its colour is the chip's.
  glyph: {
    alignItems: 'center',
    blockSize: ICON_SIZE,
    display: 'inline-flex',
    flexShrink: 0,
    fontSize: ICON_SIZE,
    inlineSize: ICON_SIZE,
    justifyContent: 'center',
    marginInlineStart: `calc(-1 * ${ICON_TUCK})`,
  },
  // A folded slot, on an unselected chip with no icon: no width, and the
  // chip's gap after it taken back, so the room it would take is the
  // chip's padding instead — see `reserved`. The check stays inside, faded
  // out, so deselecting fades it rather than dropping it before the slot has
  // closed.
  glyphFolded: {
    inlineSize: 0,
    marginInlineEnd: `calc(-1 * ${GAP})`,
    marginInlineStart: 0,
    opacity: 0,
  },
  // The slot of a chip with no icon, which opens and folds as the chip is
  // selected while the padding beside the label gives it the room. It
  // clips, so the check is uncovered from its middle out rather than drawn
  // past a slot still opening.
  glyphOpening: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    overflow: 'hidden',
    transitionDuration: motion.durationShort2,
    transitionProperty:
      'inline-size, margin-inline-start, margin-inline-end, opacity',
    transitionTimingFunction: motion.easingStandard,
  },
  // The check's own 18px rather than the slot's width, so a slot that is
  // opening clips the check rather than squeezing it.
  glyphSvg: {
    blockSize: ICON_SIZE,
    flexShrink: 0,
    inlineSize: ICON_SIZE,
  },
  // A chip a press does nothing to, in a group that selects nothing and has
  // no action for it — Kanso's input chip, whose remove button is the
  // control: the arrow rather than the pointer. React Aria reports neither
  // hover nor press on one either, so it draws no layer to contradict.
  inert: {
    cursor: 'default',
  },
  // The label, on one line and ending in an ellipsis where the pill does.
  // `overflow: hidden` does two jobs: `text-overflow` draws nothing without
  // it, and a flex item that clips may narrow below the text it holds, where
  // one that does not is held at that text's width.
  //
  // `position: relative` lifts it over the chip's target, which is an
  // absolute box and so painted over the chip's content in flow. Under the
  // target, a pointer over the text reached the chip and never the span:
  // `useClippedTitle` never measured, and the browser, which shows the title
  // of what is under the pointer and its ancestors, had none to show. A press
  // on the label still reaches the chip, which holds it.
  //
  // `unicode-bidi: isolate` keeps the label's text out of the bidi run
  // around it, beside the `dir="auto"` in ./label.tsx that picks its
  // direction. The UA stylesheet isolates an element with a `dir` as well,
  // but a consumer's reset can undo that, so the library states it. The
  // direction the label takes also decides which end an ellipsis cuts: the
  // label's own end, so a Latin label in a right-to-left page keeps its
  // first words rather than its last.
  label: {
    boxSizing: 'border-box',
    overflow: 'hidden',
    position: 'relative',
    textOverflow: 'ellipsis',
    unicodeBidi: 'isolate',
    whiteSpace: 'nowrap',
  },
  // The remove button Kanso's input chip draws, `k-chip__remove`: a 24px
  // circle holding the 18px close glyph, in the chip's own colour, which is
  // WCAG 2.2's minimum target by itself — the chip around it is a press
  // target of its own when the group selects, so it is no spacing to lean
  // on. The chip's padding at that end is Kanso's 4px rather than 12.
  //
  // In a group that selects nothing, its press target reaches Kanso's 48px
  // across, as `k-chip__remove::before` does, but all of it towards the label
  // rather than centred: there it lies over its own chip alone, which is no
  // target of its own in such a group, where a centred reach would pass the
  // chip's end into the gap before the next one. In a group that selects, it
  // stops at the label instead — see `removeBesideLabel`. Up and down it
  // stays the circle's 24px, inside the 32px chip, since a reach past the
  // chip's edges would lie over the next row's targets — see `target`.
  remove: {
    '::before': {
      content: '""',
      insetBlock: 0,
      insetInlineEnd: 0,
      insetInlineStart: `calc(100% - ${TARGET_SIZE})`,
      position: 'absolute',
    },
    alignItems: 'center',
    backgroundColor: 'transparent',
    blockSize: '24px',
    borderRadius: radii.circle,
    borderWidth: 0,
    boxSizing: 'border-box',
    color: 'inherit',
    cursor: 'pointer',
    display: 'inline-flex',
    flexShrink: 0,
    inlineSize: '24px',
    justifyContent: 'center',
    marginInlineEnd: `calc(${spacing.kansoXs} - ${spacing.kansoMd})`,
    // The chip around it is ink or on-ink, and the ring takes that colour
    // rather than the `focus-ring` role, which under a product's colours would
    // be its accent drawn on an ink fill. 2px wide, as Kanso's ring is, and
    // flush with the circle so it stays inside the 32px pill.
    outlineColor: 'currentColor',
    outlineOffset: 0,
    outlineStyle: { ':focus-visible': 'solid', default: 'none' },
    outlineWidth: '2px',
    padding: 0,
    position: 'relative',
  },
  // The remove button in a group that selects, whose reach stops at the
  // label: back across the chip's 6px gap and no further, a 30px target, so
  // a press on the end of the label selects the chip rather than removing
  // it. This departs from Kanso's 48px: the 48px reach lay over the last
  // 18px of the label, about a third of a short one, and a group has no undo
  // for a chip removed by a press meant to select it. 30px still clears WCAG
  // 2.2's 24px minimum.
  removeBesideLabel: {
    '::before': {
      insetInlineStart: `calc(-1 * ${GAP})`,
    },
  },
  // A disabled chip's remove button, which a press no more reaches than the
  // chip itself, so it takes the chip's cursor rather than the pointer.
  removeDisabled: {
    cursor: 'not-allowed',
  },
  removeGlyph: {
    blockSize: ICON_SIZE,
    inlineSize: ICON_SIZE,
  },
  // A chip that keeps the check's room while it is not drawing it — see the
  // header — shares it out either side of the label.
  reserved: {
    paddingInline: `calc(${spacing.kansoMd} + ${RESERVE_HALF})`,
  },
  // The same room on a chip that ends in a remove button or a trailing icon,
  // whose end stays where it is whether or not the chip is selected: all of
  // it before the label, so only the check moves.
  reservedStart: {
    paddingInlineStart: `calc(${spacing.kansoMd} + 2 * ${RESERVE_HALF})`,
  },
  // Kanso's selected chip: the `ink` fill, its edge the same, the label in
  // `on-ink`. Under forced colours the fill is `Highlight` and the label
  // `HighlightText`, the pair the mode gives whatever is chosen, beside the
  // check, which is the cue that survives any palette.
  selected: {
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    color: { default: colors.onInk, [FORCED_COLORS]: 'HighlightText' },
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
  },
  // The box a group's chip puts its press ripple in, carrying the corner the
  // ripple inherits. `contents`, so it lays nothing out: the ripple still
  // fills the chip, which is the box it is placed against. See the header.
  surfaceCorners: {
    borderRadius: radii.kansoPill,
    boxSizing: 'border-box',
    display: 'contents',
  },
  // The press target around the chip: a transparent box past its edges,
  // taking the press because a pseudo-element is part of the element it
  // belongs to, and moving nothing because it is out of flow.
  //
  // Up and down it departs from Kanso, whose `k-chip::before` reaches 48px:
  // it reaches halfway across the `spacing.kansoSm` chips wrap apart, not the
  // 8px a 48px target would ask, so two rows' targets do not overlap. A full
  // reach on each chip laid one row's target over the next one's, so a press
  // just under one chip went to the chip below it, whichever was drawn later.
  // Halfway, the two rows' targets meet in the middle of the gap. The 32px
  // chip clears WCAG 2.2's 24px minimum by itself, as Kanso's page says.
  //
  // Across it is the chip's width or 48px, whichever is wider, so a chip
  // with a one- or two-character label — a count, a letter — still takes a
  // 48px-wide press, centred on it. The percentage is the chip's own padding
  // box, the box's containing block.
  //
  // The block insets are a pixel longer than the arithmetic, because an
  // absolute box is placed from inside its parent's border, and the chip's is
  // 1px.
  target: {
    '::before': {
      content: '""',
      insetBlock: `calc(-1 * ${spacing.kansoSm} / 2 - 1px)`,
      insetInline: `min(0px, calc((100% - ${TARGET_SIZE}) / 2))`,
      position: 'absolute',
    },
    position: 'relative',
  },
  // The trailing icon's slot, over `glyph`: tucked into the padding at its
  // end rather than its start.
  trailing: {
    marginInlineEnd: `calc(-1 * ${ICON_TUCK})`,
    marginInlineStart: 0,
  },
  // An input chip's end, beside its remove button: Kanso's 4px.
  withRemove: {
    paddingInlineEnd: spacing.kansoXs,
  },
})

// The remove button's own layers, from its button's render state: the chip's
// colour at Kanso's 8% and 12%.
const chipLayers = stylex.create({
  removeHovered: {
    backgroundColor: `color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * 100%), transparent)`,
  },
  removePressed: {
    backgroundColor: `color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`,
  },
})

// TokenField's token, which draws the pill as Material Design's input chip
// did before the selection family moved to Kanso: a 32dp container with an
// 8dp corner and 16dp of inline padding, an outline variant border while
// unselected, the secondary container pair once selected, and translucent
// while disabled. A token is part of a field rather than of the selection
// family, so it keeps this look until the fields move.
const tokenStyles = stylex.create({
  base: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    alignItems: 'center',
    blockSize: sizing.controlXs,
    borderRadius: radii.sm,
    borderStyle: 'solid',
    borderWidth: '1px',
    boxSizing: 'border-box',
    cursor: 'pointer',
    display: 'inline-flex',
    flexShrink: 0,
    fontFamily: typography.labelLargeFont,
    fontSize: typography.labelLargeSize,
    fontWeight: typography.labelLargeWeight,
    gap: spacing.sm,
    letterSpacing: typography.labelLargeTracking,
    lineHeight: typography.labelLargeLineHeight,
    // Never wider than the room it is in, which is what leaves the label a
    // width to be cut short at. See the header.
    maxInlineSize: '100%',
    paddingBlock: 0,
    paddingInline: spacing.lg,
    transitionDuration: motion.durationShort2,
    // The shadow too, for the elevated chip and a flat selected one under a
    // hovering pointer; see the header.
    transitionProperty: 'background-color, border-color, box-shadow, color',
    transitionTimingFunction: motion.easingStandard,
  },
  disabled: {
    color: {
      default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), transparent)`,
      [FORCED_COLORS]: 'GrayText',
    },
    cursor: 'not-allowed',
  },
  disabledSelected: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContainer} * 100%), transparent)`,
  },
  disabledUnselected: {
    backgroundColor: 'transparent',
    borderColor: {
      default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContainer} * 100%), transparent)`,
      [FORCED_COLORS]: 'GrayText',
    },
  },
  selected: {
    backgroundColor: colors.secondaryContainer,
    borderColor: 'transparent',
    color: colors.onSecondaryContainer,
  },
  unselected: {
    backgroundColor: 'transparent',
    borderColor: colors.outlineVariant,
    color: colors.onSurfaceVariant,
  },
})

export { chipLayers, chipStyles, tokenStyles }
