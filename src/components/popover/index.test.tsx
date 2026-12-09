import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { createPortal } from 'react-dom'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import Popover from '.'
import { loadMessages } from '../../i18n'
import { I18nProvider } from '../../i18n/provider'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import { colors, radii, typography } from '../../tokens/design.tokens.stylex'
import Button from '../button'
import Dialog from '../dialog'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for without
// depending on the browser having applied a rule these tests are the first
// thing to use — see chip/index.test.tsx for the flake behind this.
// A frame holding the trigger in the middle of the page, so either inline
// side has room for the panel.
const frameStyles = stylex.create({
  // A trigger at the foot of the viewport, with no room under it.
  atBottom: {
    paddingBlockStart: 'calc(100vh - 48px)',
  },
  centred: {
    display: 'flex',
    justifyContent: 'center',
    paddingBlock: 160,
  },
})

const probeStyles = stylex.create({
  body: { fontSize: typography.bodyMediumSize },
  corner: { borderRadius: radii.md },
  subhead: { fontSize: typography.titleSmallSize },
  supporting: { color: colors.onSurfaceVariant },
  surface: { backgroundColor: colors.surfaceContainer },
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
  corner: classesOf(stylex.props(probeStyles.corner)),
  subhead: classesOf(stylex.props(probeStyles.subhead)),
  supporting: classesOf(stylex.props(probeStyles.supporting)),
  surface: classesOf(stylex.props(probeStyles.surface)),
}

// The gap `Popover.Content` puts between the anchor and the panel when the
// call site names none.
/** A pressed popover that starts closed, for a test that opens it. */
function closedPopover(props: Partial<Parameters<typeof Popover>[0]> = {}) {
  return render(
    <Popover {...props}>
      <Button>Open</Button>
      <Popover.Content>
        <Popover.Title>Headline</Popover.Title>
        <Button slot="close">Close</Button>
      </Popover.Content>
    </Popover>,
  )
}

const DEFAULT_SIDE_OFFSET = 8

/**
 * Focus as a keyboard brings it, which is what React Aria reads to decide a
 * keyboard is in use.
 */
function focusByKeyboard(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  act(() => {
    element.focus()
  })
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

/** The same popover, opened by a pointer resting on its trigger. */
function hovered(props: Partial<Parameters<typeof Popover>[0]> = {}) {
  const view = render(
    <Popover trigger="hover" {...props}>
      <Button>Open</Button>
      <Popover.Content>
        <Popover.Title>Headline</Popover.Title>
        <Popover.Description>Supporting line</Popover.Description>
        <Button>Action</Button>
      </Popover.Content>
    </Popover>,
  )
  return { ...view, trigger: view.getByRole('button', { name: 'Open' }) }
}

/**
 * Opens a pressed popover the way a keyboard does: the trigger focused, then
 * Enter, which React Aria answers on the key's release.
 */
async function openByKeyboard(view: ReturnType<typeof render>) {
  const trigger = view.getByRole('button', { name: 'Open' })
  focusByKeyboard(trigger)
  fireEvent.keyDown(trigger, { key: 'Enter' })
  fireEvent.keyUp(trigger, { key: 'Enter' })
  await view.findByRole('dialog')
  // The panel takes focus in an effect after it mounts.
  await waitFor(() => {
    expect(view.getByRole('dialog').contains(document.activeElement)).toBe(true)
  })
}

/**
 * A pressed popover between two buttons of the page, which is what Tab
 * leaving the panel has to land on.
 */
function pageAround(props: Partial<Parameters<typeof Popover>[0]> = {}) {
  return render(
    <>
      <Button>Before</Button>
      <Popover {...props}>
        <Button>Open</Button>
        <Popover.Content>
          <Popover.Title>Headline</Popover.Title>
          <Button>Action</Button>
        </Popover.Content>
      </Popover>
      <Button>After</Button>
    </>,
  )
}

// How far an arrow's point reaches past the panel's edge, which the panel
// moves out by — see ARROW_REACH in the component.
const ARROW_REACH = 9

/** The arrow React Aria positions, a direct child of the panel. */
function arrowOf(panel: HTMLElement) {
  return panel.querySelector<HTMLElement>(':scope > [data-placement]')
}

/**
 * The positioned panel around the element with the dialog role. React Aria
 * places, sizes and marks the panel; the dialog inside it carries the role
 * and the name.
 */
function panelOf(dialog: HTMLElement) {
  const panel = dialog.parentElement
  if (!panel) {
    throw new Error('expected the dialog to sit inside its panel')
  }
  return panel
}

function withArrow(
  side: Parameters<typeof Popover.Content>[0]['side'] = 'bottom',
) {
  return render(
    <div {...stylex.props(frameStyles.centred)}>
      <Popover defaultOpen>
        <Button>Open</Button>
        <Popover.Content arrow side={side}>
          <Popover.Title>Headline</Popover.Title>
        </Popover.Content>
      </Popover>
    </div>,
  )
}

const MOUSE = {
  button: 0,
  isPrimary: true,
  pointerId: 1,
  pointerType: 'mouse',
} as const

/** A button an overlay opened from the panel draws elsewhere in the page. */
function Portalled() {
  return createPortal(<button type="button">Portalled</button>, document.body)
}

/**
 * A mouse pressing `element`: down, up and the click after. A press on a
 * control moves focus to it, which a dispatched event never does, so
 * `focuses` does it between the two, where a real press does.
 *
 * The click counts one, as a mouse's always does. A click with a `detail` of
 * 0 is what React Aria reads as a screen reader's virtual click, and a
 * dialog opened by one is focused only once every running transition on the
 * page has ended, and only if focus has not moved meanwhile — so a mouse
 * press followed by a virtual click, which no browser sends, tied the
 * dialog's focus to how long the trigger took to settle back from its press.
 */
function pressWithMouse(element: Element, { focuses = false } = {}) {
  act(() => {
    fireEvent.pointerDown(element, MOUSE)
    if (focuses && element instanceof HTMLElement) {
      element.focus()
    }
  })
  act(() => {
    fireEvent.pointerUp(element, MOUSE)
    fireEvent.click(element, { ...MOUSE, detail: 1 })
  })
}

/**
 * Lets a close that a press started run its course: a panel that is closing
 * stays on screen until it has gone, so a check made at once reads one that
 * is on its way out as open.
 */
async function settle() {
  for (const animation of document.getAnimations()) {
    animation.finish()
  }
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 100)
    })
  })
}

function setup(props: Partial<Parameters<typeof Popover>[0]> = {}) {
  return render(
    <Popover defaultOpen {...props}>
      <Button>Open</Button>
      <Popover.Content>
        <Popover.Title>Headline</Popover.Title>
        <Popover.Description>Supporting line</Popover.Description>
        <Button slot="close">Close</Button>
      </Popover.Content>
    </Popover>,
  )
}

/** The panel's tabbable controls, in order. */
function tabbablesIn(dialog: HTMLElement) {
  return [
    ...dialog.parentElement!.querySelectorAll<HTMLElement>(
      'button:not([tabindex="-1"]), [tabindex="0"]',
    ),
  ]
}

/**
 * Tab from `element`. What a browser does with the key is its own default
 * action, which a dispatched event never runs — so the tests start from the
 * edge of the panel, where the step out of it is React Aria's to take, and
 * that is what they pin.
 */
function tabFrom(element: Element, shiftKey = false) {
  act(() => {
    if (element instanceof HTMLElement) {
      element.focus()
    }
  })
  fireEvent.keyDown(element, { key: 'Tab', shiftKey })
}

describe('popover', () => {
  describe('semantics', () => {
    // The roles are the reason this wraps React Aria rather than styling a
    // positioned <div>: a dialog announces itself and hands focus back to
    // whatever opened it, and a div does neither.
    it('renders a dialog named by its title', () => {
      const view = setup()

      expect(view.getByRole('dialog').getAttribute('aria-labelledby')).toBe(
        view.getByText('Headline').id,
      )
    })

    it('points the dialog at its description', () => {
      const view = setup()

      expect(view.getByRole('dialog').getAttribute('aria-describedby')).toBe(
        view.getByText('Supporting line').id,
      )
    })

    // The dialog follows the id the description renders, so a call site's
    // own id is the one it points at, in either kind of panel.
    it.each([
      ['non-modal', false],
      ['modal', true],
    ] as const)(
      'points a %s dialog at a description given its own id',
      (_, modal) => {
        const view = render(
          <Popover defaultOpen modal={modal}>
            <Button>Open</Button>
            <Popover.Content>
              <Popover.Title>Headline</Popover.Title>
              <Popover.Description id="own-description">
                Supporting line
              </Popover.Description>
            </Popover.Content>
          </Popover>,
        )

        expect(view.getByRole('dialog').getAttribute('aria-describedby')).toBe(
          'own-description',
        )
        expect(document.getElementById('own-description')).toBe(
          view.getByText('Supporting line'),
        )
      },
    )

    // Each description has an id of its own and adds it, so the dialog is
    // described by both, and unmounting one takes away only its own.
    it.each([
      ['non-modal', false],
      ['modal', true],
    ] as const)(
      'keeps a %s dialog described by the description that remains',
      (_, modal) => {
        const panel = (descriptions: readonly string[]) => (
          <Popover defaultOpen modal={modal}>
            <Button>Open</Button>
            <Popover.Content>
              <Popover.Title>Headline</Popover.Title>
              {descriptions.map((text) => (
                <Popover.Description key={text}>{text}</Popover.Description>
              ))}
            </Popover.Content>
          </Popover>
        )
        const view = render(panel(['First item', 'Second item']))
        const first = view.getByText('First item')
        const second = view.getByText('Second item')
        const describedBy = () =>
          view.getByRole('dialog').getAttribute('aria-describedby')

        expect(first.id).not.toBe('')
        expect(second.id).not.toBe(first.id)
        expect(describedBy()).toBe(`${first.id} ${second.id}`)

        view.rerender(panel(['Second item']))
        expect(describedBy()).toBe(second.id)
        expect(document.getElementById(second.id)).toBe(second)

        view.rerender(panel([]))
        expect(describedBy()).toBeNull()
      },
    )

    it('renders nothing until it is open', () => {
      const view = render(
        <Popover>
          <Button>Open</Button>
          <Popover.Content>
            <Popover.Title>Headline</Popover.Title>
          </Popover.Content>
        </Popover>,
      )

      expect(view.queryByRole('dialog')).toBeNull()
    })

    it('opens from its trigger', async () => {
      const view = render(
        <Popover>
          <Button>Open</Button>
          <Popover.Content>
            <Popover.Title>Headline</Popover.Title>
          </Popover.Content>
        </Popover>,
      )
      fireEvent.click(view.getByRole('button', { name: 'Open' }))

      await waitFor(() => {
        expect(view.getByRole('dialog')).not.toBeNull()
      })
    })

    // Non-modal is the whole difference from Sheet: the page behind stays
    // reachable while the panel is up. A modal popover makes the rest of the
    // page inert — everything but itself — which is what the case below
    // looks for on an element outside it, and what proves this one can find
    // it rather than never finding anything.
    it('leaves the page interactive', () => {
      const view = render(
        <>
          <p>Outside</p>
          <Popover defaultOpen>
            <Button>Open</Button>
            <Popover.Content>
              <Popover.Title>Headline</Popover.Title>
            </Popover.Content>
          </Popover>
        </>,
      )

      expect(
        view.getByText('Outside').closest('[aria-hidden="true"]'),
      ).toBeNull()
    })

    it('makes the page inert when asked to be modal', () => {
      const view = render(
        <>
          <p>Outside</p>
          <Popover defaultOpen modal>
            <Button>Open</Button>
            <Popover.Content>
              <Popover.Title>Headline</Popover.Title>
            </Popover.Content>
          </Popover>
        </>,
      )

      expect(view.getByText('Outside').closest('[inert]')).not.toBeNull()
    })
  })

  describe('dismissal', () => {
    it('closes from a slot="close" button', async () => {
      const view = setup()
      fireEvent.click(view.getByRole('button', { name: 'Close' }))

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

    // A non-modal popover is one React Aria closes on blur alone, so a press
    // on blank page, or on text that takes no focus, left it open.
    it('closes on a press on blank page', async () => {
      const view = setup()
      pressWithMouse(document.body)

      await waitFor(() => {
        expect(view.queryByRole('dialog')).toBeNull()
      })
    })

    it('closes on a press on text outside it that takes no focus', async () => {
      const view = render(
        <>
          <p>Supporting line outside</p>
          <Popover defaultOpen>
            <Button>Open</Button>
            <Popover.Content>
              <Popover.Title>Headline</Popover.Title>
            </Popover.Content>
          </Popover>
        </>,
      )
      pressWithMouse(view.getByText('Supporting line outside'))

      await waitFor(() => {
        expect(view.queryByRole('dialog')).toBeNull()
      })
    })

    it('stays open on a press inside it', async () => {
      const view = setup()
      pressWithMouse(view.getByText('Supporting line'))
      await settle()

      expect(view.queryByRole('dialog')).not.toBeNull()
    })

    // What an overlay opened from the panel draws is elsewhere in the
    // document but within the panel's tree, and a press there is within it.
    it('stays open on a press in what it opened elsewhere in the page', async () => {
      const view = render(
        <Popover defaultOpen>
          <Button>Open</Button>
          <Popover.Content>
            <Popover.Title>Headline</Popover.Title>
            <Portalled />
          </Popover.Content>
        </Popover>,
      )
      pressWithMouse(view.getByRole('button', { name: 'Portalled' }))
      await settle()

      expect(view.queryByRole('dialog')).not.toBeNull()
    })

    // Pressing the trigger moved focus out of the panel, and the blur closed
    // it as the press went down; the press then opened it again on release.
    // The trigger's own press toggles it instead.
    it('closes when its trigger is pressed again, and stays closed', async () => {
      const view = setup()
      const trigger = view.getByRole('button', { name: 'Open' })

      act(() => {
        fireEvent.pointerDown(trigger, MOUSE)
        trigger.focus()
      })
      expect(view.queryByRole('dialog')).not.toBeNull()

      act(() => {
        fireEvent.pointerUp(trigger, MOUSE)
        fireEvent.click(trigger, MOUSE)
      })
      await waitFor(() => {
        expect(view.queryByRole('dialog')).toBeNull()
      })
      await settle()
      expect(view.queryByRole('dialog')).toBeNull()
    })

    // Layered as a menu is: the first press on the scrim closes the popover
    // over the dialog, and the second closes the dialog.
    it('closes before the dialog it sits in, one press on the scrim at a time', async () => {
      const view = render(
        <Dialog defaultOpen>
          <Button>Open dialog</Button>
          <Dialog.Content aria-label="Label">
            <Dialog.Body>
              <Popover>
                <Button>Open</Button>
                <Popover.Content>
                  <Popover.Title>Headline</Popover.Title>
                </Popover.Content>
              </Popover>
            </Dialog.Body>
          </Dialog.Content>
        </Dialog>,
      )
      const container = view.getByRole('dialog', {
        name: 'Label',
      }).parentElement
      const scrim = container?.parentElement
      if (scrim === null || scrim === undefined) {
        throw new Error('expected the dialog to sit on its scrim')
      }
      for (const animation of document.getAnimations()) {
        animation.finish()
      }
      // Opened from inside the dialog, as a reader opens it: the dialog is
      // there first, and keeps the popover it opens out of what it hides.
      pressWithMouse(view.getByRole('button', { name: 'Open' }), {
        focuses: true,
      })
      await waitFor(() => {
        expect(view.getAllByRole('dialog')).toHaveLength(2)
      })

      pressWithMouse(scrim)
      await waitFor(() => {
        expect(view.queryByRole('dialog', { name: 'Headline' })).toBeNull()
      })
      expect(view.getByRole('dialog', { name: 'Label' })).not.toBeNull()

      pressWithMouse(scrim)
      await waitFor(() => {
        expect(view.queryByRole('dialog', { name: 'Label' })).toBeNull()
      })
    })

    // Controlled means the call site owns the state: closing reports it and
    // nothing moves until the prop comes back different.
    it('does not close on its own when controlled', async () => {
      const onOpenChange = vi.fn<() => void>()
      const view = setup({ isOpen: true, onOpenChange })

      fireEvent.click(view.getByRole('button', { name: 'Close' }))
      await waitFor(() => {
        expect(onOpenChange).toHaveBeenCalledTimes(1)
      })
      expect(view.getByRole('dialog')).not.toBeNull()
    })
  })

  describe('appearance', () => {
    it('draws the panel on the surface container role', () => {
      const view = setup()
      const panel = panelOf(view.getByRole('dialog'))

      expect(hasClasses(panel, CLASSES.surface)).toBe(true)
      expect(hasClasses(panel, CLASSES.corner)).toBe(true)
    })

    // The rich tooltip's two lines of type: a title-small subhead over
    // body-medium supporting text, both on surface variant.
    it('sets the title as the subhead and the description as supporting text', () => {
      const view = setup()
      const title = view.getByText('Headline')
      const description = view.getByText('Supporting line')

      expect(hasClasses(title, CLASSES.subhead)).toBe(true)
      expect(hasClasses(title, CLASSES.supporting)).toBe(true)
      expect(hasClasses(description, CLASSES.body)).toBe(true)
      expect(hasClasses(description, CLASSES.supporting)).toBe(true)
      expect(hasClasses(description, CLASSES.subhead)).toBe(false)
    })

    // The dialog sits inside the panel's inset, so a ring drawn around it
    // was a square box tight against the text. A keyboard focusing the
    // dialog sees the ring on the panel's edge instead, its corner included.
    it.each([
      ['non-modal', false],
      ['modal', true],
    ] as const)(
      "draws a %s focused dialog's ring with its outer edge on the panel's",
      (_, modal) => {
        const view = setup({ modal })
        const dialog = view.getByRole('dialog')
        const panel = panelOf(dialog)

        focusByKeyboard(dialog)
        const ring = getComputedStyle(panel)

        expect(dialog.matches(':focus-visible')).toBe(true)
        expect(getComputedStyle(dialog).outlineStyle).toBe('none')
        expect(ring.outlineStyle).toBe('solid')
        expect(ring.outlineWidth).toBe('3px')
        expect(ring.outlineOffset).toBe('-3px')
        expect(ring.borderTopLeftRadius).not.toBe('0px')
      },
    )

    // A control inside the dialog draws its own ring, so the panel draws
    // none beside it.
    it('draws no ring on the panel while a control inside holds focus', () => {
      const view = setup()
      const close = view.getByRole('button', { name: 'Close' })

      focusByKeyboard(close)

      expect(close.matches(':focus-visible')).toBe(true)
      expect(
        getComputedStyle(panelOf(view.getByRole('dialog'))).outlineStyle,
      ).toBe('none')
    })

    // The panel focuses its dialog as it opens, and Chromium matches that
    // programmatic focus to `:focus-visible` whatever opened it, so a panel
    // a pointer opened drew the ring kept for a keyboard. The ring follows
    // React Aria's reading of the input in use instead.
    describe('the ring as the panel opens', () => {
      it.each([
        ['non-modal', false],
        ['modal', true],
      ] as const)(
        'draws none on a %s panel a pointer opened',
        async (_, modal) => {
          const view = closedPopover({ modal })

          pressWithMouse(view.getByRole('button', { name: 'Open' }), {
            focuses: true,
          })
          const dialog = await view.findByRole('dialog')
          await waitFor(() => {
            expect(document.activeElement).toBe(dialog)
          })

          // What the browser would have drawn the ring from.
          expect(dialog.matches(':focus-visible')).toBe(true)
          expect(getComputedStyle(panelOf(dialog)).outlineStyle).toBe('none')
        },
      )

      it.each([
        ['non-modal', false],
        ['modal', true],
      ] as const)(
        'draws it on a %s panel the keyboard opened',
        async (_, modal) => {
          const view = closedPopover({ modal })

          await openByKeyboard(view)
          const dialog = view.getByRole('dialog')

          expect(document.activeElement).toBe(dialog)
          expect(getComputedStyle(panelOf(dialog)).outlineStyle).toBe('solid')
        },
      )
    })

    // The rich tooltip's inset, read as the browser resolved it, since a
    // padding is a number rather than a role.
    it('insets the panel 12 above, 8 below and 16 at the sides', () => {
      const view = setup()
      const panel = getComputedStyle(panelOf(view.getByRole('dialog')))

      expect(panel.paddingTop).toBe('12px')
      expect(panel.paddingBottom).toBe('8px')
      expect(panel.paddingLeft).toBe('16px')
      expect(panel.paddingRight).toBe('16px')
    })

    // Both sizes have to carry a width of their own, or `styles[size]`
    // resolves to nothing and the panel is free to run the width of the page.
    it.each([
      ['md', '320px'],
      ['sm', '240px'],
    ] as const)('caps the %s panel at %s', (size, width) => {
      const view = setup({ size })

      expect(
        getComputedStyle(panelOf(view.getByRole('dialog'))).maxInlineSize,
      ).toBe(width)
    })

    // React Aria measures the room left between the anchor and the edge of
    // the viewport and sets it as the panel's max height, so a tall panel
    // scrolls rather than running off the screen. Proving the measurement
    // arrives at all is what this is after.
    it('never asks for more room than the anchor leaves it', async () => {
      const view = setup()

      await waitFor(() => {
        expect(panelOf(view.getByRole('dialog')).style.maxHeight).not.toBe('')
      })
    })
  })

  // The tooltips page's rich tooltip: a panel that opens from a pointer
  // resting on the trigger and may hold buttons and links, which is what
  // separates it from the plain tooltip.
  //
  // The hovering itself is not reachable from here. React Aria's preview
  // state opens through its own hover and warm-up machinery, which a
  // synthetic pointer event does not drive and a faked clock does not
  // advance — the trigger takes its hover state and the panel never opens.
  // What a real pointer does is in the pull request's test plan; what is
  // left here is everything around it.
  describe('hover trigger', () => {
    it('renders nothing until it is open', () => {
      const view = hovered()
      expect(view.queryByRole('dialog')).toBeNull()
      expect(view.trigger).not.toBeNull()
    })

    it('is named by its title and described by its description', () => {
      const view = hovered({ defaultOpen: true })
      const dialog = view.getByRole('dialog')

      expect(dialog.getAttribute('aria-labelledby')).toBe(
        view.getByText('Headline').id,
      )
      expect(dialog.getAttribute('aria-describedby')).toBe(
        view.getByText('Supporting line').id,
      )
    })

    // The rich tooltip's whole point: the panel may hold something to press,
    // which a plain tooltip may not.
    it('holds interactive content', () => {
      const view = hovered({ defaultOpen: true })
      expect(view.getByRole('button', { name: 'Action' })).not.toBeNull()
    })

    // A hovered panel is always non-modal: one that blocked the page while
    // the pointer merely rested on something would be a trap.
    it('leaves the page interactive, whatever modal asks for', () => {
      hovered({ defaultOpen: true, modal: true })
      expect(document.body.getAttribute('aria-hidden')).toBeNull()
    })

    it('is controlled by isOpen', async () => {
      const view = hovered({ isOpen: true })
      expect(view.getByRole('dialog')).not.toBeNull()

      view.rerender(
        <Popover isOpen={false} trigger="hover">
          <Button>Open</Button>
          <Popover.Content>
            <Popover.Title>Headline</Popover.Title>
          </Popover.Content>
        </Popover>,
      )
      await waitFor(() => {
        expect(view.queryByRole('dialog')).toBeNull()
      })
    })

    // A pressed popover is the default, and the new prop does not change it.
    it('leaves a pressed popover opening on press', async () => {
      const view = render(
        <Popover>
          <Button>Open</Button>
          <Popover.Content>
            <Popover.Title>Headline</Popover.Title>
          </Popover.Content>
        </Popover>,
      )
      fireEvent.click(view.getByRole('button', { name: 'Open' }))
      expect(await view.findByRole('dialog')).not.toBeNull()
    })
  })

  // The page behind a non-modal popover stays in reach, which includes the
  // keyboard. The panel once nested React Aria's Dialog, which moves focus
  // into itself as it mounts and holds it inside the overlay: a hover took
  // focus from wherever the reader was typing, and Tab went round the panel
  // forever.
  describe('focus', () => {
    it('leaves focus where it was when a hover popover opens', async () => {
      const view = render(
        <>
          <input aria-label="Field" />
          <Popover delay={0} trigger="hover">
            <Button>Open</Button>
            <Popover.Content>
              <Popover.Title>Headline</Popover.Title>
              <Button>Action</Button>
            </Popover.Content>
          </Popover>
        </>,
      )
      const field = view.getByRole('textbox', { name: 'Field' })
      // A pointer's press, as clicking into the field would be, which is
      // what React Aria reads to treat what follows as a pointer's hover.
      fireEvent.pointerDown(field, { pointerType: 'mouse' })
      fireEvent.pointerUp(field, { pointerType: 'mouse' })
      act(() => {
        field.focus()
      })
      fireEvent.pointerOver(view.getByRole('button', { name: 'Open' }), {
        pointerType: 'mouse',
      })
      await view.findByRole('dialog')

      await waitFor(() => {
        expect(document.activeElement).toBe(field)
      })
    })

    it('leaves focus on a hover trigger reached by the keyboard', async () => {
      const view = render(
        <Popover delay={0} trigger="hover">
          <Button>Open</Button>
          <Popover.Content>
            <Popover.Title>Headline</Popover.Title>
            <Button>Action</Button>
          </Popover.Content>
        </Popover>,
      )
      const trigger = view.getByRole('button', { name: 'Open' })
      focusByKeyboard(trigger)
      await view.findByRole('dialog')

      await waitFor(() => {
        expect(document.activeElement).toBe(trigger)
      })
    })

    // A press asked for the panel, so it still takes focus as it opens.
    it('moves focus into a pressed popover as it opens', async () => {
      const view = pageAround()
      await openByKeyboard(view)

      expect(view.getByRole('dialog').contains(document.activeElement)).toBe(
        true,
      )
    })

    it('carries Tab on from the trigger past the last control', async () => {
      const view = pageAround()
      await openByKeyboard(view)
      const last = tabbablesIn(view.getByRole('dialog')).at(-1)
      expect(last).toBeDefined()

      tabFrom(last!)

      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'After' }),
      )
    })

    it('carries Shift+Tab back past the trigger from the first control', async () => {
      const view = pageAround()
      await openByKeyboard(view)

      tabFrom(view.getByRole('button', { name: 'Action' }), true)

      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Before' }),
      )
    })

    // Modal is the one form that holds focus, as a dialog does.
    it('holds focus inside a modal popover', async () => {
      const view = pageAround({ modal: true })
      await openByKeyboard(view)
      const dialog = view.getByRole('dialog')
      const last = tabbablesIn(dialog).at(-1)
      expect(last).toBeDefined()

      tabFrom(last!)

      expect(dialog.parentElement!.contains(document.activeElement)).toBe(true)
    })

    it('is named by its trigger when it has no title', async () => {
      const view = render(
        <Popover defaultOpen>
          <Button>Open</Button>
          <Popover.Content>
            <Button>Action</Button>
          </Popover.Content>
        </Popover>,
      )
      const dialog = await view.findByRole('dialog')
      expect(dialog.getAttribute('aria-labelledby')).toBe(
        view.getByRole('button', { name: 'Open' }).id,
      )
    })
  })

  describe('placement', () => {
    it('opens below its anchor by default', async () => {
      const view = setup()

      await waitFor(() => {
        expect(
          panelOf(view.getByRole('dialog')).getAttribute('data-placement'),
        ).toBe('bottom')
      })
    })

    it('takes the side it is given', async () => {
      const view = render(
        <Popover defaultOpen>
          <Button>Open</Button>
          <Popover.Content side="right">
            <Popover.Title>Headline</Popover.Title>
          </Popover.Content>
        </Popover>,
      )

      await waitFor(() => {
        expect(
          panelOf(view.getByRole('dialog')).getAttribute('data-placement'),
        ).toBe('right')
      })
    })

    // `end` is the inline end of the trigger by the locale's direction:
    // its right in English and its left in Arabic, where React Aria reports
    // the physical side it resolved to.
    it.each([
      ['en-US', 'right'],
      ['ar-EG', 'left'],
    ] as const)(
      'opens at the inline end under %s, to the %s of the trigger',
      async (locale, placement) => {
        const view = render(
          <I18nProvider locale={locale}>
            <div {...stylex.props(frameStyles.centred)}>
              <Popover defaultOpen>
                <Button>Open</Button>
                <Popover.Content side="end">
                  <Popover.Title>Headline</Popover.Title>
                </Popover.Content>
              </Popover>
            </div>
          </I18nProvider>,
        )
        const trigger = view.getByRole('button', { name: 'Open' })

        await waitFor(() => {
          const panel = panelOf(view.getByRole('dialog'))
          const surface = panel.getBoundingClientRect()
          const anchor = trigger.getBoundingClientRect()

          // From the trigger's facing edge to the panel's, outwards.
          const gap =
            placement === 'right'
              ? surface.left - anchor.right
              : anchor.left - surface.right

          expect(panel.getAttribute('data-placement')).toBe(placement)
          expect(Math.round(gap)).toBe(DEFAULT_SIDE_OFFSET)
        })
      },
    )

    // The gap is this component's decision rather than an inherited one, so
    // it is pinned here whatever React Aria's own default happens to be.
    it('leaves a gap between the anchor and the panel', async () => {
      const view = setup()
      const trigger = view.getByRole('button', { name: 'Open' })

      await waitFor(() => {
        const gap =
          panelOf(view.getByRole('dialog')).getBoundingClientRect().top -
          trigger.getBoundingClientRect().bottom

        expect(Math.round(gap)).toBe(DEFAULT_SIDE_OFFSET)
      })
    })

    it('lets the call site widen that gap', async () => {
      const view = render(
        <Popover defaultOpen>
          <Button>Open</Button>
          <Popover.Content sideOffset={24}>
            <Popover.Title>Headline</Popover.Title>
          </Popover.Content>
        </Popover>,
      )
      const trigger = view.getByRole('button', { name: 'Open' })

      await waitFor(() => {
        const gap =
          panelOf(view.getByRole('dialog')).getBoundingClientRect().top -
          trigger.getBoundingClientRect().bottom

        expect(Math.round(gap)).toBe(24)
      })
    })
  })

  describe('arrow', () => {
    beforeAll(async () => {
      await loadMessages('ar-EG')
    })

    // The last control in the panel is usually the one that closes it, and
    // it sits flush with the content's edge; its ring has to stay inside
    // whatever scrolls, which is the panel without an arrow and the dialog
    // with one.
    it.each([false, true])(
      "keeps a focused last control's ring inside the scrollport, arrow %s",
      async (arrow) => {
        const view = render(
          <div {...stylex.props(frameStyles.centred)}>
            <Popover defaultOpen>
              <Button>Open</Button>
              <Popover.Content arrow={arrow}>
                <Popover.Title>Headline</Popover.Title>
                <Button slot="close">Got it</Button>
              </Popover.Content>
            </Popover>
          </div>,
        )
        const button = await view.findByRole('button', { name: 'Got it' })
        focusByKeyboard(button)
        await settle()

        const dialog = view.getByRole('dialog')
        const scroller = arrow ? dialog : panelOf(dialog)
        expect(getComputedStyle(scroller).overflowY).toBe('auto')
        const style = getComputedStyle(button)
        const reach =
          Number.parseFloat(style.outlineWidth) +
          Number.parseFloat(style.outlineOffset)
        expect(reach).toBeGreaterThan(0)
        const ring = button.getBoundingClientRect()
        const port = scroller.getBoundingClientRect()

        expect(ring.top - reach).toBeGreaterThanOrEqual(port.top)
        expect(ring.left - reach).toBeGreaterThanOrEqual(port.left)
        expect(ring.right + reach).toBeLessThanOrEqual(port.right)
        expect(ring.bottom + reach).toBeLessThanOrEqual(port.bottom)
      },
    )

    it('draws nothing without `arrow`', async () => {
      const view = setup()

      await waitFor(() => {
        expect(
          panelOf(view.getByRole('dialog')).getAttribute('data-placement'),
        ).toBe('bottom')
      })
      expect(arrowOf(panelOf(view.getByRole('dialog')))).toBeNull()
    })

    it('draws a point hidden from assistive technology', async () => {
      const view = withArrow()

      await waitFor(() => {
        expect(arrowOf(panelOf(view.getByRole('dialog')))).not.toBeNull()
      })
      const arrow = arrowOf(panelOf(view.getByRole('dialog')))!
      expect(arrow.getAttribute('aria-hidden')).toBe('true')
      expect(arrow.textContent).toBe('')
    })

    it.each(['top', 'right', 'bottom', 'left'] as const)(
      'takes the side the panel opened on, %s',
      async (side) => {
        const view = withArrow(side)

        await waitFor(() => {
          const panel = panelOf(view.getByRole('dialog'))
          expect(panel.getAttribute('data-placement')).toBe(side)
          expect(arrowOf(panel)?.getAttribute('data-placement')).toBe(side)
        })
      },
    )

    // The point sits outside the panel's box, so a panel that clipped its
    // overflow, as one without an arrow does, would cut it off.
    it('lets the point out past the panel, and scrolls the dialog instead', async () => {
      const view = withArrow()

      await waitFor(() => {
        expect(arrowOf(panelOf(view.getByRole('dialog')))).not.toBeNull()
      })
      const dialog = view.getByRole('dialog')
      expect(getComputedStyle(panelOf(dialog)).overflowY).toBe('visible')
      expect(getComputedStyle(dialog).overflowY).toBe('auto')
    })

    // The dialog fills the panel exactly, so a scrollbar drawn at its edge
    // has to follow the panel's corner rather than stand past it.
    it("rounds the scrolling dialog to the panel's corner", async () => {
      const view = withArrow()

      await waitFor(() => {
        expect(arrowOf(panelOf(view.getByRole('dialog')))).not.toBeNull()
      })
      const dialog = view.getByRole('dialog')
      const radius = getComputedStyle(panelOf(dialog)).borderTopLeftRadius

      expect(Number.parseFloat(radius)).toBeGreaterThan(0)
      for (const corner of [
        'borderBottomLeftRadius',
        'borderBottomRightRadius',
        'borderTopLeftRadius',
        'borderTopRightRadius',
      ] as const) {
        expect(getComputedStyle(dialog)[corner]).toBe(radius)
      }
    })

    it('points at the middle of the trigger, with the gap before its point', async () => {
      const view = withArrow()
      const trigger = view.getByRole('button', { name: 'Open' })

      await waitFor(() => {
        const panel = panelOf(view.getByRole('dialog'))
        const arrow = arrowOf(panel)!.getBoundingClientRect()
        const anchor = trigger.getBoundingClientRect()

        expect(
          Math.round(
            arrow.left + arrow.width / 2 - anchor.left - anchor.width / 2,
          ),
        ).toBe(0)
        // Centred on the panel's top edge, and the panel moved out by what
        // the point reaches past it.
        expect(
          Math.round(
            arrow.top + arrow.height / 2 - panel.getBoundingClientRect().top,
          ),
        ).toBe(0)
        expect(
          Math.round(panel.getBoundingClientRect().top - anchor.bottom),
        ).toBe(DEFAULT_SIDE_OFFSET + ARROW_REACH)
      })
    })

    // A trigger against the page's left edge leaves no room for a panel
    // centred under it, so React Aria shifts the panel right; the point
    // stays on the trigger rather than on the middle of the panel.
    it('stays on the trigger when the panel shifts to fit', async () => {
      const view = render(
        <Popover defaultOpen>
          <Button>Open</Button>
          <Popover.Content arrow>
            <Popover.Title>
              A headline long enough to make the panel wider than its trigger
            </Popover.Title>
          </Popover.Content>
        </Popover>,
      )
      const trigger = view.getByRole('button', { name: 'Open' })

      await waitFor(() => {
        const panel = panelOf(view.getByRole('dialog')).getBoundingClientRect()
        const arrow = arrowOf(
          panelOf(view.getByRole('dialog')),
        )!.getBoundingClientRect()
        const anchor = trigger.getBoundingClientRect()

        // Shifted: the panel's middle is well to the right of the trigger's.
        expect(panel.left + panel.width / 2).toBeGreaterThan(
          anchor.left + anchor.width / 2 + 20,
        )
        expect(
          Math.round(
            arrow.left + arrow.width / 2 - anchor.left - anchor.width / 2,
          ),
        ).toBe(0)
      })
    })

    // `end` resolves to the left in Arabic, and the arrow follows the side
    // React Aria resolved rather than the one asked for.
    it('turns over with the panel in a right-to-left locale', async () => {
      const view = render(
        <I18nProvider locale="ar-EG">
          <div {...stylex.props(frameStyles.centred)}>
            <Popover defaultOpen>
              <Button>Open</Button>
              <Popover.Content arrow side="end">
                <Popover.Title>Headline</Popover.Title>
              </Popover.Content>
            </Popover>
          </div>
        </I18nProvider>,
      )

      await waitFor(() => {
        const panel = panelOf(view.getByRole('dialog'))
        const arrow = arrowOf(panel)!
        expect(arrow.getAttribute('data-placement')).toBe('left')
        // On the panel's right edge, between it and the trigger.
        const box = arrow.getBoundingClientRect()
        expect(
          Math.round(
            box.left + box.width / 2 - panel.getBoundingClientRect().right,
          ),
        ).toBe(0)
      })
    })

    // Under forced colours the panel's edge is a border, and the diamond
    // carries it on the two edges facing away from the panel, so the
    // outline runs round the point. Turned clockwise, the square's top left
    // corner is the point above, so pointing up those are its top and left.
    it.each([
      ['bottom', ['top', 'left']],
      ['left', ['top', 'right']],
      ['right', ['bottom', 'left']],
      ['top', ['bottom', 'right']],
    ] as const)(
      'carries the outline round the point under forced colours, %s',
      async (side, edges) => {
        const view = withArrow(side)

        await waitFor(() => {
          expect(
            arrowOf(panelOf(view.getByRole('dialog')))?.getAttribute(
              'data-placement',
            ),
          ).toBe(side)
        })
        const diamond = arrowOf(
          panelOf(view.getByRole('dialog')),
        )!.firstElementChild!
        const held = declarationsHeld(diamond, 'forced-colors: active')

        for (const edge of ['top', 'right', 'bottom', 'left']) {
          expect(held.get(`border-${edge}-style`)).toBe(
            (edges as readonly string[]).includes(edge) ? 'solid' : undefined,
          )
        }
        expect(held.get('border-top-color')).toBe('canvastext')
      },
    )

    // The point casts the panel's own shadow, clipped at the panel's edge
    // so none of it falls on the surface.
    it("casts the panel's shadow round the point and not over the panel", async () => {
      const view = withArrow()

      await waitFor(() => {
        expect(arrowOf(panelOf(view.getByRole('dialog')))).not.toBeNull()
      })
      const panel = panelOf(view.getByRole('dialog'))
      const arrow = arrowOf(panel)!
      const shadow = getComputedStyle(arrow.firstElementChild!).boxShadow

      expect(shadow).not.toBe('none')
      expect(shadow).toBe(getComputedStyle(panel).boxShadow)
      // Clipped along the panel's top edge: nothing below the middle.
      expect(getComputedStyle(arrow).clipPath).toBe('inset(-40px -40px 50%)')
    })

    // The square round the diamond holds the panel's fill for the diamond to
    // inherit and paints none of it: a painted square showed as a pale box
    // round the point wherever the diamond's shadow crossed it.
    it('paints only the diamond, not the square round it', async () => {
      const view = withArrow()

      await waitFor(() => {
        expect(arrowOf(panelOf(view.getByRole('dialog')))).not.toBeNull()
      })
      const panel = panelOf(view.getByRole('dialog'))
      const arrow = arrowOf(panel)!
      const style = getComputedStyle(arrow)
      const diamond = getComputedStyle(arrow.firstElementChild!)

      expect(diamond.backgroundColor).toBe(
        getComputedStyle(panel).backgroundColor,
      )
      expect(style.backgroundClip).toBe('content-box')
      expect(
        arrow.clientWidth -
          Number.parseFloat(style.paddingLeft) -
          Number.parseFloat(style.paddingRight),
      ).toBe(0)
      expect(arrow.offsetWidth).toBe(14)
      const square = arrow.firstElementChild
      expect(square).toBeInstanceOf(HTMLElement)
      expect(square instanceof HTMLElement && square.offsetWidth).toBe(14)
    })

    // With no room below, React Aria turns the panel to open above, and the
    // arrow comes round to its bottom edge with it.
    it('comes round when the panel flips', async () => {
      const view = render(
        <div {...stylex.props(frameStyles.atBottom)}>
          <Popover defaultOpen>
            <Button>Open</Button>
            <Popover.Content arrow side="bottom">
              <Popover.Title>Headline</Popover.Title>
            </Popover.Content>
          </Popover>
        </div>,
      )

      await waitFor(() => {
        const panel = panelOf(view.getByRole('dialog'))
        const arrow = arrowOf(panel)!
        expect(panel.getAttribute('data-placement')).toBe('top')
        expect(arrow.getAttribute('data-placement')).toBe('top')
        const box = arrow.getBoundingClientRect()
        expect(
          Math.round(
            box.top + box.height / 2 - panel.getBoundingClientRect().bottom,
          ),
        ).toBe(0)
      })
    })
  })
})
