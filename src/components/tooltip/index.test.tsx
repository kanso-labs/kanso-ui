import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import Tooltip from '.'
import { SearchGlyph } from '../../glyphs'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'
import Button from '../button'
import IconButton from '../icon-button'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for without
// depending on the browser having applied a rule these tests are the first
// thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  container: { backgroundColor: colors.ink },
  text: { color: colors.onInk },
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
  container: classesOf(stylex.props(probeStyles.container)),
  text: classesOf(stylex.props(probeStyles.text)),
}

function blur(element: HTMLElement) {
  act(() => {
    element.blur()
  })
}

// Focus is moved for real rather than fired as an event: React Aria ignores
// a focus event whose target is not the active element, so a synthetic one
// never reaches the tooltip's state.
function focus(element: HTMLElement) {
  act(() => {
    element.focus()
  })
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

/** The tooltip, with its fade finished. */
function settled(tooltip: HTMLElement) {
  for (const animation of tooltip.getAnimations()) {
    animation.finish()
  }
  return tooltip
}

// Room above the trigger, so a tooltip asked to open there is not flipped
// for want of space. Hoisted for react-perf's no-new-object-as-prop.
const ROOM_ABOVE = { paddingBlockStart: '200px' }

// The trigger at the bottom of the window, with no room below it.
const AT_THE_BOTTOM = { paddingBlockStart: 'calc(100vh - 40px)' }

// Room on every side, so a tooltip lined up with an edge of the element is
// not pushed back in from the edge of the window. As wide as its content
// plus that room rather than as wide as the window: in the runner's narrow
// window the padding left the content almost no width, and a Button is never
// wider than its container, so the trigger shrank below the tooltip it is
// meant to be wider than.
const ROOM_AROUND = { inlineSize: 'max-content', padding: '200px' }

// How far the tooltip's start and end sit in from the element's, opened
// below it with the alignment asked for. The element is wider than the
// tooltip, so the two can only share the edge that was asked for.
function alignedEdges(align: 'center' | 'end' | 'start') {
  const view = render(
    <div style={ROOM_AROUND}>
      <Tooltip align={align} defaultOpen label="Label" side="bottom">
        <Button>Trigger</Button>
      </Tooltip>
    </div>,
  )
  const trigger = view
    .getByRole('button', { name: 'Trigger' })
    .getBoundingClientRect()
  const tooltip = settled(view.getByRole('tooltip')).getBoundingClientRect()
  view.unmount()
  return {
    end: trigger.right - tooltip.right,
    start: tooltip.left - trigger.left,
  }
}

function keyboardModality() {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  fireEvent.keyUp(document.body, { key: 'Tab' })
}

// React Aria opens a tooltip on hover only once the pointer has moved,
// and on focus only from the keyboard, both read from a modality it keeps
// for the whole page. Each test sets the one it needs, since the test
// before it leaves its own behind.
function pointerModality() {
  fireEvent.pointerMove(document.body, { pointerType: 'mouse' })
}

function setup(props: Partial<Parameters<typeof Tooltip>[0]> = {}) {
  const view = render(
    <div style={ROOM_ABOVE}>
      <Tooltip label="Supporting text" {...props}>
        <Button>Trigger</Button>
      </Tooltip>
    </div>,
  )
  return { ...view, trigger: view.getByRole('button', { name: 'Trigger' }) }
}

describe('tooltip', () => {
  describe('semantics', () => {
    it('renders nothing until the element is hovered or focused', () => {
      const view = setup()
      expect(view.queryByRole('tooltip')).toBeNull()
      expect(view.trigger).not.toBeNull()
    })

    // React Aria opens on focus without a delay, which is what a keyboard
    // reaches the tooltip with.
    it('opens on focus', async () => {
      const view = setup()
      focus(view.trigger)

      const tooltip = await view.findByRole('tooltip')
      expect(tooltip.textContent).toBe('Supporting text')
    })

    // The name form, the default: the label shows the button's name, and
    // nothing describes the button, so the word is read once.
    it('leaves a control it names undescribed while open', async () => {
      const view = render(
        <Tooltip label="Search">
          <IconButton aria-label="Search">
            <SearchGlyph />
          </IconButton>
        </Tooltip>,
      )
      const trigger = view.getByRole('button', { name: 'Search' })
      focus(trigger)

      const tooltip = await view.findByRole('tooltip')
      expect(tooltip.textContent).toBe('Search')
      expect(trigger).toHaveAccessibleName('Search')
      expect(trigger).toHaveAccessibleDescription('')
      expect(trigger.hasAttribute('aria-describedby')).toBe(false)
    })

    it('describes the control by a hint, leaving its name alone', async () => {
      const view = render(
        <Tooltip label="Ctrl+K" purpose="hint">
          <IconButton aria-label="Search">
            <SearchGlyph />
          </IconButton>
        </Tooltip>,
      )
      const trigger = view.getByRole('button', { name: 'Search' })
      focus(trigger)

      const tooltip = await view.findByRole('tooltip')
      expect(trigger).toHaveAccessibleName('Search')
      expect(trigger).toHaveAccessibleDescription('Ctrl+K')
      expect(trigger.getAttribute('aria-describedby')).toBe(tooltip.id)
    })

    it('closes when focus leaves', async () => {
      const view = setup()
      focus(view.trigger)
      await view.findByRole('tooltip')

      blur(view.trigger)
      await waitFor(() => {
        expect(view.queryByRole('tooltip')).toBeNull()
      })
    })

    it('shows from the start when told to', () => {
      const view = setup({ defaultOpen: true })
      expect(view.getByRole('tooltip').textContent).toBe('Supporting text')
    })

    it('reports without opening when controlled', () => {
      const onOpenChange = vi.fn<(open: boolean) => void>()
      const view = setup({ isOpen: false, onOpenChange })
      focus(view.trigger)

      expect(onOpenChange).toHaveBeenCalledWith(true)
      expect(view.queryByRole('tooltip')).toBeNull()
    })

    it('is dismissed by Escape', async () => {
      const view = setup({ defaultOpen: true })
      expect(view.getByRole('tooltip')).not.toBeNull()

      fireEvent.keyDown(document.activeElement ?? document.body, {
        key: 'Escape',
      })
      await waitFor(() => {
        expect(view.queryByRole('tooltip')).toBeNull()
      })
    })
  })

  // WCAG 1.4.13: content shown on hover can be hovered itself without
  // leaving, and stays until the pointer or focus leaves or Escape closes it.
  describe('content on hover or focus', () => {
    it('stays open while the pointer moves from the control onto it', async () => {
      // React Aria's tooltip state takes the clock it starts on, so the
      // fake one is installed before anything renders.
      vi.useFakeTimers()
      const view = setup()
      try {
        pointerModality()
        await userEvent.hover(view.trigger)
        act(() => {
          vi.advanceTimersByTime(600)
        })
        const tooltip = view.getByRole('tooltip')

        await userEvent.hover(tooltip)
        act(() => {
          vi.advanceTimersByTime(2000)
        })
        expect(view.getByRole('tooltip')).toBe(tooltip)

        await userEvent.unhover(tooltip)
        act(() => {
          vi.advanceTimersByTime(2000)
        })
      } finally {
        vi.useRealTimers()
      }
      // The fade out runs on the document's timeline, which the fake clock
      // does not drive.
      await waitFor(() => {
        expect(view.queryByRole('tooltip')).toBeNull()
      })
    })

    it('stays open while the pointer rests on the control', async () => {
      vi.useFakeTimers()
      try {
        const view = setup()
        pointerModality()
        await userEvent.hover(view.trigger)
        act(() => {
          vi.advanceTimersByTime(600)
        })
        const tooltip = view.getByRole('tooltip')

        act(() => {
          vi.advanceTimersByTime(30_000)
        })
        expect(view.getByRole('tooltip')).toBe(tooltip)
        await userEvent.unhover(view.trigger)
      } finally {
        vi.useRealTimers()
      }
    })

    it('stays open while the control holds focus', async () => {
      // React Aria's tooltip state takes the clock it starts on, so the
      // fake one is installed before anything renders.
      vi.useFakeTimers()
      const view = setup()
      try {
        keyboardModality()
        focus(view.trigger)
        const tooltip = view.getByRole('tooltip')

        act(() => {
          vi.advanceTimersByTime(30_000)
        })
        expect(view.getByRole('tooltip')).toBe(tooltip)

        blur(view.trigger)
        act(() => {
          vi.advanceTimersByTime(2000)
        })
      } finally {
        vi.useRealTimers()
      }
      await waitFor(() => {
        expect(view.queryByRole('tooltip')).toBeNull()
      })
    })
  })

  describe('appearance', () => {
    // Kanso's tooltip: an ink label with its text in on-ink.
    it('draws the label in ink, its text in on-ink', () => {
      const view = setup({ defaultOpen: true })
      const tooltip = view.getByRole('tooltip')

      expect(hasClasses(tooltip, CLASSES.container)).toBe(true)
      expect(hasClasses(tooltip, CLASSES.text)).toBe(true)
    })

    // 6px above and below and 10px at the ends, 12/16 at weight 500, an 8px
    // corner, and at most 240px wide.
    it("takes Kanso's padding, type, corner and width", () => {
      const view = setup({ defaultOpen: true })
      const tooltip = settled(view.getByRole('tooltip'))
      const style = getComputedStyle(tooltip)

      expect(style.paddingTop).toBe('6px')
      expect(style.paddingLeft).toBe('10px')
      expect(style.paddingRight).toBe('10px')
      expect(style.fontSize).toBe('12px')
      expect(style.lineHeight).toBe('16px')
      expect(style.fontWeight).toBe('500')
      expect(style.borderTopLeftRadius).toBe('8px')
      expect(tooltip.getBoundingClientRect().height).toBe(28)
    })

    it('wraps a long label at 240px', () => {
      const view = setup({
        defaultOpen: true,
        label: 'Supporting text long enough to pass the width it allows',
      })
      const tooltip = settled(view.getByRole('tooltip'))

      expect(tooltip.getBoundingClientRect().width).toBeLessThanOrEqual(240)
      expect(tooltip.getBoundingClientRect().height).toBeGreaterThan(28)
    })
  })

  describe('elevation', () => {
    // Kanso's `shadow-2`.
    it('casts a shadow', () => {
      const view = setup({ defaultOpen: true })
      const tooltip = settled(view.getByRole('tooltip'))

      expect(getComputedStyle(tooltip).boxShadow).not.toBe('none')
    })

    // The shadow is gone under forced colours, so its edge there is the
    // border, drawn in the text colour round a fill the mode paints in the
    // page's.
    it('keeps its border under forced colours', () => {
      const view = setup({ defaultOpen: true })
      const rules = declarationsHeld(
        view.getByRole('tooltip'),
        'forced-colors: active',
      )

      expect(rules.get('border-top-style')).toBe('solid')
      expect(rules.get('border-top-width')).toBe('1px')
      expect(rules.get('border-top-color')).toBe('canvastext')
    })
  })

  describe('motion', () => {
    // It fades in, and appears at once for a reader who asked for less
    // motion.
    it('fades in, and not at all under reduced motion', () => {
      const view = setup({ defaultOpen: true })
      const { reduced, resting } = reducedMotionOf(
        view.getByRole('tooltip'),
        'animation-duration',
      )

      expect(resting).toBeDefined()
      expect(resting).not.toBe('0s')
      expect(reduced).toBe('0s')
    })
  })

  describe('placement', () => {
    // React Aria reports where it actually put the tooltip, which is what
    // the entry's origin follows.
    it('opens below the element by default', () => {
      const view = setup({ defaultOpen: true })
      const tooltip = settled(view.getByRole('tooltip'))

      expect(tooltip.getAttribute('data-placement')).toBe('bottom')
      expect(tooltip.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        view.trigger.getBoundingClientRect().bottom,
      )
    })

    // No room below at the bottom of the window, so it opens above instead —
    // which is React Aria's, and what the entry's origin follows.
    it('flips to the other side when there is no room', () => {
      const view = render(
        <div style={AT_THE_BOTTOM}>
          <Tooltip defaultOpen label="Supporting text">
            <Button>Trigger</Button>
          </Tooltip>
        </div>,
      )
      expect(
        settled(view.getByRole('tooltip')).getAttribute('data-placement'),
      ).toBe('top')
    })

    it('opens on the side it is asked for', () => {
      const view = setup({ defaultOpen: true, side: 'top' })
      const tooltip = settled(view.getByRole('tooltip'))

      expect(tooltip.getAttribute('data-placement')).toBe('top')
      expect(tooltip.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        view.trigger.getBoundingClientRect().top,
      )
    })

    // `align` goes through the overlay module's mapping onto React Aria's
    // placements, the one `Popover` and `Menu` use.
    it('lines up with the start or the end of the element when asked', () => {
      const start = alignedEdges('start')
      const end = alignedEdges('end')
      const centre = alignedEdges('center')

      // Within a pixel rather than exact: the tooltip is placed at the
      // fractional positions its text measures to, which differ by font.
      expect(Math.abs(start.start)).toBeLessThanOrEqual(1)
      expect(start.end).toBeGreaterThan(1)
      expect(Math.abs(end.end)).toBeLessThanOrEqual(1)
      expect(end.start).toBeGreaterThan(1)
      expect(Math.abs(centre.start - centre.end)).toBeLessThanOrEqual(1)
    })

    it("leaves Kanso's 4 between the element and the tooltip", () => {
      const view = setup({ defaultOpen: true })
      const gap =
        settled(view.getByRole('tooltip')).getBoundingClientRect().top -
        view.trigger.getBoundingClientRect().bottom

      expect(Math.round(gap)).toBe(4)
    })
  })
})
