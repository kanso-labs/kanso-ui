import type { FulfilledReactPromise, PendingReactPromise } from 'react'

import type { LocaleMessages } from './messages'

import { messages as enUS } from './locales/en-US'

// Which locale's words a page has, and how it gets the rest. English is built
// in; every other locale is a module of its own behind an `import()` written
// out in full, so a bundler sees each one and makes it a chunk a page fetches
// only when it renders in that locale. One table of every locale cost every
// page 17 KB gzipped of words it never showed, and each locale's own is about
// 1 KB.
//
// A component never renders without its words, nor with another locale's:
// `useMessages` suspends until they are in, and the library's I18nProvider
// keeps the screen it had while a locale it switches to loads. An app that
// awaits `loadMessages` before it renders, hydrates, or switches locale never
// waits at all.

type Loader = () => Promise<{ messages: LocaleMessages }>

const LOADERS: Readonly<Partial<Record<string, Loader>>> = {
  'ar-AE': async () => import('./locales/ar-AE'),
  'bg-BG': async () => import('./locales/bg-BG'),
  'cs-CZ': async () => import('./locales/cs-CZ'),
  'da-DK': async () => import('./locales/da-DK'),
  'de-DE': async () => import('./locales/de-DE'),
  'el-GR': async () => import('./locales/el-GR'),
  // Built in, and known from the start, so nothing ever calls this one.
  'en-US': async () => Promise.resolve({ messages: enUS }),
  'es-ES': async () => import('./locales/es-ES'),
  'et-EE': async () => import('./locales/et-EE'),
  'fi-FI': async () => import('./locales/fi-FI'),
  'fr-FR': async () => import('./locales/fr-FR'),
  'he-IL': async () => import('./locales/he-IL'),
  'hr-HR': async () => import('./locales/hr-HR'),
  'hu-HU': async () => import('./locales/hu-HU'),
  'it-IT': async () => import('./locales/it-IT'),
  'ja-JP': async () => import('./locales/ja-JP'),
  'ko-KR': async () => import('./locales/ko-KR'),
  'lt-LT': async () => import('./locales/lt-LT'),
  'lv-LV': async () => import('./locales/lv-LV'),
  'nb-NO': async () => import('./locales/nb-NO'),
  'nl-NL': async () => import('./locales/nl-NL'),
  'pl-PL': async () => import('./locales/pl-PL'),
  'pt-BR': async () => import('./locales/pt-BR'),
  'pt-PT': async () => import('./locales/pt-PT'),
  'ro-RO': async () => import('./locales/ro-RO'),
  'ru-RU': async () => import('./locales/ru-RU'),
  'sk-SK': async () => import('./locales/sk-SK'),
  'sl-SI': async () => import('./locales/sl-SI'),
  'sr-SP': async () => import('./locales/sr-SP'),
  'sv-SE': async () => import('./locales/sv-SE'),
  'tr-TR': async () => import('./locales/tr-TR'),
  'uk-UA': async () => import('./locales/uk-UA'),
  'zh-CN': async () => import('./locales/zh-CN'),
  'zh-TW': async () => import('./locales/zh-TW'),
}

const DEFAULT_LOCALE = 'en-US'

/** Every locale the library has words for, in order of their tags. */
const LOCALES: readonly string[] = Object.keys(LOADERS)

/**
 * A locale's words as a promise `use()` reads: once they are in, it carries
 * React's `status` and `value`, which `use()` reads before waiting, so a
 * component whose words are in renders at once rather than suspending for a
 * promise it has not seen settle.
 */
type Words = (
  | FulfilledReactPromise<LocaleMessages>
  | PendingReactPromise<LocaleMessages>
) &
  Promise<LocaleMessages>

/** A promise already settled with a locale's words. */
function settled(messages: LocaleMessages): Words {
  return Object.assign(Promise.resolve(messages), {
    status: 'fulfilled' as const,
    value: messages,
  })
}

// One promise per locale, kept for the life of the page, so that every render
// in a locale hands `use()` the same one: the one it waited on while the words
// were loading is the one it reads once they are in.
const words = new Map<string, Words>([[DEFAULT_LOCALE, settled(enUS)]])

/**
 * Forgets every locale but English, so a test can render one that has not
 * loaded. Nothing outside the tests calls it.
 */
function forgetMessages() {
  for (const key of words.keys()) {
    if (key !== DEFAULT_LOCALE) {
      words.delete(key)
    }
  }
}

/** A locale's words, once they are in; English's always are. */
function loadedMessages(locale: string): LocaleMessages | undefined {
  const promise = words.get(wordsLocaleOf(locale))
  return promise?.status === 'fulfilled' ? promise.value : undefined
}

/**
 * Loads the library's words for a locale, so that nothing it renders in that
 * locale waits for them. Await it before rendering on the server with
 * `renderToString`, before hydrating, and before switching an app to another
 * locale. English is built in and resolves at once, as does a locale already
 * loaded.
 */
async function loadMessages(locale: string): Promise<void> {
  await messagesLoading(locale)
}

/**
 * A locale's words, for `use()`: the same promise for the life of the page,
 * settled once they are in. A chunk that fails to load is forgotten, so the
 * next render asks for it again.
 */
function messagesLoading(locale: string): Words {
  const key = wordsLocaleOf(locale)
  const known = words.get(key)
  if (known !== undefined) {
    return known
  }
  const load = LOADERS[key]
  // wordsLocaleOf returns English, which is always known, or a key LOADERS has.
  if (load === undefined) {
    throw new Error(`kanso-ui has no words for ${key}.`)
  }
  const promise: Words = Object.assign(
    load().then(
      ({ messages }) => {
        // What React itself stamps on a promise it has seen settle, stamped
        // here so a render after this one reads it without waiting.
        void Object.assign(promise, { status: 'fulfilled', value: messages })
        return messages
      },
      (error: unknown) => {
        words.delete(key)
        throw error
      },
    ),
    { status: 'pending' as const },
  )
  words.set(key, promise)
  return promise
}

/**
 * The locale whose words a locale reads, as React Aria's dictionary picks it:
 * the locale itself, or else the first locale of its language, or else
 * English. `fr-CA` reads `fr-FR`, `pt` reads `pt-BR`, and `th-TH` reads
 * `en-US`.
 */
function wordsLocaleOf(locale: string): string {
  if (LOCALES.includes(locale)) {
    return locale
  }
  const language =
    typeof Intl.Locale === 'function'
      ? new Intl.Locale(locale).language
      : locale.split('-')[0]
  return (
    LOCALES.find((known) => known.startsWith(`${language}-`)) ?? DEFAULT_LOCALE
  )
}

export type { LocaleMessages }

export {
  forgetMessages,
  loadedMessages,
  loadMessages,
  LOCALES,
  messagesLoading,
  wordsLocaleOf,
}
