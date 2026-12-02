import * as stylex from '@stylexjs/stylex'

import { stateLayerOpacity } from '../tokens/design.tokens.stylex'

// Kanso's state layers, drawn once for every component that has moved to
// Kanso's look, beside `focus.kansoRing`. The actions family — Button,
// IconButton, Fab and FabMenu, and the buttons inside ButtonGroup and
// SplitButton — wrote these three out once each, and every family that moves
// next draws the same ones.
//
// Each is the content colour at Kanso's `state-hover`, `state-focus` or
// `state-pressed`, 8%, 10% and 12%, laid over whatever the container is. A
// gradient from one colour to itself is how a flat colour is laid over a
// background colour rather than replacing it, so one style serves every
// container. Under forced colours the mode paints the container itself, and
// the layer steps aside.
//
// The pressed layer is the flat one, for a host whose ripple is off or has
// not started — a key held down. The ripple reaches the same opacity; see
// `rippleOpacity` in ./ripple.ts.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records.
const FORCED_COLORS = '@media (forced-colors: active)'

// The content colour at each opacity, as a gradient over the background.
// Constants rather than a helper's return value, since the StyleX compiler
// evaluates a template literal at module scope and not a function call.
const FOCUS = `color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoFocus} * 100%), transparent)`
const HOVER = `color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * 100%), transparent)`
const PRESSED = `color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`

const stateLayers = stylex.create({
  focused: {
    backgroundImage: {
      default: `linear-gradient(${FOCUS}, ${FOCUS})`,
      [FORCED_COLORS]: 'none',
    },
  },
  hovered: {
    backgroundImage: {
      default: `linear-gradient(${HOVER}, ${HOVER})`,
      [FORCED_COLORS]: 'none',
    },
  },
  pressed: {
    backgroundImage: {
      default: `linear-gradient(${PRESSED}, ${PRESSED})`,
      [FORCED_COLORS]: 'none',
    },
  },
})

export { stateLayers }
