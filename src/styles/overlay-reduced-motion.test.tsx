import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Button from '../components/button'
import Dialog from '../components/dialog'
import FabMenu from '../components/fab-menu'
import Popover from '../components/popover'
import Sheet from '../components/sheet'
import Snackbar from '../components/snackbar'
import Tooltip from '../components/tooltip'
import { reducedMotionOf } from './stylesheet.testing'

/**
 * The element the entry animation is on, which is never the one carrying the
 * role: React Aria nests the dialog inside the panel that moves, so this
 * walks out to the animated ancestor rather than assuming a depth.
 */
function animatedAncestor(from: Element): HTMLElement {
  for (
    let element: Element | null = from;
    element !== null;
    element = element.parentElement
  ) {
    if (
      element instanceof HTMLElement &&
      getComputedStyle(element).animationName !== 'none'
    ) {
      return element
    }
  }

  throw new Error('expected an ancestor to carry an entry animation')
}

/**
 * The two animation durations that reach `element` — the one it rests at and
 * the one `@media (prefers-reduced-motion: reduce)` gives it — read out of the
 * stylesheet through the shared walker in ./stylesheet.testing.ts rather than
 * off a page put into that state.
 */
function animationDurations(element: Element) {
  return reducedMotionOf(element, 'animation-duration')
}

function openDialog() {
  const view = render(
    <Dialog defaultOpen>
      <Button>Open</Button>
      <Dialog.Content>
        <Dialog.Title>Headline</Dialog.Title>
      </Dialog.Content>
    </Dialog>,
  )

  return animatedAncestor(view.getByRole('dialog'))
}

// The surface carries no role of its own; the menu inside it does.
function openFabMenu() {
  const view = render(
    <FabMenu aria-label="Label" defaultOpen icon={null}>
      <FabMenu.Item id="first">First item</FabMenu.Item>
    </FabMenu>,
  )

  return animatedAncestor(view.getByRole('menu'))
}

function openPopover() {
  const view = render(
    <Popover defaultOpen>
      <Button>Open</Button>
      <Popover.Content>
        <Popover.Title>Headline</Popover.Title>
      </Popover.Content>
    </Popover>,
  )

  return animatedAncestor(view.getByRole('dialog'))
}

// The tooltip carries the role itself, so the walk out to the animated
// ancestor stops where it starts.
function openTooltip() {
  const view = render(
    <Tooltip defaultOpen label="Supporting text">
      <Button>Open</Button>
    </Tooltip>,
  )

  return animatedAncestor(view.getByRole('tooltip'))
}

/**
 * Opens a sheet and returns how each scroll that moved its panel was asked
 * to move, `smooth` or `auto`. React Aria reads the reader's preference
 * through `window.matchMedia` and nothing else, so with `reduced` the
 * reduced-motion query is answered as matching and every other query the way
 * the page would — a stub rather than Chromium's emulation, for the reason
 * src/hooks/useRipple.test.tsx gives.
 *
 * The scroll that brings the panel in starts a frame after the sheet opens:
 * React Aria first jumps the scroller past the travel where the panel is
 * still off screen, and asks for the smooth scroll on the next frame, since
 * both in one task can leave the browser at the jumped-to position. So the
 * calls are read once a frame has passed and at least one has been made, which
 * also catches a deferred smooth scroll under reduced motion.
 */
async function scrollsOfSheet({ reduced }: { reduced: boolean }) {
  if (reduced) {
    const matchMedia = window.matchMedia.bind(window)
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      matchMedia(query.includes('prefers-reduced-motion') ? 'all' : query),
    )
  }
  const scrollTo = vi.spyOn(Element.prototype, 'scrollTo')
  const view = render(
    <Sheet defaultOpen>
      <Button>Open</Button>
      <Sheet.Content>
        <Sheet.Title>Headline</Sheet.Title>
      </Sheet.Content>
    </Sheet>,
  )
  const scroller = view.getByRole('dialog').closest('[data-sheet-scroll]')
  const contexts: unknown[] = scrollTo.mock.contexts
  const calls: unknown[][] = scrollTo.mock.calls
  const behaviours = () =>
    calls.flatMap(([options], index) => {
      if (
        contexts[index] !== scroller ||
        typeof options !== 'object' ||
        options === null
      ) {
        return []
      }
      return [
        'behavior' in options && typeof options.behavior === 'string'
          ? options.behavior
          : 'auto',
      ]
    })

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })
  await vi.waitFor(() => {
    expect(behaviours()).not.toHaveLength(0)
  })

  return behaviours()
}

function showSnackbar() {
  const queue = new Snackbar.Queue()
  const view = render(<Snackbar queue={queue} />)

  act(() => {
    queue.add('First item')
  })

  return animatedAncestor(view.getByRole('alertdialog'))
}

const OVERLAYS: ReadonlyArray<{ name: string; open: () => HTMLElement }> = [
  { name: "a dialog's container", open: openDialog },
  { name: "a popover's surface", open: openPopover },
  { name: "a FAB menu's actions", open: openFabMenu },
  { name: "a tooltip's container", open: openTooltip },
]

describe('an overlay that moves as it arrives', () => {
  it.each(OVERLAYS)('animates $name at all', ({ open }) => {
    const { resting } = animationDurations(open())

    expect(resting).toBeDefined()
    expect(resting).not.toBe('0s')
  })

  it.each(OVERLAYS.filter(({ open }) => open !== openDialog))(
    'stops moving $name for a reader who asked for less motion',
    ({ open }) => {
      expect(animationDurations(open()).reduced).toBe('0s')
    },
  )

  // Kanso's dialog fades in under reduced motion rather than appearing at
  // once, as its page asks, so its animation keeps its duration there and
  // the rise it moves by is what goes to zero.
  it("stops moving a dialog's container, which only fades", () => {
    const container = openDialog()
    expect(animationDurations(container).reduced).toBeUndefined()
    expect(reducedMotionOf(container, '--dialog-rise').reduced).toBe('0px')
  })
})

// Kanso's snackbar only fades in for a reader who asked for less motion, so
// its duration stays and the distance it rises is what goes to nothing.
describe("a snackbar's strip, which fades rather than rising", () => {
  it('keeps its fade for a reader who asked for less motion', () => {
    const strip = showSnackbar()
    const { reduced, resting } = animationDurations(strip)

    expect(resting).toBeDefined()
    expect(resting).not.toBe('0s')
    expect(reduced).toBeUndefined()
  })

  it('rises nothing for a reader who asked for less motion', () => {
    const { reduced, resting } = reducedMotionOf(
      showSnackbar(),
      '--snackbar-rise',
    )

    expect(resting).toMatch(/^var\(--/u)
    expect(reduced).toBe('0px')
  })
})

// A sheet's panel arrives by scrolling rather than by an animation, since a
// scroll is what a swipe moves, so there is no animation for the stylesheet
// to stop. React Aria asks for a smooth scroll, and a plain one for a reader
// who asked for less motion, which lands the panel where it rests at once.
describe('a sheet, which arrives by scrolling', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('scrolls its panel in smoothly', async () => {
    expect(await scrollsOfSheet({ reduced: false })).toContain('smooth')
  })

  // Not empty, or a sheet that stopped scrolling at all would pass.
  it('scrolls its panel in place for a reader who asked for less motion', async () => {
    const scrolls = await scrollsOfSheet({ reduced: true })

    expect(scrolls).not.toHaveLength(0)
    expect(scrolls).not.toContain('smooth')
  })
})
