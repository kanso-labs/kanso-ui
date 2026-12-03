import { act, fireEvent, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import TextArea from '.'

// The box the control sits in: the element after the label.
function boxOf(label: HTMLElement) {
  const box = label.nextElementSibling
  if (!(box instanceof HTMLElement)) {
    throw new Error('expected the box to follow the label')
  }
  return box
}

// An icon a story or a call site would pass: sized in `em`, so it takes the
// slot's 20.
const ICON = <svg data-testid="icon" style={{ height: '1em', width: '1em' }} />
const OTHER_ICON = (
  <svg data-testid="other-icon" style={{ height: '1em', width: '1em' }} />
)

const THREE_LINES = 'First line.\nSecond line.\nThird line.'
const FIVE_LINES = `${THREE_LINES}\nFourth line.\nFifth line.`
// Long enough to break onto more lines than Kanso's 96px minimum holds,
// whichever font draws it: three lines fit inside that minimum, so a word
// that broke onto three would leave the box exactly as tall as an empty one.
const LONG_WORD = 'Supercalifragilisticexpialidocious'.repeat(8)
// A holder narrower than the word, so the word has to break to fit.
const NARROW = { inlineSize: '320px' }

// The box's height for a number of lines: Kanso's 12 above and below 20 a
// line, and the border's pixel either side — at least Kanso's 96.
function boxHeight(lines: number) {
  return Math.max(96, 1 + 12 + 20 * lines + 12 + 1)
}

function setup(props: Partial<Parameters<typeof TextArea>[0]> = {}) {
  const view = render(<TextArea label="Label" {...props} />)
  const label = view.getByText('Label', { selector: 'label' })
  return {
    ...view,
    box: boxOf(label),
    control: view.getByLabelText('Label'),
    label,
  }
}

describe('text area', () => {
  describe('labelling', () => {
    // getByLabelText resolves through the accessible name, so finding the
    // control this way is the association itself rather than a proxy for it.
    it('names a text area with its label', () => {
      const view = setup()
      expect(view.control.tagName).toBe('TEXTAREA')
      expect(view.getByRole('textbox')).toBe(view.control)
    })

    it('associates the description with the control', () => {
      const view = setup({ description: 'Supporting line' })
      expect(
        view.control.getAttribute('aria-describedby')?.split(' '),
      ).toContain(view.getByText('Supporting line').id)
    })

    it('marks the control invalid and associates the error', () => {
      const view = setup({ error: 'Enter a value.' })
      expect(view.control.getAttribute('aria-invalid')).toBe('true')
      expect(
        view.control.getAttribute('aria-describedby')?.split(' '),
      ).toContain(view.getByText('Enter a value.').closest('[id]')?.id)
    })

    // Kanso's label sits above the box whatever it holds.
    it('sits the label above the box, empty or not', () => {
      for (const defaultValue of ['', THREE_LINES]) {
        const view = setup({ defaultValue })
        expect(view.label.getBoundingClientRect().bottom).toBeLessThanOrEqual(
          view.box.getBoundingClientRect().top,
        )
        view.unmount()
      }
    })

    it('shows a placeholder while it is empty', () => {
      const view = setup({ placeholder: 'Placeholder' })
      expect(view.control.getAttribute('placeholder')).toBe('Placeholder')
    })
  })

  describe('size', () => {
    it('shows three rows by default, and the rows it is asked for', () => {
      const { box, control } = setup()
      expect(control).toHaveProperty('rows', 3)
      expect(box.getBoundingClientRect().height).toBe(boxHeight(3))

      const five = render(<TextArea label="Five" rows={5} />)
      expect(five.getByLabelText('Five')).toHaveProperty('rows', 5)
      expect(boxOf(five.getByText('Five')).getBoundingClientRect().height).toBe(
        boxHeight(5),
      )
    })

    it('grows with the text it holds, and with typing', () => {
      const { box, control } = setup({ defaultValue: FIVE_LINES })
      expect(box.getBoundingClientRect().height).toBe(boxHeight(5))

      act(() => {
        fireEvent.change(control, { target: { value: THREE_LINES } })
      })
      expect(box.getBoundingClientRect().height).toBe(boxHeight(3))

      act(() => {
        fireEvent.change(control, { target: { value: `${FIVE_LINES}\n` } })
      })
      expect(box.getBoundingClientRect().height).toBe(boxHeight(6))
    })

    // A pasted URL or ID has no space to break at. The replica that sizes the
    // grid wraps it, but a word's width is still the least the grid's column
    // will shrink to, so the column grew past the box to fit it and took the
    // page's width with it.
    it('wraps a long unbroken word inside its box', () => {
      const view = render(
        <div style={NARROW}>
          <TextArea defaultValue={LONG_WORD} label="Label" />
        </div>,
      )
      const control = view.getByLabelText('Label')
      const box = boxOf(view.getByText('Label', { selector: 'label' }))
      const holder = view.container.firstElementChild
      if (!(holder instanceof HTMLElement)) {
        throw new Error('expected the field to sit in the holder')
      }

      expect(box.getBoundingClientRect().right).toBeLessThanOrEqual(
        holder.getBoundingClientRect().right,
      )
      expect(control.getBoundingClientRect().right).toBeLessThanOrEqual(
        box.getBoundingClientRect().right,
      )
      // Wrapped rather than clipped: the word runs over more than one line.
      expect(box.getBoundingClientRect().height).toBeGreaterThan(boxHeight(3))
    })

    it('keeps its rows and scrolls when not growing', () => {
      const { box, control } = setup({
        autosize: false,
        defaultValue: FIVE_LINES,
      })
      expect(box.getBoundingClientRect().height).toBe(boxHeight(3))
      expect(control.scrollHeight).toBeGreaterThan(control.clientHeight)
      expect(getComputedStyle(control).overflowY).toBe('auto')
    })

    // Kanso's text area is at least 96 tall, whatever `rows` asks for.
    it("is at least Kanso's 96 with a single row", () => {
      const { box } = setup({ rows: 1 })
      expect(box.getBoundingClientRect().height).toBe(96)
    })

    // The box grows with its text, Kanso's 12 above and below it, with the
    // text inside it rather than running out through the border.
    it('grows the box with its text, 12 above and below it', () => {
      const { box, control } = setup({ defaultValue: FIVE_LINES })
      const room = () => {
        const outer = box.getBoundingClientRect()
        const inner = control.getBoundingClientRect()
        return {
          above: inner.top - outer.top,
          below: outer.bottom - inner.bottom,
          height: outer.height,
        }
      }
      expect(room()).toEqual({ above: 13, below: 13, height: boxHeight(5) })

      act(() => {
        fireEvent.change(control, { target: { value: `${FIVE_LINES}\n` } })
      })
      expect(room()).toEqual({ above: 13, below: 13, height: boxHeight(6) })
    })

    // Growing with its text, the field has nothing to drag; kept to its
    // rows, it lets the person drag it taller, as Kanso's text area does.
    it('draws a resize handle only when it does not grow', () => {
      const growing = setup()
      expect(getComputedStyle(growing.control).resize).toBe('none')
      growing.unmount()

      const kept = setup({ autosize: false })
      expect(getComputedStyle(kept.control).resize).toBe('vertical')
    })
  })

  describe('icons', () => {
    // TextField's measurements, from the same chrome: 20 icons 12 from the
    // box's outer edges, and the text 45 in, 13 past the leading one.
    it('draws the icons 12 from the edges and moves the text past the leading one', () => {
      const view = setup({ leadingIcon: ICON, trailingIcon: OTHER_ICON })
      const box = view.box.getBoundingClientRect()
      const leading = view.getByTestId('icon').getBoundingClientRect()
      const trailing = view.getByTestId('other-icon').getBoundingClientRect()
      expect(leading.width).toBe(20)
      expect(leading.left - box.left).toBe(12)
      expect(view.control.getBoundingClientRect().left - box.left).toBe(45)
      expect(box.right - trailing.right).toBe(12)
    })

    // Kanso's 14px of padding, inside the 1px border.
    it('keeps the text 15 in without icons', () => {
      const view = setup()
      const box = view.box.getBoundingClientRect()
      expect(view.control.getBoundingClientRect().left - box.left).toBe(15)
    })

    // The icons sit on the first line of text, where they stay as the box
    // grows, rather than drifting down its middle.
    it('keeps the icons on the first line as the box grows', () => {
      const view = setup({
        defaultValue: THREE_LINES,
        leadingIcon: ICON,
        trailingIcon: OTHER_ICON,
      })
      const offsets = () => {
        const box = view.box.getBoundingClientRect()
        return {
          leading:
            view.getByTestId('icon').getBoundingClientRect().top - box.top,
          trailing:
            view.getByTestId('other-icon').getBoundingClientRect().top -
            box.top,
        }
      }
      expect(offsets()).toEqual({ leading: 13, trailing: 13 })

      act(() => {
        fireEvent.change(view.control, { target: { value: FIVE_LINES } })
      })
      expect(offsets()).toEqual({ leading: 13, trailing: 13 })
    })
  })

  describe('value', () => {
    it('counts the characters against the limit', () => {
      const view = setup({
        characterCount: true,
        defaultValue: THREE_LINES,
        maxLength: 200,
      })
      expect(view.control.getAttribute('maxlength')).toBe('200')
      expect(view.getByText(`${THREE_LINES.length}/200`)).not.toBeNull()
    })

    it('accepts typing and reports the value', () => {
      const { control } = setup({ defaultValue: '' })
      fireEvent.change(control, { target: { value: THREE_LINES } })
      expect(control).toHaveProperty('value', THREE_LINES)
    })

    it('does not accept input when disabled', () => {
      const { control } = setup({ isDisabled: true })
      expect(control).toHaveProperty('disabled', true)
    })
  })
})
