import type {
  FulfilledReactPromise,
  PendingReactPromise,
  RejectedReactPromise,
} from 'react'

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
 * A locale's words as a promise, stamped with React's `status` and `value`,
 * or `reason`, as it settles. `useMessages` reads the stamp: a component whose
 * words are in renders at once, one whose words are on their way suspends on
 * the promise, and one whose words failed to load throws the failure, once,
 * to the nearest error boundary, rather than wait on a promise that will
 * never resolve.
 */
type Words = (
  | FulfilledReactPromise<LocaleMessages>
  | PendingReactPromise<LocaleMessages>
  | RejectedReactPromise<LocaleMessages>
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
// in a locale reads the same one: the one it waited on while the words
// were loading is the one it reads once they are in. A failed load stays too,
// rejected, so no render starts it again on its own; `loadMessages` is what
// tries again.
const words = new Map<string, Words>([[DEFAULT_LOCALE, settled(enUS)]])

// What the tests swap a locale's loader for, to make one fail. Empty outside
// them.
const replaced = new Map<string, Loader>()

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
function loadedMessages(
  locale: string | undefined,
): LocaleMessages | undefined {
  const promise = words.get(wordsLocaleOf(locale))
  return promise?.status === 'fulfilled' ? promise.value : undefined
}

/**
 * Loads the library's words for a locale, so that nothing it renders in that
 * locale waits for them. Await it before rendering on the server with
 * `renderToString`, before hydrating, and before switching an app to another
 * locale. English is built in and resolves at once, as does a locale already
 * loaded.
 *
 * A load that failed — the chunk could not be fetched — is tried again here,
 * and only here: a component whose words failed throws the failure to its
 * error boundary, and an app retries by awaiting this and then resetting the
 * boundary.
 */
async function loadMessages(locale: string): Promise<void> {
  const key = wordsLocaleOf(locale)
  if (words.get(key)?.status === 'rejected') {
    words.delete(key)
  }
  await messagesLoading(locale)
}

/**
 * A locale's words, for `useMessages`: the same promise for the life of the page,
 * settled once they are in, or rejected once they have failed. It starts a
 * load only for a locale that has none.
 */
function messagesLoading(locale: string | undefined): Words {
  const key = wordsLocaleOf(locale)
  const known = words.get(key)
  if (known !== undefined) {
    return known
  }
  const load = replaced.get(key) ?? LOADERS[key]
  // wordsLocaleOf returns English, which is always known, or a key LOADERS has.
  if (load === undefined) {
    throw new Error(`kanso-ui has no words for ${key}.`)
  }
  // Each outcome is stamped here, as React stamps a promise it has seen
  // settle, so every render after it reads the outcome without waiting.
  const promise: Words = Object.assign(
    load().then(
      ({ messages }) => {
        void Object.assign(promise, { status: 'fulfilled', value: messages })
        return messages
      },
      (error: unknown) => {
        void Object.assign(promise, { reason: error, status: 'rejected' })
        throw error
      },
    ),
    { status: 'pending' as const },
  )
  words.set(key, promise)
  return promise
}

/**
 * Loads a locale's words through `loader` instead of its chunk, until the
 * function it returns is called, so a test can make a load fail. Nothing
 * outside the tests calls it.
 */
function replaceLoader(locale: string, loader: Loader): () => void {
  replaced.set(locale, loader)
  return () => {
    replaced.delete(locale)
  }
}

/**
 * The locale whose words a locale reads, as React Aria's dictionary picks it:
 * the locale itself, or else the first locale of its language, or else
 * English. `fr-CA` reads `fr-FR`, `pt` reads `pt-BR`, and `th-TH` reads
 * `en-US`. No locale, an empty one or a tag that is not one reads English.
 */
function wordsLocaleOf(locale: string | undefined): string {
  if (!locale) {
    return DEFAULT_LOCALE
  }
  if (LOCALES.includes(locale)) {
    return locale
  }
  let language = locale.split('-')[0]
  if (typeof Intl.Locale === 'function') {
    try {
      language = new Intl.Locale(locale).language
    } catch {
      return DEFAULT_LOCALE
    }
  }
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
  replaceLoader,
  wordsLocaleOf,
}
