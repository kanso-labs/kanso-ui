import type { ReactElement } from 'react'

import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { cloneElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  composite,
  contrastOf,
  drawn,
  SCHEMES,
  settle,
} from '../styles/contrast.testing'
import { kansoDisabled } from '../styles/kanso-disabled'
import ColorField from './color-field'
import ComboBox from './combo-box'
import DateField from './date-field'
import DatePicker from './date-picker'
import DateRangePicker from './date-range-picker'
import ListBox from './list-box'
import NumberField from './number-field'
import SearchField from './search-field'
import Select from './select'
import TextArea from './text-area'
import TextField from './text-field'
import TimeField from './time-field'
import TimePicker from './time-picker'
import TokenField from './token-field'

// The inputs family on Kanso, read off what the browser draws, in every
// scheme the library is shown in. Four things are held here:
//
// - the colour pairs, 4.5:1 for text — the placeholder included — against
//   what it sits on, and 3:1 for a boundary, an icon and every state's
//   indicator, the ring and the error's border among them, as WCAG 2.2 AA
//   asks, with a state layer composited over the ground it is drawn on;
// - Kanso's 48px press target on every control the family draws inside a
//   field;
// - the message tied to the control, and an error told by more than colour;
// - and the deprecated props, which keep drawing and say so once in
//   development.

const OPTIONS = (
  <>
    <ListBox.Item id="first">First item</ListBox.Item>
    <ListBox.Item id="second">Second item</ListBox.Item>
  </>
)

/**
 * The box: the first group the field draws, after its label — React Aria's
 * `Group`, which a text field's context makes a presentation. Not found
 * from a `<label>`, which a date field's label is not and which Select's
 * hidden native select draws one of too.
 */
function boxIn(root: HTMLElement) {
  const box = root.querySelector('[role="group"], [role="presentation"]')
  if (!(box instanceof HTMLElement)) {
    throw new Error('expected the box to follow the label')
  }
  return box
}

// Room round a field whose targets reach past its box, so they stay inside
// the frame.
const INSET = { padding: '24px' }

/** The elements an element's `aria-describedby` names, in order. */
function described(element: HTMLElement) {
  return (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id))
}

/** The error under a field: React Aria's `FieldError`, holding the words. */
function errorIn(root: HTMLElement) {
  const error = root.querySelector('[slot="errorMessage"]')
  if (!(error instanceof HTMLElement)) {
    throw new Error('expected the field to show an error')
  }
  return error
}

/** The background a part is drawn on: its own, or the nearest painted one. */
function groundOf(element: Element, paper: string) {
  let at: Element | null = element
  while (at !== null) {
    const fill = getComputedStyle(at).backgroundColor
    if (fill !== 'rgba(0, 0, 0, 0)') {
      return fill
    }
    at = at.parentElement
  }
  return paper
}

function labelIn(root: HTMLElement) {
  const label = boxIn(root).previousElementSibling
  if (!(label instanceof HTMLElement)) {
    throw new Error('expected the field to draw a label')
  }
  return label
}

/**
 * Whether a press anywhere on the 48px square centred on `button` lands on
 * it, tried at the square's edges and corners, a whole pixel inside — what
 * the page hit-tests, so a pseudo-element target counts and a part drawn
 * over it does not. A whole pixel, since the page rounds a half-pixel point
 * onto whichever side of the edge it likes.
 */
function reaches48(button: Element) {
  const box = button.getBoundingClientRect()
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  const edge = 23
  return [
    [x - edge, y],
    [x + edge, y],
    [x, y - edge],
    [x, y + edge],
    [x - edge, y - edge],
    [x + edge, y + edge],
  ].every(([px, py]) => {
    const hit = document.elementFromPoint(px, py)
    return hit !== null && button.contains(hit)
  })
}

describe.each(SCHEMES)('the inputs family in %s', (_name, scheme) => {
  describe('text', () => {
    it('draws the label, value, placeholder and message at 4.5:1', () => {
      drawn(
        scheme,
        <TextField
          description="Supporting line"
          label="Label"
          placeholder="Placeholder"
        />,
        (root, probes) => {
          const box = boxIn(root)
          const input = root.querySelector('input')
          if (input === null) {
            throw new Error('expected the field to hold an input')
          }
          const ground = groundOf(box, probes.paper)

          expect(
            contrastOf(getComputedStyle(labelIn(root)).color, probes.paper),
          ).toBeGreaterThanOrEqual(4.5)
          expect(
            contrastOf(getComputedStyle(input).color, ground),
          ).toBeGreaterThanOrEqual(4.5)
          expect(
            contrastOf(getComputedStyle(input, '::placeholder').color, ground),
          ).toBeGreaterThanOrEqual(4.5)
          expect(
            contrastOf(
              getComputedStyle(screen.getByText('Supporting line')).color,
              probes.paper,
            ),
          ).toBeGreaterThanOrEqual(4.5)
        },
      )
    })

    it('draws the error and its icon at 4.5:1', () => {
      drawn(
        scheme,
        <TextField error="Enter a value." label="Label" />,
        (root, probes) => {
          const error = errorIn(root)
          const icon = error.querySelector('svg')
          expect(
            contrastOf(getComputedStyle(error).color, probes.paper),
          ).toBeGreaterThanOrEqual(4.5)
          expect(icon).not.toBeNull()
          expect(
            contrastOf(getComputedStyle(icon!).color, probes.paper),
          ).toBeGreaterThanOrEqual(4.5)
        },
      )
    })

    // A read-only value sits on `surface-sunken`, and still reads.
    it('draws a read-only value at 4.5:1 on the sunken box', () => {
      drawn(
        scheme,
        <TextField defaultValue="Value" isReadOnly label="Label" />,
        (root, probes) => {
          const input = root.querySelector('input')!
          expect(
            contrastOf(
              getComputedStyle(input).color,
              groundOf(boxIn(root), probes.paper),
            ),
          ).toBeGreaterThanOrEqual(4.5)
        },
      )
    })
  })

  describe('boundaries and indicators', () => {
    // The border is the field's boundary, so it clears 3:1 against the page
    // and against the box's own fill — and a read-only box's sunken one.
    it.each([
      ['at rest', false],
      ['read-only', true],
    ])('draws the border at 3:1 %s', (_case, isReadOnly) => {
      drawn(
        scheme,
        <TextField
          defaultValue="Value"
          isReadOnly={isReadOnly}
          label="Label"
        />,
        (root, probes) => {
          const box = boxIn(root)
          const border = getComputedStyle(box).borderTopColor
          expect(contrastOf(border, probes.paper)).toBeGreaterThanOrEqual(3)
          expect(
            contrastOf(border, getComputedStyle(box).backgroundColor),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    })

    it('draws the focus ring and the focused border at 3:1', () => {
      drawn(scheme, <TextField label="Label" />, (root, probes) => {
        const box = boxIn(root)
        act(() => {
          root.querySelector('input')?.focus()
        })
        const style = getComputedStyle(box)
        expect(style.outlineStyle).toBe('solid')
        expect(
          contrastOf(style.outlineColor, probes.paper),
        ).toBeGreaterThanOrEqual(3)
        expect(
          contrastOf(style.borderTopColor, style.backgroundColor),
        ).toBeGreaterThanOrEqual(3)
      })
    })

    it("draws the error's border at 3:1", () => {
      drawn(
        scheme,
        <TextField error="Enter a value." label="Label" />,
        (root, probes) => {
          const style = getComputedStyle(boxIn(root))
          expect(style.borderTopWidth).toBe('2px')
          expect(
            contrastOf(style.borderTopColor, probes.paper),
          ).toBeGreaterThanOrEqual(3)
          expect(
            contrastOf(style.borderTopColor, style.backgroundColor),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    })

    // The icons are graphics a person reads the field by: Select's chevron
    // and ComboBox's above all, which say the field opens a list.
    it.each([
      ['Select', <Select key="select" label="Label" options={OPTIONS} />],
      ['ComboBox', <ComboBox key="combo" label="Label" options={OPTIONS} />],
      ['DatePicker', <DatePicker key="date" label="Label" />],
    ] as const)("draws %s's trailing icon at 3:1", (_case, field) => {
      drawn(scheme, field, (root, probes) => {
        const box = boxIn(root)
        const icon = [...box.querySelectorAll('svg')].at(-1)
        expect(icon).not.toBeUndefined()
        expect(
          contrastOf(
            getComputedStyle(icon!).color,
            groundOf(box, probes.paper),
          ),
        ).toBeGreaterThanOrEqual(3)
      })
    })

    // The stacked steppers draw Kanso's layers, 8% hovered and 12%
    // pressed, and the glyph stays a readable graphic over either.
    it.each([
      [
        'hovered',
        (button: Element) => {
          fireEvent.pointerOver(button, { pointerType: 'mouse' })
        },
      ],
      [
        'pressed',
        (button: Element) => {
          fireEvent.pointerOver(button, { pointerType: 'mouse' })
          fireEvent.pointerDown(button, { pointerType: 'mouse' })
        },
      ],
    ])("draws a stepper's glyph at 3:1 on its %s layer", (_case, enter) => {
      drawn(
        scheme,
        <NumberField defaultValue={1} label="Label" />,
        (root, probes) => {
          const [stepper] = root.querySelectorAll('button')
          const rest = settle(stepper).backgroundColor
          act(() => {
            enter(stepper)
          })
          const layer = settle(stepper).backgroundColor
          // A layer that is not drawn would leave the rest state, which this
          // test is not about.
          expect(layer).not.toBe(rest)
          const ground = composite(layer, groundOf(boxIn(root), probes.paper))
          const glyph = stepper.querySelector('svg')!
          expect(
            contrastOf(getComputedStyle(glyph).color, ground),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    })
  })

  describe('the search pill', () => {
    // The pill's fill is a recess rather than a boundary, as Kanso's page
    // has it, so the search icon and the placeholder are what mark it as a
    // field: each clears its own bar on the fill.
    it('draws the icon at 3:1 and the placeholder and value at 4.5:1', () => {
      drawn(
        scheme,
        <SearchField label="Search items" placeholder="Search items" />,
        (root) => {
          const input = screen.getByRole('searchbox')
          const pill = input.parentElement!
          const fill = getComputedStyle(pill).backgroundColor
          const icon = pill.querySelector('svg')!
          expect(
            contrastOf(getComputedStyle(icon).color, fill),
          ).toBeGreaterThanOrEqual(3)
          expect(
            contrastOf(getComputedStyle(input, '::placeholder').color, fill),
          ).toBeGreaterThanOrEqual(4.5)
          expect(
            contrastOf(getComputedStyle(input).color, fill),
          ).toBeGreaterThanOrEqual(4.5)
          expect(root.contains(pill)).toBe(true)
        },
      )
    })

    it('rings the whole pill at 3:1 while it has focus', () => {
      drawn(
        scheme,
        <SearchField label="Search items" placeholder="Search items" />,
        (_root, probes) => {
          const input = screen.getByRole('searchbox')
          act(() => {
            input.focus()
          })
          const style = getComputedStyle(input.parentElement!)
          expect(style.outlineStyle).toBe('solid')
          expect(style.outlineWidth).toBe('2px')
          expect(
            contrastOf(style.outlineColor, probes.paper),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    })
  })
})

/**
 * Whether `element` is drawn in Kanso's disabled content: the colour a
 * probe holding `kansoDisabled.colorContentGray` resolves to beside it,
 * so it inherits nothing the field does not.
 */
function fadedLike(element: HTMLElement, root: HTMLElement) {
  const probe = document.createElement('span')
  probe.className = stylex.props(kansoDisabled.colorContentGray).className!
  root.append(probe)
  const faded = getComputedStyle(probe).color
  probe.remove()
  return getComputedStyle(element).color === faded
}

// The value the box draws, typed or chosen: an input or a text area
// where there is one, and Select's chosen text, or its placeholder,
// where there is not. Undefined for the fields whose value is segments,
// which wait for the pickers' family.
function valueIn(root: HTMLElement, text?: string) {
  if (text !== undefined) {
    return within(boxIn(root)).getByText(text)
  }
  return boxIn(root).querySelector<HTMLElement>(
    'input:not([type="hidden"]), textarea',
  )!
}

describe('the inputs family', () => {
  describe('press targets', () => {
    it("reaches Kanso's 48px around the search pill's clear button", () => {
      render(<SearchField defaultValue="Value" label="Search items" />)
      expect(reaches48(screen.getByRole('button'))).toBe(true)
    })

    // Set in from the frame's edge, since the toggle's target reaches past
    // the box's own and a field as wide as the frame would push it out of
    // the page.
    it("reaches Kanso's 48px around ComboBox's toggle", () => {
      render(
        <div style={INSET}>
          <ComboBox label="Label" options={OPTIONS} />
        </div>,
      )
      expect(reaches48(screen.getByRole('button'))).toBe(true)
    })

    it("reaches Kanso's 48px around each side-by-side stepper", () => {
      render(
        <NumberField defaultValue={5} label="Label" steppers="horizontal" />,
      )
      for (const stepper of screen.getAllByRole('button')) {
        expect(reaches48(stepper)).toBe(true)
      }
    })

    // The whole box opens the list, and the box is Kanso's 48px.
    it('opens Select from anywhere on its 48px box', () => {
      const view = render(<Select label="Label" options={OPTIONS} />)
      const trigger = screen.getByRole('button')
      const box = boxIn(view.container).getBoundingClientRect()
      expect(box.height).toBe(48)
      expect(trigger.getBoundingClientRect().height).toBe(box.height)
    })
  })

  describe('the message', () => {
    // Every field ties its description and its error to its control, and
    // draws the error's icon, so invalid is never colour alone.
    it.each([
      [
        'TextField',
        (error?: string) => (
          <TextField
            description="Supporting line"
            error={error}
            label="Label"
          />
        ),
        'textbox',
      ],
      [
        'TextArea',
        (error?: string) => (
          <TextArea description="Supporting line" error={error} label="Label" />
        ),
        'textbox',
      ],
      [
        'NumberField',
        (error?: string) => (
          <NumberField
            description="Supporting line"
            error={error}
            label="Label"
          />
        ),
        'textbox',
      ],
      [
        'SearchField',
        (error?: string) => (
          <SearchField
            description="Supporting line"
            error={error}
            label="Label"
          />
        ),
        'searchbox',
      ],
      [
        'ComboBox',
        (error?: string) => (
          <ComboBox
            description="Supporting line"
            error={error}
            label="Label"
            options={OPTIONS}
          />
        ),
        'combobox',
      ],
      [
        'ColorField',
        (error?: string) => (
          <ColorField
            description="Supporting line"
            error={error}
            label="Label"
          />
        ),
        'textbox',
      ],
    ] as const)(
      "ties %s's description and error to its control",
      (_case, field, role) => {
        const view = render(field())
        const control = screen.getByRole(role, { name: 'Label' })
        expect(described(control)).toContain(
          screen.getByText('Supporting line'),
        )
        view.unmount()

        const invalid = render(field('Enter a value.'))
        const wrong = screen.getByRole(role, { name: 'Label' })
        const error = errorIn(invalid.container)
        expect(wrong.getAttribute('aria-invalid')).toBe('true')
        expect(described(wrong)).toContain(error)
        expect(error.querySelector('svg')).not.toBeNull()
      },
    )
  })

  describe('disabled', () => {
    // Every field drawn through the chrome fades its label, its value and
    // its description together, as the selection family fades its legend
    // and its reason. NumberField's and the pickers' label read the state
    // off a group React Aria hands `aria-disabled` alone, which is how the
    // label stayed at full strength over a faded box.
    it.each([
      ['TextField', <TextField defaultValue="Value" key="f" label="Label" />],
      ['TextArea', <TextArea defaultValue="Value" key="f" label="Label" />],
      ['NumberField', <NumberField defaultValue={1} key="f" label="Label" />],
      [
        'NumberField without steppers',
        <NumberField defaultValue={1} key="f" label="Label" steppers="none" />,
      ],
      ['ComboBox', <ComboBox key="f" label="Label" options={OPTIONS} />],
      ['ColorField', <ColorField key="f" label="Label" />],
      ['TokenField', <TokenField key="f" label="Label" />, null],
      [
        'Select, its placeholder',
        <Select key="f" label="Label" options={OPTIONS} />,
        'Select an item',
      ],
      [
        'Select, its value',
        <Select defaultValue="first" key="f" label="Label" options={OPTIONS} />,
        'First item',
      ],
      ['DateField', <DateField key="f" label="Label" />, null],
      ['TimeField', <TimeField key="f" label="Label" />, null],
      ['DatePicker', <DatePicker key="f" label="Label" />, null],
      ['DateRangePicker', <DateRangePicker key="f" label="Label" />, null],
      ['TimePicker', <TimePicker key="f" label="Label" />, null],
    ] as [string, ReactElement, (null | string)?][])(
      "fades %s's label, value and description",
      (_case, field, text) => {
        const view = render(
          cloneElement(field, {
            description: 'Supporting line',
            isDisabled: true,
          } as object),
        )
        const root = view.container

        expect(fadedLike(labelIn(root), root)).toBe(true)
        expect(fadedLike(screen.getByText('Supporting line'), root)).toBe(true)
        // The segments of a date or a time, and TokenField's editable area,
        // wait for their own families.
        expect(text === null || fadedLike(valueIn(root, text), root)).toBe(true)
        view.unmount()

        // And none of it at rest, so the probe tells the two apart.
        const rest = render(
          cloneElement(field, { description: 'Supporting line' } as object),
        )
        expect(fadedLike(labelIn(rest.container), rest.container)).toBe(false)
        expect(
          fadedLike(screen.getByText('Supporting line'), rest.container),
        ).toBe(false)
      },
    )

    it("fades the search pill's value and description", () => {
      const view = render(
        <SearchField
          defaultValue="Value"
          description="Supporting line"
          isDisabled
          label="Search items"
        />,
      )
      const root = view.container
      expect(fadedLike(screen.getByRole('searchbox'), root)).toBe(true)
      expect(fadedLike(screen.getByText('Supporting line'), root)).toBe(true)
    })
  })

  describe("ComboBox's toggle", () => {
    // The toggle's 48px target reaches past its 20px glyph over the box's
    // gap toward the input. The input keeps the rest of that reach as end
    // padding, so its text never runs under the target: a press at the end
    // of a value too long for the box places the caret rather than opening
    // the list.
    it('leaves the end of the typed text to the input', () => {
      render(
        <div style={INSET}>
          <ComboBox
            defaultInputValue={'A value long enough to run under the toggle '.repeat(
              3,
            )}
            label="Label"
            options={OPTIONS}
          />
        </div>,
      )
      const input = screen.getByRole('combobox')
      const toggle = screen.getByRole('button').getBoundingClientRect()
      const box = input.getBoundingClientRect()
      const textEnd =
        box.right - Number.parseFloat(getComputedStyle(input).paddingRight)
      const reachStart = toggle.left + toggle.width / 2 - 24

      expect(textEnd).toBeLessThanOrEqual(reachStart)
      const hit = document.elementFromPoint(
        textEnd - 2,
        box.top + box.height / 2,
      )
      expect(hit).toBe(input)
    })
  })

  describe('deprecated props', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    // Each field drawn through the chrome takes Material Design's two props
    // and draws Kanso's field whatever they say, saying so once in
    // development.
    it.each([
      ['TextField', (props: object) => <TextField label="Label" {...props} />],
      ['TextArea', (props: object) => <TextArea label="Label" {...props} />],
      [
        'NumberField',
        (props: object) => <NumberField label="Label" {...props} />,
      ],
      [
        'Select',
        (props: object) => (
          <Select label="Label" options={OPTIONS} {...props} />
        ),
      ],
      [
        'ComboBox',
        (props: object) => (
          <ComboBox label="Label" options={OPTIONS} {...props} />
        ),
      ],
      ['DateField', (props: object) => <DateField label="Label" {...props} />],
      ['TimeField', (props: object) => <TimeField label="Label" {...props} />],
      [
        'ColorField',
        (props: object) => <ColorField label="Label" {...props} />,
      ],
      [
        'TokenField',
        (props: object) => <TokenField label="Label" {...props} />,
      ],
      [
        'DatePicker',
        (props: object) => <DatePicker label="Label" {...props} />,
      ],
      [
        'DateRangePicker',
        (props: object) => <DateRangePicker label="Label" {...props} />,
      ],
      [
        'TimePicker',
        (props: object) => <TimePicker label="Label" {...props} />,
      ],
    ] as const)(
      "warns about %s's floatingLabel and variant and still draws",
      (name, field: (props: object) => ReactElement) => {
        const warn = vi
          .spyOn(console, 'warn')
          .mockImplementation(() => undefined)
        const plain = render(field({}))
        const classes = boxIn(plain.container).className
        plain.unmount()
        expect(warn).not.toHaveBeenCalled()

        const old = render(field({ floatingLabel: false, variant: 'outlined' }))
        expect(boxIn(old.container).className).toBe(classes)
        expect(warn).toHaveBeenCalledWith(
          expect.stringContaining(`${name}'s floatingLabel is deprecated`),
        )
        expect(warn).toHaveBeenCalledWith(
          expect.stringContaining(`${name}'s variant is deprecated`),
        )
      },
    )
  })
})
