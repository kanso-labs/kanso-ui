import type { RenderResult } from '@testing-library/react'
import type { ReactNode, RefObject } from 'react'

import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { useRef, useState } from 'react'
import { afterEach, describe, expect, it, onTestFinished } from 'vitest'
import { userEvent } from 'vitest/browser'

import Button from '../components/button'
import ColorPicker from '../components/color-picker'
import ComboBox from '../components/combo-box'
import DatePicker from '../components/date-picker'
import DateRangePicker from '../components/date-range-picker'
import Dialog from '../components/dialog'
import FabMenu from '../components/fab-menu'
import ListBox from '../components/list-box'
import Menu from '../components/menu'
import Popover from '../components/popover'
import SearchView from '../components/search-view'
import Select from '../components/select'
import Sheet from '../components/sheet'
import Tooltip from '../components/tooltip'

// What a surface React Aria holds on the page for its exit must still get
// right — see src/hooks/useSettledExit.ts. Each case is a real open, a real
// Escape and a real press on the trigger, read while the 150ms exit runs.

const OPTIONS = (
  <>
    <ListBox.Item id="first">First item</ListBox.Item>
    <ListBox.Item id="second">Second item</ListBox.Item>
  </>
)

interface Case {
  /**
   * The role of the field focus stays in while the surface is open, for a
   * surface that takes none itself; the trigger otherwise.
   */
  field?: 'combobox'
  /**
   * What hides to cancel the exit: the host, or, for a surface whose trigger
   * is inside the host, the surface itself.
   */
  hides?: 'surface'
  /** Renders the trigger, portalling the surface into `container`. */
  make: (container: Element) => ReactNode
  name: string
  /**
   * The keys that open the surface from a focused trigger, for one a press
   * does not move focus into.
   */
  opensWith?: string
  /** Brings the trigger out, for one inside another surface. */
  prepare?: (view: RenderResult) => Promise<void>
  /** The trigger's role, a button unless given. */
  role?: 'menuitem'
  /** The trigger's accessible name. */
  trigger: RegExp | string
}

const CASES: readonly Case[] = [
  {
    make: (container) => (
      <Popover>
        <Button>Open</Button>
        <Popover.Content container={container}>
          <Popover.Title>Headline</Popover.Title>
          <Button>Inside</Button>
        </Popover.Content>
      </Popover>
    ),
    name: 'Popover',
    trigger: 'Open',
  },
  {
    make: (container) => (
      <Popover modal>
        <Button>Open</Button>
        <Popover.Content container={container}>
          <Popover.Title>Headline</Popover.Title>
          <Button>Inside</Button>
        </Popover.Content>
      </Popover>
    ),
    name: 'modal Popover',
    trigger: 'Open',
  },
  {
    make: (container) => (
      <Select container={container} label="Label" options={OPTIONS} />
    ),
    name: 'Select',
    trigger: /Label/,
  },
  {
    make: (container) => (
      <Menu>
        <Button>Open</Button>
        <Menu.Content container={container}>
          <Menu.Item id="first">First item</Menu.Item>
        </Menu.Content>
      </Menu>
    ),
    name: 'Menu',
    trigger: 'Open',
  },
  {
    hides: 'surface',
    make: (container) => (
      <Menu>
        <Button>Open</Button>
        <Menu.Content container={container}>
          <Menu.Submenu>
            <Menu.Item id="parent">Parent</Menu.Item>
            {/* Portalled inside the menu, as React Aria moves focus into a
                submenu only there. */}
            <Menu.Content>
              <Menu.Item id="child">Child</Menu.Item>
            </Menu.Content>
          </Menu.Submenu>
        </Menu.Content>
      </Menu>
    ),
    name: 'submenu',
    opensWith: '{ArrowRight}',
    prepare: async (view) => {
      act(() => {
        view.getByRole('button', { name: 'Open' }).focus()
      })
      await act(async () => userEvent.keyboard('{Enter}'))
      await waitFor(() => {
        expect(document.activeElement?.textContent).toBe('Parent')
      })
    },
    role: 'menuitem',
    trigger: 'Parent',
  },
  {
    field: 'combobox',
    make: (container) => (
      <ComboBox container={container} label="Label" options={OPTIONS} />
    ),
    name: 'ComboBox',
    trigger: /Label/,
  },
  {
    make: (container) => (
      <FabMenu aria-label="Open" container={container} icon={null}>
        <FabMenu.Item id="first">First item</FabMenu.Item>
      </FabMenu>
    ),
    name: 'FabMenu',
    trigger: 'Open',
  },
  {
    make: (container) => (
      <SearchView>
        <Button>Open</Button>
        <SearchView.Content container={container} label="Search">
          <ListBox aria-label="Results">
            <ListBox.Item id="first">First item</ListBox.Item>
          </ListBox>
        </SearchView.Content>
      </SearchView>
    ),
    name: 'SearchView',
    trigger: 'Open',
  },
  {
    make: (container) => <DatePicker container={container} label="Label" />,
    name: 'DatePicker',
    trigger: /Calendar/,
  },
  {
    make: (container) => (
      <DateRangePicker container={container} label="Label" />
    ),
    name: 'DateRangePicker',
    trigger: /Calendar/,
  },
  {
    make: (container) => (
      <ColorPicker container={container} defaultValue="#6750A4" label="Label" />
    ),
    name: 'ColorPicker',
    trigger: /Label/,
  },
]

/** How a surface is opened from a menu's item: its open state and the menu's button. */
interface FromMenu {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  triggerRef: RefObject<HTMLButtonElement | null>
}

/**
 * The surfaces a menu's item can open. The ones with a trigger of their own
 * were not opened by it, so focus goes back to the menu's button from them
 * too, as React Aria returns it.
 */
const FROM_MENU: ReadonlyArray<{
  make: (props: FromMenu) => ReactNode
  name: string
}> = [
  {
    make: ({ triggerRef, ...open }) => (
      <Popover {...open}>
        <Popover.Content triggerRef={triggerRef}>
          <Popover.Title>Headline</Popover.Title>
          <Button>Inside</Button>
        </Popover.Content>
      </Popover>
    ),
    name: 'Popover',
  },
  {
    make: ({ triggerRef, ...open }) => (
      <Popover {...open} modal>
        <Popover.Content triggerRef={triggerRef}>
          <Popover.Title>Headline</Popover.Title>
          <Button>Inside</Button>
        </Popover.Content>
      </Popover>
    ),
    name: 'modal Popover',
  },
  {
    make: ({ isOpen, onOpenChange }) => (
      <Dialog.Content isOpen={isOpen} onOpenChange={onOpenChange}>
        <Dialog.Title>Headline</Dialog.Title>
        <Button>Inside</Button>
      </Dialog.Content>
    ),
    name: 'Dialog',
  },
  {
    make: ({ isOpen, onOpenChange }) => (
      <Sheet.Content isOpen={isOpen} onOpenChange={onOpenChange}>
        <Sheet.Title>Headline</Sheet.Title>
        <Button>Inside</Button>
      </Sheet.Content>
    ),
    name: 'Sheet',
  },
  {
    make: ({ isOpen, onOpenChange }) => (
      <Menu isOpen={isOpen} onOpenChange={onOpenChange}>
        <Button>Second</Button>
        <Menu.Content>
          <Menu.Item id="first">First item</Menu.Item>
        </Menu.Content>
      </Menu>
    ),
    name: 'Menu',
  },
  {
    make: ({ isOpen, onOpenChange }) => (
      <Select
        isOpen={isOpen}
        label="Second"
        onOpenChange={onOpenChange}
        options={OPTIONS}
      />
    ),
    name: 'Select',
  },
  {
    make: ({ isOpen, onOpenChange }) => (
      <DatePicker isOpen={isOpen} label="Second" onOpenChange={onOpenChange} />
    ),
    name: 'DatePicker',
  },
  {
    make: ({ isOpen, onOpenChange }) => (
      <DateRangePicker
        isOpen={isOpen}
        label="Second"
        onOpenChange={onOpenChange}
      />
    ),
    name: 'DateRangePicker',
  },
  {
    make: ({ isOpen, onOpenChange }) => (
      <ColorPicker
        defaultValue="#6750A4"
        isOpen={isOpen}
        label="Second"
        onOpenChange={onOpenChange}
      />
    ),
    name: 'ColorPicker',
  },
]

/** A popover the page opens as it takes away the button that asked for it. */
function FromGoneButton() {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [isOpen, setOpen] = useState(false)
  return (
    <>
      <Button ref={triggerRef}>Stays</Button>
      {isOpen ? null : (
        <Button
          // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop -- the call site's own handler is what is under test
          onPress={() => {
            setOpen(true)
          }}
        >
          Goes
        </Button>
      )}
      <Popover isOpen={isOpen}>
        <Popover.Content triggerRef={triggerRef}>
          <Popover.Title>Headline</Popover.Title>
          <Button
            // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop -- as above
            onPress={() => {
              setOpen(false)
            }}
          >
            Close
          </Button>
        </Popover.Content>
      </Popover>
    </>
  )
}

/** A menu whose one item opens `make`'s surface, held open by the page. */
function FromMenuItem({ make }: { make: (props: FromMenu) => ReactNode }) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [isOpen, setOpen] = useState(false)
  return (
    <>
      <Menu>
        <Button ref={triggerRef}>More</Button>
        <Menu.Content
          // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop -- the call site's own handler is what is under test
          onAction={() => {
            setOpen(true)
          }}
        >
          <Menu.Item id="open">Open it</Menu.Item>
        </Menu.Content>
      </Menu>
      {make({ isOpen, onOpenChange: setOpen, triggerRef })}
    </>
  )
}

let host: HTMLElement | null = null

afterEach(() => {
  host?.remove()
  host = null
})

/**
 * A Popover placed by a button other than its trigger, whose field takes focus
 * before the surface can read what had it.
 */
function Anchored() {
  const anchor = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Button ref={anchor}>Anchor</Button>
      <Popover>
        <Button>Open</Button>
        <Popover.Content triggerRef={anchor}>
          <Popover.Title>Headline</Popover.Title>
          {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- what is under test */}
          <input aria-label="Field" autoFocus />
        </Popover.Content>
      </Popover>
    </>
  )
}

/** A Popover a field in it closes from its own keydown, on Enter. */
function Closing() {
  const [isOpen, setOpen] = useState(false)
  return (
    <Popover isOpen={isOpen} onOpenChange={setOpen}>
      <Button>Open</Button>
      <Popover.Content>
        <Popover.Title>Headline</Popover.Title>
        <input
          aria-label="Field"
          // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop -- the call site's own handler is what is under test
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              setOpen(false)
            }
          }}
        />
      </Popover.Content>
    </Popover>
  )
}

/** Lets two frames go by, past the one focus comes back in. */
async function frames() {
  await act(
    async () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      }),
  )
}

/**
 * Holds every exit on the page until the returned call lets it end, so what a
 * test reads during one does not race its 150ms.
 */
function holdExits() {
  const hold = document.createElement('style')
  hold.textContent = '[data-exiting] { animation-duration: 600s !important }'
  document.head.append(hold)
  return () => {
    hold.remove()
  }
}

/** Starts the surface closing and returns it while its exit runs. */
async function leaving() {
  const open = surface()
  if (open === null) {
    throw new Error('expected an open surface')
  }
  pressEscape()
  await waitFor(() => {
    expect(open.hasAttribute('data-exiting')).toBe(true)
  })
  return open
}

/**
 * Renders the case with its surface portalled into a host of its own, and
 * opens it. `home` is where focus rests while it is open, if not inside it,
 * and where it goes back to.
 */
async function opened(item: Case) {
  host = document.createElement('div')
  document.body.append(host)
  const view = render(item.make(host))
  await item.prepare?.(view)
  const button = view.getByRole(item.role ?? 'button', { name: item.trigger })
  const home = item.field === undefined ? button : view.getByRole(item.field)
  // The menu a submenu opens from, which stays.
  const under = surface()
  await press(item, button)
  await waitFor(() => {
    expect(showing(item, home)).toBe(true)
  })
  return { button, home, under, view }
}

/** Opens the surface from its trigger, by a press or by its keys. */
async function press({ opensWith }: Case, button: HTMLElement) {
  if (opensWith === undefined) {
    await act(async () => userEvent.click(button))
    return
  }
  act(() => {
    button.focus()
  })
  await act(async () => userEvent.keyboard(opensWith))
}

function pressEscape() {
  act(() => {
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    })
  })
}

/** Waits until the exit has drawn a frame, so hiding it cancels it. */
async function running(closing: HTMLElement) {
  await waitFor(() => {
    const exit = closing.getAnimations().at(0)
    expect(Number(exit?.currentTime ?? 0)).toBeGreaterThan(0)
  })
}

/** Whether a surface has entered, open, with focus where it belongs. */
function showing({ field }: Case, home: HTMLElement) {
  const open = surface()
  return (
    open !== null &&
    !open.hasAttribute('data-entering') &&
    !open.hasAttribute('data-exiting') &&
    (field === undefined
      ? open.contains(document.activeElement)
      : document.activeElement === home)
  )
}

/**
 * The surface React Aria places in the case's host, the element its exit
 * runs on: the innermost, for a submenu inside its menu.
 */
function surface() {
  return surfaces().at(-1) ?? null
}

function surfaces() {
  return [
    ...(host ?? document).querySelectorAll<HTMLElement>('[data-placement]'),
  ]
}

describe('a surface reopened during its exit', () => {
  it.each(CASES)(
    '$name takes focus again, and Escape closes it',
    async (item) => {
      const { button, home, under } = await opened(item)
      const closing = await leaving()

      if (item.opensWith === undefined) {
        act(() => {
          button.click()
        })
      } else {
        await press(item, button)
      }
      await waitFor(() => {
        expect(showing(item, home)).toBe(true)
      })
      // A new surface, which is what moved focus in.
      expect(closing.isConnected).toBe(false)

      pressEscape()
      await waitFor(() => {
        expect(surface()).toBe(under)
        expect(document.activeElement).toBe(home)
      })
    },
  )
})

describe('a surface whose exit is cancelled', () => {
  it.each(CASES)(
    '$name still goes, and hands focus back to the trigger',
    async (item) => {
      const { home, under } = await opened(item)
      const closing = await leaving()
      await running(closing)

      // What a tab or a pane hiding its content partway does to the exit.
      const hidden = item.hides === 'surface' ? closing : host
      if (hidden !== null) {
        hidden.style.display = 'none'
      }
      await waitFor(() => {
        expect(closing.isConnected).toBe(false)
        expect(document.activeElement).toBe(home)
      })
      if (hidden !== null) {
        hidden.style.display = ''
      }
      expect(surface()).toBe(under)
    },
  )

  it('Tooltip still goes', async () => {
    host = document.createElement('div')
    document.body.append(host)
    const tooltip = (isOpen: boolean) => (
      <Tooltip container={host ?? undefined} isOpen={isOpen} label="Label">
        <Button>Open</Button>
      </Tooltip>
    )
    const view = render(tooltip(true))
    const open = await view.findByRole('tooltip')
    view.rerender(tooltip(false))
    const closing = surface()
    await waitFor(() => {
      expect(closing?.hasAttribute('data-exiting')).toBe(true)
    })
    expect(closing).toBe(open.closest('[data-placement]'))
    if (closing === null) {
      throw new Error('expected the tooltip to be leaving')
    }
    await running(closing)

    host.style.display = 'none'
    await waitFor(() => {
      expect(closing.isConnected).toBe(false)
    })
  })
})

describe('a surface during its exit', () => {
  it.each(CASES)(
    '$name holds no focus and is out of the accessibility tree',
    async (item) => {
      await opened(item)
      const closing = await leaving()

      expect(closing.inert).toBe(true)
      expect(closing.contains(document.activeElement)).toBe(false)
      // Tab from where focus rests lands nowhere inside it.
      await act(async () => userEvent.keyboard('{Tab}'))
      expect(closing.contains(document.activeElement)).toBe(false)
    },
  )

  it("keeps Select's ring on the field until focus is back on it", async () => {
    const select = CASES.find(({ name }) => name === 'Select')
    if (select === undefined) {
      throw new Error('expected a select case')
    }
    const { button } = await opened(select)
    const box = button.closest<HTMLElement>('[role=group]')
    if (box === null) {
      throw new Error('expected the field box')
    }
    expect(getComputedStyle(box).outlineStyle).toBe('solid')

    await leaving()
    // Read on every frame, the one focus rests on the body in included,
    // until the list has gone and focus is back on the field.
    const rings: string[] = []
    await act(
      async () =>
        new Promise<void>((resolve) => {
          const read = () => {
            rings.push(getComputedStyle(box).outlineStyle)
            if (surface() === null && document.activeElement === button) {
              resolve()
            } else {
              requestAnimationFrame(read)
            }
          }
          read()
        }),
    )
    expect(rings.length).toBeGreaterThan(2)
    expect(rings.filter((ring) => ring !== 'solid')).toEqual([])
  })
})

describe('focus handed back from a leaving surface', () => {
  // Run several times, since whether focus was rescued once it had landed
  // on an inert item was a race that went either way.
  it.each([1, 2, 3, 4])(
    "goes to the menu's trigger when an item in a submenu is chosen, run %i",
    async () => {
      const view = render(
        <Menu>
          <Button>Open</Button>
          <Menu.Content>
            <Menu.Submenu>
              <Menu.Item id="parent">Parent</Menu.Item>
              <Menu.Content>
                <Menu.Item id="child">Child</Menu.Item>
              </Menu.Content>
            </Menu.Submenu>
          </Menu.Content>
        </Menu>,
      )
      const button = view.getByRole('button', { name: 'Open' })
      act(() => {
        button.focus()
      })
      await act(async () => userEvent.keyboard('{Enter}'))
      await waitFor(() => {
        expect(document.activeElement?.textContent).toBe('Parent')
      })
      await act(async () => userEvent.keyboard('{ArrowRight}'))
      await waitFor(() => {
        expect(document.activeElement?.textContent).toBe('Child')
      })

      const letGo = holdExits()
      onTestFinished(letGo)
      await act(async () => userEvent.keyboard('{Enter}'))
      // Back on the trigger while both surfaces are still leaving, rather
      // than whenever React Aria next restores focus.
      await waitFor(() => {
        expect(document.activeElement).toBe(button)
        expect(
          document.querySelector('[data-placement][data-exiting]'),
        ).not.toBeNull()
      })
      letGo()
      await waitFor(() => {
        expect(document.querySelector('[data-placement]')).toBeNull()
      })
      expect(document.activeElement).toBe(button)
    },
  )

  it.each(FROM_MENU)(
    "does not get lost when a $name opened from a menu's item closes",
    async ({ make }) => {
      const view = render(<FromMenuItem make={make} />)
      const button = view.getByRole('button', { name: 'More' })
      act(() => {
        button.focus()
      })
      await act(async () => userEvent.keyboard('{Enter}'))
      const item = await view.findByRole('menuitem', { name: 'Open it' })
      await waitFor(() => {
        expect(document.activeElement).toBe(item)
      })
      await act(async () => userEvent.keyboard('{Enter}'))
      // The menu has gone, and the item with it, and focus is in the surface
      // before it closes.
      await waitFor(() => {
        expect(item.isConnected).toBe(false)
        expect([button, document.body]).not.toContain(document.activeElement)
      })

      await act(async () => userEvent.keyboard('{Escape}'))
      await waitFor(() => {
        expect(document.activeElement).toBe(button)
      })
    },
  )

  it('goes to the triggerRef when what opened the Popover is gone', async () => {
    const view = render(<FromGoneButton />)
    act(() => {
      view.getByRole('button', { name: 'Goes' }).focus()
    })
    await act(async () => userEvent.keyboard('{Enter}'))
    const close = await view.findByRole('button', { name: 'Close' })
    act(() => {
      close.focus()
    })

    // The button that opened it comes back as it closes, as a new element
    // rather than the one that held focus.
    await act(async () => userEvent.keyboard('{Enter}'))
    await waitFor(() => {
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Stays' }),
      )
    })
  })

  it('goes to the trigger, not the anchor, when a field took focus first', async () => {
    const view = render(<Anchored />)
    const button = view.getByRole('button', { name: 'Open' })
    await act(async () => userEvent.click(button))
    await waitFor(() => {
      expect(document.activeElement).toBe(
        view.getByRole('textbox', { name: 'Field' }),
      )
    })

    await act(async () => userEvent.keyboard('{Escape}'))
    await waitFor(() => {
      expect(document.activeElement).toBe(button)
    })
  })

  // The list is placed by the field's box, which takes no focus, so the box
  // is passed over for the field's own button.
  it('goes to the field of a Select opened with nothing focused', async () => {
    const view = render(<Select defaultOpen label="Label" options={OPTIONS} />)
    await waitFor(() => {
      expect(surface()?.contains(document.activeElement)).toBe(true)
    })

    await act(async () => userEvent.keyboard('{Escape}'))
    await waitFor(() => {
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: /Label/ }),
      )
    })
  })

  it('does not open a hover Popover again as Escape closes it', async () => {
    const view = render(
      <>
        <button type="button">Before</button>
        <Popover closeDelay={0} delay={0} trigger="hover">
          <Button>Open</Button>
          <Popover.Content>
            <Popover.Title>Headline</Popover.Title>
            <Button>Inside</Button>
          </Popover.Content>
        </Popover>
      </>,
    )
    act(() => {
      view.getByRole('button', { name: 'Before' }).focus()
    })
    // Focus reaching the trigger opens it, as a pointer resting there does.
    await act(async () => userEvent.keyboard('{Tab}'))
    const inside = await view.findByRole('button', { name: 'Inside' })
    act(() => {
      inside.focus()
    })

    await act(async () => userEvent.keyboard('{Escape}'))
    await waitFor(() => {
      expect(document.querySelector('[data-placement]')).toBeNull()
    })
    await frames()
    expect(document.querySelector('[data-placement]')).toBeNull()
    expect(document.activeElement).toBe(
      view.getByRole('button', { name: 'Open' }),
    )
  })

  it("does not open a Popover again from the Enter that closed it in a field's keydown", async () => {
    const view = render(<Closing />)
    const button = view.getByRole('button', { name: 'Open' })
    await act(async () => userEvent.click(button))
    const field = await view.findByRole('textbox', { name: 'Field' })
    act(() => {
      field.focus()
    })

    // The browser's own click for Enter comes after the keydown, and lands
    // wherever focus is by then.
    await act(async () => userEvent.keyboard('{Enter}'))
    await waitFor(() => {
      expect(document.querySelector('[data-placement]')).toBeNull()
      expect(document.activeElement).toBe(button)
    })
    await frames()
    expect(document.querySelector('[data-placement]')).toBeNull()
  })
})
