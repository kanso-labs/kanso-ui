import * as stylex from '@stylexjs/stylex'

// Spelled here for the reason src/field/styles.ts records.
const FORCED_COLORS = '@media (forced-colors: active)'

// What `inherit` draws an indicator in, on the line and on the ring alike.
// Apart from ./styles.ts, which holds the line and its label row, so a pending
// button's ring brings neither along.
export const toneStyles = stylex.create({
  // Drawn on something that already carries a colour. The active indicator
  // takes the colour it inherits, and the track a quarter of it. The fill
  // repeats the forced-colours branch every tone carries, since a fill
  // written without it would replace `active`'s whole.
  inheritActive: {
    backgroundColor: { default: 'currentColor', [FORCED_COLORS]: 'Highlight' },
    stroke: { default: 'currentColor', [FORCED_COLORS]: 'Highlight' },
  },
  // The ring's track under forced colours is `CanvasText`, as its own
  // track's is — see `arcTrack` in the progress indicator.
  inheritTrack: {
    backgroundColor: 'color-mix(in srgb, currentColor 25%, transparent)',
    stroke: {
      default: 'color-mix(in srgb, currentColor 25%, transparent)',
      [FORCED_COLORS]: 'CanvasText',
    },
  },
})
