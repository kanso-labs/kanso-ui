import type { ReactElement } from 'react'

import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import SearchField from '../components/search-field'
import Select from '../components/select'
import TextField from '../components/text-field'
import TimeField from '../components/time-field'
import { declarationsHeld } from '../styles/stylesheet.testing'
import { fieldChromeStyles } from './styles'

const FORCED_COLORS = 'forced-colors: active'

/**
 * The box a field renders, found by the classes the styles named compile to
 * rather than by a role — React Aria gives its `Group` a role that follows
 * whether the group is labelled, which differs between a text field and a
 * select. The variant styles have to be named alongside `box` because they
 * replace classes of its rather than adding to them, which is what StyleX
 * does with two styles setting one property.
 */
function box(
  element: ReactElement,
  ...variant: stylex.StyleXStyles[]
): Element {
  const view = render(element)
  const selector = (
    stylex.props(fieldChromeStyles.box, ...variant).className ?? ''
  )
    .split(' ')
    .filter(Boolean)
    .map((name) => `.${name}`)
    .join('')
  const found = view.container.querySelector(selector)

  if (found === null) {
    throw new Error(`No element matched ${selector}.`)
  }

  return found
}

/**
 * Every declaration that reaches `element` from inside a forced-colours media
 * query, keyed by property and by the selector's trailing pseudo-class, read
 * through the shared walker in src/styles/stylesheet.testing.ts.
 *
 * Reading the stylesheet is the only way to check this: no rendered element
 * can be put into that mode here. What a test can prove is that the rules
 * exist and that the element carries the classes they are written against.
 */
function forcedColorRules(element: Element) {
  return declarationsHeld(element, FORCED_COLORS)
}

// Kanso's box draws its boundary as a real 1px border in every mode, which
// forced colours keeps and repaints, so what the mode needs here is the ring
// in its own system colour and a disabled box told apart.
describe('a field under forced colours', () => {
  it('rings the focused box in Highlight, apart from its boundary', () => {
    const rules = forcedColorRules(box(<TextField label="Label" />))

    expect(rules.get('outline-color')).toBe('highlight')
  })

  it('reaches a field whose control is a button rather than an input', () => {
    const rules = forcedColorRules(
      box(
        <Select label="Label" />,
        fieldChromeStyles.boxTrailing,
        fieldChromeStyles.boxTrigger,
      ),
    )

    expect(rules.get('outline-color')).toBe('highlight')
  })

  it('greys a disabled box, which no UA greys for itself', () => {
    const view = render(<TextField isDisabled label="Label" />)
    const disabled = view.container.querySelector('label')?.nextElementSibling
    if (disabled === null || disabled === undefined) {
      throw new Error('expected the box to follow the label')
    }

    expect(forcedColorRules(disabled).get('border-top-color')).toBe('graytext')
  })

  // The search pill marks itself by its fill, which the mode repaints, so
  // under forced colours alone it draws a border of its own.
  it('draws the search pill a border, greyed while disabled', () => {
    const view = render(
      <>
        <SearchField label="First" />
        <SearchField isDisabled label="Second" />
      </>,
    )
    const [pill, disabled] = view
      .getAllByRole('searchbox')
      .map((input) => input.parentElement)
    if (!pill || !disabled) {
      throw new Error('expected each input to sit in its pill')
    }

    expect(forcedColorRules(pill).get('border-top-width')).toBe('1px')
    expect(forcedColorRules(pill).get('border-top-color')).toBe('buttontext')
    expect(forcedColorRules(pill).get('outline-color')).toBe('highlight')
    expect(forcedColorRules(disabled).get('border-top-color')).toBe('graytext')
  })
})

describe('a segment under forced colours', () => {
  // The line the segments sit on clips them, so a ring drawn outside a
  // segment's box is cut away on three sides and only its corners show.
  it('rings the focused segment inside its own box, where the line keeps it', () => {
    const view = render(<TimeField label="Label" />)
    const segment = view.getAllByRole('spinbutton')[0]
    const rules = forcedColorRules(segment)
    const reach =
      Number.parseFloat(rules.get('outline-offset') ?? '') +
      Number.parseFloat(rules.get('outline-width') ?? '')

    let line = segment.parentElement

    while (line !== null && getComputedStyle(line).overflowX !== 'hidden') {
      line = line.parentElement
    }

    expect(line?.contains(segment)).toBe(true)
    expect(rules.get('outline-style:focus')).toBe('solid')
    expect(rules.get('outline-color')).toBe('highlight')
    expect(reach).toBeLessThanOrEqual(0)
  })
})
