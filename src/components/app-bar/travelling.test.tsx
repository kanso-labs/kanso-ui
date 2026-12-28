import type { CSSProperties, ReactNode } from 'react'

import sans from '@fontsource-variable/roboto-flex/files/roboto-flex-latin-wght-normal.woff2'
import optical from '@fontsource-variable/roboto-serif/files/roboto-serif-latin-opsz-normal.woff2'
import serif from '@fontsource-variable/roboto-serif/files/roboto-serif-latin-wght-normal.woff2'
import { act, render } from '@testing-library/react'
import { useLayoutEffect, useRef } from 'react'
import { renderToString } from 'react-dom/server'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { userEvent } from 'vitest/browser'

import type { AppBarProps } from '.'

import AppBar from '.'
import { COLLAPSED_BLOCK_SIZE } from '../../hooks/useAppBarScroll'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import { motionDurationMs } from '../../tokens/values'
import Button from '../button'
import IconButton from '../icon-button'
import Link from '../link'

// The headline of a following bar on its way to the top bar. Its own file,
// since what is read here is where a title is drawn at each offset, against
// what the page and the top bar's title say, rather than how the bar follows.

const STRIP = COLLAPSED_BLOCK_SIZE

const PHONE = {
  blockSize: '400px',
  inlineSize: '390px',
  overflowY: 'auto',
} satisfies CSSProperties
const NARROW = { ...PHONE, inlineSize: '320px' } satisfies CSSProperties
const LONG = { blockSize: '2000px' } satisfies CSSProperties
const NOTCHED = { paddingBlockStart: '30px' } satisfies CSSProperties
const TINTED = { backgroundColor: 'rgb(200 0 0)' } satisfies CSSProperties

// What a mark takes: nothing, with its foot on the baseline of its line.
const MARK = { display: 'inline-block' } satisfies CSSProperties

const BACK = <IconButton aria-label="Back" />
const PARENT = <Link href="#parent">Parent</Link>
const MORE = <IconButton aria-label="More" />
const TWO = (
  <>
    <IconButton aria-label="Search" />
    {MORE}
  </>
)
const PLUS = <svg height="1em" viewBox="0 0 24 24" width="1em" />
const TALL = <div style={{ blockSize: '80px', inlineSize: '40px' }} />
const HIDDEN = <b hidden>Headline</b>
const WIDE = <div style={{ blockSize: '40px', inlineSize: '200px' }} />

const TWO_LINES = 'A headline that needs two lines'
const THREE_LINES = 'A headline long enough to need three lines of a phone'
const ONE_LONG_LINE = 'Headline of one line'
// As long a line as a phone holds at each size.
const LINE = { lg: 'Headline one', md: ONE_LONG_LINE } as const

type PageProps = AppBarProps & {
  /** The box the scroller is in. */
  around?: CSSProperties
  /** The content's height. */
  body?: CSSProperties
  dir?: 'ltr' | 'rtl'
  /** Where the page is scrolled as it opens. */
  opensAt?: number
  page?: CSSProperties
}

type Point = { x: number; y: number }

/** Holds the headline to its place, and the two opacities to one. */
async function expectFades(page: ReturnType<typeof open>) {
  expect(travels(page.bar)).toBe(false)
  let between = 0
  for (let offset = 0; offset <= page.range; offset += 2) {
    // oxlint-disable-next-line no-await-in-loop -- inherently sequential
    const { copy, headline, large } = await page.at(offset)
    const style = getComputedStyle(page.heading)
    expect(copy + headline).toBeCloseTo(1, 2)
    expect(style.transform).toBe('none')
    expect(style.translate).toBe('none')
    expect(large.start.x).toBeCloseTo(page.rest.large.start.x, 1)
    between += copy > 0 && headline > 0 ? 1 : 0
  }
  expect(between).toBeGreaterThan(0)
  expect(page.read().copy).toBe(1)
  expect(getComputedStyle(page.heading).zIndex).toBe('auto')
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

/** What the bar was handed for the travel, by name. */
function handed(bar: HTMLElement) {
  return Object.fromEntries(
    Array.from(bar.style)
      .filter((name) => name.startsWith('--app-bar-') && !/gone/u.test(name))
      .map((name) => [name, bar.style.getPropertyValue(name)]),
  )
}

function layerOf(element: Element, pseudo?: string) {
  return Number(getComputedStyle(element, pseudo).zIndex)
}

/** The words with a mark at either end, which say where they are drawn. */
function marked(words: ReactNode) {
  return (
    <>
      <i data-mark="start" style={MARK} />
      {words}
      <i data-mark="end" style={MARK} />
    </>
  )
}

/** Answers the query for reduced motion as `reduces` says at the time. */
function motion() {
  const matchMedia = window.matchMedia.bind(window)
  const list = Object.assign(new EventTarget(), { matches: true })
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    query.includes('prefers-reduced-motion')
      ? // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the one part of a query the bar reads
        (list as unknown as MediaQueryList)
      : matchMedia(query),
  )
  return (reduces: boolean) => {
    list.matches = reduces
    list.dispatchEvent(new Event('change'))
  }
}

function opacityOf(element: Element) {
  return Number.parseFloat(getComputedStyle(element).opacity)
}

function open({ headline = 'Headline', ...props }: PageProps = {}) {
  const view = render(<Page headline={marked(headline)} {...props} />)
  const scroller = view.getByTestId('scroller')
  const bar = view.getByRole('banner')
  const heading = view.getByRole('heading')
  const copy = bar.querySelector<HTMLElement>('[inert]')!

  /** Where the marks of a title are drawn, from the scroller's own corner. */
  const placeOf = (title: Element) => {
    const corner = scroller.getBoundingClientRect()
    const at = (end: string): Point => {
      const box = title
        .querySelector(`[data-mark="${end}"]`)!
        .getBoundingClientRect()
      return { x: box.left - corner.left, y: box.bottom - corner.top }
    }
    return { end: at('end'), start: at('start') }
  }
  const read = () => ({
    copy: opacityOf(copy),
    foot:
      bar.getBoundingClientRect().bottom - scroller.getBoundingClientRect().top,
    headline: opacityOf(heading),
    large: placeOf(heading),
    small: placeOf(copy),
  })
  const at = async (offset: number) => {
    scroller.scrollTop = offset
    await frames()
    return read()
  }
  /** How far the page scrolls the bar, and where the headline docks. */
  const rest = read()
  const range = rest.foot - STRIP
  return {
    at,
    bar,
    copy,
    dock: rest.large.start.y - rest.small.start.y,
    heading,
    range,
    read,
    rest,
    scroller,
    view,
  }
}

function Page({
  around,
  body = LONG,
  dir,
  opensAt = 0,
  page = PHONE,
  ...props
}: PageProps) {
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    scroller.current?.scrollTo(0, opensAt)
  }, [opensAt])
  return (
    <div dir={dir} style={around}>
      <div data-testid="scroller" ref={scroller} style={page}>
        <AppBar leading={BACK} pinned size="md" trailing={MORE} {...props} />
        <div data-testid="content" style={body} />
      </div>
    </div>
  )
}

/** What the page's print styles set on the element. */
function printed(element: Element) {
  return declarationsHeld(element, 'print')
}

/** Adds styles to the page for as long as the test runs. */
function styled(css: string) {
  const sheet = document.createElement('style')
  sheet.textContent = css
  document.head.append(sheet)
  restore.push(() => {
    sheet.remove()
  })
}

/** Whether the headline is one the bar has somewhere to take to. */
function travels(bar: HTMLElement) {
  return bar.style.getPropertyValue('--app-bar-travel') !== ''
}

function withoutTimelines() {
  vi.spyOn(CSS, 'supports').mockReturnValue(false)
  styled('*, *::before, *::after { animation: none !important; }')
}

const faces: FontFace[] = []
const restore: (() => void)[] = []

beforeAll(async () => {
  for (const [family, url] of [
    ['Roboto Flex', sans],
    ['Roboto Serif', serif],
    ['Optical Serif', optical],
  ]) {
    const face = new FontFace(family, `url(${url}) format('woff2')`, {
      weight: '100 900',
    })
    document.fonts.add(face)
    faces.push(face)
  }
  await Promise.all(faces.map(async (face) => face.load()))
})

afterAll(() => {
  for (const face of faces) {
    document.fonts.delete(face)
  }
})

afterEach(() => {
  vi.restoreAllMocks()
  for (const undo of restore.splice(0)) {
    undo()
  }
})

describe('the way to the top bar', () => {
  it.each([
    ['md', 'ltr'],
    ['md', 'rtl'],
    ['lg', 'ltr'],
    ['lg', 'rtl'],
  ] as const)(
    'moves with the page, then stands on the title, %s and %s',
    async (size, dir) => {
      const page = open({ dir, headline: LINE[size], size })
      const { dock, range, rest } = page
      const seen: Record<number, ReturnType<typeof page.read>> = {}
      const apart: number[] = []
      const offsets = Array.from({ length: range + 5 }, (_, offset) => offset)
      for (const offset of offsets) {
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        const now = await page.at(offset)
        const { large, small } = now
        seen[offset] = now
        // Nothing of its own moves it up until it is there.
        const up = Math.max(rest.large.start.y - offset, small.start.y)
        expect(Math.abs(large.start.y - up)).toBeLessThanOrEqual(0.5)
        if (offset >= dock) {
          apart.push(
            Math.abs(large.start.x - small.start.x),
            Math.abs(large.end.x - small.end.x),
          )
        }
      }
      expect(apart.length).toBeGreaterThan(10)
      expect(Math.max(...apart)).toBeLessThan(0.5)
      // It only ever comes nearer, and never by a jump.
      const way = Math.sign(rest.small.start.x - rest.large.start.x)
      for (const offset of offsets.slice(1)) {
        const step =
          (seen[offset].large.start.x - seen[offset - 1].large.start.x) * way
        expect(step).toBeGreaterThanOrEqual(-0.05)
        expect(step).toBeLessThan(4)
        const wide = (at: number) =>
          Math.abs(seen[at].large.end.x - seen[at].large.start.x)
        expect(wide(offset - 1) - wide(offset)).toBeGreaterThanOrEqual(-0.05)
      }
      // The way back is the same one.
      for (const offset of [70, 49, 42, 35, 28, 14, 0]) {
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        expect(await page.at(offset)).toEqual(seen[offset])
      }
    },
  )

  it('takes the size of the title, by its type and by its words', async () => {
    styled(':root { --kui-typography-t-section-tracking: 1px; }')
    const page = open({ headline: ONE_LONG_LINE })
    const now = await page.at(page.dock + 1)
    const { a, d } = new DOMMatrixReadOnly(
      getComputedStyle(page.heading).transform,
    )

    expect(d).toBeCloseTo(22 / 34, 3)
    expect(a).toBeGreaterThan(d + 0.02)
    expect(Math.abs(now.large.end.x - now.small.end.x)).toBeLessThan(0.75)
  })

  // One font draws other letters at 34px than at 22px, and neither role's own
  // letter spacing says so.
  it.each(['md', 'lg'] as const)(
    'ends where the title ends in a font of optical sizes, %s',
    async (size) => {
      styled(`:root {
        --kui-typography-t-display-font: 'Optical Serif';
        --kui-typography-t-headline-font: 'Optical Serif';
        --kui-typography-t-section-font: 'Optical Serif';
      }`)
      const page = open({ headline: LINE[size], size, trailing: undefined })
      const { large, small } = await page.at(page.dock + 1)
      expect(Math.abs(large.end.x - small.end.x)).toBeLessThan(0.75)
    },
  )

  it.each<[string, PageProps]>([
    ['Back and an action', {}],
    ['no kicker, in lg', { size: 'lg' }],
    ['a kicker', { kicker: 'Kicker' }],
    ['a wide slot', { leading: WIDE }],
    ['two lines', { headline: TWO_LINES, trailing: TWO }],
    ['right to left', { dir: 'rtl', headline: TWO_LINES, trailing: TWO }],
  ])('is never drawn over a control, with %s', async (_, props) => {
    const page = open(props)
    const slots = [...page.bar.firstElementChild!.children].filter(
      (part) =>
        part !== page.copy &&
        !part.contains(page.heading) &&
        part.childElementCount > 0,
    )
    const isEnd = (slot: Element) => slot === slots.at(-1)
    const cover = [...page.bar.firstElementChild!.children].find(
      (part) => part.childElementCount === 0,
    )!
    for (let offset = 0; offset <= page.range; offset += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
      const words = document.createRange()
      words.selectNodeContents(page.heading)
      const lines = [...words.getClientRects()].filter(({ width }) => width > 0)
      for (const slot of slots) {
        // At its end it goes behind the bar's own paper instead.
        if (isEnd(slot) && getComputedStyle(cover).display !== 'none') {
          continue
        }
        for (const control of slot.children) {
          const box = control.getBoundingClientRect()
          const isOver = lines.some(
            (line) =>
              line.top < box.bottom - 0.5 &&
              line.bottom > box.top + 0.5 &&
              line.left < box.right - 0.5 &&
              line.right > box.left + 0.5,
          )
          expect(isOver).toBe(false)
        }
      }
    }
  })

  it('is over the paper of the top bar, and under its slots', async () => {
    const page = open({ style: TINTED })
    await page.at(page.dock + 1)
    const row = page.bar.firstElementChild!

    expect(layerOf(page.heading)).toBeGreaterThanOrEqual(
      layerOf(row, '::before'),
    )
    expect(layerOf(page.heading)).toBeLessThan(layerOf(row.firstElementChild!))
    expect(layerOf(page.heading)).toBeLessThan(layerOf(page.copy))
  })

  it('takes a headline of an icon, a span and words', async () => {
    const page = open({
      headline: (
        <>
          <svg height="28" width="28" /> <span lang="en">Item</span> name
        </>
      ),
    })
    const { large, small } = await page.at(page.dock + 1)

    expect(travels(page.bar)).toBe(true)
    expect(Math.abs(large.start.y - small.start.y)).toBeLessThan(0.5)
    expect(Math.abs(large.start.x - small.start.x)).toBeLessThan(0.5)
    expect(Math.abs(large.end.x - small.end.x)).toBeLessThan(0.75)
  })

  // A slot this tall leaves the title less way to come than the page scrolls.
  it('stands on the title beside a slot taller than it', async () => {
    const page = open({ trailing: TALL })
    await page.at(0)
    const { large, small } = await page.at(page.scroller.scrollHeight)
    expect(Math.abs(large.start.y - small.start.y)).toBeLessThan(0.5)
    const near = await page.at(68)
    expect(Math.abs(near.large.start.y - near.small.start.y)).toBeLessThan(0.5)
  })
})

describe('the change at the title', () => {
  it.each(['md', 'lg'] as const)(
    'has the title whole before the headline goes, %s',
    async (size) => {
      const page = open({ size })
      let both = 0
      for (let offset = 0; offset <= page.range; offset += 1) {
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        const { copy, headline } = await page.at(offset)
        const isOnItsWay = offset < page.dock - 0.5
        expect(isOnItsWay ? copy : 0).toBe(0)
        expect(isOnItsWay ? headline : 1).toBe(1)
        expect(Math.max(copy, headline)).toBeGreaterThan(0.99)
        both += Math.min(copy, headline) > 0 ? 1 : 0
      }
      expect(both).toBeGreaterThan(3)
      expect(page.read()).toMatchObject({ copy: 1, headline: 0 })
    },
  )

  it.each([
    ['two lines', TWO_LINES],
    ['three lines', THREE_LINES],
  ])('has %s gone before the foot of the bar', async (_, headline) => {
    const page = open({ headline, page: NARROW })
    let last = 0
    for (let offset = 0; offset <= page.range; offset += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const now = await page.at(offset)
      const { bottom } = page.heading.getBoundingClientRect()
      const below =
        bottom - page.scroller.getBoundingClientRect().top - now.foot
      const isDrawn = now.headline > 0.01
      expect(isDrawn ? below : 0).toBeLessThanOrEqual(0.5)
      last = isDrawn ? offset : last
      // Two readings of other words, which cross instead.
      expect(now.copy + now.headline).toBeCloseTo(1, 1)
    }
    expect(last).toBeGreaterThan(page.dock)
    expect(last).toBeLessThan(page.range)
    expect(page.copy.firstElementChild!.scrollWidth).toBeGreaterThan(
      page.copy.clientWidth,
    )
  })

  it('goes behind the paper at the end where it is wider than the room', async () => {
    const page = open({
      headline: ONE_LONG_LINE,
      page: NARROW,
      trailing: (
        <>
          {TWO}
          <IconButton aria-label="Edit" />
        </>
      ),
    })
    await page.at(page.dock + 1)
    const cover =
      page.bar.firstElementChild!.lastElementChild!.previousElementSibling!
    const box = cover.getBoundingClientRect()

    expect(getComputedStyle(cover).display).toBe('block')
    expect(box.left).toBeCloseTo(page.copy.getBoundingClientRect().right, 0)
    expect(box.right).toBeCloseTo(page.bar.getBoundingClientRect().right, 0)
    page.view.unmount()

    // A bar in a colour one sees through looks denser there.
    const roomy = open()
    expect(
      getComputedStyle(
        roomy.bar.firstElementChild!.lastElementChild!.previousElementSibling!,
      ).display,
    ).toBe('none')
  })

  it('takes no pointer once it has gone, and does while it is there', async () => {
    const page = open({ headline: <a href="#item">Item</a> })
    const link = page.heading.querySelector('a')!
    const isHit = () => {
      const box = link.getBoundingClientRect()
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      return link.contains(hit)
    }
    expect(isHit()).toBe(true)
    await page.at(page.dock - 5)
    expect(isHit()).toBe(true)
    await page.at(page.range + 50)
    expect(isHit()).toBe(false)
    await page.at(0)
    expect(isHit()).toBe(true)
  })
})

describe('a bar whose titles fade across', () => {
  // oxlint-disable-next-line vitest/expect-expect -- held by `expectFades`
  it.each<[string, PageProps]>([
    ['a shorter title', { collapsedHeadline: marked('Item') }],
    ['a centred bar', { align: 'center' }],
  ])('is one with %s', async (_, props) => {
    await expectFades(open(props))
  })

  // oxlint-disable-next-line vitest/expect-expect -- `expectFades` holds them
  it('is one without scroll timelines', async () => {
    withoutTimelines()
    await expectFades(open())
  })

  it('is one for less motion, from when it is asked for', async () => {
    const reduce = motion()
    const page = open()
    await expectFades(page)
    await page.at(0)
    act(() => {
      reduce(false)
    })
    expect(travels(page.bar)).toBe(true)
    await page.at(page.dock + 1)
    act(() => {
      reduce(true)
    })
    await page.at(0)
    await expectFades(page)
  })

  it('is one before anything is measured', async () => {
    const host = document.createElement('div')
    host.innerHTML = renderToString(<Page headline={marked('Headline')} />)
    document.body.append(host)
    restore.push(() => {
      host.remove()
    })
    const heading = host.querySelector('h1')!
    const copy = host.querySelector('[inert]')!
    const scroller = host.querySelector('[data-testid="scroller"]')!
    for (const offset of [0, 20, 26, 40, 60, 72]) {
      scroller.scrollTop = offset
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await frames()
      expect(getComputedStyle(heading).transform).toBe('none')
      expect(getComputedStyle(heading).translate).toBe('none')
      expect(getComputedStyle(heading).zIndex).toBe('auto')
      expect(opacityOf(heading) + opacityOf(copy)).toBeCloseTo(1, 2)
    }
    expect(opacityOf(copy)).toBe(1)
  })

  it('has nowhere to go in a bar that does not follow', () => {
    for (const props of [
      { size: 'sm' },
      { variant: 'web' },
      { collapsed: false },
      { collapsed: true },
    ] as const) {
      const view = render(
        <AppBar headline="Headline" pinned size="md" {...props} />,
      )
      expect(travels(view.getByRole('banner'))).toBe(false)
      const title = view.getByText('Headline')
      expect(getComputedStyle(title).transform).toBe('none')
      expect(getComputedStyle(title).position).toBe('static')
      view.unmount()
    }
  })
})

describe('what it keeps working', () => {
  it('has the headline whole in its place for the keyboard', async () => {
    const page = open({ headline: TWO_LINES, kicker: PARENT, page: NARROW })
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
    const now = page.read()

    expect(document.activeElement).toBe(
      page.view.getByRole('link', { name: 'Parent' }),
    )
    expect(now).toMatchObject({ copy: 0, headline: 1 })
    expect(now.large.start.x).toBeCloseTo(page.rest.large.start.x, 0)
    expect(now.large.start.y).toBeCloseTo(page.rest.large.start.y, 0)
    expect(now.large.end.x).toBeCloseTo(page.rest.large.end.x, 0)
    const style = getComputedStyle(page.heading)
    expect(style.clipPath).toBe('none')
    expect(style.pointerEvents).toBe('auto')
    // Drawn over rather than taken off, for the reason the fades are.
    expect(style.animationName.split(', ')).toHaveLength(3)
  })

  it('stands in for a title that a label is over', async () => {
    const page = open({
      headline: ONE_LONG_LINE,
      trailing: (
        <Button collapsesLabel icon={PLUS}>
          Add item
        </Button>
      ),
    })
    // The bar's first frame, before which a change is not drawn moving.
    await frames()
    const title = page.copy.firstElementChild!
    const trailing = page.view.getByRole('button', {
      name: 'Add item',
    }).parentElement!
    await page.at(500)
    const going = title.getAnimations()
    expect(going.length).toBeGreaterThan(0)
    for (const transition of going) {
      transition.pause()
    }
    const time = motionDurationMs.medium1 + motionDurationMs.short2
    for (const share of [0, 0.3, 0.7, 0.9]) {
      for (const transition of going) {
        transition.currentTime = time * share
      }
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await frames()
      expect(opacityOf(title)).toBeLessThan(1)
      expect(page.read().headline).toBe(1)
      // And behind the slot, where that is still wider than its column.
      expect(getComputedStyle(trailing).backgroundColor).toBe(
        getComputedStyle(page.bar).backgroundColor,
      )
    }
    await act(async () => {
      for (const transition of going) {
        transition.finish()
      }
      await Promise.resolve()
    })
    await frames()
    expect(opacityOf(title)).toBe(1)
    expect(page.read()).toMatchObject({ copy: 1, headline: 0 })
    expect(getComputedStyle(trailing).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(await page.at(0)).toMatchObject({ copy: 0, headline: 1 })
  })

  it('stands in with its first line alone', async () => {
    const page = open({
      headline: TWO_LINES,
      page: NARROW,
      trailing: (
        <Button collapsesLabel icon={PLUS}>
          Add item
        </Button>
      ),
    })
    await frames()
    await page.at(500)
    for (const transition of page.copy.firstElementChild!.getAnimations()) {
      transition.pause()
    }
    expect(page.read().headline).toBe(1)
    expect(getComputedStyle(page.heading).clipPath).toMatch(/^inset\(0px/u)
    const lines = page.heading.getBoundingClientRect().height
    const kept = /\s([\d.]+)px\)$/u.exec(
      getComputedStyle(page.heading).clipPath,
    )!
    expect(Number(kept[1])).toBeGreaterThan(lines / 2)
  })

  // Wherever such a page is left, one title is there whole.
  it.each([
    ['one line', 'Headline'],
    ['two lines', TWO_LINES],
  ])('ends a short page with a title whole, of %s', async (_, headline) => {
    const { dock, range, view } = open({ headline, page: NARROW })
    const tall = view.getByRole('banner').getBoundingClientRect().height
    view.unmount()
    for (let room = 10; room <= range; room += 5) {
      const page = open({
        body: { blockSize: `${400 - tall + room}px` },
        headline,
        page: NARROW,
      })
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const { copy, headline: left } = await page.at(room)
      expect(page.scroller.scrollTop).toBeCloseTo(room, 0)
      expect(Math.max(copy, left)).toBeGreaterThan(0.99)
      expect(Math.min(copy, left)).toBeLessThan(0.01)
      expect(room < dock ? copy : 0).toBe(0)
      page.view.unmount()
    }
  })

  it('draws a page that opens scrolled as one scrolled there', async () => {
    const page = open()
    const offsets = [30, Math.round(page.dock) + 2, 500]
    const drawn = []
    for (const offset of offsets) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      drawn.push(await page.at(offset))
    }
    page.view.unmount()
    for (const [index, opensAt] of offsets.entries()) {
      const restored = open({ opensAt })
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await frames()
      expect(restored.read()).toEqual(drawn[index])
      restored.view.unmount()
    }
  })

  it.each<[string, number, PageProps]>([
    ['zoomed', 2, { around: { zoom: 2 } }],
    ['zoomed by a part', 1.25, { around: { zoom: 1.25 } }],
    ['scaled', 1.5, { around: { transform: 'scale(1.5)' } }],
    ['under a notch', 1, { style: NOTCHED }],
    ['in a measure', 1, { contentMaxInlineSize: '300px' }],
  ])('stands on the title %s', async (_, factor, props) => {
    const page = open(props)
    const offset = page.dock / factor
    for (const past of [1, 5, 9]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const { large, small } = await page.at(offset + past)
      expect(Math.abs(large.start.y - small.start.y)).toBeLessThan(0.5 * factor)
      expect(Math.abs(large.start.x - small.start.x)).toBeLessThan(0.5 * factor)
      expect(Math.abs(large.end.x - small.end.x)).toBeLessThan(0.75 * factor)
    }
  })

  it('stands on the title at twice the text size, with a subtitle', async () => {
    styled(`:root {
      --kui-typography-t-headline-size: 68px;
      --kui-typography-t-headline-line-height: 80px;
      --kui-typography-t-section-size: 44px;
      --kui-typography-t-section-line-height: 56px;
      --kui-typography-t-body-small-size: 28px;
      --kui-typography-t-body-small-line-height: 40px;
    }`)
    const page = open({ headline: 'Item', subtitle: 'Supporting line' })
    const { large, small } = await page.at(page.dock + 1)
    expect(Math.abs(large.start.y - small.start.y)).toBeLessThan(0.5)
    expect(Math.abs(large.end.x - small.end.x)).toBeLessThan(0.75)
  })

  it('has a bar of its own in each of two scrollers', async () => {
    const view = render(
      <>
        <Page headline={marked('First item')} />
        <Page headline={marked('Second item')} />
      </>,
    )
    const [first, second] = view.getAllByRole('heading')
    view.getAllByTestId('scroller')[1].scrollTop = 40
    await frames()
    expect(getComputedStyle(first).transform).toMatch(/none|1, 0, 0, 1, 0, 0/u)
    expect(getComputedStyle(second).transform).toMatch(/matrix\(0\./u)
  })

  it.each(['ltr', 'rtl'] as const)(
    'never scrolls the page sideways, %s',
    async (dir) => {
      const page = open({
        dir,
        headline: 'Headline of a line as wide as it gets here',
        leading: WIDE,
        page: NARROW,
      })
      for (let offset = 0; offset <= page.range + 10; offset += 3) {
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await page.at(offset)
        expect(page.scroller.scrollWidth).toBe(page.scroller.clientWidth)
      }
    },
  )

  it('prints the headline where it is laid out', () => {
    const { bar, heading } = open()

    expect(printed(heading).get('animation-name')).toBe('none')
    expect(printed(heading).get('clip-path')).toBe('none')
    expect(printed(heading.parentElement!).get('overflow-y')).toBe('visible')
    const cover =
      bar.firstElementChild!.lastElementChild!.previousElementSibling!
    expect(printed(cover).get('display')).toBe('none')
  })

  it('is one heading at every offset, and its copy is out of the way', async () => {
    const page = open()
    for (const offset of [0, 30, page.dock + 2, 500]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
      expect(page.view.getAllByRole('heading')).toEqual([page.heading])
      expect(page.heading).toHaveAccessibleName('Headline')
      expect(page.copy.inert).toBe(true)
    }
  })
})

describe('the measure', () => {
  it('reads the same wherever the page is scrolled', async () => {
    const page = open({ headline: TWO_LINES, page: NARROW })
    const first = handed(page.bar)
    expect(first['--app-bar-travel']).toMatch(/^translate/u)
    for (const offset of [20, page.dock + 3, page.range, 700]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
      act(() => {
        window.dispatchEvent(new Event('resize'))
      })
      expect(handed(page.bar)).toEqual(first)
    }
  })

  it('leaves nothing of its own in the headline', () => {
    const { copy, heading } = open()
    for (const line of [heading, copy.firstElementChild!]) {
      expect(line.querySelectorAll('span')).toHaveLength(0)
      expect(line.hasAttribute('style')).toBe(false)
    }
  })

  it('is not made as the page scrolls', async () => {
    const page = open()
    await frames()
    const reads = vi.spyOn(page.heading, 'getBoundingClientRect')
    const writes: MutationRecord[] = []
    const changes = new MutationObserver((records) => {
      writes.push(...records)
    })
    changes.observe(page.scroller, { attributes: true, subtree: true })
    for (let offset = 0; offset < page.range - 1; offset += 3) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
    }
    changes.disconnect()
    expect(reads).not.toHaveBeenCalled()
    expect(writes).toHaveLength(0)
  })

  it.each<[string, (page: ReturnType<typeof open>) => void]>([
    [
      'other words of one line',
      ({ view }) => {
        view.rerender(<Page headline={marked('Other words')} />)
      },
    ],
    [
      'words changed in place',
      ({ copy, heading }) => {
        for (const line of [heading, copy.firstElementChild!]) {
          line.childNodes[1].nodeValue = 'Other words'
        }
      },
    ],
    [
      'letter spacing',
      () => {
        styled(':root { --kui-typography-t-section-tracking: 2px; }')
      },
    ],
    [
      'a leading slot that goes',
      ({ view }) => {
        view.rerender(<Page headline={marked('Headline')} leading={null} />)
      },
    ],
    [
      'the other direction',
      ({ view }) => {
        view.rerender(<Page dir="rtl" headline={marked('Headline')} />)
      },
    ],
  ])('is made again for %s', async (_, change) => {
    const page = open()
    await frames()
    act(() => {
      change(page)
    })
    await frames()
    const { large, small } = await page.at(page.dock + 1)

    expect(Math.abs(large.start.y - small.start.y)).toBeLessThan(0.5)
    expect(Math.abs(large.start.x - small.start.x)).toBeLessThan(0.5)
    expect(Math.abs(large.end.x - small.end.x)).toBeLessThan(0.75)
  })

  it('is made again once a font has come', async () => {
    styled(`
      @font-face {
        font-family: 'Late Serif';
        size-adjust: 130%;
        src: url('${serif}?late') format('woff2');
      }
      :root { --kui-typography-t-section-font: 'Late Serif', serif; }
    `)
    const page = open({ headline: ONE_LONG_LINE, trailing: undefined })
    await act(async () => {
      await document.fonts.ready
    })
    await frames()
    const { large, small } = await page.at(page.dock + 1)
    expect(document.fonts.check("22px 'Late Serif'")).toBe(true)
    expect(Math.abs(large.end.x - small.end.x)).toBeLessThan(0.75)
  })

  it('gives way to the fade for a headline it cannot read', async () => {
    const page = open()
    expect(travels(page.bar)).toBe(true)
    page.view.rerender(<Page headline={HIDDEN} />)
    await frames()
    expect(travels(page.bar)).toBe(false)
    page.scroller.scrollTop = 500
    await frames()
    expect(opacityOf(page.copy)).toBe(1)
  })
})
