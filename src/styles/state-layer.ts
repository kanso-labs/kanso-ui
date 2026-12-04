import * as stylex from '@stylexjs/stylex'

import { colors, stateLayerOpacity } from '../tokens/design.tokens.stylex'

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

// The same three as flat fills, for a layer drawn as an element of its own —
// the 40dp circle Checkbox, Radio and Switch centre on their control, which
// is also the ripple's host. `ink` for every state, and `critical` for an
// invalid control, whose edge is `critical` too. Each component spelled these
// six out before; the next family's controls draw them from here.
const controlLayers = stylex.create({
  errorFocused: {
    backgroundColor: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoFocus} * 100%), transparent)`,
  },
  errorHovered: {
    backgroundColor: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoHover} * 100%), transparent)`,
  },
  errorPressed: {
    backgroundColor: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`,
  },
  focused: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoFocus} * 100%), transparent)`,
  },
  hovered: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoHover} * 100%), transparent)`,
  },
  pressed: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`,
  },
})

// A pointer that can hover: a mouse or a trackpad, not a finger. Chromium
// leaves `:hover` on whatever a touch last tapped, so inside this query a
// touch screen draws no hover layer at all.
const HOVER_CAPABLE = '@media (hover: hover)'

// The hover and focus layers keyed on pseudo-classes, for a plain element
// that is a control of its own and has no React Aria render state to read:
// an interactive Card and ListItem's button. The pressed layer is not here.
// Both hosts ripple at Kanso's 12% under a pointer and play the ripple for a
// key, so the press is drawn once, by the ripple, whichever way it is made;
// a flat `:active` layer as well stacked two 12% layers under a pointer.
//
// `:focus-visible` is written twice, bare for a keyboard and again inside
// the query: StyleX orders a rule by the sum of its conditions, so a hover
// inside the query would otherwise come after a bare focus and win while
// both held.
const pseudoLayers = stylex.create({
  hoverAndFocus: {
    backgroundImage: {
      ':focus-visible': {
        default: `linear-gradient(${FOCUS}, ${FOCUS})`,
        [FORCED_COLORS]: 'none',
        [HOVER_CAPABLE]: `linear-gradient(${FOCUS}, ${FOCUS})`,
      },
      ':hover': {
        default: null,
        [FORCED_COLORS]: 'none',
        [HOVER_CAPABLE]: `linear-gradient(${HOVER}, ${HOVER})`,
      },
      default: 'none',
    },
  },
})

export { controlLayers, pseudoLayers, stateLayers }
