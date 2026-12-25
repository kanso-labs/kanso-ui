import * as stylex from '@stylexjs/stylex'

// Where a masking carousel draws an item, as the two lengths its styles are
// written from: how far along the text it is moved from where its track lays
// it out, and how much of it is masked off each side.
//
// Typed variables, which registers each as a `<length>` with `@property`, so
// the scroll-driven animation that moves an item interpolates them. The
// animation names the variables rather than `translate` and `clip-path`; the
// component's header says why. A `.stylex.ts` module, since that is the one
// place StyleX defines a variable.
const placementVars = stylex.defineVars({
  inset: stylex.types.length('0px'),
  shift: stylex.types.length('0px'),
})

export { placementVars }
