'use client'

import type { RefAttributes } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useMemo } from 'react'

import type { NavigationItemProps } from '../../navigation'
import type { RenderComponentProps } from '../../render/useRender'

import { NavigationItem, NavigationList } from '../../navigation'
import { NavigationContext } from '../../navigation/context'
import { useRender } from '../../render/useRender'
import { mergeStyles } from '../../styles/merge'
import { colors, spacing } from '../../tokens/design.tokens.stylex'

// Kanso's navigation bar, from its NavigationBar page and the `k-navbar`
// classes: three to five destinations across the bottom of a phone's
// screen, on `kanso-surface` with a `divider` hairline along its top, 72px
// tall — 8px above the destinations, 12px below, and 4px at either end.
// Each destination takes an equal column, with its icon in a 56 by 32 pill
// and its one-word label under it; the destinations are `src/navigation`'s,
// shared with NavigationRail, and ./styles.ts there holds their values.
//
// The bar keeps that form at every width. Kanso puts the same destinations
// in a NavigationPane from 840px, so the bar has no wider form of its own.
//
// The hairline is a gradient on the bar's background rather than a border,
// so it adds nothing to the 72px; under forced colours, where the mode
// drops background images, it is a border in `CanvasText` instead.
//
// The bar sets `--kui-color-ring` to its own `kanso-surface`, so a badge's
// ring reads as a gap in the bar and, over the current destination's `ink`
// pill, as a cut between the pill and an `ink` mark that would otherwise
// sink into it.
//
// A destination's label stays on one line and is cut short with an ellipsis
// where its column ends, and a label cut short shows its full text in the
// browser's tooltip on hover — see `src/navigation`. The label is held 4px
// in from either side of its column, so an ellipsis never touches the label
// beside it. Once the reader has enlarged their text, by a text-only zoom or
// a minimum font size, the label takes further lines instead and the bar
// grows to hold them, since that text no longer fits the lengths around it
// — see src/hooks/useEnlargedText.ts.
//
// The 52px is the destinations' row rather than the bar's height, and the
// bar grows past it with its labels under a reader's wider text spacing. A
// call site clearing a phone's home indicator gives the bar its own bottom
// padding, which replaces the 12px rather than adding to it.
//
// The bar is a `<nav>`, and a page usually has more than one navigation
// landmark, so name it with `aria-label`.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records.
const FORCED_COLORS = '@media (forced-colors: active)'

const styles = stylex.create({
  bar: {
    '--kui-color-ring': colors.kansoSurface,
    backgroundColor: colors.kansoSurface,
    backgroundImage: {
      default: `linear-gradient(${colors.divider}, ${colors.divider})`,
      [FORCED_COLORS]: 'none',
    },
    backgroundPosition: 'top',
    backgroundRepeat: 'no-repeat',
    backgroundSize: '100% 1px',
    borderBlockStartColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderBlockStartStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderBlockStartWidth: { default: null, [FORCED_COLORS]: '1px' },
    boxSizing: 'border-box',
    display: 'flex',
    inlineSize: '100%',
    minBlockSize: '72px',
    paddingBlockEnd: spacing.kansoMd,
    paddingBlockStart: spacing.kansoSm,
    paddingInline: spacing.kansoXs,
  },
  // The row the destinations are a list in, across the whole bar.
  destinations: {
    flexGrow: 1,
    minInlineSize: 0,
  },
})

type NavigationBarProps = RenderComponentProps<'nav'> & {
  /**
   * The route of the current destination, matched exactly against each
   * destination's `href`. The match carries `aria-current="page"` and the
   * active indicator. For a route nested under a destination, which no
   * `href` matches whole, mark that destination with its own `isCurrent`.
   */
  selectedRoute?: string
}

/**
 * The bar of three to five top-level destinations a phone keeps at the
 * bottom of its screen, below 840px; from there, NavigationPane holds the
 * same destinations in the same order. Each destination is a link, so it
 * routes through React Aria's `RouterProvider` when the app has one. The bar
 * is a navigation landmark, so name it with `aria-label`, and give a badge
 * its words in `badgeLabel`, since the badge itself is hidden from
 * assistive technology.
 *
 * Each destination is its icon over a one-word label, in an equal column of
 * the bar. The current one, matched by `selectedRoute` or marked with
 * `isCurrent`, fills its pill with `ink`, takes `currentIcon` where it is
 * given, and sets its label at weight 700.
 *
 * A label stays on one line, and one longer than its column is cut short,
 * with its full text in a tooltip. Once the reader has enlarged their text,
 * a label takes further lines instead.
 *
 * ```tsx
 * <NavigationBar aria-label="Main" selectedRoute="/first">
 *   <NavigationBar.Item
 *     currentIcon={<FirstIconFilled />}
 *     href="/first"
 *     icon={<FirstIcon />}
 *   >
 *     First
 *   </NavigationBar.Item>
 *   <NavigationBar.Item
 *     badge={3}
 *     badgeLabel="3 new"
 *     href="/second"
 *     icon={<SecondIcon />}
 *   >
 *     Second
 *   </NavigationBar.Item>
 *   <NavigationBar.Item href="/third" icon={<ThirdIcon />}>
 *     Third
 *   </NavigationBar.Item>
 * </NavigationBar>
 * ```
 *
 * The call site's `className` and `style` land on the `<nav>`. A bar kept at
 * the bottom edge of a phone's screen clears its home indicator with its
 * bottom padding, which replaces the bar's own 12px:
 *
 * ```tsx
 * <NavigationBar
 *   aria-label="Main"
 *   style={{ paddingBlockEnd: 'calc(12px + env(safe-area-inset-bottom))' }}
 * >
 * ```
 */
function NavigationBar({
  children,
  render,
  selectedRoute,
  ...props
}: NavigationBarProps) {
  const context = useMemo(
    () => ({ form: 'bar' as const, selectedRoute }),
    [selectedRoute],
  )
  const bar = useRender({
    defaultTagName: 'nav',
    props: {
      ...props,
      ...mergeStyles(stylex.props(styles.bar), props),
      children: (
        <NavigationList layout={styles.destinations}>{children}</NavigationList>
      ),
    },
    render,
  })

  return <NavigationContext value={context}>{bar}</NavigationContext>
}

/**
 * One destination of a navigation bar — an icon in its pill and a label, the
 * pill filled with `ink` when it is the current one. See `NavigationBar`.
 *
 * Defined here rather than re-exported from `src/navigation`: a re-export
 * let the build hand the package entry that module directly, past this
 * module's client directive, and a server component importing it got the
 * component itself rather than a reference to a client one.
 */
function NavigationBarItem(
  props: NavigationItemProps & RefAttributes<HTMLAnchorElement>,
) {
  return <NavigationItem {...props} />
}

NavigationBar.Item = NavigationBarItem

export type {
  NavigationItemProps as NavigationBarItemProps,
  NavigationBarProps,
}

export { NavigationBarItem }

export default NavigationBar
