import type { ComponentProps, ReactElement } from 'react'

import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render } from '@testing-library/react'
import { createElement } from 'react'
import { ButtonContext } from 'react-aria-components'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import Button from '.'
import { rippleStyles } from '../../styles/ripple'
import {
  declarationsHeld,
  reducedMotionOf,
  rulesReaching,
  transitionOf,
  valueIn,
} from '../../styles/stylesheet.testing'
import {
  colors,
  radii,
  shadows,
  stateLayerOpacity,
  typography,
} from '../../tokens/design.tokens.stylex'
import { motionDurationMs } from '../../tokens/values'
import Dialog from '../dialog'
import Menu from '../menu'
import Popover from '../popover'

// The variant assertions compare against an element styled straight from
// the tokens rather than against hex literals, so they pin which colour role
// the variant reaches for without also pinning what that role happens to
// resolve to today. The pairs are the buttons spec page's.
// One probe per type role a size takes, compared by computed value so the
// assertion pins the role rather than the numbers it resolves to today.
// Narrower than a long label on one line at every size, so it has to wrap.
const colourProbe = stylex.create({
  inkMuted: { color: colors.inkMuted },
  outline: {
    borderColor: colors.outline,
    borderStyle: 'solid',
    borderWidth: 1,
  },
})

const layoutProbeStyles = stylex.create({
  // Wider than a short label by far, which is what a column stretches a
  // button to.
  fill: { inlineSize: '100%' },
  narrow: { inlineSize: '240px' },
  wide: { inlineSize: '300px' },
})

const typeProbeStyles = stylex.create({
  bodyStrong: {
    fontFamily: typography.tBodyStrongFont,
    fontSize: typography.tBodyStrongSize,
    fontWeight: typography.tBodyStrongWeight,
  },
  // Kanso's small button: the strong label's face and weight at 14px.
  labelSmall: {
    fontFamily: typography.tLabelStrongFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.tLabelStrongWeight,
  },
  labelStrong: {
    fontFamily: typography.tLabelStrongFont,
    fontSize: typography.tLabelStrongSize,
    fontWeight: typography.tLabelStrongWeight,
  },
})

const tokenProbeStyles = stylex.create({
  elevatedPair: {
    backgroundColor: colors.kansoSurface,
    color: colors.ink,
  },
  liftOne: { boxShadow: shadows.kanso1 },
  outlinedPair: {
    borderColor: colors.outline,
    color: colors.ink,
  },
  tonalPair: {
    backgroundColor: colors.container,
    color: colors.ink,
  },
})

// The pairs a toggle moves between, which are not the plain button's.
const toggleProbeStyles = stylex.create({
  containerPair: {
    backgroundColor: colors.container,
    color: colors.ink,
  },
  inkPair: { backgroundColor: colors.ink, color: colors.onInk },
  liftedPair: {
    backgroundColor: colors.kansoSurface,
    color: colors.ink,
  },
})

// A press at the pressed opacity: the ripple's, and the layer a filled
// button lays over its ink in its place with the ripple off, its label's
// colour at Kanso's pressed opacity.
const pressProbeStyles = stylex.create({
  filled: {
    backgroundImage: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent))`,
    color: colors.onInk,
  },
  ripple: { opacity: stateLayerOpacity.kansoPressed },
})

// The corners the page's size token sets name, by the shape scale's steps.
const shapeProbeStyles = stylex.create({
  extraLarge: { borderRadius: radii.kansoLg },
  large: { borderRadius: radii.kansoLg },
  medium: { borderRadius: radii.kansoMd },
  small: { borderRadius: radii.kansoSm },
})

// Named here for the waits below to read as intent, but derived from the same
// tokens useRipple spends rather than copied as numbers — a retuned token
// moves the hook and these waits together. What is still mirrored by hand is
// which token each one is, and the boundary assertions are what catch that
// going stale: they advance to one millisecond either side of the floor, so a
// hook waiting on a different step fails here rather than passing loosely.
const TOUCH_DELAY_MS = motionDurationMs.short2
const MINIMUM_PRESS_MS = motionDurationMs.medium1

// An icon as the README asks for one: `1em` square in `currentColor`, hidden
// from assistive technology. Hoisted, since react-perf rejects an element
// built at the prop.
const ICON = (
  <svg
    aria-hidden="true"
    data-testid="icon"
    fill="currentColor"
    height="1em"
    viewBox="0 0 24 24"
    width="1em"
  />
)

// The ripple's inner span carries the classes from `rippleStyles.pressed` only
// while the hook considers itself pressed, so their presence is an observable
// signal for its state without reaching into React internals.
const pressedClassNames = (stylex.props(rippleStyles.pressed).className ?? '')
  .split(' ')
  .filter(Boolean)

/** Advances the fake clock and lets React flush what that triggered. */
async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

// The classes a style compiles to, for asserting that a state's style reached
// the button without reading a value a transition is still moving.
/** A computed colour's alpha, 1 for an opaque one. */
function alphaOf(color: string) {
  const alpha =
    /\/\s*(?<alpha>[\d.]+)\s*\)$/u.exec(color)?.groups?.alpha ??
    /^rgba\(.*,\s*(?<alpha>[\d.]+)\s*\)$/u.exec(color)?.groups?.alpha
  return alpha === undefined ? 1 : Number(alpha)
}

/**
 * The indeterminate ring's arc: the circle a window in its first half shows,
 * after the whole ring of track drawn under it.
 */
function arcOf(button: HTMLElement) {
  const [, arc] = button.querySelectorAll('[role="progressbar"] svg circle')
  if (!(arc instanceof SVGCircleElement)) {
    throw new Error('expected the ring to draw an arc over its track')
  }
  return arc
}

function classesOf(style: stylex.StyleXStyles) {
  return (stylex.props(style).className ?? '').split(' ').filter(Boolean)
}

/**
 * Dispatches a raw PointerEvent so tests can drive pointer id, primary-ness,
 * and button state precisely — combinations `@testing-library/user-event`'s
 * higher-level pointer API doesn't expose.
 */
function firePointer(
  target: Element,
  type: string,
  init: PointerEventInit = {},
) {
  fireEvent(target, new PointerEvent(type, pointerInit(target, init)))
}

// React derives onPointerLeave from the bubbling `pointerout` event, not from
// `pointerleave` itself, which doesn't bubble and has no root-level listener.
function firePointerLeave(target: Element, init: PointerEventInit = {}) {
  firePointer(target, 'pointerout', { relatedTarget: document.body, ...init })
}

// The inline padding one set of props resolves to, with the render torn down
// again so a caller can compare across sizes and variants.
/**
 * How far the label starts from the button's edge: its padding, and an
 * outlined button's rule, which is drawn inside the same room.
 */
function inlineInset(props: Parameters<typeof setup>[0]) {
  const { button, unmount } = setup(props)
  const computed = getComputedStyle(button)
  const inset =
    Number.parseFloat(computed.paddingLeft) +
    Number.parseFloat(computed.borderLeftWidth)
  unmount()
  return inset
}

/**
 * Stands in for the Web Animations API so a test can control how much of a
 * press has elapsed.
 *
 * The real implementation runs on the document timeline, which fake timers do
 * not drive. Left alone, `currentTime` would sit at zero and the hook would
 * never observe a press reaching its minimum duration, so the branch that
 * releases immediately could not be reached at all.
 */
function installFakeAnimate() {
  // Captured as a descriptor rather than as a bare method reference, so the
  // native implementation is restored exactly as it was found.
  const native = Object.getOwnPropertyDescriptor(Element.prototype, 'animate')!

  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value(this: Element, _keyframes: unknown, options: { duration: number }) {
      const startedAt = Date.now()
      let cancelled = false
      return {
        cancel() {
          cancelled = true
        },
        get currentTime() {
          return cancelled
            ? null
            : Math.min(Date.now() - startedAt, options.duration)
        },
      }
    },
    writable: true,
  })

  return () => {
    Object.defineProperty(Element.prototype, 'animate', native)
  }
}

function pointerInit(target: Element, init: PointerEventInit = {}) {
  const rect = target.getBoundingClientRect()
  return {
    bubbles: true,
    cancelable: true,
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
    ...init,
  }
}

// What a probe style resolves to in the page, with the probe torn down again.
function resolved(style: stylex.StyleXStyles) {
  const view = render(<div data-testid="probe" {...stylex.props(style)} />)
  const computed = getComputedStyle(view.getByTestId('probe'))
  const values = {
    background: computed.backgroundColor,
    color: computed.color,
    image: computed.backgroundImage,
    radius: computed.borderTopLeftRadius,
  }
  view.unmount()
  return values
}

// The opacity a probe style resolves to, with the probe torn down again.
function resolvedOpacity(style: stylex.StyleXStyles) {
  const view = render(<div data-testid="probe" {...stylex.props(style)} />)
  const opacity = getComputedStyle(view.getByTestId('probe')).opacity
  view.unmount()
  return opacity
}

// A state's colours and shadow move through a transition, and a computed
// value read while one is running is part way along it. Finishing every
// animation on the element first reads where the state lands.
function settled(element: Element) {
  for (const animation of element.getAnimations()) {
    animation.finish()
  }
  const computed = getComputedStyle(element)
  // Kanso's state layer is a gradient over the container, so what a state
  // changes is the colour and the image together.
  return {
    background: `${computed.backgroundColor} ${computed.backgroundImage}`,
    image: computed.backgroundImage,
    opacity: computed.opacity,
    shadow: computed.boxShadow,
  }
}

// The props a test hands `setup`. Button's props are a union of the plain,
// link and toggle forms, all of whose props are optional but a link's
// `href`, so the union itself is what a test passes.
function setup(props: ComponentProps<typeof Button> = {}) {
  const view = render(<Button {...props}>Button</Button>)
  const button = view.getByRole('button')

  const rippleSurface = () =>
    view.container.querySelector('span[aria-hidden="true"]')

  const isPressed = () => {
    const span = view.container.querySelector('span[aria-hidden="true"] > span')
    if (!span) {
      return false
    }
    // The length check matters: `[].every()` is vacuously true, so an empty
    // class list would report "pressed" unconditionally.
    return (
      pressedClassNames.length > 0 &&
      pressedClassNames.every((className) => span.classList.contains(className))
    )
  }

  return { ...view, button, isPressed, rippleSurface }
}

// The label's text alone, measured from its glyphs. The icon's slot sits
// inside the same span, so the span's own box would start at the icon.
function textBox(element: HTMLElement) {
  const text = [...element.childNodes].find(
    (node) => node.nodeType === Node.TEXT_NODE,
  )
  if (text === undefined) {
    throw new Error('expected the label to hold its text directly')
  }
  const range = document.createRange()
  range.selectNode(text)
  return range.getBoundingClientRect()
}

// A call site's own element in place of the plain <button>: the same tag, as
// React Aria requires, marked so a test can tell this one rendered. Hoisted,
// since react-perf rejects a function built at the prop.
function wrapped(props: ComponentProps<'button'>) {
  return createElement('button', { ...props, 'data-wrapped': '' })
}

// The same, writing down the render state it was handed beside the props.
function wrappedWithState(
  props: ComponentProps<'button'>,
  state: { isDisabled: boolean },
) {
  return createElement('button', {
    ...props,
    'data-state-disabled': String(state.isDisabled),
  })
}

// The same for a toggle, writing down the two keys its state differs in.
function wrappedWithToggleState(
  props: ComponentProps<'button'>,
  state: { isPending: boolean; isSelected?: boolean },
) {
  return createElement('button', {
    ...props,
    'data-state-pending': String(state.isPending),
    'data-state-selected': String(state.isSelected),
  })
}

describe('appearance', () => {
  // Kanso's `k-btn--sm`, `--md` and `--xl`: height, inline padding and the
  // outlined border's width.
  it("renders each size at Kanso's height, padding and outline width", () => {
    const sizes = [
      ['xs', '32px', '16px', '1px'],
      ['md', '40px', '20px', '1px'],
      ['lg', '56px', '32px', '1px'],
      // Deprecated, and drawn at `lg`, Kanso's largest.
      ['xl', '56px', '32px', '1px'],
      ['xxl', '56px', '32px', '1px'],
    ] as const

    for (const [size, height, padding, outline] of sizes) {
      const { button, unmount } = setup({ size, variant: 'outlined' })
      const computed = getComputedStyle(button)
      expect(computed.height).toBe(height)
      // The rule is drawn inside the spec's padding rather than beside it.
      expect(
        Number.parseFloat(computed.paddingLeft) +
          Number.parseFloat(computed.borderLeftWidth),
      ).toBe(Number.parseFloat(padding))
      expect(computed.borderLeftWidth).toBe(outline)
      unmount()
    }
  })

  // Padding belongs to the size, not the variant, so a text button and a
  // filled one agree at every size — including the default, where the text
  // button used to be tighter. Every size rather than a couple of them: the
  // arrangement this guards is the whole size axis carrying the geometry,
  // and a variant reaching for a padding of its own would show up wherever
  // it was declared.
  it('gives every variant the same inline inset at a size', () => {
    for (const size of ['xs', 'md', 'lg', 'xl', 'xxl'] as const) {
      const filled = inlineInset({ size, variant: 'filled' })

      // A zero would make the comparisons below pass for the wrong reason.
      expect(filled).not.toBe(0)

      for (const variant of [
        'accent',
        'critical',
        'elevated',
        'outlined',
        'text',
        'tonal',
      ] as const) {
        expect(inlineInset({ size, variant })).toBe(filled)
      }
    }
  })

  // The type per size is Kanso's: the strong label at 14px at xs and 15px at
  // md, then the strong body at lg, face and weight included.
  it('sets each size in the type Kanso gives it', () => {
    const roles = [
      ['xs', typeProbeStyles.labelSmall],
      ['md', typeProbeStyles.labelStrong],
      ['lg', typeProbeStyles.bodyStrong],
      ['xl', typeProbeStyles.bodyStrong],
      ['xxl', typeProbeStyles.bodyStrong],
    ] as const

    for (const [size, role] of roles) {
      const probe = render(<span data-testid="probe" {...stylex.props(role)} />)
      const expected = getComputedStyle(probe.getByTestId('probe'))
      const { fontFamily, fontSize, fontWeight } = {
        fontFamily: expected.fontFamily,
        fontSize: expected.fontSize,
        fontWeight: expected.fontWeight,
      }
      probe.unmount()

      const { button, unmount } = setup({ size })
      const actual = getComputedStyle(button)
      expect(actual.fontSize).toBe(fontSize)
      expect(actual.fontWeight).toBe(fontWeight)
      expect(actual.fontFamily).toBe(fontFamily)
      unmount()
    }
  })

  // The deprecated elevated variant keeps Kanso's raised layer, and not the
  // tonal pair: an ink label on Kanso's surface. It is the only variant whose
  // shadow is part of its identity, so the resting lift is asserted beside the
  // colours.
  it('paints the elevated variant with Kanso’s surface and an ink label', () => {
    const probe = render(
      <div
        data-testid="probe"
        {...stylex.props(tokenProbeStyles.elevatedPair)}
      />,
    )
    const expected = getComputedStyle(probe.getByTestId('probe'))
    const { backgroundColor, color } = {
      backgroundColor: expected.backgroundColor,
      color: expected.color,
    }
    probe.unmount()

    const { button } = setup({ variant: 'elevated' })
    const actual = getComputedStyle(button)

    expect(actual.backgroundColor).toBe(backgroundColor)
    expect(actual.color).toBe(color)
    // Guards the comparison itself: a transparent container would satisfy the
    // first assertion on any variant that happens to share it.
    expect(backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
  })

  it('rests the elevated variant on a shadow, where filled rests flat', () => {
    const probe = render(
      <div data-testid="probe" {...stylex.props(tokenProbeStyles.liftOne)} />,
    )
    const lift = getComputedStyle(probe.getByTestId('probe')).boxShadow
    probe.unmount()

    const elevated = setup({ variant: 'elevated' })
    expect(getComputedStyle(elevated.button).boxShadow).toBe(lift)
    elevated.unmount()

    const { button } = setup({ variant: 'filled' })
    expect(getComputedStyle(button).boxShadow).toBe('none')
    expect(lift).not.toBe('none')
  })

  it('drops the elevated shadow while disabled', () => {
    const { button } = setup({ isDisabled: true, variant: 'elevated' })
    expect(getComputedStyle(button).boxShadow).toBe('none')
  })

  it('paints the tonal variant with the secondary container pair', () => {
    const probe = render(
      <div data-testid="probe" {...stylex.props(tokenProbeStyles.tonalPair)} />,
    )
    const expected = getComputedStyle(probe.getByTestId('probe'))
    const { backgroundColor, color } = {
      backgroundColor: expected.backgroundColor,
      color: expected.color,
    }
    probe.unmount()

    const { button } = setup({ variant: 'tonal' })
    const actual = getComputedStyle(button)

    expect(actual.backgroundColor).toBe(backgroundColor)
    expect(actual.color).toBe(color)
    // Guards the comparison itself: a filled button must not satisfy it, or
    // the two assertions above would pass on any variant that happens to
    // share a computed value.
    expect(backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
  })

  // The outlined button's container is invisible at rest, so its border and
  // its label are the two roles that identify it.
  it('draws the outlined variant with the outline variant and on surface variant pair', () => {
    const probe = render(
      <div
        data-testid="probe"
        {...stylex.props(tokenProbeStyles.outlinedPair)}
      />,
    )
    const expected = getComputedStyle(probe.getByTestId('probe'))
    const { borderColor, color } = {
      borderColor: expected.borderColor,
      color: expected.color,
    }
    probe.unmount()

    const { button } = setup({ variant: 'outlined' })
    const actual = getComputedStyle(button)

    expect(actual.borderTopColor).toBe(borderColor)
    expect(actual.color).toBe(color)
    expect(actual.backgroundColor).toBe('rgba(0, 0, 0, 0)')
    // Guards the comparison: the two roles must differ from each other, or a
    // button painting both from one role would pass.
    expect(borderColor).not.toBe(color)
  })
})

// `href` is how a button becomes an <a> that navigates: the same styles and
// ripple, announced as the link it is. React Aria renders it as a link
// outright rather than giving an anchor button semantics, so nothing here
// has to be told what the element is.
describe('as a link', () => {
  // Card resets this and Button did not, so the same control rendered as an
  // anchor was underlined in one and not the other.
  it('drops the underline an anchor arrives with', () => {
    const view = render(<Button href="#label">Button</Button>)

    expect(getComputedStyle(view.getByRole('link')).textDecorationLine).toBe(
      'none',
    )
  })

  it('renders an anchor when given href', () => {
    const view = render(<Button href="#label">Button</Button>)
    const anchor = view.getByRole('link')

    expect(anchor.tagName).toBe('A')
    expect(anchor).toHaveAttribute('href', '#label')
    // `type` belongs to the button form — on an <a> it would be a hint
    // about what is being linked to.
    expect(anchor).not.toHaveAttribute('type')
  })

  // A disabled link is no link at all: React Aria renders a <span> in its
  // place, so the disabled styles have to come from the render state rather
  // than from `:disabled`, which the span never matches.
  it('renders a disabled link as a span', () => {
    const view = render(
      <Button href="#label" isDisabled>
        Button
      </Button>,
    )
    const element = view.getByText('Button')

    expect(element.tagName).toBe('SPAN')
    expect(element).toHaveAttribute('data-disabled')
    expect(getComputedStyle(element).cursor).toBe('not-allowed')
  })

  it('leaves the default button native', () => {
    const view = render(<Button>Button</Button>)

    expect(view.getByRole('button')).toHaveAttribute('type', 'button')
  })
})

// Hoisted so each context value is one stable object rather than a fresh one
// per render, which is what react-perf's no-new-object-as-prop is after.
const DISABLED_CONTEXT = { isDisabled: true }

// A change handler that does nothing, hoisted for react-perf.
function NOOP() {}
const SLOTTED_CONTEXT = { slots: { first: { isDisabled: true }, second: {} } }

// A parent may disable the buttons it gives a context to, as React Aria's own
// fields do, and React Aria takes a prop over its context — so a default of
// the button's own would keep it enabled whatever the parent said.
describe('disabled by a button context', () => {
  it('takes its disabled state from the context, ripple included', () => {
    const view = render(
      <ButtonContext value={DISABLED_CONTEXT}>
        <Button>Button</Button>
      </ButtonContext>,
    )

    expect(view.getByRole('button')).toHaveProperty('disabled', true)
    // The ripple's surface is drawn only while a press could start one.
    expect(view.container.querySelector('span[aria-hidden="true"]')).toBeNull()
  })

  it('reads the slot it sits in', () => {
    const view = render(
      <ButtonContext value={SLOTTED_CONTEXT}>
        <Button slot="first">First</Button>
        <Button slot="second">Second</Button>
      </ButtonContext>,
    )

    expect(view.getByRole('button', { name: 'First' })).toHaveProperty(
      'disabled',
      true,
    )
    expect(view.getByRole('button', { name: 'Second' })).toHaveProperty(
      'disabled',
      false,
    )
  })

  it('lets its own prop win over the context', () => {
    const view = render(
      <ButtonContext value={DISABLED_CONTEXT}>
        <Button isDisabled={false}>Button</Button>
      </ButtonContext>,
    )

    expect(view.getByRole('button')).toHaveProperty('disabled', false)
    expect(
      view.container.querySelector('span[aria-hidden="true"]'),
    ).not.toBeNull()
  })
})

// React Aria's `render` is how a call site swaps in an element of its own, and
// it is handed the props React Aria would have put on the <button>. What
// Button adds past React Aria — the aria-* props it would drop, the keyboard
// handlers it would wrap, the styles — has to reach that element too.
describe('a render function from the call site', () => {
  it('renders the element it returns, with the classes the button carries', () => {
    const plain = render(<Button variant="tonal">Button</Button>)
    const classes = plain.getByRole('button').className
    plain.unmount()
    // Two empty class lists would compare equal however the styles were lost.
    expect(classes).not.toBe('')

    const view = render(
      <Button render={wrapped} variant="tonal">
        Button
      </Button>,
    )
    const button = view.getByRole('button')

    expect(button).toHaveAttribute('data-wrapped')
    expect(button.className).toBe(classes)
  })

  it('hands it the render state', () => {
    const view = render(
      <Button isDisabled render={wrappedWithState}>
        Button
      </Button>,
    )

    expect(view.getByRole('button')).toHaveAttribute(
      'data-state-disabled',
      'true',
    )
  })

  it('hands it the aria attributes React Aria would drop', () => {
    const view = render(
      <Button aria-keyshortcuts="Alt+A" render={wrapped}>
        Button
      </Button>,
    )

    expect(view.getByRole('button')).toHaveAttribute(
      'aria-keyshortcuts',
      'Alt+A',
    )
  })

  // On the element directly, an Escape pressed on the button inside a dialog
  // still reaches the dialog.
  it('hands it keyboard handlers that bubble', () => {
    const inner = vi.fn<() => void>()
    const outer = vi.fn<() => void>()
    const view = render(
      <div onKeyDown={outer} role="presentation">
        <Button onKeyDown={inner} render={wrapped}>
          Button
        </Button>
      </div>,
    )

    fireEvent.keyDown(view.getByRole('button'), { key: 'Escape' })

    expect(inner).toHaveBeenCalledOnce()
    expect(outer).toHaveBeenCalledOnce()
  })
})

describe('press behaviour', () => {
  let restoreAnimate: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    restoreAnimate = installFakeAnimate()
  })

  afterEach(() => {
    restoreAnimate()
    vi.useRealTimers()
  })

  describe('mouse', () => {
    // A tap shorter than the minimum: the click lands before the press has
    // been visible long enough, so it holds until the floor is reached rather
    // than flickering out.
    it('holds a short press open until the minimum has elapsed', async () => {
      const { button, isPressed } = setup()

      firePointer(button, 'pointerdown', { buttons: 1 })
      expect(isPressed()).toBe(true)

      firePointer(button, 'pointerup', { buttons: 0 })
      fireEvent.click(button)

      await advance(MINIMUM_PRESS_MS - 1)
      expect(isPressed()).toBe(true)

      await advance(1)
      expect(isPressed()).toBe(false)
    })

    // Past the floor, release ends the press straight away.
    it('ends a long press as soon as it is released', async () => {
      const { button, isPressed } = setup()

      firePointer(button, 'pointerdown', { buttons: 1 })
      await advance(MINIMUM_PRESS_MS)
      expect(isPressed()).toBe(true)

      firePointer(button, 'pointerup', { buttons: 0 })
      fireEvent.click(button)
      await advance(0)
      expect(isPressed()).toBe(false)
    })

    // The first press's pending timer must defer to the second rather than
    // cutting it short when it fires.
    it('lets a second press supersede one still waiting out its minimum', async () => {
      const { button, isPressed } = setup()

      firePointer(button, 'pointerdown', { buttons: 1 })
      firePointer(button, 'pointerup', { buttons: 0 })
      fireEvent.click(button)

      // Start the second press partway through the first one's wait, and hold
      // it, so the two timers are clearly separated.
      await advance(MINIMUM_PRESS_MS / 2)
      firePointer(button, 'pointerdown', { buttons: 1 })
      expect(isPressed()).toBe(true)

      // The first press's timer fires in here and must be a no-op.
      await advance(MINIMUM_PRESS_MS)
      expect(isPressed()).toBe(true)

      firePointer(button, 'pointerup', { buttons: 0 })
      fireEvent.click(button)
      await advance(0)
      expect(isPressed()).toBe(false)
    })
  })

  describe('touch', () => {
    // Released before the delay elapses, a touch is a completed tap. The
    // pending delay timer must then find the state moved on.
    it('treats a touch released before the delay as a tap', async () => {
      const { button, isPressed } = setup()

      firePointer(button, 'pointerdown', { buttons: 1, pointerType: 'touch' })
      firePointer(button, 'pointerup', { buttons: 0, pointerType: 'touch' })
      expect(isPressed()).toBe(true)

      fireEvent.click(button)

      // The stale delay timer fires here and must not start a second ripple.
      await advance(TOUCH_DELAY_MS)
      expect(isPressed()).toBe(true)

      await advance(MINIMUM_PRESS_MS)
      expect(isPressed()).toBe(false)
    })

    // Nothing shows until the delay has passed, so a scroll starting on the
    // button never flashes a ripple.
    it('waits out the delay before showing a held touch', async () => {
      const { button, isPressed } = setup()

      firePointer(button, 'pointerdown', { buttons: 1, pointerType: 'touch' })
      expect(isPressed()).toBe(false)

      await advance(TOUCH_DELAY_MS)
      expect(isPressed()).toBe(true)

      // A duplicate release, which some devices emit, must be a safe no-op.
      firePointer(button, 'pointerup', { buttons: 0, pointerType: 'touch' })
      firePointer(button, 'pointerup', { buttons: 0, pointerType: 'touch' })
      fireEvent.click(button)

      await advance(MINIMUM_PRESS_MS)
      expect(isPressed()).toBe(false)
    })

    it('plays no ripple when a touch is cancelled during the delay', async () => {
      const { button, isPressed } = setup()

      firePointer(button, 'pointerdown', { buttons: 1, pointerType: 'touch' })
      firePointer(button, 'pointercancel', { buttons: 0, pointerType: 'touch' })

      await advance(TOUCH_DELAY_MS + MINIMUM_PRESS_MS)
      expect(isPressed()).toBe(false)
    })
  })

  // Enter, Space, and assistive-tech activation all arrive as a click with no
  // preceding pointerdown, so the ripple has no position to grow from.
  it('plays a ripple for a click with no pointer press', async () => {
    const { button, isPressed } = setup()

    button.focus()
    expect(document.activeElement).toBe(button)

    fireEvent.click(button)
    expect(isPressed()).toBe(true)

    await advance(MINIMUM_PRESS_MS)
    expect(isPressed()).toBe(false)
  })

  describe('interrupted press', () => {
    it('ends the ripple when a context menu opens mid-press', async () => {
      const { button, isPressed } = setup()

      firePointer(button, 'pointerdown', { buttons: 1 })
      fireEvent.contextMenu(button)

      await advance(MINIMUM_PRESS_MS)
      expect(isPressed()).toBe(false)
    })

    it('ends the ripple when the pointer leaves while still held', async () => {
      const { button, isPressed } = setup()

      firePointer(button, 'pointerdown', { buttons: 1 })
      firePointerLeave(button, { buttons: 1 })

      await advance(MINIMUM_PRESS_MS)
      expect(isPressed()).toBe(false)
    })

    it('ends the ripple on cancel, ignoring cancels from other pointers', async () => {
      const { button, isPressed } = setup()

      firePointer(button, 'pointerdown', { buttons: 1 })
      firePointer(button, 'pointercancel', { buttons: 1, pointerId: 2 })
      await advance(MINIMUM_PRESS_MS)
      // The unrelated pointer is not this press ending.
      expect(isPressed()).toBe(true)

      firePointer(button, 'pointercancel', { buttons: 1 })
      await advance(0)
      expect(isPressed()).toBe(false)
    })
  })

  // Three leaves that must all be inert, each stopped by a different guard:
  // pointer type, the shared pointer filter, and the idle-state check.
  it('ignores pointer leaves that are not an active mouse press ending', async () => {
    const { button, isPressed } = setup()

    // A touch drag-off: only up or cancel may end a touch press.
    firePointer(button, 'pointerdown', { buttons: 1, pointerType: 'touch' })
    await advance(TOUCH_DELAY_MS)
    firePointerLeave(button, { buttons: 1, pointerType: 'touch' })
    await advance(MINIMUM_PRESS_MS)
    expect(isPressed()).toBe(true)

    firePointer(button, 'pointerup', { buttons: 0, pointerType: 'touch' })
    fireEvent.click(button)
    await advance(MINIMUM_PRESS_MS)
    expect(isPressed()).toBe(false)

    // A hover-off with no button held, then a leave with a button held but no
    // press in progress.
    firePointerLeave(button, { buttons: 0 })
    firePointerLeave(button, { buttons: 1 })
    await advance(MINIMUM_PRESS_MS)
    expect(isPressed()).toBe(false)
  })

  it('ignores pointer input that is not a primary left-button press', async () => {
    const { button, isPressed } = setup()

    // A non-primary pointer, such as a resting palm.
    firePointer(button, 'pointerdown', { isPrimary: false, pointerId: 99 })
    // A non-primary mouse button.
    firePointer(button, 'pointerdown', { buttons: 2 })
    await advance(MINIMUM_PRESS_MS)
    expect(isPressed()).toBe(false)

    // A second pointer pressing during an active press is ignored too, and
    // none of the above left the state machine stuck.
    firePointer(button, 'pointerdown', { buttons: 1, pointerId: 1 })
    expect(isPressed()).toBe(true)

    firePointer(button, 'pointerdown', { buttons: 1, pointerId: 2 })
    firePointer(button, 'pointerup', { buttons: 0, pointerId: 2 })
    await advance(MINIMUM_PRESS_MS)
    expect(isPressed()).toBe(true)

    firePointer(button, 'pointerup', { buttons: 0, pointerId: 1 })
    fireEvent.click(button)
    await advance(0)
    expect(isPressed()).toBe(false)
  })

  // The hook runs its own handling first, then forwards to the consumer's
  // handler of the same name.
  it('forwards every wrapped handler alongside its own', async () => {
    const handlers = {
      onClick: vi.fn<() => void>(),
      onContextMenu: vi.fn<() => void>(),
      onPointerCancel: vi.fn<() => void>(),
      onPointerDown: vi.fn<() => void>(),
      onPointerLeave: vi.fn<() => void>(),
      onPointerUp: vi.fn<() => void>(),
    }
    const { button } = setup(handlers)

    firePointer(button, 'pointerdown', { buttons: 1 })
    firePointerLeave(button, { buttons: 1 })
    firePointer(button, 'pointercancel', { buttons: 1 })
    firePointer(button, 'pointerup', { buttons: 0 })
    fireEvent.click(button)
    fireEvent.contextMenu(button)
    await advance(MINIMUM_PRESS_MS)

    for (const handler of Object.values(handlers)) {
      expect(handler).toHaveBeenCalled()
    }
  })

  describe('opting out', () => {
    // `isDisabled` gates interaction, and turns the ripple off with it: no
    // surface is drawn for a press to start one on.
    it('neither fires handlers nor ripples while disabled', async () => {
      const onClick = vi.fn<() => void>()
      const { button, isPressed } = setup({ isDisabled: true, onClick })

      expect(button.hasAttribute('disabled')).toBe(true)

      button.click()
      firePointer(button, 'pointerdown', { buttons: 1 })
      await advance(MINIMUM_PRESS_MS)

      expect(onClick).not.toHaveBeenCalled()
      expect(isPressed()).toBe(false)
    })

    // Pending gates interaction the way disabled does, so it gates the
    // ripple too. React Aria nulls out the handlers it derived itself while
    // pending — the completing click among them — but not the copy carrying
    // ours, so a press that started could never be ended and the ripple was
    // left at its pressed opacity for good.
    it('neither fires handlers nor ripples while pending', async () => {
      const onClick = vi.fn<() => void>()
      const { button, isPressed } = setup({ isPending: true, onClick })

      firePointer(button, 'pointerdown', { buttons: 1 })
      await advance(MINIMUM_PRESS_MS)
      firePointer(button, 'pointerup')
      await advance(MINIMUM_PRESS_MS)

      expect(onClick).not.toHaveBeenCalled()
      expect(isPressed()).toBe(false)
    })

    // `disableRipple` removes the ripple outright, and passes consumer
    // handlers straight through rather than merging them.
    it('renders no surface at all when the ripple is disabled', async () => {
      const onClick = vi.fn<() => void>()
      const { button, rippleSurface } = setup({ disableRipple: true, onClick })

      expect(rippleSurface()).toBeNull()

      fireEvent.click(button)
      await advance(MINIMUM_PRESS_MS)

      expect(onClick).toHaveBeenCalled()
      // Interacting must not lazily create one either.
      expect(rippleSurface()).toBeNull()
    })
  })
})

// What a hovered button shows once pressed, beside what it showed at rest.
function pressFromHover(button: HTMLElement) {
  const rest = settled(button)
  firePointer(button, 'pointerover')
  const hover = settled(button)
  firePointer(button, 'pointerdown', { buttons: 1 })
  return { hover, pressed: settled(button), rest }
}

function rippleIn(container: HTMLElement) {
  const ripple = container.querySelector('span[aria-hidden="true"] > span')
  if (ripple === null) {
    throw new Error('expected the button to render its ripple')
  }
  return ripple
}

// A press is one layer: the ripple at the pressed opacity over the container
// at rest, or with the ripple off a background at that opacity in its place.
// Never the two together, and never over the hover layer, which a mouse press
// always starts from.
describe('the pressed layer', () => {
  const VARIANTS = ['elevated', 'filled', 'outlined', 'text', 'tonal'] as const
  const TOGGLES = ['elevated', 'filled', 'outlined', 'tonal'] as const

  let restoreAnimate: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    restoreAnimate = installFakeAnimate()
  })

  afterEach(() => {
    restoreAnimate()
    vi.useRealTimers()
  })

  it.each(VARIANTS)(
    'draws the %s variant’s press as the ripple alone, over the container at rest',
    (variant) => {
      const { button, container, isPressed } = setup({ variant })
      const { hover, pressed, rest } = pressFromHover(button)

      expect(hover.background).not.toBe(rest.background)
      expect(isPressed()).toBe(true)
      expect(settled(rippleIn(container)).opacity).toBe(
        resolvedOpacity(pressProbeStyles.ripple),
      )
      expect(pressed.background).toBe(rest.background)
      expect(pressed.shadow).toBe(rest.shadow)
    },
  )

  it.each(TOGGLES)(
    'draws a selected %s toggle’s press as the ripple alone',
    (variant) => {
      const { button, isPressed } = setup({ defaultSelected: true, variant })
      const { hover, pressed, rest } = pressFromHover(button)

      expect(hover.background).not.toBe(rest.background)
      expect(isPressed()).toBe(true)
      expect(pressed.background).toBe(rest.background)
      expect(pressed.shadow).toBe(rest.shadow)
    },
  )

  it.each(VARIANTS)(
    'draws the %s variant’s press with the ripple off as a layer in place of the hover',
    (variant) => {
      const { button, rippleSurface } = setup({ disableRipple: true, variant })
      const { hover, pressed, rest } = pressFromHover(button)

      expect(rippleSurface()).toBeNull()
      expect(pressed.background).not.toBe(rest.background)
      expect(pressed.background).not.toBe(hover.background)
      expect(pressed.shadow).toBe(rest.shadow)
    },
  )

  it.each(TOGGLES)(
    'draws a selected %s toggle’s press with the ripple off as a layer of its own',
    (variant) => {
      const { button } = setup({
        defaultSelected: true,
        disableRipple: true,
        variant,
      })
      const { hover, pressed, rest } = pressFromHover(button)

      expect(pressed.background).not.toBe(rest.background)
      expect(pressed.background).not.toBe(hover.background)
    },
  )

  // The ripple answers a key only once it is released, so while a key holds
  // the button down the layer draws in its place, and gives way to the
  // ripple when the key comes up. The hover the release brings back is held
  // at nothing while the ripple is pressed and is all there once it has
  // eased back in — see `RIPPLE_PRESSED` in src/styles/state-layer.ts.
  it.each(VARIANTS)(
    'draws the %s variant’s press from a key as a layer in place of the hover',
    async (variant) => {
      vi.useFakeTimers()
      const restoreKeyAnimate = installFakeAnimate()
      try {
        const { button, isPressed } = setup({ variant })
        const rest = settled(button)
        firePointer(button, 'pointerover')
        const hover = settled(button)
        fireEvent.keyDown(button, { key: ' ' })
        const pressed = settled(button)

        expect(isPressed()).toBe(false)
        expect(pressed.background).not.toBe(rest.background)
        expect(pressed.background).not.toBe(hover.background)
        expect(pressed.shadow).toBe(rest.shadow)

        fireEvent.keyUp(button, { key: ' ' })

        expect(isPressed()).toBe(true)
        // Held rather than lost: a held layer still paints its gradient, at
        // nothing, where the resting button paints none.
        const held = settled(button).background
        expect(held).not.toBe(hover.background)
        expect(held).not.toBe(rest.background)

        await advance(MINIMUM_PRESS_MS)
        // The hover is the test's own pointerover, while the runner's real
        // cursor rests elsewhere in the frame. Over the wait the ripple
        // re-renders the button, Chromium sends a real pointerover to what is
        // under that cursor, and React Aria ends a hover on any pointerover
        // outside its element — which a run lost about one time in three. So
        // the hover is given again before the layer is read: what is pinned is
        // that the ripple no longer holds it back, not that it outlived the
        // wait.
        firePointer(button, 'pointerover')
        expect(isPressed()).toBe(false)
        expect(settled(button).background).toBe(hover.background)
      } finally {
        restoreKeyAnimate()
        vi.useRealTimers()
      }
    },
  )

  it.each([
    ['with the ripple off', true],
    ['from a key', false],
  ] as const)('lays that layer at the pressed opacity %s', (_, off) => {
    const expected = resolved(pressProbeStyles.filled).image
    const { button } = setup({ disableRipple: off })
    if (off) {
      firePointer(button, 'pointerdown', { buttons: 1 })
    } else {
      fireEvent.keyDown(button, { key: ' ' })
    }

    expect(settled(button).image).toBe(expected)
  })
})

// The suite above stubs the Web Animations API and the clock, so it proves the
// state machine but not that the two work together for real. That one press
// against both, unmocked, lives in the Pressed story — a story runs in this
// same browser under `npm test`, and unlike a test here it also counts toward
// the coverage Storybook's own Testing widget reports.

// React Aria's pending state keeps the button focusable while it stops
// responding to a press, and wants the progress bar in the accessibility
// tree the moment it goes pending.
describe('pending', () => {
  it('draws a progress bar in place of the label', () => {
    const view = render(<Button isPending>Label</Button>)
    const bar = view.getByRole('progressbar', { name: 'Loading' })

    expect(bar).not.toBeNull()
    expect(bar.getAttribute('aria-valuenow')).toBeNull()
  })

  it('takes another name for it', () => {
    const view = render(
      <Button isPending pendingLabel="Saving">
        Label
      </Button>,
    )
    expect(view.getByRole('progressbar', { name: 'Saving' })).not.toBeNull()
  })

  it('draws none until it is pending', () => {
    const view = render(<Button>Label</Button>)
    expect(view.queryByRole('progressbar')).toBeNull()
  })

  // The label stays in the flow, so the button keeps the width it had —
  // a form that resized as it was submitted would move everything under
  // the pointer.
  it('keeps the width the label gave it', () => {
    const idle = render(<Button>Label</Button>)
    const before = idle.getByRole('button').getBoundingClientRect().width
    idle.unmount()

    const pending = render(<Button isPending>Label</Button>)
    expect(pending.getByRole('button').getBoundingClientRect().width).toBe(
      before,
    )
  })

  // The page's primary is a filled button's own fill, so a ring drawn in it
  // would be invisible. It takes the button's content colour instead.
  it("draws the ring in the button's colour, not the page's primary", () => {
    const view = render(<Button isPending>Label</Button>)
    const button = view.getByRole('button')
    const arc = arcOf(button)

    const label = getComputedStyle(button).color
    expect(getComputedStyle(arc).stroke).toBe(label)
    expect(label).not.toBe(getComputedStyle(button).backgroundColor)
  })

  // A disabled button's content is translucent, and the ring's halves and
  // caps overlap, so a translucent ring would draw the overlaps twice. The
  // ring is drawn opaque and faded once instead, to the same strength as the
  // label.
  it('fades a disabled ring once rather than drawing it translucent', () => {
    const view = render(
      <Button isDisabled isPending>
        Label
      </Button>,
    )
    const button = view.getByRole('button')
    const arc = arcOf(button)
    const ring = arc.closest('[role="progressbar"]')?.parentElement
    if (!(ring instanceof HTMLElement)) {
      throw new Error('expected the ring to sit in its own wrapper')
    }

    const label = alphaOf(getComputedStyle(button).color)
    expect(label).toBeLessThan(1)
    expect(alphaOf(getComputedStyle(arc).stroke)).toBe(1)
    expect(Number(getComputedStyle(ring).opacity)).toBeCloseTo(label, 2)
  })

  // Kanso's spinner is 24px in buttons, so every size draws the same ring,
  // the smallest included, where it still sits inside the button.
  it.each(['xs', 'md', 'lg'] as const)(
    'draws the ring at 24px at size %s',
    (size) => {
      const view = render(
        <Button isPending size={size}>
          Label
        </Button>,
      )
      const button = view.getByRole('button')
      const ring = view.getByRole('progressbar').getBoundingClientRect()
      const box = button.getBoundingClientRect()

      expect(ring.width).toBe(24)
      expect(ring.height).toBe(24)
      expect(ring.top).toBeGreaterThanOrEqual(box.top)
      expect(ring.bottom).toBeLessThanOrEqual(box.bottom)
    },
  )

  it('stops responding to a press while staying focusable', () => {
    const onPress = vi.fn<() => void>()
    const view = render(
      <Button isPending onPress={onPress}>
        Label
      </Button>,
    )
    const button = view.getByRole('button')

    fireEvent.click(button)
    expect(onPress).not.toHaveBeenCalled()
    expect(button.hasAttribute('disabled')).toBe(false)
    expect(button.getAttribute('aria-disabled')).toBe('true')
  })

  // A press does nothing while the button is pending, so the pointer would
  // promise one; the progress cursor says work is under way instead. A
  // toggle on its own may be pending too, and draws it the same way.
  it.each([
    ['a button', {}],
    ['a toggle', { isSelected: false, onChange: () => {} }],
  ])('shows %s pending with the progress cursor', (_, props) => {
    const pending = render(
      <Button isPending {...props}>
        Label
      </Button>,
    )
    expect(getComputedStyle(pending.getByRole('button')).cursor).toBe(
      'progress',
    )
    pending.unmount()

    const idle = render(<Button {...props}>Label</Button>)
    expect(getComputedStyle(idle.getByRole('button')).cursor).toBe('pointer')
  })

  it('keeps the disabled cursor on a button both disabled and pending', () => {
    const view = render(
      <Button isDisabled isPending>
        Label
      </Button>,
    )
    expect(getComputedStyle(view.getByRole('button')).cursor).toBe(
      'not-allowed',
    )
  })

  // The ring's progress bar sits inside the button, whose children are
  // presentational, so assistive technology that flattens them never
  // announces it. The button says it is busy itself.
  it('marks the button itself busy while pending, and only then', () => {
    const pending = render(<Button isPending>Label</Button>)
    expect(pending.getByRole('button').getAttribute('aria-busy')).toBe('true')
    pending.unmount()

    const idle = render(<Button>Label</Button>)
    expect(idle.getByRole('button').hasAttribute('aria-busy')).toBe(false)
  })

  it("leaves a call site's own aria-busy as it is", () => {
    const view = render(
      <Button aria-busy={false} isPending>
        Label
      </Button>,
    )
    expect(view.getByRole('button').getAttribute('aria-busy')).toBe('false')
  })

  // A link is never pending: the types refuse `isPending` beside `href`, and
  // a call site that slips one past them gets the link it would have had,
  // neither busy nor drawn with the progress cursor.
  it('never draws a link as pending', () => {
    const pendingLink = { href: '#a', isPending: true } as const
    // @ts-expect-error -- a link is never pending
    const view = render(<Button {...pendingLink}>Label</Button>)
    const link = view.getByRole('link')

    expect(link.hasAttribute('aria-busy')).toBe(false)
    expect(getComputedStyle(link).cursor).toBe('pointer')
  })
})

// A label the row is too narrow for wraps, as a German one does at phone
// widths where the English beside it fits. The container grows to hold every
// line rather than keeping its height and leaving the lines past the second
// outside the fill — where, on a filled button, they are drawn in on primary
// over the page and cannot be read.
describe('a label longer than one line', () => {
  const LONG = 'A label long enough that it wraps onto more lines than one'
  // The three sizes' container heights, which a label on one line still
  // draws exactly — the outlined button's border included. The deprecated
  // `xl` and `xxl` draw `lg`, which the size table above pins.
  const HEIGHTS = { lg: 56, md: 40, xs: 32 } as const
  const SIZES = ['xs', 'md', 'lg'] as const
  const CASES = SIZES.flatMap((size) =>
    (['filled', 'outlined'] as const).map(
      (variant) => [size, variant, HEIGHTS[size]] as const,
    ),
  )

  it.each(CASES)(
    'keeps the %s %s button at %ipx with one line',
    (size, variant, height) => {
      const view = render(
        <Button size={size} variant={variant}>
          Label
        </Button>,
      )
      expect(view.getByRole('button').getBoundingClientRect().height).toBe(
        height,
      )
    },
  )

  it.each(CASES)(
    'grows the %s %s button around a label that wraps',
    (size, variant, height) => {
      const view = render(
        <div {...stylex.props(layoutProbeStyles.narrow)}>
          <Button size={size} variant={variant}>
            {LONG}
          </Button>
        </div>,
      )
      const button = view.getByRole('button')
      const box = button.getBoundingClientRect()
      // The label's text alone: the button also holds the ripple's surface,
      // which covers the whole container.
      const range = document.createRange()
      range.selectNodeContents(view.getByText(LONG))
      const text = range.getBoundingClientRect()

      expect(box.height).toBeGreaterThan(height)
      expect(text.top).toBeGreaterThan(box.top)
      expect(text.bottom).toBeLessThan(box.bottom)
    },
  )
})

// How far each line of the label sits in from either side of the control,
// read off a range over the label's own text node: the flex item it sits in
// can be as wide as the button, and the control also holds the ripple's
// surface, which covers the whole of it.
function lineInsets(control: HTMLElement, label: string) {
  const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node !== null && node.textContent !== label) {
    node = walker.nextNode()
  }
  if (node === null) {
    throw new Error(`expected a text node reading "${label}"`)
  }

  const range = document.createRange()
  range.selectNodeContents(node)
  const outer = control.getBoundingClientRect()
  return [...range.getClientRects()].map((line) => ({
    end: outer.right - line.right,
    start: line.left - outer.left,
  }))
}

// The rule an outlined button draws, which the page draws inside the width
// and the target the other variants take.
describe('an outlined button’s border', () => {
  // The target box is placed against the padding box, inside the border, so
  // a reach worked out from the container height lost the rule twice.
  it.each([
    ['xs', 'filled'],
    ['xs', 'outlined'],
    ['xs', 'text'],
    ['md', 'filled'],
    ['md', 'outlined'],
    ['md', 'text'],
  ] as const)('leaves the %s %s button a 48px target', (size, variant) => {
    const view = render(
      <Button size={size} variant={variant}>
        Label
      </Button>,
    )
    const target = getComputedStyle(view.getByRole('button'), '::before')

    expect(target.height).toBe('48px')
  })

  it.each(['xs', 'md', 'lg', 'xl', 'xxl'] as const)(
    'takes no width of its own at %s',
    (size) => {
      const view = render(
        <>
          <Button aria-label="Filled" size={size} variant="filled">
            Label
          </Button>
          <Button aria-label="Outlined" size={size} variant="outlined">
            Label
          </Button>
        </>,
      )
      const filled = view
        .getByRole('button', { name: 'Filled' })
        .getBoundingClientRect()
      const outlined = view
        .getByRole('button', { name: 'Outlined' })
        .getBoundingClientRect()

      expect(outlined.width).toBeCloseTo(filled.width, 1)
      expect(outlined.height).toBe(filled.height)
    },
  )

  // A forced palette drops shadows, so the boundary has to stay a border.
  it('stays a border under forced colours', () => {
    const view = render(<Button variant="outlined">Label</Button>)
    const rules = rulesReaching(view.getByRole('button'), {
      holding: 'forced-colors: active',
    })

    expect(valueIn(rules, 'border-top-style')).toBe('solid')
    expect(valueIn(rules, 'border-top-width')).toBe('1px')
  })
})

describe('a button wider than its label', () => {
  const LONG = 'A label long enough that it wraps onto more lines than one'

  // Stretched by a column or given a width, a button draws its label in the
  // middle, as the spec draws every button.
  it.each([
    ['button', {}],
    ['link', { href: '#label' }],
  ] as const)('centres a short label, as a %s', (role, props) => {
    const view = render(
      <div {...stylex.props(layoutProbeStyles.wide)}>
        <Button {...props} {...stylex.props(layoutProbeStyles.fill)}>
          Label
        </Button>
      </div>,
    )
    const control = view.getByRole(role)
    const lines = lineInsets(control, 'Label')

    expect(control.getBoundingClientRect().width).toBe(300)
    expect(getComputedStyle(control).justifyContent).toBe('center')
    expect(lines).toHaveLength(1)
    for (const line of lines) {
      expect(line.start).toBeGreaterThan(100)
      expect(Math.abs(line.start - line.end)).toBeLessThan(1)
    }
  })

  // A <button> centres wrapped lines from the user agent and an <a> does
  // not, so the two forms of one component wrapped differently.
  it.each([
    ['button', {}],
    ['link', { href: '#label' }],
  ] as const)(
    'centres every line of a wrapped label, as a %s',
    (role, props) => {
      const view = render(
        <div {...stylex.props(layoutProbeStyles.narrow)}>
          <Button {...props}>{LONG}</Button>
        </div>,
      )
      const control = view.getByRole(role)
      const lines = lineInsets(control, LONG)

      expect(getComputedStyle(control).textAlign).toBe('center')
      expect(lines.length).toBeGreaterThan(1)
      for (const line of lines) {
        expect(Math.abs(line.start - line.end)).toBeLessThan(1)
      }
    },
  )
})

// Given any of `isSelected`, `defaultSelected` or `onChange` the button is
// React Aria's ToggleButton instead of its Button, which reports the state
// through `aria-pressed` rather than a role of its own.
describe('toggle', () => {
  // A selected toggle's label turns bold, and is held at that width either
  // way, so selecting it moves nothing after it.
  it('is as wide selected as it was before', () => {
    const { button } = setup({ defaultSelected: false })
    const before = button.getBoundingClientRect().width
    expect(getComputedStyle(button).fontWeight).not.toBe('700')

    fireEvent.click(button)

    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(getComputedStyle(button).fontWeight).toBe('700')
    expect(button.getBoundingClientRect().width).toBe(before)
  })

  // A plain button takes its own label's width, with no bold copy beside it:
  // only a button that can be selected holds one.
  it('holds the bold width only for a button that can be selected', () => {
    const plain = setup()
    expect(plain.button.textContent).toBe('Button')
    plain.unmount()

    const toggle = setup({ defaultSelected: false })
    expect(toggle.button.textContent).toBe('ButtonButton')
  })

  it('reports no state until one of the three props makes it a toggle', () => {
    const { button } = setup()
    expect(button.hasAttribute('aria-pressed')).toBe(false)
  })

  it.each([
    ['defaultSelected', { defaultSelected: true }],
    ['isSelected', { isSelected: true }],
  ])('reports its state when given %s', (_name, props) => {
    const { button } = setup(props)
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })

  it('becomes a toggle from onChange alone, keeping its own state', () => {
    const onChange = vi.fn<(isSelected: boolean) => void>()
    const { button } = setup({ onChange })
    expect(button.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(button)

    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(onChange).toHaveBeenCalledWith(true)
  })

  // A state still loading arrives as `undefined` first, and the button is
  // one component either way, so it stays one element and keeps focus.
  it('stays the same element, focused, when it becomes a toggle', () => {
    const view = render(<Button variant="tonal">Label</Button>)
    const button = view.getByRole('button')
    act(() => {
      button.focus()
    })

    view.rerender(
      <Button isSelected variant="tonal">
        Label
      </Button>,
    )

    expect(view.getByRole('button')).toBe(button)
    expect(document.activeElement).toBe(button)
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })

  it('shows the ring and ignores a press while pending', () => {
    const onChange = vi.fn<(isSelected: boolean) => void>()
    const { button } = setup({ isPending: true, isSelected: false, onChange })

    fireEvent.click(button)

    expect(button.querySelector('[role="progressbar"]')).not.toBeNull()
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(onChange).not.toHaveBeenCalled()
  })

  // Each form ignores the others' props, so writing them together is a
  // compile error rather than a prop that silently does nothing.
  it('rejects the props of another form', () => {
    // @ts-expect-error -- a text button never toggles
    const textSelected = <Button isSelected variant="text" />
    // @ts-expect-error -- nor from a default
    const textDefault = <Button defaultSelected variant="text" />
    // @ts-expect-error -- nor from a change handler
    const textChange = <Button onChange={NOOP} variant="text" />
    // @ts-expect-error -- a toggle is never a link
    const toggleLink = <Button defaultSelected href="#a" />

    expect([textSelected, textDefault, textChange, toggleLink]).toHaveLength(4)
  })

  // The page gives text no selected pair, so there would be nothing to show
  // the state with. The types reject it, and a call site that slips past
  // them still gets the plain button it always did.
  it('stays a plain button as text', () => {
    // @ts-expect-error -- a text button takes no toggle props
    const { button } = setup({ isSelected: true, variant: 'text' })
    expect(button.hasAttribute('aria-pressed')).toBe(false)
  })

  // A call site's `render` is written for the button's render state, which
  // says whether it is pending; the toggle's says nothing of it.
  it('hands a render function its state, selected and never pending', () => {
    const view = render(
      <Button isSelected render={wrappedWithToggleState}>
        Button
      </Button>,
    )
    const button = view.getByRole('button')

    expect(button.dataset.statePending).toBe('false')
    expect(button.dataset.stateSelected).toBe('true')
  })

  // The page gives four of the five styles a second pair of colour roles for
  // the toggle, and they are not the plain button's.
  describe('colour', () => {
    it('rests an unselected filled toggle on container, taking ink once selected', () => {
      const unselectedPair = resolved(toggleProbeStyles.containerPair)
      const selectedPair = resolved(toggleProbeStyles.inkPair)
      expect(unselectedPair.background).not.toBe(selectedPair.background)

      const unselected = setup({ isSelected: false })
      expect(getComputedStyle(unselected.button).backgroundColor).toBe(
        unselectedPair.background,
      )
      expect(getComputedStyle(unselected.button).color).toBe(
        unselectedPair.color,
      )
      unselected.unmount()

      const { button } = setup({ isSelected: true })
      expect(getComputedStyle(button).backgroundColor).toBe(
        selectedPair.background,
      )
      expect(getComputedStyle(button).color).toBe(selectedPair.color)
    })

    it('lifts a selected tonal toggle from its container to the raised surface', () => {
      const selectedPair = resolved(toggleProbeStyles.liftedPair)
      const unselectedPair = resolved(tokenProbeStyles.tonalPair)
      expect(selectedPair.background).not.toBe(unselectedPair.background)

      const unselected = setup({ isSelected: false, variant: 'tonal' })
      expect(getComputedStyle(unselected.button).backgroundColor).toBe(
        unselectedPair.background,
      )
      unselected.unmount()

      const { button } = setup({ isSelected: true, variant: 'tonal' })
      expect(getComputedStyle(button).backgroundColor).toBe(
        selectedPair.background,
      )
      expect(getComputedStyle(button).color).toBe(selectedPair.color)
    })

    // The deprecated elevated toggle is on as filled is: the ink pair, its
    // raised surface traded for the fill.
    it('gives a selected elevated toggle the ink pair, in place of its shadow', () => {
      const selectedPair = resolved(toggleProbeStyles.inkPair)
      const probe = render(
        <div data-testid="probe" {...stylex.props(tokenProbeStyles.liftOne)} />,
      )
      const lift = getComputedStyle(probe.getByTestId('probe')).boxShadow
      probe.unmount()

      const { button } = setup({ isSelected: true, variant: 'elevated' })
      const style = getComputedStyle(button)

      expect(lift).not.toBe('none')
      expect(style.backgroundColor).toBe(selectedPair.background)
      expect(style.color).toBe(selectedPair.color)
      expect(style.boxShadow).toBe('none')
    })

    // An outlined toggle stays the edged button once selected: its edge turns
    // ink around a container fill, so it differs from a selected filled
    // toggle, and keeps its width, since a toggle that changed size as it was
    // selected would move whatever sat beside it.
    it('turns a selected outlined toggle’s edge ink around a container, at the same width', () => {
      const container = resolved(toggleProbeStyles.containerPair)
      const ink = resolved(toggleProbeStyles.inkPair)

      const unselected = setup({ isSelected: false, variant: 'outlined' })
      const unselectedWidth = unselected.button.getBoundingClientRect().width
      expect(getComputedStyle(unselected.button).backgroundColor).toBe(
        'rgba(0, 0, 0, 0)',
      )
      unselected.unmount()

      const { button } = setup({ isSelected: true, variant: 'outlined' })
      const style = getComputedStyle(button)

      expect(style.backgroundColor).toBe(container.background)
      expect(style.color).toBe(container.color)
      expect(style.borderTopColor).toBe(ink.background)
      expect(button.getBoundingClientRect().width).toBe(unselectedWidth)
    })

    // The variants keep their identity once selected, so a filled and an
    // outlined toggle side by side are told apart by more than their corner.
    it('draws a selected filled and a selected outlined toggle differently', () => {
      const filled = setup({ isSelected: true, variant: 'filled' })
      const filledBackground = getComputedStyle(filled.button).backgroundColor
      filled.unmount()
      const outlined = setup({ isSelected: true, variant: 'outlined' })

      expect(getComputedStyle(outlined.button).backgroundColor).not.toBe(
        filledBackground,
      )
    })

    // The mode paints author backgrounds in a system colour, which left a
    // selected toggle looking like an unselected one.
    it.each(['elevated', 'filled', 'outlined', 'tonal'] as const)(
      'fills a selected %s toggle with Highlight under forced colours',
      (variant) => {
        const plain = setup({ variant })
        expect(
          declarationsHeld(plain.button, 'forced-colors: active').get(
            'background-color',
          ),
        ).toBeUndefined()
        plain.unmount()

        const { button } = setup({ isSelected: true, variant })
        expect(
          declarationsHeld(button, 'forced-colors: active').get(
            'background-color',
          ),
        ).toBe('highlight')
      },
    )
  })
})

// The transition moving an element's corner. The browser starts one per
// longhand, whatever shorthand the style names, so one corner stands for all
// four.
function cornerTransition(element: Element) {
  const transition = element
    .getAnimations()
    .find(
      (animation): animation is CSSTransition =>
        animation instanceof CSSTransition &&
        animation.transitionProperty === 'border-top-left-radius',
    )
  if (transition === undefined) {
    throw new Error('expected the corner to be transitioning')
  }
  return transition
}

// A computed length as a number of pixels.
function px(value: string) {
  return Number.parseFloat(value)
}

// The page's two shapes and its shape morph, from its size token sets.
describe('shape', () => {
  // Half the height as a length, not the pill token's 9999px, which draws the
  // same corner but is what a press eases from — see the component's header.
  it.each(['xs', 'md', 'lg', 'xl', 'xxl'] as const)(
    'rests a round %s button at half its height',
    (size) => {
      const { button } = setup({ size })
      const { borderTopLeftRadius, height } = getComputedStyle(button)
      expect(borderTopLeftRadius).toBe(`${px(height) / 2}px`)
    },
  )

  // Paused halfway, the press's corner is one the button can draw, between
  // where it rests and where it presses to. Eased from 9999px, the same
  // moment read over a thousand pixels, which draws as the full round end:
  // the corner held and then jumped in the last frames.
  it('eases a press through corners the eye can see', () => {
    const pressedCorner = px(resolved(shapeProbeStyles.small).radius)
    const { button } = setup()
    const { borderTopLeftRadius, height } = getComputedStyle(button)
    expect(pressedCorner).toBeLessThan(px(borderTopLeftRadius))

    fireEvent.keyDown(button, { key: ' ' })
    const transition = cornerTransition(button)
    transition.pause()
    transition.currentTime =
      Number(transition.effect?.getComputedTiming().duration) / 2
    const halfway = px(getComputedStyle(button).borderTopLeftRadius)
    fireEvent.keyUp(button, { key: ' ' })

    expect(halfway).toBeLessThan(px(height) / 2)
    expect(halfway).toBeGreaterThan(pressedCorner)
  })

  // A scheme that draws its pill small draws a round button at that corner,
  // as it did while the button rested at the pill itself.
  it('takes a pill token set below half its height', () => {
    const root = document.documentElement.style
    root.setProperty('--kui-radius-kanso-pill', '2px')
    try {
      const { button } = setup()
      expect(getComputedStyle(button).borderTopLeftRadius).toBe('2px')
    } finally {
      root.removeProperty('--kui-radius-kanso-pill')
    }
  })

  it.each([
    ['xs', shapeProbeStyles.medium],
    ['md', shapeProbeStyles.medium],
    ['lg', shapeProbeStyles.large],
    ['xl', shapeProbeStyles.extraLarge],
    ['xxl', shapeProbeStyles.extraLarge],
  ] as const)(
    'rests a square %s button at its square corner',
    (size, corner) => {
      const expected = resolved(corner).radius
      const { button } = setup({ shape: 'square', size })
      expect(getComputedStyle(button).borderTopLeftRadius).toBe(expected)
    },
  )

  // Pressed from the keyboard, which React Aria reports as a press like any
  // other. Read off the classes rather than the computed corner, which the
  // transition is still moving when the assertion runs.
  it.each([
    ['xs', shapeProbeStyles.small],
    ['md', shapeProbeStyles.small],
    ['lg', shapeProbeStyles.medium],
    ['xl', shapeProbeStyles.medium],
    ['xxl', shapeProbeStyles.medium],
  ] as const)(
    'tightens a %s button to its pressed corner, round or square',
    (size, corner) => {
      for (const shape of ['round', 'square'] as const) {
        const { button, unmount } = setup({ shape, size })
        const pressedCorner = () =>
          classesOf(corner).every((name) => button.classList.contains(name))

        expect(pressedCorner()).toBe(false)
        fireEvent.keyDown(button, { key: ' ' })
        expect(pressedCorner()).toBe(true)
        fireEvent.keyUp(button, { key: ' ' })
        unmount()
      }
    },
  )

  it('trades a round toggle for the square corner once selected, and a square one for the round', () => {
    const square = resolved(shapeProbeStyles.medium).radius
    const plain = setup()
    const round = getComputedStyle(plain.button).borderTopLeftRadius
    plain.unmount()
    expect(square).not.toBe(round)

    const roundToggle = setup({ isSelected: true })
    expect(getComputedStyle(roundToggle.button).borderTopLeftRadius).toBe(
      square,
    )
    roundToggle.unmount()

    const { button } = setup({ isSelected: true, shape: 'square' })
    expect(getComputedStyle(button).borderTopLeftRadius).toBe(round)
  })

  // Which of the two states a disabled toggle is in should still be readable.
  it('keeps the selected shape while disabled', () => {
    const square = resolved(shapeProbeStyles.medium).radius
    const { button } = setup({ isDisabled: true, isSelected: true })
    expect(getComputedStyle(button).borderTopLeftRadius).toBe(square)
  })

  // The state layers, the rule and the label a toggle trades, the shadow's
  // lift, the corner for the shape morph and the padding a standard
  // ButtonGroup widens a pressed button by, each with a duration and a curve
  // of its own.
  it('eases its states and its corner, and moves them at once for reduced motion', () => {
    const { button } = setup()
    const { durations, easings, properties } = transitionOf(button)

    expect(properties).toEqual([
      'background-color',
      'border-color',
      'border-radius',
      'box-shadow',
      'color',
      'padding',
    ])
    expect(durations).toHaveLength(properties.length)
    expect(easings).toHaveLength(properties.length)
    for (const duration of durations) {
      expect(Number.parseFloat(duration)).toBeGreaterThan(0)
    }
    expect(reducedMotionOf(button, 'transition-duration').reduced).toBe('0s')
  })
})

// The page's icon size and the gap before the label, per button size.
describe('an icon', () => {
  const SIZES = [
    ['xs', 20, 4],
    ['md', 20, 8],
    ['lg', 24, 8],
    // Deprecated, and drawn at `lg`.
    ['xl', 24, 8],
    ['xxl', 24, 8],
  ] as const

  it.each(SIZES)(
    'draws a %s button icon at %ipx, %ipx before the label',
    (size, edge, gap) => {
      const view = render(
        <Button icon={ICON} size={size}>
          Label
        </Button>,
      )
      const icon = view.getByTestId('icon').getBoundingClientRect()
      const label = textBox(view.getByText('Label'))

      expect([icon.width, icon.height]).toEqual([edge, edge])
      expect(label.left - icon.right).toBeCloseTo(gap, 0)
    },
  )

  it('hides the icon with the label while pending', () => {
    const view = render(
      <Button icon={ICON} isPending>
        Label
      </Button>,
    )
    expect(getComputedStyle(view.getByTestId('icon')).visibility).toBe('hidden')
  })

  it('draws the icon in a toggle too', () => {
    const view = render(
      <Button defaultSelected icon={ICON}>
        Label
      </Button>,
    )
    expect(view.getByTestId('icon').getBoundingClientRect().width).toBe(20)
  })

  it('leads the label from the other side under right-to-left', () => {
    const view = render(
      <div dir="rtl">
        <Button icon={ICON}>Label</Button>
      </div>,
    )
    const icon = view.getByTestId('icon').getBoundingClientRect()
    const label = textBox(view.getByText('Label'))

    expect(icon.left).toBeGreaterThan(label.right)
  })
})

// The three overlays a trigger opens, each around the trigger it is handed.
const OVERLAYS = {
  dialog: (trigger: ReactElement) => (
    <Dialog>
      {trigger}
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>Headline</Dialog.Title>
        </Dialog.Header>
      </Dialog.Content>
    </Dialog>
  ),
  menu: (trigger: ReactElement) => (
    <Menu>
      {trigger}
      <Menu.Content>
        <Menu.Item id="first">First item</Menu.Item>
      </Menu.Content>
    </Menu>
  ),
  popover: (trigger: ReactElement) => (
    <Popover>
      {trigger}
      <Popover.Content>
        <Popover.Title>Headline</Popover.Title>
      </Popover.Content>
    </Popover>
  ),
}

// React Aria reports an overlay's trigger pressed for as long as the overlay
// is open. The pressed corner and the hover layer's absence are a press's
// alone, so an open trigger rests as it did closed and answers the pointer.
describe('as an overlay trigger', () => {
  it.each(['dialog', 'menu', 'popover'] as const)(
    'keeps its resting corner and hover layer while its %s is open',
    (overlay) => {
      const view = render(
        OVERLAYS[overlay](<Button variant="filled">Open</Button>),
      )
      // A modal overlay hides what is outside it from the accessibility tree.
      const trigger = view.getByRole('button', { hidden: true, name: 'Open' })
      const pressedCorner = () =>
        classesOf(shapeProbeStyles.small).every((name) =>
          trigger.classList.contains(name),
        )
      const rest = settled(trigger)

      fireEvent.keyDown(trigger, { key: 'Enter' })
      fireEvent.keyUp(trigger, { key: 'Enter' })
      expect(trigger.getAttribute('aria-expanded')).toBe('true')

      settled(trigger)
      const { borderTopLeftRadius, height } = getComputedStyle(trigger)
      expect(pressedCorner()).toBe(false)
      expect(borderTopLeftRadius).toBe(`${px(height) / 2}px`)

      // Hovered with a pen rather than a mouse: React Aria ignores a mouse's
      // hover for 500ms after any touch ends, document-wide, and the touch
      // tests earlier in the file leave that window open.
      firePointer(trigger, 'pointerover', { pointerType: 'pen' })
      expect(settled(trigger).background).not.toBe(rest.background)
      firePointerLeave(trigger, { pointerType: 'pen' })

      // A press of the open trigger is still a press.
      fireEvent.keyDown(trigger, { key: ' ' })
      expect(pressedCorner()).toBe(true)
      fireEvent.keyUp(trigger, { key: ' ' })
    },
  )
})

// A button an action cannot be taken with for now, which says why in words:
// reached and read, with the reason as its description, and taking no press.
describe('unavailable', () => {
  const REASON = 'Needs a connection'

  function renderUnavailable(props: { onClick?: () => void } = {}) {
    const onPress = vi.fn<() => void>()
    const view = render(
      <>
        <button type="button">Before</button>
        <Button onPress={onPress} unavailableReason={REASON} {...props}>
          Search
        </Button>
      </>,
    )
    return { onPress, view }
  }

  it('is reached by Tab', async () => {
    const { view } = renderUnavailable()
    view.getByRole('button', { name: 'Before' }).focus()

    await userEvent.tab()

    expect(document.activeElement).toBe(
      view.getByRole('button', { name: 'Search' }),
    )
  })

  it('says it is unavailable without being disabled', () => {
    const { view } = renderUnavailable()
    const button = view.getByRole('button', { name: 'Search' })

    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.hasAttribute('disabled')).toBe(false)
  })

  it('takes no press from Enter, Space, a click or a touch', async () => {
    const onClick = vi.fn<() => void>()
    const { onPress, view } = renderUnavailable({ onClick })
    const button = view.getByRole('button', { name: 'Search' })
    act(() => {
      button.focus()
    })

    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard(' ')
    await userEvent.click(button, { force: true })
    firePointer(button, 'pointerdown', { buttons: 1, pointerType: 'touch' })
    firePointer(button, 'pointerup', { buttons: 0, pointerType: 'touch' })
    fireEvent.click(button)

    expect(onPress).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
  })

  // A trigger's press reaches the button through React Aria's context
  // rather than its props, so it has to go too.
  it.each(['dialog', 'menu', 'popover'] as const)(
    'opens no %s it triggers',
    async (overlay) => {
      const view = render(
        OVERLAYS[overlay](<Button unavailableReason={REASON}>Search</Button>),
      )

      await userEvent.click(view.getByRole('button', { name: 'Search' }), {
        force: true,
      })

      expect(view.queryByRole('dialog')).toBeNull()
      expect(view.queryByRole('menu')).toBeNull()
    },
  )

  // A submit button that stays the form's default button, so Enter in a
  // field reaches it as a click and is cancelled with it. A form whose one
  // field has no default button submits on Enter with nothing to stop it.
  function renderForm(fields: 1 | 2) {
    const onSubmit = vi.fn<(event: SubmitEvent) => void>((event) => {
      event.preventDefault()
    })
    const view = render(
      <form aria-label="Form">
        <input aria-label="Field 1" />
        {fields === 2 && <input aria-label="Field 2" />}
        <Button type="submit" unavailableReason={REASON}>
          Search
        </Button>
      </form>,
    )
    view.getByRole('form').addEventListener('submit', onSubmit)
    return {
      button: view.getByRole('button', { name: 'Search' }),
      onSubmit,
      view,
    }
  }

  describe('in a form', () => {
    it('stays a submit button', () => {
      const { button } = renderForm(1)

      expect(button.getAttribute('type')).toBe('submit')
    })

    it('submits nothing on Enter in its one field', async () => {
      const { onSubmit, view } = renderForm(1)

      await userEvent.type(
        view.getByRole('textbox', { name: 'Field 1' }),
        'abc{Enter}',
      )

      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('submits nothing on Enter in either of two fields', async () => {
      const { onSubmit, view } = renderForm(2)

      await userEvent.type(
        view.getByRole('textbox', { name: 'Field 1' }),
        'abc{Enter}',
      )
      await userEvent.type(
        view.getByRole('textbox', { name: 'Field 2' }),
        'abc{Enter}',
      )

      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('submits nothing on a click', async () => {
      const { button, onSubmit } = renderForm(1)

      await userEvent.click(button, { force: true })

      expect(onSubmit).not.toHaveBeenCalled()
    })
  })

  it('draws the reason after its label, joined by the locale’s mark', () => {
    const { view } = renderUnavailable()

    expect(view.getByRole('button', { name: 'Search' }).textContent).toBe(
      `Search · ${REASON}`,
    )
  })

  it('is described by the reason, which stays out of its name', () => {
    const { view } = renderUnavailable()
    const button = view.getByRole('button', { name: 'Search' })

    expect(button).toHaveAccessibleName('Search')
    expect(button).toHaveAccessibleDescription(REASON)
    const described = document.getElementById(
      button.getAttribute('aria-describedby') ?? '',
    )
    expect(described?.textContent).toBe(REASON)
  })

  it('keeps a description the call site gives, before the reason', () => {
    const view = render(
      <>
        <span id="hint">Supporting line</span>
        <Button aria-describedby="hint" unavailableReason={REASON}>
          Search
        </Button>
      </>,
    )

    expect(
      view.getByRole('button', { name: 'Search' }),
    ).toHaveAccessibleDescription(`Supporting line ${REASON}`)
  })

  it('describes nothing once the reason is gone', () => {
    const view = render(<Button unavailableReason={undefined}>Search</Button>)
    const button = view.getByRole('button', { name: 'Search' })

    expect(button.hasAttribute('aria-describedby')).toBe(false)
    expect(button.hasAttribute('aria-disabled')).toBe(false)
    expect(button.textContent).toBe('Search')
  })

  describe('as a link', () => {
    it('goes nowhere, and is still a link reached by Tab', async () => {
      const before = window.location.href
      const view = render(
        <>
          <button type="button">Before</button>
          <Button href="#unavailable" unavailableReason={REASON}>
            Search
          </Button>
        </>,
      )
      const link = view.getByRole('link', { name: 'Search' })
      view.getByRole('button', { name: 'Before' }).focus()

      await userEvent.tab()
      expect(document.activeElement).toBe(link)
      await userEvent.keyboard('{Enter}')
      await userEvent.click(link, { force: true })

      expect(window.location.href).toBe(before)
      expect(link.hasAttribute('href')).toBe(false)
      expect(link.getAttribute('aria-disabled')).toBe('true')
      expect(link).toHaveAccessibleDescription(REASON)
    })
  })

  it.each([
    'filled',
    'accent',
    'tonal',
    'outlined',
    'text',
    'critical',
  ] as const)(
    'draws %s over no fill, inside a dashed outline edge, in ink-muted',
    (variant) => {
      const view = render(
        <>
          <Button unavailableReason={REASON} variant={variant}>
            Search
          </Button>
          <span {...stylex.props(colourProbe.inkMuted)}>Probe</span>
          <span {...stylex.props(colourProbe.outline)}>Edge</span>
        </>,
      )
      const style = getComputedStyle(
        view.getByRole('button', { name: 'Search' }),
      )

      expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
      expect(style.backgroundImage).toBe('none')
      expect(style.borderTopStyle).toBe('dashed')
      expect(style.borderTopWidth).toBe('1px')
      expect(style.borderTopColor).toBe(
        getComputedStyle(view.getByText('Edge')).borderTopColor,
      )
      expect(style.color).toBe(getComputedStyle(view.getByText('Probe')).color)
      expect(style.cursor).toBe('not-allowed')
    },
  )

  it('keeps the dashes under forced colours, in GrayText', () => {
    const { view } = renderUnavailable()
    const rules = rulesReaching(view.getByRole('button', { name: 'Search' }), {
      holding: 'forced-colors: active',
    })

    expect(valueIn(rules, 'border-top-style')).toBe('dashed')
    expect(valueIn(rules, 'border-top-width')).toBe('1px')
    expect(valueIn(rules, 'border-top-color')?.toLowerCase()).toBe('graytext')
    expect(valueIn(rules, 'color')?.toLowerCase()).toBe('graytext')
  })

  // The edge comes out of the padding, as an outlined button's does.
  it('keeps the size of the button it would otherwise be', () => {
    const view = render(
      <>
        <Button unavailableReason={REASON}>Search</Button>
        <Button>Search</Button>
      </>,
    )
    const [unavailable, available] = view
      .getAllByRole('button')
      .map((button) => getComputedStyle(button))

    expect(unavailable.height).toBe(available.height)
    expect(
      Number.parseFloat(unavailable.paddingInlineStart) +
        Number.parseFloat(unavailable.borderLeftWidth),
    ).toBe(Number.parseFloat(available.paddingInlineStart))
  })

  it('draws no hover layer and no pressed corner', async () => {
    const { view } = renderUnavailable()
    const button = view.getByRole('button', { name: 'Search' })
    const resting = getComputedStyle(button).borderTopLeftRadius

    await userEvent.hover(button)
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 })

    expect(getComputedStyle(button).backgroundImage).toBe('none')
    expect(getComputedStyle(button).borderTopLeftRadius).toBe(resting)
    fireEvent.pointerUp(button, { button: 0, pointerId: 1 })
  })

  // A reason beside a disabled, pending or toggle state would be two states
  // drawn at once, so the types refuse each.
  it('is refused beside isDisabled, isPending and a toggle', () => {
    // @ts-expect-error -- unavailable or disabled, never both
    const disabled = <Button isDisabled unavailableReason={REASON} />
    // @ts-expect-error -- unavailable or pending, never both
    const pending = <Button isPending unavailableReason={REASON} />
    // @ts-expect-error -- a toggle is never unavailable
    const toggle = <Button isSelected unavailableReason={REASON} />
    const maybe = REASON as string | undefined
    const conditional = <Button unavailableReason={maybe}>Search</Button>

    expect([disabled, pending, toggle, conditional]).toHaveLength(4)
  })
})
