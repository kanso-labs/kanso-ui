import type { ReactElement } from 'react'

import * as stylex from '@stylexjs/stylex'
import { fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import Checkbox from '../components/checkbox'
import Link from '../components/link'
import RadioGroup, { Radio } from '../components/radio-group'
import Switch from '../components/switch'
import { spacing, typography } from '../tokens/design.tokens.stylex'
import { controlStyles } from './styles'

// The row is shared, and each component composes it at its own `stylex.props`
// call — StyleX cannot share a declaration inside `create`, so composition is
// what carries it. Dropping one of those arguments is silent: the component
// still renders, the stylesheet still holds every rule, and only that element
// stops drawing the grid, the label or the disc.
//
// Nothing caught that before. Removing the grid from Checkbox left its own
// suite green at 20 passed.
const classesOf = (style: stylex.StyleXStyles) =>
  (stylex.props(style).className ?? '').split(' ').filter(Boolean)

const FIELD = classesOf(controlStyles.field)
const LABEL = classesOf(controlStyles.label)
// A switch's label holds the whole of Kanso's 12px itself, so its inline
// start is the wide one and the rest is shared.
const WIDE_LABEL = classesOf([controlStyles.label, controlStyles.labelWide])
const DISC = classesOf(controlStyles.disc)

// A style's whole class list as one compound selector, rather than its first
// class alone. StyleX writes one class per declaration and gives identical
// declarations from different styles the same name, so any single class can be
// one a dozen other styles also carry — the shared
// `@media (prefers-reduced-motion: reduce)` branch is on 33 of them, and it
// sorts first. Matching on all of them is what names one style again.
const selectorFor = (classes: ReadonlyArray<string>) =>
  classes.map((name) => `.${name}`).join('')

const LABELLED: ReadonlyArray<{
  element: ReactElement
  name: string
  text: string
}> = [
  { element: <Checkbox>Label</Checkbox>, name: 'Checkbox', text: 'Label' },
  { element: <Switch>Label</Switch>, name: 'Switch', text: 'Label' },
  {
    // The group carries a label of its own, so the radio's is named
    // separately rather than matched by a pattern that finds both.
    element: (
      <RadioGroup label="Group">
        <Radio value="first">First item</Radio>
      </RadioGroup>
    ),
    name: 'Radio',
    text: 'First item',
  },
]

// Switch has no disc. Its track is 52 by 40 and carries the state layer
// itself, which is why that one style stayed with the component.
const DISCED: ReadonlyArray<{ element: ReactElement; name: string }> = [
  { element: <Checkbox>Label</Checkbox>, name: 'Checkbox' },
  {
    element: (
      <RadioGroup label="Group">
        <Radio value="first">First item</Radio>
      </RadioGroup>
    ),
    name: 'Radio',
  },
]

// A scheme whose body line is longer than Kanso's 20, which is what tells a
// centring derived from the line apart from one that happens to be half the
// disc under the default tokens. Its `kanso2xs` moves too, since a padding
// taken from the spacing scale would follow that rather than the line.
const longLineType = stylex.createTheme(typography, {
  tBodyLineHeight: '28px',
})
const longLineSpacing = stylex.createTheme(spacing, { kanso2xs: '3px' })

// Where the label's first line actually sits, read from a Range over its own
// text rather than inferred from the padding — so the assertion holds however
// the offset is produced, and does not quietly pass for a rule that moved the
// line some other way.
function firstLineOf(label: Element) {
  const range = document.createRange()
  range.selectNodeContents(label)
  const lines = range.getClientRects()
  if (lines.length === 0) {
    throw new Error('expected the label to draw a line box')
  }
  return lines[0]
}

// Narrow enough that the long label below wraps, hoisted so the element it
// styles keeps one identity across renders.
const WRAPPING_WIDTH = { width: '220px' }

// Narrower than any of the words below, so each has to break to fit.
const NARROW = { inlineSize: '160px' }

// Words with nowhere to break: an address, and one German compound.
const ADDRESS = 'firstname.lastname@organisation.example.com'
const COMPOUND = 'Unterstützungszeilenüberschrift'

// A line box's height comes from the font's own metrics, which rasterise
// differently between machines — the same assertion that read exactly 0 here
// read -0.5 on CI. Half a pixel is the rounding, and the drifts this guards
// against are 4px and 8px, so a sub-pixel tolerance separates them cleanly.
const SUBPIXEL = 1

function centringOf(container: HTMLElement, text: string) {
  // Found by the classes the shared disc compiles to rather than by its
  // height, so resizing the control does not quietly stop this finding it.
  const disc = container.querySelector(selectorFor(DISC))
  const label = [...container.querySelectorAll('span')].find(
    (span) => span.textContent === text,
  )
  if (!(disc instanceof HTMLElement) || label === undefined) {
    throw new Error('expected the row to draw a disc beside its label')
  }
  const discBox = disc.getBoundingClientRect()
  const line = firstLineOf(label)

  return line.top + line.height / 2 - (discBox.top + discBox.height / 2)
}

function missing(classes: ReadonlyArray<string>, element: Element) {
  const applied = new Set(element.classList)

  return classes.filter((name) => !applied.has(name))
}

// A checkbox at the width that makes a long label wrap, optionally under the
// theme whose body lines are longer.
function renderCheckbox(copy: string, themed: boolean) {
  const field = (
    <div style={WRAPPING_WIDTH}>
      <Checkbox>{copy}</Checkbox>
    </div>
  )

  return render(
    themed ? (
      <div {...stylex.props(longLineType, longLineSpacing)}>{field}</div>
    ) : (
      field
    ),
  )
}

describe('the shared control row', () => {
  it('compiles to classes at all', () => {
    // Empty lists would make every case below pass for the wrong reason,
    // since `filter` over nothing is empty.
    expect(FIELD.length).toBeGreaterThan(0)
    expect(LABEL.length).toBeGreaterThan(0)
    expect(DISC.length).toBeGreaterThan(0)
  })

  it.each(LABELLED)(
    'draws $name on the two-column grid',
    ({ element, text }) => {
      const view = render(element)
      const label = view.getByText(text)
      const field = label.closest(selectorFor(FIELD))
      if (!(field instanceof HTMLElement)) {
        throw new Error('expected the label to sit inside the grid')
      }

      expect(missing(FIELD, field)).toEqual([])
    },
  )

  it.each(LABELLED)(
    'gives $name the shared label',
    ({ element, name, text }) => {
      const view = render(element)

      expect(
        missing(name === 'Switch' ? WIDE_LABEL : LABEL, view.getByText(text)),
      ).toEqual([])
    },
  )

  it.each(DISCED)('gives $name the 40dp disc', ({ element }) => {
    const view = render(element)
    const disc = view.container.querySelector(selectorFor(DISC))
    if (!(disc instanceof HTMLElement)) {
      throw new Error('expected the control to draw the shared disc')
    }

    expect(missing(DISC, disc)).toEqual([])
  })

  // The control sits on the middle of its label's first line, which is what
  // a row of them reads along. The label's padding is what puts it there, so
  // the padding follows the line's height rather than the spacing scale.
  describe('the label beside the disc', () => {
    const SHORT = 'Label'
    const WRAPPING =
      'Label that wraps across two lines because it is long enough'

    it('centres a one-line label on the disc under a longer body line', () => {
      const view = renderCheckbox(SHORT, true)

      expect(Math.abs(centringOf(view.container, SHORT))).toBeLessThan(SUBPIXEL)
    })

    // The label that wraps is what separates a first-line centring from one
    // that centres the whole label: the second drops this line below the
    // disc, and does it under the default tokens too.
    it('centres a wrapping label by its first line', () => {
      for (const themed of [false, true]) {
        const view = renderCheckbox(WRAPPING, themed)

        expect(Math.abs(centringOf(view.container, WRAPPING))).toBeLessThan(
          SUBPIXEL,
        )
      }
    })

    it('leaves the default tokens where they were', () => {
      const view = renderCheckbox(SHORT, false)
      const label = view.getByText(SHORT)

      // Kanso's 20px body line, centred in the 40px layer.
      expect(getComputedStyle(label).paddingBlockStart).toBe('10px')
      expect(label.getBoundingClientRect().height).toBe(40)
    })
  })
})

// A label's column was a bare `1fr`, whose minimum is the longest word in
// it, so an unbroken word held the column at its own width and widened the
// page. The label, a description under it, and a group's own label and
// description all break such a word now.
// The label "I agree to the terms", with the terms a plain anchor, as rich
// text from a translation or markdown arrives.
function agreement() {
  return (
    <>
      I agree to the <a href="#terms">terms</a>
    </>
  )
}

const LINKED: ReadonlyArray<{
  element: ReactElement
  name: string
  role: 'checkbox' | 'radio' | 'switch'
}> = [
  {
    element: <Checkbox>{agreement()}</Checkbox>,
    name: 'Checkbox',
    role: 'checkbox',
  },
  { element: <Switch>{agreement()}</Switch>, name: 'Switch', role: 'switch' },
  {
    element: (
      <RadioGroup label="Group">
        <Radio value="first">{agreement()}</Radio>
      </RadioGroup>
    ),
    name: 'Radio',
    role: 'radio',
  },
]

function controlIn(view: ReturnType<typeof render>, role: string) {
  const control = view.getByRole(role)
  if (!(control instanceof HTMLInputElement)) {
    throw new Error(`expected the ${role} to be an input`)
  }
  return control
}

// A press as a mouse makes one, which is what React Aria reads a press from:
// a bare click is a virtual press to it.
function pressWithMouse(target: Element) {
  fireEvent.pointerDown(target, { button: 0, pointerType: 'mouse' })
  fireEvent.mouseDown(target, { button: 0 })
  fireEvent.pointerUp(target, { button: 0, pointerType: 'mouse' })
  fireEvent.mouseUp(target, { button: 0 })
  fireEvent.click(target, { button: 0 })
}

// A link in a native label is followed, and the control left alone. React
// Aria took a press in one as a press on the control: it toggled, and the
// link went nowhere.
describe('a link in the label', () => {
  afterEach(() => {
    history.replaceState(null, '', `${location.pathname}${location.search}`)
  })

  it.each(LINKED)(
    'is followed rather than toggling the $name',
    ({ element, role }) => {
      const view = render(element)
      const control = controlIn(view, role)

      pressWithMouse(view.getByRole('link', { name: 'terms' }))

      expect(location.hash).toBe('#terms')
      expect(control.checked).toBe(false)
    },
  )

  // Enter is the link's to act on: its default is left alone, and the click
  // a browser sends a link on Enter — one with no pointer behind it, which
  // React Aria reads as a virtual press — follows the link rather than
  // toggling the control.
  it.each(LINKED)(
    'follows the link on Enter in the $name',
    ({ element, role }) => {
      const view = render(element)
      const control = controlIn(view, role)
      const link = view.getByRole('link', { name: 'terms' })

      link.focus()
      const defaultLeft = fireEvent.keyDown(link, { key: 'Enter' })
      fireEvent.click(link, { detail: 0 })
      fireEvent.keyUp(link, { key: 'Enter' })

      expect(defaultLeft).toBe(true)
      expect(location.hash).toBe('#terms')
      expect(control.checked).toBe(false)
    },
  )

  // The library's own Link, which a label reaches for to keep its link on the
  // theme's roles. React Aria's link takes the press itself, so the box is
  // left alone even without the exception the control makes for a link; what
  // this pins is that the two together still follow the link.
  it('is followed rather than toggling the Checkbox when it is a Link', () => {
    const view = render(
      <Checkbox>
        I agree to the <Link href="#terms">terms</Link>
      </Checkbox>,
    )
    const control = controlIn(view, 'checkbox')

    pressWithMouse(view.getByRole('link', { name: 'terms' }))

    expect(location.hash).toBe('#terms')
    expect(control.checked).toBe(false)
  })

  it.each(LINKED)(
    'leaves the rest of the $name label toggling it',
    ({ element, role }) => {
      const view = render(element)
      const control = controlIn(view, role)

      pressWithMouse(view.getByText('I agree to the', { exact: false }))

      expect(control.checked).toBe(true)
    },
  )
})

describe('an unbroken word', () => {
  it.each([
    [
      'a checkbox',
      <Checkbox description={ADDRESS} key="checkbox">
        {COMPOUND}
      </Checkbox>,
    ],
    [
      'a switch',
      <Switch description={ADDRESS} key="switch">
        {COMPOUND}
      </Switch>,
    ],
    [
      'a radio group',
      <RadioGroup description={ADDRESS} key="radio" label={COMPOUND}>
        <Radio description={ADDRESS} value="first">
          {COMPOUND}
        </Radio>
      </RadioGroup>,
    ],
  ])('stays inside the room %s is given', (_what, element) => {
    const view = render(<div style={NARROW}>{element}</div>)
    const room = view.container.firstElementChild!

    expect(room.scrollWidth).toBeLessThanOrEqual(room.clientWidth)
    for (const text of view.getAllByText(
      new RegExp(`${COMPOUND}|${ADDRESS}`),
    )) {
      expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(
        room.getBoundingClientRect().right,
      )
    }
  })
})
