import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { useCallback, useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import Dialog from '.'
import Button from '../button'
import ListBox from '../list-box'
import Menu from '../menu'
import Select from '../select'
import Sheet from '../sheet'
import Snackbar from '../snackbar'

// A dialog is where a page opens most of its other overlays at once: a menu
// and a select from its body, and a toast raised over it. Each of the three
// can fail only in that company — the page's layered content painting over
// the scrim, a press on a select landing on the field's own column and
// opening nothing, a toast taking the taps meant for the dialog's actions —
// so these build the company. Every press is sent to whatever the browser
// hit-tests where its target is drawn, never dispatched on the target
// itself: a click sent straight to an element succeeds whatever is painted
// over it, which is how all three passed the tests beside each component.

// What a mouse press can focus: the browser focuses the nearest of these
// around where it lands.
const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]'

// The runner's own viewport, restored after any test that changes it.
const DEFAULT_VIEWPORT = {
  height: window.innerHeight,
  width: window.innerWidth,
}

const OPTIONS = (
  <>
    <ListBox.Item id="first">First item</ListBox.Item>
    <ListBox.Item id="second">Second item</ListBox.Item>
  </>
)

// Hoisted so it is one stable object rather than a fresh one per render,
// which is what react-perf's no-new-object-as-prop is after.
const LAYERED_STYLE = {
  blockSize: '64px',
  position: 'relative',
  zIndex: 1,
} as const

const UNDO = { label: 'Undo', onPress: () => {} }

let layered: HTMLElement | null = null

afterEach(async () => {
  layered?.remove()
  layered = null
  await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
})

/** The point at the centre of where `element` is drawn. */
function centreOf(element: Element) {
  const { height, left, top, width } = element.getBoundingClientRect()
  return { clientX: left + width / 2, clientY: top + height / 2 }
}

/** What the browser draws on top at the centre of `element`. */
function hitAt(element: Element) {
  const { clientX, clientY } = centreOf(element)
  return document.elementFromPoint(clientX, clientY)
}

/**
 * A dialog holding a menu and a select in its body and two actions in its
 * footer, opened from a trigger on the page, beside a snackbar.
 */
function host() {
  const queue = new Snackbar.Queue()
  const view = render(
    <>
      <Dialog>
        <Button>Open dialog</Button>
        <Dialog.Content>
          <Dialog.Header>
            <Dialog.Title>Headline</Dialog.Title>
          </Dialog.Header>
          <Dialog.Body>
            <Menu>
              <Button>Open menu</Button>
              <Menu.Content>
                <Menu.Item id="first">First item</Menu.Item>
                <Menu.Item id="second">Second item</Menu.Item>
              </Menu.Content>
            </Menu>
            <Select label="Label" options={OPTIONS} />
          </Dialog.Body>
          <Dialog.Footer>
            <Button slot="close" variant="text">
              Cancel
            </Button>
            <Button variant="text">Confirm</Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog>
      <Snackbar queue={queue} />
    </>,
  )
  return {
    opener: view.getByRole('button', { name: 'Open dialog' }),
    queue,
    view,
  }
}

/**
 * A dialog that opens another panel from its body: an alert dialog asking a
 * question, or a sheet whose body holds a control, as `inner` says.
 */
function nested(inner: 'alert' | 'sheet') {
  const view = render(
    <Dialog>
      <Button>Open dialog</Button>
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>Headline</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body>
          {inner === 'alert' ? (
            <Dialog>
              <Button>Open alert</Button>
              <Dialog.Content role="alertdialog">
                <Dialog.Header>
                  <Dialog.Title>Second headline</Dialog.Title>
                </Dialog.Header>
                <Dialog.Body>Supporting line</Dialog.Body>
                <Dialog.Footer>
                  <Button slot="close" variant="text">
                    Cancel
                  </Button>
                  <Button slot="close" variant="filled">
                    Confirm
                  </Button>
                </Dialog.Footer>
              </Dialog.Content>
            </Dialog>
          ) : (
            <Sheet>
              <Button>Open sheet</Button>
              <Sheet.Content>
                <Sheet.Header>
                  <Sheet.Title>Second headline</Sheet.Title>
                </Sheet.Header>
                <Sheet.Body>
                  <Button variant="outlined">First item</Button>
                </Sheet.Body>
                <Sheet.Footer>
                  <Button slot="close" variant="filled">
                    Confirm
                  </Button>
                </Sheet.Footer>
              </Sheet.Content>
            </Sheet>
          )}
        </Dialog.Body>
      </Dialog.Content>
    </Dialog>,
  )
  return { opener: view.getByRole('button', { name: 'Open dialog' }), view }
}

/** The next frame, by which React Aria has looked for transitions. */
async function nextFrame() {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })
}

/**
 * A press where `element` is drawn, sent as a mouse's events to whatever the
 * browser hit-tests at its centre. Dispatched by the page rather than driven
 * through the runner's pointer, which is a command to the whole page and
 * waits long enough under a full run's load to time a test out.
 *
 * `detail` is the click's count of presses: 1 for a mouse, and 0 for the
 * click a screen reader sends from its virtual cursor.
 */
async function pressAt(element: Element, { detail = 1 } = {}) {
  const point = centreOf(element)
  const hit = document.elementFromPoint(point.clientX, point.clientY)
  if (hit === null) {
    throw new Error('expected something to be drawn there')
  }
  const init = {
    ...point,
    button: 0,
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
  }
  fireEvent.pointerDown(hit, init)
  // The browser focuses what a mouse press lands on as the default action of
  // its mousedown, which a dispatched event does not run, so it is done here
  // unless something cancelled it. Focus is what an overlay returns to.
  if (fireEvent.mouseDown(hit, init)) {
    hit.closest<HTMLElement>(FOCUSABLE)?.focus()
  }
  fireEvent.pointerUp(hit, init)
  fireEvent.mouseUp(hit, init)
  // A mouse's click counts one press in `detail`. Dispatched without it, the
  // click reads as a screen reader's virtual one; see the virtual-click case
  // below for what React Aria does with that.
  fireEvent.click(hit, { ...init, detail })
  await act(async () => {})
}

/** Escape, pressed where focus is, as a keyboard sends it. */
function pressEscape() {
  fireEvent.keyDown(document.activeElement ?? document.body, {
    key: 'Escape',
  })
}

/**
 * Waits until the browser hits `element` where it is drawn. React Aria keeps
 * a modal overlay transparent and clipped to nothing until it has ruled out an
 * on-screen keyboard, and once the window has lost a keyboard's height — as
 * `page.viewport` takes it from the runner's 896px to 640px — it spends two
 * animation frames doing so. A hit test in between sees through the whole
 * overlay, scrim included, and under a full run's load those frames come
 * late enough for one to land there.
 */
async function revealed(element: Element) {
  await waitFor(() => {
    expect(element.contains(hitAt(element))).toBe(true)
  })
}

/** Plays out every entry under way, so what is drawn is where it rests. */
function settle() {
  for (const animation of document.getAnimations()) {
    animation.finish()
  }
}

describe('a dialog hosting other overlays', () => {
  it('closes one layer per Escape and returns focus to what opened it', async () => {
    const { opener, view } = host()
    await pressAt(opener)
    await view.findByRole('dialog', { name: 'Headline' })
    settle()

    const menuTrigger = view.getByRole('button', { name: 'Open menu' })
    await pressAt(menuTrigger)
    await view.findByRole('menu')
    settle()
    pressEscape()
    // React Aria hands focus back a frame after the layer unmounts, so focus
    // is waited for with the layer's removal rather than read straight
    // after it: under a full run's load that frame can come late.
    await waitFor(() => {
      expect(view.queryByRole('menu')).toBeNull()
      expect(document.activeElement).toBe(menuTrigger)
    })
    expect(view.getByRole('dialog', { name: 'Headline' })).not.toBeNull()

    // Pressed in the box's middle, where the field draws its value over the
    // press target, so the press reaches the select only if the target is on
    // top.
    const selectTrigger = view.getByRole('button', { name: /Label/ })
    await pressAt(selectTrigger)
    await view.findByRole('listbox')
    expect(selectTrigger.getAttribute('aria-expanded')).toBe('true')
    settle()
    pressEscape()
    await waitFor(() => {
      expect(view.queryByRole('listbox')).toBeNull()
      expect(document.activeElement).toBe(selectTrigger)
    })
    expect(view.getByRole('dialog', { name: 'Headline' })).not.toBeNull()

    settle()
    pressEscape()
    await waitFor(() => {
      expect(view.queryByRole('dialog')).toBeNull()
      expect(document.activeElement).toBe(opener)
    })
  })

  // After a screen reader's click React Aria defers the dialog's own focus
  // until every transition on the page has ended, then takes focus if it is
  // where it was or has fallen to the body. A select's list opened from the
  // dialog and closed by Escape leaves focus on the body for a frame before
  // React Aria returns it to the select's trigger, and a transition ending in
  // that frame used to hand focus to the dialog instead, where it stayed. The
  // dialog now places focus inside itself as it opens, so nothing is
  // deferred. A transition is held running here and ended in exactly that
  // frame, which is the timing a corner morph or a sheet's slide could give
  // it. The select's list shrinks away over its exit before React Aria
  // removes it, so the transition is ended in the task that removes the list,
  // which is the frame with focus on the body.
  it('keeps focus where a select returned it after a virtual click', async () => {
    const busy = document.createElement('div')
    document.body.append(busy)
    const transition = (type: string) => {
      busy.dispatchEvent(
        new TransitionEvent(type, { bubbles: true, propertyName: 'opacity' }),
      )
    }
    transition('transitionrun')
    try {
      const { opener, view } = host()
      await pressAt(opener, { detail: 0 })
      await view.findByRole('dialog', { name: 'Headline' })
      settle()
      await act(async () => {})
      await nextFrame()

      const selectTrigger = view.getByRole('button', { name: /Label/ })
      await pressAt(selectTrigger)
      await view.findByRole('listbox')
      settle()
      // The list leaves over its exit, and FocusScope hands focus back a
      // frame after React Aria has removed it. The transition ends in the
      // task that removes the list — a mutation observer's callback runs
      // before that task ends — so it lands in the frame with focus on the
      // body.
      const list = view.getByRole('listbox')
      const removed = new Promise<Element | null>((resolve) => {
        const observer = new MutationObserver(() => {
          if (!list.isConnected) {
            observer.disconnect()
            const focused = document.activeElement
            transition('transitionend')
            resolve(focused)
          }
        })
        observer.observe(document.body, { childList: true, subtree: true })
      })
      act(() => {
        pressEscape()
      })
      expect(await removed).toBe(document.body)

      await waitFor(() => {
        expect(document.activeElement).toBe(selectTrigger)
      })
      // Past React Aria's half-second refocus of the dialog, which looks for
      // focus on the dialog or on the body.
      await new Promise((resolve) => setTimeout(resolve, 600))
      expect(document.activeElement).toBe(selectTrigger)
    } finally {
      transition('transitionend')
      busy.remove()
    }
  })

  // The menu fades over Kanso's 300ms before React Aria removes it, so the
  // frame with focus on the body comes at the fade's end rather than in
  // Escape's handler. This pins that nothing in that frame moves focus off
  // the body — that the fade's own end hands focus to nothing — so that
  // FocusScope's hand-back a frame later takes it to the trigger. It is not
  // the race above: with the dialog's placement switched off it passes too.
  it('moves no focus off the body as a fading menu is removed', async () => {
    const busy = document.createElement('div')
    document.body.append(busy)
    const transition = (type: string) => {
      busy.dispatchEvent(
        new TransitionEvent(type, { bubbles: true, propertyName: 'opacity' }),
      )
    }
    transition('transitionrun')
    try {
      const { opener, view } = host()
      await pressAt(opener, { detail: 0 })
      await view.findByRole('dialog', { name: 'Headline' })
      settle()
      await act(async () => {})
      await nextFrame()

      const menuTrigger = view.getByRole('button', { name: 'Open menu' })
      await pressAt(menuTrigger)
      await view.findByRole('menu')
      settle()
      // The menu fades out over Kanso's 300ms before React Aria removes it,
      // and FocusScope hands focus back a frame after it has. The transition
      // ends in the task that removes the menu — a mutation observer's
      // callback runs before that task ends — so it lands in the frame with
      // focus on the body, which is the frame the race needs.
      //
      // Focus is read again in that same frame, after the transition's end:
      // whatever its end runs must leave focus where it is, for FocusScope's
      // hand-back a frame later to take it to the trigger.
      const menu = view.getByRole('menu')
      const ended = new Promise<{
        after: Element | null
        before: Element | null
      }>((resolve) => {
        const observer = new MutationObserver(() => {
          if (!menu.isConnected) {
            observer.disconnect()
            const before = document.activeElement
            transition('transitionend')
            resolve({ after: document.activeElement, before })
          }
        })
        observer.observe(document.body, { childList: true, subtree: true })
      })
      act(() => {
        pressEscape()
      })
      const { after, before } = await ended
      expect(before).toBe(document.body)
      expect(after).toBe(document.body)

      await waitFor(() => {
        expect(document.activeElement).toBe(menuTrigger)
      })
      // Past React Aria's half-second refocus of the dialog, which looks for
      // focus on the dialog or on the body.
      await new Promise((resolve) => setTimeout(resolve, 600))
      expect(document.activeElement).toBe(menuTrigger)
    } finally {
      transition('transitionend')
      busy.remove()
    }
  })

  // Wide enough for the basic dialog, centred with the scrim around it, so
  // the layered content sits under the scrim and nowhere under the dialog.
  it("lays the scrim over the page's layered content", async () => {
    await page.viewport(1024, 640)
    layered = document.createElement('div')
    document.body.prepend(layered)
    const content = render(<div style={LAYERED_STYLE}>Supporting line</div>, {
      container: layered,
    }).getByText('Supporting line')
    const { opener, view } = host()
    await pressAt(opener)
    const dialog = await view.findByRole('dialog', { name: 'Headline' })
    await revealed(dialog)
    settle()

    // React Aria makes everything outside an open modal inert, which takes
    // the content out of hit testing however it paints, so that is undone
    // first: what is left is the paint order.
    for (const element of document.querySelectorAll('[inert]')) {
      element.removeAttribute('inert')
    }
    const hit = hitAt(content)
    expect(content.contains(hit)).toBe(false)
    expect(hit?.contains(dialog)).toBe(true)
  })

  // A phone's width, where the dialog fills the window. Its actions are drawn
  // in its header there, and the toast keeps to the bottom edge it rises
  // from, so the two are apart on screen rather than one over the other.
  // src/components/snackbar/index.test.tsx holds a dialog with no header,
  // whose actions keep the bottom edge, and the toast rising clear of them.
  it("keeps a toast raised over it clear of the dialog's actions", async () => {
    await page.viewport(360, 640)
    const { opener, queue, view } = host()
    await pressAt(opener)
    await view.findByRole('dialog', { name: 'Headline' })
    act(() => {
      queue.add('Supporting line', { action: UNDO })
    })
    const message = await view.findByText('Supporting line')
    settle()

    const toast = message.closest('[role="alertdialog"]')
    if (toast === null) {
      throw new Error('expected the message to sit in a toast')
    }
    await waitFor(() => {
      for (const name of ['Cancel', 'Confirm']) {
        const action = view.getByText(name).closest('button')
        if (action === null) {
          throw new Error(`expected ${name} to be a button`)
        }
        expect(action.contains(hitAt(action))).toBe(true)
        expect(toast.getBoundingClientRect().top).toBeGreaterThanOrEqual(
          action.getBoundingClientRect().bottom,
        )
      }
      expect(toast.contains(hitAt(toast))).toBe(true)
    })
  })
})

// A panel opened from inside another is where focus has two scopes to get
// past. The outer panel's holds focus inside it, and its listener pulled
// focus straight back from a new panel whose own scope React Aria had not yet
// registered as its child: the new panel's focus was placed in a layout
// effect, which runs before the layout effect that registers the scope. The
// new panel then focused its own element, and after a screen reader's click
// did so late, once every transition had ended. It is placed in a passive
// effect now, once the scope is registered.
describe('a panel opened from inside a dialog', () => {
  it('focuses Cancel in an alert dialog opened with a pointer', async () => {
    const { opener, view } = nested('alert')
    await pressAt(opener)
    await view.findByRole('dialog', { name: 'Headline' })
    settle()

    const openAlert = view.getByRole('button', { name: 'Open alert' })
    await revealed(openAlert)
    await pressAt(openAlert)
    await view.findByRole('alertdialog', { name: 'Second headline' })
    settle()

    await waitFor(() => {
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Cancel' }),
      )
    })
  })

  // The same from the keyboard, Enter on the opener, which moves focus at
  // once as a pointer does.
  it('focuses Cancel in an alert dialog opened with Enter', async () => {
    const { opener, view } = nested('alert')
    await pressAt(opener)
    await view.findByRole('dialog', { name: 'Headline' })
    settle()

    const openAlert = view.getByRole('button', { name: 'Open alert' })
    act(() => {
      openAlert.focus()
    })
    fireEvent.keyDown(openAlert, { key: 'Enter' })
    fireEvent.keyUp(openAlert, { key: 'Enter' })
    await view.findByRole('alertdialog', { name: 'Second headline' })
    settle()

    await waitFor(() => {
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Cancel' }),
      )
    })
  })

  // The same press from a screen reader's virtual cursor, with a transition
  // held running so that React Aria's deferred focus, had it been queued,
  // runs once it ends; and on past its half-second refocus.
  //
  // This one held before the passive effect too, for a reason worth keeping
  // a test on. After a virtual click the outer scope's pull-back is itself
  // deferred until the transitions end, through the same `focusSafely`, and
  // by then React Aria has made everything outside the new panel inert, the
  // opener the pull-back aims at included, so it moves nothing.
  it('keeps focus on Cancel after a virtual click', async () => {
    const busy = document.createElement('div')
    document.body.append(busy)
    const transition = (type: string) => {
      busy.dispatchEvent(
        new TransitionEvent(type, { bubbles: true, propertyName: 'opacity' }),
      )
    }
    transition('transitionrun')
    try {
      const { opener, view } = nested('alert')
      await pressAt(opener, { detail: 0 })
      await view.findByRole('dialog', { name: 'Headline' })
      settle()
      await act(async () => {})
      await nextFrame()

      const openAlert = view.getByRole('button', { name: 'Open alert' })
      await revealed(openAlert)
      await pressAt(openAlert, { detail: 0 })
      await view.findByRole('alertdialog', { name: 'Second headline' })
      settle()
      await act(async () => {})
      const cancel = view.getByRole('button', { name: 'Cancel' })
      await waitFor(() => {
        expect(document.activeElement).toBe(cancel)
      })

      transition('transitionend')
      await nextFrame()
      await new Promise((resolve) => setTimeout(resolve, 600))
      expect(document.activeElement).toBe(cancel)
    } finally {
      transition('transitionend')
      busy.remove()
    }
  })

  it('focuses the first control in the body of a sheet', async () => {
    const { opener, view } = nested('sheet')
    await pressAt(opener)
    await view.findByRole('dialog', { name: 'Headline' })
    settle()

    const openSheet = view.getByRole('button', { name: 'Open sheet' })
    await revealed(openSheet)
    await pressAt(openSheet)
    await view.findByRole('dialog', { name: 'Second headline' })

    await waitFor(() => {
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'First item' }),
      )
    })
  })
})

/**
 * A menu whose second item opens an alert dialog, as Kanso's Menu page asks
 * of a destructive item: confirm it in a dialog. The dialog is controlled,
 * since the item that raises it is no trigger of its own.
 */
function MenuOpeningDialog() {
  const [isOpen, setOpen] = useState(false)
  const open = useCallback(() => {
    setOpen(true)
  }, [])
  return (
    <>
      <Menu>
        <Button>Open menu</Button>
        <Menu.Content>
          <Menu.Item id="first">First item</Menu.Item>
          <Menu.Item id="second" isCritical onAction={open}>
            Second item
          </Menu.Item>
        </Menu.Content>
      </Menu>
      <Dialog.Content isOpen={isOpen} onOpenChange={setOpen} role="alertdialog">
        <Dialog.Header>
          <Dialog.Title>Headline</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body>Supporting line</Dialog.Body>
        <Dialog.Footer>
          <Button slot="close" variant="text">
            Cancel
          </Button>
          <Button slot="close" variant="filled">
            Confirm
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </>
  )
}

// The menu fades out over Kanso's 300ms and keeps its focus scope mounted
// while it does, so a dialog an item opens arrives while the menu is still
// on the page. Neither the closing scope restoring focus to its trigger nor
// the dialog's own placement may win the other's turn: focus is in the
// dialog once the fade is over, and back on the menu's trigger once the
// dialog closes.
describe('a dialog a menu item opens', () => {
  it.each(['pointer', 'keyboard'] as const)(
    'takes focus from the closing menu, and gives it back to its trigger, by %s',
    async (input) => {
      const view = render(<MenuOpeningDialog />)
      const trigger = view.getByRole('button', { name: 'Open menu' })
      await pressAt(trigger)
      await view.findByRole('menu')
      settle()

      const item = view.getByRole('menuitem', { name: 'Second item' })
      if (input === 'pointer') {
        await pressAt(item)
      } else {
        act(() => {
          item.focus()
        })
        fireEvent.keyDown(item, { key: 'Enter' })
        fireEvent.keyUp(item, { key: 'Enter' })
      }
      const dialog = await view.findByRole('alertdialog', {
        name: 'Headline',
      })

      // The fade, on real time, and on past React Aria's half-second
      // refocus of a dialog.
      await waitFor(() => {
        expect(view.queryByRole('menu')).toBeNull()
      })
      await new Promise((resolve) => setTimeout(resolve, 600))
      expect(dialog.contains(document.activeElement)).toBe(true)

      settle()
      pressEscape()
      await waitFor(() => {
        expect(view.queryByRole('alertdialog')).toBeNull()
        expect(document.activeElement).toBe(trigger)
      })
    },
  )
})
