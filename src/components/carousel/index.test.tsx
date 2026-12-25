import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, waitFor, within } from '@testing-library/react'
import { Activity, createRef, Suspense, use } from 'react'
import { createPortal } from 'react-dom'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import type { CarouselProps } from '.'

import Carousel from '.'
import {
  declarationsHeld,
  reducedMotionOf,
  rulesReaching,
  valueIn,
} from '../../styles/stylesheet.testing'

// A carousel 512 wide: a content box of 480 inside its 16dp padding, which
// at the default 240 holds one large item, a medium one of 168 and a small
// one of 56, one rest every 248.
const probeStyles = stylex.create({
  frame: { inlineSize: '512px' },
  sized: (inlineSize: string) => ({ inlineSize }),
})

type Geometry = {
  count: number
  inlineSize: number
  itemSize: number
  layout: CarouselProps['layout']
}

const FIRST: Geometry = {
  count: 6,
  inlineSize: 512,
  itemSize: 240,
  layout: 'multi-browse',
}

// What a boundary waits on until it is handed nothing to wait for.
const PENDING = new Promise<undefined>(() => undefined)

const LABELS = [
  'First item',
  'Second item',
  'Third item',
  'Fourth item',
  'Fifth item',
  'Sixth item',
]

const STEP = 248

// Where an item is drawn: its box with its mask taken off both sides.
function drawn(item: Element) {
  const box = item.getBoundingClientRect()
  const inset = Number(
    /inset\(0px ([\d.]+)px/u.exec(getComputedStyle(item).clipPath)?.[1] ?? 0,
  )
  return { left: box.left + inset, right: box.right - inset }
}

// Focus moving into an element, and the frames that carry what the browser
// and the carousel each scroll to on it, so a read sees where the carousel
// comes to rest rather than a scroll on its way there.
async function focusInto(element: HTMLElement) {
  act(() => {
    element.focus()
  })
  await frames()
}

// Two frames, inside `act` so React draws what they bring.
async function frames() {
  await act(async () => {
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve)
      })
    })
  })
}

// How much an element is told is masked off each side of it.
function insetOn(element: Element) {
  return getComputedStyle(element).getPropertyValue('--carousel-item-inset')
}

// Keeps an event from everything else that listens for it.
function mute(event: Event) {
  event.stopImmediatePropagation()
}

// Where each item is drawn along the text from the scroller's start edge, in
// tenths of a pixel, whichever way the text runs.
function places(scroller: HTMLElement) {
  const bounds = scroller.getBoundingClientRect()
  const isRtl = getComputedStyle(scroller).direction === 'rtl'
  const items = scroller.querySelectorAll('[role="group"]')
  return Array.from(items, (item) => {
    const { left, right } = drawn(item)
    return {
      start: (isRtl ? bounds.right - right : left - bounds.left).toFixed(1),
      width: (right - left).toFixed(1),
    }
  })
}

// How far each item's box is from the start of the scroller, as drawn.
function placesOf(scroller: HTMLElement) {
  const { left } = scroller.getBoundingClientRect()
  return Array.from(
    scroller.querySelectorAll('[role="group"]'),
    (item) => item.getBoundingClientRect().left - left,
  )
}

// A carousel whose items report what they are handed, as children written as
// a function: how much of each shows, and the width it is laid out at.
function reporting(props: Partial<CarouselProps> = {}) {
  const view = render(
    <div {...stylex.props(probeStyles.frame)}>
      <Carousel label="Label" {...props}>
        {LABELS.map((label) => (
          <Carousel.Item key={label}>
            {({ visibleWidth, width }) => (
              <span data-visible={visibleWidth} data-width={width}>
                {label}
              </span>
            )}
          </Carousel.Item>
        ))}
      </Carousel>
    </div>,
  )
  const scroller = view.getByRole('region', { name: 'Label' }).firstElementChild
  if (!(scroller instanceof HTMLElement)) {
    throw new TypeError('expected the carousel to open with its scroller')
  }
  scroller.style.scrollBehavior = 'auto'
  // What the first `count` items were handed, rounded to whole pixels.
  const reported = (count: number) =>
    LABELS.slice(0, count).map((label) => {
      const { dataset } = view.getByText(label)
      return [
        Math.round(Number(dataset.visible)),
        Math.round(Number(dataset.width)),
      ]
    })
  return { reported, scroller }
}

// A carousel whose geometry a test changes while it is mounted.
function Resizable({ count, inlineSize, itemSize, layout }: Geometry) {
  return (
    <div {...stylex.props(probeStyles.sized(`${inlineSize}px`))}>
      <Carousel itemSize={itemSize} label="Label" layout={layout}>
        {Array.from({ length: count }, (_, index) => (
          <Carousel.Item key={index}>{index + 1}</Carousel.Item>
        ))}
      </Carousel>
    </div>
  )
}

// A scroll lands at once, but what the carousel draws from it waits for the
// scroll event the browser sends on the next frame.
async function scrollCarousel(scroller: HTMLElement, left: number) {
  act(() => {
    scroller.scrollTo({ left })
  })
  await frames()
  expect(Math.abs(scroller.scrollLeft)).toBe(Math.abs(left))
}

function setup(props: Partial<CarouselProps> = {}, dir: 'ltr' | 'rtl' = 'ltr') {
  const view = render(
    <div dir={dir} {...stylex.props(probeStyles.frame)}>
      <Carousel label="Label" {...props}>
        {LABELS.map((label) => (
          <Carousel.Item key={label}>
            <button type="button">{label}</button>
          </Carousel.Item>
        ))}
      </Carousel>
    </div>,
  )
  const region = view.getByRole('region', { name: 'Label' })
  const scroller = region.firstElementChild
  if (!(scroller instanceof HTMLElement)) {
    throw new TypeError('expected the carousel to open with its scroller')
  }
  // Smooth scrolling is the browser's animation, which a test would wait
  // out in real time; turned off, a scroll lands at once. The rule itself is
  // pinned under "motion" below.
  scroller.style.scrollBehavior = 'auto'
  return { ...view, region, scroller }
}

// The carousel in an iframe's document, whose elements are not instances of
// this window's classes and whose focus is not this document's.
function setupElsewhere() {
  const frame = document.createElement('iframe')
  document.body.append(frame)
  onTestFinished(() => {
    frame.remove()
  })
  const other = frame.contentDocument
  if (other === null) {
    throw new TypeError('expected the frame to hold a document')
  }
  for (const sheet of document.styleSheets) {
    const style = other.createElement('style')
    style.textContent = Array.from(sheet.cssRules, (rule) => rule.cssText).join(
      '\n',
    )
    other.head.append(style)
  }
  render(
    createPortal(
      <div {...stylex.props(probeStyles.frame)}>
        <Carousel label="Label">
          {LABELS.map((label) => (
            <Carousel.Item key={label}>
              <button type="button">{label}</button>
            </Carousel.Item>
          ))}
        </Carousel>
      </div>,
      other.body,
    ),
  )
  const scroller = other.querySelector<HTMLElement>('section > div')
  if (scroller === null) {
    throw new TypeError('expected the carousel in the frame')
  }
  scroller.style.scrollBehavior = 'auto'
  const queries = within(other.body)
  return {
    button: (name: string) => queries.getByRole('button', { name }),
    container: other.body,
    scroller,
  }
}

// The width of every item that shows, in item order.
function shown(scroller: HTMLElement) {
  const bounds = scroller.getBoundingClientRect()
  const items = scroller.querySelectorAll('[role="group"]')
  return Array.from(items).flatMap((item) => {
    const { left, right } = drawn(item)
    return right > bounds.left && left < bounds.right
      ? [Math.round(right - left)]
      : []
  })
}

// Suspends its boundary for as long as what it is handed is pending.
function Waiting({ on }: { on: null | Promise<undefined> }) {
  if (on !== null) {
    use(on)
  }
  return null
}

describe('carousel', () => {
  describe('structure', () => {
    it('is a region named by its label and described as a carousel', () => {
      const { region } = setup()

      expect(region.tagName).toBe('SECTION')
      expect(region.getAttribute('aria-roledescription')).toBe('carousel')
    })

    it('names each item by which of how many it is, as a slide', () => {
      const { getAllByRole } = setup()
      const slides = getAllByRole('group')

      expect(slides.map((slide) => slide.getAttribute('aria-label'))).toEqual([
        '1 of 6',
        '2 of 6',
        '3 of 6',
        '4 of 6',
        '5 of 6',
        '6 of 6',
      ])
      for (const slide of slides) {
        expect(slide.getAttribute('aria-roledescription')).toBe('slide')
      }
    })

    // A keyboard reaches the items' own controls, but a carousel of images
    // holds none, and then the scroller is the only way in.
    it('is a tab stop while there is anywhere to scroll, and only then', () => {
      const { scroller } = setup()

      expect(scroller.getAttribute('tabindex')).toBe('0')

      const single = render(
        <div {...stylex.props(probeStyles.frame)}>
          <Carousel label="Single">
            <Carousel.Item>First item</Carousel.Item>
          </Carousel>
        </div>,
      )
      const alone = single.getByRole('region', {
        name: 'Single',
      }).firstElementChild

      expect(alone?.hasAttribute('tabindex')).toBe(false)
    })

    // The ring is the scroller's only boundary of its own, and a forced
    // palette drops a box shadow outright where it keeps an outline.
    it('rings the scroller with an outline, which forced colours keep', () => {
      const { scroller } = setup()
      const focusVisible = rulesReaching(scroller, {
        holding: 'forced-colors: active',
      }).filter((rule) => rule.pseudo === 'focus-visible')

      expect(valueIn(focusVisible, 'outline-style')).toBe('solid')
      expect(
        declarationsHeld(scroller, 'forced-colors: active').has(
          'outline-style:focus-visible',
        ),
      ).toBe(false)
    })

    it('keeps a name an item is given', () => {
      const view = render(
        <Carousel label="Label">
          <Carousel.Item aria-label="First item">First item</Carousel.Item>
        </Carousel>,
      )

      expect(view.getByRole('group', { name: 'First item' })).toBeTruthy()
    })

    it('names its buttons in the reader’s locale, or as it is told', () => {
      const view = setup()

      expect(view.getByRole('button', { name: 'Previous slide' })).toBeTruthy()
      expect(view.getByRole('button', { name: 'Next slide' })).toBeTruthy()

      view.unmount()
      const named = setup({ nextLabel: 'Forward', previousLabel: 'Back' })

      expect(named.getByRole('button', { name: 'Back' })).toBeTruthy()
      expect(named.getByRole('button', { name: 'Forward' })).toBeTruthy()
    })
  })

  describe('multi-browse', () => {
    it('draws as many large items as fit, then a medium and a small one', () => {
      const { scroller } = setup()

      expect(shown(scroller)).toEqual([240, 168, 56])
    })

    it('takes more large items where the preferred width is narrower', () => {
      const { scroller } = setup({ itemSize: 160 })
      const widths = shown(scroller)

      expect(widths.filter((width) => width === 160)).toHaveLength(2)
      expect(widths.reduce((sum, width) => sum + width + 8, -8)).toBe(480)
    })

    it('masks an item down to its width at both sides, with the corner', () => {
      const { getAllByRole } = setup()
      const medium = getAllByRole('group')[1]

      // Laid out at 240 and drawn at 168: 36 off each side.
      expect(getComputedStyle(medium).clipPath).toBe(
        'inset(0px 36px round 28px)',
      )
    })

    it('moves one rest along with next, and back with previous', async () => {
      const { getByRole, scroller } = setup()

      fireEvent.click(getByRole('button', { name: 'Next slide' }))
      await waitFor(() => {
        expect(scroller.scrollLeft).toBe(STEP)
      })
      await waitFor(() => {
        expect(shown(scroller)).toEqual([240, 168, 56])
      })
      expect(
        drawn(getByRole('group', { name: '1 of 6' })).right,
      ).toBeLessThanOrEqual(scroller.getBoundingClientRect().left)

      await waitFor(() => {
        expect(
          getByRole('button', { name: 'Previous slide' }).hasAttribute(
            'disabled',
          ),
        ).toBe(false)
      })
      fireEvent.click(getByRole('button', { name: 'Previous slide' }))
      await waitFor(() => {
        expect(scroller.scrollLeft).toBe(0)
      })
    })

    it('disables previous at the first rest and next at the last', async () => {
      const { getByRole, scroller } = setup()
      const previous = getByRole('button', { name: 'Previous slide' })
      const next = getByRole('button', { name: 'Next slide' })

      expect(previous.hasAttribute('disabled')).toBe(true)
      expect(next.hasAttribute('disabled')).toBe(false)

      await scrollCarousel(scroller, 5 * STEP)
      await waitFor(() => {
        expect(next.hasAttribute('disabled')).toBe(true)
      })
      expect(previous.hasAttribute('disabled')).toBe(false)
    })

    // The last rest is a fraction of a pixel at these widths, and Chromium
    // stops more than half a pixel short of it.
    it.each([
      { dir: 'rtl', inlineSize: 608, zoom: 1 },
      { dir: 'ltr', inlineSize: 633, zoom: 0.9 },
      { dir: 'rtl', inlineSize: 633, zoom: 0.33 },
    ] as const)(
      'disables next where the scroll ends short of the last rest, $dir at $zoom',
      async ({ dir, inlineSize, zoom }) => {
        const { container, getByRole } = render(
          <div
            dir={dir}
            {...stylex.props(probeStyles.sized(`${inlineSize}px`))}
          >
            <Carousel label="Label">
              {LABELS.map((label) => (
                <Carousel.Item key={label}>{label}</Carousel.Item>
              ))}
            </Carousel>
          </div>,
        )
        container.style.zoom = `${zoom}`
        await frames()
        const scroller = getByRole('region').firstElementChild
        const next = getByRole('button', { name: 'Next slide' })
        expect(next.hasAttribute('disabled')).toBe(false)

        act(() => {
          scroller?.scrollTo({
            behavior: 'instant',
            left: dir === 'rtl' ? -9999 : 9999,
          })
        })

        await waitFor(() => {
          expect(next.hasAttribute('disabled')).toBe(true)
        })
      },
    )

    it('leaves next enabled further from the last rest than rounding goes', async () => {
      const { getByRole, scroller } = setup()
      const next = getByRole('button', { name: 'Next slide' })
      scroller.style.scrollSnapType = 'none'

      await scrollCarousel(scroller, 5 * STEP - 5)
      expect(next.hasAttribute('disabled')).toBe(false)

      await scrollCarousel(scroller, 5 * STEP - 4)
      expect(next.hasAttribute('disabled')).toBe(true)
    })

    // A disabled button cannot hold focus, so the browser drops it on the
    // body as next disables at the end, and the reader's next Tab starts
    // from the top of the page. The other button is where focus goes.
    it('hands focus to previous when next disables at the last rest', async () => {
      const { getByRole, scroller } = setup()
      const previous = getByRole('button', { name: 'Previous slide' })
      const next = getByRole('button', { name: 'Next slide' })

      await scrollCarousel(scroller, 4 * STEP)
      act(() => {
        next.focus()
      })
      fireEvent.click(next)
      await waitFor(() => {
        expect(next.hasAttribute('disabled')).toBe(true)
      })

      expect(document.activeElement).toBe(previous)
    })

    it('hands focus to next when previous disables at the first rest', async () => {
      const { getByRole, scroller } = setup()
      const previous = getByRole('button', { name: 'Previous slide' })
      const next = getByRole('button', { name: 'Next slide' })

      await scrollCarousel(scroller, STEP)
      act(() => {
        previous.focus()
      })
      fireEvent.click(previous)
      await waitFor(() => {
        expect(previous.hasAttribute('disabled')).toBe(true)
      })

      expect(document.activeElement).toBe(next)
    })

    it('leaves focus that is not on a button where it is', async () => {
      const { getByRole, scroller } = setup()
      const next = getByRole('button', { name: 'Next slide' })

      act(() => {
        scroller.focus()
      })
      await scrollCarousel(scroller, 5 * STEP)
      await waitFor(() => {
        expect(next.hasAttribute('disabled')).toBe(true)
      })

      expect(document.activeElement).toBe(scroller)
    })

    // Six items with one large: rests 0 to 3 move along an item at a time,
    // and rests 4 and 5 turn the small and then the medium slot round.
    it('turns round at the last rests, so the last items are drawn large', async () => {
      const { scroller } = setup()

      await scrollCarousel(scroller, 4 * STEP)
      await waitFor(() => {
        expect(shown(scroller)).toEqual([56, 240, 168])
      })

      await scrollCarousel(scroller, 5 * STEP)
      await waitFor(() => {
        expect(shown(scroller)).toEqual([56, 168, 240])
      })
    })

    it('draws an item between two rests at a size between theirs', async () => {
      const { scroller } = setup()
      // Snapping would carry a scroll on to a rest at once, which is where
      // the carousel comes to rest but not what it draws on the way.
      scroller.style.scrollSnapType = 'none'

      await scrollCarousel(scroller, STEP / 2)
      await waitFor(() => {
        const [first, second] = shown(scroller)
        expect(first).toBeLessThan(240)
        expect(second).toBeGreaterThan(168)
      })
    })

    it('scrolls to the rest that draws an item large when focus moves into it', async () => {
      const { getByRole, scroller } = setup()

      await focusInto(getByRole('button', { name: 'Fifth item' }))

      // The fifth item is past the end at the first rest, and the nearest
      // rest drawing it large is the one it starts.
      expect(scroller.scrollLeft).toBe(4 * STEP)
    })

    // At 160 two items are large, a rest every 168: the fifth item is drawn
    // large soonest at the rest where it is the second of the two.
    it('scrolls only as far as an item after the large ones needs', async () => {
      const { getByRole, scroller } = setup({ itemSize: 160 })

      await focusInto(getByRole('button', { name: 'Fifth item' }))

      expect(scroller.scrollLeft).toBe(3 * 168)
    })

    it('scrolls back to an item before the large ones', async () => {
      const { getByRole, scroller } = setup()
      await scrollCarousel(scroller, 3 * STEP)

      await focusInto(getByRole('button', { name: 'Second item' }))

      expect(scroller.scrollLeft).toBe(STEP)
    })

    // WebKit scrolls focus into view after the focus event rather than
    // before it, which here is a scroll the test makes.
    it('scrolls to the rest though the browser scrolls after the focus', async () => {
      const { getByRole, scroller } = setup()
      await scrollCarousel(scroller, 3 * STEP)

      act(() => {
        getByRole('button', { name: 'Second item' }).focus()
        scroller.scrollTo({ left: 0 })
      })
      await frames()

      expect(scroller.scrollLeft).toBe(STEP)
    })

    it.each([
      { name: 'Previous slide', rest: 2 },
      { name: 'Next slide', rest: 4 },
    ])(
      'goes where $name says when it is pressed right after a focus',
      async ({ name, rest }) => {
        const { getByRole, scroller } = setup()
        await scrollCarousel(scroller, 3 * STEP)

        act(() => {
          getByRole('button', { name: 'Second item' }).focus()
        })
        fireEvent.click(getByRole('button', { name }))
        await frames()

        expect(scroller.scrollLeft).toBe(rest * STEP)
      },
    )

    it('scrolls no more once it is gone', async () => {
      const { getByRole, scroller, unmount } = setup()
      act(() => {
        getByRole('button', { name: 'Fifth item' }).focus()
      })
      const scrollTo = vi.spyOn(scroller, 'scrollTo')

      unmount()
      await frames()

      expect(scrollTo).not.toHaveBeenCalled()
    })

    it('scrolls to the item focus moves into in another document', async () => {
      const { button, scroller } = setupElsewhere()

      await focusInto(button('Fifth item'))

      expect(scroller.scrollLeft).toBe(4 * STEP)
    })

    it('hands focus on from a disabled button in another document', async () => {
      const { button, container, scroller } = setupElsewhere()
      const next = button('Next slide')
      await scrollCarousel(scroller, 4 * STEP)

      act(() => {
        next.focus()
      })
      fireEvent.click(next)
      await waitFor(() => {
        expect(next.hasAttribute('disabled')).toBe(true)
      })

      expect(container.ownerDocument.activeElement).toBe(
        button('Previous slide'),
      )
    })

    it('stays where it is when focus moves into a large item', async () => {
      const { getByRole, scroller } = setup()
      await scrollCarousel(scroller, 2 * STEP)

      await focusInto(getByRole('button', { name: 'Third item' }))

      expect(scroller.scrollLeft).toBe(2 * STEP)
    })
  })

  describe('hero', () => {
    it('draws one large item and one small, filling the width', () => {
      const { scroller } = setup({ layout: 'hero' })

      expect(shown(scroller)).toEqual([416, 56])
    })

    it('rests at every item, the last one drawn large', async () => {
      const { scroller } = setup({ layout: 'hero' })

      await scrollCarousel(scroller, 5 * 424)
      await waitFor(() => {
        expect(shown(scroller)).toEqual([56, 416])
      })
    })
  })

  describe('uncontained', () => {
    it('draws every item at the preferred width, unmasked', () => {
      const { getAllByRole, scroller } = setup({ layout: 'uncontained' })

      expect(shown(scroller)).toEqual([240, 240])
      for (const item of getAllByRole('group')) {
        expect(getComputedStyle(item).clipPath).toBe('none')
        expect(item.getBoundingClientRect().width).toBe(240)
      }
    })

    it('rests at each item’s start, inside the padding', () => {
      const { getAllByRole, scroller } = setup({ layout: 'uncontained' })

      expect(getComputedStyle(scroller).scrollPaddingInlineStart).toBe('16px')
      for (const item of getAllByRole('group')) {
        expect(getComputedStyle(item).scrollSnapAlign).toBe('start')
      }
    })

    it('moves an item’s width along with next', async () => {
      const { getByRole, scroller } = setup({ layout: 'uncontained' })

      fireEvent.click(getByRole('button', { name: 'Next slide' }))

      await waitFor(() => {
        expect(scroller.scrollLeft).toBe(STEP)
      })
    })
  })

  // The page shows an item's text once the item has room for it, which only
  // what the item holds can judge, so it is told how much of the item shows.
  describe('masks', () => {
    it('tells what an item holds how much of it shows', () => {
      const { reported } = reporting()

      expect(reported(3)).toEqual([
        [240, 240],
        [168, 240],
        [56, 240],
      ])
    })

    it('tells it again as the carousel moves', async () => {
      const { reported, scroller } = reporting()

      await scrollCarousel(scroller, STEP)

      expect(reported(4)).toEqual([
        [56, 240],
        [240, 240],
        [168, 240],
        [56, 240],
      ])
    })

    it('shows the whole of every uncontained item, which masks nothing', () => {
      const { reported } = reporting({ layout: 'uncontained' })

      expect(reported(3)).toEqual([
        [240, 240],
        [240, 240],
        [240, 240],
      ])
    })

    it('leaves children that are not a function as they are', () => {
      const { getAllByRole } = setup()

      expect(getAllByRole('group')[0]?.textContent).toBe('First item')
    })
  })

  describe('direction', () => {
    it('starts at the right and moves left, right to left', async () => {
      const { getByRole, scroller } = setup({}, 'rtl')
      const bounds = scroller.getBoundingClientRect()
      const first = getByRole('group', { name: '1 of 6' })

      expect(Math.round(first.getBoundingClientRect().right)).toBe(
        Math.round(bounds.right) - 16,
      )

      fireEvent.click(getByRole('button', { name: 'Next slide' }))

      await waitFor(() => {
        expect(scroller.scrollLeft).toBe(-STEP)
      })
      await waitFor(() => {
        expect(drawn(first).left).toBeGreaterThanOrEqual(bounds.right)
      })
    })

    // A sticky box is held inside its containing block, and WebKit ends a
    // right-to-left scroller's own at the scroller's width, so the track
    // needs one of its own as long as the scroll to stay on screen.
    it.each(['ltr', 'rtl'] as const)(
      'holds the track in a box as long as the scroll, %s',
      async (dir) => {
        const { getAllByRole, scroller } = setup({}, dir)
        const track = getAllByRole('group')[0].parentElement
        const runway = track?.parentElement

        expect(runway).not.toBe(scroller)
        expect(runway?.getBoundingClientRect().width).toBe(scroller.scrollWidth)
        expect(scroller.scrollWidth - scroller.clientWidth).toBe(5 * STEP)

        await scrollCarousel(scroller, (dir === 'rtl' ? -5 : 5) * STEP)

        expect(track?.getBoundingClientRect().left).toBe(
          scroller.getBoundingClientRect().left,
        )
        expect(track?.getBoundingClientRect().width).toBe(scroller.clientWidth)
      },
    )

    it('points previous at the start and next at the end, either way', () => {
      const ltr = setup()
      const glyphOf = (name: string) =>
        ltr.getByRole('button', { name }).querySelector('svg')

      const previous = glyphOf('Previous slide')
      const next = glyphOf('Next slide')
      expect(previous && getComputedStyle(previous).transform).not.toBe('none')
      expect(next && getComputedStyle(next).transform).toBe('none')
      ltr.unmount()

      const rtl = setup({}, 'rtl')
      const flipped = rtl
        .getByRole('button', { name: 'Previous slide' })
        .querySelector('svg')
      const forward = rtl
        .getByRole('button', { name: 'Next slide' })
        .querySelector('svg')
      expect(flipped && getComputedStyle(flipped).transform).toBe('none')
      expect(forward && getComputedStyle(forward).transform).not.toBe('none')
    })
  })

  // Where the browser has scroll timelines the items are drawn by the
  // scroll itself, and where it has none by what React writes from each
  // scroll event. The two have to agree, at a rest and between two.
  describe('drawing from the scroll', () => {
    const OFFSETS = [0, STEP / 2, STEP, 3.25 * STEP, 5 * STEP]

    async function placesAlong(dir: 'ltr' | 'rtl') {
      const view = setup({}, dir)
      view.scroller.style.scrollSnapType = 'none'
      const along = []
      for (const offset of OFFSETS) {
        // One scroll at a time: each read is of where the last one landed.
        // oxlint-disable-next-line no-await-in-loop -- see above
        await scrollCarousel(view.scroller, dir === 'rtl' ? -offset : offset)
        along.push(places(view.scroller))
      }
      const [item] = view.getAllByRole('group')
      const animations = item.getAnimations()
      view.unmount()
      return { along, animations }
    }

    it.each(['ltr', 'rtl'] as const)(
      'draws the items in the same places with and without scroll timelines, %s',
      async (dir) => {
        const driven = await placesAlong(dir)
        vi.stubGlobal('ScrollTimeline', undefined)
        try {
          const written = await placesAlong(dir)

          expect(driven.animations).toHaveLength(1)
          expect(written.animations).toHaveLength(0)
          expect(driven.along).toEqual(written.along)
        } finally {
          vi.unstubAllGlobals()
        }
      },
    )

    // Each step changes what the rests are worked out from, with the carousel
    // scrolled, so an item still following the last ones is drawn elsewhere.
    async function placesThrough(steps: Geometry[]) {
      const view = render(<Resizable {...FIRST} />)
      const scroller = view.getByRole('region').firstElementChild
      if (!(scroller instanceof HTMLElement)) {
        throw new TypeError('expected the carousel to open with its scroller')
      }
      scroller.style.scrollBehavior = 'auto'
      scroller.style.scrollSnapType = 'none'
      await scrollCarousel(scroller, 2.25 * STEP)
      const through = []
      for (const step of steps) {
        view.rerender(<Resizable {...step} />)
        // oxlint-disable-next-line no-await-in-loop -- each step in turn
        await frames()
        through.push(places(scroller))
      }
      view.unmount()
      return through
    }

    it('follows the rests as the width, the items and the layout change', async () => {
      const steps: Geometry[] = [
        FIRST,
        { ...FIRST, inlineSize: 700 },
        { ...FIRST, inlineSize: 400 },
        { ...FIRST, count: 9 },
        { ...FIRST, count: 4 },
        { ...FIRST, layout: 'hero' },
        { ...FIRST, itemSize: 160 },
      ]
      const driven = await placesThrough(steps)
      vi.stubGlobal('ScrollTimeline', undefined)
      try {
        expect(driven).toEqual(await placesThrough(steps))
      } finally {
        vi.unstubAllGlobals()
      }
    })

    // React puts an item's effects back before the ref of the scroller round
    // it, and nothing about the carousel has changed to run them again.
    it.each(['Suspense', 'Activity'] as const)(
      'has its animation again once %s has hidden and shown it',
      async (by) => {
        const at = (isHidden: boolean) =>
          by === 'Activity' ? (
            <Activity mode={isHidden ? 'hidden' : 'visible'}>
              <Resizable {...FIRST} />
            </Activity>
          ) : (
            <Suspense fallback="Label">
              <Waiting on={isHidden ? PENDING : null} />
              <Resizable {...FIRST} />
            </Suspense>
          )
        const view = render(at(false))
        const animations = () =>
          view
            .getAllByRole('group', { hidden: true })
            .map((item) => item.getAnimations().length)

        expect(animations()).toEqual([1, 1, 1, 1, 1, 1])

        await act(async () => {
          view.rerender(at(true))
          await Promise.resolve()
        })

        expect(animations()).toEqual([0, 0, 0, 0, 0, 0])

        await act(async () => {
          view.rerender(at(false))
          await Promise.resolve()
        })
        await frames()

        expect(animations()).toEqual([1, 1, 1, 1, 1, 1])
      },
    )

    // An inherited variable restyles all an item holds at every frame.
    it('keeps the lengths it animates to the item', () => {
      const { getByRole } = setup()
      expect(insetOn(getByRole('group', { name: '2 of 6' }))).toBe('36')
      expect(insetOn(getByRole('button', { name: 'Second item' }))).toBe('0')
    })

    // A number interpolates only where it is registered, and a document
    // registers its own: a quarter of the way, the second item's 36 is 27.
    it('moves the items between rests in another document', async () => {
      const { container, scroller } = setupElsewhere()
      scroller.style.scrollSnapType = 'none'

      await scrollCarousel(scroller, STEP / 4)

      const [, second] = Array.from(
        container.querySelectorAll('[role="group"]'),
        insetOn,
      )
      expect(second).toBe('27')
    })

    // Firefox applies a zoom more than once to a registered length, so there
    // the items were drawn over each other.
    it.each([0.9, 1.25])(
      'places the items under a zoom of %d as it does without',
      async (zoom) => {
        const { container, scroller } = setup()
        const before = placesOf(scroller)
        container.style.zoom = `${zoom}`
        await frames()

        const after = placesOf(scroller)
        expect(after).toHaveLength(before.length)
        for (const [index, place] of after.entries()) {
          expect(Math.abs(place / zoom - (before[index] ?? NaN))).toBeLessThan(
            1.5,
          )
        }
      },
    )

    // The track lays the items out, so its direction places them.
    it('places an item with a direction of its own where the track does', () => {
      const { getAllByRole, scroller } = setup()
      const before = places(scroller)

      for (const item of getAllByRole('group')) {
        item.dir = 'rtl'
      }

      expect(places(scroller)).toEqual(before)
    })

    // React hears of a scroll late, and later still while the main thread is
    // busy. Kept from hearing of it at all, it leaves the drawing to the
    // scroll.
    it('moves the items without waiting for React to hear of the scroll', async () => {
      const { scroller } = setup()
      // The resize observer reports once by itself, and reads the scroll
      // with the width.
      await frames()
      window.addEventListener('scroll', mute, { capture: true })
      try {
        await scrollCarousel(scroller, 5 * STEP)

        expect(shown(scroller)).toEqual([56, 168, 240])
      } finally {
        window.removeEventListener('scroll', mute, { capture: true })
      }
    })

    // Named outright, `translate` runs on the compositor and `clip-path` on
    // the main thread, and a busy page leaves gaps between the items.
    it('animates variables, so the place and the mask cannot come apart', () => {
      const { getAllByRole, scroller } = setup()
      const [animation, ...others] = getAllByRole('group')[1].getAnimations()
      const { effect, timeline } = animation
      const [first = {}] =
        effect instanceof KeyframeEffect ? effect.getKeyframes() : []

      expect(others).toHaveLength(0)
      expect(
        timeline instanceof ScrollTimeline ? timeline.source : undefined,
      ).toBe(scroller)
      expect(
        Object.keys(first).filter((name) => name.startsWith('--')),
      ).toHaveLength(2)
      expect(Object.keys(first)).not.toContain('translate')
      expect(Object.keys(first)).not.toContain('clipPath')
    })

    it('keeps its animation through a scroll, and drops it with the item', async () => {
      const { getAllByRole, scroller, unmount } = setup()
      const [item] = getAllByRole('group')
      const before = item.getAnimations()

      await scrollCarousel(scroller, 2 * STEP)

      expect(before).toHaveLength(1)
      // By identity: two animations compare equal whatever they animate.
      expect(item.getAnimations().map((now, at) => now === before[at])).toEqual(
        [true],
      )

      unmount()

      expect(before.map(({ playState }) => playState)).toEqual(['idle'])
    })

    // A server has neither a scroller nor a timeline, so its markup is what
    // React writes, and the animation is made once the browser has it.
    it('takes over markup a server rendered without a mismatch', async () => {
      const tree = (
        <div {...stylex.props(probeStyles.frame)}>
          <Carousel label="Label">
            {LABELS.map((label) => (
              <Carousel.Item key={label}>{label}</Carousel.Item>
            ))}
          </Carousel>
        </div>
      )
      const container = document.createElement('div')
      container.innerHTML = renderToString(tree)
      document.body.append(container)
      const onRecoverableError = vi.fn<() => void>()

      const view = render(tree, {
        container,
        hydrate: true,
        onRecoverableError,
      })
      await frames()

      expect(onRecoverableError).not.toHaveBeenCalled()
      expect(view.getAllByRole('group')[0].getAnimations()).toHaveLength(1)
      view.unmount()
      container.remove()
    })

    it('leaves uncontained items to their track', () => {
      const { getAllByRole } = setup({ layout: 'uncontained' })

      for (const item of getAllByRole('group')) {
        expect(item.getAnimations()).toHaveLength(0)
        expect(getComputedStyle(item).translate).toBe('none')
      }
    })

    it('hands the call site’s ref the item it animates', () => {
      const ref = createRef<HTMLDivElement>()
      const { getByRole } = render(
        <Carousel label="Label">
          <Carousel.Item ref={ref}>First item</Carousel.Item>
        </Carousel>,
      )

      expect(ref.current).toBe(getByRole('group'))
    })
  })

  describe('motion', () => {
    it('scrolls smoothly, and jumps under reduced motion', () => {
      const view = render(
        <Carousel label="Label">
          <Carousel.Item>First item</Carousel.Item>
        </Carousel>,
      )
      const scroller = view.getByRole('region').firstElementChild

      expect(scroller && reducedMotionOf(scroller, 'scroll-behavior')).toEqual({
        reduced: 'auto',
        resting: 'smooth',
      })
    })
  })
})
