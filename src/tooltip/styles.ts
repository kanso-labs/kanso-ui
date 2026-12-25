import * as stylex from '@stylexjs/stylex'

import {
  colors,
  motion,
  radii,
  shadows,
  typography,
} from '../tokens/design.tokens.stylex'

// What Tooltip and an unavailable IconButton's own tooltip both draw, over
// the overlay module's popup. Apart from ./index.tsx so that file exports
// components alone, which is what keeps fast refresh working for it.

/**
 * The gap between the anchor and the tooltip, Kanso's 4px. A number rather
 * than a token, because the position is computed in JavaScript and so cannot
 * read a custom property — the same one place `Popover` spells a step out.
 */
const TOOLTIP_OFFSET = 4

/**
 * How long a pointer rests on the element before the tooltip shows, Kanso's
 * 500ms. Focus shows it at once, as React Aria does whatever the delay.
 */
const TOOLTIP_DELAY = 500

const fadeIn = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
})

const fadeOut = stylex.keyframes({
  from: { opacity: 1 },
  to: { opacity: 0 },
})

const tooltipStyles = stylex.create({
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
    fontWeight: typography.tCaptionWeight,
    letterSpacing: typography.tCaptionTracking,
    lineHeight: typography.tCaptionLineHeight,
    // A label rather than a paragraph, so a long one is capped and wraps
    // instead of running the width of the window.
    maxInlineSize: 'min(240px, 100vw)',
    overflowY: 'visible',
    paddingBlock: '6px',
    paddingInline: '10px',
  },
  // A closing tooltip fades out over `duration-short1` on the accelerating
  // curve, quicker than the `duration-short2` it fades in by, as every
  // anchored surface here leaves — see the note on exits in
  // src/styles/overlay.ts — and takes no press while it goes.
  exiting: {
    animationDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationShort1,
    },
    animationFillMode: 'forwards',
    animationName: fadeOut,
    animationTimingFunction: motion.easingEmphasizedAccelerate,
    pointerEvents: 'none',
  },
  // Where the reason's tooltip starts, before `placeTooltip` moves it, over
  // everything else: React Aria's own layer for a tooltip, which it sets
  // inline — see src/styles/layers.stylex.ts. As wide as what it says, up to
  // the cap above, however narrow the element it is positioned against.
  placed: {
    left: 0,
    position: 'absolute',
    top: 0,
    width: 'max-content',
    zIndex: 100000,
  },
})

export { TOOLTIP_DELAY, TOOLTIP_OFFSET, tooltipStyles }
