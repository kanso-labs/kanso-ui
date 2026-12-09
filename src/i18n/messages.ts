import type { LocalizedString } from '@internationalized/string'

// The words the library writes itself and React Aria has no message for: the
// pending ring's name, a collection's loading-more row and its empty row,
// CopyField's button and its announcement, what a code block that scrolls is
// called, a bottom sheet's drag handle, a field's character limit and the
// announcement that it has been reached, the mark after a compact field's
// label, a search view's back button, what a carousel calls itself, its slides
// and its two buttons, the time picker's two headlines and two actions, the
// date picker's modal headline, and a segmented meter's count, "2 of 4", and
// how many of it are late, and a timeline's now mark and the disclosure over
// its earlier part, and a reorderable list's handle, its two move buttons, its
// instructions, a row's place in it, its "moving" mark, what it says while a
// row moves and after, and what it says to a screen reader's press on a
// handle, and a text field's password toggle and the error under a one-time
// code that is not its length in digits, and the mark between an unavailable
// button's label and its reason.
// Everything else a control says comes from React Aria's own tables, so these
// are the strings the library has to carry.
//
// One module per locale React Aria ships, under ./locales, so a locale it
// localises reads here too. Each is a chunk of its own, so a page loads the
// words of the locale it renders in rather than all 34: see ./catalog.ts,
// which also falls back as React Aria's dictionary does, from a regional
// locale to its language and then to English, so `fr-CA` reads French and a
// locale no module has reads English. This module holds what they share: the
// names of the messages and the two helpers that build the counted ones.
//
// The translations were drafted for this table rather than taken from a
// translation service, and each one wants a native speaker's eye before it is
// trusted; a call site can always pass its own words through the prop beside
// each one.

type LibraryMessage =
  | 'back'
  | 'cancel'
  | 'carousel'
  | 'characterLimit'
  | 'characterLimitReached'
  | 'codeDigits'
  | 'codeSample'
  | 'confirm'
  | 'copied'
  | 'copy'
  | 'copySelected'
  | 'countOf'
  | 'doneCount'
  | 'dragHandle'
  | 'earlier'
  | 'enterTime'
  | 'labelSeparator'
  | 'late'
  | 'loading'
  | 'loadingMore'
  | 'moveDown'
  | 'moveUp'
  | 'nextSlide'
  | 'noResults'
  | 'now'
  | 'previousSlide'
  | 'reasonSeparator'
  | 'reorderHandle'
  | 'reorderInstructions'
  | 'reorderMoved'
  | 'reorderMoving'
  | 'reorderPosition'
  | 'reorderStatusKeyboard'
  | 'reorderStatusPointer'
  | 'reorderUseArrows'
  | 'selectDate'
  | 'selectTime'
  | 'showPassword'
  | 'slide'
  | 'slideLabel'

/** One locale's words: every message the library writes, in that locale. */
type LocaleMessages = Record<LibraryMessage, LocalizedString>

type PluralForms = Partial<
  Record<Intl.LDMLPluralRule, (count: string) => string>
> & { other: (count: string) => string }

/**
 * A segmented meter's "2 of 4", and a reorderable list row's place, for a
 * language whose "of four" is a case of the number rather than a word beside
 * it — Finnish's "neljästä", Estonian's "neljast", Turkish's "dörtte" — where
 * a figure would need a case ending a screen reader cannot say. The forms run
 * from one to eight, the most segments a meter draws, and are looked up by
 * the whole count; past them the message falls back to figures, "2/9". No
 * meter reaches that, but a list of more than eight rows does.
 */
function outOf(
  forms: readonly string[],
  write: (part: string, of: string) => string,
): LocalizedString {
  return (args) => {
    const whole = Number(args?.whole)
    const of =
      Number.isInteger(whole) && whole >= 1 && whole <= forms.length
        ? forms[whole - 1]
        : undefined
    return of === undefined
      ? `${args?.part}/${args?.count}`
      : write(String(args?.part), of)
  }
}

/**
 * A message that takes the count's form from the plural rule it falls under.
 * The caller hands over the count already written in the locale's digits and
 * the rule `Intl.PluralRules` gave it, since the formatter's own plural and
 * number helpers are not part of its public API.
 */
function plural(forms: PluralForms): LocalizedString {
  const byRule = new Map(Object.entries(forms))
  return (args) => {
    const count = String(args?.count ?? '')
    const form = byRule.get(String(args?.rule ?? 'other')) ?? forms.other
    return form(count)
  }
}

export type { LibraryMessage, LocaleMessages }

export { outOf, plural }
