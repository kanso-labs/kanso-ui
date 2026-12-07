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

// A host whose ripple is drawn: pressed, or fading once released. The hover
// or focus layer a release brings back steps aside until the ripple has
// faded, since the two stacked — a 12% ripple fading over an 8% hover or a
// 10% focus reached 19-21% for as long as the fade ran, which put the label
// of a button on a strongly tinted ground under 4.5:1 for that moment. Held
// back, the stack never passes the ripple's own 12%, the opacity the flat
// pressed layer draws too. The ripple's surface is the host's child, or its
// grandchild where React Aria wraps a row's content in a cell of its own —
// a List, Tree or ListBox row — so the rule reaches its host and not a host
// around it, whose own ripple is further down — see `RIPPLE_SHOWN` in
// ./ripple.ts.
//
// A gradient layer is held back through its size, which a size of nothing
// leaves unpainted, rather than through `background-image`, which the layer
// itself sets: two rules for that one property would be ordered by StyleX
// rather than by which state holds. A flat layer is an element's background
// colour, and only ever one, so it is held back through that.
const RIPPLE_DRAWN = ':has(> [data-ripple-shown], > * > [data-ripple-shown])'

// Both, as a style a layer carries beside its image.
const HELD_SIZE = { default: null, [RIPPLE_DRAWN]: '0 0' } as const

// The content colour at each opacity, as a gradient over the background.
// Constants rather than a helper's return value, since the StyleX compiler
// evaluates a template literal at module scope and not a function call.
const FOCUS = `color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoFocus} * 100%), transparent)`
const HOVER = `color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * 100%), transparent)`
const PRESSED = `color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`

// The hover and focus layers step aside while the host's ripple is drawn —
// see `RIPPLE_DRAWN`. The pressed one never meets a ripple: it is drawn only
// where none is.
const stateLayers = stylex.create({
  focused: {
    backgroundImage: {
      default: `linear-gradient(${FOCUS}, ${FOCUS})`,
      [FORCED_COLORS]: 'none',
    },
    backgroundSize: HELD_SIZE,
  },
  hovered: {
    backgroundImage: {
      default: `linear-gradient(${HOVER}, ${HOVER})`,
      [FORCED_COLORS]: 'none',
    },
    backgroundSize: HELD_SIZE,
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
// six out before; the next family's controls draw them from here. Hover and
// focus step aside while the ripple is drawn, as the gradients above do.
const controlLayers = stylex.create({
  errorFocused: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoFocus} * 100%), transparent)`,
      [RIPPLE_DRAWN]: 'transparent',
    },
  },
  errorHovered: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoHover} * 100%), transparent)`,
      [RIPPLE_DRAWN]: 'transparent',
    },
  },
  errorPressed: {
    backgroundColor: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`,
  },
  focused: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoFocus} * 100%), transparent)`,
      [RIPPLE_DRAWN]: 'transparent',
    },
  },
  hovered: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoHover} * 100%), transparent)`,
      [RIPPLE_DRAWN]: 'transparent',
    },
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
    backgroundSize: HELD_SIZE,
  },
})

export { controlLayers, pseudoLayers, stateLayers }
