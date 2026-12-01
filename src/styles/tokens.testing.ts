import { onTestFinished } from 'vitest'

// Kanso's base draws in ink on paper with no colour of its own, so tokens that
// Material Design kept apart share one value there: `primary`, `secondary`
// and `on-surface` are all ink, the surface containers are one white, and the
// elevation shadows from level 3 up are one shadow. A test that pins which
// token a component reaches for, by comparing it with a probe painted in that
// token, then cannot tell the right one from the wrong one, and its guard that
// the two differ fails before it asserts anything.
//
// This gives each named token a value of its own on `:root` for the rest of
// the test, the way a consumer's override would, so the comparison is about
// the token again rather than about what the base happens to make it. The
// values are far apart from each other and from the base's, and are taken off
// again when the test finishes.

// How many names `valueFor` keeps apart. Its channels move by 50, -40 and 30
// a step, so the fifth name, index 4, is the last whose channels all stay in
// 0-255: from the sixth the red channel clamps at 255, and two names could
// then draw the same colour.
const MAX_APART = 5

/**
 * Gives each `--kui-*` property its own value until the test ends. A bare
 * name is a colour role, `on-surface` for `--kui-color-on-surface`.
 */
function tokensApart(...names: string[]) {
  if (names.length > MAX_APART) {
    throw new Error(
      `tokensApart takes at most ${MAX_APART} names, and was given ${names.length}: past that its colours leave the 0-255 range and clamp into each other`,
    )
  }
  const root = document.documentElement
  const properties = names.map((name) =>
    name.startsWith('--') ? name : `--kui-color-${name}`,
  )
  for (const [index, property] of properties.entries()) {
    root.style.setProperty(property, valueFor(property, index))
  }
  onTestFinished(() => {
    for (const property of properties) {
      root.style.removeProperty(property)
    }
  })
}

/** A value for the `index`th property, of the kind its family takes. */
function valueFor(property: string, index: number) {
  const colour = `rgb(${40 + index * 50}, ${200 - index * 40}, ${90 + index * 30})`
  return property.startsWith('--kui-shadow-')
    ? `${colour} 0px ${index + 1}px ${(index + 1) * 3}px 0px`
    : colour
}

export { tokensApart }
