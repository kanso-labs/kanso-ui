// The three families the tokens name first, so Storybook, and every
// screenshot taken of it, draws in Kanso's faces rather than the browser's
// fallbacks. Each is the family's variable font, its whole weight axis in one
// file, from the @fontsource-variable packages, so Vite bundles the files and
// the preview requests nothing from a third party. They are devDependencies
// and nothing under src imports this file, so no consumer receives a font:
// the README leaves loading them to the app.
//
// Those packages name a family `<Family> Variable`, which no token names, so
// the faces are registered here under the names the tokens give them, through
// the FontFace API rather than a stylesheet, which the library keeps out of
// everything but src/styles.css. Latin alone, as the stories' copy is.
import flex from '@fontsource-variable/roboto-flex/files/roboto-flex-latin-wght-normal.woff2'
import mono from '@fontsource-variable/roboto-mono/files/roboto-mono-latin-wght-normal.woff2'
import serif from '@fontsource-variable/roboto-serif/files/roboto-serif-latin-wght-normal.woff2'

// Each family with the range of its weight axis.
const FACES = [
  ['Roboto Flex', flex, '100 1000'],
  ['Roboto Mono', mono, '100 700'],
  ['Roboto Serif', serif, '100 900'],
] as const

for (const [family, url, weight] of FACES) {
  const face = new FontFace(family, `url(${url}) format('woff2')`, {
    display: 'swap',
    weight,
  })

  document.fonts.add(face)
  void face.load()
}
