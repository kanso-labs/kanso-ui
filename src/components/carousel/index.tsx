'use client'

import type {
  FocusEvent,
  HTMLAttributes,
  ReactNode,
  RefAttributes,
} from 'react'

import * as stylex from '@stylexjs/stylex'
import {
  Children,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { CarouselLayout, Placement } from '../../carousel/arrangement'

import { arrange, GAP, placements, rests } from '../../carousel/arrangement'
import { ChevronEndGlyph } from '../../glyphs'
import { useMessages } from '../../i18n'
import { mergeRefs } from '../../render/ref'
import { focus } from '../../styles/focus'
import { mergeStyles } from '../../styles/merge'
import { radii, spacing } from '../../tokens/design.tokens.stylex'
import IconButton from '../icon-button'

// The carousel page's carousel: a row of items that scrolls on and off the
// screen, drawn in three of the page's layouts. Each has the page's 16dp of
// padding at its ends and 8dp at its top and bottom, 8dp between items and a
// 28dp corner on every item.
//
// - **Multi-browse**, the default, shows as many large items as fit at
//   `itemSize`, then a medium one and a small one, and fills its width
//   exactly; the large width gives way where the preferred one does not fit.
// - **Hero** shows one large item and one small.
// - **Uncontained** shows every item at `itemSize`, scrolling past the edge.
//
// **Items change size as they move**, as the page draws them. The first two
// layouts come to rest one item apart, and between two rests every item's
// place and width are interpolated, so an item shrinks as it leaves and
// grows as it arrives; the last rests turn the arrangement round a slot at a
// time, so every item is drawn large at one of them. The arithmetic is
// `src/carousel/arrangement.ts`.
// An item is laid out at the large width and masked down to the width it is
// drawn at, centred, with the page's corner on the mask: what it holds is
// cut at both sides rather than squeezed, as the page's masked items are.
//
// **What an item holds can see its mask.** The page shows an item's text
// once the item is wide enough to hold it, and only what the item holds
// knows where its text is, so `Carousel.Item` takes its children as a
// function too, handed the width the item is laid out at and the width
// that shows of it, as MDC-Android's masked items report their mask to a
// listener. The text can then fade or hide as the mask closes over it.
//
// **The scrolling is the browser's.** A scroller holds the items' track,
// which stays put while it scrolls, and a run of empty markers one item
// apart after it, which is what gives the scroller its length and its rests:
// each marker's end is a scroll-snap point, and a mark at the scroller's
// start is the first. Uncontained has no rests and no masks, so its items
// scroll in the track themselves, snapping to their own starts.
//
// **Two things say where an item is drawn, one over the other.** React
// writes how far it is moved and how much of it is masked from each scroll
// event, a frame or more after the browser has scrolled. Where the browser
// has `ScrollTimeline`, an animation of the same two lengths runs over what
// React wrote, with a keyframe at each rest and the scroller's own progress
// as its clock, so the items are drawn in the frame that scrolls and wait
// for no render. It is made through the Web Animations API rather than as
// CSS `animation-timeline`: the keyframes are numbers worked out from the
// carousel's width and how many items it has, which no stylesheet can hold.
// Where there is no `ScrollTimeline`, and on a server, what React wrote is
// what shows.
//
// **The animation moves two variables, not `translate` and `clip-path`.** A
// browser runs `translate` on its compositor and a scroll-driven `clip-path`
// on the main thread. Animated by name, the place ran ahead of the mask on a
// busy page, and the items slid past masks still drawn for where they had
// been, with gaps between them many times the 8dp: in Chromium with an
// animation for each, and in Firefox even with both in one. Variables, both
// run on the main thread, and there the two stay together, in WebKit as
// well. They are registered from here, as numbers so that they interpolate
// and as not inherited, so a frame of a scroll restyles the items and
// nothing they hold. StyleX registers a typed variable of its own as
// inherited. They are pixels, and numbers rather than lengths because
// Firefox applies a CSS `zoom` to a registered length more than once, which
// drew the items over each other.
//
// **It is the ARIA carousel pattern**, since React Aria has no carousel: a
// region named by `label` and described as a carousel, each item a group
// described as a slide and named by which of how many it is, and a previous
// and a next button under it, at the end. Focus moving into an item that is
// not drawn large scrolls the carousel to the nearest rest that draws it
// large, and the scroller is a tab stop while it scrolls, so the arrow keys
// move it too. Under reduced motion the scroller jumps rather than scrolling
// smoothly.
//
// Previous disables at the first rest and next at the last. A disabled
// button cannot hold focus, and the browser drops it on the page's body as
// the button holding it disables, so the next Tab started again from the
// top of the page. Focus goes to the other button instead, which is the way
// back.
//
// The page's large width is "dynamic, or user-set", and neither MDC-Android
// nor Compose has a default for it; `itemSize`'s 240 is this component's own.
// Uncontained keeps the 16dp at its end as well as its start, where the page
// gives it a leading padding alone, so its last item does not end flush
// against the edge.

/** The page's 16dp at a carousel's ends. */
const PADDING = 16

const DEFAULT_ITEM_SIZE = 240

/**
 * How far short of its end a scroll still counts as there. A rest is a
 * fraction of a pixel wherever the items' widths are, and a browser stops at
 * a pixel of its own near it: up to 1px short unzoomed, and more under a CSS
 * `zoom` below 1, whose pixels are larger. Half the gap between two items
 * covers that, and is far less than the way from one rest to the next.
 */
const END_SLACK = GAP / 2

/** How much of an item is masked off each side, in pixels without a unit. */
const INSET = '--carousel-item-inset'

/**
 * How far along the text an item is moved from where its track lays it, in
 * pixels without a unit.
 */
const SHIFT = '--carousel-item-shift'

type CarouselItemProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /**
   * What the item shows: usually an image, which the item masks. A function
   * is handed how much of the item shows, every time that changes, so text
   * the item has no room for can be hidden as the mask closes over it.
   */
  children?: ((state: CarouselItemRenderProps) => ReactNode) | ReactNode
}

/** How much of a `Carousel.Item` shows, for children written as a function. */
type CarouselItemRenderProps = {
  /**
   * How much of `width` shows, in pixels. The mask takes the rest evenly
   * from both sides, so `(width - visibleWidth) / 2` is cut off each. It is
   * `width` for an item drawn large, and for every item of an uncontained
   * carousel, which masks nothing.
   */
  visibleWidth: number
  /**
   * The width the item is laid out at, in pixels: the large item's, which
   * every item in the carousel shares.
   */
  width: number
}

type CarouselProps = Omit<HTMLAttributes<HTMLElement>, 'children'> & {
  /** The items: `Carousel.Item` for each. */
  children?: ReactNode
  /**
   * The large item's preferred width, in pixels. Multi-browse lays out as
   * many as fit and narrows them where they do not; uncontained draws every
   * item at it; hero takes its large item's width from the carousel's.
   * @default 240
   */
  itemSize?: number
  /**
   * What the carousel shows, for a screen reader. Required rather than
   * optional: a carousel is a region, and a region with no name is one a
   * screen reader cannot introduce.
   */
  label: string
  /**
   * Which of the page's layouts the carousel draws.
   * @default 'multi-browse'
   */
  layout?: CarouselLayout
  /**
   * What the next button is called. Left out, the library names it in the
   * reader's locale — "Next slide" in English.
   */
  nextLabel?: string
  /**
   * What the previous button is called. Left out, the library names it in
   * the reader's locale — "Previous slide" in English.
   */
  previousLabel?: string
}

const styles = stylex.create({
  controls: {
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.sm,
    justifyContent: 'flex-end',
    paddingInline: spacing.lg,
  },
  // Previous points at the start, and next at the end; both turn over with
  // the text.
  glyphNext: {
    blockSize: '1em',
    display: 'block',
    inlineSize: '1em',
    transform: { ':dir(rtl)': 'scaleX(-1)', default: 'none' },
  },
  glyphPrevious: {
    blockSize: '1em',
    display: 'block',
    inlineSize: '1em',
    transform: { ':dir(rtl)': 'none', default: 'scaleX(-1)' },
  },
  item: {
    borderRadius: radii.xl,
    boxSizing: 'border-box',
    flexGrow: 0,
    flexShrink: 0,
    minBlockSize: 0,
    overflow: 'hidden',
    position: 'relative',
  },
  // Where a masking layout draws an item: moved along from where the track
  // lays it out, and cut to its width at both sides with the page's corner.
  // By `translate` rather than an inset, which would lay the track out again
  // at every step of a scroll, and rather than `transform`, which is left to
  // the call site.
  itemMasked: {
    clipPath: `inset(0 calc(var(--carousel-item-inset) * 1px) round ${radii.xl})`,
    translate:
      'calc(var(--carousel-item-shift) * var(--carousel-item-direction) * 1px)',
  },
  // An uncontained item, which scrolls in the track and rests at its start.
  itemUncontained: {
    scrollSnapAlign: 'start',
  },
  // A run of nothing, one item long, whose end is a place to rest.
  marker: {
    flexShrink: 0,
    scrollSnapAlign: 'end',
  },
  // The first rest. The track starts there too but cannot be it: the track
  // is held wherever the scroller has scrolled to, so a snap to its start is
  // a snap to wherever the carousel already is, and previous could never
  // reach the first rest from the second.
  origin: {
    blockSize: '1px',
    inlineSize: '1px',
    insetBlockStart: 0,
    insetInlineStart: 0,
    pointerEvents: 'none',
    position: 'absolute',
    scrollSnapAlign: 'start',
  },
  root: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.sm,
    minInlineSize: 0,
  },
  // What the scroller scrolls: the track and the markers after it.
  runway: {
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
  },
  // No scrollbar, as a carousel draws none: what is cut off at the edge is
  // what says there is more.
  scroller: {
    '::-webkit-scrollbar': {
      display: 'none',
    },
    boxSizing: 'border-box',
    display: 'flex',
    overflowX: 'auto',
    overflowY: 'hidden',
    overscrollBehaviorX: 'contain',
    position: 'relative',
    scrollbarWidth: 'none',
    scrollBehavior: {
      '@media (prefers-reduced-motion: reduce)': 'auto',
      default: 'smooth',
    },
    scrollSnapType: 'x mandatory',
  },
  // An uncontained item rests against the track's padding rather than the
  // scroller's edge. A masking layout takes none: its rests are the
  // markers' ends, which a padding would move.
  scrollerUncontained: {
    scrollPaddingInline: spacing.lg,
  },
  track: {
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    gap: spacing.sm,
    paddingBlock: spacing.sm,
    paddingInline: spacing.lg,
  },
  // The track of a layout that masks: as wide as the scroller and held at
  // its start while it scrolls, so the items are drawn against what shows.
  // It clips, which is what keeps the items it places past either edge from
  // lengthening the scroller.
  //
  // A translation knows nothing of the text's direction, so the track says
  // which way along the text is, for its items: the track rather than each
  // item, since it is the track's direction that lays them out, whatever an
  // item's own `dir`. The direction is the one `dir` gives, on the carousel
  // or anything round it. `:dir()` reads no other, so a `direction` set in
  // CSS alone places the items the wrong way.
  //
  // The runway round it is as long as the scroll, and the track gives that
  // length back to be as wide as the scroller. A sticky box is held inside
  // its containing block, and WebKit takes a scroller's own to end at its
  // width where the text runs right to left, so a track directly in the
  // scroller went with the scroll and left nothing on screen.
  trackMasked: {
    '--carousel-item-direction': { ':dir(rtl)': '-1', default: '1' },
    insetInlineStart: 0,
    overflow: 'clip',
    position: 'sticky',
  },
})

const placed = stylex.create({
  item: (inlineSize: string, inset: string, shift: string) => ({
    inlineSize,
    [INSET]: inset,
    [SHIFT]: shift,
  }),
  marker: (inlineSize: string) => ({
    inlineSize,
  }),
  // As wide as the scroller and as far again as it scrolls.
  runway: (scroll: string) => ({
    inlineSize: `calc(100% + ${scroll})`,
  }),
  track: (scroll: string) => ({
    inlineSize: `calc(100% - ${scroll})`,
  }),
  uncontained: (inlineSize: string) => ({
    inlineSize,
  }),
})

type Slot = {
  count: number
  index: number
  /** The width the item is laid out at. */
  large: number
  layout: CarouselLayout
  /** Where it is drawn, for a layout that masks. */
  placement: Placement | undefined
  /** Where every item is drawn at each rest, for a layout that masks. */
  resting: Placement[][]
  /** What scrolls, whose progress the items are animated by. */
  scroller: HTMLDivElement | null
}

const SlotContext = createContext<null | Slot>(null)

/** What the controls and focus scroll by, as numbers read off one render. */
type Geometry = {
  /** The offset of the last rest, or for uncontained how far it scrolls. */
  end: number
  /** How many items past the first large one the last large one is. */
  lastLarge: number
  masked: boolean
  scrolled: number
  /** The distance between two rests, or for uncontained between two items. */
  step: number
}

// Where a press of previous or next scrolls to from `scrolled`: the rest
// either side of the nearest one, or for uncontained an item's width along,
// kept between the two ends.
function along(
  direction: -1 | 1,
  { end, masked, scrolled, step }: Geometry,
): number {
  if (step <= 0) {
    return 0
  }
  const offset = masked
    ? (Math.round(scrolled / step) + direction) * step
    : scrolled + direction * step
  return Math.min(Math.max(offset, 0), end)
}

/**
 * A row of items that scrolls on and off the screen, in the carousel page's
 * multi-browse, hero or uncontained layout. Name it with `label`, and give it
 * a `Carousel.Item` for each item. For text that runs right to left, set the
 * `dir` attribute on the carousel or on anything round it: `direction` in CSS
 * alone places the items wrongly.
 *
 * ```tsx
 * <Carousel label="Label">
 *   <Carousel.Item><img alt="First item" src="…" /></Carousel.Item>
 *   <Carousel.Item><img alt="Second item" src="…" /></Carousel.Item>
 * </Carousel>
 * ```
 *
 * The call site's `className` and `style` land on the carousel as a whole,
 * which is the element a layout positions.
 */
function Carousel({
  children,
  itemSize = DEFAULT_ITEM_SIZE,
  label,
  layout = 'multi-browse',
  nextLabel,
  previousLabel,
  ref,
  ...props
}: CarouselProps & RefAttributes<HTMLElement>) {
  const messages = useMessages()
  const scrollerRef = useRef<HTMLDivElement>(null)
  // The scroller as state too, for the items' animations. An item's effect
  // runs before React attaches the ref of the scroller round it, on the
  // first mount and again whenever a Suspense boundary or an Activity shows
  // the carousel after hiding it, so an item that read the ref found none.
  const [source, setSource] = useState<HTMLDivElement | null>(null)
  const attachScroller = useMemo(
    () => mergeRefs<HTMLDivElement>(scrollerRef, setSource),
    [],
  )
  const previousRef = useRef<HTMLAnchorElement | HTMLButtonElement>(null)
  const nextRef = useRef<HTMLAnchorElement | HTMLButtonElement>(null)
  // The button that has just lost focus by disabling, until the effect
  // below hands focus on from it.
  const droppedRef = useRef<Element | null>(null)
  const controlsRef = useRef<HTMLDivElement>(null)
  // Calls off the scroll `reveal` has asked for in the next frame.
  const cancelAgainRef = useRef<(() => void) | null>(null)
  // The scroller's width and how far it has scrolled along the text:
  // everything drawn is drawn from these two.
  const [width, setWidth] = useState(0)
  const [scrolled, setScrolled] = useState(0)

  const items = Children.toArray(children).filter(isValidElement)
  const count = items.length
  const room = Math.max(width - 2 * PADDING, 0)
  const arrangement = arrange(layout, room, itemSize, count)
  const masked = layout !== 'uncontained'
  // Read off the arrangement as arithmetic, so each is a number of its own
  // rather than a field of an object the calls below are handed.
  const step = arrangement.large + GAP
  // The last rest, or how far the uncontained track runs past the scroller.
  const end = masked
    ? arrangement.steps * step
    : Math.max(count * step - GAP + 2 * PADDING - width, 0)
  const lastLarge = arrangement.largeCount - 1
  const atStart = scrolled <= 0.5
  const atEnd = scrolled >= end - END_SLACK
  const position = masked && step > 0 ? scrolled / step : 0
  const drawn = masked
    ? placements(layout, arrangement, room, PADDING, count, position)
    : []
  const resting = useRests(layout, room, itemSize, count)

  // Measured before the first paint, again on every scroll, and whenever
  // the scroller's width changes. A right-to-left scroller counts its offset
  // down from zero.
  const measure = useCallback(() => {
    const scroller = scrollerRef.current
    if (scroller === null) {
      return
    }
    setWidth(scroller.clientWidth)
    setScrolled(Math.abs(scroller.scrollLeft))
  }, [])

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (scroller === null) {
      return undefined
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    return () => {
      observer.disconnect()
    }
  }, [measure])

  // Focus leaving a button because it disabled: the one blur that goes
  // nowhere from a button that is now disabled; see the header. A blur to
  // anywhere else, or from a button still enabled, is the reader's own. A
  // listener on the row's element rather than React's `onBlur`: the browser
  // blurs the button as React writes `disabled` onto it, in the middle of a
  // commit, and an `onBlur` on the row never ran for that blur.
  useEffect(() => {
    const controls = controlsRef.current
    if (controls === null) {
      return undefined
    }
    const noteDropped = (event: globalThis.FocusEvent) => {
      const { relatedTarget, target } = event
      const dropped = [previousRef.current, nextRef.current].find(
        (button) => button === target && button?.hasAttribute('disabled'),
      )
      droppedRef.current = relatedTarget === null ? (dropped ?? null) : null
    }
    controls.addEventListener('focusout', noteDropped)
    return () => {
      controls.removeEventListener('focusout', noteDropped)
    }
  }, [])

  // Run in the commit that disables a button, after the blur above, and so
  // before the reader can press anything else. The browser may also still
  // be holding focus on the button, to let go of it later.
  useLayoutEffect(() => {
    const dropped = droppedRef.current
    droppedRef.current = null
    const previousButton = previousRef.current
    const nextButton = nextRef.current
    if (atStart && previousButton !== null && holds(previousButton, dropped)) {
      handFocus(nextButton)
    }
    if (atEnd && nextButton !== null && holds(nextButton, dropped)) {
      handFocus(previousButton)
    }
  }, [atEnd, atStart])

  const cancelAgain = useCallback(() => {
    cancelAgainRef.current?.()
    cancelAgainRef.current = null
  }, [])
  useEffect(() => cancelAgain, [cancelAgain])

  const previous = useCallback(() => {
    cancelAgain()
    const geometry = { end, lastLarge, masked, scrolled, step }
    scrollAlong(scrollerRef.current, along(-1, geometry))
  }, [cancelAgain, end, lastLarge, masked, scrolled, step])
  const next = useCallback(() => {
    cancelAgain()
    const geometry = { end, lastLarge, masked, scrolled, step }
    scrollAlong(scrollerRef.current, along(1, geometry))
  }, [cancelAgain, end, lastLarge, masked, scrolled, step])

  // Focus arriving in an item a masking layout is not drawing large.
  // Uncontained items are where they are drawn, so the browser's own
  // scrolling of focus into view is already right for them.
  //
  // The scroll is asked for twice. The browser scrolls focus into view too:
  // Chromium and Firefox before this event, but WebKit in a task after it,
  // from where the item was drawn before the carousel moved, which stopped
  // the carousel's scroll or took it to another rest. Asking again in the
  // next frame wins over that scroll, whether it has run by then or not, and
  // changes nothing where the carousel is there or on its way. A press of
  // previous or next before that frame calls it off, since the press is the
  // later of the two.
  const reveal = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      const { target } = event
      if (!masked || step <= 0) {
        return
      }
      const index = Array.from(event.currentTarget.children).findIndex(
        (child) => child.contains(target),
      )
      if (index < 0) {
        return
      }
      const geometry = { end, lastLarge, masked, scrolled, step }
      const offset = Math.min(restRevealing(index, geometry) * step, end)
      const scroller = scrollerRef.current
      scrollAlong(scroller, offset)
      cancelAgain()
      const view = scroller?.ownerDocument.defaultView
      const frame = view?.requestAnimationFrame(() => {
        scrollAlong(scroller, offset)
      })
      if (view && frame !== undefined) {
        cancelAgainRef.current = () => {
          view.cancelAnimationFrame(frame)
        }
      }
    },
    [cancelAgain, end, lastLarge, masked, scrolled, step],
  )

  const slots = items.map((_, index): Slot => ({
    count,
    index,
    large: arrangement.large,
    layout,
    placement: drawn[index],
    resting,
    scroller: source,
  }))

  return (
    <section
      aria-label={label}
      aria-roledescription={messages.carousel}
      ref={ref}
      {...props}
      {...mergeStyles(stylex.props(styles.root), props)}
    >
      <div
        onScroll={measure}
        ref={attachScroller}
        // A tab stop while there is anywhere to scroll, so the arrow keys
        // move it from rest to rest whatever its items hold. A scroll
        // container with nothing focusable inside is otherwise out of a
        // keyboard's reach, which axe's scrollable-region-focusable reports.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- see above
        tabIndex={end > 0 ? 0 : undefined}
        {...stylex.props(
          styles.scroller,
          focus.ring,
          !masked && styles.scrollerUncontained,
        )}
      >
        {masked ? (
          <div aria-hidden="true" {...stylex.props(styles.origin)} />
        ) : null}
        <div
          {...stylex.props(styles.runway, masked && placed.runway(`${end}px`))}
        >
          <div
            onFocus={reveal}
            {...stylex.props(
              styles.track,
              masked && styles.trackMasked,
              masked && placed.track(`${end}px`),
            )}
          >
            {items.map((item, index) => (
              <SlotContext key={item.key ?? index} value={slots[index] ?? null}>
                {item}
              </SlotContext>
            ))}
          </div>
          {masked
            ? Array.from({ length: arrangement.steps }, (_, rest) => (
                <div
                  aria-hidden="true"
                  key={rest}
                  {...stylex.props(styles.marker, placed.marker(`${step}px`))}
                />
              ))
            : null}
        </div>
      </div>
      <div ref={controlsRef} {...stylex.props(styles.controls)}>
        <IconButton
          aria-label={previousLabel ?? messages.previousSlide}
          isDisabled={atStart}
          onPress={previous}
          ref={previousRef}
        >
          <ChevronEndGlyph {...stylex.props(styles.glyphPrevious)} />
        </IconButton>
        <IconButton
          aria-label={nextLabel ?? messages.nextSlide}
          isDisabled={atEnd}
          onPress={next}
          ref={nextRef}
        >
          <ChevronEndGlyph {...stylex.props(styles.glyphNext)} />
        </IconButton>
      </div>
    </section>
  )
}

/**
 * One item. It is named by which of how many it is — "2 of 6" — unless it is
 * given an `aria-label` of its own.
 *
 * The call site's `className` and `style` land on the item. In a layout that
 * masks, the carousel places the item by its `translate` and masks it by its
 * `clip-path`, so set neither; `transform` is free.
 */
function CarouselItem({
  children,
  ref,
  ...props
}: CarouselItemProps & RefAttributes<HTMLDivElement>) {
  const messages = useMessages()
  const slot = useContext(SlotContext)
  const count = slot?.count ?? 1
  const index = slot?.index ?? 0
  const large = slot?.large ?? 0
  const placement = slot?.placement
  const resting = slot?.resting
  const source = slot?.scroller ?? null
  const visibleWidth = placement === undefined ? large : placement.width
  const at =
    placement === undefined ? undefined : drawnAt(placement, index, large)
  const itemRef = useRef<HTMLDivElement>(null)
  const mergedRef = useMemo(() => mergeRefs(itemRef, ref ?? undefined), [ref])

  // The animation that places and masks the item as the scroller moves; see
  // the header. The scroller's progress runs from its first rest to its last
  // and the rests are evenly apart, as keyframes without offsets are.
  useLayoutEffect(() => {
    const item = itemRef.current
    if (
      item === null ||
      source === null ||
      resting === undefined ||
      resting.length < 2 ||
      typeof ScrollTimeline === 'undefined'
    ) {
      return undefined
    }
    registerPlacement(item.ownerDocument)
    const keyframes = resting.flatMap((places) =>
      places
        .slice(index, index + 1)
        .map((place) => keyframeOf(place, index, large)),
    )
    const animation = item.animate(keyframes, {
      fill: 'both',
      timeline: new ScrollTimeline({ axis: 'inline', source }),
    })
    return () => {
      animation.cancel()
    }
  }, [index, large, resting, source])

  return (
    <div
      aria-label={messages.slideLabel(index + 1, count)}
      aria-roledescription={messages.slide}
      ref={mergedRef}
      // The pattern's own role for a slide. Its suggested `fieldset` is a
      // form's grouping, with a legend and a border of its own.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- see above
      role="group"
      {...props}
      {...mergeStyles(
        stylex.props(
          styles.item,
          slot?.layout === 'uncontained' && styles.itemUncontained,
          slot?.layout === 'uncontained' && placed.uncontained(`${large}px`),
          at !== undefined && styles.itemMasked,
          at !== undefined && placed.item(`${large}px`, at.inset, at.shift),
        ),
        props,
      )}
    >
      {typeof children === 'function'
        ? children({ visibleWidth, width: large })
        : children}
    </div>
  )
}

// The two lengths that draw an item where a masking layout places it: laid
// out at the large width, moved along from where the track lays it out, and
// cut to its own width at both sides.
function drawnAt({ left, width }: Placement, index: number, large: number) {
  const inset = (large - width) / 2
  return {
    inset: `${inset}`,
    shift: `${left - inset - index * (large + GAP)}`,
  }
}

// Focus to the button other than the one that has just disabled, unless
// that one is disabled too: a carousel with nowhere to scroll disables both.
function handFocus(to: HTMLAnchorElement | HTMLButtonElement | null) {
  if (to !== null && !to.hasAttribute('disabled')) {
    to.focus()
  }
}

// Whether a button had focus as it disabled: it lost it in the blur the
// controls noted, or it holds it still.
function holds(button: Element, dropped: Element | null) {
  return dropped === button || button.ownerDocument.activeElement === button
}

// An item's place at one rest, as a keyframe of its animation.
function keyframeOf(
  placement: Placement,
  index: number,
  large: number,
): Keyframe {
  const { inset, shift } = drawnAt(placement, index, large)
  return {
    [INSET]: inset,
    [SHIFT]: shift,
  }
}

// The documents the two variables are registered in.
const registered = new WeakSet<Document>()

// Registers the two variables in the document an item is in, which is not
// the script's own where the carousel is rendered into an iframe or another
// window: unregistered there, a number does not interpolate, and the items
// jumped from rest to rest. A second registration throws, as one by another
// copy of the library does, and that one says the same. Without
// `registerProperty` there is no `ScrollTimeline` either, and React's
// numbers are read unregistered. A document with no window draws nothing.
function registerPlacement(document: Document) {
  const view = document.defaultView
  if (view === null || registered.has(document)) {
    return
  }
  registered.add(document)
  for (const name of [INSET, SHIFT]) {
    try {
      view.CSS.registerProperty({
        inherits: false,
        initialValue: '0',
        name,
        syntax: '<number>',
      })
    } catch {
      // Registered already.
    }
  }
}

// The nearest rest that draws the item at `index` large, from the rest
// nearest `scrolled`: the one it starts, for an item before the large ones,
// or the one it ends, for an item after them. At rest `s` the large items
// are `s` to `s + lastLarge`.
function restRevealing(
  index: number,
  { lastLarge, scrolled, step }: Geometry,
): number {
  const at = Math.round(scrolled / step)
  if (index < at) {
    return index
  }
  if (index > at + lastLarge) {
    return index - lastLarge
  }
  return at
}

// Scrolls to an offset along the text, whichever way it runs: a
// right-to-left scroller counts its offset down from zero.
function scrollAlong(scroller: HTMLElement | null, offset: number) {
  if (scroller === null) {
    return
  }
  const sign = getComputedStyle(scroller).direction === 'rtl' ? -1 : 1
  scroller.scrollTo({ left: sign * offset })
}

// Where every item is drawn at each rest, as one array for as long as the
// geometry holds: a new one makes every item's animation again. A hook of
// its own, since the carousel's render reads the scroll too, and memoized
// there the array was a new one at every scroll event.
function useRests(
  layout: CarouselLayout,
  room: number,
  itemSize: number,
  count: number,
): Placement[][] {
  return useMemo(
    () => rests(arrange(layout, room, itemSize, count), room, PADDING, count),
    [count, itemSize, layout, room],
  )
}

Carousel.Item = CarouselItem

export type {
  CarouselItemProps,
  CarouselItemRenderProps,
  CarouselLayout,
  CarouselProps,
}

export { CarouselItem }

export default Carousel
