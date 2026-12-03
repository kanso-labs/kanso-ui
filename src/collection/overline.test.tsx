import type { ReactElement } from 'react'

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import List from '../components/list'
import ListBox from '../components/list-box'
import { computedKeyword } from '../styles/keyword.testing'

// The lists page's three container heights, which a ListBox option draws: the
// one its content asks for, a headline alone, a headline with one more line,
// or all three. A List row is Kanso's, and is held at the end.
const ONE_LINE = '56px'
const TWO_LINE = '72px'
const THREE_LINE = '88px'

type Row = {
  overline?: string
  supporting?: string
}

const COLLECTIONS: ReadonlyArray<{
  name: string
  render: (row: Row) => ReactElement
  role: 'option'
}> = [
  {
    name: 'a list box option',
    render: (row) => (
      <ListBox aria-label="Label">
        <ListBox.Item id="first" {...row}>
          First item
        </ListBox.Item>
      </ListBox>
    ),
    role: 'option',
  },
]

function heightOf(element: Element) {
  return getComputedStyle(element).minBlockSize
}

describe('an overline on a collection row', () => {
  it.each(COLLECTIONS)(
    'leaves $name at the one-line height without one',
    ({ render: renderRow, role }) => {
      const view = render(renderRow({}))

      expect(heightOf(view.getByRole(role))).toBe(ONE_LINE)
    },
  )

  it.each(COLLECTIONS)(
    'takes $name to the two-line height on its own',
    ({ render: renderRow, role }) => {
      const view = render(renderRow({ overline: 'Overline' }))

      expect(view.getByText('Overline')).toBeDefined()
      expect(heightOf(view.getByRole(role))).toBe(TWO_LINE)
    },
  )

  // The three-line item is the only row whose slots move, so the height is
  // not the whole of it.
  it.each(COLLECTIONS)(
    'takes $name to the three-line height beside a supporting line',
    ({ render: renderRow, role }) => {
      const view = render(
        renderRow({ overline: 'Overline', supporting: 'Supporting line' }),
      )
      const row = view.getByRole(role)

      expect(heightOf(row)).toBe(THREE_LINE)
      expect(getComputedStyle(row).alignItems).toBe(
        computedKeyword('align-items', 'flex-start'),
      )
    },
  )

  it.each(COLLECTIONS)(
    'leaves $name at the two-line height with a supporting line alone',
    ({ render: renderRow, role }) => {
      const view = render(renderRow({ supporting: 'Supporting line' }))

      expect(heightOf(view.getByRole(role))).toBe(TWO_LINE)
    },
  )
})

function rowWith(row: Row) {
  const view = render(
    <List aria-label="Label">
      <List.Item id="first" {...row}>
        First item
      </List.Item>
    </List>,
  )
  return view.getByRole('row')
}

// Kanso's row keeps one 60px floor and centres what it holds, so an overline
// moves no slot: two lines fit inside the floor, and three grow the row by
// their own height.
describe('an overline on a List row', () => {
  it('holds the 60px floor with an overline, and centres its slots', () => {
    const row = rowWith({ overline: 'Overline' })

    expect(heightOf(row)).toBe('60px')
    expect(row.offsetHeight).toBe(60)
    expect(getComputedStyle(row).alignItems).toBe('center')
  })

  it('grows past the floor with an overline and a supporting line', () => {
    const row = rowWith({ overline: 'Overline', supporting: 'Supporting line' })

    expect(row.offsetHeight).toBe(78)
    expect(getComputedStyle(row).alignItems).toBe('center')
  })
})
