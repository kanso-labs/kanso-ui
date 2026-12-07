'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  NavigationTreeItemRenderProps,
  NavigationTreeItemProps as RACNavigationTreeItemProps,
  NavigationTreeProps as RACNavigationTreeProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useEffect } from 'react'
import {
  Button as RACButton,
  Link as RACLink,
  NavigationTree as RACNavigationTree,
  NavigationTreeHeader as RACNavigationTreeHeader,
  NavigationTreeItem as RACNavigationTreeItem,
  NavigationTreeItemContent as RACNavigationTreeItemContent,
  NavigationTreeSection as RACNavigationTreeSection,
} from 'react-aria-components'

import { collectionStyles } from '../../collection/styles'
import { warnOnce } from '../../deprecation'
import { ChevronEndGlyph } from '../../glyphs'
import { useRipple } from '../../hooks/useRipple'
import { RowContent } from '../../row'
import { rowStyles } from '../../row/styles'
import { focus } from '../../styles/focus'
import { mergeStatefulStyles, mergeStyles } from '../../styles/merge'
import { returningLayer } from '../../styles/state-layer'
import {
  colors,
  motion,
  radii,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'

// The navigation drawer page's contents: a nested set of links with the
// current one marked. For an app's top-level destinations Material Design has
// the expanded navigation rail replace the drawer, and NavigationRail draws
// it; this is for a tree of links nested deeper than a rail holds. Each row is
// the row every list here draws — `src/row`, shared with ListItem, ListBox,
// List, Tree and Disclosure — under that module's `drawer` variant, which is
// the page's own 56dp row with a label-large label and a secondary-container
// pill on the current one.
//
// This is Tree's shape over React Aria's navigation primitive, and the
// difference is what the two are for. A tree selects: rows are chosen and
// the choice is reported. A navigation tree navigates: each row is a link,
// and which one is current is decided by matching the route rather than by
// anything the reader selected. So this takes `selectedRoute` where Tree
// takes `selectedKeys`, and has no selection at all — React Aria omits every
// selection prop from it.
//
// Three things are this component's own.
//
// **A level indents by one caret's width**, exactly as Tree does and for the
// same reason: React Aria writes the depth on each row as a custom property,
// and 24dp is the size the drawer page gives its icon, so a level of nesting
// is as wide as the glyph beside it.
//
// **An ancestor of the current row is marked too, and softly.** React Aria
// reports it, and a drawer whose current row is collapsed out of sight would
// otherwise show nothing at all. It takes the label's weight rather than the
// pill, so the trail reads as a trail rather than as a second current row.
//
// That weight goes on the label itself, through the row module's
// `isEmphasized`, and it has to: the row's own `font-weight` never reaches
// the text, since `RowContent` draws the label in a span stating the
// label-large role in full, weight included. The pair also has to differ by
// more than a step — the label's own weight is already the medium one, so a
// trail set in medium is a trail nobody can see.
//
// **The pill's shape is the library's own.** The page gives the active
// indicator's colour, height and width but keeps its shape behind a token
// set that does not open to a script — the same gap recorded on the buttons
// and lists pages. It is drawn as a full pill, which is what the page's own
// images show and what 56dp of height comes to.

const styles = stylex.create({
  // The caret that opens a row. A bare button: the row around it already
  // carries the state layers, and a second set inside them would read as a
  // control sitting on a control.
  chevron: {
    alignItems: 'center',
    // The longhand, not `background: none`: StyleX drops a shorthand it will
    // not compile, and a `<button>` left with its own background shows the
    // browser's grey chrome behind the glyph.
    backgroundColor: 'transparent',
    borderRadius: radii.pill,
    borderWidth: 0,
    boxSizing: 'border-box',
    color: 'inherit',
    cursor: 'pointer',
    display: 'flex',
    flexShrink: 0,
    justifyContent: 'center',
    padding: 0,
  },
  chevronExpanded: {
    transform: {
      ':dir(rtl)': 'rotate(-90deg) scaleX(-1)',
      default: 'rotate(90deg)',
    },
  },
  // Points at what the row opens, so it turns a quarter to point down once it
  // is open. It mirrors under a right-to-left writing mode, as every chevron
  // here does. Open, the turn goes over the mirror rather than in place of it,
  // which is what points it down under right-to-left: the turn alone, on the
  // unmirrored glyph, pointed it up. Both states are written as a turn then a
  // mirror, so the transition between them turns the glyph rather than
  // interpolating a matrix that flips it on the way.
  chevronGlyph: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    blockSize: '24px',
    inlineSize: '24px',
    transform: { ':dir(rtl)': 'rotate(0deg) scaleX(-1)', default: 'none' },
    transitionDuration: motion.durationShort3,
    transitionProperty: 'transform',
    transitionTimingFunction: motion.easingStandard,
  },
  // A section's heading. The page's own headline role, which comes to the
  // same values as its label — so the heading is set apart by colour and by
  // the room around it rather than by size.
  header: {
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
    fontFamily: typography.labelLargeFont,
    fontSize: typography.labelLargeSize,
    fontWeight: typography.labelLargeWeight,
    letterSpacing: typography.labelLargeTracking,
    lineHeight: typography.labelLargeLineHeight,
    paddingBlockEnd: spacing.xxs,
    paddingBlockStart: spacing.lg,
    // The rows are held 12dp off each edge by their own pill, so the heading
    // lines up with their text rather than with the container.
    paddingInline: `calc(${spacing.lg} + ${spacing.md})`,
  },
  // The depth, as an inset on top of the row's own leading padding. React
  // Aria writes `--tree-item-level` on every row, which is what lets one
  // declaration cover every level rather than a style per depth.
  indent: {
    paddingInlineStart: `calc(${spacing.lg} + (var(--tree-item-level, 1) - 1) * ${spacing.xl})`,
  },
  // The row's link. React Aria hands it the row's `href`, its
  // `aria-current` and the row's Tab stop through context, and a row with no
  // link inside has none of the three — see `NavigationTreeItem`. It draws as
  // the label it wraps: the row carries the colour, the state layers and the
  // focus ring, which React Aria reports on the row while its link has focus.
  link: {
    color: 'inherit',
    outlineStyle: 'none',
    textDecorationLine: 'none',
  },
  // Where a caret would be on a row that has none, so a leaf's label lines
  // up with the label of a row that opens rather than sliding left.
  spacer: {
    blockSize: '24px',
    flexShrink: 0,
    inlineSize: '24px',
  },
})

type NavigationTreeHeaderProps = {
  /** The section's heading. */
  children?: ReactNode
}

type NavigationTreeItemProps<T extends object = object> =
  NavigationTreeItemText &
    Omit<
      RACNavigationTreeItemProps<T>,
      'children' | 'className' | 'style' | 'textValue'
    > & {
      /** The rows nested under this one, as further `NavigationTree.Item` entries. */
      children?: ReactNode
      /** A function may compute the class from the row's render state. */
      className?: RACNavigationTreeItemProps<T>['className']
      /** Content before the label: an icon. */
      leading?: ReactNode
      /** A function may compute the style from the row's render state. */
      style?: RACNavigationTreeItemProps<T>['style']
      /** A second line under the label, in the muted role. */
      supporting?: ReactNode
      /** Content after the label, such as a count. */
      trailing?: ReactNode
    }

// What the row is worth as text, which React Aria requires: a row here wraps
// its label in elements, so it cannot read one off the children the way a
// plain-string child would give it. A string label is taken as the value,
// which is the common case; anything else has to say what it is worth, and
// this is what makes the compiler ask rather than leaving a row unnamed.
type NavigationTreeItemText =
  | {
      /** The row's label — where it goes. */
      label: string
      /** What typeahead matches the row on. Defaults to the label. */
      textValue?: string
    }
  | {
      /** The row's label, as something other than a plain string. */
      label?: ReactNode
      /** What typeahead matches the row on, and what names it. */
      textValue: string
    }

type NavigationTreeProps<T extends object = object> = Omit<
  RACNavigationTreeProps<T>,
  'className' | 'style'
> & {
  /** A function may compute the class from the tree's render state. */
  className?: RACNavigationTreeProps<T>['className']
  /** A function may compute the style from the tree's render state. */
  style?: RACNavigationTreeProps<T>['style']
}

type NavigationTreeSectionProps<T extends object = object> = Omit<
  Parameters<typeof RACNavigationTreeSection<T>>[0],
  'children'
> & {
  /**
   * The rows in the section. A section built from data puts React Aria's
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

// The button itself never turns — the glyph inside it does, so the press
// target stays a square whichever way the row is pointing.
function chevronClassName() {
  return stylex.props(styles.chevron, focus.ring).className ?? ''
}

// The caret, or the space it would have taken. Written as a call rather than
// inline at the prop, which is what react-perf's no-new-function-as-prop and
// jsx-no-jsx-as-prop are after; the React Compiler memoises the result on
// its inputs.
//
// A leaf gets the space rather than nothing, so its label lines up with the
// label of a sibling that opens.
function chevronFor(state: NavigationTreeItemRenderProps): ReactNode {
  if (!state.hasChildItems) {
    return <span {...stylex.props(styles.spacer)} />
  }
  return (
    <RACButton className={chevronClassName} slot="chevron">
      <ChevronEndGlyph
        {...stylex.props(
          styles.chevronGlyph,
          state.isExpanded && styles.chevronExpanded,
        )}
      />
    </RACButton>
  )
}

// What a row draws, from React Aria's render state. The caret comes first,
// then whatever the row was given — one order, always, which is what keeps a
// column of rows reading down. The ripple goes in a box carrying the row's
// pill — see `drawerSurface` in src/row/styles.ts.
function itemContent(
  label: ReactNode,
  leading: ReactNode,
  supporting: ReactNode,
  trailing: ReactNode,
  ripple: ReactNode,
) {
  return (state: NavigationTreeItemRenderProps): ReactNode => (
    <>
      <RowContent
        chevron={chevronFor(state)}
        isDisabled={state.isDisabled}
        isEmphasized={state.isCurrentAncestor}
        isSelected={state.isCurrent}
        leading={leading}
        supporting={supporting}
        trailing={trailing}
        variant="drawer"
      >
        <RACLink {...stylex.props(styles.link)}>{label}</RACLink>
      </RowContent>
      {state.isDisabled ? null : (
        <span {...stylex.props(rowStyles.drawerSurface)}>{ripple}</span>
      )}
    </>
  )
}

// StyleX cannot target `[data-current]` on the element it is styling, so a
// row's state comes from the render state React Aria hands its className.
// The order matters: `disabled` is applied last so its ground and colour
// win over the current container's. The state layers come from the render
// state as well — see `focusVisible` in src/row/styles.ts — and React Aria
// reports none of them on a disabled row, so nothing has to outrank them.
// No overline, and so no three-line row: the navigation drawer page gives
// one item height and one line of text. `List.Item` and `ListBox.Item` take
// the prop because the lists page is what they draw; this row follows the
// drawer's own metrics.
function itemStyles(state: NavigationTreeItemRenderProps) {
  return stylex.props(
    rowStyles.base,
    rowStyles.drawer,
    styles.indent,
    state.isCurrent && rowStyles.selectedDrawer,
    state.isHovered && rowStyles.hovered,
    state.isFocusVisible && rowStyles.focusVisible,
    state.isFocusVisible && state.isCurrent && rowStyles.focusVisibleSelected,
    (state.isHovered || state.isFocusVisible) && returningLayer.drawer,
    state.isPressed && rowStyles.pressed,
    state.isDisabled && rowStyles.disabled,
  )
}

/**
 * Deprecated: Kanso's NavigationPane replaces this tree and
 * `NavigationRail`, and nests nothing — deeper pages take Breadcrumbs. The
 * tree keeps working, drawn as before, and a development build warns once;
 * it will be removed in a later breaking release.
 *
 * A nested set of links, with the current one marked. Which row is current
 * is React Aria's: give the tree a `selectedRoute` and each row an `href`,
 * and the row whose `href` matches is the current one — its ancestors are
 * marked too, so a collapsed trail still shows where you are.
 *
 * ```tsx
 * <NavigationTree aria-label="Label" selectedRoute="#second">
 *   <NavigationTree.Item href="#first" id="first" label="First item">
 *     <NavigationTree.Item href="#second" id="second" label="Second item" />
 *   </NavigationTree.Item>
 * </NavigationTree>
 * ```
 *
 * There is no selection here, and that is React Aria's design rather than an
 * omission: a navigation tree navigates, so what is current comes from the
 * route rather than from anything the reader picked. `Tree` is the one that
 * selects.
 *
 * The call site's `className` and `style` land on the container, which is
 * the element a layout positions.
 *
 * @deprecated Use `NavigationPane`, which replaces this tree and
 *   `NavigationRail`.
 */
function NavigationTree<T extends object>(
  props: NavigationTreeProps<T> & RefAttributes<HTMLDivElement>,
) {
  useEffect(() => {
    warnOnce(
      'NavigationTree',
      'NavigationTree is deprecated. Use NavigationPane, with a NavigationPane.Section for a group and Breadcrumbs for deeper pages; it will be removed in a later breaking release.',
    )
  }, [])

  return (
    <RACNavigationTree<T>
      {...props}
      {...mergeStatefulStyles(stylex.props(collectionStyles.container), props)}
    />
  )
}

/**
 * A named group of rows. `header` names it, and is what a screen reader
 * reads before the rows inside.
 */
function NavigationTreeHeader({ children }: NavigationTreeHeaderProps) {
  return (
    <RACNavigationTreeHeader {...stylex.props(styles.header)}>
      {children}
    </RACNavigationTreeHeader>
  )
}

/**
 * One row, and the rows under it. Give it an `href` — that is what
 * `selectedRoute` is matched against — and an `id`, which is the key
 * expansion is reported by.
 *
 * Rows nested as `children` are what make it a branch; a row with none is a
 * leaf and draws no caret.
 */
function NavigationTreeItem<T extends object = object>({
  children,
  label,
  leading,
  onContextMenu,
  onPointerCancel,
  onPointerDown,
  onPointerLeave,
  onPointerUp,
  supporting,
  textValue,
  trailing,
  ...props
}: NavigationTreeItemProps<T> & RefAttributes<HTMLDivElement>) {
  // The press ripple List's rows draw — see ListItem there.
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
  )

  return (
    <RACNavigationTreeItem<T>
      textValue={textValueFor(textValue, label)}
      {...ripple.handlers}
      {...props}
      {...mergeStatefulStyles(itemStyles, props)}
    >
      <RACNavigationTreeItemContent>
        {itemContent(label, leading, supporting, trailing, ripple.surface)}
      </RACNavigationTreeItemContent>
      {children}
    </RACNavigationTreeItem>
  )
}

/**
 * A named group of rows, with its heading above them.
 */
function NavigationTreeSection<T extends object = object>({
  children,
  header,
  ...props
}: NavigationTreeSectionProps<T> & RefAttributes<HTMLDivElement>) {
  return (
    <RACNavigationTreeSection<T>
      {...props}
      {...mergeStyles(stylex.props(collectionStyles.section), props)}
    >
      {header === undefined ? null : (
        <NavigationTreeHeader>{header}</NavigationTreeHeader>
      )}
      {children}
    </RACNavigationTreeSection>
  )
}

// What React Aria matches typeahead on, and what names the row.
// `NavigationTreeItemText` makes one of the two a string, so the last branch
// is unreachable through the public type — it is there because destructuring
// the two apart is what loses the narrowing, not because a row can arrive
// without either.
function textValueFor(textValue: string | undefined, label: ReactNode) {
  if (textValue !== undefined) {
    return textValue
  }
  return typeof label === 'string' ? label : ''
}

// oxlint-disable-next-line typescript/no-deprecated -- the deprecated component, defined here
NavigationTree.Item = NavigationTreeItem
// oxlint-disable-next-line typescript/no-deprecated -- the deprecated component, defined here
NavigationTree.Section = NavigationTreeSection

export type {
  NavigationTreeItemProps,
  NavigationTreeProps,
  NavigationTreeSectionProps,
}

export { NavigationTreeItem, NavigationTreeSection }

// oxlint-disable-next-line typescript/no-deprecated -- the deprecated component, defined here
export default NavigationTree
