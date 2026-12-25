'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  ClassNameOrFunction,
  DOMRenderFunction,
  StyleOrFunction,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useContext, useId } from 'react'
import { ToggleGroupStateContext } from 'react-aria-components'

import type {
  ButtonAvailability,
  ButtonClassesState,
  ButtonDOMProps,
  ButtonForm,
  ButtonState,
} from '../../button'
import type { ButtonGroupItem, ButtonStyles } from '../../button/context'
import type { DrawnSize } from '../../button/size'

import { ButtonBase, ToggleButtonBase } from '../../button'
import {
  ButtonGroupItemContext,
  ButtonStylesContext,
} from '../../button/context'
import { groupPressHandlers } from '../../button/group'
import { useButtonRipples, useSelection } from '../../button/hooks'
import { drawnSize } from '../../button/size'
import { pressThen } from '../../button/toggle'
import { useMessages } from '../../i18n'
import { joinIds } from '../../render/aria'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { stateLayers } from '../../styles/state-layer'
import {
  colors,
  motion,
  radii,
  shadows,
  sizing,
} from '../../tokens/design.tokens.stylex'
import { ReasonTooltip } from '../../tooltip'

// Kanso's icon button, from its IconButton page and the `k-iconbtn`
// classes: a circle holding an icon, under the variant names this library
// already gave them.
//
// - `standard` is Kanso's plain icon button: an `ink` icon over nothing, for
//   app bars, rows and toolbars. What it sits in can name another colour
//   through `--icon-button-standard-color`, as an AppBar's leading slot does.
//   A custom property rather than a React context because it follows the
//   page rather than the component tree: a sheet or a menu opened from that
//   slot is portalled out of it, and its buttons keep their own colour.
// - `tonal` is the `ink` icon on `container`.
// - `filled` is Kanso's ink icon button: `on-ink` on `ink`.
// - `outlined` is the `ink` icon inside a 1px `outline` ring, the role Kanso
//   gives every control boundary: 3.3:1 on paper in light and 5.6:1 in dark.
//
// **The sizes and the shapes are Material Design's expressive icon
// button's**, drawn in Kanso's colours, as Button's are: `xs` 32px, `md`
// 40px and `lg` 56px, the same heights `Button` uses, so the two line up
// beside each other in a row. The icon is Kanso's 20px at `xs` and its 24px
// standing-alone size above. Kanso's own page gives 48px and 32px; the scale
// stops at its largest control, 56px, so `xl` and `xxl` are deprecated and
// draw `lg` — see src/button/size.ts. The two sizes under Kanso's 48px touch
// target each carry a transparent `::before` out to it, which takes the
// press because a pseudo-element is part of the element it belongs to, and
// moves nothing because it is out of flow.
//
// **The layers are the icon's colour over the container** at Kanso's 8%,
// 10% and 12% for hover, keyboard focus and a press, drawn as an image over
// the background so one style serves every container. The ripple draws a
// pointer's press at the same 12%, so the flat pressed layer is drawn only
// where it does not, with `disableRipple` or a key held down, as Button's
// is, and the hover layer gives way to a press; drawn under the ripple too,
// either one stacked with it. Taken from React
// Aria's render state rather than the pseudo-classes, for Button's reasons —
// see its header. Focus is Kanso's ring, 2px in the `focus-ring` role, 2px
// outside — see src/styles/focus.ts.
//
// **The corner morphs.** It softens from the circle to a rounded square
// while pressed — 8px at the two small sizes, 12px at `lg` — which is
// Material Design's expressive shape morph, kept where Kanso's own page has
// the button stay a circle. It softens for a press alone: a trigger whose
// menu, popover or dialog is open rests round, though React Aria reports it
// pressed throughout — see src/button. The corner and a group's change of
// width move on the emphasized curve and the colours on the standard one,
// all of them at once for a reader who asks for reduced motion.
//
// **A toggle is the same button reporting a state.** Given `isSelected`,
// `defaultSelected` or `onChange` it is React Aria's `ToggleButton` instead
// of its `Button`, which announces the state through `aria-pressed`. Kanso
// draws a toggle that is on with an `ink` fill and an `on-ink` icon, and asks
// for the icon to fill as well, so the state is not told by colour alone.
// The icon is the call site's, so the library cannot fill it; it sets the
// `FILL` axis of a variable icon font, which fills a Material Symbols glyph
// drawn as text, and rests at the size's pressed corner rather than the
// circle, Material Design's round-to-square toggle, which every icon shows.
// So a selected toggle differs from an unselected one in its container, or
// for a standard one its icon, and its shape.
//
// - `filled` fills `ink` once on, Kanso's toggle. It rests on `container`,
//   since at rest in `ink` it would already look on.
// - `standard` keeps no container once on, Material Design's standard
//   toggle: its icon rests in `ink-muted` while off and turns `ink` once on,
//   and the button takes the tighter corner, which shows in its hover and
//   press layers. So a selection shows at rest, without a hover or a press,
//   in the icon's colour as well as the corner, and does with an SVG icon,
//   which ignores `FILL`. Filling it `ink` as well made it the same square
//   as a filled toggle that is on. Where a bar names the standard colour
//   through `--icon-button-standard-color`, both states take it, so its
//   contrast holds on the bar's own container and the corner and the glyph
//   tell them apart there.
// - `outlined` stays the edged button once on, as Button's outlined toggle
//   does: its ring turns `ink` around a `container` fill, so an outlined and
//   a filled toggle side by side still read as the two variants they are.
// - `tonal` lifts to `kanso-surface` once on, inside a 1px `ink` edge at
//   `shadow-kanso-1`, the selected segment's state, as Button's tonal toggle
//   does; the edge is drawn transparent at rest so the toggle keeps its size.
//
// A toggle is never a link. React Aria's `ToggleButton` takes no `href`, and
// a link goes somewhere rather than reporting which of two states it is in.
// **Give a toggle a filled glyph for its selected state.** It is the second
// cue beside the corner, and the one that does not rest on colour: a
// Material Symbols glyph fills through the `FILL` axis set here, and an SVG
// icon fills only if the call site passes a filled one while `isSelected`.
// A standard toggle needs it rather than merely benefiting from it: it has
// no container and so no corner, and its icon's `ink` against `ink-muted` is
// 2.60:1 in light and 1.77:1 in dark, so the glyph is the cue that carries
// the state.
//
// A toggle may be pending, though, for a state saved somewhere slow — a
// favourite, a mute. On its own it is the plain button given `aria-pressed`,
// so it goes pending as that button does: the ring takes the icon's place,
// the element is `aria-busy` and `aria-disabled`, and a press changes nothing
// until `isPending` clears. Inside a selecting ButtonGroup it is React Aria's
// `ToggleButton`, which has no pending state, so there `isPending` only keeps
// the ripple off.
//
// **Disabled is Kanso's**: an `ink` icon at 38% over nothing, and an
// outlined button's ring at 12%. Kanso would rather the button were left out
// than disabled. A disabled toggle that is on keeps a container, `ink` at
// 12%, so its tighter corner still shows which state it is in. Disabled is a
// style of its own applied last from the render state rather than a
// `:disabled` branch, for the reason Button's header gives: given `href`
// this renders as a link, which React Aria turns into a <span> while
// disabled.
//
// **Unavailable is a button that says why, in its tooltip.** Given
// `unavailableReason` the button is reached and read but takes no press —
// see src/button — and is drawn as Button's unavailable state is: over no
// fill inside a 1px dashed `outline` ring, its icon in `ink-muted`, with the
// not-allowed cursor, and in `GrayText` with the dashes kept under forced
// colours. An icon has no room for words, so the reason is shown in a
// tooltip of the button's own, after its name and the locale's mark —
// "Search · Needs a connection" — while a pointer rests on it or it holds
// focus. The button is described by the reason whether or not the tooltip
// is open, through a hidden copy inside it, since a tooltip is rendered only
// while it is open. That tooltip is `src/tooltip`'s rather than Tooltip, which
// would bring React Aria's overlay positioning to every icon button. Its own
// is the one that shows, so a `Tooltip` around an unavailable icon button is
// not needed. In a selecting ButtonGroup, whose buttons are React Aria's
// toggles, a button with a reason is disabled instead.
//
// The circle is half the button's edge as a length, not the pill token's
// 999px, so the corner eases into its tight shape rather than holding round
// and jumping; nor is it 50%, which a standard ButtonGroup would stretch into
// an ellipse as it narrows the buttons beside a pressed one.
//
// **Under forced colours a container is drawn as a rule, and a toggle that
// is on as the mode's own chosen pair.** That mode paints author backgrounds
// in a system colour and forces the icon's, which left a filled or tonal
// icon button as an icon with nothing round it and a toggle that is on the
// same as one that is off. `base` draws a 1px `ButtonText` border there, as
// Button's does. Outlined keeps its own rule, and standard stays without
// one. A toggle that is on, of any style, is filled `Highlight` with its icon
// in `HighlightText`. A disabled button's icon and edge are `GrayText`.
//
// What every button does past its own styles — the ripple, the link and
// toggle forms, the pending ring, a parent's disabled state — is
// `src/button`'s, shared with Button.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

/**
 * Kanso's touch target, which the two smaller sizes are drawn under. A
 * literal rather than `sizing.kansoControlLg`, which holds the same number:
 * that is a step of the control scale, and a consumer resizing their
 * controls should not shrink a target stated as a floor.
 */
const TARGET_SIZE = '48px'

// The colour a standard button's icon rests in — see the header.
const STANDARD_COLOR = `var(--icon-button-standard-color, ${colors.ink})`

// The colour a standard toggle's icon rests in while it is off — see the
// header.
const STANDARD_OFF_COLOR = `var(--icon-button-standard-color, ${colors.inkMuted})`

const styles = stylex.create({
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
    flexShrink: 0,
    justifyContent: 'center',
    padding: 0,
    position: 'relative',
    // `href` makes a button an <a>, and an <a> arrives underlined.
    textDecoration: 'none',
    // The colours fade on the standard curve, and the corner and a group's
    // change of width move on the emphasized one — see the header.
    transitionDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: `${motion.durationShort2}, ${motion.durationShort2}, ${motion.durationShort2}, ${motion.durationShort2}, ${motion.durationShort2}, ${motion.durationShort2}`,
    },
    transitionProperty:
      'background-color, border-color, border-radius, box-shadow, color, inline-size',
    transitionTimingFunction: `${motion.easingStandard}, ${motion.easingStandard}, ${motion.easingEmphasized}, ${motion.easingStandard}, ${motion.easingStandard}, ${motion.easingEmphasized}`,
  },
  // Kanso's disabled icon button — see the header. Its edge and content
  // colours are `kansoDisabled`'s, applied after it.
  disabled: {
    backgroundColor: 'transparent',
    backgroundImage: 'none',
    boxShadow: 'none',
    cursor: 'not-allowed',
  },
  // A disabled toggle that is on keeps a container — see the header.
  // Its container is `kansoDisabled.backgroundContainer`, applied after it.
  disabledSelected: {
    // The edge drawn clear at every variant, so a disabled outlined toggle
    // keeps its width, and drawn in GrayText under forced colours, where
    // the container it shows on is painted over.
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'GrayText' },
    borderStyle: { default: 'solid', [FORCED_COLORS]: 'solid' },
    borderWidth: { default: '1px', [FORCED_COLORS]: '1px' },
  },
  filled: {
    backgroundColor: colors.ink,
    color: colors.onInk,
  },
  // The filled toggle at rest: `container`, since in `ink` it would already
  // look on.
  filledToggle: {
    backgroundColor: colors.container,
    color: colors.ink,
  },
  outlined: {
    backgroundColor: 'transparent',
    borderColor: colors.outline,
    borderStyle: 'solid',
    borderWidth: '1px',
    color: colors.ink,
  },
  // The progress cursor while pending, as Button's; see there.
  pending: {
    cursor: 'progress',
  },
  // An outlined toggle that is on: its ring turns ink around a `container`
  // fill — see the header.
  selectedEdged: {
    backgroundColor: {
      default: colors.container,
      [FORCED_COLORS]: 'Highlight',
    },
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'ButtonText' },
    color: { default: colors.ink, [FORCED_COLORS]: 'HighlightText' },
    fontVariationSettings: "'FILL' 1",
  },
  // A toggle that is on, in `ink` — see the header. The `FILL` axis fills a
  // variable icon font's glyph; an SVG icon ignores it.
  selectedInk: {
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    // ButtonText under forced colours, the edge every bounded control
    // draws there, round the Highlight that says the toggle is on.
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'ButtonText' },
    color: { default: colors.onInk, [FORCED_COLORS]: 'HighlightText' },
    fontVariationSettings: "'FILL' 1",
  },
  // A tonal toggle that is on, lifted inside an ink edge — see the header.
  selectedLifted: {
    backgroundColor: {
      default: colors.kansoSurface,
      [FORCED_COLORS]: 'Highlight',
    },
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'ButtonText' },
    boxShadow: shadows.kanso1,
    color: { default: colors.ink, [FORCED_COLORS]: 'HighlightText' },
    fontVariationSettings: "'FILL' 1",
  },
  // A standard toggle that is on: an ink icon, filled, over no container —
  // see the header. In the standard button's colour, which is `ink` unless a
  // bar around it names its own, so it keeps its contrast there. Forced
  // colours still fill it `Highlight`, as every toggle that is on is filled
  // there.
  selectedStandard: {
    backgroundColor: { default: 'transparent', [FORCED_COLORS]: 'Highlight' },
    color: { default: STANDARD_COLOR, [FORCED_COLORS]: 'HighlightText' },
    fontVariationSettings: "'FILL' 1",
  },
  standard: {
    backgroundColor: 'transparent',
    // No rule under forced colours either, which replaces `base`'s whole.
    borderWidth: 0,
    color: STANDARD_COLOR,
  },
  // A standard toggle that is off: its icon in `ink-muted`, so one that is
  // on, in `ink`, differs from it at rest — see the header.
  standardToggle: {
    color: STANDARD_OFF_COLOR,
  },
  // A standard toggle that is on keeps a rule under forced colours, as every
  // other toggle does there.
  standardToggleSelected: {
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: 0, [FORCED_COLORS]: '1px' },
  },
  tonal: {
    backgroundColor: colors.container,
    color: colors.ink,
  },
  // The tonal toggle's edge, transparent at rest — see the header.
  tonalToggle: {
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'ButtonText' },
    borderStyle: { default: 'solid', [FORCED_COLORS]: 'solid' },
    borderWidth: { default: '1px', [FORCED_COLORS]: '1px' },
  },
  // An unavailable button, of any variant — see the header. After the
  // variant and the layers, so it replaces the fill, the ring and the image
  // they draw.
  unavailable: {
    backgroundColor: 'transparent',
    backgroundImage: 'none',
    borderColor: { default: colors.outline, [FORCED_COLORS]: 'GrayText' },
    borderStyle: 'dashed',
    borderWidth: '1px',
    boxShadow: 'none',
    color: { default: colors.inkMuted, [FORCED_COLORS]: 'GrayText' },
    cursor: 'not-allowed',
  },
})

// The layers are Kanso's, in the icon's own colour, shared with the rest of
// the family — see src/styles/state-layer.ts.

// Square, so one number sets both edges, with the icon's size as the font
// size an icon drawn in `em` follows — see the header.
const sizes = stylex.create({
  lg: {
    blockSize: sizing.kansoControlXl,
    fontSize: sizing.kansoIconLg,
    inlineSize: sizing.kansoControlXl,
  },
  // Under the 48px target, so a transparent box reaches 4px either side.
  md: {
    '::before': {
      content: '""',
      inset: `calc((${sizing.kansoControlMd} - ${TARGET_SIZE}) / 2)`,
      position: 'absolute',
    },
    blockSize: sizing.kansoControlMd,
    fontSize: sizing.kansoIconLg,
    inlineSize: sizing.kansoControlMd,
  },
  // Under the 48px target, so a transparent box reaches 8px either side.
  xs: {
    '::before': {
      content: '""',
      inset: `calc((${sizing.kansoControlSm} - ${TARGET_SIZE}) / 2)`,
      position: 'absolute',
    },
    blockSize: sizing.kansoControlSm,
    fontSize: sizing.kansoIconMd,
    inlineSize: sizing.kansoControlSm,
  },
})

// Each size's edge again, for the one place it is read at runtime: a standard
// ButtonGroup widening a pressed button by adding to it. The size styles
// above write the same values.
const EDGES = {
  lg: sizing.kansoControlXl,
  md: sizing.kansoControlMd,
  xs: sizing.kansoControlSm,
}

// The width a standard group sets while it widens or narrows the button.
const shifted = stylex.create({
  width: (value: string) => ({ inlineSize: value }),
})

// The circle each size rests at: half its edge, written as a length rather
// than as the pill token's 999px or as 50% — see the header. `min()` leaves
// the pill token in charge below that, so a scheme that sets it small still
// draws its icon buttons at that corner. Applied after the size's style, and
// again for a disabled button, which keeps its circle whether or not a press
// is still held.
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

// The corner each size presses to, which is the round-to-square morph, and
// the corner a toggle that is on rests at: `radius-kanso-sm`, 8px, and
// `radius-kanso-md`, 12px, at `lg`. A style per size rather than a value
// inside each size style, since StyleX replaces the property whole: it comes
// after the size's circle while pressed, and after a disabled button's
// circle too for a toggle that is on, which keeps its corner disabled.
const selectedShapes = stylex.create({
  lg: { borderRadius: radii.kansoMd },
  md: { borderRadius: radii.kansoSm },
  xs: { borderRadius: radii.kansoSm },
})

// Which container a toggle draws, on and off. Outlined and tonal rest as the
// plain button does; a filled toggle rests on `container`, and a standard
// one's icon in `ink-muted` — see the header.
const toggleStyles = {
  filled: { selected: styles.selectedInk, unselected: styles.filledToggle },
  outlined: { selected: styles.selectedEdged, unselected: styles.outlined },
  standard: {
    selected: styles.selectedStandard,
    unselected: styles.standardToggle,
  },
  tonal: { selected: styles.selectedLifted, unselected: styles.tonal },
}

type IconButtonProps = {
  /**
   * What the button does, in words. Required rather than optional: an icon
   * on its own has no accessible name, so without this the control announces
   * nothing at all.
   *
   * `undefined` is for a button inside a React Aria component that names it
   * itself — a search field's clear button, a number field's steppers. React
   * Aria takes a prop over its context, so a name written here would replace
   * the one it gives in the reader's locale, and undefined leaves that stand.
   */
  'aria-label': string | undefined
  children?: ReactNode
  /** A function may compute the class from the button's render state. */
  className?: ClassNameOrFunction<IconButtonState>
  /**
   * Disables the press ripple, and draws the flat pressed layer in its
   * place. The hover layer is unaffected.
   * @default false
   */
  disableRipple?: boolean
  /**
   * The name of the ring shown while the button is pending, for a screen
   * reader. The label it replaces is hidden while it shows. Left out, it is
   * the word for it in the I18nProvider's locale — "Loading" in English.
   */
  pendingLabel?: string
  /**
   * The element to render, given the props it would have carried. React
   * Aria's own form: it has to return the element the component would have
   * rendered itself.
   */
  render?: DOMRenderFunction<'button', IconButtonState>
  /**
   * Control size: `xs` 32px, `md` 40px, `lg` 56px, the same heights
   * `Button` uses, so the two line up beside each other in a row. The icon
   * is 20px at `xs` and 24px above. `xl` and `xxl` are deprecated and render
   * at `lg`, Kanso's largest, with a warning in development; use `lg`.
   * @default 'md'
   */
  size?: IconButtonSize
  /** A function may compute the style from the button's render state. */
  style?: StyleOrFunction<IconButtonState>
  /**
   * `standard` is an ink icon over nothing; `outlined` is inside a 1px
   * ring; `filled` sits on ink and `tonal` on a container.
   * @default 'standard'
   */
  variant?: IconButtonVariant
} & ButtonAvailability &
  ButtonForm &
  Omit<ButtonDOMProps, 'aria-label' | 'render'>

// Spelled out rather than named from src/button, so the public type reads
// as its steps; `xl` and `xxl` are deprecated — see `size`.
type IconButtonSize = 'lg' | 'md' | 'xl' | 'xs' | 'xxl'

// The render state a call site's `className`, `style` or `render` function is
// handed: the one every button shares, whose `isSelected` only the toggle
// form fills in — see `ButtonState` in src/button.
type IconButtonState = ButtonState

type IconButtonVariant = 'filled' | 'outlined' | 'standard' | 'tonal'

// What a group lays over the button: its own styles for the button's state,
// last so a connected group's corners hold whatever the button's own shape
// would be, and the standard group's widening or narrowing as extra width.
function groupStyles(
  group: ButtonGroupItem | null,
  size: DrawnSize,
  state: ButtonState,
) {
  if (group === null) {
    return null
  }
  return [
    group.styles?.(state),
    group.shift !== 0 &&
      shifted.width(`calc(${EDGES[size]} + ${group.shift}px)`),
  ]
}

/**
 * Kanso's icon button, at three control heights. Given `href` it is a
 * link with the same appearance. Every `aria-*` prop is forwarded to the
 * element; React Aria alone would keep only the labelling ones.
 *
 * Given `isSelected`, `defaultSelected` or `onChange` it is a toggle, which
 * reports its state through `aria-pressed` and, once on, fills ink or lifts
 * inside an ink edge and rests at a tighter corner; a standard toggle keeps
 * no container and turns its icon from `ink-muted` to `ink`. The three forms
 * are exclusive, so a toggle given `href` does not compile. A toggle may be
 * pending, for a state saved somewhere slow: the ring replaces its icon and
 * a press changes nothing until it clears.
 *
 * Give a toggle a filled glyph for its selected state: it is the second cue
 * beside the corner, and one that does not rest on colour. A `standard`
 * toggle needs one, since it has no container, so its icon's colour is the
 * only other thing that changes. A Material Symbols glyph drawn as text
 * fills on its own, through the `FILL` axis the toggle sets; an SVG icon
 * ignores that axis, so pass a filled SVG while the toggle is selected.
 *
 * ```tsx
 * <IconButton
 *   aria-label="Label"
 *   isSelected={isSelected}
 *   onChange={setSelected}
 *   variant="standard"
 * >
 *   {isSelected ? <StarFilledIcon /> : <StarIcon />}
 * </IconButton>
 * ```
 *
 * An icon shows a sighted reader no words, so one whose meaning is not plain
 * from its shape goes inside a `Tooltip` that shows its `aria-label`, while
 * a pointer rests on it or it holds focus. The tooltip shows the name rather
 * than giving it: touch never shows one, so `aria-label` is still what names
 * the button. A tooltip is the button's name by default, so the button is
 * not also described by the same words, which a screen reader would read
 * twice. One that adds something the name does not hold, such as a shortcut,
 * takes `purpose="hint"` and describes the button instead.
 *
 * ```tsx
 * <Tooltip label="Search">
 *   <IconButton aria-label="Search">
 *     <SearchIcon />
 *   </IconButton>
 * </Tooltip>
 * ```
 *
 * Given `unavailableReason` it is unavailable rather than disabled: it stays
 * reachable and is read with the reason as its description, takes no press,
 * and shows its name and the reason in a tooltip of its own, so it needs no
 * `Tooltip` around it. Write the prop whether or not there is a reason,
 * `unavailableReason={isOffline ? reason : undefined}`, and the button stays
 * the same element, with its focus, as the reason comes and goes.
 *
 * ```tsx
 * <IconButton aria-label="Search" unavailableReason="Needs a connection">
 *   <SearchIcon />
 * </IconButton>
 * ```
 */
function IconButton({
  defaultSelected,
  href,
  isPending,
  isSelected,
  onChange,
  pendingLabel,
  rel,
  size: ownSize,
  target,
  variant = 'standard',
  ...input
}: IconButtonProps & RefAttributes<HTMLAnchorElement | HTMLButtonElement>) {
  const { unavailableReason, ...props } = input
  const messages = useMessages()
  const reasonId = useId()
  const isUnavailable = unavailableReason !== undefined
  // A ButtonGroup around the button hands it a size, its shape at the
  // group's inner edges and the press interaction, as it does Button's; see
  // src/button/context.ts. A size named here still wins.
  const group = useContext(ButtonGroupItemContext)
  // A component drawn on IconButton, such as Snackbar's close button, lays
  // its own styles over the button's, as it can over Button's; see
  // src/button/context.ts.
  const own = useContext(ButtonStylesContext)
  const size = drawnSize(ownSize ?? group?.size ?? 'md', 'IconButton')
  const inSelectingGroup = useContext(ToggleGroupStateContext) !== null
  const grouped = groupPressHandlers(
    group,
    props.onPressStart,
    props.onPressEnd,
  )
  // Whether the ripple draws the press, so the flat pressed layer stays off
  // — see src/button/hooks.ts.
  const { press, ripples } = useButtonRipples(
    props.disableRipple,
    grouped.onPressStart ?? props.onPressStart,
    grouped.onPressEnd ?? props.onPressEnd,
  )
  const selection = useSelection({ defaultSelected, isSelected, onChange })

  // An unavailable button is described by its reason through a hidden copy
  // inside it — see the header — after whatever the call site's own
  // description is.
  const describedBy = isUnavailable
    ? joinIds(props['aria-describedby'], reasonId)
    : props['aria-describedby']
  const children = isUnavailable ? (
    <>
      {props.children}
      <span hidden id={reasonId}>
        {unavailableReason}
      </span>
    </>
  ) : (
    props.children
  )

  // A selecting ButtonGroup around it makes it React Aria's ToggleButton, to
  // take part in the group's selection. Whether a button sits in one does
  // not change from one render to the next.
  if (inSelectingGroup) {
    return (
      <ToggleButtonBase
        {...props}
        {...press}
        aria-describedby={describedBy}
        classes={toggleStyleProps(size, variant, group, ripples)}
        // A selecting group's toggle takes no unavailable state — see the
        // header.
        isDisabled={isUnavailable || props.isDisabled}
        isPending={isPending}
      >
        {children}
      </ToggleButtonBase>
    )
  }

  // The three props that make this a toggle on its own. Read together rather
  // than behind a `toggle` word of its own, the way `href` already turns the
  // button into a link: a button given none of them has no state to report,
  // and one given any of them has nothing else it could mean. Either way it
  // is the same component underneath, so a toggle whose `isSelected` is
  // still loading stays the same element when the value arrives, and keeps
  // focus.
  // An unavailable button is never a toggle: the types refuse the two
  // together, and one that slips past them is the unavailable button.
  const isToggle =
    !isUnavailable &&
    (defaultSelected !== undefined ||
      isSelected !== undefined ||
      onChange !== undefined)

  const button = (
    <ButtonBase
      {...props}
      {...press}
      aria-describedby={describedBy}
      classes={
        isToggle
          ? toggleStyleProps(size, variant, group, ripples)
          : iconButtonClasses(size, variant, group, ripples, own)
      }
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
      {children}
    </ButtonBase>
  )

  // Whether the prop is written rather than whether it holds a reason. A call
  // site passes one only while it holds, `offline ? reason : undefined`, and
  // the tooltip around the button from the start is what keeps it the same
  // element, with its focus, as the reason comes and goes. A button that is
  // never unavailable carries none of it.
  if (!('unavailableReason' in input)) {
    return button
  }
  // The tooltip shows the reason after the name, as Button draws it after
  // its label. It is a hint rather than the name: the button keeps its
  // `aria-label`, and its own description, the hidden copy, holds whether or
  // not the tooltip is open.
  return (
    <ReasonTooltip
      label={
        isUnavailable
          ? [props['aria-label'], unavailableReason]
              .filter((part) => part !== undefined)
              .join(messages.reasonSeparator)
          : undefined
      }
    >
      {button}
    </ReasonTooltip>
  )
}

// The plain button's classes, from React Aria's render state — see the
// header for why that and not the pseudo-classes. Built by a call rather than
// written inline at the prop, which is what react-perf's
// no-new-function-as-prop is after; the React Compiler memoises the result on
// its inputs.
function iconButtonClasses(
  size: DrawnSize,
  variant: IconButtonVariant,
  group: ButtonGroupItem | null,
  ripples: boolean,
  own: ButtonStyles | null,
) {
  return (state: ButtonClassesState) =>
    stylex.props(
      styles.base,
      focus.kansoRing,
      styles[variant],
      sizes[size],
      roundShapes[size],
      state.isHovered && !state.isPressed && stateLayers.hovered,
      state.isFocusVisible && stateLayers.focused,
      state.isPressed && !ripples && stateLayers.pressed,
      state.isPressed && selectedShapes[size],
      own?.(state),
      state.isUnavailable === true && styles.unavailable,
      state.isPending === true && styles.pending,
      state.isDisabled && styles.disabled,
      state.isDisabled && kansoDisabled.borderContainerGray,
      state.isDisabled && kansoDisabled.colorContentGray,
      state.isDisabled && roundShapes[size],
      groupStyles(group, size, state),
    )
}

// A toggle's styles, from React Aria's render state. The shape a toggle that
// is on rests at is applied after the disabled styles so it survives them:
// which of the two states a disabled toggle is in should still be readable,
// and the disabled style otherwise forces the circle back. Its disabled
// container comes after them for the same reason.
function toggleStyleProps(
  size: DrawnSize,
  variant: IconButtonVariant,
  group: ButtonGroupItem | null,
  ripples: boolean,
) {
  return (state: ButtonClassesState) => {
    const isSelected = state.isSelected === true
    return stylex.props(
      styles.base,
      focus.kansoRing,
      styles[variant],
      variant === 'tonal' && styles.tonalToggle,
      toggleStyles[variant][isSelected ? 'selected' : 'unselected'],
      variant === 'standard' && isSelected && styles.standardToggleSelected,
      sizes[size],
      roundShapes[size],
      state.isHovered && !state.isPressed && stateLayers.hovered,
      state.isFocusVisible && stateLayers.focused,
      state.isPressed && !ripples && stateLayers.pressed,
      state.isPressed && selectedShapes[size],
      state.isPending === true && styles.pending,
      state.isDisabled && styles.disabled,
      state.isDisabled && kansoDisabled.borderContainerGray,
      state.isDisabled && kansoDisabled.colorContentGray,
      state.isDisabled && roundShapes[size],
      state.isDisabled && isSelected && styles.disabledSelected,
      state.isDisabled && isSelected && kansoDisabled.backgroundContainer,
      isSelected && selectedShapes[size],
      groupStyles(group, size, state),
    )
  }
}

export type {
  IconButtonProps,
  IconButtonSize,
  IconButtonState,
  IconButtonVariant,
}

export default IconButton
