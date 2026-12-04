import type { RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import Toolbar from '.'
import { contrastOf, drawn, SCHEMES } from '../../styles/contrast.testing'
import Button from '../button'
import ColorField from '../color-field'
import ComboBox from '../combo-box'
import DateField from '../date-field'
import DatePicker from '../date-picker'
import DateRangePicker from '../date-range-picker'
import ListBox from '../list-box'
import NumberField from '../number-field'
import Popover from '../popover'
import SearchField from '../search-field'
import Select from '../select'
import TextField from '../text-field'
import TimeField from '../time-field'
import TimePicker from '../time-picker'

// A field in a Toolbar is compact: Kanso's 40px box, with its label and the
// line under it drawn for assistive technology alone. Without it a Select in
// the bar drew its label above its box, the bar grew to about 88px, and the
// label sat inside the pill.

const OPTION = <ListBox.Item id="first">First item</ListBox.Item>

type FieldProps = { description?: string; error?: string }

// Every field on the shared chrome, each given the same label.
const FIELDS: Record<string, (props: FieldProps) => ReactElement> = {
  ColorField: (props) => <ColorField label="Label" {...props} />,
  ComboBox: (props) => <ComboBox label="Label" options={OPTION} {...props} />,
  DateField: (props) => <DateField label="Label" {...props} />,
  DatePicker: (props) => <DatePicker label="Label" {...props} />,
  DateRangePicker: (props) => <DateRangePicker label="Label" {...props} />,
  NumberField: (props) => <NumberField label="Label" {...props} />,
  SearchField: (props) => <SearchField label="Label" {...props} />,
  Select: (props) => <Select label="Label" options={OPTION} {...props} />,
  TextField: (props) => <TextField label="Label" {...props} />,
  TimeField: (props) => <TimeField label="Label" {...props} />,
  TimePicker: (props) => <TimePicker label="Label" {...props} />,
}

/**
 * The wrapper around `element` that hides it from view, or `null` where
 * nothing around it does: React Aria's `VisuallyHidden`, or the hidden line
 * under a compact box, both clipped with `inset(50%)`. The clip is on the
 * wrapper, so what is inside it keeps its own size.
 */
function hiddenWrapperOf(element: Element) {
  for (
    let current: Element | null = element;
    current !== null;
    current = current.parentElement
  ) {
    if (getComputedStyle(current).clipPath === 'inset(50%)') {
      return current
    }
  }
  return null
}

function inBar(field: ReactElement, density?: 'comfortable' | 'compact') {
  return render(
    <Toolbar aria-label="Toolbar" fieldDensity={density}>
      {field}
    </Toolbar>,
  )
}

/** The field's label element, its box, and the control the label names. */
function partsOf(view: RenderResult) {
  const [label] = view.getAllByText('Label', { selector: 'label, span' })
  // Drawn hidden, the label sits in React Aria's visually hidden wrapper,
  // and the box follows that; drawn in view, the box follows the label.
  const box = (hiddenWrapperOf(label) ?? label).nextElementSibling
  if (!(box instanceof HTMLElement)) {
    throw new Error('expected the box to follow the label')
  }
  const forId = label instanceof HTMLLabelElement ? label.htmlFor : ''
  const named = view.container.querySelector(
    [
      `[aria-labelledby~="${CSS.escape(label.id)}"]`,
      forId === '' ? null : `#${CSS.escape(forId)}`,
    ]
      .filter((selector) => selector !== null)
      .join(', '),
  )
  return { box, label, named }
}

/** Whether `element` takes up no room on screen while staying in the tree. */
function visuallyHidden(element: Element) {
  return hiddenWrapperOf(element) !== null
}

describe('a field in a toolbar', () => {
  describe.each(Object.entries(FIELDS))('%s', (name, field) => {
    it('is named by its label, drawn for assistive technology alone', () => {
      const view = inBar(field({}))
      const { label, named } = partsOf(view)

      expect(named).not.toBeNull()
      expect(visuallyHidden(label)).toBe(true)
      expect(label.closest('[aria-hidden="true"]')).toBeNull()
    })

    it('draws Kanso’s compact 40px box', () => {
      const { box } = partsOf(inBar(field({})))

      expect(box.getBoundingClientRect().height).toBe(40)
    })

    it('keeps the 40px box with an error’s thicker border', () => {
      const { box } = partsOf(inBar(field({ error: 'Supporting line' })))

      expect(box.getBoundingClientRect().height).toBe(40)
    })

    // The message under the box is gone from view, so the error has to be
    // the control's description, in words.
    it('tells an error in words through its description, out of view', () => {
      const view = inBar(field({ error: 'Supporting line' }))
      const message = view.getByText('Supporting line')
      const described = view.container.querySelector(
        `[aria-describedby~="${CSS.escape(message.closest('[id]')?.id ?? '')}"]`,
      )

      expect(described).not.toBeNull()
      expect(visuallyHidden(message)).toBe(true)
    })

    it('hides its description from view and keeps it in the tree', () => {
      const view = inBar(field({ description: 'Supporting line' }))
      const message = view.getByText('Supporting line')

      expect(visuallyHidden(message)).toBe(true)
      expect(message.closest('[aria-hidden="true"]')).toBeNull()
      expect(
        view.container.querySelector(
          `[aria-describedby~="${CSS.escape(message.id)}"]`,
        ),
      ).not.toBeNull()
    })

    it('draws its 48px box, when the bar is comfortable', () => {
      const { box } = partsOf(inBar(field({}), 'comfortable'))

      expect(box.getBoundingClientRect().height).toBe(48)
    })

    // SearchField's pill draws no label anywhere, as Kanso's page has it.
    it.skipIf(name === 'SearchField')(
      'draws its label in view when the bar is comfortable',
      () => {
        const { label } = partsOf(inBar(field({}), 'comfortable'))

        expect(visuallyHidden(label)).toBe(false)
      },
    )
  })

  it('never puts the label in the placeholder', () => {
    const view = inBar(<TextField label="Label" />)

    expect(view.getByRole('textbox').getAttribute('placeholder')).toBeNull()
  })

  it('keeps the bar at its 64px with a field in it', () => {
    const view = inBar(<Select label="Label" options={OPTION} />)

    expect(view.getByRole('toolbar').getBoundingClientRect().height).toBe(64)
  })

  it('takes t-body-small for its value', () => {
    const view = inBar(<TextField defaultValue="First item" label="Label" />)

    expect(getComputedStyle(view.getByRole('textbox')).fontSize).toBe('14px')
  })

  // WCAG 2.5.8 asks 24 by 24 of a target, and the box is the whole target.
  it('leaves a press target of at least 24 by 24', () => {
    const { box } = partsOf(inBar(<Select label="Label" options={OPTION} />))
    const { height, width } = box.getBoundingClientRect()

    expect(height).toBeGreaterThanOrEqual(24)
    expect(width).toBeGreaterThanOrEqual(24)
  })

  // The box's border is the field's boundary, and the bar is what it sits
  // on: it has to clear 3:1 against both the box and either tone's bar, in
  // every scheme.
  describe.each(SCHEMES)('in %s', (_, scheme) => {
    it.each(['neutral', 'vibrant'] as const)(
      'draws a boundary of 3:1 against a %s bar and the box',
      (tone) => {
        const { bar, border, inside } = drawn(
          scheme,
          <Toolbar aria-label="Toolbar" tone={tone}>
            <TextField label="Label" />
          </Toolbar>,
          (root) => {
            const toolbar = root.querySelector('[role="toolbar"]')
            const label = root.querySelector('label')
            const box = label?.parentElement?.nextElementSibling
            if (toolbar === null || box === null || box === undefined) {
              throw new Error('expected a bar holding a field')
            }
            const style = getComputedStyle(box)
            return {
              bar: getComputedStyle(toolbar).backgroundColor,
              border: style.borderTopColor,
              inside: style.backgroundColor,
            }
          },
        )
        expect(contrastOf(border, bar)).toBeGreaterThanOrEqual(3)
        expect(contrastOf(border, inside)).toBeGreaterThanOrEqual(3)
      },
    )
  })

  it('draws the focus ring on the box', () => {
    const view = inBar(<TextField label="Label" />)
    const { box } = partsOf(view)
    view.getByRole('textbox').focus()

    const style = getComputedStyle(box)
    expect(style.outlineStyle).not.toBe('none')
    expect(Number.parseFloat(style.outlineWidth)).toBeGreaterThanOrEqual(2)
  })

  // A popover opened from the bar is a surface with room for a label.
  it('draws a field in an overlay opened from the bar as it is drawn anywhere', () => {
    const view = render(
      <Toolbar aria-label="Toolbar">
        <Popover defaultOpen>
          <Button>Open</Button>
          <Popover.Content>
            <TextField label="Label" />
          </Popover.Content>
        </Popover>
      </Toolbar>,
    )
    const label = view.getByText('Label', { selector: 'label' })

    expect(visuallyHidden(label)).toBe(false)
  })
})
