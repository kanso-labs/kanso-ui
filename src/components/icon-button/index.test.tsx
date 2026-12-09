import type { StyleXStyles } from '@stylexjs/stylex'
import type { ComponentProps, ReactElement } from 'react'

import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render } from '@testing-library/react'
import { createElement } from 'react'
import { ButtonContext } from 'react-aria-components'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import type { IconButtonVariant } from '.'

import IconButton from '.'
import { layerVars } from '../../styles/state-layer.stylex'
import {
  reducedMotionOf,
  rulesReaching,
  transitionOf,
  valueIn,
} from '../../styles/stylesheet.testing'
import {
  colors,
  radii,
  stateLayerOpacity,
} from '../../tokens/design.tokens.stylex'
import Dialog from '../dialog'
import Menu from '../menu'
import Popover from '../popover'
import Tooltip from '../tooltip'

// Compared against elements styled straight from the tokens rather than
// literals, so the assertions pin which role each variant reaches for without
// also pinning what that role currently resolves to.
const probeStyles = stylex.create({
  container: { backgroundColor: colors.container },
  // A disabled container, opaque over the surface as filled and tonal draw
  // theirs, and the same faint layer over nothing.
  disabledContainer: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContainer} * 100%), transparent)`,
  },
  disabledTint: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContainer} * 100%), transparent)`,
  },
  // The hover and pressed layers, Kanso's one gradient of the icon's own
  // colour over whatever container the variant draws, written as the
  // component writes them so they hash to the same atomic classes. Every
  // variant names its own pair, though they are one style, so a variant that
  // drifted to a layer of its own fails by name.
  hoverFilled: {
    backgroundImage: {
      '@media (forced-colors: active)': 'none',
      default: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent))`,
    },
  },
  hoverMuted: {
    backgroundImage: {
      '@media (forced-colors: active)': 'none',
      default: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent))`,
    },
  },
  hoverStandard: {
    backgroundImage: {
      '@media (forced-colors: active)': 'none',
      default: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent))`,
    },
  },
  hoverTonal: {
    backgroundImage: {
      '@media (forced-colors: active)': 'none',
      default: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent))`,
    },
  },
  ink: { backgroundColor: colors.ink },
  inkMutedText: { color: colors.inkMuted },
  inkText: { color: colors.ink },
  inversePair: {
    backgroundColor: colors.ink,
    color: colors.onInk,
  },
  kansoSurface: { backgroundColor: colors.kansoSurface },
  onInk: { color: colors.onInk },
  outline: { borderColor: colors.outline },
  pressedLarge: { borderRadius: radii.kansoMd },
  pressedMedium: { borderRadius: radii.kansoMd },
  pressedSmall: { borderRadius: radii.kansoSm },
  pressFilled: {
    backgroundImage: {
      '@media (forced-colors: active)': 'none',
      default: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent))`,
    },
  },
  pressMuted: {
    backgroundImage: {
      '@media (forced-colors: active)': 'none',
      default: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent))`,
    },
  },
  pressStandard: {
    backgroundImage: {
      '@media (forced-colors: active)': 'none',
      default: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent))`,
    },
  },
  pressTonal: {
    backgroundImage: {
      '@media (forced-colors: active)': 'none',
      default: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoPressed} * 100%), transparent))`,
    },
  },
  radiusSmall: { borderRadius: radii.kansoSm },
})

// An empty list would make the `every` below vacuously true, so it is a
// broken assertion rather than a passing one.
function classesOf(style: StyleXStyles) {
  const classes = (stylex.props(style).className ?? '')
    .split(' ')
    .filter(Boolean)
  if (classes.length === 0) {
    throw new Error('expected the probe style to generate at least one class')
  }
  return classes
}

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

function probe(element: ReactElement) {
  const view = render(element)
  const computed = getComputedStyle(view.getByTestId('probe'))
  const read = {
    background: computed.backgroundColor,
    color: computed.color,
    radius: computed.borderTopLeftRadius,
  }
  view.unmount()
  return read
}

// A computed length as a number of pixels.
function px(value: string) {
  return Number.parseFloat(value)
}

const unavailableProbe = stylex.create({
  inkMuted: { color: colors.inkMuted },
  outline: {
    borderColor: colors.outline,
    borderStyle: 'solid',
    borderWidth: 1,
  },
})

// Hoisted so neither is a new element or function per render, which is what
// react-perf's rules are after.
const ICON = <svg data-testid="icon" />
function NOOP() {}

// Hoisted so the context value is one stable object rather than a fresh one
// per render, which is what react-perf's no-new-object-as-prop is after.
const DISABLED_CONTEXT = { isDisabled: true }

// The props a test hands `setup`, which names the button itself. Taken form
// by form, since IconButton's props are a union of the plain, link and toggle
// forms and a `Partial` of the whole union would make a link's `href`
// optional and fit none of them.
type SetupProps<Props = Parameters<typeof IconButton>[0]> =
  Props extends unknown
    ? Omit<Props, 'aria-label'> & { 'aria-label'?: string }
    : never

function setup(props: SetupProps = {}) {
  const view = render(
    <IconButton aria-label="Add" {...props}>
      <svg data-testid="icon" />
    </IconButton>,
  )
  return { ...view, button: view.getByRole('button') }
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

describe('icon button', () => {
  describe('accessibility', () => {
    // An icon carries no text, so the label is the only thing that names the
    // control. It is a required prop for exactly this reason.
    it('takes its accessible name from the label', () => {
      const view = render(
        <IconButton aria-label="Dismiss">
          <svg />
        </IconButton>,
      )
      expect(view.getByRole('button', { name: 'Dismiss' })).not.toBeNull()
    })

    it('is still a button when disabled', () => {
      const { button } = setup({ isDisabled: true })
      expect(button).toHaveProperty('disabled', true)
    })

    // A field disables the buttons it provides through React Aria's context
    // — a stepper at the end of its range, a clear button with its field —
    // and a prop given here would win over it, so the default is no prop.
    it('takes its disabled state from a button context', () => {
      const view = render(
        <ButtonContext value={DISABLED_CONTEXT}>
          <IconButton aria-label="Add">
            <svg data-testid="icon" />
          </IconButton>
        </ButtonContext>,
      )
      expect(view.getByRole('button')).toHaveProperty('disabled', true)
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).toBeNull()
    })

    it('lets its own prop win over the context', () => {
      const view = render(
        <ButtonContext value={DISABLED_CONTEXT}>
          <IconButton aria-label="Add" isDisabled={false}>
            <svg data-testid="icon" />
          </IconButton>
        </ButtonContext>,
      )
      expect(view.getByRole('button')).toHaveProperty('disabled', false)
    })

    // The same link form Button has, for the same reason — see the "as a
    // link" block in button/index.test.tsx, which pins the rest of it.
    it('renders an anchor when given href', () => {
      const view = render(
        <IconButton aria-label="Add" href="#label">
          <svg />
        </IconButton>,
      )

      expect(view.getByRole('link', { name: 'Add' }).tagName).toBe('A')
    })

    // React Aria keeps the labelling aria-* props and, depending on the form,
    // a few it has a use for — a button keeps aria-expanded, a link does not
    // — and wraps keyboard handlers so they stop propagating. The component
    // puts both back on the element. Each form renders through its own
    // branch, so each is checked, with two attributes every form drops.
    describe.each([
      ['as a button', {}, 'button'],
      ['as a toggle', { defaultSelected: false }, 'button'],
      ['as a link', { href: '#first' }, 'link'],
    ] as const)('%s', (_, props, role) => {
      it('forwards aria attributes React Aria would drop', () => {
        const view = render(
          <IconButton
            aria-keyshortcuts="Alt+A"
            aria-label="Add"
            aria-roledescription="Action"
            {...props}
          >
            <svg />
          </IconButton>,
        )
        const element = view.getByRole(role)

        expect(element.getAttribute('aria-keyshortcuts')).toBe('Alt+A')
        expect(element.getAttribute('aria-roledescription')).toBe('Action')
      })

      // On the element directly, an Escape pressed on the button inside a
      // dialog still reaches the dialog.
      it('keeps its keyboard handlers on the element, where they bubble', () => {
        const inner = { down: vi.fn<() => void>(), up: vi.fn<() => void>() }
        const outer = { down: vi.fn<() => void>(), up: vi.fn<() => void>() }
        const view = render(
          <div onKeyDown={outer.down} onKeyUp={outer.up} role="presentation">
            <IconButton
              aria-label="Add"
              onKeyDown={inner.down}
              onKeyUp={inner.up}
              {...props}
            >
              <svg />
            </IconButton>
          </div>,
        )
        const element = view.getByRole(role)

        fireEvent.keyDown(element, { key: 'Escape' })
        fireEvent.keyUp(element, { key: 'Escape' })

        for (const handler of [inner.down, inner.up, outer.down, outer.up]) {
          expect(handler).toHaveBeenCalledOnce()
        }
      })
    })
  })

  // React Aria's `render` is how a call site swaps in an element of its own,
  // and what the component adds past React Aria has to reach that element
  // too. The button and the toggle each hand it on through a renderer of
  // their own, so each is checked; a link takes no `render`.
  describe.each([
    ['as a button', {}],
    ['as a toggle', { defaultSelected: false }],
  ] as const)('a render function from the call site, %s', (_, props) => {
    it('renders the element it returns, with the classes the button carries', () => {
      const plain = setup(props)
      const classes = plain.button.className
      plain.unmount()
      // Two empty class lists would compare equal however the styles were
      // lost.
      expect(classes).not.toBe('')

      const { button } = setup({ ...props, render: wrapped })

      expect(button).toHaveAttribute('data-wrapped')
      expect(button.className).toBe(classes)
    })

    it('hands it the render state', () => {
      const { button } = setup({
        ...props,
        isDisabled: true,
        render: wrappedWithState,
      })

      expect(button).toHaveAttribute('data-state-disabled', 'true')
    })

    it('hands it the aria attributes React Aria would drop', () => {
      const view = render(
        <IconButton
          aria-keyshortcuts="Alt+A"
          aria-label="Add"
          render={wrapped}
          {...props}
        >
          <svg />
        </IconButton>,
      )

      expect(view.getByRole('button')).toHaveAttribute(
        'aria-keyshortcuts',
        'Alt+A',
      )
    })

    it('hands it keyboard handlers that bubble', () => {
      const inner = vi.fn<() => void>()
      const outer = vi.fn<() => void>()
      const view = render(
        <div onKeyDown={outer} role="presentation">
          <IconButton
            aria-label="Add"
            onKeyDown={inner}
            render={wrapped}
            {...props}
          >
            <svg />
          </IconButton>
        </div>,
      )

      fireEvent.keyDown(view.getByRole('button'), { key: 'Escape' })

      expect(inner).toHaveBeenCalledOnce()
      expect(outer).toHaveBeenCalledOnce()
    })
  })

  describe('appearance', () => {
    // The five sizes are the icon buttons spec page's size token sets: a
    // square container, the icon it holds, and the corner it presses to.
    it('renders each size square, with the icon and pressed corner the spec gives it', () => {
      const sizes = [
        ['xs', '32px', '20px', probeStyles.pressedSmall],
        ['md', '40px', '24px', probeStyles.pressedSmall],
        ['lg', '56px', '24px', probeStyles.pressedMedium],
        // Deprecated, and drawn at `lg`, Kanso's largest.
        ['xl', '56px', '24px', probeStyles.pressedMedium],
        ['xxl', '56px', '24px', probeStyles.pressedMedium],
      ] as const

      for (const [size, edge, icon, pressed] of sizes) {
        const { button, unmount } = setup({ size })
        const computed = getComputedStyle(button)
        expect(computed.width).toBe(edge)
        expect(computed.height).toBe(edge)
        expect(computed.fontSize).toBe(icon)
        // Pressed from the keyboard, which React Aria reports as a press
        // like any other: the corner comes from that render state.
        fireEvent.keyDown(button, { key: ' ' })
        expect(
          classesOf(pressed).every((name) => button.classList.contains(name)),
        ).toBe(true)
        fireEvent.keyUp(button, { key: ' ' })
        unmount()
      }
    })

    it('gives each variant its own container', () => {
      const expected = {
        filled: probe(
          <div data-testid="probe" {...stylex.props(probeStyles.ink)} />,
        ).background,
        tonal: probe(
          <div data-testid="probe" {...stylex.props(probeStyles.container)} />,
        ).background,
      }
      expect(expected.filled).not.toBe(expected.tonal)

      const filled = setup({ variant: 'filled' })
      expect(getComputedStyle(filled.button).backgroundColor).toBe(
        expected.filled,
      )
      filled.unmount()

      const tonal = setup({ variant: 'tonal' })
      expect(getComputedStyle(tonal.button).backgroundColor).toBe(
        expected.tonal,
      )
      tonal.unmount()

      // Standard carries no container at all, which is what lets it tint
      // whatever it is placed on.
      const { button } = setup()
      expect(getComputedStyle(button).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    })

    it('renders the standard variant in the muted role', () => {
      const expected = probe(
        <div data-testid="probe" {...stylex.props(probeStyles.inkText)} />,
      ).color
      const { button } = setup()
      expect(getComputedStyle(button).color).toBe(expected)
    })

    // The page's state layer for each variant is the colour its icon rests
    // in, laid over its own container. Read off the classes StyleX writes for
    // the two branches, as the pressed corners above are.
    it('tints each variant with its own icon colour on hover and press', () => {
      const cases = [
        ['filled', probeStyles.hoverFilled, probeStyles.pressFilled],
        ['outlined', probeStyles.hoverMuted, probeStyles.pressMuted],
        ['standard', probeStyles.hoverStandard, probeStyles.pressStandard],
        ['tonal', probeStyles.hoverTonal, probeStyles.pressTonal],
      ] as const

      // Collected by variant, so a failure names the one that drifted. Hovered
      // with a mouse and pressed from the keyboard, both of which React Aria
      // reports in the render state the layers are drawn from.
      const tinted = Object.fromEntries(
        cases.map(([variant, hover, press]) => {
          const { button, unmount } = setup({ variant })
          const has = (style: StyleXStyles) =>
            classesOf(style).every((name) => button.classList.contains(name))

          fireEvent.pointerOver(button, { pointerType: 'mouse' })
          const hovered = has(hover)
          fireEvent.keyDown(button, { key: ' ' })
          const pressedLayer = has(press)
          fireEvent.keyUp(button, { key: ' ' })
          unmount()
          return [variant, { hovered, pressed: pressedLayer }]
        }),
      )

      const both = { hovered: true, pressed: true }
      expect(tinted).toEqual({
        filled: both,
        outlined: both,
        standard: both,
        tonal: both,
      })
    })

    // A tap on a touch screen leaves the browser's `:hover` on the button,
    // which kept the layer drawn after the tap had ended; React Aria ignores
    // a touch for hover, and the layer is drawn from what it reports.
    it('draws no hover layer for a touch', () => {
      const { button } = setup({ variant: 'filled' })

      fireEvent.pointerOver(button, { pointerType: 'touch' })
      fireEvent.pointerDown(button, { pointerType: 'touch' })
      fireEvent.pointerUp(button, { pointerType: 'touch' })

      // The hover layer's own class, without the forced-colours one every
      // layer shares.
      const pressClasses = new Set(classesOf(probeStyles.pressFilled))
      const hoverOnly = classesOf(probeStyles.hoverFilled).filter(
        (name) => !pressClasses.has(name),
      )
      expect(hoverOnly).toHaveLength(1)
      expect(button.classList.contains(hoverOnly[0])).toBe(false)
    })

    // The page's outlined icon button: transparent with a rule around it and
    // the muted icon, where filled and tonal carry a container. The rule is
    // the spec's outline variant, under 3:1 against the surface on purpose —
    // the header says why.
    it('draws the outlined variant as a rule with no container', () => {
      const reference = render(
        <div data-testid="probe" {...stylex.props(probeStyles.outline)} />,
      )
      const expected = getComputedStyle(
        reference.getByTestId('probe'),
      ).borderTopColor
      reference.unmount()

      const { button } = setup({ variant: 'outlined' })
      const style = getComputedStyle(button)

      expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
      expect(style.borderTopColor).toBe(expected)
      expect(style.borderTopStyle).toBe('solid')
      expect(style.borderTopWidth).toBe('1px')
    })

    // The border thickens with the size the way Button's does, so the two
    // line up beside each other at every height.
    it('thickens the outlined border with the size', () => {
      const widths = [
        ['xs', '1px'],
        ['md', '1px'],
        ['lg', '1px'],
        // Deprecated, and drawn at `lg`.
        ['xl', '1px'],
        ['xxl', '1px'],
      ] as const

      for (const [size, width] of widths) {
        const { button, unmount } = setup({ size, variant: 'outlined' })
        expect(getComputedStyle(button).borderTopWidth).toBe(width)
        unmount()
      }
    })

    // The container, the rule an outlined toggle trades and the icon's
    // colour, the corner for the shape morph and the width a standard
    // ButtonGroup changes, each with a duration and a curve of its own.
    it('eases its states and its corner, and moves them at once for reduced motion', () => {
      const { button } = setup()
      const { durations, easings, properties } = transitionOf(button)

      expect(properties).toEqual([
        'background-color',
        'border-color',
        'border-radius',
        'box-shadow',
        'color',
        'inline-size',
      ])
      expect(durations).toHaveLength(properties.length)
      expect(easings).toHaveLength(properties.length)
      for (const duration of durations) {
        expect(Number.parseFloat(duration)).toBeGreaterThan(0)
      }
      expect(reducedMotionOf(button, 'transition-duration').reduced).toBe('0s')
    })

    it('draws no border on a variant that carries a container', () => {
      const { button } = setup({ size: 'xl', variant: 'filled' })
      expect(getComputedStyle(button).borderTopWidth).toBe('0px')
    })

    // Half its edge as a length, not the pill token's 9999px, which draws the
    // same circle but is what a press eases from — see the header.
    it.each(['xs', 'md', 'lg', 'xl', 'xxl'] as const)(
      'rests a %s button as a circle of half its edge',
      (size) => {
        const { button } = setup({ size })
        const { borderTopLeftRadius, height } = getComputedStyle(button)
        expect(borderTopLeftRadius).toBe(`${px(height) / 2}px`)
        expect(borderTopLeftRadius).not.toBe('0px')
      },
    )

    // Paused halfway, the press's corner is one the button can draw, between
    // the circle and the corner it presses to. Eased from 9999px, the same
    // moment read over a thousand pixels, which draws as the full circle: the
    // corner held and then jumped in the last frames.
    it('eases a press through corners the eye can see', () => {
      const pressedCorner = px(
        probe(
          <div
            data-testid="probe"
            {...stylex.props(probeStyles.radiusSmall)}
          />,
        ).radius,
      )
      const { button } = setup({ variant: 'filled' })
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

    // A scheme that draws its pill small draws the button at that corner, as
    // it did while the button rested at the pill itself.
    it('takes a pill token set below half its edge', () => {
      const root = document.documentElement.style
      root.setProperty('--kui-radius-kanso-pill', '2px')
      try {
        const { button } = setup()
        expect(getComputedStyle(button).borderTopLeftRadius).toBe('2px')
      } finally {
        root.removeProperty('--kui-radius-kanso-pill')
      }
    })
  })

  // Given any of `isSelected`, `defaultSelected` or `onChange` the button is
  // React Aria's ToggleButton instead of its Button, which reports the state
  // through `aria-pressed` rather than a role of its own.
  describe('toggle', () => {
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

    it('becomes a toggle from onChange alone', () => {
      const { button } = setup({ onChange: () => {} })
      expect(button.getAttribute('aria-pressed')).toBe('false')
    })

    it('keeps its own state from defaultSelected', () => {
      const onChange = vi.fn<(isSelected: boolean) => void>()
      const { button } = setup({ defaultSelected: false, onChange })

      fireEvent.click(button)

      expect(button.getAttribute('aria-pressed')).toBe('true')
      expect(onChange).toHaveBeenCalledWith(true)
    })

    it('does not change on its own when controlled', () => {
      const onChange = vi.fn<(isSelected: boolean) => void>()
      const { button } = setup({ isSelected: false, onChange })

      fireEvent.click(button)

      expect(onChange).toHaveBeenCalledWith(true)
      expect(button.getAttribute('aria-pressed')).toBe('false')
    })

    it('toggles from the keyboard', () => {
      const { button } = setup({ defaultSelected: false })

      fireEvent.keyDown(button, { key: ' ' })
      fireEvent.keyUp(button, { key: ' ' })

      expect(button.getAttribute('aria-pressed')).toBe('true')
    })

    it('stays a toggle while disabled, and stops responding', () => {
      const onChange = vi.fn<(isSelected: boolean) => void>()
      const { button } = setup({ isDisabled: true, isSelected: true, onChange })

      fireEvent.click(button)

      expect(button.getAttribute('aria-pressed')).toBe('true')
      expect(onChange).not.toHaveBeenCalled()
    })

    // A state still loading arrives as `undefined` first. The plain button
    // and the toggle are one component underneath, so it stays one element
    // and keeps the focus a keyboard put on it.
    it('stays the same element, focused, when it becomes a toggle', () => {
      const view = render(<IconButton aria-label="Add">{ICON}</IconButton>)
      const button = view.getByRole('button')
      act(() => {
        button.focus()
      })

      view.rerender(
        <IconButton aria-label="Add" isSelected>
          {ICON}
        </IconButton>,
      )

      expect(view.getByRole('button')).toBe(button)
      expect(document.activeElement).toBe(button)
      expect(button.getAttribute('aria-pressed')).toBe('true')
    })

    // A toggle saved somewhere slow — a favourite, a mute — is pending while
    // the change is in flight, and a second press must not send another.
    it('shows the ring and ignores a press while pending', () => {
      const onChange = vi.fn<(isSelected: boolean) => void>()
      const view = setup({ isPending: true, isSelected: false, onChange })

      fireEvent.click(view.button)

      expect(view.getByRole('progressbar', { name: 'Loading' })).not.toBeNull()
      expect(view.button.getAttribute('aria-disabled')).toBe('true')
      expect(view.button.getAttribute('aria-pressed')).toBe('false')
      expect(onChange).not.toHaveBeenCalled()
    })

    // Kanso's 24px spinner, in the 32px button as in the others, inside it.
    it.each(['xs', 'md', 'lg'] as const)(
      'draws the pending ring at 24px at size %s',
      (size) => {
        const view = render(
          <IconButton aria-label="Add" isPending size={size}>
            {ICON}
          </IconButton>,
        )
        const ring = view.getByRole('progressbar').getBoundingClientRect()
        const box = view.getByRole('button').getBoundingClientRect()

        expect(ring.width).toBe(24)
        expect(ring.height).toBe(24)
        expect(ring.left).toBeGreaterThanOrEqual(box.left)
        expect(ring.right).toBeLessThanOrEqual(box.right)
        expect(ring.top).toBeGreaterThanOrEqual(box.top)
        expect(ring.bottom).toBeLessThanOrEqual(box.bottom)
      },
    )

    // Each form ignores the others' props, so writing them together is a
    // compile error rather than a prop that silently does nothing.
    it('rejects the props of another form', () => {
      // @ts-expect-error -- a toggle is never a link
      const toggleLink = <IconButton aria-label="A" defaultSelected href="#a" />
      // @ts-expect-error -- a link is never pending
      const pendingLink = <IconButton aria-label="A" href="#a" isPending />
      // @ts-expect-error -- nor a toggle's change handler
      const changing = <IconButton aria-label="A" href="#a" onChange={NOOP} />

      expect([toggleLink, pendingLink, changing]).toHaveLength(3)
    })

    it('still renders a ripple surface', () => {
      const view = setup({ defaultSelected: true })
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).not.toBeNull()
    })

    // The page gives each style a second pair of colour roles for its toggle,
    // and they are not the plain button's: an unchosen filled toggle rests on
    // surface container rather than primary, and a chosen tonal one takes
    // secondary rather than the secondary container pair.
    describe('colour', () => {
      it('rests an unchosen filled toggle on surface container', () => {
        const expected = probe(
          <div data-testid="probe" {...stylex.props(probeStyles.container)} />,
        ).background
        const plain = probe(
          <div data-testid="probe" {...stylex.props(probeStyles.ink)} />,
        ).background
        expect(expected).not.toBe(plain)

        const { button } = setup({ isSelected: false, variant: 'filled' })
        expect(getComputedStyle(button).backgroundColor).toBe(expected)
      })

      it('gives a chosen filled toggle the plain filled container', () => {
        const expected = probe(
          <div data-testid="probe" {...stylex.props(probeStyles.ink)} />,
        ).background
        const { button } = setup({ isSelected: true, variant: 'filled' })
        expect(getComputedStyle(button).backgroundColor).toBe(expected)
      })

      it('moves a chosen tonal toggle from the container to secondary', () => {
        const expected = probe(
          <div
            data-testid="probe"
            {...stylex.props(probeStyles.kansoSurface)}
          />,
        ).background
        const unchosen = probe(
          <div data-testid="probe" {...stylex.props(probeStyles.container)} />,
        ).background
        expect(expected).not.toBe(unchosen)

        const selected = setup({ isSelected: true, variant: 'tonal' })
        expect(getComputedStyle(selected.button).backgroundColor).toBe(expected)
        selected.unmount()

        const { button } = setup({ isSelected: false, variant: 'tonal' })
        expect(getComputedStyle(button).backgroundColor).toBe(unchosen)
      })

      // An outlined toggle stays the edged button once chosen: its ring turns
      // ink around a container fill, so a chosen filled and a chosen
      // outlined toggle side by side still read as the two variants.
      it('turns a chosen outlined toggle’s ring ink around a container, at the same width', () => {
        const container = probe(
          <div data-testid="probe" {...stylex.props(probeStyles.container)} />,
        )
        const ink = probe(
          <div
            data-testid="probe"
            {...stylex.props(probeStyles.inversePair)}
          />,
        )

        const selected = setup({ isSelected: true, variant: 'outlined' })
        const style = getComputedStyle(selected.button)
        expect(style.backgroundColor).toBe(container.background)
        expect(style.color).toBe(ink.background)
        // The ring stays 1px, so choosing the toggle moves nothing beside it.
        expect(style.borderTopWidth).toBe('1px')
        expect(style.borderTopColor).toBe(ink.background)
        selected.unmount()

        const filled = setup({ isSelected: true, variant: 'filled' })
        expect(getComputedStyle(filled.button).backgroundColor).not.toBe(
          container.background,
        )
        filled.unmount()

        const { button } = setup({ isSelected: false, variant: 'outlined' })
        const unchosen = getComputedStyle(button)
        expect(unchosen.backgroundColor).toBe('rgba(0, 0, 0, 0)')
        expect(unchosen.borderTopWidth).toBe('1px')
      })

      // A chosen standard toggle is Material Design's standard toggle: an ink
      // icon over no container, at the tighter corner, so it no longer reads
      // as a chosen filled toggle, which fills ink.
      it('draws a chosen standard toggle as an ink icon over no container, at the tighter corner', () => {
        const ink = probe(
          <div data-testid="probe" {...stylex.props(probeStyles.inkText)} />,
        ).color
        const inkFill = probe(
          <div data-testid="probe" {...stylex.props(probeStyles.ink)} />,
        ).background

        const selected = setup({ isSelected: true })
        const chosen = getComputedStyle(selected.button)
        expect(chosen.color).toBe(ink)
        expect(chosen.backgroundColor).toBe('rgba(0, 0, 0, 0)')
        expect(chosen.fontVariationSettings).toBe('"FILL" 1')
        const chosenCorner = chosen.borderTopLeftRadius
        selected.unmount()

        const filled = setup({ isSelected: true, variant: 'filled' })
        expect(getComputedStyle(filled.button).backgroundColor).toBe(inkFill)
        filled.unmount()

        const { button } = setup({ isSelected: false })
        const unchosen = getComputedStyle(button)
        expect(unchosen.fontVariationSettings).toBe('normal')
        expect(unchosen.borderTopLeftRadius).not.toBe(chosenCorner)
      })

      // A selection shows at rest, without a hover or a press and with an
      // SVG icon, which ignores `FILL`: the icon is `ink-muted` while off
      // and `ink` once on. A standard button that is not a toggle stays ink.
      it('draws an unchosen standard toggle in ink-muted, and a chosen one in ink', () => {
        const ink = probe(
          <div data-testid="probe" {...stylex.props(probeStyles.inkText)} />,
        ).color
        const muted = probe(
          <div
            data-testid="probe"
            {...stylex.props(probeStyles.inkMutedText)}
          />,
        ).color
        expect(muted).not.toBe(ink)

        const unchosen = setup({ isSelected: false })
        expect(getComputedStyle(unchosen.button).color).toBe(muted)
        unchosen.unmount()

        const chosen = setup({ isSelected: true })
        expect(getComputedStyle(chosen.button).color).toBe(ink)
        chosen.unmount()

        const { button } = setup()
        expect(getComputedStyle(button).color).toBe(ink)
      })
    })

    // Disabled, every variant takes one grey, so the corner is what tells a
    // chosen toggle from an unchosen one, and it needs something drawn round
    // it to show on.
    describe('disabled', () => {
      it('gives a chosen outlined toggle the disabled container, where an unchosen one keeps its rule', () => {
        const expected = probe(
          <div
            data-testid="probe"
            {...stylex.props(probeStyles.disabledContainer)}
          />,
        ).background
        expect(expected).not.toBe('rgba(0, 0, 0, 0)')

        const selected = setup({
          isDisabled: true,
          isSelected: true,
          variant: 'outlined',
        })
        const chosen = getComputedStyle(selected.button)
        expect(chosen.backgroundColor).toBe(expected)
        // The edge keeps its width, drawn clear, so the corner and the
        // container are what tell the two apart.
        expect(chosen.borderTopWidth).toBe('1px')
        expect(chosen.borderTopColor).toBe('rgba(0, 0, 0, 0)')
        selected.unmount()

        const { button } = setup({
          isDisabled: true,
          isSelected: false,
          variant: 'outlined',
        })
        const unchosen = getComputedStyle(button)
        expect(unchosen.backgroundColor).toBe('rgba(0, 0, 0, 0)')
        expect(unchosen.borderTopWidth).toBe('1px')
      })

      it('gives a chosen standard toggle a faint container over nothing, where an unchosen one has none', () => {
        const expected = probe(
          <div
            data-testid="probe"
            {...stylex.props(probeStyles.disabledTint)}
          />,
        ).background
        expect(expected).not.toBe('rgba(0, 0, 0, 0)')

        const selected = setup({ isDisabled: true, isSelected: true })
        const chosen = getComputedStyle(selected.button)
        const read = {
          background: chosen.backgroundColor,
          color: chosen.color,
        }
        expect(read.background).toBe(expected)
        selected.unmount()

        const { button } = setup({ isDisabled: true, isSelected: false })
        const unchosen = getComputedStyle(button)
        expect(unchosen.backgroundColor).toBe('rgba(0, 0, 0, 0)')
        // The icon is the same grey either way, so the container is the
        // difference the eye has.
        expect(unchosen.color).toBe(read.color)
      })
    })

    // The page's shape morph: a toggle rests round while unchosen and square
    // once chosen, at the corner its size otherwise presses to.
    describe('shape', () => {
      it('rests round while unchosen and square once chosen', () => {
        const plain = setup()
        const round = getComputedStyle(plain.button).borderTopLeftRadius
        plain.unmount()
        const square = probe(
          <div
            data-testid="probe"
            {...stylex.props(probeStyles.radiusSmall)}
          />,
        ).radius
        expect(round).not.toBe(square)

        const unchosen = setup({ isSelected: false })
        expect(getComputedStyle(unchosen.button).borderTopLeftRadius).toBe(
          round,
        )
        unchosen.unmount()

        const { button } = setup({ isSelected: true })
        expect(getComputedStyle(button).borderTopLeftRadius).toBe(square)
      })

      it('keeps the chosen shape while disabled', () => {
        const square = probe(
          <div
            data-testid="probe"
            {...stylex.props(probeStyles.radiusSmall)}
          />,
        ).radius
        const { button } = setup({ isDisabled: true, isSelected: true })
        expect(getComputedStyle(button).borderTopLeftRadius).toBe(square)
      })
    })
  })

  describe('press behaviour', () => {
    it('calls onClick when pressed', () => {
      const onClick = vi.fn<() => void>()
      const { button } = setup({ onClick })
      button.click()
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('renders a ripple surface by default', () => {
      const view = render(
        <IconButton aria-label="Add">
          <svg />
        </IconButton>,
      )
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).not.toBeNull()
    })

    it('renders no ripple surface when the ripple is disabled', () => {
      const view = render(
        <IconButton aria-label="Add" disableRipple>
          <svg />
        </IconButton>,
      )
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).toBeNull()
    })

    // Pending gates the ripple the way disabled does. React Aria nulls out
    // the click it derived itself while pending but not the pointer events
    // carrying ours, so a press begun here could never be ended and the
    // ripple was left at its pressed opacity — see button/index.test.tsx,
    // whose stubbed clock lets it press through the whole cycle.
    it('renders no ripple surface while pending', () => {
      const view = render(
        <IconButton aria-label="Add" isPending>
          <svg />
        </IconButton>,
      )
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).toBeNull()
    })
  })

  // React Aria's pending state keeps the button focusable while it stops
  // responding to a press, and wants the progress bar in the accessibility
  // tree the moment it goes pending.
  describe('pending', () => {
    it('draws a progress bar in place of the label', () => {
      const view = render(
        <IconButton aria-label="Add" isPending>
          <svg />
        </IconButton>,
      )
      const bar = view.getByRole('progressbar', { name: 'Loading' })

      expect(bar).not.toBeNull()
      expect(bar.getAttribute('aria-valuenow')).toBeNull()
    })

    it('takes another name for it', () => {
      const view = render(
        <IconButton aria-label="Add" isPending pendingLabel="Saving">
          <svg />
        </IconButton>,
      )
      expect(view.getByRole('progressbar', { name: 'Saving' })).not.toBeNull()
    })

    it('draws none until it is pending', () => {
      const view = render(
        <IconButton aria-label="Add">
          <svg />
        </IconButton>,
      )
      expect(view.queryByRole('progressbar')).toBeNull()
    })

    // The label stays in the flow, so the button keeps the width it had —
    // a form that resized as it was submitted would move everything under
    // the pointer.
    it('keeps the width the label gave it', () => {
      const idle = render(
        <IconButton aria-label="Add">
          <svg />
        </IconButton>,
      )
      const before = idle.getByRole('button').getBoundingClientRect().width
      idle.unmount()

      const pending = render(
        <IconButton aria-label="Add" isPending>
          <svg />
        </IconButton>,
      )
      expect(pending.getByRole('button').getBoundingClientRect().width).toBe(
        before,
      )
    })

    it('stops responding to a press while staying focusable', () => {
      const onPress = vi.fn<() => void>()
      const view = render(
        <IconButton aria-label="Add" isPending onPress={onPress}>
          <svg />
        </IconButton>,
      )
      const button = view.getByRole('button')

      fireEvent.click(button)
      expect(onPress).not.toHaveBeenCalled()
      expect(button.hasAttribute('disabled')).toBe(false)
      expect(button.getAttribute('aria-disabled')).toBe('true')
    })

    // As Button's: the progress cursor rather than a pointer promising a
    // press, on a toggle on its own as on a plain button.
    it.each([
      ['a button', {}],
      ['a toggle', { isSelected: false, onChange: () => {} }],
    ])('shows %s pending with the progress cursor', (_, props) => {
      const pending = render(
        <IconButton aria-label="Add" isPending {...props}>
          <svg />
        </IconButton>,
      )
      expect(getComputedStyle(pending.getByRole('button')).cursor).toBe(
        'progress',
      )
      pending.unmount()

      const idle = render(
        <IconButton aria-label="Add" {...props}>
          <svg />
        </IconButton>,
      )
      expect(getComputedStyle(idle.getByRole('button')).cursor).toBe('pointer')
    })

    it('keeps the disabled cursor on a button both disabled and pending', () => {
      const view = render(
        <IconButton aria-label="Add" isDisabled isPending>
          <svg />
        </IconButton>,
      )
      expect(getComputedStyle(view.getByRole('button')).cursor).toBe(
        'not-allowed',
      )
    })

    it('marks the button itself busy while pending, and only then', () => {
      const pending = render(
        <IconButton aria-label="Add" isPending>
          <svg />
        </IconButton>,
      )
      expect(pending.getByRole('button').getAttribute('aria-busy')).toBe('true')
      pending.unmount()

      const idle = render(
        <IconButton aria-label="Add">
          <svg />
        </IconButton>,
      )
      expect(idle.getByRole('button').hasAttribute('aria-busy')).toBe(false)
    })
  })
})

// A keyboard's focus draws the variant's layer at the focus opacity, as
// Button's does, where it once drew the ring alone.
const focusProbeStyles = stylex.create({
  filled: {
    backgroundImage: {
      '@media (forced-colors: active)': 'none',
      default: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoFocus} * ${layerVars.returning} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoFocus} * ${layerVars.returning} * 100%), transparent))`,
    },
  },
  filledToggle: {
    backgroundImage: {
      '@media (forced-colors: active)': 'none',
      default: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoFocus} * ${layerVars.returning} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.kansoFocus} * ${layerVars.returning} * 100%), transparent))`,
    },
  },
})

// Focus as a keyboard brings it, which is what React Aria reports as
// focus-visible and what the layer is drawn from.
function focusByKeyboard(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  act(() => {
    element.focus()
  })
}

describe('focus layer', () => {
  it('lays it over the container for a keyboard', () => {
    const { button } = setup({ variant: 'filled' })
    const classes = classesOf(focusProbeStyles.filled)
    expect(classes.every((name) => button.classList.contains(name))).toBe(false)

    focusByKeyboard(button)

    expect(classes.every((name) => button.classList.contains(name))).toBe(true)
  })

  it("lays it over a toggle's own container", () => {
    const { button } = setup({ isSelected: false, variant: 'filled' })
    const classes = classesOf(focusProbeStyles.filledToggle)

    focusByKeyboard(button)

    expect(classes.every((name) => button.classList.contains(name))).toBe(true)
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
// is open. The pressed corner and the pressed layer are a press's alone, so
// an open trigger rests round, with its hover layer, as it did closed.
describe('as an overlay trigger', () => {
  it.each(['dialog', 'menu', 'popover'] as const)(
    'keeps its resting corner and layers while its %s is open',
    (overlay) => {
      const view = render(
        OVERLAYS[overlay](
          <IconButton aria-label="Open" variant="filled">
            {ICON}
          </IconButton>,
        ),
      )
      // A modal overlay hides what is outside it from the accessibility tree.
      const trigger = view.getByRole('button', { hidden: true, name: 'Open' })
      const has = (style: StyleXStyles) =>
        classesOf(style).every((name) => trigger.classList.contains(name))

      fireEvent.keyDown(trigger, { key: 'Enter' })
      fireEvent.keyUp(trigger, { key: 'Enter' })
      expect(trigger.getAttribute('aria-expanded')).toBe('true')

      for (const animation of trigger.getAnimations()) {
        animation.finish()
      }
      const { borderTopLeftRadius, height } = getComputedStyle(trigger)
      expect(has(probeStyles.pressedSmall)).toBe(false)
      expect(has(probeStyles.pressFilled)).toBe(false)
      expect(borderTopLeftRadius).toBe(`${px(height) / 2}px`)

      // Hovered with a pen rather than a mouse: React Aria ignores a mouse's
      // hover for 500ms after any touch ends, document-wide, and the touch
      // tests earlier in the file leave that window open.
      fireEvent.pointerOver(trigger, { pointerType: 'pen' })
      expect(has(probeStyles.hoverFilled)).toBe(true)

      // A press of the open trigger is still a press.
      fireEvent.keyDown(trigger, { key: ' ' })
      expect(has(probeStyles.pressedSmall)).toBe(true)
      expect(has(probeStyles.pressFilled)).toBe(true)
      fireEvent.keyUp(trigger, { key: ' ' })
    },
  )
})

// An icon button an action cannot be taken with for now: reached and read,
// with the reason as its description, taking no press, and showing its name
// and the reason in a tooltip of its own.
describe('unavailable', () => {
  const REASON = 'Needs a connection'

  function renderUnavailable(props: { variant?: IconButtonVariant } = {}) {
    const onPress = vi.fn<() => void>()
    const view = render(
      <>
        <button type="button">Before</button>
        <IconButton
          aria-label="Search"
          onPress={onPress}
          unavailableReason={REASON}
          {...props}
        >
          {ICON}
        </IconButton>
      </>,
    )
    return {
      button: view.getByRole('button', { name: 'Search' }),
      onPress,
      view,
    }
  }

  it('is reached by Tab, and says it is unavailable without being disabled', async () => {
    const { button, view } = renderUnavailable()
    view.getByRole('button', { name: 'Before' }).focus()

    await userEvent.tab()

    expect(document.activeElement).toBe(button)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.hasAttribute('disabled')).toBe(false)
  })

  it('takes no press from Enter, Space or a click', async () => {
    const { button, onPress } = renderUnavailable()
    act(() => {
      button.focus()
    })

    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard(' ')
    await userEvent.click(button, { force: true })

    expect(onPress).not.toHaveBeenCalled()
  })

  it('follows no link', async () => {
    const before = window.location.href
    const view = render(
      <IconButton
        aria-label="Search"
        href="#unavailable"
        unavailableReason={REASON}
      >
        {ICON}
      </IconButton>,
    )
    const link = view.getByRole('link', { name: 'Search' })

    await userEvent.click(link, { force: true })

    expect(window.location.href).toBe(before)
    expect(link.hasAttribute('href')).toBe(false)
    expect(link.getAttribute('tabindex')).toBe('0')
  })

  // React Aria renders a tooltip only while it is open, so the description
  // cannot rest on it.
  it('is described by the reason while its tooltip is closed', () => {
    const { button, view } = renderUnavailable()

    expect(view.queryByRole('tooltip')).toBeNull()
    expect(button).toHaveAccessibleName('Search')
    expect(button).toHaveAccessibleDescription(REASON)
  })

  // A tooltip opens on focus from a keyboard, so the button is reached by
  // Tab.
  it('shows its name and the reason in its tooltip, read once', async () => {
    const { button, view } = renderUnavailable()
    view.getByRole('button', { name: 'Before' }).focus()
    await userEvent.tab()

    const tooltip = await view.findByRole('tooltip')

    expect(tooltip.textContent).toBe(`Search · ${REASON}`)
    expect(button).toHaveAccessibleDescription(REASON)
  })

  it('keeps a description the call site gives, before the reason', () => {
    const view = render(
      <>
        <span id="hint">Supporting line</span>
        <IconButton
          aria-describedby="hint"
          aria-label="Search"
          unavailableReason={REASON}
        >
          {ICON}
        </IconButton>
      </>,
    )

    expect(
      view.getByRole('button', { name: 'Search' }),
    ).toHaveAccessibleDescription(`Supporting line ${REASON}`)
  })

  it('opens nothing it triggers, inside a Tooltip of the call site’s', async () => {
    const view = render(
      <Tooltip label="Search">
        <Popover>
          <IconButton aria-label="Search" unavailableReason={REASON}>
            {ICON}
          </IconButton>
          <Popover.Content>
            <Popover.Title>Headline</Popover.Title>
          </Popover.Content>
        </Popover>
      </Tooltip>,
    )

    await userEvent.click(view.getByRole('button', { name: 'Search' }), {
      force: true,
    })

    expect(view.queryByRole('dialog')).toBeNull()
  })

  it.each(['standard', 'filled', 'tonal', 'outlined'] as const)(
    'draws %s over no fill, inside a dashed outline ring, in ink-muted',
    (variant) => {
      const { button, view } = renderUnavailable({ variant })
      const probeView = render(
        <>
          <span {...stylex.props(unavailableProbe.inkMuted)}>Probe</span>
          <span {...stylex.props(unavailableProbe.outline)}>Edge</span>
        </>,
      )
      const style = getComputedStyle(button)

      expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
      expect(style.borderTopStyle).toBe('dashed')
      expect(style.borderTopWidth).toBe('1px')
      expect(style.borderTopColor).toBe(
        getComputedStyle(probeView.getByText('Edge')).borderTopColor,
      )
      expect(style.color).toBe(
        getComputedStyle(probeView.getByText('Probe')).color,
      )
      expect(style.cursor).toBe('not-allowed')
      view.unmount()
    },
  )

  it('keeps the dashes under forced colours, in GrayText', () => {
    const { button } = renderUnavailable()
    const rules = rulesReaching(button, { holding: 'forced-colors: active' })

    expect(valueIn(rules, 'border-top-style')).toBe('dashed')
    expect(valueIn(rules, 'border-top-color')?.toLowerCase()).toBe('graytext')
    expect(valueIn(rules, 'color')?.toLowerCase()).toBe('graytext')
  })

  it('is refused beside isDisabled, isPending and a toggle', () => {
    const disabled = (
      // @ts-expect-error -- unavailable or disabled, never both
      <IconButton aria-label="Search" isDisabled unavailableReason={REASON} />
    )
    const pending = (
      // @ts-expect-error -- unavailable or pending, never both
      <IconButton aria-label="Search" isPending unavailableReason={REASON} />
    )
    const toggle = (
      // @ts-expect-error -- a toggle is never unavailable
      <IconButton aria-label="Search" isSelected unavailableReason={REASON} />
    )

    expect([disabled, pending, toggle]).toHaveLength(3)
  })
})
