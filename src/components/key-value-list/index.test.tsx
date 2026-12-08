import * as stylex from '@stylexjs/stylex'
import { act, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { I18nProvider } from 'react-aria-components'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { KeyValueListItem, KeyValueListProps } from '.'

import KeyValueList from '.'
import {
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  SCHEMES,
} from '../../styles/contrast.testing'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'
import Tag from '../tag'

const widths = stylex.create({
  narrow: { inlineSize: '240px' },
  phone: { inlineSize: '343px' },
  wide: { inlineSize: '560px' },
})

const ITEMS: readonly KeyValueListItem[] = [
  { label: 'Access', value: 'Read and change' },
  {
    isFigure: true,
    label: 'Expires',
    tag: <Tag tone="caution">Expires in 9 days</Tag>,
    value: '2026-12-14',
  },
  { label: 'Last used', value: 'Today' },
  {
    copyValue: 'b7e1c04f9a2d',
    isFigure: true,
    label: 'Commit',
    value: 'b7e1c04f9a2d',
  },
]

const COPY_ONLY = [ITEMS[3]]

// What a reader's text-only zoom does to the list: its two type roles at
// twice their size, its lengths as they were.
const LARGER_TEXT = `
  :root {
    --kui-typography-t-figure-small-line-height: 36px;
    --kui-typography-t-figure-small-size: 26px;
    --kui-typography-t-label-line-height: 36px;
    --kui-typography-t-label-size: 26px;
  }
`

function definitionsOf(root: Element) {
  return [...root.querySelectorAll<HTMLElement>('dd')]
}

function enlargeText() {
  const sheet = document.createElement('style')
  sheet.textContent = LARGER_TEXT
  act(() => {
    document.head.append(sheet)
  })
  return () => {
    act(() => {
      sheet.remove()
    })
  }
}

function list(
  props: Partial<KeyValueListProps> = {},
  width: keyof typeof widths = 'wide',
) {
  return (
    <div {...stylex.props(widths[width])}>
      <KeyValueList
        aria-label="Token details"
        data-testid="list"
        items={ITEMS}
        {...props}
      />
    </div>
  )
}

function setup(
  props: Partial<KeyValueListProps> = {},
  width: keyof typeof widths = 'wide',
) {
  const view = render(list(props, width))
  return { ...view, root: view.getByTestId('list') }
}

function termsOf(root: Element) {
  return [...root.querySelectorAll<HTMLElement>('dt')]
}

// Where the first line of an element's text ends, read off its glyphs'
// boxes rather than the element's, which a taller sibling stretches.
function textBottomOf(element: Element) {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getClientRects()[0].bottom
}

describe('key value list', () => {
  describe('what a screen reader reads', () => {
    it('names the list as a group, and leaves the dl bare', () => {
      const { root } = setup()
      expect(screen.getByRole('group', { name: 'Token details' })).toBe(root)
      const dl = root.querySelector('dl')!
      expect(dl.getAttribute('aria-label')).toBeNull()
      expect(dl.getAttribute('role')).toBeNull()
    })

    it('names the group by aria-labelledby too', () => {
      render(
        <>
          <h2 id="heading">Build details</h2>
          <KeyValueList aria-labelledby="heading" items={COPY_ONLY} />
        </>,
      )
      expect(screen.getByRole('group', { name: 'Build details' })).toBeTruthy()
    })

    it('is no group without a name', () => {
      setup({ 'aria-label': undefined })
      expect(screen.queryByRole('group')).toBeNull()
    })

    it('reads each pair as its label, then its value', () => {
      setup()
      const terms = screen.getAllByRole('term')
      const definitions = screen.getAllByRole('definition')
      expect(terms).toHaveLength(4)
      expect(definitions).toHaveLength(4)
      expect(terms.map((term) => term.textContent)).toEqual([
        'Access',
        'Expires',
        'Last used',
        'Commit',
      ])
      // One element per pair, the label first.
      for (const [index, term] of terms.entries()) {
        const pair = term.parentElement!
        expect(pair.tagName).toBe('DIV')
        expect(pair.getAttribute('role')).toBeNull()
        expect([...pair.children]).toEqual([term, definitions[index]])
      }
    })

    it('reads a value with its tag', () => {
      setup()
      expect(screen.getAllByRole('definition')[1].textContent).toContain(
        '2026-12-14Expires in 9 days',
      )
    })

    it('names a Copy button with its pair’s label', () => {
      setup()
      const buttons = screen.getAllByRole('button')
      expect(buttons).toHaveLength(1)
      expect(screen.getByRole('button', { name: 'Copy Commit' })).toBe(
        buttons[0],
      )
    })

    it("names the Copy button in the locale's words", () => {
      render(
        <I18nProvider locale="de-DE">
          <KeyValueList items={COPY_ONLY} />
        </I18nProvider>,
      )
      expect(
        screen.getByRole('button', { name: 'Kopieren Commit' }),
      ).toBeTruthy()
    })

    it.each(['wide', 'narrow'] as const)('passes axe, %s', async (width) => {
      const { container } = setup({}, width)
      const { violations } = await axe.run(container)
      expect(violations).toEqual([])
    })
  })

  describe('copy', () => {
    let original: PropertyDescriptor | undefined
    let writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>

    beforeEach(() => {
      original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
      writeText = vi.fn<(text: string) => Promise<void>>(async () => {})
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      })
    })

    afterEach(() => {
      if (original === undefined) {
        // @ts-expect-error -- removing a property the platform normally owns
        delete navigator.clipboard
      } else {
        Object.defineProperty(navigator, 'clipboard', original)
      }
    })

    it('copies copyValue, confirms on the button and announces it', async () => {
      setup({ items: [{ ...ITEMS[3], value: 'b7e1c04' }] })
      const button = screen.getByRole('button', { name: 'Copy Commit' })
      await act(async () => {
        button.click()
        await Promise.resolve()
      })
      expect(writeText).toHaveBeenCalledWith('b7e1c04f9a2d')
      expect(screen.getByRole('button', { name: 'Copied Commit' })).toBe(button)
      expect(screen.getByRole('status').textContent).toBe('Copied')
    })

    it('draws no button for a pair without copyValue', () => {
      setup({ items: ITEMS.slice(0, 3) })
      expect(screen.queryAllByRole('button')).toHaveLength(0)
    })
  })

  describe('layout', () => {
    let restore: (() => void) | undefined

    afterEach(() => {
      restore?.()
      restore = undefined
    })

    it('sets each label beside its value on a wide list', () => {
      const { root } = setup()
      const terms = termsOf(root)
      const definitions = definitionsOf(root)
      expect(terms).toHaveLength(4)
      for (const [index, term] of terms.entries()) {
        const label = term.getBoundingClientRect()
        const value = definitions[index].getBoundingClientRect()
        expect(value.left).toBeGreaterThanOrEqual(label.right + 12)
        expect(Math.abs(value.top - label.top)).toBeLessThanOrEqual(8)
      }
    })

    it('lines every value up in one column, at least 96px in', () => {
      const { root } = setup()
      const lefts = definitionsOf(root).map(
        (value) => value.getBoundingClientRect().left,
      )
      expect(lefts).toHaveLength(4)
      expect(new Set(lefts).size).toBe(1)
      const start = root.getBoundingClientRect().left
      expect(lefts[0] - start).toBeGreaterThanOrEqual(96 + 12)
    })

    it('puts the pairs 4px apart and the columns 12px apart', () => {
      const { root } = setup({ items: ITEMS.slice(0, 1).concat(ITEMS[2]) })
      const [first, second] = termsOf(root).map((term) =>
        term.getBoundingClientRect(),
      )
      expect(second.top - first.bottom).toBe(4)
      const style = getComputedStyle(root.querySelector('dl')!)
      expect(style.columnGap).toBe('12px')
    })

    it('grows the label column to a long label, up to 40%', () => {
      const { root } = setup({
        items: [
          { label: 'Berechtigungsbereiche', value: 'Projekte' },
          { label: 'Zugriff', value: 'Lesen' },
        ],
      })
      const [term] = termsOf(root)
      const width = root.getBoundingClientRect().width
      const column = term.getBoundingClientRect().width
      expect(column).toBeGreaterThan(96)
      expect(column).toBeLessThanOrEqual(width * 0.4 + 1)
    })

    it('wraps a label wider than 40% rather than cutting it short', () => {
      const label = 'A label far wider than the share of the list it may take'
      const { root } = setup({ items: [{ label, value: 'Value' }] }, 'phone')
      const [term] = termsOf(root)
      expect(term.getBoundingClientRect().width).toBeLessThanOrEqual(
        root.getBoundingClientRect().width * 0.4 + 1,
      )
      expect(term.scrollWidth).toBeLessThanOrEqual(term.clientWidth + 1)
      expect(term.getBoundingClientRect().height).toBeGreaterThan(18)
    })

    it('wraps a long unbroken value rather than spilling out', () => {
      const { root } = setup(
        { items: [{ label: 'Commit', value: 'b7e1c04f9a2d'.repeat(8) }] },
        'phone',
      )
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
    })

    it('stacks each label above its value on a narrow list', () => {
      const { root } = setup({}, 'narrow')
      const terms = termsOf(root)
      const definitions = definitionsOf(root)
      expect(terms).toHaveLength(4)
      for (const [index, term] of terms.entries()) {
        const label = term.getBoundingClientRect()
        const value = definitions[index].getBoundingClientRect()
        expect(value.top).toBeGreaterThanOrEqual(label.bottom)
        expect(value.left).toBe(label.left)
      }
      // 12px between the pairs once they are stacked.
      const style = getComputedStyle(root.querySelector('dl')!)
      expect(style.rowGap).toBe('12px')
    })

    it('stacks at 200% text in a width it sets them beside at 100%', () => {
      const { root } = setup({}, 'phone')
      const [term] = termsOf(root)
      const [definition] = definitionsOf(root)
      expect(definition.getBoundingClientRect().top).toBeLessThan(
        term.getBoundingClientRect().bottom,
      )
      restore = enlargeText()
      expect(definition.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        term.getBoundingClientRect().bottom,
      )
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
    })

    it('wraps a value and its tag together', () => {
      const { root } = setup({ items: [ITEMS[1]] }, 'wide')
      const definition = definitionsOf(root)[0]
      const value = definition.querySelector('span > span')!
      const tag = value.nextElementSibling!
      // Beside each other with room, 8px apart.
      expect(
        tag.getBoundingClientRect().left - value.getBoundingClientRect().right,
      ).toBe(8)
    })

    // A Tag and a Copy button are taller than a line of the list's text, so
    // a value beside one sits lower in its row; its label follows it there.
    it.each([
      ['a tag', 1],
      ['a Copy button', 3],
    ])('keeps a label on its value line beside %s', (_name, index) => {
      const { root } = setup({ items: [ITEMS[index]] }, 'wide')
      const label = termsOf(root)[0]
      const value = definitionsOf(root)[0].querySelector('span > span')!
      expect(
        Math.abs(textBottomOf(label) - textBottomOf(value)),
      ).toBeLessThanOrEqual(1)
    })
  })

  describe('type', () => {
    it('sets labels in ink-muted and values in ink, at 13/18', () => {
      drawn(SCHEMES[0][1], list(), (root, { ink }) => {
        const [term] = termsOf(root)
        const [definition] = definitionsOf(root)
        const label = getComputedStyle(term)
        const value = getComputedStyle(definition)
        expect(value.color).toBe(ink)
        expect(label.color).not.toBe(ink)
        for (const style of [label, value]) {
          expect(style.fontSize).toBe('13px')
          expect(style.lineHeight).toBe('18px')
          expect(style.fontWeight).toBe('400')
        }
      })
    })

    it('sets a figure in the mono face with tabular figures', () => {
      const { root } = setup()
      const figure = definitionsOf(root)[1].querySelector('span > span')!
      const plain = definitionsOf(root)[0].querySelector('span > span')!
      const style = getComputedStyle(figure)
      expect(style.fontFamily).toContain('Mono')
      expect(style.fontVariantNumeric).toBe('tabular-nums')
      expect(getComputedStyle(plain).fontFamily).not.toContain('Mono')
    })
  })

  describe('right to left', () => {
    it('puts the labels at the right of their values', () => {
      render(
        <I18nProvider locale="ar-EG">
          <div dir="rtl">{list()}</div>
        </I18nProvider>,
      )
      const root = screen.getByTestId('list')
      const [term] = termsOf(root)
      const [definition] = definitionsOf(root)
      expect(term.getBoundingClientRect().left).toBeGreaterThan(
        definition.getBoundingClientRect().right,
      )
    })

    it('puts the Copy button at the left end of its value', () => {
      render(
        <I18nProvider locale="ar-EG">
          <div dir="rtl">{list()}</div>
        </I18nProvider>,
      )
      const button = screen.getByRole('button')
      const value = definitionsOf(screen.getByTestId('list'))[3]
        .firstElementChild!
      expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(
        value.getBoundingClientRect().left,
      )
    })
  })

  describe('forced colours', () => {
    it('leaves its text to the system colours', () => {
      const { root } = setup()
      const marks = [...termsOf(root), ...definitionsOf(root)]
      expect(marks).toHaveLength(8)
      for (const mark of marks) {
        expect(getComputedStyle(mark).forcedColorAdjust).toBe('auto')
        expect(declarationsHeld(mark, 'forced-colors: active').size).toBe(0)
      }
    })
  })

  describe('reduced motion', () => {
    it('moves nothing, so has nothing to stop', () => {
      const { root } = setup()
      for (const element of [root, ...termsOf(root), ...definitionsOf(root)]) {
        expect(getComputedStyle(element).transitionDuration).toBe('0s')
        expect(reducedMotionOf(element, 'transition-duration').reduced).toBe(
          undefined,
        )
      }
    })
  })
})

// Every label at 4.5:1 and every value at 4.5:1, on the two grounds a list
// sits on, in every scheme the library is shown in. The labels and values
// are counted before they are read, so a list that stopped drawing them
// fails rather than passing on an empty list.
describe.each([...SCHEMES, ...DEMO_SCHEMES])(
  'a key value list in %s',
  (_n, scheme) => {
    it('sets its words readable on the page and in a card', () => {
      drawn(scheme, list(), (root, { paper, surface }) => {
        const terms = termsOf(root)
        const values = definitionsOf(root).map((definition) =>
          definition.querySelector('span > span')!,
        )
        expect(terms).toHaveLength(4)
        expect(values).toHaveLength(4)
        const colours = [...terms, ...values].map(
          (word) => getComputedStyle(word).color,
        )
        expect(colours).toHaveLength(8)
        for (const ground of [paper, surface]) {
          for (const colour of colours) {
            expect(contrastOf(colour, ground)).toBeGreaterThanOrEqual(4.5)
          }
        }
      })
    })
  },
)
