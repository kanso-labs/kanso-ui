import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import type { DialogContentProps } from '.'

import Dialog from '.'
import { reducedMotionOf } from '../../styles/stylesheet.testing'
import { colors, shadows } from '../../tokens/design.tokens.stylex'
import Button from '../button'
import IconButton from '../icon-button'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for without
// depending on the browser having applied a rule these tests are the first
// thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  body: { color: colors.inkMuted },
  scrim: {
    backgroundColor: colors.scrim,
  },
  shadow3: { boxShadow: shadows.kanso3 },
  surface: { backgroundColor: colors.kansoSurface },
  title: { color: colors.ink },
})

function classesOf(props: { className?: string | undefined }) {
  const classes = (props.className ?? '').split(' ').filter(Boolean)
  // An empty list would make every `every` below vacuously true, so it is a
  // broken assertion rather than a passing one.
  if (classes.length === 0) {
    throw new Error('expected the probe style to generate at least one class')
  }
  return classes
}

const CLASSES = {
  body: classesOf(stylex.props(probeStyles.body)),
  scrim: classesOf(stylex.props(probeStyles.scrim)),
  shadow3: classesOf(stylex.props(probeStyles.shadow3)),
  surface: classesOf(stylex.props(probeStyles.surface)),
  title: classesOf(stylex.props(probeStyles.title)),
}

// The runner's own viewport, restored after any test that changes it. It sits
// below the medium breakpoint by default, so a test that does not say
// otherwise is looking at the full-screen presentation.
const DEFAULT_VIEWPORT = {
  height: window.innerHeight,
  width: window.innerWidth,
}

/** An alert dialog, with the dismissal props a call site passes. */
function alert(props: {
  isDismissable?: boolean
  isKeyboardDismissDisabled?: boolean
}) {
  return render(
    <Dialog defaultOpen>
      <Button>Open</Button>
      <Dialog.Content role="alertdialog" {...props}>
        <Dialog.Header>
          <Dialog.Title>Headline</Dialog.Title>
        </Dialog.Header>
        <Dialog.Footer>
          <Button slot="close" variant="text">
            Confirm
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>,
  )
}

/** An alert dialog holding a body, or with none when `body` is false. */
function alertWithBody(body: boolean) {
  return (
    <Dialog defaultOpen>
      <Button>Open</Button>
      <Dialog.Content role="alertdialog">
        <Dialog.Title>Headline</Dialog.Title>
        {body ? <Dialog.Body>Supporting line</Dialog.Body> : null}
      </Dialog.Content>
    </Dialog>
  )
}

/** The named computed properties of `element`, as one object. */
function computedOf(element: HTMLElement, properties: string[]) {
  const style = getComputedStyle(element)
  return Object.fromEntries(
    properties.map((property) => [property, style.getPropertyValue(property)]),
  )
}

/** The container around the element with the dialog role: what is sized and shaped. */
function containerOf(dialog: HTMLElement) {
  const container = dialog.parentElement
  if (!container) {
    throw new Error('expected the dialog to sit inside its container')
  }
  // Its entry scales it from 90%, so a box read while that is running is
  // nine tenths of the real one.
  for (const animation of container.getAnimations({ subtree: true })) {
    animation.finish()
  }
  return container
}

/**
 * Where the first line inside `element` starts: the top of its content box,
 * below whatever padding it keeps — a scrolling body keeps a focus ring's
 * room.
 */
function contentTopOf(element: HTMLElement) {
  return (
    element.getBoundingClientRect().top +
    Number.parseFloat(getComputedStyle(element).paddingTop)
  )
}

// What a dismissal needs before its outcome can be read. A dialog that is
// closing stays on screen until the animations on it end, and its entry one
// is still running straight after it opens; and even with none left, React
// Aria unmounts it a microtask after the event rather than during it. Read
// sooner, a dialog Escape had already closed looked like one it had held
// open. Every press below goes through this, and the cases that expect a
// close are what show it waits long enough.
async function dismissWith(press: () => void) {
  for (const animation of document.getAnimations()) {
    animation.finish()
  }
  press()
  await act(async () => {})
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

/**
 * A dialog of the given role whose header holds the headline and, beside it,
 * `beside`, read once it has arrived.
 */
function headed(role: 'alertdialog' | 'dialog', beside: ReactNode) {
  const view = render(
    <Dialog defaultOpen>
      <Button>Open</Button>
      <Dialog.Content role={role}>
        <Dialog.Header>
          <Dialog.Title>Headline</Dialog.Title>
          {beside}
        </Dialog.Header>
        <Dialog.Body>Supporting line</Dialog.Body>
        <Dialog.Footer>
          <Button slot="close">Cancel</Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>,
  )
  return {
    body: view.getByText('Supporting line'),
    container: containerOf(view.getByRole(role)),
    title: view.getByText('Headline'),
    view,
  }
}

/**
 * The top and bottom of the line `title` sets its text on: its content box,
 * inside whatever padding it reaches past the line with.
 */
function lineOf(title: HTMLElement) {
  const box = title.getBoundingClientRect()
  const style = getComputedStyle(title)
  return {
    bottom: box.bottom - Number.parseFloat(style.paddingBottom),
    top: box.top + Number.parseFloat(style.paddingTop),
  }
}

/** The four paddings as the browser resolved them. */
function paddingOf(element: HTMLElement) {
  const style = getComputedStyle(element)
  return {
    bottom: style.paddingBottom,
    left: style.paddingLeft,
    right: style.paddingRight,
    top: style.paddingTop,
  }
}

/** The element `element` sits in, which a part's own element always has. */
function parentOf(element: HTMLElement) {
  const parent = element.parentElement
  if (parent === null) {
    throw new Error('expected the element to sit inside a part')
  }
  return parent
}

/** The header, body and footer, which are the three parts that carry padding. */
function partsOf(view: ReturnType<typeof render>) {
  const header = view.getByText('Headline').parentElement
  const body = view.getByText('Supporting line')
  const footer = view.getByRole('button', { name: 'Cancel' }).parentElement
  if (!(header instanceof HTMLElement) || !(footer instanceof HTMLElement)) {
    throw new Error('expected the dialog to hold a header and a footer')
  }
  return { body, footer, header }
}

/**
 * Every property the full-screen presentation changes, read off each part
 * of an open dialog, so two presentations can be compared whole.
 */
function presentationOf(view: ReturnType<typeof render>, role: string) {
  const container = containerOf(view.getByRole(role))
  const { body, footer, header } = partsOf(view)
  const title = view.getByText('Headline')
  const paddings = [
    'padding-top',
    'padding-right',
    'padding-bottom',
    'padding-left',
  ]

  return {
    body: computedOf(body, paddings),
    container: computedOf(container, [
      'animation-name',
      'border-top-left-radius',
      'height',
      'max-width',
      'min-width',
      ...paddings,
    ]),
    footer: computedOf(footer, [
      'border-top-style',
      'height',
      'min-height',
      ...paddings,
    ]),
    header: computedOf(header, [
      'border-bottom-style',
      'height',
      'min-height',
      ...paddings,
    ]),
    scrim: computedOf(scrimOf(container), paddings),
    title: computedOf(title, [
      'font-family',
      'font-size',
      'font-weight',
      'letter-spacing',
      'line-height',
      'padding-bottom',
      'padding-top',
    ]),
  }
}

/**
 * Escape, dispatched on the dialog itself, as `closes on Escape` does.
 * Dispatched on whatever held focus instead, it missed the dialog whenever
 * an earlier case's dialog had handed focus back to the page — and a key
 * that never reaches the dialog leaves it open for a reason that proves
 * nothing. The story checks the real path, from a focused dialog.
 */
async function pressEscape(dialog: HTMLElement) {
  await dismissWith(() => {
    fireEvent.keyDown(dialog, { key: 'Escape' })
  })
}

/** A press on the scrim, outside the container, which is what React Aria reads as outside. */
async function pressScrim(dialog: HTMLElement) {
  const scrim = scrimOf(containerOf(dialog))
  const init = {
    button: 0,
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
  }
  await dismissWith(() => {
    fireEvent.pointerDown(scrim, init)
    fireEvent.pointerUp(scrim, init)
    fireEvent.click(scrim, init)
  })
}

/** An alert dialog asking a question, answered by `actions`. */
function question(actions: ReactNode) {
  return render(
    <Dialog defaultOpen>
      <Button>Open</Button>
      <Dialog.Content role="alertdialog">
        <Dialog.Title>Delete this file?</Dialog.Title>
        <Dialog.Body>
          It is removed for everyone. You can't undo this.
        </Dialog.Body>
        <Dialog.Footer>{actions}</Dialog.Footer>
      </Dialog.Content>
    </Dialog>,
  )
}

/**
 * The close button, the headline and the action of a dialog `setup` drew,
 * read once it has arrived.
 */
function rowOf(
  view: ReturnType<typeof render>,
  role: 'alertdialog' | 'dialog' = 'dialog',
) {
  containerOf(view.getByRole(role))
  return {
    action: view.getByRole('button', { name: 'Cancel' }),
    close: view.getByRole('button', { name: 'Close' }),
    title: view.getByText('Headline'),
  }
}

/** The scrim the container sits on, which fills the window. */
function scrimOf(container: HTMLElement) {
  const scrim = container.parentElement
  if (scrim === null) {
    throw new Error('expected the container to sit on the scrim')
  }
  return scrim
}

function setup(
  props: Partial<Parameters<typeof Dialog>[0]> = {},
  { role }: { role?: 'alertdialog' | 'dialog' } = {},
) {
  return render(
    <Dialog defaultOpen {...props}>
      <Button>Open</Button>
      <Dialog.Content role={role}>
        <Dialog.Header>
          <Dialog.Title>Headline</Dialog.Title>
          <IconButton aria-label="Close" slot="close">
            ×
          </IconButton>
        </Dialog.Header>
        <Dialog.Body>Supporting line</Dialog.Body>
        <Dialog.Footer>
          <Button slot="close">Cancel</Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>,
  )
}

/**
 * A dialog with no trigger: the content part on its own, holding the open
 * state `Dialog` would otherwise hold.
 */
function standalone(content: Partial<DialogContentProps> = {}) {
  return render(
    <Dialog.Content {...content}>
      <Dialog.Title>Headline</Dialog.Title>
      <Button slot="close">Cancel</Button>
    </Dialog.Content>,
  )
}

/**
 * A dialog of the given role whose title is `title`, beside a close button,
 * read once it has arrived.
 */
function titled(title: string, role: 'alertdialog' | 'dialog') {
  const view = render(
    <Dialog defaultOpen>
      <Button>Open</Button>
      <Dialog.Content role={role}>
        <Dialog.Header>
          <Dialog.Title>{title}</Dialog.Title>
          <IconButton aria-label="Close" slot="close">
            ×
          </IconButton>
        </Dialog.Header>
        <Dialog.Body>Supporting line</Dialog.Body>
        <Dialog.Footer>
          <Button slot="close">Cancel</Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>,
  )
  const heading = view.getByText(title)
  return {
    close: view.getByRole('button', { name: 'Close' }),
    container: containerOf(view.getByRole(role)),
    header: parentOf(heading),
    title: heading,
  }
}

// Sixty lines of body, far more than any viewport holds, which is what shows
// whether the body scrolls or the container clips it.
const LONG_BODY = Array.from({ length: 60 }, (_, index) => (
  <p key={index}>Supporting line</p>
))

/**
 * A dialog whose body runs past its container, read once it has arrived. The
 * body takes `label` as its own name, and holds a field ahead of its lines
 * with `field`.
 */
function longDialog({
  field = false,
  label,
}: { field?: boolean; label?: string } = {}) {
  const view = render(
    <Dialog defaultOpen>
      <Button>Open</Button>
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>Headline</Dialog.Title>
          <IconButton aria-label="Close" slot="close">
            ×
          </IconButton>
        </Dialog.Header>
        <Dialog.Body aria-label={label} data-testid="body">
          {field ? <input aria-label="Field" /> : null}
          {LONG_BODY}
        </Dialog.Body>
        <Dialog.Footer>
          <Button slot="close">Cancel</Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>,
  )
  containerOf(view.getByRole('dialog'))
  return {
    body: view.getByTestId('body'),
    cancel: view.getByRole('button', { name: 'Cancel' }),
    close: view.getByRole('button', { name: 'Close' }),
    view,
  }
}

// A paragraph that adds nothing to its own line box, so its box is where
// its line is drawn. Hoisted so it is one stable object.
const FLUSH = { margin: 0 } as const

/**
 * A dialog whose header holds the headline and whose body holds `lines`
 * lines, each its own paragraph, over a footer holding Cancel, read once it
 * has arrived.
 */
function gapped(lines: number) {
  const view = render(
    <Dialog defaultOpen>
      <Button>Open</Button>
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>Headline</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body data-testid="body">
          {Array.from({ length: lines }, (_, index) => (
            <p data-testid="line" key={index} style={FLUSH}>
              Supporting line
            </p>
          ))}
        </Dialog.Body>
        <Dialog.Footer>
          <Button slot="close" variant="text">
            Cancel
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>,
  )
  const paragraphs = view.getAllByTestId('line')
  return {
    body: view.getByTestId('body'),
    cancel: view.getByRole('button', { name: 'Cancel' }),
    container: containerOf(view.getByRole('dialog')),
    first: paragraphs[0],
    last: paragraphs.at(-1) ?? paragraphs[0],
    title: view.getByText('Headline'),
  }
}

// One word longer than any phone is wide, with nowhere to break it.
const LONG_WORD = 'Headline'.repeat(8)

/** Whether `inner` lies wholly inside `outer`, to the subpixel. */
function within(inner: Element, outer: Element) {
  const a = inner.getBoundingClientRect()
  const b = outer.getBoundingClientRect()
  return (
    a.left >= b.left - 0.5 &&
    a.right <= b.right + 0.5 &&
    a.top >= b.top - 0.5 &&
    a.bottom <= b.bottom + 0.5
  )
}

describe('dialog', () => {
  describe('semantics', () => {
    it('renders a dialog named by its title', () => {
      const view = setup()
      const dialog = view.getByRole('dialog')
      expect(dialog.getAttribute('aria-labelledby')).toBe(
        view.getByText('Headline').id,
      )
    })

    it('renders nothing until it is open', () => {
      const view = render(
        <Dialog>
          <Button>Open</Button>
          <Dialog.Content>
            <Dialog.Title>Headline</Dialog.Title>
          </Dialog.Content>
        </Dialog>,
      )
      expect(view.queryByRole('dialog')).toBeNull()
      expect(view.getByRole('button', { name: 'Open' })).not.toBeNull()
    })

    it('opens from its trigger', async () => {
      const view = render(
        <Dialog>
          <Button>Open</Button>
          <Dialog.Content>
            <Dialog.Title>Headline</Dialog.Title>
          </Dialog.Content>
        </Dialog>,
      )
      fireEvent.click(view.getByRole('button', { name: 'Open' }))
      await waitFor(() => {
        expect(view.getByRole('dialog')).not.toBeNull()
      })
    })

    // An alert dialog interrupts with something to answer, and a screen
    // reader announces it rather than waiting to be asked.
    it('takes the alert dialog role when asked', () => {
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content role="alertdialog">
            <Dialog.Title>Headline</Dialog.Title>
          </Dialog.Content>
        </Dialog>,
      )
      expect(view.getByRole('alertdialog')).not.toBeNull()
      expect(view.queryByRole('dialog')).toBeNull()
    })

    // An alert dialog's body is the message it interrupts with, so the
    // dialog is described by it, and a screen reader reads it with the title.
    describe('the description', () => {
      it('describes an alert dialog by its body', () => {
        const view = setup({}, { role: 'alertdialog' })
        const dialog = view.getByRole('alertdialog')
        const body = view.getByText('Supporting line')

        expect(body.id).not.toBe('')
        expect(dialog.getAttribute('aria-describedby')).toBe(body.id)
        expect(dialog).toHaveAccessibleDescription('Supporting line')
      })

      it("points at the body's own id", () => {
        const view = render(
          <Dialog defaultOpen>
            <Button>Open</Button>
            <Dialog.Content role="alertdialog">
              <Dialog.Title>Headline</Dialog.Title>
              <Dialog.Body id="message">Supporting line</Dialog.Body>
            </Dialog.Content>
          </Dialog>,
        )

        expect(
          view.getByRole('alertdialog').getAttribute('aria-describedby'),
        ).toBe('message')
      })

      it("keeps a call site's own description", () => {
        const view = render(
          <Dialog defaultOpen>
            <Button>Open</Button>
            <Dialog.Content aria-describedby="label" role="alertdialog">
              <Dialog.Title>Headline</Dialog.Title>
              <p id="label">Label</p>
              <Dialog.Body>Supporting line</Dialog.Body>
            </Dialog.Content>
          </Dialog>,
        )
        const dialog = view.getByRole('alertdialog')

        expect(dialog.getAttribute('aria-describedby')).toBe('label')
        expect(dialog).toHaveAccessibleDescription('Label')
      })

      // A default-role dialog may hold a form or a long document, which is
      // not one message to read out, so neither it nor its body says so.
      it('leaves a dialog of the default role undescribed', () => {
        const view = setup()

        expect(view.getByRole('dialog').hasAttribute('aria-describedby')).toBe(
          false,
        )
        expect(view.getByText('Supporting line').hasAttribute('id')).toBe(false)
      })

      it('leaves an alert dialog with no body undescribed', () => {
        const view = alert({})

        expect(
          view.getByRole('alertdialog').hasAttribute('aria-describedby'),
        ).toBe(false)
      })

      it('drops the description when the body goes', () => {
        const view = render(alertWithBody(true))
        const dialog = view.getByRole('alertdialog')
        expect(dialog.hasAttribute('aria-describedby')).toBe(true)

        view.rerender(alertWithBody(false))

        expect(dialog.hasAttribute('aria-describedby')).toBe(false)
      })
    })
  })

  describe('dismissal', () => {
    it('closes from any slot="close" button, wherever it sits', async () => {
      const view = setup()
      fireEvent.click(view.getByRole('button', { name: 'Cancel' }))
      await waitFor(() => {
        expect(view.queryByRole('dialog')).toBeNull()
      })
    })

    it('closes on Escape', async () => {
      const view = setup()
      fireEvent.keyDown(view.getByRole('dialog'), { key: 'Escape' })
      await waitFor(() => {
        expect(view.queryByRole('dialog')).toBeNull()
      })
    })

    // The press every case below uses, shown closing a dialog that allows it,
    // so a dialog those cases find still open was held open and was not
    // simply missed.
    it('closes on a press on the scrim', async () => {
      const view = setup()
      await pressScrim(view.getByRole('dialog'))

      expect(view.queryByRole('dialog')).toBeNull()
    })

    // React Aria keeps the two ways out on two props: `isDismissable` is a
    // press on the scrim, `isKeyboardDismissDisabled` is Escape. The stories
    // once paired an alert dialog with the first alone, which left Escape
    // closing a question that had to be answered.
    describe('an alert dialog, which has to be answered', () => {
      it('stays open on Escape with keyboard dismissal off', async () => {
        const view = alert({
          isDismissable: false,
          isKeyboardDismissDisabled: true,
        })
        await pressEscape(view.getByRole('alertdialog'))

        expect(view.getByRole('alertdialog')).not.toBeNull()
      })

      it('stays open on a press on the scrim', async () => {
        const view = alert({
          isDismissable: false,
          isKeyboardDismissDisabled: true,
        })
        await pressScrim(view.getByRole('alertdialog'))

        expect(view.getByRole('alertdialog')).not.toBeNull()
      })

      it('closes from one of its own actions', async () => {
        const view = alert({
          isDismissable: false,
          isKeyboardDismissDisabled: true,
        })
        await dismissWith(() => {
          fireEvent.click(view.getByRole('button', { name: 'Confirm' }))
        })

        expect(view.queryByRole('alertdialog')).toBeNull()
      })

      // The control for the Escape case above, and the reason the stories
      // pass both props: `isDismissable` says nothing about Escape.
      it('still closes on Escape with isDismissable={false} alone', async () => {
        const view = alert({ isDismissable: false })
        await pressEscape(view.getByRole('alertdialog'))

        expect(view.queryByRole('alertdialog')).toBeNull()
      })
    })

    it('does not close on its own when controlled', async () => {
      const onOpenChange = vi.fn<(open: boolean) => void>()
      const view = setup({ isOpen: true, onOpenChange })
      fireEvent.click(view.getByRole('button', { name: 'Cancel' }))
      await waitFor(() => {
        expect(onOpenChange).toHaveBeenCalledWith(false)
      })
      expect(view.getByRole('dialog')).not.toBeNull()
    })
  })

  // A dialog nothing on the page opens, such as one a route shows, is the
  // content part on its own, holding the open state the trigger would have.
  // Kanso's Dialog page: focus moves into the dialog as it opens, to Cancel,
  // and never to a destructive action; it stays inside while the dialog is
  // open, and goes back to what opened it. See src/overlay/initial-focus.ts.
  describe('focus', () => {
    it('moves to Cancel as an alert dialog opens', () => {
      const view = question(
        <>
          <Button slot="close" variant="text">
            Cancel
          </Button>
          <Button variant="critical">Delete</Button>
        </>,
      )

      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Cancel' }),
      )
    })

    // Written the other way round, the destructive action is first in the
    // footer and is still passed over.
    it('passes over a destructive action written first', () => {
      const view = question(
        <>
          <Button variant="critical">Delete</Button>
          <Button slot="close" variant="text">
            Cancel
          </Button>
        </>,
      )

      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Cancel' }),
      )
    })

    // With nothing else to take it, the dialog itself is focused, as React
    // Aria does, rather than the action.
    it('never moves to a destructive action', async () => {
      const view = question(<Button variant="critical">Delete</Button>)
      const dialog = view.getByRole('alertdialog')

      await waitFor(() => {
        expect(document.activeElement).toBe(dialog)
      })
    })

    it('moves to the first control in the body of a dialog', () => {
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Headline</Dialog.Title>
              <IconButton aria-label="Close" slot="close">
                ×
              </IconButton>
            </Dialog.Header>
            <Dialog.Body>
              <input aria-label="Field" />
            </Dialog.Body>
            <Dialog.Footer>
              <Button slot="close">Cancel</Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog>,
      )

      expect(document.activeElement).toBe(
        view.getByRole('textbox', { name: 'Field' }),
      )
    })

    // A body's first control far down a long text is out of view as the
    // dialog opens, and focus there would be hidden, which WCAG 2.4.11 rules
    // out; scrolling to it would skip the text. Focus goes on to the footer,
    // and the body stays at its top.
    it('passes over a body control the body does not show', async () => {
      await page.viewport(1024, 768)
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Headline</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body data-testid="body">
              {LONG_BODY}
              <a href="#first">First item</a>
            </Dialog.Body>
            <Dialog.Footer>
              <Button slot="close">Cancel</Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog>,
      )
      containerOf(view.getByRole('dialog'))

      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Cancel' }),
      )
      expect(view.getByTestId('body').scrollTop).toBe(0)

      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    it("leaves a call site's own autoFocus where it is", () => {
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content>
            <Dialog.Title>Headline</Dialog.Title>
            <Dialog.Body>
              <input aria-label="First field" />
              {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the case under test */}
              <input aria-label="Second field" autoFocus />
            </Dialog.Body>
          </Dialog.Content>
        </Dialog>,
      )

      expect(document.activeElement).toBe(
        view.getByRole('textbox', { name: 'Second field' }),
      )
    })

    it('keeps Tab inside, and goes back to the opener as it closes', async () => {
      const view = render(
        <Dialog>
          <Button>Open</Button>
          <Dialog.Content role="alertdialog">
            <Dialog.Title>Skip this item?</Dialog.Title>
            <Dialog.Body>
              It shows as skipped. You can add it later.
            </Dialog.Body>
            <Dialog.Footer>
              <Button slot="close" variant="text">
                Cancel
              </Button>
              <Button slot="close">Skip item</Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog>,
      )
      const opener = view.getByRole('button', { name: 'Open' })
      opener.focus()
      await userEvent.keyboard('{Enter}')
      const cancel = await view.findByRole('button', { name: 'Cancel' })
      expect(document.activeElement).toBe(cancel)

      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Skip item' }),
      )
      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(cancel)
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Skip item' }),
      )

      await userEvent.keyboard('{Escape}')
      await waitFor(() => {
        expect(view.queryByRole('alertdialog')).toBeNull()
        expect(document.activeElement).toBe(opener)
      })
    })
  })

  describe('without a trigger', () => {
    it('opens from isOpen, named by its title', () => {
      const view = standalone({ isOpen: true })

      expect(view.getByRole('dialog').getAttribute('aria-labelledby')).toBe(
        view.getByText('Headline').id,
      )
    })

    it('renders nothing while isOpen is false', () => {
      expect(standalone({ isOpen: false }).queryByRole('dialog')).toBeNull()
    })

    // Controlled, as through `Dialog`: closing reports it, and nothing moves
    // until the prop comes back different.
    it('reports a close from a slot="close" button to onOpenChange', async () => {
      const onOpenChange = vi.fn<(isOpen: boolean) => void>()
      const view = standalone({ isOpen: true, onOpenChange })

      fireEvent.click(view.getByRole('button', { name: 'Cancel' }))
      await waitFor(() => {
        expect(onOpenChange).toHaveBeenCalledWith(false)
      })
      expect(view.getByRole('dialog')).not.toBeNull()
    })

    it('closes itself when it keeps its own state', async () => {
      const view = standalone({ defaultOpen: true })

      fireEvent.keyDown(view.getByRole('dialog'), { key: 'Escape' })
      await waitFor(() => {
        expect(view.queryByRole('dialog')).toBeNull()
      })
    })

    // `Dialog` with no button inside it warns that React Aria's press
    // responder found nothing to press, which leaving it out is for.
    it('warns about nothing', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      try {
        // Open, so a quiet console is one that rendered the whole dialog.
        expect(standalone({ isOpen: true }).getByRole('dialog')).not.toBeNull()
        expect(warn).not.toHaveBeenCalled()
      } finally {
        warn.mockRestore()
      }
    })
  })

  describe('appearance', () => {
    it("draws the container on Kanso's surface", () => {
      const view = setup()
      expect(
        hasClasses(containerOf(view.getByRole('dialog')), CLASSES.surface),
      ).toBe(true)
    })

    // Kanso's highest shadow, for what sits over the scrim.
    it('lifts the container on shadow 3', () => {
      const view = setup()
      expect(
        hasClasses(containerOf(view.getByRole('dialog')), CLASSES.shadow3),
      ).toBe(true)
    })

    // The question in ink, in the voice face at 26/32 and weight 300.
    it('sets the title in the voice face at 26/32', async () => {
      await page.viewport(1024, 768)
      const view = setup()
      const title = view.getByText('Headline')
      const style = getComputedStyle(title)

      expect(hasClasses(title, CLASSES.title)).toBe(true)
      expect(style.fontSize).toBe('26px')
      expect(style.lineHeight).toBe('32px')
      expect(style.fontWeight).toBe('300')
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    // Kanso's dialog rises 16px as it fades in, over 300ms on the entering
    // curve, and under reduced motion only fades: the rise the keyframes
    // read is zero there, while the fade keeps its duration.
    it('rises as it fades in, and only fades under reduced motion', () => {
      const view = setup()
      const container = containerOf(view.getByRole('dialog'))
      const style = getComputedStyle(container)

      expect(style.animationDuration).toBe('0.3s')
      expect(style.animationTimingFunction).toBe(
        'cubic-bezier(0.05, 0.7, 0.1, 1)',
      )
      const rise = reducedMotionOf(container, '--dialog-rise')
      expect(rise.reduced).toBe('0px')
      // The token, which StyleX writes as a variable of its own.
      expect(rise.resting).toMatch(/^var\(--/u)
    })

    it('lays a scrim behind the container', () => {
      const view = setup()
      const scrim = scrimOf(containerOf(view.getByRole('dialog')))
      expect(hasClasses(scrim, CLASSES.scrim)).toBe(true)
    })

    // Each dims what is behind it, so the first dialog is set back behind the
    // second as the page is behind the first — see `scrim` in
    // src/styles/overlay.ts. The second is opened by a press, since two
    // dialogs opening on the same render would portal it beneath the first.
    it('lays a scrim of its own behind a dialog opened over another', async () => {
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content>
            <Dialog.Title>Headline</Dialog.Title>
            <Dialog.Body>
              <Dialog>
                <Button>Open second dialog</Button>
                <Dialog.Content role="alertdialog">
                  <Dialog.Title>Second headline</Dialog.Title>
                </Dialog.Content>
              </Dialog>
            </Dialog.Body>
          </Dialog.Content>
        </Dialog>,
      )
      fireEvent.click(view.getByRole('button', { name: 'Open second dialog' }))
      const second = await view.findByRole('alertdialog')
      const first = view.getByRole('dialog', { hidden: true })
      const scrims = [first, second].map((dialog) =>
        scrimOf(containerOf(dialog)),
      )
      expect(scrims[0]).not.toBe(scrims[1])
      for (const scrim of scrims) {
        expect(hasClasses(scrim, CLASSES.scrim)).toBe(true)
      }
    })

    it('sets the body in ink-muted at 15/22', () => {
      const view = setup()
      const body = view.getByText('Supporting line')
      expect(hasClasses(body, CLASSES.body)).toBe(true)
      expect(getComputedStyle(body).fontSize).toBe('15px')
      expect(getComputedStyle(body).lineHeight).toBe('22px')
    })
  })

  describe('presentation', () => {
    afterEach(async () => {
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    // Kanso's dialog: a 28px corner, between 280 and 400 wide, centred over
    // the scrim with 16 of room around it.
    it('is the centred dialog above the medium breakpoint', async () => {
      await page.viewport(1024, 768)
      const view = setup()
      const container = containerOf(view.getByRole('dialog'))
      const style = getComputedStyle(container)

      expect(style.borderTopLeftRadius).toBe('28px')
      expect(style.maxWidth).toBe('400px')
      expect(style.minWidth).toBe('280px')
      // Centred rather than pinned to an edge, and at its widest.
      const room = scrimOf(container).getBoundingClientRect()
      const box = container.getBoundingClientRect()
      expect(box.width).toBe(400)
      expect(Math.round(box.left - room.left)).toBe(
        Math.round(room.right - box.right),
      )
    })

    // The page's full-screen dialog: square, filling the window.
    it('is a full-screen dialog below it', async () => {
      await page.viewport(375, 812)
      const view = setup()
      const container = containerOf(view.getByRole('dialog'))
      const style = getComputedStyle(container)

      const room = scrimOf(container).getBoundingClientRect()
      expect(style.borderTopLeftRadius).toBe('0px')
      // The scrim is the window, and the dialog fills it.
      expect(container.getBoundingClientRect().width).toBe(room.width)
      expect(container.getBoundingClientRect().height).toBe(room.height)
    })

    // An alert dialog is a question rather than a task, and the page keeps
    // the full-screen dialog for tasks: on a phone it stays the basic dialog,
    // rounded, centred, and only as tall as what it holds.
    it('keeps an alert dialog the basic dialog below it', async () => {
      await page.viewport(375, 812)
      const view = setup({}, { role: 'alertdialog' })
      const container = containerOf(view.getByRole('alertdialog'))
      const room = scrimOf(container).getBoundingClientRect()
      const box = container.getBoundingClientRect()

      expect(getComputedStyle(container).borderTopLeftRadius).toBe('28px')
      // The scrim's 16 of room either side, and centred top to bottom.
      expect(box.width).toBe(room.width - 32)
      expect(Math.round(box.top - room.top)).toBe(
        Math.round(room.bottom - box.bottom),
      )
      expect(box.height).toBeLessThan(room.height - 32)
    })

    // The basic presentation an alert dialog keeps is restated rather than
    // shared, so this compares it whole with what any dialog draws above the
    // breakpoint: a value changed in one and not the other fails here.
    it('draws an alert dialog below it as any dialog above it', async () => {
      await page.viewport(1024, 768)
      const wide = setup()
      const above = presentationOf(wide, 'dialog')
      wide.unmount()

      await page.viewport(375, 812)
      const below = presentationOf(
        setup({}, { role: 'alertdialog' }),
        'alertdialog',
      )

      expect(below).toEqual(above)
    })

    // Only the alert role leaves the pairing: one asked for by name stays a
    // full-screen dialog, header bar and all.
    it('still fills the window with role="dialog" named', async () => {
      await page.viewport(375, 812)
      const view = setup({}, { role: 'dialog' })
      const container = containerOf(view.getByRole('dialog'))
      const room = scrimOf(container).getBoundingClientRect()

      expect(container.getBoundingClientRect().height).toBe(room.height)
      expect(partsOf(view).header.getBoundingClientRect().height).toBe(56)
    })
  })

  // The page's full-screen dialog has no action bar: its header leads with
  // the close button, follows it with the headline, and ends in the
  // confirming action as a text button. Every case here renders the close
  // button after the headline, as a call site writes it for the basic
  // dialog, where it trails.
  describe('the full-screen header', () => {
    afterEach(async () => {
      document.documentElement.removeAttribute('dir')
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    it('leads with the close button and ends in the actions', async () => {
      await page.viewport(375, 812)
      const view = setup()
      const { action, close, title } = rowOf(view)
      const { header } = partsOf(view)

      expect(header.contains(action)).toBe(true)
      expect(close.getBoundingClientRect().right).toBeLessThanOrEqual(
        title.getBoundingClientRect().left,
      )
      expect(title.getBoundingClientRect().right).toBeLessThanOrEqual(
        action.getBoundingClientRect().left,
      )
      // The action at the header's trailing edge, inside its padding.
      expect(
        header.getBoundingClientRect().right -
          action.getBoundingClientRect().right,
      ).toBe(24)
    })

    // Tab reaches them in the order they are drawn, and both before the
    // body, which is where the action now is rather than after it.
    it('puts the actions after the close button and before the body', async () => {
      await page.viewport(375, 812)
      const view = setup()
      const { action, close } = rowOf(view)
      const { body } = partsOf(view)

      expect(
        close.compareDocumentPosition(action) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(
        action.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })

    // No bar below: the body runs to the container's bottom edge.
    it('draws nothing below the body', async () => {
      await page.viewport(375, 812)
      const view = setup()
      const container = containerOf(view.getByRole('dialog'))
      const { body } = partsOf(view)

      expect(body.getBoundingClientRect().bottom).toBe(
        container.getBoundingClientRect().bottom,
      )
    })

    it('mirrors in a right-to-left page', async () => {
      await page.viewport(375, 812)
      document.documentElement.setAttribute('dir', 'rtl')
      const { action, close, title } = rowOf(setup())

      expect(close.getBoundingClientRect().left).toBeGreaterThanOrEqual(
        title.getBoundingClientRect().right,
      )
      expect(title.getBoundingClientRect().left).toBeGreaterThanOrEqual(
        action.getBoundingClientRect().right,
      )
    })

    // Above the breakpoint the dialog is the basic one, and an alert dialog
    // is the basic one at every width: the close button trails the headline
    // and the actions are below the body, where the call site wrote them.
    it.each([
      ['a dialog above the breakpoint', 'dialog', 1024],
      ['an alert dialog on a phone', 'alertdialog', 375],
    ] as const)('leaves %s as written', async (_dialog, role, width) => {
      await page.viewport(width, 768)
      const view = setup({}, { role })
      const { action, close, title } = rowOf(view, role)
      const { body, header } = partsOf(view)

      expect(header.contains(action)).toBe(false)
      expect(title.getBoundingClientRect().right).toBeLessThanOrEqual(
        close.getBoundingClientRect().left,
      )
      expect(action.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        body.getBoundingClientRect().bottom,
      )
    })

    // With no header to take them, the actions keep their bar on the
    // window's bottom edge.
    it('keeps the action bar in a dialog with no header', async () => {
      await page.viewport(375, 812)
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content aria-label="Label">
            <Dialog.Body>Supporting line</Dialog.Body>
            <Dialog.Footer>
              <Button slot="close">Cancel</Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog>,
      )
      const container = containerOf(view.getByRole('dialog'))
      const footer = parentOf(view.getByRole('button', { name: 'Cancel' }))

      expect(footer.getBoundingClientRect().height).toBe(56)
      expect(getComputedStyle(footer).borderTopStyle).toBe('solid')
      expect(footer.getBoundingClientRect().bottom).toBe(
        container.getBoundingClientRect().bottom,
      )
    })

    // Crossing the breakpoint moves the actions between the two places.
    it('moves the actions back below the body when the window widens', async () => {
      await page.viewport(375, 812)
      const view = setup()
      rowOf(view)
      expect(partsOf(view).header.contains(partsOf(view).footer)).toBe(true)

      await page.viewport(1024, 768)

      await waitFor(() => {
        const { footer, header } = partsOf(view)
        expect(header.contains(footer)).toBe(false)
      })
    })
  })

  // The body is the one part that scrolls: a body longer than the room
  // leaves the header and the actions where they are, and the rest of the
  // text a scroll away rather than clipped past the container's edge.
  describe('a body longer than the room', () => {
    afterEach(async () => {
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    it.each([
      { height: 768, name: 'the basic dialog', width: 1024 },
      { height: 812, name: 'the full-screen dialog', width: 375 },
    ])(
      'scrolls the body of $name and keeps its actions on screen',
      async ({ height, width }) => {
        await page.viewport(width, height)
        const { body, cancel } = longDialog()

        expect(body.scrollHeight).toBeGreaterThan(body.clientHeight)
        body.scrollTop = 200
        expect(body.scrollTop).toBe(200)
        // A tab stop while it scrolls, so a keyboard can scroll it too.
        expect(body.tabIndex).toBe(0)
        expect(cancel.getBoundingClientRect().bottom).toBeLessThanOrEqual(
          window.innerHeight,
        )
      },
    )

    it("keeps a call site's own tabIndex on a body that scrolls", async () => {
      await page.viewport(1024, 768)
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content aria-label="Label">
            <Dialog.Body data-testid="body" tabIndex={-1}>
              {LONG_BODY}
            </Dialog.Body>
          </Dialog.Content>
        </Dialog>,
      )
      containerOf(view.getByRole('dialog'))

      expect(view.getByTestId('body').tabIndex).toBe(-1)
    })

    // A body that shows whole has nothing to scroll, so it is no stop at all.
    it('leaves a body that fits out of the tab order', () => {
      const view = setup()

      expect(view.getByText('Supporting line').hasAttribute('tabindex')).toBe(
        false,
      )
    })

    // While it is a tab stop it is a region named by the title, so a screen
    // reader landing on it says what it is rather than announcing a group.
    it('names a body that scrolls by the title', async () => {
      await page.viewport(1024, 768)
      const { body, view } = longDialog()

      expect(view.getByRole('region', { name: 'Headline' })).toBe(body)
    })

    it("keeps a call site's own label on a body that scrolls", async () => {
      await page.viewport(1024, 768)
      const { body, view } = longDialog({ label: 'Label' })

      expect(view.getByRole('region', { name: 'Label' })).toBe(body)
    })

    // A field inside is how a keyboard reaches the body and scrolls it, so
    // Tab goes from the close button straight to the field, with no stop on
    // the body between them.
    it('makes no stop of a body holding a field', async () => {
      await page.viewport(1024, 768)
      const { body, close, view } = longDialog({ field: true })

      expect(body.hasAttribute('tabindex')).toBe(false)
      expect(body.hasAttribute('role')).toBe(false)
      act(() => {
        close.focus()
      })
      fireEvent.keyDown(close, { key: 'Tab' })
      expect(document.activeElement).toBe(
        view.getByRole('textbox', { name: 'Field' }),
      )
    })

    // A string with nowhere to break wraps, so the body has nothing to scroll
    // sideways and needs no stop for it.
    it('wraps a string with nowhere to break', async () => {
      await page.viewport(360, 700)
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content role="alertdialog">
            <Dialog.Header>
              <Dialog.Title>Headline</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body data-testid="body">
              <p>{LONG_WORD}</p>
            </Dialog.Body>
            <Dialog.Footer>
              <Button slot="close">Confirm</Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog>,
      )
      containerOf(view.getByRole('alertdialog'))
      const body = view.getByTestId('body')

      expect(body.scrollWidth).toBe(body.clientWidth)
      expect(body.hasAttribute('tabindex')).toBe(false)
    })
  })

  describe('layout', () => {
    // The scrim is an element the library renders and the one the centring
    // padding sits on, so it is border-box like every other: nothing about
    // it may depend on a reset the consumer might not have.
    it('draws its scrim border-box', () => {
      const view = alert({})
      const scrim = containerOf(view.getByRole('alertdialog')).parentElement
      if (!(scrim instanceof HTMLElement)) {
        throw new Error('expected the container to sit on the scrim')
      }
      const style = getComputedStyle(scrim)

      expect(style.position).toBe('fixed')
      expect(style.boxSizing).toBe('border-box')
    })

    // Kanso's dialog pads 24 all round, with 16 between the headline and the
    // body and 16 between the body and the actions. Read where the lines land
    // rather than the parts' paddings, which add up to the gaps between them:
    // the paddings once added up to 20 while a test of them passed.
    it("draws Kanso's 24 around the parts and 16 between them", async () => {
      await page.viewport(1024, 768)
      const { body, cancel, container, first, last, title } = gapped(1)
      const line = lineOf(title)

      expect(line.top - container.getBoundingClientRect().top).toBe(24)
      expect(first.getBoundingClientRect().top - line.bottom).toBe(16)
      expect(
        cancel.getBoundingClientRect().top -
          last.getBoundingClientRect().bottom,
      ).toBe(16)
      expect(
        container.getBoundingClientRect().bottom -
          cancel.getBoundingClientRect().bottom,
      ).toBe(24)
      expect(
        body.getBoundingClientRect().left -
          container.getBoundingClientRect().left,
      ).toBe(0)
      expect(
        first.getBoundingClientRect().left -
          container.getBoundingClientRect().left,
      ).toBe(24)
      // Nothing to scroll, so nothing is clipped and no room is kept.
      expect(getComputedStyle(body).overflowY).toBe('visible')
      // The buttons sit at the trailing edge, 8 apart.
      expect(getComputedStyle(parentOf(cancel)).columnGap).toBe('8px')
      expect(
        container.getBoundingClientRect().right -
          cancel.getBoundingClientRect().right,
      ).toBe(24)

      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    // A body that scrolls clips at its own edges, which keep the 16 from the
    // headline's line and from the actions, so scrolled text runs no nearer
    // either; its lines start a focus ring's 4 further in.
    it('clips a scrolling body 16 from the headline and the actions', async () => {
      await page.viewport(1024, 768)
      const { body, cancel, first, last, title } = gapped(60)
      const line = lineOf(title)

      expect(getComputedStyle(body).overflowY).toBe('auto')
      expect(body.getBoundingClientRect().top - line.bottom).toBe(16)
      expect(
        cancel.getBoundingClientRect().top -
          body.getBoundingClientRect().bottom,
      ).toBe(16)
      expect(first.getBoundingClientRect().top - line.bottom).toBe(20)
      body.scrollTop = body.scrollHeight
      expect(
        cancel.getBoundingClientRect().top -
          last.getBoundingClientRect().bottom,
      ).toBe(20)

      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    // A dialog with no header and no footer has no part to carry the ends of
    // the container's 24, so the body carries them itself — the shape a
    // command palette is, which otherwise sat flush against the container's
    // top and bottom edges.
    it('pads the body at both ends when it is the whole dialog', async () => {
      await page.viewport(1024, 768)
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content aria-label="Commands">
            <Dialog.Body>Supporting line</Dialog.Body>
          </Dialog.Content>
        </Dialog>,
      )
      const container = containerOf(view.getByRole('dialog'))
      const body = view.getByText('Supporting line')

      expect(paddingOf(body)).toEqual({
        bottom: '24px',
        left: '24px',
        right: '24px',
        top: '24px',
      })
      // And the padding is the container's own, not room around it.
      expect(
        body.getBoundingClientRect().top -
          container.getBoundingClientRect().top,
      ).toBe(0)

      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    // Full screen, the header is the page's 56dp bar over a divider, and the
    // actions are drawn in it rather than in a bar of their own.
    it('draws a 56 header holding the actions full screen', async () => {
      await page.viewport(375, 812)
      const view = setup()
      containerOf(view.getByRole('dialog'))
      const { footer, header } = partsOf(view)

      expect(header.getBoundingClientRect().height).toBe(56)
      expect(getComputedStyle(header).borderBottomStyle).toBe('solid')
      expect(header.contains(footer)).toBe(true)
      expect(getComputedStyle(footer).borderTopStyle).toBe('none')

      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    // The headline's line is 32 and a close button's 40, so the button set
    // the row and the headline, centred in it, sat 28 below the top and 20
    // above the body. Without a button it measured 24 and 16, which is the
    // page's. Read where the text's line lands rather than the parts'
    // paddings, which is what moved.
    it.each([
      ['a dialog', 'dialog', 1024],
      ['an alert dialog', 'alertdialog', 1024],
      ['an alert dialog on a phone', 'alertdialog', 375],
    ] as const)(
      'sets the headline 24 below the top and 16 above the body of %s beside a close button',
      async (_dialog, role, width) => {
        await page.viewport(width, 768)
        const { body, container, title } = headed(
          role,
          <IconButton aria-label="Close" slot="close">
            ×
          </IconButton>,
        )
        const line = lineOf(title)

        expect(line.bottom - line.top).toBe(32)
        expect(line.top - container.getBoundingClientRect().top).toBe(24)
        expect(body.getBoundingClientRect().top - line.bottom).toBe(16)
        expect(contentTopOf(body) - line.bottom).toBe(16)

        await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
      },
    )

    it.each([
      ['on its own', null],
      [
        'beside a text button',
        <Button key="done" slot="close" variant="text">
          Done
        </Button>,
      ],
    ])(
      'sets the headline 24 below the top and 16 above the body %s',
      async (_beside, beside) => {
        await page.viewport(1024, 768)
        const { body, container, title } = headed('dialog', beside)
        const line = lineOf(title)

        expect(line.top - container.getBoundingClientRect().top).toBe(24)
        expect(body.getBoundingClientRect().top - line.bottom).toBe(16)

        await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
      },
    )

    // Centred on the headline's line, half the button's extra height above
    // it and half below, rather than on a box taller at one end.
    it("centres a close button on the headline's line", async () => {
      await page.viewport(1024, 768)
      const { title, view } = headed(
        'dialog',
        <IconButton aria-label="Close" slot="close">
          ×
        </IconButton>,
      )
      const line = lineOf(title)
      const close = view.getByRole('button', { name: 'Close' })
      const box = close.getBoundingClientRect()

      expect(box.top + box.height / 2).toBe((line.top + line.bottom) / 2)

      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    // The reach is the header's: a headline set straight in the content has
    // no padding it was given back from.
    it('lets a headline outside a header reach nowhere', async () => {
      await page.viewport(1024, 768)
      const view = render(alertWithBody(true))
      const title = view.getByText('Headline')

      expect(paddingOf(title).top).toBe('0px')
      expect(paddingOf(title).bottom).toBe('0px')

      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    // Full screen the 56dp bar already holds a close button, so the header
    // keeps its 4 and the headline reaches nowhere: a headline that wraps
    // grows the bar by its lines alone.
    it('lets the headline reach nowhere full screen', async () => {
      await page.viewport(375, 812)
      const view = setup()
      containerOf(view.getByRole('dialog'))
      const { header } = partsOf(view)
      const title = view.getByText('Headline')

      expect(paddingOf(title).top).toBe('0px')
      expect(paddingOf(title).bottom).toBe('0px')
      expect(paddingOf(header).top).toBe('4px')

      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    // A dialog opened from a header is a dialog of its own, outside any
    // header until it lays one out.
    it('lets a headline in a dialog opened from a header reach nowhere', async () => {
      await page.viewport(1024, 768)
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Headline</Dialog.Title>
              <Dialog defaultOpen>
                <IconButton aria-label="More">+</IconButton>
                <Dialog.Content role="alertdialog">
                  <Dialog.Title>Second headline</Dialog.Title>
                  <Dialog.Body>Supporting line</Dialog.Body>
                </Dialog.Content>
              </Dialog>
            </Dialog.Header>
          </Dialog.Content>
        </Dialog>,
      )
      const title = view.getByText('Second headline')

      expect(paddingOf(title).top).toBe('0px')
      expect(paddingOf(view.getByText('Headline')).top).toBe('4px')

      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    // Full screen the header has no padding under its divider, so the body
    // carries the 24 there that its sides already have; its first line sat
    // against the divider before. Above the breakpoint the header carries
    // the gap instead, and `insets the parts by the page's paddings` pins
    // the body at none.
    it('pads the body 24 below the header full screen', async () => {
      await page.viewport(375, 812)
      const view = setup()
      containerOf(view.getByRole('dialog'))
      const { body, header } = partsOf(view)

      expect(paddingOf(body).top).toBe('24px')
      // The body's own padding, starting at the divider rather than below it.
      expect(
        body.getBoundingClientRect().top -
          header.getBoundingClientRect().bottom,
      ).toBe(0)

      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })
  })

  // The header and footer are sized for a one-line headline and a row of two
  // short actions. Each case here is content that runs past that on a phone,
  // which the container's `overflow: hidden` used to clip without a trace.
  describe('content longer than the bars', () => {
    afterEach(async () => {
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    // A third action on a phone used to push the first past the container's
    // start edge, where it was cut to the end of its label.
    it('wraps actions that do not fit onto another row', async () => {
      await page.viewport(360, 700)
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content role="alertdialog">
            <Dialog.Header>
              <Dialog.Title>Headline</Dialog.Title>
            </Dialog.Header>
            <Dialog.Footer>
              <Button slot="close" variant="text">
                First action
              </Button>
              <Button slot="close" variant="text">
                Second action
              </Button>
              <Button slot="close" variant="text">
                Third action
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog>,
      )
      const container = containerOf(view.getByRole('alertdialog'))
      const actions = ['First action', 'Second action', 'Third action'].map(
        (name) => view.getByRole('button', { name }),
      )

      for (const action of actions) {
        expect(within(action, container)).toBe(true)
      }
      // On two rows rather than squeezed onto one, and still at the
      // trailing edge: the last action ends where a lone one would.
      const [first, , third] = actions.map((action) =>
        action.getBoundingClientRect(),
      )
      expect(third.top).toBeGreaterThan(first.top)
      expect(container.getBoundingClientRect().right - third.right).toBe(24)
    })

    // The headline is the part that gives way, so the close button keeps its
    // size and stays on screen.
    it.each(['dialog', 'alertdialog'] as const)(
      'breaks one long word in the title of a %s',
      async (role) => {
        await page.viewport(360, 700)
        const { close, container, title } = titled(LONG_WORD, role)

        expect(within(title, container)).toBe(true)
        expect(within(close, container)).toBe(true)
        expect(close.getBoundingClientRect().right).toBeLessThanOrEqual(
          window.innerWidth,
        )
        expect(close.getBoundingClientRect().width).toBe(
          close.getBoundingClientRect().height,
        )
      },
    )

    // Full screen the header was a fixed 56, so a headline of three lines
    // overflowed it both ways and started above the top of the window. The
    // headline is long enough to take more than two lines in any face: the
    // line count comes from the runner's fonts, and a shorter one took three
    // here and two on CI, where two lines exactly fill the old 56.
    it('grows the full-screen header with a headline of several lines', async () => {
      await page.viewport(375, 812)
      const { header, title } = titled(
        'Headline that runs on for long enough to take several lines, and then a good many more words after that',
        'dialog',
      )
      const box = header.getBoundingClientRect()
      const text = title.getBoundingClientRect()

      expect(text.height).toBeGreaterThan(56)
      expect(text.top).toBeGreaterThanOrEqual(box.top)
      expect(text.bottom).toBeLessThanOrEqual(box.bottom)
    })

    // Likewise an action whose label wraps, which met the divider over a
    // fixed 56 action bar.
    it('grows the full-screen action bar with an action of two lines', async () => {
      await page.viewport(375, 812)
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content aria-label="Label">
            <Dialog.Body>Supporting line</Dialog.Body>
            <Dialog.Footer>
              <Button slot="close">
                Action with a label long enough to run onto a second line
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog>,
      )
      containerOf(view.getByRole('dialog'))
      const action = view.getByRole('button', { name: /^Action/ })
      const bar = parentOf(action).getBoundingClientRect()
      const box = action.getBoundingClientRect()

      expect(box.height).toBeGreaterThan(40)
      // Clear of the divider, which is the bar's 1px top border, by the
      // bar's own 4 of padding.
      expect(box.top - bar.top).toBeGreaterThanOrEqual(5)
      expect(bar.bottom - box.bottom).toBeGreaterThanOrEqual(4)
    })
  })
})
