'use client'

import type {
  ComponentPropsWithoutRef,
  ReactElement,
  ReactNode,
  RefAttributes,
} from 'react'
import type { Key } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useId, useRef } from 'react'

import { CopyButton } from '../../copy'
import { mergeStyles } from '../../styles/merge'
import { colors, spacing, typography } from '../../tokens/design.tokens.stylex'

// Label and value pairs, for the details of one thing: a token's access and
// expiry, a build's version and licence, what a connected app may do. No
// Material Design page draws one, so the measurements are the ones Kanso's
// design canvas draws its details at, and the type and colour roles are
// Kanso's, the row's meta line's in particular.
//
// - A `dl` as a grid, the label column and the value column 12px (`md`)
//   apart and the pairs 4px (`xs`) apart. Text is 13/18 at the regular
//   weight, which is `t-label`'s size and line height with the weight set,
//   since Kanso's scale has no regular role at 13 — the meta line under a
//   row's title takes the same pair. The label is in `ink-muted`, the value
//   in `ink`.
// - The label column is at least 96px, the canvas's width, so short labels
//   line up where it puts them. It grows to the widest label up to 40% of
//   the list, and a label wider than that wraps. A fixed 96px held neither a
//   German label nor 200% text.
// - A value wraps anywhere rather than overflowing, and is never cut short.
//   One marked `isFigure` is set in `t-figure-small`, the mono face with
//   tabular figures: whether "2.8.1" is a figure and "2 passkeys" words is
//   the call site's to say, not something to guess from the digits.
// - A Tag after a value sits 8px (`sm`) from it and wraps with it. It has a
//   slot of its own because a value is inline content: a gap the list put
//   between a value's children would split `Read and <strong>change</strong>`
//   apart too.
// - A pair given `copyValue` ends in a Copy button, CopyField's, drawn from
//   `src/copy` so the two say and do the same. It is inside the `dd`,
//   since a pair's `div` in a `dl` may hold nothing but its `dt` and `dd`.
//
// **Beside on a wide list, above on a narrow one.** A container query rather
// than the viewport, since the list sits in cards and panes, and a card a
// phone's width can be open on a desktop. Below 286px, or below 22em of the
// list's own text — whichever is wider — each label stands above its value,
// with 12px between pairs instead of 4. The `em` is the list's own, its 13px
// text, so at 200% text the list stacks at twice the width, which is when the
// label column would otherwise take most of the row. Timeline's time column
// answers the same question with the same rule. The query reaches the
// container's descendants and never the container itself, so the root is a
// `div` around the `dl` that changes, and it takes the width its container
// gives it, as a block does: inside a parent that sizes to its content, give
// the list a width.
//
// **A screen reader reads each pair as the description list says it**: the
// label, then the value, then the pair's Copy button. Each pair is a `div`
// holding its `dt` and `dd`, which HTML allows in a `dl` and which is the one
// element per pair. It takes no role: axe's definition-list rule allows a
// `div` there only bare, and a role would replace the term and definition
// rather than add to them. A name for the whole list goes on the root,
// which is then a named group: ARIA gives a `dl` no role, and a name on an
// element without one is a name screen readers drop.
//
// Right to left, logical properties put the label column at the inline
// start, the right. Nothing moves, so there is nothing to stop under reduced
// motion, and under forced colours the text takes the system colours as it
// is.

// The canvas's label column, which is the column's floor; its cap as a share
// of the list.
const LABEL_FLOOR = '96px'
const LABEL_CAP = '40%'

// Stacked: narrower than 286px, or than 22em of the list's own text.
const STACKED = '@container (width < 286px) or (width < 22em)'

const styles = stylex.create({
  // The value and its tag, which wrap together.
  content: {
    alignItems: 'baseline',
    columnGap: spacing.kansoSm,
    display: 'flex',
    flexGrow: 1,
    flexWrap: 'wrap',
    minInlineSize: 0,
    rowGap: spacing.kansoXs,
  },
  // The value's cell: its content, and the Copy button at its end.
  definition: {
    alignItems: 'baseline',
    boxSizing: 'border-box',
    color: colors.ink,
    display: 'flex',
    gap: spacing.kansoSm,
    marginInlineStart: 0,
    minInlineSize: 0,
    // The Copy button's output is placed inside the cell.
    position: 'relative',
  },
  figure: {
    fontFamily: typography.tFigureSmallFont,
    fontSize: typography.tFigureSmallSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.tFigureSmallWeight,
    letterSpacing: typography.tFigureSmallTracking,
    lineHeight: typography.tFigureSmallLineHeight,
  },
  // The pairs: the label column, from its floor to its cap, and the rest.
  list: {
    boxSizing: 'border-box',
    columnGap: spacing.kansoMd,
    display: 'grid',
    gridTemplateColumns: {
      default: `fit-content(${LABEL_CAP}) minmax(0, 1fr)`,
      [STACKED]: 'minmax(0, 1fr)',
    },
    marginBlock: 0,
    rowGap: { default: spacing.kansoXs, [STACKED]: spacing.kansoMd },
  },
  // One pair, laid on the list's columns, so every label shares one column.
  // The label sits on its value's first baseline, which a taller Tag or Copy
  // button beside the value would otherwise push below it.
  pair: {
    alignItems: 'baseline',
    boxSizing: 'border-box',
    display: 'grid',
    gridColumn: '1 / -1',
    gridTemplateColumns: 'subgrid',
  },
  // The container the query asks, and the list's 13/18.
  root: {
    boxSizing: 'border-box',
    containerType: 'inline-size',
    fontFamily: typography.fontFamilyPlain,
    fontSize: typography.tLabelSize,
    fontWeight: typography.weightRegular,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
    minInlineSize: 0,
  },
  term: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    minInlineSize: { default: LABEL_FLOOR, [STACKED]: 0 },
    overflowWrap: 'anywhere',
  },
  value: {
    minInlineSize: 0,
    overflowWrap: 'anywhere',
  },
})

type KeyValueListItem = {
  /**
   * The text the pair's Copy button puts on the clipboard. With it, the pair
   * ends in a Copy button named with its label, "Copy Token ID", which
   * confirms and announces as CopyField's does.
   */
  copyValue?: string
  /** React's key for the pair. Defaults to its index. */
  id?: Key
  /**
   * Whether the value is a figure — a version, an amount, an identifier — set
   * in the mono figure style with tabular figures.
   * @default false
   */
  isFigure?: boolean
  /**
   * The label, such as "Access". A string, since it also names the pair's
   * Copy button.
   */
  label: string
  /**
   * A Tag drawn after the value, such as one saying the value expires soon.
   * The two sit 8px apart and wrap together.
   */
  tag?: ReactNode
  /** The value. Usually text; it wraps where it is long. */
  value: ReactNode
}

type KeyValueListProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'aria-label' | 'aria-labelledby' | 'children'
> & {
  /**
   * A name for the list, for a page with more than one. On the root, which
   * becomes a named group; ARIA gives a `dl` no role, so a name put on it is
   * one screen readers drop.
   */
  'aria-label'?: string
  /** What names the list, for a page with more than one. As `aria-label`. */
  'aria-labelledby'?: string
  /** The pairs, in reading order. */
  items: readonly KeyValueListItem[]
}

/**
 * Label and value pairs for the details of one thing, as a description list:
 * the label beside its value on a wide list, above it on a narrow one. A
 * value can be a figure, carry a Tag, or end in a Copy button.
 *
 * ```tsx
 * <KeyValueList
 *   items={[
 *     { label: 'Access', value: 'Read only' },
 *     { isFigure: true, label: 'Version', value: '2.8.1' },
 *     { copyValue: 'a1b2c3', isFigure: true, label: 'Token ID', value: 'a1b2c3' },
 *   ]}
 * />
 * ```
 *
 * The root is a query container, so it takes the width its container gives
 * it; inside a parent that sizes to its content, give it a width.
 */
function KeyValueList({
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  items,
  ...props
}: KeyValueListProps & RefAttributes<HTMLDivElement>): ReactElement {
  // A group only when it has a name: an unnamed group says nothing a reader
  // needs, and the root is otherwise a plain box. An empty string names
  // nothing, so it counts as no name and is not written.
  const label = ariaLabel === '' ? undefined : ariaLabel
  const labelledBy = ariaLabelledBy === '' ? undefined : ariaLabelledBy
  const named = label !== undefined || labelledBy !== undefined
  return (
    <div
      aria-label={label}
      aria-labelledby={labelledBy}
      role={named ? 'group' : undefined}
      {...props}
      {...mergeStyles(stylex.props(styles.root), props)}
    >
      <dl {...stylex.props(styles.list)}>
        {items.map((item, index) => (
          <Pair item={item} key={item.id ?? index} />
        ))}
      </dl>
    </div>
  )
}

function Pair({ item }: { item: KeyValueListItem }) {
  const termId = useId()
  const value = useRef<HTMLSpanElement>(null)

  return (
    <div {...stylex.props(styles.pair)}>
      <dt id={termId} {...stylex.props(styles.term)}>
        {item.label}
      </dt>
      <dd {...stylex.props(styles.definition)}>
        <span {...stylex.props(styles.content)}>
          <span
            ref={value}
            {...stylex.props(
              styles.value,
              item.isFigure === true && styles.figure,
            )}
          >
            {item.value}
          </span>
          {item.tag}
        </span>
        {item.copyValue === undefined ? null : (
          <CopyButton
            nameId={termId}
            selectTarget={value}
            value={item.copyValue}
          />
        )}
      </dd>
    </div>
  )
}

export type { KeyValueListItem, KeyValueListProps }

export default KeyValueList
