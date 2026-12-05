'use client'

import type { ReactNode, RefAttributes } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useId, useMemo } from 'react'

import type { NavigationItemProps } from '../../navigation'
import type { RenderComponentProps } from '../../render/useRender'

import { NavigationItem, NavigationList } from '../../navigation'
import { NavigationContext } from '../../navigation/context'
import { useRender } from '../../render/useRender'
import { mergeStyles } from '../../styles/merge'
import { colors, spacing, typography } from '../../tokens/design.tokens.stylex'

// Kanso's navigation pane, from its NavigationPane page and the `k-pane`
// classes: the column at the start of a product on the web, from 840px,
// holding the top-level destinations and, under a heading, a short list of
// places the reader returns to. It is 248px wide and flat on `paper`, with
// 20px above and below its rows and 12px at either side, and the rows stack
// 4px apart. Below 840px the same destinations move to NavigationBar, in the
// same order. The destinations are `src/navigation`'s, shared with
// NavigationBar, and ./styles.ts there holds the row's values and states.
//
// A section's heading is an `h2` at 13/18 and weight 600 in `ink-muted`,
// 20px below what comes before it, 16px in so it lines up with the icons,
// and 6px above its rows. The section is an item of the pane's list that
// holds the heading and a list of its own, named by the heading, so a screen
// reader says which section a row is in and how many rows it holds.
//
// The pane sets `--kui-color-ring` to its own `paper`, and the current row
// to its own `kanso-surface`, so a badge's ring reads as a gap in whatever
// ground it sits on.
//
// The pane has no motion: the current row changes with the page. It is a
// `<nav>`, and a page usually has more than one navigation landmark, so
// name it with `aria-label`.

const styles = stylex.create({
  // The section's heading: Kanso's 13/18 at 600, `t-label` set heavier.
  heading: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.weightSemibold,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
    marginBlockEnd: '6px',
    marginBlockStart: spacing.kansoXl,
    marginInline: spacing.kansoLg,
  },
  pane: {
    '--kui-color-ring': colors.paper,
    backgroundColor: colors.paper,
    boxSizing: 'border-box',
    color: colors.ink,
    display: 'flex',
    flexDirection: 'column',
    inlineSize: '248px',
    maxInlineSize: '100%',
    paddingBlock: spacing.kansoXl,
    paddingInline: spacing.kansoMd,
  },
  // The row the destinations are a list in, down the whole pane.
  rows: {
    minInlineSize: 0,
  },
  // A section's own list, under its heading.
  section: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    listStyleType: 'none',
    margin: 0,
    minInlineSize: 0,
    padding: 0,
  },
})

type NavigationPaneItemProps = {
  /**
   * A figure at the row's end, in mono and `ink` — a project's balance, with
   * its sign. Wrap it in an element of your own to colour it, such as
   * `positive` for money coming in. Name the row by what the figure means,
   * starting with its label: `aria-label="First project, balance plus
   * 241.86"`.
   */
  trailing?: ReactNode
} & NavigationItemProps

type NavigationPaneProps = RenderComponentProps<'nav'> & {
  /**
   * The route of the current destination, matched exactly against each
   * destination's `href`. The match carries `aria-current="page"` and the
   * current row's look. For a route nested under a destination, which no
   * `href` matches whole, mark that destination with its own `isCurrent`.
   * Mark one destination current at most.
   */
  selectedRoute?: string
}

type NavigationPaneSectionProps = RenderComponentProps<'li'> & {
  /** The section's destinations, `NavigationPane.Item`s. */
  children?: ReactNode
  /** The section's heading, drawn as an `h2` above its destinations. */
  title: ReactNode
}

/**
 * The column of top-level destinations at the start of a product on the
 * web, from 840px; below that, NavigationBar holds the same destinations in
 * the same order. Under a `NavigationPane.Section` it also holds a short
 * list of places the reader returns to, such as their projects, each led
 * by an avatar and ending in a figure.
 *
 * Each destination is a link, so it routes through React Aria's
 * `RouterProvider` when the app has one. The pane is a navigation landmark,
 * so name it with `aria-label`. The current destination, matched by
 * `selectedRoute` or marked with `isCurrent`, is lifted onto the surface
 * with a shadow and an `accent` selection bar, takes `currentIcon` where it
 * is given, and sets its label at weight 600.
 *
 * ```tsx
 * <NavigationPane aria-label="Main" selectedRoute="/first">
 *   <NavigationPane.Item
 *     currentIcon={<FirstIconFilled />}
 *     href="/first"
 *     icon={<FirstIcon />}
 *   >
 *     First
 *   </NavigationPane.Item>
 *   <NavigationPane.Item href="/second" icon={<SecondIcon />}>
 *     Second
 *   </NavigationPane.Item>
 *   <NavigationPane.Section title="Projects">
 *     <NavigationPane.Item
 *       aria-label="First project, balance plus 241.86"
 *       href="/projects/first"
 *       icon={<Avatar name="First project" shape="square" size="sm" />}
 *       trailing="+241.86"
 *     >
 *       First project
 *     </NavigationPane.Item>
 *   </NavigationPane.Section>
 * </NavigationPane>
 * ```
 *
 * The call site's `className` and `style` land on the `<nav>`.
 */
function NavigationPane({
  children,
  render,
  selectedRoute,
  ...props
}: NavigationPaneProps) {
  const context = useMemo(
    () => ({ form: 'pane' as const, selectedRoute }),
    [selectedRoute],
  )
  const pane = useRender({
    defaultTagName: 'nav',
    props: {
      ...props,
      ...mergeStyles(stylex.props(styles.pane), props),
      children: (
        <NavigationList layout={styles.rows}>{children}</NavigationList>
      ),
    },
    render,
  })

  return <NavigationContext value={context}>{pane}</NavigationContext>
}

/**
 * One destination of a navigation pane — an icon or an avatar, a label, and
 * a figure at its end where `trailing` gives one. See `NavigationPane`.
 *
 * Defined here rather than re-exported from `src/navigation`, for the reason
 * `NavigationBarItem` gives.
 */
function NavigationPaneItem(
  props: NavigationPaneItemProps & RefAttributes<HTMLAnchorElement>,
) {
  return <NavigationItem {...props} />
}

/**
 * A titled group of a navigation pane's destinations, such as the reader's
 * projects, under an `h2`. See `NavigationPane`. The call site's
 * `className` and `style` land on the section's list item.
 */
function NavigationPaneSection({
  children,
  render,
  title,
  ...props
}: NavigationPaneSectionProps) {
  const headingId = useId()

  return useRender({
    defaultTagName: 'li',
    props: {
      ...props,
      ...mergeStyles(stylex.props(styles.section), props),
      children: (
        <>
          <h2 id={headingId} {...stylex.props(styles.heading)}>
            {title}
          </h2>
          <NavigationList labelledBy={headingId} layout={styles.section}>
            {children}
          </NavigationList>
        </>
      ),
    },
    render,
  })
}

NavigationPane.Item = NavigationPaneItem
NavigationPane.Section = NavigationPaneSection

export type {
  NavigationPaneItemProps,
  NavigationPaneProps,
  NavigationPaneSectionProps,
}

export { NavigationPaneItem, NavigationPaneSection }

export default NavigationPane
