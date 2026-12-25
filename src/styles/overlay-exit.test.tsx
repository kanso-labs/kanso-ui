import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import Button from '../components/button'
import ColorPicker from '../components/color-picker'
import ComboBox from '../components/combo-box'
import DatePicker from '../components/date-picker'
import DateRangePicker from '../components/date-range-picker'
import FabMenu from '../components/fab-menu'
import ListBox from '../components/list-box'
import Popover from '../components/popover'
import SearchView from '../components/search-view'
import Select from '../components/select'
import Tooltip from '../components/tooltip'
import { reducedMotionOf } from './stylesheet.testing'

// Every anchored surface leaves quicker than it arrived, on the accelerating
// curve, and takes no press from the moment it starts to leave — see the
// note on exits in src/styles/overlay.ts. Menu pins the same in its own
// tests, since its fade is Kanso's rather than the shared one.

const ACCELERATE = 'cubic-bezier(0.3, 0, 0.8, 0.15)'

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

interface Case {
  /** Starts the surface closing. */
  close: (view: ReturnType<typeof render>) => void
  /** The exit's duration, the token it reads as the page computes it. */
  exit: string
  name: string
  /** Renders the surface open and returns the element that moves. */
  open: () => Promise<{ surface: HTMLElement; view: ReturnType<typeof render> }>
  /** Whether it grows from the shared overlay's scale. */
  scales: boolean
}

/**
 * The element the entry animation is on, walking out from the one carrying
 * the role, since React Aria nests the dialog or the list inside the surface
 * that moves.
 */
function animatedAncestor(from: Element): HTMLElement {
  for (
    let element: Element | null = from;
    element !== null;
    element = element.parentElement
  ) {
    if (
      element instanceof HTMLElement &&
      getComputedStyle(element).animationName !== 'none'
    ) {
      return element
    }
  }

  throw new Error('expected an ancestor to carry an entry animation')
}

function findKeyframes(
  rules: CSSRuleList,
  name: string,
): CSSKeyframesRule | undefined {
  for (const rule of rules) {
    if (rule instanceof CSSKeyframesRule && rule.name === name) {
      return rule
    }
    if (rule instanceof CSSGroupingRule) {
      const found = findKeyframes(rule.cssRules, name)
      if (found !== undefined) {
        return found
      }
    }
  }

  return undefined
}

/** The keyframes rule a running animation names, read off the stylesheet. */
function keyframesNamed(name: string) {
  for (const sheet of document.styleSheets) {
    const found = findKeyframes(sheet.cssRules, name)
    if (found !== undefined) {
      return found
    }
  }

  throw new Error(`expected the stylesheet to hold @keyframes ${name}`)
}

function pressEscape() {
  act(() => {
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    })
  })
}

const CASES: readonly Case[] = [
  {
    close: pressEscape,
    exit: '0.15s',
    name: 'Popover',
    open: async () => {
      const view = render(
        <Popover defaultOpen>
          <Button>Open</Button>
          <Popover.Content>
            <Popover.Title>Headline</Popover.Title>
          </Popover.Content>
        </Popover>,
      )
      return {
        surface: animatedAncestor(await view.findByRole('dialog')),
        view,
      }
    },
    scales: true,
  },
  {
    // Opened and closed by its prop, as the tooltip is.
    close: (view) => {
      view.rerender(<Select isOpen={false} label="Label" options={OPTIONS} />)
    },
    exit: '0.15s',
    name: 'Select',
    open: async () => {
      const view = render(<Select isOpen label="Label" options={OPTIONS} />)
      return {
        surface: animatedAncestor(await view.findByRole('listbox')),
        view,
      }
    },
    scales: true,
  },
  {
    close: pressEscape,
    exit: '0.15s',
    name: 'ComboBox',
    open: async () => {
      const view = render(<ComboBox label="Label" options={OPTIONS} />)
      fireEvent.click(view.getByRole('button'))
      return {
        surface: animatedAncestor(await view.findByRole('listbox')),
        view,
      }
    },
    scales: true,
  },
  {
    close: pressEscape,
    exit: '0.15s',
    name: 'SearchView',
    open: async () => {
      const view = render(
        <SearchView defaultOpen>
          <Button>Open</Button>
          <SearchView.Content label="Search">
            <ListBox aria-label="Results">
              <ListBox.Item id="first">First item</ListBox.Item>
            </ListBox>
          </SearchView.Content>
        </SearchView>,
      )
      return {
        surface: animatedAncestor(await view.findByRole('dialog')),
        view,
      }
    },
    // Its scale depends on the width; it has tests of its own below.
    scales: false,
  },
  {
    close: pressEscape,
    exit: '0.15s',
    name: 'DatePicker',
    open: async () => {
      const view = render(<DatePicker defaultOpen label="Label" />)
      return {
        surface: animatedAncestor(await view.findByRole('dialog')),
        view,
      }
    },
    scales: true,
  },
  {
    close: pressEscape,
    exit: '0.15s',
    name: 'DateRangePicker',
    open: async () => {
      const view = render(<DateRangePicker defaultOpen label="Label" />)
      return {
        surface: animatedAncestor(await view.findByRole('dialog')),
        view,
      }
    },
    scales: true,
  },
  {
    close: pressEscape,
    exit: '0.15s',
    name: 'ColorPicker',
    open: async () => {
      const view = render(
        <ColorPicker defaultOpen defaultValue="#6750A4" label="Label" />,
      )
      return {
        surface: animatedAncestor(await view.findByRole('dialog')),
        view,
      }
    },
    scales: true,
  },
  {
    close: pressEscape,
    exit: '0.15s',
    name: 'FabMenu',
    open: async () => {
      const view = render(
        <FabMenu aria-label="Label" defaultOpen icon={null}>
          <FabMenu.Item id="first">First item</FabMenu.Item>
        </FabMenu>,
      )
      return {
        surface: animatedAncestor(await view.findByRole('menu')),
        view,
      }
    },
    scales: false,
  },
  {
    // A tooltip opened by its prop closes by it too: nothing on the page
    // holds focus for Escape to reach.
    close: (view) => {
      view.rerender(
        <Tooltip isOpen={false} label="Supporting text">
          <Button>Open</Button>
        </Tooltip>,
      )
    },
    exit: '0.1s',
    name: 'Tooltip',
    open: async () => {
      const view = render(
        <Tooltip isOpen label="Supporting text">
          <Button>Open</Button>
        </Tooltip>,
      )
      return {
        surface: animatedAncestor(await view.findByRole('tooltip')),
        view,
      }
    },
    scales: false,
  },
]

/** Opens the case, starts it closing, and reads it while React Aria holds
 * it on the page for its exit. */
async function closing({ close, open }: Case) {
  const { surface, view } = await open()
  const entering = getComputedStyle(surface)
  const entry = {
    duration: entering.animationDuration,
    name: entering.animationName,
    pointerEvents: entering.pointerEvents,
  }

  close(view)
  await waitFor(() => {
    expect(surface.hasAttribute('data-exiting')).toBe(true)
  })

  return { entry, surface }
}

function seconds(duration: string) {
  return Number.parseFloat(duration)
}

describe('an anchored surface as it closes', () => {
  it.each(CASES)('$name leaves quicker than it arrived', async (item) => {
    const { entry, surface } = await closing(item)
    const style = getComputedStyle(surface)

    expect(style.animationName).not.toBe('none')
    expect(style.animationName).not.toBe(entry.name)
    expect(seconds(style.animationDuration)).toBeGreaterThan(0)
    expect(seconds(style.animationDuration)).toBeLessThan(
      seconds(entry.duration),
    )
    expect(style.animationDuration).toBe(item.exit)
    expect(style.animationTimingFunction).toBe(ACCELERATE)
  })

  // Held at the end of its path for the frame between the animation ending
  // and React Aria unmounting it, so it does not flash back to full size.
  it.each(CASES)('$name holds its last frame', async (item) => {
    const { surface } = await closing(item)

    expect(getComputedStyle(surface).animationFillMode).toBe('forwards')
  })

  it.each(CASES)(
    '$name leaves at once for a reader who asked for less motion',
    async (item) => {
      const { surface } = await closing(item)
      const { reduced, resting } = reducedMotionOf(
        surface,
        'animation-duration',
      )

      // It moves to begin with, so the zero is the query's doing.
      expect(resting).toBeDefined()
      expect(resting).not.toBe('0s')
      expect(reduced).toBe('0s')
    },
  )

  it.each(CASES)(
    '$name lets a press through once it starts to close',
    async (item) => {
      const { entry, surface } = await closing(item)

      expect(entry.pointerEvents).not.toBe('none')
      expect(getComputedStyle(surface).pointerEvents).toBe('none')
      const { height, left, top, width } = surface.getBoundingClientRect()
      const hit = document.elementFromPoint(left + width / 2, top + height / 2)
      expect(hit === null || !surface.contains(hit)).toBe(true)
    },
  )
})

// Material Design's 0.8, since Kanso's motion tokens hold no scale. The
// keyframes read it from `--popup-scale-from`, which only a surface filling
// the window sets.
const SCALE_FROM = /^scale\(var\(--popup-scale-from, (0?\.\d+)\)\)$/

/** The scale a keyframe's transform falls back to with nothing set. */
function fallbackScale(transform: string | undefined) {
  return Number(SCALE_FROM.exec(transform ?? '')?.[1])
}

describe("the shared overlay's scale", () => {
  it.each(CASES.filter(({ scales }) => scales))(
    '$name grows from 80% and shrinks back to it',
    async (item) => {
      const { open } = item
      const { surface } = await open()
      const entry = keyframesNamed(getComputedStyle(surface).animationName)

      expect(fallbackScale(entry.findRule('from')?.style.transform)).toBe(0.8)
      expect(entry.findRule('to')?.style.transform).toBe('scale(1)')
      expect(
        getComputedStyle(surface).getPropertyValue('--popup-scale-from'),
      ).toBe('')
    },
  )

  it('shrinks back to 80% as it leaves', async () => {
    const popover = CASES.find(({ name }) => name === 'Popover')
    if (popover === undefined) {
      throw new Error('expected a popover case')
    }
    const { surface } = await closing(popover)
    const exit = keyframesNamed(getComputedStyle(surface).animationName)

    expect(exit.findRule('from')?.style.transform).toBe('scale(1)')
    expect(fallbackScale(exit.findRule('to')?.style.transform)).toBe(0.8)
  })
})

// Docked, the view comes out of what opened it like any anchored surface;
// full screen it is anchored to nothing, so it grows from its own centre and
// from 95% — see `viewStyles` in src/components/search-view.
describe("SearchView's growth", () => {
  const searchView = CASES.find(({ name }) => name === 'SearchView')
  const openSearchView = async () => {
    if (searchView === undefined) {
      throw new Error('expected a search view case')
    }
    return searchView.open()
  }

  afterEach(async () => {
    await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
  })

  it('grows from the edge it is docked by, from 80%', async () => {
    await page.viewport(1024, 768)
    const { surface } = await openSearchView()
    const style = getComputedStyle(surface)

    expect(surface.dataset.placement).toBe('bottom')
    expect(style.transformOrigin.endsWith(' 0px')).toBe(true)
    expect(style.getPropertyValue('--popup-scale-from')).toBe('')
  })

  it('grows from its own centre full screen, from 95%', async () => {
    await page.viewport(400, 700)
    const { surface } = await openSearchView()
    const style = getComputedStyle(surface)
    // The layout box, since the entry's scale shrinks the drawn one.
    const { offsetHeight, offsetWidth } = surface

    expect(style.transformOrigin).toBe(
      `${offsetWidth / 2}px ${offsetHeight / 2}px`,
    )
    expect(Number(style.getPropertyValue('--popup-scale-from'))).toBe(0.95)
  })
})
