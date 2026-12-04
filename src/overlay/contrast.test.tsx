import type { ReactNode } from 'react'

import { act } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import Button from '../components/button'
import Dialog from '../components/dialog'
import IconButton from '../components/icon-button'
import Sheet from '../components/sheet'
import {
  composite,
  contrastOf,
  drawn,
  drawnAsync,
  SCHEMES,
  settle,
} from '../styles/contrast.testing'

// Dialog's and Sheet's colour pairs, read off what the browser draws in
// each scheme the library is shown in, as WCAG 2.2 AA asks: 4.5:1 for words
// against what they sit on, every button's label under its hover, focus and
// pressed layers included, and 3:1 for the focus ring, the sheet's handle
// and the Close icon. The labels are read from the buttons as drawn rather
// than left to axe, which misreads a Button's label (#2435).
//
// Both overlays are portalled; `container` puts the portal inside the
// scheme, which is what a consumer scoping a theme does too.

/** The ground a button is drawn on: its own fill, or the panel under it. */
function groundOf(button: HTMLElement, panel: HTMLElement) {
  const fill = getComputedStyle(button).backgroundColor
  return /rgba?\(0, 0, 0, 0\)|transparent/u.test(fill)
    ? getComputedStyle(panel).backgroundColor
    : fill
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

/**
 * The lowest ratio `button`'s label reaches on its ground, at rest and under
 * its hover and pressed layers. The focus layer, 10%, lies between the two,
 * so the pressed one, 12%, is the furthest a layer moves the ground.
 */
async function labelLow(button: HTMLElement, panel: HTMLElement) {
  const ground = groundOf(button, panel)
  const ink = getComputedStyle(button).color
  const ratios = [contrastOf(ink, ground)]

  await userEvent.hover(button)
  const hovered = layerOf(button)
  expect(hovered).toBeDefined()
  ratios.push(contrastOf(ink, composite(hovered!, ground)))
  await userEvent.unhover(button)

  act(() => {
    button.focus()
  })
  await userEvent.keyboard('{ >}')
  const pressed = layerOf(button)
  expect(pressed).toBeDefined()
  ratios.push(contrastOf(ink, composite(pressed!, ground)))
  await userEvent.keyboard('{/ }')
  return Math.min(...ratios)
}

/** The colour a state layer lays over `element`, as its first gradient. */
function layerOf(element: Element) {
  const image = settle(element).backgroundImage
  return /color\(srgb[^)]*\)|rgba?\([^)]*\)/u.exec(image)?.[0]
}

function question(container: HTMLElement) {
  return (
    <Dialog.Content container={container} isOpen role="alertdialog">
      <Dialog.Header>
        <Dialog.Title>Delete this file?</Dialog.Title>
      </Dialog.Header>
      <Dialog.Body>
        It is removed for everyone. You can't undo this.
      </Dialog.Body>
      <Dialog.Footer>
        <Button variant="text">Cancel</Button>
        <Button variant="filled">Keep a copy</Button>
        <Button variant="critical">Delete</Button>
      </Dialog.Footer>
    </Dialog.Content>
  )
}

function task(container: HTMLElement) {
  return (
    <Sheet.Content container={container} isOpen>
      <Sheet.Handle />
      <Sheet.Header>
        <Sheet.Title>Add an item</Sheet.Title>
        <IconButton aria-label="Close">
          <svg aria-hidden="true" />
        </IconButton>
      </Sheet.Header>
      <Sheet.Body>Supporting line</Sheet.Body>
      <Sheet.Footer>
        <Button variant="filled">Add item</Button>
      </Sheet.Footer>
    </Sheet.Content>
  )
}

describe.each(SCHEMES)('the overlays in %s', (_name, scheme) => {
  it('sets a dialog readable on its surface', () => {
    drawn(scheme, <Hosted>{question}</Hosted>, (root) => {
      const dialog = root.querySelector<HTMLElement>('[role="alertdialog"]')!
      const panel = dialog.parentElement!
      const surface = getComputedStyle(panel).backgroundColor
      const title = root.querySelector('h2')!
      const body = [...root.querySelectorAll('div')].find((element) =>
        element.textContent.startsWith('It is removed'),
      )!

      expect(
        contrastOf(getComputedStyle(title).color, surface),
      ).toBeGreaterThanOrEqual(4.5)
      expect(
        contrastOf(getComputedStyle(body).color, surface),
      ).toBeGreaterThanOrEqual(4.5)
    })
  })

  // Cancel in text, the ink action and the critical one.
  it.each(['Cancel', 'Keep a copy', 'Delete'])(
    "keeps %s's label at 4.5:1, under its layers too",
    async (label) => {
      await drawnAsync(scheme, <Hosted>{question}</Hosted>, async (root) => {
        const dialog = root.querySelector<HTMLElement>('[role="alertdialog"]')!
        const button = [...dialog.querySelectorAll('button')].find(
          (element) => element.textContent === label,
        )!
        expect(
          await labelLow(button, dialog.parentElement!),
        ).toBeGreaterThanOrEqual(4.5)
      })
    },
  )

  // Kanso's ring, `focus-ring`, against the dialog's surface it is drawn on.
  it("draws Kanso's focus ring at 3:1 on the dialog", async () => {
    await drawnAsync(scheme, <Hosted>{question}</Hosted>, async (root) => {
      const dialog = root.querySelector<HTMLElement>('[role="alertdialog"]')!
      const surface = getComputedStyle(dialog.parentElement!).backgroundColor
      const cancel = [...dialog.querySelectorAll('button')].find(
        (button) => button.textContent === 'Cancel',
      )!
      act(() => {
        cancel.blur()
      })
      await userEvent.keyboard('{Tab}')
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
      const style = getComputedStyle(document.activeElement!)
      expect(style.outlineStyle).toBe('solid')
      expect(contrastOf(style.outlineColor, surface)).toBeGreaterThanOrEqual(3)
    })
  })

  it('sets a sheet readable on its surface', async () => {
    await drawnAsync(scheme, <Hosted>{task}</Hosted>, async (root) => {
      const dialog = root.querySelector<HTMLElement>('[role="dialog"]')!
      const panel = dialog.parentElement!
      const surface = getComputedStyle(panel).backgroundColor
      const title = root.querySelector('h2')!
      const close = root.querySelector<HTMLElement>('[aria-label="Close"]')!
      const add = [...dialog.querySelectorAll('button')].find(
        (button) => button.textContent === 'Add item',
      )!

      expect(
        contrastOf(getComputedStyle(title).color, surface),
      ).toBeGreaterThanOrEqual(4.5)
      expect(
        contrastOf(getComputedStyle(close).color, surface),
      ).toBeGreaterThanOrEqual(3)
      expect(await labelLow(add, panel)).toBeGreaterThanOrEqual(4.5)
    })
  })

  // The handle is drawn on the bottom sheet alone, so it is read off its
  // bar's declared fill rather than off a sheet at a phone's width.
  it("draws the sheet's handle at 3:1 on its surface", () => {
    drawn(scheme, <Hosted>{task}</Hosted>, (root) => {
      const dialog = root.querySelector<HTMLElement>('[role="dialog"]')!
      const surface = getComputedStyle(dialog.parentElement!).backgroundColor
      const bar = root.querySelector('[aria-hidden="true"] > span')!
      expect(
        contrastOf(getComputedStyle(bar).backgroundColor, surface),
      ).toBeGreaterThanOrEqual(3)
    })
  })
})
