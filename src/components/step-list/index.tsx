'use client'

import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import {
  Children,
  cloneElement,
  createContext,
  Fragment,
  isValidElement,
  useContext,
  useMemo,
} from 'react'
import { useLocale } from 'react-aria-components'

import { warnOnce } from '../../deprecation'
import { rowStyles } from '../../row/styles'
import { mergeStyles } from '../../styles/merge'
import {
  colors,
  radii,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'

const FORCED_COLORS = '@media (forced-colors: active)'

// A numbered list of steps, as Kanso draws instructions to follow in order:
// each step's numeral in an outlined circle, with its title and a supporting
// line beside it. Material Design has no step list, so the metrics are its
// list item's, which Kanso's ListItem row already carries in `src/row`: the
// title in `t-body-strong` in `ink`, the line under it in `t-label`'s 13/18 at
// the regular weight in `ink-muted`, 2px between the two, and 12px between the
// leading slot and the text. The leading slot is `control-xs`, 32px, as the
// list item's leading avatar is a fixed square, holding the numeral.
//
// The circle is a 1.5px `ink` border, the outline StatusMark draws its
// outlined states with, so the numeral reads as a mark rather than a button.
// A border rather than a shadow or a fill keeps it under forced colours, where
// it takes `CanvasText`. The numeral is Kanso's mono face at 14px, semibold,
// with tabular figures, so a list running past nine keeps its column. The
// circle is a minimum rather than a fixed size, with 2px of inline padding, so
// a numeral grown by text-only zoom or a third digit widens the ring instead
// of spilling over it. Its corners are `radius-kanso-pill`, so a widened ring
// draws a pill rather than an ellipse; at the default size every numeral up
// to two digits fits the 32px circle exactly as drawn.
//
// The numerals are the list's own, written by the list rather than by the
// call site, and formatted for the locale React Aria's `I18nProvider` names,
// so an Arabic page counts in Arabic-Indic digits. They are text in the item,
// not a CSS counter: a counter's digits come from a `list-style-type` the
// stylesheet has to name per script, and a screen reader cannot be relied on
// to read a counter at all. With the markers gone, the list takes
// `role="list"`, which is what keeps Safari's VoiceOver announcing it as one —
// see Stack.
const styles = stylex.create({
  item: {
    alignItems: 'start',
    boxSizing: 'border-box',
    columnGap: spacing.md,
    display: 'grid',
    gridTemplateColumns: `minmax(${sizing.controlXs}, auto) minmax(0, 1fr)`,
    margin: 0,
    padding: 0,
  },
  list: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.md,
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  numeral: {
    alignItems: 'center',
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
    borderRadius: radii.kansoPill,
    borderStyle: 'solid',
    borderWidth: '1.5px',
    boxSizing: 'border-box',
    color: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
    display: 'flex',
    fontFamily: typography.fontFamilyMono,
    fontSize: typography.tBodySmallSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.weightSemibold,
    justifyContent: 'center',
    lineHeight: 1,
    minBlockSize: sizing.controlXs,
    minInlineSize: sizing.controlXs,
    paddingInline: spacing.kanso2xs,
  },
  text: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    minInlineSize: 0,
    // Centres a one-line title on the circle: the circle is 32px and
    // `t-body-strong`'s line is 22px, so the text starts 5px down.
    paddingBlockStart: `calc((${sizing.controlXs} - ${typography.tBodyStrongLineHeight}) / 2)`,
  },
  title: {
    color: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
  },
})

// The number an item shows, handed down by the list. An item outside a list
// has none, and draws no numeral.
const StepNumberContext = createContext<number | undefined>(undefined)

type StepListItemProps = Omit<
  ComponentPropsWithRef<'li'>,
  'children' | 'title' | 'value'
> & {
  /**
   * The supporting line under the title: what the step involves. `null`,
   * `false` or `''` draws none.
   */
  children?: ReactNode
  /**
   * What to do at this step, in a few words. It is drawn in a `<div>`, so a
   * block element is a valid title as well as text.
   */
  title: ReactNode
}

type StepListProps = Omit<
  ComponentPropsWithRef<'ol'>,
  'children' | 'reversed' | 'start' | 'type'
> & {
  /**
   * The steps, each a `StepList.Item`, written directly inside the list or
   * inside a Fragment. The list numbers them in the order they are written,
   * and skips anything else with a warning in development, a component that
   * renders a step included, so map the data to `StepList.Item` directly.
   */
  children?: ReactNode
  /**
   * The number the first step shows, as `<ol start>` does, for a list that
   * carries on from one before it. An integer, which may be 0 or negative; a
   * fraction is truncated towards zero, for the numerals and `<ol start>`
   * alike.
   * @default 1
   */
  start?: number
}

function isStep(child: unknown): child is ReactElement<StepListItemProps> {
  return isValidElement(child) && child.type === StepListItem
}

/**
 * A numbered list of steps to follow in order: each step's numeral in an
 * outlined circle, its title beside it, and a supporting line under the
 * title.
 *
 * It renders an `<ol>` of `<li>`, numbered by the list itself in the digits
 * of the locale `I18nProvider` names, so the call site never writes a number.
 * The steps are `StepList.Item`, written directly inside it or in a Fragment.
 *
 * ```tsx
 * <StepList>
 *   <StepList.Item title="First step">Supporting line</StepList.Item>
 *   <StepList.Item title="Second step">Supporting line</StepList.Item>
 * </StepList>
 * ```
 *
 * The call site's `className`, `style` and `ref` land on the `<ol>`.
 */
function StepList({ children, start = 1, ...props }: StepListProps) {
  const first = Math.trunc(start)
  // Each step keyed as `stepsOf` keyed it, so the providers wrapping them
  // keep React's reconciliation.
  const numbered = stepsOf(children).map((step, index) => (
    <StepNumberContext.Provider key={step.key} value={first + index}>
      {step}
    </StepNumberContext.Provider>
  ))

  return (
    <ol
      // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari's VoiceOver drops the role once the markers are cleared
      role="list"
      {...props}
      {...mergeStyles(stylex.props(styles.list), props)}
      start={first}
    >
      {numbered}
    </ol>
  )
}

/**
 * One step of a `StepList`: its numeral, which the list supplies, its
 * `title`, and its children as the supporting line under the title.
 *
 * The call site's `className`, `style` and `ref` land on the `<li>`.
 */
function StepListItem({ children, title, ...props }: StepListItemProps) {
  const number = useContext(StepNumberContext)
  const { locale } = useLocale()
  const numbers = useMemo(
    () => new Intl.NumberFormat(locale, { useGrouping: false }),
    [locale],
  )
  const hasSupporting =
    children !== undefined &&
    children !== null &&
    children !== false &&
    children !== ''

  if (number === undefined) {
    warnOnce(
      'StepList.Item:outside',
      'StepList.Item draws its numeral only inside a StepList; it rendered one outside a list without a number.',
    )
  }

  return (
    <li {...props} {...mergeStyles(stylex.props(styles.item), props)}>
      {number === undefined ? (
        <span />
      ) : (
        <span {...stylex.props(styles.numeral)}>{numbers.format(number)}</span>
      )}
      <div {...stylex.props(styles.text, rowStyles.kansoMain)}>
        <div {...stylex.props(rowStyles.kansoHeadline, styles.title)}>
          {title}
        </div>
        {hasSupporting ? (
          <div {...stylex.props(rowStyles.kansoMeta)}>{children}</div>
        ) : null}
      </div>
    </li>
  )
}

// The list's steps out of its children: Fragments flattened, keyed by where
// they came from as `Children.toArray` keys an array, and anything but a
// `StepList.Item` skipped with a warning in development, so it neither takes
// a number nor renders an element an `<ol>` cannot hold. `Children.toArray`
// has already dropped the `null`s and `false`s a conditional step leaves.
function stepsOf(children: ReactNode): ReactElement<StepListItemProps>[] {
  return Children.toArray(children).flatMap((child) => {
    if (isStep(child)) {
      return [child]
    }
    if (
      isValidElement<{ children?: ReactNode }>(child) &&
      child.type === Fragment
    ) {
      return stepsOf(child.props.children).map((step) =>
        cloneElement(step, { key: `${child.key ?? ''}${step.key ?? ''}` }),
      )
    }
    warnOnce(
      'StepList:children',
      'StepList takes StepList.Items as its direct children, or inside a Fragment; it skipped a child that is neither.',
    )
    return []
  })
}

StepList.Item = StepListItem

export type { StepListItemProps, StepListProps }

export { StepListItem }

export default StepList
