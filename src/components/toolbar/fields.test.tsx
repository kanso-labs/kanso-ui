import type { RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'

import { render } from '@testing-library/react'
import { TokenFieldValue } from 'react-aria-components'
import { describe, expect, it } from 'vitest'

import Toolbar from '.'
import { FieldDensityContext } from '../../field/density'
import { contrastOf, drawn, SCHEMES } from '../../styles/contrast.testing'
import Autocomplete from '../autocomplete'
import Button from '../button'
import ColorField from '../color-field'
import ColorPicker from '../color-picker'
import ComboBox from '../combo-box'
import DateField from '../date-field'
import DatePicker from '../date-picker'
import DateRangePicker from '../date-range-picker'
import Dialog from '../dialog'
import ListBox from '../list-box'
import Menu from '../menu'
import NumberField from '../number-field'
import Popover from '../popover'
import SearchField from '../search-field'
import SearchView from '../search-view'
import Select from '../select'
import Sheet from '../sheet'
import TextArea from '../text-area'
import TextField from '../text-field'
import TimeField from '../time-field'
import TimePicker from '../time-picker'
import TokenField from '../token-field'

// A field in a Toolbar is compact: Kanso's 40px box, with its label inside
// it before the value, "Sort: Newest", its description for assistive
// technology alone, and an error under the box while there is one. Without it
// a Select in the bar drew its label above its box, the bar grew to about
// 88px, and the label sat inside the pill.

const TOKENS = new TokenFieldValue([
  { text: '#first', type: 'token' },
  { text: ' ', type: 'text' },
  { text: '#second', type: 'token' },
])

const OPTION = <ListBox.Item id="first">First item</ListBox.Item>

const LONG_NAME = 'First item, with a name longer than the box'
const LONG_OPTION = <ListBox.Item id="long">{LONG_NAME}</ListBox.Item>
const NARROW = { inlineSize: '160px' }

type FieldProps = { description?: string; error?: string }

// The fields whose box holds more than one line.
const MULTILINE = new Set(['TextArea', 'TokenField'])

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
  TextArea: (props) => <TextArea label="Label" {...props} />,
  TextField: (props) => <TextField label="Label" {...props} />,
  TimeField: (props) => <TimeField label="Label" {...props} />,
  TimePicker: (props) => <TimePicker label="Label" {...props} />,
  TokenField: (props) => (
    <TokenField defaultValue={TOKENS} label="Label" {...props} />
  ),
}

/** A bar holding a button and a text field, the field given `error`. */
function barWith(error?: string) {
  return (
    <>
      <Button>First item</Button>
      <TextField error={error} label="Label" />
    </>
  )
}

/** The height of the field's box in `view`. */
function boxHeightIn(view: RenderResult) {
  return partsOf(view).box.getBoundingClientRect().height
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

/** From the colon's end to where the value's first glyph starts. */
function gapAfterColon(view: RenderResult, valueStart: () => number) {
  const { label } = partsOf(view)
  const colon = label.nextElementSibling
  if (colon === null) {
    throw new Error('expected a colon beside the label')
  }
  return valueStart() - colon.getBoundingClientRect().right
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

function textStart(element: Element) {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect().left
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

    it.skipIf(MULTILINE.has(name))('draws Kanso’s compact 40px box', () => {
      const { box } = partsOf(inBar(field({})))

      expect(box.getBoundingClientRect().height).toBe(40)
    })

    it.skipIf(MULTILINE.has(name))(
      'keeps the 40px box with an error’s thicker border',
      () => {
        const { box } = partsOf(inBar(field({ error: 'Supporting line' })))

        expect(box.getBoundingClientRect().height).toBe(40)
      },
    )

    // A text area keeps two lines' room, and a token's pill is taller than
    // the line, so neither is 40px: each is still shorter compact than
    // comfortable, and an error's border leaves its height alone.
    it.skipIf(!MULTILINE.has(name))(
      'draws a shorter box than at the comfortable density',
      () => {
        const comfortableView = inBar(field({}), 'comfortable')
        const comfortable = boxHeightIn(comfortableView)
        comfortableView.unmount()
        const compactView = inBar(field({}))
        const compact = boxHeightIn(compactView)
        compactView.unmount()

        expect(compact).toBeLessThan(comfortable)
        expect(boxHeightIn(inBar(field({ error: 'Supporting line' })))).toBe(
          compact,
        )
      },
    )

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

    it.skipIf(MULTILINE.has(name))(
      'draws its 48px box, when the bar is comfortable',
      () => {
        const { box } = partsOf(inBar(field({}), 'comfortable'))

        expect(box.getBoundingClientRect().height).toBe(48)
      },
    )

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

  // The bar grows by the error's line, below the box: the box stays where
  // it was before the error appeared, and its controls stay level with it
  // rather than centred against the field and its line.
  it('grows while a field is invalid, below a box that stays put', () => {
    const valid = inBar(barWith())
    const toolbarTop = valid.getByRole('toolbar').getBoundingClientRect().top
    const before = partsOf(valid).box.getBoundingClientRect().top - toolbarTop
    valid.unmount()

    const view = inBar(barWith('Supporting line'))
    const { box } = partsOf(view)
    const toolbar = view.getByRole('toolbar').getBoundingClientRect()
    const button = view.getByRole('button')

    expect(toolbar.height).toBeGreaterThan(64)
    expect(box.getBoundingClientRect().top - toolbar.top).toBe(before)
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
})

// An overlay opened from the bar is a surface with room for a label, so a
// field in it is drawn as anywhere else: each one the library draws clears
// the bar's density (see src/overlay). Each case is read twice, once opened
// from a bar and once on its own, and the two have to agree; a boxed field is
// also held to what only the comfortable density draws, its 48px box with
// the label above it rather than inside it.
type Probe = { boxHeight: number; fontSize: string; labelInBox: boolean }

function probeBoxed(label: HTMLElement): Probe {
  const box = boxOf(label)
  const input = box.querySelector('input')
  return {
    // Its layout height: a popover scales in as it opens, so the box's
    // rectangle is smaller than the box while it does.
    boxHeight: box.offsetHeight,
    fontSize: input === null ? '' : getComputedStyle(input).fontSize,
    labelInBox: box.contains(label),
  }
}

function probeSearch(view: RenderResult): Probe {
  const input = view.getByRole('searchbox')
  const box = input.parentElement ?? input
  return {
    boxHeight: box.offsetHeight,
    fontSize: getComputedStyle(input).fontSize,
    labelInBox: false,
  }
}

const OVERLAYS: Record<
  string,
  {
    boxed: boolean
    element: ReactElement
    probe: (view: RenderResult) => Probe
  }
> = {
  ColorPicker: {
    boxed: true,
    element: <ColorPicker defaultOpen label="Label" />,
    probe: (view) => probeBoxed(view.getByText('Label', { selector: 'label' })),
  },
  Dialog: {
    boxed: true,
    element: (
      <Dialog defaultOpen>
        <Button>Open</Button>
        <Dialog.Content>
          <TextField label="Label" />
        </Dialog.Content>
      </Dialog>
    ),
    probe: (view) => probeBoxed(view.getByText('Label', { selector: 'label' })),
  },
  Menu: {
    boxed: false,
    element: (
      <Menu defaultOpen>
        <Button>Open</Button>
        <Autocomplete>
          <Menu.Content search={<SearchField label="Search" />}>
            <Menu.Item id="first">First item</Menu.Item>
          </Menu.Content>
        </Autocomplete>
      </Menu>
    ),
    probe: probeSearch,
  },
  Popover: {
    boxed: true,
    element: (
      <Popover defaultOpen>
        <Button>Open</Button>
        <Popover.Content>
          <TextField label="Label" />
        </Popover.Content>
      </Popover>
    ),
    probe: (view) => probeBoxed(view.getByText('Label', { selector: 'label' })),
  },
  SearchView: {
    boxed: false,
    element: (
      <SearchView defaultOpen>
        <Button>Open</Button>
        <SearchView.Content label="Search">
          <ListBox aria-label="Results">{OPTION}</ListBox>
        </SearchView.Content>
      </SearchView>
    ),
    probe: probeSearch,
  },
  Sheet: {
    boxed: true,
    element: (
      <Sheet defaultOpen>
        <Button>Open</Button>
        <Sheet.Content>
          <TextField label="Label" />
        </Sheet.Content>
      </Sheet>
    ),
    probe: (view) => probeBoxed(view.getByText('Label', { selector: 'label' })),
  },
}

describe.each(Object.entries(OVERLAYS))(
  'a field in a %s opened from a toolbar',
  (_, { boxed, element, probe }) => {
    it('is drawn as it is drawn anywhere else', () => {
      const alone = render(element)
      const expected = probe(alone)
      alone.unmount()

      const actual = probe(
        render(<Toolbar aria-label="Toolbar">{element}</Toolbar>),
      )

      expect(actual).toEqual(expected)
    })

    it.skipIf(!boxed)('draws its 48px box with its label above it', () => {
      const actual = probe(
        render(<Toolbar aria-label="Toolbar">{element}</Toolbar>),
      )

      expect(actual.boxHeight).toBe(48)
      expect(actual.labelInBox).toBe(false)
    })
  },
)

// A compact NumberField's stacked steppers are each half of the 40px box,
// 19px inside its border. Each still takes a press over 24 by 24 (WCAG
// 2.5.8), its `::before` reaching past its outer edge, and draws a 16px glyph
// clear of the box's edges rather than Kanso's 20px against them.
describe('a NumberField in a toolbar', () => {
  it('keeps each stepper’s press area at 24 by 24 or more', () => {
    const view = inBar(<NumberField defaultValue={1} label="Label" />)
    const [increment, decrement] = ['Increase', 'Decrease'].map((name) =>
      view.getByRole('button', { name: new RegExp(name, 'u') }),
    )

    for (const [stepper, grows] of [
      [increment, -1],
      [decrement, 1],
    ] as const) {
      const rect = stepper.getBoundingClientRect()
      const centre = rect.left + rect.width / 2
      // The far edge of a 24px area, measured from the edge it grows away
      // from, half a pixel inside it.
      const reach = grows === -1 ? rect.bottom - 23.5 : rect.top + 23.5
      const hit = document.elementFromPoint(centre, reach)

      expect(rect.width).toBeGreaterThanOrEqual(24)
      expect(hit?.closest('button')).toBe(stepper)
    }
  })

  it('draws 16px glyphs clear of each stepper’s edges', () => {
    const view = inBar(<NumberField defaultValue={1} label="Label" />)

    for (const name of ['Increase', 'Decrease']) {
      const stepper = view.getByRole('button', { name: new RegExp(name, 'u') })
      const glyph = stepper.querySelector('svg')
      const outer = stepper.getBoundingClientRect()
      const inner = glyph?.getBoundingClientRect()

      expect(inner?.height).toBe(16)
      expect(inner?.top).toBeGreaterThan(outer.top)
      expect(inner?.bottom).toBeLessThan(outer.bottom)
    }
  })
})

// A picker's calendar or clock trigger is the one press target in a compact
// field smaller than the box, since the box itself opens nothing. WCAG 2.5.8
// asks 24 by 24 of it: every corner of a 24px square centred on the trigger,
// a quarter of a pixel inside, is a press on the trigger and on nothing laid
// over it.
describe.each([
  ['DatePicker', <DatePicker key="date" label="Label" />],
  ['DateRangePicker', <DateRangePicker key="range" label="Label" />],
  ['TimePicker', <TimePicker key="time" label="Label" />],
] as const)('a %s in a toolbar', (_, field) => {
  it('keeps its trigger’s press area at 24 by 24 or more', () => {
    const { box } = partsOf(inBar(field))
    const trigger = box.querySelector('button')
    if (trigger === null) {
      throw new Error('expected the picker to draw a trigger')
    }
    const rect = trigger.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const reach = 11.75

    for (const [dx, dy] of [
      [-reach, -reach],
      [reach, -reach],
      [-reach, reach],
      [reach, reach],
    ]) {
      const hit = document.elementFromPoint(x + dx, y + dy)

      expect(hit?.closest('button')).toBe(trigger)
    }
  })
})

// "Date: mm / dd / yyyy" sits as far from its colon as "Sort: Newest": the
// segments' own padding is taken back, so every compact field reads with the
// same gap after its label.
describe('the gap after a compact label', () => {
  it('is the same for a date or a time as for text', () => {
    const text = inBar(<TextField defaultValue="First item" label="Label" />)
    const input = text.getByRole('textbox')
    const expected = gapAfterColon(
      text,
      () =>
        input.getBoundingClientRect().left +
        Number.parseFloat(getComputedStyle(input).paddingInlineStart),
    )
    text.unmount()

    for (const field of [
      <DateField key="date" label="Label" />,
      <TimeField key="time" label="Label" />,
    ]) {
      const view = inBar(field)
      const [first] = view.getAllByRole('spinbutton')
      const gap = gapAfterColon(view, () => textStart(first))
      view.unmount()

      expect(Math.abs(gap - expected)).toBeLessThanOrEqual(0.5)
    }
  })
})
