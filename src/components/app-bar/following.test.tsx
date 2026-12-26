import type { CSSProperties } from 'react'

import { act, render } from '@testing-library/react'
import { useLayoutEffect, useRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import type { AppBarProps } from '.'

import AppBar from '.'
import {
  COLLAPSED_BLOCK_SIZE,
  useAppBarScroll,
} from '../../hooks/useAppBarScroll'
import { HANDOVER, RULE_FADE } from '../../hooks/useFollowedScroll'
import { motionDurationMs } from '../../tokens/values'
import Link from '../link'

// A pinned page head following the scroll of the page it sits in. Its own
// file, since every test here scrolls a page rather than rendering a bar.

const STRIP = COLLAPSED_BLOCK_SIZE

// The md page head's own room: 8px over its first line and 24px under its
// last, with a kicker's 18px line and 2px between them.
const HEAD_START = 8
const HEAD_END = 24
const KICKER = 20
const LINE = { lg: 52, md: 40 } as const

// What an md bar of one line gives back, and so how far the page scrolls it.
const RANGE = HEAD_START + LINE.md + HEAD_END

const PHONE = {
  blockSize: '400px',
  inlineSize: '390px',
  overflowY: 'auto',
} satisfies CSSProperties
const NARROW = { ...PHONE, inlineSize: '320px' } satisfies CSSProperties
const NOTCHED = { paddingBlockStart: '30px' } satisfies CSSProperties
const PADDED = { ...PHONE, paddingBlock: '16px' } satisfies CSSProperties
const LONG = { blockSize: '2000px' } satisfies CSSProperties
const BANNER = { blockSize: '50px' } satisfies CSSProperties

const LEADING = <button type="button">Back</button>
const TRAILING = <button type="button">More</button>
const PARENT = <Link href="#parent">Parent</Link>
// One word wider than a phone, whatever the size of the bar.
const LONG_WORD = 'Unterstützungszeilenüberschrift'

const LONG_HEADLINE = 'A headline long enough to need three lines of a phone'

type PageProps = AppBarProps & {
  /** Drawn over the bar, inside the scroller. */
  banner?: boolean
  /** The content's height. */
  body?: CSSProperties
  /** Where the page is scrolled as it opens. */
  opensAt?: number
  page?: CSSProperties
}

/** A finger that takes the page to `offset` and lets go there. */
async function dragTo(scroller: HTMLElement, offset: number) {
  touch(scroller, 'touchstart', 1)
  scroller.scrollTop = offset
  await frames()
  touch(scroller, 'touchend')
}

/** Two frames: one to report a scroll, one to draw what answers it. */
async function frames() {
  await act(async () => {
    for (let frame = 0; frame < 2; frame += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await new Promise((resolve) => {
        requestAnimationFrame(resolve)
      })
    }
  })
}

function Hooked() {
  const { collapsed, onScroll, ref, scrolled } = useAppBarScroll()
  return (
    <div data-testid="scroller" onScroll={onScroll} style={PHONE}>
      <AppBar
        collapsed={collapsed}
        headline="Headline"
        pinned
        ref={ref}
        scrolled={scrolled}
        size="md"
      />
      <div style={LONG} />
    </div>
  )
}

/** How long a word of the element has to be before it may be hyphenated. */
function hyphenLimitOf(element: Element) {
  const style = getComputedStyle(element)
  expect(style.hyphens).toBe('auto')
  return Number.parseInt(style.getPropertyValue('hyphenate-limit-chars'), 10)
}

function opacityOf(element: Element, pseudo?: string) {
  return Number.parseFloat(getComputedStyle(element, pseudo).opacity)
}

function open(props: PageProps = {}) {
  const view = render(<Page {...props} />)
  const scroller = view.getByTestId('scroller')
  const bar = view.getByRole('banner')
  const copy = bar.querySelector('[inert]')
  if (copy === null) {
    throw new Error('expected the bar to draw its headline in the top bar')
  }
  const heading = view.queryByRole('heading')

  /** Every measure the reader could see, from the scroller's own top. */
  const read = () => {
    const { top } = scroller.getBoundingClientRect()
    const from = (element: Element) => element.getBoundingClientRect().top - top
    return {
      bar: bar.getBoundingClientRect().bottom - top,
      content: from(view.getByTestId('content')),
      copy: opacityOf(copy),
      headline: heading === null ? 0 : opacityOf(heading),
      height: scroller.scrollHeight,
      rule: opacityOf(bar, '::after'),
      slots: ['Back', 'More'].map((name) =>
        from(view.getByRole('button', { name })),
      ),
    }
  }
  const at = async (offset: number) => {
    scroller.scrollTop = offset
    await frames()
    return read()
  }
  return { at, bar, copy, heading, read, scroller, view }
}

function Page({
  banner = false,
  body = LONG,
  opensAt = 0,
  page = PHONE,
  ...props
}: PageProps) {
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    scroller.current?.scrollTo(0, opensAt)
  }, [opensAt])
  return (
    <div data-testid="scroller" ref={scroller} style={page}>
      {banner ? <div style={BANNER}>Banner</div> : null}
      <AppBar
        headline="Headline"
        leading={LEADING}
        pinned
        size="md"
        trailing={TRAILING}
        {...props}
      />
      <div data-testid="content" style={body}>
        <a href="#first">First item</a>
      </div>
    </div>
  )
}

function touch(target: Element, type: string, fingers = 0) {
  target.dispatchEvent(
    new TouchEvent(type, {
      bubbles: true,
      touches: Array.from(
        { length: fingers },
        (_, identifier) => new Touch({ identifier, target }),
      ),
    }),
  )
}

async function wait(ms: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, ms)
    })
  })
}

// Longer than the wait for a fling and the settle after it, together.
const SETTLED = 150 + motionDurationMs.medium1 + 200

afterEach(() => {
  vi.restoreAllMocks()
})

describe('following the scroll', () => {
  it('leaves with the page pixel for pixel, the content right under it', async () => {
    const page = open()
    const rest = page.read()
    expect(rest.bar).toBe(STRIP + RANGE)

    for (const offset of [1, 10, 25, 40, 71]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const now = await page.at(offset)
      expect(now.bar).toBeCloseTo(rest.bar - offset, 0)
      expect(now.content).toBeCloseTo(now.bar, 0)
      expect(now.slots).toEqual(rest.slots)
      expect(now.height).toBe(rest.height)
    }

    const past = await page.at(600)
    expect(past.bar).toBeCloseTo(STRIP, 0)
    expect(past.slots).toEqual(rest.slots)
    expect(past.height).toBe(rest.height)
  })

  it('opens again only at the top of the page', async () => {
    const page = open()
    await page.at(900)

    expect((await page.at(300)).bar).toBeCloseTo(STRIP, 0)
    expect((await page.at(RANGE)).bar).toBeCloseTo(STRIP, 0)
    expect((await page.at(RANGE - 20)).bar).toBeCloseTo(STRIP + 20, 0)
    expect((await page.at(0)).bar).toBe(STRIP + RANGE)
  })

  it.each(['md', 'lg'] as const)(
    'always shows a title in the %s bar, and one alone outside the handover',
    async (size) => {
      const page = open({ size })
      const from = HEAD_START + LINE[size] * HANDOVER.start
      const to = HEAD_START + LINE[size] * HANDOVER.end

      for (let offset = 0; offset <= 100; offset += 4) {
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        const { copy, headline } = await page.at(offset)
        expect(copy + headline).toBeCloseTo(1, 2)
        // Halfway between, the weaker of the two is as strong as it gets.
        const weaker = offset <= from || offset >= to ? 0 : 0.5
        expect(Math.min(copy, headline)).toBeLessThanOrEqual(weaker + 0.01)
      }
      const middle = await page.at((from + to) / 2)
      expect(middle.copy).toBeCloseTo(0.5, 1)
    },
  )

  it('hands over later under a kicker, which fades before it', async () => {
    const page = open({ kicker: 'Kicker' })
    const kicker = page.view.getByText('Kicker')

    expect(opacityOf(kicker)).toBe(1)
    const covered = await page.at(HEAD_START + KICKER)
    expect(opacityOf(kicker)).toBeCloseTo(0, 1)
    expect(covered.headline).toBe(1)
    expect((await page.at(HEAD_START + KICKER + LINE.md)).copy).toBe(1)
  })

  it('draws its divider as the collapse ends, whatever `scrolled` says', async () => {
    const page = open({ scrolled: true })

    expect((await page.at(10)).rule).toBe(0)
    expect((await page.at(RANGE - RULE_FADE)).rule).toBeCloseTo(0, 1)
    expect((await page.at(RANGE - RULE_FADE / 2)).rule).toBeCloseTo(0.5, 1)
    expect((await page.at(RANGE)).rule).toBeCloseTo(1, 1)
    expect((await page.at(700)).rule).toBe(1)
    expect(getComputedStyle(page.bar).backgroundImage).toBe('none')
  })

  // What a browser without scroll timelines draws from: the custom properties,
  // which have to come to what the timelines do at every offset.
  it('writes the same fades where there are no scroll timelines', async () => {
    vi.spyOn(CSS, 'supports').mockReturnValue(false)
    const page = open({ kicker: 'Kicker' })
    const kicker = page.view.getByText('Kicker')
    const share = (name: string) =>
      Number(page.bar.style.getPropertyValue(`--app-bar-${name}`))

    for (let offset = 0; offset <= 120; offset += 6) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const now = await page.at(offset)
      expect(share('handover')).toBeCloseTo(now.copy, 1)
      expect(share('rule')).toBeCloseTo(now.rule, 1)
      expect(share('kicker')).toBeCloseTo(1 - opacityOf(kicker), 1)
    }
  })

  it('opens collapsed on a page that opens scrolled', async () => {
    const page = open({ opensAt: 500 })
    await frames()

    const now = page.read()
    expect(now.bar).toBeCloseTo(STRIP, 0)
    expect(now.copy).toBe(1)
    expect(now.headline).toBe(0)
  })

  it('collapses under content over it, and inside a padded scroller', async () => {
    const page = open({ banner: true, page: PADDED })
    // The banner's height, which the page scrolls before the bar is stuck.
    const start = 50

    expect((await page.at(start)).headline).toBe(1)
    const middle = await page.at(start + HEAD_START + LINE.md * 0.45)
    expect(middle.copy).toBeCloseTo(0.5, 1)
    expect((await page.at(start + RANGE)).rule).toBeCloseTo(1, 1)
    // A sticky box keeps clear of its scroller's padding.
    expect((await page.at(600)).bar).toBeCloseTo(16 + STRIP, 0)
  })

  it('keeps the room it was given above its row, as for a notch', async () => {
    const page = open({ style: NOTCHED })
    const { slots } = page.read()

    const now = await page.at(600)
    expect(now.bar).toBeCloseTo(30 + STRIP, 0)
    expect(now.slots).toEqual(slots)
    expect(now.copy).toBe(1)
  })

  it.each<[string, PageProps]>([
    ['a headline of three lines', { headline: LONG_HEADLINE, page: NARROW }],
    ['every line', { kicker: 'Kicker', subtitle: 'Supporting line' }],
    ['a centred headline', { align: 'center', subtitle: 'Supporting line' }],
    ['a subtitle alone', { headline: undefined, subtitle: 'Supporting line' }],
    ['no slots', { leading: undefined, trailing: undefined }],
  ])('collapses to its top bar with %s', async (_, props) => {
    const page = open(props)
    const collapsed = () =>
      page.bar.getBoundingClientRect().bottom -
      page.scroller.getBoundingClientRect().top
    page.scroller.scrollTop = 600
    await frames()

    expect(collapsed()).toBeCloseTo(STRIP, 0)
    expect(opacityOf(page.copy)).toBe(1)
    expect(page.copy.scrollWidth).toBeLessThanOrEqual(page.copy.clientWidth)
    expect(page.copy.getBoundingClientRect().height).toBeLessThanOrEqual(STRIP)
  })

  it('takes its new height when the headline wraps after it opened', async () => {
    const page = open({ headline: LONG_HEADLINE })
    Object.assign(page.scroller.style, { inlineSize: '260px' })
    await frames()

    expect((await page.at(900)).bar).toBeCloseTo(STRIP, 0)
  })

  it('collapses at twice the text size', async () => {
    const sheet = document.createElement('style')
    sheet.textContent = `:root {
      --kui-typography-t-headline-size: 68px;
      --kui-typography-t-headline-line-height: 80px;
      --kui-typography-t-section-size: 44px;
      --kui-typography-t-section-line-height: 56px;
      --kui-typography-t-body-small-size: 28px;
      --kui-typography-t-body-small-line-height: 40px;
    }`
    document.head.append(sheet)
    try {
      const page = open({ subtitle: 'Supporting line' })
      const now = await page.at(900)

      // The top bar grows to hold its two lines, and is what is left.
      expect(now.bar).toBeCloseTo(56 + 2 + 40, 0)
      expect(now.copy).toBe(1)
    } finally {
      sheet.remove()
    }
  })

  // The page never changes length, so the loop a short page once fell into
  // has nothing to start it: it takes the bar as far as it scrolls.
  it('moves as far as a short page scrolls, and never flickers', async () => {
    const page = open({
      body: { blockSize: `${400 - STRIP - RANGE + 40}px` },
    })
    const rest = page.read()

    for (const offset of [10, 20, 30, 40, 60, 80, 40, 40]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const now = await page.at(offset)
      expect(now.bar).toBeCloseTo(rest.bar - Math.min(offset, 40), 0)
      expect(now.content).toBeCloseTo(now.bar, 0)
      expect(now.height).toBe(rest.height)
    }
  })

  it('follows the window where nothing nearer scrolls', async () => {
    const page = open({ page: {} })
    try {
      window.scrollTo(0, 40)
      await frames()
      expect(page.bar.getBoundingClientRect().bottom).toBeLessThan(
        STRIP + RANGE,
      )
      window.scrollTo(0, 900)
      await frames()
      expect(page.bar.getBoundingClientRect().bottom).toBeCloseTo(STRIP, 0)
      expect(opacityOf(page.copy)).toBe(1)
    } finally {
      window.scrollTo(0, 0)
    }
  })

  it('keeps one heading, the same one, through the change', async () => {
    const page = open()
    for (const offset of [0, 26, 60, 500]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
      expect(page.view.getAllByRole('heading')).toEqual([page.heading])
    }
    expect(page.copy.getAttribute('aria-hidden')).toBe('true')
    expect(page.copy.querySelector('h1, h2')).toBeNull()
  })
})

describe('holding a pinned bar', () => {
  it('stays expanded at `false`, and collapsed at `true`', async () => {
    const view = render(<Page collapsed={false} />)
    const bar = view.getByRole('banner')
    view.getByTestId('scroller').scrollTop = 300
    await frames()
    expect(bar.getBoundingClientRect().height).toBe(STRIP + RANGE)
    expect(bar.querySelector('[inert]')).toBeNull()

    view.rerender(<Page collapsed />)
    for (const animation of bar.getAnimations()) {
      animation.finish()
    }
    expect(bar.getBoundingClientRect().height).toBe(STRIP)
  })

  // The way the hook was first documented, with the bar in the scroller.
  it('follows under `useAppBarScroll` too', async () => {
    const view = render(<Hooked />)
    const bar = view.getByRole('banner')
    const scroller = view.getByTestId('scroller')
    scroller.scrollTop = 30
    await frames()

    expect(bar.getBoundingClientRect().height).toBe(STRIP + RANGE)
    expect(
      bar.getBoundingClientRect().bottom - scroller.getBoundingClientRect().top,
    ).toBeCloseTo(STRIP + RANGE - 30, 0)
  })
})

describe('settling', () => {
  it.each([
    [30, 0],
    [45, RANGE],
  ])('takes a finger that lets go at %i to %i', async (from, to) => {
    const page = open()
    await dragTo(page.scroller, from)
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBeCloseTo(to, 0)
  })

  it('leaves the page to a finger that is still down', async () => {
    const page = open()
    touch(page.scroller, 'touchstart', 1)
    await page.at(45)
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBe(45)
  })

  it('stops for a new touch', async () => {
    const page = open()
    await dragTo(page.scroller, 20)
    // Until it has begun to move.
    await vi.waitFor(() => {
      expect(page.scroller.scrollTop).toBeLessThan(20)
    })
    touch(page.scroller, 'touchstart', 1)
    const caught = page.scroller.scrollTop
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBe(caught)
  })

  // An arrow key moves less than half of a tall page head, so settling after
  // it would undo every press.
  it('leaves a scroll no finger made where it is', async () => {
    const page = open()
    await page.at(30)
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBe(30)
  })

  it('leaves the page where it is for a tap', async () => {
    const page = open()
    await page.at(30)
    touch(page.scroller, 'touchstart', 1)
    touch(page.scroller, 'touchend')
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBe(30)
  })

  it('leaves a page too short to collapse on at its end', async () => {
    const page = open({
      body: { blockSize: `${400 - STRIP - RANGE + 30}px` },
    })
    await dragTo(page.scroller, 30)
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBe(30)
  })

  it('leaves the bar where it was let go under reduced motion', async () => {
    const matchMedia = window.matchMedia.bind(window)
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      matchMedia(query.includes('prefers-reduced-motion') ? 'all' : query),
    )
    const page = open()
    await dragTo(page.scroller, 30)
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBe(30)
    expect(page.read().bar).toBeCloseTo(STRIP + RANGE - 30, 0)
  })
})

describe('focus', () => {
  // A link in the page head has left the page once the bar is collapsed, so
  // the bar stands open over the content for as long as the link has focus.
  it('opens the bar for the keyboard in the page head', async () => {
    const page = open({ kicker: PARENT })
    await page.at(500)
    const more = page.view.getByRole('button', { name: 'More' })
    act(() => {
      more.focus({ preventScroll: true })
    })
    await act(async () => {
      await userEvent.keyboard('{Tab}')
    })
    await frames()

    const link = page.view.getByRole('link', { name: 'Parent' })
    expect(document.activeElement).toBe(link)
    const box = link.getBoundingClientRect()
    expect(
      link.contains(
        document.elementFromPoint(box.left + 4, box.top + box.height / 2),
      ),
    ).toBe(true)
    expect(opacityOf(link.parentElement!)).toBe(1)
    expect(page.read()).toMatchObject({ copy: 0, headline: 1 })
    // The browser brings the link to the middle, not the page to its top.
    expect(page.scroller.scrollTop).toBeGreaterThan(200)

    await act(async () => {
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    })
    await frames()
    expect(document.activeElement).toBe(more)
    expect(page.read()).toMatchObject({ copy: 1, headline: 0 })
  })

  // Focus Not Obscured: with the padding the bar's documentation asks for,
  // focus going back up the page never stops under the bar.
  it('leaves focus under the bar clear of it, given scroll padding', async () => {
    const page = open({ page: { ...PHONE, scrollPaddingBlockStart: '56px' } })
    await page.at(400)
    page.view.getByRole('link', { name: 'First item' }).focus()
    await frames()

    const link = page.view.getByRole('link', { name: 'First item' })
    expect(link.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      page.bar.getBoundingClientRect().bottom - 1,
    )
  })
})

// The browser these tests run in has no hyphenation dictionary, so no word is
// hyphenated in it whatever the styles say. What the bar asks for is read
// instead: how long a word has to be before it may be hyphenated.
describe('hyphenation', () => {
  // A page that balances its headings evened "Good afternoon, Grace" by
  // hyphenating a word that fits either line.
  it.each(['sm', 'md', 'lg'] as const)(
    'leaves whole the words a phone’s line holds in the %s bar',
    (size) => {
      const view = render(<AppBar headline="Headline" size={size} />)
      const limit = hyphenLimitOf(view.getByRole('heading'))

      expect(limit).toBeGreaterThan('afternoon,'.length)
      expect(limit).toBeLessThanOrEqual(LONG_WORD.length)
    },
  )
})
