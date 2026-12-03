import * as stylex from '@stylexjs/stylex'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { Form, TextField } from 'react-aria-components'
import { describe, expect, it } from 'vitest'

import {
  FieldBox,
  FieldInput,
  FieldLabel,
  FieldMessage,
  FieldTrigger,
  FieldValue,
} from '.'
import { kansoDisabled } from '../styles/kanso-disabled'
import { colors, sizing, typography } from '../tokens/design.tokens.stylex'
import { FIELD_VALIDATION_BEHAVIOR, invalidFrom } from './root'
import { fieldChromeStyles, groupStyles } from './styles'

// Kanso's field, `k-field`, read off what the browser draws: the label above
// the box, the 48px box with its 1px `outline` border, the 2px `focus-ring`
// outside it on focus, the 2px `critical` border while invalid, and the line
// under it. Each value is written in Kanso's own numbers and tokens rather
// than through the module's names for them, so a value that drifts from
// Kanso's page fails here even where the module still agrees with itself.

// The same declarations the module writes for its states, so they hash to the
// same atomic classes — see chip/index.test.tsx for the pattern and the flake
// behind reading computed colours instead.
const probeStyles = stylex.create({
  errorText: { color: colors.critical },
  mono: { fontFamily: typography.fontFamilyMono },
  mutedText: { color: colors.inkMuted },
  // Narrower than a long label on one line, which is where it wraps.
  room: { inlineSize: '240px' },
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
  disabledText: classesOf(stylex.props(kansoDisabled.colorContentGray)),
  errorText: classesOf(stylex.props(probeStyles.errorText)),
  mono: classesOf(stylex.props(probeStyles.mono)),
  mutedText: classesOf(stylex.props(probeStyles.mutedText)),
  trigger: classesOf(stylex.props(fieldChromeStyles.trigger)),
  value: classesOf(stylex.props(fieldChromeStyles.value)),
}

// What Kanso's page draws in each state, as probes the browser resolves, so
// the tokens turn into the colours the box is compared with.
const specStyles = stylex.create({
  critical: { color: colors.critical },
  disabledBorder: {
    color: `color-mix(in srgb, ${colors.ink} 12%, transparent)`,
  },
  disabledContent: {
    color: `color-mix(in srgb, ${colors.ink} 38%, transparent)`,
  },
  focusRing: { color: colors.focusRing },
  ink: { color: colors.ink },
  inkMuted: { color: colors.inkMuted },
  outline: { color: colors.outline },
  sunken: { color: colors.surfaceSunken },
  surface: { color: colors.kansoSurface },
})

/** The colour a probe drawn in `style` resolves to. */
function resolved(style: stylex.StyleXStyles) {
  const probe = document.createElement('div')
  probe.className = stylex.props(style).className ?? ''
  document.body.append(probe)
  const value = getComputedStyle(probe).color
  probe.remove()
  return value
}

// A theme with longer body lines and a taller control than the defaults,
// which is what tells a box drawn from the tokens apart from one with a
// number written into it — under the default tokens the two agree by
// construction.
const tallerControl = stylex.createTheme(sizing, {
  kansoControlLg: '56px',
})

// The box the control sits in: the element after the label.
function boxOf(container: HTMLElement) {
  const box = container.querySelector('label')?.nextElementSibling
  if (!(box instanceof HTMLElement)) {
    throw new Error('expected the box to follow the label')
  }
  return box
}

function controlIn(container: HTMLElement) {
  const input = container.querySelector('input')
  if (!(input instanceof HTMLElement)) {
    throw new Error('expected the box to hold a control')
  }
  return input
}

/** The error under the field: React Aria's `FieldError`, holding the words. */
function errorIn(container: HTMLElement) {
  const error = container.querySelector('[slot="errorMessage"]')
  if (!(error instanceof HTMLElement)) {
    throw new Error('expected the field to show an error')
  }
  return error
}

// What a server sent back for the field named `first`, hoisted rather than
// written at the prop, which is what react-perf's no-new-object-as-prop is
// after.
const SERVER_ERRORS = { first: 'Taken.' }

function hasClasses(element: HTMLElement, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

const LONG_LABEL =
  'A label long enough that it has nowhere left to go on one line'

// A field with an icon at the start and a button at the end, for pressing.
const LEADING_ICON = (
  <svg aria-hidden="true" data-testid="leading" height="20" width="20" />
)

const CLEAR_BUTTON = <button type="button">Clear</button>

function pressable(props: { isDisabled?: boolean } = {}) {
  return render(
    <TextField
      isDisabled={props.isDisabled}
      validationBehavior={FIELD_VALIDATION_BEHAVIOR}
    >
      <FieldBox label="Label" leading={LEADING_ICON} trailing={CLEAR_BUTTON}>
        <FieldInput />
      </FieldBox>
    </TextField>,
  )
}

/** A pointer going down at a point, on whatever the page has on top there. */
function pressAt(x: number, y: number) {
  const hit = document.elementFromPoint(x, y)
  if (hit === null) {
    throw new Error('expected something to be drawn there')
  }
  act(() => {
    fireEvent.pointerDown(hit)
  })
}

// Kanso's trailing icon: 20px, the size the slot is laid out for.
const TRAILING_PROBE = (
  <svg aria-hidden="true" data-testid="trailing" height="20" width="20" />
)

/**
 * What a reader hears the control described by, in order: the text of each
 * element its `aria-describedby` names.
 */
function descriptionOf(input: HTMLElement) {
  return (input.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent)
}

/** The live region under the field, which holds the error. */
function regionIn(container: HTMLElement) {
  const region = container.querySelector('[aria-live]')
  if (!(region instanceof HTMLElement)) {
    throw new Error('expected the field to hold a live region')
  }
  return region
}

// The parts only make sense inside a React Aria field, which is what
// associates the label, wires the messages and carries validation. A bare
// React Aria TextField stands in for whichever field a consumer builds.
function setup(
  props: {
    defaultValue?: string
    description?: string
    error?: string
    isDisabled?: boolean
    isReadOnly?: boolean
    numeric?: boolean
    placeholder?: string
    prefix?: string
    suffix?: string
  } = {},
) {
  const view = render(
    <TextField
      defaultValue={props.defaultValue}
      isDisabled={props.isDisabled}
      isInvalid={props.error !== undefined}
      isReadOnly={props.isReadOnly}
      validationBehavior={FIELD_VALIDATION_BEHAVIOR}
    >
      <FieldBox isReadOnly={props.isReadOnly} label="Label">
        <FieldInput
          numeric={props.numeric}
          placeholder={props.placeholder}
          prefix={props.prefix}
          suffix={props.suffix}
        />
      </FieldBox>
      <FieldMessage description={props.description} error={props.error} />
    </TextField>,
  )
  return {
    ...view,
    box: boxOf(view.container),
    input: view.getByLabelText('Label'),
    label: view.getByText('Label'),
  }
}

// A box with an icon at either end, for its states.
function stated(
  props: {
    error?: boolean
    isDisabled?: boolean
    isFocused?: boolean
    leading?: boolean
  } = {},
) {
  const view = render(
    <TextField
      isDisabled={props.isDisabled}
      isInvalid={props.error}
      validationBehavior={FIELD_VALIDATION_BEHAVIOR}
    >
      <FieldBox
        isFocused={props.isFocused}
        label="Label"
        leading={props.leading === true ? LEADING_ICON : undefined}
        trailing={TRAILING_PROBE}
      >
        <FieldInput />
      </FieldBox>
    </TextField>,
  )
  const box = boxOf(view.container)
  const icon = view.getByTestId('trailing').parentElement
  if (icon === null) {
    throw new Error('expected the trailing icon to sit in its slot')
  }
  return {
    box,
    icon,
    input: controlIn(view.container),
    label: view.getByText('Label', { selector: 'label' }),
  }
}

/**
 * A field validated by its own `error` prop, re-rendered with one to stand for
 * an error arriving later. `gapped` puts it under a group's root, a flex
 * column with a gap between its parts.
 */
function Validated({
  description,
  error,
  gapped = false,
}: {
  description?: string
  error?: string
  gapped?: boolean
}) {
  return (
    <TextField
      isInvalid={invalidFrom(error)}
      validationBehavior={FIELD_VALIDATION_BEHAVIOR}
      {...stylex.props(gapped && groupStyles.root)}
    >
      <FieldBox label="Label">
        <FieldInput />
      </FieldBox>
      <FieldMessage description={description} error={error} />
    </TextField>
  )
}

describe('field chrome', () => {
  describe('box', () => {
    // The box is a Group only for its render state. Inside a field it must
    // not announce itself as a group of controls around the single one it
    // holds, which is what the field's context tells it.
    it('adds no group to the accessibility tree inside a field', () => {
      const view = setup()
      expect(view.queryByRole('group')).toBeNull()
    })

    it('associates its label with the control', () => {
      const { input } = setup()
      expect(input.tagName).toBe('INPUT')
    })

    // Kanso's `k-field__control`: 48px, a 1px `outline` border, the 12px
    // corner, the raised surface and 14px either side.
    it("is Kanso's 48px box", () => {
      const { box } = setup()
      const style = getComputedStyle(box)
      expect(box.getBoundingClientRect().height).toBe(48)
      expect(style.borderTopWidth).toBe('1px')
      expect(style.borderTopStyle).toBe('solid')
      expect(style.borderTopColor).toBe(resolved(specStyles.outline))
      expect(style.borderTopLeftRadius).toBe('12px')
      expect(style.backgroundColor).toBe(resolved(specStyles.surface))
      expect(style.paddingInlineStart).toBe('14px')
      expect(style.paddingInlineEnd).toBe('14px')
      expect(style.boxSizing).toBe('border-box')
    })

    // The height is the token's rather than a number of the box's, so a
    // scheme that moves the control height moves the box.
    it('takes its height from the control-height token', () => {
      const view = render(
        <div {...stylex.props(tallerControl)}>
          <TextField validationBehavior={FIELD_VALIDATION_BEHAVIOR}>
            <FieldBox label="Label">
              <FieldInput />
            </FieldBox>
          </TextField>
        </div>,
      )
      expect(boxOf(view.container).getBoundingClientRect().height).toBe(56)
    })

    // The value is centred in the box, its 20px line inside the 48.
    it('centres the control in the box', () => {
      const { box, input } = setup({ defaultValue: 'Value' })
      const outer = box.getBoundingClientRect()
      const inner = input.getBoundingClientRect()
      expect(inner.top - outer.top).toBeCloseTo(outer.bottom - inner.bottom, 0)
    })
  })

  // The box is 48px and the control's line 20px of it. Every part of the box
  // focuses the control, as a native text field's box does: the padding
  // above, below and at either end, and the icons, were all dead to a press.
  // Pressed at points the page hit-tests, rather than on elements chosen by
  // the test, since which element is on top there is the question.
  describe('pressing the box', () => {
    it.each([
      [
        'near the top',
        (box: DOMRect) => [box.left + box.width / 2, box.top + 3],
      ],
      [
        'near the bottom',
        (box: DOMRect) => [box.left + box.width / 2, box.bottom - 3],
      ],
      [
        'near the start',
        (box: DOMRect) => [box.left + 4, box.top + box.height / 2],
      ],
      [
        'near the end',
        (box: DOMRect) => [box.right - 4, box.top + box.height / 2],
      ],
    ] as const)('focuses the control from a press %s', (_where, at) => {
      const view = pressable()
      const [x, y] = at(boxOf(view.container).getBoundingClientRect())

      pressAt(x, y)

      expect(document.activeElement).toBe(controlIn(view.container))
    })

    it('focuses the control from a press on an icon', () => {
      const view = pressable()
      const icon = view.getByTestId('leading').getBoundingClientRect()

      pressAt(icon.left + icon.width / 2, icon.top + icon.height / 2)

      expect(document.activeElement).toBe(controlIn(view.container))
    })

    // A button in the box keeps its own press, and the control keeps the
    // browser's caret placement.
    it('leaves a press on a button in the box to the button', () => {
      const view = pressable()
      const button = view.getByRole('button', { name: 'Clear' })

      expect(fireEvent.pointerDown(button)).toBe(true)
      expect(document.activeElement).not.toBe(controlIn(view.container))
    })

    it('leaves a press on the control to the browser', () => {
      const view = pressable()
      expect(fireEvent.pointerDown(controlIn(view.container))).toBe(true)
    })

    it('leaves a disabled field alone', () => {
      const view = pressable({ isDisabled: true })
      const box = boxOf(view.container).getBoundingClientRect()

      pressAt(box.left + 4, box.top + 3)

      expect(document.activeElement).not.toBe(controlIn(view.container))
    })

    it('says the box takes text, and a disabled one does not', () => {
      const view = pressable()
      expect(getComputedStyle(boxOf(view.container)).cursor).toBe('text')
      view.unmount()

      const disabled = pressable({ isDisabled: true })
      expect(getComputedStyle(boxOf(disabled.container)).cursor).toBe(
        'not-allowed',
      )
    })
  })

  describe('label', () => {
    // Kanso's `k-field__label`: t-label in `ink-muted`, above the box with
    // 6px between them, and always visible.
    it('sits above the box in t-label and ink-muted', () => {
      const { box, label } = setup()
      const style = getComputedStyle(label)
      expect(style.fontSize).toBe('13px')
      expect(style.lineHeight).toBe('18px')
      expect(style.fontWeight).toBe('500')
      expect(style.color).toBe(resolved(specStyles.inkMuted))
      expect(
        box.getBoundingClientRect().top - label.getBoundingClientRect().bottom,
      ).toBe(6)
    })

    // The label never moves or changes size: what the field holds and where
    // focus is are the box's to show, not the label's.
    it('stays where it is whether the field is empty, filled or focused', () => {
      const empty = setup()
      const at = empty.label.getBoundingClientRect()
      const size = getComputedStyle(empty.label).fontSize
      act(() => {
        empty.input.focus()
      })
      expect(empty.label.getBoundingClientRect()).toStrictEqual(at)
      expect(getComputedStyle(empty.label).fontSize).toBe(size)
      cleanup()

      const filled = setup({ defaultValue: 'Value' })
      expect(filled.label.getBoundingClientRect().top).toBe(at.top)
      expect(getComputedStyle(filled.label).fontSize).toBe(size)
    })

    // Kanso's page keeps the label in `ink-muted` while the field is
    // invalid: the border, the icon and the message say so.
    it('keeps ink-muted while invalid', () => {
      const { label } = setup({ error: 'Enter a value.' })
      expect(hasClasses(label, CLASSES.mutedText)).toBe(true)
      expect(hasClasses(label, CLASSES.errorText)).toBe(false)
    })

    it("takes Kanso's disabled ink from the field", () => {
      const { label } = setup({ isDisabled: true })
      expect(hasClasses(label, CLASSES.disabledText)).toBe(true)
      expect(getComputedStyle(label).color).toBe(
        resolved(specStyles.disabledContent),
      )
    })

    // Every state defaults off, so a label rendered outside a box — beside a
    // checkbox, say — is the muted one until told otherwise.
    it('is muted with no state at all', () => {
      const view = render(<FieldLabel>Label</FieldLabel>)
      expect(hasClasses(view.getByText('Label'), CLASSES.mutedText)).toBe(true)
    })

    // A long or translated label wraps above the box rather than being cut
    // short, so nothing of it is lost.
    it('wraps a long label rather than cutting it short', () => {
      const view = render(
        <div {...stylex.props(probeStyles.room)}>
          <TextField validationBehavior={FIELD_VALIDATION_BEHAVIOR}>
            <FieldBox label={LONG_LABEL} trailing={TRAILING_PROBE}>
              <FieldInput />
            </FieldBox>
          </TextField>
        </div>,
      )
      const label = view.getByText(LONG_LABEL, { selector: 'label' })
      const style = getComputedStyle(label)
      expect(label.getBoundingClientRect().height).toBeGreaterThan(
        Number.parseFloat(style.lineHeight),
      )
      expect(label.scrollWidth).toBe(label.clientWidth)
      expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(
        boxOf(view.container).getBoundingClientRect().right,
      )
    })
  })

  describe('input', () => {
    // t-body in `ink`, and the placeholder in `ink-muted` at full opacity,
    // which some browsers fade by default.
    it('draws the value in t-body and ink, the placeholder in ink-muted', () => {
      const { input } = setup({ placeholder: 'Placeholder' })
      const style = getComputedStyle(input)
      expect(style.fontSize).toBe('15px')
      expect(style.lineHeight).toBe('20px')
      expect(style.color).toBe(resolved(specStyles.ink))
      const placeholder = getComputedStyle(input, '::placeholder')
      expect(placeholder.color).toBe(resolved(specStyles.inkMuted))
      expect(placeholder.opacity).toBe('1')
    })

    it('renders the value in the mono face when numeric', () => {
      const { input } = setup({ numeric: true })
      expect(hasClasses(input, CLASSES.mono)).toBe(true)
    })

    // Every field's control shares this style, so a placeholder too wide for
    // one ends in an ellipsis in all of them rather than mid-glyph.
    it('ends text wider than the control in an ellipsis', () => {
      const { input } = setup()
      expect(getComputedStyle(input).textOverflow).toBe('ellipsis')
    })

    it('takes the disabled colour from its own render state', () => {
      const { input } = setup({ isDisabled: true })
      expect(input).toHaveProperty('disabled', true)
      expect(hasClasses(input, CLASSES.disabledText)).toBe(true)
    })

    // The unit or currency a value is read against, which a sighted reader
    // sees beside it. As bare text it was in no name and no description, so
    // a screen reader announced the label alone.
    it('is described by its prefix and suffix', () => {
      const { input } = setup({ prefix: 'Prefix', suffix: 'Suffix' })
      expect(descriptionOf(input)).toStrictEqual(['Prefix', 'Suffix'])
    })

    // React Aria hands the control its description and error ids, and a
    // prop on the control replaces them, so the affixes join rather than
    // take their place.
    it('keeps its description after the affixes', () => {
      const { input } = setup({
        description: 'Supporting line',
        prefix: 'Prefix',
        suffix: 'Suffix',
      })
      expect(descriptionOf(input)).toStrictEqual([
        'Prefix',
        'Suffix',
        'Supporting line',
      ])
    })

    it('keeps its error after the affixes', () => {
      const { input } = setup({ error: 'Error line', prefix: 'Prefix' })
      expect(descriptionOf(input)).toStrictEqual(['Prefix', 'Error line'])
    })

    it('carries no description of its own without affixes', () => {
      const { input } = setup()
      expect(input.hasAttribute('aria-describedby')).toBe(false)
    })
  })

  // FieldTrigger and FieldValue are composed by other components rather than
  // by a field of their own. Select, ComboBox and the date pickers press the
  // trigger, and those with DateField, TimeField and TokenField show a value
  // in it, so each of their suites tests what was chosen and none of them
  // fails if a part stops drawing its chrome. Rendered here alone, with a
  // class of the call site's beside it, which is the merge each part does.
  describe('trigger and value', () => {
    it('draws the trigger over the box, beside the call site class', () => {
      const view = render(
        <FieldTrigger aria-label="Label" className="call-site" />,
      )
      const trigger = view.getByRole('button')

      expect(hasClasses(trigger, CLASSES.trigger)).toBe(true)
      expect(trigger.classList).toContain('call-site')
    })

    it('draws a chosen value on one line, beside the call site class', () => {
      const view = render(<FieldValue className="call-site">Value</FieldValue>)
      const value = view.getByText('Value')

      expect(hasClasses(value, CLASSES.value)).toBe(true)
      expect(value.classList).toContain('call-site')
    })
  })

  describe('states', () => {
    // Kanso's page draws no hover on a field: the cursor says the box takes
    // text, and nothing else moves.
    it('changes nothing but the cursor on hover', () => {
      const field = stated()
      const before = getComputedStyle(field.box)
      const border = before.borderTopColor
      const fill = before.backgroundColor
      act(() => {
        fireEvent.pointerOver(field.box, { pointerType: 'mouse' })
      })
      const after = getComputedStyle(field.box)
      expect(after.borderTopColor).toBe(border)
      expect(after.backgroundColor).toBe(fill)
      expect(after.outlineStyle).toBe('none')
    })

    // Focus turns the border `ink` and draws the 2px `focus-ring` outside
    // it, on every focus rather than the keyboard's alone, since a field
    // takes text whichever way it was reached.
    it('draws the ring outside the box and turns the border ink on focus', () => {
      const field = stated()
      act(() => {
        field.input.focus()
      })
      const style = getComputedStyle(field.box)
      expect(style.borderTopColor).toBe(resolved(specStyles.ink))
      expect(style.outlineStyle).toBe('solid')
      expect(style.outlineWidth).toBe('2px')
      expect(style.outlineOffset).toBe('1px')
      expect(style.outlineColor).toBe(resolved(specStyles.focusRing))
    })

    // A select's list takes focus out of the box while it is open, so the
    // box is told it is focused.
    it('draws the ring when told it is focused', () => {
      const field = stated({ isFocused: true })
      const style = getComputedStyle(field.box)
      expect(style.outlineStyle).toBe('solid')
      expect(style.borderTopColor).toBe(resolved(specStyles.ink))
    })

    // Invalid is a 2px `critical` border, with the padding giving the extra
    // pixel back so the value and the icons do not move, beside the icon and
    // the message under the box.
    it.each([
      ['with no icons', false],
      ['past a leading icon', true],
    ])(
      'draws a 2px critical border while invalid, %s, without moving the value',
      (_case, leading) => {
        const valid = stated({ leading })
        const at = valid.input.getBoundingClientRect()
        const iconAt = valid.icon.getBoundingClientRect()
        cleanup()

        const invalid = stated({ error: true, leading })
        const style = getComputedStyle(invalid.box)
        expect(style.borderTopWidth).toBe('2px')
        expect(style.borderTopColor).toBe(resolved(specStyles.critical))
        expect(invalid.input.getBoundingClientRect().left).toBe(at.left)
        expect(invalid.input.getBoundingClientRect().top).toBe(at.top)
        expect(invalid.icon.getBoundingClientRect().right).toBe(iconAt.right)
      },
    )

    // Focus over an invalid field keeps the error's border and adds the ring.
    it('keeps the critical border while an invalid field is focused', () => {
      const field = stated({ error: true })
      act(() => {
        field.input.focus()
      })
      const style = getComputedStyle(field.box)
      expect(style.borderTopColor).toBe(resolved(specStyles.critical))
      expect(style.outlineStyle).toBe('solid')
    })

    // Read-only sinks the box into `surface-sunken` and leaves its border,
    // so the value reads as one to copy rather than to change.
    it('sinks a read-only box into surface-sunken', () => {
      const { box, input } = setup({ defaultValue: 'Value', isReadOnly: true })
      const style = getComputedStyle(box)
      expect(style.backgroundColor).toBe(resolved(specStyles.sunken))
      expect(style.borderTopColor).toBe(resolved(specStyles.outline))
      expect(input).toHaveProperty('readOnly', true)
    })

    // Disabled draws the border in `ink` at 12% and the content at 38%,
    // Kanso's disabled container and content, and never the error.
    it("draws a disabled box in Kanso's disabled ink", () => {
      const field = stated({ error: true, isDisabled: true })
      const style = getComputedStyle(field.box)
      expect(style.borderTopColor).toBe(resolved(specStyles.disabledBorder))
      expect(style.borderTopWidth).toBe('1px')
      expect(getComputedStyle(field.input).color).toBe(
        resolved(specStyles.disabledContent),
      )
      expect(getComputedStyle(field.icon).color).toBe(
        resolved(specStyles.disabledContent),
      )
    })

    // The icons are Kanso's 20px: the leading one in `ink-muted`, the
    // trailing one in `ink`.
    it('draws the leading icon in ink-muted and the trailing one in ink', () => {
      const view = render(
        <TextField validationBehavior={FIELD_VALIDATION_BEHAVIOR}>
          <FieldBox
            label="Label"
            leading={LEADING_ICON}
            trailing={TRAILING_PROBE}
          >
            <FieldInput />
          </FieldBox>
        </TextField>,
      )
      const leading = view.getByTestId('leading').parentElement
      const trailing = view.getByTestId('trailing').parentElement
      if (leading === null || trailing === null) {
        throw new Error('expected both icons to sit in their slots')
      }
      expect(getComputedStyle(leading).color).toBe(
        resolved(specStyles.inkMuted),
      )
      expect(getComputedStyle(trailing).color).toBe(resolved(specStyles.ink))
      expect(getComputedStyle(leading).fontSize).toBe('20px')
    })
  })

  describe('message', () => {
    // Kanso's `k-field__help`: t-caption in `ink-muted`, 6px under the box.
    it('draws the description in t-caption and ink-muted', () => {
      const view = setup({ description: 'Supporting line' })
      const description = view.getByText('Supporting line')
      const style = getComputedStyle(description)
      expect(style.fontSize).toBe('12px')
      expect(style.lineHeight).toBe('16px')
      expect(style.color).toBe(resolved(specStyles.inkMuted))
    })

    // Invalid is told by more than colour: the `error` icon before the
    // words, in `critical` at weight 500, the icon hidden from the tree
    // since the words are what a reader needs.
    it('leads the error with its icon, in critical at weight 500', () => {
      const view = setup({ error: 'Enter a value.' })
      const error = errorIn(view.container)
      const icon = error.querySelector('svg')
      expect(icon).not.toBeNull()
      expect(icon?.getAttribute('aria-hidden')).toBe('true')
      expect(icon?.getBoundingClientRect().width).toBe(16)
      expect(error.firstElementChild).toBe(icon)
      const style = getComputedStyle(error)
      expect(style.color).toBe(resolved(specStyles.critical))
      expect(style.fontWeight).toBe('500')
      expect(error.textContent).toBe('Enter a value.')
    })

    it('describes the control with the description', () => {
      const view = setup({ description: 'Supporting line' })
      const description = view.getByText('Supporting line')
      expect(view.input.getAttribute('aria-describedby')?.split(' ')).toContain(
        description.id,
      )
    })

    it('shows the error in place of the description', () => {
      const view = setup({
        description: 'Supporting line',
        error: 'Enter a value.',
      })
      expect(view.queryByText('Supporting line')).toBeNull()
      const error = errorIn(view.container)
      expect(hasClasses(error, CLASSES.errorText)).toBe(true)
      expect(view.input.getAttribute('aria-describedby')?.split(' ')).toContain(
        error.id,
      )
    })

    // What a selection control passes for a disabled option or group: the
    // description takes Kanso's disabled ink, as the label does, and an error
    // keeps its `critical`.
    it('fades the description while disabled and leaves an error alone', () => {
      const view = render(
        <>
          <span {...stylex.props(kansoDisabled.colorContentGray)}>
            Disabled
          </span>
          <span {...stylex.props(probeStyles.errorText)}>Error</span>
          <span {...stylex.props(probeStyles.mutedText)}>Resting</span>
          <TextField validationBehavior={FIELD_VALIDATION_BEHAVIOR}>
            <FieldBox label="First">
              <FieldInput />
            </FieldBox>
            <FieldMessage description="Faded line" isDisabled />
          </TextField>
          <TextField isInvalid validationBehavior={FIELD_VALIDATION_BEHAVIOR}>
            <FieldBox label="Second">
              <FieldInput />
            </FieldBox>
            <FieldMessage error="Enter a value." isDisabled />
          </TextField>
          <TextField validationBehavior={FIELD_VALIDATION_BEHAVIOR}>
            <FieldBox label="Third">
              <FieldInput />
            </FieldBox>
            <FieldMessage description="Plain line" />
          </TextField>
        </>,
      )
      const colourOf = (text: string) =>
        getComputedStyle(view.getByText(text)).color
      expect(colourOf('Disabled')).not.toBe(colourOf('Resting'))
      expect(colourOf('Faded line')).toBe(colourOf('Disabled'))
      expect(getComputedStyle(errorIn(view.container)).color).toBe(
        colourOf('Error'),
      )
      expect(colourOf('Plain line')).toBe(colourOf('Resting'))
    })

    it('renders nothing while the field is valid and has no description', () => {
      const view = setup()
      expect(view.container.querySelectorAll('[slot]')).toHaveLength(0)
    })

    // The error goes through React Aria's FieldError so a Form can put a
    // server's message under a field without the field being told anything.
    it('shows validation errors the form supplies', () => {
      const view = render(
        <Form validationErrors={SERVER_ERRORS}>
          <TextField
            name="first"
            validationBehavior={FIELD_VALIDATION_BEHAVIOR}
          >
            <FieldBox label="Label">
              <FieldInput />
            </FieldBox>
            <FieldMessage />
          </TextField>
        </Form>,
      )
      const input = view.getByLabelText('Label')
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(
        errorIn(view.container).id,
      )
      expect(errorIn(view.container).textContent).toBe('Taken.')
    })
  })

  // An error joining `aria-describedby` is not read out: a screen reader does
  // not re-read a description that changes under the control it is on, and
  // after a submit, focus is on the submit button. The error is read from a
  // polite live region instead, which has to be in the document before the
  // error arrives — one mounted with its text already in it is not read out.
  describe('announcing an error', () => {
    it('reads out an error given after the field rendered', () => {
      const view = render(<Validated />)
      const before = regionIn(view.container)
      expect(before.getAttribute('aria-live')).toBe('polite')
      expect(before.textContent).toBe('')

      view.rerender(<Validated error="Enter a value." />)

      // The same element, now holding the error, rather than a new one
      // mounted with it.
      expect(regionIn(view.container)).toBe(before)
      expect(before.textContent).toBe('Enter a value.')
    })

    it('reads out the errors a form is handed after it rendered', () => {
      const field = (
        <TextField name="first" validationBehavior={FIELD_VALIDATION_BEHAVIOR}>
          <FieldBox label="Label">
            <FieldInput />
          </FieldBox>
          <FieldMessage />
        </TextField>
      )
      const view = render(<Form>{field}</Form>)
      const before = regionIn(view.container)
      expect(before.textContent).toBe('')

      view.rerender(<Form validationErrors={SERVER_ERRORS}>{field}</Form>)

      expect(regionIn(view.container)).toBe(before)
      expect(before.textContent).toBe('Taken.')
    })

    // The description leaves when the error arrives and comes back when it
    // clears, and a region holding it would read it out each time.
    it('holds the error alone, not the description beside it', () => {
      const view = render(
        <Validated description="Supporting line" error="Enter a value." />,
      )
      expect(regionIn(view.container).textContent).toBe('Enter a value.')

      view.rerender(<Validated description="Supporting line" />)

      const region = regionIn(view.container)
      expect(region.textContent).toBe('')
      expect(region.contains(view.getByText('Supporting line'))).toBe(false)
    })

    // Outside a form, a field with nothing to say ends at its control; the
    // line that holds the region is in the document but takes no room. Read
    // under a group's root, a flex column with a gap between its parts, since
    // that is where a line taking no height would still take the gap.
    it('adds no height to a field with nothing to show', () => {
      const view = render(
        <>
          <div data-testid="with">
            <Validated gapped />
          </div>
          <div data-testid="without">
            <TextField
              validationBehavior={FIELD_VALIDATION_BEHAVIOR}
              {...stylex.props(groupStyles.root)}
            >
              <FieldBox label="Other label">
                <FieldInput />
              </FieldBox>
            </TextField>
          </div>
        </>,
      )

      expect(view.getByTestId('with').getBoundingClientRect().height).toBe(
        view.getByTestId('without').getBoundingClientRect().height,
      )
    })

    // The region is a part of the line, and the error a box inside it: as an
    // inline span the error's box was the face's content area, which sits a
    // pixel off the counter beside it under some fonts and not others.
    it('draws the error as a box of its own line height', () => {
      const view = render(<Validated error="Enter a value." />)
      const error = errorIn(view.container)

      expect(error.getBoundingClientRect().height).toBe(
        Number.parseFloat(getComputedStyle(error).lineHeight),
      )
    })

    // The line is a flex row with 16px between its parts, so an empty region
    // left in it would push the description 16dp in from the line's start.
    it('leaves the description at the start of the line', () => {
      const view = render(<Validated description="Supporting line" />)
      const description = view.getByText('Supporting line')
      const line = regionIn(view.container).parentElement
      if (line === null) {
        throw new Error('expected the region to sit in the message line')
      }

      expect(
        description.getBoundingClientRect().left -
          line.getBoundingClientRect().left,
      ).toBe(0)
    })
  })
})
