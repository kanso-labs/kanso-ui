import * as stylex from '@stylexjs/stylex'

import { colors, stateLayerOpacity } from '../tokens/design.tokens.stylex'
import { layerVars, rippleTiming } from './state-layer.stylex'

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

// A host whose ripple is pressed, and one whose released ripple is fading.
// The hover or focus layer a release brings back is held at nothing while
// the ripple is pressed, and eases back in over the fade, so the two never
// stack: a 12% ripple fading over an 8% hover or a 10% focus reached 19-21%
// for as long as the fade ran, which put the label of a button on a strongly
// tinted ground under 4.5:1 for that moment.
//
// Both run linearly over the same 375ms, the ripple from 12% to nothing and
// the layer from nothing to its own 8% or 10%, so where the ripple covers
// the host the two together fall straight from the ripple's 12% to the
// layer's own. They never pass the 12% the flat pressed layer draws, and
// never leave the ground lighter than the layer at rest, as a layer held
// back for the whole fade did before it snapped in at the end.
//
// The ripple's surface is the host's child, or its grandchild where React
// Aria wraps a row's content in a cell of its own — a List, Tree or ListBox
// row — so the rule reaches its host and not a host around it, whose own
// ripple is further down — see `RIPPLE_SHOWN` in ./ripple.ts.
const RIPPLE_PRESSED =
  ':has(> [data-ripple-shown="pressed"], > * > [data-ripple-shown="pressed"])'
const RIPPLE_FADING =
  ':has(> [data-ripple-shown="fading"], > * > [data-ripple-shown="fading"])'

const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

// The share of its opacity a layer draws, from nothing to all of it. The
// variable is registered as a number, so it interpolates.
const returnIn = stylex.keyframes({
  from: { [layerVars.returning]: 0 },
  to: { [layerVars.returning]: 1 },
})

// What a layer carries beside its image or fill to step aside and come back.
// The variable is set to all of it by default, on every layer, so a host's
// layer never inherits the share of a host around it. Under reduced motion
// the ripple's mark goes at the release, so the layer is back at once; the
// duration is zeroed as well, for the reason src/styles/reduced-motion.test
// gives every animation.
const RETURNING = {
  animationDuration: {
    default: null,
    [RIPPLE_FADING]: { default: rippleTiming.fadeOut, [REDUCED_MOTION]: '0s' },
  },
  animationName: { default: null, [RIPPLE_FADING]: returnIn },
  animationTimingFunction: { default: null, [RIPPLE_FADING]: 'linear' },
  [layerVars.returning]: { default: 1, [RIPPLE_PRESSED]: 0 },
}

// The content colour at each opacity, as a gradient over the background.
// Constants rather than a helper's return value, since the StyleX compiler
// evaluates a template literal at module scope and not a function call. The
// hover and focus ones draw the share `RETURNING` leaves them.
const FOCUS = `color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoFocus} * ${layerVars.returning} * 100%), transparent)`
const HOVER = `color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent)`
const PRESSED = `color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`

// The hover and focus layers step aside while the host's ripple is pressed
// and come back over its fade — see `RIPPLE_PRESSED`. The pressed one never
// meets a ripple: it is drawn only where none is.
const stateLayers = stylex.create({
  focused: {
    backgroundImage: {
      default: `linear-gradient(${FOCUS}, ${FOCUS})`,
      [FORCED_COLORS]: 'none',
    },
    ...RETURNING,
  },
  hovered: {
    backgroundImage: {
      default: `linear-gradient(${HOVER}, ${HOVER})`,
      [FORCED_COLORS]: 'none',
    },
    ...RETURNING,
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
// focus step aside while the ripple is pressed and come back over its fade,
// as the gradients above do.
const controlLayers = stylex.create({
  errorFocused: {
    backgroundColor: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoFocus} * ${layerVars.returning} * 100%), transparent)`,
    ...RETURNING,
  },
  errorHovered: {
    backgroundColor: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent)`,
    ...RETURNING,
  },
  errorPressed: {
    backgroundColor: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`,
  },
  focused: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoFocus} * ${layerVars.returning} * 100%), transparent)`,
    ...RETURNING,
  },
  hovered: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent)`,
    ...RETURNING,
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
    ...RETURNING,
  },
})

// A NavigationTree row draws its ripple in a span of its cell, so the
// surface is the row's great-grandchild: the same pair, one level further
// down and only there, since a control in the row's trailing slot holds its
// own surface deeper still.
const DRAWER_PRESSED = ':has(> * > * > [data-ripple-shown="pressed"])'
const DRAWER_FADING = ':has(> * > * > [data-ripple-shown="fading"])'

// `RETURNING` on its own, for a host whose layers are drawn somewhere else:
// the older rows in src/row, which multiply their own opacity by the same
// share, take it beside their hover or focus layer — `layer` where the
// surface is the row's child or grandchild, `drawer` where it is a
// NavigationTree row's.
const returningLayer = stylex.create({
  drawer: {
    animationDuration: {
      default: null,
      [DRAWER_FADING]: {
        default: rippleTiming.fadeOut,
        [REDUCED_MOTION]: '0s',
      },
    },
    animationName: { default: null, [DRAWER_FADING]: returnIn },
    animationTimingFunction: { default: null, [DRAWER_FADING]: 'linear' },
    [layerVars.returning]: { default: 1, [DRAWER_PRESSED]: 0 },
  },
  layer: RETURNING,
})

export { controlLayers, pseudoLayers, returningLayer, stateLayers }
