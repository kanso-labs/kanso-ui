'use client'

import type { MouseEvent } from 'react'

import * as stylex from '@stylexjs/stylex'
import { cloneElement, isValidElement } from 'react'

import type { RenderComponentProps } from '../../render/useRender'

import { warnDeprecated } from '../../deprecation'
import { playOnKey } from '../../hooks/playOnKey'
import { useRipple } from '../../hooks/useRipple'
import { useRender } from '../../render/useRender'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStyles } from '../../styles/merge'
import { pseudoLayers } from '../../styles/state-layer'
import {
  colors,
  radii,
  shadows,
  spacing,
} from '../../tokens/design.tokens.stylex'

// Kanso's Card page. A card lifts one object off the paper: the `surface`
// fill, `shadow-1` and 20px corners (`radius-xl`, the page's web corner,
// since this is a library for the web), with Kanso's 16px inset. The page's
// two forms are the library's two variants. `elevated` is its default card;
// `outlined` is its flat card, no shadow and a 1px `divider` border instead,
// for a card on `surface` inside a sheet or a dialog, where a shadow does
// not read. Material Design's `filled` card has no Kanso form: it is
// deprecated, and draws as the flat card's ground without a border,
// `surface-sunken`, the fill Kanso gives a recess.
//
// Kanso's card is not a control and has a rest state only. The library's
// `interactive` card stays, since a card a consumer presses has to show it,
// and takes the states every Kanso control takes from the states guide: the
// content colour at 8% under a hovering pointer and 10% under focus, the
// press at 12% through the ripple, which a key plays as well, and the 2px
// `focus-ring` 2px outside it. It does not lift on hover, as the page asks:
// a card that rose under the pointer read as one more urgent than the rest.
// A flat card that is pressed draws its border in `outline`, at 3:1 against
// the paper, rather than the `divider` hairline a card that only presents
// takes: the border is then a control's boundary.
//
// Disabled is Kanso's: the container at 12% of `ink`, the content at 38%,
// and no shadow and no state layers.
//
// A badge on a card rings itself in the card's fill, which the card sets as
// `--kui-color-ring`, and draws the `ink` mark whatever the card sits in: the
// card sets `--badge-mark-color` and `--badge-count-color` back to nothing,
// so a card inside a SpotlightCard hands back the mark the spotlight
// inverted — see src/components/badge.
//
// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

const styles = stylex.create({
  base: {
    // A badge's own `ink` mark, whatever the card sits in: `initial` leaves
    // the properties unset, so the badge falls back to its own colours — see
    // the header.
    '--badge-count-color': 'initial',
    '--badge-mark-color': 'initial',
    // Kanso's web corner, 20px.
    borderRadius: radii.kansoXl,
    borderWidth: 0,
    boxSizing: 'border-box',
    // `render` lets the card be any element, and an <a> arrives carrying the
    // UA's link colour and underline. Both are reset here rather than
    // alongside the button resets below, because they have to hold for a
    // card that is a link without being `interactive` too. The colour is
    // Kanso's `ink`, which the card's content inherits.
    color: colors.ink,
    display: 'block',
    // A child that reaches the card's edges — a row in a list, an image
    // across the top — is square where the card is round, so its background
    // paints over the corner arcs unless the card clips. The rounding is the
    // card's, so containing it is the card's job too: nothing a child can
    // set fixes this, since a row has no way to know it is the first or last
    // one and so no way to round only the corners that need it. A row's
    // focus ring is drawn inside the row for the same reason.
    //
    // Clips the card's contents, not the card: an element's own box-shadow
    // and outline are drawn outside its border box and are unaffected, which
    // is what keeps the card's shadow and the interactive card's focus ring
    // intact.
    //
    // `clip` rather than `hidden`, which clips to the same rounded edge but
    // also makes the card a scroll container, and a scroll container's
    // automatic minimum size as a flex or grid item is zero rather than its
    // content's. In a column that runs short of room — a sheet's body once
    // the sheet reaches its cap — the card would then be the item that gives
    // way, shrinking below its content and hiding the rest, while the column
    // around it, left with nothing to overflow, never scrolls. Under `clip`
    // the card keeps its content's size and the column scrolls instead. A
    // card that should give way, because it scrolls content of its own, asks
    // for it with `minBlockSize: 0`, as any flex item does.
    overflow: 'clip',
    // Which is also why a word wider than the card breaks: under `clip` it
    // was cut off at the card's edge, and the text was lost rather than
    // merely wide. `anywhere`, so a word inside a flex row of the card's
    // content breaks too.
    overflowWrap: 'anywhere',
    // Positioning context for the ripple surface, which fills the card.
    position: 'relative',
    textDecoration: 'none',
  },
  // What an interactive card's children sit in. A <button> centres its
  // content top to bottom in a box of the browser's own, which no property on
  // the button reaches — not `align-content`, and not a `display` that keeps
  // it a block — so a card stretched taller than its content by a row of
  // cards drew it in the middle where a static card draws it at the top.
  // This box is at least as tall as the card's own, which leaves the browser
  // nothing to centre, and lays the children out as the static card does:
  // as a block, so inline content stays on a line and margins still
  // collapse, which a flex or grid card would change. A <span>, since a
  // button may only hold phrasing content.
  content: {
    boxSizing: 'border-box',
    display: 'block',
    minBlockSize: '100%',
  },
  // Kanso's disabled card: no shadow, and the `not-allowed` cursor every
  // disabled control on Kanso's pages takes, as a disabled ListItem, List
  // row and Table row do. The fill and the fade come from
  // src/styles/kanso-disabled.ts, after this.
  disabled: {
    boxShadow: 'none',
    cursor: 'not-allowed',
  },
  // A disabled card's forced-colours boundary, `GrayText` where an enabled
  // one draws `ButtonText`.
  disabledBoundary: {
    borderColor: { default: null, [FORCED_COLORS]: 'GrayText' },
  },
  // The page's default card.
  elevated: {
    '--kui-color-ring': colors.kansoSurface,
    backgroundColor: colors.kansoSurface,
    boxShadow: shadows.kanso1,
  },
  // Material Design's filled card, deprecated: Kanso's recess, with no
  // shadow and no border.
  filled: {
    '--kui-color-ring': colors.surfaceSunken,
    backgroundColor: colors.surfaceSunken,
  },
  // Resets the parts of a <button> that would otherwise fight the card: its
  // centred text, its own font, and its shrink-to-fit width — and, through
  // `content`, its centring top to bottom. Without these an interactive card
  // would lay its contents out differently from a static one holding exactly
  // the same children.
  interactive: {
    cursor: 'pointer',
    font: 'inherit',
    inlineSize: '100%',
    textAlign: 'start',
  },
  // A card that can be pressed is told apart from the page by its fill and
  // its shadow, and forced colours removes the shadow and repaints the fill
  // in the page's own `Canvas` — so the card read as loose content until it
  // was focused. A border is what the mode keeps, in the colour it gives
  // what can be pressed. The flat card has one already, and a static card's
  // elevation is decoration.
  //
  // The width restates the base's 0, which resets a <button>'s own border,
  // since StyleX replaces a property whole.
  interactiveBoundary: {
    borderColor: { default: null, [FORCED_COLORS]: 'ButtonText' },
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: 0, [FORCED_COLORS]: '1px' },
  },
  // The flat card a consumer presses: its border is a control's boundary
  // now, so it takes `outline`, 3:1 against the paper and the surface.
  interactiveOutlined: {
    borderColor: { default: colors.outline, [FORCED_COLORS]: 'ButtonText' },
  },
  // The page's flat card.
  outlined: {
    '--kui-color-ring': colors.kansoSurface,
    backgroundColor: colors.kansoSurface,
    borderColor: colors.divider,
    borderStyle: 'solid',
    borderWidth: '1px',
  },
  // Kanso's 16px inset. A card holding a list wants none, so its rows can
  // run to the edges and draw their own hairlines: the page's flush card.
  paddingDefault: {
    padding: spacing.kansoLg,
  },
  paddingNone: {
    padding: 0,
  },
  // The flat card's border is inside its border box, so on top of the
  // padding it set the content 1px further in than the default card set
  // its: side by side, its title sat 1px lower and 1px further in. The
  // padding gives the border's width back, which puts the content on the
  // same grid and the card at the same size as a default one holding the
  // same children.
  paddingOutlined: {
    padding: `calc(${spacing.kansoLg} - 1px)`,
  },
})

// Typed as the attributes a <div> accepts, because that is the surface every
// element this can render shares. Anything element-specific — a button's
// `type`, an anchor's `href` — would be wrong for the others, and does not
// need to be here anyway: those are written on the element handed to
// `render`, where TypeScript checks them against that element's own props.
type CardProps = RenderComponentProps<'div'> & {
  /**
   * Makes the card the thing you press: it takes Kanso's hover and focus
   * layers, ripples at its pressed layer, and takes a focus ring. Kanso's
   * page draws a card that is not a control, so prefer a card whose title is
   * a link and whose actions are buttons of their own. Renders a `<button>` unless `render` says otherwise. A
   * button holds phrasing content only, so its children are spans, which a
   * `Text` is, laid out through StyleX; for block content, `render` gives it
   * an anchor or another element. Leave it off for a card that merely holds
   * content, including one containing its own buttons.
   * @default false
   */
  interactive?: boolean
  /**
   * Turns an interactive card off: its fill turns to Kanso's disabled
   * container and its content fades to 38%, it stops rippling, and it takes
   * no press. The
   * default `<button>` is disabled outright. An element of the call site's
   * own through `render` is marked `aria-disabled`, and an element handed in
   * directly loses its `href`, `tabIndex` and `onClick`, so a link card can
   * neither be followed nor focused. Has no effect on a card that is not
   * `interactive`, which cannot be pressed to begin with.
   * @default false
   */
  isDisabled?: boolean
  /**
   * `none` removes the card's own padding, for a card whose children run to
   * its edges: Kanso's flush card, holding a short list of rows that draw
   * their own hairlines.
   * @default 'default'
   */
  padding?: 'default' | 'none'
  /**
   * How the card separates itself from the page: `elevated` is Kanso's
   * default card, lifted by `shadow-1`, and `outlined` its flat card, with a
   * 1px hairline in place of the shadow, for a card on `surface` inside a
   * sheet or a dialog.
   *
   * `filled` is deprecated: Kanso has no filled card. It draws on Kanso's
   * recessed `surface-sunken`, and warns once in development.
   * @default 'elevated'
   */
  variant?: CardVariant
}

type CardVariant = 'elevated' | 'filled' | 'outlined'

/**
 * A surface holding related content. `render` decides which element that
 * surface is, so a card that navigates can be a real `<a href>` — announced
 * as a link and opening in a new tab on a modifier click, which a `<button>`
 * with an onClick does neither of.
 *
 * ```tsx
 * <Card interactive render={<a href="#first" />}>
 *   <Text variant="titleMedium">Headline</Text>
 * </Card>
 * ```
 *
 * `interactive` and `render` are separate axes. `interactive` says the card
 * is pressable and gives it the ripple, the hover layer and a focus ring;
 * `render` says what it is. A pressable card with no `render` is a
 * `<button>`, which is the right default for one that acts rather than
 * navigates.
 */
function Card({
  children,
  interactive = false,
  isDisabled = false,
  onClick,
  onContextMenu,
  onPointerCancel,
  onPointerDown,
  onPointerLeave,
  onPointerUp,
  padding = 'default',
  render,
  variant = 'elevated',
  ...props
}: CardProps) {
  // The consumer's own pointer handlers are handed to useRipple to merge
  // rather than spread over its handlers afterwards, which is what Button
  // does and for the same reason: a plain spread means whichever object
  // comes last silently wins, so an onPointerDown on the call site would
  // replace the one driving the ripple and the card would stop rippling.
  if (variant === 'filled') {
    warnDeprecated(
      'Card',
      'variant="filled"',
      'Use variant="elevated" or "outlined"',
    )
  }
  const disabled = interactive && isDisabled
  const ripple = useRipple(
    interactive && !disabled,
    {
      onClick: disabled ? undefined : onClick,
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
  const padded =
    padding === 'none'
      ? styles.paddingNone
      : variant === 'outlined'
        ? styles.paddingOutlined
        : styles.paddingDefault

  return useRender({
    defaultTagName: interactive ? 'button' : 'div',
    props: {
      ...props,
      // Only when the default <button> is what renders. On an element the
      // call site chose, `type` is either meaningless or wrong — an <a>'s
      // `type` is a hint about the MIME type of what it links to — and that
      // element's own attributes are the call site's to write.
      ...(interactive && render === undefined ? { type: 'button' } : undefined),
      ...ripple.handlers,
      // A key reaches the card as no pointer at all, so it plays the ripple
      // itself, which is the one pressed layer the card draws — see
      // `pseudoLayers` in src/styles/state-layer.ts.
      ...(interactive && !disabled
        ? { onKeyDown: playOnKey(ripple.play, props.onKeyDown) }
        : undefined),
      // After the ripple's handlers, whose click it replaces while disabled.
      ...disabledAttributes(disabled, render),
      children: (
        <>
          {interactive ? (
            <span
              {...stylex.props(
                styles.content,
                disabled && kansoDisabled.opacityContent,
              )}
            >
              {children}
            </span>
          ) : (
            children
          )}
          {ripple.surface}
        </>
      ),
      ...mergeStyles(
        stylex.props(
          styles.base,
          styles[variant],
          padded,
          interactive && styles.interactive,
          interactive && variant !== 'outlined' && styles.interactiveBoundary,
          interactive && variant === 'outlined' && styles.interactiveOutlined,
          interactive && !disabled && focus.kansoRing,
          interactive && !disabled && pseudoLayers.hoverAndFocus,
          disabled && styles.disabled,
          disabled && kansoDisabled.backgroundContainer,
          disabled &&
            (variant === 'outlined'
              ? kansoDisabled.borderContainerGray
              : styles.disabledBoundary),
        ),
        props,
      ),
    },
    render: disabled ? withoutActivation(render) : render,
  })
}

// How a disabled card says so, by the element it renders. The default
// <button> takes the native `disabled`, which removes it from the tab order
// and fires nothing on a press. Any other element has no such attribute, so
// it is marked `aria-disabled` for assistive technology, and a click on it
// has its default prevented, which is what would follow a link — the click
// a function passed as `render` wires up is its own, and runs first.
function disabledAttributes(disabled: boolean, render: CardProps['render']) {
  if (!disabled) {
    return undefined
  }
  if (render === undefined) {
    return { disabled: true }
  }
  return { 'aria-disabled': true, onClick: preventDefault }
}

function preventDefault(event: MouseEvent) {
  event.preventDefault()
}

// An element handed in as `render`, without what would still activate it: an
// element's own props win over the card's, so an <a href> stays a link the
// card cannot switch off from outside. Without an `href` it is neither
// followed nor focusable, and without its `tabIndex` it is not focusable
// either. Its `onClick` is replaced rather than removed, since a key the
// element carries wins even when its value is undefined, and would drop the
// card's own prevented click along with it.
function withoutActivation(render: CardProps['render']): CardProps['render'] {
  if (!isValidElement<Record<string, unknown>>(render)) {
    return render
  }
  return cloneElement(render, {
    href: undefined,
    onClick: preventDefault,
    tabIndex: undefined,
  })
}

export type { CardProps, CardVariant }

export default Card
