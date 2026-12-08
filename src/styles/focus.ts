import * as stylex from '@stylexjs/stylex'

import { colors } from '../tokens/design.tokens.stylex'

// The focus ring, drawn once. Eighteen components spelled the same four
// declarations out, which made a change to the ring eighteen edits with
// nothing failing if one were missed.
//
// It is Material Design's focus indicator: 3dp thick, in the secondary role,
// 2dp outside the element it marks.
//
// Only these two forms are shared, and the difference is who decides the
// element has focus. `ring` lets the browser decide, through
// `:focus-visible`, which is what a natively focusable element wants.
// `ringVisible` is always solid, for a component that computes focus from
// React Aria's render state and applies this style only when that state says
// so — a checkbox, radio or switch, where the ring belongs on the drawn
// control rather than on the input that actually holds focus.
//
// What deliberately stays with its component is every ring that differs, and
// each of those already carries a comment saying why. Each still draws the
// 3dp width, apart from the one bullet below that is about the width, and
// the secondary role wherever its reason leaves the colour free:
//
// - A different colour, because the surface underneath is not the default
//   one: Snackbar's action and close, and Chip's remove.
// - A different colour, because the spec gives the component its own focus
//   indicator: Card, in secondary or on surface by variant.
// - A negative offset of the ring's own width, drawing it inside the element
//   rather than around it, flush with its edge: DropZone, NumberField,
//   Table, a Tab and its panel, the shared row, an empty collection, the
//   body of a Dialog or a Sheet while it scrolls, and a bottom sheet's drag
//   handle. Snackbar's is further in, at 4px.
// - An offset of its own, sized to what the ring surrounds: the colour
//   thumb at 4px, the swatch at 6px, Chip's remove at 1px.
// - A lighter width, 2px, for a ring that has to read as a different mark
//   from a heavier one beside it once forced colours take both their
//   colours: the swatch, whose selection ring is 3px.
// - A base of `outlineStyle: 'none'` that a separate style turns solid,
//   which is a different mechanism rather than a different value: the slider
//   thumb and the shared colour styles.
// - An `outlineStyle` keyed on a breakpoint, for a ring that moves from one
//   element to another as the window widens: a navigation bar's destination.
// - Drawn by the element around the one holding focus, keyed on `:has()`,
//   for a focused element whose own edge is not the boundary a reader sees:
//   a Popover's dialog, inset inside its panel.
//
// `kansoRing` is Kanso's form of `ring`, for the components that have moved to
// Kanso's look: 2px in the `focus-ring` role, 2px outside the element. The role
// is the product's, so under a product's colours it draws in the product's
// accent, where `secondary` stays ink. The actions family draws it — Button,
// IconButton, Fab, FabMenu, Link, and the buttons inside ButtonGroup and
// SplitButton — and so does the selection family: Chip, ChipGroup's chips,
// SegmentedControl's segments and the slider's thumb. Every other component
// keeps `ring` until its own family moves.
//
// `kansoRingVisible` is Kanso's form of `ringVisible`, for the selection
// controls that draw their ring on the drawn control rather than on the input
// holding focus: Checkbox, Radio and Switch.
//
// `kansoFieldRing` and `kansoFieldRingVisible` are the inputs family's: the
// field chrome's box, around TextField, NumberField, Select and every other
// field drawn through src/field. Kanso's TextField and Select pages draw the
// ring 1px outside the box rather than 2px, since the box's own `ink` border
// changes with it, and show it on every focus, pointer or keyboard, since
// typing goes there — so it keys on `:focus-within`, the input inside holding
// focus, rather than on `:focus-visible`. The visible form is for a box whose
// field holds focus outside it, a select's open list.
//
// `kansoRingWithin` is SearchField's pill: Kanso's SearchField page puts the
// ring round the whole pill, 2px outside it, on `:focus-within`, because the
// pill is the control people see and the input inside it draws no ring.
//
// `kansoRingInset` and `kansoRingInsetVisible` are the content family's: a
// row of a list or a table, which sits in a card or a list that clips what
// reaches past its edges. Kanso's flush card draws a row's ring inside the
// row for that reason (`.k-card--flush :focus-visible`), and the library
// draws every row's that way, so a focused row shows its whole ring in any
// container that clips or scrolls. The first lets the browser decide through
// `:focus-visible`, for ListItem's own button; the second is for a row React
// Aria reports focused, a List row or a Table row, column or cell.
//
// All the Kanso forms name `Highlight` under forced colours. The mode
// repaints an outline in a system colour on its own, but not inside an
// element that has opted out with `forced-color-adjust: none` — a selected
// chip does, to keep its fill — and there the `focus-ring` role stayed as
// written, ink on the mode's black Canvas. Naming the system colour keeps
// every ring visible whatever its element has opted out of.
//
// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records.
const FORCED_COLORS = '@media (forced-colors: active)'

const focus = stylex.create({
  kansoFieldRing: {
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '1px',
    outlineStyle: { ':focus-within': 'solid', default: 'none' },
    outlineWidth: '2px',
  },
  kansoFieldRingVisible: {
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '1px',
    outlineStyle: 'solid',
    outlineWidth: '2px',
  },
  kansoRing: {
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '2px',
    outlineStyle: { ':focus-visible': 'solid', default: 'none' },
    outlineWidth: '2px',
  },
  kansoRingInset: {
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '-2px',
    outlineStyle: { ':focus-visible': 'solid', default: 'none' },
    outlineWidth: '2px',
  },
  kansoRingInsetVisible: {
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '-2px',
    outlineStyle: 'solid',
    outlineWidth: '2px',
  },
  kansoRingVisible: {
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '2px',
    outlineStyle: 'solid',
    outlineWidth: '2px',
  },
  kansoRingWithin: {
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '2px',
    outlineStyle: { ':focus-within': 'solid', default: 'none' },
    outlineWidth: '2px',
  },
  ring: {
    outlineColor: colors.secondary,
    outlineOffset: '2px',
    outlineStyle: { ':focus-visible': 'solid', default: 'none' },
    outlineWidth: '3px',
  },
  ringVisible: {
    outlineColor: colors.secondary,
    outlineOffset: '2px',
    outlineStyle: 'solid',
    outlineWidth: '3px',
  },
})

export { focus }
