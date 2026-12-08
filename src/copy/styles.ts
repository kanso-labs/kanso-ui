import * as stylex from '@stylexjs/stylex'

// Apart from ./index.tsx so that file exports components alone, which is what
// keeps fast refresh working for it — the same arrangement `src/row` uses.

const copyStyles = stylex.create({
  // Clipped to a 1px box rather than `display: none`, which would take it out
  // of the accessibility tree along with the announcement.
  announcement: {
    blockSize: '1px',
    clipPath: 'inset(50%)',
    inlineSize: '1px',
    overflow: 'hidden',
    position: 'absolute',
    whiteSpace: 'nowrap',
  },
  // The button keeps the width its label asks for, and the value beside it
  // gives up the room instead. Both would otherwise shrink, and Button breaks
  // a label anywhere so that a long one wraps rather than overflowing, so
  // beside a value too long for the row the label broke first: "Cop" over
  // "y". The value can lose any amount of width, since it breaks anywhere
  // too, and nothing is lost by it taking another line.
  button: {
    flexShrink: 0,
  },
  // Hidden rather than absent: `visibility` keeps the box, which is what
  // reserves the room, and takes the label out of the accessibility tree so
  // the button's name is the one on show.
  labelHidden: {
    visibility: 'hidden',
  },
  // Both labels in one cell, so the button is as wide as the wider of them
  // from the start and a press swaps which one shows rather than resizing
  // the control. The button sits at the trailing end, so a width that grew
  // on press moved leftwards under the pointer that had just pressed it.
  //
  // Button does this for its own pending state — see `label` and
  // `labelPending` in src/button/styles.ts, and the comment on
  // `buttonContent` in src/button/index.tsx about a form jumping the moment
  // it is submitted. This is the same jump one step over.
  //
  // A consumer passing labels of very different lengths gets a button sized
  // to the longer one, which is the point rather than a cost.
  labels: {
    display: 'grid',
    justifyItems: 'center',
  },
  labelSlot: {
    gridArea: '1 / 1',
  },
})

export { copyStyles }
