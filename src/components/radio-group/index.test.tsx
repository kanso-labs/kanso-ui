import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import RadioGroup, { Radio } from '.'
import { layerVars } from '../../styles/state-layer.stylex'
import { reducedMotionOf, transitionOf } from '../../styles/stylesheet.testing'
import { colors, stateLayerOpacity } from '../../tokens/design.tokens.stylex'
import Form from '../form'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each state reaches for
// without depending on the browser having applied a rule these tests are the
// first thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  disabledLabel: {
    color: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`,
  },
  disabledTone: {
    color: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`,
  },
  errorText: { color: colors.critical },
  hoverInk: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning} * 100%), transparent)`,
  },
  pressedInk: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`,
  },
  restingText: { color: colors.onSurfaceVariant },
  restingTone: { color: colors.outline },
  selectedTone: { color: colors.ink },
  shownDot: { transform: 'scale(1)' },
})

// Hoisted so each is one stable value rather than a fresh one per render,
// which is what react-perf's no-new-object-as-prop and
// no-new-function-as-prop are after.
const SERVER_ERRORS = { choice: 'Choose again.' }

function classesOf(props: { className?: string | undefined }) {
  const classes = (props.className ?? '').split(' ').filter(Boolean)
  // An empty list would make every `every` below vacuously true, so it is a
  // broken assertion rather than a passing one.
  if (classes.length === 0) {
    throw new Error('expected the probe style to generate at least one class')
  }
  return classes
}

function refuseFirst(value: null | string) {
  return value === 'first' ? 'Choose another item.' : null
}

const CLASSES = {
  disabledLabel: classesOf(stylex.props(probeStyles.disabledLabel)),
  disabledTone: classesOf(stylex.props(probeStyles.disabledTone)),
  errorText: classesOf(stylex.props(probeStyles.errorText)),
  hoverInk: classesOf(stylex.props(probeStyles.hoverInk)),
  pressedInk: classesOf(stylex.props(probeStyles.pressedInk)),
  restingTone: classesOf(stylex.props(probeStyles.restingTone)),
  selectedTone: classesOf(stylex.props(probeStyles.selectedTone)),
  shownDot: classesOf(stylex.props(probeStyles.shownDot)),
}

// The dot's size as the page draws it once nothing is moving.
const FULL_SIZE = 'matrix(1, 0, 0, 1, 0, 0)'
const NO_SIZE = 'matrix(0, 0, 0, 0, 0, 0)'

/**
 * The 40dp control around the ring. React Aria wraps the input in a visually
 * hidden element, and the control is what follows it in the label.
 */
function controlOf(input: HTMLElement) {
  const control = input.parentElement?.nextElementSibling
  if (!(control instanceof HTMLElement)) {
    throw new Error('expected the control to follow the input')
  }
  return control
}

/** The dot, which the ring always holds. */
function dotOf(input: HTMLElement) {
  const dot = ringOf(input).firstElementChild
  if (!(dot instanceof HTMLElement)) {
    throw new Error('expected the ring to hold the dot')
  }
  return dot
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

/** The 20dp ring inside the control. */
function ringOf(input: HTMLElement) {
  const ring = controlOf(input).firstElementChild
  if (!(ring instanceof HTMLElement)) {
    throw new Error('expected the control to hold the ring')
  }
  return ring
}

function setup(props: Partial<Parameters<typeof RadioGroup>[0]> = {}) {
  const view = render(
    <RadioGroup label="Label" {...props}>
      <Radio value="first">First item</Radio>
      <Radio description="Supporting line" value="second">
        Second item
      </Radio>
      <Radio value="third">Third item</Radio>
    </RadioGroup>,
  )
  return {
    ...view,
    first: view.getByRole('radio', { name: 'First item' }),
    group: view.getByRole('radiogroup', { name: 'Label' }),
    second: view.getByRole('radio', { name: 'Second item' }),
    third: view.getByRole('radio', { name: 'Third item' }),
  }
}

describe('radio group', () => {
  describe('semantics', () => {
    // The roles are the reason this wraps React Aria rather than stacking
    // inputs in a div: a radio group is introduced by its name before its
    // options are read, and each option is a radio of that group.
    it('renders a radio group of radios, named by their labels', () => {
      const { first, group } = setup()
      expect(group.getAttribute('role')).toBe('radiogroup')
      expect(first.getAttribute('type')).toBe('radio')
    })

    it('describes the group with its description', () => {
      const view = setup({ description: 'Group line' })
      expect(view.group.getAttribute('aria-describedby')?.split(' ')).toContain(
        view.getByText('Group line').id,
      )
    })

    it('describes an option with its own description', () => {
      const view = setup()
      expect(
        view.second.getAttribute('aria-describedby')?.split(' '),
      ).toContain(view.getByText('Supporting line').id)
    })

    // Unlike a checkbox group, a radio group is one control with one value,
    // so the invalid mark and the message both land on the group.
    it('marks the group invalid and describes it with the error', () => {
      const view = setup({ error: 'Choose one.' })
      expect(view.group.getAttribute('aria-invalid')).toBe('true')
      expect(view.group.getAttribute('aria-describedby')?.split(' ')).toContain(
        view.getByText('Choose one.').closest('[id]')?.id,
      )
      expect(
        hasClasses(
          view.getByText('Choose one.').closest('[id]') ?? view.container,
          CLASSES.errorText,
        ),
      ).toBe(true)
    })

    // Deprecated, and still drawn: Kanso stacks a group's radios.
    it('lays the options along a line when horizontal', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { first, group, second } = setup({ orientation: 'horizontal' })
      expect(group.getAttribute('aria-orientation')).toBe('horizontal')
      expect(first.getBoundingClientRect().top).toBeCloseTo(
        second.getBoundingClientRect().top,
        0,
      )
    })
  })

  describe('selection', () => {
    it('keeps its own value when uncontrolled, one option at a time', () => {
      const { first, second } = setup({ defaultValue: 'first' })
      expect(first).toHaveProperty('checked', true)

      fireEvent.click(second)
      expect(second).toHaveProperty('checked', true)
      expect(first).toHaveProperty('checked', false)
    })

    // Controlled means the call site owns the value: a click reports it and
    // nothing moves until the prop comes back different.
    it('reports without moving when controlled', () => {
      const onChange = vi.fn<(value: string) => void>()
      const { first, second } = setup({ onChange, value: 'first' })
      fireEvent.click(second)
      expect(onChange).toHaveBeenCalledWith('second')
      expect(first).toHaveProperty('checked', true)
      expect(second).toHaveProperty('checked', false)
    })

    // Arrow keys are React Aria's rather than the browser's, so a key event
    // reaches them: the selection follows focus to the next option.
    it('moves the selection with the arrow keys', () => {
      const { first, second } = setup({ defaultValue: 'first' })
      act(() => {
        first.focus()
      })
      fireEvent.keyDown(first, { key: 'ArrowDown' })
      expect(second).toHaveProperty('checked', true)
      expect(document.activeElement).toBe(second)
    })

    it('disables every option from the group', () => {
      const { first, second } = setup({ isDisabled: true })
      expect(first).toHaveProperty('disabled', true)
      expect(second).toHaveProperty('disabled', true)
    })

    it('holds the selection still while read-only', () => {
      const { first, second } = setup({
        defaultValue: 'first',
        isReadOnly: true,
      })
      fireEvent.click(second)
      expect(first).toHaveProperty('checked', true)
    })
  })

  // Every state is a class chosen from React Aria's render state rather than
  // a selector, so each is pinned to the role it reaches for.
  describe('appearance', () => {
    // The dot is drawn whatever the selection, so it has a size to grow
    // from and to.
    it('draws an unselected ring in outline, its dot at no size', () => {
      const { first } = setup()
      expect(hasClasses(ringOf(first), CLASSES.restingTone)).toBe(true)
      expect(getComputedStyle(dotOf(first)).transform).toBe(NO_SIZE)
    })

    it('draws a selected ring and its dot in ink', () => {
      const { first } = setup({ defaultValue: 'first' })
      expect(hasClasses(ringOf(first), CLASSES.selectedTone)).toBe(true)
      expect(getComputedStyle(dotOf(first)).transform).toBe(FULL_SIZE)
    })

    // Read off the classes rather than the page, which is still part way
    // through the change straight after the click.
    it('moves the dot when the selection changes', () => {
      const { first, second } = setup({ defaultValue: 'first' })
      fireEvent.click(second)
      expect(hasClasses(dotOf(second), CLASSES.shownDot)).toBe(true)
      expect(hasClasses(dotOf(first), CLASSES.shownDot)).toBe(false)
    })

    // The dot's colour fades with the ring's as it grows or shrinks, over the
    // ring's own duration and curve, so the two stay one colour throughout.
    it("grows the dot in and out with the ring's colour", () => {
      const { first } = setup()
      const ring = transitionOf(ringOf(first))
      const dot = transitionOf(dotOf(first))

      expect(dot.properties).toEqual(['background-color', 'transform'])
      expect(dot.durations).toEqual([ring.durations[0]])
      expect(dot.easings).toEqual([ring.easings[0]])
      expect(ring.durations[0]).not.toBe('0s')
    })

    it('changes the dot at once for a reader who asked for less motion', () => {
      const { first } = setup()
      const ring = reducedMotionOf(ringOf(first), 'transition-duration')

      expect(reducedMotionOf(dotOf(first), 'transition-duration')).toEqual({
        reduced: '0s',
        resting: ring.resting,
      })
      expect(ring.resting).toBeDefined()
      expect(ring.resting).not.toBe('0s')
    })

    it('dims the ring and the label while disabled', () => {
      const view = setup({ isDisabled: true })
      expect(hasClasses(ringOf(view.first), CLASSES.disabledTone)).toBe(true)
      expect(
        hasClasses(view.getByText('First item'), CLASSES.disabledLabel),
      ).toBe(true)
    })

    // A disabled control's content all fades, so the
    // line under the group and the one under each option fade with the
    // label they explain rather than reading darker than it.
    it('fades every description with its label while the group is disabled', () => {
      const view = render(
        <>
          <span {...stylex.props(probeStyles.restingText)}>Resting</span>
          <RadioGroup description="Group hint" isDisabled label="Label">
            <Radio description="Option hint" value="first">
              First item
            </Radio>
          </RadioGroup>
        </>,
      )
      const colourOf = (text: string) =>
        getComputedStyle(view.getByText(text)).color
      expect(colourOf('Label')).not.toBe(colourOf('Resting'))
      expect(colourOf('Group hint')).not.toBe(colourOf('Resting'))
      expect(colourOf('Option hint')).toBe(colourOf('First item'))
    })

    it("fades a disabled option's description alone in an enabled group", () => {
      const view = render(
        <>
          <span {...stylex.props(probeStyles.restingText)}>Resting</span>
          <RadioGroup description="Group hint" label="Label">
            <Radio description="First hint" isDisabled value="first">
              First item
            </Radio>
            <Radio description="Second hint" value="second">
              Second item
            </Radio>
          </RadioGroup>
        </>,
      )
      const colourOf = (text: string) =>
        getComputedStyle(view.getByText(text)).color
      const resting = colourOf('Resting')
      expect(colourOf('First item')).not.toBe(resting)
      expect(colourOf('First hint')).toBe(colourOf('First item'))
      expect(colourOf('Second hint')).toBe(resting)
      expect(colourOf('Group hint')).toBe(resting)
    })

    // React derives `onPointerEnter` from the bubbling `pointerover`, which
    // is what React Aria's hover tracking listens for.
    it.each([
      ['an unselected', undefined],
      ['a selected', 'first'],
    ])(
      'lays the ink state layer over %s control while hovered',
      (_case, value) => {
        const { first } = setup({ defaultValue: value })
        const control = controlOf(first)
        act(() => {
          fireEvent.pointerOver(control, { pointerType: 'mouse' })
        })
        expect(hasClasses(control, CLASSES.hoverInk)).toBe(true)

        act(() => {
          fireEvent.pointerOut(control, { pointerType: 'mouse' })
        })
        expect(hasClasses(control, CLASSES.hoverInk)).toBe(false)
      },
    )

    // A pointer's press is the ripple's to draw, so the flat layer stays off
    // and the press is 12% once; a key's press has no ripple and draws it.
    it('leaves a pointer press to the ripple', () => {
      const { first } = setup()
      const control = controlOf(first)
      act(() => {
        fireEvent.pointerDown(control, {
          button: 0,
          pointerId: 1,
          pointerType: 'mouse',
        })
      })
      expect(first).toHaveProperty('checked', false)
      expect(hasClasses(control, CLASSES.pressedInk)).toBe(false)
      expect(hasClasses(control, CLASSES.hoverInk)).toBe(false)
    })

    it('draws the flat ink layer for a key press', () => {
      const { first } = setup()
      const control = controlOf(first)
      act(() => {
        first.focus()
      })
      fireEvent.keyDown(first, { code: 'Space', key: ' ' })
      expect(hasClasses(control, CLASSES.pressedInk)).toBe(true)
      fireEvent.keyUp(first, { code: 'Space', key: ' ' })
    })
  })

  describe('measurements', () => {
    it('draws a 20 ring with a 2dp rule and a 10 dot inside a 40 state layer', () => {
      const { first } = setup({ defaultValue: 'first' })
      const control = getComputedStyle(controlOf(first))
      const ring = getComputedStyle(ringOf(first))
      const dot = getComputedStyle(dotOf(first))
      expect(control.width).toBe('40px')
      expect(control.height).toBe('40px')
      expect(ring.width).toBe('20px')
      expect(ring.height).toBe('20px')
      expect(ring.borderTopWidth).toBe('2px')
      expect(dot.width).toBe('10px')
    })

    // The 8dp a label is held off the control by is the description line's
    // own, as it is under a checkbox and a switch, so the two start together.
    it("starts an option's description where its label does", () => {
      const view = setup()
      const label = view.getByText('Second item')
      const start =
        label.getBoundingClientRect().left +
        Number.parseFloat(getComputedStyle(label).paddingInlineStart)

      expect(
        view.getByText('Supporting line').getBoundingClientRect().left,
      ).toBe(start)
      expect(start - controlOf(view.second).getBoundingClientRect().right).toBe(
        2,
      )
    })
  })

  // An option's description is the option's alone. It once went through the
  // field's message line, which reads the group's validation: any message
  // that arrived through validation rather than `error` rendered into the
  // option, where React Aria has no slot for it, and threw, taking the whole
  // tree with it.
  describe('validation', () => {
    it('shows the message of a required group a native form submits empty', () => {
      const view = render(
        <Form aria-label="Form" validationBehavior="native">
          <RadioGroup isRequired label="Label" name="choice">
            <Radio value="first">First item</Radio>
            <Radio description="Supporting line" value="second">
              Second item
            </Radio>
          </RadioGroup>
        </Form>,
      )

      act(() => {
        formOf(view).requestSubmit()
      })

      const group = view.getByRole('radiogroup', { name: 'Label' })
      expect(group.getAttribute('aria-invalid')).toBe('true')
      expect(describedBy(group).join('')).not.toBe('')
      expect(view.getByText('Supporting line')).not.toBeNull()
    })

    it("shows a form's server error for the group", () => {
      const view = render(
        <Form aria-label="Form" validationErrors={SERVER_ERRORS}>
          <RadioGroup label="Label" name="choice">
            <Radio value="first">First item</Radio>
            <Radio description="Supporting line" value="second">
              Second item
            </Radio>
          </RadioGroup>
        </Form>,
      )
      const group = view.getByRole('radiogroup', { name: 'Label' })
      expect(describedBy(group)).toContain('Choose again.')
    })

    it('shows the message its own validate returns', () => {
      const view = render(
        <RadioGroup defaultValue="first" label="Label" validate={refuseFirst}>
          <Radio value="first">First item</Radio>
          <Radio description="Supporting line" value="second">
            Second item
          </Radio>
        </RadioGroup>,
      )
      const group = view.getByRole('radiogroup', { name: 'Label' })
      expect(describedBy(group)).toContain('Choose another item.')
    })

    it('keeps describing an option with its own description while the group is invalid', () => {
      const view = setup({ error: 'Choose one.' })
      expect(describedBy(view.second)).toContain('Supporting line')
    })

    it('draws no line under an option without a description', () => {
      const resting = setup()
      const restingHeight = fieldOf(resting.first).offsetHeight
      resting.unmount()

      const invalid = setup({ error: 'Choose one.' })
      expect(fieldOf(invalid.first).offsetHeight).toBe(restingHeight)
      invalid.unmount()

      const view = render(
        <Form aria-label="Form">
          <RadioGroup label="Label" name="choice">
            <Radio value="first">First item</Radio>
          </RadioGroup>
        </Form>,
      )
      const first = view.getByRole('radio', { name: 'First item' })
      expect(fieldOf(first).offsetHeight).toBe(restingHeight)
    })
  })
})

/** The texts an element's `aria-describedby` points at, in order. */
function describedBy(element: HTMLElement) {
  return (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? '')
}

/** One option's root: the field the label and its description sit in. */
function fieldOf(input: HTMLElement) {
  const field = input.closest('label')?.parentElement
  if (!(field instanceof HTMLElement)) {
    throw new Error('expected the radio to sit in its field')
  }
  return field
}

function formOf(view: { getByRole: (role: 'form') => HTMLElement }) {
  const form = view.getByRole('form')
  if (!(form instanceof HTMLFormElement)) {
    throw new Error('expected a form')
  }
  return form
}

// A keyboard's focus draws the hover layer's colour at the focus opacity,
// as Button's does, where it once drew the ring alone.
const focusProbeStyles = stylex.create({
  unselected: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoFocus} * ${layerVars.returning} * 100%), transparent)`,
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
  it('lays it over the focused radio button for a keyboard', () => {
    const { first } = setup()
    const control = controlOf(first)
    const classes = classesOf(stylex.props(focusProbeStyles.unselected))
    expect(hasClasses(control, classes)).toBe(false)

    focusByKeyboard(first)

    expect(hasClasses(control, classes)).toBe(true)
  })
})
