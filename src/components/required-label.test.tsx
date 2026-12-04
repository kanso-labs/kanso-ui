import type { RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'

import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  Checkbox,
  CheckboxGroup,
  ColorField,
  ComboBox,
  DateField,
  DatePicker,
  DateRangePicker,
  Form,
  ListBox,
  NumberField,
  Radio,
  RadioGroup,
  Select,
  TextArea,
  TextField,
  TimeField,
} from '.'
import { colors } from '../tokens/design.tokens.stylex'

// A required field's label ends in an asterisk, which is how Kanso's field
// marks one. `isRequired` set only `aria-required` before, so a sighted
// reader found out which fields had to be filled when the form refused to
// submit. The mark is hidden from assistive technology, which the control
// already tells, so the label is read once and without "star".

const OPTION = <ListBox.Item id="first">First item</ListBox.Item>

const FIELDS: Record<string, (isRequired: boolean) => ReactElement> = {
  // A checkbox on its own, as an "accept the terms" box is: its label is the
  // control's own rather than a field's, and was never marked.
  Checkbox: (isRequired) => <Checkbox isRequired={isRequired}>Label</Checkbox>,
  CheckboxGroup: (isRequired) => (
    <CheckboxGroup isRequired={isRequired} label="Label">
      <Checkbox value="first">First item</Checkbox>
    </CheckboxGroup>
  ),
  ColorField: (isRequired) => (
    <ColorField isRequired={isRequired} label="Label" />
  ),
  ComboBox: (isRequired) => (
    <ComboBox isRequired={isRequired} label="Label" options={OPTION} />
  ),
  DateField: (isRequired) => (
    <DateField isRequired={isRequired} label="Label" />
  ),
  DatePicker: (isRequired) => (
    <DatePicker isRequired={isRequired} label="Label" />
  ),
  DateRangePicker: (isRequired) => (
    <DateRangePicker isRequired={isRequired} label="Label" />
  ),
  NumberField: (isRequired) => (
    <NumberField isRequired={isRequired} label="Label" />
  ),
  RadioGroup: (isRequired) => (
    <RadioGroup isRequired={isRequired} label="Label">
      <Radio value="first">First item</Radio>
    </RadioGroup>
  ),
  Select: (isRequired) => (
    <Select isRequired={isRequired} label="Label" options={OPTION} />
  ),
  TextArea: (isRequired) => <TextArea isRequired={isRequired} label="Label" />,
  TextField: (isRequired) => (
    <TextField isRequired={isRequired} label="Label" />
  ),
  TimeField: (isRequired) => (
    <TimeField isRequired={isRequired} label="Label" />
  ),
}

/** The field's label: the element whose own text is the label. */
function labelOf(view: RenderResult) {
  return view.getAllByText('Label', { selector: 'label, span' })[0]
}

/**
 * The asterisk at the end of a label, or `null` where it draws none. Its
 * text is the asterisk after the no-break space that sets it apart.
 */
function markOf(label: Element) {
  const mark = label.lastElementChild
  return mark?.textContent.trim() === '*' ? mark : null
}

const probeStyles = stylex.create({
  colour: (colour: string) => ({ color: colour }),
})

function colourOf(role: string) {
  const view = render(<span {...stylex.props(probeStyles.colour(role))} />)
  const colour = getComputedStyle(view.container.firstElementChild!).color
  view.unmount()
  return colour
}

describe('a required field', () => {
  describe.each(Object.entries(FIELDS))('%s', (_, field) => {
    it('ends its label in an asterisk hidden from assistive technology', () => {
      const mark = markOf(labelOf(render(field(true))))

      expect(mark).not.toBeNull()
      expect(mark?.getAttribute('aria-hidden')).toBe('true')
    })

    // Run straight onto the label it read as part of the last word —
    // "Label*". The space is inside the hidden mark, so the name stays the
    // label alone.
    it('sets the asterisk a space apart from the label', () => {
      const label = labelOf(render(field(true)))

      expect(label.textContent).toBe('Label\u00A0*')
    })

    it('draws no asterisk when it is not required', () => {
      expect(markOf(labelOf(render(field(false))))).toBeNull()
    })
  })

  // The mark is hidden, so the control's name is the label alone — read
  // once, with no "star" on the end.
  it.each([
    ['Checkbox', 'checkbox'],
    ['TextField', 'textbox'],
    ['ComboBox', 'combobox'],
    ['RadioGroup', 'radiogroup'],
    ['CheckboxGroup', 'group'],
  ] as const)('names a required %s by its label alone', (name, role) => {
    const view = render(FIELDS[name](true))

    expect(view.getByRole(role, { name: 'Label' })).not.toBeNull()
  })

  // "Required" reaches a screen reader from the control's own state, not
  // from the asterisk, inside a form or out of one.
  it.each([
    ['on its own', (field: ReactElement) => field],
    ['in a form', (field: ReactElement) => <Form>{field}</Form>],
  ] as const)(
    'tells a required field’s state through the control %s',
    (_, wrap) => {
      const view = render(wrap(<TextField isRequired label="Headline" />))
      const control = view.getByRole('textbox', { name: 'Headline' })

      expect(
        control.getAttribute('aria-required') === 'true' ||
          control.hasAttribute('required'),
      ).toBe(true)
      expect(view.getByText('Headline').textContent).toBe('Headline\u00A0*')
    },
  )

  // The group is what must have a choice made in it, and its label carries
  // the mark; an item marked as well would say every option is required —
  // even one given `isRequired` of its own, which React Aria hands its state.
  it('leaves a checkbox in a required group unmarked', () => {
    const view = render(
      <CheckboxGroup isRequired label="Group">
        <Checkbox isRequired value="first">
          Label
        </Checkbox>
      </CheckboxGroup>,
    )

    expect(markOf(labelOf(view))).toBeNull()
  })

  // In the label rather than beside it, so it takes the label's colour:
  // `ink-muted` on a field's, which Kanso keeps while the field is invalid,
  // and `critical` on a group's legend once the group is.
  it.each([
    [
      'a field',
      <TextField
        error="Supporting line"
        isRequired
        key="field"
        label="Label"
      />,
      colors.inkMuted,
    ],
    [
      'a group',
      <RadioGroup error="Supporting line" isRequired key="group" label="Label">
        <Radio value="first">First item</Radio>
      </RadioGroup>,
      colors.critical,
    ],
  ] as const)('takes its label colour on an invalid %s', (_, field, role) => {
    const view = render(field)
    const label = labelOf(view)

    expect(getComputedStyle(label).color).toBe(colourOf(role))
    expect(getComputedStyle(markOf(label)!).color).toBe(colourOf(role))
  })
})
