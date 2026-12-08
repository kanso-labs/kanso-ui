import * as stylex from '@stylexjs/stylex'

// How much of its own opacity a hover or focus layer draws while a ripple is
// on its host: none while the ripple is pressed, rising to all of it over the
// ripple's fade — see `RIPPLE_PRESSED` in ./state-layer.ts.
//
// A typed variable, which registers it as a `<number>` with `@property`, so
// an animation interpolates it rather than flipping it at the half-way mark.
// It is animated rather than transitioned because a transition is named in
// `transition-property`, which Button, Checkbox, Radio, Switch and the rest
// already set for their own fills: one more name there would have replaced
// theirs. A `.stylex.ts` module, since SegmentedControl reads it too, and
// this is the one place the StyleX compiler resolves a variable from across
// files. Where `@property` is not supported, in Firefox before 128 and Safari
// before 16.4, the unregistered variable animates discretely: the return flips
// at half-way, and for the second half of the fade the ink reaches about 13.5%
// on hover and 15.4% on focus. Nothing breaks.
const layerVars = stylex.defineVars({
  returning: stylex.types.number(1),
})

// How long a released ripple takes to fade, as CSS: the ripple's own opacity
// transition, and the hover or focus layer easing back in under it. Spelled
// once here for every stylesheet that names it, and once in JavaScript as
// `RIPPLE_FADE_OUT_MS` in ./ripple.ts, which useRipple counts down; the
// ripple's tests hold the two to the same length.
const rippleTiming = stylex.defineConsts({
  fadeOut: '375ms',
})

export { layerVars, rippleTiming }
