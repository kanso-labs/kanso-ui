import type { Variables } from '@internationalized/string'

import { useLocale } from 'react-aria-components'

import type { LocaleMessages } from './catalog'
import type { LibraryMessage } from './messages'

import { loadedMessages, loadMessages, messagesLoading } from './catalog'
import { listSeparatorOf } from './list-separator'

// The words the library writes itself, in the locale React Aria's I18nProvider
// sets — the same locale every other name a control announces is written in.
// Each one stands behind a prop that names it otherwise: `pendingLabel`, a
// LoadMore's `label`, `copyLabel`, `copiedLabel` and `selectedLabel`, a code
// block's `aria-label` or `label`, a sheet handle's `aria-label`,
// `characterLimitLabel` and `characterLimitReachedLabel`, the time picker's
// `cancelLabel`, `confirmLabel`, `selectTimeLabel` and `enterTimeLabel`, the
// date picker's `cancelLabel`, `confirmLabel` and `selectDateLabel`, and a
// collection's `renderEmptyState` for its empty row, a segmented meter's
// `valueText` and `caption`, a timeline's `nowLabel`, `earlierLabel` and
// `earlierCount`, and a reorderable list's `instructions` and `labels`, and a
// text field's `showPasswordLabel`. A one-time code's error has no prop of its
// own: the call site's `validate` runs before it, and its message is shown
// instead.

type LibraryMessages = {
  /** What a search view's back button is called. */
  back: string
  /**
   * The time picker's and the modal date picker's action that closes it and
   * keeps the value it had.
   */
  cancel: string
  /** What a carousel calls itself, as its role description. */
  carousel: string
  /** The limit on a field's length, in words, for a count of characters. */
  characterLimit: (count: number) => string
  /** What a field announces once its length reaches its limit. */
  characterLimitReached: string
  /**
   * The error under a one-time code that is not yet its length in digits,
   * "Enter the 6-digit code".
   */
  codeDigits: (count: number) => string
  /**
   * What a code block is called while its lines run past its edge and it is
   * a region a keyboard scrolls, unless it has a label of its own.
   */
  codeSample: string
  /**
   * The time picker's and the modal date picker's action that closes it and
   * keeps the value picked.
   */
  confirm: string
  copied: string
  copy: string
  /**
   * What a copy field says when the clipboard refused it and the value has
   * been selected for the reader to copy themselves.
   */
  copySelected: string
  /** How many of a count there are, as a segmented meter says "2 of 4". */
  countOf: (part: number, count: number) => string
  /** How many done rows a timeline's earlier part holds, as "5 done". */
  doneCount: (count: number) => string
  /**
   * What a bottom sheet's drag handle is called, while it is a button that
   * moves the sheet between its snap points.
   */
  dragHandle: string
  /** What a timeline calls the part of it before now. */
  earlier: string
  /** The time picker's headline while it takes a time typed. */
  enterTime: string
  /**
   * The mark after a compact field's label, inside its box, before its value:
   * the colon in "Sort: Newest", in the locale's own spacing and width.
   */
  labelSeparator: string
  /** How many are late, as a segmented meter says "1 late". */
  late: (count: number) => string
  loading: string
  loadingMore: string
  /** What a reorderable list's down button is called, for a row's name. */
  moveDown: (name: string) => string
  /** What a reorderable list's up button is called, for a row's name. */
  moveUp: (name: string) => string
  /** What a carousel's next button is called. */
  nextSlide: string
  /** What a collection says when filtering leaves nothing in it. */
  noResults: string
  /** What a timeline's now mark says, with the time written, "Now, 2:15 pm". */
  now: (time: string) => string
  /** What a carousel's previous button is called. */
  previousSlide: string
  /**
   * The mark between an unavailable button's label and the reason it gives,
   * with the locale's own spacing: the " · " in "Search · Needs a
   * connection".
   */
  reasonSeparator: string
  /** What a reorderable list's drag handle is called, for a row's name. */
  reorderHandle: (name: string) => string
  /** What every handle of a reorderable list is described by. */
  reorderInstructions: string
  /**
   * What a reorderable list announces once a row has moved, or gone back,
   * for its name and its position written as `reorderPosition` writes it.
   */
  reorderMoved: (name: string, position: string) => string
  /** The word after a lifted row's position, "3 of 5 · moving". */
  reorderMoving: string
  /**
   * A row's place in a reorderable list, "3 of 5". Its own message rather
   * than a meter's `countOf`, which four locales write as a quantity, "3
   * items out of 5", where a row's place wants an ordinal, "the 3rd of 5".
   */
  reorderPosition: (position: number, count: number) => string
  /** A reorderable list's status line while the keyboard moves a row. */
  reorderStatusKeyboard: (name: string, position: string) => string
  /** A reorderable list's status line while a pointer drags a row. */
  reorderStatusPointer: (name: string, position: string) => string
  /**
   * What a reorderable list says to a screen reader's own press on a handle,
   * which does not pick the row up, for the row's name.
   */
  reorderUseArrows: (name: string) => string
  /** The modal date picker's supporting text, above the date it holds. */
  selectDate: string
  /** The time picker's headline while it shows the dial. */
  selectTime: string
  /**
   * What a text field's password toggle is called. The name stays as the
   * toggle turns on and off, since its `aria-pressed` is what says which.
   */
  showPassword: string
  /** What a carousel calls one of its slides, as its role description. */
  slide: string
  /** A slide's name: which of how many it is, as "2 of 6". */
  slideLabel: (index: number, count: number) => string
}

// One set per locale an app renders in, built the first time a component asks
// for it once the locale's words are in. Every string but the counts and the
// time is fixed for its locale, so the set holds them already formatted rather
// than formatting them on each render.
const cache = new Map<string, LibraryMessages>()

/** Writes one message of a locale's words, with what it is counted by. */
function formatterOf(words: LocaleMessages) {
  return {
    format(key: LibraryMessage, variables?: Variables) {
      const message = words[key]
      return typeof message === 'function' ? message(variables) : message
    },
  }
}

/**
 * The library's words in a locale whose words are in, as `loadedMessages`
 * has them. A locale not loaded yet throws: `useMessages` is what waits.
 */
function messagesFor(locale: string): LibraryMessages {
  const cached = cache.get(locale)
  if (cached !== undefined) {
    return cached
  }
  const words = loadedMessages(locale)
  if (words === undefined) {
    throw new Error(
      `kanso-ui's words for ${locale} have not loaded: await loadMessages('${locale}') first.`,
    )
  }

  const formatter = formatterOf(words)
  const numbers = new Intl.NumberFormat(locale)
  const rules = new Intl.PluralRules(locale)
  const messages = {
    back: formatter.format('back'),
    cancel: formatter.format('cancel'),
    carousel: formatter.format('carousel'),
    characterLimit: (count: number) =>
      formatter.format('characterLimit', {
        count: numbers.format(count),
        rule: rules.select(count),
      }),
    characterLimitReached: formatter.format('characterLimitReached'),
    codeDigits: (count: number) =>
      formatter.format('codeDigits', {
        count: numbers.format(count),
        rule: rules.select(count),
      }),
    codeSample: formatter.format('codeSample'),
    confirm: formatter.format('confirm'),
    copied: formatter.format('copied'),
    copy: formatter.format('copy'),
    copySelected: formatter.format('copySelected'),
    // A part out of a count in words, "2 of 4", for a meter's value. It is
    // its own message rather than the carousel's "2 of 6", which six locales
    // write in figures, "2/6", a form a screen reader reads as a fraction or
    // a date. `whole` is the count as a number, for the locales that look up
    // a case of it — see `outOf` in messages.ts.
    countOf: (part: number, count: number) =>
      formatter.format('countOf', {
        count: numbers.format(count),
        part: numbers.format(part),
        whole: count,
      }),
    doneCount: (count: number) =>
      formatter.format('doneCount', {
        count: numbers.format(count),
        rule: rules.select(count),
      }),
    dragHandle: formatter.format('dragHandle'),
    earlier: formatter.format('earlier'),
    enterTime: formatter.format('enterTime'),
    labelSeparator: formatter.format('labelSeparator'),
    late: (count: number) =>
      formatter.format('late', {
        count: numbers.format(count),
        rule: rules.select(count),
      }),
    loading: formatter.format('loading'),
    loadingMore: formatter.format('loadingMore'),
    moveDown: (name: string) => formatter.format('moveDown', { name }),
    moveUp: (name: string) => formatter.format('moveUp', { name }),
    nextSlide: formatter.format('nextSlide'),
    noResults: formatter.format('noResults'),
    now: (time: string) => formatter.format('now', { time }),
    previousSlide: formatter.format('previousSlide'),
    reasonSeparator: formatter.format('reasonSeparator'),
    reorderHandle: (name: string) =>
      formatter.format('reorderHandle', { name }),
    reorderInstructions: formatter.format('reorderInstructions'),
    reorderMoved: (name: string, position: string) =>
      formatter.format('reorderMoved', { name, position }),
    reorderMoving: formatter.format('reorderMoving'),
    reorderPosition: (position: number, count: number) =>
      formatter.format('reorderPosition', {
        count: numbers.format(count),
        part: numbers.format(position),
        whole: count,
      }),
    reorderStatusKeyboard: (name: string, position: string) =>
      formatter.format('reorderStatusKeyboard', { name, position }),
    reorderStatusPointer: (name: string, position: string) =>
      formatter.format('reorderStatusPointer', { name, position }),
    reorderUseArrows: (name: string) =>
      formatter.format('reorderUseArrows', { name }),
    selectDate: formatter.format('selectDate'),
    selectTime: formatter.format('selectTime'),
    showPassword: formatter.format('showPassword'),
    slide: formatter.format('slide'),
    slideLabel: (index: number, count: number) =>
      formatter.format('slideLabel', {
        count: numbers.format(count),
        index: numbers.format(index),
      }),
  }
  cache.set(locale, messages)
  return messages
}

/**
 * The library's own words, in the I18nProvider's locale. While a locale's
 * words are still loading the component suspends, rather than render a label
 * empty or in another language: on the server the stream waits for them, a
 * hydrating page keeps the server's HTML, and a locale the library's
 * I18nProvider switches to keeps the screen it had until they are in.
 */
function useMessages(): LibraryMessages {
  const { locale } = useLocale()
  // Suspends while the words are on their way by throwing the promise, as
  // Suspense has always allowed, rather than through `use()`: under a test's
  // `act`, React counts every `use()` as a wait, even of a promise already
  // settled, so a synchronous render stopped committing at once and a
  // ComboBox's chosen option was missing from it. A throw is made only when
  // there is something to wait for, so a loaded locale is a plain read.
  const words = messagesLoading(locale)
  if (words.status === 'rejected') {
    throw words.reason
  }
  if (words.status === 'pending') {
    // oxlint-disable-next-line only-throw-error -- Suspense's protocol.
    throw words
  }
  return messagesFor(locale)
}

export type { LibraryMessages }

export { listSeparatorOf, loadMessages, messagesFor, useMessages }
