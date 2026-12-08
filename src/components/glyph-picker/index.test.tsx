import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import axe from 'axe-core'
import { I18nProvider } from 'react-aria-components'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import GlyphPicker from '.'
import {
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  drawnAsync,
  SCHEMES,
} from '../../styles/contrast.testing'
import { declarationsHeld } from '../../styles/stylesheet.testing'

const FORCED = 'forced-colors: active'

const styles = stylex.create({
  // Three cells to a row: 3 × 48px and two 8px gaps.
  three: { inlineSize: '160px' },
})

function Glyph() {
  return (
    <svg fill="currentColor" viewBox="0 0 24 24">
      <path d="M4 4h16v16H4z" />
    </svg>
  )
}

// Cells a test disables, as stable lists.
const FIFTH = ['Fifth']
const FIRST = ['First']
const EDGES = ['Fifth', 'Seventh', 'First']
const NONE: string[] = []

const LABELS = [
  'First',
  'Second',
  'Third',
  'Fourth',
  'Fifth',
  'Sixth',
  'Seventh',
]

function cellOf(view: ReturnType<typeof render>, name: string) {
  return view.getByRole('radio', { name }).closest('label')!
}

function checked(view: ReturnType<typeof render>) {
  return view
    .getAllByRole('radio')
    .filter((radio) => radio instanceof HTMLInputElement && radio.checked)
    .map((radio) => radio.getAttribute('aria-label'))
}

function Picker({
  disabled = NONE,
  ...props
}: Partial<Parameters<typeof GlyphPicker>[0]> & { disabled?: string[] }) {
  return (
    <GlyphPicker aria-label="Glyph" {...stylex.props(styles.three)} {...props}>
      {LABELS.map((label) => (
        <GlyphPicker.Item
          isDisabled={disabled.includes(label)}
          key={label}
          label={label}
          value={label.toLowerCase()}
        >
          <Glyph />
        </GlyphPicker.Item>
      ))}
    </GlyphPicker>
  )
}

function rtl(children: ReactNode) {
  return (
    <I18nProvider locale="ar-EG">
      <div dir="rtl">{children}</div>
    </I18nProvider>
  )
}

describe('glyph picker', () => {
  describe('semantics', () => {
    it('is a radio group of named radios', () => {
      const view = render(<Picker defaultValue="second" />)
      expect(
        view.getByRole('radiogroup', { name: 'Glyph' }),
      ).toBeInTheDocument()
      expect(
        view
          .getAllByRole('radio')
          .map((radio) => radio.getAttribute('aria-label')),
      ).toEqual(LABELS)
      expect(checked(view)).toEqual(['Second'])
    })

    it('keeps the glyph from assistive technology', () => {
      const view = render(<Picker />)
      const glyph = view.container.querySelector('svg')!
      expect(glyph.closest('[aria-hidden="true"]')).not.toBeNull()
    })

    it('finds nothing for axe to report', async () => {
      const view = render(<Picker defaultValue="second" disabled={FIFTH} />)
      const results = await axe.run(view.container)
      expect(results.violations).toEqual([])
    })
  })

  describe('keyboard', () => {
    it('enters on the chosen cell and leaves in one stop', async () => {
      const view = render(
        <>
          <button type="button">Before</button>
          <Picker defaultValue="fifth" />
          <button type="button">After</button>
        </>,
      )
      view.getByRole('button', { name: 'Before' }).focus()
      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(
        view.getByRole('radio', { name: 'Fifth' }),
      )
      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'After' }),
      )
    })

    it('moves and chooses along the row, wrapping at the ends', async () => {
      const onChange = vi.fn<(value: null | string) => void>()
      const view = render(<Picker defaultValue="first" onChange={onChange} />)
      view.getByRole('radio', { name: 'First' }).focus()
      await userEvent.keyboard('{ArrowRight}')
      expect(checked(view)).toEqual(['Second'])
      expect(onChange).toHaveBeenLastCalledWith('second')
      await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
      expect(checked(view)).toEqual(['Seventh'])
    })

    it('keeps the column on Up and Down, and stays at the edges', async () => {
      const view = render(<Picker defaultValue="second" />)
      view.getByRole('radio', { name: 'Second' }).focus()
      await userEvent.keyboard('{ArrowDown}')
      expect(checked(view)).toEqual(['Fifth'])
      await userEvent.keyboard('{ArrowDown}')
      // The third row holds one cell, Seventh, under the first column, so
      // the nearest cell below Fifth is it.
      expect(checked(view)).toEqual(['Seventh'])
      await userEvent.keyboard('{ArrowDown}')
      expect(checked(view)).toEqual(['Seventh'])
      await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}')
      expect(checked(view)).toEqual(['First'])
      expect(document.activeElement).toBe(
        view.getByRole('radio', { name: 'First' }),
      )
    })

    it('goes to the ends on Home and End', async () => {
      const view = render(<Picker defaultValue="third" />)
      view.getByRole('radio', { name: 'Third' }).focus()
      await userEvent.keyboard('{End}')
      expect(checked(view)).toEqual(['Seventh'])
      await userEvent.keyboard('{Home}')
      expect(checked(view)).toEqual(['First'])
    })

    it('skips a disabled cell', async () => {
      const view = render(<Picker defaultValue="second" disabled={EDGES} />)
      view.getByRole('radio', { name: 'Second' }).focus()
      await userEvent.keyboard('{ArrowDown}')
      // Fifth is out, so the row below offers Fourth and Sixth, equally near,
      // and the first in reading order wins.
      expect(checked(view)).toEqual(['Fourth'])
      await userEvent.keyboard('{Home}')
      expect(checked(view)).toEqual(['Second'])
      await userEvent.keyboard('{End}')
      expect(checked(view)).toEqual(['Sixth'])
    })

    it('moves but chooses nothing in a read-only group', async () => {
      const onChange = vi.fn<(value: null | string) => void>()
      const view = render(
        <Picker defaultValue="second" isReadOnly onChange={onChange} />,
      )
      view.getByRole('radio', { name: 'Second' }).focus()
      await userEvent.keyboard('{ArrowDown}')
      expect(document.activeElement).toBe(
        view.getByRole('radio', { name: 'Fifth' }),
      )
      await userEvent.keyboard('{End}')
      expect(document.activeElement).toBe(
        view.getByRole('radio', { name: 'Seventh' }),
      )
      expect(checked(view)).toEqual(['Second'])
      expect(onChange).not.toHaveBeenCalled()
    })

    it('moves with Shift held as with the plain key', async () => {
      const view = render(<Picker defaultValue="second" />)
      view.getByRole('radio', { name: 'Second' }).focus()
      await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}')
      expect(checked(view)).toEqual(['Fifth'])
      await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}')
      expect(checked(view)).toEqual(['Second'])
      await userEvent.keyboard('{Shift>}{End}{/Shift}')
      expect(checked(view)).toEqual(['Seventh'])
      await userEvent.keyboard('{Shift>}{Home}{/Shift}')
      expect(checked(view)).toEqual(['First'])
    })

    it('follows what is drawn in right to left', async () => {
      const view = render(rtl(<Picker defaultValue="second" />))
      const first = cellOf(view, 'First').getBoundingClientRect()
      const second = cellOf(view, 'Second').getBoundingClientRect()
      expect(second.right).toBeLessThan(first.left + 1)
      view.getByRole('radio', { name: 'Second' }).focus()
      // Left is toward the inline end in right to left: the next cell.
      await userEvent.keyboard('{ArrowLeft}')
      expect(checked(view)).toEqual(['Third'])
      await userEvent.keyboard('{ArrowDown}')
      expect(checked(view)).toEqual(['Sixth'])
    })
  })

  describe('appearance', () => {
    it('draws 48px cells with 12px corners, 8px apart, and a 24px glyph', () => {
      const view = render(<Picker />)
      const cell = cellOf(view, 'First')
      const box = cell.getBoundingClientRect()
      expect([box.width, box.height]).toEqual([48, 48])
      expect(getComputedStyle(cell).borderTopLeftRadius).toBe('12px')
      const next = cellOf(view, 'Second').getBoundingClientRect()
      expect(next.left - box.right).toBe(8)
      const glyph = cell
        .querySelector('[aria-hidden="true"]')!
        .getBoundingClientRect()
      expect([glyph.width, glyph.height]).toEqual([24, 24])
    })

    it('draws an icon sized in em at 24px', () => {
      const view = render(
        <GlyphPicker aria-label="Glyph">
          <GlyphPicker.Item label="First" value="first">
            <svg height="1em" viewBox="0 0 24 24" width="1em" />
          </GlyphPicker.Item>
        </GlyphPicker>,
      )
      const box = view.container.querySelector('svg')!.getBoundingClientRect()
      expect([box.width, box.height]).toEqual([24, 24])
    })

    it('draws the choice as a 2px ring inside the edge and no fill', () => {
      const view = render(<Picker defaultValue="second" />)
      const chosen = getComputedStyle(cellOf(view, 'Second'))
      const other = getComputedStyle(cellOf(view, 'First'))
      expect(chosen.borderTopWidth).toBe('2px')
      expect(chosen.borderTopStyle).toBe('solid')
      expect(chosen.borderTopColor).toBe(chosen.color)
      expect(other.borderTopColor).toBe('rgba(0, 0, 0, 0)')
      expect(chosen.backgroundColor).toBe(other.backgroundColor)
      expect(chosen.color).toBe(other.color)
    })

    it('rings a cell focused from the keyboard, 2px outside its edge', async () => {
      const view = render(
        <>
          <button type="button">Before</button>
          <Picker defaultValue="second" />
        </>,
      )
      view.getByRole('button', { name: 'Before' }).focus()
      await userEvent.keyboard('{Tab}')
      const style = getComputedStyle(cellOf(view, 'Second'))
      expect(style.outlineStyle).toBe('solid')
      expect(style.outlineWidth).toBe('2px')
      expect(style.outlineOffset).toBe('2px')
      // The choice ring stays beside it.
      expect(style.borderTopWidth).toBe('2px')
    })

    it('fades a disabled glyph', () => {
      const view = render(<Picker disabled={FIRST} />)
      expect(getComputedStyle(cellOf(view, 'First')).color).not.toBe(
        getComputedStyle(cellOf(view, 'Second')).color,
      )
    })
  })

  describe('forced colours', () => {
    it('draws in system colours', () => {
      const view = render(<Picker defaultValue="second" disabled={FIRST} />)
      const chosen = declarationsHeld(cellOf(view, 'Second'), FORCED)
      expect(chosen.get('border-top-color')?.toLowerCase()).toBe('canvastext')
      expect(chosen.get('color')?.toLowerCase()).toBe('canvastext')
      expect(
        declarationsHeld(cellOf(view, 'First'), FORCED)
          .get('color')
          ?.toLowerCase(),
      ).toBe('graytext')
    })
  })
})

// Read off what is drawn: the glyph and the choice ring 3:1 on the paper and
// the surface a picker sits on, in the library's schemes and the demo ones
// the showcase draws it under.
describe.each([...SCHEMES, ...DEMO_SCHEMES])(
  'a glyph picker in %s',
  (_name, scheme) => {
    it('draws the glyph and the ring apart from the ground', () => {
      drawn(
        scheme,
        <Picker defaultValue="second" />,
        (root, { paper, surface }) => {
          const chosen = getComputedStyle(
            root.querySelector('input[value="second"]')!.closest('label')!,
          )
          for (const ground of [paper, surface]) {
            expect(contrastOf(chosen.color, ground)).toBeGreaterThanOrEqual(3)
            expect(
              contrastOf(chosen.borderTopColor, ground),
            ).toBeGreaterThanOrEqual(3)
          }
        },
      )
    })

    it('draws the focus ring apart from the paper', async () => {
      await drawnAsync(
        scheme,
        <Picker defaultValue="second" />,
        async (root, { paper }) => {
          root.querySelector<HTMLInputElement>('input[value="second"]')!.focus()
          await userEvent.keyboard('{ArrowRight}')
          const style = getComputedStyle(
            root.querySelector('input[value="third"]')!.closest('label')!,
          )
          expect(style.outlineStyle).toBe('solid')
          expect(contrastOf(style.outlineColor, paper)).toBeGreaterThanOrEqual(
            3,
          )
        },
      )
    })
  },
)
