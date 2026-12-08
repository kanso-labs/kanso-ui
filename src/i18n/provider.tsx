'use client'

import type { ReactNode } from 'react'

import { useDeferredValue } from 'react'
import {
  I18nProvider as AriaI18nProvider,
  useLocale,
} from 'react-aria-components'

import { loadedMessages, messagesLoading } from './catalog'

type I18nProviderProps = {
  /** What renders in the locale. */
  children: ReactNode
  /**
   * The locale, as a BCP 47 tag. Without one, or with an empty one, the
   * locale around it: an enclosing provider's, or else the browser's
   * language, which React Aria reads once the page has hydrated.
   */
  locale?: string
}

/**
 * Gives everything inside it a locale: the words, numbers, dates and
 * direction React Aria writes, and the library's own words. It takes React
 * Aria's `I18nProvider`'s props and does what it does, with two things added
 * for the library's words, which load a locale at a time.
 *
 * It starts loading a locale's words as it renders, so they are usually in
 * before anything needs them. And when `locale` changes to one whose words
 * have not loaded, it keeps rendering the locale it had, so the screen stays
 * as it was, whole and in one language, until they are in and it can switch.
 * Await `loadMessages(locale)` before switching to make the switch immediate.
 *
 * @example
 * ```tsx
 * await loadMessages(locale)
 * hydrateRoot(
 *   document,
 *   <I18nProvider locale={locale}>
 *     <App />
 *   </I18nProvider>,
 * )
 * ```
 */
function I18nProvider({ children, locale }: I18nProviderProps) {
  // With no locale, or an empty one, the one around it: React Aria's default,
  // the browser's language once the page has hydrated, or an enclosing
  // provider's. Resolved here rather than left to React Aria, so a default
  // that changes — the browser's language arriving after hydration — is
  // deferred like a locale passed in.
  const around = useLocale().locale
  const requested = locale === undefined || locale === '' ? around : locale
  const deferred = useDeferredValue(requested)
  const ready = loadedMessages(requested) !== undefined
  if (!ready) {
    // Starts the fetch now rather than when the first component asks. A load
    // already started, or one that failed, is left as it is: a failure
    // surfaces where a component asks for the words, and `loadMessages` is
    // what tries again.
    messagesLoading(requested).catch(() => undefined)
  }

  // A locale whose words are in renders at once. One still loading renders
  // the locale before it, while React renders the new one in the background
  // and keeps it there until the words arrive. On the first render there is
  // no locale before it, so the components that need the words wait.
  return (
    <AriaI18nProvider locale={ready ? requested : deferred}>
      {children}
    </AriaI18nProvider>
  )
}

export type { I18nProviderProps }

export { I18nProvider }
