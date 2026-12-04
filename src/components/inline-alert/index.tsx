'use client'

import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import type { RenderComponentProps } from '../../render/useRender'

import {
  CheckCircleGlyph,
  ErrorGlyph,
  InfoGlyph,
  WarningGlyph,
} from '../../glyphs'
import { mergeRefs } from '../../render/ref'
import { useRender } from '../../render/useRender'
import { mergeStyles } from '../../styles/merge'
import {
  colors,
  radii,
  sizing,
  typography,
} from '../../tokens/design.tokens.stylex'
import Button from '../button'

// Kanso's inline alert (`k-alert`): a short message in the flow of a page,
// beside what it is about, that says something is late, done, worth knowing
// or broken, and stays until that changes. Material Design has no inline
// alert; this follows Kanso's page, which takes Spectrum's in-line alert
// pattern: an icon, a bold lead, then plain text, so a reader who stops at
// the lead still knows what happened.
//
// The container is a soft tonal fill with `radius-md` corners, padded 12px
// with 16 at the end, its parts 10px apart, the text 14px on 20. The icon is
// `size-icon-md`, 20px. The lead is bold. Each tone is its soft fill under
// its `on-…-soft` text:
//
// - `caution`, for something late or needing attention, on `caution-soft`
//   with the warning icon in `caution`;
// - `positive`, for something done, on `positive-soft` with the check icon
//   in the text colour;
// - `info`, the default, for something worth knowing, on `accent-soft` with
//   the info icon in the text colour;
// - `critical`, for something that failed, on `critical-soft` with the error
//   icon in `critical`.
//
// The icon may be the bright colour because it is a graphic, held to 3:1
// rather than to text's 4.5:1; the words stay in the dark `on-…-soft`
// colour, which `caution` as text on its own fill would fall under. The
// icon's shape and the lead's words say the tone too, so it never rests on
// colour alone, and the icon is hidden from assistive technology.
//
// The one action is the library's Button, Kanso's ink button at the 32px
// size, with its own morph, ripple, state layers and focus ring, at the end
// of the line. If the action goes while it holds focus — the alert turning
// positive once it is fixed, say — focus moves to the alert itself rather
// than falling to the page.
//
// An alert there when the page loads takes no role. One added afterwards is
// `live`: it takes `role="status"`, and a critical one `role="alert"`.
//
// Under forced colours the fill is dropped, so the container keeps a 1px
// `CanvasText` border in its place, a border rather than an outline so the
// rule that keeps a focus ring off the alert cannot take it away.

const FORCED_COLORS = '@media (forced-colors: active)'

const styles = stylex.create({
  action: {
    alignSelf: 'center',
    flexShrink: 0,
    marginInlineStart: 'auto',
  },
  body: {
    flexBasis: 0,
    flexGrow: 1,
    minInlineSize: 0,
  },
  caution: {
    backgroundColor: colors.cautionSoft,
    color: colors.onCautionSoft,
  },
  cautionIcon: {
    color: { default: colors.caution, [FORCED_COLORS]: 'CanvasText' },
  },
  critical: {
    backgroundColor: colors.criticalSoft,
    color: colors.onCriticalSoft,
  },
  criticalIcon: {
    color: { default: colors.critical, [FORCED_COLORS]: 'CanvasText' },
  },
  icon: {
    blockSize: sizing.kansoIconMd,
    boxSizing: 'border-box',
    flexShrink: 0,
    inlineSize: sizing.kansoIconMd,
  },
  info: {
    backgroundColor: colors.accentSoft,
    color: colors.onAccentSoft,
  },
  positive: {
    backgroundColor: colors.positiveSoft,
    color: colors.onPositiveSoft,
  },
  root: {
    alignItems: 'flex-start',
    borderColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderRadius: radii.kansoMd,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: null, [FORCED_COLORS]: '1px' },
    boxSizing: 'border-box',
    display: 'flex',
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.tBodySmallWeight,
    gap: '10px',
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
    minInlineSize: 0,
    // No ring while it holds focus: it takes focus only when its action has
    // just gone, and a ring would mark a box nothing acts on.
    outlineStyle: { ':focus': 'none', default: null },
    paddingBlock: '12px',
    paddingInlineEnd: '16px',
    paddingInlineStart: '12px',
  },
  title: {
    fontWeight: typography.weightBold,
  },
})

type InlineAlertProps = Omit<
  RenderComponentProps<'div'>,
  'children' | 'role' | 'title'
> & {
  /**
   * The words of the one action that fixes what the alert says, drawn as
   * the ink button at the end of the line. Give it with `onAction`.
   */
  actionLabel?: ReactNode
  /** The detail, after the lead: what happened and how to fix it. */
  children?: ReactNode
  /**
   * Whether the alert was added after the page loaded, so assistive
   * technology hears it: it takes `role="status"`, or `role="alert"` when
   * `tone` is `critical`. Leave it off for an alert that is there on load.
   */
  live?: boolean | undefined
  /** Called when the action is pressed. */
  onAction?: (() => void) | undefined
  /**
   * The lead, in bold: the situation in a word or a short sentence, such as
   * "Late" or "Couldn't save the file."
   */
  title?: ReactNode
  /**
   * What the alert says: `caution`, `positive`, `info`, the default, or
   * `critical`, for something that failed. The icon comes with the tone.
   */
  tone?: InlineAlertTone | undefined
}

type InlineAlertTone = 'caution' | 'critical' | 'info' | 'positive'

const TONES = {
  caution: styles.caution,
  critical: styles.critical,
  info: styles.info,
  positive: styles.positive,
} as const

// Each tone's icon, and the colour it takes where that is not the words'.
const ICONS = {
  caution: [WarningGlyph, styles.cautionIcon],
  critical: [ErrorGlyph, styles.criticalIcon],
  info: [InfoGlyph, null],
  positive: [CheckCircleGlyph, null],
} as const

/**
 * A short message beside what it is about, saying something is late, done,
 * worth knowing or broken: an icon naming the tone, a bold lead, the detail,
 * and at most one action that fixes it.
 *
 * ```tsx
 * <InlineAlert
 *   actionLabel="Try again"
 *   onAction={retry}
 *   title="Couldn't save the file."
 *   tone="critical"
 * >
 *   Check the connection and try again.
 * </InlineAlert>
 * ```
 */
function InlineAlert({
  actionLabel,
  children,
  live = false,
  onAction,
  render,
  title,
  tone = 'info',
  ...props
}: InlineAlertProps) {
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  const action = useRef<HTMLSpanElement>(null)
  // Whether the action holds focus, kept across renders so the render that
  // drops it can tell. A button taken off the page while focused moves
  // focus to nothing in particular, so only a blur with somewhere to go
  // clears it.
  const actionFocused = useRef(false)
  const hasAction = actionLabel !== undefined && actionLabel !== null
  const [Icon, iconTone] = ICONS[tone]
  // The call site's ref lands on the same element. Read off `props` rather
  // than destructured, as `useRender` reads it, so the compiler sees a prop
  // holding still rather than a ref read during render.
  const merged = useMemo(
    () => mergeRefs(setElement, props.ref ?? undefined),
    [props.ref],
  )

  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      actionFocused.current =
        event.target instanceof Node &&
        action.current?.contains(event.target) === true
    }
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget !== null) {
        actionFocused.current = false
      }
    }
    element?.addEventListener('focusin', onFocusIn)
    element?.addEventListener('focusout', onFocusOut)
    return () => {
      element?.removeEventListener('focusin', onFocusIn)
      element?.removeEventListener('focusout', onFocusOut)
    }
  }, [element])

  // Focus moves to the alert only when it has fallen to the page with the
  // action, never away from somewhere a reader has since put it.
  useLayoutEffect(() => {
    if (hasAction || !actionFocused.current) {
      return
    }
    actionFocused.current = false
    const active = document.activeElement
    if (active === null || active === document.body) {
      element?.focus()
    }
  }, [element, hasAction])

  return useRender({
    defaultTagName: 'div',
    props: {
      ...props,
      ...mergeStyles(stylex.props(styles.root, TONES[tone]), props),
      children: (
        <>
          <Icon {...stylex.props(styles.icon, iconTone)} />
          <div {...stylex.props(styles.body)}>
            {title === undefined || title === null ? null : (
              <strong {...stylex.props(styles.title)}>{title}</strong>
            )}
            {title !== undefined &&
            title !== null &&
            children !== undefined &&
            children !== null
              ? ' '
              : null}
            {children}
          </div>
          {hasAction ? (
            <span ref={action} {...stylex.props(styles.action)}>
              <Button onPress={onAction} size="xs" variant="filled">
                {actionLabel}
              </Button>
            </span>
          ) : null}
        </>
      ),
      ref: merged,
      role: live ? (tone === 'critical' ? 'alert' : 'status') : undefined,
      // Focusable from script alone, so the alert can take focus from an
      // action that has gone; out of the tab order all the same.
      tabIndex: props.tabIndex ?? -1,
    },
    render,
  })
}

export type { InlineAlertProps, InlineAlertTone }

export default InlineAlert
