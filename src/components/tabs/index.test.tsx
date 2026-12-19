import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import Tabs from '.'
import { enlargeText, settle } from '../../hooks/useEnlargedText.testing'
import {
  expectScrollFade,
  scrollFadeMasks,
} from '../../styles/scroll-fade.testing'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'
import { colors, typography } from '../../tokens/design.tokens.stylex'
import { spacingPx } from '../../tokens/values'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each state reaches for
// without depending on the browser having applied a rule these tests are the
// first thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  divider: { backgroundColor: colors.divider },
  focusRing: { backgroundColor: colors.focusRing },
  ink: { backgroundColor: colors.ink },
  inkColor: { color: colors.ink },
  inkMutedColor: { color: colors.inkMuted },
  // A phone's width, narrower than the six tabs below at their labels'
  // widths.
  phone: { inlineSize: '360px' },
  semibold: { fontWeight: typography.weightSemibold },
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
  inkColor: classesOf(stylex.props(probeStyles.inkColor)),
  inkMutedColor: classesOf(stylex.props(probeStyles.inkMutedColor)),
  semibold: classesOf(stylex.props(probeStyles.semibold)),
}

// An icon as the README asks for one: hidden from assistive technology,
// drawn in `currentColor`, and `1em` square so the slot's size is its own.
const ICON = (
  <svg
    aria-hidden="true"
    data-testid="icon"
    fill="currentColor"
    height="1em"
    viewBox="0 0 24 24"
    width="1em"
  >
    <circle cx="12" cy="12" r="8" />
  </svg>
)

function centreOf(box: {
  bottom: number
  left: number
  right: number
  top: number
}) {
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 }
}

// Focus as a keyboard brings it, which is what React Aria reports as
// focus-visible.
function focusByKeyboard(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  act(() => {
    element.focus()
  })
}

function hasClasses(element: HTMLElement, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

// The slot a tab draws its icon in: the first thing in its label.
function iconSlotOf(tab: HTMLElement) {
  const slot = tab.firstElementChild?.firstElementChild
  if (!(slot instanceof HTMLElement) || slot.querySelector('svg') === null) {
    throw new Error('expected the tab to draw an icon slot first')
  }
  return slot
}

// The active indicator is the label span's `::after`, so it is read as the
// browser resolved it rather than as a class: a tab without one has no
// generated box, and its height reads as `auto`.
// The indicator is an element React Aria renders inside the selected tab
// alone, so an unselected tab has none at all. While it slides, the tab it
// came from keeps its own marked `data-exiting` until the transition ends —
// so "the indicator" is the one that is not on its way out.
function indicatorOf(tab: HTMLElement) {
  const found = tab.querySelector('[data-rac]:not([data-exiting])')
  return found instanceof HTMLElement ? found : null
}

// The badge's mark, which is hidden from assistive technology.
function markIn(tab: HTMLElement) {
  const mark = tab.querySelector('span[aria-hidden="true"]')
  if (!(mark instanceof HTMLElement)) {
    throw new Error('expected the tab to draw a badge')
  }
  return mark
}

// A colour as the browser resolves it, read off an element drawn in it.
function probe(style: stylex.StyleXStyles) {
  const view = render(<span data-testid="probe" {...stylex.props(style)} />)
  const colour = getComputedStyle(view.getByTestId('probe')).backgroundColor
  view.unmount()
  return colour
}

// A finger going down on the element's centre. A touch selects a tab only
// once it lifts, so an inactive tab stays inactive while it is held — where
// a mouse selects it on the way down.
function touchDown(element: Element) {
  const rect = element.getBoundingClientRect()
  fireEvent(
    element,
    new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'touch',
    }),
  )
}

// More tabs than a phone's width has room for at their labels' widths.
const MANY = [
  'First item',
  'Second item',
  'Third item',
  'Fourth item',
  'Fifth item',
  'Sixth item',
]

// Whether a tab's label is drawn whole: not clamped, not overflowing its
// span across, and painted inside the tab.
function isWhole(tab: HTMLElement) {
  const text = textOf(tab)
  const box = tab.getBoundingClientRect()
  const painted = paintedTextOf(tab)
  return (
    text.scrollHeight <= text.clientHeight &&
    text.scrollWidth <= text.clientWidth &&
    painted.top >= box.top &&
    painted.bottom <= box.bottom
  )
}

// A scrollable bar at a phone's width, on the tab `selectedKey` names.
function setupScrollable(selectedKey: string) {
  return render(
    <div {...stylex.props(probeStyles.phone)}>
      <Tabs selectedKey={selectedKey}>
        <Tabs.List>
          {MANY.map((key) => (
            <Tabs.Tab id={key} key={key}>
              {key}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>
    </div>,
  )
}

// A vertical bar beside a panel taller than its tabs, in `dir`.
function setupVertical(
  props: Partial<Parameters<typeof Tabs>[0]> = {},
  dir: 'ltr' | 'rtl' = 'ltr',
) {
  return render(
    <div dir={dir}>
      <Tabs defaultSelectedKey="first" orientation="vertical" {...props}>
        <Tabs.List>
          <Tabs.Tab id="first">First item</Tabs.Tab>
          <Tabs.Tab id="second">Second item</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel data-testid="panel" id="first">
          <div style={TALL}>First item</div>
        </Tabs.Panel>
        <Tabs.Panel id="second">Second item</Tabs.Panel>
      </Tabs>
    </div>,
  )
}

// A two-tab bar whose tabs both take `tab`, in the style `props` names.
function setupWith(
  props: Partial<Parameters<typeof Tabs>[0]> = {},
  tab: Partial<Parameters<typeof Tabs.Tab>[0]> = {},
) {
  return render(
    <Tabs defaultSelectedKey="first" {...props}>
      <Tabs.List>
        <Tabs.Tab id="first" {...tab}>
          First item
        </Tabs.Tab>
        <Tabs.Tab id="second" {...tab}>
          Second item
        </Tabs.Tab>
      </Tabs.List>
    </Tabs>,
  )
}

// The box a label's text is laid out in: its line, which is what the page
// measures the icon and the badge from.
function textBoxOf(tab: HTMLElement, text: string) {
  const span = [...tab.querySelectorAll('span')].find(
    (element) =>
      element.childElementCount === 0 && element.textContent === text,
  )
  if (span === undefined) {
    throw new Error(`expected the tab to carry the text "${text}"`)
  }
  return span.getBoundingClientRect()
}

// The span a tab's label is laid out in, which is what clamps it.
function textOf(tab: HTMLElement) {
  const span = [...tab.querySelectorAll('span')].find(
    (element) =>
      element.childElementCount === 0 &&
      element.textContent === tab.textContent,
  )
  if (span === undefined) {
    throw new Error('expected the tab to carry its label')
  }
  return span
}

// Hoisted, which is what react-perf's no-new-object-as-prop is after.
const TALL = { blockSize: '200px' }

// Every indicator the bar is drawing, which is two while one is sliding.
function indicatorsIn(view: ReturnType<typeof setup>) {
  return [
    ...view.getByRole('tablist').querySelectorAll('[role="tab"] > span > div'),
  ]
}

function indicatorStyleOf(tab: HTMLElement) {
  const indicator = indicatorOf(tab)
  if (indicator === null) {
    throw new Error('expected the tab to carry an indicator')
  }
  return getComputedStyle(indicator)
}

/**
 * The alpha of the state layer a tab lays over itself — the first stop of
 * its `background-image` gradient — or 0 when it lays none. Kanso's hover is
 * 8%, focus 10% and pressed 12%; reading the alpha proves which one is drawn.
 */
function layerAlphaOf(element: Element) {
  const image = getComputedStyle(element).backgroundImage
  if (image === 'none') {
    return 0
  }
  const stop = /(?:color\(srgb[^)]*\)|rgba?\([^)]*\))/u.exec(image)?.[0] ?? ''
  const alpha =
    /\/\s*([\d.]+)\)$/u.exec(stop)?.[1] ??
    /rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/u.exec(stop)?.[1]
  return alpha === undefined ? 1 : Number(alpha)
}

/**
 * The box a tab's label is painted in: its text's own extent, cut to any
 * element inside the tab that clips what overflows it. A clamped label
 * still lays out the lines it hides, and those are not painted.
 */
function paintedTextOf(tab: HTMLElement) {
  const range = document.createRange()
  range.selectNodeContents(tab)
  let { bottom, left, right, top } = range.getBoundingClientRect()
  for (const element of tab.querySelectorAll('*')) {
    if (getComputedStyle(element).overflow !== 'visible') {
      const clip = element.getBoundingClientRect()
      bottom = Math.min(bottom, clip.bottom)
      left = Math.max(left, clip.left)
      right = Math.min(right, clip.right)
      top = Math.max(top, clip.top)
    }
  }
  return { bottom, height: bottom - top, left, right, top }
}

function setup(props: Partial<Parameters<typeof Tabs>[0]> = {}) {
  const view = render(
    <Tabs defaultSelectedKey="first" {...props}>
      <Tabs.List>
        <Tabs.Tab id="first">First</Tabs.Tab>
        <Tabs.Tab id="second">Second</Tabs.Tab>
        <Tabs.Tab id="third">Third</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel id="first">First panel</Tabs.Panel>
      <Tabs.Panel id="second">Second panel</Tabs.Panel>
      <Tabs.Panel id="third">Third panel</Tabs.Panel>
    </Tabs>,
  )
  return {
    ...view,
    first: view.getByRole('tab', { name: 'First' }),
    second: view.getByRole('tab', { name: 'Second' }),
  }
}

/**
 * The two transition durations that reach `element` — the one it rests at and
 * the one `@media (prefers-reduced-motion: reduce)` gives it — read out of the
 * stylesheet through the shared walker in src/styles/stylesheet.testing.ts.
 */
function transitionDurations(element: Element) {
  return reducedMotionOf(element, 'transition-duration')
}

// A tab set whose second panel is taller than its first, which is what gives
// the panel box two heights to measure between.
function withPanels() {
  return render(
    <Tabs defaultSelectedKey="first">
      <Tabs.List aria-label="Label">
        <Tabs.Tab id="first">First item</Tabs.Tab>
        <Tabs.Tab id="second">Second item</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panels data-testid="panels">
        <Tabs.Panel id="first">First item</Tabs.Panel>
        <Tabs.Panel id="second">
          <div style={TALL}>Second item</div>
        </Tabs.Panel>
      </Tabs.Panels>
    </Tabs>,
  )
}

describe('tabs', () => {
  describe('semantics', () => {
    // The roles are the reason this wraps React Aria rather than styling a row
    // of buttons: a tab announces that it selects a panel, and a button does
    // not.
    it('exposes a tablist of tabs and the selected panel', () => {
      const view = render(
        <Tabs defaultSelectedKey="first">
          <Tabs.List>
            <Tabs.Tab id="first">First</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel id="first">First panel</Tabs.Panel>
        </Tabs>,
      )
      expect(view.getByRole('tablist')).not.toBeNull()
      expect(view.getByRole('tab')).not.toBeNull()
      expect(view.getByRole('tabpanel')).not.toBeNull()
    })

    it('marks only the active tab selected', () => {
      const { first, second } = setup()
      expect(first.getAttribute('aria-selected')).toBe('true')
      expect(second.getAttribute('aria-selected')).toBe('false')
    })

    it('points the active tab at the panel it controls', () => {
      const view = render(
        <Tabs defaultSelectedKey="first">
          <Tabs.List>
            <Tabs.Tab id="first">First</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel id="first">First panel</Tabs.Panel>
        </Tabs>,
      )
      const controls = view.getByRole('tab').getAttribute('aria-controls')
      expect(controls).not.toBeNull()
      expect(view.getByRole('tabpanel').id).toBe(controls)
    })
  })

  // Kanso's keyboard: Tab lands on the selected tab alone, and the arrows
  // move to the previous or next tab and select it, wrapping at the ends,
  // with Home and End going to the first and the last. Real key presses, so
  // React Aria's roving focus runs through the browser's own focus handling.
  describe('keyboard', () => {
    it('lands Tab on the selected tab alone', async () => {
      const view = render(
        <>
          <button type="button">Before</button>
          <Tabs defaultSelectedKey="second">
            <Tabs.List aria-label="Label">
              <Tabs.Tab id="first">First</Tabs.Tab>
              <Tabs.Tab id="second">Second</Tabs.Tab>
              <Tabs.Tab id="third">Third</Tabs.Tab>
            </Tabs.List>
          </Tabs>
        </>,
      )
      act(() => {
        view.getByRole('button', { name: 'Before' }).focus()
      })

      await userEvent.keyboard('{Tab}')

      expect(view.getByRole('tab', { name: 'Second' })).toHaveFocus()
      expect(
        view.getByRole('tab', { name: 'First' }).getAttribute('tabindex'),
      ).toBe('-1')
    })

    it('moves and selects with the arrows, wrapping at the ends', async () => {
      const view = setup()
      act(() => {
        view.first.focus()
      })

      await userEvent.keyboard('{ArrowRight}')
      expect(view.second).toHaveFocus()
      expect(view.second.getAttribute('aria-selected')).toBe('true')

      await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
      const third = view.getByRole('tab', { name: 'Third' })
      expect(third).toHaveFocus()
      expect(third.getAttribute('aria-selected')).toBe('true')

      await userEvent.keyboard('{ArrowRight}')
      expect(view.first).toHaveFocus()
    })

    it('goes to the first and the last with Home and End', async () => {
      const view = setup()
      act(() => {
        view.first.focus()
      })

      await userEvent.keyboard('{End}')
      expect(view.getByRole('tab', { name: 'Third' })).toHaveFocus()

      await userEvent.keyboard('{Home}')
      expect(view.first).toHaveFocus()
      expect(view.first.getAttribute('aria-selected')).toBe('true')
    })

    it('moves on from the selected tab into the panel with Tab', async () => {
      const view = setup()
      act(() => {
        view.first.focus()
      })

      await userEvent.keyboard('{Tab}')

      expect(view.getByRole('tabpanel')).toHaveFocus()
    })
  })

  describe('selection', () => {
    it('keeps its own selection when uncontrolled', () => {
      const { first, second } = setup()
      fireEvent.click(second)
      expect(second.getAttribute('aria-selected')).toBe('true')
      expect(first.getAttribute('aria-selected')).toBe('false')
    })

    // React Aria unmounts a panel the moment it is deselected, so the panel
    // on show is the only one in the DOM — getByRole throws if there were
    // two, which is what makes it the assertion.
    it('shows only the selected panel', () => {
      const view = render(
        <Tabs defaultSelectedKey="first">
          <Tabs.List>
            <Tabs.Tab id="first">First</Tabs.Tab>
            <Tabs.Tab id="second">Second</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel id="first">First panel</Tabs.Panel>
          <Tabs.Panel id="second">Second panel</Tabs.Panel>
        </Tabs>,
      )

      expect(view.getByRole('tabpanel').textContent).toBe('First panel')

      fireEvent.click(view.getByRole('tab', { name: 'Second' }))
      expect(view.getByRole('tabpanel').textContent).toBe('Second panel')
    })

    // Controlled means the call site owns the value: a click reports it and
    // nothing moves until the prop comes back different.
    it('does not move on its own when controlled', () => {
      const onSelectionChange = vi.fn<() => void>()
      const { first, second } = setup({
        onSelectionChange,
        selectedKey: 'first',
      })
      fireEvent.click(second)
      expect(onSelectionChange).toHaveBeenCalledTimes(1)
      expect(first.getAttribute('aria-selected')).toBe('true')
    })
  })

  // Kanso's bar: 48px tabs, each its label's width and 8px of room either
  // side, 8px apart, which is 24px from one label to the next, over a
  // `divider` hairline; `ink-muted` at weight 500, and `ink` at weight 600
  // with a 3px `ink` indicator when selected.
  describe('appearance', () => {
    it('sets a tab ink-muted at 500 and the selected one ink at 600', () => {
      const { first, second } = setup()

      expect(hasClasses(first, CLASSES.inkColor)).toBe(true)
      expect(hasClasses(first, CLASSES.semibold)).toBe(true)
      expect(hasClasses(second, CLASSES.inkMutedColor)).toBe(true)
      expect(hasClasses(second, CLASSES.semibold)).toBe(false)
      expect(getComputedStyle(first).fontWeight).toBe('600')
      expect(getComputedStyle(second).fontWeight).toBe('500')
    })

    it('sets the label at 15/20 in the plain face', () => {
      const { first } = setup()
      const style = getComputedStyle(first)

      expect(style.fontSize).toBe('15px')
      expect(style.lineHeight).toBe('20px')
    })

    it('leaves every tab transparent so the bar shows the page it sits on', () => {
      const { first, second } = setup()

      for (const tab of [first, second]) {
        expect(getComputedStyle(tab).backgroundColor).toBe('rgba(0, 0, 0, 0)')
        expect(getComputedStyle(tab).backgroundImage).toBe('none')
      }
    })

    it('draws a 3px ink indicator under the selected label alone', () => {
      const { first, second } = setup()
      const indicator = indicatorOf(first)!
      const style = getComputedStyle(indicator)
      const text = textBoxOf(first, 'First')
      const box = indicator.getBoundingClientRect()

      expect(style.height).toBe('3px')
      expect(style.backgroundColor).toBe(probe(probeStyles.ink))
      expect(style.borderTopLeftRadius).toBe('3px')
      expect(style.borderBottomLeftRadius).toBe('0px')
      expect(box.width).toBeCloseTo(text.width, 0)
      expect(box.bottom).toBeCloseTo(first.getBoundingClientRect().bottom, 0)
      expect(indicatorOf(second)).toBeNull()
    })

    it('moves the indicator when the selection changes', () => {
      const { first, second } = setup()
      fireEvent.click(second)

      expect(indicatorStyleOf(second).height).toBe('3px')
      expect(hasClasses(second, CLASSES.inkColor)).toBe(true)
      expect(hasClasses(first, CLASSES.inkMutedColor)).toBe(true)
    })

    // Kanso's page moves the indicator at once; the library keeps the
    // expressive slide, which reduced motion turns off below. What makes it
    // a slide rather than a switch: for as long as it is moving, the tab it
    // came from still holds an indicator.
    it('slides from one tab to the next rather than switching', async () => {
      const view = setup()
      const [first, second] = view.getAllByRole('tab')

      expect(indicatorsIn(view)).toHaveLength(1)

      fireEvent.click(second)

      const arriving = indicatorOf(second)
      const offset = Number.parseFloat(arriving?.style.translate ?? '')
      // Finite first: an unset `translate` parses to NaN, and NaN is not 0,
      // so the plain inequality passes on an indicator that never moved.
      expect(Number.isFinite(offset)).toBe(true)
      expect(offset).not.toBe(0)
      expect(indicatorsIn(view)).toHaveLength(2)

      await waitFor(() => {
        expect(indicatorsIn(view)).toHaveLength(1)
      })
      expect(indicatorOf(second)).not.toBeNull()
      expect(indicatorOf(first)).toBeNull()
    })

    // The indicator's width moves with its position. It was sized by two
    // insets, `auto`, which no transition reaches from the old width in
    // pixels, so it took the new label's width in the first frame while only
    // `translate` slid. The arriving indicator starts on the old one's box,
    // at either writing direction, and then transitions its width.
    it.each(['ltr', 'rtl'] as const)(
      "starts the arriving indicator on the old one's box, %s",
      (dir) => {
        const view = render(
          <div dir={dir}>
            <Tabs defaultSelectedKey="first">
              <Tabs.List>
                <Tabs.Tab id="first">First</Tabs.Tab>
                <Tabs.Tab id="second">Second item</Tabs.Tab>
              </Tabs.List>
            </Tabs>
          </div>,
        )
        const [first, second] = view.getAllByRole('tab')
        const before = indicatorOf(first)!.getBoundingClientRect()

        fireEvent.click(second)

        const start = indicatorOf(second)!.getBoundingClientRect()
        const end = textBoxOf(second, 'Second item')
        // The two labels differ, so a width that jumped cannot pass.
        expect(Math.abs(end.width - before.width)).toBeGreaterThan(20)
        expect(start.width).toBeCloseTo(before.width, 0)
        expect(start.left).toBeCloseTo(before.left, 0)
      },
    )

    it('transitions its width as it slides to a wider label', async () => {
      const { second } = setup()
      fireEvent.click(second)
      const arriving = indicatorOf(second)!

      await waitFor(() => {
        const sliding = arriving
          .getAnimations()
          .filter((animation) => animation instanceof CSSTransition)
          .map((animation) => animation.transitionProperty)
        // Chromium reports the transition by the physical longhand
        // `inline-size` resolves to in a horizontal writing mode.
        expect(sliding).toContain('width')
        expect(sliding).toContain('translate')
      })
    })

    // React Aria's shared element snapshots only the properties a transition
    // names, and reads `none` as an element that does not animate.
    it('names the properties it slides on, which is what animates it', () => {
      const { first } = setup()
      const indicator = indicatorStyleOf(first)

      expect(indicator.transitionProperty).toContain('translate')
      expect(indicator.transitionProperty).toContain('inline-size')
      expect(indicator.transitionDuration).not.toBe('0s')
    })

    it('makes each tab 48px tall and its label 8px in from either side', () => {
      const view = setup()
      const [first, second] = view.getAllByRole('tab')
      const text = textBoxOf(first, 'First')
      const box = first.getBoundingClientRect()

      expect(box.height).toBe(48)
      expect(text.left - box.left).toBeCloseTo(8, 0)
      expect(box.right - text.right).toBeCloseTo(8, 0)
      // 8px between the tabs, so 24px between one label and the next.
      expect(textBoxOf(second, 'Second').left - text.right).toBeCloseTo(24, 0)
    })

    it("gives each tab its label's width rather than an equal share", () => {
      const view = setup()
      const [first, second] = view.getAllByRole('tab')

      expect(first.getBoundingClientRect().width).not.toBeCloseTo(
        second.getBoundingClientRect().width,
        0,
      )
    })

    // The hairline lies along the tabs' foot, where the indicator covers it.
    it('draws a divider hairline along the bar, under the indicator', () => {
      const view = setup()
      const list = view.getByRole('tablist')
      const style = getComputedStyle(list)
      const tab = view.first.getBoundingClientRect()

      expect(style.backgroundImage).toContain(probe(probeStyles.divider))
      expect(style.backgroundSize).toMatch(/ 1px$/u)
      expect(list.getBoundingClientRect().bottom - 4).toBeCloseTo(tab.bottom, 0)
    })

    // Kanso's ring: 2px of focus-ring, 2px outside the tab, which the bar's
    // 4px of room keeps whole even where it scrolls.
    it('rings a tab reached by the keyboard, 2px outside it', () => {
      const view = setupWith({ keyboardActivation: 'manual' })
      const [, second] = view.getAllByRole('tab')

      focusByKeyboard(second)
      const style = getComputedStyle(second)

      expect(style.outlineStyle).toBe('solid')
      expect(style.outlineWidth).toBe('2px')
      expect(style.outlineOffset).toBe('2px')
      expect(style.outlineColor).toBe(probe(probeStyles.focusRing))
      expect(
        declarationsHeld(second, 'forced-colors: active').get('outline-color'),
      ).toBe('highlight')
    })

    it('pads the bar by the ring and pulls it back out', () => {
      const view = setup()
      const style = getComputedStyle(view.getByRole('tablist'))

      expect(style.paddingTop).toBe('4px')
      expect(style.paddingLeft).toBe('4px')
      expect(style.marginTop).toBe('-4px')
      expect(style.marginLeft).toBe('-4px')
    })

    // The indicator is the only mark of the selected tab besides weight, and
    // forced colours paint fills in Canvas, so it becomes a Highlight border.
    it('draws the indicator as a Highlight border under forced colours', () => {
      const { first } = setup()
      const held = declarationsHeld(
        indicatorOf(first)!,
        'forced-colors: active',
      )

      expect(held.get('border-top-color')).toBe('highlight')
      expect(held.get('border-top-style')).toBe('solid')
      expect(held.get('border-top-width')).toBe('3px')
    })
  })

  describe('disabled', () => {
    // React Aria marks a disabled tab with aria-disabled and data-disabled and
    // leaves the native `disabled` attribute off, so a `:disabled` rule never
    // matches it. Kanso has no disabled tab; it keeps the library's ink at
    // 38%.
    it('dims a disabled tab to ink at 38%', () => {
      const view = render(
        <Tabs defaultSelectedKey="first">
          <Tabs.List>
            <Tabs.Tab id="first">First</Tabs.Tab>
            <Tabs.Tab id="second" isDisabled>
              Second
            </Tabs.Tab>
          </Tabs.List>
        </Tabs>,
      )
      const disabled = view.getByRole('tab', { name: 'Second' })
      const enabled = view.getByRole('tab', { name: 'First' })

      expect(disabled.getAttribute('aria-disabled')).toBe('true')
      expect(getComputedStyle(disabled).color).toMatch(/0\.38\)$/u)
      expect(getComputedStyle(enabled).color).not.toMatch(/0\.38\)$/u)
    })
  })

  // Two parts move: the indicator slides between tabs, and the panel box
  // resizes to the panel it holds. Each stops for a reader who asked for
  // less motion, and each is pinned at rest too — a duration of `0s` in both
  // is a transition nobody wrote, not a media query doing its job.
  describe('reduced motion', () => {
    const PARTS: ReadonlyArray<{ find: () => Element; name: string }> = [
      {
        find: () => {
          const indicator = indicatorOf(setup().first)
          if (indicator === null) {
            throw new Error('expected the tab to carry an indicator')
          }
          return indicator
        },
        name: 'the indicator',
      },
      { find: () => withPanels().getByTestId('panels'), name: 'the panel box' },
    ]

    it.each(PARTS)('moves $name at all', ({ find }) => {
      const { resting } = transitionDurations(find())

      expect(resting).toBeDefined()
      expect(resting).not.toBe('0s')
    })

    it.each(PARTS)(
      'stops moving $name for a reader who asked for less motion',
      ({ find }) => {
        expect(transitionDurations(find()).reduced).toBe('0s')
      },
    )

    it('scrolls the bar at once for a reader who asked for less motion', () => {
      const view = setupScrollable('First item')

      expect(
        reducedMotionOf(view.getByRole('tablist'), 'scroll-behavior'),
      ).toStrictEqual({ reduced: 'auto', resting: 'smooth' })
    })
  })

  describe('the panel box', () => {
    it('takes its height from the variable React Aria measures', () => {
      const view = withPanels()
      const box = view.getByTestId('panels')
      const natural = getComputedStyle(box).blockSize

      // Set by hand rather than by a change of panel: what is under test is
      // that the box reads the variable at all, and a computed height is a
      // pixel value either way — so comparing it to `auto` proves nothing.
      box.style.setProperty('--tab-panel-height', '321px')

      expect(getComputedStyle(box).blockSize).toBe('321px')
      expect(getComputedStyle(box).blockSize).not.toBe(natural)
      expect(getComputedStyle(box).overflow).toBe('clip')
    })

    // A control flush with a panel's edge keeps its whole ring: a ring
    // reaches 4px past its control, and the box clips 4px past its own edge.
    it("clips 4px past its edge, where a flush control's ring ends", () => {
      const box = getComputedStyle(withPanels().getByTestId('panels'))

      expect(box.overflow).toBe('clip')
      expect(box.overflowClipMargin).toBe('4px')
    })

    // A panel with nothing focusable inside it takes focus itself. Drawn
    // around the panel, its ring fell wholly outside the box above, which
    // clips — a keyboard reaching the panel saw no ring at all. Kanso's
    // ring, drawn inside.
    it("draws a focused panel's ring inside the panel", () => {
      const panel = withPanels().getByRole('tabpanel')

      fireEvent.keyDown(document.body, { key: 'Tab' })
      act(() => {
        panel.focus()
      })
      const computed = getComputedStyle(panel)

      expect(panel.matches(':focus-visible')).toBe(true)
      expect(computed.outlineStyle).toBe('solid')
      expect(computed.outlineWidth).toBe('2px')
      expect(computed.outlineOffset).toBe('-2px')
      expect(computed.outlineColor).toBe(probe(probeStyles.focusRing))
    })

    // The line that makes it animate, and the one most easily lost: React
    // Aria reads the box's computed transition once and does none of the
    // measuring unless it names a size. Without it the panels still swap
    // and the box still resizes — it just jumps.
    it('names a size to transition, which is what animates it', () => {
      const view = withPanels()
      const box = getComputedStyle(view.getByTestId('panels'))

      expect(box.transitionProperty).toContain('block-size')
      expect(box.transitionDuration).not.toBe('0s')
    })

    // At rest React Aria holds the box at `auto`, so it takes its panel's
    // height rather than one it measured.
    it('measures the new panel and animates the box to it', async () => {
      const view = withPanels()
      const box = view.getByTestId('panels')
      const from = box.getBoundingClientRect().height

      expect(box.style.getPropertyValue('--tab-panel-height')).toBe('auto')

      // React Aria measures a frame after the change, once the old panel has
      // gone, then puts the old height back and sets the new one, so the
      // transition carries the box between them, and returns to `auto` when
      // it ends. Every height it writes is recorded, since the transition can
      // end before a poll would see it.
      const heights: number[] = []
      const observer = new MutationObserver(() => {
        heights.push(
          Number.parseFloat(box.style.getPropertyValue('--tab-panel-height')),
        )
      })
      observer.observe(box, { attributeFilter: ['style'] })
      fireEvent.click(view.getByRole('tab', { name: 'Second item' }))
      const to = Number.parseFloat(TALL.blockSize)

      try {
        await waitFor(() => {
          expect(heights).toContain(to)
        })
      } finally {
        observer.disconnect()
      }
      expect(from).toBeLessThan(to)
    })

    it('is optional, and panels work without it', () => {
      const view = setup()

      expect(view.queryByTestId('panels')).toBeNull()
      expect(view.getByRole('tabpanel')).not.toBeNull()
    })
  })

  // Hover, focus and press lay the label's colour over the tab once, at
  // Kanso's 8, 10 and 12%, the furthest state winning, and an unselected
  // tab's label goes to ink while engaged.
  describe('hover, focus and press', () => {
    it('lays the 8% layer under a hovering pointer, selected or not', () => {
      const view = setupWith()
      const [first, second] = view.getAllByRole('tab')

      for (const tab of [first, second]) {
        expect(layerAlphaOf(tab)).toBe(0)
        fireEvent.pointerOver(tab, { pointerType: 'mouse' })
        expect(layerAlphaOf(tab)).toBeCloseTo(0.08, 3)
        fireEvent.pointerOut(tab, {
          pointerType: 'mouse',
          relatedTarget: document.body,
        })
        expect(layerAlphaOf(tab)).toBe(0)
      }
    })

    it('draws a hovered unselected label in ink', () => {
      const view = setupWith()
      const [, second] = view.getAllByRole('tab')

      fireEvent.pointerOver(second, { pointerType: 'mouse' })
      expect(hasClasses(second, CLASSES.inkColor)).toBe(true)
      expect(hasClasses(second, CLASSES.inkMutedColor)).toBe(false)
    })

    // Manual activation, so focus can reach a tab without selecting it.
    it('lays the 10% layer under a keyboard, the label in ink', () => {
      const view = setupWith({ keyboardActivation: 'manual' })
      const [, second] = view.getAllByRole('tab')

      focusByKeyboard(second)

      expect(second.getAttribute('aria-selected')).toBe('false')
      expect(layerAlphaOf(second)).toBeCloseTo(0.1, 3)
      expect(hasClasses(second, CLASSES.inkColor)).toBe(true)
    })

    it('lays the 12% layer while pressed, and only that one', () => {
      const view = setupWith()
      const [, second] = view.getAllByRole('tab')

      fireEvent.pointerOver(second, { pointerType: 'touch' })
      touchDown(second)

      expect(second.getAttribute('aria-selected')).toBe('false')
      expect(layerAlphaOf(second)).toBeCloseTo(0.12, 3)
      // One gradient, not one per state stacked.
      expect(
        getComputedStyle(second).backgroundImage.split('linear-gradient'),
      ).toHaveLength(2)
      expect(hasClasses(second, CLASSES.inkColor)).toBe(true)
    })

    it('lays the layer in the label colour', () => {
      const view = setupWith()
      const [, second] = view.getAllByRole('tab')

      fireEvent.pointerOver(second, { pointerType: 'mouse' })

      // The computed value resolves `currentcolor`, so the layer's channels
      // are read against the label's own.
      const layer = /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/u.exec(
        getComputedStyle(second).backgroundImage,
      )
      const label = /rgb\((\d+), (\d+), (\d+)/u.exec(
        getComputedStyle(second).color,
      )

      expect(layer).not.toBeNull()
      expect(label).not.toBeNull()
      expect(
        layer!.slice(1).map((channel) => Math.round(Number(channel) * 255)),
      ).toEqual(label!.slice(1).map(Number))
    })

    it('drops the layer under forced colours', () => {
      const view = setupWith()
      const [, second] = view.getAllByRole('tab')

      fireEvent.pointerOver(second, { pointerType: 'mouse' })

      expect(
        declarationsHeld(second, 'forced-colors: active').get(
          'background-image',
        ),
      ).toBe('none')
    })

    it('lays no layer over a disabled tab', () => {
      const view = setupWith({}, { isDisabled: true })
      const [, second] = view.getAllByRole('tab')

      fireEvent.pointerOver(second, { pointerType: 'mouse' })

      expect(layerAlphaOf(second)).toBe(0)
    })
  })

  // Kanso's bar: each tab its label's width, in a bar that scrolls sideways
  // without a scrollbar and keeps its selected tab in view. It never wraps.
  describe('scrolling', () => {
    it('scrolls the bar rather than squeezing it, with no scrollbar', () => {
      const view = setupScrollable('First item')
      const list = view.getByRole('tablist')

      expect(list.scrollWidth).toBeGreaterThan(list.clientWidth)
      expect(getComputedStyle(list).overflowX).toBe('auto')
      expect(getComputedStyle(list).scrollbarWidth).toBe('none')
    })

    it('never wraps a label', () => {
      const view = render(
        <div {...stylex.props(probeStyles.phone)}>
          <Tabs defaultSelectedKey="first">
            <Tabs.List>
              <Tabs.Tab id="first">
                A label long enough that it has nowhere left to go on one line
              </Tabs.Tab>
            </Tabs.List>
          </Tabs>
        </div>,
      )
      const tab = view.getByRole('tab')
      const label = textOf(tab)
      const lineHeight = Number.parseFloat(getComputedStyle(label).lineHeight)
      // The label's own text, rather than the tab's contents, which hold the
      // indicator's span as tall as the tab.
      const range = document.createRange()
      range.selectNodeContents(label)

      expect(range.getBoundingClientRect().height).toBeLessThanOrEqual(
        lineHeight + 1,
      )
      expect(tab.getBoundingClientRect().height).toBe(48)
    })

    it('opens on its selected tab, scrolled into view', () => {
      const view = setupScrollable('Sixth item')
      const list = view.getByRole('tablist')
      const tab = view.getByRole('tab', { name: 'Sixth item' })

      expect(list.scrollLeft).toBeGreaterThan(0)
      expect(tab.getBoundingClientRect().right).toBeLessThanOrEqual(
        list.getBoundingClientRect().right + 1,
      )
    })

    it('opens on its selected tab clear of the fade at either edge', () => {
      const view = setupScrollable('Fourth item')
      const list = view.getByRole('tablist').getBoundingClientRect()
      const tab = view
        .getByRole('tab', { name: 'Fourth item' })
        .getBoundingClientRect()

      expect(tab.left).toBeGreaterThanOrEqual(list.left + spacingPx.xxl - 1)
      expect(tab.right).toBeLessThanOrEqual(list.right - spacingPx.xxl + 1)
    })

    it('brings a newly selected tab into view', async () => {
      const view = setupScrollable('First item')
      const list = view.getByRole('tablist')
      expect(list.scrollLeft).toBe(0)

      view.rerender(
        <div {...stylex.props(probeStyles.phone)}>
          <Tabs selectedKey="Sixth item">
            <Tabs.List>
              {MANY.map((key) => (
                <Tabs.Tab id={key} key={key}>
                  {key}
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs>
        </div>,
      )
      const tab = view.getByRole('tab', { name: 'Sixth item' })

      await waitFor(() => {
        expect(tab.getBoundingClientRect().right).toBeLessThanOrEqual(
          list.getBoundingClientRect().right + 1,
        )
      })
    })
  })

  // `layout="fixed"` and `variant="secondary"` keep working, and say once in
  // development that they are deprecated.
  describe('deprecated forms', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('draws a secondary bar as the one bar, and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const view = setupWith({ variant: 'secondary' })
      const [first, second] = view.getAllByRole('tab')

      expect(hasClasses(first, CLASSES.inkColor)).toBe(true)
      expect(hasClasses(second, CLASSES.inkMutedColor)).toBe(true)
      expect(indicatorStyleOf(first).height).toBe('3px')
      expect(
        warn.mock.calls.some(([message]) =>
          String(message).includes('variant="secondary" is deprecated'),
        ),
      ).toBe(true)
    })

    it('divides a fixed bar into equal sections, and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const view = setup({ layout: 'fixed' })
      const [first, second, third] = view.getAllByRole('tab')

      expect(first.getBoundingClientRect().width).toBeCloseTo(
        second.getBoundingClientRect().width,
        0,
      )
      expect(second.getBoundingClientRect().width).toBeCloseTo(
        third.getBoundingClientRect().width,
        0,
      )
      expect(
        warn.mock.calls.some(([message]) =>
          String(message).includes('layout="fixed" is deprecated'),
        ),
      ).toBe(true)
    })

    it('warns about nothing for a bar that leaves both out', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      setup()

      expect(
        warn.mock.calls.some(([message]) => String(message).includes('Tabs')),
      ).toBe(false)
    })
  })

  // A fixed bar's label has only its tab's equal share of the bar. A single
  // word longer than that — common in German, Finnish and Dutch — cannot
  // break at a space; neither it nor a sentence may leave the tab.
  describe("a label longer than a fixed bar's section", () => {
    const LONG_WORD = 'Unterstützungszeile'
    const LONG_SENTENCE =
      'A label long enough that it has nowhere left to go on one line'

    function setupLong() {
      return render(
        <div {...stylex.props(probeStyles.phone)}>
          <Tabs defaultSelectedKey="first" layout="fixed">
            <Tabs.List>
              <Tabs.Tab id="first">{LONG_WORD}</Tabs.Tab>
              <Tabs.Tab id="second">{LONG_SENTENCE}</Tabs.Tab>
              <Tabs.Tab id="third">Third item</Tabs.Tab>
            </Tabs.List>
          </Tabs>
        </div>,
      )
    }

    it.each([LONG_WORD, LONG_SENTENCE])('keeps "%s" inside its tab', (name) => {
      const view = setupLong()
      const tab = view.getByRole('tab', { name })
      const box = tab.getBoundingClientRect()
      const text = paintedTextOf(tab)

      expect(text.left).toBeGreaterThanOrEqual(box.left)
      expect(text.right).toBeLessThanOrEqual(box.right)
      expect(text.top).toBeGreaterThanOrEqual(box.top)
      expect(text.bottom).toBeLessThanOrEqual(box.bottom)
    })

    it('cuts a long sentence at two lines, keeping its whole name', () => {
      const view = setupLong()
      const tab = view.getByRole('tab', { name: LONG_SENTENCE })
      const lineHeight = Number.parseFloat(getComputedStyle(tab).lineHeight)

      expect(paintedTextOf(tab).height).toBeLessThanOrEqual(lineHeight * 2 + 1)
      expect(tab.textContent).toBe(LONG_SENTENCE)
    })
  })

  // A reader's text-only zoom grows the text and none of the lengths around
  // it, so a label that fit a fixed bar's section no longer does: once
  // enlarged it takes as many lines as it needs.
  describe("with the reader's text enlarged", () => {
    let restore: (() => void) | undefined

    afterEach(() => {
      restore?.()
      restore = undefined
    })

    const LABELS = ['First item', 'Second item', 'Supporting line']

    function setupThree() {
      return render(
        <div {...stylex.props(probeStyles.phone)}>
          <Tabs defaultSelectedKey="First item" layout="fixed">
            <Tabs.List>
              {LABELS.map((label) => (
                <Tabs.Tab id={label} key={label}>
                  {label}
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs>
        </div>,
      )
    }

    it('keeps the two lines a label is cut at, at the size it was set in', async () => {
      const view = setupThree()
      await settle()

      for (const tab of view.getAllByRole('tab')) {
        expect(getComputedStyle(textOf(tab)).webkitLineClamp).toBe('2')
      }
    })

    it('shows every label whole, the bar growing to fit', async () => {
      const view = setupThree()
      const before = view.getByRole('tablist').getBoundingClientRect().height
      restore = enlargeText()
      await settle()

      for (const tab of view.getAllByRole('tab')) {
        expect(isWhole(tab)).toBe(true)
      }
      expect(
        view.getByRole('tablist').getBoundingClientRect().height,
      ).toBeGreaterThan(before)
    })

    it("keeps a theme's larger labels to two lines", async () => {
      const view = setupThree()
      restore = enlargeText({ fontsOnly: true })
      await settle()

      for (const tab of view.getAllByRole('tab')) {
        expect(getComputedStyle(textOf(tab)).webkitLineClamp).toBe('2')
      }
    })
  })

  // An icon is the library's own: before the label at Kanso's 20px, 6px
  // from it, in the tab's own colour, and the tab stays 48.
  describe('icons', () => {
    it('sets the icon before the label, 6px from it, at 48', () => {
      const view = setupWith({}, { icon: ICON })
      const tab = view.getByRole('tab', { name: 'First item' })
      const icon = iconSlotOf(tab).getBoundingClientRect()
      const text = textBoxOf(tab, 'First item')

      expect(tab.getBoundingClientRect().height).toBe(48)
      expect([icon.width, icon.height]).toEqual([20, 20])
      expect(text.left - icon.right).toBeCloseTo(6, 0)
      expect(centreOf(icon).y).toBeCloseTo(centreOf(text).y, 0)
    })

    it("draws the icon in the tab's own colour", () => {
      const view = setupWith({}, { icon: ICON })
      const [first, second] = view.getAllByRole('tab')

      for (const tab of [first, second]) {
        expect(getComputedStyle(iconSlotOf(tab)).color).toBe(
          getComputedStyle(tab).color,
        )
      }
    })
  })

  // A vertical bar is the horizontal one on its side: the tabs stack beside
  // the panels, and the hairline and the indicator move to the bar's inline
  // end.
  describe('vertical', () => {
    it('stacks its tabs down the bar, beside the panel', () => {
      const view = setupVertical()
      const [first, second] = view.getAllByRole('tab')
      const list = view.getByRole('tablist').getBoundingClientRect()

      expect(second.getBoundingClientRect().top).toBeCloseTo(
        first.getBoundingClientRect().bottom,
        0,
      )
      expect(first.getBoundingClientRect().height).toBe(48)
      expect(second.getBoundingClientRect().height).toBe(48)
      // The bar's 4px of ring room is pulled back out, so the panel starts
      // where the bar's own edge is drawn.
      expect(view.getByTestId('panel').getBoundingClientRect().left).toBe(
        list.right - 4,
      )
      expect(
        textBoxOf(first, 'First item').left -
          first.getBoundingClientRect().left,
      ).toBe(8)
    })

    it.each([
      ['ltr', 'right'],
      ['rtl', 'left'],
    ] as const)(
      'runs the hairline down the inline end under %s',
      (dir, edge) => {
        const view = setupVertical({}, dir)
        const style = getComputedStyle(view.getByRole('tablist'))

        expect(style.backgroundPositionX).toContain(
          edge === 'right' ? '100%' : '4px',
        )
        expect(style.backgroundSize).toMatch(/^1px /u)
      },
    )

    it.each([
      ['ltr', 'right'],
      ['rtl', 'left'],
    ] as const)(
      'lays a 3px indicator along the inline end under %s, rounded toward the tab',
      (dir, edge) => {
        const view = setupVertical({}, dir)
        const [first] = view.getAllByRole('tab')
        const indicator = indicatorOf(first)!
        const box = indicator.getBoundingClientRect()
        const tab = first.getBoundingClientRect()

        expect(box.width).toBe(3)
        expect(box.height).toBeCloseTo(tab.height, 0)
        expect(box[edge]).toBe(tab[edge])
        expect(getComputedStyle(indicator).backgroundColor).toBe(
          probe(probeStyles.ink),
        )
        expect(getComputedStyle(indicator).borderStartStartRadius).toBe('3px')
        expect(getComputedStyle(indicator).borderStartEndRadius).toBe('0px')
      },
    )

    it('moves between the tabs with the up and down arrows', () => {
      const view = setupVertical()
      const [first, second] = view.getAllByRole('tab')

      act(() => {
        first.focus()
      })
      fireEvent.keyDown(first, { key: 'ArrowDown' })

      expect(second).toHaveFocus()
    })
  })

  // A badge after the label, 6px from it, hidden from assistive technology,
  // so the tab's name is its label alone.
  describe('badges', () => {
    it('puts a badge 6px after the label', () => {
      const view = setupWith({}, { badge: true })
      const tab = view.getByRole('tab', { name: 'First item' })
      const mark = markIn(tab).getBoundingClientRect()
      const text = textBoxOf(tab, 'First item')

      expect([mark.width, mark.height]).toEqual([6, 6])
      expect(mark.left - text.right).toBeCloseTo(6, 0)
      expect(centreOf(mark).y).toBeCloseTo(centreOf(text).y, 0)
    })

    it('puts it after the label, past an icon', () => {
      const view = setupWith({}, { badge: 3, icon: ICON })
      const tab = view.getByRole('tab', { name: 'First item' })
      const mark = markIn(tab)

      expect(getComputedStyle(mark, '::before').content).toBe('"3"')
      expect(iconSlotOf(tab).contains(mark)).toBe(false)
      expect(
        mark.getBoundingClientRect().left - textBoxOf(tab, 'First item').right,
      ).toBeCloseTo(6, 0)
    })

    it('draws none for false', () => {
      const view = setupWith({}, { badge: false })
      const tab = view.getByRole('tab', { name: 'First item' })

      expect(tab.querySelector('span[aria-hidden="true"]')).toBeNull()
    })
  })
})

function setupOverflowing(dir: 'ltr' | 'rtl') {
  const view = render(
    <div dir={dir} {...stylex.props(probeStyles.phone)}>
      <Tabs defaultSelectedKey={MANY[0]}>
        <Tabs.List>
          {MANY.map((key) => (
            <Tabs.Tab id={key} key={key}>
              {key}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>
    </div>,
  )
  return view.getByRole('tablist')
}

// A bar cut off at its edge said nothing about the tabs past it: the first
// tab of Tabs/Scrollable read "…d item", a whole tab with a shorter name.
// The edge with tabs past it fades, and only that one.
describe('the edges of a scrollable bar', () => {
  it.each(['ltr', 'rtl'] as const)(
    'fades the edge with tabs past it and no other, %s',
    async (dir) => {
      const masks = scrollFadeMasks(dir)
      const bar = setupOverflowing(dir)
      const room = bar.scrollWidth - bar.clientWidth
      expect(room).toBeGreaterThan(100)
      // `scrollLeft` runs into the negatives under right-to-left.
      const sign = dir === 'rtl' ? -1 : 1

      await expectScrollFade(bar, masks, 'end')

      bar.scrollTo({ behavior: 'instant', left: (sign * room) / 2 })
      await expectScrollFade(bar, masks, 'both')

      bar.scrollTo({ behavior: 'instant', left: sign * room })
      await expectScrollFade(bar, masks, 'start')

      bar.scrollTo({ behavior: 'instant', left: 0 })
      await expectScrollFade(bar, masks, 'end')
    },
  )

  it('fades neither edge of a bar whose tabs fit', () => {
    const view = render(
      <Tabs defaultSelectedKey="first">
        <Tabs.List>
          <Tabs.Tab id="first">First item</Tabs.Tab>
          <Tabs.Tab id="second">Second item</Tabs.Tab>
        </Tabs.List>
      </Tabs>,
    )

    expect(getComputedStyle(view.getByRole('tablist')).maskImage).toBe('none')
  })
})
