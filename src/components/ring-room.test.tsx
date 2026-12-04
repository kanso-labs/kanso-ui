import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import Button from './button'
import Dialog from './dialog'
import SearchField from './search-field'
import Sheet from './sheet'
import TextField from './text-field'

// A dialog's or a sheet's body that scrolls clips whatever reaches past its
// padding box. A field's focus ring is drawn outside the field — the search
// pill's 4px out, 2px of offset and 2px of width, and the box's 3px — so a
// focused field first in a body under a header had the top of its ring cut
// off. The body is always what clips, at its padding box: a scroll container
// whether or not its content runs past it, and in a sheet resting short of
// its last snap point, where it does not scroll, held by `overflow-y: clip`.
// It keeps that room inside it, at rest and while it scrolls. These read the
// ring's extent against the element that clips it, in bodies that scroll.

const DEFAULT_VIEWPORT = {
  height: window.innerHeight,
  width: window.innerWidth,
}

afterEach(async () => {
  await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
})

/** The box a field's control sits in, which draws the field's ring. */
function boxOf(control: Element) {
  const box = control.closest('[role="presentation"], [role="group"]')
  if (box === null) {
    throw new Error('expected the control to sit in a box')
  }
  return box
}

/**
 * The element that clips `body`'s content: the nearest one, from the body
 * out, whose overflow is not visible. That is the body itself, a scroll
 * container at rest as while it scrolls; the walk outward is what would say
 * so if it stopped being one.
 */
function clipOf(body: Element) {
  for (
    let element: Element | null = body;
    element !== null;
    element = element.parentElement
  ) {
    const style = getComputedStyle(element)
    if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
      return element
    }
  }
  return document.documentElement
}

function finishAnimations() {
  for (const animation of document.getAnimations()) {
    animation.finish()
  }
}

// A body taller than any window, so it scrolls. It keeps its height in the
// body's column, where an empty element would otherwise shrink to fit.
const TALL = { blockSize: '2000px', flexShrink: 0 } as const

/** Whether the ring around `element` lies inside what clips `body`. */
function ringInside(element: Element, body: Element) {
  const reach = ringReach(element)
  const ring = element.getBoundingClientRect()
  const room = clipOf(body).getBoundingClientRect()
  return {
    bottom: room.bottom - (ring.bottom + reach),
    left: ring.left - reach - room.left,
    right: room.right - (ring.right + reach),
    top: ring.top - reach - room.top,
  }
}

/** How far an element's outline reaches outside its border box. */
function ringReach(element: Element) {
  const style = getComputedStyle(element)
  expect(style.outlineStyle).toBe('solid')
  return (
    Number.parseFloat(style.outlineOffset) +
    Number.parseFloat(style.outlineWidth)
  )
}

// The two fields whose rings reach furthest: the search pill's, and the
// box's around every other field.
const FIELDS = [
  [
    'a search pill',
    <SearchField key="search" label="Search items" />,
    () => screen.getByRole('searchbox').parentElement!,
  ],
  [
    "a field's box",
    <TextField key="text" label="Label" />,
    () => boxOf(screen.getByRole('textbox', { name: 'Label' })),
  ],
] as const

describe('room for a focus ring', () => {
  describe.each([
    ['basic', 1024],
    ['full screen', 375],
  ] as const)('in a %s dialog', (_presentation, width) => {
    it.each(FIELDS)(
      'draws the ring of %s first in the body whole',
      async (_field, field, ringed) => {
        await page.viewport(width, 768)
        render(
          <Dialog defaultOpen>
            <Button>Open</Button>
            <Dialog.Content>
              <Dialog.Header>
                <Dialog.Title>Headline</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body data-testid="body">
                {field}
                <TextField label="Last" />
              </Dialog.Body>
              <Dialog.Footer>
                <Button slot="close" variant="text">
                  Done
                </Button>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog>,
        )
        finishAnimations()
        const body = screen.getByTestId('body')

        act(() => {
          ringed().querySelector('input')!.focus()
        })
        const first = ringInside(ringed(), body)
        expect(first.top).toBeGreaterThanOrEqual(0)
        expect(first.left).toBeGreaterThanOrEqual(0)
        expect(first.right).toBeGreaterThanOrEqual(0)

        // And the last field's at the other end, above the actions.
        const last = screen.getByRole('textbox', { name: 'Last' })
        act(() => {
          last.focus()
        })
        expect(ringInside(boxOf(last), body).bottom).toBeGreaterThanOrEqual(0)
      },
    )

    // A body that scrolls is what clips, and keeps the ring's room inside it.
    it.each(FIELDS)(
      'draws the ring of %s first in a scrolling body whole',
      async (_field, field, ringed) => {
        await page.viewport(width, 768)
        render(
          <Dialog defaultOpen>
            <Button>Open</Button>
            <Dialog.Content>
              <Dialog.Header>
                <Dialog.Title>Headline</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body data-testid="body">
                {field}
                <div style={TALL} />
              </Dialog.Body>
              <Dialog.Footer>
                <Button slot="close" variant="text">
                  Done
                </Button>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog>,
        )
        finishAnimations()
        const body = screen.getByTestId('body')

        act(() => {
          ringed().querySelector('input')!.focus()
        })
        expect(clipOf(body)).toBe(body)
        const first = ringInside(ringed(), body)
        expect(first.top).toBeGreaterThanOrEqual(0)
        expect(first.left).toBeGreaterThanOrEqual(0)
        expect(first.right).toBeGreaterThanOrEqual(0)
      },
    )
  })

  describe.each([
    ['side', 1024],
    ['bottom', 375],
  ] as const)('in a %s sheet', (_presentation, width) => {
    it.each(FIELDS)(
      'draws the ring of %s first in the body whole',
      async (_field, field, ringed) => {
        await page.viewport(width, 768)
        render(
          <Sheet defaultOpen>
            <Button>Open</Button>
            <Sheet.Content>
              <Sheet.Header>
                <Sheet.Title>Headline</Sheet.Title>
              </Sheet.Header>
              <Sheet.Body data-testid="body">{field}</Sheet.Body>
            </Sheet.Content>
          </Sheet>,
        )
        finishAnimations()
        const body = screen.getByTestId('body')

        act(() => {
          ringed().querySelector('input')!.focus()
        })
        const room = ringInside(ringed(), body)
        expect(room.top).toBeGreaterThanOrEqual(0)
        expect(room.left).toBeGreaterThanOrEqual(0)
        expect(room.right).toBeGreaterThanOrEqual(0)
      },
    )
  })
})
