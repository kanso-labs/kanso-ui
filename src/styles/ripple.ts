import * as stylex from '@stylexjs/stylex'

import { stateLayerOpacity } from '../tokens/design.tokens.stylex'
import { rippleTiming } from './state-layer.stylex'

const FORCED_COLORS = '@media (forced-colors: active)'

// Growth and opacity are two independent mechanisms. Growth (width/height/
// transform) is driven imperatively via the Web Animations API in
// useRipple, decoupled from press/release timing so it always plays out
// over a fixed duration. Opacity is what this file owns — toggled by the
// `pressed` class — with a fast fade-in and a slower fade-out, so a quick
// tap still reads as a deliberate, visible ripple rather than a flicker.
//
// None of the three timings below is a motion token, and that is deliberate
// rather than an oversight predating them. The fade pair is the asymmetry
// the paragraph above describes: 105ms in against 375ms out, hand-tuned as
// a ratio to each other, and neither lands on the scale (105ms is near
// durationShort1's 100ms; 375ms sits between durationMedium3 and
// durationLong1). Snapping either to its nearest token would flatten a
// tuned asymmetry into two arbitrary values, and adding tokens to fit would
// make a scale that documents itself as three bands of three describe this
// component instead. `linear` is likewise not on the easing scale, and
// belongs off it — a fade to and from a state layer wants no acceleration,
// which is why every curve in the token set is the wrong answer here.
//
// These three are now the only ripple timings off the scale. Everything
// useRipple drives from JS is a token, read through src/tokens/values
// because element.animate() and setTimeout both reject the StyleX form.
//
// The gradient's soft edge (a currentColor disc fading to transparent over
// its outer 30-35%, capped at 70px) replaces a hard-edged circle so the
// ripple blends into the surface rather than looking like a solid dot.
//
// `closest-side` + a plain circular box means no `border-radius` is needed
// on the ripple itself — the gradient's own shape reads as a circle.

/**
 * How long a released ripple takes to fade, which useRipple also counts down
 * to know when the ripple has stopped being drawn — see `RIPPLE_SHOWN`. The
 * stylesheet's copy is `rippleTiming.fadeOut` in ./state-layer.stylex.ts,
 * since the compiler reads a constant across files from there alone.
 */
const FADE_OUT_MS = 375

/**
 * The attribute useRipple puts on its surface for as long as the ripple is
 * drawn: `pressed` from the press until the release, then `fading` until its
 * fade has run. A host's hover and focus layers step aside while their host
 * holds a pressed surface, and ease back in over the fade, so a ripple fading
 * over the layer a release brings back never stacks the two past the
 * ripple's own opacity, and never leaves the ground lighter than the layer —
 * see `stateLayers` in ./state-layer.ts.
 */
const RIPPLE_SHOWN = 'data-ripple-shown'

const styles = stylex.create({
  press: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    backgroundImage: `radial-gradient(closest-side, currentColor max(calc(100% - 70px), 65%), transparent 100%)`,
    left: 0,
    opacity: 0,
    position: 'absolute',
    top: 0,
    transformOrigin: 'center',
    transitionDuration: rippleTiming.fadeOut,
    transitionProperty: 'opacity',
    transitionTimingFunction: 'linear',
  },
  // The fade-in alone. How far it fades in is the host's: see
  // `rippleOpacity` below.
  pressed: {
    transitionDuration: '105ms',
  },
  // Fills and clips to the host via `inset: 0` + `border-radius: inherit`,
  // so the host only needs to be a positioning context (`position:
  // relative`) — no other setup required.
  surface: {
    borderRadius: 'inherit',
    display: { default: 'block', [FORCED_COLORS]: 'none' },
    inset: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
    position: 'absolute',
  },
})

// The opacity a press reaches, which the host picks rather than this file, so
// a family moving to Kanso takes Kanso's pressed layer without moving every
// other family's with it. `standard` is the state-layer scale the rest of the
// library presses at, 10%. `kanso` is Kanso's, 12%, which is what the actions
// family draws its flat pressed layer at too, so a press reads the same with
// the ripple on and with it off.
const opacity = stylex.create({
  kanso: { opacity: stateLayerOpacity.kansoPressed },
  standard: { opacity: stateLayerOpacity.pressed },
})

/** Which pressed opacity a host's ripple reaches. */
type RippleOpacity = keyof typeof opacity

export type { RippleOpacity }
export {
  FADE_OUT_MS as RIPPLE_FADE_OUT_MS,
  RIPPLE_SHOWN,
  opacity as rippleOpacity,
  styles as rippleStyles,
}
