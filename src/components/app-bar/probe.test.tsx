import type { ReactNode } from 'react'

import sans from '@fontsource-variable/roboto-flex/files/roboto-flex-latin-wght-normal.woff2'
import serif from '@fontsource-variable/roboto-serif/files/roboto-serif-latin-wght-normal.woff2'
import { act, render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import { page as screen } from 'vitest/browser'

import type { AppBarProps } from '.'

import AppBar from '.'
import IconButton from '../icon-button'

// A throwaway sweep: what the browser draws at every offset, printed.
const NAME = process.env.PROBE_NAME ?? ''
const MARK = { display: 'inline-block' } as const
const PHONE = { blockSize: '400px', inlineSize: '390px', overflowY: 'auto' } as const
const MORE = <IconButton aria-label="More" />
const TWO = [<IconButton aria-label="Search" key="a" />, <IconButton aria-label="More" key="b" />]
const FIVE = ['a', 'b', 'c', 'd'].map((key) => <IconButton aria-label={key} key={key} />)
const TALL = <div style={{ background: 'gray', blockSize: '80px', inlineSize: '40px' }} />

type Case = Partial<AppBarProps> & { dir?: 'rtl'; words: string }
const CASES: Record<string, Case> = {
  'one-line': { trailing: MORE, words: 'Headline of one line' },
  'one-line-lg': { size: 'lg', trailing: MORE, words: 'Headline one' },
  'two-lines': { trailing: TWO, words: 'A headline that needs two lines' },
  'too-long': { trailing: FIVE, words: 'Headline of one line' },
  rtl: { dir: 'rtl', trailing: TWO, words: 'Headline of one line' },
  'rtl-too-long': { dir: 'rtl', trailing: FIVE, words: 'Headline of one line' },
  'tall-slot': { trailing: TALL, words: 'Headline' },
}

function marked(words: string): ReactNode {
  return (
    <>
      <i data-mark="start" style={MARK} />
      {words}
      <i data-mark="end" style={MARK} />
    </>
  )
}

function Phone({ dir, words, ...props }: Case) {
  return (
    <div data-testid="scroller" dir={dir} style={PHONE}>
      <AppBar leading={<IconButton aria-label="Back" />} pinned size="md" {...props} headline={marked(words)} />
      <div style={{ blockSize: '2000px', padding: 16 }}>Content</div>
    </div>
  )
}

async function frames(count = 2) {
  await act(async () => {
    for (let frame = 0; frame < count; frame += 1) {
      // oxlint-disable-next-line no-await-in-loop -- sequential
      await new Promise((resolve) => {
        requestAnimationFrame(resolve)
      })
    }
  })
}

function reader(scroller: HTMLElement) {
  const bar = scroller.querySelector('header')!
  const heading = bar.querySelector<HTMLElement>('h1, h2')!
  const copy = bar.querySelector<HTMLElement>('[inert]')!
  const cover = [...bar.firstElementChild!.children].find((part) => part.childElementCount === 0)
  const isMirrored = getComputedStyle(scroller).direction === 'rtl'
  const mark = (of: Element, end: string) => of.querySelector(`[data-mark="${end}"]`)!.getBoundingClientRect()
  const read = () => {
    const corner = scroller.getBoundingClientRect()
    const room = copy.getBoundingClientRect()
    const words = document.createRange()
    words.selectNodeContents(heading)
    const rects = [...words.getClientRects()].filter(({ width }) => width > 0)
    const start = isMirrored ? Math.max(...rects.map((r) => r.right)) : Math.min(...rects.map((r) => r.left))
    const end = isMirrored ? Math.min(...rects.map((r) => r.left)) : Math.max(...rects.map((r) => r.right))
    const r = (value: number) => Math.round(value * 1000) / 1000
    return {
      at: r(scroller.scrollTop),
      baseline: r(mark(heading, 'start').bottom - corner.top),
      baselineTitle: r(mark(copy, 'start').bottom - corner.top),
      x: r(mark(heading, 'start').left - corner.left),
      xTitle: r(mark(copy, 'start').left - corner.left),
      end: r(mark(heading, 'end').left - corner.left),
      endTitle: r(mark(copy, 'end').left - corner.left),
      opacity: r(Number(getComputedStyle(heading).opacity)),
      opacityTitle: r(Number(getComputedStyle(copy).opacity)),
      inline: r(Math.abs(end - start)),
      room: r(Math.abs((isMirrored ? room.left : room.right) - start)),
      cover: cover ? getComputedStyle(cover).display : 'absent',
      foot: r(bar.getBoundingClientRect().bottom - corner.top),
      scrollWidth: scroller.scrollWidth,
      clientWidth: scroller.clientWidth,
      travels: bar.style.getPropertyValue('--app-bar-travel') !== '',
    }
  }
  return { bar, heading, read }
}

beforeAll(async () => {
  for (const [family, url] of [['Roboto Flex', sans], ['Roboto Serif', serif]]) {
    const face = new FontFace(family, `url(${url}) format('woff2')`, { weight: '100 900' })
    document.fonts.add(face)
    // oxlint-disable-next-line no-await-in-loop -- two of them
    await face.load()
  }
})

it.each(Object.entries(CASES))('sweeps %s', { timeout: 120_000 }, async (name, props) => {
  await screen.viewport(500, 460)
  const view = render(<Phone {...props} />)
  const scroller = view.getByTestId('scroller')
  await frames(4)
  const { bar, read } = reader(scroller)
  const styles = Object.fromEntries([...bar.style].map((key) => [key, bar.style.getPropertyValue(key)]))
  const rest = read()
  const range = Math.round(rest.foot - 56)
  const rows = []
  for (let offset = 0; offset <= range + 4; offset += 1) {
    scroller.scrollTop = offset
    // oxlint-disable-next-line no-await-in-loop -- sequential
    await frames()
    rows.push(read())
  }
  // And back, which must read the same.
  const back = []
  for (let offset = range + 4; offset >= 0; offset -= 1) {
    scroller.scrollTop = offset
    // oxlint-disable-next-line no-await-in-loop -- sequential
    await frames()
    back.unshift(read())
  }
  const drift = rows.map((row, index) => Math.max(
    Math.abs(row.baseline - back[index].baseline),
    Math.abs(row.x - back[index].x),
    Math.abs(row.opacity - back[index].opacity),
    Math.abs(row.opacityTitle - back[index].opacityTitle),
  ))
  const columns = Object.keys(rest)
  console.log(`PROBE ${JSON.stringify({ browser: NAME, columns, drift: Math.max(...drift), name, range, rows: rows.map((row) => Object.values(row)), styles })}`)
  view.unmount()

  const dock = rows.findIndex((row) => row.baseline - row.baselineTitle < 0.5)
  const stops = [0, dock * 0.3, dock * 0.65, dock, dock + (range - dock) * 0.4, range + 4].map(Math.round)
  await screen.viewport(2440, 460)
  const strip = render(
    <div data-testid="strip" style={{ background: 'white', display: 'flex', gap: 10, inlineSize: 2390 }}>
      {stops.map((stop, index) => <Phone key={`${index}-${stop}`} {...props} />)}
    </div>,
  )
  for (const [index, each] of strip.getAllByTestId('scroller').entries()) {
    each.scrollTop = stops[index]
  }
  await frames(6)
  await screen.screenshot({
    element: strip.getByTestId('strip'),
    path: `../../../probe-out/${NAME}-${name}.png`,
  })
  expect(rows.length).toBeGreaterThan(10)
})

// The page moved by a smooth scroll of the browser: every frame of it read.
it('is scrolled smoothly', { timeout: 60_000 }, async () => {
  await screen.viewport(500, 460)
  const view = render(<Phone trailing={MORE} words="Headline of one line" />)
  const scroller = view.getByTestId('scroller')
  await frames(4)
  const { read } = reader(scroller)
  const seen: unknown[] = []
  scroller.scrollTo({ behavior: 'smooth', top: 200 })
  for (let frame = 0; frame < 90; frame += 1) {
    // oxlint-disable-next-line no-await-in-loop -- sequential
    await frames(1)
    seen.push(Object.values(read()))
  }
  console.log(`PROBE ${JSON.stringify({ browser: NAME, columns: Object.keys(read()), name: 'smooth', rows: seen })}`)
  expect(seen.length).toBe(90)
})
