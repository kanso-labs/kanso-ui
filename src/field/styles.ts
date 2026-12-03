import * as stylex from '@stylexjs/stylex'

import {
  colors,
  motion,
  radii,
  spacing,
  stateLayerOpacity,
  typography,
} from '../tokens/design.tokens.stylex'

// Windows High Contrast and the rest of the forced-colours modes. Declared
// here rather than imported from src/styles/ripple.ts, which spells the same
// query: the StyleX compiler resolves a constant across files only out of a
// `.stylex.ts` module, and the one this repository has is generated from the
// design tokens, where a user-preference query does not belong beside the
// window size classes.
const FORCED_COLORS = '@media (forced-colors: active)'

// The colour of a disabled control's text: its label, the description
// under it and the value inside it, from one definition so they cannot drift
// apart. `GrayText` under forced colours, which leaves a group's legend and
// a description alone: they are text beside a control, not a control the
// mode would grey. The mode greys a native disabled input's value by itself,
// but not a token field's, which is a contenteditable element.
//
// On-surface at 38% sits below the 4.5:1 text minimum, on purpose. Material
// Design fades all of a disabled control's content to that opacity, and WCAG
// 1.4.3 exempts text that is part of an inactive component. axe's
// `color-contrast` finding on a disabled control is therefore the expected
// one, which is why Checkbox's, Switch's and DropZone's Disabled stories turn
// that rule off.
const DISABLED_TEXT = {
  default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surface})`,
  [FORCED_COLORS]: 'GrayText',
}

// The filled box's state layer while hovered: on surface at the hover
// opacity, laid over the fill, as the text fields page draws it.
const HOVERED_FILL = `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.hover} * 100%), ${colors.surfaceContainerHighest})`

// The filled box's disabled fill, on surface at 4%. Material Design gives the
// filled field's disabled container a third of the 12% that
// `stateLayerOpacity.disabledContainer` holds, and no token names it, so it
// is written once here, beside the one style that draws it.
const DISABLED_FILL_OPACITY = '4%'

// The outline's two widths, resting and focused. The notch's inline padding
// is measured from the border's inside edge, so each width comes off the
// padding that puts the notch level with the label — see `outline`.
const OUTLINE_WIDTH = '1px'
const OUTLINE_FOCUSED_WIDTH = '2px'

// What the box is tall enough for, rather than the 56dp the text fields page
// draws it at. The page's number is the sum of these under the default
// tokens, and stating it instead made the box right only there: a theme with
// a longer body line — `Editorial` in kanso-ui-core's themes, at body-small
// 20 and body-large 28 on a 10dp `sm` — needs 68, and in a fixed 56 the
// value's line ran past the underline with nothing left beneath it.
//
// The filled box holds its padding twice over, the floated label's line and
// the control's; the outlined box holds its own padding twice and the
// control's line alone, since its label sits on the outline rather than
// above the value. The two agree at 56 under the default tokens, which is
// what keeps the default stories' snapshots where they are.
//
// The resting label's line is written against the same expressions below, so
// one derivation feeds both the box and the label that centres in it.
const BOX_BLOCK_SIZE = `calc(2 * ${spacing.sm} + ${typography.bodySmallLineHeight} + ${typography.bodyLargeLineHeight})`
const BOX_OUTLINED_BLOCK_SIZE = `calc(2 * ${spacing.lg} + ${typography.bodyLargeLineHeight})`

// The chrome's styles. Apart from the parts in ./index.tsx so that file
// exports components alone, which is what keeps fast refresh working for it —
// the same reason ./root.ts gives for the root style beside it.
//
// The focus indicator is an inset box-shadow on the bottom edge rather than a
// border that thickens. A real border going 1px -> 2px on focus grows the
// box, which pushes every sibling below it down by a pixel — so a form
// twitches each time focus moves between its fields. A shadow is drawn inside
// the box and changes nothing about its size.
//
// The label floats, as the text fields page draws it: body-large and centred
// in an empty, unfocused box, body-small at the top once the field is focused
// or holds a value. `floatingLabel={false}` keeps it small at the top in
// every state instead.
//
// Where the label sits depends on the box's state, and a child cannot select
// on its parent's state while the box can select on its own. So the label's
// type is set on the box and inherited: the box changes the font size and
// line height it hands down when focus is within it, or when its control
// shows something other than its placeholder, and the label transitions
// between the two. Resting, the line is the box less its padding, which is
// what centres the label without a position to move — the move to the top is
// a change of type alone. The control sets its own type, so none of this
// reaches it.
//
// The label's colour follows the control's focus the same way: the box is
// React Aria's Group, which reports focus within it as render state, and the
// label takes `labelFocused` from that.
//
// The box is a row: an icon slot at either end, if the field has one, with
// the label and control between them. The page gives the icons 24dp, 12dp
// from the box's edge and 16dp from the text, centred in the box's height;
// the slot cancels the box's top padding and stretches to its full height,
// so it centres whatever it holds — a 24dp icon, or an icon button around
// one. The label and the control sit in a column of their own, which is
// what the label is positioned against, so it moves past a leading icon
// with the text.
//
// A prefix or suffix sits on the control's line, in the control's type and
// the muted role, and shows only while the field is focused or holds a
// value, as the placeholder does — at rest the label is where it would be.
// It is the column's colour it takes, inherited, since the column can
// select on its own focus and content and the affix cannot select on
// either.
//
// The outlined variant is the page's outlined text field: no fill, a 1dp
// outline in the outline role with 4dp corners all round, 2dp and primary
// while focused, on surface while hovered, the error role with an error,
// and the label cutting the outline once it floats, with the page's 4dp
// beside it. The value is centred, 16dp from the top and bottom, and the
// label rests on its line and moves up onto the outline — a move, where the
// filled label only changes type.
//
// The outline is a fieldset laid over the box: a browser draws a fieldset's
// border around its legend, so a legend holding a copy of the label, in the
// label's floated type, is what cuts the outline to the label's width with
// nothing measured. Empty, it cuts nothing, which is the closed notch.
const fieldChromeStyles = stylex.create({
  affix: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    flexShrink: 0,
    fontFamily: typography.bodyLargeFont,
    fontSize: typography.bodyLargeSize,
    fontWeight: typography.bodyLargeWeight,
    letterSpacing: typography.bodyLargeTracking,
    lineHeight: typography.bodyLargeLineHeight,
    transitionDuration: motion.durationShort3,
    transitionProperty: 'color',
    transitionTimingFunction: motion.easingStandard,
    whiteSpace: 'nowrap',
  },
  // The control's line, holding the affixes beside it. The 2dp is Compose's
  // padding between the two, since the page gives none.
  affixLine: {
    alignItems: 'baseline',
    display: 'flex',
    gap: spacing.xxs,
  },
  // A text area and its replica in one grid cell, which is as tall as the
  // taller of the two: the rows the control asks for, or the text it holds.
  // That is what grows the box with typing without measuring anything — the
  // replica is the value in the control's own type, wrapped the same way,
  // and never seen.
  //
  // The column is `minmax(0, 1fr)` rather than the implicit `auto`, whose
  // least width is the content's: the replica wraps a word with no space to
  // break at, but that word's width is still its min-content, so a pasted
  // URL widened the column, the box and the page with it.
  autosize: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
  },
  autosizeCell: {
    gridArea: '1 / 1 / 2 / 2',
  },
  box: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    alignItems: 'flex-start',
    backgroundColor: colors.surfaceContainerHighest,
    blockSize: BOX_BLOCK_SIZE,
    // What the box draws under forced colours, where the `boxShadow` below
    // is gone. A UA in that mode drops box shadows outright and paints the
    // background in a system colour, so the resting underline and the focus
    // indicator — one shadow in two states — disappear together. The control
    // inside suppresses its own ring, see `input`, so a focused Select or
    // picker, whose control is a button with no caret to fall back on, is
    // left showing nothing at all.
    //
    // A border and an outline are two properties that mode keeps, so they
    // take the shadow's two jobs apart: the border is the boundary, the
    // outline is focus. Naming the system colours is what holds them apart —
    // left alone both are forced to `CanvasText`, and the ring then reads as
    // the boundary thickening rather than as focus. Neither is drawn while
    // forced colours are off.
    borderBlockEndStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderBlockEndWidth: { default: null, [FORCED_COLORS]: '1px' },
    // Square at the bottom, where the focus indicator is drawn — a rounded
    // corner there would cut the ends off the underline.
    borderEndEndRadius: 0,
    borderEndStartRadius: 0,
    borderStartEndRadius: radii.xs,
    borderStartStartRadius: radii.xs,
    boxShadow: {
      ':focus-within': `inset 0 -2px 0 0 ${colors.primary}`,
      default: `inset 0 -1px 0 0 ${colors.outline}`,
    },
    boxSizing: 'border-box',
    // The whole box focuses its control — see FieldBox — so the whole box
    // says it takes text.
    cursor: 'text',
    display: 'flex',
    gap: spacing.lg,
    // The ring's offset and width are the library's own, from
    // src/styles/focus.ts, so a field's focus is the size every other
    // component's is. Its colour is the keyword a forced palette gives the
    // thing it marks as active.
    outlineColor: { default: null, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: { default: null, [FORCED_COLORS]: '2px' },
    outlineStyle: {
      default: null,
      [FORCED_COLORS]: { ':focus-within': 'solid', default: null },
    },
    outlineWidth: { default: null, [FORCED_COLORS]: '3px' },
    paddingBlockEnd: 0,
    paddingBlockStart: spacing.sm,
    paddingInline: spacing.lg,
    // What `trigger` is positioned against: a box whose whole surface opens
    // something covers itself with one press target rather than leaving its
    // padding dead.
    position: 'relative',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'background-color, box-shadow',
    transitionTimingFunction: motion.easingStandard,
  },
  // The page's disabled filled field: the fill at `DISABLED_FILL_OPACITY` and
  // the underline at the disabled content opacity, the 38% the label and the
  // value take, rather than the outlined field's 12%.
  boxDisabled: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurface} ${DISABLED_FILL_OPACITY}, ${colors.surface})`,
    // Forced colours has one keyword for disabled, and a box is where it has
    // to be said: the control inside is a real disabled input or button, so a
    // UA greys that itself, while the box is a `Group` — a div, which it has
    // no reason to treat as disabled at all. Without this the boundary a
    // disabled field draws is the one an editable field draws.
    borderBlockEndColor: { default: null, [FORCED_COLORS]: 'GrayText' },
    boxShadow: `inset 0 -1px 0 0 color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), transparent)`,
    cursor: 'default',
  },
  // Error is the one state with nothing to add here. Forced colours takes the
  // colour and leaves the shape, and colour is all this changes — the
  // boundary and the ring are `box`'s, unchanged by an error. What says so
  // instead is the message under the box, which is text rather than a colour
  // and so survives, and `aria-invalid` on the control for anything reading
  // rather than looking. Restoring the red would mean inventing a second
  // shape that the spec's error state does not have.
  boxError: {
    boxShadow: {
      ':focus-within': `inset 0 -2px 0 0 ${colors.error}`,
      default: `inset 0 -1px 0 0 ${colors.error}`,
    },
  },
  // What `:focus-within` draws above, for a box whose field holds focus
  // outside it — see FieldBox's `isFocused`. Applied after the hovered and
  // error styles, so it wins over both as focus does there, and repeating
  // the ring's style under forced colours since that is a `:focus-within`
  // branch too.
  boxErrorFocused: {
    backgroundColor: colors.surfaceContainerHighest,
    boxShadow: `inset 0 -2px 0 0 ${colors.error}`,
    outlineStyle: { default: null, [FORCED_COLORS]: 'solid' },
  },
  // The hovered underline with an error, in on error container, over the
  // hovered fill — see `boxHovered`, which it replaces on an invalid box.
  boxErrorHovered: {
    backgroundColor: {
      ':focus-within': colors.surfaceContainerHighest,
      default: HOVERED_FILL,
    },
    boxShadow: {
      ':focus-within': `inset 0 -2px 0 0 ${colors.error}`,
      default: `inset 0 -1px 0 0 ${colors.onErrorContainer}`,
    },
  },
  // The fixed label's type: label-medium, small at the top in every state.
  boxFixed: {
    fontFamily: typography.labelMediumFont,
    fontSize: typography.labelMediumSize,
    fontWeight: typography.labelMediumWeight,
    letterSpacing: typography.labelMediumTracking,
    lineHeight: typography.labelMediumLineHeight,
  },
  // The floating label's two types. Populated is read off the control itself:
  // `:placeholder-shown` holds while it is empty, whatever put the value there,
  // so a browser filling the field in floats the label as typing does. The
  // control always carries a placeholder for it — see FieldInput.
  boxFloating: {
    fontFamily: {
      ':focus-within': typography.bodySmallFont,
      ':has(:is(input, textarea):not(:placeholder-shown))':
        typography.bodySmallFont,
      default: typography.bodyLargeFont,
    },
    fontSize: {
      ':focus-within': typography.bodySmallSize,
      ':has(:is(input, textarea):not(:placeholder-shown))':
        typography.bodySmallSize,
      default: typography.bodyLargeSize,
    },
    fontWeight: {
      ':focus-within': typography.bodySmallWeight,
      ':has(:is(input, textarea):not(:placeholder-shown))':
        typography.bodySmallWeight,
      default: typography.bodyLargeWeight,
    },
    letterSpacing: {
      ':focus-within': typography.bodySmallTracking,
      ':has(:is(input, textarea):not(:placeholder-shown))':
        typography.bodySmallTracking,
      default: typography.bodyLargeTracking,
    },
    lineHeight: {
      ':focus-within': typography.bodySmallLineHeight,
      ':has(:is(input, textarea):not(:placeholder-shown))':
        typography.bodySmallLineHeight,
      default: `calc(${BOX_BLOCK_SIZE} - 2 * ${spacing.sm})`,
    },
  },
  // The focused underline — see `boxErrorFocused` — over the resting fill,
  // which a hovered box gives up its state layer for — see `boxHovered`.
  boxFocused: {
    backgroundColor: colors.surfaceContainerHighest,
    boxShadow: `inset 0 -2px 0 0 ${colors.primary}`,
    outlineStyle: { default: null, [FORCED_COLORS]: 'solid' },
  },
  // The hovered filled box, the counterpart of `boxOutlinedHovered`: the
  // underline in on surface and the state layer over the fill. From the box's
  // render state for the reason that style gives, and repeating the focused
  // look, since StyleX replaces a property whole and focus wins over hover.
  // `boxStyles` applies it after the error style, so an invalid box takes
  // `boxErrorHovered` in its place.
  //
  // The state layer is drawn only while focus is elsewhere, a departure from
  // the page, whose layer stays on a focused box. Over it, the primary a
  // focused label takes comes to 4.3:1 under the default light tokens, and
  // the error a focused invalid one takes to 4.3:1 as well, both short of the
  // 4.5:1 AA asks of the label's 12px. Unfocused, the label is in on surface
  // variant or on error container, which clear it at 6.2:1 and above.
  boxHovered: {
    backgroundColor: {
      ':focus-within': colors.surfaceContainerHighest,
      default: HOVERED_FILL,
    },
    boxShadow: {
      ':focus-within': `inset 0 -2px 0 0 ${colors.primary}`,
      default: `inset 0 -1px 0 0 ${colors.onSurface}`,
    },
  },
  // Where the box puts its label: at the top of the column the control is
  // in. Kept apart from `label`, which is the colour alone, so a field that
  // lays its label out differently — a checkbox, a slider — can take the
  // one without the other.
  //
  // One line, like everything else the box draws, cut short with an
  // ellipsis where the column ends — which is before an icon at either end,
  // since those sit beside the column rather than in it. Left to wrap, a
  // label with no room ran down over the value and out through the bottom
  // of the box: three lines of it below a 56dp box at rest. Material's own
  // fields cut their labels the same way.
  boxLabel: {
    boxSizing: 'border-box',
    insetBlockStart: 0,
    insetInlineStart: 0,
    maxInlineSize: '100%',
    overflow: 'hidden',
    position: 'absolute',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  // Outlined, the label rests on the value's line and moves up onto the
  // outline, with the page's 4dp beside it — which the notch has too, so
  // the two line up. The 4dp either side is outside the column, so the
  // widest the label goes is the column and the two 4dps, which leaves its
  // text the column's width as a filled label's is.
  // Short of the control's own parts at the column's end — see FieldBox's
  // `endInset`. The width the label may take, written out by the box from
  // the inset and the label's own margins.
  boxLabelEndInset: (maxInlineSize: string) => ({ maxInlineSize }),
  // The floated label's type, for a field whose control CSS cannot ask
  // about. `boxFloating` shrinks the label by keying the box on
  // `:focus-within` or on an input that is not showing its placeholder, and
  // a select has no input to ask — so where React knows the field holds
  // something, it says so here. The properties are the same five, and StyleX
  // replaces each whole, so this wins over the box's conditional value
  // without the two having to agree on the condition.
  boxLabelFloated: {
    fontFamily: typography.bodySmallFont,
    fontSize: typography.bodySmallSize,
    fontWeight: typography.bodySmallWeight,
    letterSpacing: typography.bodySmallTracking,
    lineHeight: typography.bodySmallLineHeight,
  },
  boxLabelOutlined: {
    insetInlineStart: `calc(-1 * ${spacing.xs})`,
    maxInlineSize: `calc(100% + 2 * ${spacing.xs})`,
    paddingInline: spacing.xs,
  },
  // Floated: half the label's own 16dp line above the column, which is
  // 16dp of padding below the box's top edge, so it lands centred on it.
  boxLabelOutlinedFloated: {
    insetBlockStart: `calc(-1 * (${spacing.lg} + ${spacing.sm}))`,
  },
  // The page's 12dp beside an icon, in place of the 16dp beside text.
  boxLeading: {
    paddingInlineStart: spacing.md,
  },
  // A box that takes its height from the control inside it, for a text
  // area: the page's 56dp at least, with the 8dp under the control that the
  // page gives the box above it.
  boxMultiline: {
    blockSize: 'auto',
    minBlockSize: BOX_BLOCK_SIZE,
    paddingBlockEnd: spacing.sm,
  },
  // Outlined: no fill and no underline, the value centred with 16dp above
  // and below, and the outline's colour by state — the outline role, on
  // surface while hovered, primary while focused — for the fieldset to
  // inherit. The corners are the page's 4dp all round, since there is no
  // underline for a bottom corner to cut.
  boxOutlined: {
    backgroundColor: 'transparent',
    blockSize: BOX_OUTLINED_BLOCK_SIZE,
    // The fieldset laid over the box draws a border of its own, which forced
    // colours keeps, so the boundary `box` restores there would be a second
    // one under the first. The ring is not cancelled: outlined expresses
    // focus as a colour change plus one more pixel of border, and forced
    // colours takes the colour, which leaves the pixel saying it alone.
    borderBlockEndStyle: { default: null, [FORCED_COLORS]: 'none' },
    borderEndEndRadius: radii.xs,
    borderEndStartRadius: radii.xs,
    boxShadow: 'none',
    color: {
      ':focus-within': colors.primary,
      default: colors.outline,
    },
    paddingBlockEnd: spacing.lg,
    paddingBlockStart: spacing.lg,
    position: 'relative',
  },
  boxOutlinedDisabled: {
    backgroundColor: 'transparent',
    boxShadow: 'none',
    // The fieldset's border is `currentColor`, so this is where a disabled
    // outlined field is greyed — the same keyword `boxDisabled` uses, said on
    // the colour the border follows rather than on the border.
    color: {
      default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContainer} * 100%), ${colors.surface})`,
      [FORCED_COLORS]: 'GrayText',
    },
    cursor: 'default',
  },
  boxOutlinedError: {
    color: colors.error,
  },
  // The focused outline with an error — see `boxErrorFocused`.
  boxOutlinedErrorFocused: {
    color: colors.error,
    outlineStyle: { default: null, [FORCED_COLORS]: 'solid' },
  },
  // The hovered outline with an error — see `boxOutlinedHovered`.
  boxOutlinedErrorHovered: {
    color: {
      ':focus-within': colors.error,
      default: colors.onErrorContainer,
    },
  },
  // The resting label's line is the box less 16dp above and below, which
  // centres it on the value's line.
  boxOutlinedFloating: {
    lineHeight: {
      ':focus-within': typography.bodySmallLineHeight,
      ':has(:is(input, textarea):not(:placeholder-shown))':
        typography.bodySmallLineHeight,
      default: `calc(${BOX_OUTLINED_BLOCK_SIZE} - 2 * ${spacing.lg})`,
    },
  },
  // The focused outline — see `boxErrorFocused`.
  boxOutlinedFocused: {
    color: colors.primary,
    outlineStyle: { default: null, [FORCED_COLORS]: 'solid' },
  },
  // The hovered outline, in on surface. From the box's render state rather
  // than `:hover`, which stayed on after a tap, and it repeats the focused
  // colour because StyleX replaces a property whole and focus wins over
  // hover. `boxStyles` applies it after the error style, so an invalid box
  // takes `boxOutlinedErrorHovered` in its place.
  boxOutlinedHovered: {
    color: {
      ':focus-within': colors.primary,
      default: colors.onSurface,
    },
  },
  // Outlined and multi-line: the outlined box's 16dp above and below the
  // text, around a box that grows with it from the page's 56dp. Applied after
  // `boxOutlined`, whose fixed height would otherwise hold the box at 56dp
  // while the text ran on through the outline below it.
  boxOutlinedMultiline: {
    blockSize: 'auto',
    minBlockSize: BOX_OUTLINED_BLOCK_SIZE,
  },
  boxTrailing: {
    paddingInlineEnd: spacing.md,
  },
  // The label and control's column. Its colour is the affixes', which have
  // none of their own: the muted role while the field is focused or holds a
  // value, and nothing at rest under a floating label.
  //
  // Around a date or a time's segments it is never narrower than they are —
  // see `segments`.
  column: {
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
    flexGrow: 1,
    minInlineSize: {
      ':has(> [data-field-segments])': 'min-content',
      default: 0,
    },
    position: 'relative',
  },
  columnDisabled: {
    color: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surface})`,
  },
  columnDisabledFloating: {
    color: {
      ':has(:is(input, textarea):not(:placeholder-shown))': `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surface})`,
      default: 'transparent',
    },
  },
  columnFloating: {
    color: {
      ':focus-within': colors.onSurfaceVariant,
      ':has(:is(input, textarea):not(:placeholder-shown))':
        colors.onSurfaceVariant,
      default: 'transparent',
    },
  },
  // The count of characters, at the end of the message line in tabular
  // figures so it does not jitter as it counts.
  counter: {
    flexShrink: 0,
    fontVariantNumeric: 'tabular-nums',
    marginInlineStart: 'auto',
    whiteSpace: 'nowrap',
  },
  // An icon slot: the page's 24dp icon in the muted role, centred in the
  // box's full height. Its negative margins reach past the box's padding to
  // its edges: the filled box's 8dp above here, and the multi-line and
  // outlined boxes' in the styles after it. An icon drawn in `em` follows
  // the slot's size.
  icon: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    alignItems: 'center',
    alignSelf: 'stretch',
    color: colors.onSurfaceVariant,
    display: 'flex',
    flexShrink: 0,
    fontSize: '24px',
    justifyContent: 'center',
    marginBlockStart: `calc(-1 * ${spacing.sm})`,
    transitionDuration: motion.durationShort3,
    transitionProperty: 'color',
    transitionTimingFunction: motion.easingStandard,
  },
  iconDisabled: {
    color: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surface})`,
  },
  // The page colours the trailing icon with the error, and the leading one
  // not.
  iconError: {
    color: colors.error,
  },
  // And in on error container while an invalid box is hovered and not
  // focused, as the label is.
  iconErrorHovered: {
    color: colors.onErrorContainer,
  },
  // A multi-line box has 8dp below the control as well as above it, so the
  // slot reaches past both to the box's edges and stays centred in its height
  // as it grows — which is where Material's own text field keeps its icons
  // on a text area, rather than beside the first line.
  iconMultiline: {
    marginBlockEnd: `calc(-1 * ${spacing.sm})`,
  },
  // The outlined box has 16dp above and below the value, one line or
  // several, so the slot reaches past both. The filled box's 8dp alone
  // would stop it short of the edges and lift the icon 4px above the
  // middle.
  iconOutlined: {
    marginBlockEnd: `calc(-1 * ${spacing.lg})`,
    marginBlockStart: `calc(-1 * ${spacing.lg})`,
  },
  input: {
    // A search input is the one type the browser decorates on its own: a
    // cancel button at the end of the line and, in Safari, room for a
    // decoration at its start. The chrome draws its icons in its own slots,
    // and the browser's button sat outside them, in its own blue, beside a
    // trailing icon — so neither is drawn, as SearchField's input draws
    // neither.
    '::-webkit-search-cancel-button': {
      display: 'none',
    },
    '::-webkit-search-decoration': {
      display: 'none',
    },
    '::placeholder': {
      color: colors.onSurfaceVariant,
    },
    backgroundColor: 'transparent',
    borderWidth: 0,
    boxSizing: 'border-box',
    // The page's caret is primary, and the error once the control is invalid
    // — see `inputInvalid` — where a browser left alone draws it in the
    // text's colour.
    caretColor: colors.primary,
    color: colors.onSurface,
    fontFamily: typography.bodyLargeFont,
    fontSize: typography.bodyLargeSize,
    fontWeight: typography.bodyLargeWeight,
    inlineSize: '100%',
    letterSpacing: typography.bodyLargeTracking,
    lineHeight: typography.bodyLargeLineHeight,
    // The field around the control draws the focus indicator, so a second
    // ring around the control inside it would be two focus treatments for
    // one focus.
    outlineStyle: 'none',
    padding: 0,
    // A placeholder wider than the control ends in an ellipsis rather than
    // mid-glyph, which is where a translated one lands first. An input's
    // value does the same once focus leaves it, and scrolls to the caret
    // while it has focus; the other elements this style reaches either wrap
    // or are flex containers, which the property does not reach.
    textOverflow: 'ellipsis',
  },
  inputDisabled: {
    '::placeholder': {
      color: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surface})`,
    },
    color: DISABLED_TEXT,
  },
  inputInvalid: {
    caretColor: colors.error,
  },
  // Under a floating label the placeholder shows only while the control is
  // focused: unfocused and empty, the label sits where the placeholder would.
  inputUnderFloatingLabel: {
    '::placeholder': {
      color: {
        ':focus': colors.onSurfaceVariant,
        default: 'transparent',
      },
    },
  },
  // Clears the label at the top of the box, which is one small line tall
  // whether it floated there or is fixed there.
  inputUnderLabel: {
    marginBlockStart: typography.bodySmallLineHeight,
  },
  // The colour alone. The type is inherited from whatever renders the label,
  // which is what lets the box move it — and the transition is here so the
  // inherited change animates on the label rather than snapping.
  // A word wider than the room breaks rather than widening the page: a
  // group's label and every field's supporting line wrap. A label inside a
  // box is held to one line by `boxLabel`, which this leaves alone.
  label: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    color: colors.onSurfaceVariant,
    overflowWrap: 'anywhere',
    transitionDuration: motion.durationShort3,
    transitionProperty:
      'color, font-size, inset-block-start, letter-spacing, line-height',
    transitionTimingFunction: motion.easingStandard,
  },
  labelDisabled: {
    color: DISABLED_TEXT,
  },
  labelError: {
    color: colors.error,
  },
  // An invalid box hovered and not focused, filled or outlined.
  labelErrorHovered: {
    color: colors.onErrorContainer,
  },
  labelFocused: {
    color: colors.primary,
  },
  // An outlined box hovered and not focused: the label darkens to on surface
  // with the outline. A filled box's label keeps its colour on hover.
  labelHovered: {
    color: colors.onSurface,
  },
  // A typed number, left to right under a right-to-left page too: there the
  // bidi algorithm ran a leading minus into the line's direction, so
  // `-1234.56` was drawn as `1234.56-`. The value still sits at that line's
  // start, its right edge, which `start` no longer names once the direction
  // is left to right — hence `right` under `:dir(rtl)`, which reads the
  // page's direction rather than this property.
  //
  // Only for a value the user types. A number field's is formatted for the
  // locale, with the marks that order it in the locale's own direction, and
  // left to right moved an Arabic amount's currency sign to its other side.
  leftToRight: {
    direction: 'ltr',
    textAlign: { ':dir(rtl)': 'right', default: null },
  },
  message: {
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
    fontFamily: typography.bodySmallFont,
    fontSize: typography.bodySmallSize,
    fontWeight: typography.bodySmallWeight,
    letterSpacing: typography.bodySmallTracking,
    lineHeight: typography.bodySmallLineHeight,
    marginBlock: 0,
    overflowWrap: 'anywhere',
  },
  // The description under a disabled control or group, faded with the label
  // it explains. An error is drawn in `messageError` and keeps it.
  messageDisabled: {
    color: DISABLED_TEXT,
  },
  // Kanso's disabled content, `ink` at 38%, for a selection control's line.
  messageDisabledKanso: {
    color: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`,
  },
  messageError: {
    color: colors.error,
  },
  // Set in from the column it sits in by what a checkbox's, a radio's or a
  // switch's label is from the control beside it: `spacing.kanso2xs`, the 2px
  // of Kanso's 12 that the control's state layer does not already leave —
  // see src/control/styles.ts, which holds the label to the same step. On the
  // line rather than around it, so a line with nothing to say, out of the
  // flow and holding its live region alone, leaves the control no wider than
  // it draws.
  messageIndent: {
    marginInlineStart: spacing.kanso2xs,
  },
  // A switch's, whose track fills its layer's width and so leaves the whole
  // of Kanso's 12 to the label.
  messageIndentWide: {
    marginInlineStart: spacing.kansoMd,
  },
  // Indented to the box's own inline padding, so the message starts where
  // the value above it does rather than at the box's edge. A field whose
  // label is not in a box — a checkbox, a group — leaves it out.
  messageInset: {
    marginInline: spacing.lg,
  },
  // The line under the box: the message at the start, the counter at the
  // end, the page's 4dp under the box and 16dp between the two.
  messageLine: {
    alignItems: 'baseline',
    display: 'flex',
    gap: spacing.lg,
    marginBlockStart: spacing.xs,
    // As tall as one line of its own type whether or not it is holding
    // anything, so a message arriving does not move the field below it —
    // see `FieldMessage`, which is where the line is drawn empty.
    minBlockSize: typography.bodySmallLineHeight,
  },
  // The line with nothing to show, outside a form: out of the flow, so the
  // field ends at its control as it would without one, and so a flex gap
  // around it does not count it as a part. It stays in the document for the
  // live region inside it — see `FieldMessage`.
  messageLineCollapsed: {
    marginBlockStart: 0,
    minBlockSize: 0,
    position: 'absolute',
  },
  // The live region holding the error. Out of the flow while it is empty,
  // which is whenever the field is valid: the line is a flex row with 16dp
  // between its parts, and an empty part is still a part, so the
  // description beside it would otherwise start 16dp in.
  //
  // A flex container itself, so the error inside it is laid out as a box of
  // its own line height, as it was when it was the line's part directly. As
  // an inline span its box was the face's content area instead, whose top
  // depends on the face's metrics: level with the counter beside it under
  // one set of fonts and a pixel lower under another.
  messageRegion: {
    display: 'flex',
    position: { ':empty': 'absolute', default: null },
  },
  numeric: {
    fontFamily: typography.fontFamilyMono,
    // Amounts are read in columns and compared against each other, so the
    // digits have to be one width.
    fontVariantNumeric: 'tabular-nums',
  },
  // The outline: a fieldset over the whole box, its border in the box's
  // colour. Its padding is where the notch starts — the page's 16dp to the
  // label, less the 4dp the notch adds beside it and the border the padding
  // sits inside — and its type is the label's floated type, so an open notch
  // is exactly the label's width and starts where the label does. Left with
  // the border in it, the notch sat a pixel past the label at rest and two
  // focused.
  //
  // The padding moves with the border as focus thickens it, over the same
  // transition, so the notch stays where it is while the border grows.
  outline: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    borderColor: 'currentColor',
    borderRadius: radii.xs,
    borderStyle: 'solid',
    borderWidth: OUTLINE_WIDTH,
    boxSizing: 'border-box',
    fontFamily: typography.bodySmallFont,
    fontSize: typography.bodySmallSize,
    fontWeight: typography.bodySmallWeight,
    inset: 0,
    letterSpacing: typography.bodySmallTracking,
    margin: 0,
    minInlineSize: 0,
    paddingBlock: 0,
    paddingInline: `calc(${spacing.lg} - ${spacing.xs} - ${OUTLINE_WIDTH})`,
    pointerEvents: 'none',
    position: 'absolute',
    transitionDuration: motion.durationShort2,
    transitionProperty:
      'border-color, border-width, padding-inline-start, padding-inline-end',
    transitionTimingFunction: motion.easingStandard,
  },
  // Short of the control's own parts at the column's end, as the label is,
  // so the notch ends with a label cut short beside them — see FieldBox's
  // `endInset`.
  outlineEndInset: (paddingInlineEnd: string) => ({ paddingInlineEnd }),
  outlineFocused: {
    borderWidth: OUTLINE_FOCUSED_WIDTH,
    paddingInline: `calc(${spacing.lg} - ${spacing.xs} - ${OUTLINE_FOCUSED_WIDTH})`,
  },
  // Past a leading icon: the page's 12dp, the icon and its 16dp.
  outlineLeading: {
    paddingInlineStart: `calc(${spacing.md} + 24px + ${spacing.lg} - ${spacing.xs} - ${OUTLINE_WIDTH})`,
  },
  outlineLeadingFocused: {
    paddingInlineStart: `calc(${spacing.md} + 24px + ${spacing.lg} - ${spacing.xs} - ${OUTLINE_FOCUSED_WIDTH})`,
  },
  // The notch: the legend, holding the label's text out of sight and no
  // height of its own, so the border stays on the box's edge. The widest it
  // opens is the outline's own padding box, which is what has to stop where
  // the label's column does for a label cut short to cut a notch no longer
  // than itself.
  outlineNotch: {
    blockSize: 0,
    boxSizing: 'border-box',
    lineHeight: 0,
    maxInlineSize: '100%',
    overflow: 'hidden',
    padding: 0,
    visibility: 'hidden',
    whiteSpace: 'nowrap',
  },
  // Open, it takes the label's own 4dp on either side, so the two are the
  // same width. Closed it has none, or it would cut 8dp of outline away
  // with nothing in it.
  outlineNotchOpen: {
    paddingInline: spacing.xs,
  },
  // Short of a trailing icon: the page's 12dp, the icon and its 16dp, as
  // `outlineLeading` is at the other end, so a cut-short label's notch ends
  // with it. Like `outlineLeading`, it is laid out for the page's 24dp icon;
  // a picker's 40dp trigger in the slot leaves the notch open 16dp past the
  // ellipsis of a label cut short beside it.
  outlineTrailing: {
    paddingInlineEnd: `calc(${spacing.md} + 24px + ${spacing.lg} - ${spacing.xs} - ${OUTLINE_WIDTH})`,
  },
  outlineTrailingFocused: {
    paddingInlineEnd: `calc(${spacing.md} + 24px + ${spacing.lg} - ${spacing.xs} - ${OUTLINE_FOCUSED_WIDTH})`,
  },
  // Wrapped as the browser wraps a text area, so the two break their lines
  // at the same places.
  replica: {
    overflowWrap: 'break-word',
    visibility: 'hidden',
    whiteSpace: 'pre-wrap',
  },
  // A date or a time's segments on the value's line, laid out as a row so it
  // does not stretch to the box's height, and neither wrapped nor cut short
  // with an ellipsis: every segment on the line is a place to type, so none
  // of it can be drawn as though it were not there.
  //
  // Nor is it clipped by a field given less room than it takes. A date read
  // in part reads wrong — "11 / 18 / 2" is a year nobody chose — so the line
  // is at least as wide as its segments, and the column around it, the box
  // and the field each grow to hold it; see `column` here and `root` in
  // ./root.ts. At least its narrowest, which is what lets a range's end date
  // still wrap onto a line of its own — see DateRangePicker. A layout too
  // narrow for the field then wraps or overflows around a field that reads
  // whole. The line still clips, so the ring of a segment at its very edge
  // is cut as it was.
  segments: {
    alignItems: 'center',
    display: 'flex',
    minInlineSize: 'min-content',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
  },
  // No handle, since the page draws none; the rows scroll instead.
  textArea: {
    display: 'block',
    overflow: 'auto',
    resize: 'none',
  },
  // Growing with its text, the control never has anything to scroll.
  textAreaAutosize: {
    overflow: 'hidden',
  },
  // The press target over a box whose whole surface opens something. Drawn
  // as nothing: the box already carries the fill, the underline and the
  // focus indicator, so a second treatment here would be two for one press.
  //
  // Lifted over the rest of the box, since it comes first in it and the
  // column after it is positioned too: at the same level the later element
  // paints on top, so the column took every press and only a key opened
  // the field. Everything else in the box draws, and none of it is pressed
  // on its own.
  trigger: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    boxSizing: 'border-box',
    cursor: 'pointer',
    inset: 0,
    outlineStyle: 'none',
    padding: 0,
    position: 'absolute',
    zIndex: 1,
  },
  // A value that was chosen rather than typed. The input's type and its
  // place on the line, laid out as a row so it does not stretch to the box's
  // height, and clipped rather than wrapped — the box is one line tall. The
  // ellipsis is the element inside's to draw, Select's and ComboBox's:
  // `text-overflow` does not reach a flex container's items, so declared
  // here it would draw nothing and leave the text cut off flat.
  value: {
    alignItems: 'center',
    display: 'flex',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
  },
  // Nothing chosen yet: the placeholder's muted role, and hidden under a
  // floating label until the field is focused, exactly as an input's is.
  valuePlaceholder: {
    color: colors.onSurfaceVariant,
  },
  valuePlaceholderHidden: {
    color: 'transparent',
  },
})

// The chrome a label sitting above a group takes, rather than inside a box.
// CheckboxGroup, ChipGroup, RadioGroup, Slider and ColorSlider each wrote both
// of these out: the type override on the label, and the column its label and
// control sit in.
//
// The label is label-large, the role a field's label takes at rest, since a
// group has no box to float it in — or, over the selection family, which has
// moved to Kanso, Kanso's legend, `kansoLabel`.
//
// The two sliders compose an inline size of their own on the root, since a
// slider fills the width it is given where a group of controls does not.
const groupStyles = stylex.create({
  // Kanso's legend, `k-group__legend`, over a group of selection controls or
  // chips, and over a slider as its head: `t-label`, 13px at weight 500, in
  // `ink-muted`. A colour as well as a type, written before the disabled and
  // error colours a label takes, so those still win.
  kansoLabel: {
    color: colors.inkMuted,
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.tLabelWeight,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
  },
  label: {
    fontFamily: typography.labelLargeFont,
    fontSize: typography.labelLargeSize,
    fontWeight: typography.labelLargeWeight,
    letterSpacing: typography.labelLargeTracking,
    lineHeight: typography.labelLargeLineHeight,
  },
  root: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.xs,
  },
})

export { fieldChromeStyles, groupStyles, OUTLINE_FOCUSED_WIDTH, OUTLINE_WIDTH }
