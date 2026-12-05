'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  BreadcrumbRenderProps,
  BreadcrumbProps as RACBreadcrumbProps,
  BreadcrumbsProps as RACBreadcrumbsProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useBreadcrumbs } from 'react-aria'
import {
  Breadcrumb as RACBreadcrumb,
  Breadcrumbs as RACBreadcrumbs,
} from 'react-aria-components'

import { ChevronEndGlyph } from '../../glyphs'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStatefulStyles, mergeStyles } from '../../styles/merge'
import { colors, sizing, typography } from '../../tokens/design.tokens.stylex'
import Link from '../link'

// Kanso's breadcrumbs, from its Breadcrumbs page and the `k-crumbs` classes:
// where a web page sits below a destination, with a link back up to each
// level, such as First item › Second item › Third item.
//
// The trail is an ordered list inside a `<nav>` landmark, which is what a
// screen reader announces as the trail and counts the levels of. The
// landmark is named "Breadcrumbs" by default, in the reader's language from
// React Aria's own table (`useBreadcrumbs`), and an `aria-label` or
// `aria-labelledby` given to the trail names it instead. The call site's
// `className`, `style` and `ref` stay on the list, as they were before the
// landmark was drawn around it.
//
// The row is 14px in the plain face at weight 500, in `ink-muted`, with 6px
// between its parts, and it wraps rather than cutting a name short. Each link
// is the library's Link in the row's colour, underlined in `outline` in every
// state and at least 32px tall, the web's smallest target. Its focus ring is
// Kanso's, 2px of `focus-ring` 2px outside. React Aria decides which item is
// current — the last one — and it is drawn as text, not a link, in `ink` at
// weight 600 with `aria-current="page"`: the weight and the missing rule tell
// it from the links, so colour is never the only cue. Kanso's breadcrumbs
// have no motion.
//
// **The chevron belongs to the item before it.** Each item that is not the
// current one draws Kanso's `chevron_right` after its link, at 18px in
// `ink-muted` and hidden from a screen reader, which puts a separator between
// every pair and none at the end. It says "further in" rather than "to the
// right", so it mirrors under a right-to-left writing mode.
//
// A disabled trail is a state Kanso's page does not draw, and it keeps the
// library's disabled treatment: ink at its 38% disabled content opacity, from
// src/styles/kanso-disabled.ts, and `GrayText` under forced colours.
//
// `onAction` is React Aria's and is not wrapped: give each item an `id` and
// the trail reports which one was pressed, for a page that navigates without
// an `href`.

const styles = stylex.create({
  // Points further in, so it mirrors under a right-to-left writing mode.
  // Kanso's 18px, in the row's `ink-muted`.
  chevron: {
    blockSize: '18px',
    color: colors.inkMuted,
    flexShrink: 0,
    inlineSize: '18px',
    transform: { ':dir(rtl)': 'scaleX(-1)', default: 'none' },
  },
  // The item you are on: `ink` at weight 600, with no link and no rule.
  current: {
    color: colors.ink,
    fontWeight: typography.weightSemibold,
  },
  item: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    gap: '6px',
  },
  // A link at least 32px tall, the web's smallest target, with its words
  // centred in it.
  link: {
    alignItems: 'center',
    display: 'inline-flex',
    minBlockSize: sizing.kansoControlSm,
  },
  // The landmark around the list. It draws nothing of its own.
  nav: {
    boxSizing: 'border-box',
  },
  root: {
    '--link-rule-color': colors.outline,
    alignItems: 'center',
    boxSizing: 'border-box',
    color: colors.inkMuted,
    display: 'flex',
    flexWrap: 'wrap',
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.weightMedium,
    gap: '6px',
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
})

type BreadcrumbsItemProps = Omit<
  RACBreadcrumbProps,
  'children' | 'className' | 'style'
> & {
  /** The item's label. */
  children?: ReactNode
  /** A function may compute the class from the item's render state. */
  className?: RACBreadcrumbProps['className']
  /**
   * Where the item leads. Leave it out on an item the page handles through
   * the trail's `onAction`, and on the current one, which is never a link.
   */
  href?: string
  /** The link's `rel`. */
  rel?: string
  /** A function may compute the style from the item's render state. */
  style?: RACBreadcrumbProps['style']
  /** The link's `target`. */
  target?: string
}

type BreadcrumbsProps<T extends object = object> = Omit<
  RACBreadcrumbsProps<T>,
  'children'
> & {
  /** The trail, as `Breadcrumbs.Item` entries. */
  children?: ReactNode
}

/**
 * Kanso's breadcrumbs: where a web page sits below a destination, with a
 * link back up to each level. React Aria makes the last item the current one
 * and marks it `aria-current="page"`; everything before it is a link. Use it
 * two or more levels below a destination, at most four levels deep, right
 * above the page's title; on phones, a back button in the top bar leads up a
 * level instead.
 *
 * ```tsx
 * <Breadcrumbs>
 *   <Breadcrumbs.Item href="#first">First item</Breadcrumbs.Item>
 *   <Breadcrumbs.Item href="#second">Second item</Breadcrumbs.Item>
 *   <Breadcrumbs.Item>Third item</Breadcrumbs.Item>
 * </Breadcrumbs>
 * ```
 *
 * The trail is a `<nav>` landmark named "Breadcrumbs" in the reader's
 * language; `aria-label` or `aria-labelledby` names it otherwise. A page
 * that navigates without an `href` gives each item an `id` and the trail an
 * `onAction`, which is React Aria's and reports the key that was pressed.
 *
 * The call site's `className`, `style` and `ref` land on the list inside the
 * landmark.
 */
function Breadcrumbs<T extends object = object>(
  props: BreadcrumbsProps<T> & RefAttributes<HTMLOListElement>,
) {
  // Split here rather than in the signature, which would rename the
  // parameter in the published declaration.
  const {
    'aria-describedby': ariaDescribedby,
    'aria-details': ariaDetails,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    ...rest
  } = props
  // The landmark takes the trail's name, and React Aria's "Breadcrumbs" in
  // the reader's language when the call site gives none.
  const { navProps } = useBreadcrumbs({
    'aria-describedby': ariaDescribedby,
    'aria-details': ariaDetails,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
  })
  return (
    <nav {...navProps} {...stylex.props(styles.nav)}>
      <RACBreadcrumbs<T>
        {...rest}
        {...mergeStyles(stylex.props(styles.root), rest)}
        render={unnamedList(rest.render)}
      />
    </nav>
  )
}

/**
 * One entry in the trail. Give it an `href` to navigate, or an `id` and let
 * the trail's `onAction` handle it. The last entry is the current page and
 * is drawn as text rather than a link, whatever it is given.
 */
function BreadcrumbsItem({
  children,
  href,
  rel,
  target,
  ...props
}: BreadcrumbsItemProps & RefAttributes<HTMLLIElement>) {
  return (
    <RACBreadcrumb
      {...props}
      {...mergeStatefulStyles(stylex.props(styles.item), props)}
    >
      {itemContent(children, href, rel, target)}
    </RACBreadcrumb>
  )
}

// What an entry draws, from React Aria's render state. Built by a call rather
// than written inline at the prop, which is what react-perf's
// no-new-function-as-prop is after; the React Compiler memoises the result on
// its inputs.
function itemContent(
  children: ReactNode,
  href: string | undefined,
  rel: string | undefined,
  target: string | undefined,
) {
  return (state: BreadcrumbRenderProps) => {
    if (state.isCurrent) {
      return (
        <span aria-current="page" {...stylex.props(styles.current)}>
          {children}
        </span>
      )
    }
    return (
      <>
        <Link
          href={href}
          rel={rel}
          target={target}
          tone="inherit"
          {...stylex.props(styles.link)}
        >
          {children}
        </Link>
        <ChevronEndGlyph
          {...stylex.props(
            styles.chevron,
            // The chevron of a disabled trail, in the colour Link gives a
            // disabled link: Kanso's ink at its disabled content opacity,
            // mixed with `color-mix` rather than faded with `opacity`, as the
            // label beside it is. In the row's muted role it would stand out
            // between the faded labels, and the trail would read as partly
            // live. React Aria disables the whole trail or none of it — an
            // item takes its disabled state from the list — so the chevrons
            // fade together with every link.
            //
            // Under forced colours it names `GrayText`, the colour Link gives
            // a disabled link there, so the trail greys as a whole. The user
            // agent gives an `<svg>` `forced-color-adjust:
            // preserve-parent-color`, which keeps a colour it names, so the
            // mix would otherwise reach the screen unforced, and the item's
            // own colour is the mode's `CanvasText`.
            state.isDisabled && kansoDisabled.colorContentGray,
          )}
        />
      </>
    )
  }
}

/**
 * The list React Aria renders, without the name it gives it. It names the list
 * "Breadcrumbs" from the same hook that names the landmark, which a reader
 * would hear twice: once for the landmark and again for the list inside it.
 * The list keeps its element and loses only the name, and a call site's own
 * `render` still draws it.
 */
function unnamedList(
  render: RACBreadcrumbsProps<object>['render'],
): NonNullable<RACBreadcrumbsProps<object>['render']> {
  return (list, state) => {
    const unnamed = { ...list, 'aria-label': undefined }
    return render === undefined ? <ol {...unnamed} /> : render(unnamed, state)
  }
}

Breadcrumbs.Item = BreadcrumbsItem

export type { BreadcrumbsItemProps, BreadcrumbsProps }

export { BreadcrumbsItem }

export default Breadcrumbs
