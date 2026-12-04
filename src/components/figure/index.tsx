'use client'

import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useLocale } from 'react-aria-components'

import type { CurrencyDisplay, CurrencySignDisplay } from '../../number'
import type { RenderComponentProps } from '../../render/useRender'

import { formatCurrency, formatDecimal } from '../../number'
import { useRender } from '../../render/useRender'
import { mergeStyles } from '../../styles/merge'
import { colors, typography } from '../../tokens/design.tokens.stylex'

// Kanso's Figure: a number set in type. Kanso's Figure page gives three
// variants and three sign rules, and they are the props here.
//
// - `hero` is the one number that matters on a screen, in the voice face at
//   Kanso's `t-hero`, Roboto Serif Light 52/58 with its -0.78px tracking.
// - `display` takes the hero's place where 52px does not fit, a sheet or a
//   narrow column, at 32/38 in the same face: Kanso's `k-figure--display`,
//   which is the size and weight of its `t-title` style, so it draws from
//   those tokens.
// - `inline`, the default, is every other figure — at the end of a row, in a
//   table cell, beside a meter — in Roboto Mono at weight 500 with tabular
//   figures, so a column of them lines up. Like Kanso's `k-figure` it sets
//   no size, and takes the size of the type around it.
//
// The voice face sets tabular figures too, as Kanso's hero and display do,
// so a figure that changes in place does not shift its neighbours.
//
// The sign carries the meaning and the colour is extra, as the page asks:
// `positive` and `negative` tones put a sign on every amount that is not
// zero, so "+106.20" and "−88.00" read the same in greyscale and under
// forced colours, which repaint the colour away. An ordinary payment out is
// the neutral tone with its minus, in `ink`: the page keeps colour for money
// coming in and for a loss that needs action. The minus is U+2212, which a
// screen reader reads as "minus", from the formatter Currency shares.
//
// The label above the number is Kanso's `k-figure__label`, the `t-label`
// style in `ink-muted`, and the caption below is `k-caption`, 12/16 at 500
// in `ink-muted`. Both come before and after the number in the source, so
// the label is read first. A unit after the number is `k-figure__unit`,
// 14/20 at 500 in the plain face and `ink-muted`, joined to the number by a
// no-break space.
//
// A figure is static text. A new value replaces the old in place with no
// counting animation, and the component draws no motion at all. A value
// still loading is `null`, which shows no number rather than "0.00", while
// the number's line keeps its height so the label and caption do not move
// when it arrives.
//
// Currency stays the amount that takes the type around it, with a tone read
// off the sign; Figure is Kanso's figure, with a variant, a label, a caption
// and Kanso's sign rule. They format through the same module, src/number, so
// an amount written by either is the same characters.
//
// The number is isolated from the text around it and carries the `lang` and
// `dir` of the locale it was written in, as Currency's amount does, and for
// the reason Currency gives.
const styles = stylex.create({
  // The figure with a label or a caption: the three stacked, the label
  // first.
  block: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    minInlineSize: 0,
  },
  caption: {
    color: colors.inkMuted,
    display: 'block',
    fontFamily: typography.tCaptionFont,
    fontSize: typography.tCaptionSize,
    fontWeight: typography.tCaptionWeight,
    letterSpacing: typography.tCaptionTracking,
    lineHeight: typography.tCaptionLineHeight,
  },
  label: {
    color: colors.inkMuted,
    display: 'block',
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.tLabelWeight,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
  },
  number: {
    boxSizing: 'border-box',
    fontVariantNumeric: 'tabular-nums',
    textAlign: stylex.firstThatWorks('match-parent', '-webkit-match-parent'),
    unicodeBidi: 'isolate',
    whiteSpace: 'nowrap',
  },
  // A value still loading: no number, and the line it will take. Inline,
  // so a loading figure in running text keeps its place in the line.
  pending: {
    display: 'inline-block',
    minBlockSize: '1lh',
  },
  unit: {
    color: colors.inkMuted,
    fontFamily: typography.fontFamilyPlain,
    fontSize: typography.tBodySmallSize,
    fontVariantNumeric: 'normal',
    fontWeight: typography.weightMedium,
    letterSpacing: 0,
    lineHeight: typography.tBodySmallLineHeight,
  },
})

const variants = stylex.create({
  display: {
    fontFamily: typography.tTitleFont,
    fontSize: typography.tTitleSize,
    fontWeight: typography.tTitleWeight,
    letterSpacing: typography.tTitleTracking,
    lineHeight: typography.tTitleLineHeight,
  },
  hero: {
    fontFamily: typography.tHeroFont,
    fontSize: typography.tHeroSize,
    fontWeight: typography.tHeroWeight,
    letterSpacing: typography.tHeroTracking,
    lineHeight: typography.tHeroLineHeight,
  },
  inline: {
    fontFamily: typography.tFigureFont,
    fontWeight: typography.tFigureWeight,
  },
})

const tones = stylex.create({
  inherit: {
    color: 'inherit',
  },
  negative: {
    color: colors.negative,
  },
  neutral: {
    color: colors.ink,
  },
  positive: {
    color: colors.positive,
  },
})

type FigureProps = Omit<RenderComponentProps<'span'>, 'children'> & {
  /**
   * The line under the number, Kanso's caption: what the number is measured
   * against, "Since the last update".
   */
  caption?: ReactNode
  /**
   * ISO 4217 code to write the value in as an amount of money, with the
   * currency's symbol and its minor units. Left out, the value is a plain
   * number in the locale's digits and separators.
   */
  currency?: string
  /**
   * How the currency is written, as Currency's `currencyDisplay`. Read only
   * with `currency`.
   * @default 'symbol'
   */
  currencyDisplay?: CurrencyDisplay
  /**
   * The line above the number, which says what it is: "Label". It comes
   * before the number in the source, so it is read first.
   */
  label?: ReactNode
  /**
   * BCP 47 locale to write the number in. Defaults to React Aria's
   * `I18nProvider`, as Currency does.
   */
  locale?: string
  /**
   * The most digits shown after the decimal point. Left out, a currency's own
   * minor units decide, and a plain number shows up to three.
   */
  maximumFractionDigits?: number
  /** The fewest digits shown after the decimal point, padded with zeros. */
  minimumFractionDigits?: number
  /**
   * When to show the sign. `always` puts a plus on a positive value and a
   * minus on a negative one, `auto` a minus only, and `never` neither. A zero
   * carries none under any of them.
   *
   * Left out, it is `always` for the `positive` and `negative` tones, which
   * say which way an amount moves, and `auto` for the others.
   */
  sign?: CurrencySignDisplay
  /**
   * The colour role. `positive` is for money coming in and `negative` for a
   * loss or a debt that needs action; an ordinary payment out stays
   * `neutral`, in `ink`, with its minus. `inherit` takes the colour around
   * the figure, for one inside a container of its own. The sign says the
   * same thing as the colour, so neither is read alone.
   * @default 'neutral'
   */
  tone?: FigureTone
  /** The unit after the number, "min", in the plain face and `ink-muted`. */
  unit?: ReactNode
  /**
   * The number. `null` while it loads, which shows no number rather than a
   * zero, keeps the line it will take, and marks the figure `aria-busy`, so
   * a screen reader does not read a label with nothing after it.
   */
  value: null | number
  /**
   * `hero` for the one number that matters on a screen, `display` for that
   * number where the hero does not fit, and `inline` for every other figure,
   * in mono at the size of the text around it. A screen has one hero or one
   * display, never both, and neither goes in a row or a table.
   * @default 'inline'
   */
  variant?: FigureVariant
}

type FigureTone = 'inherit' | 'negative' | 'neutral' | 'positive'

type FigureVariant = 'display' | 'hero' | 'inline'

/**
 * A number set in type: the one hero number of a screen in the voice face,
 * and every other amount, time and count in mono with tabular figures.
 *
 * ```tsx
 * <Figure
 *   label="Label"
 *   minimumFractionDigits={2}
 *   value={1240.5}
 *   variant="hero"
 * />
 * <Figure sign="always" tone="positive" value={106.2} />
 * ```
 *
 * The value is a number, and the figure writes it in the locale's digits and
 * separators, as an amount where `currency` names one. A positive or
 * negative tone signs it, so the sign tells which way it moves and the
 * colour is extra.
 *
 * With a `label` or a `caption` the figure stacks the three, and the call
 * site's `className`, `style` and `ref` land on the element around them;
 * without, they land on the number. The number carries the `lang` and `dir`
 * of its locale. A figure is not focusable.
 */
function Figure({
  caption,
  currency,
  currencyDisplay,
  label,
  locale,
  maximumFractionDigits,
  minimumFractionDigits,
  render,
  sign,
  tone = 'neutral',
  unit,
  value,
  variant = 'inline',
  ...props
}: FigureProps) {
  const provided = useLocale().locale
  const written = locale === undefined || locale === '' ? provided : locale
  const signDisplay =
    sign ?? (tone === 'positive' || tone === 'negative' ? 'always' : 'auto')
  const options = {
    fallbackLocale: provided,
    locale: written,
    maximumFractionDigits,
    minimumFractionDigits,
    sign: signDisplay,
  }
  const number =
    value === null
      ? null
      : currency === undefined
        ? formatDecimal(value, options)
        : formatCurrency(value, {
            ...options,
            currency,
            currencyDisplay,
            notation: undefined,
          })

  const stacked = label !== undefined || caption !== undefined
  const { dir, lang, ...own } = props
  // A call site's own `aria-busy` still wins.
  const rest = number === null ? { 'aria-busy': true, ...own } : own
  const numberProps = {
    children:
      number === null ? null : (
        <>
          {number.text}
          {unit === undefined ? null : (
            <>
              {' '}
              <span {...stylex.props(styles.unit)}>{unit}</span>
            </>
          )}
        </>
      ),
    dir: dir ?? number?.direction,
    lang: lang ?? number?.locale,
  }
  const numberStyles = [
    styles.number,
    variants[variant],
    tones[tone],
    number === null && styles.pending,
  ]

  return useRender({
    defaultTagName: 'span',
    props: stacked
      ? {
          ...rest,
          children: (
            <>
              {label === undefined ? null : (
                <span {...stylex.props(styles.label)}>{label}</span>
              )}
              <span {...numberProps} {...stylex.props(numberStyles)} />
              {caption === undefined ? null : (
                <span {...stylex.props(styles.caption)}>{caption}</span>
              )}
            </>
          ),
          ...mergeStyles(stylex.props(styles.block), rest),
        }
      : {
          ...rest,
          ...numberProps,
          ...mergeStyles(stylex.props(numberStyles), rest),
        },
    render,
  })
}

export type { FigureProps, FigureTone, FigureVariant }

export default Figure
