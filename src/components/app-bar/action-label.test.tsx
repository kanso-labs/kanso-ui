import type { CSSProperties } from 'react'

import { act, render } from '@testing-library/react'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { I18nProvider } from 'react-aria-components'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import type { AppBarProps } from '.'
import type { ButtonProps } from '../button'

import AppBar from '.'
import { COLLAPSED_BLOCK_SIZE } from '../../hooks/useAppBarScroll'
import { reducedMotionOf } from '../../styles/stylesheet.testing'
import { motionDurationMs } from '../../tokens/values'
import Button from '../button'
import IconButton from '../icon-button'
import Link from '../link'

// A button at the end of an app bar that gives up its label once the bar has
// collapsed. Its own file, since what is read here is the slot and the room
// beside it rather than how the bar follows its page.

const NAME = 'Add item'
const FIGURE = '$1,245.32'
const HEADLINE = `A headline that holds ${FIGURE} overall`

// Kanso's 40px button and its 20px icon.
const CONTROL = 40
const PLUS = (
  <svg fill="none" height="1em" viewBox="0 0 24 24" width="1em">
    <path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth={2} />
  </svg>
)

const PANE = {
  blockSize: '400px',
  inlineSize: '360px',
  overflowY: 'auto',
} satisfies CSSProperties
const LONG = { blockSize: '2000px' } satisfies CSSProperties
const BACK = <IconButton aria-label="Back" />
const SEARCH = <IconButton aria-label="Search" />
const ADD = (
  <Button collapsesLabel icon={PLUS}>
    {NAME}
  </Button>
)
const BOTH = (
  <>
    {ADD}
    {SEARCH}
  </>
)
const LINK = (
  <Button collapsesLabel href="#item" icon={PLUS}>
    {NAME}
  </Button>
)
const PARENT = <Link href="#parent">Parent</Link>

type OpenPage = ReturnType<typeof open>

type PageProps = AppBarProps & {
  /** What the button is given over the prop under test. */
  button?: Pick<
    ButtonProps,
    'collapsesLabel' | 'icon' | 'size' | 'unavailableReason' | 'variant'
  >
  /** Whether the page has its bar yet. */
  hasBar?: boolean
  /** Where the page is scrolled as it opens. */
  opensAt?: number
  width?: string
}

/** The label's box, which comes after the icon's. */
function boxOf(button: Element) {
  const box = button.querySelector('svg')?.parentElement?.nextElementSibling
  if (box == null) {
    throw new Error('expected the button to hold its label in a box')
  }
  return box
}

async function frames() {
  await act(async () => {
    for (let frame = 0; frame < 2; frame += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await nextFrame()
    }
  })
}

/** Whether the button stands over any of the title while the title shows. */
function isCovered({ button, copy }: Pick<OpenPage, 'button' | 'copy'>) {
  const title = copy.firstElementChild!
  return (
    getComputedStyle(title).opacity !== '0' &&
    button.getBoundingClientRect().left < title.getBoundingClientRect().right
  )
}

/** Whether the words are drawn whole in the line that holds them. */
function isWhole(line: Element) {
  const words = document.createRange()
  words.selectNodeContents(line)
  return (
    words.getBoundingClientRect().width <=
    line.getBoundingClientRect().width + 0.5
  )
}

/** What the label's box is drawn at: its width, and how clear it is. */
function labelOf(button: Element) {
  const box = boxOf(button)
  return {
    opacity: Number.parseFloat(getComputedStyle(box).opacity),
    width: box.getBoundingClientRect().width,
  }
}

async function nextFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(resolve)
  })
}

function open(props: PageProps = {}, role: 'button' | 'link' = 'button') {
  const view = render(<Page {...props} />)
  const scroller = view.getByTestId('scroller')
  const bar = view.getByRole('banner')
  const button = view.getByRole(role, { name: NAME })
  return {
    /** Scrolls to `offset`, and lets what that starts come to its end. */
    at: async (offset: number) => {
      scroller.scrollTop = offset
      await frames()
      await settle(bar)
    },
    bar,
    button,
    content: view.getByTestId('content'),
    copy: bar.querySelector('[inert]')!,
    scroller,
    view,
  }
}

function Page({
  button,
  hasBar = true,
  opensAt = 0,
  width = PANE.inlineSize,
  ...props
}: PageProps) {
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    scroller.current?.scrollTo(0, opensAt)
  }, [opensAt])
  const page = useMemo(() => ({ ...PANE, inlineSize: width }), [width])
  return (
    <div data-testid="scroller" ref={scroller} style={page}>
      {hasBar && (
        <AppBar
          collapsedHeadline={FIGURE}
          headline={HEADLINE}
          leading={BACK}
          pinned
          size="md"
          trailing={
            <>
              <Button collapsesLabel icon={PLUS} {...button}>
                {NAME}
              </Button>
              {SEARCH}
            </>
          }
          {...props}
        />
      )}
      <div data-testid="content" style={LONG} />
    </div>
  )
}

/**
 * A root of its own, without the `act` Testing Library renders in. That runs
 * every effect before it returns, which React otherwise leaves for after the
 * first paint.
 */
function rootOf() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  restore.push(() => {
    root.unmount()
    host.remove()
    vi.unstubAllGlobals()
  })
  return {
    /**
     * Draws the page, and returns what the button's first commit left on it,
     * read before React or the browser does anything more: how wide the button
     * is, and what moves in the three frames that follow.
     */
    first: async (props: PageProps) => {
      const committed = new Promise<HTMLElement>((resolve) => {
        const changes = new MutationObserver(() => {
          const button = [...host.querySelectorAll('button')].find(
            ({ textContent }) => textContent === NAME,
          )
          if (button !== undefined) {
            changes.disconnect()
            resolve(button)
          }
        })
        changes.observe(host, { childList: true, subtree: true })
      })
      root.render(<Page {...props} />)
      const button = await committed
      const { width } = button.getBoundingClientRect()
      let moving = 0
      for (let frame = 0; frame < 3; frame += 1) {
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await nextFrame()
        moving += transitionsOf(host).length
      }
      return { moving, width }
    },
    host,
    render: async (props: PageProps) => {
      root.render(<Page {...props} />)
      await nextFrame()
      await nextFrame()
      await nextFrame()
    },
  }
}

/** Has every transition under the element come to its end. */
async function settle(element: Element) {
  await act(async () => {
    for (const transition of transitionsOf(element)) {
      transition.finish()
    }
    await Promise.resolve()
  })
  await frames()
}

function styled(css: string) {
  const sheet = document.createElement('style')
  sheet.textContent = css
  document.head.append(sheet)
  restore.push(() => {
    sheet.remove()
  })
  return sheet
}

function transitionsOf(element: Element) {
  return element
    .getAnimations({ subtree: true })
    .filter((animation) => animation instanceof CSSTransition)
}

/** Where a page's bar and content stand on its way down and back. */
async function travelOf(collapsesLabel: boolean) {
  const page = open({ button: { collapsesLabel } })
  const seen = []
  for (const offset of [0, 20, 40, 60, 80, 500, 30, 0]) {
    // oxlint-disable-next-line no-await-in-loop -- inherently sequential
    await page.at(offset)
    const { top } = page.scroller.getBoundingClientRect()
    seen.push({
      bar: page.bar.getBoundingClientRect().bottom - top,
      content: page.content.getBoundingClientRect().top - top,
      height: page.scroller.scrollHeight,
      offset: page.scroller.scrollTop,
    })
  }
  page.view.unmount()
  return seen
}

const restore: (() => void)[] = []
const errors = vi.fn<() => void>()

// A browser reports a resize loop on the window, and no test here may cause
// one.
beforeEach(() => {
  window.addEventListener('error', errors)
})

afterEach(() => {
  window.removeEventListener('error', errors)
  vi.restoreAllMocks()
  for (const undo of restore.splice(0)) {
    undo()
  }
  const count = errors.mock.calls.length
  errors.mockClear()
  if (count > 0) {
    throw new Error('expected the browser to report no error')
  }
})

describe('a button that gives up its label', () => {
  it('is its icon once the page is scrolled, and has its label at the top', async () => {
    const page = open()
    const wide = page.button.getBoundingClientRect().width
    expect(labelOf(page.button)).toMatchObject({ opacity: 1 })
    expect(wide).toBeGreaterThan(100)

    await page.at(500)
    expect(labelOf(page.button)).toEqual({ opacity: 0, width: 0 })
    const { height, width } = page.button.getBoundingClientRect()
    expect(width).toBeCloseTo(CONTROL, 0)
    expect(height).toBeCloseTo(CONTROL, 0)

    await page.at(0)
    expect(labelOf(page.button)).toMatchObject({ opacity: 1 })
    expect(page.button.getBoundingClientRect().width).toBeCloseTo(wide, 1)
  })

  it('stays one button with one name, and keeps the focus', async () => {
    const page = open()
    act(() => {
      page.button.focus({ preventScroll: true })
    })
    for (const offset of [500, 0, 500]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
      expect(page.view.getAllByRole('button', { name: NAME })).toEqual([
        page.button,
      ])
      expect(page.button).toHaveAccessibleName(NAME)
      expect(document.activeElement).toBe(page.button)
    }
  })

  it('is one link too, that Enter follows at any moment', async () => {
    const page = open({ trailing: LINK }, 'link')
    const follows = vi.fn<(event: Event) => void>((event) => {
      event.preventDefault()
    })
    window.addEventListener('click', follows, true)
    restore.push(() => {
      window.removeEventListener('click', follows, true)
    })
    act(() => {
      page.button.focus({ preventScroll: true })
    })
    let presses = 0
    for (const offset of [500, 0]) {
      page.scroller.scrollTop = offset
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await frames()
      for (const isSettled of [false, true]) {
        if (isSettled) {
          // oxlint-disable-next-line no-await-in-loop -- inherently sequential
          await settle(page.bar)
        }
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await act(async () => {
          await userEvent.keyboard('{Enter}')
        })
        presses += 1
        expect(follows).toHaveBeenCalledTimes(presses)
        expect(document.activeElement).toBe(page.button)
        expect(page.view.getAllByRole('link', { name: NAME })).toEqual([
          page.button,
        ])
        expect(page.button).toHaveAttribute('href', '#item')
      }
      expect(labelOf(page.button).width > 0).toBe(offset === 0)
    }
  })

  it('moves nothing under the bar and never changes the page', async () => {
    const plain = await travelOf(false)
    expect(await travelOf(true)).toEqual(plain)
  })

  it.each(['outlined', 'filled', 'tonal', 'accent', 'text'] as const)(
    'is drawn as any other at the top, %s',
    (variant) => {
      for (const size of ['xs', 'md', 'lg'] as const) {
        const [mine, plain] = [true, false].map((collapsesLabel) => {
          const page = open({ button: { collapsesLabel, size, variant } })
          const { height, width } = page.button.getBoundingClientRect()
          const icon = page.button.querySelector('svg')!
          const inset =
            icon.getBoundingClientRect().left -
            page.button.getBoundingClientRect().left
          page.view.unmount()
          return { height, inset, width }
        })
        expect(mine.height).toBeCloseTo(plain.height, 1)
        expect(mine.inset).toBeCloseTo(plain.inset, 1)
        expect(mine.width).toBeCloseTo(plain.width, 1)
      }
    },
  )

  it.each([
    ['xs', 32],
    ['md', 40],
    ['lg', 56],
  ] as const)('is as wide as it is tall at %s', async (size, side) => {
    for (const variant of ['filled', 'outlined'] as const) {
      const page = open({ button: { size, variant } })
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(500)
      const { height, width } = page.button.getBoundingClientRect()
      expect(width).toBeCloseTo(side, 0)
      expect(height).toBeCloseTo(side, 0)
      page.view.unmount()
    }
  })

  it('takes a press over 48px either way as its icon', async () => {
    const page = open()
    await page.at(500)
    const { height, left, top, width } = page.button.getBoundingClientRect()
    const across = left + width / 2
    const down = top + height / 2
    for (const [x, y] of [
      [across - 23, down],
      [across + 23, down],
      [across, down - 23],
      [across, down + 23],
    ]) {
      expect(page.button.contains(document.elementFromPoint(x, y))).toBe(true)
    }
  })

  it('keeps its end where it is, and reads from the right', async () => {
    const page = open()
    const end = page.button.getBoundingClientRect().right
    await page.at(500)
    expect(page.button.getBoundingClientRect().right).toBeCloseTo(end, 0)
    page.view.unmount()

    const view = render(
      <I18nProvider locale="ar-EG">
        <div dir="rtl">
          <Page />
        </div>
      </I18nProvider>,
    )
    const button = view.getByRole('button', { name: NAME })
    const { left, width } = button.getBoundingClientRect()
    expect(width).toBeGreaterThan(100)
    view.getByTestId('scroller').scrollTop = 500
    await frames()
    await settle(button)
    expect(button.getBoundingClientRect().left).toBeCloseTo(left, 0)
    expect(button.getBoundingClientRect().width).toBeCloseTo(CONTROL, 0)
  })
})

describe('its name while the label is gone', () => {
  it('shows in a tooltip for the keyboard, and describes nothing', async () => {
    const page = open()
    await page.at(500)
    act(() => {
      page.view
        .getByRole('button', { name: 'Back' })
        .focus({ preventScroll: true })
    })
    await act(async () => {
      await userEvent.keyboard('{Tab}')
    })
    await frames()
    expect(document.activeElement).toBe(page.button)
    expect(page.view.getByRole('tooltip').textContent).toBe(NAME)
    expect(page.button).toHaveAccessibleName(NAME)
    expect(page.button).not.toHaveAttribute('aria-describedby')
  })

  it('shows in a tooltip under a pointer', async () => {
    const page = open()
    await page.at(500)
    await act(async () => {
      await userEvent.hover(page.view.getByRole('button', { name: 'Back' }))
      await userEvent.hover(page.button)
    })
    const tooltip = await page.view.findByRole('tooltip', {}, { timeout: 3000 })
    expect(tooltip.textContent).toBe(NAME)
    await act(async () => {
      await userEvent.unhover(page.button)
    })
  })

  it('shows in none while the label is there', async () => {
    const page = open()
    act(() => {
      page.view
        .getByRole('button', { name: 'Back' })
        .focus({ preventScroll: true })
    })
    await act(async () => {
      await userEvent.keyboard('{Tab}')
    })
    await frames()
    expect(document.activeElement).toBe(page.button)
    expect(page.view.queryByRole('tooltip')).toBeNull()
  })
})

describe('the motion', () => {
  it('takes the time of the token, and none under reduced motion', async () => {
    const page = open()
    const box = boxOf(page.button)
    const seconds = `${motionDurationMs.medium1 / 1000}s`
    page.scroller.scrollTop = 500
    await frames()
    expect(getComputedStyle(box).transitionDuration).toBe(seconds)
    expect(reducedMotionOf(box, 'transition-duration').reduced).toBe('0s')
    const lead = box.previousElementSibling!
    expect(getComputedStyle(lead).transitionDuration).toBe(seconds)
    expect(reducedMotionOf(lead, 'transition-duration').reduced).toBe('0s')
    const title = page.copy.firstElementChild!
    expect(getComputedStyle(title).transitionDelay).toBe(seconds)
    expect(reducedMotionOf(title, 'transition-delay').reduced).toBe('0s')
    expect(reducedMotionOf(title, 'transition-duration').reduced).toBe('0s')
  })

  it('shows the figure whole and clear of the button in every frame', async () => {
    const page = open()
    // The bar's first frame, before which a change is not drawn moving.
    await frames()
    const room = page.copy.getBoundingClientRect().width
    page.scroller.scrollTop = 500
    await frames()
    const transitions = transitionsOf(page.bar)
    expect(transitions.length).toBeGreaterThan(0)
    for (const transition of transitions) {
      transition.pause()
    }
    const widths: number[] = []
    let shown = 0
    for (let time = 0; time <= 400; time += 20) {
      for (const transition of transitions) {
        transition.currentTime = time
      }
      const title = page.copy.firstElementChild!
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await frames()
      expect(title.textContent).toBe(FIGURE)
      expect(isWhole(title)).toBe(true)
      expect(page.copy.getBoundingClientRect().width).toBeCloseTo(room, 0)
      const isShown = getComputedStyle(title).opacity !== '0'
      expect(isCovered(page)).toBe(false)
      shown += isShown ? 1 : 0
      widths.push(page.button.getBoundingClientRect().width)
    }
    expect(shown).toBeGreaterThan(0)
    // Narrower and never wider again, through more than its two ends.
    expect(new Set(widths.map(Math.round)).size).toBeGreaterThan(3)
    for (const [index, width] of widths.entries()) {
      expect(width).toBeLessThanOrEqual((widths[index - 1] ?? width) + 0.1)
    }
    await settle(page.bar)
  })

  it('turns round midway, and waits for the label again', async () => {
    const page = open()
    await frames()
    const wide = page.button.getBoundingClientRect().width
    const title = page.copy.firstElementChild!
    const widthAt = async (time: number) => {
      for (const transition of transitionsOf(page.bar)) {
        transition.pause()
        transition.currentTime = time
      }
      await frames()
      expect(isCovered(page)).toBe(false)
      return page.button.getBoundingClientRect().width
    }

    page.scroller.scrollTop = 500
    await frames()
    const going = await widthAt(60)
    expect(going).toBeGreaterThan(CONTROL + 1)
    expect(going).toBeLessThan(wide - 1)

    // Back from where it was, with the title still clear.
    page.scroller.scrollTop = 0
    await frames()
    expect(await widthAt(0)).toBeCloseTo(going, 0)
    expect(getComputedStyle(title).opacity).toBe('0')
    const coming = await widthAt(20)
    expect(coming).toBeGreaterThan(going)

    page.scroller.scrollTop = 500
    await frames()
    expect(await widthAt(0)).toBeCloseTo(coming, 0)
    expect(getComputedStyle(title).opacity).toBe('0')
    for (let time = 0; time <= 400; time += 20) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await widthAt(time)
    }
    await settle(page.bar)
    expect(page.button.getBoundingClientRect().width).toBeCloseTo(CONTROL, 0)
    expect(getComputedStyle(title).opacity).toBe('1')
  })

  it('clears the title before the label is back over it', async () => {
    const page = open()
    await page.at(500)
    const title = page.copy.firstElementChild!
    expect(getComputedStyle(title).opacity).toBe('1')
    page.scroller.scrollTop = 0
    await frames()
    expect(getComputedStyle(title).opacity).toBe('0')
  })

  it('opens as its icon on a page that opens scrolled, with no motion', async () => {
    const page = open({ opensAt: 500 })
    // The scroll is reported in the frame after, before it is drawn.
    await act(async () => {
      await new Promise((resolve) => {
        requestAnimationFrame(resolve)
      })
    })
    expect(page.button.getBoundingClientRect().width).toBeCloseTo(CONTROL, 0)
    expect(transitionsOf(page.bar)).toEqual([])
    expect(getComputedStyle(page.copy.firstElementChild!).opacity).toBe('1')
  })

  it('does the same where there are no scroll timelines', async () => {
    vi.spyOn(CSS, 'supports').mockReturnValue(false)
    styled('*, *::before, *::after { animation: none !important; }')
    const page = open()
    expect(labelOf(page.button)).toMatchObject({ opacity: 1 })
    await page.at(500)
    expect(page.button.getBoundingClientRect().width).toBeCloseTo(CONTROL, 0)
    expect(getComputedStyle(page.copy).opacity).toBe('1')
    await page.at(0)
    expect(page.button.getBoundingClientRect().width).toBeGreaterThan(100)
  })
})

describe('the first frame', () => {
  it.each<[string, PageProps]>([
    ['held collapsed', { collapsed: true, pinned: false }],
    [
      'held collapsed, with a long title alone',
      { collapsed: true, collapsedHeadline: undefined, pinned: false },
    ],
    [
      'with no room for the label',
      { collapsedHeadline: undefined, width: '200px' },
    ],
  ])('has the icon in a bar that arrives %s', async (_name, props) => {
    const { moving, width } = await rootOf().first(props)
    expect(width).toBeCloseTo(CONTROL, 0)
    expect(moving).toBe(0)
  })

  it('has the icon in a bar that arrives on a scrolled page', async () => {
    const page = rootOf()
    const props = { collapsedHeadline: undefined }
    await page.render({ ...props, hasBar: false })
    page.host.firstElementChild!.scrollTop = 500
    await nextFrame()
    const { moving, width } = await page.first(props)
    expect(width).toBeCloseTo(CONTROL, 0)
    expect(moving).toBe(0)
  })

  it('has the icon where the button arrives in a collapsed bar', async () => {
    const page = rootOf()
    await page.render({ trailing: SEARCH })
    page.host.firstElementChild!.scrollTop = 500
    await nextFrame()
    await nextFrame()
    const { moving, width } = await page.first({ trailing: BOTH })
    expect(width).toBeCloseTo(CONTROL, 0)
    expect(moving).toBe(0)
  })

  it('has the label in a bar that arrives open', async () => {
    const { moving, width } = await rootOf().first({})
    expect(width).toBeGreaterThan(100)
    expect(moving).toBe(0)
  })
})

describe('the room beside it', () => {
  it('is the room beside an icon button, at the top and once scrolled', async () => {
    const icons = open({
      trailing: (
        <>
          <IconButton aria-label={NAME} />
          {SEARCH}
        </>
      ),
    })
    await icons.at(500)
    const { width } = icons.copy.getBoundingClientRect()
    const size = getComputedStyle(icons.copy.firstElementChild!).fontSize
    icons.view.unmount()

    const page = open()
    for (const offset of [0, 500, 0]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
      expect(page.copy.getBoundingClientRect().width).toBeCloseTo(width, 0)
      const title = page.copy.firstElementChild!
      expect(title.textContent).toBe(FIGURE)
      expect(isWhole(title)).toBe(true)
      expect(getComputedStyle(title).fontSize).toBe(size)
    }
  })

  it('follows an action that comes and goes', async () => {
    const page = open({ trailing: ADD })
    await page.at(500)
    const { width } = page.copy.getBoundingClientRect()
    page.view.rerender(<Page trailing={BOTH} />)
    await frames()
    expect(page.copy.getBoundingClientRect().width).toBeCloseTo(width - 48, 0)
    page.view.rerender(<Page trailing={ADD} />)
    await frames()
    expect(page.copy.getBoundingClientRect().width).toBeCloseTo(width, 0)
  })

  it('fits the figure in the frame an action grows in', async () => {
    const page = open()
    await page.at(500)
    const { width } = page.copy.getBoundingClientRect()
    const search = page.view.getByRole('button', { name: 'Search' })
    const title = page.copy.firstElementChild!
    /** Whether the figure is whole in the first frame after `change`. */
    const wholeAfter = async (change: () => void) =>
      act(
        async () =>
          new Promise<boolean>((resolve) => {
            requestAnimationFrame(() => {
              change()
              requestAnimationFrame(() => {
                resolve(isWhole(title))
              })
            })
          }),
      )

    // At once, as a page's own action would be, rather than over the time an
    // icon button takes to change its width.
    search.style.transition = 'none'
    const grown = await wholeAfter(() => {
      search.style.inlineSize = '120px'
    })
    expect(grown).toBe(true)
    expect(page.copy.getBoundingClientRect().width).toBeCloseTo(width - 80, 0)
    expect(errors).not.toHaveBeenCalled()

    // By a stylesheet, which only the layout tells of. A browser may report
    // that the room changed in answer to a resize, which is not a loop: it ends
    // with the change.
    const grownMore = await wholeAfter(() => {
      styled('[aria-label="Search"] { min-inline-size: 126px; }')
    })
    expect(grownMore).toBe(true)
    expect(page.copy.getBoundingClientRect().width).toBeCloseTo(width - 86, 0)
    expect(title.textContent).toBe(FIGURE)

    // And in every frame of a change that takes its time.
    search.style.transition = 'inline-size 200ms linear'
    search.style.inlineSize = '180px'
    for (let frame = 0; frame < 16; frame += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      expect(await wholeAfter(() => {})).toBe(true)
    }
    await settle(page.bar)
    errors.mockClear()
    await frames()
    await frames()
    expect(errors).not.toHaveBeenCalled()
  })

  it('is given back when the button is taken out', async () => {
    const page = open()
    await page.at(500)
    page.view.rerender(<Page trailing={SEARCH} />)
    await frames()
    await settle(page.bar)
    const { left } = page.view
      .getByRole('button', { name: 'Search' })
      .getBoundingClientRect()
    const { right } = page.copy.getBoundingClientRect()
    expect(right).toBeLessThanOrEqual(left)
    expect(left - right).toBeLessThan(12)
    expect(getComputedStyle(page.copy.firstElementChild!).opacity).toBe('1')
  })

  it.each([
    ['beside another action', BOTH],
    ['alone', ADD],
  ])('is all there where the page hides it, %s', async (_name, trailing) => {
    const page = open({ trailing })
    const beside = page.copy.getBoundingClientRect().width
    const sheet = styled(
      'header button:not([aria-label]) { display: none !important; }',
    )
    await frames()
    expect(page.copy.getBoundingClientRect().width).toBeGreaterThan(
      beside + CONTROL - 1,
    )
    // No label is there to wait for, on the way down or back.
    const title = page.copy.firstElementChild!
    page.scroller.scrollTop = 500
    await frames()
    expect(getComputedStyle(title).opacity).toBe('1')
    expect(transitionsOf(page.copy)).toEqual([])

    sheet.remove()
    await frames()
    expect(page.button.getBoundingClientRect().width).toBeCloseTo(CONTROL, 0)
    expect(transitionsOf(page.button)).toEqual([])
    expect(page.copy.getBoundingClientRect().width).toBeCloseTo(beside, 0)
    expect(getComputedStyle(title).opacity).toBe('1')
    // Told by the layout alone, which a browser may report — see the test of
    // an action that grows.
    errors.mockClear()
  })

  it('is its icon at the top too where the label has no room', async () => {
    const page = open({ width: '200px' })
    await frames()
    await settle(page.bar)
    expect(page.button.getBoundingClientRect().width).toBeCloseTo(CONTROL, 0)
    expect(page.scroller.scrollWidth).toBe(page.scroller.clientWidth)

    page.scroller.style.inlineSize = '360px'
    await frames()
    await settle(page.bar)
    expect(page.button.getBoundingClientRect().width).toBeGreaterThan(100)
    expect(isWhole(boxOf(page.button))).toBe(true)
  })

  it('keeps the page as long at twice the text size', async () => {
    styled(`:root {
      font-size: 200%;
      --kui-typography-t-label-strong-line-height: 2.5rem;
      --kui-typography-t-label-strong-size: 0.9375rem;
      --kui-typography-t-section-line-height: 1.75rem;
      --kui-typography-t-section-size: 1.375rem;
    }`)
    const page = open({ width: '420px' })
    const { scrollHeight } = page.scroller
    const { height, width } = page.button.getBoundingClientRect()
    expect(width).toBeGreaterThan(150)
    await page.at(500)
    expect(page.button.getBoundingClientRect().width).toBeCloseTo(CONTROL, 0)
    expect(page.button.getBoundingClientRect().height).toBeCloseTo(height, 0)
    expect(page.scroller.scrollHeight).toBe(scrollHeight)
    expect(isWhole(page.copy.firstElementChild!)).toBe(true)
  })
})

describe('the other bars', () => {
  it('has its label while the keyboard holds the bar open', async () => {
    const page = open({ kicker: PARENT })
    await page.at(500)
    act(() => {
      page.view
        .getByRole('button', { name: 'Back' })
        .focus({ preventScroll: true })
    })
    await act(async () => {
      await userEvent.keyboard('{Tab}')
    })
    await frames()
    await settle(page.bar)
    expect(document.activeElement).toBe(
      page.view.getByRole('link', { name: 'Parent' }),
    )
    expect(labelOf(page.button)).toMatchObject({ opacity: 1 })
    expect(page.button.getBoundingClientRect().width).toBeGreaterThan(100)

    await act(async () => {
      await userEvent.keyboard('{Tab}')
    })
    await frames()
    await settle(page.bar)
    expect(document.activeElement).toBe(page.button)
    expect(page.button.getBoundingClientRect().width).toBeCloseTo(CONTROL, 0)
  })

  it('goes with a bar held by `collapsed`', async () => {
    const page = open({ collapsed: false, pinned: false })
    expect(labelOf(page.button)).toMatchObject({ opacity: 1 })
    page.view.rerender(<Page collapsed pinned={false} />)
    await frames()
    await settle(page.bar)
    expect(page.button.getBoundingClientRect().width).toBeCloseTo(CONTROL, 0)
    expect(page.view.getByRole('button', { name: NAME })).toBe(page.button)
    page.view.rerender(<Page collapsed={false} pinned={false} />)
    await frames()
    await settle(page.bar)
    expect(page.button.getBoundingClientRect().width).toBeGreaterThan(100)
  })

  it('is as any other button where nothing collapses', async () => {
    const plain = render(<Button icon={PLUS}>{NAME}</Button>)
    const { width } = plain.getByRole('button').getBoundingClientRect()
    plain.unmount()
    const alone = render(
      <Button collapsesLabel icon={PLUS}>
        {NAME}
      </Button>,
    )
    expect(alone.getByRole('button').getBoundingClientRect().width).toBeCloseTo(
      width,
      1,
    )
    alone.unmount()

    for (const props of [
      { size: 'sm' },
      { button: { unavailableReason: 'Reason' } },
      { button: { icon: undefined } },
    ] satisfies PageProps[]) {
      const page = open(props)
      const before = page.button.getBoundingClientRect().width
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(500)
      expect(page.button.getBoundingClientRect().width).toBeCloseTo(before, 1)
      expect(before).toBeGreaterThan(80)
      page.view.unmount()
    }
  })

  it('has its label on a page from a server until its code runs', async () => {
    const problems = vi.fn<(problem: unknown) => void>()
    vi.spyOn(console, 'error').mockImplementation(problems)
    const element = <Page opensAt={500} />
    const host = document.createElement('div')
    host.innerHTML = renderToString(element)
    document.body.append(host)
    restore.push(() => {
      host.remove()
    })
    const scroller = host.querySelector('[data-testid="scroller"]')!
    scroller.scrollTop = 500
    const button = Array.from(host.querySelectorAll('button')).find(
      ({ textContent }) => textContent === NAME,
    )!
    const copy = host.querySelector('[inert]')!
    expect(button.getBoundingClientRect().width).toBeGreaterThan(100)
    // The title beside it is words cut at their end, and clear of the button.
    expect(copy.firstElementChild!.textContent).toBe(HEADLINE)
    expect(copy.getBoundingClientRect().right).toBeLessThanOrEqual(
      button.getBoundingClientRect().left,
    )

    render(element, {
      container: host,
      hydrate: true,
      onRecoverableError: problems,
    })
    expect(button.getBoundingClientRect().width).toBeCloseTo(CONTROL, 0)
    expect(transitionsOf(host)).toEqual([])
    await frames()
    expect(host.contains(button)).toBe(true)
    expect(copy.firstElementChild!.textContent).toBe(FIGURE)
    expect(isWhole(copy.firstElementChild!)).toBe(true)
    expect(
      host.querySelector('header')!.getBoundingClientRect().bottom -
        scroller.getBoundingClientRect().top,
    ).toBeCloseTo(COLLAPSED_BLOCK_SIZE, 0)
    expect(problems).not.toHaveBeenCalled()
  })
})
