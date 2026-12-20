import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, within } from '@testing-library/react'
import { createRef } from 'react'
import { RouterProvider } from 'react-aria-components'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { page } from 'vitest/browser'

import NavigationBar from '.'
import { enlargeText, settle } from '../../hooks/useEnlargedText.testing'
import {
  advance,
  firePointer,
  hasRipple,
  installFakeAnimate,
  isPressed,
  MINIMUM_PRESS_MS,
  surfaceOf,
} from '../../hooks/useRipple.testing'
import {
  declarationsHeld,
  reducedMotionOf,
  transitionOf,
} from '../../styles/stylesheet.testing'
import { colors, typography } from '../../tokens/design.tokens.stylex'
import { motionDurationMs, motionEasing } from '../../tokens/values'

// The width every spec in this browser runs at unless it says otherwise —
// see src/styles/picker.test.tsx — and the phone Kanso's page measures at.
const DEFAULT_VIEWPORT = { height: 900, width: 1200 }
const COMPACT_WIDTH = 390

const FORCED_COLORS = 'forced-colors: active'

const probeStyles = stylex.create({
  caption: { fontSize: typography.tCaptionSize },
  ink: { color: colors.ink },
  inkFill: { backgroundColor: colors.ink },
  inkMuted: { color: colors.inkMuted },
  onInk: { color: colors.onInk },
  surface: { backgroundColor: colors.kansoSurface },
})

function Icon() {
  return <svg aria-hidden="true" height="1em" viewBox="0 0 24 24" width="1em" />
}

/** The alpha of the state layer `element` lays over itself, 0 for none. */
function layerAlphaOf(element: Element) {
  const image = getComputedStyle(element).backgroundImage
  const color = /color\(srgb[^)]*\)|rgba?\([^)]*\)/u.exec(image)?.[0]
  if (color === undefined) {
    return 0
  }
  const alpha =
    /\/\s*([\d.]+)\)$/u.exec(color)?.[1] ??
    /rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/u.exec(color)?.[1]
  return alpha === undefined ? 1 : Number(alpha)
}

// Hoisted so it is one stable element per render, which is what react-perf's
// no-jsx-as-prop is after.
const ICON = <Icon />
const FILLED_1 = <span data-testid="filled-1" />
const FILLED_2 = <span data-testid="filled-2" />
const OUTLINED_1 = <span data-testid="outlined-1" />
const OUTLINED_2 = <span data-testid="outlined-2" />

function Bar(props: Partial<Parameters<typeof NavigationBar>[0]>) {
  return (
    <NavigationBar aria-label="Label" selectedRoute="#second" {...props}>
      <NavigationBar.Item href="#first" icon={ICON}>
        First item
      </NavigationBar.Item>
      <NavigationBar.Item
        aria-label="Second item, 3 new"
        badge={3}
        href="#second"
        icon={ICON}
      >
        Second item
      </NavigationBar.Item>
      <NavigationBar.Item href="#third" icon={ICON}>
        Third item
      </NavigationBar.Item>
    </NavigationBar>
  )
}

/** A bar whose second destination carries a count badge of `count`. */
function Counted({ count }: { count: number }) {
  return (
    <NavigationBar aria-label="Label">
      <NavigationBar.Item href="#first" icon={ICON}>
        First item
      </NavigationBar.Item>
      <NavigationBar.Item
        aria-label={`Second item, ${count} new`}
        badge={count}
        href="#second"
        icon={ICON}
      >
        Second item
      </NavigationBar.Item>
    </NavigationBar>
  )
}

// The pill's fill, drawn under its layers and its icon: its colour, and
// whether it is shown — grown to the pill's width and opaque — or shrunk
// into the pill's centre and transparent.
function fillOf(pill: HTMLElement) {
  const fill = getComputedStyle(pill, '::before')
  return {
    background: fill.backgroundColor,
    shown: fill.opacity === '1' && fill.transform === 'none',
  }
}

// The duration and curves the pill's fill moves on, as the browser computes
// them, and what it computes for the motion tokens they should be.
function fillTimingOf(pill: HTMLElement) {
  const fill = getComputedStyle(pill, '::before')
  return {
    duration: fill.transitionDuration,
    easing: fill.transitionTimingFunction,
  }
}

// The fill's transitions by property, paused at `ms` into the move, or as
// they stand when `ms` is left out.
function fillTransitionsAt(pill: HTMLElement, ms?: number) {
  return new Map(
    pill.getAnimations({ subtree: true }).flatMap((animation) => {
      if (
        !(animation instanceof CSSTransition) ||
        !(animation.effect instanceof KeyframeEffect) ||
        animation.effect.pseudoElement !== '::before'
      ) {
        return []
      }
      if (ms !== undefined) {
        animation.pause()
        animation.currentTime = ms
      }
      return [[animation.transitionProperty, animation] as const]
    }),
  )
}

// The properties of the pill's fill that are moving.
function fillTransitionsOf(pill: HTMLElement) {
  return pill
    .getAnimations({ subtree: true })
    .flatMap((animation) =>
      animation instanceof CSSTransition &&
      animation.effect instanceof KeyframeEffect &&
      animation.effect.pseudoElement === '::before'
        ? [animation.transitionProperty]
        : [],
    )
}

// Focus as a keyboard brings it, which is what React Aria reports as
// focus-visible and what the layer and the ring are drawn from.
function focusByKeyboard(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  act(() => {
    element.focus()
  })
}

// The indicator a destination draws its icon in, which is the first thing
// it renders.
function indicatorOf(link: HTMLElement) {
  const indicator = link.firstElementChild
  if (!(indicator instanceof HTMLElement)) {
    throw new Error('expected the destination to draw an indicator')
  }
  return indicator
}

// The three parts of a destination that set a colour of their own: the
// destination, the pill holding the icon, and the label.
const PARTS = {
  indicator: (link: HTMLElement) => indicatorOf(link),
  label: (link: HTMLElement) => labelOf(link),
  link: (link: HTMLElement) => link,
}

function labelOf(link: HTMLElement) {
  const label = link.lastElementChild
  if (!(label instanceof HTMLElement) || label === indicatorOf(link)) {
    throw new Error('expected the destination to draw a label')
  }
  return label
}

/**
 * A bar on `selectedRoute` whose first destination takes `isCurrent`, which
 * is left out when undefined.
 */
function Marked({
  isCurrent,
  selectedRoute,
}: {
  isCurrent?: boolean
  selectedRoute: string
}) {
  return (
    <NavigationBar aria-label="Label" selectedRoute={selectedRoute}>
      <NavigationBar.Item href="#first" icon={ICON} isCurrent={isCurrent}>
        First item
      </NavigationBar.Item>
      <NavigationBar.Item href="#second" icon={ICON}>
        Second item
      </NavigationBar.Item>
    </NavigationBar>
  )
}

/**
 * A count badge's mark: the badge's own span, hidden from the tree, and not
 * the ripple's surface, which is hidden too.
 */
function markOf(link: HTMLElement) {
  const surface = surfaceOf(link)
  const mark = [...link.querySelectorAll('span[aria-hidden="true"]')].find(
    (span) => span !== surface,
  )
  if (!(mark instanceof HTMLElement)) {
    throw new Error('expected the destination to draw a badge')
  }
  return mark
}

function probe(style: stylex.StyleXStyles) {
  const view = render(<span data-testid="probe" {...stylex.props(style)} />)
  const computed = getComputedStyle(view.getByTestId('probe'))
  const read = {
    background: computed.backgroundColor,
    color: computed.color,
    fontSize: computed.fontSize,
  }
  view.unmount()
  return read
}

// A destination's colours move through a transition, and a computed value
// read while one is running is the value part way along it. Finishing every
// animation on the element first reads the state it is heading for.
function settled(element: HTMLElement) {
  for (const animation of element.getAnimations()) {
    animation.finish()
  }
  return getComputedStyle(element)
}

// WCAG 1.4.12's text spacing, set as a reader's own stylesheet sets it: over
// every element, past the page's rules. Removed again by the call it returns.
function spaceText() {
  const sheet = document.createElement('style')
  sheet.textContent =
    '* { letter-spacing: 0.12em !important; line-height: 1.5 !important; word-spacing: 0.16em !important; }'
  document.head.append(sheet)
  return () => {
    sheet.remove()
  }
}

// The inset an iPhone's home indicator asks for under a bar at the bottom of
// the screen, which a call site adds to the bar's own 12px as
// `calc(12px + env(safe-area-inset-bottom))`. Hoisted for the reason ICON is.
const HOME_INDICATOR = 34
const PADDED = { paddingBlockEnd: `${12 + HOME_INDICATOR}px` }

// Five labels longer than a phone's fifth of the bar, as five translated
// labels are.
const LONG_LABELS = [
  'First destination',
  'Second destination',
  'Third destination',
  'Fourth destination',
  'Fifth destination',
]

/** Whether any label in the bar is cut short. */
function anyCut(links: HTMLElement[]) {
  return links.some((link) => {
    const label = labelOf(link)
    return label.scrollWidth > label.clientWidth
  })
}

function LongLabels() {
  return (
    <NavigationBar aria-label="Label">
      {LONG_LABELS.map((label) => (
        <NavigationBar.Item href={`#${label}`} icon={ICON} key={label}>
          {label}
        </NavigationBar.Item>
      ))}
    </NavigationBar>
  )
}

afterAll(async () => {
  await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
})

describe('navigation bar', () => {
  describe('structure', () => {
    it('is a named navigation landmark of links', () => {
      const view = render(<Bar />)
      const bar = view.getByRole('navigation', { name: 'Label' })

      expect(bar.tagName).toBe('NAV')
      expect(view.getAllByRole('link')).toHaveLength(3)
    })

    // A list of items is what has a screen reader say how many destinations
    // there are and which one it is on. The role is written out, since
    // Safari's VoiceOver stops announcing a list once its markers are gone.
    it('holds its destinations in one list, a link to each item', () => {
      const view = render(<Bar />)
      const lists = within(view.getByRole('navigation')).getAllByRole('list')

      expect(lists).toHaveLength(1)
      expect(lists[0]).toHaveAttribute('role', 'list')
      const items = within(lists[0]).getAllByRole('listitem')
      expect(items).toHaveLength(3)
      for (const item of items) {
        expect(within(item).getAllByRole('link')).toHaveLength(1)
      }
    })

    it('draws its list without the margin, padding and markers a list has', () => {
      const view = render(<Bar />)
      const list = getComputedStyle(view.getByRole('list'))

      expect(list.marginBlockStart).toBe('0px')
      expect(list.marginBlockEnd).toBe('0px')
      expect(list.paddingInlineStart).toBe('0px')
      expect(list.listStyleType).toBe('none')
      for (const item of view.getAllByRole('listitem')) {
        expect(getComputedStyle(item).display).not.toBe('list-item')
      }
    })

    it('keeps the class, the ref and aria-current on the link', () => {
      const ref = createRef<HTMLAnchorElement>()
      const view = render(
        <NavigationBar aria-label="Label" selectedRoute="#first">
          <NavigationBar.Item
            className="call-site"
            href="#first"
            icon={ICON}
            ref={ref}
          >
            First item
          </NavigationBar.Item>
        </NavigationBar>,
      )
      const link = view.getByRole('link', { name: 'First item' })

      expect(ref.current).toBe(link)
      expect(link).toHaveClass('call-site')
      expect(link).toHaveAttribute('aria-current', 'page')
      expect(view.getByRole('listitem')).not.toHaveClass('call-site')
    })

    it('marks the destination selectedRoute names as the current page', () => {
      const view = render(<Bar />)

      expect(
        view.getByRole('link', { name: 'Second item, 3 new' }),
      ).toHaveAttribute('aria-current', 'page')
      for (const name of ['First item', 'Third item']) {
        expect(view.getByRole('link', { name })).not.toHaveAttribute(
          'aria-current',
        )
      }
    })

    it('marks none when selectedRoute names no destination', () => {
      const view = render(<Bar selectedRoute="#elsewhere" />)

      for (const link of view.getAllByRole('link')) {
        expect(link).not.toHaveAttribute('aria-current')
      }
    })

    // A destination is React Aria's Link, so a press goes through the app's
    // router rather than reloading the page. The click stands in for Enter
    // too: on a native link React Aria leaves that key to the browser, whose
    // activation is this same click.
    // On a route nested under a destination, which no `href` matches whole,
    // the destination marks itself: the attribute and the pill together.
    // The window is a wide one, where the pill is the whole destination.
    it('marks a destination current by hand on a nested route', () => {
      const view = render(<Marked isCurrent selectedRoute="#first/child" />)
      const first = view.getByRole('link', { name: 'First item' })
      const second = view.getByRole('link', { name: 'Second item' })

      expect(first).toHaveAttribute('aria-current', 'page')
      expect(fillOf(indicatorOf(first))).toEqual({
        background: probe(probeStyles.inkFill).background,
        shown: true,
      })
      expect(second).not.toHaveAttribute('aria-current')
      expect(fillOf(indicatorOf(second)).shown).toBe(false)
    })

    it('leaves a destination marked not current off, whatever the match', async () => {
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
      const view = render(<Marked isCurrent={false} selectedRoute="#first" />)
      const first = view.getByRole('link', { name: 'First item' })

      expect(first).not.toHaveAttribute('aria-current')
      expect(getComputedStyle(first).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    })

    it('matches the route exactly when no destination says otherwise', () => {
      const view = render(<Marked selectedRoute="#first/child" />)

      for (const link of view.getAllByRole('link')) {
        expect(link).not.toHaveAttribute('aria-current')
      }
    })

    // The badge is hidden from assistive technology, so its words follow the
    // label in the link's name, which starts with the label as it is drawn.
    it("names a destination by its label and its badge's words", () => {
      const view = render(
        <NavigationBar aria-label="Label">
          <NavigationBar.Item
            badge={3}
            badgeLabel="3 new"
            href="#first"
            icon={ICON}
          >
            First item
          </NavigationBar.Item>
        </NavigationBar>,
      )

      expect(
        view.getByRole('link', { name: 'First item 3 new' }),
      ).toBeInTheDocument()
    })

    it('names a destination by its label alone while no badge is drawn', () => {
      const view = render(
        <NavigationBar aria-label="Label">
          <NavigationBar.Item
            badge={false}
            badgeLabel="3 new"
            href="#first"
            icon={ICON}
          >
            First item
          </NavigationBar.Item>
        </NavigationBar>,
      )

      expect(
        view.getByRole('link', { name: 'First item' }),
      ).not.toHaveAttribute('aria-labelledby')
    })

    it("takes the call site's aria-label over the badge's words", () => {
      const view = render(
        <NavigationBar aria-label="Label">
          <NavigationBar.Item
            aria-label="First item, three new"
            badge={3}
            badgeLabel="3 new"
            href="#first"
            icon={ICON}
          >
            First item
          </NavigationBar.Item>
        </NavigationBar>,
      )

      expect(
        view.getByRole('link', { name: 'First item, three new' }),
      ).not.toHaveAttribute('aria-labelledby')
    })

    // Cut short across with an ellipsis, and never down, so a line taller
    // than the caption's shows whole.
    it('clips a label across and never down', () => {
      const view = render(<Bar />)
      const label = getComputedStyle(
        labelOf(view.getByRole('link', { name: 'First item' })),
      )

      expect([label.overflowX, label.overflowY, label.textOverflow]).toEqual([
        'clip',
        'visible',
        'ellipsis',
      ])
    })

    it("routes through the app's RouterProvider", () => {
      const navigate = vi.fn<(path: string) => void>()
      const view = render(
        <RouterProvider navigate={navigate}>
          <Bar />
        </RouterProvider>,
      )

      fireEvent.click(view.getByRole('link', { name: 'Third item' }))

      expect(navigate).toHaveBeenCalledWith('#third', undefined)
    })

    // The badge is hidden from assistive technology, so the name the call
    // site gives is what a reader hears.
    it('draws a badge on the icon, leaving the name to the destination', () => {
      const view = render(<Bar />)
      const link = view.getByRole('link', { name: 'Second item, 3 new' })
      const mark = markOf(link)

      expect(indicatorOf(link).contains(mark)).toBe(true)
      // The count is the mark's generated content, not its text.
      expect(getComputedStyle(mark, '::before').content).toBe('"3"')
    })
  })

  describe('between states', () => {
    // The pages' state layers and the current destination's colours change
    // over a short fade rather than in one frame.
    it.each(Object.entries(PARTS))(
      'fades the %s from one state to the next',
      (_name, partOf) => {
        const view = render(<Bar />)
        const part = partOf(view.getByRole('link', { name: 'First item' }))

        expect(transitionOf(part)).toEqual({
          durations: [`${motionDurationMs.short2 / 1000}s`],
          easings: [motionEasing.standard],
          properties: ['background-color', 'color'],
        })
      },
    )

    it.each(Object.entries(PARTS))(
      'changes the %s at once for a reader who asked for less motion',
      (_name, partOf) => {
        const view = render(<Bar />)
        const part = partOf(view.getByRole('link', { name: 'First item' }))
        const { reduced, resting } = reducedMotionOf(
          part,
          'transition-duration',
        )

        // It fades to begin with, so the zero is the query's doing.
        expect(resting).toBeDefined()
        expect(resting).not.toBe('0s')
        expect(reduced).toBe('0s')
      },
    )

    // The current destination's ink fill grows from the pill's centre as it
    // becomes current, as Material Design's navigation bar draws its active
    // indicator, and lands at once for a reader who asked for less motion.
    it("grows the current destination's fill, at once under reduced motion", () => {
      const view = render(<Bar />)
      const pill = indicatorOf(view.getByRole('link', { name: 'First item' }))

      // Nothing grows as the bar first draws.
      expect(fillTransitionsOf(pill)).toEqual([])
      expect(
        reducedMotionOf(pill, 'transition-property', 'before').resting,
      ).toBe('transform, opacity')
      const { reduced } = reducedMotionOf(pill, 'transition-duration', 'before')
      expect(reduced).toBe('0s')
      // The long duration on the emphasized curve, with the fade shaped over
      // the same duration: out over its last fifth while it rests.
      expect(fillTimingOf(pill)).toEqual({
        duration: `${motionDurationMs.long2 / 1000}s`,
        easing: `${motionEasing.emphasized}, linear(0 0%, 0 80%, 1 100%)`,
      })
      // At rest it waits in the centre at 40% of the pill's width.
      expect(getComputedStyle(pill, '::before').transform).toBe(
        'matrix(0.4, 0, 0, 1, 0, 0)',
      )

      view.rerender(<Bar selectedRoute="#first" />)

      const growing = fillTransitionsOf(pill)
      expect(new Set(growing)).toEqual(new Set(['opacity', 'transform']))
      // In over the first fifth as it grows.
      expect(fillTimingOf(pill).easing).toBe(
        `${motionEasing.emphasized}, linear(0 0%, 1 20%, 1 100%)`,
      )
    })

    // A destination that stops being current part-way through growing
    // shrinks back with its fade on the same timeline, so the two reverse
    // together. A fade delayed to the move's last fifth held the shrunken
    // fill in view for the whole delay.
    it("reverses the fill's fade with its growth", () => {
      const view = render(<Bar />)
      const pill = indicatorOf(view.getByRole('link', { name: 'First item' }))

      view.rerender(<Bar selectedRoute="#first" />)
      fillTransitionsAt(pill, motionDurationMs.long2 / 10)
      view.rerender(<Bar />)

      const shrinking = fillTransitionsAt(pill)
      const endOf = (property: string) => {
        const timing = shrinking.get(property)?.effect?.getComputedTiming()
        return Number(timing?.endTime)
      }
      expect(new Set(shrinking.keys())).toEqual(
        new Set(['opacity', 'transform']),
      )
      expect(
        [...shrinking.values()].map(
          (transition) => transition.effect?.getTiming().delay,
        ),
      ).toEqual([0, 0])
      // Both are cut short by how little of the move had run. The fade is
      // over before the point a delayed fade would only have started, the
      // move's last fifth.
      expect(endOf('transform')).toBeLessThan(motionDurationMs.long2 / 2)
      expect(endOf('opacity')).toBeLessThan(motionDurationMs.long2 * 0.8)
    })

    // The ripple takes the press's handlers, so the call site's own go
    // through it rather than beside it.
    it("hands a press to the call site's own handlers", () => {
      const onClick = vi.fn<() => void>()
      const onPointerDown = vi.fn<() => void>()
      const view = render(
        <NavigationBar aria-label="Label">
          <NavigationBar.Item
            href="#first"
            icon={ICON}
            onClick={onClick}
            onPointerDown={onPointerDown}
          >
            First item
          </NavigationBar.Item>
        </NavigationBar>,
      )
      const link = view.getByRole('link', { name: 'First item' })

      firePointer(link, 'pointerdown', { buttons: 1 })
      firePointer(link, 'pointerup', { buttons: 0 })
      fireEvent.click(link)

      expect(onPointerDown).toHaveBeenCalledTimes(1)
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('draws no ripple on a disabled destination', () => {
      const view = render(
        <NavigationBar aria-label="Label">
          <NavigationBar.Item href="#first" icon={ICON} isDisabled>
            First item
          </NavigationBar.Item>
        </NavigationBar>,
      )

      expect(hasRipple(view.getByRole('link', { name: 'First item' }))).toBe(
        false,
      )
    })
  })

  // Kanso's bar, at the 390px phone its page measures.
  describe("as Kanso's bar", () => {
    beforeAll(async () => {
      await page.viewport(COMPACT_WIDTH, DEFAULT_VIEWPORT.height)
    })

    afterAll(async () => {
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    it('is 72px on kanso-surface, with a divider hairline along its top', () => {
      const view = render(<Bar />)
      const bar = view.getByRole('navigation')
      const style = getComputedStyle(bar)

      expect(bar.getBoundingClientRect().height).toBe(72)
      expect(style.backgroundColor).toBe(probe(probeStyles.surface).background)
      expect(style.backgroundImage).toMatch(/^linear-gradient/u)
      expect(style.backgroundSize).toBe('100% 1px')
      expect([
        style.paddingTop,
        style.paddingRight,
        style.paddingBottom,
        style.paddingLeft,
      ]).toEqual(['8px', '4px', '12px', '4px'])
    })

    // Kanso's page measures each of five destinations at 76 by 52 at a
    // 390px phone: the bar's width less its 4px ends, in five.
    it('gives each destination an equal column, 52px tall', () => {
      const view = render(<LongLabels />)
      const links = view.getAllByRole('link')

      expect(links).toHaveLength(5)
      for (const link of links) {
        const box = link.getBoundingClientRect()
        expect(box.width).toBeCloseTo((COMPACT_WIDTH - 8) / 5, 1)
        expect(box.height).toBe(52)
      }
    })

    it('keeps its form at a wide window, where NavigationPane takes over', async () => {
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
      try {
        const view = render(<Bar />)
        for (const link of view.getAllByRole('link')) {
          expect(getComputedStyle(link).flexDirection).toBe('column')
          expect(indicatorOf(link).getBoundingClientRect().width).toBe(56)
        }
        expect(
          view.getByRole('navigation').getBoundingClientRect().height,
        ).toBe(72)
      } finally {
        await page.viewport(COMPACT_WIDTH, DEFAULT_VIEWPORT.height)
      }
    })

    // A call site clearing a home indicator gives the bar its own bottom
    // padding, and the destinations keep their 52px above it.
    it('takes the padding a call site gives it, each destination keeping 52px', () => {
      const view = render(<Bar style={PADDED} />)
      const bar = view.getByRole('navigation').getBoundingClientRect()

      expect(bar.height).toBe(72 + HOME_INDICATOR)
      for (const link of view.getAllByRole('link')) {
        const destination = link.getBoundingClientRect()
        expect(destination.height).toBe(52)
        expect(destination.top).toBe(bar.top + 8)
      }
    })

    it('grows with its labels under wider text spacing, cutting none off', () => {
      const restore = spaceText()
      try {
        const view = render(<Bar />)
        const bar = view.getByRole('navigation').getBoundingClientRect()

        expect(bar.height).toBeGreaterThan(72)
        for (const link of view.getAllByRole('link')) {
          const label = labelOf(link)

          expect(label.scrollHeight).toBeLessThanOrEqual(label.clientHeight)
          expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(
            bar.bottom,
          )
        }
      } finally {
        restore()
      }
    })

    it('puts a 12/16 label at 500 under a 56 by 32 pill, the two in ink-muted', () => {
      const view = render(<Bar />)
      const link = view.getByRole('link', { name: 'First item' })
      const pill = indicatorOf(link)
      const box = pill.getBoundingClientRect()
      const label = labelOf(link)
      const style = getComputedStyle(label)

      expect([box.width, box.height]).toEqual([56, 32])
      expect(getComputedStyle(pill).borderTopLeftRadius).toBe('16px')
      expect(label.getBoundingClientRect().top - box.bottom).toBe(4)
      expect([style.fontSize, style.lineHeight, style.fontWeight]).toEqual([
        probe(probeStyles.caption).fontSize,
        '16px',
        '500',
      ])
      expect(style.color).toBe(probe(probeStyles.inkMuted).color)
      expect(getComputedStyle(pill).color).toBe(
        probe(probeStyles.inkMuted).color,
      )
      expect(getComputedStyle(pill).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    })

    // Fill, icon colour and weight all change, so the state never rests on
    // colour alone.
    it('fills the current pill with ink, its icon on-ink and its label ink at 700', () => {
      const view = render(<Bar />)
      const current = view.getByRole('link', { name: 'Second item, 3 new' })
      const pill = settled(indicatorOf(current))
      const label = settled(labelOf(current))

      expect(fillOf(indicatorOf(current))).toEqual({
        background: probe(probeStyles.inkFill).background,
        shown: true,
      })
      expect(pill.color).toBe(probe(probeStyles.onInk).color)
      expect(label.color).toBe(probe(probeStyles.ink).color)
      expect(label.fontWeight).toBe('700')
    })

    it('draws currentIcon while current, and icon otherwise', () => {
      const view = render(
        <NavigationBar aria-label="Label" selectedRoute="#first">
          <NavigationBar.Item
            currentIcon={FILLED_1}
            href="#first"
            icon={OUTLINED_1}
          >
            First item
          </NavigationBar.Item>
          <NavigationBar.Item
            currentIcon={FILLED_2}
            href="#second"
            icon={OUTLINED_2}
          >
            Second item
          </NavigationBar.Item>
        </NavigationBar>,
      )

      expect(view.queryByTestId('filled-1')).not.toBeNull()
      expect(view.queryByTestId('outlined-1')).toBeNull()
      expect(view.queryByTestId('outlined-2')).not.toBeNull()
      expect(view.queryByTestId('filled-2')).toBeNull()
    })

    it('lays the 8% layer on the pill under a hovering pointer', () => {
      const view = render(<Bar />)
      const link = view.getByRole('link', { name: 'First item' })

      expect(layerAlphaOf(indicatorOf(link))).toBe(0)
      fireEvent.pointerOver(link, { pointerType: 'mouse' })

      expect(layerAlphaOf(indicatorOf(link))).toBeCloseTo(0.08, 3)
      expect(layerAlphaOf(link)).toBe(0)
    })

    it('lays the 10% layer on the pill and rings the destination for a keyboard', () => {
      const view = render(<Bar />)
      const current = view.getByRole('link', { name: 'Second item, 3 new' })

      focusByKeyboard(current)
      const style = getComputedStyle(current)

      expect(layerAlphaOf(indicatorOf(current))).toBeCloseTo(0.1, 3)
      expect(style.outlineStyle).toBe('solid')
      expect(style.outlineWidth).toBe('2px')
      expect(style.outlineOffset).toBe('2px')
      expect(style.borderTopLeftRadius).toBe('12px')
      expect(getComputedStyle(indicatorOf(current)).outlineStyle).toBe('none')
    })

    it('lays the 12% layer on the pill while pressed, and only one', () => {
      const view = render(<Bar />)
      const link = view.getByRole('link', { name: 'First item' })

      firePointer(link, 'pointerdown', { buttons: 1 })
      const image = getComputedStyle(indicatorOf(link)).backgroundImage

      expect(layerAlphaOf(indicatorOf(link))).toBeCloseTo(0.12, 3)
      expect(image.split('linear-gradient')).toHaveLength(2)
      firePointer(link, 'pointerup', { buttons: 0 })
    })

    // The pill is where a press ripples, at Kanso's 12%, rather than across
    // the destination's whole column.
    it('ripples in the pill under a press', async () => {
      vi.useFakeTimers()
      const restore = installFakeAnimate()

      try {
        const view = render(<Bar />)
        const link = view.getByRole('link', { name: 'First item' })
        const indicator = indicatorOf(link)
        const surface = surfaceOf(link)

        expect(surface.parentElement).toBe(indicator)
        expect(surface.getBoundingClientRect().toJSON()).toEqual(
          indicator.getBoundingClientRect().toJSON(),
        )

        firePointer(link, 'pointerdown', { buttons: 1 })
        expect(isPressed(link)).toBe(true)
        firePointer(link, 'pointerup', { buttons: 0 })
        fireEvent.click(link)
        await advance(MINIMUM_PRESS_MS * 4)

        expect(isPressed(link)).toBe(false)
      } finally {
        restore()
        vi.useRealTimers()
      }
    })

    // The label is under the icon, so the badge places its own mark on the
    // icon's corner, out of the flow.
    it('leaves a count badge where the badge puts it', () => {
      const view = render(<Counted count={99} />)
      const link = view.getByRole('link', { name: 'Second item, 99 new' })

      expect(getComputedStyle(markOf(link)).position).toBe('absolute')
    })

    // The badge's ring is the bar's own surface, so it reads as a gap in the
    // bar and as a cut in the current destination's ink pill.
    it("sets the badge's ring to the bar's surface", () => {
      const view = render(<Bar />)
      const current = view.getByRole('link', { name: 'Second item, 3 new' })

      expect(getComputedStyle(markOf(current)).boxShadow).toContain(
        probe(probeStyles.surface).background,
      )
    })

    // Five long labels are each cut short at their column. Each is held 4px
    // in from that column's edges, so an ellipsis stands 8px clear of the
    // label beside it, rather than the five reading as one strip.
    it('leaves room between neighbouring labels cut short', () => {
      const view = render(<LongLabels />)
      const links = view.getAllByRole('link')
      const labels = links.map((link) => labelOf(link).getBoundingClientRect())

      expect(anyCut(links)).toBe(true)
      for (const [index, link] of links.entries()) {
        const box = link.getBoundingClientRect()
        expect(labels[index].left - box.left).toBeCloseTo(4, 1)
        expect(box.right - labels[index].right).toBeCloseTo(4, 1)
      }
      for (const [index, label] of labels.slice(1).entries()) {
        expect(label.left - labels[index].right).toBeCloseTo(8, 1)
      }
    })

    it('starts the destinations at the leading edge under right-to-left', () => {
      const view = render(
        <div dir="rtl">
          <Bar />
        </div>,
      )
      const [first, , third] = view.getAllByRole('link')

      expect(first.getBoundingClientRect().left).toBeGreaterThan(
        third.getBoundingClientRect().left,
      )
    })
  })

  describe("with the reader's text enlarged", () => {
    let restore: (() => void) | undefined

    beforeAll(async () => {
      await page.viewport(360, DEFAULT_VIEWPORT.height)
    })

    afterEach(() => {
      restore?.()
      restore = undefined
    })

    afterAll(async () => {
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    it('keeps each label to one line at the size it was set in', async () => {
      const view = render(<LongLabels />)
      await settle()
      const links = view.getAllByRole('link')

      for (const link of links) {
        expect(getComputedStyle(labelOf(link)).whiteSpace).toBe('nowrap')
        expect(labelOf(link).getBoundingClientRect().height).toBe(16)
      }
      expect(anyCut(links)).toBe(true)
      expect(view.getByRole('navigation').getBoundingClientRect().height).toBe(
        72,
      )
    })

    it('shows every label whole on further lines, the bar growing to fit', async () => {
      const view = render(<LongLabels />)
      restore = enlargeText()
      await settle()
      const bar = view.getByRole('navigation').getBoundingClientRect()

      for (const link of view.getAllByRole('link')) {
        const label = labelOf(link)
        expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth)
        expect(label.scrollHeight).toBeLessThanOrEqual(label.clientHeight)
        expect(label.getBoundingClientRect().height).toBeGreaterThan(32)
        expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(
          bar.bottom,
        )
      }
      expect(bar.height).toBeGreaterThan(72)
    })

    // A theme setting its labels larger has set them at that size, which is
    // not the reader enlarging them.
    it("keeps a theme's larger labels to one line", async () => {
      const view = render(<LongLabels />)
      restore = enlargeText({ fontsOnly: true })
      await settle()

      for (const link of view.getAllByRole('link')) {
        expect(getComputedStyle(labelOf(link)).whiteSpace).toBe('nowrap')
      }
    })
  })

  describe('under forced colours', () => {
    // The mode paints the ink pill over in its background, which would
    // leave the current destination looking like every other.
    it('rings the current pill in Highlight', () => {
      const view = render(<Bar />)
      const current = view.getByRole('link', { name: 'Second item, 3 new' })
      const rules = declarationsHeld(indicatorOf(current), FORCED_COLORS)

      expect(rules.get('border-top-color')).toBe('highlight')
      expect(rules.get('border-top-width')).toBe('2px')
    })

    // The focus ring goes around the whole destination, label and all, so
    // it differs from the current pill's border in shape.
    it('draws the focus ring in Highlight around the whole destination', () => {
      const view = render(<Bar />)
      const first = view.getByRole('link', { name: 'First item' })
      focusByKeyboard(first)

      expect(declarationsHeld(first, FORCED_COLORS).get('outline-color')).toBe(
        'highlight',
      )
    })

    it('draws the hairline as a border in CanvasText', () => {
      const view = render(<Bar />)
      const rules = declarationsHeld(
        view.getByRole('navigation'),
        FORCED_COLORS,
      )

      expect(rules.get('background-image')).toBe('none')
      expect(
        rules.get('border-block-start-color') ?? rules.get('border-top-color'),
      ).toBe('canvastext')
    })

    // That ring is what marks the current destination there, and a ripple
    // painted in a system colour over the pill would only cover it.
    it('draws no ripple', () => {
      const view = render(<Bar />)
      const current = view.getByRole('link', { name: 'Second item, 3 new' })

      expect(
        declarationsHeld(surfaceOf(current), FORCED_COLORS).get('display'),
      ).toBe('none')
    })
  })
})
