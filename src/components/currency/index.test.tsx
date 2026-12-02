import type { JSX } from 'react'

import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { I18nProvider } from 'react-aria-components'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Currency from '.'
import { rulesReaching } from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'
import List from '../list'

const MINUS_SIGN = 0x2212
const HYPHEN_MINUS = '-'

// The selected row an amount in the inherit tone sits in, hoisted so neither
// the keys nor the slot is a new value on every render, which is what
// react-perf's array and JSX rules are after.
const SELECTED = ['first']
const INHERITED = (
  <Currency
    data-testid="currency"
    locale="en-US"
    tone="inherit"
    value={-12.5}
  />
)

// Compared against elements styled straight from the tokens rather than hex
// literals, so the assertions pin which role a tone reaches for without also
// pinning what that role currently resolves to.
const probeStyles = stylex.create({
  // A colour that is none of the three tones, for the surroundings an
  // amount in the inherit tone takes its colour from.
  around: { color: colors.tertiary },
  negative: { color: colors.negative },
  neutral: { color: colors.onSurface },
  positive: { color: colors.positive },
})

const harnessStyles = stylex.create({
  // A column whose items stretch across it, which makes an amount a block of
  // its own and so lets its direction decide where its text sits.
  column: { display: 'flex', flexDirection: 'column', inlineSize: '400px' },
  larger: { fontSize: '37px' },
})

// vi.spyOn alone replaces the constructor with one returning a bare mock, so
// the component's formatToParts call lands on nothing. The original is
// captured first and the spy delegates to it, which counts constructions while
// leaving the formatting real. The implementation is a function expression
// rather than an arrow, since only the former can be called with `new`, and it
// returns an object, which is what `new` then yields.
function countConstructions() {
  const Original = Intl.NumberFormat
  return vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (
    ...args: ConstructorParameters<typeof Intl.NumberFormat>
  ) {
    return new Original(...args)
  })
}

// The expected strings for the cache cases come from a formatter built here
// rather than from literals. Intl separates a currency code from the amount
// with U+00A0, which a literal in this file cannot be told apart from a space,
// and which ICU version is in the browser decides the spacing anyway.
function formatted(
  value: number,
  options: { currency: string; locale: string; sign?: 'always' | 'auto' },
  extra: Intl.NumberFormatOptions = {},
) {
  return new Intl.NumberFormat(options.locale, {
    ...extra,
    currency: options.currency,
    signDisplay: options.sign ?? 'auto',
    style: 'currency',
  }).format(value)
}

// Where the browser draws one character of an element's text, which is what
// its bidi ordering decides and what no attribute can show.
function leftOf(element: HTMLElement, index: number) {
  const text = element.firstChild
  if (text === null) {
    throw new Error('The element holds no text')
  }
  const range = document.createRange()
  range.setStart(text, index)
  range.setEnd(text, index + 1)
  return range.getBoundingClientRect().left
}

// Every case pins a locale. Left to the runtime these would assert against
// whatever locale the machine running them happens to use.
function setup(props: Partial<Parameters<typeof Currency>[0]> = {}) {
  const view = render(
    <Currency data-testid="currency" locale="en-US" value={0} {...props} />,
  )
  return { ...view, currency: view.getByTestId('currency') }
}

/** The text an element renders, with the render cleaned up after. */
function textOf(element: JSX.Element) {
  const view = render(element)
  const text = view.container.textContent
  view.unmount()
  return text
}

// The three tone roles read off probes rather than named as literals, so the
// assertions follow the tokens the component draws from.
function toneColors() {
  const probe = render(
    <div>
      <div data-testid="positive" {...stylex.props(probeStyles.positive)} />
      <div data-testid="negative" {...stylex.props(probeStyles.negative)} />
      <div data-testid="neutral" {...stylex.props(probeStyles.neutral)} />
    </div>,
  )
  const read = (id: string) => getComputedStyle(probe.getByTestId(id)).color
  const expected = {
    negative: read('negative'),
    neutral: read('neutral'),
    positive: read('positive'),
  }
  probe.unmount()
  return expected
}

describe('currency', () => {
  describe('formatting', () => {
    it('formats as currency in the given locale', () => {
      const { currency } = setup({ value: 1284.32 })
      expect(currency.textContent).toBe('$1,284.32')
    })

    // Left without a locale, it reads React Aria's provider rather than the
    // runtime's, as the date and number fields do.
    it("formats in the I18nProvider's locale when given none", () => {
      const view = render(
        <I18nProvider locale="de-DE">
          <Currency data-testid="currency" value={1234.5} />
        </I18nProvider>,
      )
      expect(view.getByTestId('currency').textContent).toBe(
        formatted(1234.5, { currency: 'USD', locale: 'de-DE' }),
      )
    })

    it('follows the locale for currency and separators', () => {
      const { currency } = setup({
        currency: 'EUR',
        locale: 'de-DE',
        value: 1284.32,
      })
      // German formatting puts the symbol last and swaps the separators.
      expect(currency.textContent).toBe('1.284,32 €')
    })

    it('respects a currency with no minor units', () => {
      const { currency } = setup({
        currency: 'JPY',
        locale: 'ja-JP',
        value: 1284,
      })
      expect(currency.textContent).toBe('￥1,284')
    })
  })

  // The element names the locale it was written in, so a screen reader can
  // read it by that locale's rules, and its direction, so its characters fall
  // in that locale's order whatever the page's direction is.
  describe('language and direction', () => {
    it.each([
      ['de-DE', 'ltr'],
      ['ar-EG', 'rtl'],
      ['he-IL', 'rtl'],
      ['ja-JP', 'ltr'],
    ])('names %s and its direction', (locale, direction) => {
      const { currency } = setup({ locale, value: -128.4 })
      expect(currency.getAttribute('lang')).toBe(locale)
      expect(currency.getAttribute('dir')).toBe(direction)
    })

    it("names the I18nProvider's locale when given none", () => {
      const view = render(
        <I18nProvider locale="ar-EG">
          <Currency data-testid="currency" value={-128.4} />
        </I18nProvider>,
      )
      const currency = view.getByTestId('currency')
      expect(currency.getAttribute('lang')).toBe('ar-EG')
      expect(currency.getAttribute('dir')).toBe('rtl')
    })

    // What it names is the locale the amount was actually written in, which
    // for a locale the runtime rejects is the provider's.
    it.each([
      ['an empty locale', ''],
      ['a malformed locale', 'xx_YY'],
    ])("names the provider's locale for %s", (_case, locale) => {
      const view = render(
        <I18nProvider locale="he-IL">
          <Currency data-testid="currency" locale={locale} value={-128.4} />
        </I18nProvider>,
      )
      const currency = view.getByTestId('currency')
      expect(currency.getAttribute('lang')).toBe('he-IL')
      expect(currency.getAttribute('dir')).toBe('rtl')
    })

    it('lets the call site name its own', () => {
      const { currency } = setup({
        dir: 'auto',
        lang: 'en-GB',
        locale: 'ar-EG',
      })
      expect(currency.getAttribute('lang')).toBe('en-GB')
      expect(currency.getAttribute('dir')).toBe('auto')
    })

    // A browser's own stylesheet isolates any element carrying `dir`, so the
    // computed value alone would pass with the component's rule gone. The
    // rule is what keeps it isolated where that stylesheet is overridden.
    it('is isolated from the text around it', () => {
      const { currency } = setup({ value: -128.4 })
      expect(getComputedStyle(currency).unicodeBidi).toBe('isolate')
      expect(
        rulesReaching(currency).map((rule) =>
          rule.style.getPropertyValue('unicode-bidi'),
        ),
      ).toContain('isolate')
    })

    // The two orderings that go wrong without it, read off where the browser
    // draws each character rather than off the attributes.
    it('keeps an amount’s minus ahead of its digits on a right-to-left page', () => {
      const view = render(
        <div dir="rtl">
          <Currency data-testid="currency" locale="en-US" value={-128.4} />
        </div>,
      )
      const currency = view.getByTestId('currency')
      // −$128.40: the minus is the first character and the last digit the
      // last, so drawn left to right the minus comes first.
      expect(leftOf(currency, 0)).toBeLessThan(
        leftOf(currency, currency.textContent.length - 1),
      )
    })

    // Its own direction orders its characters but does not move it: in a
    // column it starts where its neighbours do.
    it.each([
      ['an Arabic amount in a left-to-right column', 'ltr', 'en-US', 'ar-EG'],
      ['an American amount in a right-to-left column', 'rtl', 'ar-EG', 'en-US'],
    ])('lines up %s with the column', (_case, dir, own, other) => {
      const view = render(
        <div dir={dir} {...stylex.props(harnessStyles.column)}>
          <Currency data-testid="first" locale={own} value={42.5} />
          <Currency data-testid="other" locale={other} value={42.5} />
        </div>,
      )
      const edge = (id: string) => {
        const element = view.getByTestId(id)
        const range = document.createRange()
        range.selectNodeContents(element)
        const text = range.getBoundingClientRect()
        return dir === 'ltr' ? text.left : text.right
      }
      expect(edge('other')).toBeCloseTo(edge('first'), 0)
    })

    it('draws an Arabic amount right to left on a left-to-right page', () => {
      const view = render(
        <div dir="ltr">
          <Currency data-testid="currency" locale="ar-EG" value={-128.4} />
        </div>,
      )
      const currency = view.getByTestId('currency')
      const text = currency.textContent
      // The code comes after the digits in the text, so drawn right to left
      // it lands to their left.
      expect(leftOf(currency, text.lastIndexOf('$'))).toBeLessThan(
        leftOf(currency, text.indexOf('١')),
      )
    })
  })

  // The locale's own symbol by default, which tells one dollar from another
  // where the locale has to, and the other forms on request.
  describe('how the currency is written', () => {
    it('writes the locale’s own symbol by default', () => {
      const { currency } = setup({ currency: 'CAD', value: 12.5 })
      expect(currency.textContent).toBe('CA$12.50')
    })

    it('writes the bare sign when asked for the narrow symbol', () => {
      const { currency } = setup({
        currency: 'CAD',
        currencyDisplay: 'narrowSymbol',
        value: 12.5,
      })
      expect(currency.textContent).toBe('$12.50')
    })

    it.each(['code', 'name'] as const)(
      'writes the currency as its %s when asked',
      (currencyDisplay) => {
        const { currency } = setup({
          currency: 'CAD',
          currencyDisplay,
          value: 12.5,
        })
        expect(currency.textContent).toBe(
          formatted(
            12.5,
            { currency: 'CAD', locale: 'en-US' },
            { currencyDisplay },
          ),
        )
        expect(currency.textContent).not.toBe('CA$12.50')
      },
    )
  })

  // A figure too long for its container shortens to a few digits and a
  // scale.
  describe('compact notation', () => {
    it('shortens a large amount to a few digits and a scale', () => {
      const { currency } = setup({
        notation: 'compact',
        value: 12_345_678_901.23,
      })
      expect(currency.textContent).toBe('$12B')
    })

    it('keeps the true minus sign', () => {
      const { currency } = setup({
        notation: 'compact',
        value: -12_345_678_901.23,
      })
      expect(currency.textContent).toBe(
        `${String.fromCodePoint(MINUS_SIGN)}$12B`,
      )
    })

    it('rounds to a fraction-digit count in place of its own', () => {
      const { currency } = setup({
        maximumFractionDigits: 1,
        notation: 'compact',
        value: 12_345_678_901.23,
      })
      expect(currency.textContent).toBe('$12.3B')
    })

    it('writes the scale in the locale’s own words', () => {
      const { currency } = setup({
        currency: 'EUR',
        locale: 'de-DE',
        notation: 'compact',
        value: 12_345_678_901.23,
      })
      expect(currency.textContent).toBe(
        formatted(
          12_345_678_901.23,
          { currency: 'EUR', locale: 'de-DE' },
          { notation: 'compact' },
        ),
      )
    })
  })

  describe('fraction digits', () => {
    it('rounds to fewer places than the currency has', () => {
      const { currency } = setup({ maximumFractionDigits: 0, value: 1234.56 })
      expect(currency.textContent).toBe('$1,235')
    })

    it('pads to more places than the currency has', () => {
      const { currency } = setup({ minimumFractionDigits: 3, value: 1234.5 })
      expect(currency.textContent).toBe('$1,234.500')
    })

    // Rounded away to nothing, an amount is a zero like any other: no sign,
    // and the neutral role.
    it.each([0.4, -0.4])('reads %s rounded to no places as zero', (value) => {
      const expected = toneColors()
      const { currency } = setup({ maximumFractionDigits: 0, value })
      expect(currency.textContent).toBe('$0')
      expect(getComputedStyle(currency).color).toBe(expected.neutral)
    })
  })

  // An amount on its own must not take the page down with it, and the
  // formatter throws for a malformed locale or a code that is not one. Each
  // of these threw during render before.
  describe('input the runtime rejects', () => {
    // Clearing a locale control leaves an empty string, which asks for the
    // provider's locale as leaving the prop out does.
    it('reads an empty locale as the provider’s', () => {
      expect(
        textOf(
          <I18nProvider locale="de-DE">
            <Currency locale="" value={1234.5} />
          </I18nProvider>,
        ),
      ).toBe(
        textOf(
          <I18nProvider locale="de-DE">
            <Currency value={1234.5} />
          </I18nProvider>,
        ),
      )
    })

    it('falls back to the provider’s locale for a malformed one', () => {
      expect(
        textOf(
          <I18nProvider locale="de-DE">
            <Currency locale="xx_YY" value={1234.5} />
          </I18nProvider>,
        ),
      ).toBe(
        textOf(
          <I18nProvider locale="de-DE">
            <Currency value={1234.5} />
          </I18nProvider>,
        ),
      )
    })

    // The number still reads, and the code beside it says what was wrong.
    it.each([
      ['an empty code', '', '1,234.50'],
      ['a code that is not one', 'US', '1,234.50 US'],
    ])('shows the number for %s', (_case, currency, expected) => {
      expect(
        textOf(<Currency currency={currency} locale="en-US" value={1234.5} />),
      ).toBe(expected)
    })

    // A count the runtime rejects is dropped for the currency's own, which
    // both counts then are.
    it.each([
      [
        'a maximum under the minimum',
        { maximumFractionDigits: 1, minimumFractionDigits: 3 },
      ],
      ['a negative count', { maximumFractionDigits: -1 }],
      ['a count that is not a number', { minimumFractionDigits: Number.NaN }],
    ])('drops %s for the currency’s own', (_case, digits) => {
      expect(
        textOf(<Currency locale="en-US" value={1234.5} {...digits} />),
      ).toBe('$1,234.50')
    })

    it('keeps a count it accepts for a code that is not one', () => {
      expect(
        textOf(
          <Currency
            currency="US"
            locale="en-US"
            maximumFractionDigits={0}
            value={1234.5}
          />,
        ),
      ).toBe('1,235 US')
    })
  })

  describe('the minus sign', () => {
    // Intl emits U+002D HYPHEN-MINUS. The two are visually near-identical, so
    // this asserts the code point rather than comparing against a literal
    // that would look correct either way in the source.
    it('renders a true minus sign rather than a hyphen', () => {
      const { currency } = setup({ value: -12.5 })
      expect(currency.textContent.codePointAt(0)).toBe(MINUS_SIGN)
      expect(currency.textContent).not.toContain(HYPHEN_MINUS)
    })

    it('leaves the rest of the formatted value alone', () => {
      const { currency } = setup({ value: -12.5 })
      expect(currency.textContent).toBe(
        `${String.fromCodePoint(MINUS_SIGN)}$12.50`,
      )
    })
  })

  describe('sign', () => {
    it('shows no sign on a positive value by default', () => {
      const { currency } = setup({ value: 42.5 })
      expect(currency.textContent).toBe('$42.50')
    })

    it('prefixes a positive value when told to always show the sign', () => {
      const { currency } = setup({ sign: 'always', value: 42.5 })
      expect(currency.textContent).toBe('+$42.50')
    })

    it('drops the sign from a negative value when told to show none', () => {
      const { currency } = setup({ sign: 'never', value: -12.5 })
      expect(currency.textContent).toBe('$12.50')
    })
  })

  describe('tone', () => {
    it('derives the tone from the sign of the value', () => {
      const expected = toneColors()
      // Guards the comparisons below: three roles that resolved to one colour
      // would make every assertion here pass without proving anything.
      expect(new Set(Object.values(expected)).size).toBe(3)

      for (const [value, tone] of [
        [42.5, 'positive'],
        [-12.5, 'negative'],
        [0, 'neutral'],
      ] as const) {
        const { currency, unmount } = setup({ value })
        expect(getComputedStyle(currency).color).toBe(expected[tone])
        unmount()
      }
    })

    it('reads negative zero as zero rather than negative', () => {
      const expected = toneColors()
      const { currency } = setup({ value: -0 })
      expect(getComputedStyle(currency).color).toBe(expected.neutral)
    })

    it('lets an explicit tone override the sign', () => {
      const expected = toneColors()
      const { currency } = setup({ tone: 'neutral', value: -12.5 })
      expect(getComputedStyle(currency).color).toBe(expected.neutral)
    })

    // Over a container the positive and negative pair is not guaranteed, so
    // `inherit` sets no colour and the amount reads in what is around it.
    it('takes the colour around it in the inherit tone', () => {
      const expected = toneColors()
      const view = render(
        <div data-testid="around" {...stylex.props(probeStyles.around)}>
          <Currency
            data-testid="currency"
            locale="en-US"
            tone="inherit"
            value={-12.5}
          />
        </div>,
      )
      const around = getComputedStyle(view.getByTestId('around')).color

      expect(Object.values(expected)).not.toContain(around)
      expect(getComputedStyle(view.getByTestId('currency')).color).toBe(around)
    })

    it("reads in a selected row's own colour in the inherit tone", () => {
      const view = render(
        <List
          aria-label="Label"
          defaultSelectedKeys={SELECTED}
          selectionMode="single"
        >
          <List.Item id="first" trailing={INHERITED}>
            First item
          </List.Item>
        </List>,
      )
      const row = getComputedStyle(view.getByRole('row')).color

      expect(row).not.toBe(toneColors().negative)
      expect(getComputedStyle(view.getByTestId('currency')).color).toBe(row)
    })
  })

  // The text and the tone both come from the amount as printed, so a value
  // too small to reach a printed digit reads as zero in both: no sign, and
  // the neutral role. Float residue is the everyday source of one.
  describe('an amount shown as zero', () => {
    const shownAsZero = [
      ['negative zero', -0],
      ['a negative amount under half a cent', -0.004],
      ['a positive amount under half a cent', 0.004],
      ['a vanishingly small negative amount', -1e-7],
      ['float residue', 0.1 + 0.2 - 0.3],
    ] as const

    it.each(shownAsZero)('prints %s without a sign', (_case, value) => {
      expect(setup({ value }).currency.textContent).toBe('$0.00')
    })

    it.each(shownAsZero)('renders %s in the neutral role', (_case, value) => {
      const expected = toneColors()
      const { currency } = setup({ value })
      expect(getComputedStyle(currency).color).toBe(expected.neutral)
    })

    // `always` signs every amount it prints except a zero, which is neither
    // positive nor negative.
    it.each([
      [0, '$0.00'],
      [-0.004, '$0.00'],
      [0.004, '$0.00'],
      [-12.5, `${String.fromCodePoint(MINUS_SIGN)}$12.50`],
    ])('signs %s as %s when told to always show the sign', (value, text) => {
      expect(setup({ sign: 'always', value }).currency.textContent).toBe(text)
    })

    it('reads as neutral when told to always show the sign', () => {
      const expected = toneColors()
      const { currency } = setup({ sign: 'always', value: -0.004 })
      expect(getComputedStyle(currency).color).toBe(expected.neutral)
    })

    // Half a cent rounds up to a cent, which is an amount: the boundary sits
    // where the printed digits stop being zeros, not at the raw value.
    it.each([
      [0.005, '$0.01', 'positive'],
      [-0.005, `${String.fromCodePoint(MINUS_SIGN)}$0.01`, 'negative'],
    ] as const)('keeps the sign of %s, printed as %s', (value, text, tone) => {
      const expected = toneColors()
      const { currency } = setup({ value })
      expect(currency.textContent).toBe(text)
      expect(getComputedStyle(currency).color).toBe(expected[tone])
    })

    // Where zero falls follows the currency's own minor units: a yen has
    // none, so 0.4 prints as zero and 0.6 as one.
    it.each([
      [0.4, '￥0', 'neutral'],
      [0.6, '￥1', 'positive'],
    ] as const)('reads %s yen, printed as %s, as %s', (value, text, tone) => {
      const expected = toneColors()
      const { currency } = setup({ currency: 'JPY', locale: 'ja-JP', value })
      expect(currency.textContent).toBe(text)
      expect(getComputedStyle(currency).color).toBe(expected[tone])
    })
  })

  // The formatters are cached on the three options that decide one, so these
  // cover both halves of that: that the cache is reached at all, and that its
  // key does not collapse two option sets into one. A wrong key would serve
  // one set's formatter to another and format in the wrong locale or currency.
  describe('the formatter cache', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    // Every case below formats an option set no other test in this file uses,
    // so the spy sees the construction rather than a hit left behind by an
    // earlier case — the cache is module-level and outlives each test.
    it('builds one formatter for a repeated option set', () => {
      // Built before the spy goes up, since the helper constructs one of its
      // own and would otherwise be counted alongside the component's.
      const expected = [1, 2, 3]
        .map((value) => formatted(value, { currency: 'CAD', locale: 'en-CA' }))
        .join('')

      const construct = countConstructions()

      const view = render(
        <>
          <Currency currency="CAD" locale="en-CA" value={1} />
          <Currency currency="CAD" locale="en-CA" value={2} />
          <Currency currency="CAD" locale="en-CA" value={3} />
        </>,
      )

      expect(view.container.textContent).toBe(expected)
      expect(construct).toHaveBeenCalledTimes(1)
    })

    // Each of the three options is its own part of the key, so each of these
    // is its own formatter — a key dropping one would reuse the first for two.
    it('builds a formatter per option set', () => {
      const construct = countConstructions()

      render(
        <>
          <Currency currency="AUD" locale="en-AU" sign="auto" value={1} />
          <Currency currency="AUD" locale="de-AT" sign="auto" value={1} />
          <Currency currency="NZD" locale="en-AU" sign="auto" value={1} />
          <Currency currency="AUD" locale="en-AU" sign="always" value={1} />
        </>,
      )

      expect(construct).toHaveBeenCalledTimes(4)
    })

    // The display, the notation and each digit count are parts of the key
    // as well, so each of these builds its own.
    it('builds a formatter per display, notation and digit setting', () => {
      const construct = countConstructions()

      render(
        <>
          <Currency currency="MXN" locale="es-MX" value={1} />
          <Currency
            currency="MXN"
            currencyDisplay="code"
            locale="es-MX"
            value={1}
          />
          <Currency
            currency="MXN"
            locale="es-MX"
            notation="compact"
            value={1}
          />
          <Currency
            currency="MXN"
            locale="es-MX"
            maximumFractionDigits={1}
            value={1}
          />
          <Currency
            currency="MXN"
            locale="es-MX"
            minimumFractionDigits={3}
            value={1}
          />
        </>,
      )

      expect(construct).toHaveBeenCalledTimes(5)
    })

    it('keeps formatting correctly when a digit count changes in place', () => {
      const { currency, rerender } = setup({
        currency: 'DKK',
        locale: 'en-US',
        value: 1284.32,
      })
      expect(currency.textContent).toBe(
        formatted(1284.32, { currency: 'DKK', locale: 'en-US' }),
      )

      rerender(
        <Currency
          currency="DKK"
          data-testid="currency"
          locale="en-US"
          maximumFractionDigits={0}
          value={1284.32}
        />,
      )
      expect(currency.textContent).toBe(
        formatted(
          1284.32,
          { currency: 'DKK', locale: 'en-US' },
          { maximumFractionDigits: 0 },
        ),
      )
    })

    it('keeps formatting correctly when the locale changes in place', () => {
      const { currency, rerender } = setup({
        currency: 'GBP',
        locale: 'en-GB',
        value: 1284.32,
      })
      expect(currency.textContent).toBe(
        formatted(1284.32, { currency: 'GBP', locale: 'en-GB' }),
      )

      rerender(
        <Currency
          currency="GBP"
          data-testid="currency"
          locale="de-DE"
          value={1284.32}
        />,
      )
      expect(currency.textContent).toBe(
        formatted(1284.32, { currency: 'GBP', locale: 'de-DE' }),
      )
    })

    it('keeps formatting correctly when the currency changes in place', () => {
      const { currency, rerender } = setup({
        currency: 'CHF',
        locale: 'en-US',
        value: 1284.32,
      })
      expect(currency.textContent).toBe(
        formatted(1284.32, { currency: 'CHF', locale: 'en-US' }),
      )

      rerender(
        <Currency
          currency="SEK"
          data-testid="currency"
          locale="en-US"
          value={1284.32}
        />,
      )
      expect(currency.textContent).toBe(
        formatted(1284.32, { currency: 'SEK', locale: 'en-US' }),
      )
    })

    it('keeps formatting correctly when the sign setting changes in place', () => {
      const { currency, rerender } = setup({
        currency: 'NOK',
        locale: 'en-US',
        sign: 'auto',
        value: 42.5,
      })
      expect(currency.textContent).toBe(
        formatted(42.5, { currency: 'NOK', locale: 'en-US', sign: 'auto' }),
      )

      rerender(
        <Currency
          currency="NOK"
          data-testid="currency"
          locale="en-US"
          sign="always"
          value={42.5}
        />,
      )
      expect(currency.textContent).toBe(
        formatted(42.5, { currency: 'NOK', locale: 'en-US', sign: 'always' }),
      )
    })
  })

  describe('typography', () => {
    it('renders in the mono face with tabular figures', () => {
      const { currency } = setup({ value: 42.5 })
      const computed = getComputedStyle(currency)
      expect(computed.fontVariantNumeric).toBe('tabular-nums')
      expect(computed.fontFamily).toContain('Roboto Mono')
    })

    // Size is the container's decision, so the component must not set one —
    // otherwise the same element could not serve a ledger row and a hero.
    it('takes its size from the surrounding text', () => {
      const view = render(
        <div {...stylex.props(harnessStyles.larger)}>
          <Currency data-testid="currency" locale="en-US" value={42.5} />
        </div>,
      )
      expect(getComputedStyle(view.getByTestId('currency')).fontSize).toBe(
        '37px',
      )
    })
  })
})
