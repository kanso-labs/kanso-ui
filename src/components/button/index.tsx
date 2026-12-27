'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  ClassNameOrFunction,
  StyleOrFunction,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useContext, useId } from 'react'
import { ToggleGroupStateContext } from 'react-aria-components'

import type {
  ButtonAvailability,
  ButtonClassesState,
  ButtonDOMProps,
  ButtonLinkForm,
  ButtonPressForm,
  ButtonState,
  ButtonToggleForm,
} from '../../button'
import type { ButtonGroupItem, ButtonStyles } from '../../button/context'
import type { DrawnSize } from '../../button/size'

import { ButtonBase, ToggleButtonBase } from '../../button'
import { CollapsingLabel } from '../../button/collapsing-label'
import {
  ButtonGroupItemContext,
  ButtonLabelsContext,
  ButtonStylesContext,
} from '../../button/context'
import { groupPressHandlers } from '../../button/group'
import { useButtonRipples, useSelection } from '../../button/hooks'
import { drawnSize } from '../../button/size'
import { pressThen } from '../../button/toggle'
import { useMessages } from '../../i18n'
import { joinIds } from '../../render/aria'
import { hasContent } from '../../render/content'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { stateLayers } from '../../styles/state-layer'
import {
  colors,
  motion,
  radii,
  shadows,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'

// Kanso's button, from its Button page and the `k-btn` classes beside it: a
// pill, 40px tall by default, with a 20px icon before a label in
// `t-label-strong`. The variants are Kanso's, under the names this library
// already gave them where one exists:
//
// - `filled` is Kanso's ink button, the strong action: `on-ink` on `ink`.
// - `accent` is the one highlighted action a screen exists for, in the
//   product's colour: `on-accent` on `accent`. A page with no product colour
//   draws it in ink, as Kanso's product page says.
// - `tonal` is `ink` on `container`.
// - `outlined` is `ink` inside a 1px `outline` edge, the role Kanso gives
//   every control boundary: 3.3:1 on paper in light and 5.6:1 in dark, where
//   the `outline-variant` it used to draw in measured 1.23:1.
// - `text` is an `accent` label with no container.
// - `critical` is for destructive actions only: `on-critical` on `critical`.
// - `elevated` is deprecated, since Kanso draws no raised button. It keeps
//   working as Kanso's raised layer, an `ink` label on `kanso-surface` at
//   `shadow-kanso-1`, the shadow Kanso gives what is raised.
//
// **The scale, the shapes and the motion are Material Design's expressive
// button's**, drawn in Kanso's colours and type: Kanso keeps that system's
// expressive form and gives it calm colour. Where Kanso's own page draws a
// static pill that shrinks to 98% under a press, this one keeps the morph —
// see "The corner" below — and Kanso's scale stops at its largest control,
// 56px, so `xl` and `xxl` are deprecated — see `sizes`.
//
// **A press is a layer and a morph.** Hover, keyboard focus and a press lay
// the label colour over the container at Kanso's `state-hover`,
// `state-focus` and `state-pressed`, 8%, 10% and 12%, drawn as an image over
// the background so one style serves every container. Nothing lifts on
// hover: Kanso changes only the layer. The ripple spreads the pressed layer
// from the pointer; `disableRipple` draws the flat layer in its place, and
// so does a key held down, since the ripple answers a key only once it is
// released.
//
// **The corner is a shape the button morphs between.** `round` rests at half
// the container's height, which is the pill for a label on one line, and
// `square` at Kanso's `radius-kanso-md`, 12px, or `radius-kanso-lg` at `lg`.
// A press tightens either to the size's pressed corner, and a toggle trades
// its shape for the other once selected. The corner and the padding a
// ButtonGroup widens move on the emphasized curve, Material Design's
// spatial one, while the colours and the shadow take the standard one, all
// over the short step; for a reader who asks for reduced motion all of them change at once.
//
// The layers come from React Aria's render state, `isHovered`,
// `isFocusVisible` and `isPressed`, rather than from `:hover`,
// `:focus-visible` and `:active`. On a touch screen Chromium leaves `:hover`
// on the last element tapped, where React Aria ignores the emulated mouse
// events that follow a touch. And React Aria prevents the default of the
// keydown that presses a button with Space or Enter, so `:active` never
// matched a keyboard press, which `isPressed` reports like any other. A press
// is a pointer or a key on the button, never an overlay it opened: React Aria
// reports a trigger pressed for as long as its menu, popover or dialog is
// open, and the button rests and answers hover through all of it — see
// src/button.
//
// **Focus is Kanso's ring**, 2px in the `focus-ring` role, 2px outside — see
// src/styles/focus.ts — so a page in a product's colours rings its buttons
// in the product's accent.
//
// **Disabled is one look for every variant**, as Kanso's is: `ink` at 12%
// behind a label at 38%, with no edge, layer or shadow. It is a style of its
// own applied last from the render state's `isDisabled` rather than a
// `:disabled` branch: a button given `href` renders as a link, which React
// Aria turns into a <span> while disabled, and neither matches the
// pseudo-class. Kanso asks for the reason beside a disabled button, which is
// the call site's to write.
//
// **Unavailable is a button that says why in words.** Given
// `unavailableReason` the button is reached and read but takes no press —
// see src/button — and draws the reason after its label, joined by the
// locale's mark, " · " in English: "Search · Needs a connection". Every
// variant draws it one way, over no fill inside a 1px dashed `outline` edge,
// with its label and icon in `ink-muted` and the not-allowed cursor, so the
// state rests on the edge's dashes as well as on colour; under forced
// colours the dashes stay and the label and edge take `GrayText`, as a
// disabled button's do. The edge takes its width from the padding, as an
// outlined button's does, so the button keeps its height and inset. The
// reason is hidden from the button's name and describes it instead, so a
// screen reader reads "Search, button, Needs a connection" rather than the
// two as one name. In a selecting ButtonGroup, whose buttons are React
// Aria's toggles, a button with a reason is disabled instead, and still
// draws the reason.
//
// **A toggle is the same button reporting a state.** Given `isSelected`,
// `defaultSelected` or `onChange` it is React Aria's `ToggleButton`, which
// announces the state through `aria-pressed`, as IconButton's toggle does.
// Kanso's states guide shows a selection in at least two ways, so it
// survives grayscale and forced colours, and each variant keeps its own
// identity once selected, so a filled and an outlined toggle side by side
// still read as the two variants they are. A selected toggle changes three
// things: its container, its label, which turns bold as the guide asks, and
// its corner, which it trades for the other shape — see "The corner" above.
//
// - `filled` rests on `container` and fills `ink` once selected, the chip's
//   selected state.
// - `outlined` is the edge: its 1px `outline` edge turns `ink` once
//   selected, around a `container` fill, so it is still an edged button
//   rather than a filled one.
// - `tonal` rests on `container` and lifts to `kanso-surface` once selected,
//   inside a 1px `ink` edge at `shadow-kanso-1`, the selected segment's
//   state. The edge is drawn transparent at rest, so the toggle does not
//   change size as it is selected.
// - `elevated`, deprecated, keeps its raised surface at rest and fills `ink`.
//
// The fill, or the ink edge, is what clears 3:1 against the ground; the bold
// label and the corner are the cues a reader who cannot tell the colours
// apart still sees. A button that can be selected holds its label at the
// bold width whether or not it is, so turning bold moves nothing: neither
// the toggle nor its neighbours in a ButtonGroup shift as it is selected. `accent`, `critical` and `text` take no toggle of their
// own: in a selecting `ButtonGroup` they toggle for the group's sake, and
// draw their selection by the group's corner and the bold label, and a
// `text` button, whose corner has no container to show it, by an underline
// in the label's colour beside the bold, as a selected tab is marked.
//
// **A button may give up its label in a collapsed AppBar.** Given
// `collapsesLabel` it is drawn as its icon alone, as wide as it is tall, while
// the bar around it is collapsed, as Material Design's extended FAB becomes a
// FAB when the page is scrolled. It is one button throughout: the label is
// clipped out of sight and stays its text, so its name, its place and its
// focus do not change, and a tooltip shows the name to a reader who sees the
// icon alone. The bar is what knows, through `ButtonLabelsContext`, and what
// brings the tooltip, so a Button anywhere else pays for neither. An
// unavailable button keeps its label, since its reason is there to be read.
//
// **Under forced colours a container is drawn as a rule.** That mode drops
// the shadow and paints author backgrounds in a system colour, which left a
// filled, tonal or accent button as a label with nothing round it. `base`
// draws a 1px `ButtonText` border there instead. Outlined keeps its own rule,
// and text stays without one. A selected toggle of any style is filled
// `Highlight`, as IconButton's is, and the layers step aside. The disabled
// styles name `GrayText` for the label and the edge, since the browser greys
// a disabled `<button>` there by itself but not the `<span>` React Aria
// renders for a disabled link.
//
// What every button does past its own styles — the ripple, the link and
// toggle forms, the pending ring and `aria-busy`, a parent's disabled state
// — is `src/button`'s, shared with IconButton.

/**
 * The press area of the two sizes drawn under it, `xs` and `md`, Kanso's 48px touch target.
 * A literal rather than `sizing.kansoControlLg`, which holds the same number,
 * for the reason IconButton's `TARGET_SIZE` gives: a consumer resizing their
 * controls should not shrink a target stated as a floor.
 */
const TARGET_SIZE = '48px'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

// The width of an edged button's edge, Kanso's 1px at every size: an
// outlined button's, a tonal toggle's and an unavailable button's — see
// `edgedSizes`.
const EDGE_WIDTH = '1px'

const styles = stylex.create({
  accent: {
    backgroundColor: colors.accent,
    color: colors.onAccent,
  },
  base: {
    alignItems: 'center',
    // The container's rule under forced colours — see the header.
    borderColor: { default: null, [FORCED_COLORS]: 'ButtonText' },
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: 0, [FORCED_COLORS]: '1px' },
    boxShadow: 'none',
    boxSizing: 'border-box',
    cursor: 'pointer',
    display: 'inline-flex',
    fontFamily: typography.tLabelStrongFont,
    fontSize: typography.tLabelStrongSize,
    fontWeight: typography.tLabelStrongWeight,
    gap: spacing.kansoSm,
    // The label in the middle of a button wider than it — one stretched by a
    // column, or given a width. The label span is `display: contents`, so
    // its text is a flex item of the button and would otherwise pack at the
    // start.
    justifyContent: 'center',
    letterSpacing: typography.tLabelStrongTracking,
    lineHeight: typography.tLabelStrongLineHeight,
    // Never wider than its container, and a label with a word wider than
    // that breaks inside it: the label wraps between words already, and a
    // single long compound otherwise held the button at its own width.
    maxInlineSize: '100%',
    overflowWrap: 'anywhere',
    position: 'relative',
    // A wrapped label's lines centred too. A <button> gets this from the
    // user agent and an <a> does not.
    textAlign: 'center',
    // `href` makes a button an <a>, and an <a> arrives underlined.
    textDecoration: 'none',
    // The colours fade on the standard curve, and the corner and the
    // padding move on the emphasized one — see the header.
    transitionDuration: {
      default: `${motion.durationShort2}, ${motion.durationShort2}, ${motion.durationShort2}, ${motion.durationShort2}, ${motion.durationShort2}, ${motion.durationShort2}`,
      [REDUCED_MOTION]: '0s',
    },
    transitionProperty:
      'background-color, border-color, border-radius, box-shadow, color, padding',
    transitionTimingFunction: `${motion.easingStandard}, ${motion.easingStandard}, ${motion.easingEmphasized}, ${motion.easingStandard}, ${motion.easingStandard}, ${motion.easingEmphasized}`,
  },
  critical: {
    backgroundColor: colors.critical,
    color: colors.onCritical,
  },
  // Kanso's one disabled look, for every variant — see the header. Its
  // container and content colours are `kansoDisabled`'s, applied after it.
  disabled: {
    backgroundImage: 'none',
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'GrayText' },
    boxShadow: 'none',
    cursor: 'not-allowed',
  },
  // Deprecated: Kanso's raised layer — see the header.
  elevated: {
    backgroundColor: colors.kansoSurface,
    boxShadow: shadows.kanso1,
    color: colors.ink,
  },
  filled: {
    backgroundColor: colors.ink,
    color: colors.onInk,
  },
  // The filled toggle at rest, which is not the plain filled button: it
  // takes `ink` only once it is selected.
  filledToggle: {
    backgroundColor: colors.container,
    color: colors.ink,
  },
  // The slot an icon is drawn in, before the label. Its size is the font
  // size `iconSizes` sets, which an icon drawn in `em` follows, as it does in
  // IconButton and a field's icon slot.
  icon: {
    alignItems: 'center',
    display: 'inline-flex',
    flexShrink: 0,
    justifyContent: 'center',
  },
  outlined: {
    backgroundColor: 'transparent',
    borderColor: colors.outline,
    borderStyle: 'solid',
    borderWidth: '1px',
    color: colors.ink,
  },
  // A pending button takes no press, and says so with the cursor that means
  // work is under way rather than the pointer. Before the disabled style in
  // every list, so a button both disabled and pending reads as disabled.
  pending: {
    cursor: 'progress',
  },
  // The reason after an unavailable button's label, and the mark before it,
  // in one run of text with the label — see the header. Inline, so a long
  // reason wraps with the label rather than beside it.
  reasoned: {
    display: 'inline',
  },
  // The label of a button that can be selected, as two copies in one grid
  // cell: the one read and seen, and beside it a hidden copy in bold, which
  // holds the cell at the bold width. So the label's weight changes as the
  // button is selected and its width does not, and a ButtonGroup's buttons
  // keep their places. `visibility: hidden` takes the copy out of the
  // accessibility tree as well as out of sight, so the name is read once;
  // it is not `aria-hidden` as well, which would make it look like the
  // ripple's surface to anything finding that by the attribute.
  reserved: {
    display: 'inline-grid',
  },
  reservedBold: {
    fontWeight: typography.weightBold,
    visibility: 'hidden',
  },
  reservedCell: {
    gridArea: '1 / 1',
  },
  // A selected outlined toggle: its edge turns ink around a `container` fill,
  // so it stays the edged button — see the header.
  selectedEdged: {
    backgroundColor: {
      default: colors.container,
      [FORCED_COLORS]: 'Highlight',
    },
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    boxShadow: 'none',
    color: { default: colors.ink, [FORCED_COLORS]: 'HighlightText' },
  },
  // A selected toggle that fills `ink`: the filled, outlined and elevated
  // ones. An outlined one's edge takes the ink too, keeping its width.
  selectedInk: {
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    boxShadow: 'none',
    color: { default: colors.onInk, [FORCED_COLORS]: 'HighlightText' },
  },
  // Every selected button's label turns bold, Kanso's second cue for a
  // selection — see the header.
  selectedLabel: {
    fontWeight: typography.weightBold,
  },
  // A selected tonal toggle, lifted inside an ink edge — see the header.
  selectedLifted: {
    backgroundColor: {
      default: colors.kansoSurface,
      [FORCED_COLORS]: 'Highlight',
    },
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    boxShadow: shadows.kanso1,
    color: { default: colors.ink, [FORCED_COLORS]: 'HighlightText' },
  },
  // A selected text button in a selecting group, which has no container for
  // a corner or a fill to show on: an underline in the label's colour, as a
  // selected tab is marked. Text decoration survives forced colours.
  selectedText: {
    textDecoration: 'underline',
    textDecorationThickness: '2px',
    textUnderlineOffset: '4px',
  },
  text: {
    backgroundColor: 'transparent',
    // No rule under forced colours either, which replaces `base`'s whole.
    borderWidth: 0,
    color: colors.accent,
  },
  tonal: {
    backgroundColor: colors.container,
    color: colors.ink,
  },
  // The tonal toggle's edge, transparent at rest, so selecting it changes
  // the edge's colour and not the button's size.
  tonalToggle: {
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'ButtonText' },
    borderStyle: 'solid',
    borderWidth: '1px',
  },
  // An unavailable button, of any variant — see the header. After the
  // variant and the layers, so it replaces the fill, the edge and the image
  // they draw.
  unavailable: {
    backgroundColor: 'transparent',
    backgroundImage: 'none',
    borderColor: { default: colors.outline, [FORCED_COLORS]: 'GrayText' },
    borderStyle: 'dashed',
    borderWidth: EDGE_WIDTH,
    boxShadow: 'none',
    color: { default: colors.inkMuted, [FORCED_COLORS]: 'GrayText' },
    cursor: 'not-allowed',
  },
})

// The layers are Kanso's, shared with the rest of the family — see
// src/styles/state-layer.ts.

// The three sizes, Kanso's controls at the steps Material Design's expressive
// scale shares with them: `xs` 32px, `md` 40px and `lg` 56px, from the
// `size-control-kanso-*` tokens. `md` is the web's default, as Kanso's own is.
// `xl` and `xxl` are deprecated and draw `lg`, Kanso's largest — see
// src/button/size.ts.
//
// **The metrics are Kanso's own**, from its `k-btn--sm`, `--md` and `--xl`
// classes: padded `space-kanso-lg`, `-xl` and `-3xl`, 16, 20 and 32px a side,
// and the small button's label set at 14px. The label is `t-label-strong`,
// 15px at weight 600, at `md`, the same at 14px at `xs`, and `t-body-strong`,
// 16px, at `lg`, where Kanso's largest button sets its label at 16px. The
// owner's decision to keep Material Design's expressive form covers its shape
// and its motion — the morphs below and their curves — and not its metrics,
// so nothing here departs from Kanso's page. The icon is Kanso's 20px, and
// 24px at `lg`, with 8px before the label, 4px at `xs`.
//
// The height is a floor rather than a fixed size, so a label too long for
// its row wraps and grows the button instead of running out of it; the
// block padding keeps a wrapped label off the pill's edge, a step short of a
// single line's own inset, so a label on one line still draws exactly the
// size's height.
//
// The two sizes under Kanso's 48px touch target carry a transparent box out
// to it, above and below, which takes the press because a pseudo-element is
// part of the element it belongs to, and moves nothing because it is out of
// flow. Across, `md`'s padding already clears the target, so its box stops
// at the sides; `xs`'s reaches past them too for a button narrower than the
// target, by half of what it lacks. The reach is read off the percentage
// rather than the size token: an absolutely positioned box is placed against
// the padding box, inside any border, so a reach worked out from the token
// lost the outlined button's rule twice over.
const sizes = stylex.create({
  lg: {
    fontFamily: typography.tBodyStrongFont,
    fontSize: typography.tBodyStrongSize,
    fontWeight: typography.tBodyStrongWeight,
    letterSpacing: typography.tBodyStrongTracking,
    lineHeight: typography.tBodyStrongLineHeight,
    minBlockSize: sizing.kansoControlXl,
    paddingBlock: spacing.kansoMd,
    paddingInline: spacing.kanso3xl,
  },
  md: {
    '::before': {
      content: '""',
      insetBlock: `min(0px, calc((100% - ${TARGET_SIZE}) / 2))`,
      insetInline: 0,
      position: 'absolute',
    },
    minBlockSize: sizing.kansoControlMd,
    paddingBlock: spacing.kansoSm,
    paddingInline: spacing.kansoXl,
  },
  xs: {
    '::before': {
      content: '""',
      insetBlock: `min(0px, calc((100% - ${TARGET_SIZE}) / 2))`,
      insetInline: `min(0px, calc((100% - ${TARGET_SIZE}) / 2))`,
      position: 'absolute',
    },
    // Kanso's small button sets its label at 14px, in the strong label's
    // face and weight, which is the size `t-body-small` carries.
    fontSize: typography.tBodySmallSize,
    gap: spacing.kansoXs,
    minBlockSize: sizing.kansoControlSm,
    paddingBlock: spacing.kansoXs,
    paddingInline: spacing.kansoLg,
  },
})

// An edged button — outlined, a tonal toggle, or any unavailable one — draws
// its 1px edge inside the width the other variants take: the padding gives
// up what the border takes, so an outlined and a filled button with one
// label are one width, and a group mixing them lines up. The height needs
// nothing, since it is a floor the border already counts towards.
const EDGE = EDGE_WIDTH

const edgedSizes = stylex.create({
  lg: { paddingInline: `calc(${spacing.kanso3xl} - ${EDGE})` },
  md: { paddingInline: `calc(${spacing.kansoXl} - ${EDGE})` },
  xs: { paddingInline: `calc(${spacing.kansoLg} - ${EDGE})` },
})

// A button that can give up its label: the padding the icon alone has, which
// makes it as wide as it is tall, and no gap. The rest of the size's padding
// and the gap are in what goes with the label — see `labelStyles` in
// src/button/styles.ts — so the button is as wide as any other while its label
// shows. Without it, it is narrower than the touch target, so the press area
// reaches past the sides as well.
const COLLAPSED_PADDINGS = {
  lg: `(${sizing.kansoControlXl} - ${sizing.kansoIconLg}) / 2`,
  md: `(${sizing.kansoControlMd} - ${sizing.kansoIconMd}) / 2`,
  xs: `(${sizing.kansoControlSm} - ${sizing.kansoIconMd}) / 2`,
} as const

const collapsingSizes = stylex.create({
  lg: { gap: 0, paddingInline: `calc(${COLLAPSED_PADDINGS.lg})` },
  md: {
    '::before': {
      insetInline: `min(0px, calc((100% - ${TARGET_SIZE}) / 2))`,
    },
    gap: 0,
    paddingInline: `calc(${COLLAPSED_PADDINGS.md})`,
  },
  xs: { gap: 0, paddingInline: `calc(${COLLAPSED_PADDINGS.xs})` },
})

const collapsingEdgedSizes = stylex.create({
  lg: { paddingInline: `calc(${COLLAPSED_PADDINGS.lg} - ${EDGE})` },
  md: { paddingInline: `calc(${COLLAPSED_PADDINGS.md} - ${EDGE})` },
  xs: { paddingInline: `calc(${COLLAPSED_PADDINGS.xs} - ${EDGE})` },
})

// The icon each size draws. The gap before it is the size's own.
const iconSizes = stylex.create({
  lg: { fontSize: sizing.kansoIconLg },
  md: { fontSize: sizing.kansoIconMd },
  xs: { fontSize: sizing.kansoIconMd },
})

// Each size's inline padding again, for the one place it is read at runtime:
// a standard ButtonGroup widening a pressed button by adding to it. The size
// styles above write the same values, and an edged button's border comes off
// them here as it does in `edgedSizes`.
const PADDINGS = {
  lg: spacing.kanso3xl,
  md: spacing.kansoXl,
  xs: spacing.kansoLg,
}

// The padding a standard group sets while it widens or narrows the button.
const shifted = stylex.create({
  padding: (value: string) => ({ paddingInline: value }),
})

// The round corner each size rests at, and a square toggle once selected:
// half the container's height rather than the pill's 999px, since the
// browser draws a corner no larger than half the box and eases the value as
// written — from 999px a press spent all but its last frames above what the
// button can show, so the corner held round and then jumped. `min()` leaves
// the pill token in charge below that, so a scheme that sets it small still
// draws round buttons at its corner. A label that wraps makes a button
// taller than that, and its ends a little less than round.
const roundShapes = stylex.create({
  lg: {
    borderRadius: `min(${radii.kansoPill}, calc(${sizing.kansoControlXl} / 2))`,
  },
  md: {
    borderRadius: `min(${radii.kansoPill}, calc(${sizing.kansoControlMd} / 2))`,
  },
  xs: {
    borderRadius: `min(${radii.kansoPill}, calc(${sizing.kansoControlSm} / 2))`,
  },
})

// The square corner each size rests at, and a round toggle once selected:
// Kanso's `radius-kanso-md`, 12px, and `radius-kanso-lg`, 16px, at `lg`.
const squareShapes = stylex.create({
  lg: { borderRadius: radii.kansoLg },
  md: { borderRadius: radii.kansoMd },
  xs: { borderRadius: radii.kansoMd },
})

// The corner each size presses to, whatever its shape: `radius-kanso-sm`,
// 8px, and `radius-kanso-md` at `lg`. Applied after the resting and selected
// shapes, so a press is felt whichever the button rests at.
const pressedShapes = stylex.create({
  lg: { borderRadius: radii.kansoMd },
  md: { borderRadius: radii.kansoSm },
  xs: { borderRadius: radii.kansoSm },
})

// Which container a toggle draws, selected and not. Two of the four rest as
// the plain button does: an unselected outlined or elevated toggle is the
// outlined or elevated button.
const toggleContainers = {
  elevated: { selected: styles.selectedInk, unselected: styles.elevated },
  filled: { selected: styles.selectedInk, unselected: styles.filledToggle },
  outlined: { selected: styles.selectedEdged, unselected: styles.outlined },
  tonal: { selected: styles.selectedLifted, unselected: styles.tonal },
} as const

type ButtonProps = ButtonAvailability &
  ButtonDOMProps &
  (
    | ButtonLinkForm
    | ButtonPressForm
    | (ButtonToggleForm & {
        /**
         * A toggle takes `filled`, `tonal`, `outlined` or the deprecated
         * `elevated`, the variants Kanso gives a selected state.
         */
        variant?: Exclude<ButtonVariant, 'accent' | 'critical' | 'text'>
      })
  ) & {
    children?: ReactNode
    /** A function may compute the class from the button's render state. */
    className?: ClassNameOrFunction<ButtonState>
    /**
     * Has the button give up its label for its `icon` alone while the
     * `AppBar` whose slot it sits in is collapsed, and take it back as the bar
     * opens, for a bar whose title needs the room. It stays one button with
     * one name, and shows that name in a tooltip while the label is gone.
     *
     * It is for one labelled action in a phone bar's `md` or `lg`. The button
     * is its icon at the top of the page as well where the row has no room
     * for the label on one line. Anywhere else, without an `icon`, in a
     * selecting `ButtonGroup` and beside `unavailableReason`, it changes
     * nothing.
     * @default false
     */
    collapsesLabel?: boolean
    /**
     * Disables the press ripple. A press then draws its layer flat instead,
     * at Kanso's pressed opacity, 12%, which is the opacity the ripple
     * reaches too, so the button reads the same either way.
     * The hover and focus layers are unaffected.
     * @default false
     */
    disableRipple?: boolean
    /**
     * An icon before the label: Kanso's 20px at `xs` and `md`, 24px at `lg`.
     * Draw it `1em` square in `currentColor`, as every icon here is, and it
     * follows.
     * Hidden with the label while the button is pending.
     */
    icon?: ReactNode
    /**
     * The name of the ring shown while the button is pending, for a screen
     * reader. The label it replaces is hidden while it shows. Left out, it is
     * the word for it in the I18nProvider's locale — "Loading" in English.
     */
    pendingLabel?: string
    /**
     * The corner the button rests at: `round` is the pill, `square` a
     * rounded rectangle, 12px up to `md` and 16px at `lg`. Either tightens
     * while pressed, and a toggle trades one for the other once selected.
     * @default 'round'
     */
    shape?: ButtonShape
    /**
     * Control height: `xs` 32px, `md` 40px, `lg` 56px, each with its own
     * inline padding and type. `md` is the web's default. `xl` and `xxl`
     * are deprecated and render at `lg`, Kanso's largest, with a warning in
     * development; use `lg`.
     * @default 'md'
     */
    size?: ButtonSize
    /** A function may compute the style from the button's render state. */
    style?: StyleOrFunction<ButtonState>
    /**
     * How much weight the button pulls. `filled` is the ink button, the
     * strong action; `accent` the one highlighted action a screen exists
     * for, in the product's colour; `tonal` sits on a container; `outlined`
     * inside an edge; `text` is a label alone; `critical` is for destructive
     * actions only. `elevated` is deprecated, since Kanso draws no raised
     * button: it draws a raised surface, and `tonal` or `outlined` replace
     * it.
     * @default 'filled'
     */
    variant?: ButtonVariant
  }

type ButtonShape = 'round' | 'square'

// Spelled out rather than named from src/button, so the public type reads
// as its steps; `xl` and `xxl` are deprecated — see `size`.
type ButtonSize = 'lg' | 'md' | 'xl' | 'xs' | 'xxl'

type ButtonVariant =
  | 'accent'
  | 'critical'
  | 'elevated'
  | 'filled'
  | 'outlined'
  | 'text'
  | 'tonal'

// The four variants Kanso gives a selected state; see the header.
type ToggleVariant = Exclude<ButtonVariant, 'accent' | 'critical' | 'text'>

/**
 * Kanso's button, at six emphasis levels and three control heights, round
 * or square. Given `href` it is a link with the same appearance. Every
 * `aria-*` prop is forwarded to the element; React Aria alone would keep only
 * the labelling ones.
 *
 * Given `isSelected`, `defaultSelected` or `onChange` it is a toggle, which
 * reports its state through `aria-pressed` and, once selected, changes its
 * container and its corner. The three forms are exclusive, so a toggle given
 * `href` does not compile, and nor does an `accent`, `critical` or `text`
 * toggle, which Kanso gives no selected state — such a button in a selecting
 * `ButtonGroup` toggles for the group's sake. A toggle may be pending,
 * for a state saved somewhere slow: the ring replaces its label and a press
 * changes nothing until it clears.
 *
 * ```tsx
 * <Button defaultSelected variant="tonal">
 *   Label
 * </Button>
 * ```
 *
 * Given `unavailableReason` it is unavailable rather than disabled: it stays
 * reachable and is read with the reason as its description, takes no press,
 * and draws the reason after its label inside a dashed edge.
 *
 * ```tsx
 * <Button icon={<CloudOffIcon />} unavailableReason="Needs a connection">
 *   Search
 * </Button>
 * ```
 */
function Button({
  children,
  collapsesLabel = false,
  defaultSelected,
  href,
  icon,
  isPending,
  isSelected,
  onChange,
  pendingLabel,
  rel,
  shape = 'round',
  size: ownSize,
  target,
  unavailableReason,
  variant = 'filled',
  ...props
}: ButtonProps & RefAttributes<HTMLAnchorElement | HTMLButtonElement>) {
  const messages = useMessages()
  const reasonId = useId()
  const isUnavailable = unavailableReason !== undefined
  // A ButtonGroup or a SplitButton around the button hands it a size, its
  // shape at the group's inner edges and the press interaction; see
  // src/button/context.ts. A size named here still wins.
  const group = useContext(ButtonGroupItemContext)
  // A component drawn on Button, such as SpotlightCard's actions, lays its
  // own styles over the button's; see src/button/context.ts.
  const own = useContext(ButtonStylesContext)
  // The app bar around it, for a button that gives up its label there.
  const bar = useContext(ButtonLabelsContext)
  const labels = collapsesLabel ? bar : null
  const size = drawnSize(ownSize ?? group?.size ?? 'md', 'Button')
  // A group that selects is React Aria's ToggleButtonGroup, whose buttons
  // have to be toggles to take part in its selection.
  const inSelectingGroup = useContext(ToggleGroupStateContext) !== null
  const grouped = groupPressHandlers(
    group,
    props.onPressStart,
    props.onPressEnd,
  )
  const onPressEnd = grouped.onPressEnd ?? props.onPressEnd
  const onPressStart = grouped.onPressStart ?? props.onPressStart
  const selection = useSelection({ defaultSelected, isSelected, onChange })
  // Whether the ripple draws the press, so the flat pressed layer stays off
  // — see src/button/hooks.ts.
  const { press, ripples } = useButtonRipples(
    props.disableRipple,
    onPressStart,
    onPressEnd,
  )

  // The three props that make this a toggle on its own, read as IconButton
  // reads them, and on the same component as the plain button so a toggle
  // whose `isSelected` is still loading stays one element when it arrives.
  // The types keep them off a `text` button; the check here keeps a call
  // site that slipped past them a plain button, as it always was.
  const toggleVariant = isToggleVariant(variant) ? variant : null
  // An unavailable button is never a toggle — the types refuse the two
  // together, and one that slips past them is the unavailable button.
  const isToggle =
    !isUnavailable &&
    toggleVariant !== null &&
    (defaultSelected !== undefined ||
      isSelected !== undefined ||
      onChange !== undefined)

  // A button that can be selected holds its label at the bold width either
  // way, so the bold that marks a selection moves nothing beside it — see
  // `reserved`. A plain button keeps the width of its own label.
  const label =
    (isToggle || inSelectingGroup) && children != null ? (
      <span {...stylex.props(styles.reserved)}>
        <span {...stylex.props(styles.reservedCell)}>{children}</span>
        <span {...stylex.props(styles.reservedCell, styles.reservedBold)}>
          {children}
        </span>
      </span>
    ) : (
      children
    )

  // An unavailable button's reason follows its label in one run of text,
  // hidden from the name and describing the button instead — see the
  // header. A reason hidden this way is still read as the description, since
  // `aria-describedby` reads what it points at whether or not it is hidden.
  const reasoned = isUnavailable ? (
    <span {...stylex.props(styles.reasoned)}>
      {label}
      <span aria-hidden="true">{messages.reasonSeparator}</span>
      <span aria-hidden="true" id={reasonId}>
        {unavailableReason}
      </span>
    </span>
  ) : (
    label
  )
  const describedBy = isUnavailable
    ? joinIds(props['aria-describedby'], reasonId)
    : props['aria-describedby']

  const collapses =
    labels !== null &&
    group === null &&
    !inSelectingGroup &&
    !isUnavailable &&
    hasContent(icon) &&
    hasContent(children)

  // The icon goes in with the label, inside what ButtonBase hides while the
  // button is pending, so the ring takes the place of both.
  const content = collapses ? (
    <CollapsingLabel
      icon={icon}
      iconSize={iconSizes[size]}
      labels={labels}
      size={size}
    >
      {reasoned}
    </CollapsingLabel>
  ) : (
    <>
      {icon === undefined ? null : (
        <span {...stylex.props(styles.icon, iconSizes[size])}>{icon}</span>
      )}
      {reasoned}
    </>
  )

  // A selecting ButtonGroup around it makes it React Aria's ToggleButton, to
  // take part in the group's selection — a text button too, which draws its
  // selection by nothing but the group's shape. Whether a button sits in one
  // does not change from one render to the next.
  if (inSelectingGroup) {
    return (
      <ToggleButtonBase
        {...props}
        {...press}
        aria-describedby={describedBy}
        classes={
          isToggleVariant(variant)
            ? toggleClasses(shape, size, variant, group, ripples, false)
            : buttonClasses(shape, size, variant, group, ripples, own, false)
        }
        // A selecting group's toggle takes no unavailable state — see the
        // header.
        isDisabled={isUnavailable || props.isDisabled}
        isPending={isPending}
      >
        {content}
      </ToggleButtonBase>
    )
  }

  const button = (
    <ButtonBase
      {...props}
      {...press}
      aria-describedby={describedBy}
      classes={
        isToggle
          ? toggleClasses(shape, size, toggleVariant, group, ripples, collapses)
          : buttonClasses(shape, size, variant, group, ripples, own, collapses)
      }
      // Marks a destructive action, so a Dialog or a Sheet opening never
      // places focus on it — see src/overlay/initial-focus.ts.
      data-critical={variant === 'critical' ? '' : undefined}
      href={href}
      isPending={isPending}
      isSelected={isToggle ? selection.selected : undefined}
      isUnavailable={isUnavailable}
      onPress={
        isToggle ? pressThen(props.onPress, selection.toggle) : props.onPress
      }
      pendingLabel={pendingLabel}
      rel={rel}
      target={target}
    >
      {content}
    </ButtonBase>
  )

  // In the tooltip whether or not the label is gone, which is what keeps the
  // button the same element, with its focus, as it goes and comes back.
  return labels === null
    ? button
    : labels.name(
        button,
        collapses && labels.isCollapsed
          ? (props['aria-label'] ?? children)
          : undefined,
      )
}

// The button's own classes, from React Aria's render state — see the header
// for why that and not the pseudo-classes, and for why a press draws its own
// layer only where the ripple does not. Built by a call rather than written
// inline at the prop, which is what react-perf's no-new-function-as-prop is
// after; the React Compiler memoises the result on its inputs.
function buttonClasses(
  shape: ButtonShape,
  size: DrawnSize,
  variant: ButtonVariant,
  group: ButtonGroupItem | null,
  ripples: boolean,
  own: ButtonStyles | null,
  collapses: boolean,
) {
  return (state: ButtonClassesState) =>
    stylex.props(
      styles.base,
      focus.kansoRing,
      styles[variant],
      sizes[size],
      shape === 'square' ? squareShapes[size] : roundShapes[size],
      variant === 'outlined' && edgedSizes[size],
      collapses && collapsingSizes[size],
      collapses && variant === 'outlined' && collapsingEdgedSizes[size],
      // Selected only in a selecting group, which these variants join for
      // the group's sake — see the header.
      state.isSelected === true && styles.selectedLabel,
      state.isSelected === true && variant === 'text' && styles.selectedText,
      state.isHovered && !state.isPressed && stateLayers.hovered,
      state.isFocusVisible && stateLayers.focused,
      state.isPressed && !ripples && stateLayers.pressed,
      state.isPressed && pressedShapes[size],
      state.isUnavailable === true && edgedSizes[size],
      groupStyles(group, size, variant === 'outlined', state),
      own?.(state),
      state.isUnavailable === true && styles.unavailable,
      state.isPending === true && styles.pending,
      state.isDisabled && styles.disabled,
      state.isDisabled && kansoDisabled.backgroundContainerClear,
      state.isDisabled && kansoDisabled.colorContentGray,
    )
}

// What a group lays over the button: its own styles for the button's state,
// and the standard group's widening or narrowing as extra inline padding,
// half of the shift on either side.
function groupStyles(
  group: ButtonGroupItem | null,
  size: DrawnSize,
  edged: boolean,
  state: ButtonState,
) {
  if (group === null) {
    return null
  }
  const border = edged ? EDGE : '0px'
  return [
    group.styles?.(state),
    group.shift !== 0 &&
      shifted.padding(
        `calc(${PADDINGS[size]} - ${border} + ${group.shift / 2}px)`,
      ),
  ]
}

// Whether a variant is one Kanso gives a selected state; see the header.
function isToggleVariant(variant: ButtonVariant): variant is ToggleVariant {
  return Object.hasOwn(toggleContainers, variant)
}

// A toggle's classes: the plain button's, with the container swapped for the
// toggle's, and the selected shape between the resting and the pressed one.
// The variant's own style still goes first, for the edge it carries. Built
// by a call for the reason `buttonClasses` is.
function toggleClasses(
  shape: ButtonShape,
  size: DrawnSize,
  variant: ToggleVariant,
  group: ButtonGroupItem | null,
  ripples: boolean,
  collapses: boolean,
) {
  const edged = variant === 'outlined' || variant === 'tonal'
  return (state: ButtonClassesState) => {
    const isSelected = state.isSelected === true
    return stylex.props(
      styles.base,
      focus.kansoRing,
      styles[variant],
      variant === 'tonal' && styles.tonalToggle,
      toggleContainers[variant][isSelected ? 'selected' : 'unselected'],
      sizes[size],
      shape === 'square' ? squareShapes[size] : roundShapes[size],
      isSelected &&
        (shape === 'square' ? roundShapes[size] : squareShapes[size]),
      edged && edgedSizes[size],
      collapses && collapsingSizes[size],
      collapses && edged && collapsingEdgedSizes[size],
      isSelected && styles.selectedLabel,
      state.isHovered && !state.isPressed && stateLayers.hovered,
      state.isFocusVisible && stateLayers.focused,
      state.isPressed && !ripples && stateLayers.pressed,
      state.isPressed && pressedShapes[size],
      groupStyles(group, size, edged, state),
      state.isPending === true && styles.pending,
      state.isDisabled && styles.disabled,
      state.isDisabled && kansoDisabled.backgroundContainerClear,
      state.isDisabled && kansoDisabled.colorContentGray,
    )
  }
}

export type {
  ButtonDOMProps,
  ButtonProps,
  ButtonShape,
  ButtonSize,
  ButtonState,
  ButtonVariant,
}

export default Button
