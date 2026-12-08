'use client'

import type {
  ComponentPropsWithoutRef,
  KeyboardEvent,
  PointerEvent,
  ReactElement,
  ReactNode,
  RefAttributes,
} from 'react'
import type { Key, PressEvent } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import { announce } from 'react-aria/private/live-announcer/LiveAnnouncer'

import {
  ArrowDownwardGlyph,
  ArrowUpwardGlyph,
  DragIndicatorGlyph,
  SwapVertGlyph,
} from '../../glyphs'
import { useMessages } from '../../i18n'
import { mergeStyles } from '../../styles/merge'
import {
  colors,
  motion,
  radii,
  shadows,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'
import IconButton from '../icon-button'

// Rows a reader puts in order, by dragging a handle or by pressing up and
// down buttons: the order of a playlist, of dashboard widgets, of tabs. No
// Material Design page draws one, so the measurements are the ones Kanso's
// design canvas draws its reorderable rows at, and the buttons are the
// library's IconButton.
//
// The list owns the rows rather than being a variant of ListItem: "3 of 5",
// which button is disabled at an end, where focus goes after a move, and the
// other rows sliding aside during a drag all need the whole order, which no
// single row has.
//
// - Each row is at least 64px tall, the canvas's, with a 1px `divider` above
//   it from the second on. In order, 4px (`xs`) apart: the handle, the row's
//   glyph at 24px, its name in `t-body-strong` with its position under it in
//   the meta line's 13/18 `ink-muted`, and the move up and move down buttons,
//   8px (`sm`) apart so their 48px targets do not overlap. The library's 60px
//   row is for a static one; this one holds three buttons.
// - Every row's border is 1px, the first row's transparent, so a drag that
//   draws the dividers in a new order changes colours and never a row's
//   height.
// - The handle and the arrows are the standard IconButton at `md`, a 40px
//   circle with a 48px target. The canvas draws 48px circles; the target is
//   the one it asks for, and the circle is the one every other icon button
//   in the library draws, so a row lines up with them.
// - The first row's up button and the last row's down button are disabled,
//   in the library's disabled treatment, `ink` at 38%, as every disabled
//   IconButton is. The canvas draws them in `outline`, which is 3.3:1 on the
//   paper and reads as a button that still works.
// - **The lifted row**, dragged by a pointer or picked up by the keyboard, is
//   on `surface` with 16px corners and the `kanso-2` shadow, a 2px `accent`
//   outline inside its edge, and reaches 8px past the list either side,
//   through a negative margin and an equal padding so its contents stay where
//   they were. Its line reads "3 of 5 · moving". Under forced colours, which
//   drop the shadow and the surface, the outline is `Highlight`, and that is
//   what keeps it apart from the other rows.
// - **The status line** under the rows, `role="status"`, says where the
//   moving row is now, in `t-body-small` with the swap glyph. It is always in
//   the document and empty at rest, so its first words are announced.
//
// **Dragging is pointer events**, which work with touch where HTML drag and
// drop does not. The handle has `touch-action: none`, so a finger moves the
// row rather than the page. A drag starts once the pointer has moved 4px, so
// a click on the handle is not a drag. While it lasts nothing moves in the
// DOM: the lifted row follows the pointer and the others slide aside to open
// the gap, all through transforms, so the focused handle keeps its focus and
// the dragged row stays under the pointer. The scrolling ancestor nearest the
// list, or the page, scrolls while the pointer is within 48px of its edge.
// Escape, or the platform cancelling the pointer, puts the row back.
// `onMove` is called once, on the drop, and only where the position changed.
//
// **The handle has a keyboard mode.** Space or Enter picks the row up, the
// arrows move it a place, Home and End to either end, Space or Enter drops it
// and Escape puts it back; focus leaving the handle puts it back too. A
// focusable button named "Drag to reorder" that did nothing from the keyboard
// would be a trap. The up and down buttons are the single-pointer
// alternative WCAG 2.2 asks for, and what a screen reader on touch uses. A
// screen reader's own press on the handle does not pick the row up, since a
// reader on touch, or in a browse mode that keeps the arrow keys, could
// neither move it nor drop it; the list says to use the arrows instead.
// Escape while a row is lifted puts it back and goes no further, so a dialog,
// sheet or popover holding the list stays open. Each keyboard step scrolls
// the place the row is drawn at into view, as a pointer's drag scrolls at the
// edge.
//
// **Focus after a move** stays on the button that moved the row, put back
// after the product's new order renders, since React may have moved the row
// in the DOM and taken focus with it. Where that button is now disabled at an
// end, focus goes to the row's other arrow. A keyboard drop or cancel leaves
// it on the handle.
//
// **Words.** The library's own, in its 34 languages, each one replaceable
// through `labels`, and `instructions` for what every handle is described by.
// After a move the list announces the row's new place once, politely; during
// a drag the status line gives it as it changes.
//
// **Motion.** After a move the rows that moved slide from where they were
// drawn to where they now are, through the Web Animations API, over the
// row's transition duration and easing, `short3` on the standard curve.
// During a drag the rows opening the gap slide with a transition of the same
// length. Under `prefers-reduced-motion` that duration is `0s`, which the
// slide reads off the row, so nothing slides.
//
// Right to left, the row mirrors through logical properties. None of its
// glyphs mirror: the up and down arrows and the status line's pair of them,
// since up and down do not flip, and the handle's dots, which are symmetric.

const FORCED_COLORS = '@media (forced-colors: active)'
const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

// The canvas's row, the room the lifted row reaches past the list either
// side, how far a pointer travels before a press on the handle is a drag, and
// how close to a scroller's edge a drag scrolls it.
const ROW = '64px'
const LIFT_REACH = '8px'
const DRAG_THRESHOLD = 4
const SCROLL_EDGE = 48
// The most a drag scrolls in a frame, at the very edge.
const SCROLL_STEP = 16

const styles = stylex.create({
  // The two arrows, 8px apart: each one's 48px target reaches 4px past its
  // 40px circle, so at 4px the two targets would overlap.
  arrows: {
    display: 'flex',
    flexShrink: 0,
    gap: spacing.kansoSm,
  },
  // Each row's position as the drag draws it; see `dynamic.shift`.
  following: {
    transitionProperty: 'none',
  },
  glyph: {
    blockSize: '1em',
    display: 'block',
    inlineSize: '1em',
  },
  // The touch-action is on the handle's wrapper, which is an ancestor of the
  // button and so takes part in what a touch on the button may do.
  grip: {
    display: 'flex',
    flexShrink: 0,
    touchAction: 'none',
  },
  instructions: {
    display: 'none',
  },
  leading: {
    alignItems: 'center',
    blockSize: '24px',
    boxSizing: 'border-box',
    color: colors.ink,
    display: 'flex',
    flexShrink: 0,
    fontSize: '24px',
    inlineSize: '24px',
    justifyContent: 'center',
  },
  lifted: {
    backgroundColor: colors.kansoSurface,
    borderBlockStartColor: 'transparent',
    borderRadius: radii.kansoLg,
    boxShadow: shadows.kanso2,
    marginInline: `calc(-1 * ${LIFT_REACH})`,
    outlineColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '-2px',
    outlineStyle: 'solid',
    outlineWidth: '2px',
    paddingInline: LIFT_REACH,
    zIndex: 1,
  },
  list: {
    boxSizing: 'border-box',
    listStyleType: 'none',
    marginBlock: 0,
    paddingInline: 0,
    position: 'relative',
  },
  name: {
    color: colors.ink,
    fontFamily: typography.tBodyStrongFont,
    fontSize: typography.tBodyStrongSize,
    fontWeight: typography.tBodyStrongWeight,
    letterSpacing: typography.tBodyStrongTracking,
    lineHeight: typography.tBodyStrongLineHeight,
    overflowWrap: 'anywhere',
  },
  // While a drag lasts, a row's divider follows the place it is drawn at
  // rather than its place in the DOM: none on the row drawn first, and none
  // on the row drawn just below the lifted one, whose edge stands in for it.
  placedFirst: {
    borderBlockStartColor: 'transparent',
  },
  placedLater: {
    borderBlockStartColor: colors.divider,
  },
  position: {
    color: colors.inkMuted,
    fontFamily: typography.fontFamilyPlain,
    fontSize: typography.tLabelSize,
    fontWeight: typography.weightRegular,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
    overflowWrap: 'anywhere',
  },
  root: {
    boxSizing: 'border-box',
    minInlineSize: 0,
  },
  row: {
    alignItems: 'center',
    borderBlockStartColor: {
      ':first-child': 'transparent',
      default: colors.divider,
    },
    borderBlockStartStyle: 'solid',
    borderBlockStartWidth: '1px',
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.kansoXs,
    minBlockSize: ROW,
    position: 'relative',
    transitionDuration: {
      default: motion.durationShort3,
      [REDUCED_MOTION]: '0s',
    },
    transitionProperty: 'none',
    transitionTimingFunction: motion.easingStandard,
  },
  rowAfterLifted: {
    borderBlockStartColor: 'transparent',
  },
  // While a drag lasts, the rows opening its gap slide to their places.
  shifting: {
    transitionProperty: 'transform',
  },
  status: {
    alignItems: 'center',
    boxSizing: 'border-box',
    color: colors.ink,
    display: 'flex',
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.tBodySmallWeight,
    gap: spacing.kansoSm,
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
    marginBlockEnd: 0,
    marginBlockStart: { ':empty': 0, default: spacing.kansoMd },
  },
  statusGlyph: {
    blockSize: '18px',
    flexShrink: 0,
    inlineSize: '18px',
  },
  text: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    gap: spacing.kanso2xs,
    minInlineSize: 0,
    paddingBlock: spacing.kansoSm,
  },
})

const dynamic = stylex.create({
  shift: (offset: string) => ({ transform: `translateY(${offset})` }),
})

type Current = {
  items: readonly ReorderableListItem[]
  labels: ReorderableListLabels
  onMove: (move: ReorderableListMove) => void
}

type Drag = {
  /** Where the pointer held the row, from the row's top, at the start. */
  grab: number
  heights: number[]
  index: number
  mode: 'keyboard' | 'pointer'
  /** How far the lifted row is drawn from its own place. */
  offset: number
  to: number
  tops: number[]
}

type Focus = { id: Key; which: 'down' | 'handle' | 'up' }

type Part = keyof RowParts

/** One row of a reorderable list: its identity, its name and its glyph. */
type ReorderableListItem = {
  /** The row's identity, the same across moves. */
  id: Key
  /**
   * The row's name, drawn in `t-body-strong`, and the name every button and
   * announcement of the row says: "Move First item up".
   */
  label: string
  /**
   * The row's glyph, drawn at 24px between the handle and the name. It is
   * decoration: the name says what the row is, so hide an icon from
   * assistive technology.
   */
  leading?: ReactNode
}

/**
 * The words a reorderable list writes, each one a function of the row's
 * name, and its position as `position` writes it, where it takes them.
 */
type ReorderableListLabels = {
  /** The handle's name, "Drag to reorder First item". */
  handle: (name: string) => string
  /** What is announced once a row has moved or gone back, "First item: now 3 of 5." */
  moved: (name: string, position: string) => string
  /** The down button's name, "Move First item down". */
  moveDown: (name: string) => string
  /** The up button's name, "Move First item up". */
  moveUp: (name: string) => string
  /** The word after a lifted row's position, "moving". */
  moving: string
  /** A row's position, "3 of 5". */
  position: (position: number, count: number) => string
  /** The status line while the keyboard moves a row. */
  statusKeyboard: (name: string, position: string) => string
  /** The status line while a pointer drags a row. */
  statusPointer: (name: string, position: string) => string
  /**
   * What is announced when a screen reader presses a handle, which does not
   * pick the row up: "To move First item, use the up and down arrows beside
   * it."
   */
  useArrows: (name: string) => string
}

/** A move the list asks the product to make. */
type ReorderableListMove = {
  /** Where the row was, from zero. */
  from: number
  /** The row that moved. */
  id: Key
  /** Every row's id in the new order, ready to store. */
  keys: Key[]
  /** Where the row is to go, from zero. */
  to: number
}

/** The props of a reorderable list: its rows, its name and what a move calls. */
type ReorderableListProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'aria-label' | 'aria-labelledby' | 'children'
> & {
  /** The list's name, on its `ul`. One of the two is required. */
  'aria-label'?: string
  /** What names the list, on its `ul`. */
  'aria-labelledby'?: string
  /**
   * What every handle is described by. It is not drawn: a page drawing its
   * own line of instructions passes the same words. Left out, it is the
   * library's sentence in the I18nProvider's locale.
   */
  instructions?: string
  /**
   * The rows, in their current order. The list never reorders them itself:
   * it calls `onMove` and draws the order it is given next.
   */
  items: readonly ReorderableListItem[]
  /**
   * Replaces any of the words the list writes. Left out, each is the
   * library's own in the I18nProvider's locale.
   */
  labels?: Partial<ReorderableListLabels>
  /**
   * Called once for each move: a press of an arrow, a keyboard drop or a
   * pointer drop that changed the row's place. Not called for a drag that
   * ends where it began, or one cancelled.
   */
  onMove: (move: ReorderableListMove) => void
}

type RowParts = {
  down: HTMLElement | null
  handle: HTMLElement | null
  row: HTMLElement | null
  up: HTMLElement | null
}

type RowProps = {
  count: number
  drag: Drag | null
  index: number
  instructionsId: string
  item: ReorderableListItem
  labels: ReorderableListLabels
  reorder: Reorder
}

/**
 * The list's moving parts, outside React: where each row is in the DOM, the
 * drag as it goes, the pointer and the window's listeners. Its handlers run
 * from events and effects, never during a render, and it hands React the
 * drag to draw through `setDrag`.
 */
class Reorder {
  #current: Current
  #drag: Drag | null = null
  // Where each row was last drawn, for the slide after a move.
  #drawnAt = new Map<Key, number>()
  // Where focus goes once the product's new order has rendered.
  #focusAfter: Focus | null = null
  #frame = 0
  #list: HTMLUListElement | null = null
  #pending: null | { index: number; pointerId: number; y: number } = null
  readonly #rows = new Map<Key, RowParts>()
  #scroller: Element | null = null
  readonly #setDrag: (drag: Drag | null) => void
  #unlisten: (() => void) | null = null
  #y = 0

  constructor(current: Current, setDrag: (drag: Drag | null) => void) {
    this.#current = current
    this.#setDrag = setDrag
  }

  /** After every render: focus where a move sent it, and slide the rows. */
  afterRender(current: Current) {
    this.#current = current
    const list = this.#list
    if (list === null) {
      return
    }
    const wanted = this.#focusAfter
    const parts = wanted === null ? undefined : this.#rows.get(wanted.id)
    if (wanted !== null && parts !== undefined) {
      this.#focusAfter = null
      const other = wanted.which === 'up' ? parts.down : parts.up
      const target = [parts[wanted.which], other, parts.handle].find(usable)
      target?.focus()
    }
    const top = list.getBoundingClientRect().top
    const next = new Map<Key, number>()
    for (const [id, { row }] of this.#rows) {
      if (row === null) {
        continue
      }
      const at = row.getBoundingClientRect().top - top
      next.set(id, at)
      const was = this.#drawnAt.get(id)
      if (this.#drag === null && was !== undefined && was !== at) {
        slide(row, was - at)
      }
    }
    this.#drawnAt = next
  }

  /** An arrow's press: the row a place up or down, focus kept on it. */
  arrow(index: number, which: 'down' | 'up') {
    const item = this.#current.items.at(index)
    if (item === undefined) {
      return
    }
    // A press that left focus on a lifted handle, as a screen reader's can,
    // puts that row back before this one moves, so the lift never outlives
    // the order it was measured in. Quietly, so a reader hears the move
    // alone rather than the lift's row going back first.
    if (this.#drag !== null) {
      this.#end(false, { quiet: true })
    }
    this.#focusAfter = { id: item.id, which }
    this.#move(index, which === 'up' ? index - 1 : index + 1)
  }

  /** Takes the window's listeners away, as the list goes. */
  dispose() {
    this.#unlisten?.()
  }

  /** Focus leaving a lifted handle puts its row back. */
  handleBlur(index: number) {
    const drag = this.#drag
    if (drag?.mode === 'keyboard' && drag.index === index) {
      this.#end(false)
    }
  }

  /** The arrows, Home, End and Escape on a handle whose row is lifted. */
  handleKey(event: KeyboardEvent<HTMLElement>) {
    const drag = this.#drag
    if (drag?.mode !== 'keyboard') {
      return
    }
    // The keys the lift answers go no further, so Escape puts the row back
    // without also closing a dialog, sheet or popover around the list.
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      this.#end(false)
      return
    }
    const last = this.#current.items.length - 1
    const to = targetOf(event.key, drag.to, last)
    if (to === undefined) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    const next = { ...drag, offset: slotOf(drag, to), to }
    this.#set(next)
    this.#reveal(next)
  }

  /**
   * Space or Enter on the handle picks the row up, or drops it. A pointer's
   * press is a drag or nothing, never a pick-up, and a screen reader's own
   * press says to use the arrows: a reader on touch, or in a browse mode
   * that keeps the arrow keys, could neither move a lifted row nor drop it.
   */
  handlePress(index: number, event: PressEvent) {
    if (event.pointerType === 'virtual') {
      const item = this.#current.items.at(index)
      if (item !== undefined) {
        announce(this.#current.labels.useArrows(item.label), 'polite')
      }
      return
    }
    if (event.pointerType !== 'keyboard') {
      return
    }
    const drag = this.#drag
    if (drag !== null) {
      if (drag.mode !== 'keyboard') {
        return
      }
      // Only the lifted row's own handle drops it. Another handle's press
      // puts the lifted row back, and picks its own row up.
      if (drag.index === index) {
        this.#end(true)
        return
      }
      this.#end(false)
      // The new row's handle has the press, so focus is not sent back to the
      // old one, whose blur would end the lift that follows.
      this.#focusAfter = null
    }
    const { heights, tops } = this.#measure()
    this.#set({
      grab: 0,
      heights,
      index,
      mode: 'keyboard',
      offset: 0,
      to: index,
      tops,
    })
  }

  /** A pointer pressed on a handle, which is a drag once it moves. */
  pointerDown(index: number, event: PointerEvent<HTMLElement>) {
    if (
      this.#drag !== null ||
      (event.pointerType === 'mouse' && event.button !== 0)
    ) {
      return
    }
    this.#unlisten?.()
    this.#pending = { index, pointerId: event.pointerId, y: event.clientY }
    this.#y = event.clientY
    const move = (moved: globalThis.PointerEvent) => {
      this.#pointerMove(moved)
    }
    const up = (ended: globalThis.PointerEvent) => {
      if (ended.pointerId === this.#pending?.pointerId) {
        this.#end(ended.type === 'pointerup')
      }
    }
    // Escape is caught on its way down, before an overlay around the list
    // hears it, and stopped there, so it cancels the drag and nothing else.
    const key = (pressed: globalThis.KeyboardEvent) => {
      if (pressed.key === 'Escape' && this.#drag?.mode === 'pointer') {
        pressed.preventDefault()
        pressed.stopPropagation()
        this.#end(false)
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('keydown', key, true)
    this.#unlisten = () => {
      cancelAnimationFrame(this.#frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', key, true)
      this.#unlisten = null
    }
  }

  /** Where the list's `ul` is, as React attaches and detaches it. */
  setList(list: HTMLUListElement | null) {
    this.#list = list
  }

  /** Where one of a row's parts is, as React attaches and detaches it. */
  setPart(id: Key, part: Part, element: HTMLElement | null) {
    let parts = this.#rows.get(id)
    if (parts === undefined) {
      parts = { down: null, handle: null, row: null, up: null }
      this.#rows.set(id, parts)
    }
    parts[part] = element
    if (Object.values(parts).every((value) => value === null)) {
      this.#rows.delete(id)
    }
  }

  // Ends a drag, moving the row where it was dropped or putting it back, and
  // saying where it now is unless `quiet`.
  #end(commit: boolean, { quiet = false }: { quiet?: boolean } = {}) {
    const drag = this.#drag
    this.#unlisten?.()
    this.#pending = null
    if (drag === null) {
      return
    }
    const item = this.#current.items.at(drag.index)
    if (drag.mode === 'keyboard' && item !== undefined) {
      this.#focusAfter = { id: item.id, which: 'handle' }
    }
    this.#set(null)
    if (commit && drag.to !== drag.index) {
      this.#move(drag.index, drag.to)
      return
    }
    if (quiet) {
      return
    }
    const { labels } = this.#current
    announce(
      labels.moved(
        item?.label ?? '',
        labels.position(drag.index + 1, this.#current.items.length),
      ),
      'polite',
    )
  }

  // Follows the pointer: where the lifted row is drawn, and where it lands.
  #follow() {
    const drag = this.#drag
    const list = this.#list
    if (drag === null || list === null) {
      return
    }
    const box = list.getBoundingClientRect()
    const start = drag.tops[drag.index]
    const offset = Math.min(
      Math.max(this.#y - box.top - start - drag.grab, -start),
      box.height - start - drag.heights[drag.index],
    )
    this.#set({ ...drag, offset, to: landing(drag, offset) })
  }

  // The rows' places and heights, from the list's top, as a drag starts.
  #measure() {
    const top = this.#list?.getBoundingClientRect().top ?? 0
    const boxes = this.#current.items.map((item) =>
      this.#rows.get(item.id)?.row?.getBoundingClientRect(),
    )
    return {
      heights: boxes.map((box) => box?.height ?? 0),
      top,
      tops: boxes.map((box) => (box?.top ?? top) - top),
    }
  }

  // Asks the product for the move, and says where the row now is.
  #move(from: number, to: number) {
    const { items, labels, onMove } = this.#current
    const item = items.at(from)
    if (to === from || to < 0 || to >= items.length || item === undefined) {
      return
    }
    const keys = items.map(({ id }) => id)
    keys.splice(from, 1)
    keys.splice(to, 0, item.id)
    onMove({ from, id: item.id, keys, to })
    announce(
      labels.moved(item.label, labels.position(to + 1, items.length)),
      'polite',
    )
  }

  #pointerMove(event: globalThis.PointerEvent) {
    const pending = this.#pending
    if (pending === null || event.pointerId !== pending.pointerId) {
      return
    }
    this.#y = event.clientY
    if (this.#drag === null) {
      if (Math.abs(event.clientY - pending.y) < DRAG_THRESHOLD) {
        return
      }
      const { heights, top, tops } = this.#measure()
      this.#set({
        grab: pending.y - top - tops[pending.index],
        heights,
        index: pending.index,
        mode: 'pointer',
        offset: 0,
        to: pending.index,
        tops,
      })
      this.#scroller = scrollerOf(this.#list)
      this.#frame = requestAnimationFrame(() => {
        this.#scroll()
      })
    }
    event.preventDefault()
    this.#follow()
  }

  // Brings the place a keyboard step draws the lifted row at into view in
  // the nearest scroller, or the page, by as little as it takes.
  #reveal(drag: Drag) {
    const list = this.#list
    if (list === null) {
      return
    }
    const top =
      list.getBoundingClientRect().top + drag.tops[drag.index] + drag.offset
    const page = document.scrollingElement
    const target = scrollerOf(list) ?? page
    if (target === null) {
      return
    }
    const box =
      target === page
        ? { bottom: window.innerHeight, top: 0 }
        : target.getBoundingClientRect()
    const by = revealBy(top, top + drag.heights[drag.index], box)
    if (by !== 0) {
      target.scrollBy({ top: by })
    }
  }

  // Scrolls the nearest scroller while the pointer is near its edge.
  #scroll() {
    if (this.#drag?.mode !== 'pointer') {
      return
    }
    const page = document.scrollingElement
    const target = this.#scroller ?? page
    const box =
      target === null || target === page
        ? { bottom: window.innerHeight, top: 0 }
        : target.getBoundingClientRect()
    const step = scrollStep(this.#y, box)
    if (step !== 0 && target !== null) {
      const before = target.scrollTop
      target.scrollTop += step
      if (target.scrollTop !== before) {
        this.#follow()
      }
    }
    this.#frame = requestAnimationFrame(() => {
      this.#scroll()
    })
  }

  #set(drag: Drag | null) {
    this.#drag = drag
    this.#setDrag(drag)
  }
}

/**
 * Where a row drawn `offset` from its own place lands among the others. It
 * has passed a row below once its bottom edge is past that row's middle, and
 * a row above once its top edge is, so a row dragged half a row's height
 * changes places, and held against either end of the list it lands there.
 */
function landing(drag: Drag, offset: number) {
  const { heights, index, tops } = drag
  const top = tops[index] + offset
  const bottom = top + heights[index]
  let to = index
  for (const [other, start] of tops.entries()) {
    const middle = start + heights[other] / 2
    if (other > index && bottom > middle) {
      to += 1
    }
    if (other < index && top < middle) {
      to -= 1
    }
  }
  return to
}

/** Each row's place in the order a drag draws, and how far it is moved. */
function placeOf(drag: Drag | null, index: number) {
  if (drag === null) {
    return { offset: 0, position: index }
  }
  const { heights, index: from, to } = drag
  if (index === from) {
    return { offset: drag.offset, position: to }
  }
  if (from < to && index > from && index <= to) {
    return { offset: -heights[from], position: index - 1 }
  }
  if (to < from && index >= to && index < from) {
    return { offset: heights[from], position: index + 1 }
  }
  return { offset: 0, position: index }
}

/**
 * Rows a reader puts in order, by dragging a row's handle with a pointer or
 * the keyboard, or by pressing its move up and move down buttons. The list
 * is controlled: it calls `onMove`, and the product stores the new order.
 *
 * ```tsx
 * <ReorderableList
 *   aria-label="Order of sections"
 *   items={rows}
 *   onMove={({ from, to }) => {
 *     setRows((current) => {
 *       const next = [...current]
 *       next.splice(to, 0, ...next.splice(from, 1))
 *       return next
 *     })
 *   }}
 * />
 * ```
 */
function ReorderableList({
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  instructions,
  items,
  labels: ownLabels,
  onMove,
  ...props
}: RefAttributes<HTMLDivElement> & ReorderableListProps): ReactElement {
  const messages = useMessages()
  const labels = useMemo<ReorderableListLabels>(
    () => ({
      handle: messages.reorderHandle,
      moved: messages.reorderMoved,
      moveDown: messages.moveDown,
      moveUp: messages.moveUp,
      moving: messages.reorderMoving,
      position: messages.reorderPosition,
      statusKeyboard: messages.reorderStatusKeyboard,
      statusPointer: messages.reorderStatusPointer,
      useArrows: messages.reorderUseArrows,
      ...ownLabels,
    }),
    [messages, ownLabels],
  )
  const instructionsId = useId()
  const [drag, setDrag] = useState<Drag | null>(null)
  const [reorder] = useState(
    () => new Reorder({ items, labels, onMove }, setDrag),
  )

  useLayoutEffect(() => {
    reorder.afterRender({ items, labels, onMove })
  })

  useEffect(
    () => () => {
      reorder.dispose()
    },
    [reorder],
  )

  const setList = useCallback(
    (list: HTMLUListElement | null) => {
      reorder.setList(list)
    },
    [reorder],
  )

  const count = items.length
  const moving = drag === null ? undefined : items.at(drag.index)
  const status =
    drag === null || moving === undefined
      ? null
      : (drag.mode === 'pointer'
          ? labels.statusPointer
          : labels.statusKeyboard)(
          moving.label,
          labels.position(drag.to + 1, count),
        )

  return (
    <div {...props} {...mergeStyles(stylex.props(styles.root), props)}>
      <ul
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        ref={setList}
        {...stylex.props(styles.list)}
      >
        {items.map((item, index) => (
          <Row
            count={count}
            drag={drag}
            index={index}
            instructionsId={instructionsId}
            item={item}
            key={item.id}
            labels={labels}
            reorder={reorder}
          />
        ))}
      </ul>
      <span id={instructionsId} {...stylex.props(styles.instructions)}>
        {instructions ?? messages.reorderInstructions}
      </span>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an `<output>` is a form's result, and not every screen reader treats it as a live region, where `role="status"` is announced everywhere */}
      <p role="status" {...stylex.props(styles.status)}>
        {status === null ? null : (
          <>
            <SwapVertGlyph {...stylex.props(styles.statusGlyph)} />
            {status}
          </>
        )}
      </p>
    </div>
  )
}

/**
 * How far to scroll a scroller's box for the span from `top` to `bottom` to
 * show: none where it already does, and otherwise to the nearer edge.
 */
function revealBy(
  top: number,
  bottom: number,
  box: { bottom: number; top: number },
) {
  if (top < box.top) {
    return top - box.top
  }
  if (bottom > box.bottom) {
    return Math.min(bottom - box.bottom, top - box.top)
  }
  return 0
}

/** One row: its handle, its glyph, its name and place, and its arrows. */
function Row({
  count,
  drag,
  index,
  instructionsId,
  item,
  labels,
  reorder,
}: RowProps) {
  const { id } = item
  const setRow = useCallback(
    (element: HTMLLIElement | null) => {
      reorder.setPart(id, 'row', element)
    },
    [id, reorder],
  )
  const setHandle = useCallback(
    (element: HTMLElement | null) => {
      reorder.setPart(id, 'handle', element)
    },
    [id, reorder],
  )
  const setUp = useCallback(
    (element: HTMLElement | null) => {
      reorder.setPart(id, 'up', element)
    },
    [id, reorder],
  )
  const setDown = useCallback(
    (element: HTMLElement | null) => {
      reorder.setPart(id, 'down', element)
    },
    [id, reorder],
  )
  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      reorder.pointerDown(index, event)
    },
    [index, reorder],
  )
  const onHandlePress = useCallback(
    (event: PressEvent) => {
      reorder.handlePress(index, event)
    },
    [index, reorder],
  )
  const onHandleKey = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      reorder.handleKey(event)
    },
    [reorder],
  )
  const onHandleBlur = useCallback(() => {
    reorder.handleBlur(index)
  }, [index, reorder])
  const onUp = useCallback(() => {
    reorder.arrow(index, 'up')
  }, [index, reorder])
  const onDown = useCallback(() => {
    reorder.arrow(index, 'down')
  }, [index, reorder])

  const { offset, position } = placeOf(drag, index)
  const isLifted = drag?.index === index
  const written = labels.position(position + 1, count)

  return (
    <li
      data-lifted={isLifted ? '' : undefined}
      ref={setRow}
      {...stylex.props(
        styles.row,
        drag !== null && styles.shifting,
        isLifted && drag.mode === 'pointer' && styles.following,
        isLifted && styles.lifted,
        drag !== null &&
          !isLifted &&
          (position === 0 ? styles.placedFirst : styles.placedLater),
        drag !== null && position === drag.to + 1 && styles.rowAfterLifted,
        offset !== 0 && dynamic.shift(`${String(offset)}px`),
      )}
    >
      <span onPointerDownCapture={onPointerDown} {...stylex.props(styles.grip)}>
        <IconButton
          aria-describedby={instructionsId}
          aria-label={labels.handle(item.label)}
          onBlur={onHandleBlur}
          onKeyDown={onHandleKey}
          onPress={onHandlePress}
          ref={setHandle}
        >
          <DragIndicatorGlyph {...stylex.props(styles.glyph)} />
        </IconButton>
      </span>
      {item.leading === undefined ? null : (
        <span {...stylex.props(styles.leading)}>{item.leading}</span>
      )}
      <span {...stylex.props(styles.text)}>
        <span {...stylex.props(styles.name)}>{item.label}</span>
        <span data-position="" {...stylex.props(styles.position)}>
          {isLifted ? `${written} · ${labels.moving}` : written}
        </span>
      </span>
      <span {...stylex.props(styles.arrows)}>
        <IconButton
          aria-label={labels.moveUp(item.label)}
          isDisabled={index === 0}
          onPress={onUp}
          ref={setUp}
        >
          <ArrowUpwardGlyph {...stylex.props(styles.glyph)} />
        </IconButton>
        <IconButton
          aria-label={labels.moveDown(item.label)}
          isDisabled={index === count - 1}
          onPress={onDown}
          ref={setDown}
        >
          <ArrowDownwardGlyph {...stylex.props(styles.glyph)} />
        </IconButton>
      </span>
    </li>
  )
}

/** The nearest ancestor that scrolls vertically, or the page. */
function scrollerOf(element: Element | null) {
  let parent = element?.parentElement ?? null
  while (parent !== null) {
    const { overflowY } = getComputedStyle(parent)
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      parent.scrollHeight > parent.clientHeight
    ) {
      return parent
    }
    parent = parent.parentElement
  }
  return document.scrollingElement
}

/** How far to scroll in a frame for a pointer at `y` in a scroller's box. */
function scrollStep(y: number, box: { bottom: number; top: number }) {
  const above = box.top + SCROLL_EDGE - y
  const below = y - (box.bottom - SCROLL_EDGE)
  const depth = Math.min(Math.max(above, below), SCROLL_EDGE)
  if (depth <= 0) {
    return 0
  }
  const step = Math.ceil((depth / SCROLL_EDGE) * SCROLL_STEP)
  return above > 0 ? -step : step
}

/** Slides a row from `from` pixels away to its place, over its duration. */
function slide(row: HTMLElement, from: number) {
  const style = getComputedStyle(row)
  const duration = Number.parseFloat(style.transitionDuration) * 1000
  if (!(duration > 0)) {
    return
  }
  row.animate(
    [
      { transform: `translateY(${String(from)}px)` },
      { transform: 'translateY(0)' },
    ],
    { duration, easing: style.transitionTimingFunction },
  )
}

/** How far a row picked up at `drag.index` is drawn to sit at `to`. */
function slotOf(drag: Drag, to: number) {
  const { heights, index, tops } = drag
  if (to > index) {
    return tops[to] + heights[to] - heights[index] - tops[index]
  }
  return tops[to] - tops[index]
}

/** Where a key sends a lifted row, or undefined for a key that is not a move. */
function targetOf(key: string, at: number, last: number) {
  switch (key) {
    case 'ArrowDown': {
      return Math.min(last, at + 1)
    }
    case 'ArrowUp': {
      return Math.max(0, at - 1)
    }
    case 'End': {
      return last
    }
    case 'Home': {
      return 0
    }
    default: {
      return undefined
    }
  }
}

/** Whether a part can take focus: there, and not a disabled button. */
function usable(element: HTMLElement | null): element is HTMLElement {
  return (
    element !== null &&
    !(element instanceof HTMLButtonElement && element.disabled)
  )
}

export type {
  ReorderableListItem,
  ReorderableListLabels,
  ReorderableListMove,
  ReorderableListProps,
}

export default ReorderableList
