'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  ButtonRenderProps,
  ButtonProps as RACButtonProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useId } from 'react'
import { Button as RACButton } from 'react-aria-components'

import type { RenderComponentProps } from '../../render/useRender'

import { useRender } from '../../render/useRender'
import { focus } from '../../styles/focus'
import { mergeStatefulStyles, mergeStyles } from '../../styles/merge'
import { stateLayers } from '../../styles/state-layer'
import {
  colors,
  motion,
  radii,
  sizing,
  spacing,
  stateLayerOpacity,
  typography,
} from '../../tokens/design.tokens.stylex'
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
//   at 15/20 in `on-spotlight-muted`. The 14px between the disc and the text
//   is the page's own, which no spacing step matches;
// - and the actions: the main one across the card, a 56px pill in
//   `spotlight-button`, and up to two more two-up below it at 48px, the tonal
//   one in `spotlight-tonal` and the outlined one with a 1px `spotlight-line`
//   edge, each 12px either side of its label.
//
// The section is labelled by its title, so a screen reader announces the
// title before the buttons.
//
// The actions are real buttons, named by their labels, with Kanso's states:
// hover and pressed lay the label colour over the button at 8% and 12%,
// from src/styles/state-layer.ts, and a press scales it to 0.98.
//
// The tonal action is the one departure. Its fill is `on-spotlight` laid
// thinly over the spotlight, so a layer of its label colour on top washes
// its white label out: under the violet sample's light spotlight it fell to
// 4.30:1 hovered and 3.98:1 pressed. Its layer is the `spotlight` colour
// instead, at the same 8% and 12%, which takes the fill back toward the
// card and keeps the label above 5:1 in every scheme. Focus is a
// 2px ring 2px outside the button in `on-spotlight` rather than the
// `focus-ring` role, since the ring is drawn on the spotlight fill and not
// on `paper`. Kanso's page draws no disabled action — one that does not
// apply is left out — so an action takes neither `isDisabled` nor
// `isPending`.
//
// When the person acts, the next item takes the card: give the card a `key`
// per item and its content fades in over 300ms, Kanso's `motion-medium`.
// Under reduced motion it is swapped at once, and a press does not scale.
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
  main: {
    alignItems: 'center',
    display: 'flex',
    gap: '14px',
    minInlineSize: 0,
  },
  meta: {
    color: colors.onSpotlightMuted,
    fontFamily: typography.tBodyFont,
    fontSize: typography.tBodySize,
    fontWeight: typography.tBodyWeight,
    letterSpacing: typography.tBodyTracking,
    lineHeight: typography.tBodyLineHeight,
    margin: 0,
  },
  text: {
    display: 'flex',
    flexDirection: 'column',
    minInlineSize: 0,
  },
  title: {
    fontFamily: typography.tTitleFont,
    fontSize: typography.tTitleSize,
    fontWeight: typography.tTitleWeight,
    letterSpacing: typography.tTitleTracking,
    lineHeight: typography.tTitleLineHeight,
    margin: 0,
    overflowWrap: 'anywhere',
  },
  top: {
    alignItems: 'center',
    display: 'flex',
    gap: spacing.kansoSm,
    justifyContent: 'space-between',
    minInlineSize: 0,
  },
})

const actionStyles = stylex.create({
  base: {
    alignItems: 'center',
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'ButtonText' },
    borderRadius: radii.kansoPill,
    borderStyle: 'solid',
    borderWidth: '1px',
    boxSizing: 'border-box',
    cursor: 'pointer',
    display: 'inline-flex',
    fontFamily: typography.tLabelStrongFont,
    fontSize: typography.tLabelStrongSize,
    fontWeight: typography.tLabelStrongWeight,
    gap: spacing.kansoSm,
    justifyContent: 'center',
    letterSpacing: typography.tLabelStrongTracking,
    lineHeight: typography.tLabelStrongLineHeight,
    margin: 0,
    maxInlineSize: '100%',
    minInlineSize: 0,
    overflowWrap: 'anywhere',
    paddingBlock: spacing.kansoXs,
    position: 'relative',
    textAlign: 'center',
    transform: 'none',
    transitionDuration: {
      default: motion.durationShort2,
      [REDUCED_MOTION]: '0s',
    },
    transitionProperty: 'transform',
    transitionTimingFunction: motion.easingSpringFast,
  },
  icon: {
    display: 'inline-flex',
    flexShrink: 0,
    fontSize: sizing.kansoIconMd,
  },
  pressed: {
    transform: { default: 'scale(0.98)', [REDUCED_MOTION]: 'none' },
  },
  // The ring in `on-spotlight`, over `focus.kansoRing`'s `focus-ring`.
  ring: {
    outlineColor: { default: colors.onSpotlight, [FORCED_COLORS]: 'Highlight' },
  },
})

// The tonal action's layers, in `spotlight` rather than its label colour —
// see the header. A gradient over the fill, as src/styles/state-layer.ts
// draws one, and nothing under forced colours.
const TONAL_HOVER = `color-mix(in srgb, ${colors.spotlight} calc(${stateLayerOpacity.kansoHover} * 100%), transparent)`
const TONAL_PRESSED = `color-mix(in srgb, ${colors.spotlight} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`

const tonalLayers = stylex.create({
  hovered: {
    backgroundImage: {
      default: `linear-gradient(${TONAL_HOVER}, ${TONAL_HOVER})`,
      [FORCED_COLORS]: 'none',
    },
  },
  pressed: {
    backgroundImage: {
      default: `linear-gradient(${TONAL_PRESSED}, ${TONAL_PRESSED})`,
      [FORCED_COLORS]: 'none',
    },
  },
})

// Each form's fill, label and edge, and its place in the actions: the main
// action across the card, the other two sharing the row below it.
const actionVariants = stylex.create({
  filled: {
    backgroundColor: colors.spotlightButton,
    color: colors.onSpotlightButton,
    flexBasis: '100%',
    flexGrow: 1,
    fontSize: typography.tBodyStrongSize,
    lineHeight: typography.tBodyStrongLineHeight,
    minBlockSize: sizing.kansoControlXl,
    paddingInline: spacing.kanso3xl,
  },
  outlined: {
    backgroundColor: 'transparent',
    borderColor: {
      default: colors.spotlightLine,
      [FORCED_COLORS]: 'ButtonText',
    },
    color: colors.onSpotlight,
    flexBasis: 0,
    flexGrow: 1,
    minBlockSize: sizing.kansoControlLg,
    paddingInline: spacing.kansoMd,
  },
  tonal: {
    backgroundColor: colors.spotlightTonal,
    color: colors.onSpotlight,
    flexBasis: 0,
    flexGrow: 1,
    minBlockSize: sizing.kansoControlLg,
    paddingInline: spacing.kansoMd,
  },
})

type SpotlightCardActionProps = Omit<
  RACButtonProps,
  'isDisabled' | 'isPending'
> &
  RefAttributes<HTMLButtonElement> & {
    /** An icon before the label. It is hidden from assistive technology. */
    icon?: ReactNode
    /**
     * `filled` is the main action, across the card, its label naming the
     * outcome. `tonal` and `outlined` are the two others, side by side below
     * it.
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
 * it a `key` per item, and the eyebrow the new count. The call site's
 * `className`, `style` and `ref` land on the section.
 */
function SpotlightCard({
  'aria-labelledby': labelledBy,
  children,
  eyebrow,
  headingLevel = 2,
  icon,
  meta,
  render,
  status,
  statusIcon,
  title,
  ...props
}: SpotlightCardProps) {
  const titleId = useId()
  const Heading = `h${headingLevel}` as const

  return useRender({
    defaultTagName: 'section',
    props: {
      ...props,
      'aria-labelledby':
        labelledBy ?? (props['aria-label'] === undefined ? titleId : undefined),
      children: (
        <>
          {eyebrow === undefined && status === undefined ? null : (
            <div {...stylex.props(styles.top, styles.enter)}>
              <span {...stylex.props(styles.eyebrow)}>{eyebrow}</span>
              {status === undefined ? null : (
                <Tag icon={statusIcon} tone="caution">
                  {status}
                </Tag>
              )}
            </div>
          )}
          <div {...stylex.props(styles.main, styles.enter)}>
            {icon === undefined ? null : (
              <span aria-hidden {...stylex.props(styles.lead)}>
                {icon}
              </span>
            )}
            <div {...stylex.props(styles.text)}>
              <Heading id={titleId} {...stylex.props(styles.title)}>
                {title}
              </Heading>
              {meta === undefined ? null : (
                <p {...stylex.props(styles.meta)}>{meta}</p>
              )}
            </div>
          </div>
          {children === undefined ? null : (
            <div {...stylex.props(styles.actions, styles.enter)}>
              {children}
            </div>
          )}
        </>
      ),
      ...mergeStyles(stylex.props(styles.card), props),
    },
    render,
  })
}

/**
 * One of the card's actions, a button named by its label.
 */
function SpotlightCardAction({
  children,
  className,
  icon,
  style,
  variant = 'filled',
  ...props
}: SpotlightCardActionProps) {
  return (
    <RACButton
      {...props}
      {...mergeStatefulStyles(
        (state: ButtonRenderProps) =>
          stylex.props(
            actionStyles.base,
            actionVariants[variant],
            focus.kansoRing,
            actionStyles.ring,
            state.isHovered &&
              !state.isPressed &&
              (variant === 'tonal' ? tonalLayers.hovered : stateLayers.hovered),
            state.isPressed &&
              (variant === 'tonal' ? tonalLayers.pressed : stateLayers.pressed),
            state.isPressed && actionStyles.pressed,
          ),
        { className, style },
      )}
    >
      {(state) => (
        <>
          {icon === undefined ? null : (
            <span aria-hidden {...stylex.props(actionStyles.icon)}>
              {icon}
            </span>
          )}
          {typeof children === 'function' ? children(state) : children}
        </>
      )}
    </RACButton>
  )
}

SpotlightCard.Action = SpotlightCardAction

export type {
  SpotlightCardActionProps,
  SpotlightCardActionVariant,
  SpotlightCardProps,
}

export { SpotlightCardAction }

export default SpotlightCard
