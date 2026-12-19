import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import type { Scheme } from '../styles/contrast.testing'

import {
  composite,
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  drawnAsync,
  SCHEMES,
  settle,
} from '../styles/contrast.testing'
import Button from './button'
import Menu from './menu'
import NavigationBar from './navigation-bar'
import NavigationPane from './navigation-pane'

// Menu, NavigationBar and NavigationPane on Kanso, read off what the browser
// draws, in every scheme the library is shown in: the library's four and
// kanso-ui-core's seven demo schemes, which reach these components through
// the showcase alone, where axe neither hovers nor presses. WCAG 2.2 AA asks
// 4.5:1 for words against what they sit on, under each hover, focus and
// pressed layer as well as at rest, and 3:1 for an icon, an indicator, a
// boundary and a focus ring.

const ALL = [...SCHEMES, ...DEMO_SCHEMES]

const GLYPH = (
  <svg aria-hidden="true" height="24" viewBox="0 0 24 24" width="24" />
)

const BAR = (
  <NavigationBar aria-label="Main" selectedRoute="#second">
    <NavigationBar.Item href="#first" icon={GLYPH}>
      First
    </NavigationBar.Item>
    <NavigationBar.Item
      badge={3}
      badgeLabel="3 new"
      href="#second"
      icon={GLYPH}
    >
      Second
    </NavigationBar.Item>
  </NavigationBar>
)

const PANE = (
  <NavigationPane aria-label="Main" selectedRoute="#second">
    <NavigationPane.Item href="#first" icon={GLYPH}>
      First item
    </NavigationPane.Item>
    <NavigationPane.Item href="#second" icon={GLYPH}>
      Second item
    </NavigationPane.Item>
    <NavigationPane.Section title="Headline">
      <NavigationPane.Item href="#third" icon={GLYPH} trailing="+01">
        Third item
      </NavigationPane.Item>
    </NavigationPane.Section>
  </NavigationPane>
)

// Held open rather than opened by default. In a menu, Enter's keydown
// clicks the item, and the click runs it and closes the menu, which fades
// for 300ms and then unmounts the item. The pressed layer is read once that
// keydown has been sent, so a run slow enough to take longer than the fade
// to send it read an item no longer in the document, which paints nothing:
// that failed once in CI, with the keydown taking 655ms. Held open, the
// close is a request nobody grants, and the item stays where it is read.
const MENU = (
  <Menu isOpen>
    <Button>Open</Button>
    <Menu.Content>
      <Menu.Item id="first" leading={GLYPH} shortcut="⌘1">
        First item
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item id="second" isCritical leading={GLYPH}>
        Second item
      </Menu.Item>
    </Menu.Content>
  </Menu>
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

/** A link's label: the last thing a bar destination draws. */
function barLabelOf(link: Element) {
  return html(link.lastElementChild)
}

/** `element`, told apart from a null or a non-HTML element. */
function html(element: Element | null) {
  if (!(element instanceof HTMLElement)) {
    throw new TypeError('expected an HTML element')
  }
  return element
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

/**
 * The lowest ratio `text`'s colour reaches on its ground: at rest, and under
 * the hover, focus and pressed layers `painted` draws while `control` is in
 * each state. `groundOf` reads the ground beneath the layer, which is the
 * element's own fill where it has one. `text` is `painted` itself unless a
 * part inside it is read instead — a menu item's shortcut, say.
 */
async function lowest(
  control: HTMLElement,
  painted: HTMLElement,
  groundOf: () => string,
  text: HTMLElement = painted,
) {
  const under = (alpha: number) => {
    const layer = layerOf(painted)
    expect(layer).toBeDefined()
    // The layer the state draws, told apart by its opacity, so a reading
    // never lands on the wrong one or on none.
    expect(alphaOf(layer!)).toBeCloseTo(alpha, 3)
    return contrastOf(settle(text).color, composite(layer!, groundOf()))
  }
  const rest = contrastOf(settle(text).color, groundOf())

  await userEvent.hover(control)
  const hovered = under(0.08)
  await userEvent.unhover(control)

  keyboardFocus(control)
  const focused = under(0.1)

  // Enter rather than Space, which presses a menu item and a link alike.
  await userEvent.keyboard('{Enter>}')
  // The pressed layer is drawn over the focus one, so it is what shows.
  const pressed = under(0.12)
  await userEvent.keyboard('{/Enter}')
  return Math.min(rest, hovered, focused, pressed)
}

/**
 * Puts the scheme on the document's body for `read`, since a menu is
 * portalled to the body, past any element a scheme is set on. Its class
 * goes on the body's class list and its custom properties through
 * `setProperty`, both taken off again however `read` ends.
 */
async function onBody<T>(scheme: Scheme, read: () => Promise<T>) {
  const classes = scheme.className.split(' ').filter(Boolean)
  const properties = Object.entries(scheme.style ?? {}).map(
    ([property, value]): [string, string] => [property, String(value)],
  )
  document.body.classList.add(...classes)
  for (const [property, value] of properties) {
    document.body.style.setProperty(property, value)
  }
  try {
    return await read()
  } finally {
    document.body.classList.remove(...classes)
    for (const [property] of properties) {
      document.body.style.removeProperty(property)
    }
  }
}

/** The open menu's surface and items, once the fade has settled. */
async function openMenu() {
  const view = render(MENU)
  const menu = await waitFor(() => view.getByRole('menu'))
  const surface = menu.closest<HTMLElement>('[data-placement]')!
  const items = view.getAllByRole('menuitem')
  return { items, surface, view }
}

/** A bar destination's pill: the first thing it draws. */
function pillOf(link: Element) {
  return html(link.firstElementChild)
}

/** The ring `element` draws once the keyboard reaches it, on `ground`. */
function ringOn(element: HTMLElement, ground: string) {
  keyboardFocus(element)
  const style = settle(element)
  expect(style.outlineStyle).toBe('solid')
  return contrastOf(style.outlineColor, ground)
}

describe.each(ALL)('the navigation bar in %s', (_name, scheme) => {
  it('sets every label readable on its surface, the current one too', () => {
    drawn(scheme, BAR, (root) => {
      const surface = getComputedStyle(
        root.querySelector('nav')!,
      ).backgroundColor
      const links = [...root.querySelectorAll('a')]

      expect(links).toHaveLength(2)
      for (const link of links) {
        expect(
          contrastOf(settle(barLabelOf(link)).color, surface),
        ).toBeGreaterThanOrEqual(4.5)
      }
    })
  })

  // The icon at rest is ink-muted on the surface, under its pill's layers.
  it('keeps a resting icon at 3:1, at rest and under its layers', async () => {
    await drawnAsync(scheme, BAR, async (root) => {
      const surface = getComputedStyle(
        root.querySelector('nav')!,
      ).backgroundColor
      const link = root.querySelector<HTMLElement>('a[href="#first"]')!

      expect(
        await lowest(link, pillOf(link), () => surface),
      ).toBeGreaterThanOrEqual(3)
    })
  })

  // The current icon is on-ink over the ink pill, under its layers.
  it('keeps the current icon at 3:1 on its ink pill, at rest and under its layers', async () => {
    await drawnAsync(scheme, BAR, async (root, probes) => {
      const link = root.querySelector<HTMLElement>('a[aria-current="page"]')!

      expect(
        await lowest(link, pillOf(link), () => probes.ink),
      ).toBeGreaterThanOrEqual(3)
    })
  })

  it('sets the current ink pill at 3:1 against the bar', () => {
    drawn(scheme, BAR, (root) => {
      const surface = getComputedStyle(
        root.querySelector('nav')!,
      ).backgroundColor
      const pill = pillOf(root.querySelector('a[aria-current="page"]')!)

      // The ink is the pill's fill, drawn under its layers.
      expect(
        contrastOf(getComputedStyle(pill, '::before').backgroundColor, surface),
      ).toBeGreaterThanOrEqual(3)
    })
  })

  // The badge's ring is the bar's surface: the cut that keeps an ink mark
  // apart from the current destination's ink pill has to show against it.
  it("cuts a badge's ring out of the ink pill at 3:1", () => {
    drawn(scheme, BAR, (root, probes) => {
      const link = root.querySelector('a[aria-current="page"]')!
      const mark = [...link.querySelectorAll('span')].find((span) =>
        getComputedStyle(span).boxShadow.includes('0px 0px 0px 2px'),
      )!
      const ring = /rgba?\([^)]*\)|color\([^)]*\)/u.exec(
        getComputedStyle(mark).boxShadow,
      )?.[0]

      expect(ring).toBeDefined()
      expect(contrastOf(ring!, probes.ink)).toBeGreaterThanOrEqual(3)
      expect(
        contrastOf(getComputedStyle(mark).backgroundColor, ring!),
      ).toBeGreaterThanOrEqual(3)
    })
  })

  it("draws a destination's ring at 3:1 on the bar", () => {
    drawn(scheme, BAR, (root) => {
      const surface = getComputedStyle(
        root.querySelector('nav')!,
      ).backgroundColor

      expect(ringOn(root.querySelector('a')!, surface)).toBeGreaterThanOrEqual(
        3,
      )
    })
  })
})

describe.each(ALL)('the navigation pane in %s', (_name, scheme) => {
  // A row's label is ink-muted on paper at rest and ink under its layers.
  it.each(['First item', 'Third item'])(
    'keeps %s at 4.5:1, at rest and under its layers',
    async (name) => {
      await drawnAsync(scheme, PANE, async (root) => {
        const paper = getComputedStyle(
          root.querySelector('nav')!,
        ).backgroundColor
        const link = [...root.querySelectorAll<HTMLElement>('a')].find(
          (element) => element.textContent.startsWith(name),
        )!

        expect(await lowest(link, link, () => paper)).toBeGreaterThanOrEqual(
          4.5,
        )
      })
    },
  )

  it('keeps the current label at 4.5:1 on its surface, at rest and under its layers', async () => {
    await drawnAsync(scheme, PANE, async (root) => {
      const link = root.querySelector<HTMLElement>('a[aria-current="page"]')!

      expect(
        await lowest(link, link, () => settle(link).backgroundColor),
      ).toBeGreaterThanOrEqual(4.5)
    })
  })

  it('draws the accent selection bar at 3:1 on the surface it sits on', () => {
    drawn(scheme, PANE, (root) => {
      const link = root.querySelector('a[aria-current="page"]')!

      expect(
        contrastOf(
          getComputedStyle(link, '::before').backgroundColor,
          getComputedStyle(link).backgroundColor,
        ),
      ).toBeGreaterThanOrEqual(3)
    })
  })

  it('sets the section heading and a figure readable on paper', () => {
    drawn(scheme, PANE, (root) => {
      const paper = getComputedStyle(root.querySelector('nav')!).backgroundColor
      const heading = root.querySelector('h2')!
      const figure = [...root.querySelectorAll('span')].find(
        (span) => span.textContent === '+01',
      )!

      expect(
        contrastOf(getComputedStyle(heading).color, paper),
      ).toBeGreaterThanOrEqual(4.5)
      expect(
        contrastOf(getComputedStyle(figure).color, paper),
      ).toBeGreaterThanOrEqual(4.5)
    })
  })

  it("draws a row's ring at 3:1 on paper", () => {
    drawn(scheme, PANE, (root) => {
      const paper = getComputedStyle(root.querySelector('nav')!).backgroundColor

      expect(ringOn(root.querySelector('a')!, paper)).toBeGreaterThanOrEqual(3)
    })
  })
})

describe.each(ALL)('the menu in %s', (_name, scheme) => {
  it.each(['First item', 'Second item'])(
    'keeps %s at 4.5:1, at rest and under its layers',
    async (name) => {
      await onBody(scheme, async () => {
        const { items, surface, view } = await openMenu()
        const item = items.find((element) =>
          element.textContent.startsWith(name),
        )!
        const ground = settle(surface).backgroundColor

        expect(await lowest(item, item, () => ground)).toBeGreaterThanOrEqual(
          4.5,
        )
        view.unmount()
      })
    },
  )

  // The shortcut is `ink-muted` under its item's layers too, the lowest text
  // pair the menu draws: 5.26:1 and 5.85:1 under the pressed layer.
  it('sets a shortcut readable under its layers, and an icon at 3:1, on the surface', async () => {
    await onBody(scheme, async () => {
      const { items, surface, view } = await openMenu()
      const ground = settle(surface).backgroundColor
      const shortcut = view.getByText('⌘1')
      const icon = items[0].querySelector('svg')!

      expect(
        contrastOf(getComputedStyle(icon).color, ground),
      ).toBeGreaterThanOrEqual(3)
      // Last, since the press runs the item.
      expect(
        await lowest(items[0], items[0], () => ground, shortcut),
      ).toBeGreaterThanOrEqual(4.5)
      view.unmount()
    })
  })

  it("draws an item's ring at 3:1 on the surface", async () => {
    await onBody(scheme, async () => {
      const { items, surface, view } = await openMenu()
      const ground = settle(surface).backgroundColor

      expect(ringOn(items[0], ground)).toBeGreaterThanOrEqual(3)
      view.unmount()
    })
  })
})
