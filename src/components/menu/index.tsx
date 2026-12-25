'use client'

import type {
  ComponentProps,
  ReactElement,
  ReactNode,
  RefAttributes,
} from 'react'
import type {
  ClassNameOrFunction,
  MenuItemRenderProps,
  PopoverRenderProps,
  MenuItemProps as RACMenuItemProps,
  MenuLoadMoreItemProps as RACMenuLoadMoreItemProps,
  MenuProps as RACMenuProps,
  MenuSectionProps as RACMenuSectionProps,
  MenuTriggerProps as RACMenuTriggerProps,
  StyleOrFunction,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useContext, useEffect, useMemo, useRef } from 'react'
import {
  AutocompleteStateContext,
  Header,
  Keyboard,
  Menu as RACMenu,
  MenuItem as RACMenuItem,
  MenuLoadMoreItem as RACMenuLoadMoreItem,
  MenuSection as RACMenuSection,
  MenuTrigger as RACMenuTrigger,
  SubmenuTrigger as RACSubmenuTrigger,
  Text,
} from 'react-aria-components'

import type { OverlayAlign, OverlaySide } from '../../styles/overlay'

import {
  CollectionEmpty,
  CollectionLoadMore,
  CollectionStatus,
} from '../../collection'
import { textOf } from '../../collection/text'
import { CheckGlyph, ChevronEndGlyph } from '../../glyphs'
import { useRipple } from '../../hooks/useRipple'
import { KeycapToneContext } from '../../keycap/context'
import { OverlayScope } from '../../overlay'
import { Popup } from '../../overlay/popup'
import { mergeRefs } from '../../render/ref'
import { RowContent } from '../../row'
import { rowStyles, supportingTone } from '../../row/styles'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStatefulStyles, mergeStyles } from '../../styles/merge'
import { overlay, placementOf, popupOrigin } from '../../styles/overlay'
import { stateLayers } from '../../styles/state-layer'
import {
  colors,
  motion,
  radii,
  shadows,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'
import Divider from '../divider'

// Kanso's menu, from its Menu page and the `k-menu` classes: a short list
// of actions floating over the page from a button. The surface is
// `kanso-surface` with Kanso's 12px corner and `shadow-2`, at least 220px
// wide and at most 280, with 4px above and below its items. It fades in over
// 300ms and out over 150ms, and nothing slides; reduced motion turns the fade
// off. Kanso's page fades it out over the same 300ms it fades in by; the
// shorter exit is a deliberate departure, see `exiting`.
//
// An item is 44px, 16px in at either end with 12px between its parts: a
// 20px icon in `ink-muted`, the label in `t-body` and `ink`, and a shortcut
// at the end in mono, `ink-muted`, 500 at 12/16. Hover, focus and press lay
// Kanso's 8%, 10% and 12% layers of the item's colour over it, and the ring
// is Kanso's 2px `focus-ring` — drawn inside the item rather than 2px
// outside it, where the page puts it, since the item runs the surface's
// whole width and the surface clips what scrolls. A divider is the
// `divider` hairline with 4px either side. `isCritical` draws the
// destructive item, label and icon, in `critical`; the page puts it last,
// after a divider, and its verb says what it does, so the colour is never
// the only cue.
//
// Kanso's menu has no chosen item and no disabled one. The library keeps
// both: a chosen item carries the check in `ink` with its label at weight
// 600, on no container, and a disabled item is `ink` at 38%.
//
// Escape closes the menu and returns focus to the trigger, Tab closes it and
// moves on, the arrows move and wrap, Home and End go to the ends, and typing
// jumps to the item whose label starts with what was typed — React Aria's
// menu, unchanged.
//
// Six parts, because everything a menu holds takes arbitrary content:
// `Menu.Content`, `Menu.Item`, `Menu.Section`, `Menu.Divider`,
// `Menu.Submenu` and `Menu.LoadMore`. A `Button` or `IconButton` placed
// directly inside `Menu` is the trigger, wired through React Aria's context
// rather than a part of ours — the same arrangement Sheet and Popover use.
//
// Four things are worth knowing about how this maps onto React Aria.
//
// **The item's styles are a function of its render state.** StyleX cannot
// target `[data-selected]` on the element it is styling, so selection,
// disabled and the rest are read from the state React Aria hands the
// `className` function, wrapped in `mergeStatefulStyles` so a call site's own
// `className` survives.
//
// **A shortcut goes through React Aria's `Keyboard` slot**, and the label
// through its `Text` slot. The second is what makes the first work: React
// Aria points the item's `aria-labelledby` at the labelled text, so a screen
// reader reads the label alone and announces the keystroke separately. Left
// as plain content, the item's name is its whole text and the shortcut is
// read as part of what the item does. The keycap itself is the library's.
// Given `keyShortcuts` as well, the item says the keys through
// `aria-keyshortcuts`, as Kanso's page asks, and the drawn shortcut is
// hidden from a screen reader so they are not said twice.
// The shortcut's colour follows the item's state as the supporting line's
// does, through the same `supportingTone`, and a selected or disabled item
// hands a keycap inside it the `inherit` tone, so the keycap follows too.
//
// **A submenu's arrow is drawn from render state, not from a prop.** React
// Aria reports `hasSubmenu` on the item inside a `SubmenuTrigger`, so an item
// that opens one gets the chevron without the call site saying so twice. The
// glyph carries no direction of its own, so the style mirrors it under a
// right-to-left writing mode.
//
// **A menu's children are a collection**, so anything that is not an item is
// dropped: React Aria walks them looking for items and finds a search input
// no place to be. `Menu.Content` therefore takes a `search` slot, drawn on
// the surface above the items — which is also what puts the bar and the
// items inside one `Autocomplete` when the menu is filtered.
//
// **A divider needs no slot from the call site.** React Aria's menu
// provides the separator context, which is what `Menu.Divider` picks up —
// that is why Divider moved onto React Aria in Phase 0. What is added here
// is Kanso's `divider` hairline and its 4px either side.

const MENU_MIN = '220px'
const MENU_MAX = '280px'

// Kanso's menu fades in and out; nothing slides or grows.
const fadeIn = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
})

const fadeOut = stylex.keyframes({
  from: { opacity: 1 },
  to: { opacity: 0 },
})

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records.
const FORCED_COLORS = '@media (forced-colors: active)'

const styles = stylex.create({
  // The check on a chosen item, at Kanso's 20px icon size, in the item's
  // own colour.
  check: {
    blockSize: sizing.kansoIconMd,
    boxSizing: 'border-box',
    flexShrink: 0,
    inlineSize: sizing.kansoIconMd,
  },
  // The chevron on an item that opens a submenu, in `ink-muted` as an icon
  // is. Mirrored under a right-to-left writing mode, since it points further
  // in rather than right.
  chevron: {
    blockSize: sizing.kansoIconMd,
    color: colors.inkMuted,
    inlineSize: sizing.kansoIconMd,
    transform: { ':dir(rtl)': 'scaleX(-1)', default: 'none' },
  },
  // The surface's own decisions, over the shared overlay's: Kanso's surface,
  // corner and shadow, 4px above and below the items, its width range, and
  // the fade in place of the overlay's scale.
  content: {
    // A badge's ring, in this surface's fill, and its own `ink` mark,
    // whatever ground the surface was opened from — see
    // src/components/badge.
    '--badge-count-color': 'initial',
    '--badge-mark-color': 'initial',
    '--kui-color-ring': colors.kansoSurface,
    animationDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationMedium2,
    },
    animationName: fadeIn,
    animationTimingFunction: motion.easingStandard,
    backgroundColor: colors.kansoSurface,
    borderRadius: radii.kansoMd,
    boxShadow: shadows.kanso2,
    color: colors.ink,
    maxInlineSize: MENU_MAX,
    minInlineSize: MENU_MIN,
    // The surface takes focus when it opens and nothing inside takes it
    // first, as a dialog does, and draws no ring of its own for it: the
    // items are where a keyboard goes next, and a menu with a search bar
    // above its items puts focus in the bar instead — see `SearchSlot`.
    outlineStyle: 'none',
    paddingBlock: spacing.kansoXs,
  },
  // Kanso's divider: the `divider` hairline with 4px either side of it.
  divider: {
    marginBlock: spacing.kansoXs,
  },
  // A closing menu fades out, which React Aria waits for before it unmounts
  // the surface. Over `duration-short2` on the accelerating curve, as
  // Material Design has a surface leave: quicker than it arrived, since the
  // person has already moved on, and gathering speed as it goes. The same
  // 300ms as the entrance left a surface that was no longer a menu over the
  // page for longer than it took to appear.
  //
  // Nothing on it answers a press once it starts to close: a press meant for
  // what lies beneath would otherwise land on an item that is going away,
  // or on the fading surface itself, and do nothing.
  exiting: {
    animationDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationShort2,
    },
    animationFillMode: 'forwards',
    animationName: fadeOut,
    animationTimingFunction: motion.easingEmphasizedAccelerate,
    pointerEvents: 'none',
  },
  // A section's heading, at the item's own inline padding so it lines up
  // with the labels under it. Kanso's page names no heading, so it is a
  // field label's `t-label` in `ink-muted`, with more room above than below
  // so it reads as belonging to what follows.
  header: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.tLabelWeight,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
    paddingBlockEnd: spacing.kansoXs,
    paddingBlockStart: spacing.kansoMd,
    paddingInline: spacing.kansoLg,
  },
  // A leading icon, at Kanso's 20px in `ink-muted`, or in `critical` on a
  // destructive item.
  icon: {
    alignItems: 'center',
    color: colors.inkMuted,
    display: 'flex',
    fontSize: sizing.kansoIconMd,
  },
  iconCritical: {
    color: colors.critical,
  },
  // A disabled item's icon takes the slot's colour, which fades once.
  iconDisabled: {
    color: 'inherit',
  },
  // Kanso's item: 44px, 16px in at either end, 12px between its parts.
  // Listed after the row's own styles, whose values it replaces.
  item: {
    color: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
    cursor: 'pointer',
    gap: spacing.kansoMd,
    minBlockSize: '44px',
    paddingBlock: spacing.kanso2xs,
    paddingInline: spacing.kansoLg,
  },
  // The destructive item, label and icon in `critical`.
  itemCritical: {
    color: { default: colors.critical, [FORCED_COLORS]: 'CanvasText' },
  },
  // A chosen item keeps the surface, its check and its weight saying so.
  // Under forced colours it is drawn as the platform draws a chosen option.
  itemSelected: {
    backgroundColor: { default: null, [FORCED_COLORS]: 'Highlight' },
    color: { default: colors.ink, [FORCED_COLORS]: 'HighlightText' },
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
  },
  // The row shown while more items are being fetched: the ring on its own,
  // centred, in a row the height of an item.
  loading: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    justifyContent: 'center',
    minBlockSize: '44px',
  },
  // The element with the menu role inside the surface, and the focus ring it
  // shows when a keyboard puts focus on the menu itself rather than an item.
  menu: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    outlineStyle: 'none',
  },
  // The ring of a chosen item under forced colours, where the item is
  // `Highlight`: `HighlightText`, and 2px further in, so a band of the
  // `Highlight` shows either side of it.
  ringOnSelected: {
    outlineColor: {
      default: colors.focusRing,
      [FORCED_COLORS]: 'HighlightText',
    },
    outlineOffset: { default: '-2px', [FORCED_COLORS]: '-4px' },
  },
  // What sits above the items: a search bar, inset 8px, with 8px under it.
  search: {
    boxSizing: 'border-box',
    paddingBlockEnd: spacing.kansoSm,
    paddingInline: spacing.kansoSm,
  },
  // Kanso's shortcut: the keys in mono at 500 and `t-caption`'s 12/16, in
  // `ink-muted` so the label stays the thing being read. On a disabled item
  // it fades with the label, `GrayText` with it under forced colours — the
  // rules the row's supporting line follows, through the same
  // `supportingTone`.
  shortcut: {
    color: colors.inkMuted,
    fontFamily: typography.fontFamilyMono,
    fontSize: typography.tCaptionSize,
    fontWeight: typography.weightMedium,
    letterSpacing: typography.tCaptionTracking,
    lineHeight: typography.tCaptionLineHeight,
  },
})

type MenuAlign = OverlayAlign

type MenuContentProps<T extends object = object> = {
  /**
   * Where the menu lines up along that side. Left out, a menu lines up with
   * the start of its trigger, and a submenu with the top of the item that
   * opens it.
   */
  align?: MenuAlign
  /** Moves the menu along that side, in pixels. */
  alignOffset?: number
  /**
   * Lands on the surface, which is the element a layout positions. A
   * function may compute the class from the surface's render state.
   */
  className?: ClassNameOrFunction<PopoverRenderProps>
  /**
   * Where to portal the menu. Defaults to the container of the `ThemeScope`
   * around it, which keeps the menu on that scope's tokens, or to the end of
   * `<body>` where there is none. A subtree themed through the `themeScope`
   * class has no container of its own, so point this inside it, or the menu
   * renders outside and keeps the page's tokens.
   */
  container?: Element
  /**
   * What the menu shows when nothing is in it — after a search that matched
   * nothing, usually. Left out, it is a muted row saying "No results" in the
   * I18nProvider's locale, which the surface also announces, so the menu
   * keeps a row's height rather than shrinking to its search bar. One of the
   * call site's own replaces the announcement as well as the row.
   */
  renderEmptyState?: RACMenuProps<T>['renderEmptyState']
  /**
   * Content drawn on the surface above the items — a search bar that filters
   * them, usually. It goes here rather than among the children because a
   * menu's children are a collection: React Aria walks them for items and
   * drops anything else, so an input written beside them disappears.
   *
   * To filter with it, wrap this whole part in `Autocomplete`, which puts
   * the bar and the items inside one wrapper. The bar takes focus as the
   * menu opens, however it was opened, so typing filters straight away,
   * and its query is cleared as the menu closes, so a reopened menu shows
   * every item.
   */
  search?: ReactNode
  /**
   * Which side of the trigger the menu opens on. Left out, a menu opens below
   * its trigger and a submenu at the inline end of the item that opens it,
   * where the item's chevron points — the places React Aria gives each.
   * Given `align` alone, the side is `bottom`. `start` and `end` follow the
   * writing direction, as a submenu does; `left` and `right` stay put in
   * either.
   */
  side?: MenuSide
  /**
   * How far the menu sits from the trigger, in pixels. Left out, React Aria's:
   * 8, or 0 for a menu opened with `trigger="contextMenu"`.
   */
  sideOffset?: number
  /** Lands on the surface, as `className` does. */
  style?: StyleOrFunction<PopoverRenderProps>
} & Omit<RACMenuProps<T>, 'className' | 'renderEmptyState' | 'style'>

type MenuDividerProps = Omit<ComponentProps<typeof Divider>, 'orientation'>

type MenuItemProps<T extends object = object> = {
  /** The item's label — what it does, starting with a verb. */
  children?: ReactNode
  /** A function may compute the class from the item's render state. */
  className?: RACMenuItemProps<T>['className']
  /**
   * Draws the destructive action, its label and icon, in `critical`. Put it
   * last, after a `Menu.Divider`, and name what it does in its label, so
   * the colour is never the only cue.
   * @default false
   */
  isCritical?: boolean
  /**
   * The keys that run the item, as `aria-keyshortcuts` writes them —
   * `Control+E`, say. Given, the item announces them through that attribute
   * and the drawn `shortcut` is hidden from a screen reader, so the keys are
   * not read twice.
   */
  keyShortcuts?: string
  /** Content before the label, usually a 20px icon, drawn in `ink-muted`. */
  leading?: ReactNode
  /**
   * The keystroke that runs the item, at the end of the row. Pass a `Keycap`
   * to draw it as one; a string is set in mono in `ink-muted`. Either
   * goes through React Aria's keyboard slot, so a screen reader announces it
   * apart from the label rather than reading the two as one name. It takes
   * the item's colour while the item is selected or disabled, and so does a
   * `Keycap` inside it, its rule included.
   */
  shortcut?: ReactNode
  /** A function may compute the style from the item's render state. */
  style?: RACMenuItemProps<T>['style']
  /** Content after the label, before the shortcut. */
  trailing?: ReactNode
} & Omit<RACMenuItemProps<T>, 'children' | 'className' | 'style'>

type MenuLoadMoreProps = Omit<RACMenuLoadMoreItemProps, 'children'> & {
  /**
   * What the row says while it is loading. Read by a screen reader; the ring
   * itself carries no text.
   * Left out, it is the word for it in the I18nProvider's locale — "Loading
   * more" in English.
   */
  label?: string
}

// `children` is optional here where React Aria makes it required, so the
// type reads the way Sheet's and Popover's do: a root that composes rather
// than one that has to be handed something. Sheet does the same for the same
// reason.
type MenuProps = Omit<RACMenuTriggerProps, 'children'> & {
  /** The trigger, then the `Menu.Content` it opens. */
  children?: ReactNode
}

type MenuSectionProps<T extends object = object> = Omit<
  RACMenuSectionProps<T>,
  'children'
> & {
  /**
   * The items in the section. A section built from data puts React Aria's
   * `Collection` in here rather than a render function, since the header is
   * an element beside them.
   */
  children?: ReactNode
  /**
   * The section's heading, rendered through React Aria's header so the
   * section is named by it. A section without one is a group with no name.
   */
  header?: ReactNode
}

type MenuSide = OverlaySide

type MenuSubmenuProps = {
  /**
   * The item that opens the submenu, then the `Menu.Content` it opens.
   * Exactly those two, in that order. The count is the type's to enforce;
   * the order is not, since every JSX element has the same type.
   */
  children: [trigger: ReactElement, content: ReactElement]
  /**
   * How long the pointer rests on the item before the submenu opens, in
   * milliseconds.
   * @default 200
   */
  delay?: number
}

// The default empty state, at module scope so every menu hands React Aria
// the same function.
function emptyState() {
  return <CollectionEmpty variant="menu" />
}

// What the item draws, from React Aria's render state. Built by a call
// rather than written inline at the prop, which is what react-perf's
// no-new-function-as-prop is after; the React Compiler memoises the result
// on its inputs.
//
// The render state decides three things: the chevron, which an item inside a
// SubmenuTrigger gets without the call site asking twice, the check on a
// selected item, and the supporting line's colour, which the row module takes
// from whether the row is selected or disabled.
//
// The check takes the leading slot where the item has leading content, in
// place of it, and comes at the end of the row where it has none. Either way
// the label stays where it was, so choosing an item moves nothing in the
// menu. Hidden from the tree, since React Aria's `aria-checked` already says
// the item is chosen.
//
// At the end of the row, an item that is not chosen keeps the check's 24dp
// empty in its place, in a menu that selects at all. The check comes after a
// shortcut, so drawn on the chosen item alone it pushed that item's keycap
// in from the others', and the shortcuts stopped forming a column. A menu
// that selects nothing has no check to make room for, and keeps none.
function itemContent(
  children: ReactNode,
  leading: ReactNode,
  shortcut: ReactNode,
  trailing: ReactNode,
  ripple: ReactNode,
  isCritical: boolean,
  keyShortcuts: string | undefined,
) {
  return (state: MenuItemRenderProps) => {
    const hasLeading = leading !== undefined && leading !== null
    const check = state.isSelected ? (
      <CheckGlyph {...stylex.props(styles.check)} />
    ) : hasLeading || state.selectionMode === 'none' ? undefined : (
      <span aria-hidden {...stylex.props(styles.check)} />
    )
    const icon = hasLeading ? (
      <span
        {...stylex.props(
          styles.icon,
          isCritical && styles.iconCritical,
          state.isDisabled && styles.iconDisabled,
        )}
      >
        {leading}
      </span>
    ) : undefined

    return (
      <>
        <RowContent
          isDisabled={state.isDisabled}
          isSelected={state.isSelected}
          leading={hasLeading ? (check ?? icon) : undefined}
          trailing={trailingOf(
            state,
            shortcut,
            trailing,
            hasLeading ? undefined : check,
            keyShortcuts !== undefined,
          )}
          variant="kansoMenu"
        >
          <Text slot="label">{children}</Text>
        </RowContent>
        {state.isDisabled ? null : ripple}
      </>
    )
  }
}

// StyleX cannot target `[data-selected]` on the element it is styling, so an
// item's state comes from the render state React Aria hands its className.
// The order matters: one state layer is drawn, the furthest state winning —
// pressed over focused over hovered — and `disabled` is applied last so its
// colour wins over every other. React Aria reports no hover, focus or press
// on a disabled item, so nothing has to outrank the layers. A label longer
// than the surface's 280px still wraps, and breaks inside a word that is
// wider than that, rather than running out of the surface and under the
// shortcut — the shared row's rule, which nothing here truncates.
function itemStyles(isCritical: boolean) {
  return (state: MenuItemRenderProps) =>
    stylex.props(
      rowStyles.base,
      styles.item,
      focus.kansoRingInset,
      state.isFocusVisible && focus.kansoRingInsetVisible,
      state.isSelected && styles.itemSelected,
      state.isFocusVisible && state.isSelected && styles.ringOnSelected,
      isCritical && styles.itemCritical,
      state.isPressed
        ? stateLayers.pressed
        : state.isFocusVisible
          ? stateLayers.focused
          : state.isHovered && stateLayers.hovered,
      state.isDisabled && [
        rowStyles.kansoDisabled,
        kansoDisabled.colorContentGray,
      ],
    )
}

/**
 * A list of actions opened from a control. Open state is React Aria's: pass
 * `isOpen` with `onOpenChange` to control it, or `defaultOpen` to let it keep
 * its own.
 *
 * A `Button` or `IconButton` placed directly inside opens it; everything the
 * menu shows goes in `Menu.Content`, since the trigger lives in the page
 * while the menu is portalled out to the end of the body.
 *
 * ```tsx
 * <Menu>
 *   <Button>Open</Button>
 *   <Menu.Content>
 *     <Menu.Item id="first">First item</Menu.Item>
 *   </Menu.Content>
 * </Menu>
 * ```
 *
 * The trigger's text names the menu, so the button is where a label goes.
 */
function Menu({ children, ...props }: MenuProps) {
  return <RACMenuTrigger {...props}>{children}</RACMenuTrigger>
}

/**
 * The menu itself, and the surface it is drawn on. React Aria names it after
 * the control that opened it, so `aria-label` here is ignored — name the
 * trigger instead.
 *
 * The call site's `className` and `style` land on the surface, which is the
 * element a layout positions.
 *
 * The placement and the offsets are passed on only where the call site gives
 * them. React Aria hands the popover a placement of its own through context —
 * below the trigger for a menu, at the item's inline end for a submenu — and
 * a prop set here replaces it, so a default written here opened every
 * submenu below its item, over the rest of the menu it came from.
 *
 * A menu with nothing in it shows a muted "No results" row in place of its
 * items, and says so through a status on the surface, which is what a search
 * that matches nothing leaves; pass `renderEmptyState` to draw something
 * else.
 */
function MenuContent<T extends object = object>({
  align,
  alignOffset,
  className,
  container,
  ref,
  search,
  side,
  sideOffset,
  style,
  ...props
}: MenuContentProps<T> & RefAttributes<HTMLElement>) {
  return (
    <OverlayScope>
      <Popup
        crossOffset={alignOffset}
        offset={sideOffset}
        placement={
          side === undefined && align === undefined
            ? undefined
            : placementOf(side ?? 'bottom', align ?? 'start')
        }
        // The surface, where the call site's class and style land, rather than
        // the menu inside it, which takes the rest of the props.
        ref={ref}
        // oxlint-disable-next-line typescript/no-deprecated -- its replacement, UNSAFE_PortalProvider, is not exported by react-aria-components
        UNSTABLE_portalContainer={container}
        {...mergeStatefulStyles(surfaceStyles, { className, style })}
      >
        <CollectionStatus>
          {search === undefined ? null : <SearchSlot>{search}</SearchSlot>}
          <RACMenu<T>
            renderEmptyState={emptyState}
            {...props}
            {...stylex.props(styles.menu)}
          />
        </CollectionStatus>
      </Popup>
    </OverlayScope>
  )
}

// What a press on the search slot focuses: its field's own control.
const SEARCH_CONTROL = 'input, textarea, [contenteditable="true"]'

/**
 * A rule between groups of items. It takes its role from the menu around it,
 * so it needs no slot from the call site.
 */
function MenuDivider(props: MenuDividerProps) {
  return (
    <Divider {...props} {...mergeStyles(stylex.props(styles.divider), props)} />
  )
}

/**
 * One action. Its slots are the row's: `leading` before the label, the label
 * as children, and `trailing` after it, with `shortcut` at the end. An item
 * that opens a submenu draws the chevron itself.
 */
function MenuItem<T extends object = object>({
  children,
  isCritical = false,
  keyShortcuts,
  leading,
  onContextMenu,
  onPointerCancel,
  onPointerDown,
  onPointerLeave,
  onPointerUp,
  shortcut,
  textValue,
  trailing,
  ...props
}: MenuItemProps<T> & RefAttributes<HTMLDivElement>) {
  // The press ripple List's rows draw — see ListItem there — at Kanso's 12%.
  const ripple = useRipple<HTMLDivElement>(
    true,
    {
      onContextMenu,
      onPointerCancel,
      onPointerDown,
      onPointerLeave,
      onPointerUp,
    },
    true,
    false,
    'kanso',
  )
  // React Aria's item passes no `aria-keyshortcuts` on, so the attribute is
  // set on the element it renders, beside the call site's own ref. Read off
  // `props` rather than destructured, so the compiler sees a prop holding
  // still rather than a ref read during render.
  const announce = useMemo(
    () =>
      keyShortcuts === undefined
        ? undefined
        : (node: HTMLDivElement | null) => {
            node?.setAttribute('aria-keyshortcuts', keyShortcuts)
            return () => {
              node?.removeAttribute('aria-keyshortcuts')
            }
          },
    [keyShortcuts],
  )
  const ref = useMemo(
    () => mergeRefs(announce, props.ref ?? undefined),
    [announce, props.ref],
  )

  return (
    <RACMenuItem
      textValue={textValue ?? textOf(children)}
      {...ripple.handlers}
      {...props}
      {...mergeStatefulStyles(itemStyles(isCritical), props)}
      ref={ref}
    >
      {itemContent(
        children,
        leading,
        shortcut,
        trailing,
        ripple.surface,
        isCritical,
        keyShortcuts,
      )}
    </RACMenuItem>
  )
}

/**
 * The row shown while more items are being fetched. React Aria calls
 * `onLoadMore` when it comes into view, and draws it only while `isLoading`.
 */
function MenuLoadMore({
  label,
  ...props
}: MenuLoadMoreProps & RefAttributes<HTMLDivElement>) {
  return (
    <RACMenuLoadMoreItem
      {...props}
      {...mergeStyles(stylex.props(styles.loading), props)}
    >
      <CollectionLoadMore diameter="24px" label={label} />
    </RACMenuLoadMoreItem>
  )
}

/**
 * A named group of items. `header` names it, and is what a screen reader
 * reads before the items inside.
 */
function MenuSection<T extends object = object>({
  children,
  header,
  ...props
}: MenuSectionProps<T> & RefAttributes<HTMLElement>) {
  return (
    <RACMenuSection {...props}>
      {header === undefined ? null : (
        <Header {...stylex.props(styles.header)}>{header}</Header>
      )}
      {children}
    </RACMenuSection>
  )
}

/**
 * An item that opens a menu of its own. Takes exactly two children: the
 * `Menu.Item` that opens it, then the `Menu.Content` it opens.
 */
function MenuSubmenu(props: MenuSubmenuProps) {
  return <RACSubmenuTrigger {...props} />
}

/**
 * The search bar above a menu's items, mounted only while the menu is open.
 *
 * Its field takes focus as it mounts. React Aria's popover otherwise took
 * focus itself whenever a pointer opened the menu, so typing went nowhere
 * and only a keyboard's Enter happened to land in the field. Mounted before
 * the items, so the popover finds focus already inside it and leaves it.
 *
 * The query is cleared as it unmounts. The `Autocomplete` that filters the
 * items wraps this whole part and outlives the popover, so its query did
 * too: a menu filtered, used and reopened came back filtered.
 */
function SearchSlot({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const autocomplete = useContext(AutocompleteStateContext)
  // The latest state, for the cleanup below to clear: the state object is a
  // new one on every render, and the effect that mounts the bar runs once.
  const latest = useRef(autocomplete)

  useEffect(() => {
    latest.current = autocomplete
  })

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(SEARCH_CONTROL)?.focus()
    return () => {
      latest.current?.setInputValue('')
    }
  }, [])

  return (
    <div ref={ref} {...stylex.props(styles.search)}>
      {children}
    </div>
  )
}

// The surface grows from the edge it is anchored by, which is what makes it
// read as coming out of the trigger. Built by a call rather than written
// inline at the prop, which is what react-perf's no-new-function-as-prop is
// after.
function surfaceStyles(state: PopoverRenderProps) {
  return stylex.props(
    overlay.popup,
    styles.content,
    popupOrigin(state.placement),
    state.isExiting && styles.exiting,
  )
}

/** What sits after the label: the call site's content, then the shortcut or
 * the submenu's chevron. */
function trailingOf(
  state: MenuItemRenderProps,
  shortcut: ReactNode,
  trailing: ReactNode,
  check: ReactNode,
  announced: boolean,
) {
  if (state.hasSubmenu) {
    return (
      <>
        {trailing}
        <ChevronEndGlyph {...stylex.props(styles.chevron)} />
      </>
    )
  }
  if (shortcut === undefined && trailing === undefined && check === undefined) {
    return undefined
  }
  return (
    <>
      {trailing}
      {shortcut === undefined ? null : announced ? (
        // `aria-keyshortcuts` on the item says the keys, so the drawn ones
        // are hidden rather than read a second time.
        <span
          aria-hidden
          {...stylex.props(styles.shortcut, supportingTone('kansoMenu', state))}
        >
          <KeycapToneContext value={state.isDisabled ? 'inherit' : 'neutral'}>
            {shortcut}
          </KeycapToneContext>
        </span>
      ) : (
        <Keyboard
          {...stylex.props(styles.shortcut, supportingTone('kansoMenu', state))}
        >
          <KeycapToneContext value={state.isDisabled ? 'inherit' : 'neutral'}>
            {shortcut}
          </KeycapToneContext>
        </Keyboard>
      )}
      {check}
    </>
  )
}

Menu.Content = MenuContent
Menu.Divider = MenuDivider
Menu.Item = MenuItem
Menu.LoadMore = MenuLoadMore
Menu.Section = MenuSection
Menu.Submenu = MenuSubmenu

export type {
  MenuAlign,
  MenuContentProps,
  MenuDividerProps,
  MenuItemProps,
  MenuLoadMoreProps,
  MenuProps,
  MenuSectionProps,
  MenuSide,
  MenuSubmenuProps,
}

export {
  MenuContent,
  MenuDivider,
  MenuItem,
  MenuLoadMore,
  MenuSection,
  MenuSubmenu,
}

export default Menu
