import { act, fireEvent } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import {
  composite,
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  drawnAsync,
  SCHEMES,
  settle,
} from '../styles/contrast.testing'
import AppBar from './app-bar'
import Breadcrumbs from './breadcrumbs'
import IconButton from './icon-button'
import Tabs from './tabs'

// The navigation family on Kanso — AppBar, Breadcrumbs and Tabs — read off
// what the browser draws, in every scheme the library is shown in: the
// library's four and kanso-ui-core's seven demo schemes, which reach these
// components through the showcase alone, where axe neither hovers nor
// presses. WCAG 2.2 AA asks 4.5:1 for words against what they sit on, under
// each hover, focus and pressed layer as well as at rest, and 3:1 for an
// icon, an indicator and a focus ring. A label's ratio is read from the
// element as drawn rather than left to axe, which misreads a Button's label
// (#2435).
//
// Every part here is drawn on `paper`: the bar paints it, and the trail and
// the tabs are transparent over the page, which is paper too.

const ALL = [...SCHEMES, ...DEMO_SCHEMES]

const GLYPH = (
  <svg aria-hidden="true" height="24" viewBox="0 0 24 24" width="24" />
)

const TRAIL = (
  <Breadcrumbs>
    <Breadcrumbs.Item href="#first">First item</Breadcrumbs.Item>
    <Breadcrumbs.Item href="#second">Second item</Breadcrumbs.Item>
    <Breadcrumbs.Item>Third item</Breadcrumbs.Item>
  </Breadcrumbs>
)

const BAR = (
  <Tabs defaultSelectedKey="first" keyboardActivation="manual">
    <Tabs.List aria-label="Label">
      <Tabs.Tab id="first">First item</Tabs.Tab>
      <Tabs.Tab id="second">Second item</Tabs.Tab>
    </Tabs.List>
  </Tabs>
)

const PAGE_HEAD = (
  <AppBar
    headline="Headline"
    kicker="Supporting line"
    leading={<IconButton aria-label="Back">{GLYPH}</IconButton>}
    size="md"
    subtitle="Supporting line"
    trailing={<IconButton aria-label="More">{GLYPH}</IconButton>}
  />
)

/**
 * The alpha of a colour as `layerOf` reads it, which is what tells one state
 * layer from another: Kanso's hover is 8%, focus 10% and pressed 12%.
 */
function alphaOf(color: string) {
  const alpha =
    /\/\s*([\d.]+)\)$/u.exec(color)?.[1] ??
    /rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/u.exec(color)?.[1]
  return alpha === undefined ? 1 : Number(alpha)
}

/**
 * Focuses `element` as a keyboard would. A Tab keydown puts React Aria in
 * keyboard modality, which is what draws the focus layer and the ring; a
 * modifier alone, such as Shift, is one it ignores.
 */
function keyboardFocus(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  act(() => {
    element.focus()
  })
}

/** The colour a state layer lays over `element`, as its first gradient. */
function layerOf(element: Element) {
  const image = settle(element).backgroundImage
  return /color\(srgb[^)]*\)|rgba?\([^)]*\)/u.exec(image)?.[0]
}

/** The lowest of `ratiosOf`, the furthest any state moves the ground. */
async function lowest(element: HTMLElement, ground: string) {
  return Math.min(...Object.values(await ratiosOf(element, ground)))
}

/**
 * The ratios `element`'s own colour reaches on `ground`: at rest, and under
 * its hover, focus and pressed layers, each read off the gradient the
 * element draws in that state, with the colour it draws in that state.
 */
async function ratiosOf(element: HTMLElement, ground: string) {
  const under = (alpha: number) => {
    const layer = layerOf(element)
    expect(layer).toBeDefined()
    // The layer the state draws, told apart by its opacity, so a reading
    // never lands on the wrong one or on none.
    expect(alphaOf(layer!)).toBeCloseTo(alpha, 3)
    return contrastOf(settle(element).color, composite(layer!, ground))
  }
  const rest = contrastOf(settle(element).color, ground)

  await userEvent.hover(element)
  const hovered = under(0.08)
  await userEvent.unhover(element)

  keyboardFocus(element)
  const focused = under(0.1)

  await userEvent.keyboard('{ >}')
  // The pressed layer is drawn over the focus one, so it is what shows.
  const pressed = under(0.12)
  await userEvent.keyboard('{/ }')
  return { focused, hovered, pressed, rest }
}

/** The ring `element` draws once the keyboard reaches it, on `ground`. */
function ringOn(element: HTMLElement, ground: string) {
  keyboardFocus(element)
  const style = settle(element)
  expect(style.outlineStyle).toBe('solid')
  return contrastOf(style.outlineColor, ground)
}

describe.each(ALL)('the breadcrumbs in %s', (_name, scheme) => {
  it('sets every link and the current page readable on paper', () => {
    drawn(scheme, TRAIL, (root, probes) => {
      const current = root.querySelector('[aria-current="page"]')!
      const links = [...root.querySelectorAll('a')]

      expect(links).toHaveLength(2)
      for (const words of [...links, current]) {
        expect(
          contrastOf(getComputedStyle(words).color, probes.paper),
        ).toBeGreaterThanOrEqual(4.5)
      }
    })
  })

  // The underline is half of what tells a link from the current page, beside
  // the weight, so it is a boundary held to 3:1. It is the lowest pair the
  // trail draws: `outline` on `paper`, 3.31:1 in the light schemes.
  it("draws each link's underline at 3:1 on paper", () => {
    drawn(scheme, TRAIL, (root, probes) => {
      const links = [...root.querySelectorAll('a')]

      expect(links).toHaveLength(2)
      for (const link of links) {
        const style = getComputedStyle(link)

        expect(style.textDecorationLine).toBe('underline')
        expect(
          contrastOf(style.textDecorationColor, probes.paper),
        ).toBeGreaterThanOrEqual(3)
      }
    })
  })

  it('draws the chevrons at 3:1 on paper', () => {
    drawn(scheme, TRAIL, (root, probes) => {
      const chevrons = [...root.querySelectorAll('svg')]

      expect(chevrons).toHaveLength(2)
      for (const chevron of chevrons) {
        expect(
          contrastOf(getComputedStyle(chevron).color, probes.paper),
        ).toBeGreaterThanOrEqual(3)
      }
    })
  })

  it("draws a link's ring at 3:1 on paper", () => {
    drawn(scheme, TRAIL, (root, probes) => {
      expect(
        ringOn(root.querySelector('a')!, probes.paper),
      ).toBeGreaterThanOrEqual(3)
    })
  })
})

describe.each(ALL)('the tabs in %s', (_name, scheme) => {
  // The selected label in ink and the other in ink-muted, each under its own
  // layers: an unselected tab's label goes to ink while it is engaged.
  it.each(['First item', 'Second item'])(
    'keeps %s at 4.5:1, at rest and under its layers',
    async (name) => {
      await drawnAsync(scheme, BAR, async (root, probes) => {
        const tab = [
          ...root.querySelectorAll<HTMLElement>('[role="tab"]'),
        ].find((element) => element.textContent === name)!

        expect(await lowest(tab, probes.paper)).toBeGreaterThanOrEqual(4.5)
      })
    },
  )

  it('draws the indicator at 3:1 on paper', () => {
    drawn(scheme, BAR, (root, probes) => {
      const selected = root.querySelector('[aria-selected="true"]')!
      // React Aria's selection indicator, whichever element it renders.
      const indicator = [...selected.querySelectorAll('*')].find(
        (element) => getComputedStyle(element).blockSize === '3px',
      )!

      expect(
        contrastOf(getComputedStyle(indicator).backgroundColor, probes.paper),
      ).toBeGreaterThanOrEqual(3)
    })
  })

  it("draws a tab's ring at 3:1 on paper", () => {
    drawn(scheme, BAR, (root, probes) => {
      const tab = root.querySelector<HTMLElement>('[aria-selected="false"]')!

      expect(ringOn(tab, probes.paper)).toBeGreaterThanOrEqual(3)
    })
  })
})

describe.each(ALL)('the app bar in %s', (_name, scheme) => {
  it('sets the headline, the date line and the subtitle readable on its paper', () => {
    drawn(scheme, PAGE_HEAD, (root) => {
      const bar = root.querySelector('header')!
      const paper = getComputedStyle(bar).backgroundColor
      const heading = root.querySelector('h1')!
      const lines = [...heading.parentElement!.children]

      expect(lines).toHaveLength(3)
      for (const line of lines) {
        expect(
          contrastOf(getComputedStyle(line).color, paper),
        ).toBeGreaterThanOrEqual(4.5)
      }
    })
  })

  // The icon buttons' glyphs are icons, so 3:1, under each layer too.
  it.each(['Back', 'More'])(
    'keeps %s at 3:1, at rest and under its layers',
    async (name) => {
      await drawnAsync(scheme, PAGE_HEAD, async (root) => {
        const paper = getComputedStyle(
          root.querySelector('header')!,
        ).backgroundColor
        const button = root.querySelector<HTMLElement>(
          `button[aria-label="${name}"]`,
        )!

        expect(await lowest(button, paper)).toBeGreaterThanOrEqual(3)
      })
    },
  )

  it("draws an icon button's ring at 3:1 on its paper", () => {
    drawn(scheme, PAGE_HEAD, (root) => {
      const paper = getComputedStyle(
        root.querySelector('header')!,
      ).backgroundColor
      const button = root.querySelector<HTMLElement>(
        'button[aria-label="Back"]',
      )!

      expect(ringOn(button, paper)).toBeGreaterThanOrEqual(3)
    })
  })
})
