import type { ReactNode, RefAttributes } from 'react'
import type {
  FocusableElement,
  LinkRenderProps,
  LinkProps as RACLinkProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useContext, useId } from 'react'
import { Link as RACLink } from 'react-aria-components'

import type { NavigationForm } from './context'

import { BadgeMarkContext } from '../badge'
import Badge from '../components/badge'
import { useClippedTitle } from '../hooks/useClippedTitle'
import { useEnlargedText } from '../hooks/useEnlargedText'
import { useRipple } from '../hooks/useRipple'
import { focus } from '../styles/focus'
import { mergeStatefulStyles } from '../styles/merge'
import { stateLayers } from '../styles/state-layer'
import { NavigationContext } from './context'
import {
  collapsedItemStyles,
  expandedItemStyles,
  kansoBarItemStyles,
  kansoPaneItemStyles,
  navigationItemStyles,
  navigationListStyles,
} from './styles'

// The destination NavigationBar and NavigationRail both render, and the
// context each hands it: which of the three forms to draw and which route is
// current. See ./styles.ts for the forms.
//
// A destination is a link — it goes somewhere, rather than selecting
// something — so it is React Aria's `Link`, which routes through a
// `RouterProvider` when an app has one. The current one is the one whose
// `href` is the bar's or the rail's `selectedRoute`, the same matching
// NavigationTree does, and it carries `aria-current="page"`. A destination's
// own `isCurrent` overrides that match, which is how an app on a route
// nested under a destination marks the destination it is under: the match
// is exact, and a top-level destination's `href` is rarely the whole route.
// The attribute, the indicator and the label all read the one answer.
//
// A badge is hidden from assistive technology — see the Badge component for
// why — so what it says reaches the link's name through `badgeLabel`: the
// link is named by its label and that text together, through
// `aria-labelledby`, rather than by an `aria-label` the call site would keep
// in step with both the label and the count, in every language. The text
// sits in a hidden span beside the badge, which a name can still be read
// from, so the label's own text and the width the bar measures it at are
// untouched. An `aria-label` or `aria-labelledby` the call site passes still
// names the link instead.
//
// The destinations are a list, each in an item of its own, which is what has
// a screen reader say how many there are and which one it is on, as the
// WAI-ARIA navigation examples do. The bar and the rail draw the list, and
// each destination draws its item: the item takes the destination's place in
// the row or the column, and the link fills it, so the class, the ref and
// `aria-current` stay on the link.

// Every style a form gives its destination, by the part and the state it
// applies to.
type FormStyles = Record<
  | 'badgeMark'
  | 'count'
  | 'disabled'
  | 'fill'
  | 'icon'
  | 'indicator'
  | 'indicatorCurrent'
  | 'indicatorFocused'
  | 'indicatorFocusedCurrent'
  | 'indicatorHovered'
  | 'indicatorHoveredCurrent'
  | 'indicatorPressed'
  | 'indicatorPressedCurrent'
  | 'item'
  | 'itemCurrent'
  | 'itemFocused'
  | 'itemFocusedCurrent'
  | 'itemHovered'
  | 'itemHoveredCurrent'
  | 'itemPressed'
  | 'itemPressedCurrent'
  | 'label'
  | 'labelCurrent'
  | 'labelWhole'
  | 'list'
  | 'listItem'
  | 'trailing',
  stylex.StyleXStyles
>

// Kanso's bar lays the library's shared state layers on its pill, in the
// pill's own content colour, so one layer serves the current pill and every
// other; the destination around the pill draws none.
const FORMS: Record<NavigationForm, FormStyles> = {
  bar: {
    ...kansoBarItemStyles,
    count: null,
    icon: null,
    indicatorFocused: stateLayers.focused,
    indicatorFocusedCurrent: stateLayers.focused,
    indicatorHovered: stateLayers.hovered,
    indicatorHoveredCurrent: stateLayers.hovered,
    indicatorPressed: stateLayers.pressed,
    indicatorPressedCurrent: stateLayers.pressed,
    itemFocused: null,
    itemFocusedCurrent: null,
    itemHovered: null,
    itemHoveredCurrent: null,
    itemPressed: null,
    itemPressedCurrent: null,
    trailing: null,
  },
  collapsed: {
    ...collapsedItemStyles,
    count: null,
    disabled: navigationItemStyles.itemDisabled,
    icon: null,
    trailing: null,
  },
  expanded: {
    ...expandedItemStyles,
    count: null,
    disabled: navigationItemStyles.itemDisabled,
    icon: null,
    trailing: null,
  },
  // Kanso's pane lays the layers on the whole row, in the row's own colour.
  pane: {
    ...kansoPaneItemStyles,
    fill: null,
    indicatorFocused: null,
    indicatorFocusedCurrent: null,
    indicatorHovered: null,
    indicatorHoveredCurrent: null,
    indicatorPressed: null,
    indicatorPressedCurrent: null,
    itemFocused: [kansoPaneItemStyles.itemFocused, stateLayers.focused],
    itemFocusedCurrent: stateLayers.focused,
    itemHovered: [kansoPaneItemStyles.itemHovered, stateLayers.hovered],
    itemHoveredCurrent: stateLayers.hovered,
    itemPressed: [kansoPaneItemStyles.itemPressed, stateLayers.pressed],
    itemPressedCurrent: stateLayers.pressed,
  },
}

// The focus ring. Kanso's bar draws its own around the whole destination,
// 2px outside its 12px corners. The rail's two forms take the library's
// shared ring around the pill: the indicator in a collapsed destination, the
// whole destination in an expanded one, each with `ringWeight` after it,
// which is what tells it from the current destination's border under forced
// colours.
const RINGS = {
  bar: {
    indicator: null,
    item: focus.kansoRingVisible,
  },
  collapsed: {
    indicator: [focus.ringVisible, navigationItemStyles.ringWeight],
    item: null,
  },
  expanded: {
    indicator: null,
    item: [focus.ringVisible, navigationItemStyles.ringWeight],
  },
  pane: {
    indicator: null,
    item: focus.kansoRingVisible,
  },
}

// The ripple's opacity in each form: Kanso's 12% in the bar, Material
// Design's in the rail.
const RIPPLE_OPACITY = {
  bar: 'kanso',
  collapsed: 'standard',
  expanded: 'standard',
  pane: 'kanso',
} as const

// Where each form draws its pill's growing fill: in the indicator, or across
// the whole destination where that is the pill. The pane draws none; its
// current row is marked by its own surface and selection bar.
const FILL_ON: Record<NavigationForm, 'indicator' | 'item' | null> = {
  bar: 'indicator',
  collapsed: 'indicator',
  expanded: 'item',
  pane: null,
}

// Kanso's pane has no motion: no fade between states and no ripple.
const STILL: Record<NavigationForm, boolean> = {
  bar: false,
  collapsed: false,
  expanded: false,
  pane: true,
}

// The ids a destination naming its badge gives its label and the badge's
// words, which its link is labelled by.
type Naming = { badgeId: string; badgeLabel: string; labelId: string }

type NavigationItemProps = {
  /**
   * A badge on the icon: `true` for the badges page's small dot, a number
   * for the large badge holding it. The badge is hidden from assistive
   * technology, so say what it says in `badgeLabel`.
   */
  badge?: boolean | number
  /**
   * What the badge says, in words and in the reader's language — "3 new",
   * or "new" for the dot. It follows the label in the destination's
   * accessible name, "First item 3 new", and is read only while the badge is
   * drawn.
   */
  badgeLabel?: string
  /** The destination's name, drawn as its label. */
  children: ReactNode
  /** A function may compute the class from the destination's render state. */
  className?: RACLinkProps['className']
  /**
   * The icon drawn while the destination is current, in place of `icon`:
   * Kanso's filled form of the outlined icon at rest, so the current
   * destination changes shape as well as colour. Left out, `icon` is drawn
   * in both states.
   */
  currentIcon?: ReactNode
  /**
   * Where the destination goes, and what the bar's or the rail's
   * `selectedRoute` is matched against.
   */
  href: string
  /** The destination's icon, at 24px, outlined where it has two forms. */
  icon: ReactNode
  /**
   * Whether this is the current destination, in place of matching its
   * `href` against the bar's or the rail's `selectedRoute`. Pass it for a
   * route nested under the destination, `/first/42` under `/first`, which
   * the exact match leaves without a current destination; `false` turns
   * the match off. Left out, the match decides.
   */
  isCurrent?: boolean
  /** A function may compute the style from the destination's render state. */
  style?: RACLinkProps['style']
} & Omit<RACLinkProps, 'children' | 'className' | 'href' | 'style'>

// What a destination takes once the reader has enlarged their text. The pane
// grows its fixed row; the other forms already grow with their labels.
const ENLARGED: Record<NavigationForm, stylex.StyleXStyles> = {
  bar: null,
  collapsed: null,
  expanded: null,
  pane: kansoPaneItemStyles.itemEnlarged,
}

// A destination's own classes, from React Aria's render state: the pill in a
// horizontal form, and the layers over it.
function itemClasses(
  form: NavigationForm,
  isCurrent: boolean,
  isEnlarged: boolean,
) {
  const styles = FORMS[form]

  return (state: LinkRenderProps) =>
    stylex.props(
      navigationItemStyles.link,
      !STILL[form] && navigationItemStyles.fade,
      styles.item,
      FILL_ON[form] === 'item' && [navigationItemStyles.fill, styles.fill],
      FILL_ON[form] === 'item' && isCurrent && navigationItemStyles.fillCurrent,
      isEnlarged && ENLARGED[form],
      isCurrent && styles.itemCurrent,
      state.isHovered &&
        (isCurrent ? styles.itemHoveredCurrent : styles.itemHovered),
      state.isFocusVisible &&
        (isCurrent ? styles.itemFocusedCurrent : styles.itemFocused),
      state.isPressed &&
        (isCurrent ? styles.itemPressedCurrent : styles.itemPressed),
      state.isFocusVisible && RINGS[form].item,
      state.isDisabled && styles.disabled,
    )
}

// What a destination draws, from React Aria's render state: the indicator
// holding the icon and the press ripple, and the label beside or under it.
// Built by a call rather than written inline at the prop, which is what
// react-perf's no-new-function-as-prop is after.
//
// The ripple comes first, so a count badge drawn after it stays over it.
//
// Once the reader has enlarged their text the label takes the form's
// `labelWhole`, further lines under the icon in a vertical form, rather than
// being cut short. See src/hooks/useEnlargedText.ts for how that is told.
function itemContent(
  form: NavigationForm,
  isCurrent: boolean,
  badge: boolean | number | undefined,
  icon: ReactNode,
  label: ReactNode,
  naming: Naming | undefined,
  ripple: ReactNode,
  isEnlarged: boolean,
  trailing: ReactNode,
) {
  const styles = FORMS[form]
  const fade = !STILL[form] && navigationItemStyles.fade
  // A form with a `count` style draws a count at the row's end rather than on
  // the icon; a dot stays on the icon's corner in every form.
  const countAtEnd = styles.count !== null && typeof badge === 'number'
  const glyph =
    badge === undefined || badge === false || countAtEnd ? (
      icon
    ) : (
      <BadgeMarkContext value={styles.badgeMark}>
        <Badge count={badge === true ? undefined : badge}>{icon}</Badge>
      </BadgeMarkContext>
    )

  return (state: LinkRenderProps) => (
    <>
      <span
        {...stylex.props(
          navigationItemStyles.pill,
          fade,
          styles.indicator,
          FILL_ON[form] === 'indicator' && [
            navigationItemStyles.fill,
            styles.fill,
          ],
          FILL_ON[form] === 'indicator' &&
            isCurrent &&
            navigationItemStyles.fillCurrent,
          isCurrent && styles.indicatorCurrent,
          state.isHovered &&
            (isCurrent
              ? styles.indicatorHoveredCurrent
              : styles.indicatorHovered),
          state.isFocusVisible &&
            (isCurrent
              ? styles.indicatorFocusedCurrent
              : styles.indicatorFocused),
          state.isPressed &&
            (isCurrent
              ? styles.indicatorPressedCurrent
              : styles.indicatorPressed),
          state.isFocusVisible && RINGS[form].indicator,
          state.isDisabled && styles.disabled,
        )}
      >
        {ripple}
        <span {...stylex.props(navigationItemStyles.icon, styles.icon)}>
          {glyph}
        </span>
        {naming && (
          <span hidden id={naming.badgeId}>
            {naming.badgeLabel}
          </span>
        )}
      </span>
      <NavigationLabel
        id={naming?.labelId}
        styling={stylex.props(
          navigationItemStyles.label,
          fade,
          styles.label,
          isEnlarged && styles.labelWhole,
          isCurrent && styles.labelCurrent,
          state.isDisabled && styles.disabled,
        )}
      >
        {label}
      </NavigationLabel>
      {countAtEnd && (
        <span {...stylex.props(styles.count)}>
          <Badge count={badge} />
        </span>
      )}
      {trailing === undefined || trailing === null ? null : (
        <span
          {...stylex.props(
            styles.trailing,
            state.isDisabled && styles.disabled,
          )}
        >
          {trailing}
        </span>
      )}
    </>
  )
}

/**
 * One destination in a navigation bar, pane or rail: an icon, a label and,
 * when it is the current one, the form's mark of it. `trailing` is the
 * pane's alone, a figure at the row's end.
 */
function NavigationItem({
  badge,
  badgeLabel,
  children,
  currentIcon,
  href,
  icon,
  isCurrent: isCurrentProp,
  onClick,
  onContextMenu,
  onPointerCancel,
  onPointerDown,
  onPointerLeave,
  onPointerUp,
  trailing,
  ...props
}: NavigationItemProps &
  RefAttributes<HTMLAnchorElement> & { trailing?: ReactNode }) {
  const { form, selectedRoute } = useContext(NavigationContext)
  const isEnlarged = useEnlargedText()
  // The call site's handlers run after the ripple's own.
  const ripple = useRipple<FocusableElement>(
    props.isDisabled !== true && !STILL[form],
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
    RIPPLE_OPACITY[form],
  )
  const isCurrent =
    isCurrentProp ?? (selectedRoute !== undefined && href === selectedRoute)
  const labelId = useId()
  const badgeId = useId()
  // Only while the badge is drawn, and only where the call site names the
  // link no other way.
  const naming =
    badge !== undefined &&
    badge !== false &&
    badgeLabel !== undefined &&
    props['aria-label'] === undefined &&
    props['aria-labelledby'] === undefined
      ? { badgeId, badgeLabel, labelId }
      : undefined

  return (
    <li {...stylex.props(navigationListStyles.item, FORMS[form].listItem)}>
      <RACLink
        aria-current={isCurrent ? 'page' : undefined}
        aria-labelledby={naming && `${naming.labelId} ${naming.badgeId}`}
        href={href}
        {...ripple.handlers}
        {...props}
        {...mergeStatefulStyles(
          itemClasses(form, isCurrent, isEnlarged),
          props,
        )}
      >
        {itemContent(
          form,
          isCurrent,
          badge,
          isCurrent && currentIcon !== undefined ? currentIcon : icon,
          children,
          naming,
          ripple.surface,
          isEnlarged,
          trailing,
        )}
      </RACLink>
    </li>
  )
}

// The label, kept to one line at the size it was set in, which shows its
// full text in the browser's tooltip on hover once it is cut short — see `useClippedTitle`. A component
// because the title is state, and `itemContent` runs inside React Aria's
// render function.
function NavigationLabel({
  children,
  id,
  styling,
}: {
  children: ReactNode
  id: string | undefined
  styling: ReturnType<typeof stylex.props>
}) {
  const clipped = useClippedTitle(children)

  return (
    <span {...clipped} id={id} {...styling}>
      {children}
    </span>
  )
}

/**
 * The list a bar, a pane or a rail holds its destinations in, laid out as
 * `layout` says, with the space between them its form's. A pane's section
 * names its own list by its heading, through `labelledBy`.
 */
function NavigationList({
  children,
  labelledBy,
  layout,
}: {
  children: ReactNode
  labelledBy?: string
  layout: stylex.StyleXStyles
}) {
  const { form } = useContext(NavigationContext)

  return (
    <ul
      aria-labelledby={labelledBy}
      // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari's VoiceOver drops the role once the markers are cleared
      role="list"
      {...stylex.props(navigationListStyles.list, layout, FORMS[form].list)}
    >
      {children}
    </ul>
  )
}

export type { NavigationItemProps }

export { NavigationItem, NavigationList }
