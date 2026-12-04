'use client'

import type { ReactNode, RefAttributes } from 'react'
import type { SeparatorProps as RACSeparatorProps } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { createElement } from 'react'
import {
  Separator as RACSeparator,
  SeparatorContext,
  useSlottedContext,
} from 'react-aria-components'

import { refCallback } from '../../render/ref'
import { mergeStyles } from '../../styles/merge'
import {
  colors,
  radii,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// Kanso's Divider page: a 1px hairline of `divider`, the full width of its
// container, with no margin. The hairline is decoration and never the only
// boundary of a control, which takes `outline`, so it needs no 3:1 against
// the paper. Kanso's rows draw their own hairline between them; a separator
// is for a break between two groups inside one block, such as the parts of a
// total and its result.
//
// Given a `label`, it is the page's now line instead, `k-now`: the label in
// a 26px `accent` pill, in `on-accent` at 12/16 and weight 700, then a 2px
// `accent` rule filling the rest of the row, 12px after it, in a row at
// least 36px tall. It marks the current time between the last entry before
// it and the first after it in a list ordered by time, once per list. It is
// text rather than a separator to a screen reader, as the page asks: the
// label is read in its place in the list, and the rule beside it is hidden.
// It does not move on its own, and steps without animation when the call
// site moves it, so reduced motion needs nothing of it.
//
// It is as wide as its container, as the hairline is. Kanso's preview puts
// it in an inset list, so in a card or a list whose rows sit 16px in, give
// it `inset="both"` and its pill lines up with the rows' content.
//
// Drawn as a background on a 1px box rather than as a border, so the rule is
// the element itself. A border would leave the element's own box at zero
// size, which makes it invisible to flex `gap` and to anything measuring it.
// The horizontal element is an <hr>, which arrives with a border and a
// margin of its own; both are zeroed here so it is the same 1px box a <div>
// would be.
//
// Vertical takes its length from the flex or grid parent through
// `alignSelf: stretch`, since a divider between two columns should match
// whatever they turn out to be rather than being told a height at the call
// site. Anywhere else there is nothing to stretch to, so it falls back to
// `1em`, one line of the text around it, and sits in that line as an inline
// block rather than breaking it: between two words in a paragraph it is a
// short upright bar, rather than a 1px box with no height that draws
// nothing. The divider page gives no length for a vertical rule standing on
// its own, so the `1em` is this library's choice. Inside a flex or grid
// parent the inline display is blockified and the floor sits below any
// length the parent stretches it to, so neither changes the rule there.
//
// Three forms of inset: full width, held 16px off the leading end, as
// Kanso's inset list starts its rows and hairlines, and held 16px off both
// ends. Material Design's divider page names the last two "inset" and
// "middle-inset"; the prop says `start` and `both` instead, since
// `inset="inset"` reads as nothing at all and the two words say which ends
// move.
//
// The inset is drawn as a margin on the logical axis the rule runs along, so
// it follows the writing mode and works for a vertical rule as well — the
// page only draws horizontal ones, but a shortened vertical rule between two
// columns is the same idea and would otherwise have to be written at the
// call site. An inset rule's length is `100%` less its margins: a margin
// sits outside the box, so a full-width rule with one would overflow its
// parent by exactly the inset, and `auto` in its place gives an empty `<hr>`
// a width only where the parent stretches it — in a flex row, or a parent
// centring its children, the rule came out 0 wide and vanished.
//
// The orientation is resolved rather than defaulted eagerly, so a container
// that sets one through React Aria's separator context reaches it. Toolbar
// is what needs that: a rule between two controls in a row is vertical, and
// a `Separator` written inside one should not have to say so. React Aria's
// own `Toolbar` sets no such context — it puts the orientation on itself and
// nothing else — so ours provides it, and this is the half that reads it.
const styles = stylex.create({
  base: {
    backgroundColor: colors.divider,
    borderWidth: 0,
    boxSizing: 'border-box',
    flexShrink: 0,
    margin: 0,
  },
  // The rule redrawn as a border under forced colours, where the fill above
  // is gone: that mode paints backgrounds in a system colour, and a rule
  // whose whole visual is a background flattens into the surface behind it.
  //
  // A border on the axis the rule runs across, rather than on `base`, since
  // which edge carries it is what the orientation decides. The box is 1dp on
  // that axis and sized by its border, so the border is the whole of it.
  //
  // A hairline is decoration, but it divides content, and forced colours
  // keep what divides.
  //
  // Drawn where a Card's elevation and the rule under a Tabs are not: those
  // are decoration, and this divides content. `CanvasText` is the keyword a
  // forced palette gives ordinary marks on the page.
  horizontal: {
    blockSize: '1px',
    borderBlockStartColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderBlockStartStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderBlockStartWidth: { default: null, [FORCED_COLORS]: '1px' },
    inlineSize: '100%',
  },
  // The now line's row: the label, then the rule, 12px apart, the rule
  // centred on the label.
  now: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.kansoMd,
    inlineSize: '100%',
    margin: 0,
    minBlockSize: '36px',
  },
  // The now line's label: Kanso's 26px accent pill, as its badge's. Under
  // forced colours the fill is gone, so it takes a border the mode keeps.
  nowLabel: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    blockSize: '26px',
    borderColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderRadius: radii.kansoPill,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: null, [FORCED_COLORS]: '1px' },
    boxSizing: 'border-box',
    color: colors.onAccent,
    display: 'inline-flex',
    flexShrink: 0,
    fontFamily: typography.fontFamilyPlain,
    fontSize: typography.tCaptionSize,
    fontWeight: typography.weightBold,
    letterSpacing: 0,
    lineHeight: typography.tCaptionLineHeight,
    paddingInline: '10px',
    whiteSpace: 'nowrap',
  },
  // The now line's 2px accent rule. A border under forced colours, as the
  // hairline's is, since the mode removes the fill.
  nowLine: {
    backgroundColor: colors.accent,
    blockSize: '2px',
    borderBlockStartColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderBlockStartStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderBlockStartWidth: { default: null, [FORCED_COLORS]: '2px' },
    borderRadius: '1px',
    boxSizing: 'border-box',
    flexGrow: 1,
  },
  vertical: {
    alignSelf: 'stretch',
    borderInlineStartColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderInlineStartStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderInlineStartWidth: { default: null, [FORCED_COLORS]: '1px' },
    display: 'inline-block',
    inlineSize: '1px',
    minBlockSize: '1em',
    verticalAlign: 'middle',
  },
})

// Kanso's 16px, on whichever axis the rule runs along. The length is the
// full-width rule's `100%` less the margins, which keeps the rule inside its
// parent — a margin outside a 100% box overflows by the inset — and still
// gives it a width in every layout, where `auto` gives an `<hr>` with no
// content one only in a parent that stretches it.
const horizontalInsets = stylex.create({
  both: {
    inlineSize: `calc(100% - ${spacing.kansoLg} - ${spacing.kansoLg})`,
    marginInlineEnd: spacing.kansoLg,
    marginInlineStart: spacing.kansoLg,
  },
  none: {},
  start: {
    inlineSize: `calc(100% - ${spacing.kansoLg})`,
    marginInlineStart: spacing.kansoLg,
  },
})

// A vertical rule takes its length from the parent through `alignSelf`, so
// the margin shortens it from the end it is on rather than moving it. The
// `1em` floor is the rule's own length and the margins sit outside it: a
// stretched rule is shortened down to the floor and no further, and one with
// no parent to stretch to keeps its `1em` and takes the inset as space above
// and below, since there is no length of the parent's for it to hold off.
const verticalInsets = stylex.create({
  both: { marginBlockEnd: spacing.kansoLg, marginBlockStart: spacing.kansoLg },
  none: {},
  start: { marginBlockStart: spacing.kansoLg },
})

const insets = { horizontal: horizontalInsets, vertical: verticalInsets }

type SeparatorInset = 'both' | 'none' | 'start'

type SeparatorProps = {
  /**
   * Takes the rule out of the accessibility tree, for a divider that only
   * draws a line between things that already say where each starts — the
   * sections of a `DisclosureGroup`, or rows that are each a control. A
   * reader then hears nothing between them rather than "separator" at every
   * one. The rule draws the same either way.
   * @default false
   */
  decorative?: boolean
  /**
   * How far the rule is held off the edges it runs between. `start` holds it
   * 16px off the leading end, where Kanso's inset list starts its rows;
   * `both` holds it off each end. The inset follows the writing mode rather
   * than a fixed side.
   * @default 'none'
   */
  inset?: SeparatorInset
  /**
   * Draws Kanso's now line in place of the hairline: this label in an
   * accent pill, "Now · 14:32", then a 2px accent rule across the rest of
   * the row. It marks the current time in a list ordered by time, between
   * the last entry before it and the first after it, once per list. A
   * screen reader reads the label in its place, and is not told of a
   * separator. Horizontal only, and never decorative, since the label is
   * what it says.
   */
  label?: ReactNode
  /**
   * Which way the rule runs. A vertical separator takes its length from a
   * flex or grid parent, and is one line of the text around it, `1em`, in
   * any other. Defaults to whatever the container asks for — a `Toolbar`
   * asks for the rule across its own direction — and to horizontal outside
   * one.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical'
} & Omit<RACSeparatorProps, 'orientation'>

// A rule taken out of the accessibility tree. React Aria passes on neither
// `aria-hidden` nor `role` from a separator's props, and sets the separator
// role itself, so the element is rewritten in its render function, after
// both: hidden, with the role and orientation it would be announced by
// dropped. A render function from the call site still gets the last word.
function decorativeRenderer(
  element: string,
  render: RACSeparatorProps['render'],
): NonNullable<RACSeparatorProps['render']> {
  return (domProps, renderProps) => {
    const hidden = {
      ...domProps,
      'aria-hidden': true,
      'aria-orientation': undefined,
      role: undefined,
    }
    return render === undefined
      ? createElement(element, hidden)
      : render(hidden, renderProps)
  }
}

/**
 * A 1px rule between groups: between two parts of one block, across a
 * toolbar's direction among its controls, and as `Menu.Separator` between
 * groups of a menu's items. Given a `label`, Kanso's now line, which marks
 * the current time in a list ordered by time.
 *
 * ```tsx
 * <Card padding="none" variant="outlined">
 *   <ListItem>First item</ListItem>
 *   <Separator inset="start" />
 *   <ListItem>Second item</ListItem>
 * </Card>
 *
 * <Toolbar aria-label="Label">
 *   <Button variant="text">First</Button>
 *   <Separator />
 *   <Button variant="text">Second</Button>
 * </Toolbar>
 *
 * <Menu.Content>
 *   <Menu.Item id="first">First item</Menu.Item>
 *   <Menu.Separator />
 *   <Menu.Item id="second">Second item</Menu.Item>
 * </Menu.Content>
 *
 * <Separator label={<>Now · <time>14:32</time></>} />
 * ```
 *
 * The orientation drives the accessibility tree as well as which side the
 * rule is drawn on: horizontal renders an `<hr>` and vertical a `<div>`, each
 * given the separator role, and the vertical one `aria-orientation="vertical"`
 * besides. `decorative` takes the rule out of that tree altogether, for one
 * that only draws a line between items that already carry their own
 * structure.
 *
 * `inset` holds the rule off the ends it runs between — `start` off the
 * leading one, `both` off each — which is what a rule between list rows
 * takes so it lines up with their text rather than the container's edge.
 *
 * React Aria's rather than a styled element of the library's own, so a
 * `Menu` or `Toolbar` around it reaches it through context — a separator
 * between menu items is part of the collection, and one in a toolbar takes
 * the rule across the toolbar's own direction. `elementType` picks a
 * different element, and `render` is React Aria's function form.
 */
function Separator({
  decorative = false,
  inset = 'none',
  label,
  orientation,
  render,
  ...props
}: RefAttributes<HTMLElement> & SeparatorProps) {
  const context = useSlottedContext(SeparatorContext, props.slot)
  const resolved = orientation ?? context?.orientation ?? 'horizontal'
  // The element React Aria renders, which its render function is held to:
  // an <hr> unless the call site or a container asks for another, and a
  // <div> in place of a vertical <hr>.
  const requested = props.elementType ?? context?.elementType ?? 'hr'
  const element =
    requested === 'hr' && resolved === 'vertical' ? 'div' : requested

  if (label !== undefined && label !== null) {
    return (
      <div
        id={props.id}
        ref={refCallback(props.ref)}
        {...mergeStyles(
          stylex.props(styles.now, horizontalInsets[inset]),
          props,
        )}
      >
        <span {...stylex.props(styles.nowLabel)}>
          {/* One inline run, so the pill's flex box holds a single item and
              the space before a nested element, a `<time>`, survives. */}
          <span>{label}</span>
        </span>
        <span aria-hidden="true" {...stylex.props(styles.nowLine)} />
      </div>
    )
  }

  return (
    <RACSeparator
      orientation={resolved}
      render={decorative ? decorativeRenderer(element, render) : render}
      {...props}
      {...mergeStyles(
        stylex.props(styles.base, styles[resolved], insets[resolved][inset]),
        props,
      )}
    />
  )
}

export type { SeparatorInset, SeparatorProps }

export default Separator
