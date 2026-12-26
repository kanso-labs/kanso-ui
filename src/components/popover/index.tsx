'use client'

import type { ComponentProps, ReactNode, RefAttributes, RefObject } from 'react'
import type {
  ClassNameOrFunction,
  DialogProps,
  DialogTriggerProps,
  HeadingProps,
  OverlayArrowRenderProps,
  PopoverRenderProps,
  StyleOrFunction,
  TextProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useFocusVisible, useInteractOutside } from 'react-aria'
import {
  ButtonContext,
  DEFAULT_SLOT,
  Dialog,
  DialogContext,
  DialogTrigger,
  Heading,
  HeadingContext,
  OverlayArrow,
  OverlayTriggerStateContext,
  PreviewTrigger,
  PopoverContext as RACPopoverContext,
  Text,
  TextContext,
  useSlottedContext,
} from 'react-aria-components'

import type { OverlayAlign, OverlaySide } from '../../styles/overlay'

import { OverlayScope } from '../../overlay'
import { Popup } from '../../overlay/popup'
import { mergeRefs } from '../../render/ref'
import { mergeStatefulStyles, mergeStyles } from '../../styles/merge'
import { overlay, placementOf, popupOrigin } from '../../styles/overlay'
import {
  colors,
  shadows,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'

// Windows High Contrast and the rest of the forced-colours modes, spelled
// here for the reason src/styles/overlay.ts gives.
const FORCED_COLORS = '@media (forced-colors: active)'

// The gap between the anchor and the panel, matching `spacing.sm`'s default.
// A number rather than the token, because React Aria computes the position in
// JavaScript and so cannot read a CSS custom property — this is the one place
// in the component where a step of the spacing scale is spelled out. React
// Aria's own default is 8 as well, but the value is this component's decision
// rather than an inherited one.
const DEFAULT_SIDE_OFFSET = 8

// The arrow's square, before it is turned 45° into a diamond: 14px, with a
// 2px corner, as the design draws it. Half of it sits under the panel's edge
// and half outside, so what shows is a point reaching out from the panel.
const ARROW_SIZE = 14

// How far the arrow's point reaches past the panel's edge: half the turned
// square's diagonal, less what its 2px corner rounds off. The panel moves
// this much further from its trigger, so `sideOffset` stays the gap between
// the trigger and the arrow's point rather than the arrow eating into it.
// React Aria places the panel in JavaScript, so this is a number for the
// same reason `DEFAULT_SIDE_OFFSET` is.
const ARROW_REACH = 9

// How close the arrow's centre may come to either end of the panel's edge,
// past its own half width, when the panel shifts along its side to fit the
// viewport. Enough for the diamond to stay clear of the panel's corner as
// long as that corner is `radii.md`'s 12px or less; a scheme rounding it
// further lets the point reach onto the curve. A number for the same reason
// as the two above: React Aria clamps the arrow in JavaScript.
const ARROW_INSET = 16

// How far past its box the arrow's clip reaches on the three sides away
// from the panel, so its shadow shows there whole: the default elevation's
// largest offset and blur together come to 28px, and a scheme's own shadow
// has room beyond that.
const ARROW_SHADOW_ROOM = '40px'

// The surface and its entry are the overlay module's, shared with every
// anchored overlay; what is here is Popover's own — its inset, its two
// widths, the type of its title and description, and where the dialog's
// focus ring is drawn.
//
// Popover has no page of its own, so the inset and the type follow the rich
// tooltip, the nearest thing the Material Design pages draw: a plain rounded
// panel offset from its anchor, with no caret drawn between the two, holding
// a subhead over supporting text.
//
// The arrow is a deliberate departure from that page, and opt-in: a panel
// that has opened on its own, beside a control the reader did not press —
// a hint pointing out where something now lives — has to say which control
// it belongs to, and the gap alone does not. A panel the reader opened has
// no such question, so the default stays the rich tooltip's plain panel.
// `WithArrow` in the stories shows it on each side.
//
// React Aria's popover is two elements — the positioned panel and the dialog
// inside it — so the styles are split the same way: the surface, `content`,
// a size and the dialog's focus ring on the panel, the dialog style on the
// element that carries the role.
const styles = stylex.create({
  // The element React Aria positions: a square on the panel's edge, centred
  // on it by the margin on the side it sits, and along it by React Aria,
  // which points it at the middle of the trigger and keeps it inside the
  // panel when the panel shifts. Behind the panel's contents, with a
  // negative layer inside the panel's own stacking context, so the half
  // under the panel covers its edge — the border under forced colours
  // included — and never a word of what the panel holds.
  //
  // It takes the panel's fill rather than naming the surface role again, so
  // a panel restyled from the call site carries its arrow with it — its
  // background colour, that is: a background image the call site puts on
  // the panel stays on the panel, since an `inherit` image would draw the
  // whole picture again inside the point.
  //
  // Each side's style below also clips the arrow at the panel's edge, so
  // the half under the panel, and the shadow it casts there, are never
  // drawn: the diamond covers the panel's edge from outside it, and its
  // shadow falls round the point and nowhere on the surface.
  //
  // The square itself paints none of that colour: it holds it only for the
  // diamond to inherit. Its padding takes the whole square and its
  // background is clipped to the empty content box, since a painted square
  // showed round the point wherever the diamond's shadow fell across it.
  arrow: {
    backgroundClip: 'content-box',
    backgroundColor: 'inherit',
    blockSize: ARROW_SIZE,
    boxSizing: 'border-box',
    inlineSize: ARROW_SIZE,
    padding: ARROW_SIZE / 2,
    pointerEvents: 'none',
    zIndex: -1,
  },
  // Centred on the edge it sits on. React Aria sets that side to 100%,
  // which puts the square wholly outside the panel; half its size back
  // puts its centre on the edge.
  arrowBottom: {
    clipPath: `inset(-${ARROW_SHADOW_ROOM} -${ARROW_SHADOW_ROOM} 50% -${ARROW_SHADOW_ROOM})`,
    marginBottom: -ARROW_SIZE / 2,
  },
  // The diamond itself, a child turned 45° because React Aria sets the
  // arrow element's own `transform` inline, to centre it along the edge.
  //
  // It casts the panel's own shadow, the same token, so the point is edged
  // the way the rest of the panel is — without it the point is the one part
  // of the outline with nothing round it, and all but vanishes against a
  // ground near the surface's colour. The token rather than a `drop-shadow`
  // filter on the panel, because a scheme's shadow can be anything a
  // `box-shadow` can: a hard offset, a glow, a 1px ring drawn with spread,
  // none of which a filter can repeat. The shadow turns with the diamond, so
  // its offset falls 45° round from the panel's, which a soft shadow hides
  // and a hard one shows as the point's shadow falling straight down.
  //
  // Under forced colours the panel's edge is a `CanvasText` border, which
  // the diamond covers where it crosses; the two edges of the diamond that
  // face away from the panel take the same border, so the outline runs out
  // round the point and back. Which two those are depends on the side, so
  // each placement below names them.
  arrowDiamond: {
    backgroundColor: 'inherit',
    borderColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderRadius: 2,
    borderStyle: 'none',
    borderWidth: { default: null, [FORCED_COLORS]: '1px' },
    boxShadow: shadows.elevation2,
    boxSizing: 'border-box',
    display: 'block',
    inset: 0,
    position: 'absolute',
    transform: 'rotate(45deg)',
  },
  // A panel with an arrow lets it out past its edge: the surface's own
  // `overflowY` would clip the point, which sits outside the box. The
  // scrolling moves to the dialog inside, which the panel lays out as a
  // column so the dialog can shrink to the height React Aria leaves and
  // scroll the rest. The inset moves with it — see `dialogScroller`.
  arrowed: {
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'visible',
    paddingBlockEnd: 0,
    paddingBlockStart: 0,
    paddingInline: 0,
  },
  // Turned clockwise, the square's top left corner becomes the point above
  // and the rest follow round: its top and left edges meet at the top, its
  // right and bottom ones at the bottom, and so on.
  arrowEdgesBottom: {
    borderBottomStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderRightStyle: { default: null, [FORCED_COLORS]: 'solid' },
  },
  arrowEdgesLeft: {
    borderBottomStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderLeftStyle: { default: null, [FORCED_COLORS]: 'solid' },
  },
  arrowEdgesRight: {
    borderRightStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderTopStyle: { default: null, [FORCED_COLORS]: 'solid' },
  },
  arrowEdgesTop: {
    borderLeftStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderTopStyle: { default: null, [FORCED_COLORS]: 'solid' },
  },
  arrowLeft: {
    clipPath: `inset(-${ARROW_SHADOW_ROOM} -${ARROW_SHADOW_ROOM} -${ARROW_SHADOW_ROOM} 50%)`,
    marginLeft: -ARROW_SIZE / 2,
  },
  arrowRight: {
    clipPath: `inset(-${ARROW_SHADOW_ROOM} 50% -${ARROW_SHADOW_ROOM} -${ARROW_SHADOW_ROOM})`,
    marginRight: -ARROW_SIZE / 2,
  },
  arrowTop: {
    clipPath: `inset(50% -${ARROW_SHADOW_ROOM} -${ARROW_SHADOW_ROOM} -${ARROW_SHADOW_ROOM})`,
    marginTop: -ARROW_SIZE / 2,
  },
  // The rich tooltip's inset: 12 above, 8 below and 16 at the sides. The
  // surface leaves it out, since a menu's items run to its edges.
  content: {
    paddingBlockEnd: spacing.sm,
    paddingBlockStart: spacing.md,
    paddingInline: spacing.lg,
  },
  description: {
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
    fontFamily: typography.bodyMediumFont,
    fontSize: typography.bodyMediumSize,
    fontWeight: typography.bodyMediumWeight,
    letterSpacing: typography.bodyMediumTracking,
    lineHeight: typography.bodyMediumLineHeight,
    margin: 0,
  },
  // The dialog draws no ring of its own: the panel draws it, below.
  dialog: {
    outlineStyle: 'none',
  },
  // The ring a focused dialog shows, drawn on the panel around it. The
  // dialog sits inside the panel's inset, so `focus.ring` on the dialog drew
  // a square box tight against the text, well inside the panel's rounded
  // edge; and since the inset is 12 above, 8 below and 16 at the sides, no
  // one offset from the dialog reaches that edge. So the panel draws it when
  // the dialog directly inside it holds focus from a keyboard — a button
  // inside the dialog draws its own — with its outer edge on the panel's
  // edge and following its corner. Inside rather than 2px out, so the ring
  // is the panel's boundary rather than a second one floating off it.
  //
  // Applied only while React Aria reads the input in use as other than a
  // pointer — see `PopoverContent`. The panel focuses its dialog as it opens, and
  // Chromium matches that programmatic focus to `:focus-visible` whatever
  // opened the panel, so the pseudo-class alone drew the ring on a panel a
  // pointer opened.
  dialogRing: {
    outlineColor: colors.secondary,
    outlineOffset: '-3px',
    outlineStyle: {
      ':has(> [role="dialog"]:focus-visible)': 'solid',
      default: 'none',
    },
    outlineWidth: '3px',
  },
  // The dialog as the scroller, in a panel with an arrow — see `arrowed`.
  // `minBlockSize: 0` is what lets a flex item shrink below its contents;
  // the overscroll rule is the surface's, moved with the scrolling.
  //
  // It takes the panel's inset too, `content`'s, so the scrollport takes
  // the inset in as the panel's did. Left on the panel, the dialog's
  // scrollport was its own edge, and a control flush with it — a button
  // closing the panel, the usual last child — had its focus ring clipped
  // on three sides.
  //
  // It fills the panel exactly, so it takes the panel's corner as well: a
  // classic scrollbar drawn square at its edge would otherwise stand past
  // the panel's rounded corners.
  dialogScroller: {
    borderRadius: 'inherit',
    minBlockSize: 0,
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    paddingBlockEnd: spacing.sm,
    paddingBlockStart: spacing.md,
    paddingInline: spacing.lg,
  },
  // The width belongs to the size rather than to the surface, the same split
  // Sheet makes: StyleX merges a property whole, so one unconditional
  // `maxInlineSize` on the shared style would be replaced outright by
  // whichever size applied after it. Capped at the viewport as well, so a
  // panel wider than the screen is narrowed rather than clipped by it.
  md: { maxInlineSize: 'min(320px, 100vw)' },
  sm: { maxInlineSize: 'min(240px, 100vw)' },
  // The rich tooltip's subhead: title-small, in the same on surface variant
  // as the supporting text under it.
  title: {
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
    fontFamily: typography.titleSmallFont,
    fontSize: typography.titleSmallSize,
    fontWeight: typography.titleSmallWeight,
    letterSpacing: typography.titleSmallTracking,
    lineHeight: typography.titleSmallLineHeight,
    margin: 0,
  },
})

// How long a pointer rests on the trigger before a hovered popover opens,
// and how long it has to leave before it closes. React Aria's own defaults,
// spelled out because they are the whole feel of a hover trigger and worth
// finding in the component rather than in a changelog.
const DEFAULT_HOVER_DELAY = 600
const DEFAULT_HOVER_CLOSE_DELAY = 200

// The overlay module's, since which side a surface opens on is the same
// question for every anchored overlay. Aliased rather than re-declared so
// the names a call site imports stay this component's.
type PopoverAlign = OverlayAlign

type PopoverSide = OverlaySide

type PopoverSize = 'md' | 'sm'

// `size` and `modal` are declared on the root, where a reader expects to set
// the shape of the whole popover, but it is `Popover.Content` that has to
// apply them. Through context rather than making the call site repeat them —
// the same arrangement Sheet uses, and worth keeping identical between the
// two panels a consumer is most likely to reach for in the same afternoon.
const PopoverContext = createContext<{ modal: boolean; size: PopoverSize }>({
  modal: false,
  size: 'md',
})

// React Aria points a dialog's `aria-describedby` at its description slot
// only for an alert dialog, on the grounds that an ordinary dialog's content
// is read anyway. A popover's description names what the panel is for, so it
// is pointed at here: each description reports the id it renders while it is
// mounted, and the dialog follows those ids, since an `aria-describedby` with
// nothing at the other end is an invalid reference rather than a harmless one.
// The id is the one the element carries, a call site's own included, and each
// description has one of its own, so a second description adds its id rather
// than sharing the first's, and unmounting either leaves the other.
const DescriptionContext = createContext<(id: string) => () => void>(
  () => () => {},
)

// The same for the title, which the non-modal panel names itself by — see
// PanelDialog. React Aria's own Dialog finds its title by looking for it;
// the panel here is told it is there.
const TitleContext = createContext<() => () => void>(() => () => {})

// The text slot the description fills, with the default beside it so a
// plain `Text` still renders. Hoisted, since it never changes.
const TEXT_SLOTS = {
  slots: { [DEFAULT_SLOT]: {}, description: {} },
}

type PopoverProps = Omit<DialogTriggerProps, 'children'> & {
  children?: ReactNode
  /**
   * How long the pointer has to leave a hovered popover before it closes, in
   * milliseconds. Ignored by a pressed one.
   * @default 200
   */
  closeDelay?: number
  /**
   * How long the pointer has to rest on the trigger before a hovered popover
   * opens, in milliseconds. Ignored by a pressed one.
   * @default 600
   */
  delay?: number
  /**
   * Blocks the page behind the panel while it is open, as a dialog would.
   * Off by default: a popover leaves the page interactive, which is the
   * difference from `Sheet`.
   * @default false
   */
  modal?: boolean
  /**
   * Panel width: `sm` caps at 240px, `md` at 320px. Either way the panel is
   * only as wide as its contents, and never wider than the viewport.
   * @default 'md'
   */
  size?: PopoverSize
  /**
   * What opens the panel: a press, or a pointer resting on the trigger.
   * `hover` is the tooltips page's rich tooltip — it opens on hover, focus
   * or a long press, and stays open while the pointer is inside it, so the
   * panel's own buttons and links can be reached.
   * @default 'press'
   */
  trigger?: PopoverTrigger
}

type PopoverTrigger = 'hover' | 'press'

/**
 * The element that carries the dialog role in a non-modal popover: what
 * React Aria's `Dialog` gives a modal one — the role, the name from the
 * title, the description, and the close slot — without the two things that
 * make `Dialog` a modal's.
 *
 * `Dialog` moves focus into itself as it mounts, whatever opened it, and
 * holds focus inside the overlay until it closes. A hover popover therefore
 * took focus from wherever the reader was typing the moment a pointer
 * rested on its trigger, and Tab in an open popover went round its own
 * controls forever, though the page behind a non-modal popover is meant to
 * stay in reach. Here a pressed popover still takes focus as it opens, since
 * a press asked for the panel, but a hovered one leaves it where it is, and
 * Tab past the panel's last control carries on from the trigger in the
 * page. React Aria's popover sees a dialog inside it and so adds no role or
 * focus handling of its own.
 */
function PanelDialog({
  'aria-labelledby': labelledBy,
  children,
  id,
  onPressWithin,
  // React Aria's render prop is the one part of a dialog's props this
  // element cannot honour, being an element of its own rather than React
  // Aria's; left out rather than spread onto the DOM.
  render: _render,
  scrolls,
  slot,
  ...props
}: Omit<
  PopoverContentProps,
  | 'align'
  | 'alignOffset'
  | 'arrow'
  | 'className'
  | 'container'
  | 'side'
  | 'sideOffset'
  | 'style'
  | 'triggerRef'
> & {
  /**
   * Called when a press starts anywhere inside the panel in React's tree,
   * which takes in what an overlay opened from the panel draws elsewhere in
   * the document — see `PopoverContent`.
   */
  onPressWithin: () => void
  /** Whether the dialog scrolls rather than the panel — see `arrowed`. */
  scrolls: boolean
}) {
  const ref = useRef<HTMLElement>(null)
  const state = useContext(OverlayTriggerStateContext)
  // What the trigger hands its overlay: the id the trigger's
  // `aria-controls` points at, and the trigger itself as the name of a
  // panel with no title. A hover trigger hands nothing, and is a hover
  // trigger for exactly that reason.
  const trigger = triggerOf(useContext(DialogContext))
  const pressed = trigger !== undefined

  const titleId = useId()
  const [titled, setTitled] = useState(false)
  const registerTitle = useCallback(() => {
    setTitled(true)
    return () => {
      setTitled(false)
    }
  }, [])
  const headings = useMemo(
    () => ({
      slots: { [DEFAULT_SLOT]: {}, title: { id: titleId, level: 2 } },
    }),
    [titleId],
  )
  const buttons = useMemo(
    () => ({
      slots: {
        close: {
          onPress: () => {
            state?.close()
          },
        },
        [DEFAULT_SLOT]: {},
      },
    }),
    [state],
  )

  useEffect(() => {
    const element = ref.current
    if (
      pressed &&
      element !== null &&
      !element.contains(document.activeElement)
    ) {
      element.focus({ preventScroll: true })
    }
  }, [pressed])

  return (
    // A section with the role, as React Aria's own dialog is: a `<dialog>`
    // element brings the browser's own positioning, border, padding and top
    // layer, all of which the panel around it already decides.
    <section
      {...props}
      aria-labelledby={labelledBy ?? (titled ? titleId : trigger?.labelledBy)}
      id={id ?? trigger?.id}
      onPointerDownCapture={onPressWithin}
      ref={ref}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `<dialog>` element would bring the browser's own positioning and top layer, which the panel around it already decides
      role="dialog"
      slot={slot ?? undefined}
      tabIndex={-1}
      {...stylex.props(
        overlay.popupDialog,
        styles.dialog,
        scrolls && styles.dialogScroller,
      )}
    >
      <HeadingContext value={headings}>
        <TextContext value={TEXT_SLOTS}>
          <ButtonContext value={buttons}>
            <TitleContext value={registerTitle}>{children}</TitleContext>
          </ButtonContext>
        </TextContext>
      </HeadingContext>
    </section>
  )
}

/**
 * A panel anchored to the control that opened it. Open state is React Aria's:
 * pass `isOpen` with `onOpenChange` to control it, or `defaultOpen` to let it
 * keep its own.
 *
 * Non-modal by design — the page behind stays scrollable and clickable, which
 * is the difference from `Sheet`. Pass `modal` to change that. Escape, a press
 * anywhere outside the panel and a button given `slot="close"` close it, and
 * a press on its trigger toggles it. Inside a dialog, a press on the scrim
 * closes the popover first and the dialog on the next, as a menu does.
 *
 * Composed rather than configured by props, because a popover's contents are
 * arbitrary — the parts are `Popover.Content`, `Popover.Title`, and
 * `Popover.Description`. A `Button` or `IconButton` placed directly inside
 * `Popover` opens it, and one given `slot="close"` inside the content closes
 * it; neither needs a part of its own. Where the panel sits against its
 * trigger is `Popover.Content`'s `side` and `align`.
 *
 * ```tsx
 * <Popover>
 *   <Button>Open</Button>
 *   <Popover.Content side="end">
 *     <Popover.Title>Headline</Popover.Title>
 *     <Popover.Description>Supporting line</Popover.Description>
 *     <Button slot="close" variant="text">
 *       Dismiss
 *     </Button>
 *   </Popover.Content>
 * </Popover>
 * ```
 */
function Popover({
  children,
  closeDelay = DEFAULT_HOVER_CLOSE_DELAY,
  delay = DEFAULT_HOVER_DELAY,
  modal = false,
  size = 'md',
  trigger = 'press',
  ...props
}: PopoverProps) {
  // A hovered popover is React Aria's preview trigger, which is a different
  // element around the same parts rather than a mode of the pressed one: it
  // opens from hover, focus or a long press, and it is always non-modal,
  // since a panel that blocked the page while the pointer merely rested on
  // something would be a trap. `modal` is ignored there rather than
  // refused, so the content draws the non-modal panel whatever it says.
  const context = useMemo(
    () => ({ modal: modal && trigger !== 'hover', size }),
    [modal, size, trigger],
  )

  if (trigger === 'hover') {
    return (
      <PopoverContext value={context}>
        <PreviewTrigger closeDelay={closeDelay} delay={delay} {...props}>
          {children}
        </PreviewTrigger>
      </PopoverContext>
    )
  }

  return (
    <PopoverContext value={context}>
      <DialogTrigger {...props}>{children}</DialogTrigger>
    </PopoverContext>
  )
}

/**
 * The panel itself. Everything the popover shows goes in here; the trigger
 * stays outside it, since the trigger lives in the page while this is
 * portalled out to the end of the body.
 *
 * Placement is React Aria's anchor positioning, so the panel flips to the
 * opposite side and shifts along the edge of the viewport on its own rather
 * than being clipped by it.
 */
function PopoverContent({
  align = 'center',
  alignOffset,
  arrow = false,
  children,
  className,
  container,
  ref,
  side = 'bottom',
  sideOffset = DEFAULT_SIDE_OFFSET,
  style,
  triggerRef,
  ...props
}: PopoverContentProps & RefAttributes<HTMLElement>) {
  const { modal, size } = useContext(PopoverContext)
  const state = useContext(OverlayTriggerStateContext)
  // The trigger React Aria hands its popover, for a content part given no
  // `triggerRef` of its own.
  const handed = useSlottedContext(RACPopoverContext)?.triggerRef

  // A non-modal popover is one React Aria closes on blur alone: a press on
  // blank page left it open, and a press on its own trigger closed it as
  // focus left the panel and opened it again on the same press. Here a
  // press anywhere outside the panel closes it, and a press on the trigger
  // is left to the trigger, which toggles it.
  //
  // What an overlay opened from inside the panel draws — a select's list, a
  // menu — is portalled elsewhere in the document, so a press there is
  // outside the panel's element though it is within the panel's tree. React
  // carries the press up that tree, and the panel marks it as within before
  // the press ends; the outside press is read on its end, so the mark is
  // there to read. Each press outside clears it as it starts.
  const panel = useRef<HTMLElement>(null)
  const merged = useMemo(() => mergeRefs(panel, ref ?? undefined), [ref])
  const pressedWithin = useRef(false)
  const markPressWithin = useCallback(() => {
    pressedWithin.current = true
  }, [])
  // The two refs the trigger may come through, kept where a callback can
  // read them at the moment of a press rather than as dependencies, which a
  // ref is not.
  const triggers = useRef({ handed, own: triggerRef })
  useEffect(() => {
    triggers.current = { handed, own: triggerRef }
  })
  const isOutsideTrigger = useCallback((element: Element) => {
    const { handed: fromTrigger, own } = triggers.current
    const trigger = own?.current ?? fromTrigger?.current
    return !(trigger?.contains(element) ?? false)
  }, [])
  useInteractOutside({
    isDisabled: modal || !state?.isOpen,
    onInteractOutside: (event) => {
      if (pressedWithin.current) {
        pressedWithin.current = false
        return
      }
      if (event.target instanceof Element && !isOutsideTrigger(event.target)) {
        return
      }
      state?.close()
    },
    onInteractOutsideStart: () => {
      pressedWithin.current = false
    },
    ref: panel,
  })

  // The ids of the descriptions mounted in the panel, one entry per
  // description, in the order they mounted.
  const [descriptions, setDescriptions] = useState<readonly string[]>([])
  const registerDescription = useCallback((id: string) => {
    setDescriptions((ids) => [...ids, id])
    return () => {
      setDescriptions((ids) => {
        const at = ids.indexOf(id)
        return at === -1 ? ids : [...ids.slice(0, at), ...ids.slice(at + 1)]
      })
    }
  }, [])
  const describedBy =
    descriptions.length > 0 ? [...new Set(descriptions)].join(' ') : undefined

  // Whether React Aria reads the input in use as anything but a pointer: a
  // press on the trigger reads as one, Enter on it as a keyboard. The ring
  // waits on this as well as on the dialog's `:focus-visible`, which the
  // browser matches to the focus the panel moves into its dialog however it
  // was opened. React Aria takes an input it has not seen yet for a
  // keyboard, as it does for every ring it draws, so a panel open before
  // anything was pressed still shows the ring.
  const { isFocusVisible } = useFocusVisible()

  return (
    <OverlayScope>
      <Popup
        arrowBoundaryOffset={arrow ? ARROW_INSET : undefined}
        crossOffset={alignOffset}
        isNonModal={!modal}
        offset={arrow ? sideOffset + ARROW_REACH : sideOffset}
        placement={placementOf(side, align)}
        // The surface, where the call site's class and style land, rather than
        // the dialog inside it, which takes the rest of the props.
        ref={merged}
        // Focus leaving for the trigger closes nothing: the trigger's own
        // press toggles the panel, and closing it first reopened it.
        shouldCloseOnInteractOutside={modal ? undefined : isOutsideTrigger}
        triggerRef={triggerRef}
        // oxlint-disable-next-line typescript/no-deprecated -- its replacement, UNSAFE_PortalProvider, is not exported by react-aria-components
        UNSTABLE_portalContainer={container}
        {...mergeStatefulStyles(
          (render: PopoverRenderProps) =>
            stylex.props(
              overlay.popup,
              styles.content,
              isFocusVisible && styles.dialogRing,
              arrow && styles.arrowed,
              styles[size],
              popupOrigin(render.placement),
              render.isExiting && overlay.popupExiting,
            ),
          { className, style },
        )}
      >
        {modal ? (
          <Dialog
            aria-describedby={describedBy}
            {...props}
            {...stylex.props(
              overlay.popupDialog,
              styles.dialog,
              arrow && styles.dialogScroller,
            )}
          >
            <DescriptionContext value={registerDescription}>
              {children}
            </DescriptionContext>
          </Dialog>
        ) : (
          <PanelDialog
            aria-describedby={describedBy}
            onPressWithin={markPressWithin}
            scrolls={arrow}
            {...props}
          >
            <DescriptionContext value={registerDescription}>
              {children}
            </DescriptionContext>
          </PanelDialog>
        )}
        {arrow && <PanelArrow />}
      </Popup>
    </OverlayScope>
  )
}

/**
 * Supporting copy under the title. The panel's `aria-describedby` points at
 * it — see DescriptionContext for why that is this component's doing.
 */
function PopoverDescription(
  props: PopoverDescriptionProps & RefAttributes<HTMLElement>,
) {
  const register = useContext(DescriptionContext)
  const generated = useId()
  const id = props.id ?? generated

  useEffect(() => register(id), [id, register])

  return (
    <Text
      slot="description"
      {...props}
      id={id}
      {...mergeStyles(stylex.props(styles.description), props)}
    />
  )
}

/**
 * Names the popover. Rendered through React Aria's title slot, which is what
 * points the panel's `aria-labelledby` at it — a popover without one announces
 * itself unnamed.
 */
function PopoverTitle(
  props: PopoverTitleProps & RefAttributes<HTMLHeadingElement>,
) {
  const register = useContext(TitleContext)

  useEffect(() => register(), [register])

  return (
    <Heading
      slot="title"
      {...props}
      {...mergeStyles(stylex.props(styles.title), props)}
    />
  )
}

// The two styles each side of the panel takes: the margin that centres the
// arrow on that edge, and the two edges of the diamond facing away from it.
// Keyed on the side React Aria reports, which is always a physical one, so
// `start` and `end` arrive here already turned over for a right-to-left
// locale, and a panel that flipped to the other side brings its arrow round
// with it.
const ARROW_SIDES = {
  bottom: [styles.arrowBottom, styles.arrowEdgesTop],
  left: [styles.arrowLeft, styles.arrowEdgesRight],
  right: [styles.arrowRight, styles.arrowEdgesLeft],
  top: [styles.arrowTop, styles.arrowEdgesBottom],
} as const

// The arrow's two elements, styled by the side React Aria reports. Hoisted,
// since none of them closes over anything.
function arrowClassName({ placement }: OverlayArrowRenderProps) {
  return stylex.props(styles.arrow, arrowSideOf(placement)?.[0]).className ?? ''
}

function arrowDiamond({ placement }: OverlayArrowRenderProps) {
  return (
    <span {...stylex.props(styles.arrowDiamond, arrowSideOf(placement)?.[1])} />
  )
}

// `center` is what React Aria reports for an anchor it could not place
// beside, where the panel covers the trigger and there is nothing to point
// at, so the arrow takes no side and stays behind the panel.
function arrowSideOf(placement: OverlayArrowRenderProps['placement']) {
  return placement === null || placement === 'center'
    ? undefined
    : ARROW_SIDES[placement]
}

// React Aria forwards only the labelling `aria-*` props, so the one that
// hides the arrow goes on through its render function, onto the element it
// would have rendered anyway.
function hiddenArrow(props: ComponentProps<'div'>) {
  return <div {...props} aria-hidden />
}

/**
 * The point on the panel's edge that marks which control it belongs to.
 * React Aria's `OverlayArrow`, which reads the panel's placement and its
 * position along the edge from the popover around it. Hidden from
 * assistive technology: the panel is already tied to its trigger, and the
 * point says nothing more.
 */
function PanelArrow() {
  return (
    <OverlayArrow className={arrowClassName} render={hiddenArrow}>
      {arrowDiamond}
    </OverlayArrow>
  )
}

/**
 * What a pressed trigger hands the overlay it opens: the id its
 * `aria-controls` points at, and its own id to name a panel with no title.
 * Read field by field, since the context's type also admits a slotted
 * value; a hover trigger hands nothing.
 */
function triggerOf(context: unknown) {
  if (typeof context !== 'object' || context === null || 'slots' in context) {
    return undefined
  }
  return {
    id:
      'id' in context && typeof context.id === 'string'
        ? context.id
        : undefined,
    labelledBy:
      'aria-labelledby' in context &&
      typeof context['aria-labelledby'] === 'string'
        ? context['aria-labelledby']
        : undefined,
  }
}

Popover.Content = PopoverContent
Popover.Description = PopoverDescription
Popover.Title = PopoverTitle

// The dialog's own props, plus the four that place the panel and its
// styling. Those belong to the positioned panel rather than to the dialog,
// but a call site has no reason to know there are two elements — `className`
// and `style` reach the panel, which is the one worth restyling, and
// everything else lands on the dialog.
type PopoverContentProps = Omit<
  DialogProps,
  'children' | 'className' | 'style'
> & {
  /**
   * Where the panel sits along the side it opens on.
   * @default 'center'
   */
  align?: PopoverAlign
  /** Moves the panel along that side, in pixels. */
  alignOffset?: number
  /**
   * Draws a point on the panel's edge, aimed at the middle of the trigger.
   * It follows the side the panel ends up on, flipped or turned over for a
   * right-to-left locale, and slides along the edge when the panel shifts
   * to fit the viewport. The panel moves 9px further out to make room, so
   * `sideOffset` is the gap between the trigger and the point.
   * @default false
   */
  arrow?: boolean
  children?: ReactNode
  /** A function may compute the class from the panel's render state. */
  className?: ClassNameOrFunction<PopoverRenderProps>
  /**
   * Where to portal the panel. Defaults to the container of the `ThemeScope`
   * around it, which keeps the popover on that scope's tokens, or to the end of
   * `<body>` where there is none. A subtree themed through the `themeScope`
   * class has no container of its own, so point this inside it, or the popover
   * renders outside and keeps the page's tokens.
   */
  container?: Element
  /**
   * Which side of the trigger the panel opens on. It flips to the opposite
   * side when there is no room. `start` and `end` follow the writing
   * direction, so `end` is the right in English and the left in Arabic;
   * `left` and `right` stay put in either.
   * @default 'bottom'
   */
  side?: PopoverSide
  /**
   * The gap between the trigger and the panel, or the point of its arrow
   * where it has one, in pixels.
   * @default 8
   */
  sideOffset?: number
  /** A function may compute the style from the panel's render state. */
  style?: StyleOrFunction<PopoverRenderProps>
  /**
   * An element to anchor the panel to other than the trigger that opened it.
   * Focus goes back to it as the panel closes when what had focus as the panel
   * opened, such as a menu's item, has gone from the page.
   */
  triggerRef?: RefObject<Element | null>
}

type PopoverDescriptionProps = TextProps

type PopoverTitleProps = HeadingProps

export type {
  PopoverAlign,
  PopoverContentProps,
  PopoverDescriptionProps,
  PopoverProps,
  PopoverSide,
  PopoverSize,
  PopoverTitleProps,
  PopoverTrigger,
}

export { PopoverContent, PopoverDescription, PopoverTitle }

export default Popover
