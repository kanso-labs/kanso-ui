'use client'

import type { ReactNode, RefAttributes, RefObject } from 'react'
import type {
  ClassNameOrFunction,
  Key,
  StyleOrFunction,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useCallback, useId, useRef, useState } from 'react'

import type { ButtonDOMProps, ButtonState } from '../../button'
import type { ButtonStyles } from '../../button/context'
import type { RenderComponentProps } from '../../render/useRender'

import {
  ButtonGroupItemContext,
  ButtonStylesContext,
} from '../../button/context'
import { useRender } from '../../render/useRender'
import { mergeStyles } from '../../styles/merge'
import {
  colors,
  motion,
  radii,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'
import Button from '../button'
import Tag from '../tag'

// Kanso's SpotlightCard: the one thing that needs the person now, with the
// actions that resolve it. No Material Design page draws one; Kanso's
// SpotlightCard page is the spec, and its metrics are the card's and the
// buttons' below.
//
// The container is `k-spot`: the `spotlight` fill under `on-spotlight` text,
// the 28px `radius-3xl` corner, 20px `space-xl` padding, and 16px between
// its rows. `spotlight` is not `accent`. The dark `accent` turns light to
// read on night `paper`, which would drop white type on it to 2.1:1, so the
// spotlight stays a deep fill in both themes and `on-spotlight` holds on it.
//
// Its rows, in source order, which is the order a reader meets them:
//
// - the top row, the eyebrow (`k-spot__eyebrow`, 13/18 at 600 in
//   `on-spotlight-muted`) that counts the queue, "1 of 3", and the
//   status (`k-badge--caution`), a caution `Tag`, that says in words how
//   late the item is, its icon extra;
// - the main row, the 56px `size-avatar-lg` lead disc in the button's
//   `spotlight-button` fill with the item's icon at 28px, then the title, a
//   heading in the voice face at 32/38, Kanso's `t-title`, and the meta line
//   at 15/20 in `on-spotlight-muted`, which wraps inside a long word rather
//   than move the disc, so only the title decides where the disc goes. The
//   14px between the disc and the text is the page's own, which no spacing
//   step matches. The title shares the
//   row with the disc while its widest word fits beside it whole, wrapping
//   between words as it needs to. Once a word does not fit there, as one
//   long word does on a phone or at a large text size, the title takes the
//   whole row at the size it was set in and the disc moves below it, 14px
//   under the text, rather than the word breaking beside the disc. A word
//   wider than the whole row too is hyphenated in the page's language, and
//   broken between two letters only where the language has no hyphenation
//   point left; a title that fits the row is never hyphenated. A title given
//   as an element rather than as text moves below the disc the same way,
//   but a word wider than the row breaks between two letters, since nothing
//   measures it;
// - and the actions: the main one across the card, a 56px pill in
//   `spotlight-button`, and up to two more two-up below it at 48px, the tonal
//   one in `spotlight-tonal` and the outlined one with a 1px `spotlight-line`
//   edge, each 12px either side of its label. One of the two alone takes
//   the whole row, where Kanso's two-column grid would leave it half of
//   one: a half-width button beside an empty cell reads as an action
//   missing.
//
// The section is labelled by its title, so a screen reader announces the
// title before the buttons.
//
// **The actions are Button**, named by their labels, drawn in the card's
// colours through src/button's private styles context. So they press as
// every Button does: Kanso's page draws a static pill that shrinks to 98%,
// and these keep Material Design's expressive morph and ripple, the decision
// Button's header records. Hover, keyboard focus and a press lay the label
// colour over the button at 8%, 10% and 12%; the round corner tightens to
// Button's pressed one; touch leaves no hover behind. The tonal action takes
// the same layers as the others: kanso-ui-core works its `spotlight-tonal`
// out so the label holds 4.5:1 under the pressed one. The main action is
// Button's `lg`, 56px with 32px either side; the two-up ones are its `md`
// type at the card's 48px, 12px either side, which Button's scale lacks.
//
// Focus is Button's 2px ring 2px outside, in `on-spotlight` rather than the
// `focus-ring` role, since the ring is drawn on the spotlight fill and not
// on `paper`. Kanso's page draws no disabled action — one that does not
// apply is left out — so an action takes neither `isDisabled` nor
// `isPending`, and drops either if it is handed one.
//
// When the person acts, the next item takes the card: give the card an
// `itemKey` per item, and its text fades in over 300ms, Kanso's
// `motion-medium`, while the card and its actions stay mounted, so the
// action just pressed keeps keyboard focus. Under reduced motion the text is
// swapped at once, and the corner and colours change without a transition.
//
// **A badge on the card inverts.** An `ink` mark cannot sit on the
// spotlight, which is `ink` itself in the light scheme, so the card sets a
// badge's `--badge-mark-color` to `on-spotlight` and its
// `--badge-count-color` to `spotlight` — the pair the card's own text is
// drawn in, which kanso-ui-core holds at 4.5:1 — and `--kui-color-ring` to
// `spotlight`, so the ring is a gap in the card. Every surface with a fill
// of its own sets the pair back, wherever it renders, so a Card, a Toolbar
// or a selected row inside the card, and any overlay opened from it —
// portalled to the page or into a ThemeScope inside the card — keeps the
// `ink` mark on its own fill — see src/components/badge.
//
// Under forced colours the fills are painted over, so the card and every
// action draw a 1px border in the mode's text colour to keep their
// boundaries, the status the border every Tag draws there, and the ring
// `Highlight`.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records.
const FORCED_COLORS = '@media (forced-colors: active)'

const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

const fadeIn = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
})

const styles = stylex.create({
  actions: {
    columnGap: spacing.kansoSm,
    display: 'flex',
    flexWrap: 'wrap',
    rowGap: spacing.kansoLg,
  },
  card: {
    // A badge's mark on the card: `on-spotlight` with its count in
    // `spotlight`, since an `ink` mark sinks into the fill, ringed in the
    // fill — see the header.
    '--badge-count-color': colors.spotlight,
    '--badge-mark-color': colors.onSpotlight,
    '--kui-color-ring': colors.spotlight,
    backgroundColor: colors.spotlight,
    borderColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderRadius: radii.kanso3xl,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: 0, [FORCED_COLORS]: '1px' },
    boxSizing: 'border-box',
    color: colors.onSpotlight,
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoLg,
    minInlineSize: 0,
    padding: spacing.kansoXl,
  },
  // The next item's content, faded in as the card takes it.
  enter: {
    animationDuration: motion.durationMedium2,
    animationName: { default: fadeIn, [REDUCED_MOTION]: 'none' },
    animationTimingFunction: motion.easingStandard,
  },
  eyebrow: {
    color: colors.onSpotlightMuted,
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.weightSemibold,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
    minInlineSize: 0,
  },
  // A word wider than the whole row, hyphenated in the page's language. Only
  // then: hyphenating at every line end would break a word that fits whole
  // on the next line.
  hyphenated: {
    hyphens: 'auto',
  },
  lead: {
    alignItems: 'center',
    backgroundColor: colors.spotlightButton,
    blockSize: sizing.kansoAvatarLg,
    borderRadius: '50%',
    boxSizing: 'border-box',
    color: colors.onSpotlightButton,
    display: 'flex',
    flexShrink: 0,
    fontSize: '28px',
    inlineSize: sizing.kansoAvatarLg,
    justifyContent: 'center',
  },
  // The row wraps once the text block's narrowest width, the title's widest
  // word whole, no longer fits beside the disc, and wraps in reverse so the
  // title's line comes first and the disc's below it.
  main: {
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap-reverse',
    gap: '14px',
    minInlineSize: 0,
  },
  // The meta line takes the text block's width without adding to its
  // min-content, so only the title decides whether the disc moves below: a
  // long word in the meta wraps inside itself instead, never past the card.
  meta: {
    boxSizing: 'border-box',
    color: colors.onSpotlightMuted,
    fontFamily: typography.tBodyFont,
    fontSize: typography.tBodySize,
    fontWeight: typography.tBodyWeight,
    inlineSize: 0,
    letterSpacing: typography.tBodyTracking,
    lineHeight: typography.tBodyLineHeight,
    margin: 0,
    minInlineSize: '100%',
    overflowWrap: 'anywhere',
  },
  // A text title again, unseen and never hyphenated, which is what sizes the
  // text block: a word of it is never broken here, so the block's min-content
  // width is the title's widest word whole, while the title itself is
  // hyphenated. Hyphenation would otherwise shrink it to a fragment and pull
  // the title back beside the disc. Where that word overflows the copy, it is
  // wider than the row, which is what turns hyphenation on.
  sizer: {
    blockSize: 0,
    hyphens: 'manual',
    overflow: 'hidden',
    overflowWrap: 'normal',
    userSelect: 'none',
    visibility: 'hidden',
  },
  // Based at its narrowest width and growing to fill what is left, never
  // past the row, where a word wider than the row is hyphenated. An engine
  // without `flex-basis: min-content` (before Chromium 94) drops it to `auto`,
  // so any title that wraps moves the disc below: degraded, never overflowing.
  text: {
    display: 'flex',
    flexBasis: 'min-content',
    flexDirection: 'column',
    flexGrow: 1,
    maxInlineSize: '100%',
    minInlineSize: 0,
  },
  title: {
    fontFamily: typography.tTitleFont,
    fontSize: typography.tTitleSize,
    fontWeight: typography.tTitleWeight,
    letterSpacing: typography.tTitleTracking,
    lineHeight: typography.tTitleLineHeight,
    margin: 0,
    overflowWrap: 'break-word',
  },
  top: {
    alignItems: 'center',
    display: 'flex',
    gap: spacing.kansoSm,
    justifyContent: 'space-between',
    minInlineSize: 0,
  },
})

// The actions are Button, drawn in the card's colours: these lay over
// Button's own through src/button's private styles context, after its shape
// and state layers, so a press still morphs the corner and ripples as every
// Button's does. Each form's fill, label and edge, and its place in the
// actions: the main action across the card, the other two sharing the row
// below it.
const actionVariants = stylex.create({
  filled: {
    backgroundColor: colors.spotlightButton,
    color: colors.onSpotlightButton,
    flexBasis: '100%',
    flexGrow: 1,
  },
  outlined: {
    borderColor: {
      default: colors.spotlightLine,
      [FORCED_COLORS]: 'ButtonText',
    },
    color: colors.onSpotlight,
    flexBasis: 0,
    flexGrow: 1,
  },
  tonal: {
    backgroundColor: colors.spotlightTonal,
    color: colors.onSpotlight,
    flexBasis: 0,
    flexGrow: 1,
  },
})

// The two-up actions' 48px step, `size-control-kanso-lg`, which Button's
// scale does not have: Button's `md` type and pressed corner, at the card's
// height and its 12px either side. The outlined one gives its 1px edge back
// out of the padding, as Button's edged sizes do, so the two are one width.
const rowStyles = stylex.create({
  edged: {
    paddingInline: `calc(${spacing.kansoMd} - 1px)`,
  },
  // The round corner at rest, half the 48px height; a press takes Button's
  // pressed corner, so this is left off while pressed.
  round: {
    borderRadius: `min(${radii.kansoPill}, calc(${sizing.kansoControlLg} / 2))`,
  },
  size: {
    minBlockSize: sizing.kansoControlLg,
    paddingInline: spacing.kansoMd,
  },
})

const actionStyles = stylex.create({
  // The icon's slot, which Button draws, holds this span: hidden from
  // assistive technology, and out of the layout.
  icon: {
    display: 'contents',
  },
  // The ring in `on-spotlight`, over `focus.kansoRing`'s `focus-ring`, since
  // it is drawn on the spotlight fill and not on `paper`.
  ring: {
    outlineColor: { default: colors.onSpotlight, [FORCED_COLORS]: 'Highlight' },
  },
})

// What each form lays over Button, from its render state. Built once per
// form at module scope, so the context value is the same function on every
// render.
const ACTION_STYLES: Record<SpotlightCardActionVariant, ButtonStyles> = {
  filled: () => [actionVariants.filled, actionStyles.ring],
  outlined: (state) => [
    actionVariants.outlined,
    rowStyles.size,
    rowStyles.edged,
    !state.isPressed && rowStyles.round,
    actionStyles.ring,
  ],
  tonal: (state) => [
    actionVariants.tonal,
    rowStyles.size,
    !state.isPressed && rowStyles.round,
    actionStyles.ring,
  ],
}

type SpotlightCardActionProps = Omit<
  ButtonDOMProps,
  'isDisabled' | 'isPending'
> &
  RefAttributes<HTMLButtonElement> & {
    /** The label, which names the button. */
    children?: ReactNode
    /** A function may compute the class from the button's render state. */
    className?: ClassNameOrFunction<ButtonState>
    /** An icon before the label. It is hidden from assistive technology. */
    icon?: ReactNode
    /** A function may compute the style from the button's render state. */
    style?: StyleOrFunction<ButtonState>
    /**
     * `filled` is the main action, across the card, its label naming the
     * outcome. `tonal` and `outlined` are the two others, side by side below
     * it; one of them alone takes the whole row.
     * @default 'filled'
     */
    variant?: SpotlightCardActionVariant
  }

type SpotlightCardActionVariant = 'filled' | 'outlined' | 'tonal'

type SpotlightCardProps = Omit<RenderComponentProps<'section'>, 'title'> & {
  /** The actions, as `SpotlightCard.Action`: the main one, and up to two more. */
  children?: ReactNode
  /** The line above the title, which counts the queue: "1 of 3". */
  eyebrow?: ReactNode
  /**
   * The level of the title's heading, which is what a reader navigating by
   * headings finds the card by.
   * @default 2
   */
  headingLevel?: 2 | 3 | 4 | 5 | 6
  /** The item's icon, in the disc before the title. Hidden from assistive technology. */
  icon?: ReactNode
  /**
   * The item the card holds now. When it changes, the eyebrow, the status,
   * the title and the meta line fade in as the next item's, while the card
   * and its actions stay where they are, so the action just pressed keeps
   * keyboard focus.
   */
  itemKey?: Key
  /** The line under the title: what the item is and when it was due. */
  meta?: ReactNode
  /**
   * How late the item is, in words, such as "Late". Left out when the item is
   * on time.
   */
  status?: ReactNode
  /** An icon before the status, which the words already say. Hidden from assistive technology. */
  statusIcon?: ReactNode
  /** The item, as a heading that labels the card. */
  title: ReactNode
}

// The action's icon, hidden from assistive technology, since the label
// already names the button. Button draws it in its icon slot.
function hiddenIcon(icon: ReactNode) {
  return icon === undefined ? undefined : (
    <span aria-hidden {...stylex.props(actionStyles.icon)}>
      {icon}
    </span>
  )
}

/**
 * The one thing that needs the person now, with the actions that resolve it:
 * a screen holds one at most, at its top.
 *
 * ```tsx
 * <SpotlightCard
 *   eyebrow="1 of 3"
 *   meta="Supporting line"
 *   status="Late"
 *   title="Headline"
 * >
 *   <SpotlightCard.Action>First action</SpotlightCard.Action>
 *   <SpotlightCard.Action variant="tonal">Second action</SpotlightCard.Action>
 *   <SpotlightCard.Action variant="outlined">Third action</SpotlightCard.Action>
 * </SpotlightCard>
 * ```
 *
 * The card is a `<section>` labelled by its title, a heading, and its
 * actions are `SpotlightCard.Action` buttons, in the order they are read and
 * tabbed through. When the person acts, the next item takes the card: give
 * it an `itemKey` per item, and the eyebrow the new count. The text fades
 * in as the next item's and the actions stay, so keyboard focus stays on
 * the action pressed. The call site's `className`, `style` and `ref` land
 * on the section.
 */
function SpotlightCard({
  'aria-labelledby': labelledBy,
  children,
  eyebrow,
  headingLevel = 2,
  icon,
  itemKey,
  meta,
  render,
  status,
  statusIcon,
  title,
  ...props
}: SpotlightCardProps) {
  const titleId = useId()
  const sizerRef = useRef<HTMLSpanElement>(null)
  const [hyphenated, textRef] = useWiderThanRow(sizerRef)
  const Heading = `h${headingLevel}` as const
  // The two rows that fade are siblings, so each takes its own key from the
  // item's.
  const keyOf = (row: string) =>
    itemKey === undefined ? undefined : `${row}:${String(itemKey)}`

  return useRender({
    defaultTagName: 'section',
    props: {
      ...props,
      'aria-labelledby':
        labelledBy ?? (props['aria-label'] === undefined ? titleId : undefined),
      children: (
        <>
          {eyebrow === undefined && status === undefined ? null : (
            <div key={keyOf('top')} {...stylex.props(styles.top, styles.enter)}>
              <span {...stylex.props(styles.eyebrow)}>{eyebrow}</span>
              {status === undefined ? null : (
                <Tag icon={statusIcon} tone="caution">
                  {status}
                </Tag>
              )}
            </div>
          )}
          <div key={keyOf('main')} {...stylex.props(styles.main, styles.enter)}>
            {icon === undefined ? null : (
              <span aria-hidden {...stylex.props(styles.lead)}>
                {icon}
              </span>
            )}
            <div ref={textRef} {...stylex.props(styles.text)}>
              <Heading
                id={titleId}
                {...stylex.props(styles.title, hyphenated && styles.hyphenated)}
              >
                {title}
              </Heading>
              {meta === undefined ? null : (
                <p {...stylex.props(styles.meta)}>{meta}</p>
              )}
              {typeof title === 'string' || typeof title === 'number' ? (
                <span
                  aria-hidden
                  ref={sizerRef}
                  {...stylex.props(styles.title, styles.sizer)}
                >
                  {title}
                </span>
              ) : null}
            </div>
          </div>
          {children === undefined ? null : (
            <div {...stylex.props(styles.actions)}>{children}</div>
          )}
        </>
      ),
      ...mergeStyles(stylex.props(styles.card), props),
    },
    render,
  })
}

/**
 * One of the card's actions: a Button, named by its label, drawn in the
 * card's colours.
 */
function SpotlightCardAction({
  icon,
  ref,
  variant = 'filled',
  ...rest
}: SpotlightCardActionProps) {
  // Kanso's card draws no disabled or pending action, and the types refuse
  // both. A caller passing one anyway, through a spread or a cast, gets an
  // action that still works rather than one inert while drawn enabled.
  const {
    isDisabled: _isDisabled,
    isPending: _isPending,
    ...props
  } = rest as typeof rest & { isDisabled?: boolean; isPending?: boolean }
  return (
    <ButtonGroupItemContext value={null}>
      <ButtonStylesContext value={ACTION_STYLES[variant]}>
        <Button
          {...props}
          icon={hiddenIcon(icon)}
          ref={ref}
          size={variant === 'filled' ? 'lg' : 'md'}
          variant={variant}
        />
      </ButtonStylesContext>
    </ButtonGroupItemContext>
  )
}

/**
 * Whether the title's widest word, whole, is wider than the row: it
 * overflows the unseen copy, which is as wide as the text block. The ref goes
 * on the text block, which is remounted with each item, and it measures again
 * as the block is resized — the title growing with the reader's text size
 * included — and as web fonts load. A server render and the first render
 * after it say not, and a title given as an element, with no copy, is never
 * hyphenated.
 */
function useWiderThanRow(sizerRef: RefObject<HTMLSpanElement | null>) {
  const [wider, setWider] = useState(false)
  const textRef = useCallback(
    (text: HTMLDivElement | null) => {
      if (text === null) {
        return undefined
      }
      const measure = () => {
        const sizer = sizerRef.current
        setWider(sizer !== null && sizer.scrollWidth > sizer.clientWidth)
      }
      const resize = new ResizeObserver(measure)
      resize.observe(text)
      document.fonts.addEventListener('loadingdone', measure)
      return () => {
        resize.disconnect()
        document.fonts.removeEventListener('loadingdone', measure)
      }
    },
    [sizerRef],
  )
  return [wider, textRef] as const
}

SpotlightCard.Action = SpotlightCardAction

export type {
  SpotlightCardActionProps,
  SpotlightCardActionVariant,
  SpotlightCardProps,
}

export { SpotlightCardAction }

export default SpotlightCard
