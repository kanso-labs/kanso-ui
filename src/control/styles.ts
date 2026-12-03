import * as stylex from '@stylexjs/stylex'

import {
  colors,
  motion,
  radii,
  spacing,
  stateLayerOpacity,
  typography,
} from '../tokens/design.tokens.stylex'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// The row a selection control draws, shared by Checkbox, Switch and Radio.
// Each wrote it out in full: the two-column grid, the body-large label with
// its disabled and read-only fades, the messages cell under the text, and the
// cursors the control takes in those two states. Switch's own comment already
// said it drew "the two-column grid the checkbox uses" while keeping a second
// copy, so the coupling was recorded in prose rather than in code — the same
// thing src/field and src/row were extracted to stop.
//
// The set is closed at three. React Aria Components has no fourth component
// drawing this row, and CheckboxGroup is a container rather than a control.
// What this is worth is that the three cannot drift apart, and that the
// repository's own convention — a style more than one component draws lives
// beside src/components, not inside it — holds here too.
//
// Two things deliberately stay with each component.
//
// The state layers are three different shapes rather than one shape with
// three sets of key names. Checkbox carries an `error` key Radio has no
// equivalent for, Checkbox's pressed set inverts its own key names, and
// Switch deliberately does not invert at all. One style keyed on a `marked`
// boolean would have to encode an error branch one caller uses, an inversion
// another uses, and a documented non-inversion for the third, which costs a
// reader more than the three short `stylex.create` calls it would replace.
//
// And the disc's colour, which each component composes after `disc`, though
// under Kanso all three draw their layer in `ink`.
//
// **The row is Kanso's** (its `k-check`, `k-radio` and `k-switch`): the label
// in `t-body`, 15px on 20px, in `ink`, 12px after the control, on a row at
// least 48px tall, and the whole row is the target. Disabled, the label is
// `ink` at Kanso's 38%. The control keeps Material Design's 40px state layer
// round it, which Kanso's states guide takes over as its own: the layer is
// what a hover, a focus and a press paint, and the 20px box, ring or the
// switch's track sits in its middle. That layer leaves 10px either side of a
// 20px box, so the label holds the other 2px of Kanso's 12 as its padding,
// `spacing.kanso2xs`; the switch, whose track fills its layer's width, adds
// the 10px itself.
// The two sizes the checkbox, radio button and switch pages each give, and
// the decision the three of them share.
//
// Every one of those pages lists them as separate measurements — a 40dp state
// layer and a 48dp target — and all three components here recorded the pair in
// their header comments while drawing only the first. The target is what the
// pages ask a press to reach, so it is drawn: `disc` carries a transparent
// `::before` that reaches the 4dp either side, taking the press because a
// pseudo-element is part of the element it belongs to. A lone control moves
// nothing, since that box is out of flow — the alternative, a 48dp disc,
// would have grown every form in every consuming app by 8dp a row.
//
// A group's rows are the exception, and `stack` is how. Rows on the 40dp
// pitch of their layers put each target 8dp into the next row's, and the
// later row is painted over the earlier, so a press on the bottom of one
// row's visible layer went to the row below it. The pages ask that a target
// not overlap its neighbour, so a group spaces its rows by the 8dp the two
// sizes differ by, and the targets meet edge to edge on a 48dp pitch.
//
// Switch composes neither of these. Its track is its own 52 by 40, so it
// carries the same `::before` in its own file, over the one axis that is
// short.
//
// The layer is also what the label centres its first line on, and the two
// have to agree: a disc resized without the label following it would put the
// control off its own label again, which is the drift this row already had
// once. The target is deliberately not in that sum — a label centred on an
// invisible box would sit 4dp below the disc a reader can see.
//
// Literals rather than `sizing.controlSm` and `controlMd`, which happen to
// hold the same two numbers. Those are steps of the control scale, spent on
// button heights; these are one page's state layer and one page's target, and
// a consumer resizing their buttons should not move either.
const LAYER_SIZE = '40px'
const TARGET_SIZE = '48px'

/** How far the target reaches past the layer on each side: 4dp. */
const TARGET_REACH = `calc((${LAYER_SIZE} - ${TARGET_SIZE}) / 2)`

/** The room two targets need between their layers to meet without overlap. */
const TARGET_GAP = `calc(${TARGET_SIZE} - ${LAYER_SIZE})`

const controlStyles = stylex.create({
  // The cursors the control itself takes. The label has its own pair, since
  // the two are separate elements in the grid.
  controlDisabled: {
    cursor: 'not-allowed',
  },
  controlReadOnly: {
    cursor: 'default',
  },
  // The 40dp state layer, and the 48dp target drawn around it — see the two
  // constants above for why the pages give both and why only one is visible.
  // Switch has none of this: its track is 52 by 40 and carries the layer
  // itself.
  disc: {
    '::before': {
      content: '""',
      inset: TARGET_REACH,
      position: 'absolute',
    },
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    alignItems: 'center',
    backgroundColor: 'transparent',
    blockSize: LAYER_SIZE,
    borderRadius: radii.circle,
    boxSizing: 'border-box',
    cursor: 'pointer',
    display: 'flex',
    flexShrink: 0,
    inlineSize: LAYER_SIZE,
    justifyContent: 'center',
    position: 'relative',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'background-color',
    transitionTimingFunction: motion.easingStandard,
  },
  // The label's column is `minmax(0, 1fr)` rather than `1fr`, whose
  // automatic minimum is the longest word in it: an email address, a URL or
  // a German compound held the column at its own width and widened the page.
  // The field shrinks below its content for the same reason, as a flex item
  // in a horizontal group.
  //
  // No gap between the columns: the label and the messages carry the 8dp as
  // padding instead. A gap belongs to the grid rather than to either cell, so
  // the 4dp of it the target does not reach took no press at all, between a
  // control and the label that names it.
  field: {
    alignItems: 'start',
    boxSizing: 'border-box',
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    minInlineSize: 0,
  },
  // Breaks inside a word that is wider than the column, and only there, so
  // ordinary words stay whole. Not hyphenated: the words that need it are as
  // often an address or a URL as a compound, and a hyphen drawn inside an
  // address reads as part of it.
  label: {
    boxSizing: 'border-box',
    color: colors.ink,
    cursor: 'pointer',
    fontFamily: typography.tBodyFont,
    fontSize: typography.tBodySize,
    fontWeight: typography.tBodyWeight,
    // Centres the label's first line on the 40dp control, whether the label
    // is one line or wraps to several. Half of whatever the disc has spare
    // over the line it sits beside, rather than a step of the spacing scale:
    // a scheme with a longer body line left the control sitting above the
    // middle of its own label when this was a fixed step.
    //
    // A padding rather than a centred 40dp cell, which would centre the
    // whole label instead of its first line and so drop a wrapping one's
    // first line below the disc.
    //
    // A body line taller than the target has no room to centre in, and the
    // declaration falls away to nothing.
    letterSpacing: typography.tBodyTracking,
    lineHeight: typography.tBodyLineHeight,
    minInlineSize: 0,
    overflowWrap: 'anywhere',
    paddingBlock: `calc((${LAYER_SIZE} - ${typography.tBodyLineHeight}) / 2)`,
    // The 2px of Kanso's 12 between the control and the text that the layer
    // does not already leave, held by the label so a press there toggles the
    // control — see `field` and the header.
    paddingInlineStart: spacing.kanso2xs,
  },
  // `GrayText` under forced colours, which greys the native input but not
  // the label beside it: without it a disabled label was drawn as an enabled
  // one. Kanso's disabled content, `ink` at 38%, over whatever is behind it.
  labelDisabled: {
    color: {
      default: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`,
      [FORCED_COLORS]: 'GrayText',
    },
    cursor: 'not-allowed',
  },
  labelReadOnly: {
    cursor: 'default',
  },
  // A switch's label, beside a track that fills its layer's width: the whole
  // of Kanso's 12, in the label, so a press there still flips the switch.
  labelWide: {
    paddingInlineStart: spacing.kansoMd,
  },
  // The second column of the grid, so a message lines up under the label
  // rather than under the control.
  //
  // The 2px the label is held off the control by is the message line's own
  // here, `messageIndent` in src/field/styles.ts, rather than a padding on
  // this column, so a reason under a control lines up with its label. The
  // line is out of the flow while it has nothing to say, and a padding is
  // not: a checkbox with no label of its own, as a list row's selection
  // checkbox is, drew an empty column after its 40dp control and pushed the
  // row's text that much further from it.
  messages: {
    boxSizing: 'border-box',
    gridColumnStart: 2,
    minInlineSize: 0,
    overflowWrap: 'anywhere',
  },
  // A group's options, one under another on the 48dp pitch of their targets
  // rather than the 40dp of their layers — see `TARGET_GAP`. A group laid
  // along a line keeps the same gap between the lines it wraps onto.
  stack: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: TARGET_GAP,
  },
})

export { controlStyles }
