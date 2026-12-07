'use client'

import * as stylex from '@stylexjs/stylex'
import { useContext } from 'react'
import { useLocale, VisuallyHidden } from 'react-aria-components'

import type { RenderComponentProps } from '../../render/useRender'

import { BadgeMarkContext } from '../../badge'
import { useRender } from '../../render/useRender'
import { mergeStyles } from '../../styles/merge'
import { colors, radii, typography } from '../../tokens/design.tokens.stylex'

// Kanso's count, drawn on the corner of an icon, and a dot for a badge with
// nothing to count. Kanso's Badge page gives the count, `k-badge--count`: an
// `ink` pill 20px tall and at least as wide, 6px either side of a number in
// the plain face at 11/16 and weight 700, in `on-ink`, round for one digit.
// The page has no dot, so the dot is the count's ink at Material Design's
// 6px, the size it had, which fills the icon's top trailing 6px square. Both
// are `ink` because Kanso keeps `critical` for errors and the accent for
// now: a count of what waits is neither.
//
// The badge wraps what it is drawn on, usually an icon, and places the mark
// against that element's box. The count's top edge sits 2px above the
// icon's and its leading edge 12px in from the icon's trailing one, where
// Material Design's large badge put them, so it stays inside a navigation
// destination's pill, and grows down and toward the end from there: 8px
// past the icon at one digit, about 24px at "999+". Both are logical insets, so the
// mark stays on the trailing corner under right-to-left.
//
// Each mark wears a 2px ring round it, as Kanso's avatar stack does, so an
// `ink` mark stays apart from the icon it overlaps. Like Kanso's `--k-ring`,
// its colour is a custom property, the colour role `--kui-color-ring`, which
// is `paper` unless something sets it. These surfaces set it to their own
// fill, so the ring reads as a gap in that ground rather than a pale halo:
//
// - Card, to its fill: `kanso-surface`, or `surface-sunken` for the
//   deprecated filled card;
// - a selected List or Table row, to `accent-soft`;
// - NavigationBar, to `kanso-surface`, and NavigationPane, to `paper`, and
//   its current row to `kanso-surface`;
// - SpotlightCard, to `spotlight`;
// - Dialog, Sheet, and the Menu, Select and ComboBox surfaces, to
//   `kanso-surface`;
// - SearchView and the date pickers' surface, to `surface-container-high`,
//   and every other anchored surface, Popover's among them, to
//   `surface-container`;
// - Toolbar, to `surface-container`, or `primary-container` when vibrant.
//
// A mark in the flow, standing in a line or placed there by a navigation
// destination, wears none, since nothing is under it. The ring is a shadow
// and decoration: under forced colours the mark draws a border.
//
// **On the spotlight the mark inverts.** An `ink` mark cannot sit on
// SpotlightCard's fill: in the light scheme the spotlight is `ink` itself.
// The mark's fill and its count's colour are two more custom properties,
// `--badge-mark-color` and `--badge-count-color`, read with `ink` and
// `on-ink` behind them, and the card sets them to `on-spotlight` and
// `spotlight`, the pair its own text is drawn in, which kanso-ui-core holds
// at 4.5:1. They are this component's own properties, named as the other
// properties one component reads from what holds it are, such as
// `--icon-button-standard-color`, not colour roles: kanso-ui-core declares
// no such token, and a theme does not carry them.
//
// **Every surface with a fill of its own sets them back.** Whatever sets the
// ring to its own fill also sets the pair to `initial` — Card, a selected
// List or Table row, Toolbar, and every overlay surface in the list above —
// so a badge on any of them draws the `ink` mark wherever the surface
// renders. That is what keeps an overlay right whether or not its portal
// leaves the card: one opened from a SpotlightCard portals to the page by
// default, but a ThemeScope inside the card portals its overlays into its
// own element, still inside the card, and a menu there inherited the
// inverted mark, white on white in the light scheme. `initial` on an
// unregistered custom property is the guaranteed-invalid value, so the
// badge's `var()` takes its fallback. They are custom properties rather than
// a React context for the same reason: a context passes through every
// portal, and carried the inverted mark onto every overlay.
//
// Given nothing to wrap, the badge is the mark alone, standing in the line
// rather than over a corner. That is the form the tabs page draws after a
// label with no icon above it, and the form Kanso's page draws after a
// title, "Tasks 3".
//
// The mark is hidden from assistive technology. A count read on its own is a
// number with no subject, and Kanso's page asks for the words that say what
// it counts: on a control, they belong in the control's name, where a reader
// meets it with what it counts — "Notifications, 3 new" — and the stories
// show it there. A badge standing in a line of text takes them as `label`,
// "3 left", which is read in the mark's place and drawn nowhere.
//
// The count is drawn as the mark's generated content rather than written as
// its text, so it is no part of the text of what it sits on. Written as text
// it was, hidden or not: a destination labelled "Second item" with a count of
// 3 read "3Second item", which is no name a speech-input user could say and
// which axe's label-in-name check fails against the name "Second item, 3 new"
// the library recommends. It also ran into anything that copied the
// control's text.
//
// Under forced colours the fill is painted over in the mode's background,
// which left the dot as nothing at all. It takes a 1px border there instead,
// which the mode keeps and paints in its text colour.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

const styles = stylex.create({
  // What the badge is drawn on. It shrinks to what it holds, so its box is
  // the icon's and the mark lands where the page puts it.
  anchor: {
    boxSizing: 'border-box',
    display: 'inline-flex',
    position: 'relative',
  },
  // The count, drawn from the mark's `data-count` — see the comment at the
  // top of this file for why it is not the mark's text.
  count: {
    '::before': {
      content: 'attr(data-count)',
    },
  },
  // A badge with nothing to be drawn on: the mark in the line, where the
  // text before it puts it, so the insets below place nothing.
  inFlow: {
    position: 'static',
  },
  // Kanso's count: 20px tall and at least as wide, 6px either side of its
  // number. The page's 11px and 6px are its own, between the type and
  // spacing scales' steps.
  large: {
    alignItems: 'center',
    blockSize: '20px',
    color: `var(--badge-count-color, ${colors.onInk})`,
    display: 'flex',
    fontFamily: typography.fontFamilyPlain,
    fontSize: '11px',
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.weightBold,
    insetBlockStart: '-2px',
    insetInlineStart: 'calc(100% - 12px)',
    justifyContent: 'center',
    letterSpacing: 0,
    lineHeight: '16px',
    minInlineSize: '20px',
    paddingInline: '6px',
    whiteSpace: 'nowrap',
  },
  // The fill and corner both marks share, the ring that keeps them off the
  // icon under them, and the border forced colours draw in place of the
  // fill.
  mark: {
    // Read where the mark is, for the same reason as the ring below: what it
    // is drawn in may set it — see the comment at the top of this file.
    backgroundColor: `var(--badge-mark-color, ${colors.ink})`,
    borderColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderRadius: radii.kansoPill,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: null, [FORCED_COLORS]: '1px' },
    // The property itself, read where the mark is, rather than the theme's
    // `colors.ring`: the theme resolves its variables once, at the scope
    // that declares them, so a container setting `--kui-color-ring` around
    // the badge would never reach it.
    boxShadow: `0 0 0 2px var(--kui-color-ring, ${colors.ring})`,
    boxSizing: 'border-box',
    pointerEvents: 'none',
    position: 'absolute',
  },
  // A mark in the line wears no ring: nothing is under it to keep it off.
  ringless: {
    boxShadow: 'none',
  },
  // The dot, flagging without counting.
  small: {
    blockSize: '6px',
    inlineSize: '6px',
    insetBlockStart: 0,
    insetInlineEnd: 0,
  },
})

type BadgeProps = RenderComponentProps<'span'> & {
  /**
   * The number to show, which draws Kanso's count. Left out, the badge is
   * the 6px dot, which flags without counting. A count of 0 still draws, so
   * leave the badge out when there is nothing to count.
   */
  count?: number
  /**
   * What a screen reader hears in the mark's place, which stays hidden: the
   * count with the words that say what it counts, "3 left". It is drawn
   * nowhere. Give it to a badge standing in a line of text, after the title
   * it counts for. On a control's icon leave it out, and put the count in
   * the control's own name instead, "Notifications, 3 new", so the name a
   * speech-input user says is the name the control has.
   */
  label?: string
  /**
   * The largest count drawn as itself. Above it the badge reads `max` and a
   * plus, 999+ at the default.
   * @default 999
   */
  max?: number
}

/**
 * A badge on the corner of what it wraps, usually an icon: the dot, or with
 * `count` Kanso's ink count. The mark is hidden from assistive technology,
 * so put what it says in the name of the control it sits on, or, for a badge
 * standing in a line of text, in `label`.
 *
 * ```tsx
 * <IconButton aria-label="Notifications, 3 new">
 *   <Badge count={3}>
 *     <BellIcon />
 *   </Badge>
 * </IconButton>
 * ```
 *
 * Given no children, the mark stands alone in the line, as a tab draws it
 * after its label:
 *
 * ```tsx
 * <Text>
 *   Tasks <Badge count={3} label="3 left" />
 * </Text>
 * ```
 *
 * The mark's ring is `--kui-color-ring`, which is `paper` unless something
 * sets it. Card, a selected List or Table row, NavigationBar,
 * NavigationPane, SpotlightCard, Toolbar, Dialog, Sheet and the anchored
 * surfaces — Menu, Select, ComboBox, Popover — set it to their own fill. On a ground of
 * your own, set `--kui-color-ring` to that ground's colour on an element
 * around the badge.
 *
 * The mark's fill is `--badge-mark-color` and its count's colour
 * `--badge-count-color`, `ink` and `on-ink` unless something sets them. A
 * SpotlightCard sets them to `on-spotlight` and `spotlight`, since an `ink`
 * mark would sink into its fill, and every surface that sets the ring to a
 * fill of its own sets them back to `initial`, so a badge on it draws the
 * `ink` mark wherever it renders. On a ground an `ink` mark sinks into, set
 * both, beside `--kui-color-ring`. The two are the badge's own properties,
 * set in CSS on an element around the badge, not colour roles: kanso-ui-core
 * has no such tokens, and a `ThemeScope` theme does not pass them.
 *
 * The call site's `className` and `style` land on the element wrapping what
 * the badge is drawn on.
 */
function Badge({
  children,
  count,
  label: spoken,
  max = 999,
  render,
  ...props
}: BadgeProps) {
  const { locale } = useLocale()
  const placed = useContext(BadgeMarkContext)
  const numbers = new Intl.NumberFormat(locale)
  const label =
    count === undefined
      ? undefined
      : count > max
        ? `${numbers.format(max)}+`
        : numbers.format(count)

  const inFlow = children === undefined || children === null

  return useRender({
    defaultTagName: 'span',
    props: {
      ...props,
      ...mergeStyles(stylex.props(styles.anchor), props),
      children: (
        <>
          {children}
          {spoken === undefined ? null : (
            <VisuallyHidden elementType="span">{spoken}</VisuallyHidden>
          )}
          <span
            aria-hidden="true"
            data-count={label}
            {...stylex.props(
              styles.mark,
              label === undefined ? styles.small : [styles.large, styles.count],
              inFlow && [styles.inFlow, styles.ringless],
              // What a destination drawing it asks of a count's mark — see
              // src/badge. The small mark stays inside its icon's box, so
              // nothing has to make room for it.
              label !== undefined && placed,
            )}
          />
        </>
      ),
    },
    render,
  })
}

export type { BadgeProps }

export default Badge
