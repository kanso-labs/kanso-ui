'use client'

import type { ReactNode } from 'react'

import { useDeferredValue } from 'react'
import { I18nProvider as AriaI18nProvider } from 'react-aria-components'

import { loadedMessages, messagesLoading } from './catalog'

type I18nProviderProps = {
  /** What renders in the locale. */
  children: ReactNode
  /**
   * The locale, as a BCP 47 tag. Without one, the browser's language, as React
   * Aria's own provider reads it.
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
  const deferred = useDeferredValue(locale)
  const ready = locale === undefined || loadedMessages(locale) !== undefined
  if (!ready) {
    // Starts the fetch now rather than when the first component asks; a
    // failure surfaces there, through `use()`, rather than here.
    messagesLoading(locale).catch(() => undefined)
  }

  // A locale whose words are in renders at once. One still loading renders
  // the locale before it, while React renders the new one in the background
  // and keeps it there until the words arrive. On the first render there is
  // no locale before it, so the components that need the words wait.
  return (
    <AriaI18nProvider locale={ready ? locale : deferred}>
      {children}
    </AriaI18nProvider>
  )
}

export type { I18nProviderProps }

export { I18nProvider }
