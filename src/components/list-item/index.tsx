'use client'

import type { HTMLAttributes, ReactNode, RefAttributes } from 'react'

import * as stylex from '@stylexjs/stylex'

import { playOnKey } from '../../hooks/playOnKey'
import { useRipple } from '../../hooks/useRipple'
import { refCallback } from '../../render/ref'
import { RowContent } from '../../row'
import { rowStyles } from '../../row/styles'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStyles } from '../../styles/merge'
import { pseudoLayers } from '../../styles/state-layer'

/** How tall a row stands: Kanso's 60px row, or its 44px compact one. */
type ListItemDensity = 'compact' | 'default'

type ListItemProps = {
  /** The row's title — the one thing it is mostly about. */
  children?: ReactNode
  /**
   * How tall the row stands: `default`, Kanso's 60px row, or `compact`, its
   * 44px row for one-line rows on the web. A row whose text wraps grows past
   * either.
   * @default 'default'
   */
  density?: ListItemDensity
  /**
   * Renders a `<button>` that takes Kanso's hover and focus layers and
   * ripples at its pressed layer, for a row that is itself pressable, such
   * as one that opens what it names. Its name is its text, title first.
   * Leave it off for a row that only presents.
   *
   * Only an interactive row takes `onClick`, `onContextMenu` and the pointer
   * handlers. A row that only presents is a `<div>` that cannot be focused or
   * operated from the keyboard, so a handler on it would answer a mouse and
   * nothing else.
   *
   * An interactive row's slots hold content and never a control. The row is
   * one button, and a checkbox, a switch, a link or a button inside it is
   * invalid HTML: axe reports it as nested interactive content, and React
   * warns as well when the control is itself a button. A row that carries a
   * control is a presenting row, or a `List.Item`, whose rows are built to
   * hold them.
   * @default false
   */
  interactive?: boolean
  /**
   * Draws the row disabled, in Kanso's disabled treatment: its text at 38%
   * of `ink`, the line under the title and the overline included, and its
   * leading and trailing content faded to 38%. Kanso's page leaves a row
   * that cannot be used out rather than disabling it, so prefer that. An interactive row's button is disabled
   * outright: it takes no focus, no hover tint, no press and no ripple. A row
   * that only presents has nothing to disable, and is marked `aria-disabled`
   * instead so the state it draws is announced as well.
   * @default false
   */
  isDisabled?: boolean
  /**
   * Content before the title: an avatar, as Kanso leads a row a person did,
   * the time, as it leads a row time orders, an icon, or on a row that is
   * not `interactive`, a checkbox. Hide an avatar from assistive technology
   * with its `decorative` when the row's text names the person.
   */
  leading?: ReactNode
  /**
   * A line above the title, in the same 13px `ink-muted` the line under it
   * takes — a category, a date, a status.
   */
  overline?: ReactNode
  /**
   * The line under the title, Kanso's meta line: 13px in `ink-muted`, such
   * as a date and who did it, or a status in words.
   */
  supporting?: ReactNode
  /**
   * Content after the title, set in Kanso's mono figure: an amount with its
   * sign, a chevron on a row that opens something, or on a row that is not
   * `interactive`, a control. One thing, never two.
   */
  trailing?: ReactNode
} & HTMLAttributes<HTMLElement> &
  // The handlers a press delivers, which a row that only presents refuses:
  // with no role, no `tabIndex` and no key handler, it would run them for a
  // pointer alone. `never` rather than leaving them out, since an omitted key
  // is still accepted from the `HTMLAttributes` beside it.
  (
    | {
        interactive: true
      }
    | {
        interactive?: false
        onClick?: never
        onContextMenu?: never
        onPointerCancel?: never
        onPointerDown?: never
        onPointerLeave?: never
        onPointerUp?: never
      }
  )

/**
 * One row, flat on the paper, as Kanso's ListItem page draws it: a lead, a
 * title with a line under it, and a trail, at least 60px tall, or 44px
 * `compact`. The layout and the states are the row module's in `src/row`,
 * shared with List's rows; what is here is the element around them — a
 * `<div>` that presents, or a `<button>` that ripples — and the props that
 * fill the slots.
 *
 * ```tsx
 * <ListItem
 *   leading={<Avatar decorative name="Ada Lovelace" />}
 *   supporting="Supporting line"
 *   trailing="+01.00"
 * >
 *   Headline
 * </ListItem>
 * ```
 *
 * For a list of rows a person moves through, selects or acts on, use List,
 * which draws the same row with a hairline between each.
 */
function ListItem({
  children,
  density = 'default',
  interactive = false,
  isDisabled = false,
  leading,
  onClick,
  onContextMenu,
  onPointerCancel,
  onPointerDown,
  onPointerLeave,
  onPointerUp,
  overline,
  ref,
  supporting,
  trailing,
  ...props
}: ListItemProps & RefAttributes<HTMLButtonElement | HTMLDivElement>) {
  // The consumer's own pointer handlers are handed to useRipple to merge
  // rather than left in `props` to be spread over its handlers afterwards,
  // which is what Card and Button do and for the same reason: a plain spread
  // means whichever object comes last silently wins, so an onClick on the
  // call site would replace the one that ends the press and the row would
  // stay visibly pressed. The hook runs its own handler first and the
  // consumer's second, and hands them straight back when the ripple is off,
  // which is what puts them on the presenting <div> below. The host is
  // `HTMLElement` rather than the button: the same handlers now reach both
  // elements, and only the type `ListItemProps` already declares is assignable
  // to a <div>'s props as well as a <button>'s.
  //
  // Off on a disabled row as well as on one that only presents. A press on a
  // disabled button still delivers its pointerdown and pointerup, and
  // withholds only the click, which is what ends a press — so a ripple left
  // on would start and then stay drawn.
  const ripple = useRipple<HTMLElement>(
    interactive && !isDisabled,
    {
      onClick,
      onContextMenu,
      onPointerCancel,
      onPointerDown,
      onPointerLeave,
      onPointerUp,
    },
    false,
    false,
    'kanso',
  )
  const compact = density === 'compact' && rowStyles.kansoCompact
  const disabled = isDisabled && [
    rowStyles.kansoDisabled,
    kansoDisabled.colorContentGray,
  ]

  // A presenting row is a <div> and an interactive one a <button>, so the
  // ref is typed as either and handed to each as the callback both accept —
  // see src/render/ref.ts.
  const forwarded = refCallback(ref)

  const content = (
    <RowContent
      isDisabled={isDisabled}
      leading={leading}
      overline={overline}
      supporting={supporting}
      trailing={trailing}
      variant="kanso"
    >
      {children}
    </RowContent>
  )

  // `disabled` goes last in both lists. On the button that is what lets it
  // win over the interactive style, as it does on every collection item:
  // StyleX replaces a property whole, which takes the hover, focus and
  // pressed layers and the pointer cursor with it.
  if (!interactive) {
    return (
      <div
        aria-disabled={isDisabled || undefined}
        ref={forwarded}
        {...props}
        {...ripple.handlers}
        {...mergeStyles(
          stylex.props(rowStyles.base, rowStyles.kanso, compact, disabled),
          props,
        )}
      >
        {content}
      </div>
    )
  }

  return (
    <button
      disabled={isDisabled}
      ref={forwarded}
      type="button"
      {...ripple.handlers}
      {...props}
      // A key reaches the row as no pointer at all, so it plays the ripple
      // itself, which is the one pressed layer the row draws — see
      // `pseudoLayers` in src/styles/state-layer.ts.
      onKeyDown={playOnKey(ripple.play, props.onKeyDown)}
      {...mergeStyles(
        stylex.props(
          rowStyles.base,
          rowStyles.kanso,
          rowStyles.kansoInteractive,
          focus.kansoRingInset,
          !isDisabled && pseudoLayers.hoverAndFocus,
          compact,
          disabled,
        ),
        props,
      )}
    >
      {content}
      {ripple.surface}
    </button>
  )
}

export type { ListItemDensity, ListItemProps }

export default ListItem
