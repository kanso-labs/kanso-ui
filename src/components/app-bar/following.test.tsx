import type { CSSProperties, ReactNode } from 'react'

import sans from '@fontsource-variable/roboto-flex/files/roboto-flex-latin-wght-normal.woff2'
import mono from '@fontsource-variable/roboto-mono/files/roboto-mono-latin-wght-normal.woff2'
import serif from '@fontsource-variable/roboto-serif/files/roboto-serif-latin-wght-normal.woff2'
import { act, render } from '@testing-library/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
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
import {
  COLLAPSED_BLOCK_SIZE,
  useAppBarScroll,
} from '../../hooks/useAppBarScroll'
import { HANDOVER, RULE_FADE } from '../../hooks/useFollowedScroll'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import { ThemeScope } from '../../theme-scope'
import { motionDurationMs } from '../../tokens/values'
import Button from '../button'
import IconButton from '../icon-button'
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
// So that a banner coming or going leaves the offset a test put it at.
const STILL = { ...PHONE, overflowAnchor: 'none' } satisfies CSSProperties

const TINTED = { backgroundColor: 'rgb(200, 0, 0)' } satisfies CSSProperties
// The padding the bar's documentation asks its scroller for.
const PADDED_SCROLL = {
  ...PHONE,
  scrollPaddingBlockStart: `${STRIP}px`,
} satisfies CSSProperties
const LEADING = <button type="button">Back</button>
const TRAILING = <button type="button">More</button>
const TALL = <div style={{ blockSize: '80px' }} />
const PARENT = <Link href="#parent">Parent</Link>
// One word wider than a phone, whatever the size of the bar.
const LONG_WORD = 'Unterstützungszeilenüberschrift'

const LONG_HEADLINE = 'A headline long enough to need three lines of a phone'

// The same words in the top bar, given as a shorter headline. Its two titles
// fade across in place, at offsets of their own, where a headline that travels
// changes only once it is there: see travelling.test.tsx.
const FADES = { collapsedHeadline: 'Headline' } satisfies AppBarProps

type PageProps = AppBarProps & {
  /** The box the scroller is in. */
  around?: CSSProperties
  /** Drawn over the bar, inside the scroller. */
  banner?: boolean
  /** The content's height. */
  body?: CSSProperties
  /** Where the page is scrolled as it opens. */
  opensAt?: number
  page?: CSSProperties
  /** A box between the scroller and the bar. */
  within?: CSSProperties
}

/** A finger that takes the page to `offset` and lets go there. */
async function dragTo(scroller: HTMLElement, offset: number) {
  touch(scroller, 'touchstart', 1)
  touch(scroller, 'touchmove', 1)
  scroller.scrollTop = offset
  await frames()
  touch(scroller, 'touchend')
}

/** Each fade a page draws on its way down, in one order. */
async function fadesOf() {
  const page = open({ ...FADES, kicker: 'Kicker' })
  const kicker = page.view.getByText('Kicker')
  const fades: number[][] = []
  for (let offset = 0; offset <= 120; offset += 6) {
    // oxlint-disable-next-line no-await-in-loop -- inherently sequential
    const { copy, headline, rule } = await page.at(offset)
    fades.push([copy, headline, opacityOf(kicker), rule])
  }
  page.view.unmount()
  return fades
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

/** A bar wired to the hook, in the element that scrolls or beside it. */
function Hooked({ beside = false }: { beside?: boolean }) {
  const { collapsed, onScroll, ref, scrolled } = useAppBarScroll()
  const bar = (
    <AppBar
      collapsed={collapsed}
      headline="Headline"
      pinned
      ref={ref}
      scrolled={scrolled}
      size="lg"
      trailing={TRAILING}
    />
  )
  return (
    <div>
      {beside ? bar : null}
      <div data-testid="scroller" onScroll={onScroll} style={PHONE}>
        {beside ? null : bar}
        <div style={LONG} />
      </div>
    </div>
  )
}

/** How long a word of the element has to be before it may be hyphenated. */
function hyphenLimitOf(element: Element) {
  const style = getComputedStyle(element)
  expect(style.hyphens).toBe('auto')
  return Number.parseInt(style.getPropertyValue('hyphenate-limit-chars'), 10)
}

/** Sets the title in a font wider than whatever stands in for it. */
function lateFont(family: string) {
  styled(`
    @font-face {
      font-family: '${family}';
      size-adjust: 130%;
      src: url('${serif}?${encodeURIComponent(family)}') format('woff2');
    }
    :root { --kui-typography-t-section-font: '${family}', serif; }
  `)
}

/** The names of what the hook has measured and handed the bar. */
function measures(bar: HTMLElement) {
  return Array.from(bar.style).filter((name) => name.startsWith('--app-bar-'))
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
      copy: titleIn(copy),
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
  around,
  banner = false,
  body = LONG,
  opensAt = 0,
  page = PHONE,
  within,
  ...props
}: PageProps) {
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    scroller.current?.scrollTo(0, opensAt)
  }, [opensAt])
  const contents = (
    <>
      {banner ? (
        <div data-testid="banner" style={BANNER}>
          Banner
        </div>
      ) : null}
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
    </>
  )
  return (
    <div style={around}>
      <div data-testid="scroller" ref={scroller} style={page}>
        {within === undefined ? (
          contents
        ) : (
          <div data-testid="within" style={within}>
            {contents}
          </div>
        )}
      </div>
    </div>
  )
}

/** What the page's print styles set on the element, or its pseudo-element. */
function printed(element: Element, property: string, pseudoElement?: string) {
  return declarationsHeld(element, 'print', pseudoElement).get(property)
}

/** A page at 500 whose kicker's link the keyboard has just reached. */
async function reached() {
  const page = open({ kicker: PARENT, page: PADDED_SCROLL })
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
  return { link: page.view.getByRole('link', { name: 'Parent' }), page }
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

// What a test changed outside its own page, put back after it.
const restore: (() => void)[] = []

afterEach(() => {
  vi.restoreAllMocks()
  for (const undo of restore.splice(0)) {
    undo()
  }
  window.scrollTo(0, 0)
})

function swallow(event: Event) {
  event.stopImmediatePropagation()
}

/** Leaves the page without `scrollend`, as an older Safari is. */
function withoutScrollEnd() {
  const own = Object.getOwnPropertyDescriptor(window, 'onscrollend')
  if (own === undefined) {
    throw new Error('expected the browser to report the end of a scroll')
  }
  Reflect.deleteProperty(window, 'onscrollend')
  window.addEventListener('scrollend', swallow, { capture: true })
  restore.push(() => {
    Object.defineProperty(window, 'onscrollend', own)
    window.removeEventListener('scrollend', swallow, { capture: true })
  })
}

/**
 * Leaves the page without scroll timelines, as an older browser is: the
 * script is told there are none, and no fade runs on one.
 */
function withoutTimelines() {
  vi.spyOn(CSS, 'supports').mockReturnValue(false)
  styled('*, *::before, *::after { animation: none !important; }')
}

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
      const page = open({ ...FADES, size })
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
    const page = open({ ...FADES, kicker: 'Kicker' })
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

  // The script and the styles each have a half of it, so what is read is what
  // is drawn: the same at every offset as the timelines draw.
  it('draws the same fades where there are no scroll timelines', async () => {
    const timed = await fadesOf()
    withoutTimelines()
    const written = await fadesOf()

    expect(new Set(written.map(([copy]) => copy)).size).toBeGreaterThan(2)
    for (const [index, fades] of written.entries()) {
      for (const [fade, opacity] of fades.entries()) {
        expect(opacity).toBeCloseTo(timed[index][fade], 1)
      }
    }
  })

  // What a server-rendered page draws until it is hydrated, from the styles
  // alone. These are the hook's own figures written a second time.
  it.each(['md', 'lg'] as const)(
    'follows the same way before the %s bar is measured',
    async (size) => {
      const page = open({ ...FADES, kicker: 'Kicker', size })
      const offsets = [0, 12, 20, 32, 40, 48, 60, 86, 90, 98, 102, 300]
      const reads = async () => {
        const found = []
        for (const offset of offsets) {
          // oxlint-disable-next-line no-await-in-loop -- inherently sequential
          const { bar, copy, headline, rule } = await page.at(offset)
          found.push({ bar, copy, headline, rule })
        }
        return found
      }
      const measured = await reads()
      for (const name of measures(page.bar)) {
        page.bar.style.removeProperty(name)
      }
      const unmeasured = await reads()

      expect(measures(page.bar)).toEqual([])
      for (const [index, now] of unmeasured.entries()) {
        const was = measured[index]
        expect(now.bar).toBeCloseTo(was.bar, 0)
        expect(now.copy).toBeCloseTo(was.copy, 1)
        expect(now.headline).toBeCloseTo(was.headline, 1)
        expect(now.rule).toBeCloseTo(was.rule, 1)
      }
    },
  )

  it('opens collapsed on a page that opens scrolled', async () => {
    const page = open({ opensAt: 500 })
    await frames()

    const now = page.read()
    expect(now.bar).toBeCloseTo(STRIP, 0)
    expect(now.copy).toBe(1)
    expect(now.headline).toBe(0)
  })

  it('collapses under content over it, and inside a padded scroller', async () => {
    const page = open({ ...FADES, banner: true, page: PADDED })
    // The banner's height, which the page scrolls before the bar is stuck.
    const start = 50

    expect((await page.at(start)).headline).toBe(1)
    const middle = await page.at(start + HEAD_START + LINE.md * 0.45)
    expect(middle.copy).toBeCloseTo(0.5, 1)
    expect((await page.at(start + RANGE)).rule).toBeCloseTo(1, 1)
    // A sticky box keeps clear of its scroller's padding.
    expect((await page.at(600)).bar).toBeCloseTo(16 + STRIP, 0)
  })

  // Neither the bar nor a scroller of its own height resizes for it.
  it('follows a banner that comes, goes or grows above it', async () => {
    const page = open({ ...FADES, banner: true, page: STILL })
    await page.at(60)
    expect(page.read()).toMatchObject({ copy: 0, headline: 1 })

    page.view.rerender(<Page {...FADES} page={STILL} />)
    await frames()
    expect(page.scroller.scrollTop).toBe(60)
    expect(page.read()).toMatchObject({ copy: 1, headline: 0 })

    page.view.rerender(<Page {...FADES} banner page={STILL} />)
    await frames()
    expect(page.read()).toMatchObject({ copy: 0, headline: 1 })

    page.view.getByTestId('banner').style.blockSize = '10px'
    await frames()
    expect(page.read()).toMatchObject({ copy: 1, headline: 0 })
  })

  // The bar's own box can stay as it is while what is in it moves.
  it('follows its row and its headline where the bar does not resize', async () => {
    const page = open({ style: { minBlockSize: '300px' } })
    // Past the first report every observer makes, of what it began with.
    await frames()
    styled(':root { --kui-typography-t-section-line-height: 90px; }')
    await frames()
    expect((await page.at(900)).bar).toBeCloseTo(90, 0)

    // Its foot stays, so a taller line starts nearer the row.
    const before = Number.parseFloat(
      page.bar.style.getPropertyValue('--app-bar-handover-from'),
    )
    styled(':root { --kui-typography-t-headline-line-height: 100px; }')
    await frames()
    expect(
      Number.parseFloat(
        page.bar.style.getPropertyValue('--app-bar-handover-from'),
      ),
    ).toBeCloseTo(before - 60 + 60 * HANDOVER.start, 0)
  })

  it('covers its page head in its own colour', () => {
    const { bar } = open({ style: TINTED })
    const row = bar.firstElementChild!

    expect(getComputedStyle(row, '::before').backgroundColor).toBe(
      TINTED.backgroundColor,
    )
  })

  // Both reach the bar's foot once it has collapsed. The divider comes later
  // in the document, so at the same layer or a higher one it is on top.
  it('draws its divider over the paper that covers its page head', () => {
    const { bar } = open()
    const paper = Number(
      getComputedStyle(bar.firstElementChild!, '::before').zIndex,
    )

    expect(paper).toBeGreaterThan(0)
    expect(
      Number(getComputedStyle(bar, '::after').zIndex),
    ).toBeGreaterThanOrEqual(paper)
  })

  // A slot as tall as the bar, or a button's focus ring, reaches its foot.
  it('draws its slots over its divider', () => {
    const { bar, view } = open()
    const row = bar.firstElementChild!
    const divider = Number(getComputedStyle(bar, '::after').zIndex)

    for (const name of ['Back', 'More']) {
      const slot = [...row.children].find((part) =>
        part.contains(view.getByRole('button', { name })),
      )!
      expect(Number(getComputedStyle(slot).zIndex)).toBeGreaterThan(divider)
    }
  })

  // Rows of a list drawn as they come into view are the bar's own siblings.
  it('measures nothing for content that comes and goes after it', async () => {
    const page = open()
    await frames()
    const reads = vi.spyOn(page.bar, 'getBoundingClientRect')
    const content = page.view.getByTestId('content')
    for (let row = 0; row < 5; row += 1) {
      content.after(document.createElement('div'))
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await frames()
      content.nextElementSibling!.remove()
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await frames()
    }
    expect(reads).not.toHaveBeenCalled()

    page.bar.before(document.createElement('div'))
    await frames()
    expect(reads).toHaveBeenCalled()
    page.bar.previousElementSibling!.remove()
  })

  it('grows its top bar for a slot that grows after it opened', async () => {
    const page = open()
    await frames()
    page.view.getByRole('button', { name: 'More' }).style.blockSize = '80px'
    await frames()
    await frames()

    expect(page.read().bar).toBeCloseTo(80 + RANGE, 0)
    page.scroller.scrollTop = 900
    await frames()
    expect(page.read().bar).toBeCloseTo(80, 0)
  })

  it('grows its top bar for a slot taller than its text', async () => {
    const page = open({ trailing: TALL })
    const strip = async (offset: number) => {
      page.scroller.scrollTop = offset
      await frames()
      return (
        page.bar.getBoundingClientRect().bottom -
        page.scroller.getBoundingClientRect().top
      )
    }

    expect(await strip(0)).toBeCloseTo(80 + RANGE, 0)
    expect(await strip(900)).toBeCloseTo(80, 0)
  })

  it.each<[string, number, PageProps]>([
    ['its scroller zoomed', 2, { around: { zoom: 2 } }],
    ['its scroller zoomed by a part', 1.25, { around: { zoom: 1.25 } }],
    ['its scroller scaled', 1.5, { around: { transform: 'scale(1.5)' } }],
  ])('follows the scroll with %s', async (_, factor, props) => {
    const page = open({ ...FADES, ...props })
    const middle = HEAD_START + LINE.md * 0.45

    expect((await page.at(middle)).copy).toBeCloseTo(0.5, 1)
    expect((await page.at(40)).bar / factor).toBeCloseTo(STRIP + RANGE - 40, 0)
    const past = await page.at(900)
    expect(past.bar / factor).toBeCloseTo(STRIP, 0)
    expect(past.slots[0]).toBeGreaterThanOrEqual(0)
  })

  it('fades and settles zoomed without scroll timelines', async () => {
    withoutTimelines()
    const page = open({ around: { zoom: 2 }, banner: true })

    const middle = await page.at(50 + HEAD_START + LINE.md * 0.45)
    expect(middle.copy).toBeCloseTo(0.5, 1)
    await dragTo(page.scroller, 50 + 45)
    await wait(SETTLED)
    expect(page.scroller.scrollTop).toBeCloseTo(50 + RANGE, 0)
  })

  it('follows the scroll zoomed inside its scroller', async () => {
    const page = open({ ...FADES, within: { zoom: 2 } })

    expect((await page.at(2 * (HEAD_START + LINE.md * 0.45))).copy).toBeCloseTo(
      0.5,
      1,
    )
    expect((await page.at(900)).bar).toBeCloseTo(2 * STRIP, 0)
  })

  it('follows a window whose page is zoomed', async () => {
    styled('html { zoom: 2; }')
    const page = open({ ...FADES, page: {} })
    // Long enough for a second measure, made where the page then is.
    window.scrollTo(0, 2 * (HEAD_START + LINE.md * 0.45))
    await wait(100)
    expect(titleIn(page.copy)).toBeCloseTo(0.5, 1)

    window.scrollTo(0, 900)
    await wait(100)
    expect(page.bar.getBoundingClientRect().bottom / 2).toBeCloseTo(STRIP, 0)
    expect(titleIn(page.copy)).toBe(1)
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
    expect(titleIn(page.copy)).toBe(1)
    expect(page.copy.scrollWidth).toBeLessThanOrEqual(page.copy.clientWidth)
    expect(page.copy.getBoundingClientRect().height).toBeLessThanOrEqual(STRIP)
  })

  it('takes its new height when the headline wraps after it opened', async () => {
    const page = open({ headline: LONG_HEADLINE })
    Object.assign(page.scroller.style, { inlineSize: '260px' })
    await frames()

    expect((await page.at(900)).bar).toBeCloseTo(STRIP, 0)
  })

  it('is painted at its top bar as the headline wraps', async () => {
    const page = open({ headline: LONG_HEADLINE })
    await page.at(900)
    const { height } = page.bar.getBoundingClientRect()
    page.scroller.style.inlineSize = '260px'
    // The second begins before anything the first frame's resize put off, so
    // it reads what the first painted.
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)

    expect(page.bar.getBoundingClientRect().height).toBeGreaterThan(height)
    expect(page.read().bar).toBeCloseTo(STRIP, 0)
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

  // At rest a page shows one title. The end of a page that stops part-way
  // through the change is a place to rest.
  it.each([
    [20, 'headline'],
    [26, 'copy'],
    [32, 'copy'],
  ] as const)('ends a page of %ipx with the %s alone', async (room, title) => {
    const page = open({
      ...FADES,
      body: { blockSize: `${400 - STRIP - RANGE + room}px` },
    })
    const end = await page.at(room)

    expect(page.scroller.scrollTop).toBe(room)
    expect(end.copy).toBeCloseTo(title === 'copy' ? 1 : 0, 2)
    expect(end.headline).toBeCloseTo(title === 'copy' ? 0 : 1, 2)
  })

  it('answers a page that grows once it is scrolled', async () => {
    const page = open({
      ...FADES,
      body: { blockSize: `${400 - STRIP - RANGE + 26}px` },
    })
    page.view.getByTestId('content').style.blockSize = '2000px'

    expect((await page.at(26)).copy).toBeCloseTo(0.5, 1)
  })

  it.each([
    ['as it is', ''],
    ['with padding on the page itself', 'html { padding-top: 40px; }'],
  ])('follows the window, %s', async (_, css) => {
    styled(css)
    const page = open({ ...FADES, page: {} })
    const top = page.bar.getBoundingClientRect().top + window.scrollY

    window.scrollTo(0, top)
    await frames()
    expect(titleIn(page.copy)).toBe(0)
    window.scrollTo(0, top + HEAD_START + LINE.md * 0.45)
    await frames()
    expect(titleIn(page.copy)).toBeCloseTo(0.5, 1)
    window.scrollTo(0, 900)
    await frames()
    expect(page.bar.getBoundingClientRect().bottom).toBeCloseTo(STRIP, 0)
    expect(titleIn(page.copy)).toBe(1)
  })

  // The window reports its scroll on the document, not on what scrolls.
  it('fades and settles in the window without scroll timelines', async () => {
    withoutTimelines()
    const page = open({ page: {} })
    const top = page.bar.getBoundingClientRect().top + window.scrollY
    const root = document.documentElement

    await dragTo(root, top + 45)
    expect(titleIn(page.copy)).toBe(1)
    await wait(SETTLED)
    expect(window.scrollY).toBeCloseTo(top + RANGE, 0)
  })

  it('follows a body that scrolls inside its page', async () => {
    withoutTimelines()
    styled(
      'html { overflow: hidden; } body { block-size: 400px; margin: 0; overflow: auto; }',
    )
    const page = open({ page: {} })
    try {
      await dragTo(document.body, 45)
      expect(titleIn(page.copy)).toBe(1)
      await wait(SETTLED)
      expect(document.body.scrollTop).toBeCloseTo(RANGE, 0)
    } finally {
      document.body.scrollTop = 0
    }
  })

  // As a layout of two panes does past its breakpoint.
  it('follows another scroller once that is what scrolls it', async () => {
    withoutTimelines()
    const page = open({ page: PHONE, within: { blockSize: '300px' } })
    const pane = page.view.getByTestId('within')
    pane.style.overflowY = 'auto'
    pane.style.inlineSize = '300px'
    await frames()

    await dragTo(pane, 45)
    expect(titleIn(page.copy)).toBe(1)
    await wait(SETTLED)
    expect(pane.scrollTop).toBeCloseTo(RANGE, 0)
  })

  it('prints whole, in its place at the top', () => {
    const page = open({ kicker: 'Kicker', subtitle: 'Supporting line' })

    expect(printed(page.bar, 'position')).toBe('static')
    expect(printed(page.bar, 'display', 'after')).toBe('none')
    expect(printed(page.copy, 'display')).toBe('none')
    for (const line of [
      page.heading!,
      page.view.getByText('Kicker'),
      page.bar.querySelector('p')!,
    ]) {
      expect(printed(line, 'animation-name')).toBe('none')
      expect(printed(line, 'opacity')).toBe('1')
    }
    const slot = page.view.getByRole('button', { name: 'More' }).parentElement!
    expect(printed(slot, 'position')).toBe('static')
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

  it('finds the heading by an id in the headline, not its copy', () => {
    const page = open({ headline: <span id="title">Headline</span> })

    expect(page.heading!.contains(document.getElementById('title'))).toBe(true)
  })
})

// A figure at the end of a headline too long for one line of a phone.
const FIGURE = '$1,245.32'
const FIGURE_HEADLINE = `A headline that holds ${FIGURE} overall`

// Back and two actions, as wide as the library draws them.
const BUSY = {
  leading: <IconButton aria-label="Back" />,
  trailing: (
    <>
      <IconButton aria-label="Search" />
      <IconButton aria-label="More" />
    </>
  ),
} satisfies AppBarProps

function sizeOf(element: Element) {
  return Number.parseFloat(getComputedStyle(element).fontSize)
}

/** The headline's line in the top bar. */
/** How much of the top bar's title is drawn: its own fade, in its block's. */
function titleIn(copy: Element) {
  return opacityOf(copy) * opacityOf(titleOf(copy))
}

function titleOf(copy: Element) {
  const title = copy.firstElementChild
  if (title === null) {
    throw new Error('expected the top bar to hold a title')
  }
  return title
}

/** The reader's text at twice its size, from the root of the page. */
function twiceTheText() {
  styled(`:root {
    font-size: 200%;
    --kui-typography-label-small-size: 0.6875rem;
    --kui-typography-t-body-small-line-height: 1.25rem;
    --kui-typography-t-body-small-size: 0.875rem;
    --kui-typography-t-headline-line-height: 2.5rem;
    --kui-typography-t-headline-size: 2.125rem;
    --kui-typography-t-section-line-height: 1.75rem;
    --kui-typography-t-section-size: 1.375rem;
  }`)
}

const TRACKED = { '--kui-typography-t-section-tracking': '1px' }

describe('a shorter headline once collapsed', () => {
  it('shows it in the top bar alone', async () => {
    const page = open({ collapsedHeadline: FIGURE, headline: FIGURE_HEADLINE })
    expect(page.copy.textContent).toBe(FIGURE)
    expect(page.heading!.textContent).toBe(FIGURE_HEADLINE)

    expect(page.read()).toMatchObject({ copy: 0, headline: 1 })
    expect(await page.at(900)).toMatchObject({ copy: 1, headline: 0 })
  })

  it('keeps one heading, named by the whole headline', async () => {
    const page = open({ collapsedHeadline: FIGURE, headline: FIGURE_HEADLINE })
    for (const offset of [0, 26, 60, 900]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
      expect(page.view.getAllByRole('heading')).toEqual([page.heading])
      expect(page.heading).toHaveAccessibleName(FIGURE_HEADLINE)
    }
    expect(page.copy.getAttribute('aria-hidden')).toBe('true')
  })

  it('keeps the heading and the top bar as it comes, changes and goes', async () => {
    const page = open({ headline: FIGURE_HEADLINE })
    const { bar } = await page.at(900)
    for (const short of [FIGURE, <b key="short">$2</b>, undefined]) {
      page.view.rerender(
        <Page collapsedHeadline={short} headline={FIGURE_HEADLINE} />,
      )
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await frames()
      expect(page.view.getByRole('heading')).toBe(page.heading)
      expect(page.bar.querySelector('[inert]')).toBe(page.copy)
      expect(page.read()).toMatchObject({ bar, copy: 1, headline: 0 })
    }
    expect(page.copy.textContent).toBe(FIGURE_HEADLINE)
  })

  it.each(['', false, null, undefined])(
    'shows the headline for %j',
    (collapsedHeadline) => {
      const page = open({ collapsedHeadline, headline: FIGURE_HEADLINE })
      expect(page.copy.textContent).toBe(FIGURE_HEADLINE)
      expect(page.copy.getAttribute('style')).toBeNull()
    },
  )

  it.each<[string, AppBarProps]>([
    ['an sm bar', { size: 'sm' }],
    ['a web bar', { variant: 'web' }],
    ['a bar held collapsed', { collapsed: true }],
    ['a bar held open', { collapsed: false }],
    ['a bar that is not pinned', { pinned: false }],
    ['a bar without a headline', { headline: undefined }],
  ])('is ignored by %s', (_, props) => {
    const { container } = render(
      <Page collapsedHeadline={FIGURE} headline="Headline" {...props} />,
    )
    expect(container.textContent).not.toContain(FIGURE)
  })

  // With Back and two actions a 320px window leaves the title 160px.
  it.each([
    ['320px', 1],
    ['390px', 1],
    ['320px', 2],
    ['390px', 2],
  ])('shows a figure whole in %s at %d times the text', (inlineSize, text) => {
    if (text === 2) {
      twiceTheText()
    }
    for (const figure of [FIGURE, 'R$ 1.245,32', 'US$ 1,245.32']) {
      const page = open({
        ...BUSY,
        collapsedHeadline: figure,
        headline: FIGURE_HEADLINE,
        page: { ...PHONE, inlineSize },
        subtitle: 'Supporting line',
      })
      const title = titleOf(page.copy)
      const words = document.createRange()
      words.selectNodeContents(title)

      expect(words.getBoundingClientRect().width).toBeGreaterThan(0)
      expect(words.getBoundingClientRect().width).toBeLessThanOrEqual(
        title.getBoundingClientRect().width,
      )
      expect(sizeOf(title)).toBeGreaterThan(sizeOf(page.copy.lastElementChild!))
      page.view.unmount()
    }
  })

  // Neither of these resizes the top bar.
  it('fits again for a theme and a stylesheet that change', async () => {
    twiceTheText()
    const page = (
      <Page
        {...BUSY}
        collapsedHeadline={FIGURE}
        headline={FIGURE_HEADLINE}
        page={NARROW}
      />
    )
    const { container, rerender } = render(<ThemeScope>{page}</ThemeScope>)
    const title = titleOf(container.querySelector('[inert]')!)
    await frames()
    const plain = sizeOf(title)

    rerender(<ThemeScope theme={TRACKED}>{page}</ThemeScope>)
    await frames()
    const tracked = sizeOf(title)
    expect(tracked).toBeLessThan(plain)
    expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth)

    styled('[inert] > div { letter-spacing: 2px !important; }')
    await frames()
    expect(sizeOf(title)).toBeLessThan(tracked)
    expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth)
  })

  it('fits again for a font that comes late', async () => {
    twiceTheText()
    const page = open({
      ...BUSY,
      collapsedHeadline: FIGURE,
      headline: FIGURE_HEADLINE,
      page: NARROW,
    })
    const title = titleOf(page.copy)
    const before = sizeOf(title)

    lateFont('Late Serif')
    // As long as the font takes, which a busy machine makes seconds.
    await document.fonts.load("44px 'Late Serif'")
    await vi.waitFor(() => {
      expect(sizeOf(title)).toBeLessThan(before)
    })
    expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth)
  })

  // Held back, since a font from this machine comes before it can be missed.
  it('fits again for a font already on its way', async () => {
    twiceTheText()
    let arrive!: () => void
    const ready = new Promise<FontFaceSet>((resolve) => {
      arrive = () => {
        resolve(document.fonts)
      }
    })
    vi.spyOn(document.fonts, 'ready', 'get').mockReturnValue(ready)
    styled(':root {}')
    const sheet = document.head.lastElementChild!
    const page = open({
      ...BUSY,
      collapsedHeadline: FIGURE,
      headline: FIGURE_HEADLINE,
      page: NARROW,
    })
    const title = titleOf(page.copy)
    await frames()
    const before = sizeOf(title)

    // Wider letters, as a font brings, with nothing else to tell of them.
    sheet.textContent = ':root { --kui-typography-t-section-tracking: 2px; }'
    await frames()
    expect(sizeOf(title)).toBe(before)

    arrive()
    await frames()
    expect(sizeOf(title)).toBeLessThan(before)
    expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth)
  })

  it('follows the room and the text as they change', async () => {
    const page = open({
      ...BUSY,
      collapsedHeadline: FIGURE,
      headline: FIGURE_HEADLINE,
    })
    const title = titleOf(page.copy)
    expect(sizeOf(title)).toBe(22)

    twiceTheText()
    await frames()
    const wide = sizeOf(title)
    page.scroller.style.inlineSize = '320px'
    await frames()
    expect(sizeOf(title)).toBeLessThan(wide)
    page.scroller.style.inlineSize = '800px'
    await frames()
    expect(sizeOf(title)).toBe(44)
  })

  // Tracking in pixels stays as smaller type is set, as the widths a browser
  // rounds do, so what the words give up at first is not enough.
  it('shows a figure whole where its width does not shrink with its size', () => {
    twiceTheText()
    styled(':root { --kui-typography-t-section-tracking: 2px; }')
    const page = open({
      ...BUSY,
      collapsedHeadline: FIGURE,
      headline: FIGURE_HEADLINE,
      page: NARROW,
    })
    const title = titleOf(page.copy)
    expect(sizeOf(title)).toBeLessThan(44)
    expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth)
  })

  it('is as large as its words leave room for', async () => {
    twiceTheText()
    const bar = (collapsedHeadline: ReactNode) => (
      <Page
        {...BUSY}
        collapsedHeadline={collapsedHeadline}
        headline={FIGURE_HEADLINE}
        page={NARROW}
      />
    )
    const { container, rerender } = render(bar('US$ 1,245.32'))
    const title = titleOf(container.querySelector('[inert]')!)
    const long = sizeOf(title)

    rerender(bar(FIGURE))
    await frames()
    expect(sizeOf(title)).toBeGreaterThan(long * 1.2)
    rerender(bar('$2'))
    await frames()
    expect(sizeOf(title)).toBe(44)

    // Words too long for the smallest type give way to the headline.
    rerender(bar(FIGURE_HEADLINE))
    await frames()
    expect(sizeOf(title)).toBe(44)
    expect(title.scrollWidth).toBeGreaterThan(title.clientWidth)
  })

  it('takes nothing from text at its own size down to 320px', () => {
    const page = open({
      ...BUSY,
      collapsedHeadline: FIGURE,
      headline: FIGURE_HEADLINE,
      page: NARROW,
      subtitle: 'Supporting line',
    })
    expect(sizeOf(titleOf(page.copy))).toBe(22)
    expect(sizeOf(page.copy.lastElementChild!)).toBe(14)
  })

  it('grows with large text where there is room, and never the bar', async () => {
    twiceTheText()
    const props = {
      ...BUSY,
      headline: FIGURE_HEADLINE,
      subtitle: 'Supporting line',
    }
    const plain = open(props)
    const { bar } = await plain.at(900)
    expect(sizeOf(titleOf(plain.copy))).toBe(44)
    plain.view.unmount()

    const page = open({ ...props, collapsedHeadline: FIGURE })
    expect((await page.at(900)).bar).toBe(bar)
    expect(sizeOf(titleOf(page.copy))).toBeGreaterThan(22 * 1.4)
  })

  // Its text is as wide as its words, so a limit could not tell when there is
  // room again.
  it('keeps the size of a centred bar', () => {
    twiceTheText()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const page = open({
      ...BUSY,
      align: 'center',
      collapsedHeadline: 'US$ 1,245.32',
      headline: FIGURE_HEADLINE,
      page: NARROW,
    })
    expect(sizeOf(titleOf(page.copy))).toBe(44)
  })

  // The short title does not say what the link does, so the page head opens.
  it('opens the bar for the keyboard on a link in the whole headline', async () => {
    const page = open({
      collapsedHeadline: FIGURE,
      headline: <Link href="#whole">{FIGURE_HEADLINE}</Link>,
      page: PADDED_SCROLL,
    })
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

    const link = page.view.getByRole('link', { name: FIGURE_HEADLINE })
    expect(document.activeElement).toBe(link)
    expect(page.read()).toMatchObject({ copy: 0, headline: 1 })
  })
})

// The faces an app may set its figure in, by the name each is drawn under.
const FACES = [
  new FontFace('Figure Sans', `url(${sans}) format('woff2')`, {
    weight: '100 1000',
  }),
  new FontFace('Figure Mono', `url(${mono}) format('woff2')`, {
    weight: '100 700',
  }),
]

const SANS = { fontFamily: 'Figure Sans' } satisfies CSSProperties
const MONO = { fontFamily: 'Figure Mono' } satisfies CSSProperties

// Thirteen characters, which take 7.8em of the monospaced face.
const LONG_FIGURE = '−US$ 1.245,32'

// Back, a wide button and two icon buttons, which leave a 360px pane under
// 50px in every browser.
const WIDE = {
  trailing: (
    <>
      <Button>Add a new item</Button>
      <IconButton aria-label="Search" />
      <IconButton aria-label="More" />
    </>
  ),
} satisfies AppBarProps
const PANE = { ...PHONE, inlineSize: '360px' } satisfies CSSProperties

type Say = (words: string) => void

/** Widens or narrows the page until its top bar has `room` for a title. */
async function giveRoom(copy: Element, room: number) {
  const scroller = copy.closest<HTMLElement>('[data-testid="scroller"]')!
  const spare = room - copy.getBoundingClientRect().width
  const { width } = scroller.getBoundingClientRect()
  scroller.style.inlineSize = `${width + spare}px`
  await frames()
}

/** A figure whose words are its own state, handed over as it mounts. */
function Loaded({ onMount }: { onMount: (say: Say) => void }) {
  const [words, setWords] = useState('$0')
  useEffect(() => {
    onMount(setWords)
  }, [onMount])
  return <span>{words}</span>
}

/** What a reader sees in the top bar, and whether all of it is there. */
function shownIn(copy: Element) {
  const title = titleOf(copy)
  const words = document.createRange()
  words.selectNodeContents(title)
  const { width } = words.getBoundingClientRect()
  return {
    isWhole: width > 0 && width <= title.getBoundingClientRect().width,
    size: sizeOf(title),
    words: title.textContent,
  }
}

describe.each([
  ['a sans', SANS],
  ['a monospaced', MONO],
])('a shorter headline in %s face', (_, face) => {
  const figure = <span style={face}>{LONG_FIGURE}</span>

  beforeAll(async () => {
    for (const font of FACES) {
      document.fonts.add(font)
    }
    await Promise.all(FACES.map(async (font) => font.load()))
  })

  afterAll(() => {
    for (const font of FACES) {
      document.fonts.delete(font)
    }
  })

  it.each([
    ['320px', 1],
    ['360px', 1],
    ['390px', 1],
    ['390px', 2],
  ])('is whole in %s at %d times the text', (inlineSize, text) => {
    if (text === 2) {
      twiceTheText()
    }
    const page = open({
      ...BUSY,
      collapsedHeadline: figure,
      headline: FIGURE_HEADLINE,
      page: { ...PHONE, inlineSize },
    })
    const shown = shownIn(page.copy)
    expect(shown).toMatchObject({ isWhole: true, words: LONG_FIGURE })
    expect(shown.size).toBeGreaterThanOrEqual(11 * text)
  })

  it.each([1, 2])(
    'gives way to the headline beside a wide button at %d times the text',
    async (text) => {
      if (text === 2) {
        twiceTheText()
      }
      const props = {
        ...WIDE,
        headline: FIGURE_HEADLINE,
        page: PANE,
        subtitle: 'Supporting line',
      }
      const plain = open(props)
      const { bar } = await plain.at(900)
      const { height } = plain.copy.getBoundingClientRect()
      plain.view.unmount()

      const page = open({ ...props, collapsedHeadline: figure })
      const cut = { isWhole: false, size: 22 * text, words: FIGURE_HEADLINE }
      expect(shownIn(page.copy)).toEqual(cut)
      expect(getComputedStyle(titleOf(page.copy)).textOverflow).toBe('ellipsis')
      expect(sizeOf(page.copy.children[1])).toBe(14 * text)

      // As tall and as wide as the bar without the figure.
      expect(await page.at(900)).toMatchObject({ bar, copy: 1, headline: 0 })
      expect(page.copy.getBoundingClientRect().height).toBe(height)
      expect(page.scroller.scrollWidth).toBe(page.scroller.clientWidth)

      // Back with the room, and away again.
      page.scroller.style.inlineSize = '800px'
      await frames()
      expect(shownIn(page.copy)).toEqual({
        isWhole: true,
        size: 22 * text,
        words: LONG_FIGURE,
      })
      expect(page.copy.textContent).toBe(`${LONG_FIGURE}Supporting line`)
      page.scroller.style.inlineSize = '360px'
      await frames()
      expect(shownIn(page.copy)).toEqual(cut)
    },
  )

  it('reads as the whole headline, whichever the top bar shows', async () => {
    const page = open({
      ...WIDE,
      collapsedHeadline: figure,
      headline: FIGURE_HEADLINE,
      page: PANE,
    })
    for (const inlineSize of ['360px', '800px', '360px']) {
      page.scroller.style.inlineSize = inlineSize
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(900)
      expect(page.view.getAllByRole('heading')).toEqual([page.heading])
      expect(page.heading).toHaveAccessibleName(FIGURE_HEADLINE)
      expect(page.bar.querySelector('[inert]')).toBe(page.copy)
      expect(page.copy.getAttribute('aria-hidden')).toBe('true')
    }
  })

  // Each width is drawn once, so what the next frame finds is what the reader
  // saw, and every width is met from both sides.
  it('never draws a cut figure as the pane is resized, nor changes twice', async () => {
    const page = open({
      ...WIDE,
      collapsedHeadline: figure,
      headline: FIGURE_HEADLINE,
      page: PANE,
    })
    await page.at(900)
    const errors = vi.fn<() => void>()
    window.addEventListener('error', errors)
    restore.push(() => {
      window.removeEventListener('error', errors)
    })
    // From 360px to 556px, and back.
    const widths = Array.from(
      { length: 100 },
      (_width, step) => 360 + 4 * Math.min(step, 99 - step),
    )
    const drawn = new Map<number, unknown>()
    let changes = 0
    let last = titleOf(page.copy).textContent
    for (const width of widths) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const shown = await act(
        async () =>
          new Promise<ReturnType<typeof shownIn>>((resolve) => {
            requestAnimationFrame(() => {
              page.scroller.style.inlineSize = `${width}px`
              requestAnimationFrame(() => {
                resolve(shownIn(page.copy))
              })
            })
          }),
      )
      expect(shown.isWhole).toBe(shown.words === LONG_FIGURE)
      expect(shown).toEqual(drawn.get(width) ?? shown)
      drawn.set(width, shown)
      changes += shown.words === last ? 0 : 1
      last = shown.words
    }
    expect(changes).toBe(2)
    expect(errors).not.toHaveBeenCalled()
  })

  it('gives way and comes back as its words change', async () => {
    const bar = (collapsedHeadline: ReactNode) => (
      <Page
        {...WIDE}
        collapsedHeadline={collapsedHeadline}
        headline={FIGURE_HEADLINE}
        page={PANE}
      />
    )
    const small = <span style={face}>$2</span>
    const { container, rerender } = render(bar(small))
    const copy = container.querySelector('[inert]')!
    await giveRoom(copy, 50)
    expect(shownIn(copy)).toMatchObject({ isWhole: true, words: '$2' })
    rerender(bar(figure))
    await frames()
    expect(shownIn(copy).words).toBe(FIGURE_HEADLINE)
    rerender(bar(small))
    await frames()
    expect(shownIn(copy)).toMatchObject({ isWhole: true, words: '$2' })
    expect(copy.textContent).toBe('$2')
  })

  it('is set in the smallest type before it gives way, and no smaller', async () => {
    const page = open({
      ...WIDE,
      collapsedHeadline: figure,
      headline: FIGURE_HEADLINE,
      page: { ...PHONE, inlineSize: '800px' },
    })
    // Measured at 11px rather than worked out from a larger size, since some
    // browsers round the width of each letter.
    const title = titleOf(page.copy)
    const probe = document.createElement('div')
    probe.className = title.className
    probe.innerHTML = title.innerHTML
    probe.style.fontSize = '11px'
    probe.style.position = 'absolute'
    page.copy.append(probe)
    const words = document.createRange()
    words.selectNodeContents(probe)
    const { width } = words.getBoundingClientRect()
    probe.remove()

    await giveRoom(page.copy, width + 1)
    const small = shownIn(page.copy)
    expect(small).toMatchObject({ isWhole: true, words: LONG_FIGURE })
    expect(small.size).toBeGreaterThanOrEqual(11)
    expect(small.size).toBeLessThan(12)

    await giveRoom(page.copy, width - 1)
    expect(shownIn(page.copy).words).toBe(FIGURE_HEADLINE)
  })
})

describe('a shorter headline with a life of its own', () => {
  it('is moved as it gives way and comes back, not mounted again', async () => {
    const onMount = vi.fn<(say: Say) => void>()
    const page = open({
      ...WIDE,
      collapsedHeadline: <Loaded onMount={onMount} />,
      headline: FIGURE_HEADLINE,
      page: PANE,
    })
    await giveRoom(page.copy, 50)
    expect(shownIn(page.copy)).toMatchObject({ isWhole: true, words: '$0' })

    act(() => {
      onMount.mock.calls[0][0](LONG_FIGURE)
    })
    await wait(200)
    expect(shownIn(page.copy).words).toBe(FIGURE_HEADLINE)
    await giveRoom(page.copy, 300)
    expect(shownIn(page.copy)).toMatchObject({
      isWhole: true,
      words: LONG_FIGURE,
    })
    expect(onMount).toHaveBeenCalledOnce()
  })

  // jsdom has no layout, and no box for a range to give.
  it('is not measured in a bar that is not drawn', () => {
    const box = vi
      .spyOn(Range.prototype, 'getBoundingClientRect')
      .mockImplementation(() => {
        throw new Error('expected no range to be asked for its box')
      })
    const { container } = render(
      <div hidden>
        <Page collapsedHeadline={FIGURE} headline={FIGURE_HEADLINE} />
      </div>,
    )
    expect(container.querySelector('[inert]')!.textContent).toBe(FIGURE)
    expect(box).not.toHaveBeenCalled()
  })
})

describe('a shorter headline from a server', () => {
  it.each([
    ['a figure with room', BUSY, <b key="whole">{FIGURE}</b>, FIGURE],
    ['a figure without', WIDE, <b key="cut">{LONG_FIGURE}</b>, FIGURE_HEADLINE],
  ])('is the headline until %s is measured', async (_, slots, short, shown) => {
    const problems = vi.fn<(problem: unknown) => void>()
    vi.spyOn(console, 'error').mockImplementation(problems)
    const element = (
      <Page
        {...slots}
        collapsedHeadline={short}
        headline={FIGURE_HEADLINE}
        opensAt={900}
        page={PANE}
      />
    )
    const host = document.createElement('div')
    host.innerHTML = renderToString(element)
    document.body.append(host)
    restore.push(() => {
      host.remove()
    })

    // As the browser draws it before any code runs, already scrolled.
    host.querySelector('[data-testid="scroller"]')!.scrollTop = 900
    const copy = host.querySelector('[inert]')!
    expect(shownIn(copy)).toEqual({
      isWhole: false,
      size: 22,
      words: FIGURE_HEADLINE,
    })

    render(element, {
      container: host,
      hydrate: true,
      onRecoverableError: problems,
    })
    expect(host.querySelector('[inert]')).toBe(copy)
    expect(shownIn(copy).words).toBe(shown)
    await frames()
    expect(shownIn(copy).words).toBe(shown)
    expect(host.querySelectorAll('h1')).toHaveLength(1)
    expect(problems).not.toHaveBeenCalled()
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

    const rest = HEAD_START + LINE.lg + HEAD_END
    expect(bar.getBoundingClientRect().height).toBe(STRIP + rest)
    expect(
      bar.getBoundingClientRect().bottom - scroller.getBoundingClientRect().top,
    ).toBeCloseTo(STRIP + rest - 30, 0)
  })

  // The bar cannot tell where the hook's scroller is until it scrolls, and
  // what it draws until then must not be another bar.
  it('collapses beside its scroller without remounting what it holds', async () => {
    const view = render(<Hooked beside />)
    const bar = view.getByRole('banner')
    const more = view.getByRole('button', { name: 'More' })
    const heading = view.getByRole('heading')
    more.focus()
    const { height } = bar.getBoundingClientRect()

    view.getByTestId('scroller').scrollTop = 300
    await vi.waitFor(() => {
      expect(bar.getAnimations()).toHaveLength(1)
    })
    const [animation] = bar.getAnimations()
    animation.pause()
    animation.currentTime = 0
    expect(bar.getBoundingClientRect().height).toBe(height)
    animation.finish()
    expect(bar.getBoundingClientRect().height).toBe(STRIP)
    expect(document.activeElement).toBe(more)
    expect(view.getByRole('button', { name: 'More' })).toBe(more)
    expect(view.getByRole('heading')).toBe(heading)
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

  it('settles in the time of the token, not at once', async () => {
    const page = open()
    await dragTo(page.scroller, 45)
    const settling = await vi.waitFor(() => {
      const [animation] = page.bar.getAnimations()
      expect(animation).toBeDefined()
      return animation
    })

    expect(settling.effect!.getTiming().duration).toBe(motionDurationMs.medium1)
  })

  it.each([
    ['a wheel', () => new WheelEvent('wheel', { bubbles: true })],
    [
      'a key',
      () => new KeyboardEvent('keydown', { bubbles: true, key: 'End' }),
    ],
    ['a pointer', () => new PointerEvent('pointerdown', { bubbles: true })],
  ])('stops for %s', async (_, event) => {
    const page = open()
    await dragTo(page.scroller, 20)
    await vi.waitFor(() => {
      expect(page.scroller.scrollTop).toBeLessThan(20)
    })
    page.scroller.dispatchEvent(event())
    const caught = page.scroller.scrollTop
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBe(caught)
  })

  it('gives way to a scroll from elsewhere', async () => {
    const page = open()
    await dragTo(page.scroller, 20)
    await vi.waitFor(() => {
      expect(page.scroller.scrollTop).toBeLessThan(20)
    })
    page.scroller.scrollTop = 500
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBe(500)
  })

  // A fling goes on after the finger has left, and nothing says it is over.
  it('waits for a fling to stop where nothing reports it', async () => {
    withoutScrollEnd()
    const page = open()
    touch(page.scroller, 'touchstart', 1)
    touch(page.scroller, 'touchmove', 1)
    page.scroller.scrollTop = 5
    await frames()
    touch(page.scroller, 'touchend')
    for (let offset = 10; offset <= 45; offset += 5) {
      page.scroller.scrollTop = offset
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await wait(50)
      expect(page.scroller.scrollTop).toBe(offset)
    }
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBeCloseTo(RANGE, 0)
  })

  it('leaves the page to a finger that is still down', async () => {
    const page = open()
    touch(page.scroller, 'touchstart', 1)
    touch(page.scroller, 'touchmove', 1)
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

  // As an anchor or a restored offset does, in answer to the tap.
  it('leaves the page where the app takes it right after a tap', async () => {
    const page = open()
    touch(page.scroller, 'touchstart', 1)
    touch(page.scroller, 'touchend')
    await page.at(30)
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBe(30)
  })

  it('shows one title where a page too short to collapse on is let go', async () => {
    const page = open({
      ...FADES,
      body: { blockSize: `${400 - STRIP - RANGE + 40}px` },
    })
    await dragTo(page.scroller, 28)
    await wait(SETTLED)

    expect(page.scroller.scrollTop).toBeCloseTo(
      HEAD_START + LINE.md * HANDOVER.end,
      0,
    )
    expect(page.read().copy).toBeCloseTo(1, 1)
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
  // the bar stands open over the content, and the reader keeps their place.
  it('opens the bar for the keyboard in the page head', async () => {
    const { link, page } = await reached()
    expect(document.activeElement).toBe(link)
    const box = link.getBoundingClientRect()
    expect(
      link.contains(
        document.elementFromPoint(box.left + 4, box.top + box.height / 2),
      ),
    ).toBe(true)
    expect(opacityOf(link.parentElement!)).toBe(1)
    expect(page.read()).toMatchObject({ copy: 0, headline: 1 })
    expect(page.scroller.scrollTop).toBe(500)
    // Its fades still run under that. WebKit gives one that is taken off and
    // put back no progress until the page scrolls again.
    for (const element of [page.heading!, titleOf(page.copy)]) {
      expect(getComputedStyle(element).animationName).not.toBe('none')
    }

    await act(async () => {
      await userEvent.keyboard('{Tab}')
    })
    await frames()
    expect(document.activeElement).toBe(
      page.view.getByRole('button', { name: 'More' }),
    )
    expect(page.read()).toMatchObject({ copy: 1, headline: 0 })
    expect(page.scroller.scrollTop).toBe(500)
  })

  // The scroll padding covers the top bar, so the browser scrolls to a button
  // there though it is in view.
  it('leaves the page where it is for focus in the top bar', async () => {
    const page = open({ page: PADDED_SCROLL })
    // The second is near enough the top for the browser to reach it.
    for (const offset of [1200, 120]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
      page.view.getByRole('link', { name: 'First item' }).focus({
        preventScroll: true,
      })
      for (const name of ['More', 'Back']) {
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await act(async () => {
          await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
        })
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await frames()
        expect(document.activeElement).toBe(
          page.view.getByRole('button', { name }),
        )
        expect(page.scroller.scrollTop).toBe(offset)
        expect(page.read()).toMatchObject({ copy: 1, headline: 0 })
      }
    }
  })

  // As a menu does whose item scrolls the page and whose closing gives the
  // focus back to its button in the bar.
  it.each<[string, number, (scroller: Element, more: HTMLElement) => void]>([
    [
      'after the focus',
      700,
      (scroller, more) => {
        more.focus({ preventScroll: true })
        scroller.scrollTop = 700
      },
    ],
    [
      'before the focus',
      700,
      (scroller, more) => {
        scroller.scrollTop = 700
        more.focus({ preventScroll: true })
      },
    ],
    [
      'smoothly after the focus',
      0,
      (scroller, more) => {
        more.focus({ preventScroll: true })
        scroller.scrollTo({ behavior: 'smooth', top: 0 })
      },
    ],
    [
      'smoothly before the focus',
      0,
      (scroller, more) => {
        scroller.scrollTo({ behavior: 'smooth', top: 0 })
        more.focus({ preventScroll: true })
      },
    ],
  ])('leaves the page where a script scrolls it %s', async (_, to, script) => {
    const page = open({ page: PADDED_SCROLL })
    await page.at(1200)
    const more = page.view.getByRole('button', { name: 'More' })
    act(() => {
      script(page.scroller, more)
    })
    expect(more.matches(':focus-visible')).toBe(true)

    await vi.waitFor(
      () => {
        expect(page.scroller.scrollTop).toBe(to)
      },
      { timeout: 3000 },
    )
    await frames()
    expect(page.scroller.scrollTop).toBe(to)
  })

  // The browser reveals the button from under the padding, and no more: the
  // page is not taken back to where it was before the app scrolled it.
  it('leaves the page where a plain focus from a script takes it', async () => {
    const page = open({ page: PADDED_SCROLL })
    await page.at(1200)
    act(() => {
      page.scroller.scrollTop = 1700
      page.view.getByRole('button', { name: 'More' }).focus()
    })
    await frames()

    expect(page.scroller.scrollTop).toBeGreaterThan(1300)
  })

  it('scrolls to a bar further down the page than the reader is', async () => {
    const page = open({ page: STILL })
    const above = document.createElement('button')
    above.style.blockSize = '900px'
    page.bar.before(above)
    await page.at(0)
    above.focus({ preventScroll: true })
    await act(async () => {
      await userEvent.keyboard('{Tab}')
    })
    await frames()

    expect(document.activeElement).toBe(
      page.view.getByRole('button', { name: 'Back' }),
    )
    expect(page.scroller.scrollTop).toBeGreaterThan(400)
    above.remove()
  })

  it('lets go once the reader scrolls', async () => {
    const { link, page } = await reached()
    await act(async () => {
      page.scroller.dispatchEvent(new WheelEvent('wheel', { bubbles: true }))
      page.scroller.scrollTop = 600
      await frames()
    })

    expect(document.activeElement).toBe(link)
    expect(page.read()).toMatchObject({ copy: 1, headline: 0 })
    expect(page.read().bar).toBeCloseTo(STRIP, 0)
  })

  // Chromium says the focus has left, and other browsers do not.
  it('lets go of a link that is taken out of the page', async () => {
    const { page } = await reached()
    window.addEventListener('focusout', swallow, { capture: true })
    restore.push(() => {
      window.removeEventListener('focusout', swallow, { capture: true })
    })
    page.view.rerender(<Page kicker="Kicker" />)
    await frames()

    expect(page.read()).toMatchObject({ copy: 1, headline: 0 })
    expect(page.read().bar).toBeCloseTo(STRIP, 0)
  })

  // An app focuses the page's title on arriving, and a skip link does.
  it('stays collapsed for a headline that has the focus', async () => {
    const page = open()
    page.heading!.tabIndex = -1
    act(() => {
      page.heading!.focus()
    })
    expect(page.heading!.matches(':focus-visible')).toBe(true)

    const now = await page.at(900)
    expect(document.activeElement).toBe(page.heading)
    expect(now).toMatchObject({ copy: 1, headline: 0 })
    expect(now.bar).toBeCloseTo(STRIP, 0)
  })

  // Focus Not Obscured: with the padding the bar's documentation asks for,
  // focus going back up the page never stops under the bar.
  it('leaves focus under the bar clear of it, given scroll padding', async () => {
    const page = open({ page: PADDED_SCROLL })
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
