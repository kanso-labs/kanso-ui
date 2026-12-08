import { render, within } from '@testing-library/react'
import { createRef } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import StepList from '.'
import { loadMessages } from '../../i18n'
import { I18nProvider } from '../../i18n/provider'

// Hoisted so it is one stable object per render rather than a fresh one,
// which is what react-perf's no-jsx-as-prop is after.
const PROBE_STYLE = { zIndex: 42 }
const BLOCK_TITLE = <p>First step</p>

// The numeral is the item's first child; the title and the line under it
// are the second.
function numeralOf(item: Element | null | undefined) {
  return item?.firstElementChild?.textContent
}

function setup(props: Partial<Parameters<typeof StepList>[0]> = {}) {
  const view = render(
    <StepList {...props}>
      <StepList.Item title="First step">First supporting line</StepList.Item>
      <StepList.Item title="Second step">Second supporting line</StepList.Item>
      <StepList.Item title="Third step" />
    </StepList>,
  )
  const list = view.getByRole('list')
  return { ...view, items: within(list).getAllByRole('listitem'), list }
}

// A component rendering a step, which the list skips like any other child
// that is not a `StepList.Item` itself.
function WrappedStep() {
  return <StepList.Item title="Wrapped step" />
}

describe('step list', () => {
  beforeAll(async () => {
    await loadMessages('ar-EG')
  })

  describe('structure', () => {
    it('is an ordered list of list items', () => {
      const { items, list } = setup()
      expect(list.tagName).toBe('OL')
      expect(items.map((item) => item.tagName)).toStrictEqual([
        'LI',
        'LI',
        'LI',
      ])
    })

    it('keeps its list role once its markers are gone', () => {
      const { list } = setup()
      expect(getComputedStyle(list).listStyleType).toBe('none')
      expect(list.getAttribute('role')).toBe('list')
    })

    it('puts each title beside its supporting line', () => {
      const { items } = setup()
      expect(items[0]?.textContent).toBe('1First stepFirst supporting line')
    })

    it('draws no supporting line for an item without one', () => {
      const { items } = setup()
      expect(items[2]?.lastElementChild?.childElementCount).toBe(1)
    })

    it('treats an empty string as no supporting line', () => {
      const { getByRole } = render(
        <StepList>
          <StepList.Item title="First step">{''}</StepList.Item>
        </StepList>,
      )
      expect(getByRole('listitem').lastElementChild?.childElementCount).toBe(1)
    })

    // The text column is <div>s, so a block element is a valid title.
    it('holds a block element as its title', () => {
      const { getByText } = render(
        <StepList>
          <StepList.Item title={BLOCK_TITLE} />
        </StepList>,
      )
      expect(getByText('First step').parentElement?.tagName).toBe('DIV')
    })
  })

  describe('numbering', () => {
    it('numbers the steps itself, in the order they are written', () => {
      const { items } = setup()
      expect(items.map(numeralOf)).toStrictEqual(['1', '2', '3'])
    })

    it('starts from `start`, and tells the list so', () => {
      const { items, list } = setup({ start: 4 })
      expect(items.map(numeralOf)).toStrictEqual(['4', '5', '6'])
      expect(list.getAttribute('start')).toBe('4')
    })

    // 0 is a start like any other, not a missing one.
    it('starts from 0', () => {
      const { items, list } = setup({ start: 0 })
      expect(items.map(numeralOf)).toStrictEqual(['0', '1', '2'])
      expect(list.getAttribute('start')).toBe('0')
    })

    it('starts from a negative number', () => {
      const { items, list } = setup({ start: -2 })
      expect(items.map(numeralOf)).toStrictEqual(['-2', '-1', '0'])
      expect(list.getAttribute('start')).toBe('-2')
    })

    it('truncates a fractional start', () => {
      const { items, list } = setup({ start: 1.5 })
      expect(items.map(numeralOf)).toStrictEqual(['1', '2', '3'])
      expect(list.getAttribute('start')).toBe('1')
    })

    it('numbers the steps inside a Fragment in turn', () => {
      const { getAllByRole } = render(
        <StepList>
          <StepList.Item title="First step" />
          <>
            <StepList.Item title="Second step" />
            <StepList.Item title="Third step" />
          </>
        </StepList>,
      )
      expect(getAllByRole('listitem').map(numeralOf)).toStrictEqual([
        '1',
        '2',
        '3',
      ])
    })

    // One test for every kind, since the warning is given once per page.
    it('skips a wrapper or any other child with a warning, leaving no gap', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { container, getAllByRole } = render(
        <StepList>
          <StepList.Item title="First step" />
          <WrappedStep />
          <div>Stray</div>
          plain text
          <StepList.Item title="Second step" />
        </StepList>,
      )
      expect(container.textContent).not.toContain('Stray')
      expect(container.textContent).not.toContain('Wrapped step')
      expect(container.querySelector('ol > :not(li)')).toBeNull()
      expect(getAllByRole('listitem').map(numeralOf)).toStrictEqual(['1', '2'])
      expect(warn).toHaveBeenCalledWith(
        expect.stringMatching(/StepList\.Items as its direct children/u),
      )
      warn.mockRestore()
    })

    it('skips what is not an element when counting', () => {
      const { getAllByRole } = render(
        <StepList>
          {null}
          <StepList.Item title="First step" />
          {false}
          <StepList.Item title="Second step" />
        </StepList>,
      )
      expect(getAllByRole('listitem').map(numeralOf)).toStrictEqual(['1', '2'])
    })

    it('writes the numerals in the digits of the locale', () => {
      const { getAllByRole } = render(
        <I18nProvider locale="ar-EG">
          <StepList start={9}>
            <StepList.Item title="First step" />
            <StepList.Item title="Second step" />
          </StepList>
        </I18nProvider>,
      )
      expect(getAllByRole('listitem').map(numeralOf)).toStrictEqual(['٩', '١٠'])
    })

    it('draws no numeral for an item outside a list, with a warning', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { getByText } = render(
        <ul>
          <StepList.Item title="First step" />
        </ul>,
      )
      const item = getByText('First step').closest('li')
      expect(numeralOf(item)).toBe('')
      expect(warn).toHaveBeenCalledWith(
        expect.stringMatching(/only inside a StepList/u),
      )
      warn.mockRestore()
    })
  })

  describe('styling', () => {
    it('puts the ref, className and style on the list', () => {
      const ref = createRef<HTMLOListElement>()
      const { list } = setup({
        className: 'probe',
        ref,
        style: PROBE_STYLE,
      })
      expect(ref.current).toBe(list)
      expect(list.classList).toContain('probe')
      expect(list.style.zIndex).toBe('42')
    })

    it('puts an item’s ref, className and style on its list item', () => {
      const ref = createRef<HTMLLIElement>()
      const { getByRole } = render(
        <StepList>
          <StepList.Item
            className="probe"
            ref={ref}
            style={PROBE_STYLE}
            title="First step"
          />
        </StepList>,
      )
      const item = getByRole('listitem')
      expect(ref.current).toBe(item)
      expect(item.classList).toContain('probe')
      expect(item.style.zIndex).toBe('42')
    })

    it('draws the numeral in a 32px circle', () => {
      const { items } = setup()
      const numeral = items[0]?.firstElementChild
      if (!numeral) throw new Error('the item has no numeral')
      const style = getComputedStyle(numeral)
      expect(style.inlineSize).toBe('32px')
      expect(style.blockSize).toBe('32px')
      expect(style.borderTopStyle).toBe('solid')
      // 1.5px, which Chromium snaps to whole device pixels at 1x, so this
      // asserts that a ring is drawn rather than its exact width.
      expect(Number.parseFloat(style.borderTopWidth)).toBeGreaterThan(0)
      // The full radius, so a ring a wide numeral widens draws a pill.
      expect(style.borderTopLeftRadius).toBe('999px')
    })

    it('widens the ring rather than spill a fourth digit over it', () => {
      const { items } = setup({ start: 1000 })
      const numeral = items[0]?.firstElementChild
      if (!numeral) throw new Error('the item has no numeral')
      expect(numeral.scrollWidth).toBeLessThanOrEqual(numeral.clientWidth)
    })
  })
})
