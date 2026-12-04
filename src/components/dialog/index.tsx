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

// How far a headline in a header reaches past its own line, above and below:
// half of what the headline-small line lacks of a standard control's
// height, which is 4 at the default tokens. The header gives the same back
// out of its padding. See `header`.
const HEADLINE_REACH = `max(0px, calc((${sizing.controlSm} - ${typography.headlineSmallLineHeight}) / 2))`

// The room a focus ring needs outside its control: the widest one the
// library draws, Kanso's search pill's, is 2px wide at an offset of 2px. The
// body scrolls, so it clips whatever reaches past its padding box, and a
// focused field first in a body under a header had the top of its ring cut
// off. The body keeps this much padding at an end another part carries, and
// takes the same back as a negative margin, so nothing moves. A literal,
// since it is the ring's own geometry and no theme's.
const RING_ROOM = '4px'

// The window size the full-screen dialog is drawn at, which the styles read
// as `media.belowMedium`. Spelled again for `matchMedia`, which is the one
// thing in this file that has to know it outside a stylesheet: the footer's
// actions are drawn in the header only there. See `useFullScreen`.
const FULL_SCREEN = '(width < 600px)'

// The dialogs page's two dialogs, which are one component here for the same
// reason Sheet's two presentations are: the page pairs them by window size
// rather than offering a choice. Above the medium breakpoint it is the basic
// dialog — a container on surface container high with a 28dp corner, between
// 280 and 560dp wide, centred over the scrim, with 24dp of padding all round,
// 16dp between the headline and the body and 24dp between the body and the
// actions. Below it the same dialog fills the window as the page's
// full-screen dialog: square corners and a 56dp header over a divider, which
// leads with the close button, follows it with the headline, and ends in the
// confirming action as a text button, with no action bar below the body.
//
// The full-screen header is drawn from the same parts as the basic dialog,
// so a call site writes the dialog once. Whatever the header holds besides
// its title, which is where a call site puts the close button, is drawn
// before the title there, though written after it for the basic dialog,
// where it trails. And `Dialog.Footer`'s actions are drawn at the header's
// trailing end rather than in a bar: portalled into the header, so they come
// after the close button and before the body in the order Tab reaches them
// as well as on screen. A dialog with no header keeps the footer as a 56dp
// action bar over a divider, since nothing above the body can take its
// actions.
//
// The pairing is for a dialog that is a task, which needs the room. An alert
// dialog is a question with two or three answers, and the page keeps the
// full-screen dialog for tasks, so `role="alertdialog"` stays the basic dialog
// at every width. Filled to a phone's window it read as a headline at the top
// of the screen and its answers at the bottom, with nothing between them but
// the chrome. The `basic` styles below are how: each restates, without the
// breakpoint, the properties the paired styles change below it.
//
// The headline is headline-small on surface, the body body-medium on surface
// variant, and the buttons are the call site's — the page draws text buttons
// there, which is `Button`'s `text` variant.
//
// Two things the page draws are the call site's rather than the component's.
// The optional icon above the headline, which the page centres the headline
// and body with when it is there, is anything a `Dialog.Header` is given; a
// dialog that wants it centres its own header. And the dividers a basic
// dialog may show around a scrolling body are left out, since the page has
// them only for that case and the body here scrolls with the header and
// footer pinned either side of it, which is what they were marking.
//
// React Aria's overlay is three nested elements — the scrim, the container,
// and the dialog inside it — so the styles split the same way, and the scrim
// and the element carrying the dialog role are the ones every modal overlay
// shares.
const scaleIn = stylex.keyframes({
  from: { opacity: 0, transform: 'scale(0.9)' },
  to: { opacity: 1, transform: 'scale(1)' },
})

const slideInFromBottom = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(3%)' },
  to: { opacity: 1, transform: 'translateY(0)' },
})

const styles = stylex.create({
  // The only part that scrolls, so the headline and the actions keep their
  // place while the middle runs out of room.
  //
  // The page's 24dp of padding all round is spent by whichever part is at
  // each end: the header carries the top of it and the footer the bottom,
  // which is what leaves the 16dp headline-to-body and 24dp body-to-actions
  // gaps those two draw. A dialog without one of them has no part to carry
  // that end, so the body takes it when it is the element at that end — a
  // body-only dialog, the shape a command palette is, otherwise sat flush
  // against the container's top and bottom edges. Full screen the footer is
  // drawn in the header, which leaves the body at the bottom end with the
  // 24dp of it.
  //
  // Full screen, the header is a 56dp bar with no padding below its divider,
  // so the body takes 24dp of its own under it: the inset its sides already
  // have, which is the content padding the full-screen dialog keeps. Without
  // it the first line sat against the divider.
  //
  // A string with nowhere to break — a long address, a token — wraps rather
  // than running past the body's width, which made the body scroll sideways.
  body: {
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    fontFamily: typography.bodyMediumFont,
    fontSize: typography.bodyMediumSize,
    fontWeight: typography.bodyMediumWeight,
    gap: spacing.lg,
    letterSpacing: typography.bodyMediumTracking,
    lineHeight: typography.bodyMediumLineHeight,
    // Pulled into the header's and the footer's padding by `RING_ROOM`
    // where they carry that end, and given it back as padding below. Not
    // full screen, where the header's 24 is the body's own and the action
    // bar is a painted bar with a divider, which the body's scrolled text
    // would run over: there the body keeps the room inside its own height.
    marginBlockEnd: {
      ':last-child': 0,
      default: `-${RING_ROOM}`,
      [media.belowMedium]: 0,
    },
    marginBlockStart: {
      ':first-child': 0,
      default: `-${RING_ROOM}`,
      [media.belowMedium]: 0,
    },
    overflowWrap: 'anywhere',
    overflowY: 'auto',
    paddingBlockEnd: { ':last-child': spacing.xl, default: RING_ROOM },
    paddingBlockStart: {
      ':first-child': spacing.xl,
      default: RING_ROOM,
      [media.belowMedium]: spacing.xl,
    },
    paddingInline: spacing.xl,
  },
  // The scrim centres the container, which is what makes the dialog a dialog
  // rather than a sheet: it is not pinned to any edge. Full screen it has no
  // room to give, so the padding goes.
  centre: {
    alignItems: 'center',
    display: 'flex',
    justifyContent: 'center',
    padding: { default: spacing.xl, [media.belowMedium]: 0 },
  },
  container: {
    // Reduced motion zeroes the duration, so the panel arrives in its settled
    // place with the movement never drawn. See `popup` in src/styles/overlay.ts
    // for why all four overlays zero the duration rather than fading, and why
    // the scrim behind this one is what still says something arrived.
    animationDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationMedium1,
    },
    animationName: {
      default: scaleIn,
      [media.belowMedium]: slideInFromBottom,
    },
    // Decelerating: the dialog arrives quickly and settles.
    animationTimingFunction: motion.easingEmphasizedDecelerate,
    backgroundColor: colors.surfaceContainerHigh,
    // Between the page's two widths above the breakpoint, and never taller
    // than the room the scrim's padding leaves; full screen below it.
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
    borderRadius: { default: radii.xl, [media.belowMedium]: radii.none },
    borderStyle: {
      default: null,
      [FORCED_COLORS]: { default: 'solid', [media.belowMedium]: 'none' },
    },
    borderWidth: { default: null, [FORCED_COLORS]: '1px' },
    // The dialogs page's container elevation, level 3.
    boxShadow: shadows.elevation3,
    boxSizing: 'border-box',
    color: colors.onSurface,
    display: 'flex',
    flexDirection: 'column',
    inlineSize: '100%',
    maxBlockSize: '100%',
    maxInlineSize: { default: '560px', [media.belowMedium]: 'none' },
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
  // The page's 24dp between the body and the actions, and 8dp between the
  // buttons themselves. Full screen, in a dialog with no header to take
  // them, the actions are a bottom action bar: 56dp tall, over a divider.
  //
  // Actions that do not fit on one row wrap onto another, still at the
  // trailing edge and 8dp apart, rather than running the first of them past
  // the container's start edge, where the container clips it. Three actions,
  // or two with long translated labels, are enough on a phone.
  //
  // Full screen, 56dp is the bar's least height rather than its height, so
  // an action whose label wraps grows the bar instead of meeting the divider.
  // The 4dp at either end is what keeps it off the divider then; a row of
  // ordinary 40dp buttons needs less than 56dp with it, so the bar the page
  // draws is the same height as before.
  footer: {
    alignItems: 'center',
    borderBlockStartColor: colors.outlineVariant,
    borderBlockStartStyle: { default: 'none', [media.belowMedium]: 'solid' },
    borderBlockStartWidth: '1px',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'flex-end',
    minBlockSize: { default: null, [media.belowMedium]: '56px' },
    paddingBlockEnd: { default: spacing.xl, [media.belowMedium]: spacing.xs },
    paddingBlockStart: { default: spacing.xl, [media.belowMedium]: spacing.xs },
    paddingInline: spacing.xl,
  },
  // The footer full screen, drawn at the header's trailing end: after the
  // headline whatever order the header's children are written in, 8dp
  // between the buttons as in the basic dialog, and never narrower than they
  // are, since the headline is the part of that row that gives way.
  footerInHeader: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    gap: spacing.sm,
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
  // The page's 24dp above the headline and 16dp between it and the body.
  // Full screen, the header is the page's own: 56dp tall, under a divider.
  // That height is a least height for the reason the footer's is, so a
  // headline that wraps grows the bar rather than starting above it.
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
  // 56dp bar already holds the button, so neither part changes there.
  header: {
    alignItems: 'center',
    borderBlockEndColor: colors.outlineVariant,
    borderBlockEndStyle: { default: 'none', [media.belowMedium]: 'solid' },
    borderBlockEndWidth: '1px',
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    gap: spacing.md,
    justifyContent: 'space-between',
    minBlockSize: { default: null, [media.belowMedium]: '56px' },
    paddingBlockEnd: {
      default: `calc(${spacing.lg} - ${HEADLINE_REACH})`,
      [media.belowMedium]: spacing.xs,
    },
    paddingBlockStart: {
      default: `calc(${spacing.xl} - ${HEADLINE_REACH})`,
      [media.belowMedium]: spacing.xs,
    },
    paddingInline: spacing.xl,
  },
  // Full screen the headline shares a 56dp row with the close button, so it
  // takes the title role there rather than the headline one. It is drawn
  // after whatever else the header holds, the close button among it, and
  // before the actions, and it takes the room between them, so its text
  // starts beside the close button.
  //
  // It is the part of that row that gives way. As a flex item it would
  // otherwise keep its longest word's width as its least one, so a single
  // long word, which a German compound easily is, pushed the close button
  // off the screen; the headline now shrinks and breaks that word instead,
  // and the button keeps its size and its place.
  title: {
    boxSizing: 'border-box',
    color: colors.onSurface,
    flexGrow: { default: null, [media.belowMedium]: 1 },
    fontFamily: {
      default: typography.headlineSmallFont,
      [media.belowMedium]: typography.titleLargeFont,
    },
    fontSize: {
      default: typography.headlineSmallSize,
      [media.belowMedium]: typography.titleLargeSize,
    },
    fontWeight: {
      default: typography.headlineSmallWeight,
      [media.belowMedium]: typography.titleLargeWeight,
    },
    letterSpacing: {
      default: typography.headlineSmallTracking,
      [media.belowMedium]: typography.titleLargeTracking,
    },
    lineHeight: {
      default: typography.headlineSmallLineHeight,
      [media.belowMedium]: typography.titleLargeLineHeight,
    },
    margin: 0,
    minInlineSize: 0,
    order: { default: null, [media.belowMedium]: 1 },
    overflowWrap: 'anywhere',
  },
})

// The basic dialog at every width, for an alert dialog. Each entry is the
// above-breakpoint value of every property its namesake in `styles` changes
// below the breakpoint, laid over that namesake, so a property it leaves out
// is the same in both presentations already. A value changed above the
// breakpoint there has to change here too, which `index.test.tsx` checks by
// comparing an alert dialog on a phone with any dialog on a desktop.
const basic = stylex.create({
  body: {
    marginBlockEnd: { ':last-child': 0, default: `-${RING_ROOM}` },
    marginBlockStart: { ':first-child': 0, default: `-${RING_ROOM}` },
    paddingBlockStart: { ':first-child': spacing.xl, default: RING_ROOM },
  },
  centre: {
    padding: spacing.xl,
  },
  container: {
    animationName: scaleIn,
    blockSize: 'auto',
    borderRadius: radii.xl,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    maxInlineSize: '560px',
    minInlineSize: '280px',
    paddingBlockEnd: null,
    paddingBlockStart: null,
    paddingLeft: null,
    paddingRight: null,
  },
  footer: {
    borderBlockStartStyle: 'none',
    minBlockSize: null,
    paddingBlockEnd: spacing.xl,
    paddingBlockStart: spacing.xl,
  },
  headed: {
    paddingBlock: HEADLINE_REACH,
  },
  header: {
    borderBlockEndStyle: 'none',
    minBlockSize: null,
    paddingBlockEnd: `calc(${spacing.lg} - ${HEADLINE_REACH})`,
    paddingBlockStart: `calc(${spacing.xl} - ${HEADLINE_REACH})`,
  },
  title: {
    flexGrow: null,
    fontFamily: typography.headlineSmallFont,
    fontSize: typography.headlineSmallSize,
    fontWeight: typography.headlineSmallWeight,
    letterSpacing: typography.headlineSmallTracking,
    lineHeight: typography.headlineSmallLineHeight,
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
 * A modal dialog centred over the page, and the same dialog filling the
 * window below the medium breakpoint — the dialogs page's basic and
 * full-screen dialogs, paired by window size as the page pairs them. An
 * alert dialog stays the basic one at every width. Open state is React
 * Aria's: pass `isOpen` with `onOpenChange` to control it, or
 * `defaultOpen` to let it keep its own.
 *
 * Composed rather than configured by props, as `Sheet` is, since a dialog's
 * header, body and actions all take arbitrary content — the parts are
 * `Dialog.Content`, `Dialog.Header`, `Dialog.Title`, `Dialog.Body` and
 * `Dialog.Footer`. A `Button` or `IconButton` placed directly inside
 * `Dialog` opens it, and one given `slot="close"` anywhere inside the
 * content closes it; neither needs a part of its own.
 *
 * Full screen, the header leads with its close button and ends in the
 * footer's actions, and there is no action bar: the full-screen dialog's
 * dismissive action is its close button, and its confirming one a text
 * button at the header's trailing end. A dialog that fills a phone's window
 * therefore gives its footer the confirming action alone, as below; a Cancel
 * beside it would be drawn in the header too.
 *
 * ```tsx
 * <Dialog>
 *   <Button>Open dialog</Button>
 *   <Dialog.Content>
 *     <Dialog.Header>
 *       <Dialog.Title>Headline</Dialog.Title>
 *       <IconButton aria-label="Close" slot="close">
 *         <CloseIcon />
 *       </IconButton>
 *     </Dialog.Header>
 *     <Dialog.Body>Supporting text</Dialog.Body>
 *     <Dialog.Footer>
 *       <Button onPress={confirm} slot="close" variant="text">
 *         Confirm
 *       </Button>
 *     </Dialog.Footer>
 *   </Dialog.Content>
 * </Dialog>
 * ```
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
  const scrollStop = useScrollStop(ref, {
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
      {...scrollStop}
      id={id}
      {...props}
      ref={merged}
      {...mergeStyles(
        stylex.props(styles.body, isBasic && basic.body, overlay.modalBodyRing),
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
 * dialog the basic one below the medium breakpoint, centred and sized to its
 * content, where a dialog of the default role fills the window. Its
 * `Dialog.Body` is its description, so the message is read out with the
 * title; an `aria-describedby` of the call site's own names another.
 *
 * A press on the scrim closes the dialog unless `isDismissable` says
 * otherwise, which is the same default `Sheet` takes and the reverse of
 * React Aria's own. Escape is a separate prop, `isKeyboardDismissDisabled`,
 * and `isDismissable` says nothing about it — so a dialog that has to be
 * answered from one of its actions, as an alert dialog usually does, turns
 * off both.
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
  // The element with the dialog role, where focus is placed as it opens.
  const dialog = useRef<HTMLElement>(null)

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
                      ref={dialog}
                      {...stylex.props(overlay.modalDialog)}
                    >
                      {(renderProps) => (
                        <PanelFocus alert={isBasic} dialog={dialog}>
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
 * `Dialog.Header`, where the page's full-screen dialog has its confirming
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
   * and this says nothing about it — an alert dialog, which has to be
   * answered from one of its actions, turns off both.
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
