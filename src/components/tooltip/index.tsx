'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  ClassNameOrFunction,
  StyleOrFunction,
  TooltipRenderProps,
  TooltipTriggerComponentProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { Tooltip as RACTooltip, TooltipTrigger } from 'react-aria-components'

import type { OverlayAlign, OverlaySide } from '../../styles/overlay'

import { OverlayScope } from '../../overlay'
import { mergeStatefulStyles } from '../../styles/merge'
import { overlay, placementOf, popupOrigin } from '../../styles/overlay'
import {
  colors,
  motion,
  radii,
  shadows,
  typography,
} from '../../tokens/design.tokens.stylex'

// Kanso's tooltip: a small `ink` label, Kanso's 8px corner and `shadow-2`, at
// most 240px wide, holding 12/16 text at weight 500 in `on-ink`, padded 6px
// above and below and 10px at the ends. It opens 4px below the element it
// names, centred, and flips above it where there is no room below. It shows
// after 500ms of hover, or at once on keyboard focus, and fades in over
// `duration-short2`; under reduced motion it appears at once.
//
// It names an icon-only control, so it is text and nothing else, which is
// why it takes its label as a string rather than as parts. Anything with a
// button in it, or worth reading twice, is a `Popover`.
//
// The overlay module's popup is the frame: its placement, its origin and its
// forced-colours border, since that mode paints the fill in the page's own
// colour. The surface and the motion are Kanso's own. The ink fill on the
// page reaches 16.7:1 in light and 15.9:1 in dark, so its edge is clear
// without the shadow.
const fadeIn = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
})

const styles = stylex.create({
  container: {
    animationDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationShort2,
    },
    animationName: fadeIn,
    animationTimingFunction: motion.easingStandard,
    backgroundColor: colors.ink,
    borderRadius: radii.kansoSm,
    boxShadow: shadows.kanso2,
    boxSizing: 'border-box',
    color: colors.onInk,
    fontFamily: typography.tCaptionFont,
    fontSize: typography.tCaptionSize,
    fontWeight: 500,
    letterSpacing: typography.tCaptionTracking,
    lineHeight: typography.tCaptionLineHeight,
    // A label rather than a paragraph, so a long one is capped and wraps
    // instead of running the width of the window.
    maxInlineSize: 'min(240px, 100vw)',
    overflowY: 'visible',
    paddingBlock: '6px',
    paddingInline: '10px',
  },
})

// The gap between the anchor and the tooltip, Kanso's 4px. A number rather
// than a token, because React Aria computes the position in JavaScript and so
// cannot read a custom property — the same one place `Popover` spells a step
// out.
const DEFAULT_SIDE_OFFSET = 4

// How long a pointer rests on the element before the tooltip shows, Kanso's
// 500ms. Focus shows it at once, as React Aria does whatever the delay.
const DEFAULT_DELAY = 500

// The overlay module's, since which side a surface opens on is the same
// question for every anchored overlay, and `Popover` and `Menu` ask it
// there too. Aliased rather than re-declared so the names a call site
// imports stay this component's.
type TooltipAlign = OverlayAlign

type TooltipProps = {
  /**
   * Where the tooltip sits along the side it opens on.
   * @default 'center'
   */
  align?: TooltipAlign
  /** Shifts the tooltip along that side, in pixels. */
  alignOffset?: number
  /**
   * The element the tooltip describes, and nothing else. It has to be able
   * to take focus, since a tooltip a keyboard cannot reach is one most
   * people never see — wrap anything that cannot in `Focusable`, which this
   * package re-exports.
   */
  children?: ReactNode
  /** A function may compute the class from the tooltip's render state. */
  className?: ClassNameOrFunction<TooltipRenderProps>
  /**
   * Where to portal the tooltip. Defaults to the container of the `ThemeScope`
   * around it, which keeps the tooltip on that scope's tokens, or to the end of
   * `<body>` where there is none. A subtree themed through the `themeScope`
   * class has no container of its own, so point this inside it, or the tooltip
   * renders outside and keeps the page's tokens.
   */
  container?: Element
  /** What the tooltip says: one to three words, in sentence case. */
  label: ReactNode
  /**
   * Which side of the element the tooltip opens on. It flips to the opposite
   * side on its own when there is no room. `start` and `end` follow the
   * writing direction, so `end` is the right in English and the left in
   * Arabic; `left` and `right` stay put in either.
   * @default 'bottom'
   */
  side?: TooltipSide
  /**
   * The gap between the element and the tooltip, in pixels.
   * @default 4
   */
  sideOffset?: number
  /** A function may compute the style from the tooltip's render state. */
  style?: StyleOrFunction<TooltipRenderProps>
} & Omit<TooltipTriggerComponentProps, 'children'>

type TooltipSide = OverlaySide

/**
 * A small label naming the element it wraps, shown 500ms after a pointer
 * rests on it or at once on keyboard focus — Kanso's tooltip. Its open state
 * is React Aria's: pass `isOpen` with `onOpenChange` to control it,
 * `defaultOpen` to let it keep its own, and `delay` and `closeDelay` for how
 * long a pointer has to rest before it appears and after it leaves.
 *
 * A tooltip is not a place to put anything a person has to read or reach:
 * it is skipped by touch entirely and dismissed by Escape, so what it says
 * has to be a repeat of what the element already means. Anything with a
 * button in it, or worth reading twice, is a `Popover`.
 *
 * The call site's `className` and `style` land on the tooltip itself.
 */
function Tooltip({
  align = 'center',
  alignOffset,
  children,
  className,
  container,
  delay = DEFAULT_DELAY,
  label,
  ref,
  side = 'bottom',
  sideOffset = DEFAULT_SIDE_OFFSET,
  style,
  ...props
}: RefAttributes<HTMLDivElement> & TooltipProps) {
  return (
    <TooltipTrigger delay={delay} {...props}>
      {children}
      {/* A surface of its own, as every overlay is: what a Toolbar sets
          around its trigger stops here. */}
      <OverlayScope>
        <RACTooltip
          crossOffset={alignOffset}
          offset={sideOffset}
          placement={placementOf(side, align)}
          // The trigger renders no element of its own, so the ref lands on
          // the surface, as the call site's class and style do.
          ref={ref}
          // oxlint-disable-next-line typescript/no-deprecated -- its replacement, UNSAFE_PortalProvider, is not exported by react-aria-components
          UNSTABLE_portalContainer={container}
          {...mergeStatefulStyles(
            (state: TooltipRenderProps) =>
              stylex.props(
                overlay.popup,
                styles.container,
                popupOrigin(state.placement),
              ),
            { className, style },
          )}
        >
          {label}
        </RACTooltip>
      </OverlayScope>
    </TooltipTrigger>
  )
}

export type { TooltipAlign, TooltipProps, TooltipSide }

export default Tooltip
