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
import { page as tab, userEvent } from 'vitest/browser'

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

const BLOCK = { display: 'block' } satisfies CSSProperties
const PHONE = {
  blockSize: '400px',
  inlineSize: '390px',
  overflowY: 'auto',
} satisfies CSSProperties
const NARROW = { ...PHONE, inlineSize: '320px' } satisfies CSSProperties
const LONG = { blockSize: '2000px' } satisfies CSSProperties
const NOTCHED = { paddingBlockStart: '30px' } satisfies CSSProperties
// What hangs out of the page head, and what it hangs from.
const HANGS = {
  blockSize: '300px',
  inlineSize: '120px',
  insetBlockStart: '100%',
  insetInlineStart: 0,
  position: 'absolute',
  zIndex: 2,
} satisfies CSSProperties
const HOLDS = { position: 'relative' } satisfies CSSProperties
const TINTED = { backgroundColor: 'rgb(200 0 0)' } satisfies CSSProperties

// What is taller than the line it is in, which grows no taller for it.
const PADDED = {
  backgroundColor: 'rgb(200 0 0)',
  paddingBlock: '5px',
} satisfies CSSProperties
const TALL = { marginBlock: '-12px', verticalAlign: '-14px' }
const LOW = { position: 'relative', top: '12px' } satisfies CSSProperties
const TURNS = {
  backgroundColor: 'rgb(200 0 0)',
  transitionDuration: '10s',
  transitionProperty: 'background-color',
} satisfies CSSProperties
const TURNED = {
  ...TURNS,
  backgroundColor: 'rgb(200 0 0 / 50%)',
} satisfies CSSProperties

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
const HIDDEN = <b hidden>Headline</b>
const THREE = (
  <>
    {TWO}
    <IconButton aria-label="Edit" />
  </>
)
// Around a page a picture is taken of. The pointer rests where the last test
// left it, another file's included, and a button under it is drawn hovered.
const UNTOUCHED = { pointerEvents: 'none' } satisfies CSSProperties
const WIDE = <div style={{ blockSize: '40px', inlineSize: '200px' }} />

// What takes the room a scrollbar does.
const SCROLLBAR = 'border-inline-end: 15px solid;'

// What a page has a block of a size of its own in.
const AROUND = {
  boxSizing: 'border-box',
  inlineSize: '390px',
} satisfies CSSProperties

// What scrolls the bar, or is around it alone.
const HOLDER = '[data-testid="scroller"]'
// A bar in the middle of that, and as wide whatever it is.
const MIDDLE = `${HOLDER} > header {
  inline-size: 340px;
  margin-inline: auto;
}`

const TWO_LINES = 'A headline that needs two lines'
const THREE_LINES = 'A headline long enough to need three lines of a phone'
const WRAPPED = 'A supporting line that is long enough to need two lines'
const ONE_LONG_LINE = 'Headline of one line'
// As long a line as a phone holds at each size.
const LINE = { lg: 'Headline one', md: ONE_LONG_LINE } as const

// What a keyframe says besides the properties it sets.
const OF_A_FRAME = new Set(['composite', 'computedOffset', 'easing', 'offset'])

type PageProps = AppBarProps & {
  /** The box the scroller is in. */
  around?: CSSProperties
  /** The box of what comes before the bar. */
  before?: CSSProperties
  /** The content's height. */
  body?: CSSProperties
  dir?: 'ltr' | 'rtl'
  /** Where the page is scrolled as it opens. */
  opensAt?: number
  page?: CSSProperties
}

type Point = { x: number; y: number }

/** A slot of a size of its own. */
function boxOf(blockSize: number, inlineSize: number) {
  return <svg height={blockSize} style={BLOCK} width={inlineSize} />
}

/** The properties an animation sets, in any of its keyframes. */
function changedBy(effect: KeyframeEffect) {
  const names = effect.getKeyframes().flatMap((frame) => Object.keys(frame))
  return [...new Set(names)].filter((name) => !OF_A_FRAME.has(name))
}

/** A column that starts a part of a pixel in, as one in the middle may. */
function columnAt(part: number) {
  return {
    ...UNTOUCHED,
    marginInlineStart: `${part}px`,
  } satisfies CSSProperties
}

/** A link to a stylesheet, whose rules come after it is in the page. */
async function comesLate(css: string) {
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = URL.createObjectURL(new Blob([css], { type: 'text/css' }))
  restore.push(() => {
    link.remove()
    URL.revokeObjectURL(link.href)
  })
  await act(async () => {
    await new Promise((resolve) => {
      link.addEventListener('load', resolve)
      document.head.append(link)
    })
  })
}

/** A finger that takes the page to `offset`, lets go and is waited for. */
async function dragTo(page: ReturnType<typeof open>, offset: number) {
  const touch = (type: string, fingers: number) => {
    page.scroller.dispatchEvent(
      new TouchEvent(type, {
        bubbles: true,
        touches: Array.from(
          { length: fingers },
          (_, identifier) => new Touch({ identifier, target: page.scroller }),
        ),
      }),
    )
  }
  touch('touchstart', 1)
  touch('touchmove', 1)
  await page.at(offset)
  touch('touchend', 0)
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 350 + motionDurationMs.medium1)
    })
  })
  return page.scroller.scrollTop
}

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

/** Expects one title and one subtitle whole, where the page rests. */
function expectWhole(page: ReturnType<typeof open>) {
  const { copy, headline } = page.read()
  const { own, small } = subtitlesIn(page)
  expect(Math.max(copy, headline)).toBeGreaterThan(0.99)
  expect(Math.min(copy, headline)).toBeLessThan(0.01)
  expect(Math.max(own, small)).toBeGreaterThan(0.97)
}

/** What fades an element as the page scrolls. */
function fadeIn(element: Element) {
  return element
    .getAnimations()
    .map(({ effect }) => effect)
    .find(
      (effect): effect is KeyframeEffect =>
        effect instanceof KeyframeEffect &&
        effect.getKeyframes().some((frame) => 'opacity' in frame),
    )
}

/** The patch over the words that go past the room. */
function fadeOf(heading: Element) {
  return getComputedStyle(heading, '::after')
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

/** Has the page scroll no further than `room` from here on. */
async function give({ rest, view }: ReturnType<typeof open>, room: number) {
  const content = view.getByTestId('content')
  content.style.blockSize = `${400 - rest.foot + room}px`
  await frames()
}

/** What the bar was handed for the travel, by name. */
function handed(bar: HTMLElement) {
  return Object.fromEntries(
    Array.from(bar.style)
      .filter((name) => name.startsWith('--app-bar-') && !/gone/u.test(name))
      .map((name) => [name, bar.style.getPropertyValue(name)]),
  )
}

/**
 * Moves an element by script, there and back, and has the bar in it asked for on
 * the way. It stands still between the two for longer than that is waited for.
 */
async function holds(element: Element) {
  const movement = element.animate(
    [
      { transform: 'none' },
      { offset: 0.05, transform: 'translateY(20px)' },
      { offset: 0.95, transform: 'translateY(20px)' },
      { transform: 'none' },
    ],
    1200,
  )
  await wait(200)
  element.classList.add('on')
  return movement
}

/** Has a clock that is ten times as fast for what waits on it. */
function hurried() {
  const next = window.requestAnimationFrame.bind(window)
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((answer) =>
    next((now) => {
      answer(now * 10)
    }),
  )
}

/** How far from the bar's colour each column of its top bar is painted. */
async function inked(page: ReturnType<typeof open>, rows: number) {
  const shot = await tab.screenshot({
    element: page.scroller,
    save: false,
  })
  const image = new Image()
  image.src = `data:image/png;base64,${shot}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  const scale = image.width / page.scroller.offsetWidth
  const { data, width } = context.getImageData(
    0,
    0,
    image.width,
    Math.round(rows * scale),
  )
  // The top corner is the bar's own colour, wherever the page is.
  const columns = Array.from({ length: page.scroller.offsetWidth }, () => 0)
  for (let at = 0; at < data.length; at += 4) {
    const column = Math.floor(((at / 4) % width) / scale)
    const apart = Math.max(
      Math.abs(data[at] - data[0]),
      Math.abs(data[at + 1] - data[1]),
      Math.abs(data[at + 2] - data[2]),
    )
    columns[column] = Math.max(columns[column], apart)
  }
  return columns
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

/** Counts how often the bar is measured whole from here on. */
function measured(bar: HTMLElement) {
  const { style } = bar
  const writes = vi.spyOn(style, 'removeProperty')
  const count = () =>
    writes.mock.calls.filter(([name]) => name === '--app-bar-slots').length
  // A second spy on it goes on from the first.
  const before = count()
  return () => count() - before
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

/** How many animations a headline has. */
function movesOf(heading: Element) {
  return getComputedStyle(heading)
    .animationName.split(', ')
    .filter((name) => name !== 'none').length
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
    copy: titleIn(copy),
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

/** A bar in the middle of a shadow root, with nothing around its column there. */
function openInShadow(css = '') {
  const host = document.createElement('div')
  // As wide as the page, less an even number, whatever that is.
  host.style.inlineSize = `calc(100% - ${document.documentElement.clientWidth - 400}px)`
  document.body.append(host)
  restore.push(() => {
    host.remove()
  })
  const root = host.attachShadow({ mode: 'open' })
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(
    Array.from(document.styleSheets)
      .flatMap(({ cssRules }) => Array.from(cssRules))
      .map(({ cssText }) => cssText)
      .join('\n'),
  )
  root.adoptedStyleSheets = [sheet]
  const column = document.createElement('div')
  column.style.cssText = `inline-size: 340px; margin-inline: auto; ${css}`
  root.append(column)
  const view = render(
    <AppBar headline="Headline" leading={BACK} pinned size="md" />,
    { baseElement: column, container: column },
  )
  return {
    bar: view.getByRole('banner'),
    column,
    heading: view.getByRole('heading'),
    host,
  }
}

/** A bar that is made in an element of its own, which is then put in the page. */
function openLoose(css: string) {
  const own = document.createElement('div')
  const view = render(
    <AppBar headline="Headline" leading={BACK} pinned size="md" />,
    { baseElement: own, container: own },
  )
  const column = document.createElement('div')
  column.id = 'column'
  column.style.cssText = `inline-size: 340px; ${css}`
  column.append(own)
  document.body.append(column)
  restore.push(() => {
    column.remove()
  })
  return view.getByRole('heading')
}

/** A page that scrolls no further than `room`. */
function openShort(room: number, props: PageProps = {}) {
  const { rest, view } = open(props)
  view.unmount()
  return open({
    ...props,
    body: { blockSize: `${400 - rest.foot + room}px` },
  })
}

function Page({
  around,
  before,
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
        <div style={before} />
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

/** Moves an element by script, and keeps it where it has come to. */
function raised(element: Element) {
  return element.animate(
    { transform: 'translateY(20px)' },
    { duration: 100, fill: 'forwards' },
  )
}

/**
 * Adds a rule to the page, and returns what takes it out. No element is given a
 * style for it, so what it moves is all there is to see.
 */
function ruled(rule: string) {
  const sheet = styled(rule)
  return () => {
    sheet.remove()
  }
}

/** What scrolls, with this much of its width taken as a scrollbar takes it. */
function scrollable(scrollbar: number) {
  return {
    ...PHONE,
    borderInlineEnd: `${scrollbar}px solid transparent`,
    boxSizing: 'border-box',
  } satisfies CSSProperties
}

/** Whether the headline's words are drawn over a line's. */
function standsOver(heading: Element, line: Element) {
  const [large, small] = [heading, line].map((element) => {
    const words = document.createRange()
    words.selectNodeContents(element)
    return words
  })
  const box = small.getBoundingClientRect()
  return [...large.getClientRects()].some(
    (words) =>
      words.width > 0 &&
      words.top < box.bottom - 0.5 &&
      words.bottom > box.top + 0.5,
  )
}

/** The offsets from the first to the last of those that hold. */
function stretch(offsets: number[]) {
  return offsets.length === 0 ? 0 : offsets.at(-1)! - offsets[0] + 1
}

/** Adds styles to the page for as long as the test runs. */
function styled(css: string) {
  const sheet = document.createElement('style')
  sheet.textContent = css
  document.head.append(sheet)
  restore.push(() => {
    sheet.remove()
  })
  return sheet
}

/** How much of each subtitle is in sight: the page's own, and the top bar's. */
function subtitlesIn({ copy, heading, scroller }: ReturnType<typeof open>) {
  const own = heading.nextElementSibling!
  const { bottom, height } = own.getBoundingClientRect()
  const under = bottom - scroller.getBoundingClientRect().top - STRIP
  return {
    own: opacityOf(own) * Math.min(1, Math.max(0, under / height)),
    small: opacityOf(copy) * opacityOf(copy.children[1]),
  }
}

/** The offset at which the page's own subtitle meets the top bar. */
function subtitlesTop({ heading, scroller }: ReturnType<typeof open>) {
  const { top } = heading.nextElementSibling!.getBoundingClientRect()
  return top - scroller.getBoundingClientRect().top - STRIP + scroller.scrollTop
}

/** How much of the top bar's title is drawn: its own fade, in its block's. */
function titleIn(copy: Element) {
  return opacityOf(copy) * opacityOf(copy.firstElementChild!)
}

/** Whether the headline is one the bar has somewhere to take to. */
function travels(bar: HTMLElement) {
  return bar.style.getPropertyValue('--app-bar-travel') !== ''
}

/** A headline with an icon as wide as asked for. */
function withIcon(width: number) {
  return (
    <>
      <svg height="20" width={width} /> Item
    </>
  )
}

function withoutTimelines() {
  vi.spyOn(CSS, 'supports').mockReturnValue(false)
  styled('*, *::before, *::after { animation: none !important; }')
}

const faces: FontFace[] = []
async function wait(ms: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, ms)
    })
  })
}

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
    expect(slots).toHaveLength(2)
    expect(fadeOf(page.heading).visibility).toBe('hidden')
    expect(getComputedStyle(page.heading).backgroundColor).toBe(
      'rgba(0, 0, 0, 0)',
    )
    for (let offset = 0; offset <= page.range; offset += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
      const words = document.createRange()
      words.selectNodeContents(page.heading)
      const lines = [...words.getClientRects()].filter(({ width }) => width > 0)
      for (const slot of slots) {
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

  // What is wider than the room fades before it is beside the controls. Read
  // from what is painted, since the words themselves are laid out under them.
  it.each<[string, PageProps]>([
    ['one line', { headline: ONE_LONG_LINE }],
    ['one line, right to left', { dir: 'rtl', headline: ONE_LONG_LINE }],
    ['one line, lg', { headline: LINE.lg, size: 'lg' }],
    ['three lines', { headline: THREE_LINES }],
    [
      'a padded span',
      {
        headline: <span style={PADDED}>{ONE_LONG_LINE}</span>,
        page: PHONE,
      },
    ],
    [
      'a tall icon',
      {
        headline: (
          <>
            Headline of{' '}
            <svg height="60" style={TALL} width="120">
              <rect fill="red" height="60" width="120" />
            </svg>
          </>
        ),
        page: PHONE,
      },
    ],
  ])(
    'paints nothing beside the controls or under them, of %s',
    async (_, props) => {
      const page = open({
        around: UNTOUCHED,
        page: NARROW,
        trailing: THREE,
        ...props,
      })
      const isMirrored = props.dir === 'rtl'
      const corner = page.scroller.getBoundingClientRect()
      const room = page.copy.getBoundingClientRect()
      const edge = isMirrored
        ? room.left - corner.left
        : room.right - corner.left
      expect(travels(page.bar)).toBe(true)
      expect(fadeOf(page.heading)).toMatchObject({
        backgroundColor: getComputedStyle(page.bar).backgroundColor,
        opacity: '0',
        visibility: 'visible',
      })
      // The colour on its way there is drawn nowhere else.
      for (const part of [page.heading, page.heading.parentElement!]) {
        const { backgroundClip, backgroundColor } = getComputedStyle(part)
        expect(backgroundClip).toBe('text')
        expect(backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
      }
      let faded = 0
      for (let offset = 0; offset <= page.range; offset += 4) {
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await page.at(offset)
        // Down to where the controls end, and so clear of the divider.
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        const columns = await inked(page, 48)
        const beside = isMirrored
          ? columns.slice(0, Math.floor(edge))
          : columns.slice(Math.ceil(edge))
        expect(Math.max(...beside)).toBeLessThan(12)
        // And up to there it thins out, rather than stopping at a letter.
        const last = isMirrored
          ? columns.slice(Math.ceil(edge), Math.ceil(edge) + 3)
          : columns.slice(Math.floor(edge) - 3, Math.floor(edge))
        expect(offset < page.dock ? Math.max(...last) : 0).toBeLessThan(60)
        faded += Number(fadeOf(page.heading).opacity) === 1 ? 1 : 0
        const words = isMirrored
          ? columns.slice(Math.ceil(edge) + 30)
          : columns.slice(0, Math.floor(edge) - 30)
        expect(
          offset > page.dock - 12 && offset < page.dock
            ? Math.max(...words)
            : 255,
        ).toBeGreaterThan(150)
      }
      expect(faded).toBeGreaterThan(3)
    },
  )

  // A pixel more on each side, for what ends part of the way through one, which
  // is short of the lines above it and below.
  it('has a patch as tall as a headline of words, and hardly taller', () => {
    const page = open({
      headline: ONE_LONG_LINE,
      page: NARROW,
      trailing: THREE,
    })
    const { height } = page.heading.getBoundingClientRect()
    const more = Number.parseFloat(fadeOf(page.heading).height) - height
    expect(more).toBeGreaterThan(1.9)
    expect(more).toBeLessThan(2.6)
  })

  // Only where its box would pass the edge of the bar, and by whole pixels, so
  // that its words are on the ones they are on without it.
  it.each([
    ['ltr', MORE, false],
    ['rtl', MORE, false],
    ['ltr', WIDE, true],
    ['rtl', WIDE, true],
  ] as const)(
    'has a box as wide as the page head, %s',
    (dir, leading, isNarrower) => {
      const page = open({ dir, leading, trailing: undefined })
      const box = page.heading.getBoundingClientRect()
      const head = page.heading.parentElement!
      const style = getComputedStyle(head)
      const room =
        head.getBoundingClientRect().width -
        Number.parseFloat(style.paddingInlineStart) -
        Number.parseFloat(style.paddingInlineEnd)
      const spare = room - box.width
      expect(travels(page.bar)).toBe(true)
      expect(spare > 0.1).toBe(isNarrower)
      expect(Math.abs(spare - Math.round(spare))).toBeLessThan(0.01)
      const words = document.createRange()
      words.selectNodeContents(page.heading)
      expect(words.getClientRects()[0].top).toBeGreaterThanOrEqual(box.top - 1)
      expect(box.height).toBe(40)
    },
  )

  it('draws no patch of its own while the keyboard has it held', async () => {
    const page = open({
      headline: ONE_LONG_LINE,
      kicker: PARENT,
      page: NARROW,
      trailing: THREE,
    })
    await page.at(500)
    expect(fadeOf(page.heading).opacity).toBe('1')
    act(() => {
      page.view
        .getByRole('button', { name: 'Back' })
        .focus({ preventScroll: true })
    })
    await act(async () => {
      await userEvent.keyboard('{Tab}')
    })
    await frames()
    expect(page.read().headline).toBe(1)
    expect(fadeOf(page.heading).opacity).toBe('0')
  })

  // It shrinks quickly at first and slows to a stop: 1 - (1 - t)^1.7.
  it('has gone most of its way aside by the middle of it', async () => {
    const page = open()
    const last = Number.parseFloat(
      page.bar.style.getPropertyValue('--app-bar-travel-to'),
    )
    const way = page.rest.small.start.x - page.rest.large.start.x
    for (const share of [0.25, 0.5, 0.75]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const { large } = await page.at(Math.round(last * share))
      const now = page.scroller.scrollTop / last
      const gone = (large.start.x - page.rest.large.start.x) / way
      expect(gone).toBeCloseTo(1 - (1 - now) ** 1.7, 1)
      expect(gone - now).toBeGreaterThan(0.08)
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

  // One that does not scale with the type is as large in the title as here, so
  // the two cross rather than one coming in over the other.
  it.each([
    ['of a fixed size', 28, 0],
    ['as tall as the words', '1em', 1],
  ])('changes over with an icon %s', async (_, size, least) => {
    const page = open({
      headline: (
        <>
          <svg height={size} width={size} /> Item
        </>
      ),
    })
    let lowest = 1
    for (let offset = page.dock; offset <= page.range; offset += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const { copy, headline } = await page.at(offset)
      lowest = Math.min(lowest, Math.max(copy, headline))
      expect(copy + headline).toBeCloseTo(1, 1)
    }
    expect(lowest > 0.99).toBe(least === 1)
  })

  it('changes over with a part that is moved down by a fixed length', async () => {
    const page = open({
      headline: (
        <>
          Item <b style={LOW}>one</b>
        </>
      ),
    })
    const middle = await page.at(page.dock + 5)
    expect(travels(page.bar)).toBe(true)
    expect(middle.copy).toBeGreaterThan(0.1)
    expect(middle.copy + middle.headline).toBeCloseTo(1, 1)
  })

  // A slot this tall leaves the title less way to come than the page scrolls,
  // and the headline goes further up than the page head does.
  it.each([
    [80, 'Headline'],
    [120, 'Headline'],
    [160, 'Headline'],
    [120, TWO_LINES],
    [160, TWO_LINES],
  ])('is there whole beside a slot of %spx, %s', async (tall, headline) => {
    const page = open({
      headline,
      page: NARROW,
      trailing: boxOf(tall, 40),
    })
    expect(travels(page.bar)).toBe(true)
    const last = page.rest.foot - tall
    for (let offset = 0; offset <= last; offset += 2) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const now = await page.at(offset)
      const box = page.heading.getBoundingClientRect()
      const top = page.scroller.getBoundingClientRect().top
      // One of the two is always there, and nothing cuts it.
      expect(now.copy + now.headline).toBeGreaterThan(0.99)
      expect(now.headline > 0.01 ? box.top - top : 0).toBeGreaterThanOrEqual(0)
      expect(
        now.headline > 0.01 ? box.bottom - top - now.foot : 0,
      ).toBeLessThanOrEqual(0.5)
    }
    const { large, small } = await page.at(last - 7)
    expect(Math.abs(large.start.y - small.start.y)).toBeLessThan(0.5)
    expect(Math.abs(large.start.x - small.start.x)).toBeLessThan(0.5)
  })

  // A menu that is not in a portal, and a wide focus ring, hang out of it.
  it.each([
    ['one line', 'Headline'],
    ['two lines', TWO_LINES],
  ])('cuts nothing that hangs out of the page head, %s', async (_, words) => {
    const page = open({
      headline: words,
      kicker: (
        <span style={HOLDS}>
          Kicker
          <span data-testid="menu" style={HANGS} />
        </span>
      ),
    })
    const menu = page.view.getByTestId('menu')
    for (const offset of [0, 10]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const { foot } = await page.at(offset)
      const box = menu.getBoundingClientRect()
      const top = page.scroller.getBoundingClientRect().top
      expect(box.bottom - top).toBeGreaterThan(foot + 50)
      expect(document.elementFromPoint(box.left + 60, top + foot + 40)).toBe(
        menu,
      )
      for (const part of [page.heading, page.heading.parentElement!]) {
        const { clipPath, overflow } = getComputedStyle(part)
        expect([clipPath, overflow]).toEqual(['none', 'visible'])
      }
    }
  })
})

// A browser draws what an animation may move from a whole pixel, before it has
// moved at all: the headline was a pixel off, or half of one, at rest.
describe('a column that starts between two pixels', () => {
  /** What the page looks like at its top, as a picture. */
  const picture = async (props: PageProps) => {
    const page = open(props)
    await frames()
    const shot = await tab.screenshot({ element: page.scroller, save: false })
    page.view.unmount()
    return shot
  }

  // A bar with a short headline takes none anywhere, and has the same page head.
  it.each<[string, PageProps]>([
    ['half a pixel', { around: columnAt(0.5) }],
    ['a quarter', { around: columnAt(0.25) }],
    ['lg', { around: columnAt(0.5), size: 'lg' }],
    ['two lines', { around: columnAt(0.5), headline: TWO_LINES }],
    ['a kicker', { around: columnAt(0.5), kicker: PARENT, subtitle: 'Line' }],
    ['right to left', { around: columnAt(0.5), dir: 'rtl' }],
    ['a page with nowhere to scroll', { around: columnAt(0.5), body: {} }],
    ['a whole pixel', { around: columnAt(1) }],
  ])('has the headline where it is laid out, %s', async (_, props) => {
    const plain = await picture({
      ...props,
      collapsedHeadline: marked('Item'),
    })
    expect(await picture(props)).toBe(plain)
    // And the picture tells a pixel of it.
    styled('h1 { text-indent: 1px; }')
    expect(await picture(props)).not.toBe(plain)
  })

  it('moves the headline only from where the page scrolls', async () => {
    const page = open({ around: columnAt(0.5) })
    const { dock, heading } = page
    expect(movesOf(heading)).toBe(1)
    await page.at(1)
    expect(movesOf(heading)).toBe(3)
    const { large, small } = await page.at(dock + 1)
    expect(Math.abs(large.start.x - small.start.x)).toBeLessThan(0.5)
    expect(Math.abs(large.start.y - small.start.y)).toBeLessThan(0.5)
    await page.at(0)
    expect(movesOf(heading)).toBe(1)
    page.view.unmount()
    // One on a whole pixel has all it moves by before a finger is down.
    expect(movesOf(open().heading)).toBe(3)
  })

  // The headline's own starts over in Chromium as the page leaves the top, and
  // both do only where both change.
  it.each(['md', 'lg'] as const)(
    'has the fades of both titles start over together, %s',
    async (size) => {
      const lengthsAt = async (
        page: ReturnType<typeof open>,
        offset: number,
      ) => {
        await page.at(offset)
        return [page.heading, page.copy.firstElementChild!].map((title) =>
          String(fadeIn(title)?.getComputedTiming().duration),
        )
      }
      const page = open({ around: columnAt(0.5), size })
      const top = await lengthsAt(page, 0)
      const past = await lengthsAt(page, page.dock + 20)
      expect(top[0]).toBe(top[1])
      expect(past[0]).toBe(past[1])
      expect(past[0]).not.toBe(top[0])
      expect(await lengthsAt(page, 0)).toEqual(top)
      page.view.unmount()
      const whole = open({ size })
      expect(await lengthsAt(whole, 0)).toEqual(await lengthsAt(whole, 5))
    },
  )

  it('moves it only from where the bar is, below something else', async () => {
    const { at, heading } = open({
      around: columnAt(0.5),
      before: { blockSize: 60 },
    })
    for (const [offset, moves] of [
      [40, 1],
      [60, 1],
      [61, 3],
      [40, 1],
    ]) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await at(offset)
      expect(movesOf(heading)).toBe(moves)
    }
  })

  // A scrollbar takes its room from inside what scrolls, as a border does, and
  // resizes neither that nor a bar in the middle of it. What stands before the
  // bar is as wide as it was too, since the bar is measured for that. A browser
  // under test may hide its own scrollbar.
  it.each([
    ['comes', 0, 15, 1],
    ['goes', 15, 0, 3],
  ])(
    'has it where it is laid out once a scrollbar %s',
    async (_, from, to, moves) => {
      styled(MIDDLE)
      const props = {
        around: UNTOUCHED,
        before: { inlineSize: 0 },
        page: scrollable(to),
      }
      const plain = await picture({
        ...props,
        collapsedHeadline: marked('Item'),
      })
      const page = open({ ...props, page: scrollable(from) })
      await frames()
      expect(movesOf(page.heading)).toBe(4 - moves)
      const back = ruled(
        `${HOLDER} { border-inline-end: ${to}px solid transparent !important; }`,
      )
      await frames()
      await frames()
      expect(movesOf(page.heading)).toBe(moves)
      const shot = await tab.screenshot({ element: page.scroller, save: false })
      expect(shot).toBe(plain)
      // And back, which is as wide as it was at first.
      back()
      await frames()
      await frames()
      expect(movesOf(page.heading)).toBe(4 - moves)
    },
  )

  // What is around it is a block of a page that scrolls, and a bar in the middle
  // of that. None of these resizes the bar, nor what scrolls it.
  it.each<[string, PageProps, (page: ReturnType<typeof open>) => () => void]>([
    [
      'a panel after it',
      { around: { ...AROUND, display: 'flex' }, page: { flex: 1 } },
      ({ scroller }) => {
        const panel = document.createElement('div')
        panel.style.inlineSize = '15px'
        scroller.after(panel)
        return () => {
          panel.remove()
        }
      },
    ],
    [
      'a margin of what it is in',
      { around: AROUND, page: {} },
      () => ruled(`${HOLDER} { margin-inline-end: 15px; }`),
    ],
    [
      'a padding of what it is in',
      { around: AROUND, page: {} },
      () => ruled(`${HOLDER} { padding-inline-end: 15px; }`),
    ],
    [
      "the page's scrollbar beside a pane",
      {
        around: AROUND,
        page: { ...PHONE, inlineSize: '360px', marginInline: 'auto' },
      },
      () => ruled(`:has(> ${HOLDER}) { ${SCROLLBAR} }`),
    ],
    [
      'it comes to stand in the middle',
      { around: { ...AROUND, inlineSize: '375px' }, page: { inlineSize: 340 } },
      ({ scroller }) => {
        scroller.style.marginInline = 'auto'
        return () => {
          scroller.style.marginInline = ''
        }
      },
    ],
  ])('has it where it is laid out after %s', async (_, props, change) => {
    styled(MIDDLE)
    const page = open({ before: { inlineSize: 0 }, ...props })
    await frames()
    expect(movesOf(page.heading)).toBe(3)
    const back = change(page)
    await frames()
    await frames()
    expect(movesOf(page.heading)).toBe(1)
    back()
    await frames()
    await frames()
    expect(movesOf(page.heading)).toBe(3)
  })

  // The frame is for Firefox, which has a page made too short to scroll back at
  // its top only by then. That there is one shows in Chromium too.
  it.each<[string, PageProps, (scroller: HTMLElement) => void]>([
    [
      'what it is in is narrower',
      { around: AROUND, page: {} },
      () => ruled(`${HOLDER} { margin-inline-end: 15px; }`),
    ],
    [
      'it comes to stand in the middle',
      { around: { ...AROUND, inlineSize: '375px' }, page: { inlineSize: 340 } },
      (scroller) => {
        scroller.style.marginInline = 'auto'
      },
    ],
  ])('waits a frame before it is measured, as %s', async (_, props, change) => {
    styled(MIDDLE)
    const { heading, scroller } = open({ before: { inlineSize: 0 }, ...props })
    await frames()
    change(scroller)
    const seen: number[] = []
    for (let frame = 0; frame < 3; frame += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await new Promise((resolve) => {
        requestAnimationFrame(resolve)
      })
      seen.push(movesOf(heading))
    }
    // The first is before the change is laid out, and the second a frame after.
    expect(seen).toEqual([3, 3, 1])
  })

  it('minds what it has been moved into, and no longer what it was in', async () => {
    styled(MIDDLE)
    const { bar, heading, scroller } = open({
      around: AROUND,
      before: { inlineSize: 0 },
      page: {},
    })
    // Before it, since what comes before a bar is watched for its size.
    const old = scroller.parentElement!
    const next = document.createElement('div')
    next.style.inlineSize = '390px'
    old.before(next)
    old.id = 'old'
    next.id = 'next'
    try {
      await frames()
      await frames()
      next.append(scroller)
      await frames()
      await frames()
      const reads = vi.spyOn(bar, 'getBoundingClientRect')
      ruled('#old { max-inline-size: 375px; }')
      await frames()
      await frames()
      expect(reads).not.toHaveBeenCalled()
      ruled('#next { max-inline-size: 375px; }')
      await frames()
      await frames()
      expect(movesOf(heading)).toBe(1)
    } finally {
      old.append(scroller)
      next.remove()
    }
  })

  it('watches what it is in for a headline that travels alone', () => {
    const observe = vi.spyOn(ResizeObserver.prototype, 'observe')
    const around = (props: PageProps) => {
      observe.mockClear()
      const { bar, view } = open(props)
      const watched = observe.mock.calls
        .map(([element]) => element)
        .filter((element) => element !== bar && element.contains(bar))
      view.unmount()
      return new Set(watched)
    }
    expect(around({})).toContain(document.documentElement)
    expect(around({ collapsedHeadline: marked('Item') }).size).toBe(0)
  })

  it('minds the scrollbar of what has come to scroll it', async () => {
    styled(MIDDLE)
    const { heading, scroller } = open({
      before: { inlineSize: 0 },
      page: { ...scrollable(0), overflowY: 'visible' },
    })
    scroller.style.overflowY = 'auto'
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })
    await frames()
    expect(movesOf(heading)).toBe(3)
    ruled(`${HOLDER} { border-inline-end: 15px solid !important; }`)
    await frames()
    await frames()
    expect(movesOf(heading)).toBe(1)
  })

  // Nothing in a shadow root is in the page's own tree, and the column has
  // nothing around it here that a scrollbar of the page would narrow.
  it.each<[string, string, (column: HTMLElement) => () => void]>([
    ['a scrollbar of the page', '', () => ruled(`:root { ${SCROLLBAR} }`)],
    [
      'the end of a transition',
      'transition: transform 200ms 100ms;',
      // By a rule, so that nothing but its end tells of it.
      (column) => {
        const sheet = document.createElement('style')
        sheet.textContent = '#column { transform: translateX(20.5px); }'
        column.id = 'column'
        column.after(sheet)
        return () => {
          sheet.remove()
        }
      },
    ],
  ])('minds %s from a shadow root', async (_, css, change) => {
    const { column, heading } = openInShadow(css)
    const settled = async () => {
      await frames()
      await wait(css === '' ? 0 : 400)
      await frames()
    }
    await settled()
    expect(movesOf(heading)).toBe(3)
    const back = change(column)
    await settled()
    expect(movesOf(heading)).toBe(1)
    back()
    await settled()
    expect(movesOf(heading)).toBe(3)
  })

  // By a rule, so that nothing but its end tells of it.
  it('minds the end of a transition, made before it is in the page', async () => {
    const heading = openLoose('transition: transform 200ms 100ms;')
    await wait(300)
    expect(movesOf(heading)).toBe(3)
    const back = ruled('#column { transform: translateX(20.5px); }')
    await wait(500)
    expect(movesOf(heading)).toBe(1)
    back()
    await wait(500)
    expect(movesOf(heading)).toBe(3)
  })

  it('is not measured in a shadow root as the page is only taller', async () => {
    const { bar, host } = openInShadow()
    await frames()
    await frames()
    const count = measured(bar)
    host.style.blockSize = '2100px'
    await frames()
    await frames()
    expect(count()).toBe(0)
  })

  // On a screen of one and a half, every other pixel of the page is between two.
  it("goes by the screen's pixels as well as the page's", () => {
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(1.5)
    const moves = [0, 1].map((part) => {
      const { heading, view } = open({ around: columnAt(part) })
      const isOnOne = heading.getBoundingClientRect().left % 2 === 0
      const count = movesOf(heading)
      view.unmount()
      return [isOnOne, count]
    })
    expect(moves).toContainEqual([true, 3])
    expect(moves).toContainEqual([false, 1])
  })

  it('never moves it for less motion', async () => {
    motion()
    const page = open({ around: columnAt(0.5) })
    expect(movesOf(page.heading)).toBe(1)
    await page.at(30)
    expect(movesOf(page.heading)).toBe(1)
  })

  // A browser that had moved it kept drawing it from a whole pixel.
  it.each([
    ['at rest', 0],
    ['on the way', 30],
  ])('has it back where it is laid out, less motion %s', async (_, offset) => {
    const props = { around: columnAt(0.5) }
    const plain = await picture({ ...props, collapsedHeadline: marked('Item') })
    const reduce = motion()
    reduce(false)
    const page = open(props)
    await page.at(offset)
    act(() => {
      reduce(true)
    })
    await frames()
    expect(movesOf(page.heading)).toBe(1)
    await page.at(30)
    await page.at(0)
    const shot = await tab.screenshot({ element: page.scroller, save: false })
    expect(shot).toBe(plain)
  })
})

describe('the change at the title', () => {
  // Drawn over each other for a few pixels, the two had the same words heavier.
  it.each<[string, PageProps]>([
    ['md', {}],
    ['lg', { size: 'lg' }],
    ['a subtitle', { subtitle: 'Supporting line' }],
    ['a line as long as it gets', { headline: ONE_LONG_LINE }],
    ['an icon as tall as the words', { headline: <>{PLUS} Item</> }],
    ['right to left', { dir: 'rtl' }],
  ])('is a step where the two are the same words, %s', async (_, props) => {
    const page = open(props)
    const after: number[] = []
    for (let offset = 0; offset <= page.range; offset += 0.5) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const { copy, headline } = await page.at(offset)
      if (copy > 0) {
        after.push(offset)
      }
      // Once over it stays so.
      expect([copy, headline]).toEqual(after.length > 0 ? [1, 0] : [0, 1])
    }
    // It is over as soon as the headline has landed.
    expect(Math.abs(after[0] - page.dock)).toBeLessThanOrEqual(1)
    const { large, small } = await page.at(after[0])
    expect(Math.abs(large.start.y - small.start.y)).toBeLessThan(0.5)
    expect(Math.abs(large.start.x - small.start.x)).toBeLessThan(0.5)
  })

  // Chromium runs an animation of no length on the main thread, so the titles
  // would change a frame after the scroll that calls for it. Which thread one is
  // on is told to a trace of the whole browser alone, which other files share.
  // So this holds what decides it: each fade has a length, over which its title
  // stays as it is.
  it.each<[string, PageProps]>([
    ['md', {}],
    ['lg', { size: 'lg' }],
    ['below something else', { before: { blockSize: 60 } }],
  ])('is a step the compositor can run, %s', async (_, props) => {
    const page = open(props)
    const start = props.before === undefined ? 0 : 60
    // Known once the page has been drawn with its ranges.
    await page.at(start)
    const { clientHeight, scrollHeight } = page.scroller
    for (const title of [page.heading, page.copy.firstElementChild!]) {
      const fade = fadeIn(title)!
      // The whole way to the landing, which is a share of all the page scrolls.
      const share = Number.parseFloat(String(fade.getComputedTiming().duration))
      const length = (share / 100) * (scrollHeight - clientHeight)
      expect(Math.abs(length - page.dock)).toBeLessThan(1)
      // And nothing but opacity in it, since a fade with a property Chromium
      // cannot composite is one it runs on the main thread, all of it.
      expect(changedBy(fade)).toEqual(['opacity'])
    }
    // Nor anything it cannot in what moves the headline.
    const moves = page.heading
      .getAnimations()
      .map(({ effect }) => effect)
      .filter((effect) => effect instanceof KeyframeEffect)
      .filter((effect) => effect !== fadeIn(page.heading))
    expect(new Set(moves.flatMap(changedBy))).toEqual(
      new Set(['transform', 'translate']),
    )
    for (const [share, shown] of [
      [0.5, 'headline'],
      [0.95, 'headline'],
      [1.02, 'copy'],
    ] as const) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const { copy, headline } = await page.at(start + page.dock * share)
      expect({ copy, headline }).toEqual({
        copy: shown === 'copy' ? 1 : 0,
        headline: shown === 'copy' ? 0 : 1,
      })
    }
  })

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

  // The two ends of a headline this size are nearer each other, so there is less
  // time for its second line to go before the subtitle is under it.
  it('has two lines gone before the subtitle comes up to them', async () => {
    styled(`:root {
      --kui-typography-t-section-line-height: 32px;
      --kui-typography-t-section-size: 27px;
    }`)
    const page = open({ headline: TWO_LINES, subtitle: 'Supporting line' })
    const own = page.heading.nextElementSibling!
    expect(travels(page.bar)).toBe(true)
    let last = 0
    for (let offset = 0; offset <= page.range; offset += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const { headline } = await page.at(offset)
      const { bottom } = page.heading.getBoundingClientRect()
      const isDrawn = headline > 0.01
      expect(
        isDrawn ? bottom - own.getBoundingClientRect().top : 0,
      ).toBeLessThanOrEqual(0.5)
      last = isDrawn ? offset : last
    }
    expect(last).toBeGreaterThan(page.dock + 4)
    expect(last).toBeLessThan(page.dock + 16)
  })

  it('fades across where its lines would have no time to go', async () => {
    styled(`:root {
      --kui-typography-t-section-line-height: 40px;
      --kui-typography-t-section-size: 34px;
    }`)
    const page = open({ headline: TWO_LINES, subtitle: 'Supporting line' })
    await frames()
    expect(travels(page.bar)).toBe(false)
    page.view.unmount()
    expect(travels(open({ subtitle: 'Supporting line' }).bar)).toBe(true)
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
    await page.at(Math.ceil(page.dock) + 1)
    expect(isHit()).toBe(false)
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

  // What is wider than the room fades behind the bar's own colour, which hides
  // nothing where one sees through it.
  it('is one in a sheer colour, with a headline too wide for it', async () => {
    const sheer = { backgroundColor: 'rgb(200 0 0 / 50%)' }
    const props = { headline: ONE_LONG_LINE, page: NARROW, trailing: THREE }
    const page = open({ ...props, style: sheer })
    await expectFades(page)
    page.view.rerender(<Page {...props} headline={marked(ONE_LONG_LINE)} />)
    await frames()
    expect(travels(page.bar)).toBe(true)
    page.view.unmount()
    expect(travels(open({ style: sheer }).bar)).toBe(true)
  })

  it.each([
    ['', 'finish'],
    [', cut short', 'cancel'],
  ] as const)('is one once its colour has turned sheer%s', async (_, how) => {
    const props = { headline: ONE_LONG_LINE, page: NARROW, trailing: THREE }
    const page = open({ ...props, style: TURNS })
    await frames()
    page.view.rerender(
      <Page {...props} headline={marked(ONE_LONG_LINE)} style={TURNED} />,
    )
    await frames()
    const turning = page.bar.getAnimations()
    expect(turning).toHaveLength(1)
    act(() => {
      turning[0][how]()
    })
    await frames()
    await frames()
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
      expect(opacityOf(heading) + titleIn(copy)).toBeCloseTo(1, 2)
    }
    expect(titleIn(copy)).toBe(1)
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
    const trailing = page.view.getByRole('button', {
      name: 'Add item',
    }).parentElement!
    await page.at(500)
    const going = page.copy.getAnimations()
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
      expect(titleIn(page.copy)).toBe(0)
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
    expect(titleIn(page.copy)).toBe(1)
    expect(page.read()).toMatchObject({ copy: 1, headline: 0 })
    expect(getComputedStyle(trailing).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(await page.at(0)).toMatchObject({ copy: 0, headline: 1 })
  })

  // By what asks for the layer, since a page cannot read which one a browser
  // paints it in, and how it smooths letters depends on the machine.
  it('has a title that waits in a layer of its own, and no other', async () => {
    const labelled = open({
      trailing: (
        <Button collapsesLabel icon={PLUS}>
          Add item
        </Button>
      ),
    })
    const layer = () => getComputedStyle(labelled.copy).willChange
    await frames()
    expect(layer()).toBe('opacity')
    await labelled.at(500)
    expect(layer()).toBe('auto')
    await labelled.at(0)
    expect(layer()).toBe('opacity')
    labelled.view.unmount()
    const { copy } = open()
    await frames()
    expect(getComputedStyle(copy).willChange).toBe('auto')
  })

  // The title takes its place in one frame, while the subtitle under it, which
  // stands over nothing, still comes in by itself.
  it.each([
    ['one line', ONE_LONG_LINE],
    ['two lines', TWO_LINES],
  ])('gives way in one frame once a label has gone, %s', async (_, words) => {
    const page = open({
      headline: words,
      subtitle: 'Supporting line',
      trailing: (
        <Button collapsesLabel icon={PLUS}>
          Add item
        </Button>
      ),
    })
    await frames()
    // Inside `act` a render would wait for the end of it.
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
    restore.push(() => vi.unstubAllGlobals())
    page.scroller.scrollTop = 500
    const seen: number[][] = []
    const time = motionDurationMs.medium1 + motionDurationMs.short2
    const start = performance.now()
    while (performance.now() - start < time * 2) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await new Promise((resolve) => {
        requestAnimationFrame(resolve)
      })
      seen.push([
        titleIn(page.copy),
        opacityOf(page.heading),
        subtitlesIn(page).small,
      ])
    }
    const over = seen.findIndex(([title]) => title > 0)
    expect(over).toBeGreaterThan(0)
    for (const [index, [title, headline]] of seen.entries()) {
      expect([title, headline]).toEqual(index < over ? [0, 1] : [1, 0])
    }
    expect(seen.some(([, , small]) => small > 0 && small < 1)).toBe(true)
    expect(seen.at(-1)![2]).toBe(1)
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
    for (const transition of page.copy.getAnimations()) {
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

  // The one goes under the foot of the top bar, and the other comes in there.
  it.each<[string, PageProps]>([
    ['one line', {}],
    ['one line, lg', { size: 'lg' }],
    ['one line and a kicker', { kicker: 'Kicker' }],
    ['one line, right to left', { dir: 'rtl' }],
    ['two lines', { headline: TWO_LINES }],
    ['two lines, lg', { headline: TWO_LINES, size: 'lg' }],
    ['three lines', { headline: THREE_LINES, page: NARROW }],
  ])('hands the subtitle over, under %s', async (_, props) => {
    const page = open({ subtitle: 'Supporting line', ...props })
    const isLong = props.headline !== undefined
    const [, line] = page.copy.children
    const neither: number[] = []
    const both: number[] = []
    let whole = 0
    expect(travels(page.bar)).toBe(true)
    for (let offset = 0; offset <= page.range; offset += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const { headline } = await page.at(offset)
      const { own, small } = subtitlesIn(page)
      if (Math.max(own, small) < 0.3) {
        neither.push(offset)
      }
      if (Math.min(own, small) > 0.3) {
        both.push(offset)
      }
      expect(
        small > 0 && headline > 0.01 ? standsOver(page.heading, line) : false,
      ).toBe(false)
      whole ||= small > 0.99 ? offset : 0
    }
    expect(stretch(neither)).toBeLessThanOrEqual(isLong ? 0 : 4)
    expect(stretch(both)).toBeLessThanOrEqual(isLong ? 7 : 0)
    // Whole at the dock under one line, where the titles change over.
    expect(isLong ? 0 : whole - page.dock).toBeLessThanOrEqual(1)
    expect(page.read().copy).toBe(1)
    expect(subtitlesIn(page)).toEqual({ own: 0, small: 1 })
  })

  // What is left of it in sight says when, in pixels of any size.
  it.each<[string, number, PageProps]>([
    ['one line', 1, {}],
    ['one line, lg', 1, { size: 'lg' }],
    ['two lines', 1, { page: NARROW, subtitle: WRAPPED }],
    ['zoomed', 2, { around: { zoom: 2 } }],
    ['scaled', 1.5, { around: { transform: 'scale(1.5)' } }],
  ])("hands over by the page's last line, %s", async (_, factor, props) => {
    const page = open({ subtitle: 'Supporting line', ...props })
    const own = page.heading.nextElementSibling!
    const line = Number.parseFloat(getComputedStyle(own).lineHeight) * factor
    const lines = Math.round(own.getBoundingClientRect().height / line)
    const range = page.rest.foot / factor - STRIP
    let between = 0
    expect(lines).toBe(props.subtitle === undefined ? 1 : 2)
    for (let offset = 0; offset <= range; offset += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
      const foot = page.scroller.getBoundingClientRect().top + STRIP * factor
      const left = (own.getBoundingClientRect().bottom - foot) / line
      const share = Math.min(1, Math.max(0, left))
      const { small } = subtitlesIn(page)
      expect(Math.abs(opacityOf(own) - Math.min(1, share * 4))).toBeLessThan(
        0.1,
      )
      expect(small > 0 ? share : 0).toBeLessThan(0.8)
      between += share > 0 && share < 0.25 ? 1 : 0
    }
    expect(between).toBeGreaterThan(2)
    expect(subtitlesIn(page).small).toBe(1)
  })

  // Its lines are gone well before the subtitle is under the top bar, so nothing
  // but how much of that is covered says when the other comes.
  it.each(['md', 'lg'] as const)(
    'has the subtitle come in from a quarter covered, under two lines, %s',
    async (size) => {
      const page = open({
        headline: TWO_LINES,
        size,
        subtitle: 'Supporting line',
      })
      const { height } =
        page.heading.nextElementSibling!.getBoundingClientRect()
      let offset = Math.floor(subtitlesTop(page))
      while (subtitlesIn(page).small === 0 && offset < page.range) {
        offset += 1
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await page.at(offset)
      }
      const covered = (offset - subtitlesTop(page)) / height
      expect(covered).toBeGreaterThan(0.2)
      expect(covered).toBeLessThan(0.35)
    },
  )

  it('has no subtitle under a part of the headline that hangs low', async () => {
    const page = open({
      headline: (
        <>
          Item <b style={LOW}>one</b>
        </>
      ),
      subtitle: 'Supporting line',
    })
    const [, line] = page.copy.children
    let over = 0
    for (let offset = 0; offset <= page.range; offset += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const { headline } = await page.at(offset)
      // By the dock its words are clear, whatever room its box takes.
      const isOver =
        offset < page.dock - 0.5 &&
        headline > 0.01 &&
        standsOver(page.heading, line)
      over += isOver ? 1 : 0
      expect(isOver ? subtitlesIn(page).small : 0).toBe(0)
    }
    expect(travels(page.bar)).toBe(true)
    expect(over).toBeGreaterThan(0)
  })

  // The bar comes first over an empty page, or a list is filtered. Nothing is
  // told of that until the page scrolls, and by then it is on its way.
  describe.each([
    ['md', 48, 74],
    ['lg', 60, 83],
  ] as const)('on a page that has its length late, %s', (size, from, to) => {
    // A scrollbar that came with the length would have the bar measured there.
    const props = {
      page: { ...PHONE, scrollbarWidth: 'none' },
      size,
      subtitle: 'Supporting line',
    } as const

    it('comes to its end in one, or by steps', async () => {
      for (let room = from; room <= to; room += 1) {
        for (const step of room % 2 === 0 ? [room, 7] : [room]) {
          const page = open({ ...props, body: {} })
          // It is measured again as it is first observed, which is before that.
          // oxlint-disable-next-line no-await-in-loop -- inherently sequential
          await frames()
          // oxlint-disable-next-line no-await-in-loop -- inherently sequential
          await give(page, room)
          // oxlint-disable-next-line no-await-in-loop -- inherently sequential
          await page.at(step)
          const way = travels(page.bar)
          for (let offset = step; offset < room + step; offset += step) {
            // oxlint-disable-next-line no-await-in-loop -- inherently sequential
            await page.at(offset)
          }
          // It leaves the way it is to end from the first of the scroll.
          expect(travels(page.bar)).toBe(way)
          expect(page.scroller.scrollTop).toBeCloseTo(room, 0)
          expectWhole(page)
          page.view.unmount()
        }
      }
    })

    it('is made shorter while it rests further down', async () => {
      for (let room = from; room <= to; room += 2) {
        const page = open(props)
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await page.at(300)
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await give(page, room)
        expect(page.scroller.scrollTop).toBeCloseTo(room, 0)
        expectWhole(page)
        page.view.unmount()
      }
    })

    it('is made shorter while it rests on the way, and read on', async () => {
      for (let room = from; room <= to; room += 2) {
        const page = open(props)
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        const before = (await page.at(30)).large.start
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await give(page, room)
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        const after = (await page.at(31)).large.start
        expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(
          3,
        )
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await page.at(room)
        expectWhole(page)
        page.view.unmount()
      }
    })
  })

  // Its page ends soon after its lines have gone, so the subtitle comes early.
  it('has two lines gone before the subtitle of a short page', async () => {
    const props = { headline: TWO_LINES, subtitle: 'Supporting line' }
    const long = open(props)
    const first = subtitlesTop(long)
    long.view.unmount()
    for (const room of [first + 1, first + 3]) {
      const page = openShort(room, props)
      expect(travels(page.bar)).toBe(true)
      for (let offset = page.dock - 2; offset <= room; offset += 1) {
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        const { headline } = await page.at(offset)
        const { small } = subtitlesIn(page)
        expect(small > 0 ? headline : 0).toBeLessThan(0.01)
      }
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(room)
      expectWhole(page)
      page.view.unmount()
    }
  })

  it.each<[string, PageProps]>([
    ['one line', {}],
    ['one line, lg', { size: 'lg' }],
    ['two lines', { headline: TWO_LINES }],
    ['three lines', { headline: THREE_LINES }],
  ])('ends a short page with a subtitle, under %s', async (_, more) => {
    const props = { page: NARROW, subtitle: 'Supporting line', ...more }
    const { range, rest, view } = open(props)
    view.unmount()
    let stuck = 0
    for (let room = 10; room <= range; room += 3) {
      const page = open({
        ...props,
        body: { blockSize: `${400 - rest.foot + room}px` },
      })
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const { copy, headline } = await page.at(room)
      const { own, small } = subtitlesIn(page)
      expect(Math.max(copy, headline)).toBeGreaterThan(0.99)
      expect(Math.max(own, small)).toBeGreaterThan(0.97)
      stuck += travels(page.bar) ? 0 : 3
      page.view.unmount()
    }
    // What is left of the stretch that keeps the fade: none under several lines.
    expect(stuck).toBeLessThanOrEqual(more.headline === undefined ? 21 : 0)
  })

  // The headline would jump, were it to leave in another way from there on.
  it('leaves as it began to where the page changes length on the way', async () => {
    const props = { subtitle: 'Supporting line' }
    const page = openShort(60, props)
    const jump = async () => {
      const before = (await page.at(30)).large.start
      return async () => {
        const after = (await page.at(31)).large.start
        return Math.hypot(after.x - before.x, after.y - before.y)
      }
    }
    expect(travels(page.bar)).toBe(false)
    let next = await jump()
    await give(page, 900)
    expect(await next()).toBeLessThan(3)
    expect(travels(page.bar)).toBe(false)
    await page.at(0)
    expect(travels(page.bar)).toBe(true)
    next = await jump()
    await give(page, 60)
    expect(await next()).toBeLessThan(3)
    expect(travels(page.bar)).toBe(true)
    await page.at(0)
    expect(travels(page.bar)).toBe(false)
    // And at the far end, once the page reaches it.
    await page.at(30)
    await give(page, 900)
    await page.at(31)
    expect(travels(page.bar)).toBe(false)
    await page.at(300)
    expect(travels(page.bar)).toBe(true)
  })

  // The end of a page is a place to change over only for one that ends there
  // without a subtitle. This one ends sooner, with the page's own whole.
  it('stays as it began at the end of a page made shorter still', async () => {
    const page = openShort(60, { subtitle: 'Supporting line' })
    expect(travels(page.bar)).toBe(false)
    await page.at(30)
    await give(page, 44)
    const before = (await page.at(43)).large.start
    const after = (await page.at(44)).large.start
    expect(page.scroller.scrollTop).toBe(44)
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(3)
    expect(travels(page.bar)).toBe(false)
  })

  // A page that cannot scroll the bar away rests where a finger leaves it,
  // unless something is part drawn there.
  it('rests where it is left on a short page with nothing part drawn', async () => {
    const page = openShort(45)
    expect(travels(page.bar)).toBe(true)
    expect(await dragTo(page, 26)).toBe(26)
    page.view.unmount()
    const other = openShort(90, { subtitle: 'Supporting line' })
    const own = other.heading.nextElementSibling!
    expect(travels(other.bar)).toBe(true)
    expect(await dragTo(other, 58)).toBeLessThan(52)
    expect(opacityOf(own)).toBeGreaterThan(0.95)
    other.view.unmount()
    // Between the change of titles and that of subtitles, nothing is.
    const props = {
      headline: THREE_LINES,
      page: NARROW,
      subtitle: 'Supporting line',
    }
    const long = openShort(140, props)
    expect(await dragTo(long, 108)).toBe(108)
    // And one let go in either of the two goes to the nearer end of it.
    expect(await dragTo(long, long.dock + 5)).toBeLessThan(long.dock + 1)
    long.view.unmount()
    const longer = openShort(long.range - 10, props)
    const under = subtitlesTop(longer)
    expect(await dragTo(longer, under + 5)).toBeCloseTo(under, 0)
    expect(subtitlesIn(longer)).toMatchObject({ small: 0 })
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

  it.each([
    [130, 'md', 'ltr', NARROW],
    [160, 'md', 'ltr', NARROW],
    [200, 'md', 'ltr', PHONE],
    [200, 'md', 'rtl', PHONE],
    [130, 'lg', 'ltr', NARROW],
    [160, 'lg', 'rtl', NARROW],
    [200, 'lg', 'ltr', PHONE],
    [200, 'lg', 'rtl', PHONE],
  ] as const)(
    'never scrolls the page sideways, beside %spx in %s, %s',
    async (inlineSize, size, dir, around) => {
      const wide = boxOf(40, inlineSize)
      for (const headline of [
        'Headline',
        'Headline of a line as wide as it gets here',
      ]) {
        const page = open({ dir, headline, leading: wide, page: around, size })
        expect(headline === 'Headline' ? travels(page.bar) : true).toBe(true)
        for (let offset = 0; offset <= page.range + 10; offset += 2) {
          // oxlint-disable-next-line no-await-in-loop -- inherently sequential
          await page.at(offset)
          expect(page.scroller.scrollWidth).toBe(page.scroller.clientWidth)
        }
        page.view.unmount()
      }
    },
  )

  it('prints the headline where it is laid out', () => {
    const { heading } = open()

    expect(printed(heading).get('animation-name')).toBe('none')
    expect(printed(heading).get('clip-path')).toBe('none')
    expect(printed(heading).get('width')).toBe('auto')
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
    for (let offset = 0; offset < page.dock - 1; offset += 3) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
    }
    expect(writes).toHaveLength(0)
    // Once it has gone the headline takes no pointer, which is written once.
    for (let offset = page.dock + 1; offset < page.range; offset += 3) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await page.at(offset)
    }
    changes.disconnect()
    expect(writes).toHaveLength(1)
    expect(reads).not.toHaveBeenCalled()
  })

  it('is not made as what scrolls is only taller', async () => {
    const page = open({ around: AROUND, page: {} })
    await frames()
    const reads = vi.spyOn(page.heading, 'getBoundingClientRect')
    const asks = vi.spyOn(page.bar, 'getBoundingClientRect')
    page.view.getByTestId('content').style.blockSize = '2100px'
    await frames()
    await frames()
    expect(asks).not.toHaveBeenCalled()
    expect(reads).not.toHaveBeenCalled()
    page.scroller.style.inlineSize = '380px'
    await frames()
    expect(reads).toHaveBeenCalled()
  })

  it('is not made as what the bar is in is wider beside it', async () => {
    styled('[data-testid="scroller"] > header { inline-size: 340px; }')
    const page = open({ before: { inlineSize: 0 } })
    await frames()
    const reads = vi.spyOn(page.heading, 'getBoundingClientRect')
    const asks = vi.spyOn(page.bar, 'getBoundingClientRect')
    ruled(`${HOLDER} { inline-size: 380px !important; }`)
    await frames()
    await frames()
    expect(asks).toHaveBeenCalledTimes(1)
    expect(reads).not.toHaveBeenCalled()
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

  // What moves the bar over 300ms: a transform of what it is in, which resizes
  // nothing, and a margin and a panel, which take of the room it is in.
  const SLOWLY = 'transition: 300ms ease-in-out;'
  it.each<[string, PageProps, string]>([
    [
      'a transform in the window',
      { around: AROUND, page: {} },
      `${HOLDER} { ${SLOWLY} } .on ${HOLDER} { transform: scale(0.95); }`,
    ],
    [
      'a transform around a pane',
      {},
      `:has(> ${HOLDER}) { ${SLOWLY} } .on:has(> ${HOLDER}) { transform: scale(0.95); }`,
    ],
    [
      'a transform along the page',
      { around: AROUND, page: {} },
      `${HOLDER} { ${SLOWLY} } .on ${HOLDER} { transform: translateY(20px); }`,
    ],
    [
      'a transform that leaves its corner where it is',
      { around: AROUND, page: {} },
      `${HOLDER} { ${SLOWLY} transform-origin: 0 0; }
       ${HOLDER} > header { margin-inline-start: 0; }
       .on ${HOLDER} { transform: scale(0.95); }`,
    ],
    [
      'a transform that stands still on its way',
      { around: AROUND, page: {} },
      `${HOLDER} { transition: 300ms steps(3); } .on ${HOLDER} { transform: scale(0.95); }`,
    ],
    [
      'a transform of its own that stands still on its way',
      { around: AROUND, page: {} },
      `${HOLDER} > header { transition: transform 300ms steps(3, start) !important; }
       .on ${HOLDER} > header { transform: scale(0.95); }`,
    ],
    [
      'a transform that leaves it between two pixels',
      { around: AROUND, page: {} },
      `${HOLDER} { transition: transform 300ms; } .on ${HOLDER} { transform: translateX(20.5px); }`,
    ],
    [
      'a transform that waits first',
      { around: AROUND, page: {} },
      `${HOLDER} { ${SLOWLY} transition-delay: 100ms; } .on ${HOLDER} { transform: scale(0.95); }`,
    ],
    [
      'a margin',
      { around: AROUND, page: {} },
      `${HOLDER} { ${SLOWLY} } .on ${HOLDER} { margin-inline-end: 40px; }`,
    ],
    [
      'a panel after it',
      { around: { ...AROUND, display: 'flex' }, page: { flex: 1 } },
      `:has(> ${HOLDER})::after { content: ''; inline-size: 0; ${SLOWLY} }
       .on:has(> ${HOLDER})::after { inline-size: 40px; }`,
    ],
  ])('is made once, after the end of %s', async (_, props, css) => {
    styled(MIDDLE)
    styled(css)
    const page = open({ before: { inlineSize: 0 }, ...props })
    const around = page.scroller.parentElement!
    // How often it was measured by the end of the movement, and after it.
    const turned = async (to: boolean) => {
      const count = measured(page.bar)
      let atEnd = -1
      await act(async () => {
        await new Promise<void>((resolve) => {
          const onEnd = () => {
            atEnd = count()
            resolve()
          }
          around.addEventListener('transitionend', onEnd, { once: true })
          around.classList.toggle('on', to)
        })
      })
      await frames()
      await frames()
      return [atEnd, count() - atEnd]
    }
    await frames()
    const first = handed(page.bar)

    expect(await turned(true)).toEqual([0, 1])
    // As a page that is measured there for the first time.
    const there = handed(page.bar)
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })
    expect(handed(page.bar)).toEqual(there)

    expect(await turned(false)).toEqual([0, 1])
    expect(handed(page.bar)).toEqual(first)
  })

  // Each is where the bar is as it is measured for the first time.
  it.each(['translateY(60px)', 'translateX(20.5px)', 'scale(0.9)'])(
    'is made again once it has come in from %s',
    async (from) => {
      styled(MIDDLE)
      styled(`
        @keyframes comes { from { transform: ${from}; } }
        ${HOLDER} { animation: comes 300ms ease-out; }
      `)
      const page = open({
        around: AROUND,
        before: { inlineSize: 0 },
        page: {},
      })
      const first = handed(page.bar)
      await act(async () => {
        await new Promise((resolve) => {
          page.scroller.addEventListener('animationend', resolve, {
            once: true,
          })
        })
      })
      await frames()
      await frames()
      const there = handed(page.bar)
      expect(there).not.toEqual(first)
      act(() => {
        window.dispatchEvent(new Event('resize'))
      })
      expect(handed(page.bar)).toEqual(there)
    },
  )

  it('is not made of a movement that turns back on its way', async () => {
    styled(MIDDLE)
    styled(`
      ${HOLDER} { transition: transform 300ms; }
      .on ${HOLDER} { transform: scale(0.95); }
    `)
    const page = open({ around: AROUND, before: { inlineSize: 0 }, page: {} })
    await frames()
    const count = measured(page.bar)
    const first = handed(page.bar)
    const around = page.scroller.parentElement!
    around.classList.add('on')
    await wait(100)
    around.classList.remove('on')
    await wait(400)
    expect(page.scroller.getAnimations()).toHaveLength(0)
    expect(count()).toBe(0)
    expect(handed(page.bar)).toEqual(first)
  })

  it('has its place read once a frame, however much changes in it', async () => {
    const { bar, scroller } = open({ around: AROUND, page: {} })
    await frames()
    await frames()
    const asks = vi.spyOn(bar, 'getBoundingClientRect')
    for (const name of ['one', 'two', 'three']) {
      scroller.className = name
      // oxlint-disable-next-line no-await-in-loop -- each is reported by itself
      await Promise.resolve()
    }
    await frames()
    await frames()
    // Two frames that are alike.
    expect(asks).toHaveBeenCalledTimes(2)
  })

  it('is not made of a bar that has gone while its place was asked for', async () => {
    const { bar, scroller, view } = open({ around: AROUND, page: {} })
    await frames()
    await frames()
    const asks = vi.spyOn(bar, 'getBoundingClientRect')
    scroller.style.translate = '20px'
    // It is reported before anything is drawn.
    await Promise.resolve()
    view.unmount()
    await frames()
    await frames()
    expect(asks).not.toHaveBeenCalled()
  })

  it('is not made of a bar that has gone while it was let be', async () => {
    styled(`
      @keyframes sways { to { transform: translateX(20px); } }
      .on { animation: sways 140ms infinite alternate; }
    `)
    hurried()
    const { bar, scroller, view } = open({ around: AROUND, page: {} })
    await frames()
    scroller.classList.add('on')
    await wait(400)
    const asks = vi.spyOn(bar, 'getBoundingClientRect')
    scroller.classList.add('again')
    await Promise.resolve()
    view.unmount()
    await wait(200)
    expect(asks).not.toHaveBeenCalled()
  })

  it('is not made as the bar is taken out of the page', async () => {
    const { bar, scroller } = open({ around: AROUND, page: {} })
    const around = scroller.parentElement!
    await frames()
    await frames()
    const count = measured(bar)
    scroller.remove()
    try {
      // Before it is reported as resized to nothing.
      await Promise.resolve()
      expect(count()).toBe(0)
    } finally {
      around.append(scroller)
    }
  })

  it('is made once, after a style written in every frame', async () => {
    const page = open({ around: AROUND, page: {} })
    await frames()
    const count = measured(page.bar)
    const first = handed(page.bar)
    const { style } = page.scroller
    for (let left = 20; left >= 0; left -= 1) {
      style.transform = left === 0 ? '' : `translate(${left}px, ${left}px)`
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await new Promise(requestAnimationFrame)
    }
    expect(count()).toBe(0)
    style.transform = 'translate(0, 20px)'
    await frames()
    await frames()
    expect(count()).toBe(1)
    expect(handed(page.bar)).not.toEqual(first)
  })

  it('is made once a style written in every frame is over, however late', async () => {
    hurried()
    const page = open({ around: AROUND, page: {} })
    await frames()
    const count = measured(page.bar)
    const asks = vi.spyOn(page.bar, 'getBoundingClientRect')
    for (let left = 40; left > 0; left -= 1) {
      page.scroller.style.transform = `translate(${left}px, 20px)`
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await new Promise(requestAnimationFrame)
    }
    expect(count()).toBe(0)
    expect(asks.mock.calls.length).toBeLessThan(20)
    await wait(300)
    expect(count()).toBe(1)
  })

  it.each([
    ['still on its way', '33%, 66% { transform: translateX(20px); }'],
    ['as it turns', 'to { transform: translateX(20px); }'],
  ])(
    'is not made of a bar that never rests, nor waited for, %s',
    async (_, way) => {
      styled(`
        @keyframes sways { ${way} }
        .on { animation: sways 140ms ease-in-out infinite alternate; }
      `)
      hurried()
      const page = open({ around: AROUND, page: {} })
      await frames()
      const count = measured(page.bar)
      const first = handed(page.bar)
      const asks = vi.spyOn(page.bar, 'getBoundingClientRect')
      page.scroller.classList.add('on')
      await wait(400)
      expect(asks).toHaveBeenCalled()
      asks.mockClear()
      await wait(200)
      expect(asks).not.toHaveBeenCalled()
      expect(count()).toBe(0)
      expect(handed(page.bar)).toEqual(first)

      // Once it does, it is where it was, or wherever else it is left.
      page.scroller.classList.replace('on', 'off')
      styled('.off { transform: translateY(20px); }')
      await wait(200)
      expect(count()).toBe(1)
      expect(handed(page.bar)).not.toEqual(first)
    },
  )

  // At once in all but the last, which the bar does not know to move nothing.
  it.each([
    ['mask-position: 10px 10px', 250],
    ['border-radius: 10px', 250],
    ['clip-path: inset(1px)', 250],
    ['text-shadow: 0 0 4px red', 250],
    ['outline-offset: 4px', 250],
    ['perspective-origin: 10px 10px', 1000],
  ])('is made for a width while %s is on its way for ever', async (to, ms) => {
    styled(MIDDLE)
    styled(`
      @keyframes shines { to { ${to}; } }
      ${HOLDER} { animation: shines 700ms infinite alternate; }
    `)
    const page = open({ around: AROUND, before: { inlineSize: 0 }, page: {} })
    await frames()
    await frames()
    const count = measured(page.bar)
    ruled(`${HOLDER} { margin-inline-end: 15px; }`)
    await wait(ms)
    expect(count()).toBe(1)
    expect(movesOf(page.heading)).toBe(1)
  })

  it('is made for a width while the bar is moved for ever', async () => {
    styled(MIDDLE)
    styled(`
      @keyframes sways { to { transform: translateY(20px); } }
      ${HOLDER} { animation: sways 140ms ease-in-out infinite alternate; }
    `)
    hurried()
    const page = open({ around: AROUND, before: { inlineSize: 0 }, page: {} })
    // Until it is let be.
    await wait(400)
    const count = measured(page.bar)
    ruled(`${HOLDER} { margin-inline-end: 15px; }`)
    await wait(400)
    expect(count()).toBe(1)
    // That is all the width asked for. What comes after it waits for the end.
    page.scroller.classList.add('on')
    await wait(600)
    expect(count()).toBe(1)
    expect(movesOf(page.heading)).toBe(1)
  })

  it('is made for widths that change for ever, and seldom', async () => {
    styled(MIDDLE)
    styled(`
      @keyframes slides { to { margin-inline-end: 41px; } }
      ${HOLDER} { animation: slides 170ms linear infinite alternate; }
    `)
    hurried()
    const page = open({ around: AROUND, before: { inlineSize: 0 }, page: {} })
    await frames()
    const count = measured(page.bar)
    // Five times as long as it is waited for.
    await wait(1000)
    expect(count()).toBeGreaterThan(0)
    expect(count()).toBeLessThan(7)
  })

  // What asks in every frame, after the bar has been let be.
  it.each<[string, number, (page: ReturnType<typeof open>) => void]>([
    [
      'a width',
      300,
      () => {
        ruled(`${HOLDER} { margin-inline-end: 15px; }`)
      },
    ],
    // As long as it may be put off.
    [
      'a style',
      2400,
      ({ scroller }) => {
        scroller.style.translate = '0 20px'
      },
    ],
  ])(
    'is made for %s while something else is written in every frame',
    async (_, ms, change) => {
      styled(MIDDLE)
      hurried()
      const page = open({ around: AROUND, before: { inlineSize: 0 }, page: {} })
      const { style } = page.scroller
      const write = async (frame: number) => {
        style.setProperty('--frame', `${frame}`)
        await new Promise(requestAnimationFrame)
      }
      await frames()
      const count = measured(page.bar)
      for (let frame = 40; frame > 0; frame -= 1) {
        style.transform = `translate(${frame}px, 20px)`
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await write(frame)
      }
      style.transform = ''
      expect(count()).toBe(0)
      change(page)
      const until = performance.now() + ms
      for (let frame = 0; performance.now() < until; frame += 1) {
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await write(frame)
      }
      expect(count()).toBe(1)
    },
  )

  // The look before it found the bar in the place it is then moved from.
  it('waits for a pause of its own, whatever stood before', async () => {
    styled(MIDDLE)
    const page = open({ around: AROUND, before: { inlineSize: 0 }, page: {} })
    await frames()
    const count = measured(page.bar)
    page.scroller.classList.add('on')
    await wait(700)
    expect(count()).toBe(0)
    page.scroller.animate(
      [
        { transform: 'none' },
        { offset: 0.05, transform: 'translateY(20px)' },
        { offset: 0.95, transform: 'translateY(20px)' },
        { transform: 'none' },
      ],
      2000,
    )
    await wait(300)
    ruled(`${HOLDER} { margin-inline-end: 15px; }`)
    await wait(200)
    expect(count()).toBe(0)
    await wait(600)
    expect(count()).toBe(1)
  })

  // Neither moves on by itself, so nothing has to stand for half a second.
  it.each(['paused', 'scroll(root)'])(
    'is made at once in an animation that is %s',
    async (stands) => {
      styled(MIDDLE)
      styled(`
        @keyframes sways { to { transform: translateY(20px); } }
        ${HOLDER} { animation: sways 1s linear; }
        ${HOLDER} { animation-${stands === 'paused' ? 'play-state' : 'timeline'}: ${stands}; }
      `)
      const page = open({ around: AROUND, before: { inlineSize: 0 }, page: {} })
      await frames()
      await frames()
      expect(page.scroller.getAnimations()).toHaveLength(1)
      const count = measured(page.bar)
      ruled(`${HOLDER} { margin-inline-end: 15px; }`)
      await wait(250)
      expect(count()).toBe(1)
    },
  )

  // Rules begin each and cut it short. Nothing around the bar has another class or
  // style of its own, so no look has found it before.
  it.each([
    ['a transition', 'transition: transform 9s'],
    ['an animation', 'animation: sways 9s'],
  ])('is made once %s is cut short', async (_, way) => {
    const page = open({ around: AROUND, page: {} })
    await frames()
    const count = measured(page.bar)
    ruled(`
      @keyframes sways { from { transform: none; } }
      ${HOLDER} { ${way}; transform: translateY(20px); }
    `)
    await wait(300)
    expect(page.scroller.getAnimations()).toHaveLength(1)
    expect(count()).toBe(0)
    ruled(`
      ${HOLDER} { animation: none !important; transition: none !important; }
    `)
    await wait(300)
    expect(page.scroller.getAnimations()).toHaveLength(0)
    expect(count()).toBe(1)
  })

  it('is made after more than a second of a movement by script', async () => {
    const page = open({ around: AROUND, page: {} })
    await frames()
    const count = measured(page.bar)
    const first = handed(page.bar)
    page.scroller.animate(
      { transform: 'translateY(20px)' },
      { duration: 1400, fill: 'forwards' },
    )
    await wait(200)
    page.scroller.classList.add('on')
    await wait(1000)
    expect(count()).toBe(0)
    await wait(500)
    expect(count()).toBe(1)
    expect(handed(page.bar)).not.toEqual(first)
  })

  it.each([
    ['ends', () => {}],
    [
      'is cut short',
      (movement: Animation) => {
        movement.cancel()
      },
    ],
  ])(
    'is made again once a movement by script that stood still %s',
    async (_, change) => {
      const page = open({ around: AROUND, page: {} })
      await frames()
      const count = measured(page.bar)
      const first = handed(page.bar)
      const movement = await holds(page.scroller)
      await wait(750)
      expect(count()).toBe(1)
      expect(handed(page.bar)).not.toEqual(first)
      change(movement)
      await wait(600)
      expect(count()).toBe(2)
      expect(handed(page.bar)).toEqual(first)
    },
  )

  // Each comes to its end twice, and stands still in the first of them. The one
  // after it is on its way for longer than the bar is waited for.
  it.each<[string, (movement: Animation, element: Element) => void]>([
    [
      'played again',
      (movement) => {
        movement.play()
      },
    ],
    [
      'followed by another',
      (_, element) => {
        element.animate({ transform: ['translateY(20px)', 'none'] }, 600)
      },
    ],
  ])(
    'is made again at the end of a movement by script that is %s',
    async (_, goOn) => {
      hurried()
      const page = open({ around: AROUND, page: {} })
      await frames()
      const first = handed(page.bar)
      const movement = await holds(page.scroller)
      await wait(400)
      expect(handed(page.bar)).not.toEqual(first)
      const ended = new Promise((resolve) => {
        movement.addEventListener(
          'finish',
          () => {
            goOn(movement, page.scroller)
            resolve(undefined)
          },
          { once: true },
        )
      })
      await act(async () => {
        await ended
      })
      expect(page.scroller.getAnimations()).toHaveLength(1)
      await wait(1600)
      expect(page.scroller.getAnimations()).toHaveLength(0)
      expect(handed(page.bar)).toEqual(first)
    },
  )

  // Each has the bar elsewhere without moving it, for as long as it is left there.
  it.each<[string, (element: Element) => () => void]>([
    [
      'is paused there is played on',
      (element) => {
        const movement = element.animate(
          { transform: ['none', 'translateY(20px)', 'none'] },
          400,
        )
        movement.currentTime = 200
        movement.pause()
        return () => {
          movement.play()
        }
      },
    ],
    [
      'is kept there is cancelled',
      (element) => {
        const movement = raised(element)
        return () => {
          movement.cancel()
        }
      },
    ],
    [
      'is kept there is played back',
      (element) => {
        const movement = raised(element)
        return () => {
          movement.reverse()
        }
      },
    ],
    [
      'is kept there gives way to another',
      (element) => {
        raised(element)
        return () => {
          element.animate(
            { transform: ['translateY(20px)', 'none'] },
            { duration: 300, fill: 'forwards' },
          )
        }
      },
    ],
    [
      'is kept there loses its rule',
      () =>
        ruled(`
          @keyframes rises { to { transform: translateY(20px); } }
          ${HOLDER} { animation: rises 100ms forwards; }
        `),
    ],
  ])('is made again once an animation that %s', async (_, begin) => {
    const page = open({ around: AROUND, page: {} })
    await frames()
    const first = handed(page.bar)
    const letGo = begin(page.scroller)
    await wait(300)
    page.scroller.classList.add('on')
    await wait(200)
    expect(handed(page.bar)).not.toEqual(first)
    letGo()
    await wait(700)
    expect(handed(page.bar)).toEqual(first)
  })

  it('is not made of a bar that has gone, whatever ends around it', async () => {
    const page = open({ around: AROUND, page: {} })
    await frames()
    const count = measured(page.bar)
    const movement = await holds(page.scroller)
    await wait(750)
    expect(count()).toBe(1)
    page.view.unmount()
    // Back in the page, though no longer a bar that follows it.
    document.body.append(page.bar)
    restore.push(() => {
      page.bar.remove()
    })
    const asks = vi.spyOn(page.bar, 'getBoundingClientRect')
    movement.cancel()
    await frames()
    expect(asks).not.toHaveBeenCalled()
    for (const type of [
      'animationcancel',
      'animationend',
      'transitioncancel',
      'transitionend',
    ]) {
      document.body.dispatchEvent(new Event(type, { bubbles: true }))
      // oxlint-disable-next-line no-await-in-loop -- each is heard by itself
      await frames()
      expect(asks).not.toHaveBeenCalled()
    }
  })

  // Each reads part of it while the bar is elsewhere, so that where it was before
  // is no longer where those numbers are from.
  it.each<[string, (page: ReturnType<typeof open>) => Promise<unknown>]>([
    [
      'a scroll of a longer page',
      async (page) => {
        page.view.getByTestId('content').style.blockSize = '2100px'
        await page.at(10)
      },
    ],
    ['a finger that has let go', async (page) => dragTo(page, 20)],
  ])('is made again after %s, back in its place', async (_, reads) => {
    const page = open()
    await frames()
    await frames()
    const back = ruled(`${HOLDER} { transform: translateX(20px); }`)
    await reads(page)
    back()
    const count = measured(page.bar)
    page.scroller.classList.add('on')
    await frames()
    await frames()
    expect(count()).toBe(1)
  })

  // What runs on the scroll ends as the scroll passes its end. Made again there, the
  // headline would rest beside its pixels on the way back.
  it.each([
    ['the divider that fades', 'header', '::after', ''],
    [
      'a bar an app fades on the scroll',
      'header',
      '',
      'header { animation: fades linear both; animation-timeline: scroll(); }',
    ],
    [
      'what the bar is in, coloured on the scroll',
      HOLDER,
      '',
      `${HOLDER} {
        animation: colours linear both;
        animation-timeline: scroll(self);
      }`,
    ],
    [
      'a bar an app moves on the scroll',
      'header',
      '',
      'header { animation: goes linear both; animation-timeline: scroll(); }',
    ],
    [
      'what the bar is in, moved on the scroll',
      HOLDER,
      '',
      `${HOLDER} {
        animation: goes linear both;
        animation-timeline: scroll(self);
      }`,
    ],
    [
      'a custom property of what the bar is in, set on the scroll',
      HOLDER,
      '',
      `${HOLDER} {
        animation: sets linear both;
        animation-timeline: scroll(self);
      }`,
    ],
  ])(
    'is made once as a page that has grown is scrolled past %s',
    async (_, selector, box, rule) => {
      styled(`
        @keyframes colours { from { background-color: rgb(200 0 0); } }
        @keyframes fades { from { opacity: 0.9; } }
        @keyframes goes { to { transform: translateX(20px); } }
        @keyframes sets { to { --app-of-its-own: 20px; } }
        header, ${HOLDER} { animation-range: 0px 100px !important; }
      `)
      styled(rule)
      const page = open()
      await frames()
      await frames()
      page.view.getByTestId('content').style.blockSize = '2100px'
      await frames()
      const ends: Event[] = []
      page.view.container.addEventListener('animationend', (event) => {
        const { pseudoElement, target } = event
        if (
          target instanceof Element &&
          target.matches(selector) &&
          pseudoElement === box
        ) {
          ends.push(event)
        }
      })
      const count = measured(page.bar)
      for (let offset = 10; offset <= page.range + 30; offset += 10) {
        // oxlint-disable-next-line no-await-in-loop -- one scroll after another
        await page.at(offset)
      }
      await frames()
      expect(ends).not.toHaveLength(0)
      expect(count()).toBe(1)
    },
  )

  // The scroll that has measured a longer page leaves no place to compare with, and
  // the measure on the way does.
  it.each([
    ['a page', 2000],
    ['a page that has grown', 2100],
  ])(
    'is made again at the top of %s, with a column moved on the scroll and measured on the way',
    async (_, length) => {
      styled(`
        @keyframes goes { to { transform: translateY(20px); } }
        ${HOLDER} {
          animation: goes linear both;
          animation-timeline: scroll(root);
        }
      `)
      const page = open({ around: AROUND, page: {} })
      await frames()
      await frames()
      const first = handed(page.bar)
      restore.push(() => {
        window.scrollTo(0, 0)
      })
      page.view.getByTestId('content').style.blockSize = `${length}px`
      await frames()
      window.scrollTo(0, 900)
      await frames()
      page.scroller.classList.add('on')
      await wait(800)
      expect(handed(page.bar)).not.toEqual(first)
      window.scrollTo(0, 0)
      await wait(800)
      expect(handed(page.bar)).toEqual(first)
    },
  )

  it('is not made for an end on the scroll that finds the bar in its place', async () => {
    const page = open()
    await frames()
    await frames()
    const count = measured(page.bar)
    const looks = vi.spyOn(page.bar, 'getBoundingClientRect')
    for (let offset = 10; offset <= page.range + 30; offset += 10) {
      page.scroller.scrollTop = offset
      // oxlint-disable-next-line no-await-in-loop -- one scroll after another
      await frames()
    }
    expect(looks).toHaveBeenCalled()
    expect(count()).toBe(0)
  })

  // An app's own that the clock runs is answered though it moves nothing.
  it.each([
    ['an animation of the bar', 'header { animation: fades 100ms; }'],
    ['a transition of the bar', 'header { opacity: 0.9; }'],
    [
      'an animation of its divider',
      'header::after { animation: fades 100ms !important; }',
    ],
    ['a transition of its divider', 'header::after { inset-inline: 1px; }'],
    ['an animation around it', `${HOLDER} { animation: fades 100ms; }`],
    ['a transition around it', `${HOLDER} { opacity: 0.9; }`],
    [
      'an animation that runs on the scroll as well',
      `header {
        animation: fades 100ms, fades linear both;
        animation-timeline: auto, scroll();
      }`,
    ],
  ])('is made again after %s, on a page that has grown', async (_, rule) => {
    styled(`
      @keyframes fades { from { opacity: 0.9; } }
      header, ${HOLDER} { transition: opacity 100ms; }
      header::after { transition: inset 100ms; }
    `)
    const page = open()
    await frames()
    await frames()
    page.view.getByTestId('content').style.blockSize = '2100px'
    await page.at(10)
    const count = measured(page.bar)
    ruled(rule)
    await wait(300)
    expect(count()).toBe(1)
  })

  it('is made again once an animation is taken away, on a page that has grown', async () => {
    styled('@keyframes fades { from { opacity: 0.9; } }')
    const page = open()
    await frames()
    await frames()
    const back = ruled('header { animation: fades 10s; }')
    page.view.getByTestId('content').style.blockSize = '2100px'
    await page.at(10)
    const count = measured(page.bar)
    back()
    await wait(300)
    expect(count()).toBe(1)
  })

  it('is made in what only fades meanwhile', async () => {
    styled(MIDDLE)
    styled(`
      @keyframes fades { to { opacity: 0.5; } }
      ${HOLDER} { animation: fades 700ms infinite alternate; }
    `)
    const page = open({
      around: AROUND,
      before: { inlineSize: 0 },
      page: {},
    })
    await frames()
    const count = measured(page.bar)
    ruled(`${HOLDER} { margin-inline-end: 15px; }`)
    await frames()
    await frames()
    expect(count()).toBe(1)
  })

  it('is made again once a stylesheet has come', async () => {
    const page = open({ headline: ONE_LONG_LINE, trailing: undefined })
    await frames()
    await comesLate(':root { --kui-typography-t-section-tracking: 3px; }')
    await frames()
    const { large, small } = await page.at(page.dock + 1)
    expect(getComputedStyle(page.copy.firstElementChild!).letterSpacing).toBe(
      '3px',
    )
    expect(Math.abs(large.end.x - small.end.x)).toBeLessThan(0.75)
  })

  // Its face is its own, and says how soon it is clear of the headline.
  it('is made again for a subtitle in another face', async () => {
    const page = open({ subtitle: 'Supporting line' })
    await frames()
    const before = page.bar.style.getPropertyValue('--app-bar-small-from')
    act(() => {
      styled('[inert] > :nth-child(2) { font-size: 19px !important; }')
    })
    await frames()
    expect(page.bar.style.getPropertyValue('--app-bar-small-from')).not.toBe(
      before,
    )
  })

  it('is made again for an icon that has grown', async () => {
    const page = open({ headline: withIcon(28) })
    await frames()
    page.view.rerender(<Page headline={marked(withIcon(80))} />)
    await frames()
    const { large, small } = await page.at(page.dock + 1)
    expect(large.end.x - large.start.x).toBeGreaterThan(80)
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
    expect(titleIn(page.copy)).toBe(1)
  })
})
