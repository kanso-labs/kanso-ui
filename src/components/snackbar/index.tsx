'use client'

import type { ReactNode, RefAttributes, RefObject } from 'react'
import type {
  ToastRegionProps as RACToastRegionProps,
  ToastRegionRenderProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  UNSTABLE_Toast as RACToast,
  UNSTABLE_ToastContent as RACToastContent,
  UNSTABLE_ToastQueue as RACToastQueue,
  UNSTABLE_ToastRegion as RACToastRegion,
  Text,
  VisuallyHidden,
} from 'react-aria-components'

import type { ButtonStyles } from '../../button/context'

import { ButtonStylesContext } from '../../button/context'
import { warnOnce } from '../../deprecation'
import { CloseGlyph, ErrorGlyph } from '../../glyphs'
import { useBottomEdgeClearance } from '../../hooks/useBottomEdge'
import { layers } from '../../styles/layers.stylex'
import { mergeStatefulStyles } from '../../styles/merge'
import {
  colors,
  motion,
  radii,
  shadows,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'
import Button from '../button'
import IconButton from '../icon-button'

// Kanso's snackbar: a brief message near the bottom of the window that
// confirms what the person just did and, at most, offers one way to undo it.
// The strip is `ink`, with Kanso's 12px corner and `shadow-2`, at least 48px
// tall and at most 560px wide, its message in `on-ink` at 14/20. Kanso pads
// it 6px top, bottom and at the end and 16px at the start, with 12px between
// its parts. Below 600px it runs the width of the window, less its 8px of
// margin.
//
// Its action is the library's Button and its close button the library's
// IconButton, drawn in the strip's colours through `ButtonStylesContext`, as
// SpotlightCard draws its actions: the action is a `text` button in
// `accent-on-ink` and Close an icon button in `on-ink`, both 36px tall with a
// 48px press area, the full height of the strip. Kanso lays them 12px apart,
// which leaves room for Close's 36px to reach 48 wide as well: 6px into the
// gap and 6px into the strip's end padding. Their focus ring is
// `accent-on-ink`, since the usual `focus-ring` falls to about 2:1 on ink.
// Their state layers are the library's, over the colour each is drawn in.
//
// One at a time. A message added while another is up closes that one — its
// `onClose` runs — and takes its place. Nothing waits behind it: React Aria's
// queue, left to itself, kept every message and showed the one it had
// replaced again once the newer closed, so an Undo could come back long after
// the thing it undid. A snackbar that stays until it is closed therefore never
// holds up the next one.
//
// React Aria's toast is the behaviour: the region is a landmark that holds
// the strip, and pauses every timer while it is hovered or focused, so a
// message never expires while it is being read or acted on. Escape closes the
// strip while focus is inside it.
//
// **The words are announced by a polite region of our own**, as Kanso asks:
// a visually hidden `role="status"`, rendered where `Snackbar` is mounted and
// so on the page before any message arrives. A message's words are written
// into it a frame after its strip appears, so the region is seen to change,
// and stay there until the next message replaces them or the strip has gone,
// fade included. React Aria announces a toast itself, as an assertive
// `role="alert"` inside a region it mounts along with the message, which
// interrupts whatever a screen reader is reading for a routine confirmation
// and can be missed altogether as it is inserted; its content is turned to
// `role="none"`, so the words are read once, politely.
//
// The region carries `data-live-announcer`, the attribute React Aria's own
// announcer carries. A modal `Dialog` or `Sheet` hides everything outside it
// with `aria-hidden` or `inert`, and leaves visible only what carries that
// attribute or `data-react-aria-top-layer`, which the toast region has; a
// live region without either is hidden with the page, and a message added
// from inside the dialog would never be heard.
//
// It holds the strip's words as text, read off the strip's title once it is
// on the page, and never a second copy of the message's node: a message
// holding a link or an id would otherwise put a hidden tab stop and a
// duplicate id on the page, and a virtual cursor would read the words twice.
//
// **The strip keeps React Aria's `alertdialog` role.** The region finds its
// strips by that role to move focus when a focused one leaves — to the next
// strip, or back to where focus was before the region — so another role
// would drop focus to the page. It announces nothing as it appears, since it
// is not focused and holds no live region now; a reader reaches it with F6,
// which lands on the region's landmark, and then Tab.
//
// **The queue is ours, not React Aria's.** React Aria's toast is still
// `UNSTABLE_`, and `SnackbarQueue` is what keeps that name out of a
// consumer's code — an upstream rename is this file rather than every call
// site. It wraps their queue, defaults it to one visible message, and takes
// the message and its options as one call.
//
// **A failure leads with a glyph**, an exclamation mark in a filled circle in
// `on-ink`, so a failure differs from a confirmation by its shape rather than
// by a colour, which the ink strip has no room to vary. It sits beside the
// message's first line, and is decorative, since the message's words say
// what failed.
//
// **There is no `container` prop.** Every other overlay here takes one,
// because React Aria's `Modal` and `Popover` accept a portal container, and
// `src/components/portal-container.test.tsx` is what keeps that true.
// Its toast region does not: it reads a portal provider that
// `react-aria-components` does not export, so the region always lands at the
// end of `<body>`. An app that scopes its StyleX theme to a subtree has to
// put the theme on `:root` for the snackbar to be drawn in it.

// How long a message is shown, from Kanso's page: at least six seconds, and
// at least ten with an action.
//
// A message alone leaves after six seconds. A call site's own `timeout` is
// held to that, and a development build says so once, since a message gone
// sooner cannot be read and the web gives a reader no setting to slow it down
// with.
//
// A message with an action stays until the action is taken or something
// closes it. No timer can know how long a reader needs to act: a screen
// reader user hears the message first and has to reach the region before the
// action is any use, and the pause while the region is hovered or focused
// only starts once they have. Kanso asks for that while a screen reader is
// running, and the web cannot tell when one is. A `timeout` given with an
// action is held to ten seconds.
//
// `0`, or anything below it, is no timer at all: the message stays until
// something closes it.
const MESSAGE_MS = 6000
const ACTION_MINIMUM_MS = 10_000
const UNTIL_CLOSED = 0

// Below 600px the strip runs the width of the window; above it, it takes its
// content's width up to Kanso's 560.
const WIDE = '@media (min-width: 600px)'

const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

// Kanso's entry: the strip rises into place as it fades in, over
// `duration-medium2` on the emphasized-decelerate curve. Under reduced motion
// the rise is 0 and it only fades in. It leaves by a quicker fade, on the
// curve for something going away, under reduced motion too: a fade moves
// nothing.
const rise = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(var(--snackbar-rise))' },
  to: { opacity: 1, transform: 'translateY(0)' },
})

const fadeOut = stylex.keyframes({
  from: { opacity: 1 },
  to: { opacity: 0 },
})

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// The least press area the controls keep, the full height of the strip, as
// Kanso's page asks on phones.
const TARGET_SIZE = '48px'

// What the strip lays over its Button and IconButton — see the header.
const controlStyles = stylex.create({
  action: {
    color: colors.accentOnInk,
  },
  close: {
    color: colors.onInk,
    inlineSize: '36px',
  },
  // Kanso's 36px control, with its 48px press area reaching past its top and
  // bottom to the strip's edges.
  control: {
    '::before': {
      content: '""',
      inset: `min(0px, calc((100% - ${TARGET_SIZE}) / 2))`,
      position: 'absolute',
    },
    blockSize: '36px',
    minBlockSize: '36px',
    position: 'relative',
  },
  ring: {
    outlineColor: {
      default: colors.accentOnInk,
      [FORCED_COLORS]: 'Highlight',
    },
  },
})

const ACTION_STYLES: ButtonStyles = () => [
  controlStyles.control,
  controlStyles.action,
  controlStyles.ring,
]

const CLOSE_STYLES: ButtonStyles = () => [
  controlStyles.control,
  controlStyles.close,
  controlStyles.ring,
]

const styles = stylex.create({
  closeGlyph: {
    blockSize: '20px',
    inlineSize: '20px',
  },
  // The action and the close button, kept together after the message. They
  // share its row while that leaves the message half the strip, and drop
  // onto a line of their own beneath it, at the trailing edge, once they
  // take more. Held on one row whatever their length, a long action
  // squeezed the message into a column a word or two wide.
  //
  // The trailing edge is the auto margin: on the message's row the message
  // grows into all the room first and leaves it nothing, and on a row of
  // their own it is all the room there is.
  //
  // Kanso's 12px between them, which is what lets Close's press area reach
  // 6px each side of its 36px without running into the action's.
  controls: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    gap: spacing.kansoMd,
    marginInlineStart: 'auto',
  },
  // The failure glyph, 20px in `on-ink`, beside the message's first line: 8px
  // under the strip's 6px puts it 14px down, centred on a 48px strip. Under
  // forced colours the system colour replaces it, as it does every colour on
  // the strip.
  glyph: {
    alignSelf: 'flex-start',
    blockSize: '20px',
    boxSizing: 'border-box',
    color: colors.onInk,
    flexShrink: 0,
    inlineSize: '20px',
    marginBlockStart: spacing.kansoSm,
  },
  // The message: 14/20 in `on-ink`, 8px above and below, which with the
  // strip's 6px makes a single line 48 tall.
  //
  // Drawn on React Aria's content element rather than on the text inside it,
  // since that element is the flex child: growing the text would leave the
  // action and the close button beside the words instead of at the end.
  //
  // Its basis is half the strip, which is what decides when the controls
  // drop beneath it — see `controls`. A word longer than the line holds, a
  // file name or a German compound, breaks inside itself rather than running
  // under the controls and past the strip's edge; a word of the reader's
  // language breaks at a syllable where the browser can hyphenate it.
  message: {
    boxSizing: 'border-box',
    color: colors.onInk,
    flexBasis: '50%',
    flexGrow: 1,
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.tBodySmallWeight,
    hyphens: 'auto',
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
    minInlineSize: 0,
    overflowWrap: 'anywhere',
    paddingBlock: spacing.kansoSm,
  },
  // The region: a landmark pinned to the bottom of the screen with 8px of
  // margin, and transparent to the pointer so the strip it occupies stays
  // clickable when nothing is in it.
  //
  // The margin is counted from the device's safe area on the three edges the
  // region is pinned to, so a snackbar clears the home indicator. The region
  // is portalled to the body, so a consumer's own safe-area padding never
  // reaches it, and `env()` reads 0 without `viewport-fit=cover`, which
  // leaves every other page as it was. Left and right rather than logical,
  // since the insets are physical.
  region: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoSm,
    insetBlockEnd: 0,
    insetInline: 0,
    outlineStyle: 'none',
    paddingBlockEnd: `calc(${spacing.kansoSm} + env(safe-area-inset-bottom, 0px))`,
    paddingBlockStart: spacing.kansoSm,
    paddingLeft: `calc(${spacing.kansoSm} + env(safe-area-inset-left, 0px))`,
    paddingRight: `calc(${spacing.kansoSm} + env(safe-area-inset-right, 0px))`,
    pointerEvents: 'none',
    position: 'fixed',
    // Above a modal's scrim — see src/styles/layers.stylex.ts.
    zIndex: layers.toast,
  },
  // The region risen clear of the actions an open overlay holds the bottom
  // edge with: a full-screen dialog's action bar, or a sheet's actions. Its
  // 8px of margin is then counted from the top of those actions, and the
  // safe area is left out of it, since the strip they hold already reaches
  // the bottom of the window. See src/hooks/useBottomEdge.ts.
  risen: (clearance: string) => ({
    insetBlockEnd: clearance,
    paddingBlockEnd: spacing.kansoSm,
  }),
  // The strip — see the header.
  //
  // Its own focus ring, for when React Aria moves focus to the strip, is
  // `accent-on-ink` drawn inside the fill, 2px in from the edge: outside, it
  // would sit on the page, where the colour made to read on ink need not.
  // Still an `outline`, which forced colours keeps.
  toast: {
    '--snackbar-rise': {
      default: spacing.kansoLg,
      [REDUCED_MOTION]: '0px',
    },
    alignItems: 'center',
    animationDuration: motion.durationMedium2,
    animationName: rise,
    animationTimingFunction: motion.easingEmphasizedDecelerate,
    backgroundColor: colors.ink,
    // What the strip's edge becomes under forced colours, where the
    // `boxShadow` below is gone and the fill is painted in `Canvas`: a
    // `CanvasText` border, as `popup` in src/styles/overlay.ts draws for
    // every anchored surface. Inside the size, since the strip is
    // `border-box`.
    borderColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderRadius: radii.kansoMd,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: null, [FORCED_COLORS]: '1px' },
    boxShadow: shadows.kanso2,
    boxSizing: 'border-box',
    columnGap: spacing.kansoMd,
    display: 'flex',
    // See `controls`.
    flexWrap: 'wrap',
    // The window's width less the region's margins, and Kanso's 560 at most
    // in a wide one. A width taken from the content instead let the message's
    // half-width basis push a short action under a short message.
    inlineSize: '100%',
    maxInlineSize: { default: 'none', [WIDE]: '560px' },
    minBlockSize: '48px',
    outlineColor: { default: colors.accentOnInk, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '-4px',
    outlineStyle: { ':focus-visible': 'solid', default: 'none' },
    outlineWidth: '2px',
    paddingBlock: '6px',
    paddingInlineEnd: '6px',
    paddingInlineStart: spacing.kansoLg,
    pointerEvents: 'auto',
  },
  // A strip on its way out — see `FadingToastQueue`. It lets a press through
  // to whatever is beneath it meanwhile, since nothing on it answers one any
  // more.
  toastFading: {
    animationDuration: motion.durationShort2,
    animationFillMode: 'forwards',
    animationName: fadeOut,
    animationTimingFunction: motion.easingEmphasizedAccelerate,
    pointerEvents: 'none',
  },
})

type SnackbarAction = {
  /** What the action says. The page gives it a single word where it can. */
  label: string
  /** Run when the action is pressed, just before the snackbar closes. */
  onPress: () => void
}

/** What a snackbar carries: its message, and what may sit beside it. */
type SnackbarMessage = {
  action: SnackbarAction | undefined
  message: ReactNode
  showCloseButton: boolean
  tone?: SnackbarTone | undefined
}

type SnackbarOptions = {
  /**
   * A single action shown after the message. Pressing it runs `onPress` and
   * closes the snackbar, which is what the page draws.
   */
  action?: SnackbarAction
  /**
   * Run when the snackbar closes, however it was closed: by its timer, its
   * action or close button, `close`, `clear`, or a newer message added in its
   * place. It runs as the snackbar starts to fade out, not once it has gone.
   */
  onClose?: () => void
  /**
   * Whether a close button is shown at the end. The page draws one for a
   * message a reader may want out of the way before it expires.
   *
   * Named for what it draws rather than `isDismissable`, which on `Sheet`,
   * `Dialog` and React Aria's modals is whether a press outside them closes
   * them — a snackbar has no outside to press.
   * @default false
   */
  showCloseButton?: boolean
  /**
   * How long the snackbar is shown, in milliseconds. Defaults to six seconds
   * for a message alone. A message with an action defaults to `0` and stays
   * until the action is taken or something closes it, since a reader may need
   * longer to reach the action than any timer allows. The timer is paused
   * while the region is hovered or focused, so a message never expires while
   * it is being read.
   *
   * Kanso's least is six seconds for a message alone and ten for one with an
   * action. A shorter timer is lengthened to that, and a development build
   * says so once.
   *
   * `0` is no timer: the snackbar stays until something closes it. Give one
   * of those an action or `showCloseButton`, or there is no way to be rid of
   * it but Escape.
   */
  timeout?: number
  /**
   * `failure` leads the message with a warning glyph, so a failure does not
   * look like a confirmation. Left out, the message is
   * drawn as a confirmation. The glyph is not announced, so the message's
   * words should say that something failed.
   */
  tone?: SnackbarTone
}

type SnackbarProps = {
  /**
   * What a screen reader calls the region holding the snackbar. Left out,
   * React Aria names the region itself: a count of the messages it holds, in
   * the reader's own locale — "1 notification." in English, and one of some
   * thirty languages otherwise. Pass a name only to replace that, and pass a
   * translated one, since whatever is passed is read as written.
   */
  'aria-label'?: string
  /** A function may compute the class from the region's render state. */
  className?: RACToastRegionProps<SnackbarMessage>['className']
  /**
   * What a screen reader calls the button that dismisses a snackbar. It sits
   * here rather than on a message's own options because it does not vary by
   * message, so putting it there would make every `add` call repeat it. Left
   * out, React Aria names it in the reader's locale — "Close" in English.
   */
  closeLabel?: string
  /** The queue the region shows messages from. */
  queue: SnackbarQueue
  /** A function may compute the style from the region's render state. */
  style?: RACToastRegionProps<SnackbarMessage>['style']
} & Omit<
  RACToastRegionProps<SnackbarMessage>,
  'aria-label' | 'children' | 'className' | 'queue' | 'style'
>

// One entry of the queue, as React Aria hands it to the region's render
// function. Taken from its render state rather than imported from
// `react-stately`, which this package does not depend on.
type SnackbarToastItem =
  ToastRegionRenderProps<SnackbarMessage>['visibleToasts'][number]

/** What a message reports: `failure`, where something did not happen. */
type SnackbarTone = 'failure'

/** Each strip's title on the page, by its toast's key. */
type Titles = RefObject<Map<string, HTMLElement>>

/**
 * React Aria's queue, made to keep a closing snackbar on screen while it
 * fades. React Aria drops a toast from its list the moment it closes, and the
 * region unmounts with its last toast, so a closing strip has no state of its
 * own to be drawn in. Every close reaches `close` here — React Aria's timer and
 * its close button call it on the queue they were handed, as `SnackbarQueue`
 * does — so this one override covers all of them: the strip is marked as
 * fading, and React Aria closes it once the fade has run.
 *
 * **The fade's own end is what closes it, not a timer.** The strip reports
 * through `finish` when the animations running on it have finished — see
 * `useExitAnimation` — which is how React Aria waits out a closing popover's
 * exit. A timer set for the fade's duration started as `close` ran, before
 * the strip had even been restyled to fade, so it came due with the fade
 * partway through and the rest of it popped out; it could also only be as
 * long as the token's default, where the animation reads the theme's value.
 * A strip that is not on the page has no fade to wait for, and closes at once.
 */
class FadingToastQueue extends RACToastQueue<SnackbarMessage> {
  // The strips fading out.
  readonly #fading = new Set<string>()

  readonly #listeners = new Set<() => void>()

  // Run as a strip starts to close — see `SnackbarQueue`.
  readonly #onClosing: (key: string) => void

  // The strips on the page, which are the ones with a fade to run.
  readonly #shown = new Set<string>()

  constructor(onClosing: (key: string) => void) {
    // One at a time, which is what the page shows. React Aria shows the
    // newest, so a message added while another is up or fading takes its
    // place at once, and the older one runs out its fade unseen.
    super({ maxVisibleToasts: 1 })
    this.#onClosing = onClosing
  }

  /**
   * Starts a toast fading. Its strip calls `finish` once the fade has run; a
   * toast with no strip on the page is closed at once.
   */
  override close(key: string) {
    if (this.#fading.has(key)) {
      return
    }
    this.#onClosing(key)
    this.#fading.add(key)
    for (const listener of this.#listeners) {
      listener()
    }
    if (!this.#shown.has(key)) {
      this.finish(key)
    }
  }

  /** Closes a fading toast, its fade over. Does nothing for any other. */
  finish(key: string) {
    if (this.#fading.delete(key)) {
      super.close(key)
    }
  }

  /** Whether a toast is fading out. */
  isFading(key: string) {
    return this.#fading.has(key)
  }

  /**
   * Records a toast's strip as on the page, and returns what records it gone.
   * A strip leaving the page mid-fade — a newer message took its place, or
   * the region unmounted — has nothing left to draw, so its toast closes.
   */
  show(key: string) {
    this.#shown.add(key)
    return () => {
      this.#shown.delete(key)
      this.finish(key)
    }
  }

  /** Calls `listener` whenever a toast starts to fade. */
  subscribeToFading(listener: () => void) {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }
}

/**
 * The queue a snackbar is shown from. Make one where the app can reach it —
 * a module of its own is the usual place — mount `Snackbar` once with it,
 * and call `add` from anywhere.
 *
 * ```ts
 * const messages = new Snackbar.Queue()
 * messages.add('Label', { action: { label: 'Undo', onPress: undo } })
 * ```
 *
 * It wraps React Aria's toast queue rather than exposing it, which is what
 * keeps that API's `UNSTABLE_` name out of a consumer's code.
 */
class SnackbarQueue {
  /**
   * React Aria's queue, which `Snackbar` subscribes to. Not part of the
   * package's API — read it and an upstream release may break the call site.
   */
  readonly rac: RACToastQueue<SnackbarMessage>

  // The snackbars not yet closed, each with its `onClose`, which `add` and
  // `clear` close. Kept here because React Aria keeps its own list private,
  // and its own `clear` empties that list without running a single `onClose`.
  readonly #open = new Map<string, (() => void) | undefined>()

  // `rac` as the class it is, which `rac` itself is not declared as so that
  // the subclass stays out of the package's API.
  readonly #toasts: FadingToastQueue

  constructor() {
    this.#toasts = new FadingToastQueue((key) => {
      this.#closing(key)
    })
    this.rac = this.#toasts
  }

  /**
   * Shows a message in place of the one on screen, and returns the key that
   * closes it. The message it replaces is closed, so its `onClose` runs, and
   * it does not come back.
   */
  add(message: ReactNode, options: SnackbarOptions = {}) {
    const { action, onClose, showCloseButton = false, timeout, tone } = options
    this.clear()
    const key = this.#toasts.add(
      { action, message, showCloseButton, tone },
      {
        timeout: readableTimeout(
          timeout ?? (action === undefined ? MESSAGE_MS : UNTIL_CLOSED),
          action !== undefined,
        ),
      },
    )
    this.#open.set(key, onClose)
    return key
  }

  /** Closes the snackbar on screen, running its `onClose`. */
  clear() {
    // Each close runs that message's `onClose`, which deletes its own key
    // from the map — the entry being visited, which a Map allows.
    for (const key of this.#open.keys()) {
      this.#toasts.close(key)
    }
  }

  /** Closes one snackbar, by the key `add` returned. */
  close(key: string) {
    this.#toasts.close(key)
  }

  // A snackbar starting to close, however it was closed — its timer runs
  // inside React Aria's queue, past this one — leaves the open map and runs
  // its `onClose` on the way out.
  #closing(key: string) {
    const onClose = this.#open.get(key)
    if (this.#open.delete(key)) {
      onClose?.()
    }
  }
}

// The three handlers the snackbar hands to something below it, each built by
// a call rather than written inline at the prop, which is what react-perf's
// no-new-function-as-prop is after; the React Compiler memoises the result on
// its inputs.
function actionPress(action: SnackbarAction, close: () => void) {
  return () => {
    action.onPress()
    close()
  }
}

function closeToast(queue: SnackbarQueue, key: string) {
  return () => {
    queue.close(key)
  }
}

// Escape closes the strip while focus is inside it, as Kanso's page asks.
// A listener on the strip itself, through its ref, since React Aria's toast
// takes no keyboard handler, and the strip is where React Aria puts focus.
function escapeCloses(close: () => void) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      close()
    }
  }
  return (strip: HTMLDivElement | null) => {
    strip?.addEventListener('keydown', onKeyDown)
    return () => {
      strip?.removeEventListener('keydown', onKeyDown)
    }
  }
}

// A timer the reader has time to read by — see the durations at the top of
// this file. Only a timer is held to the minimum: React Aria runs none for `0`
// or below, which keep the message until something closes it.
function readableTimeout(timeout: number, withAction: boolean) {
  if (timeout <= UNTIL_CLOSED) {
    return timeout
  }
  const least = withAction ? ACTION_MINIMUM_MS : MESSAGE_MS
  if (timeout < least) {
    warnOnce(
      `Snackbar:timeout:${least}`,
      `a snackbar ${withAction ? 'with an action' : 'alone'} is shown for at least ${least / 1000} seconds, so a timeout of ${timeout}ms is lengthened to ${least}ms`,
    )
  }
  return Math.max(timeout, least)
}

/**
 * A brief message at the bottom of the screen, with an optional action. Mount
 * one of these with a `Snackbar.Queue`, and call the queue's `add` to show a
 * message from anywhere.
 *
 * ```tsx
 * const messages = new Snackbar.Queue()
 *
 * <Snackbar queue={messages} />
 * ```
 *
 * The region is portalled to the end of `<body>` and renders nothing while
 * the queue is empty. It is one region rather than one per message, so mount
 * it once, near the root. A visually hidden `role="status"` renders where it
 * is mounted, whatever the queue holds, and is what announces each message,
 * politely and without moving focus.
 *
 * An action is a shortcut, never the only way: whatever Undo undoes must also
 * be reachable without the snackbar — from the item's menu, say, or with
 * Ctrl+Z — since the strip leaves on its own and a reader may not reach it in
 * time. Only the call site can provide that.
 *
 * The call site's `className` and `style` land on that region, which is the
 * element a layout positions.
 *
 * While a full-screen `Dialog` or a `Sheet` with a footer is open, the region
 * rises to sit above those actions rather than over them, since they share
 * the bottom edge of the window and the snackbar is drawn above both.
 *
 * While a `Dialog` or a `Sheet` is open, Tab stays inside it and never
 * reaches the snackbar. F6 does: React Aria moves focus between landmarks
 * with it, so it lands on the region, Tab then reaches the message and its
 * action, and tabbing on past the last of them leads back into the dialog. A
 * message with an action stays until it is answered, so a keyboard user has
 * the time that route takes.
 */
function Snackbar({
  closeLabel,
  queue,
  ...props
}: RefAttributes<HTMLDivElement> & SnackbarProps) {
  const clearance = useBottomEdgeClearance()
  const titles = useRef(new Map<string, HTMLElement>())
  const announced = useAnnouncement(queue, titles)

  return (
    <>
      <VisuallyHidden
        aria-atomic="true"
        aria-live="polite"
        data-live-announcer="true"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an `<output>` is a form's result, and not every screen reader treats it as a live region, where `role="status"` with `aria-live` is announced everywhere
        role="status"
      >
        {announced}
      </VisuallyHidden>
      <RACToastRegion<SnackbarMessage>
        queue={queue.rac}
        {...props}
        {...mergeStatefulStyles(
          stylex.props(
            styles.region,
            clearance > 0 && styles.risen(`${clearance}px`),
          ),
          props,
        )}
      >
        {snackbarContent(queue, closeLabel, titles)}
      </RACToastRegion>
    </>
  )
}

function snackbarContent(
  queue: SnackbarQueue,
  closeLabel: string | undefined,
  titles: Titles,
) {
  return ({ toast }: { toast: SnackbarToastItem }) => (
    <SnackbarToast
      close={closeToast(queue, toast.key)}
      closeLabel={closeLabel}
      queue={queue}
      titles={titles}
      toast={toast}
    />
  )
}

/**
 * The action, the close button, or nothing, after the message — together, so
 * they move beneath it together.
 */
function SnackbarControls({
  action,
  close,
  closeLabel,
  fading,
  showCloseButton,
}: {
  action: SnackbarAction | undefined
  close: () => void
  closeLabel: string | undefined
  fading: boolean
  showCloseButton: boolean
}) {
  if (action === undefined && !showCloseButton) {
    return null
  }

  return (
    <div {...stylex.props(styles.controls)}>
      {action === undefined ? null : (
        // Nothing on a fading strip answers a press: its action has already
        // run, and an Undo pressed twice would undo twice.
        <ButtonStylesContext value={ACTION_STYLES}>
          <Button
            onPress={fading ? undefined : actionPress(action, close)}
            variant="text"
          >
            {action.label}
          </Button>
        </ButtonStylesContext>
      )}
      {showCloseButton ? (
        <ButtonStylesContext value={CLOSE_STYLES}>
          <IconButton aria-label={closeLabel} slot="close">
            <CloseGlyph {...stylex.props(styles.closeGlyph)} />
          </IconButton>
        </ButtonStylesContext>
      ) : null}
    </div>
  )
}

/** One snackbar: its message, then whatever sits after it. */
function SnackbarToast({
  close,
  closeLabel,
  queue,
  titles,
  toast,
}: {
  close: () => void
  closeLabel: string | undefined
  queue: SnackbarQueue
  titles: Titles
  toast: SnackbarToastItem
}) {
  const { action, message, showCloseButton, tone } = toast.content
  const fading = useFading(queue, toast.key)
  const strip = useExitAnimation(queue, toast.key, fading)

  return (
    <RACToast
      ref={stripRef(strip, close)}
      toast={toast}
      {...stylex.props(styles.toast, fading && styles.toastFading)}
    >
      {tone === 'failure' ? (
        <ErrorGlyph {...stylex.props(styles.glyph)} />
      ) : null}
      {/* `role="none"` in place of React Aria's assertive `alert`: the
          status region beside the toast region announces the words. */}
      <RACToastContent role="none" {...stylex.props(styles.message)}>
        <Text ref={titleRef(titles, toast.key)} slot="title">
          {message}
        </Text>
      </RACToastContent>
      <SnackbarControls
        action={action}
        close={close}
        closeLabel={closeLabel}
        fading={fading}
        showCloseButton={showCloseButton}
      />
    </RACToast>
  )
}

/**
 * The strip's ref: it closes on Escape, and is held in `strip` for
 * `useExitAnimation` to read its animations from.
 */
function stripRef(strip: RefObject<HTMLDivElement | null>, close: () => void) {
  const closes = escapeCloses(close)
  return (element: HTMLDivElement | null) => {
    strip.current = element
    const cleanup = closes(element)
    return () => {
      strip.current = null
      cleanup()
    }
  }
}

/** A ref that keeps a strip's title in `titles` while it is on the page. */
function titleRef(titles: Titles, key: string) {
  return (element: HTMLElement | null) => {
    if (element !== null) {
      titles.current.set(key, element)
    }
    return () => {
      if (element !== null && titles.current.get(key) === element) {
        titles.current.delete(key)
      }
    }
  }
}

/**
 * The words the status region holds: the text of the message on screen, read
 * off its strip's title, from a frame after its strip appeared until the
 * strip has gone. A strip fading out is
 * still among React Aria's visible toasts, so its words stay through the
 * fade; a newer message takes the place of an older one in that list at
 * once, so the older words go as the newer strip appears, and the newer are
 * written a frame later, which a reader hears as a change even when the two
 * say the same thing.
 */
function useAnnouncement(queue: SnackbarQueue, titles: Titles): string {
  const visible = useSyncExternalStore(
    (listener) => queue.rac.subscribe(listener),
    () => queue.rac.visibleToasts,
    () => queue.rac.visibleToasts,
  )
  const current = visible.at(0)
  const [announced, setAnnounced] = useState<{
    key: string
    words: string
  }>()

  useEffect(() => {
    const frame =
      current === undefined
        ? undefined
        : requestAnimationFrame(() => {
            setAnnounced({
              key: current.key,
              words: titles.current.get(current.key)?.textContent ?? '',
            })
          })
    return () => {
      if (frame !== undefined) {
        cancelAnimationFrame(frame)
      }
    }
  }, [current, titles])

  return announced !== undefined && announced.key === current?.key
    ? announced.words
    : ''
}

/**
 * Keeps a toast's strip registered with its queue while it is on the page,
 * and once it starts fading, closes the toast when the animations running on
 * the strip have finished: the fade, under reduced motion as well, since a
 * fade moves nothing. What runs is read off the strip rather than timed, the
 * check React Aria's own exit animation makes, so the fade is never cut short
 * and a theme's `duration-short2` is waited out at whatever length it sets.
 * Where nothing runs — an environment with no animations, or a stylesheet
 * that sets none — the toast closes at once; an animation that is cancelled
 * rather than finished closes it too, so nothing waits on a fade that will
 * never end.
 *
 * Read in a layout effect, after the fading style is on the strip and before
 * the browser paints a frame of it.
 */
function useExitAnimation(queue: SnackbarQueue, key: string, fading: boolean) {
  const toasts = queue.rac instanceof FadingToastQueue ? queue.rac : undefined
  const strip = useRef<HTMLDivElement | null>(null)

  useLayoutEffect(() => toasts?.show(key), [toasts, key])

  useLayoutEffect(() => {
    const element = strip.current
    if (!fading || toasts === undefined) {
      return
    }
    const finish = () => {
      toasts.finish(key)
    }
    const running =
      element === null || !('getAnimations' in element)
        ? []
        : element
            .getAnimations()
            .filter((animation) => animation.playState === 'running')
    if (running.length === 0) {
      finish()
      return
    }
    void Promise.all(running.map(async (animation) => animation.finished)).then(
      finish,
      finish,
    )
  }, [fading, toasts, key])

  return strip
}

/**
 * Whether a snackbar is fading out of its queue. `rac` is always the queue
 * that fades, but is declared as React Aria's, so it is narrowed back here.
 */
function useFading(queue: SnackbarQueue, key: string) {
  const toasts = queue.rac instanceof FadingToastQueue ? queue.rac : undefined
  return useSyncExternalStore(
    (listener) => toasts?.subscribeToFading(listener) ?? (() => {}),
    () => toasts?.isFading(key) ?? false,
  )
}

Snackbar.Queue = SnackbarQueue

// The queue is reached as `Snackbar.Queue` rather than exported beside the
// component: this file would otherwise export something that is not a
// component, which is what turns fast refresh off for it.
export type {
  SnackbarAction,
  SnackbarMessage,
  SnackbarOptions,
  SnackbarProps,
  SnackbarQueue,
  ToastRegionRenderProps as SnackbarRegionRenderProps,
  SnackbarTone,
}

export default Snackbar
