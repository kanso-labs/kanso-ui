import * as stylex from '@stylexjs/stylex'
import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import CheckboxGroup from '.'
import { colors } from '../../tokens/design.tokens.stylex'
import Checkbox from '../checkbox'
import Form from '../form'

// The same declarations the checkbox writes for its states — see
// checkbox/index.test.tsx for the pattern.
const probeStyles = stylex.create({
  errorRule: { borderColor: colors.critical },
  errorText: { color: colors.critical },
  restingText: { color: colors.onSurfaceVariant },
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
  errorRule: classesOf(stylex.props(probeStyles.errorRule)),
  errorText: classesOf(stylex.props(probeStyles.errorText)),
}

/**
 * The 18dp box of the checkbox around `input`: the first child of the
 * control that follows React Aria's hidden wrapper around the input.
 */
function boxOf(input: HTMLElement) {
  const box = input.parentElement?.nextElementSibling?.firstElementChild
  if (!(box instanceof HTMLElement)) {
    throw new Error('expected the control to follow the input')
  }
  return box
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

function setup(props: Partial<Parameters<typeof CheckboxGroup>[0]> = {}) {
  const view = render(
    <CheckboxGroup label="Label" {...props}>
      <Checkbox value="first">First item</Checkbox>
      <Checkbox value="second">Second item</Checkbox>
      <Checkbox value="third">Third item</Checkbox>
    </CheckboxGroup>,
  )
  return {
    ...view,
    first: view.getByRole('checkbox', { name: 'First item' }),
    group: view.getByRole('group', { name: 'Label' }),
    second: view.getByRole('checkbox', { name: 'Second item' }),
  }
}

// The group owns the one message its items can have, and keeps the one line
// for it in a form. Each item kept a line of its own as well, so a group in a
// form stood a line taller at every item.
describe('checkbox group in a form', () => {
  it('keeps one line under the group and none under its items', () => {
    const view = render(
      <Form>
        <CheckboxGroup label="Label">
          <Checkbox value="first">First item</Checkbox>
          <Checkbox value="second">Second item</Checkbox>
          <Checkbox value="third">Third item</Checkbox>
        </CheckboxGroup>
        <p>After the group</p>
      </Form>,
    )
    const tops = ['First item', 'Second item', 'Third item'].map(
      (label) => view.getByText(label).getBoundingClientRect().top,
    )
    const last = view
      .getByText('Third item')
      .closest('label')
      ?.getBoundingClientRect()
    const after = view.getByText('After the group').getBoundingClientRect()

    // The 48dp pitch a group's targets meet on, and no line between items.
    expect([tops[1] - tops[0], tops[2] - tops[1]]).toEqual([48, 48])
    // The group's own line, 4dp above a 16dp line of type, after its last
    // item.
    expect(after.top - (last?.bottom ?? 0)).toBeGreaterThanOrEqual(20)
  })
})

describe('checkbox group', () => {
  describe('semantics', () => {
    // The role is the reason this wraps React Aria rather than stacking
    // checkboxes in a div: a group is introduced by its name before its
    // boxes are read.
    it('renders a group named by its label', () => {
      const { group } = setup()
      expect(group.getAttribute('role')).toBe('group')
    })

    it('describes the group with its description', () => {
      const view = setup({ description: 'Supporting line' })
      expect(view.group.getAttribute('aria-describedby')?.split(' ')).toContain(
        view.getByText('Supporting line').id,
      )
    })

    // The invalid mark lands on each checkbox, which is where a screen reader
    // reads it; the group carries the message.
    it('marks every checkbox invalid and describes the group with the error', () => {
      const view = setup({ error: 'Choose at least one.' })
      expect(view.first.getAttribute('aria-invalid')).toBe('true')
      expect(view.second.getAttribute('aria-invalid')).toBe('true')
      expect(view.group.getAttribute('aria-describedby')?.split(' ')).toContain(
        view.getByText('Choose at least one.').closest('[id]')?.id,
      )
      expect(
        hasClasses(
          view.getByText('Choose at least one.').closest('[id]') ??
            view.container,
          CLASSES.errorText,
        ),
      ).toBe(true)
    })
  })

  describe('selection', () => {
    it('keeps its own value when uncontrolled', () => {
      const { first, second } = setup({ defaultValue: ['first'] })
      expect(first).toHaveProperty('checked', true)
      expect(second).toHaveProperty('checked', false)

      fireEvent.click(second)
      expect(second).toHaveProperty('checked', true)
      expect(first).toHaveProperty('checked', true)
    })

    // Controlled means the call site owns the value: a click reports the
    // set it would become and nothing moves until the prop comes back.
    it('reports without moving when controlled', () => {
      const onChange = vi.fn<(value: string[]) => void>()
      const { second } = setup({ onChange, value: ['first'] })
      fireEvent.click(second)
      expect(onChange).toHaveBeenCalledWith(['first', 'second'])
      expect(second).toHaveProperty('checked', false)
    })

    it('disables every checkbox from the group', () => {
      const { first, second } = setup({ isDisabled: true })
      expect(first).toHaveProperty('disabled', true)
      expect(second).toHaveProperty('disabled', true)
    })

    it('holds every checkbox still while read-only', () => {
      const { first } = setup({ defaultValue: ['first'], isReadOnly: true })
      fireEvent.click(first)
      expect(first).toHaveProperty('checked', true)
    })
  })

  describe('appearance', () => {
    // The group's error reaches the boxes through React Aria's group state,
    // so every box takes the error rule without being told anything.
    it('draws every box in the error pair while the group is invalid', () => {
      const { first, second } = setup({ error: 'Choose at least one.' })
      expect(hasClasses(boxOf(first), CLASSES.errorRule)).toBe(true)
      expect(hasClasses(boxOf(second), CLASSES.errorRule)).toBe(true)
    })

    // A disabled control's content all fades, so the
    // group's description and each checkbox's fade with the labels they
    // explain, the checkbox's from the group's own disabled state.
    it('fades every description with its label while the group is disabled', () => {
      const view = render(
        <>
          <span {...stylex.props(probeStyles.restingText)}>Resting</span>
          <CheckboxGroup description="Group hint" isDisabled label="Label">
            <Checkbox description="Item hint" value="first">
              First item
            </Checkbox>
          </CheckboxGroup>
        </>,
      )
      const colourOf = (text: string) =>
        getComputedStyle(view.getByText(text)).color
      expect(colourOf('Label')).not.toBe(colourOf('Resting'))
      expect(colourOf('Group hint')).toBe(colourOf('Label'))
      expect(colourOf('Item hint')).toBe(colourOf('First item'))
    })

    it('keeps the descriptions in their own colour while enabled', () => {
      const view = render(
        <>
          <span {...stylex.props(probeStyles.restingText)}>Resting</span>
          <CheckboxGroup description="Group hint" label="Label">
            <Checkbox description="Item hint" value="first">
              First item
            </Checkbox>
          </CheckboxGroup>
        </>,
      )
      const colourOf = (text: string) =>
        getComputedStyle(view.getByText(text)).color
      expect(colourOf('Group hint')).toBe(colourOf('Resting'))
      expect(colourOf('Item hint')).toBe(colourOf('Resting'))
    })
  })
})
