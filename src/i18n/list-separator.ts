// What a locale writes between the items of a list it has not finished: its
// comma, or the joining word where it has no comma. It is the middle literal of
// a three-item `conjunction` list in the `narrow` style. Neither shorter route
// does. A two-item list joins with the locale's word for "and" in most locales,
// "2 of 4 and 1 late", and the `unit` style joins with a bare space in English,
// "2 of 4 1 late", and with nothing at all in Japanese. Where `Intl.ListFormat`
// is missing, or a locale's list has no literal between its items, it is ", ".
// Kept per locale, as `messagesFor` keeps its messages, so a page of meters
// asks once. A segmented meter joins its count and how many are late with it,
// "2 of 4, 1 late", and a timeline its fold's title and count, "Earlier, 5
// done".
const separators = new Map<string, string>()

function listSeparatorOf(locale: string) {
  const known = separators.get(locale)
  if (known !== undefined) {
    return known
  }
  const separator =
    typeof Intl.ListFormat === 'function'
      ? (new Intl.ListFormat(locale, { style: 'narrow', type: 'conjunction' })
          .formatToParts(['0', '1', '2'])
          .find((part) => part.type === 'literal')?.value ?? ', ')
      : ', '
  separators.set(locale, separator)
  return separator
}

export { listSeparatorOf }
