'use client'

import type {
  AriaAttributes,
  DOMAttributes,
  ReactNode,
  RefAttributes,
} from 'react'
import type {
  ClassNameOrFunction,
  LinkRenderProps,
  LinkProps as RACLinkProps,
  StyleOrFunction,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { Link as RACLink } from 'react-aria-components'

import { ariaAttributesOf, linkRenderer } from '../../render/aria'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStatefulStyles } from '../../styles/merge'
import { colors, radii } from '../../tokens/design.tokens.stylex'

// Kanso's link, from its Link page and the `k-link` classes: underlined text
// that takes people to another place, inside a sentence or in supporting
// text. It takes its size and face from the sentence it sits in.
//
// - `primary` is Kanso's link, in `accent`, the product's colour, which
//   `defineProductTheme` holds to 4.5:1 on paper in both schemes. A page
//   with no product colour draws its accent in ink, as Kanso's product page
//   says, so there the underline is what tells the link from its sentence.
// - `inherit` is Kanso's quiet link, in the colour of the text around it,
//   for supporting lines and captions where the accent would compete with
//   the screen's one highlighted action.
//
// The underline is 1px, 3px below the text, in the link's own colour, and it
// is there in every state, so colour is never the only cue that text is a
// link: hover thickens it to 2px, and the colour stays. A visited link does
// not change. Focus is Kanso's ring, 2px in the `focus-ring` role, 2px
// outside, with corners softened to `radius-kanso-xs`. `underline="hover"`
// and `underline="none"` are deprecated, since Kanso keeps the underline in
// every state; they keep working as they did.
// Kanso's link has no motion, so nothing about it transitions.
//
// Hover is React Aria's render state rather than `:hover`, as Button's and
// Tabs' are. A tap leaves a touch screen's emulated pointer over what was
// tapped, so `:hover` kept a tapped link lit until the next tap, and React
// Aria ignores that pointer; it also never reports a disabled link hovered.

// Windows High Contrast and the rest of the forced-colours modes.
const FORCED_COLORS = '@media (forced-colors: active)'

const styles = stylex.create({
  base: {
    borderRadius: radii.kansoXs,
    boxSizing: 'border-box',
    cursor: 'pointer',
    // A long address breaks rather than widening the page. `anywhere`, which
    // also lowers the link's min-content width, so a link that is a flex
    // item — a footer's row of links — gives way as well.
    overflowWrap: 'anywhere',
    // The link's own colour, unless a component it sits in names the rule's
    // colour: Breadcrumbs draws its links' rules in `outline`, as Kanso's
    // Breadcrumbs page asks.
    textDecorationColor: 'var(--link-rule-color, currentColor)',
    textDecorationThickness: '1px',
    textUnderlineOffset: '3px',
  },
  // React Aria renders a disabled link as a span, which no `:disabled`
  // matches, so the state is applied from the render state — the same reason
  // Tabs and Button style theirs that way. A disabled link is never hovered,
  // so neither its colour nor an underline held back until hover comes on
  // under a pointer, and the rule of an `always` link stays, greyed.
  //
  // Under forced colours the mode repaints the mix in the colour of enabled
  // text, so the text and the rule name `GrayText` there, as every other
  // disabled control here does. The text's colour is
  // `kansoDisabled.colorContentGray`, applied after this.
  disabled: {
    cursor: 'not-allowed',
    textDecorationColor: {
      default: 'currentColor',
      [FORCED_COLORS]: 'GrayText',
    },
  },
})

const tones = stylex.create({
  inherit: {
    color: 'inherit',
  },
  primary: {
    color: colors.accent,
  },
})

const underlines = stylex.create({
  always: {
    textDecorationLine: 'underline',
  },
  hover: {
    textDecorationLine: 'none',
  },
  none: {
    textDecorationLine: 'none',
  },
})

// Under a pointer, from the render state — see the comment at the top. The
// rule thickens to 2px, and a rule held back until hover is drawn.
const hovered = stylex.create({
  rule: {
    textDecorationThickness: '2px',
  },
  underline: {
    textDecorationLine: 'underline',
  },
})

// React Aria types the global DOM events against the element it renders, and
// a handler written for an <a> does not type-check against the <span> it
// renders while disabled. The keys are retyped against HTMLElement here, as
// Button's are, so one set of props serves both forms; the events React Aria
// defines itself (press, hover, focus) keep its types, since it hands those
// its own event objects.
type GlobalEventKey = Exclude<
  keyof DOMAttributes<HTMLElement> & keyof RACLinkProps,
  'onBlur' | 'onClick' | 'onFocus'
>

type LinkDOMProps = Omit<
  RACLinkProps,
  'children' | 'className' | 'style' | GlobalEventKey
> &
  Pick<DOMAttributes<HTMLElement>, GlobalEventKey>

type LinkProps = AriaAttributes &
  LinkDOMProps & {
    children?: ReactNode
    /** A function may compute the class from the link's render state. */
    className?: ClassNameOrFunction<LinkRenderProps>
    /** A function may compute the style from the link's render state. */
    style?: StyleOrFunction<LinkRenderProps>
    /**
     * Which colour to render in. `primary` is Kanso's link, in the product's
     * accent; `inherit` is its quiet link, in the colour of the text around
     * it, for supporting lines and captions where the accent would compete
     * with the screen's one highlighted action.
     * @default 'primary'
     */
    tone?: LinkTone
    /**
     * When to draw the rule. `always` is Kanso's link, underlined in every
     * state, so colour is never the only thing separating it from the
     * sentence. `hover` and `none` are deprecated, since Kanso never drops
     * the underline; for a calmer line, use `tone="inherit"` instead.
     * @default 'always'
     */
    underline?: LinkUnderline
  }

type LinkTone = 'inherit' | 'primary'

type LinkUnderline = 'always' | 'hover' | 'none'

/**
 * A navigational link. It renders an `<a>` and sets no type of its own, so it
 * takes the size and face of the text it sits in. Without `href`, or while
 * disabled, it is a span announced as a link instead, since a disabled
 * anchor is no link at all.
 *
 * ```tsx
 * <Link href="#first">Label</Link>
 * ```
 *
 * Behaviour is React Aria's: `onPress` fires for pointer, touch and keyboard
 * alike, a `RouterProvider` above it turns a navigation into a client-side
 * one, and a `Breadcrumbs` or `Menu` around it reaches it through context.
 * `render` is React Aria's function form, handed the anchor's props to spread
 * onto an element of its own. Every `aria-*` prop is forwarded to the element;
 * React Aria alone would keep only the labelling ones.
 */
function Link({
  onKeyDown,
  onKeyUp,
  render,
  tone = 'primary',
  underline = 'always',
  ...props
}: LinkProps & RefAttributes<HTMLAnchorElement>) {
  const element = { aria: ariaAttributesOf(props), onKeyDown, onKeyUp }

  return (
    <RACLink
      render={linkRenderer(element, render)}
      {...props}
      {...mergeStatefulStyles(
        (state: LinkRenderProps) =>
          stylex.props(
            styles.base,
            focus.kansoRing,
            tones[tone],
            underlines[underline],
            state.isHovered && hovered.rule,
            state.isHovered && underline === 'hover' && hovered.underline,
            state.isDisabled && styles.disabled,
            state.isDisabled && kansoDisabled.colorContentGray,
          ),
        props,
      )}
    />
  )
}

export type { LinkDOMProps, LinkProps, LinkTone, LinkUnderline }

export default Link
