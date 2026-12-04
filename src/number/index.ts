import { isRTL } from 'react-aria'

// How the library writes a number: Currency's amounts and Figure's figures.
// Both format through Intl, swap its hyphen-minus for a true minus sign, and
// carry the locale they formatted in and its direction, so the two agree on
// every character they draw. Moved here out of Currency when Figure joined
// it, unchanged, so Currency writes what it wrote before.

// U+2212 MINUS SIGN, not the U+002D hyphen Intl actually emits. The hyphen is
// a typographic stand-in: it is narrower than the plus it pairs with and does
// not sit on the same optical centre as the digits, which shows up as a
// wobbling column the moment amounts are stacked.
const MINUS_SIGN = '−'

type CurrencyDisplay = 'code' | 'name' | 'narrowSymbol' | 'symbol'

type CurrencyNotation = 'compact' | 'standard'

type CurrencySignDisplay = 'always' | 'auto' | 'never'

// Constructing an Intl.NumberFormat resolves the locale, loads the currency's
// data and builds the pattern; formatToParts on one already built skips all
// three, which measures about ten times cheaper per value. An instance is
// stateless once constructed, so one can be shared across every component
// asking for the same options.
//
// What this saves is a mount and a changing amount, not an idle re-render:
// the React Compiler already memoises the call below on the props it reads,
// so a component re-rendered with the same props never reaches here.
// That cache belongs to one component instance and counts `value` among its
// keys, which leaves two cases it cannot cover — a column of rows, where every
// instance has a cache of its own and each builds a formatter, and a single
// amount that ticks, where each new value misses.
//
// Unbounded on purpose. The keys are the option sets an app actually uses —
// its locales times its currencies times the handful of sign, display,
// notation and digit settings it writes — so the map settles at that size
// rather than growing with renders or with values.
//
// A request the runtime rejects is cached too, under its own key, as the
// fallback it resolved to, so a bad pair costs one failed construction rather
// than one a render.
const formatters = new Map<string, ResolvedFormat>()

/**
 * A formatter, the locale it formats in and that locale's direction, and the
 * currency code written beside its number when it is the decimal fallback for
 * a code the runtime rejected.
 */
type ResolvedFormat = {
  code: null | string
  direction: 'ltr' | 'rtl'
  formatter: Intl.NumberFormat
  locale: string
}

// formatToParts rather than a replace over the formatted string, so only the
// sign is substituted. A blind replace would also hit a hyphen inside a
// locale's currency name or grouping, and locales that wrap negatives in
// parentheses have no minus to swap at all — both of which this leaves alone.
function formatCurrency(value: number, options: FormatOptions) {
  const { code, direction, formatter, locale } = formatterFor(options)
  const parts = formatter.formatToParts(value)
  const amount = parts
    .map((part) => (part.type === 'minusSign' ? MINUS_SIGN : part.value))
    .join('')
  return {
    direction,
    locale,
    // Whether every digit shown is a zero, which is what the tone reads
    // rather than the raw value: the two never saw the same number before.
    shownAsZero: parts.every(
      (part) =>
        (part.type !== 'integer' && part.type !== 'fraction') ||
        /^0+$/.test(part.value),
    ),
    text: code === null || code === '' ? amount : `${amount} ${code}`,
  }
}

// The sign each setting asks Intl for. `negative` and `exceptZero` are the
// forms that leave a zero bare, which `auto` and `always` do not: they put a
// minus on any negative input, and a plus on any positive one, including
// those that round to a displayed zero.
const SIGN_DISPLAY = {
  always: 'exceptZero',
  auto: 'negative',
  never: 'never',
} as const satisfies Record<
  CurrencySignDisplay,
  Intl.NumberFormatOptions['signDisplay']
>

// What the plain number shows when a currency code is rejected and the call
// site gave no digit count: two places, as most currencies have.
const TWO_PLACES = { maximumFractionDigits: 2, minimumFractionDigits: 2 }

/** Everything that decides how a plain number is written, value aside. */
type DecimalOptions = {
  fallbackLocale: string
  locale: string
  maximumFractionDigits: number | undefined
  minimumFractionDigits: number | undefined
  sign: CurrencySignDisplay
}

/** Everything that decides how an amount is written, value aside. */
type FormatOptions = {
  currency: string
  currencyDisplay: CurrencyDisplay | undefined
  fallbackLocale: string
  locale: string
  maximumFractionDigits: number | undefined
  minimumFractionDigits: number | undefined
  notation: CurrencyNotation | undefined
  sign: CurrencySignDisplay
}

// A component that only shows an amount must not take the page down with it,
// and `new Intl.NumberFormat` throws for a malformed locale (`xx_YY`, an
// empty string), for a currency code that is not one (`xx`, `US`), and for a
// digit count out of range or below the minimum it is paired with. Valid
// input takes exactly the path it always did; the rest falls back. A locale
// the runtime rejects gives way to the provider's. A currency code it rejects
// gives way to the plain number in that locale with the code written after
// it, so the amount still reads and what was wrong with it stays visible.
// Digit counts it rejects are dropped for the currency's own.
//
// Nothing is logged: the library writes to the console nowhere, and a
// warning an app cannot turn off is not its to emit.
function formatterFor(options: FormatOptions) {
  const {
    currency,
    currencyDisplay,
    fallbackLocale,
    locale,
    maximumFractionDigits,
    minimumFractionDigits,
    notation,
    sign,
  } = options
  // JSON over an array cannot make two option sets share a key, whatever a
  // rejected locale or code holds. The digit counts go in as strings, since
  // JSON writes a count left out and one that is not a number alike.
  const key = JSON.stringify([
    locale,
    currency,
    sign,
    fallbackLocale,
    currencyDisplay,
    notation,
    String(minimumFractionDigits),
    String(maximumFractionDigits),
  ])
  const cached = formatters.get(key)
  if (cached) {
    return cached
  }

  // The locale the amount is written in, which is the one its `lang` and
  // `dir` name. React Aria's `isRTL` is what the provider's own direction
  // comes from, so an amount in the provider's locale and the page around it
  // agree.
  const usable = [locale, fallbackLocale].find(isLocale) ?? 'en-US'
  const written = {
    direction: isRTL(usable) ? 'rtl' : 'ltr',
    locale: usable,
  } as const
  const signDisplay = SIGN_DISPLAY[sign]
  const digits = { maximumFractionDigits, minimumFractionDigits }
  const asCurrency = {
    currency,
    currencyDisplay,
    notation,
    signDisplay,
    style: 'currency',
  } as const
  // In order: everything asked for; the plain number with the code after it,
  // for a code the runtime rejects; and each again without the digit counts,
  // for counts it rejects. The plain number shows two places unless the
  // call site gave a count, as a currency with minor units does.
  const attempts: [null | string, Intl.NumberFormatOptions][] = [
    [null, { ...asCurrency, ...digits }],
    [
      currency,
      {
        notation,
        signDisplay,
        ...(maximumFractionDigits === undefined &&
        minimumFractionDigits === undefined
          ? TWO_PLACES
          : digits),
      },
    ],
    [null, asCurrency],
  ]
  for (const [code, attempt] of attempts) {
    const formatter = formatterOrNull(usable, attempt)
    if (formatter !== null) {
      const resolved = { code, formatter, ...written }
      formatters.set(key, resolved)
      return resolved
    }
  }
  const resolved = {
    code: currency,
    formatter: new Intl.NumberFormat(usable, { ...TWO_PLACES, signDisplay }),
    ...written,
  }
  formatters.set(key, resolved)
  return resolved
}

// A formatter for the options, or null where the runtime rejects them.
function formatterOrNull(locale: string, options: Intl.NumberFormatOptions) {
  try {
    return new Intl.NumberFormat(locale, options)
  } catch {
    return null
  }
}

// Whether the runtime takes `tag` as a locale at all — one it parses, whether
// or not it has data for it, which it then fills in from the nearest it has.
function isLocale(tag: string) {
  try {
    return Intl.NumberFormat.supportedLocalesOf(tag).length >= 0
  } catch {
    return false
  }
}

// The plain numbers' formatters, kept apart from the amounts' so neither
// key can name the other's. Unbounded for the reason `formatters` gives.
const decimals = new Map<string, Omit<ResolvedFormat, 'code'>>()

// `formatterFor`'s fallbacks for a plain number: a locale the runtime
// rejects gives way to the provider's, and digit counts it rejects are
// dropped for the locale's own.
function decimalFormatterFor(options: DecimalOptions) {
  const {
    fallbackLocale,
    locale,
    maximumFractionDigits,
    minimumFractionDigits,
    sign,
  } = options
  const key = JSON.stringify([
    locale,
    sign,
    fallbackLocale,
    String(minimumFractionDigits),
    String(maximumFractionDigits),
  ])
  const cached = decimals.get(key)
  if (cached) {
    return cached
  }
  const usable = [locale, fallbackLocale].find(isLocale) ?? 'en-US'
  const signDisplay = SIGN_DISPLAY[sign]
  const formatter =
    formatterOrNull(usable, {
      maximumFractionDigits,
      minimumFractionDigits,
      signDisplay,
    }) ?? new Intl.NumberFormat(usable, { signDisplay })
  const resolved = {
    direction: isRTL(usable) ? 'rtl' : 'ltr',
    formatter,
    locale: usable,
  } as const
  decimals.set(key, resolved)
  return resolved
}

/**
 * A plain number — a count, a time, an amount with no currency of its own —
 * written as `formatCurrency` writes an amount: the locale's digits and
 * separators, a true minus sign, and the locale and direction it was
 * written in.
 */
function formatDecimal(value: number, options: DecimalOptions) {
  const { direction, formatter, locale } = decimalFormatterFor(options)
  const parts = formatter.formatToParts(value)
  return {
    direction,
    locale,
    shownAsZero: parts.every(
      (part) =>
        (part.type !== 'integer' && part.type !== 'fraction') ||
        /^0+$/.test(part.value),
    ),
    text: parts
      .map((part) => (part.type === 'minusSign' ? MINUS_SIGN : part.value))
      .join(''),
  }
}

export type { CurrencyDisplay, CurrencyNotation, CurrencySignDisplay }

export { formatCurrency, formatDecimal, MINUS_SIGN }
