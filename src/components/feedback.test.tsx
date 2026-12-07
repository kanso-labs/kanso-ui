import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { act, render } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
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
import EmptyState from './empty-state'
import IconButton from './icon-button'
import Snackbar from './snackbar'
import Tooltip from './tooltip'

// The messages on Kanso — Snackbar, Tooltip and EmptyState — read off what
// the browser draws, in every scheme the library is shown in, as WCAG 2.2
// AA asks: 4.5:1 for words against what they sit on, each control's label
// under its hover, focus and pressed layers included, and 3:1 for an icon, a
// status mark and a focus ring. Labels are read from the buttons as drawn
// rather than left to axe, which misreads a Button's label (#2435).
//
// The snackbar's region always lands at the end of `<body>` — see the
// component — so its scheme is put on `<body>` for the reading, as an app
// scoping a theme to the snackbar has to put it on `:root`.

const NOOP = () => {}
const ADD = { label: 'Add item', onPress: NOOP }

const styles = stylex.create({
  glyph: { blockSize: '1em', inlineSize: '1em' },
})

afterEach(() => {
  document.body.className = ''
  document.body.removeAttribute('style')
})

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

/** The page colour the empty state is drawn on: the nearest painted fill. */
function groundOf(element: Element, paper: string) {
  let at: Element | null = element
  while (at !== null) {
    const fill = getComputedStyle(at).backgroundColor
    if (fill !== 'rgba(0, 0, 0, 0)') {
      return fill
    }
    at = at.parentElement
  }
  return paper
}

/** Renders `children` with an element inside the scheme to portal into. */
function Hosted({
  children,
}: {
  children: (container: HTMLElement) => ReactNode
}) {
  const [host, setHost] = useState<HTMLElement | null>(null)
  return (
    <>
      <div ref={setHost} />
      {host === null ? null : children(host)}
    </>
  )
}

/** The colour a state layer lays over `element`, as its first gradient. */
function layerOf(element: Element) {
  const image = settle(element).backgroundImage
  return /color\(srgb[^)]*\)|rgba?\([^)]*\)/u.exec(image)?.[0]
}

/**
 * The lowest of `ratiosOf`: at rest and under each state's own layer. The
 * pressed layer, 12%, is the furthest the ground moves, since the ripple
 * reaches the same 12% and the hover or focus layer a release brings back
 * steps aside until the ripple has faded, rather than stacking under it —
 * see `RIPPLE_DRAWN` in src/styles/state-layer.ts, and its test in
 * ./state-layers.test.tsx.
 */
async function lowest(button: HTMLElement, ground: string) {
  return Math.min(...Object.values(await ratiosOf(button, ground)))
}

function named(container: HTMLElement) {
  return (
    <Tooltip container={container} defaultOpen label="Search">
      <IconButton aria-label="Search">
        <svg aria-hidden="true" {...stylex.props(styles.glyph)} />
      </IconButton>
    </Tooltip>
  )
}

/**
 * The ratios `button`'s label or glyph reaches on `ground`: at rest, and
 * under its hover, focus and pressed layers, each read off the gradient the
 * button draws in that state.
 */
async function ratiosOf(button: HTMLElement, ground: string) {
  const ink = getComputedStyle(button).color
  const under = (alpha: number) => {
    const layer = layerOf(button)
    expect(layer).toBeDefined()
    // The layer the state draws, told apart by its opacity, so a reading
    // never lands on the wrong one or on none.
    expect(alphaOf(layer!)).toBeCloseTo(alpha, 3)
    return contrastOf(ink, composite(layer!, ground))
  }
  const rest = contrastOf(ink, ground)

  await userEvent.hover(button)
  const hovered = under(0.08)
  await userEvent.unhover(button)

  // A key that does nothing on a button puts React Aria in keyboard
  // modality, which is what draws the focus layer.
  act(() => {
    button.focus()
  })
  await userEvent.keyboard('{ArrowRight}')
  const focused = under(0.1)

  await userEvent.keyboard('{ >}')
  // The pressed layer is drawn over the focus one, so it is what shows.
  const pressed = under(0.12)
  await userEvent.keyboard('{/ }')
  return { focused, hovered, pressed, rest }
}

/** Shows one snackbar with the scheme on `<body>`, where its region lands. */
async function snackbarIn(scheme: Scheme, tone?: 'failure') {
  document.body.className = scheme.className
  // Each declaration through `setProperty`, which is the one way a custom
  // property reaches an element's style from script.
  for (const [property, value] of Object.entries(scheme.style ?? {})) {
    document.body.style.setProperty(property, String(value))
  }
  const queue = new Snackbar.Queue()
  const view = render(<Snackbar queue={queue} />)
  act(() => {
    queue.add('First item saved', {
      action: { label: 'Undo', onPress: NOOP },
      showCloseButton: true,
      timeout: 0,
      tone,
    })
  })
  const strip = await view.findByRole('alertdialog')
  settle(strip)
  return { strip, view }
}

// The snackbar's controls in the demo schemes as well as the library's
// four. A demo scheme moves `accent-on-ink`, the action's label, and its
// snackbar is seen in the showcase alone, where axe neither hovers nor
// presses — which is how Terminal's and Neon's action fell below 4.5:1 under
// its layers while every suite passed.
describe.each([...SCHEMES, ...DEMO_SCHEMES])(
  "the snackbar's controls in %s",
  (_name, scheme) => {
    it.each(['Undo', 'Close'])(
      'keeps %s at its ratio, at rest and under its layers',
      async (name) => {
        const { strip, view } = await snackbarIn(scheme)
        const ink = getComputedStyle(strip).backgroundColor
        const button = view.getByRole('button', { name })

        // The action's label is text; the close button's glyph is an icon.
        expect(await lowest(button, ink)).toBeGreaterThanOrEqual(
          name === 'Undo' ? 4.5 : 3,
        )
      },
    )
  },
)

// The snackbar's message, its rings and its failure glyph in the demo
// schemes too, for the same reason as its controls above: a demo scheme
// moves `ink`, `on-ink` and `accent-on-ink`, and is seen in the showcase
// alone.
describe.each([...SCHEMES, ...DEMO_SCHEMES])(
  "the snackbar's message in %s",
  (_name, scheme) => {
    it("sets a snackbar's message readable on ink", async () => {
      const { strip } = await snackbarIn(scheme)
      const ink = getComputedStyle(strip).backgroundColor
      const words = [...strip.querySelectorAll('div')].find(
        (element) => element.textContent === 'First item saved',
      )!

      expect(
        contrastOf(getComputedStyle(words).color, ink),
      ).toBeGreaterThanOrEqual(4.5)
    })

    // Tab reaches the strip, then Undo, then Close, and each draws its ring
    // in accent-on-ink while it holds keyboard focus.
    it("draws the strip's, Undo's and Close's rings at 3:1 on ink", async () => {
      const { strip, view } = await snackbarIn(scheme)
      const ink = getComputedStyle(strip).backgroundColor
      act(() => {
        view.getByRole('button', { name: 'Undo' }).blur()
      })

      // Tab moves focus to `expected`, which then draws its ring.
      async function ringAfterTab(expected: Element) {
        await userEvent.keyboard('{Tab}')
        expect(document.activeElement).toBe(expected)
        const style = getComputedStyle(expected)
        expect(style.outlineStyle).toBe('solid')
        expect(contrastOf(style.outlineColor, ink)).toBeGreaterThanOrEqual(3)
      }

      await ringAfterTab(strip)
      await ringAfterTab(view.getByRole('button', { name: 'Undo' }))
      await ringAfterTab(view.getByRole('button', { name: 'Close' }))
    })

    it("draws a failure's glyph at 3:1 on ink", async () => {
      const { strip } = await snackbarIn(scheme, 'failure')
      const ink = getComputedStyle(strip).backgroundColor
      const glyph = strip.querySelector('svg')!

      expect(
        contrastOf(getComputedStyle(glyph).color, ink),
      ).toBeGreaterThanOrEqual(3)
    })
  },
)

describe.each(SCHEMES)('the messages in %s', (_name, scheme) => {
  it('sets a tooltip readable on ink', () => {
    drawn(scheme, <Hosted>{named}</Hosted>, (root) => {
      const tooltip = root.querySelector<HTMLElement>('[role="tooltip"]')!
      const style = settle(tooltip)

      expect(
        contrastOf(style.color, style.backgroundColor),
      ).toBeGreaterThanOrEqual(4.5)
    })
  })

  it("sets an empty state's title and line readable on the page", () => {
    drawn(
      scheme,
      <EmptyState description="Supporting line" title="Headline" />,
      (root, probes) => {
        const title = root.querySelector('h2')!
        const line = root.querySelector('p')!
        const ground = groundOf(title, probes.paper)

        expect(
          contrastOf(getComputedStyle(title).color, ground),
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrastOf(getComputedStyle(line).color, ground),
        ).toBeGreaterThanOrEqual(4.5)
      },
    )
  })

  // The four marks are outlined in ink: a graphic, so 3:1.
  it("draws an empty state's marks at 3:1 on the page", () => {
    drawn(scheme, <EmptyState title="Headline" />, (root, probes) => {
      const marks = root.querySelector('[aria-hidden="true"]')!
      const ground = groundOf(marks, probes.paper)

      expect(marks.children).toHaveLength(4)
      for (const mark of marks.children) {
        expect(
          contrastOf(
            getComputedStyle(mark.firstElementChild!).borderTopColor,
            ground,
          ),
        ).toBeGreaterThanOrEqual(3)
      }
    })
  })

  it.each(['first', 'status'] as const)(
    "keeps the %s empty state's button label at 4.5:1, under its layers too",
    async (kind) => {
      await drawnAsync(
        scheme,
        <EmptyState action={ADD} kind={kind} title="Headline" />,
        async (root, probes) => {
          const button = root.querySelector('button')!
          const fill = getComputedStyle(button).backgroundColor
          const ground =
            fill === 'rgba(0, 0, 0, 0)' ? groundOf(button, probes.paper) : fill

          expect(await lowest(button, ground)).toBeGreaterThanOrEqual(4.5)
        },
      )
    },
  )
})
