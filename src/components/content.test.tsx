import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import {
  composite,
  contrastOf,
  drawn,
  drawnAsync,
  SCHEMES,
  settle,
} from '../styles/contrast.testing'
import { declarationsHeld, rulesReaching } from '../styles/stylesheet.testing'
import Avatar from './avatar'
import Badge from './badge'
import Card from './card'
import List from './list'
import ListItem from './list-item'
import Separator from './separator'
import Table from './table'

// The content family on Kanso — Avatar, Badge, Card, Separator, ListItem,
// List and Table — read off what the browser draws, in every scheme the
// library is shown in. Five things are held here:
//
// - the colour pairs, 4.5:1 for text against what it sits on and 3:1 for a
//   boundary and an indicator, as WCAG 2.2 AA asks, with each state layer
//   composited over the ground it is drawn on;
// - the targets, 24px at least;
// - the names: an avatar's, a badge's count told in words, a table's caption
//   and headers, a row's action, and the now line read as text;
// - forced colours, which keeps every boundary and selected row;
// - and the deprecated values, which keep drawing and say so once in
//   development.

afterEach(() => {
  vi.restoreAllMocks()
})

function focusByKeyboard(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  act(() => {
    element.focus()
  })
  expect(element.matches(':focus-visible')).toBe(true)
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

/**
 * The colour a state layer lays over `element`: the first colour of its
 * `background-image`, which is where the library draws a layer so it
 * composes with a fill rather than replacing it.
 */
function layerOf(element: Element) {
  const image = settle(element).backgroundImage
  const colour = /color\(srgb[^)]*\)|rgba?\([^)]*\)/u.exec(image)?.[0]
  if (colour === undefined) {
    throw new Error(`expected a state layer, got ${image}`)
  }
  return colour
}

function textOn(element: Element, ground: string) {
  return contrastOf(getComputedStyle(element).color, ground)
}

/** What `element` looks like under its layer: the layer over its ground. */
function underLayer(element: Element, paper: string) {
  return composite(layerOf(element), groundOf(element, paper))
}

const ROWS = (
  <>
    <List.Item id="first" supporting="Supporting line" trailing="01">
      First item
    </List.Item>
    <List.Item id="second" supporting="Supporting line" trailing="02">
      Second item
    </List.Item>
  </>
)

const SELECTED = ['first']

function table(props: { caption?: string; selection?: boolean } = {}) {
  return (
    <Table
      caption={props.caption}
      defaultSelectedKeys={props.selection === true ? SELECTED : undefined}
      selectionMode={props.selection === true ? 'multiple' : 'none'}
    >
      <Table.Header>
        {props.selection === true ? (
          <Table.Column id="colSelect" selection />
        ) : null}
        <Table.Column id="colName" isRowHeader>
          Label
        </Table.Column>
        <Table.Column align="end" allowsSorting id="colValue">
          Value
        </Table.Column>
      </Table.Header>
      <Table.Body>
        <Table.Row id="first">
          {props.selection === true ? <Table.Cell selection /> : null}
          <Table.Cell>First item</Table.Cell>
          <Table.Cell align="end">01</Table.Cell>
        </Table.Row>
        <Table.Row id="second">
          {props.selection === true ? <Table.Cell selection /> : null}
          <Table.Cell>Second item</Table.Cell>
          <Table.Cell align="end">02</Table.Cell>
        </Table.Row>
      </Table.Body>
    </Table>
  )
}

describe.each(SCHEMES)('the content family in %s', (_name, scheme) => {
  describe('Avatar', () => {
    it.each(['neutral', 'ink', 'accent'] as const)(
      'draws the initials at 4.5:1 on the %s tone',
      (tone) => {
        drawn(scheme, <Avatar name="Ada Lovelace" tone={tone} />, (root) => {
          const avatar = root.firstElementChild!
          const fill = getComputedStyle(avatar).backgroundColor
          expect(textOn(avatar, fill)).toBeGreaterThanOrEqual(4.5)
        })
      },
    )
  })

  describe('Badge', () => {
    it('draws the count at 4.5:1 and its mark at 3:1 on the paper', () => {
      drawn(scheme, <Badge count={3} label="3 left" />, (root, probes) => {
        const mark = root.querySelector('[data-count]')!
        const fill = getComputedStyle(mark).backgroundColor
        expect(textOn(mark, fill)).toBeGreaterThanOrEqual(4.5)
        expect(contrastOf(fill, probes.paper)).toBeGreaterThanOrEqual(3)
      })
    })

    it('draws the dot at 3:1 on the paper', () => {
      drawn(scheme, <Badge />, (root, probes) => {
        const mark = root.querySelector('[aria-hidden="true"]')!
        expect(
          contrastOf(getComputedStyle(mark).backgroundColor, probes.paper),
        ).toBeGreaterThanOrEqual(3)
      })
    })
  })

  describe('Card', () => {
    it.each(['elevated', 'outlined'] as const)(
      'draws ink at 4.5:1 on the %s card',
      (variant) => {
        drawn(
          scheme,
          <Card variant={variant}>
            <span>Headline</span>
          </Card>,
          (root, probes) => {
            const card = root.firstElementChild!
            expect(
              textOn(card.firstElementChild!, groundOf(card, probes.paper)),
            ).toBeGreaterThanOrEqual(4.5)
          },
        )
      },
    )

    it("draws a pressable flat card's border at 3:1 on the paper", () => {
      drawn(
        scheme,
        <Card interactive variant="outlined">
          Headline
        </Card>,
        (root, probes) => {
          const card = root.querySelector('button')!
          expect(
            contrastOf(getComputedStyle(card).borderTopColor, probes.paper),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    })

    it('rings a focused card at 3:1 and keeps its text at 4.5:1', () => {
      drawn(
        scheme,
        <Card interactive>
          <span>Headline</span>
        </Card>,
        (root, probes) => {
          const card = root.querySelector('button')!
          focusByKeyboard(card)
          expect(
            contrastOf(getComputedStyle(card).outlineColor, probes.paper),
          ).toBeGreaterThanOrEqual(3)
          const ground = underLayer(card, probes.paper)
          expect(
            textOn(card.querySelector('span span')!, ground),
          ).toBeGreaterThanOrEqual(4.5)
        },
      )
    })

    it('keeps its text at 4.5:1 under the hover layer', async () => {
      await drawnAsync(
        scheme,
        <Card interactive>
          <span>Headline</span>
        </Card>,
        async (root, probes) => {
          const card = root.querySelector('button')!
          await userEvent.hover(card)
          const ground = underLayer(card, probes.paper)
          expect(
            textOn(card.querySelector('span span')!, ground),
          ).toBeGreaterThanOrEqual(4.5)
          await userEvent.unhover(card)
        },
      )
    })
  })

  describe('Separator', () => {
    it("draws the now line's label at 4.5:1 and its rule at 3:1", () => {
      drawn(scheme, <Separator label="Now · 14:32" />, (root, probes) => {
        const label = screen.getByText('Now · 14:32')
        const pill = label.parentElement!
        expect(
          textOn(label, getComputedStyle(pill).backgroundColor),
        ).toBeGreaterThanOrEqual(4.5)
        const rule = root.querySelector('[aria-hidden="true"]')!
        expect(
          contrastOf(getComputedStyle(rule).backgroundColor, probes.paper),
        ).toBeGreaterThanOrEqual(3)
      })
    })
  })

  describe('ListItem', () => {
    it('draws the title and the meta line at 4.5:1', () => {
      drawn(
        scheme,
        <ListItem supporting="Supporting line" trailing="01">
          Headline
        </ListItem>,
        (_root, probes) => {
          for (const text of ['Headline', 'Supporting line', '01']) {
            const element = screen.getByText(text)
            expect(
              textOn(element, groundOf(element, probes.paper)),
            ).toBeGreaterThanOrEqual(4.5)
          }
        },
      )
    })

    it('rings a focused row at 3:1 and keeps its meta line at 4.5:1', () => {
      drawn(
        scheme,
        <ListItem interactive supporting="Supporting line">
          Headline
        </ListItem>,
        (_root, probes) => {
          const row = screen.getByRole('button')
          focusByKeyboard(row)
          // The ring is drawn inside the row, on its fill under the focus
          // layer, so that is what it is read against.
          const ground = underLayer(row, probes.paper)
          expect(
            contrastOf(getComputedStyle(row).outlineColor, ground),
          ).toBeGreaterThanOrEqual(3)
          expect(
            textOn(screen.getByText('Supporting line'), ground),
          ).toBeGreaterThanOrEqual(4.5)
        },
      )
    })

    it('keeps its meta line at 4.5:1 under the hover layer', async () => {
      await drawnAsync(
        scheme,
        <ListItem interactive supporting="Supporting line">
          Headline
        </ListItem>,
        async (_root, probes) => {
          const row = screen.getByRole('button')
          await userEvent.hover(row)
          const ground = underLayer(row, probes.paper)
          expect(
            textOn(screen.getByText('Supporting line'), ground),
          ).toBeGreaterThanOrEqual(4.5)
          await userEvent.unhover(row)
        },
      )
    })
  })

  describe('List', () => {
    it('draws a selected row at 4.5:1 with its title semibold', () => {
      drawn(
        scheme,
        <List
          aria-label="Label"
          defaultSelectedKeys={SELECTED}
          selectionMode="multiple"
        >
          {ROWS}
        </List>,
        (_root, probes) => {
          const [row] = screen.getAllByRole('row')
          const fill = groundOf(row, probes.paper)
          for (const element of [
            screen.getByText('First item'),
            screen.getAllByText('Supporting line')[0],
          ]) {
            expect(textOn(element, fill)).toBeGreaterThanOrEqual(4.5)
          }
          expect(
            getComputedStyle(screen.getByText('First item')).fontWeight,
          ).toBe('600')
        },
      )
    })

    it.each([
      [
        'hovered',
        (row: Element) => {
          fireEvent.pointerOver(row, { pointerType: 'mouse' })
        },
      ],
      [
        'pressed by a key',
        (row: Element) => {
          fireEvent.keyDown(row, { key: ' ' })
        },
      ],
    ])('keeps a selected row at 4.5:1 under its %s layer', (_case, enter) => {
      // Single selection that cannot be emptied, so the key's press leaves
      // the row selected rather than toggling it off before the read.
      drawn(
        scheme,
        <List
          aria-label="Label"
          defaultSelectedKeys={SELECTED}
          disallowEmptySelection
          selectionMode="single"
        >
          {ROWS}
        </List>,
        (_root, probes) => {
          const [row] = screen.getAllByRole('row')
          act(() => {
            row.focus()
            enter(row)
          })
          expect(row.getAttribute('aria-selected')).toBe('true')
          const ground = underLayer(row, probes.paper)
          expect(
            textOn(screen.getAllByText('Supporting line')[0], ground),
          ).toBeGreaterThanOrEqual(4.5)
        },
      )
    })
  })

  describe('rings on a selected row', () => {
    it('rings a selected, focused List row at 3:1 on its own fill', () => {
      drawn(
        scheme,
        <List
          aria-label="Label"
          defaultSelectedKeys={SELECTED}
          selectionMode="multiple"
        >
          {ROWS}
        </List>,
        (_root, probes) => {
          const [row] = screen.getAllByRole('row')
          focusByKeyboard(row)
          expect(row.getAttribute('aria-selected')).toBe('true')
          expect(getComputedStyle(row).outlineStyle).toBe('solid')
          expect(
            contrastOf(
              getComputedStyle(row).outlineColor,
              underLayer(row, probes.paper),
            ),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    })

    it('rings a selected, focused Table row at 3:1 on its own fill', () => {
      drawn(scheme, table({ selection: true }), (_root, probes) => {
        const row = screen.getAllByRole('row')[1]
        focusByKeyboard(row)
        expect(row.getAttribute('aria-selected')).toBe('true')
        expect(getComputedStyle(row).outlineStyle).toBe('solid')
        expect(
          contrastOf(
            getComputedStyle(row).outlineColor,
            underLayer(row, probes.paper),
          ),
        ).toBeGreaterThanOrEqual(3)
      })
    })
  })

  describe('Table', () => {
    it('draws the header, the cells and the caption at 4.5:1', () => {
      drawn(scheme, table({ caption: 'Headline' }), (_root, probes) => {
        for (const text of ['Headline', 'Label', 'First item', '01']) {
          const element = screen.getByText(text)
          expect(
            textOn(element, groundOf(element, probes.paper)),
          ).toBeGreaterThanOrEqual(4.5)
        }
      })
    })

    it('draws a selected row at 4.5:1', () => {
      drawn(scheme, table({ selection: true }), (_root, probes) => {
        const cell = screen.getByText('First item')
        expect(
          textOn(cell, groundOf(cell, probes.paper)),
        ).toBeGreaterThanOrEqual(4.5)
      })
    })

    it('keeps a selected row at 4.5:1 under its hover layer', () => {
      drawn(scheme, table({ selection: true }), (_root, probes) => {
        const row = screen.getByText('First item').closest('tr')!
        act(() => {
          fireEvent.pointerOver(row, { pointerType: 'mouse' })
        })
        const ground = underLayer(row, probes.paper)
        expect(
          textOn(screen.getByText('First item'), ground),
        ).toBeGreaterThanOrEqual(4.5)
      })
    })

    it('keeps a presenting row at 4.5:1 under its hover fill', async () => {
      await drawnAsync(scheme, table(), async (_root, probes) => {
        const cell = screen.getByText('First item')
        const row = cell.closest('tr')!
        const rest = getComputedStyle(row).backgroundColor
        await userEvent.hover(cell)
        const fill = groundOf(row, probes.paper)
        expect(getComputedStyle(row).backgroundColor).not.toBe(rest)
        expect(textOn(cell, fill)).toBeGreaterThanOrEqual(4.5)
        await userEvent.unhover(cell)
      })
    })

    it("keeps a sortable header's name at 4.5:1 under its hover layer", () => {
      drawn(scheme, table(), (_root, probes) => {
        const header = screen.getByRole('columnheader', { name: 'Value' })
        act(() => {
          fireEvent.pointerOver(header, { pointerType: 'mouse' })
        })
        const layer = settle(header).backgroundColor
        const ground = composite(layer, probes.paper)
        expect(textOn(header, ground)).toBeGreaterThanOrEqual(4.5)
      })
    })
  })
})

describe('the content family', () => {
  describe('names', () => {
    it("names an avatar by the person's name, and hides a decorative one", () => {
      render(
        <>
          <Avatar name="Ada Lovelace" />
          <Avatar decorative name="Grace Hopper" />
        </>,
      )
      expect(screen.getByRole('img', { name: 'Ada Lovelace' })).toBeTruthy()
      expect(screen.queryByRole('img', { name: 'Grace Hopper' })).toBeNull()
    })

    it("tells a standing badge's count in words, and hides the mark", () => {
      const view = render(
        <p>
          Tasks <Badge count={3} label="3 left" />
        </p>,
      )
      const paragraph = view.container.querySelector('p')!
      expect(paragraph.textContent).toContain('3 left')
      expect(
        view.container
          .querySelector('[data-count]')!
          .getAttribute('aria-hidden'),
      ).toBe('true')
    })

    it('names a table by its caption and its columns by their headers', () => {
      render(table({ caption: 'Headline' }))
      expect(screen.getByRole('grid', { name: 'Headline' })).toBeTruthy()
      expect(
        screen.getAllByRole('columnheader').map((header) => header.textContent),
      ).toEqual(['Label', 'Value'])
    })

    it('keeps the caption naming a table a wrapper hands unset labels', () => {
      render(
        <Table
          aria-label={undefined}
          aria-labelledby={undefined}
          caption="Headline"
        >
          <Table.Header>
            <Table.Column id="colName" isRowHeader>
              Label
            </Table.Column>
          </Table.Header>
          <Table.Body>
            <Table.Row id="first">
              <Table.Cell>First item</Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table>,
      )
      expect(screen.getByRole('grid', { name: 'Headline' })).toBeTruthy()
    })

    it('holds the caption and the table in one element', () => {
      const view = render(table({ caption: 'Headline' }))
      const grid = screen.getByRole('grid')
      const wrapper = view.container.firstElementChild!
      expect(wrapper.contains(screen.getByText('Headline'))).toBe(true)
      expect(wrapper.contains(grid)).toBe(true)
      expect(wrapper).not.toBe(grid)
    })

    it('names a pressable row by its title, then its meta line', () => {
      render(
        <ListItem interactive supporting="Supporting line">
          Headline
        </ListItem>,
      )
      expect(
        screen.getByRole('button', { name: 'Headline Supporting line' }),
      ).toBeTruthy()
    })

    it('reads the now line as text rather than as a separator', () => {
      render(<Separator label="Now · 14:32" />)
      expect(screen.queryByRole('separator')).toBeNull()
      expect(screen.getByText('Now · 14:32')).toBeTruthy()
    })

    it('keeps the space before a nested time in the now line', () => {
      const view = render(
        <Separator
          label={
            <>
              Now · <time dateTime="14:32">14:32</time>
            </>
          }
        />,
      )
      const pill =
        view.container.querySelector('time')!.parentElement!.parentElement!
      expect(pill.innerText).toBe('Now · 14:32')
    })
  })

  describe('metrics', () => {
    it("stands a row at Kanso's 60px, or 44px compact", () => {
      render(
        <>
          <ListItem>First item</ListItem>
          <ListItem density="compact">Second item</ListItem>
        </>,
      )
      const [row, compact] = ['First item', 'Second item'].map(
        (text) => screen.getByText(text).parentElement!.parentElement!,
      )
      expect(row.offsetHeight).toBe(60)
      expect(compact.offsetHeight).toBe(44)
    })

    it("sets a table's header at 40px, its rows at 44px and figures in mono", () => {
      render(table())
      const [header, row] = screen.getAllByRole('row')
      expect(header.offsetHeight).toBe(40)
      expect(row.offsetHeight).toBe(44)
      const figure = getComputedStyle(screen.getByText('01'))
      expect(figure.fontVariantNumeric).toBe('tabular-nums')
      expect(figure.textAlign).toBe('end')
      expect(
        getComputedStyle(screen.getByRole('columnheader', { name: 'Value' }))
          .fontFamily,
      ).not.toBe(figure.fontFamily)
    })

    it('gives a selection checkbox a target of 24px at least', () => {
      render(
        <List
          aria-label="Label"
          defaultSelectedKeys={SELECTED}
          selectionMode="multiple"
        >
          {ROWS}
        </List>,
      )
      const [row] = screen.getAllByRole('row')
      const box = row.querySelector('[slot="selection"]')!
      const { height, width } = box.getBoundingClientRect()
      expect(Math.min(height, width)).toBeGreaterThanOrEqual(24)
    })

    it("draws Kanso's avatar sizes and a team's square", () => {
      render(
        <>
          <Avatar name="Ada Lovelace" size="sm" />
          <Avatar name="Ada Lovelace" size="md" />
          <Avatar group name="Grace Hopper" size="lg" />
        </>,
      )
      const [sm, md, lg] = screen.getAllByRole('img')
      expect([sm, md, lg].map((avatar) => avatar.offsetWidth)).toEqual([
        28, 36, 56,
      ])
      expect(getComputedStyle(lg).borderTopLeftRadius).toBe('8px')
    })
  })

  describe('state layers', () => {
    it("draws a pointer's press once, through the ripple alone", () => {
      render(
        <List aria-label="Label" selectionMode="multiple">
          {ROWS}
        </List>,
      )
      const [row] = screen.getAllByRole('row')
      act(() => {
        fireEvent.pointerOver(row, { pointerType: 'mouse' })
      })
      const hovered = getComputedStyle(row).backgroundImage
      act(() => {
        fireEvent.pointerDown(row, { button: 0, pointerType: 'mouse' })
      })
      expect(getComputedStyle(row).backgroundImage).toBe(hovered)
    })

    // Read off the stylesheet, since no synthetic event sets `:active`: no
    // rule reaching a pressable card draws a layer on it while pressed, so
    // the ripple is the press's only layer.
    it('draws no flat pressed layer on a pressed card', () => {
      render(<Card interactive>Headline</Card>)
      const card = screen.getByRole('button')
      const pressedLayers = rulesReaching(card).filter(
        (rule) =>
          rule.selectors.some((selector) => selector.includes(':active')) &&
          rule.style.getPropertyValue('background-image') !== '',
      )
      expect(pressedLayers).toEqual([])
    })
  })

  describe('forced colours', () => {
    const FORCED_COLORS = 'forced-colors: active'

    it('keeps a badge, the now line and a pressable card drawn as borders', () => {
      const view = render(
        <>
          <Badge count={3} />
          <Separator label="Now · 14:32" />
          <Card interactive>Headline</Card>
        </>,
      )
      const mark = view.container.querySelector('[data-count]')!
      expect(
        declarationsHeld(mark, FORCED_COLORS).get('border-top-style'),
      ).toBe('solid')
      const rule = view.container.querySelector(
        '[aria-hidden="true"]:not([data-count])',
      )!
      expect(
        declarationsHeld(rule, FORCED_COLORS).get('border-top-style'),
      ).toBe('solid')
      expect(
        declarationsHeld(screen.getByRole('button'), FORCED_COLORS).get(
          'border-top-style',
        ),
      ).toBe('solid')
    })

    it('draws a selected row in Highlight', () => {
      render(
        <List
          aria-label="Label"
          defaultSelectedKeys={SELECTED}
          selectionMode="multiple"
        >
          {ROWS}
        </List>,
      )
      const [row] = screen.getAllByRole('row')
      expect(declarationsHeld(row, FORCED_COLORS).get('background-color')).toBe(
        'highlight',
      )
    })

    it('rings a focused row in Highlight', () => {
      render(<ListItem interactive>Headline</ListItem>)
      expect(
        declarationsHeld(screen.getByRole('button'), FORCED_COLORS).get(
          'outline-color',
        ),
      ).toBe('highlight')
    })
  })

  describe('deprecations', () => {
    it("warns about Avatar's Material Design tones and draws neutral", () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const neutral = render(<Avatar name="Ada Lovelace" tone="neutral" />)
      const classes = neutral.getByRole('img').className
      neutral.unmount()
      expect(warn).not.toHaveBeenCalled()

      const old = render(<Avatar name="Ada Lovelace" tone="primary" />)
      expect(old.getByRole('img').className).toBe(classes)
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(`Avatar's tone="primary" is deprecated`),
      )
    })

    it("warns about Card's filled variant and still draws it", () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const view = render(<Card variant="filled">Headline</Card>)
      expect(
        getComputedStyle(view.container.firstElementChild!).backgroundColor,
      ).not.toBe('rgba(0, 0, 0, 0)')
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(`Card's variant="filled" is deprecated`),
      )
    })
  })
})
