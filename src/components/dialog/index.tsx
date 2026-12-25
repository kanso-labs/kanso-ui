'use client'

import type { HTMLAttributes, ReactNode, RefAttributes } from 'react'
import type {
  ClassNameOrFunction,
  DialogTriggerProps,
  HeadingProps,
  ModalOverlayProps,
  ModalRenderProps,
  DialogProps as RACDialogProps,
  StyleOrFunction,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  DialogTrigger,
  Heading,
  HeadingContext,
  Modal,
  ModalOverlay,
  Dialog as RACDialog,
  useSlottedContext,
} from 'react-aria-components'
import { createPortal } from 'react-dom'

import { useHoldBottomEdge } from '../../hooks/useBottomEdge'
import { useScrollStop } from '../../hooks/useScrollStop'
import { OverlayScope } from '../../overlay'
import { usePanelPart } from '../../overlay/initial-focus'
import { PanelFocus } from '../../overlay/panel-focus'
import { mergeRefs } from '../../render/ref'
import { mergeStatefulStyles, mergeStyles } from '../../styles/merge'
import { overlay } from '../../styles/overlay'
import {
  colors,
  media,
  motion,
  radii,
  shadows,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// The title's size and line and the body's line, from `bundle.css`'s
// `k-dialog__title` and `k-dialog__body`; see the header below.
const TITLE_SIZE = '26px'
const TITLE_LINE = '32px'
const BODY_LINE = '22px'

// How far a headline in a header reaches past its own line, above and below:
// half of what the headline's 32px line lacks of a standard control's 40,
// which is 4 at the default tokens. The header gives the same back out of its
// padding. See `header`.
const HEADLINE_REACH = `max(0px, calc((${sizing.kansoControlMd} - ${TITLE_LINE}) / 2))`

// The room a focus ring needs outside its control: Kanso's ring is 2px wide
// at an offset of 2px. The body scrolls, so it clips whatever reaches past
// its padding box, and a focused field first in a body under a header had the
// top of its ring cut off, so the body keeps this much padding at an end
// another part carries. A literal, since it is the ring's own geometry and no
// theme's. See `body` and `scrolling` for where its edge sits.
const RING_ROOM = '4px'
// The same room taken back, as a margin.
const RING_ROOM_BACK = '-4px'

// The window size the full-screen dialog is drawn at, which the styles read
// as `media.belowMedium`. Spelled again for `matchMedia`, which is the one
// thing in this file that has to know it outside a stylesheet: the footer's
// actions are drawn in the header only there. See `useFullScreen`.
const FULL_SCREEN = '(width < 600px)'

// Kanso's Dialog: one question that needs an answer before the person goes
// on. A `surface` container with Kanso's 28px corner (`radius-3xl`) and its
// highest shadow (`shadow-3`), up to 400px wide and at least 280, centred over
// the scrim with 16px of room around it, and 24px of padding all round
// (`space-2xl`). The title is the question, set in the voice face at 26/32
// and weight 300; the body says what will happen, in `ink-muted` at 15/22;
// and the actions sit at the end of the row, 8px apart, Cancel first and the
// confirming action last. 16px separate the three (`space-lg`). The 26/32
// title and the 22px body line are `bundle.css`'s `k-dialog__title` and
// `k-dialog__body`, which no type style holds; the face and weight are
// `t-section`'s and the body's size is `t-body`'s, so a theme that changes
// those reaches the dialog.
//
// The buttons are the call site's, and they are the library's Button: Cancel
// a `text` button, and the confirming action the ink one, `filled`, or
// `critical` for a destructive action, which says what it does in words, so
// it never rests on its colour alone.
//
// **Kanso keeps the full-screen dialog.** Kanso's page draws one dialog. A
// dialog of the default role keeps the full-screen form Material Design pairs
// with it below the medium breakpoint, as the expressive form for a task that
// needs the room, in Kanso's colours and type: the `surface` fill, square
// corners, and a 56px header over a `divider` hairline, which leads with the
// close button, follows it with the title at `t-section`, 22/28, and ends in
// the confirming action as a text button, with no action bar below the body.
// Kanso's own page says to use a Sheet for a short task with fields, and an
// alert dialog, which is Kanso's dialog, stays centred at every width.
//
// The full-screen header is drawn from the same parts as the centred dialog,
// so a call site writes the dialog once. Whatever the header holds besides
// its title, which is where a call site puts the close button, is drawn
// before the title there, though written after it for the centred dialog,
// where it trails. And `Dialog.Footer`'s actions are drawn at the header's
// trailing end rather than in a bar: portalled into the header, so they come
// after the close button and before the body in the order Tab reaches them
// as well as on screen. A dialog with no header keeps the footer as a 56px
// action bar over a hairline, since nothing above the body can take its
// actions.
//
// An alert dialog is a question with two answers, so `role="alertdialog"`
// stays the centred dialog at every width. Filled to a phone's window it read
// as a headline at the top of the screen and its answers at the bottom, with
// nothing between them but the chrome. The `basic` styles below are how: each
// restates, without the breakpoint, the properties the paired styles change
// below it.
//
// **Motion.** The scrim fades in and the dialog rises 16px as it fades in,
// over Kanso's medium duration, 300ms, on its entering curve. Under reduced
// motion the rise is zero and both only fade, as Kanso's page asks. The rise
// is a custom property the keyframes read, so one animation serves both,
// since StyleX cannot key the animation itself on the breakpoint and the
// preference at once — see `popup` in src/styles/overlay.ts. There is no exit
// animation: the exit that module draws is the anchored surfaces', and a
// modal leaves at once.
//
// React Aria's overlay is three nested elements — the scrim, the container,
// and the dialog inside it — so the styles split the same way, and the scrim
// and the element carrying the dialog role are the ones every modal overlay
// shares.
const enter = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(var(--dialog-rise))' },
  to: { opacity: 1, transform: 'none' },
})

const styles = stylex.create({
  // The only part that scrolls, so the headline and the actions keep their
  // place while the middle runs out of room.
  //
  // **Its edge moves only while its content runs past it.** The header and
  // the footer carry Kanso's 16px gaps, and the body keeps `RING_ROOM` inside
  // its edge at either end for a focused control's ring. At rest, with
  // nothing to scroll, it takes the same back as a negative margin, so its
  // first and last lines are Kanso's 16 from the headline's line and from the
  // actions; its edge then sits 12 from them, which no text reaches, since
  // none is scrolled. While it scrolls, `scrolling` drops the margin, so the
  // edge it clips at is 16 from either and scrolled text runs no nearer; its
  // lines start 4px further in. It is a scroll container either way, so what
  // it measures to decide does not change with the decision: a body that
  // stopped being one counted content positioned from outside it, such as a
  // shared element arriving from the page, and went back and forth.
  //
  // The 24px of padding all round is spent by whichever part is at each end:
  // the header carries the top of it and the footer the bottom, which is what
  // leaves the 16px gaps those two draw. A dialog without one of them has no
  // part to carry that end, so the body takes it when it is the element at
  // that end — a body-only dialog, the shape a command palette is, otherwise
  // sat flush against the container's top and bottom edges. Full screen the
  // footer is drawn in the header, which leaves the body at the bottom end
  // with the 24 of it.
  //
  // Full screen, the header is a 56px bar with no padding below its hairline,
  // so the body takes 24px of its own under it: the inset its sides already
  // have. Without it the first line sat against the hairline.
  //
  // A string with nowhere to break — a long address, a token — wraps rather
  // than running past the body's width, which made the body scroll sideways.
  body: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    fontFamily: typography.tBodyFont,
    fontSize: typography.tBodySize,
    fontWeight: typography.tBodyWeight,
    gap: spacing.kansoLg,
    letterSpacing: typography.tBodyTracking,
    lineHeight: BODY_LINE,
    marginBlockEnd: { ':last-child': 0, default: RING_ROOM_BACK },
    marginBlockStart: {
      ':first-child': 0,
      default: RING_ROOM_BACK,
      [media.belowMedium]: 0,
    },
    marginInline: 0,
    overflowWrap: 'anywhere',
    overflowY: 'auto',
    paddingBlockEnd: { ':last-child': spacing.kanso2xl, default: RING_ROOM },
    paddingBlockStart: {
      ':first-child': spacing.kanso2xl,
      default: RING_ROOM,
      [media.belowMedium]: spacing.kanso2xl,
    },
    paddingInline: spacing.kanso2xl,
  },
  // The scrim centres the container, which is what makes the dialog a dialog
  // rather than a sheet: it is not pinned to any edge. Full screen it has no
  // room to give, so the padding goes.
  centre: {
    alignItems: 'center',
    display: 'flex',
    justifyContent: 'center',
    padding: { default: spacing.kansoLg, [media.belowMedium]: 0 },
  },
  container: {
    // A badge's ring, in this surface's fill, and its own `ink` mark,
    // whatever ground the surface was opened from — see
    // src/components/badge.
    '--badge-count-color': 'initial',
    '--badge-mark-color': 'initial',
    // The 16px rise, or none for a reader who asked for less motion; read by
    // the `enter` keyframes.
    '--dialog-rise': {
      '@media (prefers-reduced-motion: reduce)': '0px',
      default: spacing.kansoLg,
    },
    '--kui-color-ring': colors.kansoSurface,
    animationDuration: motion.durationMedium2,
    animationName: enter,
    // Kanso's entering curve: the dialog arrives quickly and settles.
    animationTimingFunction: motion.easingEmphasizedDecelerate,
    backgroundColor: colors.kansoSurface,
    // Between 280 and 400 wide above the breakpoint, and never taller than
    // the room the scrim's padding leaves; full screen below it.
    blockSize: { default: 'auto', [media.belowMedium]: '100%' },
    // What the container's edge becomes under forced colours, where the
    // `boxShadow` below is gone. That mode drops box shadows outright and
    // paints backgrounds in `Canvas`, the container's fill and the scrim
    // behind it alike, so the dialog would be the page's own colour laid over
    // the page's own colour with nothing at its edge. A `CanvasText` border
    // is what `popup` in src/styles/overlay.ts draws for the same reason.
    //
    // All round above the breakpoint, where the dialog floats over the page,
    // and none below it, where the dialog fills the window and no edge of it
    // meets the page: a border there would frame the viewport rather than
    // the dialog. Inside the size rather than around it, since the container
    // is `border-box`, and none of it is drawn while forced colours are off.
    borderColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderRadius: { default: radii.kanso3xl, [media.belowMedium]: 0 },
    borderStyle: {
      default: null,
      [FORCED_COLORS]: { default: 'solid', [media.belowMedium]: 'none' },
    },
    borderWidth: { default: null, [FORCED_COLORS]: '1px' },
    // Kanso's shadow for what sits over the scrim.
    boxShadow: shadows.kanso3,
    boxSizing: 'border-box',
    color: colors.ink,
    display: 'flex',
    flexDirection: 'column',
    inlineSize: '100%',
    maxBlockSize: '100%',
    maxInlineSize: { default: '400px', [media.belowMedium]: 'none' },
    minInlineSize: { default: '280px', [media.belowMedium]: 'auto' },
    // Clips the body's scroll to the rounded corners.
    overflow: 'hidden',
    // Full screen, the device's safe area on every edge, so the header
    // clears the status bar and the body's end the home indicator, with the
    // container's fill running on under both. On the container rather than
    // on the header and footer, which a dialog may leave out: a body-only
    // dialog would otherwise run its first line under the status bar. The
    // container is portalled to the body, so a consumer's own safe-area
    // padding never reaches it, and `env()` reads 0 without
    // `viewport-fit=cover`, which leaves every other page as it was. Left and
    // right rather than logical, since the insets are physical.
    paddingBlockEnd: {
      default: null,
      [media.belowMedium]: 'env(safe-area-inset-bottom, 0px)',
    },
    paddingBlockStart: {
      default: null,
      [media.belowMedium]: 'env(safe-area-inset-top, 0px)',
    },
    paddingLeft: {
      default: null,
      [media.belowMedium]: 'env(safe-area-inset-left, 0px)',
    },
    paddingRight: {
      default: null,
      [media.belowMedium]: 'env(safe-area-inset-right, 0px)',
    },
  },
  // Kanso's 16px between the body and the actions, and 8px between the
  // buttons themselves, at the end of the row. Full screen, in a dialog with
  // no header to take them, the actions are a bottom action bar: 56px tall,
  // over a hairline.
  //
  // Actions that do not fit on one row wrap onto another, still at the
  // trailing edge and 8px apart, rather than running the first of them past
  // the container's start edge, where the container clips it. Two actions
  // with long translated labels are enough on a phone.
  //
  // Full screen, 56px is the bar's least height rather than its height, so
  // an action whose label wraps grows the bar instead of meeting the hairline.
  // The 4px at either end is what keeps it off the hairline then; a row of
  // ordinary 40px buttons needs less than 56 with it.
  footer: {
    alignItems: 'center',
    borderBlockStartColor: colors.divider,
    borderBlockStartStyle: { default: 'none', [media.belowMedium]: 'solid' },
    borderBlockStartWidth: '1px',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    flexWrap: 'wrap',
    gap: spacing.kansoSm,
    justifyContent: 'flex-end',
    minBlockSize: { default: null, [media.belowMedium]: '56px' },
    paddingBlockEnd: {
      default: spacing.kanso2xl,
      [media.belowMedium]: spacing.kansoXs,
    },
    paddingBlockStart: {
      default: spacing.kansoLg,
      [media.belowMedium]: spacing.kansoXs,
    },
    paddingInline: spacing.kanso2xl,
  },
  // The footer full screen, drawn at the header's trailing end: after the
  // headline whatever order the header's children are written in, 8px
  // between the buttons as in the centred dialog, and never narrower than
  // they are, since the headline is the part of that row that gives way.
  footerInHeader: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    gap: spacing.kansoSm,
    order: 2,
  },
  // Where the footer's actions are portalled to full screen. It draws no box
  // of its own, so the footer it holds is laid out as one of the header's
  // items.
  footerSlot: {
    display: 'contents',
  },
  // A headline in a header reaches past its line by what the header takes
  // off its padding; see `header`. Outside one it reaches nowhere.
  headed: {
    paddingBlock: { default: HEADLINE_REACH, [media.belowMedium]: 0 },
  },
  // Kanso's 24px above the headline and 16px between it and the body. Full
  // screen, the header is a 56px bar over a hairline. That height is a least
  // height for the reason the footer's is, so a headline that wraps grows the
  // bar rather than starting above it.
  //
  // **The headline sets the row, not the tallest control beside it.** The
  // row is as tall as its tallest item, and the headline's line is 32 where
  // a close button is 40, so a button beside it grew the row by 8 and the
  // centred headline sat 28 below the top and 20 above the body. So the
  // headline reaches past its line by half a standard control's extra
  // height, 4 either side, and the header takes the same 4 off each end of
  // its padding: a header holding only the headline measures as it did, and
  // one with a button or a text button of the standard height beside it now
  // measures the same, the button centred on the headline's line. A control
  // taller than the standard height still grows the row. Full screen the
  // 56px bar already holds the button, so neither part changes there.
  header: {
    alignItems: 'center',
    borderBlockEndColor: colors.divider,
    borderBlockEndStyle: { default: 'none', [media.belowMedium]: 'solid' },
    borderBlockEndWidth: '1px',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    gap: spacing.kansoSm,
    justifyContent: 'space-between',
    minBlockSize: { default: null, [media.belowMedium]: '56px' },
    paddingBlockEnd: {
      default: `calc(${spacing.kansoLg} - ${HEADLINE_REACH})`,
      [media.belowMedium]: spacing.kansoXs,
    },
    paddingBlockStart: {
      default: `calc(${spacing.kanso2xl} - ${HEADLINE_REACH})`,
      [media.belowMedium]: spacing.kansoXs,
    },
    paddingInline: spacing.kanso2xl,
  },
  // The body while its content runs past it: its edges at Kanso's gap from
  // the parts beside it, where scrolled text is clipped. See `body`.
  scrolling: {
    marginBlockEnd: 0,
    marginBlockStart: 0,
  },
  // The question, in Kanso's voice face. Full screen the headline shares a
  // 56px row with the close button, so it takes `t-section`'s 22/28 there.
  // It is drawn after whatever else the header holds, the close button among
  // it, and before the actions, and it takes the room between them, so its
  // text starts beside the close button.
  //
  // It is the part of that row that gives way. As a flex item it would
  // otherwise keep its longest word's width as its least one, so a single
  // long word, which a German compound easily is, pushed the close button
  // off the screen; the headline now shrinks and breaks that word instead,
  // and the button keeps its size and its place.
  title: {
    boxSizing: 'border-box',
    color: colors.ink,
    flexGrow: { default: null, [media.belowMedium]: 1 },
    fontFamily: typography.tSectionFont,
    fontSize: {
      default: TITLE_SIZE,
      [media.belowMedium]: typography.tSectionSize,
    },
    fontWeight: typography.tSectionWeight,
    letterSpacing: typography.tSectionTracking,
    lineHeight: {
      default: TITLE_LINE,
      [media.belowMedium]: typography.tSectionLineHeight,
    },
    margin: 0,
    minInlineSize: 0,
    order: { default: null, [media.belowMedium]: 1 },
    overflowWrap: 'anywhere',
  },
})

// The centred dialog at every width, for an alert dialog. Each entry is the
// above-breakpoint value of every property its namesake in `styles` changes
// below the breakpoint, laid over that namesake, so a property it leaves out
// is the same in both presentations already. A value changed above the
// breakpoint there has to change here too, which `index.test.tsx` checks by
// comparing an alert dialog on a phone with any dialog on a desktop.
const basic = stylex.create({
  body: {
    marginBlockStart: { ':first-child': 0, default: RING_ROOM_BACK },
    paddingBlockStart: { ':first-child': spacing.kanso2xl, default: RING_ROOM },
  },
  centre: {
    padding: spacing.kansoLg,
  },
  container: {
    blockSize: 'auto',
    borderRadius: radii.kanso3xl,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    maxInlineSize: '400px',
    minInlineSize: '280px',
    paddingBlockEnd: null,
    paddingBlockStart: null,
    paddingLeft: null,
    paddingRight: null,
  },
  footer: {
    borderBlockStartStyle: 'none',
    minBlockSize: null,
    paddingBlockEnd: spacing.kanso2xl,
    paddingBlockStart: spacing.kansoLg,
  },
  headed: {
    paddingBlock: HEADLINE_REACH,
  },
  header: {
    borderBlockEndStyle: 'none',
    minBlockSize: null,
    paddingBlockEnd: `calc(${spacing.kansoLg} - ${HEADLINE_REACH})`,
    paddingBlockStart: `calc(${spacing.kanso2xl} - ${HEADLINE_REACH})`,
  },
  title: {
    flexGrow: null,
    fontSize: TITLE_SIZE,
    lineHeight: TITLE_LINE,
    order: null,
  },
})

// Whether this dialog is the basic one at every width. Content decides it from
// the role and the parts read it, since each part carries its own share of
// the full-screen presentation.
const BasicContext = createContext(false)

// Whether a title sits in a header, which is what it reaches past its line
// in; see `header`. Content clears it, so a dialog opened from inside a
// header starts outside one.
const HeaderContext = createContext(false)

// Where the full-screen header holds the footer's actions: null while no
// header is drawn full screen, which leaves the footer where it was written.
// The header hands Content the element through the second.
const FooterSlotContext = createContext<HTMLDivElement | null>(null)
const SetFooterSlotContext = createContext<
  ((slot: HTMLDivElement | null) => void) | null
>(null)

// Where an alert dialog's body hands Content its id, so the dialog can name
// the body as its description: the message an alert dialog interrupts with
// is what a screen reader should read out with the title. Null in a dialog
// of any other role, whose body may hold a form or a long document rather
// than one message.
const DescriptionContext = createContext<
  ((id: string | undefined) => void) | null
>(null)

type DialogProps = Omit<DialogTriggerProps, 'children'> & {
  children?: ReactNode
}

/**
 * Kanso's dialog: one question that needs an answer before the person goes
 * on, centred over a scrim. Below the medium breakpoint a dialog of the
 * default role fills the window, for a task that needs the room; an alert
 * dialog, the question, stays centred at every width. Open state is React
 * Aria's: pass `isOpen` with `onOpenChange` to control it, or `defaultOpen`
 * to let it keep its own.
 *
 * Composed rather than configured by props, as `Sheet` is, since a dialog's
 * header, body and actions all take arbitrary content — the parts are
 * `Dialog.Content`, `Dialog.Header`, `Dialog.Title`, `Dialog.Body` and
 * `Dialog.Footer`. A `Button` or `IconButton` placed directly inside
 * `Dialog` opens it, and one given `slot="close"` anywhere inside the
 * content closes it; neither needs a part of its own.
 *
 * Kanso's question is an alert dialog: the title is the question, with its
 * verb, the body says what will happen and whether it can be undone, and
 * the footer holds Cancel first and the action that names its outcome last —
 * the ink `filled` button, or `critical` for a destructive one. Focus moves
 * to Cancel as it opens and never to a destructive action, Tab stays inside,
 * Escape or a press on the scrim cancels, and focus goes back to what opened
 * it.
 *
 * ```tsx
 * <Dialog>
 *   <Button variant="outlined">Delete</Button>
 *   <Dialog.Content role="alertdialog">
 *     <Dialog.Header>
 *       <Dialog.Title>Delete this file?</Dialog.Title>
 *     </Dialog.Header>
 *     <Dialog.Body>It is removed for everyone. You can't undo this.</Dialog.Body>
 *     <Dialog.Footer>
 *       <Button slot="close" variant="text">
 *         Cancel
 *       </Button>
 *       <Button onPress={remove} slot="close" variant="critical">
 *         Delete
 *       </Button>
 *     </Dialog.Footer>
 *   </Dialog.Content>
 * </Dialog>
 * ```
 *
 * Full screen, the header leads with its close button and ends in the
 * footer's actions, and there is no action bar: the full-screen dialog's
 * dismissive action is its close button, and its confirming one a text
 * button at the header's trailing end. A dialog that fills a phone's window
 * therefore gives its footer the confirming action alone; a Cancel beside it
 * would be drawn in the header too.
 *
 * `Dialog` is the trigger's half, so a dialog nothing on the page opens — one
 * a route shows, or a menu item raises — leaves it out and passes `isOpen`
 * and `onOpenChange` to `Dialog.Content` instead. Wrapped in `Dialog` with no
 * button inside it, React Aria warns that its press responder found nothing
 * to press.
 *
 * Tab stays inside an open dialog, so a `Snackbar` shown meanwhile is
 * reached with F6, which React Aria uses to move between landmarks. Tabbing
 * on past the snackbar's last control leads back into the dialog.
 */
function Dialog({ children, ...props }: DialogProps) {
  return <DialogTrigger {...props}>{children}</DialogTrigger>
}

function DialogBody({
  ref: callerRef,
  ...props
}: HTMLAttributes<HTMLDivElement> & RefAttributes<HTMLDivElement>) {
  const isBasic = useContext(BasicContext)
  const describe = useContext(DescriptionContext)
  const generated = useId()
  // An alert dialog's body describes the dialog, so it carries an id for the
  // dialog to point at: the call site's own, or one of its own. In a layout
  // effect, so the dialog carries its description from its first paint.
  const id = props.id ?? (describe === null ? undefined : generated)
  useLayoutEffect(() => {
    if (describe === null || id === undefined) {
      return undefined
    }
    describe(id)
    return () => {
      describe(undefined)
    }
  }, [describe, id])
  const ref = useRef<HTMLDivElement>(null)
  // A body its content runs past is a tab stop named by the title, so a
  // keyboard can scroll it, when nothing inside it takes focus; a call
  // site's own name, role and tabIndex still win. See useScrollStop.
  const title = useSlottedContext(HeadingContext, 'title')
  const { scrolls, stop } = useScrollStop(ref, {
    label: props['aria-label'],
    title: title?.id,
  })
  // Where the dialog looks first for the control to focus as it opens.
  usePanelPart('body', ref)
  // The body measures itself through its own ref, and the call site's lands
  // on the same element.
  const merged = useMemo(
    () => mergeRefs(ref, callerRef ?? undefined),
    [callerRef],
  )

  return (
    <div
      {...stop}
      id={id}
      {...props}
      ref={merged}
      {...mergeStyles(
        stylex.props(
          styles.body,
          isBasic && basic.body,
          scrolls && styles.scrolling,
          overlay.modalBodyRing,
        ),
        props,
      )}
    />
  )
}

/**
 * The dialog itself, and the scrim behind it. Everything the dialog shows
 * goes in here; the trigger stays outside it, since the trigger lives in the
 * page while this is portalled out to the end of the body.
 *
 * `role="alertdialog"` is React Aria's, for a dialog interrupting with
 * something that has to be answered before the page carries on — a screen
 * reader announces it rather than waiting to be asked. It also keeps the
 * dialog the centred one below the medium breakpoint, sized to its
 * content, where a dialog of the default role fills the window. Its
 * `Dialog.Body` is its description, so the message is read out with the
 * title; an `aria-describedby` of the call site's own names another.
 *
 * Escape and a press on the scrim cancel the dialog, as Cancel does, which
 * is what Kanso's page asks of its question, a destructive one included: the
 * person is never held in it. A press on the scrim closes it unless
 * `isDismissable` says otherwise, which is the same default `Sheet` takes and
 * the reverse of React Aria's own. Escape is a separate prop,
 * `isKeyboardDismissDisabled`, and `isDismissable` says nothing about it, so
 * a dialog that must be answered from one of its actions turns off both.
 *
 * Inside `Dialog`, the open state is the trigger's. On its own, with no
 * trigger, it is this part's: `isOpen` with `onOpenChange` controls it, and
 * a `slot="close"` button, Escape and the scrim all report through
 * `onOpenChange`, as they would to `Dialog`.
 *
 * The scrim draws at `z-index: 900`, over any page content layered below
 * that, such as a sticky header, and the panel draws inside it. A
 * `Snackbar` draws at 1000, so a toast raised from inside the dialog is read
 * over it, and React Aria's popovers and menus draw above both.
 */
function DialogContent({
  children,
  className,
  container,
  defaultOpen,
  isDismissable = true,
  isKeyboardDismissDisabled,
  isOpen,
  onOpenChange,
  ref,
  style,
  ...props
}: DialogContentProps & RefAttributes<HTMLDivElement>) {
  const isBasic = props.role === 'alertdialog'
  // The id of the body, which an alert dialog is described by unless the
  // call site names a description of its own.
  const [body, setBody] = useState<string>()
  // Where the full-screen header holds the footer's actions.
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)

  return (
    <BasicContext value={isBasic}>
      <DescriptionContext value={isBasic ? setBody : null}>
        <FooterSlotContext value={slot}>
          <SetFooterSlotContext value={setSlot}>
            <OverlayScope>
              <ModalOverlay
                defaultOpen={defaultOpen}
                isDismissable={isDismissable}
                isKeyboardDismissDisabled={isKeyboardDismissDisabled}
                isOpen={isOpen}
                onOpenChange={onOpenChange}
                // oxlint-disable-next-line typescript/no-deprecated -- its replacement, UNSAFE_PortalProvider, is not exported by react-aria-components
                UNSTABLE_portalContainer={container}
                {...stylex.props(
                  overlay.scrim,
                  styles.centre,
                  isBasic && basic.centre,
                )}
              >
                <Modal
                  // The panel, where the call site's class and style land, rather
                  // than the dialog inside it, which takes the rest of the props.
                  ref={ref}
                  {...mergeStatefulStyles(
                    stylex.props(styles.container, isBasic && basic.container),
                    { className, style },
                  )}
                >
                  <HeaderContext value={false}>
                    <RACDialog
                      {...props}
                      aria-describedby={
                        props['aria-describedby'] ??
                        (isBasic ? body : undefined)
                      }
                      {...stylex.props(overlay.modalDialog)}
                    >
                      {(renderProps) => (
                        <PanelFocus alert={isBasic}>
                          {typeof children === 'function'
                            ? children(renderProps)
                            : children}
                        </PanelFocus>
                      )}
                    </RACDialog>
                  </HeaderContext>
                </Modal>
              </ModalOverlay>
            </OverlayScope>
          </SetFooterSlotContext>
        </FooterSlotContext>
      </DescriptionContext>
    </BasicContext>
  )
}

/**
 * The dialog's actions. Full screen they are drawn at the trailing end of
 * `Dialog.Header`, where the full-screen dialog has its confirming
 * action. In a dialog with no header they are the action bar on the
 * window's bottom edge instead, which a toast rises clear of while the
 * dialog is open, so a tap meant for one of them never lands on the toast's
 * own action instead.
 */
function DialogFooter({
  ref: callerRef,
  ...props
}: HTMLAttributes<HTMLDivElement> & RefAttributes<HTMLDivElement>) {
  const isBasic = useContext(BasicContext)
  const fullScreen = useFullScreen() && !isBasic
  const footerSlot = useContext(FooterSlotContext)
  // The header's slot, while one is drawn full screen. Read against the
  // window as well as the slot, since on the render that crosses the
  // breakpoint the header has not yet let its slot go.
  const slot = fullScreen ? footerSlot : null
  const ref = useRef<HTMLDivElement>(null)
  useHoldBottomEdge(ref, fullScreen && slot === null)
  // Where an alert dialog looks for Cancel as it opens.
  usePanelPart('footer', ref)
  // The footer measures itself through its own ref, and the call site's
  // lands on the same element.
  const merged = useMemo(
    () => mergeRefs(ref, callerRef ?? undefined),
    [callerRef],
  )

  const footer = (
    <div
      {...props}
      ref={merged}
      {...mergeStyles(
        slot === null
          ? stylex.props(styles.footer, isBasic && basic.footer)
          : stylex.props(styles.footerInHeader),
        props,
      )}
    />
  )
  return slot === null ? footer : createPortal(footer, slot)
}

// The headline's row, and the close button's. Full screen it also holds the
// footer's actions, at its trailing end.
function DialogHeader(
  props: HTMLAttributes<HTMLDivElement> & RefAttributes<HTMLDivElement>,
) {
  const isBasic = useContext(BasicContext)
  const fullScreen = useFullScreen() && !isBasic
  const setFooterSlot = useContext(SetFooterSlotContext)

  return (
    <HeaderContext value>
      <div
        {...props}
        {...mergeStyles(
          stylex.props(styles.header, isBasic && basic.header),
          props,
        )}
      >
        {props.children}
        {fullScreen && setFooterSlot !== null ? (
          <div ref={setFooterSlot} {...stylex.props(styles.footerSlot)} />
        ) : null}
      </div>
    </HeaderContext>
  )
}

/**
 * Names the dialog. Rendered through React Aria's title slot, which is what
 * points the dialog's `aria-labelledby` at it — a dialog without one
 * announces itself unnamed.
 */
function DialogTitle(
  props: DialogTitleProps & RefAttributes<HTMLHeadingElement>,
) {
  const isBasic = useContext(BasicContext)
  const isHeaded = useContext(HeaderContext)

  return (
    <Heading
      slot="title"
      {...props}
      {...mergeStyles(
        stylex.props(
          styles.title,
          isHeaded && styles.headed,
          isBasic && basic.title,
          isBasic && isHeaded && basic.headed,
        ),
        props,
      )}
    />
  )
}

// Whether the window is at the size the full-screen dialog is drawn at, kept
// current as it resizes. False on the server, where there is no window and
// nothing is open.
function isFullScreen() {
  return window.matchMedia(FULL_SCREEN).matches
}

function isFullScreenOnServer() {
  return false
}

function subscribeToFullScreen(listener: () => void) {
  const query = window.matchMedia(FULL_SCREEN)
  query.addEventListener('change', listener)
  return () => {
    query.removeEventListener('change', listener)
  }
}

function useFullScreen() {
  return useSyncExternalStore(
    subscribeToFullScreen,
    isFullScreen,
    isFullScreenOnServer,
  )
}

Dialog.Body = DialogBody
Dialog.Content = DialogContent
Dialog.Footer = DialogFooter
Dialog.Header = DialogHeader
Dialog.Title = DialogTitle

// The dialog's own props, plus the scrim's open state and dismissal settings
// and the container's styling. A call site has no reason to know there are
// three elements: `className` and `style` reach the container, which is the
// one worth restyling, the open state and the dismissal settings reach the
// scrim, and everything else lands on the dialog.
//
// `isDismissable` is declared here rather than picked with its siblings,
// since the picked one carries React Aria's documentation, whose default is
// the reverse of this component's.
type DialogContentProps = {
  /** A function may compute the class from the container's render state. */
  className?: ClassNameOrFunction<ModalRenderProps>
  /**
   * Where to portal the dialog and scrim. Defaults to the container of the
   * `ThemeScope` around it, which keeps the dialog on that scope's tokens, or
   * to the end of `<body>` where there is none. A subtree themed through the
   * `themeScope` class has no container of its own, so point this inside it, or
   * the dialog renders outside and keeps the page's tokens.
   */
  container?: Element
  /**
   * Whether a press on the scrim, outside the container, closes the
   * dialog. `true` here where React Aria's own default is `false`, the
   * same default `Sheet` takes. Escape is `isKeyboardDismissDisabled`'s,
   * and this says nothing about it — Kanso's question, an alert dialog,
   * keeps both, so Escape and the scrim cancel it.
   * @default true
   */
  isDismissable?: boolean
  /** A function may compute the style from the container's render state. */
  style?: StyleOrFunction<ModalRenderProps>
} & Omit<RACDialogProps, 'className' | 'style'> &
  Pick<
    ModalOverlayProps,
    'defaultOpen' | 'isKeyboardDismissDisabled' | 'isOpen' | 'onOpenChange'
  >

type DialogTitleProps = HeadingProps

export type { DialogContentProps, DialogProps, DialogTitleProps }

export { DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle }

export default Dialog
