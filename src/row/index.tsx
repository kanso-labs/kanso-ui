import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useContext } from 'react'

import { hasContent } from '../render/content'
import { kansoDisabled } from '../styles/kanso-disabled'
import { RowOnValueLineContext } from './context'
import { rowStyles, supportingTone } from './styles'

interface RowContentProps {
  /**
   * The caret a tree row opens with, ahead of `selection` and `leading`.
   * Faded with `leading` while the row is disabled.
   */
  chevron?: ReactNode
  /** The row's headline — the one thing it is mostly about. */
  children?: ReactNode
  /**
   * Whether the row is disabled. The supporting line takes the row's own
   * faded colour when it is, rather than staying at full strength in the
   * muted role, and the leading and trailing content fades with it.
   * @default false
   */
  isDisabled?: boolean
  /**
   * Whether the headline is drawn heavier than its variant's own weight, for
   * a row marked without the container a selected one takes. The navigation
   * drawer's trail to the current row is what asks for it.
   * @default false
   */
  isEmphasized?: boolean
  /**
   * Whether the row is selected. The supporting line takes the selected
   * container's own content role when it is, rather than staying in the
   * muted role it draws on the surface.
   * @default false
   */
  isSelected?: boolean
  /** Content before the headline: an avatar, an icon, a checkbox. */
  leading?: ReactNode
  /**
   * A line above the headline, in the page's label-small and the same muted
   * role the supporting line takes.
   */
  overline?: ReactNode
  /**
   * The checkbox a selecting row draws, between `chevron` and `leading`.
   * React Aria disables it with the row and it draws that state itself, so
   * it stays out of the fade the rest of the slot takes rather than fading
   * twice.
   */
  selection?: ReactNode
  /**
   * Styles added to the row's three parts — the leading slot, the column
   * holding the headline and its lines, and the trailing slot — for a caller
   * that lays the row out on a grid of its own, as Timeline does at large
   * text, where it has to place each part. Nothing a row draws by default
   * reads them.
   */
  slotStyles?: RowSlotStyles
  /** A second line under the headline, in the muted role. */
  supporting?: ReactNode
  /** Content after the headline, such as an amount or a control. */
  trailing?: ReactNode
  /**
   * Which spec page's row this is. A list item's headline is body-large; a
   * menu item's label and a navigation drawer row's are label-large; Kanso's
   * row, which ListItem and List draw, sets its title at 16/22 and weight
   * 500 and its trail in mono; Kanso's menu item, which Menu draws, sets its
   * label at 15/20 in `t-body`. The element around the content applies the
   * matching `rowStyles.list`, `rowStyles.menu`, `rowStyles.drawer` or
   * `rowStyles.kanso` beside `rowStyles.base`.
   * @default 'list'
   */
  variant?: RowVariant
}

/** Styles for a row's three parts — see `RowContentProps.slotStyles`. */
interface RowSlotStyles {
  leading?: stylex.StyleXStyles
  main?: stylex.StyleXStyles
  trailing?: stylex.StyleXStyles
}

type RowVariant = 'drawer' | 'kanso' | 'kansoMenu' | 'list' | 'menu'

/**
 * The inside of a row: the leading slot, the headline with its supporting
 * line, and the trailing slot, each rendered only when given. The element
 * around it is the caller's — ListItem's div or button, a collection's item —
 * and takes `rowStyles.base`, the variant's own style, and whichever states
 * apply; this is what every one of them puts inside it, so a list, a menu, a
 * tree and a drawer draw the same row.
 *
 * Not a component of the library's own and not exported; see `src/field` for
 * the same arrangement around a field.
 */
function RowContent({
  chevron,
  children,
  isDisabled = false,
  isEmphasized = false,
  isSelected = false,
  leading,
  overline,
  selection,
  slotStyles,
  supporting,
  trailing,
  variant = 'list',
}: RowContentProps) {
  // The drawer's label is the menu's, so the two share the headline style;
  // what they do not share is the container a selected row brings, which is
  // why the tone below still asks which variant this is.
  const label = variant === 'drawer' || variant === 'menu'
  const kansoMenu = variant === 'kansoMenu'
  const kanso = variant === 'kanso' || kansoMenu
  const onValueLine = useContext(RowOnValueLineContext)
  const tone = supportingTone(variant, { isDisabled, isSelected })
  const faded =
    isDisabled &&
    (kanso
      ? [rowStyles.kansoSlotDisabled, kansoDisabled.opacityContent]
      : rowStyles.slotDisabled)
  const meta = kanso ? rowStyles.kansoMeta : null
  const headline = kanso
    ? [
        kansoMenu ? rowStyles.kansoMenuHeadline : rowStyles.kansoHeadline,
        isSelected && rowStyles.kansoHeadlineSelected,
      ]
    : label
      ? rowStyles.headlineMenu
      : rowStyles.headlineList
  const handedBack = isSelected && rowStyles.slotSelected
  const outermost = !hasContent(chevron) && !hasContent(selection)
  const leadingSlot = !hasContent(leading) ? null : (
    <span
      {...stylex.props(
        rowStyles.slot,
        faded,
        handedBack,
        outermost && slotStyles?.leading,
      )}
    >
      {leading}
    </span>
  )
  return (
    <>
      {/*
       * The caret, the checkbox and the leading content share one slot, with
       * nothing between them, so a column of rows lines each of them up. The
       * two that fade are slots of their own inside it, and so is the
       * checkbox, which a selected row hands back to forced colours with the
       * leading content — see `slotSelected` — while the caret, a button
       * drawn in the row's own colour, stays with the row.
       */}
      {outermost ? (
        leadingSlot
      ) : (
        <span {...stylex.props(rowStyles.slot, slotStyles?.leading)}>
          {!hasContent(chevron) ? null : (
            <span {...stylex.props(rowStyles.slot, faded)}>{chevron}</span>
          )}
          {!hasContent(selection) ? null : (
            <span {...stylex.props(rowStyles.slot, handedBack)}>
              {selection}
            </span>
          )}
          {leadingSlot}
        </span>
      )}
      <span
        {...stylex.props(
          rowStyles.main,
          kanso && rowStyles.kansoMain,
          slotStyles?.main,
        )}
      >
        {!hasContent(overline) ? null : (
          <span {...stylex.props(rowStyles.overline, meta, tone)}>
            {overline}
          </span>
        )}
        <span
          {...stylex.props(
            headline,
            isEmphasized && rowStyles.headlineEmphasis,
            onValueLine && rowStyles.headlineOnValueLine,
          )}
        >
          {children}
        </span>
        {!hasContent(supporting) ? null : (
          <span {...stylex.props(rowStyles.supporting, meta, tone)}>
            {supporting}
          </span>
        )}
      </span>
      {!hasContent(trailing) ? null : (
        <span
          {...stylex.props(
            rowStyles.slot,
            kanso && !kansoMenu && rowStyles.kansoTrail,
            faded,
            slotStyles?.trailing,
          )}
        >
          {trailing}
        </span>
      )}
    </>
  )
}

export type { RowContentProps, RowSlotStyles, RowVariant }

export { RowContent }
