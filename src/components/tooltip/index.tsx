'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  ClassNameOrFunction,
  TooltipProps as RACTooltipProps,
  StyleOrFunction,
  TooltipRenderProps,
  TooltipTriggerComponentProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useContext, useMemo } from 'react'
import {
  Tooltip as RACTooltip,
  TooltipTrigger,
  TooltipTriggerStateContext,
} from 'react-aria-components'
import { FocusableContext } from 'react-aria/private/interactions/useFocusable'

import type { OverlayAlign, OverlaySide } from '../../styles/overlay'

import { useSettledExit } from '../../hooks/useSettledExit'
import { OverlayScope } from '../../overlay'
import { mergeRefs } from '../../render/ref'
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
// **It is the control's name or its hint, never both**, as Kanso asks: a
// screen reader reads a name and then a description, so a label that is both
// is read twice. `purpose` says which. As the name, the default, the label
// shows the control's own `aria-label`, and the control is described by
// nothing: React Aria's trigger describes the control by the tooltip while it
// is open, and `NamedBy` passes the trigger's props on without that. The
// name stays the control's, since a tooltip supplying one would override the
// words written on a button that has them. As a hint — a shortcut, or a word the name does not hold —
// React Aria's description stays. React Aria renders the tooltip only while
// it is open, so the label rather than the tooltip has to be the name: an
// `aria-labelledby` would point at nothing while it is closed.
//
// `FocusableContext` is the context React Aria's trigger hands the
// control's props through, and is reached from `react-aria`'s private entry,
// since neither package exports it otherwise. `react-aria` is a pinned
// dependency, and the tooltip's tests fail a release that moves it.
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

const fadeOut = stylex.keyframes({
  from: { opacity: 1 },
  to: { opacity: 0 },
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
   * What the label is to the control. `name` is Kanso's tooltip on an
   * icon-only control: the label shows the control's name, which its
   * `aria-label` gives, and the control carries no description, so a screen
   * reader reads the word once. `hint` describes the control instead,
   * for a shortcut or a word its name does not hold, and leaves its name to
   * the control. Never both: a label that is the name and the description is
   * read twice.
   * @default 'name'
   */
  purpose?: TooltipPurpose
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

/** What a tooltip's label is to its control: its name, or a hint. */
type TooltipPurpose = 'hint' | 'name'

type TooltipSide = OverlaySide

type TooltipSurfaceProps = RACTooltipProps & RefAttributes<HTMLDivElement>

/**
 * The trigger's props without the description React Aria adds while the
 * tooltip is open — see the header.
 */
function NamedBy({ children }: { children: ReactNode }) {
  const trigger = useContext(FocusableContext)
  return (
    <FocusableContext value={undescribed(trigger)}>{children}</FocusableContext>
  )
}

/**
 * A small label naming the element it wraps, shown 500ms after a pointer
 * rests on it or at once on keyboard focus — Kanso's tooltip. Its open state
 * is React Aria's: pass `isOpen` with `onOpenChange` to control it,
 * `defaultOpen` to let it keep its own, and `delay` and `closeDelay` for how
 * long a pointer has to rest before it appears and after it leaves.
 *
 * By default the label is the control's name: on an icon-only button it
 * shows the button's `aria-label`, so give the two the same words, and
 * nothing describes the button. Pass `purpose="hint"` for a tooltip that adds a
 * shortcut or a word the name does not hold; it then describes the control,
 * which keeps its own name. A label is never both, or it is read twice.
 *
 * ```tsx
 * <Tooltip label="Search">
 *   <IconButton aria-label="Search"><SearchIcon /></IconButton>
 * </Tooltip>
 * <Tooltip label="Ctrl+K" purpose="hint">
 *   <IconButton aria-label="Search"><SearchIcon /></IconButton>
 * </Tooltip>
 * ```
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
  purpose = 'name',
  ref,
  side = 'bottom',
  sideOffset = DEFAULT_SIDE_OFFSET,
  style,
  ...props
}: RefAttributes<HTMLDivElement> & TooltipProps) {
  return (
    <TooltipTrigger delay={delay} {...props}>
      {purpose === 'name' ? <NamedBy>{children}</NamedBy> : children}
      {/* A surface of its own, as every overlay is: what a Toolbar sets
          around its trigger stops here. */}
      <OverlayScope>
        <TooltipSurface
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
                state.isExiting && styles.exiting,
              ),
            { className, style },
          )}
        >
          {label}
        </TooltipSurface>
      </OverlayScope>
    </TooltipTrigger>
  )
}

// The surface, rendered inside the trigger so it can read the trigger's
// state. A tooltip holds no focus, so only the cancelled exit needs settling:
// one cancelled partway would otherwise leave the tooltip on the page at
// opacity 0 — see src/hooks/useSettledExit.ts.
function TooltipSurface({ ref, ...props }: TooltipSurfaceProps) {
  const isOpen = useContext(TooltipTriggerStateContext)?.isOpen ?? false
  const settled = useSettledExit(isOpen, {
    inertWhileLeaving: false,
    remountOnOpen: false,
  })
  const merged = useMemo(
    () => mergeRefs<HTMLDivElement>(settled.ref, ref ?? undefined),
    [settled.ref, ref],
  )

  return <RACTooltip key={settled.key} ref={merged} {...props} />
}

function undescribed(
  trigger: Parameters<typeof FocusableContext.Provider>[0]['value'],
) {
  return { ...trigger, 'aria-describedby': undefined }
}

export type { TooltipAlign, TooltipProps, TooltipPurpose, TooltipSide }

export default Tooltip
