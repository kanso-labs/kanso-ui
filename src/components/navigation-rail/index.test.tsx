/* oxlint-disable typescript/no-deprecated -- NavigationRail is deprecated, and this file documents and tests it for as long as it ships. */
import type { RenderResult } from '@testing-library/react'

import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, within } from '@testing-library/react'
import { RouterProvider } from 'react-aria-components'
import { afterEach, describe, expect, it, vi } from 'vitest'

import NavigationRail from '.'
import { enlargeText, settle } from '../../hooks/useEnlargedText.testing'
import {
  advance,
  firePointer,
  installFakeAnimate,
  isPressed,
  MINIMUM_PRESS_MS,
  surfaceOf,
} from '../../hooks/useRipple.testing'
import {
  declarationsHeld,
  reducedMotionOf,
  rulesReaching,
  valueIn,
} from '../../styles/stylesheet.testing'
import {
  colors,
  stateLayerOpacity,
  typography,
} from '../../tokens/design.tokens.stylex'
import { motionDurationMs, motionEasing } from '../../tokens/values'
import IconButton from '../icon-button'

const FORCED_COLORS = 'forced-colors: active'

const probeStyles = stylex.create({
  focusedOverNothing: {
    backgroundColor: `color-mix(in srgb, ${colors.onSecondaryContainer} calc(${stateLayerOpacity.focus} * 100%), transparent)`,
  },
  labelLarge: { fontSize: typography.labelLargeSize },
  labelMedium: { fontSize: typography.labelMediumSize },
  onSecondaryContainer: { color: colors.onSecondaryContainer },
  secondaryContainer: { backgroundColor: colors.secondaryContainer },
  surface: { backgroundColor: colors.surface },
})

// The frames the layout cases put the rail in: a row beside a page far wider
// than the window, and a column shorter than ten destinations.
const frameStyles = stylex.create({
  row: { display: 'flex' },
  short: { blockSize: '440px', display: 'flex' },
  wide: { flexShrink: 0, inlineSize: '3000px' },
})

function Icon() {
  return <svg aria-hidden="true" height="1em" viewBox="0 0 24 24" width="1em" />
}

// Hoisted so each is one stable element per render, which is what
// react-perf's no-jsx-as-prop is after.
const ICON = <Icon />
const HEADER = <button type="button">Menu</button>
// Wider than a collapsed rail's 96dp column at label medium.
const LONG_LABEL = 'A label long enough to be cut short'
const MENU_BUTTON = (
  <IconButton aria-label="Menu">
    <Icon />
  </IconButton>
)
const FAB = (
  <NavigationRail.Fab label="Label">
    <Icon />
  </NavigationRail.Fab>
)
const NAMED_FAB = (
  <NavigationRail.Fab aria-label="Second label" label="Label">
    <Icon />
  </NavigationRail.Fab>
)

// Ten destinations, more than a 440px rail holds in either form.
const TEN = Array.from({ length: 10 }, (_, index) => (
  <NavigationRail.Item href={`#${index}`} icon={ICON} key={index}>
    {`Item ${String(index + 1).padStart(2, '0')}`}
  </NavigationRail.Item>
))

/** The block the rail scrolls its destinations in: their list. */
function destinationsOf(view: RenderResult) {
  return view.getByRole('list')
}

// The pill's fill, drawn under the pill's layers and its icon: its colour,
// and whether it is shown — grown to the pill's width and opaque — or
// shrunk into the pill's centre and transparent.
function fillOf(pill: HTMLElement) {
  const fill = getComputedStyle(pill, '::before')
  return {
    background: fill.backgroundColor,
    shown: fill.opacity === '1' && fill.transform === 'none',
  }
}

// The duration and curves the pill's fill moves on, as the browser computes
// them.
function fillTimingOf(pill: HTMLElement) {
  const fill = getComputedStyle(pill, '::before')
  return {
    duration: fill.transitionDuration,
    easing: fill.transitionTimingFunction,
  }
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

// The box the rail draws its header in, around the call site's element.
function headerBoxOf(view: RenderResult) {
  const box = view.getByRole('button', { name: 'Menu' }).parentElement
  if (!box) {
    throw new Error('expected the header to sit in a box')
  }
  return box.getBoundingClientRect()
}

/** The box of the icon inside `element`. */
function iconIn(element: HTMLElement) {
  const icon = element.querySelector('svg')
  if (icon === null) {
    throw new Error('expected an icon')
  }
  return icon.getBoundingClientRect()
}

/**
 * A rail on `selectedRoute` whose first destination takes `isCurrent`, which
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
    <NavigationRail aria-label="Label" selectedRoute={selectedRoute}>
      <NavigationRail.Item href="#first" icon={ICON} isCurrent={isCurrent}>
        First item
      </NavigationRail.Item>
      <NavigationRail.Item href="#second" icon={ICON}>
        Second item
      </NavigationRail.Item>
    </NavigationRail>
  )
}

/** The ring's weight at rest, and the one the forced-colours mode applies. */
function outlineWidthsOf(element: Element) {
  const rules = rulesReaching(element, { holding: FORCED_COLORS })
  return {
    forced: valueIn(rules, 'outline-width'),
    resting: valueIn(
      rules.filter((rule) => !rule.held),
      'outline-width',
    ),
  }
}

// The indicator a destination draws its icon in, and the label after it.
function partsOf(link: HTMLElement) {
  const indicator = link.firstElementChild
  const label = link.lastElementChild
  if (
    !(indicator instanceof HTMLElement) ||
    !(label instanceof HTMLElement) ||
    indicator === label
  ) {
    throw new Error('expected the destination to draw an indicator and a label')
  }
  return { indicator, label }
}

// Presses `link` with a mouse and lets it go, reporting whether its ripple
// was drawn as pressed while it was held and whether it then ended.
async function pressAndRelease(link: HTMLElement) {
  firePointer(link, 'pointerdown', { buttons: 1 })
  const held = isPressed(link)
  firePointer(link, 'pointerup', { buttons: 0 })
  fireEvent.click(link)
  await advance(MINIMUM_PRESS_MS * 4)
  return { ended: !isPressed(link), held }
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

function Rail(props: Partial<Parameters<typeof NavigationRail>[0]>) {
  return (
    <NavigationRail aria-label="Label" selectedRoute="#second" {...props}>
      <NavigationRail.Item href="#first" icon={ICON}>
        First item
      </NavigationRail.Item>
      <NavigationRail.Item href="#second" icon={ICON}>
        Second item
      </NavigationRail.Item>
      <NavigationRail.Item href="#third" icon={ICON}>
        Third item
      </NavigationRail.Item>
    </NavigationRail>
  )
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

describe('navigation rail', () => {
  describe('structure', () => {
    it('is a named navigation landmark of links', () => {
      const view = render(<Rail />)

      expect(view.getByRole('navigation', { name: 'Label' }).tagName).toBe(
        'NAV',
      )
      expect(view.getAllByRole('link')).toHaveLength(3)
    })

    // A list of items is what has a screen reader say how many destinations
    // there are and which one it is on. The header is not one of them.
    it.each([
      { isExpanded: false, name: 'collapsed' },
      { isExpanded: true, name: 'expanded' },
    ])(
      'holds its destinations in one list, the header outside it, $name',
      ({ isExpanded }) => {
        const view = render(<Rail header={HEADER} isExpanded={isExpanded} />)
        const rail = view.getByRole('navigation')
        const lists = within(rail).getAllByRole('list')

        expect(lists).toHaveLength(1)
        expect(lists[0]).toHaveAttribute('role', 'list')
        const items = within(lists[0]).getAllByRole('listitem')
        expect(items).toHaveLength(3)
        for (const item of items) {
          expect(within(item).getAllByRole('link')).toHaveLength(1)
        }
        const header = view.getByRole('button', { name: 'Menu' })
        expect(rail).toContainElement(header)
        expect(lists[0]).not.toContainElement(header)
        expect(getComputedStyle(lists[0]).listStyleType).toBe('none')
      },
    )

    it('marks the destination selectedRoute names as the current page', () => {
      const view = render(<Rail />)

      expect(view.getByRole('link', { name: 'Second item' })).toHaveAttribute(
        'aria-current',
        'page',
      )
      expect(
        view.getByRole('link', { name: 'First item' }),
      ).not.toHaveAttribute('aria-current')
    })

    // On a route nested under a destination, which no `href` matches whole,
    // the destination marks itself: the attribute and the indicator
    // together.
    it('marks a destination current by hand on a nested route', () => {
      const view = render(<Marked isCurrent selectedRoute="#first/child" />)
      const first = view.getByRole('link', { name: 'First item' })
      const second = view.getByRole('link', { name: 'Second item' })

      expect(first).toHaveAttribute('aria-current', 'page')
      expect(fillOf(partsOf(first).indicator)).toEqual({
        background: probe(probeStyles.secondaryContainer).background,
        shown: true,
      })
      expect(second).not.toHaveAttribute('aria-current')
      expect(fillOf(partsOf(second).indicator).shown).toBe(false)
    })

    it('leaves a destination marked not current off, whatever the match', () => {
      const view = render(<Marked isCurrent={false} selectedRoute="#first" />)
      const first = view.getByRole('link', { name: 'First item' })

      expect(first).not.toHaveAttribute('aria-current')
      expect(fillOf(partsOf(first).indicator).shown).toBe(false)
    })

    it('matches the route exactly when no destination says otherwise', () => {
      const view = render(<Marked selectedRoute="#first/child" />)

      for (const link of view.getAllByRole('link')) {
        expect(link).not.toHaveAttribute('aria-current')
      }
    })

    // The badge is hidden from assistive technology, so its words follow the
    // label in the link's name.
    it("names a destination by its label and its badge's words", () => {
      const view = render(
        <NavigationRail aria-label="Label">
          <NavigationRail.Item badge badgeLabel="new" href="#first" icon={ICON}>
            First item
          </NavigationRail.Item>
        </NavigationRail>,
      )

      expect(
        view.getByRole('link', { name: 'First item new' }),
      ).toBeInTheDocument()
    })

    // A destination is React Aria's Link, so a press goes through the app's
    // router rather than reloading the page — see the bar's test for why a
    // click stands in for Enter.
    it("routes through the app's RouterProvider", () => {
      const navigate = vi.fn<(path: string) => void>()
      const view = render(
        <RouterProvider navigate={navigate}>
          <Rail />
        </RouterProvider>,
      )

      fireEvent.click(view.getByRole('link', { name: 'Third item' }))

      expect(navigate).toHaveBeenCalledWith('#third', undefined)
    })
  })

  describe('between states', () => {
    // The rail's two forms share the bar's destination, and with it the
    // short fade between states, which a reader asking for less motion is
    // spared.
    it.each([
      ['collapsed', false],
      ['expanded', true],
    ] as const)(
      'fades every part of a destination in the %s form, at once under reduced motion',
      (_form, isExpanded) => {
        const view = render(<Rail isExpanded={isExpanded} />)
        const link = view.getByRole('link', { name: 'First item' })
        const { indicator, label } = partsOf(link)

        for (const part of [link, indicator, label]) {
          expect(reducedMotionOf(part, 'transition-property').resting).toBe(
            'background-color, color',
          )
          const { reduced, resting } = reducedMotionOf(
            part,
            'transition-duration',
          )
          expect(resting).toBeDefined()
          expect(resting).not.toBe('0s')
          expect(reduced).toBe('0s')
        }
      },
    )
    // The current destination's fill grows from the pill's centre as it
    // becomes current, as Material Design's rail draws it, and lands at once
    // for a reader who asked for less motion. The pill is the indicator in
    // the collapsed form and the whole destination in the expanded one.
    it.each([
      ['collapsed', false],
      ['expanded', true],
    ] as const)(
      "grows the current destination's fill in the %s form, at once under reduced motion",
      (_form, isExpanded) => {
        const pillOf = (link: HTMLElement) =>
          isExpanded ? link : partsOf(link).indicator
        const view = render(<Rail isExpanded={isExpanded} />)
        const first = pillOf(view.getByRole('link', { name: 'First item' }))

        // Nothing grows as the rail first draws.
        expect(fillTransitionsOf(first)).toEqual([])
        expect(
          reducedMotionOf(first, 'transition-property', 'before').resting,
        ).toBe('transform, opacity')
        const { reduced } = reducedMotionOf(
          first,
          'transition-duration',
          'before',
        )
        expect(reduced).toBe('0s')
        // The long duration on the emphasized curve, with the fade shaped
        // over the same duration: out over its last fifth while it rests.
        expect(fillTimingOf(first)).toEqual({
          duration: `${motionDurationMs.long2 / 1000}s`,
          easing: `${motionEasing.emphasized}, linear(0 0%, 0 80%, 1 100%)`,
        })
        // At rest it waits in the centre at 40% of the pill's width.
        expect(getComputedStyle(first, '::before').transform).toBe(
          'matrix(0.4, 0, 0, 1, 0, 0)',
        )

        view.rerender(<Rail isExpanded={isExpanded} selectedRoute="#first" />)

        const growing = fillTransitionsOf(first)
        expect(new Set(growing)).toEqual(new Set(['opacity', 'transform']))
        // In over the first fifth as it grows.
        expect(fillTimingOf(first).easing).toBe(
          `${motionEasing.emphasized}, linear(0 0%, 1 20%, 1 100%)`,
        )
      },
    )
  })

  describe('collapsed', () => {
    it("is the page's 96dp column on the surface", () => {
      const view = render(<Rail />)
      const rail = view.getByRole('navigation')

      expect(rail.getBoundingClientRect().width).toBe(96)
      expect(getComputedStyle(rail).backgroundColor).toBe(
        probe(probeStyles.surface).background,
      )
    })

    it('puts the label under a 56dp by 32dp indicator, in label medium', () => {
      const view = render(<Rail />)
      const { indicator, label } = partsOf(
        view.getByRole('link', { name: 'Second item' }),
      )
      const box = indicator.getBoundingClientRect()

      expect([box.width, box.height]).toEqual([56, 32])
      expect(fillOf(indicator)).toEqual({
        background: probe(probeStyles.secondaryContainer).background,
        shown: true,
      })
      expect(label.getBoundingClientRect().top - box.bottom).toBe(4)
      expect(getComputedStyle(label).fontSize).toBe(
        probe(probeStyles.labelMedium).fontSize,
      )
    })

    it('lays the focus layer and the ring on the indicator for a keyboard', () => {
      const view = render(<Rail />)
      const current = view.getByRole('link', { name: 'Second item' })
      const { indicator } = partsOf(current)

      focusByKeyboard(current)

      // The layer is the pill's own background, over its fill.
      expect(settled(indicator).backgroundColor).toBe(
        probe(probeStyles.focusedOverNothing).background,
      )
      expect(fillOf(indicator)).toEqual({
        background: probe(probeStyles.secondaryContainer).background,
        shown: true,
      })
      expect(getComputedStyle(indicator).outlineStyle).toBe('solid')
      expect(getComputedStyle(current).outlineStyle).toBe('none')
    })

    // The pill is the indicator, so a press ripples in it rather than across
    // the destination's whole width.
    it('ripples in the indicator under a press', async () => {
      vi.useFakeTimers()
      const restore = installFakeAnimate()

      try {
        const view = render(<Rail />)
        const link = view.getByRole('link', { name: 'First item' })
        const { indicator } = partsOf(link)
        const surface = surfaceOf(link)

        expect(surface.parentElement).toBe(indicator)
        expect(surface.getBoundingClientRect().toJSON()).toEqual(
          indicator.getBoundingClientRect().toJSON(),
        )
        expect(await pressAndRelease(link)).toEqual({ ended: true, held: true })
      } finally {
        restore()
        vi.useRealTimers()
      }
    })

    it('draws 64dp destinations 4dp apart, starting 44dp down', () => {
      const view = render(<Rail />)
      const rail = view.getByRole('navigation').getBoundingClientRect()
      const [first, second] = view
        .getAllByRole('link')
        .map((link) => link.getBoundingClientRect())

      expect(first.top - rail.top).toBe(44)
      expect(first.height).toBe(64)
      expect(second.top - first.bottom).toBe(4)
    })

    it('puts a header 44dp down, 40dp clear of the first destination', () => {
      const view = render(<Rail header={HEADER} />)
      const rail = view.getByRole('navigation').getBoundingClientRect()
      const header = headerBoxOf(view)
      const first = view.getAllByRole('link')[0].getBoundingClientRect()

      expect(header.top - rail.top).toBe(44)
      expect(first.top - header.bottom).toBe(40)
    })

    // The label reaches across the rail's whole 96dp rather than the 88dp a
    // 4dp inset either side left it: held to those, a label a pixel or two
    // over was cut short.
    it("gives a label the rail's whole width", () => {
      const view = render(
        <NavigationRail aria-label="Label">
          <NavigationRail.Item href="#first" icon={ICON}>
            {LONG_LABEL}
          </NavigationRail.Item>
        </NavigationRail>,
      )
      const rail = view.getByRole('navigation').getBoundingClientRect()
      // Cut short, the label is as wide as it is let be: the whole rail,
      // from its leading edge. What text fills it depends on the font.
      const label = partsOf(view.getByRole('link')).label

      expect(label.getBoundingClientRect().left).toBe(rail.left)
      expect(label.getBoundingClientRect().width).toBe(96)
    })

    // The label stays on one line and is cut short where the column ends,
    // so the label hands the browser its full text as a title on hover.
    // React derives onPointerEnter from the bubbling pointerover.
    it('shows a cut-short label whole on hover, and a label that fits not at all', () => {
      const view = render(
        <NavigationRail aria-label="Label">
          <NavigationRail.Item href="#first" icon={ICON}>
            {LONG_LABEL}
          </NavigationRail.Item>
          <NavigationRail.Item href="#second" icon={ICON}>
            Second item
          </NavigationRail.Item>
        </NavigationRail>,
      )
      const [long, short] = view
        .getAllByRole('link')
        .map((link) => partsOf(link).label)

      fireEvent.pointerOver(long)
      fireEvent.pointerOver(short)

      expect(long.scrollWidth).toBeGreaterThan(long.clientWidth)
      expect(long).toHaveAttribute('title', LONG_LABEL)
      expect(short).not.toHaveAttribute('title')
    })
  })

  describe('expanded', () => {
    it('puts a header 44dp down, 40dp clear of the first destination too', () => {
      const view = render(<Rail header={HEADER} isExpanded />)
      const rail = view.getByRole('navigation').getBoundingClientRect()
      const header = headerBoxOf(view)
      const first = view.getAllByRole('link')[0].getBoundingClientRect()

      expect(header.top - rail.top).toBe(44)
      expect(first.top - header.bottom).toBe(40)
    })

    // The header spans the rail, so a menu button sits at its leading edge
    // as the pills do, with its icon over theirs rather than in the middle.
    // The leading edge is the left under left-to-right and the right under
    // right-to-left.
    it.each([
      { dir: 'ltr', edge: 'left' },
      { dir: 'rtl', edge: 'right' },
    ] as const)(
      'lines the header button icon up with the destination icons, $dir',
      ({ dir, edge }) => {
        const view = render(
          <div dir={dir}>
            <Rail header={MENU_BUTTON} isExpanded />
          </div>,
        )

        expect(iconIn(view.getByRole('button', { name: 'Menu' }))[edge]).toBe(
          iconIn(view.getAllByRole('link')[0])[edge],
        )
      },
    )

    it('is between 220dp and 360dp wide', () => {
      const view = render(<Rail isExpanded />)
      const width = view.getByRole('navigation').getBoundingClientRect().width

      expect(width).toBeGreaterThanOrEqual(220)
      expect(width).toBeLessThanOrEqual(360)
    })

    it("draws each destination as the page's 56dp pill, its label beside the icon", () => {
      const view = render(<Rail isExpanded />)
      const current = view.getByRole('link', { name: 'Second item' })
      const { indicator, label } = partsOf(current)

      expect(current.getBoundingClientRect().height).toBe(56)
      expect(fillOf(current)).toEqual({
        background: probe(probeStyles.secondaryContainer).background,
        shown: true,
      })
      expect(
        label.getBoundingClientRect().left -
          indicator.getBoundingClientRect().right,
      ).toBe(8)
      expect(getComputedStyle(label).fontSize).toBe(
        probe(probeStyles.labelLarge).fontSize,
      )
      // Inside the pill, the pair every scheme holds to 4.5:1.
      expect(getComputedStyle(label).color).toBe(
        probe(probeStyles.onSecondaryContainer).color,
      )
    })

    it('lays the focus layer and the ring on the pill for a keyboard', () => {
      const view = render(<Rail isExpanded />)
      const current = view.getByRole('link', { name: 'Second item' })

      focusByKeyboard(current)

      expect(settled(current).backgroundColor).toBe(
        probe(probeStyles.focusedOverNothing).background,
      )
      expect(fillOf(current)).toEqual({
        background: probe(probeStyles.secondaryContainer).background,
        shown: true,
      })
      expect(getComputedStyle(current).outlineStyle).toBe('solid')
      expect(getComputedStyle(partsOf(current).indicator).outlineStyle).toBe(
        'none',
      )
    })

    // The pill is the whole destination, so the ripple fills it and takes its
    // corner, rather than staying in the icon's box.
    it('ripples across the whole pill under a press', async () => {
      vi.useFakeTimers()
      const restore = installFakeAnimate()

      try {
        const view = render(<Rail isExpanded />)
        const link = view.getByRole('link', { name: 'First item' })
        const surface = surfaceOf(link)

        expect(surface.getBoundingClientRect().toJSON()).toEqual(
          link.getBoundingClientRect().toJSON(),
        )
        expect(getComputedStyle(surface).borderStartStartRadius).toBe(
          getComputedStyle(link).borderStartStartRadius,
        )
        expect(await pressAndRelease(link)).toEqual({ ended: true, held: true })
      } finally {
        restore()
        vi.useRealTimers()
      }
    })

    it('sets the pills 20dp in from the leading edge', () => {
      const view = render(<Rail isExpanded />)
      const rail = view.getByRole('navigation').getBoundingClientRect()
      const first = view.getAllByRole('link')[0].getBoundingClientRect()

      expect(first.left - rail.left).toBe(20)
    })

    it('keeps the pills at the leading edge under right-to-left', () => {
      const view = render(
        <div dir="rtl">
          <Rail isExpanded />
        </div>,
      )
      const rail = view.getByRole('navigation').getBoundingClientRect()
      const first = view.getAllByRole('link')[0].getBoundingClientRect()

      expect(rail.right - first.right).toBe(20)
    })

    // A count overhangs the icon on the label's side by up to 22dp, against
    // the 8dp between the two, so the mark joins the flow beside the icon
    // and the label starts after it.
    it.each([3, 99, 1000])(
      'starts the label after a count badge of %i',
      (count) => {
        const view = render(
          <NavigationRail aria-label="Label" isExpanded>
            <NavigationRail.Item
              aria-label={`First item, ${count} new`}
              badge={count}
              href="#first"
              icon={ICON}
            >
              First item
            </NavigationRail.Item>
          </NavigationRail>,
        )
        const link = view.getByRole('link', {
          name: `First item, ${count} new`,
        })
        // The badge's own span, hidden from the tree, and not the ripple's
        // surface, which is hidden too.
        const surface = surfaceOf(link)
        const mark = [
          ...link.querySelectorAll('span[aria-hidden="true"]'),
        ].find((span) => span !== surface)
        if (mark === undefined) {
          throw new Error('expected the destination to draw a badge')
        }

        expect(
          partsOf(link).label.getBoundingClientRect().left,
        ).toBeGreaterThan(mark.getBoundingClientRect().right)
      },
    )
  })

  describe('with a FAB', () => {
    it.each([
      { isExpanded: false, name: 'collapsed' },
      { isExpanded: true, name: 'expanded' },
    ])(
      'reaches the FAB before the destinations, outside their list, $name',
      ({ isExpanded }) => {
        const view = render(
          <Rail fab={FAB} header={HEADER} isExpanded={isExpanded} />,
        )
        const fab = view.getByRole('button', { name: 'Label' })
        const list = destinationsOf(view)

        expect(view.getByRole('navigation')).toContainElement(fab)
        expect(list).not.toContainElement(fab)
        expect(
          fab.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy()
        expect(
          view
            .getByRole('button', { name: 'Menu' })
            .compareDocumentPosition(fab) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy()
      },
    )

    it('draws the 56dp FAB, its icon alone and named by its label, collapsed', () => {
      const view = render(<Rail fab={FAB} />)
      const fab = view.getByRole('button', { name: 'Label' })
      const box = fab.getBoundingClientRect()
      const rail = view.getByRole('navigation').getBoundingClientRect()

      expect(box.width).toBe(56)
      expect(box.height).toBe(56)
      expect(fab).not.toHaveTextContent('Label')
      // Centred across the 96dp column.
      expect(box.left - rail.left).toBe(rail.right - box.right)
    })

    it('keeps an aria-label the call site gives the collapsed FAB', () => {
      const view = render(<Rail fab={NAMED_FAB} />)

      expect(view.getByRole('button', { name: 'Second label' })).toBeVisible()
    })

    it.each([
      { isExpanded: false, name: 'collapsed' },
      { isExpanded: true, name: 'expanded' },
    ])(
      'puts the FAB 44dp down, 40dp clear of the first destination, $name',
      ({ isExpanded }) => {
        const view = render(<Rail fab={FAB} isExpanded={isExpanded} />)
        const rail = view.getByRole('navigation').getBoundingClientRect()
        const fab = view
          .getByRole('button', { name: 'Label' })
          .getBoundingClientRect()
        const first = view.getAllByRole('link')[0].getBoundingClientRect()

        expect(fab.top - rail.top).toBe(44)
        expect(first.top - fab.bottom).toBe(40)
      },
    )

    it.each([
      { isExpanded: false, name: 'collapsed' },
      { isExpanded: true, name: 'expanded' },
    ])(
      'puts a header 4dp over the FAB, and the FAB 40dp over the first destination, $name',
      ({ isExpanded }) => {
        const view = render(
          <Rail fab={FAB} header={HEADER} isExpanded={isExpanded} />,
        )
        const rail = view.getByRole('navigation').getBoundingClientRect()
        const header = headerBoxOf(view)
        const fab = view
          .getByRole('button', { name: 'Label' })
          .getBoundingClientRect()
        const first = view.getAllByRole('link')[0].getBoundingClientRect()

        expect(header.top - rail.top).toBe(44)
        expect(fab.top - header.bottom).toBe(4)
        expect(first.top - fab.bottom).toBe(40)
      },
    )

    it('turns into the extended FAB, with its label, as the rail expands', () => {
      const view = render(<Rail fab={FAB} />)
      expect(view.getByRole('button', { name: 'Label' })).not.toHaveTextContent(
        'Label',
      )

      view.rerender(<Rail fab={FAB} isExpanded />)
      const fab = view.getByRole('button', { name: 'Label' })

      expect(fab).toHaveTextContent('Label')
      expect(fab.getBoundingClientRect().height).toBe(56)
      expect(fab.getBoundingClientRect().width).toBeGreaterThan(56)
    })

    // The extended FAB's 16dp before its icon puts that icon over the pills'
    // icons, 16dp into each, at the leading edge in either direction.
    it.each([
      { dir: 'ltr', edge: 'left' },
      { dir: 'rtl', edge: 'right' },
    ] as const)(
      'lines the extended FAB icon up with the destination icons, $dir',
      ({ dir, edge }) => {
        const view = render(
          <div dir={dir}>
            <Rail fab={FAB} header={MENU_BUTTON} isExpanded />
          </div>,
        )

        expect(iconIn(view.getByRole('button', { name: 'Label' }))[edge]).toBe(
          iconIn(view.getAllByRole('link')[0])[edge],
        )
      },
    )

    // `fab={isWide && <Fab />}` hands the slot `false`, which holds nothing.
    it('draws a slot handed false as no FAB, the header keeping its 40dp', () => {
      const view = render(<Rail fab={false} header={HEADER} />)
      const header = headerBoxOf(view)
      const first = view.getAllByRole('link')[0].getBoundingClientRect()

      expect(view.getAllByRole('button')).toHaveLength(1)
      expect(first.top - header.bottom).toBe(40)
    })
  })

  describe('layout', () => {
    // A flex item shrinks by default, and beside a wide page the collapsed
    // rail came to 85dp.
    it('keeps its width beside a page wider than the window', () => {
      const view = render(
        <div {...stylex.props(frameStyles.row)}>
          <Rail />
          <div {...stylex.props(frameStyles.wide)} />
        </div>,
      )

      expect(view.getByRole('navigation').getBoundingClientRect().width).toBe(
        96,
      )
    })

    // Ten destinations in a 440px rail: they keep their height and scroll in
    // their own block, rather than squashing below the target when expanded
    // or running past the rail's surface when collapsed.
    it.each([
      { height: 64, isExpanded: false, name: 'collapsed' },
      { height: 56, isExpanded: true, name: 'expanded' },
    ])(
      'scrolls ten destinations at $height dp each, $name',
      ({ height, isExpanded }) => {
        const view = render(
          <div {...stylex.props(frameStyles.short)}>
            <NavigationRail
              aria-label="Label"
              header={HEADER}
              isExpanded={isExpanded}
            >
              {TEN}
            </NavigationRail>
          </div>,
        )
        const rail = view.getByRole('navigation').getBoundingClientRect()
        const block = destinationsOf(view)

        for (const link of view.getAllByRole('link')) {
          expect(link.getBoundingClientRect().height).toBe(height)
        }
        expect(getComputedStyle(block).overflowY).toBe('auto')
        expect(block.scrollHeight).toBeGreaterThan(block.clientHeight)
        expect(block.getBoundingClientRect().bottom).toBeLessThanOrEqual(
          rail.bottom,
        )

        // The header stays put while the destinations scroll under it.
        const header = headerBoxOf(view).top
        block.scrollTop = 200
        expect(block.scrollTop).toBe(200)
        expect(headerBoxOf(view).top).toBe(header)
        expect(header - rail.top).toBe(44)
      },
    )
  })

  // A reader's text-only zoom or minimum font size grows the text and none of
  // the lengths around it, so a label that fit the collapsed rail no longer
  // does. At the size the label was set in it keeps to one line; once
  // enlarged it takes further lines, and its destination grows to hold them.
  describe("with the reader's text enlarged", () => {
    let restore: (() => void) | undefined

    afterEach(() => {
      restore?.()
      restore = undefined
    })

    it('keeps each label to one line at the size it was set in', async () => {
      const view = render(<Rail />)
      await settle()

      for (const link of view.getAllByRole('link')) {
        const { label } = partsOf(link)
        expect(getComputedStyle(label).whiteSpace).toBe('nowrap')
        expect(label.getBoundingClientRect().height).toBe(16)
        expect(link.getBoundingClientRect().height).toBe(64)
      }
    })

    it('shows every collapsed label whole on further lines', async () => {
      const view = render(<Rail />)
      restore = enlargeText()
      await settle()

      for (const link of view.getAllByRole('link')) {
        const { label } = partsOf(link)
        const box = link.getBoundingClientRect()
        expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth)
        expect(label.scrollHeight).toBeLessThanOrEqual(label.clientHeight)
        expect(label.getBoundingClientRect().height).toBeGreaterThan(32)
        expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(
          box.bottom,
        )
      }
    })

    // A theme setting its labels larger has set them at that size, which is
    // not the reader enlarging them.
    it("keeps a theme's larger labels to one line", async () => {
      const view = render(<Rail />)
      restore = enlargeText({ fontsOnly: true })
      await settle()

      for (const link of view.getAllByRole('link')) {
        expect(getComputedStyle(partsOf(link).label).whiteSpace).toBe('nowrap')
      }
    })

    // An expanded pill is as wide as its label.
    it('keeps an expanded label to one line', async () => {
      const view = render(<Rail isExpanded />)
      restore = enlargeText()
      await settle()

      for (const link of view.getAllByRole('link')) {
        expect(getComputedStyle(partsOf(link).label).whiteSpace).toBe('nowrap')
      }
    })
  })

  describe('under forced colours', () => {
    it('rings the current destination in Highlight, collapsed or expanded', () => {
      const collapsed = render(<Rail />)
      const indicator = partsOf(
        collapsed.getByRole('link', { name: 'Second item' }),
      ).indicator
      expect(
        declarationsHeld(indicator, FORCED_COLORS).get('border-top-color'),
      ).toBe('highlight')
      collapsed.unmount()

      const expanded = render(<Rail isExpanded />)
      expect(
        declarationsHeld(
          expanded.getByRole('link', { name: 'Second item' }),
          FORCED_COLORS,
        ).get('border-top-color'),
      ).toBe('highlight')
    })

    // That ring is 2px, and a focus ring of the same weight around the pill
    // beside it read as the same mark in another colour — Highlight and
    // LinkText are all but alike under High Contrast White. The focus ring
    // is twice as heavy there, on the indicator collapsed and on the pill
    // expanded.
    it('draws the focus ring heavier than the current destination’s', () => {
      const collapsed = render(<Rail />)
      const first = collapsed.getByRole('link', { name: 'First item' })
      focusByKeyboard(first)
      expect(outlineWidthsOf(partsOf(first).indicator)).toEqual({
        forced: '6px',
        resting: '3px',
      })
      collapsed.unmount()

      const expanded = render(<Rail isExpanded />)
      const link = expanded.getByRole('link', { name: 'First item' })
      focusByKeyboard(link)
      expect(outlineWidthsOf(link)).toEqual({ forced: '6px', resting: '3px' })

      // The destinations scroll, and the list they scroll in is padded by
      // the ring's reach so it is not clipped: 2px of offset and the ring.
      const list = link.closest('ul')
      if (list === null) {
        throw new Error('expected the destinations to sit in a list')
      }
      const rules = rulesReaching(list, { holding: FORCED_COLORS })
      expect(valueIn(rules, 'padding-block-start')).toBe('8px')
      expect(
        valueIn(
          rules.filter((rule) => !rule.held),
          'padding-block-start',
        ),
      ).toBe('5px')
    })
  })
})
