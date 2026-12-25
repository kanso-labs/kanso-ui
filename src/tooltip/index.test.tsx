import type { CSSProperties, ReactElement } from 'react'
import type { MockInstance } from 'vitest'

import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import Button from '../components/button'
import Dialog from '../components/dialog'
import IconButton from '../components/icon-button'
import Tooltip from '../components/tooltip'
import { I18nProvider } from '../react-aria'
import { ThemeScope } from '../theme-scope'

// The tooltip an unavailable IconButton shows its reason in, which stands in
// for Tooltip, so most of what is asserted is that nobody could tell.

const REASON = 'Needs a connection'
const LONG_REASON =
  'Supporting text long enough to run past the width a tooltip is given and wrap'
const ICON = <svg aria-hidden="true" />

// Where the two are put, and so what React Aria's positioning sets and
// `placeTooltip` need not: the offsets it is moved by, the height it caps, and
// the point of the button it hands an entry that grows from there.
const PLACE =
  /^(?:top|right|bottom|left|inset-.*|max-height|max-block-size|transform-origin|--trigger-anchor-point)$/u

const WINDOW = { height: window.innerHeight, width: window.innerWidth }

/** A Tooltip saying what an unavailable button's own does, and that one. */
const BOTH = [
  ['Tooltip', referenceButton],
  ["a reason's tooltip", reasonButton],
] as const

// What a dialog puts focus on as it opens, so the next Tab reaches the button.
const FIRST = <Button>First item</Button>

const AT_ITS_END = { position: 'absolute', right: 0 } as const
const DOWN_THE_PAGE = {
  left: '120px',
  position: 'absolute',
  top: '500px',
} as const
const MOVED = {
  paddingLeft: '200px',
  paddingTop: '100px',
  transform: 'translate(0.5px, 20.5px)',
}
const TALL = { height: '3000px' }

type Frame = (button: ReactElement) => ReactElement

afterEach(async () => {
  document.documentElement.removeAttribute('dir')
  window.scrollTo(0, 0)
  await page.viewport(WINDOW.width, WINDOW.height)
})

function at(style: CSSProperties) {
  return { position: 'fixed', ...style } as const
}

/** What a tooltip draws, and where, to compare one with another. */
function drawn(tooltip: HTMLElement) {
  const style = getComputedStyle(settled(tooltip))
  const { height, left, top, width } = tooltip.getBoundingClientRect()
  return {
    box: { height, left, top, width },
    style: stylesOf(style),
    text: tooltip.textContent,
  }
}

/** What a button's tooltip draws, opened from the keyboard in a frame. */
async function drawnIn(
  view: ReturnType<typeof render>,
  whileOpen?: (button: HTMLElement) => Promise<void> | void,
) {
  // Out of the way of the scroll a frame may have asked for, which would
  // close a tooltip opened before its event arrives.
  await painted()
  // A dialog still rising would move the button from under what is measured.
  for (const animation of document.getAnimations()) {
    animation.finish()
  }
  await userEvent.tab()
  const tooltip = await view.findByRole('tooltip', { hidden: true })
  settled(tooltip)
  await whileOpen?.(view.getByRole('button', { name: 'Search' }))
  const result = drawn(tooltip)
  view.unmount()
  return result
}

/** A frame that positions the button with a style of its own. */
function framed(style: CSSProperties): Frame {
  return (button) => <div style={style}>{button}</div>
}

function inStrictMode(reason: string | undefined) {
  return (
    <StrictMode>
      <IconButton aria-label="Search" unavailableReason={reason}>
        {ICON}
      </IconButton>
    </StrictMode>
  )
}

function inTooltip(reason: string | undefined) {
  return (
    <Tooltip label="Around">
      <IconButton aria-label="Search" unavailableReason={reason}>
        {ICON}
      </IconButton>
    </Tooltip>
  )
}

/** What a button's tooltip draws as it starts to leave, held there. */
async function leavingFrom(view: ReturnType<typeof render>) {
  await userEvent.tab()
  const tooltip = settled(await view.findByRole('tooltip'))
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  for (const animation of tooltip.getAnimations()) {
    animation.pause()
    animation.currentTime = 0
  }
  const { height, left, top, width } = tooltip.getBoundingClientRect()
  const computed = getComputedStyle(tooltip)
  const result = {
    box: { height, left, top, width },
    isLeaving: tooltip.hasAttribute('data-exiting'),
    style: stylesOf(computed),
  }
  view.unmount()
  return result
}

/** Where the middle of an element is, across the window. */
function middleOf(element: Element) {
  const { left, width } = element.getBoundingClientRect()
  return left + width / 2
}

/** Two frames on, when scrolls and resizes have been told of. */
async function painted() {
  await act(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    })
  })
}

/** The same frame and the same step, for Tooltip and then a reason's own. */
async function pairOf(
  reason: string,
  frame: Frame,
  whileOpen?: (button: HTMLElement) => Promise<void> | void,
) {
  const expected = await drawnIn(
    render(frame(referenceButton(reason))),
    whileOpen,
  )
  const actual = await drawnIn(render(frame(reasonButton(reason))), whileOpen)
  return { actual, expected }
}

/** Has the visible part of the window report a pinch, until undone. */
function pinched(to: Partial<Record<keyof VisualViewport, number>>) {
  const seen = window.visualViewport!
  for (const [name, value] of Object.entries(to)) {
    Object.defineProperty(seen, name, { configurable: true, value })
  }
  return () => {
    for (const name of Object.keys(to)) {
      Reflect.deleteProperty(seen, name)
    }
  }
}

/** Rests the pointer clear of a button drawn at the page's corner. */
async function pointerAway() {
  await userEvent.hover(document.documentElement, {
    force: true,
    position: { x: 300, y: 300 },
  })
}

function reasonButton(reason: string) {
  return (
    <IconButton aria-label="Search" unavailableReason={reason}>
      {ICON}
    </IconButton>
  )
}

function referenceButton(reason: string) {
  return (
    <Tooltip label={`Search · ${reason}`} purpose="hint">
      <IconButton aria-label="Search">{ICON}</IconButton>
    </Tooltip>
  )
}

function scrollDown() {
  window.scrollTo(0, 300)
}

/** Out of its fade, so its styles are the ones it rests in. */
function settled(tooltip: HTMLElement) {
  for (const animation of tooltip.getAnimations()) {
    animation.finish()
  }
  return tooltip
}

/** Every computed style but the ones that place it. */
function stylesOf(style: CSSStyleDeclaration) {
  return Object.fromEntries(
    [...style]
      .filter((property) => !PLACE.test(property))
      .map((property) => [property, style.getPropertyValue(property)]),
  )
}

/** The scroll and resize listeners a spy on the window was called with. */
function watching(spy: MockInstance<typeof window.addEventListener>) {
  return spy.mock.calls.filter(
    ([type]) => type === 'scroll' || type === 'resize',
  )
}

describe("a reason's tooltip", () => {
  it.each([
    ['in the middle', REASON, at({ left: '40%', top: '40%' })],
    ['between pixels', REASON, at({ left: '101.3px', top: '80.6px' })],
    ['at the bottom', REASON, at({ bottom: '4.3px', left: '40%' })],
    ['at the left', REASON, at({ left: 0, top: '40%' })],
    ['at the right', REASON, at({ right: 0, top: '40%' })],
    ['at the bottom right', LONG_REASON, at({ bottom: 0, right: 0 })],
    ['over several lines', LONG_REASON, at({ left: '40%', top: '40%' })],
  ])('is drawn where and as Tooltip is, %s', async (_name, reason, style) => {
    const { actual, expected } = await pairOf(reason, framed(style))

    expect(Object.keys(expected.style).length).toBeGreaterThan(100)
    expect(actual).toEqual(expected)
  })

  it.each<[string, Frame]>([
    [
      'in a page scrolled down',
      (button) => (
        <div ref={scrollDown} style={TALL}>
          <div style={DOWN_THE_PAGE}>{button}</div>
        </div>
      ),
    ],
    [
      'in a transformed element',
      framed(
        at({
          left: '200px',
          top: '100px',
          transform: 'translate(30.5px, 20.5px) scale(1.5)',
        }),
      ),
    ],
    [
      'in a clipped element',
      framed(
        at({
          height: '50px',
          left: '200px',
          overflow: 'hidden',
          top: '100px',
          width: '50px',
        }),
      ),
    ],
    [
      'in a ThemeScope inside a transformed element',
      (button) => (
        <div style={MOVED}>
          <ThemeScope>{button}</ThemeScope>
        </div>
      ),
    ],
    [
      'in a Dialog',
      (button) => (
        <Dialog.Content isOpen>
          <Dialog.Header>
            <Dialog.Title>Headline</Dialog.Title>
          </Dialog.Header>
          <Dialog.Body>
            {FIRST}
            {button}
          </Dialog.Body>
        </Dialog.Content>
      ),
    ],
  ])('is drawn where and as Tooltip is, %s', async (_name, frame) => {
    const { actual, expected } = await pairOf(REASON, frame)

    expect(actual).toEqual(expected)
  })

  it.each([
    ['at the start', at({ right: 0, top: '40%' })],
    ['at the end', at({ left: 0, top: '40%' })],
    ['in the middle', at({ left: '40%', top: '40%' })],
  ])(
    'is drawn where and as Tooltip is, right to left, %s',
    async (_name, style) => {
      document.documentElement.dir = 'rtl'
      const { actual, expected } = await pairOf(LONG_REASON, (button) => (
        <I18nProvider locale="ar-EG">
          <div style={style}>{button}</div>
        </I18nProvider>
      ))

      expect(expected.style.direction).toBe('rtl')
      expect(actual).toEqual(expected)
    },
  )

  // As at 400% browser zoom, which leaves a window this size.
  it.each([
    ['below', at({ left: '40%', top: '10px' })],
    ['above', at({ bottom: '10px', left: '40%' })],
  ])('ends at the edge as Tooltip does, %s', async (_name, style) => {
    await page.viewport(320, 120)
    const { actual, expected } = await pairOf(
      `${LONG_REASON}. ${LONG_REASON}`,
      framed(style),
    )

    expect(actual).toEqual(expected)
  })

  it('follows its button as Tooltip does, as the window is resized', async () => {
    const frame = framed(at({ bottom: '40%', left: '30%' }))
    const shrink = async () => {
      await page.viewport(WINDOW.width - 100, WINDOW.height - 100)
      await painted()
    }
    const still = await pairOf(REASON, frame)
    const expected = await drawnIn(
      render(frame(referenceButton(REASON))),
      shrink,
    )
    await page.viewport(WINDOW.width, WINDOW.height)
    const actual = await drawnIn(render(frame(reasonButton(REASON))), shrink)

    expect(expected.box).not.toEqual(still.expected.box)
    expect(actual).toEqual(expected)
  })

  // React Aria measures Tooltip again from where it was, so beside an edge that
  // moves in it wraps narrower than it needs to and meets the edge.
  it('keeps its width and its room as the window closes in on it', async () => {
    const view = render(
      framed(at({ right: 0, top: '40%' }))(reasonButton(LONG_REASON)),
    )
    await userEvent.tab()
    const tooltip = view.getByRole('tooltip')
    const { width } = tooltip.getBoundingClientRect()

    await page.viewport(WINDOW.width - 100, WINDOW.height)
    await painted()

    const after = tooltip.getBoundingClientRect()
    expect(after.width).toBe(width)
    expect(after.right).toBe(document.documentElement.clientWidth - 12)
  })

  describe('while the page is pinched', () => {
    it('opens in the part that is seen, as Tooltip does', async () => {
      const undo = pinched({
        height: 200,
        offsetLeft: 100,
        offsetTop: 60,
        pageLeft: 100,
        pageTop: 60,
        scale: 2,
        width: 200,
      })
      try {
        const { actual, expected } = await pairOf(
          LONG_REASON,
          framed(at({ left: '110px', top: '205px' })),
        )

        expect(expected.box.left).toBeGreaterThanOrEqual(100)
        expect(actual).toEqual(expected)
      } finally {
        undo()
      }
    })

    it('stays where it was as the pinch goes on, as Tooltip does', async () => {
      const { actual, expected } = await pairOf(
        REASON,
        framed(at({ left: '40%', top: '40%' })),
        (button) => {
          const undo = pinched({ scale: 3 })
          button.parentElement!.style.left = '10%'
          act(() => {
            window.visualViewport!.dispatchEvent(new Event('resize'))
          })
          undo()
        },
      )

      expect(expected.box.left).toBeGreaterThan(WINDOW.width * 0.2)
      expect(actual).toEqual(expected)
    })
  })

  // Where a scope sits in an element that places its contents, React Aria
  // keeps Tooltip to that element's edges, which may be outside the window.
  it('keeps to the window in a ThemeScope that is placed', async () => {
    const view = render(
      <div style={at({ left: '60%', right: 0, top: '100px' })}>
        <div style={AT_ITS_END}>
          <ThemeScope>{reasonButton(LONG_REASON)}</ThemeScope>
        </div>
      </div>,
    )
    await userEvent.tab()

    const { right } = view.getByRole('tooltip').getBoundingClientRect()
    expect(right).toBeLessThanOrEqual(document.documentElement.clientWidth - 12)
  })

  it('leaves as Tooltip does', async () => {
    const frame = framed(at({ left: '40%', top: '40%' }))
    const expected = await leavingFrom(render(frame(referenceButton(REASON))))
    const actual = await leavingFrom(render(frame(reasonButton(REASON))))

    expect(expected.style['animation-duration']).toBe('0.1s')
    expect(expected.style['pointer-events']).toBe('none')
    expect(actual).toEqual(expected)
  })

  // Each asked of Tooltip as well, so a difference shows as one failing.
  describe.each(BOTH)('%s', (_name, buttonOf) => {
    it('stays as the pointer moves onto it, and goes as it leaves', async () => {
      vi.useFakeTimers()
      const view = render(buttonOf(REASON))
      try {
        fireEvent.pointerMove(document.body, { pointerType: 'mouse' })
        await userEvent.hover(view.getByRole('button'), { force: true })
        act(() => {
          vi.advanceTimersByTime(600)
        })
        const tooltip = view.getByRole('tooltip')

        await userEvent.hover(tooltip, { force: true })
        act(() => {
          vi.advanceTimersByTime(2000)
        })
        expect(view.getByRole('tooltip')).toBe(tooltip)

        await userEvent.unhover(tooltip, { force: true })
        act(() => {
          vi.advanceTimersByTime(2000)
        })
      } finally {
        vi.useRealTimers()
      }
      await waitFor(() => {
        expect(view.queryByRole('tooltip')).toBeNull()
      })
    })

    it.each([
      ['mouse', 1],
      ['touch', 0],
    ])('answers a %s', (pointerType, count) => {
      vi.useFakeTimers()
      try {
        const view = render(buttonOf(REASON))
        const button = view.getByRole('button')
        fireEvent.pointerMove(document.body, { pointerType })
        fireEvent.pointerEnter(button, { pointerType })
        act(() => {
          vi.advanceTimersByTime(600)
        })

        expect(view.queryAllByRole('tooltip')).toHaveLength(count)
        fireEvent.pointerLeave(button, { pointerType })
        view.unmount()
      } finally {
        vi.useRealTimers()
      }
    })

    it('goes at once as the pointer moves on to the next', async () => {
      await pointerAway()
      vi.useFakeTimers()
      try {
        const view = render(
          <>
            {buttonOf(REASON)}
            {buttonOf(LONG_REASON)}
          </>,
        )
        const [first, second] = view.getAllByRole('button')
        const shown = () =>
          view.queryAllByRole('tooltip').map((tooltip) => tooltip.textContent)
        fireEvent.pointerMove(document.body, { pointerType: 'mouse' })
        fireEvent.pointerEnter(first, { pointerType: 'mouse' })
        act(() => {
          vi.advanceTimersByTime(600)
        })
        expect(shown()).toEqual([`Search · ${REASON}`])

        fireEvent.pointerLeave(first, { pointerType: 'mouse' })
        fireEvent.pointerEnter(second, { pointerType: 'mouse' })

        expect(shown()).toEqual([`Search · ${LONG_REASON}`])
        view.unmount()
      } finally {
        vi.useRealTimers()
      }
    })

    it('goes on Escape, and leaves the dialog around it', async () => {
      const view = render(
        <Dialog.Content defaultOpen>
          <Dialog.Header>
            <Dialog.Title>Headline</Dialog.Title>
          </Dialog.Header>
          <Dialog.Body>
            {FIRST}
            {buttonOf(REASON)}
          </Dialog.Body>
        </Dialog.Content>,
      )
      // Once focus has moved into the dialog.
      await painted()
      await userEvent.tab()
      await view.findByRole('tooltip', { hidden: true })

      await userEvent.keyboard('{Escape}')
      await waitFor(() => {
        expect(view.queryByRole('tooltip', { hidden: true })).toBeNull()
      })
      expect(view.queryByRole('dialog')).not.toBeNull()

      await userEvent.keyboard('{Escape}')
      await waitFor(() => {
        expect(view.queryByRole('dialog')).toBeNull()
      })
    })

    it('goes even where its exit is cancelled', async () => {
      const view = render(buttonOf(REASON))
      await userEvent.tab()
      const tooltip = settled(await view.findByRole('tooltip'))

      fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
      // Until it has drawn a frame there is nothing to cancel.
      await waitFor(() => {
        const exit = tooltip.getAnimations().at(0)
        expect(Number(exit?.currentTime ?? 0)).toBeGreaterThan(0)
      })
      tooltip.style.display = 'none'

      await waitFor(() => {
        expect(tooltip.isConnected).toBe(false)
      })
    })

    it('goes on a scroll, unless a resize brought it', async () => {
      const view = render(buttonOf(REASON))
      await userEvent.tab()
      await view.findByRole('tooltip')

      act(() => {
        window.visualViewport!.dispatchEvent(new Event('resize'))
        document.dispatchEvent(new Event('scroll'))
      })
      // Past any fade, for a tooltip that was on its way out.
      await new Promise((resolve) => {
        setTimeout(resolve, 1000)
      })
      expect(view.queryByRole('tooltip')).not.toBeNull()

      act(() => {
        document.dispatchEvent(new Event('scroll'))
      })
      await waitFor(() => {
        expect(view.queryByRole('tooltip')).toBeNull()
      })
    })
  })

  it('shows while a pointer rests on the button', async () => {
    const view = render(
      <IconButton aria-label="Search" unavailableReason={REASON}>
        {ICON}
      </IconButton>,
    )

    fireEvent.pointerMove(document.body, { pointerType: 'mouse' })
    await userEvent.hover(view.getByRole('button'), { force: true })

    expect((await view.findByRole('tooltip')).textContent).toContain(REASON)
  })

  it('goes on Escape', async () => {
    const view = render(
      <IconButton aria-label="Search" unavailableReason={REASON}>
        {ICON}
      </IconButton>,
    )
    await userEvent.tab()
    expect(view.queryByRole('tooltip')).not.toBeNull()

    await userEvent.keyboard('{Escape}')

    await waitFor(() => {
      expect(view.queryByRole('tooltip')).toBeNull()
    })
  })

  it('goes as its button scrolls, and not as something else does', async () => {
    const view = render(
      <>
        <div data-testid="around">
          <IconButton aria-label="Search" unavailableReason={REASON}>
            {ICON}
          </IconButton>
        </div>
        <div data-testid="beside" />
      </>,
    )
    await userEvent.tab()

    act(() => {
      view.getByTestId('beside').dispatchEvent(new Event('scroll'))
    })
    expect(view.queryByRole('tooltip')).not.toBeNull()

    act(() => {
      view.getByTestId('around').dispatchEvent(new Event('scroll'))
    })
    await waitFor(() => {
      expect(view.queryByRole('tooltip')).toBeNull()
    })
  })

  it('stays centred on its button as either changes size', async () => {
    const frame = framed(at({ left: '40%', top: '40%' }))
    const view = render(frame(reasonButton(REASON)))
    await userEvent.tab()
    const button = view.getByRole('button')
    const tooltip = view.getByRole('tooltip')
    const { width } = tooltip.getBoundingClientRect()

    view.rerender(frame(reasonButton(LONG_REASON)))
    await painted()
    expect(tooltip.getBoundingClientRect().width).toBeGreaterThan(width)
    expect(middleOf(tooltip)).toBeCloseTo(middleOf(button), 0)

    const before = middleOf(button)
    // Its own easing between widths aside.
    button.style.transition = 'none'
    button.style.width = '80px'
    await painted()
    expect(middleOf(button)).toBeGreaterThan(before + 10)
    expect(middleOf(tooltip)).toBeCloseTo(middleOf(button), 0)
  })

  it('leaves nothing listening to the window once it has gone', async () => {
    const added = vi.spyOn(window, 'addEventListener')
    const removed = vi.spyOn(window, 'removeEventListener')
    try {
      const view = render(inStrictMode(REASON))
      await userEvent.tab()
      expect(view.queryByRole('tooltip')).not.toBeNull()
      const listening = watching(added)
      expect(listening.map(([type]) => type)).toContain('scroll')
      expect(listening.map(([type]) => type)).toContain('resize')

      await userEvent.keyboard('{Escape}')
      await waitFor(() => {
        expect(view.queryByRole('tooltip')).toBeNull()
      })

      expect(watching(removed)).toEqual(expect.arrayContaining(listening))
    } finally {
      added.mockRestore()
      removed.mockRestore()
    }
  })

  it('stays inside a ThemeScope around its button', async () => {
    const view = render(
      <ThemeScope data-testid="scope">
        <IconButton aria-label="Search" unavailableReason={REASON}>
          {ICON}
        </IconButton>
      </ThemeScope>,
    )
    await userEvent.tab()

    expect(view.getByTestId('scope').contains(view.getByRole('tooltip'))).toBe(
      true,
    )
  })

  describe('as the reason comes and goes', () => {
    it('leaves the button the same element, with its focus', async () => {
      const view = render(inStrictMode(undefined))
      const before = view.getByRole('button')
      await userEvent.tab()
      expect(document.activeElement).toBe(before)

      view.rerender(inStrictMode(REASON))
      expect(view.getByRole('button')).toBe(before)
      expect(document.activeElement).toBe(before)
      expect(before).toHaveAccessibleDescription(REASON)

      view.rerender(inStrictMode(undefined))
      expect(view.getByRole('button')).toBe(before)
      expect(document.activeElement).toBe(before)
      expect(before).toHaveAccessibleDescription('')
    })

    it('closes for good once there is none', async () => {
      const view = render(inStrictMode(REASON))
      await userEvent.tab()
      expect(view.queryByRole('tooltip')).not.toBeNull()

      view.rerender(inStrictMode(undefined))
      expect(view.queryByRole('tooltip')).toBeNull()

      view.rerender(inStrictMode(REASON))
      expect(view.queryByRole('tooltip')).toBeNull()
    })

    describe('with a Tooltip around the button', () => {
      // A pointer resting where the button is drawn would open its own
      // tooltip too, and hide what focus alone opens.
      beforeEach(pointerAway)

      it('shows the reason alone, from focus', async () => {
        const view = render(inTooltip(REASON))
        await userEvent.tab()

        const tooltips = view.getAllByRole('tooltip')
        expect(tooltips.map((tooltip) => tooltip.textContent)).toEqual([
          `Search · ${REASON}`,
        ])
      })

      it('leaves that Tooltip to work, and in its place, without one', async () => {
        const expected = await drawnIn(
          render(
            <Tooltip label="Around">
              <IconButton aria-label="Search">{ICON}</IconButton>
            </Tooltip>,
          ),
        )
        const actual = await drawnIn(render(inTooltip(undefined)))

        expect(expected.text).toBe('Around')
        expect(actual).toEqual(expected)
      })

      it('lets that Tooltip close, opened before there was a reason', async () => {
        const view = render(inTooltip(undefined))
        await userEvent.tab()
        expect(view.getByRole('tooltip').textContent).toBe('Around')

        view.rerender(inTooltip(REASON))
        act(() => {
          view.getByRole('button').blur()
        })

        await waitFor(() => {
          expect(view.queryByRole('tooltip')).toBeNull()
        })
      })
    })
  })

  it('hydrates what the server wrote, reason and all', async () => {
    const element = (
      <StrictMode>
        <IconButton aria-label="Search" unavailableReason={REASON}>
          {ICON}
        </IconButton>
      </StrictMode>
    )
    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = renderToString(element)
    const written = container.querySelector('button')!
    expect(written).toHaveAccessibleDescription(REASON)

    const onRecoverableError = vi.fn<(error: unknown) => void>()
    const root = await act(async () => {
      await Promise.resolve()
      return hydrateRoot(container, element, { onRecoverableError })
    })

    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(container.querySelector('button')).toBe(written)
    act(() => {
      root.unmount()
    })
    container.remove()
  })
})
