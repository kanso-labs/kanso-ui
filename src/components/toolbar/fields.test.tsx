import type { RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import Toolbar from '.'
import { FieldDensityContext } from '../../field/density'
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

// A field in a Toolbar is compact: Kanso's 40px box, with its label inside
// it before the value, "Sort: Newest", its description for assistive
// technology alone, and an error under the box while there is one. Without it
// a Select in the bar drew its label above its box, the bar grew to about
// 88px, and the label sat inside the pill.

const OPTION = <ListBox.Item id="first">First item</ListBox.Item>

const LONG_NAME = 'First item, with a name longer than the box'
const LONG_OPTION = <ListBox.Item id="long">{LONG_NAME}</ListBox.Item>
const NARROW = { inlineSize: '160px' }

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

/** The field's box, wherever its label is drawn. */
function boxOf(label: HTMLElement) {
  // Drawn hidden, as SearchField's is, the label sits in React Aria's
  // visually hidden wrapper and the box follows that; inside a compact box,
  // it sits in what holds it beside its colon; above a box, the box follows
  // it.
  const candidates = [
    hiddenWrapperOf(label)?.nextElementSibling,
    label.parentElement?.parentElement,
    label.nextElementSibling,
  ]
  const box = candidates.find(isBox)
  if (box === undefined) {
    throw new Error('expected a box beside or around the label')
  }
  return box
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

/** Whether `element` draws a field's box: the one with a solid border. */
function isBox(element: Element | null | undefined): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    getComputedStyle(element).borderTopStyle === 'solid'
  )
}

/** The field's label element, its box, and the control the label names. */
function partsOf(view: RenderResult) {
  const [label] = view.getAllByText('Label', { selector: 'label, span' })
  const box = boxOf(label)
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
    it('is named by its label', () => {
      const view = inBar(field({}))
      const { label, named } = partsOf(view)

      expect(named).not.toBeNull()
      expect(label.closest('[aria-hidden="true"]')).toBeNull()
      // The colon beside it is drawn and never read, so the label's own text
      // and the control's name are the label's words alone.
      expect(label.textContent).toBe('Label')
    })

    // SearchField's magnifier says what it is for, so its label stays out of
    // sight, as Kanso's page has it, and is still its name.
    it.skipIf(name !== 'SearchField')(
      'keeps its label out of sight, its icon naming its purpose',
      () => {
        const { label } = partsOf(inBar(field({})))

        expect(visuallyHidden(label)).toBe(true)
      },
    )

    it.skipIf(name === 'SearchField')(
      'draws its label inside its box, before the value',
      () => {
        const { box, label } = partsOf(inBar(field({})))
        const holder = label.parentElement

        expect(visuallyHidden(label)).toBe(false)
        expect(box.contains(label)).toBe(true)
        expect(holder?.textContent).toBe('Label:')
        expect(getComputedStyle(holder ?? label).whiteSpace).toBe('nowrap')
        expect(getComputedStyle(holder ?? label).flexShrink).toBe('0')
      },
    )

    it('draws Kanso’s compact 40px box', () => {
      const { box } = partsOf(inBar(field({})))

      expect(box.getBoundingClientRect().height).toBe(40)
    })

    it('keeps the 40px box with an error’s thicker border', () => {
      const { box } = partsOf(inBar(field({ error: 'Supporting line' })))

      expect(box.getBoundingClientRect().height).toBe(40)
    })

    // An error told to a screen reader alone fails WCAG 3.3.1 for everyone
    // reading the screen, so it is drawn under the box, and is still the
    // control's description.
    it('draws an error under its box, in words, as its description', () => {
      const view = inBar(field({ error: 'Supporting line' }))
      const message = view.getByText('Supporting line')
      const described = view.container.querySelector(
        `[aria-describedby~="${CSS.escape(message.closest('[id]')?.id ?? '')}"]`,
      )
      const { box } = partsOf(view)

      expect(described).not.toBeNull()
      expect(visuallyHidden(message)).toBe(false)
      expect(message.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        box.getBoundingClientRect().bottom,
      )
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

  // Kanso's `ink-muted` for the label, against the value's `ink`, and both
  // past 4.5:1 on the box in every scheme.
  describe.each(SCHEMES)('in %s', (_, scheme) => {
    it('draws its label in ink-muted at 4.5:1 or more on the box', () => {
      const { inside, label, value } = drawn(
        scheme,
        <Toolbar aria-label="Toolbar">
          <TextField defaultValue="First item" label="Label" />
        </Toolbar>,
        (root) => {
          const holder = root.querySelector('label')?.parentElement
          const input = root.querySelector('input')
          const box = holder?.parentElement
          if (holder == null || input === null || box == null) {
            throw new Error('expected a label inside a box')
          }
          return {
            inside: getComputedStyle(box).backgroundColor,
            label: getComputedStyle(holder).color,
            value: getComputedStyle(input).color,
          }
        },
      )
      expect(contrastOf(label, inside)).toBeGreaterThanOrEqual(4.5)
      expect(label).not.toBe(value)
    })
  })

  // A bar keeps each control at its own width and scrolls instead, so the
  // field is narrowed here by what holds it, at the bar's density.
  it('cuts its value short rather than its label', () => {
    const view = render(
      <FieldDensityContext value="compact">
        <div style={NARROW}>
          <Select defaultValue="long" label="Label" options={LONG_OPTION} />
        </div>
      </FieldDensityContext>,
    )
    const { label } = partsOf(view)
    const holder = label.parentElement ?? label
    const [value] = view.getAllByText(LONG_NAME, { selector: 'span' })

    expect(holder.scrollWidth).toBeLessThanOrEqual(holder.clientWidth)
    expect(value.scrollWidth).toBeGreaterThan(value.clientWidth)
  })

  // The bar grows by the error's line, and its controls stay level with the
  // field's box rather than centred against the field and its line.
  it('grows while a field is invalid, keeping its controls level with the box', () => {
    const view = inBar(
      <>
        <Button>First item</Button>
        <TextField error="Supporting line" label="Label" />
      </>,
    )
    const { box } = partsOf(view)
    const button = view.getByRole('button')

    expect(
      view.getByRole('toolbar').getBoundingClientRect().height,
    ).toBeGreaterThan(64)
    expect(button.getBoundingClientRect().top).toBe(
      box.getBoundingClientRect().top,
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
            const box = label?.parentElement?.parentElement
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
