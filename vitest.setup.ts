import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'

import { loadMessages, LOCALES } from './src/i18n/catalog'

// Where the StyleX plugin serves the stylesheet it assembles from the rules it
// collected while transforming modules.
const STYLEX_CSS_PATH = '/virtual:stylex.css'

const STYLEX_STYLE_ID = 'kanso-stylex-test'

// StyleX reaches the page asynchronously under the dev server. The plugin puts
// a <link> to the endpoint above in the document head, plus a runtime module
// that re-fetches it whenever a newly transformed module contributes rules —
// and a spec's modules are transformed only once its page has already loaded,
// so the rules for the component under test arrive over that refresh rather
// than with the document. A computed style read before it lands describes an
// unstyled element, which is why assertions on colours, sizes and widths
// failed under CI's parallel load and passed when a file ran on its own.
//
// Collection has transformed everything the file imports by the time this
// runs, so one fetch here returns the finished stylesheet, and a <style> takes
// effect the moment its text is set. Every rule is then present before the
// first assertion rather than shortly after it. Fetching is what removes the
// race — nothing here waits for the plugin's own refresh to catch up.
beforeAll(async () => {
  const response = await fetch(`${STYLEX_CSS_PATH}?t=${Date.now()}`, {
    cache: 'no-store',
  })
  if (!response.ok) {
    throw new Error(
      `StyleX stylesheet: GET ${STYLEX_CSS_PATH} answered ${response.status}.`,
    )
  }

  // An empty answer is not a failure. The plugin assembles this stylesheet
  // from the rules collected while transforming the modules the current spec
  // imports, so a spec that imports nothing styled — src/styles/merge.test.ts
  // tests a pure function — legitimately has none to collect. A spec that does
  // import styled modules has had them transformed by collection before this
  // runs, so an empty answer cannot happen there.
  const css = await response.text()
  if (css.trim() === '') {
    return
  }

  const style =
    document.getElementById(STYLEX_STYLE_ID) ?? document.createElement('style')
  style.id = STYLEX_STYLE_ID
  style.textContent = css
  document.head.append(style)
})

// The library's words load a locale at a time, and a component whose locale
// has not loaded suspends until it has. Loading every locale before the first
// test is what lets a test render in any locale and read its words at once;
// src/i18n/loading.test.tsx forgets them again to test the wait itself.
beforeAll(async () => {
  await Promise.all(LOCALES.map(loadMessages))
})

// Testing Library only auto-cleans when the runner exposes `afterEach` as a
// global, which this project does not, so an un-unmounted tree would leak into
// the next test.
afterEach(() => {
  cleanup()
})
