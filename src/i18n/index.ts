import {
  LocalizedStringDictionary,
  LocalizedStringFormatter,
} from '@internationalized/string'
import { useLocale } from 'react-aria-components'

import { listSeparatorOf } from './list-separator'
import { MESSAGES } from './messages'

// The words the library writes itself, in the locale React Aria's
// I18nProvider sets — the same locale every other name a control announces is
// written in. Each one stands behind a prop that names it otherwise:
// `pendingLabel`, a LoadMore's `label`, `copyLabel`, `copiedLabel` and
// `selectedLabel`, a sheet handle's `aria-label`, `characterLimitLabel` and
// `characterLimitReachedLabel`, the time picker's `cancelLabel`,
// `confirmLabel`, `selectTimeLabel` and `enterTimeLabel`, the date picker's
// `cancelLabel`, `confirmLabel` and `selectDateLabel`, and a collection's
// `renderEmptyState` for its empty row, a segmented meter's `valueText` and
// `caption`, and a timeline's `nowLabel`, `earlierLabel` and `earlierCount`.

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
  /** What a carousel's next button is called. */
  nextSlide: string
  /** What a collection says when filtering leaves nothing in it. */
  noResults: string
  /** What a timeline's now mark says, with the time written, "Now, 2:15 pm". */
  now: (time: string) => string
  /** What a carousel's previous button is called. */
  previousSlide: string
  /** The modal date picker's supporting text, above the date it holds. */
  selectDate: string
  /** The time picker's headline while it shows the dial. */
  selectTime: string
  /** What a carousel calls one of its slides, as its role description. */
  slide: string
  /** A slide's name: which of how many it is, as "2 of 6". */
  slideLabel: (index: number, count: number) => string
}

const dictionary = new LocalizedStringDictionary(MESSAGES)

// One set per locale an app renders in, built the first time a component asks
// for it. Every string but the counts and the time is fixed for its locale, so
// the set holds them already formatted rather than formatting them on each
// render.
const cache = new Map<string, LibraryMessages>()

function messagesFor(locale: string): LibraryMessages {
  const cached = cache.get(locale)
  if (cached !== undefined) {
    return cached
  }

  const formatter = new LocalizedStringFormatter(locale, dictionary)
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
    nextSlide: formatter.format('nextSlide'),
    noResults: formatter.format('noResults'),
    now: (time: string) => formatter.format('now', { time }),
    previousSlide: formatter.format('previousSlide'),
    selectDate: formatter.format('selectDate'),
    selectTime: formatter.format('selectTime'),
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

/** The library's own words, in the I18nProvider's locale. */
function useMessages(): LibraryMessages {
  return messagesFor(useLocale().locale)
}

export type { LibraryMessages }

export { listSeparatorOf, messagesFor, useMessages }
