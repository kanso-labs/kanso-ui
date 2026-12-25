import type { ReactNode } from 'react'

import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import Button from '../components/button'
import ColorPicker from '../components/color-picker'
import DatePicker from '../components/date-picker'
import DateRangePicker from '../components/date-range-picker'
import FabMenu from '../components/fab-menu'
import ListBox from '../components/list-box'
import Menu from '../components/menu'
import Popover from '../components/popover'
import SearchView from '../components/search-view'
import Select from '../components/select'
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
  /** Renders the trigger, portalling the surface into `container`. */
  make: (container: Element) => ReactNode
  name: string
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

let host: HTMLElement | null = null

afterEach(() => {
  host?.remove()
  host = null
})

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

/** Renders the case with its surface portalled into a host of its own. */
async function opened({ make, trigger }: Case) {
  host = document.createElement('div')
  document.body.append(host)
  const view = render(make(host))
  const button = view.getByRole('button', { name: trigger })
  await act(async () => userEvent.click(button))
  await waitFor(() => {
    const open = surface()
    expect(open).not.toBeNull()
    expect(open?.hasAttribute('data-entering')).toBe(false)
    expect(open?.contains(document.activeElement)).toBe(true)
  })
  return { button, view }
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

/** The surface React Aria places, the element its exit runs on. */
function surface() {
  return document.querySelector<HTMLElement>('[data-placement]')
}

describe('a surface reopened during its exit', () => {
  it.each(CASES)(
    '$name takes focus again, and Escape closes it',
    async (item) => {
      const { button } = await opened(item)
      const closing = await leaving()

      act(() => {
        button.click()
      })
      await waitFor(() => {
        const open = surface()
        expect(open).not.toBeNull()
        expect(open?.hasAttribute('data-exiting')).toBe(false)
        expect(open?.contains(document.activeElement)).toBe(true)
      })
      // A new surface, which is what moved focus in.
      expect(closing.isConnected).toBe(false)

      pressEscape()
      await waitFor(() => {
        expect(surface()).toBeNull()
        expect(document.activeElement).toBe(button)
      })
    },
  )
})

describe('a surface whose exit is cancelled', () => {
  it.each(CASES)(
    '$name still goes, and hands focus back to the trigger',
    async (item) => {
      const { button } = await opened(item)
      const closing = await leaving()
      await running(closing)

      // What a tab or a pane hiding its content partway does to the exit.
      if (host !== null) {
        host.style.display = 'none'
      }
      await waitFor(() => {
        expect(closing.isConnected).toBe(false)
        expect(document.activeElement).toBe(button)
      })
      if (host !== null) {
        host.style.display = ''
      }
      expect(surface()).toBeNull()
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
    expect(getComputedStyle(box).outlineStyle).toBe('solid')
    await waitFor(() => {
      expect(surface()).toBeNull()
      expect(document.activeElement).toBe(button)
    })
    expect(getComputedStyle(box).outlineStyle).toBe('solid')
  })
})
