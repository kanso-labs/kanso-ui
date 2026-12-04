'use client'

import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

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
// The icon comes with the tone, and `icon` swaps it for a closer one in the
// same tone, drawn in the same 20px box and colour, `1em` square in
// `currentColor` as every icon slot here takes it.
//
// The one action is the library's Button, Kanso's ink button at the 32px
// size, with its own morph, ripple, state layers and focus ring, at the end
// of the line. It takes the `action` object Snackbar and EmptyState take, a
// link where it has an `href`. If the action goes while it holds focus — the
// alert turning positive once it is fixed, say — focus moves to the alert
// itself rather than falling to the page. Whether it held focus is read as
// the button leaves, in its wrapper's ref cleanup, which React runs before
// it takes the element out: a flag kept from focus events would still be set
// after a reader clicked away or left the window, and would pull focus back.
// The alert takes `tabIndex={-1}` only for that handoff, and gives it up
// with focus, so a click on its words otherwise moves focus nowhere. An
// alert that goes away whole cannot do this for itself, which is why the
// component's documentation asks the call site to.
//
// An alert there when the page loads takes no role. One added afterwards is
// `live`: it takes `role="status"`, and a critical one `role="alert"`. A
// live region is announced when what is in it changes, and one inserted
// already filled is not announced reliably, `status` least of all. So a live
// alert mounts its region with the role and its words and action under
// `aria-hidden`, and lifts that a frame later, which is a change the region
// already knows about — React Aria's `useToast` does the same. The words stay
// in the document and on screen throughout, so the box keeps its size and a
// query for them finds them at once; only the accessibility tree waits. The
// words and the action are hidden and revealed together, so the action is
// never read ahead of the words that explain it. It does the same whenever
// its role changes, as a critical alert turning positive does: the new role
// is in place before the words that go with it. The region is
// `aria-atomic`, so a later change to the lead or the detail alone reads the
// whole alert.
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
  // The box a call site's own icon is drawn in, `1em` square in
  // `currentColor`.
  iconSlot: {
    alignItems: 'center',
    display: 'flex',
    fontSize: sizing.kansoIconMd,
    justifyContent: 'center',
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

type InlineAlertAction = {
  /** Where the button leads, through the app's router. */
  href?: string
  /** What the button says. */
  label: string
  /** Run when the button is pressed. */
  onPress?: () => void
}

type InlineAlertProps = Omit<
  RenderComponentProps<'div'>,
  'children' | 'role' | 'title'
> & {
  /**
   * The one action that fixes what the alert says, drawn as the ink button
   * at the end of the line, as Snackbar and EmptyState take theirs.
   */
  action?: InlineAlertAction | undefined
  /** The detail, after the lead: what happened and how to fix it. */
  children?: ReactNode
  /**
   * An icon in place of the tone's, for a closer one in the same tone. It is
   * drawn `1em` square in `currentColor`, in the tone's 20px box and colour,
   * and hidden from assistive technology as the tone's is.
   */
  icon?: ReactNode
  /**
   * Whether the alert was added after the page loaded, so assistive
   * technology hears it: it takes `role="status"`, or `role="alert"` when
   * `tone` is `critical`. Leave it off for an alert that is there on load.
   */
  live?: boolean | undefined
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
 * and at most one action that fixes it. The component writes the space
 * between the lead and the detail.
 *
 * ```tsx
 * <InlineAlert
 *   action={{ label: 'Try again', onPress: retry }}
 *   title="Couldn't save the file."
 *   tone="critical"
 * >
 *   Check the connection and try again.
 * </InlineAlert>
 * ```
 *
 * An alert ends by going away or by turning positive. Turning positive is
 * the form that keeps a keyboard reader's place: when the action goes while
 * it holds focus, the alert takes focus itself. An alert that is removed
 * whole cannot, so a call site removing one whose action had focus moves
 * focus somewhere sensible itself, such as the control the alert was about.
 */
function InlineAlert({
  action,
  children,
  icon,
  live = false,
  render,
  title,
  tone = 'info',
  ...props
}: InlineAlertProps) {
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  // Whether the action held focus as it left, read in its wrapper's ref
  // cleanup — see the comment at the top.
  const actionHadFocus = useRef(false)
  const hasAction = action !== undefined
  const [Icon, iconTone] = ICONS[tone]
  const role = live ? (tone === 'critical' ? 'alert' : 'status') : undefined
  // The role the words were last revealed under; a live alert's words stay
  // hidden from assistive technology for a frame under a new role — see the
  // comment at the top.
  const [revealedFor, setRevealedFor] = useState<typeof role>(undefined)
  const hidden = role !== undefined && revealedFor !== role ? 'true' : undefined
  const ownTabIndex = props.tabIndex
  // The call site's ref lands on the same element. Read off `props` rather
  // than destructured, as `useRender` reads it, so the compiler sees a prop
  // holding still rather than a ref read during render.
  const merged = useMemo(
    () => mergeRefs(setElement, props.ref ?? undefined),
    [props.ref],
  )
  const actionRef = useCallback((wrapper: HTMLSpanElement | null) => {
    if (wrapper === null) {
      return undefined
    }
    return () => {
      actionHadFocus.current = wrapper.contains(document.activeElement)
    }
  }, [])

  useEffect(() => {
    if (role === undefined) {
      return undefined
    }
    const frame = requestAnimationFrame(() => {
      setRevealedFor(role)
    })
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [role])

  // Focus moves to the alert only when it has fallen to the page with the
  // action, never away from somewhere a reader has since put it.
  useLayoutEffect(() => {
    if (hasAction || !actionHadFocus.current || element === null) {
      return
    }
    actionHadFocus.current = false
    const active = document.activeElement
    if (active !== null && active !== document.body) {
      return
    }
    if (ownTabIndex === undefined) {
      element.setAttribute('tabindex', '-1')
      element.addEventListener(
        'blur',
        () => {
          element.removeAttribute('tabindex')
        },
        { once: true },
      )
    }
    element.focus({ preventScroll: true })
  }, [element, hasAction, ownTabIndex])

  return useRender({
    defaultTagName: 'div',
    props: {
      ...props,
      ...mergeStyles(stylex.props(styles.root, TONES[tone]), props),
      'aria-atomic': role === undefined ? undefined : 'true',
      children: (
        <>
          {icon === undefined || icon === null ? (
            <Icon {...stylex.props(styles.icon, iconTone)} />
          ) : (
            <span
              aria-hidden="true"
              {...stylex.props(styles.icon, styles.iconSlot, iconTone)}
            >
              {icon}
            </span>
          )}
          <div aria-hidden={hidden} {...stylex.props(styles.body)}>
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
            <span
              aria-hidden={hidden}
              ref={actionRef}
              {...stylex.props(styles.action)}
            >
              {action.href === undefined ? (
                <Button onPress={action.onPress} size="xs" variant="filled">
                  {action.label}
                </Button>
              ) : (
                <Button
                  href={action.href}
                  onPress={action.onPress}
                  size="xs"
                  variant="filled"
                >
                  {action.label}
                </Button>
              )}
            </span>
          ) : null}
        </>
      ),
      ref: merged,
      role,
    },
    render,
  })
}

export type { InlineAlertAction, InlineAlertProps, InlineAlertTone }

export default InlineAlert
