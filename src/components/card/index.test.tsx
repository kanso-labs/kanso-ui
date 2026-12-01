import type { ReactElement } from 'react'

import { composeStory } from '@storybook/react-vite'
import * as stylex from '@stylexjs/stylex'
import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import Card from '.'
import { rippleStyles } from '../../styles/ripple'
import {
  declarationsHeld,
  reducedMotionOf,
  rulesReaching,
  transitionOf,
} from '../../styles/stylesheet.testing'
import { tokensApart } from '../../styles/tokens.testing'
import {
  colors,
  radii,
  shadows,
  spacing,
  stateLayerOpacity,
} from '../../tokens/design.tokens.stylex'
import meta, { Disabled, Interactive, Stretched } from './index.stories'

// Compared against elements styled straight from the tokens rather than
// literals, so the assertions pin which role each variant reaches for without
// also pinning what that role currently resolves to.
const probeStyles = stylex.create({
  corner: { borderRadius: radii.md },
  outlineVariant: { color: colors.outlineVariant },
  padding: { padding: spacing.lg },
  surface: { backgroundColor: colors.surface },
  surfaceContainerHighest: { backgroundColor: colors.surfaceContainerHighest },
  surfaceContainerLow: { backgroundColor: colors.surfaceContainerLow },
})

// The query a forced-colours rule is held under, for `declarationsHeld`.
const FORCED = 'forced-colors: active'

// The query a hover is held under: a pointer that can hover, which the card
// keys its hover layer and its lift on.
const HOVER = 'hover: hover'

// The two elevations a card lifts between, as the card names them, read back
// as declared rather than as computed: a lift is a rule inside a query no test
// can turn on, so there is nothing computed to compare.
const shadowProbeStyles = stylex.create({
  elevation1: { boxShadow: shadows.elevation1 },
  elevation2: { boxShadow: shadows.elevation2 },
})

// The colours the cards page gives a focused card's ring, and the one every
// other ring in the library takes.
const ringProbeStyles = stylex.create({
  onSurface: { color: colors.onSurface },
  primary: { color: colors.primary },
  secondary: { color: colors.secondary },
})

// The cards page's disabled containers, written as the component writes them:
// each variant's container at 38%, and the outlined card's rule in the
// outline role at 12%.
const disabledProbeStyles = stylex.create({
  elevated: {
    backgroundColor: `color-mix(in srgb, ${colors.surfaceContainerLow} calc(${stateLayerOpacity.disabledContent} * 100%), transparent)`,
  },
  filled: {
    backgroundColor: `color-mix(in srgb, ${colors.surfaceContainerHighest} calc(${stateLayerOpacity.disabledContent} * 100%), transparent)`,
  },
  outlined: {
    color: `color-mix(in srgb, ${colors.outline} calc(${stateLayerOpacity.disabledContainer} * 100%), transparent)`,
  },
})

// A column shorter than the card it holds, scrolling whatever overflows it:
// the shape a sheet's body takes once the sheet reaches its cap.
const columnStyles = stylex.create({
  column: {
    blockSize: '48px',
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto',
  },
  content: {
    blockSize: '120px',
  },
  giveWay: {
    minBlockSize: 0,
  },
})

// Taller than the content any case below gives a card, which is what a row
// of cards stretching to its tallest does to the rest.
const stretchedStyles = stylex.create({
  tall: { blockSize: '200px' },
})

// How far the card's first child sits below the card's own top.
function firstOffset(view: ReturnType<typeof render>) {
  const card = cardIn(view.container)
  return (
    view.getByTestId('first').getBoundingClientRect().top -
    card.getBoundingClientRect().top
  )
}

// The same children in every card the stretched cases compare: a block, and
// a line holding text and an inline element.
function stretchedContent() {
  return (
    <>
      <p data-testid="first">Headline</p>
      <span data-testid="line">
        Supporting <strong data-testid="inline">line</strong>
      </span>
    </>
  )
}

// Empty and hoisted for the same reasons the stories hoist theirs: useRender
// injects the children, so jsx-a11y sees an anchor with no content yet, and a
// fresh element per render would trip react-perf's no-jsx-as-prop.
// The room a story's row of cards gets in a 360px window: its own canvas,
// inside Storybook's 1rem gutter, and the narrower frame the Overview page
// draws it in. And a window with room for the row's three cards.
const rowFrames = stylex.create({
  canvas: { inlineSize: '328px' },
  overview: { inlineSize: '186px' },
  wide: { inlineSize: '1248px' },
})

// How many lines an element's text takes: one box per line it is laid out on.
function linesOf(element: Element) {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getClientRects().length
}

const ARTICLE = <article />
// oxlint-disable-next-line jsx-a11y/anchor-has-content, jsx-a11y/control-has-associated-label -- filled by useRender
const EXAMPLE_LINK = <a href="https://example.com" />

// A link of the call site's carrying its own click and tab stop, which a
// disabled card has to take away. The click is a spy the test reads, cleared
// at its start, since the element is hoisted with it.
const LINK_CLICK = vi.fn<() => void>()
const ACTIVE_LINK = (
  // oxlint-disable-next-line jsx-a11y/anchor-has-content, jsx-a11y/control-has-associated-label -- filled by useRender
  <a href="https://example.com" onClick={LINK_CLICK} tabIndex={0} />
)

// The ripple's inner span carries these classes only while the hook considers
// itself pressed, so their presence is an observable signal for its state
// without reaching into React internals. Matches button/index.test.tsx.
const pressedClassNames = (stylex.props(rippleStyles.pressed).className ?? '')
  .split(' ')
  .filter(Boolean)

// Narrows with instanceof rather than an assertion, so a card that failed to
// render fails the test here instead of further down with something obscure.
function cardIn(container: HTMLElement) {
  const card = container.firstElementChild
  if (!(card instanceof HTMLElement)) {
    throw new Error('expected the card to render an element')
  }
  return card
}

// What a probe's own rule declares for `box-shadow`, with the probe torn
// down again.
function declaredShadow(style: stylex.StyleXStyles) {
  const view = render(<div data-testid="probe" {...stylex.props(style)} />)
  const declared = rulesReaching(view.getByTestId('probe'))
    .map((rule) => rule.style.getPropertyValue('box-shadow'))
    .find((value) => value !== '')
  view.unmount()
  if (declared === undefined) {
    throw new Error('expected the probe to declare a box-shadow')
  }
  return declared
}

/**
 * Whether the ripple is mid-press. The length check matters: `[].every()` is
 * vacuously true, so an empty class list would report "pressed" for a press
 * that never happened.
 */
function isPressed(container: HTMLElement) {
  const span = container.querySelector('span[aria-hidden="true"] > span')
  if (!span) {
    return false
  }
  return (
    pressedClassNames.length > 0 &&
    pressedClassNames.every((name) => span.classList.contains(name))
  )
}

/**
 * Presses with a primary mouse button. `buttons: 1` is load-bearing — the
 * hook ignores a non-touch pointerdown without it — and the press registers
 * synchronously, since the hook only awaits before a touch's scroll delay.
 */
function pressWithMouse(target: Element) {
  const rect = target.getBoundingClientRect()
  fireEvent(
    target,
    new PointerEvent('pointerdown', {
      bubbles: true,
      buttons: 1,
      cancelable: true,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'mouse',
    }),
  )
}

// Takes the element rather than the style, so the caller does the
// stylex.props() spread and this helper needs no StyleX types of its own.
function probe(element: ReactElement) {
  const view = render(element)
  const computed = getComputedStyle(view.getByTestId('probe'))
  const read = {
    background: computed.backgroundColor,
    borderRadius: computed.borderRadius,
    color: computed.color,
    padding: computed.paddingTop,
  }
  view.unmount()
  return read
}

describe('card', () => {
  describe('element', () => {
    it('renders a plain container by default', () => {
      const view = render(<Card>content</Card>)
      expect(view.queryByRole('button')).toBeNull()
      expect(view.container.firstElementChild?.tagName).toBe('DIV')
    })

    // The whole point of `interactive`: a card that is itself the control has
    // to be focusable and activatable, which a div is not.
    it('renders a button when interactive', () => {
      const view = render(<Card interactive>content</Card>)
      const button = view.getByRole('button')
      expect(button.tagName).toBe('BUTTON')
      expect(button.getAttribute('type')).toBe('button')
    })

    it('calls onClick when an interactive card is pressed', () => {
      const onClick = vi.fn<() => void>()
      const view = render(
        <Card interactive onClick={onClick}>
          content
        </Card>,
      )
      view.getByRole('button').click()
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('renders no ripple surface when it is not interactive', () => {
      const view = render(<Card>content</Card>)
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).toBeNull()
    })

    it('renders a ripple surface when it is interactive', () => {
      const view = render(<Card interactive>content</Card>)
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).not.toBeNull()
    })
  })

  // The cards page draws a disabled state for each variant; a card with no
  // way to take one looked and acted pressable however it was meant.
  describe('disabled', () => {
    it.each(['elevated', 'filled', 'outlined'] as const)(
      'disables the %s card, fades it, and takes no press',
      (variant) => {
        const onClick = vi.fn<() => void>()
        const view = render(
          <Card interactive isDisabled onClick={onClick} variant={variant}>
            content
          </Card>,
        )
        const card = view.getByRole('button')
        const content = view.getByText('content')

        expect(card).toHaveProperty('disabled', true)
        expect(getComputedStyle(card).cursor).not.toBe('pointer')
        expect(getComputedStyle(content).opacity).toBe('0.38')

        fireEvent.click(card)
        expect(onClick).not.toHaveBeenCalled()
        pressWithMouse(card)
        expect(isPressed(view.container)).toBe(false)
      },
    )

    it.each(['elevated', 'filled'] as const)(
      'draws the %s container at 38 per cent, flat',
      (variant) => {
        const expected = probe(
          <div
            data-testid="probe"
            {...stylex.props(disabledProbeStyles[variant])}
          />,
        ).background
        const view = render(
          <Card interactive isDisabled variant={variant}>
            content
          </Card>,
        )
        const style = getComputedStyle(view.getByRole('button'))

        expect(style.backgroundColor).toBe(expected)
        expect(style.boxShadow).toBe('none')
      },
    )

    it('draws the outlined rule in the outline role at 12%', () => {
      const expected = probe(
        <div
          data-testid="probe"
          {...stylex.props(disabledProbeStyles.outlined)}
        />,
      ).color
      const view = render(
        <Card interactive isDisabled variant="outlined">
          content
        </Card>,
      )

      expect(getComputedStyle(view.getByRole('button')).borderTopColor).toBe(
        expected,
      )
    })

    // GrayText is the one keyword forced colours has for disabled, and the
    // boundary is what that mode keeps of a card. Read out of the compiled
    // stylesheet, since no test can turn the mode on — see AGENTS.md.
    it.each(['elevated', 'outlined'] as const)(
      'draws the %s boundary in GrayText under forced colours',
      (variant) => {
        const view = render(
          <Card interactive isDisabled variant={variant}>
            content
          </Card>,
        )

        expect(
          declarationsHeld(view.getByRole('button'), FORCED).get(
            'border-top-color',
          ),
        ).toBe('graytext')
      },
    )

    // A link card's element is the call site's, whose own props win over the
    // card's — so the card takes away what would still follow or focus it.
    it('marks a link card disabled and takes away its href, focus and click', () => {
      LINK_CLICK.mockClear()
      const view = render(
        <Card interactive isDisabled render={ACTIVE_LINK}>
          content
        </Card>,
      )
      const link = cardIn(view.container)

      expect(link.tagName).toBe('A')
      expect(link.getAttribute('aria-disabled')).toBe('true')
      expect(link.hasAttribute('href')).toBe(false)
      expect(link.hasAttribute('tabindex')).toBe(false)
      expect(fireEvent.click(link)).toBe(false)
      expect(LINK_CLICK).not.toHaveBeenCalled()
    })

    // Only an interactive card can be pressed, so only one can be disabled.
    it('leaves a card that is not interactive as it was', () => {
      const view = render(<Card isDisabled>content</Card>)
      const card = cardIn(view.container)

      expect(card.tagName).toBe('DIV')
      expect(card.hasAttribute('aria-disabled')).toBe(false)
      expect(getComputedStyle(view.getByText('content')).opacity).toBe('1')
    })

    // The same card left enabled, so each assertion above is shown to be one
    // the disabled state makes true.
    it('draws none of it while enabled', () => {
      const view = render(
        <Card interactive variant="elevated">
          content
        </Card>,
      )
      const card = view.getByRole('button')

      expect(card).toHaveProperty('disabled', false)
      expect(getComputedStyle(card).cursor).toBe('pointer')
      expect(getComputedStyle(view.getByText('content')).opacity).toBe('1')
      expect(getComputedStyle(card).boxShadow).not.toBe('none')
    })
  })

  describe('render', () => {
    it('renders the element it is given instead of the default', () => {
      const view = render(<Card render={ARTICLE}>content</Card>)

      expect(view.container.firstElementChild?.tagName).toBe('ARTICLE')
    })

    it('renders an interactive card as an anchor when given one', () => {
      const view = render(
        <Card interactive render={EXAMPLE_LINK}>
          content
        </Card>,
      )
      const link = view.getByRole('link')

      expect(link.tagName).toBe('A')
      expect(link.getAttribute('href')).toBe('https://example.com')
    })

    // The reason Card reaches for useRender rather than React Aria's Button,
    // whose useButton stamps role="button" onto any non-native element. A
    // card that navigates should be announced as a link and activate on
    // Enter alone, not answer to Space as a button does.
    it('leaves a link card announced as a link, not a button', () => {
      const view = render(
        <Card interactive render={EXAMPLE_LINK}>
          content
        </Card>,
      )

      expect(view.queryByRole('button')).toBeNull()
      expect(view.getByRole('link').getAttribute('role')).toBeNull()
    })

    // `type` on an <a> is a hint about the MIME type of what it links to, so
    // carrying the button default across would be actively misleading.
    it('does not put a button type on an element it did not choose', () => {
      const view = render(
        <Card interactive render={EXAMPLE_LINK}>
          content
        </Card>,
      )

      expect(view.getByRole('link').hasAttribute('type')).toBe(false)
    })

    it('still ripples and takes the interactive styling as a link', () => {
      const view = render(
        <Card interactive render={EXAMPLE_LINK}>
          content
        </Card>,
      )

      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).not.toBeNull()
      expect(getComputedStyle(view.getByRole('link')).cursor).toBe('pointer')
    })

    // The UA gives an anchor a link colour and an underline, neither of which
    // belongs on a surface holding a whole card's worth of content.
    it('strips the underline a link would otherwise arrive with', () => {
      const view = render(<Card render={EXAMPLE_LINK}>content</Card>)

      expect(getComputedStyle(view.getByRole('link')).textDecorationLine).toBe(
        'none',
      )
    })
  })

  describe('pointer handlers', () => {
    // Ripple's handlers used to be spread and then overwritten by the call
    // site's, so a card given its own onPointerDown stopped rippling. They
    // are merged now, and both have to run.
    it('keeps rippling when the call site supplies its own handler', () => {
      const onPointerDown = vi.fn<() => void>()
      const view = render(
        <Card interactive onPointerDown={onPointerDown}>
          content
        </Card>,
      )

      pressWithMouse(view.getByRole('button'))

      expect(onPointerDown).toHaveBeenCalledTimes(1)
      expect(isPressed(view.container)).toBe(true)
    })
  })

  describe('variants', () => {
    it('gives each variant its own surface', () => {
      const expected = {
        elevated: probe(
          <div
            data-testid="probe"
            {...stylex.props(probeStyles.surfaceContainerLow)}
          />,
        ).background,
        filled: probe(
          <div
            data-testid="probe"
            {...stylex.props(probeStyles.surfaceContainerHighest)}
          />,
        ).background,
        outlined: probe(
          <div data-testid="probe" {...stylex.props(probeStyles.surface)} />,
        ).background,
      }
      // Guards the comparisons: three roles resolving to one colour would let
      // every assertion below pass without proving anything.
      expect(new Set(Object.values(expected)).size).toBe(3)

      for (const variant of ['elevated', 'filled', 'outlined'] as const) {
        const view = render(<Card variant={variant}>content</Card>)
        expect(getComputedStyle(cardIn(view.container)).backgroundColor).toBe(
          expected[variant],
        )
        view.unmount()
      }
    })

    it('draws a border on the outlined variant only', () => {
      const borderColor = probe(
        <div
          data-testid="probe"
          {...stylex.props(probeStyles.outlineVariant)}
        />,
      ).color

      const outlined = render(<Card variant="outlined">content</Card>)
      const outlinedStyle = getComputedStyle(cardIn(outlined.container))
      expect(outlinedStyle.borderTopWidth).toBe('1px')
      expect(outlinedStyle.borderTopColor).toBe(borderColor)
      outlined.unmount()

      const elevated = render(<Card variant="elevated">content</Card>)
      expect(getComputedStyle(cardIn(elevated.container)).borderTopWidth).toBe(
        '0px',
      )
    })

    // The state layer and the elevated card's lift, each with a duration and
    // a curve of its own. A static card has neither to ease.
    it('eases an interactive card between states, and moves it at once for reduced motion', () => {
      const view = render(<Card interactive>content</Card>)
      const card = cardIn(view.container)
      const { durations, easings, properties } = transitionOf(card)

      expect(properties).toEqual(['background-color', 'box-shadow'])
      expect(durations).toHaveLength(properties.length)
      expect(easings).toHaveLength(properties.length)
      for (const duration of durations) {
        expect(Number.parseFloat(duration)).toBeGreaterThan(0)
      }
      expect(reducedMotionOf(card, 'transition-duration').reduced).toBe('0s')
      view.unmount()

      const still = render(<Card>content</Card>)
      expect(transitionOf(cardIn(still.container)).durations).toEqual(['0s'])
    })

    it('casts a shadow on the elevated variant only', () => {
      const elevated = render(<Card variant="elevated">content</Card>)
      const shadow = getComputedStyle(cardIn(elevated.container)).boxShadow
      expect(shadow).not.toBe('none')
      elevated.unmount()

      const filled = render(<Card variant="filled">content</Card>)
      expect(getComputedStyle(cardIn(filled.container)).boxShadow).toBe('none')
    })
  })

  // The cards page's container elevations and focus indicators: each variant
  // lifts one level on hover and comes back down on a press, and rings in
  // its own colour rather than the primary every other ring takes.
  describe('hover, press and focus', () => {
    it.each([
      ['elevated', 'elevation2', 'elevation1'],
      ['filled', 'elevation1', 'none'],
      ['outlined', 'elevation1', 'none'],
    ] as const)(
      'lifts the %s card to %s on hover, and sets it at %s on a press',
      (variant, hover, press) => {
        const expected = {
          elevation1: declaredShadow(shadowProbeStyles.elevation1),
          elevation2: declaredShadow(shadowProbeStyles.elevation2),
          none: 'none',
        }
        // Guards the comparison: two levels declared alike would let a card
        // lifted to the wrong one pass.
        expect(expected.elevation1).not.toBe(expected.elevation2)

        const view = render(
          <Card interactive variant={variant}>
            content
          </Card>,
        )
        const held = declarationsHeld(cardIn(view.container), HOVER)

        expect(held.get('box-shadow:hover')).toBe(expected[hover])
        expect(held.get('box-shadow:active')).toBe(expected[press])
      },
    )

    it.each(['filled', 'outlined'] as const)(
      'rests an interactive %s card flat',
      (variant) => {
        const view = render(
          <Card interactive variant={variant}>
            content
          </Card>,
        )

        expect(getComputedStyle(cardIn(view.container)).boxShadow).toBe('none')
      },
    )

    it.each([
      ['elevated', 'secondary'],
      ['filled', 'secondary'],
      ['outlined', 'onSurface'],
    ] as const)('rings a focused %s card in %s', (variant, role) => {
      tokensApart('on-surface', 'primary', 'secondary')
      const expected = {
        onSurface: probe(
          <div
            data-testid="probe"
            {...stylex.props(ringProbeStyles.onSurface)}
          />,
        ).color,
        primary: probe(
          <div
            data-testid="probe"
            {...stylex.props(ringProbeStyles.primary)}
          />,
        ).color,
        secondary: probe(
          <div
            data-testid="probe"
            {...stylex.props(ringProbeStyles.secondary)}
          />,
        ).color,
      }
      // Guards the comparisons: two of the three roles resolving to one
      // colour would let a ring in the wrong one pass.
      expect(new Set(Object.values(expected)).size).toBe(3)

      const view = render(
        <Card interactive variant={variant}>
          content
        </Card>,
      )
      const card = cardIn(view.container)
      card.focus()

      expect(document.activeElement).toBe(card)
      expect(getComputedStyle(card).outlineStyle).toBe('solid')
      expect(getComputedStyle(card).outlineColor).toBe(expected[role])
    })
  })

  describe('shape', () => {
    // A child that reaches the card's edges is square where the card is
    // round, so its background — a row's hover tint, a ripple — paints over
    // the corner arcs unless the card clips. Asserted together with the
    // radius, since clipping only matters while there is a corner to clip to.
    // `clip` rather than `hidden`, for the reason the column tests give.
    it('clips its contents to its rounded corners', () => {
      const view = render(<Card padding="none">content</Card>)
      const computed = getComputedStyle(cardIn(view.container))
      expect(computed.overflow).toBe('clip')
      expect(computed.borderRadius).not.toBe('0px')
    })

    // The corner is the cards spec page's 12dp, the medium shape, pinned to
    // the token rather than the number so a retuned scale moves it too.
    it('rounds its corners to the medium shape', () => {
      const expected = probe(
        <div data-testid="probe" {...stylex.props(probeStyles.corner)} />,
      ).borderRadius
      const view = render(<Card>content</Card>)
      expect(getComputedStyle(cardIn(view.container)).borderRadius).toBe(
        expected,
      )
      expect(expected).not.toBe('0px')
    })
  })

  describe('in a column', () => {
    // Under `overflow: hidden` the card was a scroll container, whose
    // automatic minimum size as a flex item is zero, so it was the item that
    // gave way: it shrank to the column and hid the rest of itself, and the
    // column, with nothing left to overflow, never scrolled.
    it('keeps its full height in a column too short for it', () => {
      const view = render(
        <div data-testid="column" {...stylex.props(columnStyles.column)}>
          <Card padding="none">
            <div
              data-testid="content"
              {...stylex.props(columnStyles.content)}
            />
          </Card>
        </div>,
      )
      const column = view.getByTestId('column')
      const content = view.getByTestId('content')
      // Guards the comparisons: in a column with room to spare, the card
      // keeps its height without ever having been asked to give way.
      expect(column.clientHeight).toBeLessThan(content.offsetHeight)

      expect(cardIn(column).offsetHeight).toBe(content.offsetHeight)
      expect(column.scrollHeight).toBeGreaterThan(column.clientHeight)
    })

    // The way out the component's comment names, for a card that scrolls
    // content of its own. Pinned so that nothing the card sets on itself
    // comes to stand in the way of it.
    it('gives way when its minimum size is zeroed', () => {
      const view = render(
        <div data-testid="column" {...stylex.props(columnStyles.column)}>
          <Card padding="none" {...stylex.props(columnStyles.giveWay)}>
            <div {...stylex.props(columnStyles.content)} />
          </Card>
        </div>,
      )
      const column = view.getByTestId('column')

      expect(cardIn(column).offsetHeight).toBe(column.clientHeight)
    })
  })

  // A row of cards stretches each to the tallest, and a <button> centres its
  // content top to bottom on its own, so an interactive card drew its
  // content in the middle where a static one draws it at the top.
  describe('stretched taller than its content', () => {
    it('starts the content under the padding whatever the element', () => {
      const offsets = [
        <Card key="static" {...stylex.props(stretchedStyles.tall)}>
          {stretchedContent()}
        </Card>,
        <Card interactive key="button" {...stylex.props(stretchedStyles.tall)}>
          {stretchedContent()}
        </Card>,
        <Card
          interactive
          key="anchor"
          render={EXAMPLE_LINK}
          {...stylex.props(stretchedStyles.tall)}
        >
          {stretchedContent()}
        </Card>,
      ].map((card) => {
        // One at a time, since each case names its children the same.
        const view = render(card)
        const offset = firstOffset(view)
        view.unmount()
        return offset
      })

      // The padding's 16 and the paragraph's own 16 above it, in every one.
      expect(offsets).toEqual([32, 32, 32])
    })

    // Laid out as a block, as the static card is, rather than as a flex or
    // grid container, which would put each inline child on a line of its own.
    it('keeps inline content on one line', () => {
      const view = render(
        <Card interactive {...stylex.props(stretchedStyles.tall)}>
          {stretchedContent()}
        </Card>,
      )
      const line = view.getByTestId('line').getBoundingClientRect()
      const inline = view.getByTestId('inline').getBoundingClientRect()

      expect(inline.top).toBe(line.top)
    })
  })

  // The stories setting three cards in a row draw them at a phone's width
  // too, where the Overview page gave each card 54px and broke its headline
  // over four lines. Rendered from the stories themselves, since the row is
  // theirs rather than the card's.
  describe("in the stories' row", () => {
    const rows = { Disabled, Interactive, Stretched }

    it.each(['canvas', 'overview'] as const)(
      "keeps every headline on one line in a phone's %s",
      (frame) => {
        const lines = Object.fromEntries(
          Object.entries(rows).map(([name, story]) => {
            const Row = composeStory(story, meta)
            const view = render(
              <div {...stylex.props(rowFrames[frame])}>
                <Row />
              </div>,
            )
            const counts = view.getAllByText('Headline').map(linesOf)
            view.unmount()
            return [name, counts]
          }),
        )

        expect(lines).toEqual({
          Disabled: [1, 1, 1],
          Interactive: [1, 1, 1],
          Stretched: [1, 1, 1],
        })
      },
    )

    it('sets three cards of 160px side by side where there is room', () => {
      const Row = composeStory(Stretched, meta)
      const view = render(
        <div {...stylex.props(rowFrames.wide)}>
          <Row />
        </div>,
      )
      const cards = [
        ...(view.container.firstElementChild?.firstElementChild?.children ??
          []),
      ].map((card) => card.getBoundingClientRect())

      expect(cards.map(({ width }) => width)).toEqual([160, 160, 160])
      expect(new Set(cards.map(({ top }) => top)).size).toBe(1)
    })
  })

  describe('padding', () => {
    it('pads its contents by default', () => {
      const expected = probe(
        <div data-testid="probe" {...stylex.props(probeStyles.padding)} />,
      ).padding
      const view = render(<Card>content</Card>)
      expect(getComputedStyle(cardIn(view.container)).paddingTop).toBe(expected)
      expect(expected).not.toBe('0px')
    })

    // The outlined card's rule sits inside its border box, so on top of the
    // padding it pushed the content 1px further in than the other variants
    // put theirs: side by side, its headline sat lower and further in.
    it('insets the content of every variant by the same amount', () => {
      const insets = (['elevated', 'filled', 'outlined'] as const).map(
        (variant) => {
          const view = render(
            <Card variant={variant}>
              <span data-testid="content">content</span>
            </Card>,
          )
          const card = cardIn(view.container).getBoundingClientRect()
          const content = view.getByTestId('content').getBoundingClientRect()
          view.unmount()
          return {
            bottom: card.bottom - content.bottom,
            left: content.left - card.left,
            top: content.top - card.top,
          }
        },
      )

      expect(insets[2]).toEqual(insets[0])
      expect(insets[1]).toEqual(insets[0])
      expect(insets[0].top).toBeGreaterThan(0)
    })

    it('starts every headline in the Interactive story at the same offset', () => {
      const Row = composeStory(Interactive, meta)
      const view = render(<Row />)
      const offsets = view.getAllByText('Headline').map((headline) => {
        const card = headline.closest('button')
        if (card === null) {
          throw new Error('expected the headline inside a card')
        }
        const outer = card.getBoundingClientRect()
        const inner = headline.getBoundingClientRect()
        return { left: inner.left - outer.left, top: inner.top - outer.top }
      })

      expect(offsets).toHaveLength(3)
      expect(new Set(offsets.map(({ top }) => top)).size).toBe(1)
      expect(new Set(offsets.map(({ left }) => left)).size).toBe(1)
    })

    // This is what makes the design's bordered list container possible: rows
    // reach the card's edges and the rules between them span its full width.
    it('drops its padding entirely when asked', () => {
      const view = render(<Card padding="none">content</Card>)
      const computed = getComputedStyle(cardIn(view.container))
      expect(computed.paddingTop).toBe('0px')
      expect(computed.paddingLeft).toBe('0px')
    })
  })
})
