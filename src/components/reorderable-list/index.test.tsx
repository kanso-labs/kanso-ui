import type { Key } from 'react-aria-components'
import type { MockInstance } from 'vitest'

import * as stylex from '@stylexjs/stylex'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import axe from 'axe-core'
import { useCallback, useState } from 'react'
import { I18nProvider } from 'react-aria-components'
import { clearAnnouncer } from 'react-aria/private/live-announcer/LiveAnnouncer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import type {
  ReorderableListItem,
  ReorderableListMove,
  ReorderableListProps,
} from '.'

import ReorderableList from '.'
import {
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  SCHEMES,
} from '../../styles/contrast.testing'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'
import Button from '../button'
import Dialog from '../dialog'

const scroller = stylex.create({
  box: { blockSize: '160px', overflowY: 'auto' },
})

const widths = stylex.create({
  phone: { inlineSize: '343px' },
  wide: { inlineSize: '560px' },
})

const ITEMS: readonly ReorderableListItem[] = [
  { id: 'a', label: 'First item' },
  { id: 'b', label: 'Second item' },
  { id: 'c', label: 'Third item' },
  { id: 'd', label: 'Fourth item' },
  { id: 'e', label: 'Fifth item' },
]

const NAMES = ITEMS.map((item) => item.label)

const NOTHING = () => undefined

const WITH_GLYPH: readonly ReorderableListItem[] = [
  {
    id: 'a',
    label: 'First item',
    leading: <svg aria-hidden="true" data-testid="leading" />,
  },
]

const LONG_WORD: readonly ReorderableListItem[] = [
  {
    id: 'a',
    label: 'Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen',
  },
]

const OWN_LABELS: ReorderableListProps['labels'] = {
  handle: (name) => `Grip ${name}`,
  position: (position, count) => `${String(position)}/${String(count)}`,
}

function announced() {
  return (
    document.querySelector('[data-live-announcer] [aria-live="polite"]')
      ?.textContent ?? ''
  )
}

function handleOf(name: string) {
  return screen.getByRole('button', { name: `Drag to reorder ${name}` })
}

// The list inside an open dialog, as a product puts one in a sheet of its
// settings.
function inDialog() {
  const onMove = vi.fn<(move: ReorderableListMove) => void>()
  render(
    <Dialog defaultOpen>
      <Button>Open</Button>
      <Dialog.Content>
        <Dialog.Title>Headline</Dialog.Title>
        <Dialog.Body>
          <ReorderableList aria-label="Order" items={ITEMS} onMove={onMove} />
        </Dialog.Body>
      </Dialog.Content>
    </Dialog>,
  )
  return { onMove }
}

function nameIn(row: Element) {
  return row.querySelector('[data-position]')!.previousElementSibling!
}

function namesInOrder() {
  return screen.getAllByRole('listitem').map((row) => nameIn(row).textContent)
}

// The list as a product holds it: its own order, changed by each move.
function Ordered({
  onMove,
  ...props
}: Partial<Omit<ReorderableListProps, 'onMove'>> & {
  onMove?: (move: ReorderableListMove) => void
}) {
  const [items, setItems] = useState(ITEMS)
  const move = useCallback(
    (next: ReorderableListMove) => {
      onMove?.(next)
      setItems((current) => {
        const byId = new Map(current.map((item) => [item.id, item]))
        return next.keys.map((key: Key) => byId.get(key)!)
      })
    },
    [onMove],
  )
  return (
    <div {...stylex.props(widths.wide)}>
      <ReorderableList
        aria-label="Order"
        items={items}
        onMove={move}
        {...props}
      />
    </div>
  )
}

// A pointer on the handle, as React and the list's window listeners hear
// it. A pressed pointer is held at the handle's middle; a move goes to `y`.
function pointer(handle: HTMLElement) {
  const box = handle.getBoundingClientRect()
  const start = box.top + box.height / 2
  const at = (type: string, y: number) =>
    new PointerEvent(type, {
      bubbles: true,
      button: 0,
      clientX: box.left + box.width / 2,
      clientY: y,
      pointerId: 7,
      pointerType: 'mouse',
    })
  return {
    down() {
      act(() => {
        handle.dispatchEvent(at('pointerdown', start))
      })
    },
    move(by: number) {
      act(() => {
        window.dispatchEvent(at('pointermove', start + by))
      })
    },
    up(by: number) {
      act(() => {
        window.dispatchEvent(at('pointerup', start + by))
      })
    },
  }
}

function positionOf(row: Element) {
  return row.querySelector('[data-position]')?.textContent
}

function rowOf(name: string) {
  return handleOf(name).closest('li')!
}

/** How far a `scrollBy` spy's call asked to scroll, down being positive. */
function scrolledBy(spy: MockInstance, call: number) {
  const options: unknown = spy.mock.calls[call].at(0)
  return typeof options === 'object' && options !== null && 'top' in options
    ? options.top
    : undefined
}

// Lets a dialog's animations end and React Aria unmount what closed.
async function settle() {
  for (const animation of document.getAnimations()) {
    animation.finish()
  }
  await act(async () => {})
}

function setup(props: Partial<ReorderableListProps> = {}) {
  const onMove = vi.fn<(move: ReorderableListMove) => void>()
  const view = render(<Ordered onMove={onMove} {...props} />)
  return { ...view, onMove }
}

function status() {
  return screen.getByRole('status')
}

function styleOf(name: string) {
  return getComputedStyle(rowOf(name))
}

beforeEach(() => {
  clearAnnouncer('polite')
})

describe('reorderable list', () => {
  describe('what a screen reader reads', () => {
    it('is a named list of rows, each saying where it is', () => {
      setup()
      const list = screen.getByRole('list', { name: 'Order' })
      const rows = screen.getAllByRole('listitem')
      expect(list.tagName).toBe('UL')
      expect(rows).toHaveLength(5)
      expect(namesInOrder()).toEqual(NAMES)
      expect(rows.map((row) => positionOf(row))).toEqual([
        '1 of 5',
        '2 of 5',
        '3 of 5',
        '4 of 5',
        '5 of 5',
      ])
    })

    it('names each button for its row', () => {
      setup()
      for (const name of NAMES) {
        expect(handleOf(name)).toBeTruthy()
        expect(
          screen.getByRole('button', { name: `Move ${name} up` }),
        ).toBeTruthy()
        expect(
          screen.getByRole('button', { name: `Move ${name} down` }),
        ).toBeTruthy()
      }
    })

    it('describes every handle by the instructions', () => {
      setup()
      const handle = handleOf('Third item')
      const description = document.getElementById(
        handle.getAttribute('aria-describedby')!,
      )
      expect(description?.textContent).toBe(
        'Drag a row by its handle, or move it with the arrows. On the handle, Space picks a row up and the arrow keys move it.',
      )
      expect(getComputedStyle(description!).display).toBe('none')
    })

    it('takes its own instructions and words', () => {
      setup({
        instructions: 'Instructions',
        labels: OWN_LABELS,
      })
      const handle = screen.getByRole('button', { name: 'Grip First item' })
      expect(
        document.getElementById(handle.getAttribute('aria-describedby')!)
          ?.textContent,
      ).toBe('Instructions')
      expect(positionOf(handle.closest('li')!)).toBe('1/5')
    })

    it('disables the first row up and the last row down', () => {
      setup()
      const up = screen.getByRole('button', { name: 'Move First item up' })
      const down = screen.getByRole('button', { name: 'Move Fifth item down' })
      expect(up.hasAttribute('disabled')).toBe(true)
      expect(down.hasAttribute('disabled')).toBe(true)
      expect(
        screen
          .getByRole('button', { name: 'Move First item down' })
          .hasAttribute('disabled'),
      ).toBe(false)
    })

    it('keeps an empty status line at rest', () => {
      setup()
      expect(status().textContent).toBe('')
      expect(status().tagName).toBe('P')
    })

    it('speaks German in a German provider', () => {
      render(
        <I18nProvider locale="de-DE">
          <Ordered />
        </I18nProvider>,
      )
      expect(
        screen.getByRole('button', {
          name: 'Second item nach oben verschieben',
        }),
      ).toBeTruthy()
      expect(positionOf(screen.getAllByRole('listitem')[1])).toBe('2 von 5')
    })

    it.each(['wide', 'phone'] as const)('passes axe, %s', async (width) => {
      const { container } = render(
        <div {...stylex.props(widths[width])}>
          <ReorderableList aria-label="Order" items={ITEMS} onMove={NOTHING} />
        </div>,
      )
      const { violations } = await axe.run(container)
      expect(violations).toEqual([])
    })
  })

  describe('the arrows', () => {
    it('move a row a place and say where it is now', async () => {
      const { onMove } = setup()
      await userEvent.click(
        screen.getByRole('button', { name: 'Move Second item down' }),
      )
      expect(onMove).toHaveBeenCalledTimes(1)
      expect(onMove).toHaveBeenCalledWith({
        from: 1,
        id: 'b',
        keys: ['a', 'c', 'b', 'd', 'e'],
        to: 2,
      })
      expect(namesInOrder()).toEqual([
        'First item',
        'Third item',
        'Second item',
        'Fourth item',
        'Fifth item',
      ])
      await waitFor(() => {
        expect(announced()).toBe('Second item: now 3 of 5.')
      })
    })

    it('keep focus on the arrow that moved the row', async () => {
      setup()
      await userEvent.click(
        screen.getByRole('button', { name: 'Move Third item up' }),
      )
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Move Third item up' }),
      )
      expect(positionOf(rowOf('Third item'))).toBe('2 of 5')
    })

    it('send focus to the other arrow at the top', async () => {
      setup()
      await userEvent.click(
        screen.getByRole('button', { name: 'Move Second item up' }),
      )
      expect(positionOf(rowOf('Second item'))).toBe('1 of 5')
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Move Second item down' }),
      )
    })

    it('send focus to the other arrow at the bottom', async () => {
      setup()
      await userEvent.click(
        screen.getByRole('button', { name: 'Move Fourth item down' }),
      )
      expect(positionOf(rowOf('Fourth item'))).toBe('5 of 5')
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Move Fourth item up' }),
      )
    })

    it('slide the rows that moved, over the row duration', async () => {
      const animate = vi.spyOn(Element.prototype, 'animate')
      setup()
      await userEvent.click(
        screen.getByRole('button', { name: 'Move First item down' }),
      )
      // The two rows that changed places; the button's own ripple aside.
      const slides = animate.mock.calls.filter(
        (_call, call) => animate.mock.contexts[call] instanceof HTMLLIElement,
      )
      expect(slides).toHaveLength(2)
      const [keyframes, options] = slides[0]
      expect(options).toMatchObject({ duration: 200 })
      expect(keyframes).toHaveLength(2)
      animate.mockRestore()
    })
  })

  describe('the handle, from the keyboard', () => {
    it('picks a row up, moves it and drops it', async () => {
      const { onMove } = setup()
      handleOf('Second item').focus()
      await userEvent.keyboard(' ')

      const row = rowOf('Second item')
      expect(row.hasAttribute('data-lifted')).toBe(true)
      expect(positionOf(row)).toBe('2 of 5 · moving')
      expect(status().textContent).toBe(
        'Moving Second item: now 2 of 5. Press Space to drop it here, or Escape to cancel.',
      )

      await userEvent.keyboard('{ArrowDown}{ArrowDown}')
      expect(positionOf(row)).toBe('4 of 5 · moving')
      expect(status().textContent).toContain('now 4 of 5')
      expect(onMove).not.toHaveBeenCalled()

      await userEvent.keyboard(' ')
      expect(onMove).toHaveBeenCalledWith({
        from: 1,
        id: 'b',
        keys: ['a', 'c', 'd', 'b', 'e'],
        to: 3,
      })
      expect(namesInOrder()[3]).toBe('Second item')
      expect(status().textContent).toBe('')
      expect(document.activeElement).toBe(handleOf('Second item'))
      await waitFor(() => {
        expect(announced()).toBe('Second item: now 4 of 5.')
      })
    })

    it('goes to either end with Home and End, and no further', async () => {
      const { onMove } = setup()
      handleOf('Third item').focus()
      await userEvent.keyboard(' {Home}{ArrowUp}')
      expect(positionOf(rowOf('Third item'))).toBe('1 of 5 · moving')
      await userEvent.keyboard('{End}{ArrowDown}')
      expect(positionOf(rowOf('Third item'))).toBe('5 of 5 · moving')
      await userEvent.keyboard('{Enter}')
      expect(onMove).toHaveBeenCalledWith(
        expect.objectContaining({ from: 2, to: 4 }),
      )
    })

    it('puts the row back on Escape, and says so', async () => {
      const { onMove } = setup()
      handleOf('Second item').focus()
      await userEvent.keyboard(' {ArrowDown}{Escape}')
      expect(onMove).not.toHaveBeenCalled()
      expect(namesInOrder()).toEqual(NAMES)
      expect(rowOf('Second item').hasAttribute('data-lifted')).toBe(false)
      expect(document.activeElement).toBe(handleOf('Second item'))
      await waitFor(() => {
        expect(announced()).toBe('Second item: now 2 of 5.')
      })
    })

    it('puts the row back when focus leaves the handle', async () => {
      const { onMove } = setup()
      handleOf('Second item').focus()
      await userEvent.keyboard(' {ArrowDown}')
      await userEvent.tab()
      expect(onMove).not.toHaveBeenCalled()
      expect(rowOf('Second item').hasAttribute('data-lifted')).toBe(false)
      expect(status().textContent).toBe('')
    })

    it('ignores a click on the handle', async () => {
      const { onMove } = setup()
      await userEvent.click(handleOf('Second item'))
      expect(rowOf('Second item').hasAttribute('data-lifted')).toBe(false)
      expect(onMove).not.toHaveBeenCalled()
    })

    // A screen reader's own press arrives as a click with no pointer before
    // it, which React Aria calls virtual. A reader on touch, or in a browse
    // mode, could not move a lifted row, so the list points at the arrows.
    it("points a screen reader's press at the arrows", async () => {
      const { onMove } = setup()
      act(() => {
        handleOf('Second item').click()
      })
      expect(rowOf('Second item').hasAttribute('data-lifted')).toBe(false)
      expect(status().textContent).toBe('')
      expect(onMove).not.toHaveBeenCalled()
      await waitFor(() => {
        expect(announced()).toBe(
          'To move Second item, use the up and down arrows beside it.',
        )
      })
    })

    // A press that leaves focus where it was, as a screen reader's can, must
    // not let a lift outlive the order it was measured in.
    it('puts a lifted row back before an arrow moves a row', async () => {
      const { onMove } = setup()
      handleOf('Second item').focus()
      await userEvent.keyboard(' {ArrowDown}')
      // A press that leaves focus on the lifted handle, so no blur puts the
      // row back first, on an arrow whose move shifts the lifted row's index.
      const arrow = screen.getByRole('button', { name: 'Move First item down' })
      fireEvent.keyDown(arrow, { code: 'Enter', key: 'Enter' })
      fireEvent.keyUp(arrow, { code: 'Enter', key: 'Enter' })
      expect(onMove).toHaveBeenCalledOnce()
      expect(onMove).toHaveBeenCalledWith(
        expect.objectContaining({ from: 0, id: 'a', to: 1 }),
      )
      expect(document.querySelector('[data-lifted]')).toBeNull()
      expect(status().textContent).toBe('')
      expect(namesInOrder()).toEqual([
        'Second item',
        'First item',
        'Third item',
        'Fourth item',
        'Fifth item',
      ])
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Move First item down' }),
      )
    })

    // One line for a reader, the move's, not the lifted row going back first.
    it('says only the move when an arrow ends a lift', async () => {
      setup()
      handleOf('Second item').focus()
      await userEvent.keyboard(' {ArrowDown}')
      act(() => {
        clearAnnouncer('polite')
      })
      const arrow = screen.getByRole('button', { name: 'Move First item down' })
      fireEvent.keyDown(arrow, { code: 'Enter', key: 'Enter' })
      fireEvent.keyUp(arrow, { code: 'Enter', key: 'Enter' })
      await waitFor(() => {
        expect(announced()).not.toBe('')
      })
      expect(announced()).toBe('First item: now 2 of 5.')
    })

    it('drops a row only from its own handle', async () => {
      const { onMove } = setup()
      handleOf('Second item').focus()
      await userEvent.keyboard(' {ArrowDown}')
      const focusOld = vi.spyOn(handleOf('Second item'), 'focus')
      // Another handle's press, with focus still on the lifted one.
      fireEvent.keyDown(handleOf('Fourth item'), { code: 'Space', key: ' ' })
      fireEvent.keyUp(handleOf('Fourth item'), { code: 'Space', key: ' ' })
      expect(onMove).not.toHaveBeenCalled()
      expect(rowOf('Second item').hasAttribute('data-lifted')).toBe(false)
      expect(rowOf('Fourth item').hasAttribute('data-lifted')).toBe(true)
      // Focus is not sent back to the old handle, whose blur would end the
      // new lift.
      expect(focusOld).not.toHaveBeenCalled()
      fireEvent.keyDown(handleOf('Fourth item'), { key: 'Escape' })
    })

    // Each step brings the place the row is drawn at into view in the
    // scroller around the list, as a pointer's drag scrolls at the edge.
    it('scrolls the place a step draws the row at into view', async () => {
      const onMove = vi.fn<(move: ReorderableListMove) => void>()
      render(
        <div data-testid="scroller" {...stylex.props(scroller.box)}>
          <ReorderableList
            aria-label="Scrolled"
            items={ITEMS}
            onMove={onMove}
          />
        </div>,
      )
      const box = screen.getByTestId('scroller')
      const scrollBy = vi.spyOn(box, 'scrollBy')
      const handle = within(box).getByRole('button', {
        name: 'Drag to reorder First item',
      })
      handle.focus()
      await userEvent.keyboard(' {ArrowDown}')
      // Second place is still in view, so nothing scrolls.
      expect(scrollBy).not.toHaveBeenCalled()
      await userEvent.keyboard('{End}')
      expect(scrollBy).toHaveBeenCalledOnce()
      expect(scrolledBy(scrollBy, 0)).toBeGreaterThan(0)
      expect(box.scrollTop).toBeGreaterThan(0)
      await userEvent.keyboard('{Home}')
      expect(scrollBy).toHaveBeenCalledTimes(2)
      expect(scrolledBy(scrollBy, 1)).toBeLessThan(0)
      expect(box.scrollTop).toBe(0)
      await userEvent.keyboard('{Escape}')
    })
  })

  // Escape that puts a lifted row back is the list's alone: the dialog
  // around it stays open, from the keyboard and from a pointer's drag.
  describe('inside a dialog', () => {
    it('keeps the dialog open when Escape puts a lifted row back', async () => {
      const { onMove } = inDialog()
      await settle()
      handleOf('Second item').focus()
      await userEvent.keyboard(' {ArrowDown}{Escape}')
      await settle()
      expect(screen.queryByRole('dialog')).not.toBeNull()
      expect(onMove).not.toHaveBeenCalled()
      expect(rowOf('Second item').hasAttribute('data-lifted')).toBe(false)
      expect(namesInOrder()).toEqual(NAMES)
    })

    it('keeps the dialog open when Escape cancels a drag', async () => {
      const { onMove } = inDialog()
      await settle()
      const handle = handleOf('Second item')
      const drag = pointer(handle)
      drag.down()
      drag.move(80)
      expect(rowOf('Second item').hasAttribute('data-lifted')).toBe(true)
      fireEvent.keyDown(handle, { key: 'Escape' })
      await settle()
      expect(screen.queryByRole('dialog')).not.toBeNull()
      expect(rowOf('Second item').hasAttribute('data-lifted')).toBe(false)
      drag.up(80)
      expect(onMove).not.toHaveBeenCalled()
    })

    // The same press with no row lifted still closes it, so the two cases
    // above are the list's doing rather than a dialog that ignores Escape.
    it('leaves Escape to the dialog when no row is lifted', async () => {
      inDialog()
      await settle()
      handleOf('Second item').focus()
      await userEvent.keyboard('{Escape}')
      await settle()
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull()
      })
    })
  })

  describe('the handle, dragged by a pointer', () => {
    it('follows the pointer, opens a gap, and moves the row on release', () => {
      const { onMove } = setup()
      const row = rowOf('First item')
      const height = row.getBoundingClientRect().height
      const drag = pointer(handleOf('First item'))

      drag.down()
      drag.move(2)
      expect(row.hasAttribute('data-lifted')).toBe(false)

      drag.move(height * 2)
      expect(row.hasAttribute('data-lifted')).toBe(true)
      expect(getComputedStyle(row).transform).not.toBe('none')
      expect(positionOf(row)).toBe('3 of 5 · moving')
      expect(status().textContent).toBe(
        'Moving First item: now 3 of 5. Let go to drop it here.',
      )
      // The two rows it passed move up a place to open the gap.
      expect(positionOf(rowOf('Second item'))).toBe('1 of 5')
      expect(positionOf(rowOf('Third item'))).toBe('2 of 5')
      expect(namesInOrder()).toEqual(NAMES)
      expect(onMove).not.toHaveBeenCalled()

      drag.up(height * 2)
      expect(onMove).toHaveBeenCalledTimes(1)
      expect(onMove).toHaveBeenCalledWith({
        from: 0,
        id: 'a',
        keys: ['b', 'c', 'a', 'd', 'e'],
        to: 2,
      })
      expect(namesInOrder()[2]).toBe('First item')
      expect(status().textContent).toBe('')
    })

    it('puts the row back on Escape, and the release then does nothing', () => {
      const { onMove } = setup()
      const row = rowOf('Second item')
      const height = row.getBoundingClientRect().height
      const drag = pointer(handleOf('Second item'))

      drag.down()
      drag.move(height * 2)
      expect(row.hasAttribute('data-lifted')).toBe(true)
      act(() => {
        document.body.dispatchEvent(
          new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }),
        )
      })
      expect(row.hasAttribute('data-lifted')).toBe(false)
      expect(status().textContent).toBe('')
      drag.up(height * 2)
      expect(onMove).not.toHaveBeenCalled()
      expect(namesInOrder()).toEqual(NAMES)
    })

    it('calls nothing for a drag that ends where it began', () => {
      const { onMove } = setup()
      const drag = pointer(handleOf('Third item'))
      drag.down()
      drag.move(10)
      drag.up(10)
      expect(onMove).not.toHaveBeenCalled()
    })

    it('keeps the lifted row within the list', () => {
      setup()
      const row = rowOf('Fourth item')
      const drag = pointer(handleOf('Fourth item'))
      drag.down()
      drag.move(1000)
      expect(positionOf(row)).toBe('5 of 5 · moving')
      const list = screen.getByRole('list').getBoundingClientRect()
      expect(row.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        list.bottom + 1,
      )
      drag.up(1000)
    })

    it('lets a touch move the row rather than the page', () => {
      setup()
      const grip = handleOf('First item').parentElement!
      expect(getComputedStyle(grip).touchAction).toBe('none')
    })
  })

  describe('layout', () => {
    it('draws each row at least 64px tall, with a divider between', () => {
      setup()
      const rows = screen.getAllByRole('listitem')
      for (const row of rows) {
        expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(64)
      }
      // The first row's border is there but clear, so a drag that draws
      // another row first changes a colour rather than a height.
      expect(getComputedStyle(rows[0]).borderTopWidth).toBe('1px')
      expect(getComputedStyle(rows[0]).borderTopColor).toBe('rgba(0, 0, 0, 0)')
      expect(getComputedStyle(rows[1]).borderTopWidth).toBe('1px')
      expect(getComputedStyle(rows[1]).borderTopColor).not.toBe(
        'rgba(0, 0, 0, 0)',
      )
    })

    it('puts the handle, the name and the arrows in that order', () => {
      setup()
      const row = rowOf('Second item')
      const handle = handleOf('Second item').getBoundingClientRect()
      const name = nameIn(row).getBoundingClientRect()
      const up = screen
        .getByRole('button', { name: 'Move Second item up' })
        .getBoundingClientRect()
      const down = screen
        .getByRole('button', { name: 'Move Second item down' })
        .getBoundingClientRect()
      expect(handle.right).toBeLessThanOrEqual(name.left)
      expect(name.right).toBeLessThanOrEqual(up.left)
      expect(down.left - up.right).toBe(8)
      expect(handle.width).toBe(40)
      expect(up.width).toBe(40)
    })

    it('draws a row glyph at 24px between the handle and the name', () => {
      render(
        <ReorderableList
          aria-label="Order"
          items={WITH_GLYPH}
          onMove={NOTHING}
        />,
      )
      const slot = screen.getByTestId('leading').parentElement!
      expect(slot.getBoundingClientRect().width).toBe(24)
      expect(slot.getBoundingClientRect().height).toBe(24)
    })

    it('draws the dividers in the order a drag draws the rows', async () => {
      setup()
      handleOf('Second item').focus()
      await userEvent.keyboard(' {ArrowDown}')
      // Drawn now: First, Third, the lifted Second, Fourth, Fifth.
      // Every row keeps its 1px border, so the drag changes no height.
      for (const name of NAMES) {
        expect(styleOf(name).borderTopWidth).toBe('1px')
      }
      expect(styleOf('First item').borderTopColor).toBe('rgba(0, 0, 0, 0)')
      expect(styleOf('Third item').borderTopColor).toBe(
        styleOf('Fifth item').borderTopColor,
      )
      expect(styleOf('Fourth item').borderTopColor).toBe('rgba(0, 0, 0, 0)')
      expect(styleOf('Fifth item').borderTopColor).not.toBe('rgba(0, 0, 0, 0)')
      await userEvent.keyboard('{Escape}')
    })

    it('lifts a row onto the surface, past the list either side', async () => {
      setup()
      const row = rowOf('Second item')
      const before = row.getBoundingClientRect()
      handleOf('Second item').focus()
      await userEvent.keyboard(' ')
      const after = row.getBoundingClientRect()
      const style = getComputedStyle(row)
      expect(before.left - after.left).toBe(8)
      expect(after.right - before.right).toBe(8)
      expect(style.borderTopLeftRadius).toBe('16px')
      expect(style.outlineWidth).toBe('2px')
      expect(style.outlineOffset).toBe('-2px')
      expect(style.boxShadow).not.toBe('none')
      await userEvent.keyboard('{Escape}')
    })

    it('wraps a long name rather than overflowing', () => {
      render(
        <div {...stylex.props(widths.phone)}>
          <ReorderableList
            aria-label="Order"
            items={LONG_WORD}
            onMove={NOTHING}
          />
        </div>,
      )
      const row = screen.getByRole('listitem')
      const name = nameIn(row)
      expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth)
      expect(name.getBoundingClientRect().right).toBeLessThanOrEqual(
        row.getBoundingClientRect().right,
      )
    })
  })

  describe('right to left', () => {
    it('puts the handle at the right and the arrows at the left', () => {
      render(
        <div dir="rtl" {...stylex.props(widths.wide)}>
          <ReorderableList aria-label="Order" items={ITEMS} onMove={NOTHING} />
        </div>,
      )
      const handle = handleOf('First item').getBoundingClientRect()
      const down = screen
        .getByRole('button', { name: 'Move First item down' })
        .getBoundingClientRect()
      expect(handle.left).toBeGreaterThan(down.right)
    })

    it('drags the same way up and down', () => {
      const onMove = vi.fn<(move: ReorderableListMove) => void>()
      render(
        <div dir="rtl" {...stylex.props(widths.wide)}>
          <Ordered onMove={onMove} />
        </div>,
      )
      const height = rowOf('First item').getBoundingClientRect().height
      const drag = pointer(handleOf('First item'))
      drag.down()
      drag.move(height)
      drag.up(height)
      expect(onMove).toHaveBeenCalledWith(
        expect.objectContaining({ from: 0, to: 1 }),
      )
    })
  })

  describe('forced colours', () => {
    it('draws the lifted row in Highlight, which keeps its outline', async () => {
      setup()
      handleOf('Second item').focus()
      await userEvent.keyboard(' ')
      const held = declarationsHeld(
        rowOf('Second item'),
        'forced-colors: active',
      )
      expect(held.get('outline-color')).toBe('highlight')
      await userEvent.keyboard('{Escape}')
    })
  })

  describe('reduced motion', () => {
    let animate: MockInstance<Element['animate']>

    beforeEach(() => {
      animate = vi.spyOn(Element.prototype, 'animate')
    })

    afterEach(() => {
      animate.mockRestore()
    })

    it('slides rows over short3, and not at all for reduced motion', () => {
      setup()
      const row = rowOf('Second item')
      const { reduced, resting } = reducedMotionOf(row, 'transition-duration')
      expect(reduced).toBe('0s')
      expect(resting).not.toBe('0s')
      expect(getComputedStyle(row).transitionDuration).toBe('0.2s')
    })

    it('reads the duration off the row, so a zero one slides nothing', async () => {
      setup({ className: 'still' })
      const sheet = document.createElement('style')
      sheet.textContent = '.still li { transition-duration: 0s !important }'
      document.head.append(sheet)
      await userEvent.click(
        screen.getByRole('button', { name: 'Move First item down' }),
      )
      expect(positionOf(rowOf('First item'))).toBe('2 of 5')
      expect(
        animate.mock.contexts.filter((row) => row instanceof HTMLLIElement),
      ).toHaveLength(0)
      sheet.remove()
    })
  })
})

// The marks the list draws, held to their ratios on the two grounds a list
// sits on, in every scheme the library is shown in: each glyph of a button
// that works at 3:1, the names, positions and status line at 4.5:1, and the
// lifted row's outline at 3:1 against the surface it lifts onto and the page
// around it. The marks are counted before they are read, so a list that
// stopped drawing one fails rather than passing on an empty set. The
// disabled arrows are exempt, as WCAG exempts a control that does nothing.
describe.each([...SCHEMES, ...DEMO_SCHEMES])(
  'a reorderable list in %s',
  (_n, scheme) => {
    const list = (
      <div {...stylex.props(widths.wide)}>
        <ReorderableList
          aria-label="Order"
          items={ITEMS.slice(0, 3)}
          onMove={NOTHING}
        />
      </div>
    )

    it('draws its glyphs at 3:1 and its words at 4.5:1', () => {
      drawn(scheme, list, (root, { paper, surface }) => {
        const glyphs = [...root.querySelectorAll('button:not([disabled]) svg')]
        const words = [...root.querySelectorAll('[data-position]')].flatMap(
          (position) => [position.previousElementSibling!, position],
        )
        // Three handles and four working arrows; three names and three
        // positions. The status line is read where it has words, below.
        expect(glyphs).toHaveLength(7)
        expect(words).toHaveLength(6)
        for (const ground of [paper, surface]) {
          for (const glyph of glyphs) {
            expect(
              contrastOf(getComputedStyle(glyph).color, ground),
            ).toBeGreaterThanOrEqual(3)
          }
          for (const word of words) {
            expect(
              contrastOf(getComputedStyle(word).color, ground),
            ).toBeGreaterThanOrEqual(4.5)
          }
        }
      })
    })

    it('outlines the lifted row at 3:1, and says where it is at 4.5:1', () => {
      drawn(scheme, list, (root, { paper, surface }) => {
        const handle = root.querySelector<HTMLElement>('li button')!
        act(() => {
          handle.focus()
        })
        fireEvent.keyDown(handle, { code: 'Space', key: ' ' })
        fireEvent.keyUp(handle, { code: 'Space', key: ' ' })
        const lifted = [...root.querySelectorAll('[data-lifted]')]
        expect(lifted).toHaveLength(1)
        const style = getComputedStyle(lifted[0])
        expect(style.backgroundColor).toBe(surface)
        const line = root.querySelector('[role="status"]')!
        expect(line.textContent).not.toBe('')
        for (const ground of [paper, surface]) {
          expect(contrastOf(style.outlineColor, ground)).toBeGreaterThanOrEqual(
            3,
          )
          expect(
            contrastOf(getComputedStyle(line).color, ground),
          ).toBeGreaterThanOrEqual(4.5)
        }
        fireEvent.keyDown(handle, { code: 'Escape', key: 'Escape' })
      })
    })
  },
)
