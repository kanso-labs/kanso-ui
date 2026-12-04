import * as stylex from '@stylexjs/stylex'

import {
  colors,
  radii,
  sizing,
  spacing,
  typography,
} from '../tokens/design.tokens.stylex'

// Kanso's field, `k-field`, as its TextField and Select pages draw it. Two
// of its metrics are not on the spacing scale, so each is written once here
// from the steps it sits between: the 6px between the label, the box and the
// line under it, and the 14px of padding inside the box.
const GAP = `calc(${spacing.kansoXs} + ${spacing.kanso2xs})`
const PADDING = `calc(${spacing.kansoMd} + ${spacing.kanso2xs})`

// The box's border, 1px at rest and 2px with an error, and the padding inside
// it less whatever the border took past its resting pixel. Kanso's page grows
// the border into the box, which is `border-box` and so keeps its height, but
// moved the value and the icons a pixel inward as the error arrived and back
// as it cleared. Taking that pixel off the padding keeps them still, so only
// the border changes.
const BORDER = '1px'
const BORDER_ERROR = '2px'
// Constants rather than a helper's return value, since the StyleX compiler
// evaluates a template literal at module scope and not a function call.
const PADDING_ERROR = `calc(${PADDING} - 1px)`
// Kanso pins an icon 12px from the box's outer edge, over the border, so
// the padding beside it is 12px less the border, whichever border is drawn.
const ICON_PADDING = `calc(${spacing.kansoMd} - ${BORDER})`
const ICON_PADDING_ERROR = `calc(${spacing.kansoMd} - ${BORDER_ERROR})`

// Above and below the value's line, what is left of Kanso's 48px once the
// line and the border have theirs: 13px around a 20px line. The box takes its
// height from the line rather than holding a number of its own, so content
// that runs to a second line — a date range's end date, wrapped — grows it
// by that line rather than spilling out of it, and a scheme that moves the
// control height or the body line moves the box with it.
const PADDING_BLOCK = `calc((${sizing.kansoControlLg} - ${typography.tBodyLineHeight}) / 2 - ${BORDER})`
const PADDING_BLOCK_ERROR = `calc((${sizing.kansoControlLg} - ${typography.tBodyLineHeight}) / 2 - ${BORDER_ERROR})`
// The same at Kanso's compact density, around the same 20px line in a 40px
// box: 9px, and 8px with an error's border — see ./density.ts.
const PADDING_BLOCK_COMPACT = `calc((${sizing.kansoControlMd} - ${typography.tBodySmallLineHeight}) / 2 - ${BORDER})`
const PADDING_BLOCK_COMPACT_ERROR = `calc((${sizing.kansoControlMd} - ${typography.tBodySmallLineHeight}) / 2 - ${BORDER_ERROR})`

// The chrome's styles. Apart from the parts in ./index.tsx so that file
// exports components alone, which is what keeps fast refresh working for it —
// the same reason ./root.ts gives for the root style beside it.
//
// The anatomy is Kanso's TextField page: the label above the box in
// `t-label` and `ink-muted`, always visible; the box, a `radius-md` container
// on `surface` with a 1px `outline` border, 48px tall; the value in `t-body`
// and `ink`, the placeholder in `ink-muted`; and the line under it in
// `t-caption`, the hint in `ink-muted` or the error in `critical`, after the
// `error` icon.
//
// The states are the page's too. Hover changes only the cursor. Focus is a
// 2px `focus-ring` ring 1px outside the box and an `ink` border, on every
// focus, since typing goes there — `focus.kansoFieldRing` in
// src/styles/focus.ts. An error is a 2px `critical` border with the message
// and its icon, never the colour alone: the border's width, the icon's shape
// and the words each say it without the red. Disabled fades the content to
// `ink` at 38% and the border to `ink` at 12%, as every family on Kanso fades
// a control, from src/styles/kanso-disabled.ts. Read-only, which Kanso's
// pages leave out, draws the box on `surface-sunken`, the recess Kanso gives
// a field that takes no typing (the search pill's fill), with the border
// left at 3:1 since the value can still be focused and selected.
//
// None of it moves. Kanso's field has no motion, so the box, the label and
// the line under it change between states at once, and reduced motion has
// nothing to take away.
//
// The box is a row: an icon slot at either end, if the field has one, and the
// control's column between them. The page's icons are 20px, `ink-muted` at
// the start and `ink` at the end, 12px in from the box's edge and 12px from
// the text.
const fieldChromeStyles = stylex.create({
  // Text before or after the value on its line, in the value's type and
  // `ink-muted`, which the column hands down.
  affix: {
    flexShrink: 0,
    fontFamily: typography.tBodyFont,
    fontSize: typography.tBodySize,
    fontWeight: typography.tBodyWeight,
    letterSpacing: typography.tBodyTracking,
    lineHeight: typography.tBodyLineHeight,
    whiteSpace: 'nowrap',
  },
  // The control's line, holding the affixes beside it, 2px apart.
  affixLine: {
    alignItems: 'baseline',
    display: 'flex',
    gap: spacing.kanso2xs,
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
  // The box, `k-field__input`. Its border is the field's boundary, `outline`
  // at 3:1 or more against the box and the page in every scheme, and a
  // border rather than a shadow so forced colours keeps it; the mode paints it
  // in its own text colour. The ring is `focus.kansoFieldRing`, applied
  // beside this.
  //
  // A surface that `outline` does not clear 3:1 against names its own
  // boundary colour through `--field-outline-color`: a vibrant `Toolbar`'s
  // primary container is one, where `outline` came to 2.8:1 in light.
  box: {
    alignItems: 'center',
    backgroundColor: colors.kansoSurface,
    borderColor: {
      ':focus-within': colors.ink,
      default: `var(--field-outline-color, ${colors.outline})`,
    },
    borderRadius: radii.kansoMd,
    borderStyle: 'solid',
    borderWidth: BORDER,
    boxSizing: 'border-box',
    // The whole box focuses its control — see FieldBox — so the whole box
    // says it takes text.
    cursor: 'text',
    display: 'flex',
    gap: spacing.kansoMd,
    paddingBlock: PADDING_BLOCK,
    paddingInlineEnd: PADDING,
    paddingInlineStart: PADDING,
    // What `trigger` is positioned against: a box whose whole surface opens
    // something covers itself with one press target rather than leaving its
    // padding dead.
    position: 'relative',
  },
  // A text area's box: Kanso's 96px at least, twice its field.
  boxArea: {
    minBlockSize: `calc(2 * ${sizing.kansoControlLg})`,
  },
  // The same at the compact density: twice its 40px.
  boxAreaCompact: {
    minBlockSize: `calc(2 * ${sizing.kansoControlMd})`,
  },
  // Kanso's compact field, `kui-sizing-kanso-control-md`: 40px rather than
  // 48px, from the same 20px line, so the box is still as tall as its line
  // and its padding make it. Applied after the error's, which it restates
  // for the thicker border.
  boxCompact: {
    paddingBlock: PADDING_BLOCK_COMPACT,
  },
  boxCompactError: {
    paddingBlock: PADDING_BLOCK_COMPACT_ERROR,
  },
  // Disabled: the pointer says so, and the border takes
  // `kansoDisabled.borderContainerGray` beside this, Kanso's disabled
  // container and `GrayText` under forced colours, which a box — a `Group`,
  // a div — would not get from the mode on its own. Without it the boundary
  // a disabled field draws is the one an editable field draws.
  boxDisabled: {
    cursor: 'not-allowed',
  },
  // The error's border: 2px in `critical`, focused or not. Focus keeps the
  // ring, so a focused invalid field still says both.
  boxError: {
    borderColor: colors.critical,
    borderWidth: BORDER_ERROR,
    paddingBlock: PADDING_BLOCK_ERROR,
  },
  // What `:focus-within` draws on the border, for a box whose field holds
  // focus outside it — see FieldBox's `isFocused`.
  boxFocused: {
    borderColor: colors.ink,
  },
  // The paddings beside an icon rather than text, each 12px less the border
  // drawn, so the icon stays 12px from the box's outer edge as an error
  // thickens the border. One style per side and state, so the two sides
  // stay apart as StyleX merges them.
  boxLeading: {
    paddingInlineStart: ICON_PADDING,
  },
  boxLeadingError: {
    paddingInlineStart: ICON_PADDING_ERROR,
  },
  // A box that takes its height from the control inside it, a token field's
  // or a date range's: Kanso's 48px at least, holding its control at the
  // top, each line after the first adding its own height. The block padding
  // is the single line's, so one line sits where a text field's does.
  boxMultiline: {
    alignItems: 'flex-start',
    minBlockSize: sizing.kansoControlLg,
  },
  // A text area's, `k-field__input` as a text area: 12px above and below
  // the text, as Kanso's page pads it, and less the pixel an error's border
  // takes. `boxArea` holds it to Kanso's 96px.
  boxMultilineArea: {
    paddingBlock: spacing.kansoMd,
  },
  boxMultilineAreaError: {
    paddingBlock: `calc(${spacing.kansoMd} - ${BORDER_ERROR} + ${BORDER})`,
  },
  boxMultilineCompact: {
    minBlockSize: sizing.kansoControlMd,
  },
  boxPaddedError: {
    paddingInlineEnd: PADDING_ERROR,
    paddingInlineStart: PADDING_ERROR,
  },
  boxReadOnly: {
    backgroundColor: colors.surfaceSunken,
  },
  boxTrailing: {
    paddingInlineEnd: ICON_PADDING,
  },
  boxTrailingError: {
    paddingInlineEnd: ICON_PADDING_ERROR,
  },
  // A box whose whole surface opens something: Select's pointer, the hand,
  // as Kanso's Select page asks.
  boxTrigger: {
    cursor: 'pointer',
  },
  // The control's column. Its colour is the affixes', which have none of
  // their own. Not positioned, so a part a field lays over the box — a
  // number field's stacked steppers — is placed against the box itself.
  //
  // Around a date or a time's segments it is never narrower than they are —
  // see `segments`.
  column: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    flexGrow: 1,
    minInlineSize: {
      ':has(> [data-field-segments])': 'min-content',
      default: 0,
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
  // A field's label above its box, `k-field__label`: `t-label`, 13px at
  // weight 500, 6px over the box.
  fieldLabel: {
    display: 'block',
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.tLabelWeight,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
    marginBlockEnd: GAP,
  },
  // An icon slot: Kanso's 20px icon, `ink-muted` at the start, centred on the
  // line it sits beside. An icon drawn in `em` follows the slot's size.
  //
  // The slot is one line of the value tall, whatever it holds, and centres
  // it: a 20px icon fills it, and a button in it — a 32px clear button, a
  // picker's trigger — reaches out into the box's padding evenly above and
  // below rather than making the box taller than the 48px its line makes.
  icon: {
    alignItems: 'center',
    blockSize: typography.tBodyLineHeight,
    color: colors.inkMuted,
    display: 'flex',
    flexShrink: 0,
    fontSize: sizing.kansoIconMd,
    justifyContent: 'center',
  },
  // Kanso's leading icon, `k-field__lead`: the text starts 44px inside the
  // border, so 13px past the icon — the box's 12px gap and the border's
  // pixel the icon's padding gave up.
  iconLeading: {
    marginInlineEnd: BORDER,
  },
  // Kanso's trailing icon, `k-field__trail`, is `ink`: Select's chevron, the
  // one the page draws. The text ends as far before it as it starts after a
  // leading one.
  iconTrailing: {
    color: colors.ink,
    marginInlineStart: BORDER,
  },
  // In a compact multi-line box, the label and the column beside it share a
  // baseline, so the label sits on the first line of what it names rather
  // than at the box's top: a token's pill is taller than the line, and
  // "Tags:" sat above the words on the pills beside it. The box's icons and
  // trigger keep to its top.
  inlineBaseline: {
    alignSelf: 'baseline',
  },
  // What holds a compact field's label and its colon, inside its box before
  // the value: `t-body-small` in `ink-muted`, beside the value's `ink`, on one
  // line, and
  // never the part that gives way — the value's column shrinks and cuts its
  // text short instead.
  inlineLabel: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    flexShrink: 0,
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.tBodySmallWeight,
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
    // The box's gap is 12px, which set the value a word's width apart from
    // its own label; 4px after the colon reads as one phrase.
    marginInlineEnd: `calc(${spacing.kansoXs} - ${spacing.kansoMd})`,
    whiteSpace: 'nowrap',
  },
  // The control itself, `k-field__input`'s type and colours on a bare
  // element inside the box.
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
    // `ink-muted`, opaque: Firefox draws a placeholder at half opacity unless
    // told otherwise, which took it under 4.5:1.
    '::placeholder': {
      color: colors.inkMuted,
      opacity: 1,
    },
    backgroundColor: 'transparent',
    borderWidth: 0,
    boxSizing: 'border-box',
    color: colors.ink,
    cursor: 'inherit',
    fontFamily: typography.tBodyFont,
    fontSize: typography.tBodySize,
    fontWeight: typography.tBodyWeight,
    inlineSize: '100%',
    letterSpacing: typography.tBodyTracking,
    lineHeight: typography.tBodyLineHeight,
    // The box around the control draws the focus ring, so a second ring
    // around the control inside it would be two focus treatments for one
    // focus.
    outlineStyle: 'none',
    padding: 0,
    // A placeholder wider than the control ends in an ellipsis rather than
    // mid-glyph, which is where a translated one lands first. An input's
    // value does the same once focus leaves it, and scrolls to the caret
    // while it has focus; the other elements this style reaches either wrap
    // or are flex containers, which the property does not reach.
    textOverflow: 'ellipsis',
  },
  // The control's type at Kanso's compact density, `t-body-small`, 14px on
  // the same 20px line: what the density page gives a control on the web.
  // Applied to whatever carries `input`, and to an affix beside it.
  inputCompact: {
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.tBodySmallWeight,
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
  },
  // The colour alone; the type is the variant's — see `fieldLabel` and
  // `groupStyles`. A word wider than the room breaks rather than widening
  // the page: Kanso's label wraps rather than being cut off, so a long or
  // translated one stays whole.
  label: {
    color: colors.inkMuted,
    overflowWrap: 'anywhere',
  },
  // An invalid group's legend, in `critical` beside the controls' own
  // `critical` edges. A field's label above its box stays `ink-muted`, as
  // Kanso's TextField page draws it: the box's border and the message are
  // what change.
  labelError: {
    color: colors.critical,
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
  // The line under a field, `k-field__help`: `t-caption`, 12px, in
  // `ink-muted`.
  message: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    fontFamily: typography.tCaptionFont,
    fontSize: typography.tCaptionSize,
    fontWeight: typography.tCaptionWeight,
    letterSpacing: typography.tCaptionTracking,
    lineHeight: typography.tCaptionLineHeight,
    marginBlock: 0,
    overflowWrap: 'anywhere',
  },
  // The error, `k-field--error .k-field__help`: `critical` at weight 500,
  // after the `error` icon. The weight is `t-label`'s, the 500 Kanso's page
  // gives it, since `t-caption` has no stronger step.
  messageError: {
    alignItems: 'flex-start',
    color: colors.critical,
    display: 'flex',
    fontWeight: typography.tLabelWeight,
    gap: spacing.kansoXs,
  },
  // Kanso's small icon, 16px, centred on the message's first line.
  messageErrorIcon: {
    blockSize: sizing.kansoIconSm,
    flexShrink: 0,
    inlineSize: sizing.kansoIconSm,
    marginBlock: `calc((${typography.tCaptionLineHeight} - ${sizing.kansoIconSm}) / 2)`,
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
  // The line under the box: the message at the start, the counter at the
  // end, 16px between the two, and 4px under the group of controls it
  // follows — see `messageUnderBox` for a field's.
  //
  // Aligned at the top rather than on a baseline: the error's first item is
  // its icon, whose baseline is its bottom edge, which dropped the counter
  // and grew the line. The message and the counter are both `t-caption`, so
  // their tops share a line as their baselines did.
  messageLine: {
    alignItems: 'flex-start',
    display: 'flex',
    gap: spacing.kansoLg,
    marginBlockStart: spacing.kansoXs,
    // As tall as one line of its own type whether or not it is holding
    // anything, so a message arriving does not move the field below it —
    // see `FieldMessage`, which is where the line is drawn empty.
    minBlockSize: typography.tCaptionLineHeight,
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
  // The line under a valid compact field's box, which a bar has no room for:
  // out of the flow and clipped to nothing, the way React Aria's
  // `VisuallyHidden` draws, so the description is still in the field's
  // `aria-describedby`. An invalid field's line is drawn. See ./density.ts.
  messageLineHidden: {
    blockSize: '1px',
    borderWidth: 0,
    clipPath: 'inset(50%)',
    inlineSize: '1px',
    marginBlockStart: 0,
    marginInline: '-1px',
    minBlockSize: 0,
    overflow: 'hidden',
    padding: 0,
    position: 'absolute',
    whiteSpace: 'nowrap',
  },
  // The live region holding the error. Out of the flow while it is empty,
  // which is whenever the field is valid: the line is a flex row with 16px
  // between its parts, and an empty part is still a part, so the
  // description beside it would otherwise start 16px in.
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
  // Under a field's box: Kanso's 6px, the same as above the box, and level
  // with the box's edge, where the label above it starts too.
  messageUnderBox: {
    marginBlockStart: GAP,
  },
  numeric: {
    fontFamily: typography.fontFamilyMono,
    // Amounts are read in columns and compared against each other, so the
    // digits have to be one width.
    fontVariantNumeric: 'tabular-nums',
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
  // Beside a compact field's label, the first segment's own inline padding
  // set its digits further from the colon than an input's text sits, about
  // 8px against 4px. The line is pulled back by that padding, so a date or a
  // time reads "Date: mm / dd / yyyy" with the same 4px as "Sort: Newest".
  // Moved rather than given a negative margin: the field is sized to its
  // min-content, and a margin taken off it narrowed that by the same 2px,
  // which wrapped a DateRangePicker's line onto two.
  //
  // The padding taken back is what a focused segment's fill covers, so the
  // first segment's fill starts 2px after the colon, against the 4px before
  // the literal after it. Kept on purpose: the digits sit where every other
  // compact field's value does, and the fill never reaches the colon.
  // Keeping the fill 4px clear would put the digits 6px out, and starting
  // the fill at the digits would set them against its rounded corner.
  segmentsCompact: {
    insetInlineStart: `calc(-1 * ${spacing.xxs})`,
    position: 'relative',
  },
  // Kanso's text area: the person can drag it taller, and the rows scroll
  // until they do.
  textArea: {
    display: 'block',
    overflow: 'auto',
    resize: 'vertical',
  },
  // Growing with its text, the control never has anything to scroll, and
  // nothing to drag.
  textAreaAutosize: {
    overflow: 'hidden',
    resize: 'none',
  },
  // The press target over a box whose whole surface opens something. Drawn
  // as nothing: the box already carries the border and the focus ring, so a
  // second treatment here would be two for one press.
  //
  // Lifted over the rest of the box, since it comes first in it and the
  // column after it is positioned too: at the same level the later element
  // paints on top, so the column took every press and only a key opened
  // the field. Everything else in the box draws, and none of it is pressed
  // on its own.
  //
  // It reaches over the resting border, so the whole 48px box opens the
  // field rather than the 46px inside the border; it draws nothing, so the
  // reach shows only as a press that works.
  trigger: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    boxSizing: 'border-box',
    cursor: 'pointer',
    inset: `calc(-1 * ${BORDER})`,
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
  // Nothing chosen yet: the placeholder's `ink-muted`, as an input's is.
  valuePlaceholder: {
    color: colors.inkMuted,
  },
})

// The chrome a label sitting above a group takes, rather than above a box.
// CheckboxGroup, ChipGroup, RadioGroup, Slider and ColorSlider each wrote both
// of these out: the type override on the label, and the column its label and
// control sit in.
//
// The label is Material Design's label-large over ColorSlider, which has not
// moved to Kanso, and Kanso's legend, `kansoLabel`, over the selection family,
// which has.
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

export { fieldChromeStyles, groupStyles }
