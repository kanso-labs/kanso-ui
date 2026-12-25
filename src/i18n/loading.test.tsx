import type { ReactElement, ReactNode } from 'react'

import { queryAllByRole, waitFor, within } from '@testing-library/react'
import { Component, Suspense } from 'react'
import { useLocale } from 'react-aria-components'
import { flushSync } from 'react-dom'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToReadableStream, renderToString } from 'react-dom/server'
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { messagesFor } from '.'
import CopyField from '../components/copy-field'
import ReorderableList from '../components/reorderable-list'
import Skeleton from '../components/skeleton'
import {
  forgetMessages,
  loadedMessages,
  loadMessages,
  LOCALES,
  replaceLoader,
  wordsLocaleOf,
} from './catalog'
import { I18nProvider } from './provider'

// The library's words load a locale at a time, English built in and every
// other locale a chunk of its own. vitest.setup.ts loads every locale before a
// file runs; each test here forgets them first, so it renders a locale whose
// words are still on their way, as a page does the first time it meets one.

// The rows of the ReorderableList the switch test renders.
const ITEMS = [
  { id: 'a', label: 'First item' },
  { id: 'b', label: 'Second item' },
  { id: 'c', label: 'Third item' },
]

// The copy button's name in each locale these tests render in.
const COPY = {
  'de-DE': 'Kopieren',
  'en-US': 'Copy',
  'fr-FR': 'Copier',
  'it-IT': 'Copia',
  'ja-JP': 'コピー',
  'nl-NL': 'Kopiëren',
  'pt-BR': 'Copiar',
  'sv-SE': 'Kopiera',
}

/**
 * Every button's accessible name, as a screen reader computes it, read as the
 * copy button's name in one of the locales above. A button named with nothing,
 * or in any other words, reads as neither.
 */
function buttonNames(container: HTMLElement) {
  return queryAllByRole(container, 'button').map(
    (button) =>
      Object.values(COPY).find((name) =>
        queryAllByRole(container, 'button', { name }).includes(button),
      ) ?? 'a name in none of these locales, or none',
  )
}

/** Which locale React Aria hands the components, as they read it. */
function LocaleProbe() {
  return <output data-testid="locale">{useLocale().locale}</output>
}

function Page({ locale }: { locale: string }) {
  return (
    <I18nProvider locale={locale}>
      <LocaleProbe />
      <CopyField value="Value" />
    </I18nProvider>
  )
}

const unmounts: (() => void)[] = []

/**
 * Renders as a page does, outside `act`. Testing Library's `render` wraps a
 * render in `act`, which holds a suspended component's retry in act's own
 * queue, so a component waiting for its words never rendered once they came.
 * Each render here commits at once through `flushSync`, so a test reads what
 * the page shows first, and `waitFor` what it shows once the words are in.
 */
function render(element: ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  flushSync(() => {
    root.render(element)
  })
  unmounts.push(() => {
    root.unmount()
    container.remove()
  })
  return {
    ...within(container),
    container,
    rerender(next: ReactElement) {
      flushSync(() => {
        root.render(next)
      })
    },
  }
}

const WAITING = <p>Waiting</p>

function Waiting({ children }: { children: ReactNode }) {
  return <Suspense fallback={WAITING}>{children}</Suspense>
}

beforeEach(() => {
  forgetMessages()
})

afterEach(() => {
  for (const unmount of unmounts.splice(0)) {
    unmount()
  }
})

// The other files in this run expect every locale loaded, as the setup left
// them, and a forgotten locale would have them suspend.
afterAll(async () => {
  await Promise.all(LOCALES.map(loadMessages))
})

describe('loading the words of a locale', () => {
  it('has English built in, and nothing else until it loads', () => {
    expect(loadedMessages('en-US')).toBeDefined()
    expect(loadedMessages('de-DE')).toBeUndefined()
  })

  it('reads a locale as React Aria does: itself, its language, or English', () => {
    expect(wordsLocaleOf('de-DE')).toBe('de-DE')
    expect(wordsLocaleOf('de-AT')).toBe('de-DE')
    expect(wordsLocaleOf('fr-CA')).toBe('fr-FR')
    expect(wordsLocaleOf('pt')).toBe('pt-BR')
    expect(wordsLocaleOf('ar-EG')).toBe('ar-AE')
    expect(wordsLocaleOf('th-TH')).toBe('en-US')
    expect(wordsLocaleOf('pt-PT')).toBe('pt-PT')
    // React Aria's own lookup takes the first locale of the language, so
    // Traditional Chinese in Taiwan reads its zh-CN table, as React Aria's
    // own strings do; the two never disagree.
    expect(wordsLocaleOf('zh-Hant-TW')).toBe('zh-CN')
  })

  it('reads English for no locale, an empty one, or one that is not a tag', () => {
    expect(wordsLocaleOf(undefined)).toBe('en-US')
    expect(wordsLocaleOf('')).toBe('en-US')
    expect(wordsLocaleOf('not a tag')).toBe('en-US')
  })

  it('takes an empty locale as none, as React Aria does', () => {
    // The browser these tests run in speaks English, which is what React Aria
    // falls back to with no locale.
    const view = render(<Page locale="" />)
    expect(buttonNames(view.container)).toEqual([COPY['en-US']])
  })

  it('loads every locale it lists', async () => {
    await Promise.all(LOCALES.map(loadMessages))
    for (const locale of LOCALES) {
      expect(loadedMessages(locale)?.copy).toBeTruthy()
    }
  })

  it('never waits in English', () => {
    const view = render(<Page locale="en-US" />)
    expect(buttonNames(view.container)).toEqual([COPY['en-US']])
  })

  it('never waits in a locale with no words of its own, which reads English', () => {
    const view = render(<Page locale="th-TH" />)
    expect(buttonNames(view.container)).toEqual([COPY['en-US']])
  })

  it('renders at once in a locale loaded beforehand', async () => {
    await loadMessages('fr-CA')
    const view = render(<Page locale="fr-CA" />)
    expect(buttonNames(view.container)).toEqual([COPY['fr-FR']])
  })

  it('waits for a locale not loaded, rather than render without its words', async () => {
    const view = render(
      <Waiting>
        <Page locale="de-DE" />
      </Waiting>,
    )

    // Nothing of the page while its words are on their way: no button named
    // in English, and none named with nothing.
    expect(view.getByText('Waiting')).not.toBeNull()
    expect(buttonNames(view.container)).toEqual([])

    await waitFor(() => {
      expect(buttonNames(view.container)).toEqual([COPY['de-DE']])
    })
    expect(view.getByTestId('locale').textContent).toBe('de-DE')
  })

  it('does not wait again for a locale once loaded', async () => {
    const first = render(
      <Waiting>
        <Page locale="ja-JP" />
      </Waiting>,
    )
    await waitFor(() => {
      expect(buttonNames(first.container)).toEqual([COPY['ja-JP']])
    })

    const again = render(<Page locale="ja-JP" />)
    expect(buttonNames(again.container)).toEqual([COPY['ja-JP']])
  })
})

describe('a skeleton with a delay', () => {
  it('waits for its words as it mounts, not over the page once it draws', async () => {
    const view = render(
      <Waiting>
        <I18nProvider locale="de-DE">
          <h2>Headline</h2>
          <Skeleton delay={50} />
        </I18nProvider>
      </Waiting>,
    )
    expect(view.queryByText('Waiting')).not.toBeNull()

    // Nothing the page has drawn gives way to the fallback again.
    await view.findByRole('heading')
    let covered = false
    const observer = new MutationObserver(() => {
      covered ||= view.queryByText('Waiting') !== null
    })
    observer.observe(view.container, { childList: true, subtree: true })
    await view.findByRole('progressbar', { name: 'Wird geladen' })
    observer.disconnect()

    expect(covered).toBe(false)
  })
})

describe('switching locale', () => {
  it('switches at once to a locale loaded beforehand', async () => {
    const view = render(<Page locale="en-US" />)

    await loadMessages('it-IT')
    view.rerender(<Page locale="it-IT" />)

    expect(buttonNames(view.container)).toEqual([COPY['it-IT']])
    expect(view.getByTestId('locale').textContent).toBe('it-IT')
  })

  it('keeps the screen it had while a locale not loaded comes in', async () => {
    // No Suspense boundary anywhere: a switch that suspended would have
    // nothing to fall back to, and would blank the page.
    const view = render(<Page locale="en-US" />)

    view.rerender(<Page locale="nl-NL" />)

    // The screen it had, whole and in one language: the components still
    // read English, and every label is English's, none of them empty.
    expect(view.getByTestId('locale').textContent).toBe('en-US')
    expect(buttonNames(view.container)).toEqual([COPY['en-US']])

    await waitFor(() => {
      expect(view.getByTestId('locale').textContent).toBe('nl-NL')
    })
    expect(buttonNames(view.container)).toEqual([COPY['nl-NL']])
  })

  it('switches from one loaded locale to another not loaded the same way', async () => {
    await loadMessages('pt-BR')
    const view = render(<Page locale="pt-BR" />)

    view.rerender(<Page locale="sv-SE" />)
    expect(view.getByTestId('locale').textContent).toBe('pt-BR')
    expect(buttonNames(view.container)).toEqual([COPY['pt-BR']])

    await waitFor(() => {
      expect(buttonNames(view.container)).toEqual([COPY['sv-SE']])
    })
  })
})

/** A move the switch test has no use for. */
function ignoreMove() {}

function List({ locale }: { locale: string }) {
  return (
    <I18nProvider locale={locale}>
      <ReorderableList aria-label="Order" items={ITEMS} onMove={ignoreMove} />
    </I18nProvider>
  )
}

/**
 * How many of the page's buttons are named with one of `names`, as a screen
 * reader computes the name, against how many buttons there are.
 */
function namedFrom(container: HTMLElement, names: readonly string[]) {
  const buttons = queryAllByRole(container, 'button')
  const named = buttons.filter((button) =>
    names.some((name) =>
      queryAllByRole(container, 'button', { name }).includes(button),
    ),
  )
  return { buttons: buttons.length, named: named.length }
}

/**
 * Every name a ReorderableList of ITEMS gives its buttons in a locale whose
 * words are in: each row's handle and its two arrows.
 */
function reorderNames(locale: string) {
  const words = messagesFor(locale)
  return ITEMS.flatMap(({ label }) => [
    words.reorderHandle(label),
    words.moveUp(label),
    words.moveDown(label),
  ])
}

describe('a component with many words, across a switch', () => {
  it('never names its buttons in two languages at once', async () => {
    const english = reorderNames('en-US')
    const view = render(<List locale="en-US" />)
    expect(namedFrom(view.container, english)).toEqual({
      buttons: ITEMS.length * 3,
      named: ITEMS.length * 3,
    })

    view.rerender(<List locale="de-DE" />)
    expect(namedFrom(view.container, english)).toEqual({
      buttons: ITEMS.length * 3,
      named: ITEMS.length * 3,
    })

    await loadMessages('de-DE')
    const german = reorderNames('de-DE')
    await waitFor(() => {
      expect(namedFrom(view.container, german)).toEqual({
        buttons: ITEMS.length * 3,
        named: ITEMS.length * 3,
      })
    })
  })
})

/** What an app puts around its localised tree: an error boundary. */
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render(): ReactNode {
    return this.state.failed ? <p>Failed</p> : this.props.children
  }
}

/** A loader standing in for a chunk that cannot be fetched, counting calls. */
function failingLoader() {
  const calls = { count: 0 }
  const restore = replaceLoader('sv-SE', async () => {
    calls.count += 1
    return Promise.reject(new Error('The chunk could not be fetched.'))
  })
  return { calls, restore }
}

describe('a locale whose words fail to load', () => {
  let restoreLoader: (() => void) | undefined
  let restoreConsole: (() => void) | undefined

  beforeEach(() => {
    // React reports an error a boundary catches through console.error.
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    restoreConsole = () => {
      spy.mockRestore()
    }
  })

  afterEach(() => {
    restoreLoader?.()
    restoreConsole?.()
  })

  it('throws to its error boundary once, rather than wait or load again', async () => {
    const { calls, restore } = failingLoader()
    restoreLoader = restore

    const view = render(
      <Boundary key="first">
        <Waiting>
          <Page locale="sv-SE" />
        </Waiting>
      </Boundary>,
    )

    await waitFor(() => {
      expect(view.getByText('Failed')).not.toBeNull()
    })
    // Long enough for a render retrying on its own to have asked again.
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(calls.count).toBe(1)
    expect(buttonNames(view.container)).toEqual([])

    // Trying again is the app's: load the words, then reset the boundary.
    restore()
    await loadMessages('sv-SE')
    view.rerender(
      <Boundary key="second">
        <Waiting>
          <Page locale="sv-SE" />
        </Waiting>
      </Boundary>,
    )
    expect(buttonNames(view.container)).toEqual([COPY['sv-SE']])
  })

  it('settles a stream, which hands the boundary to the client', async () => {
    const { calls, restore } = failingLoader()
    restoreLoader = restore
    const errors: unknown[] = []

    const stream = await renderToReadableStream(
      <Waiting>
        <Page locale="sv-SE" />
      </Waiting>,
      {
        onError: (error) => {
          errors.push(error)
        },
      },
    )
    await stream.allReady
    const html = await new Response(stream).text()

    expect(errors).toHaveLength(1)
    expect(calls.count).toBe(1)
    expect(html).toContain('Waiting')
  })
})

/** What a server streams for a page, once everything in it is ready. */
async function streamed(element: ReactNode) {
  const stream = await renderToReadableStream(element)
  await stream.allReady
  return new Response(stream).text()
}

describe('rendering on the server', () => {
  it('waits in the stream for a locale not loaded', async () => {
    const html = await streamed(<Page locale="de-DE" />)
    expect(html).toContain(COPY['de-DE'])
    expect(html).not.toContain(`>${COPY['en-US']}<`)
  })

  it('renders to a string once the locale is loaded beforehand', async () => {
    await loadMessages('fr-FR')
    const html = renderToString(<Page locale="fr-FR" />)
    expect(html).toContain(COPY['fr-FR'])
  })

  it('hydrates in a locale the client has not loaded, with no mismatch', async () => {
    await loadMessages('de-DE')
    const html = renderToString(<Page locale="de-DE" />)
    // The client meets the locale for the first time.
    forgetMessages()

    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const recoverable = vi.fn<(error: unknown) => void>()
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const root = hydrateRoot(container, <Page locale="de-DE" />, {
      onRecoverableError: recoverable,
    })
    unmounts.push(() => {
      root.unmount()
      container.remove()
      spy.mockRestore()
    })

    // The server's HTML stays while the words load.
    expect(buttonNames(container)).toEqual([COPY['de-DE']])

    await waitFor(() => {
      expect(loadedMessages('de-DE')).toBeDefined()
    })
    // Past React's wait before it reveals what suspended.
    await new Promise((resolve) => setTimeout(resolve, 400))

    expect(buttonNames(container)).toEqual([COPY['de-DE']])
    expect(recoverable).not.toHaveBeenCalled()
    // React's own hydration warnings. This page also runs the server
    // renderer, which a real one never does, and React warns about two
    // renderers sharing a context; that is not what this test is about.
    expect(
      spy.mock.calls
        .map((call) => String(call[0]))
        .filter((message) => /hydrat|mismatch|did not match/iu.test(message)),
    ).toEqual([])
  })
})
