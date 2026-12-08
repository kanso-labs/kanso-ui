import type { ReactElement, ReactNode } from 'react'

import { queryAllByRole, waitFor, within } from '@testing-library/react'
import { Suspense } from 'react'
import { useLocale } from 'react-aria-components'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { renderToReadableStream, renderToString } from 'react-dom/server'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'

import CopyField from '../components/copy-field'
import {
  forgetMessages,
  loadedMessages,
  loadMessages,
  LOCALES,
  wordsLocaleOf,
} from './catalog'
import { I18nProvider } from './provider'

// The library's words load a locale at a time, English built in and every
// other locale a chunk of its own. vitest.setup.ts loads every locale before a
// file runs; each test here forgets them first, so it renders a locale whose
// words are still on their way, as a page does the first time it meets one.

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
})
