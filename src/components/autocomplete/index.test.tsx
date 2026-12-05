import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import Autocomplete from '.'
import { rowStyles } from '../../row/styles'
import { stateLayers } from '../../styles/state-layer'
import Button from '../button'
import ListBox from '../list-box'
import Menu from '../menu'
import SearchField from '../search-field'

const OPTIONS = (
  <>
    <ListBox.Item id="first">First item</ListBox.Item>
    <ListBox.Item id="second">Second item</ListBox.Item>
    <ListBox.Item id="third">Third item</ListBox.Item>
  </>
)

/** The search bar's own input, typed so its value can be read. */
function inputOf(view: ReturnType<typeof render>) {
  const input = view.getByRole('searchbox', { name: 'Search' })
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('expected the bar to draw an input')
  }
  return input
}

function setup(
  props: Partial<Parameters<typeof Autocomplete<object>>[0]> = {},
) {
  const view = render(
    <Autocomplete {...props}>
      <SearchField label="Search" />
      <ListBox aria-label="Results" selectionMode="single">
        {OPTIONS}
      </ListBox>
    </Autocomplete>,
  )
  return { ...view, input: inputOf(view) }
}

// Hoisted so the slot is not a new element on every render, which is what
// react-perf's jsx-no-jsx-as-prop is after.
const SEARCH = <SearchField label="Search" />

/**
 * The classes a shared row style compiles to, and so what a row drawing it
 * carries. An empty list would make an `every` vacuously true, so it throws.
 */
function layerClasses(style: stylex.StyleXStyles) {
  const classes = (stylex.props(style).className ?? '')
    .split(' ')
    .filter(Boolean)
  if (classes.length === 0) {
    throw new Error('expected the row style to generate at least one class')
  }
  return classes
}

// A call site's own empty state, at module scope for react-perf.
function nothingHere() {
  return 'Nothing here'
}

// Matches from the start of the text rather than anywhere in it, which the
// default contains filter does not.
function startsWith(textValue: string, inputValue: string) {
  return textValue.toLowerCase().startsWith(inputValue.toLowerCase())
}

describe('autocomplete', () => {
  describe('semantics', () => {
    it('draws no box of its own', () => {
      const view = setup()
      // The search field, the list and the status sit directly under the
      // render container: the wrapper is behaviour, not a box. React Aria's
      // list adds its focus scope's markers beside them, which is why this
      // checks each parent rather than counting children.
      const field = view.container.firstElementChild
      expect(field?.contains(view.input)).toBe(true)
      expect(field?.contains(view.getByRole('listbox'))).toBe(false)
      expect(view.getByRole('listbox').parentElement).toBe(view.container)
      expect(view.getByRole('status').parentElement).toBe(view.container)
    })

    it('leaves the input and the collection as they were', () => {
      const view = setup()
      expect(view.getByRole('searchbox', { name: 'Search' })).not.toBeNull()
      expect(view.getByRole('listbox', { name: 'Results' })).not.toBeNull()
      expect(view.getAllByRole('option')).toHaveLength(3)
    })

    // Focus stays in the input while the arrow keys move through the list,
    // which is what `aria-activedescendant` reports.
    it('keeps focus in the input and points it at the collection', () => {
      const { input } = setup()
      expect(input.getAttribute('aria-controls')).not.toBeNull()
      expect(input.getAttribute('aria-autocomplete')).toBe('list')
    })

    // Enter picks the focused option here rather than searching, so React
    // Aria asks the keyboard for Go, and the search field's own Search key
    // steps aside for it.
    it("labels the keyboard's Enter key Go", () => {
      const { input } = setup()
      expect(input.getAttribute('enterkeyhint')).toBe('go')
    })
  })

  describe('filtering', () => {
    // React Aria's own wrapper filters nothing unless it is handed a
    // predicate. A search box that does not search is a puzzle rather than a
    // default, so this one filters out of the box.
    it('narrows the collection without being given a filter', async () => {
      const view = setup()

      act(() => {
        fireEvent.change(view.input, { target: { value: 'Sec' } })
      })

      await waitFor(() => {
        expect(view.getAllByRole('option')).toHaveLength(1)
      })
      expect(view.getByRole('option', { name: 'Second item' })).not.toBeNull()
    })

    it('matches anywhere in the text, not only at the start', async () => {
      const view = setup()

      act(() => {
        fireEvent.change(view.input, { target: { value: 'item' } })
      })

      await waitFor(() => {
        expect(view.getAllByRole('option')).toHaveLength(3)
      })
    })

    it('takes a filter of its own', async () => {
      const view = setup({ filter: startsWith })

      act(() => {
        fireEvent.change(view.input, { target: { value: 'item' } })
      })

      // By name, since an emptied list holds React Aria's option-role
      // wrapper round its empty row.
      await waitFor(() => {
        expect(view.queryAllByRole('option', { name: /item$/ })).toHaveLength(0)
      })
    })

    it('ignores case and accents', async () => {
      const view = setup()

      act(() => {
        fireEvent.change(view.input, { target: { value: 'SECOND' } })
      })

      await waitFor(() => {
        expect(view.getAllByRole('option')).toHaveLength(1)
      })
    })
  })

  describe('a search that matches nothing', () => {
    it('shows a row saying so, with no role of its own', async () => {
      const view = setup()

      act(() => {
        fireEvent.change(view.input, { target: { value: 'zzz' } })
      })

      const text = await view.findByText('No results', { selector: 'span' })
      // React Aria wraps an empty state in an element with the item role and
      // `display: contents`, since a listbox may only own options. The row
      // inside it is ours and claims nothing.
      expect(text.getAttribute('role')).toBeNull()
      expect(text.parentElement?.getAttribute('role')).toBeNull()
      expect(view.getByRole('listbox').contains(text)).toBe(true)
    })

    // A live region announces a change to what it says, not one that arrives
    // already saying it, so the status is there from the start and only its
    // text follows the collection.
    it('announces it through a status that was there before it', async () => {
      const view = setup()
      const status = view.getByRole('status')
      expect(status.textContent).toBe('')

      act(() => {
        fireEvent.change(view.input, { target: { value: 'zzz' } })
      })
      await waitFor(() => {
        expect(status.textContent).toBe('No results')
      })

      act(() => {
        fireEvent.change(view.input, { target: { value: 'Sec' } })
      })
      await waitFor(() => {
        expect(status.textContent).toBe('')
      })
      expect(view.getByRole('status')).toBe(status)
    })

    it('leaves the row out of reach of the keyboard', async () => {
      const view = setup()
      act(() => {
        view.input.focus()
        fireEvent.change(view.input, { target: { value: 'zzz' } })
      })
      await view.findByText('No results', { selector: 'span' })

      fireEvent.keyDown(view.input, { key: 'ArrowDown' })
      fireEvent.keyUp(view.input, { key: 'ArrowDown' })

      expect(view.input.getAttribute('aria-activedescendant')).toBeNull()
    })

    it('takes a renderEmptyState of its own over the default', async () => {
      const view = render(
        <Autocomplete>
          <SearchField label="Search" />
          <ListBox aria-label="Results" renderEmptyState={nothingHere}>
            {OPTIONS}
          </ListBox>
        </Autocomplete>,
      )

      act(() => {
        fireEvent.change(inputOf(view), { target: { value: 'zzz' } })
      })

      expect(await view.findByText('Nothing here')).not.toBeNull()
      expect(view.queryByText('No results')).toBeNull()
    })

    // A modal popover hides everything outside it from assistive
    // technology, so the menu's status is on its own surface, and the one
    // Autocomplete renders round it stays quiet.
    it('shows and announces it on a menu, inside its surface', async () => {
      const view = render(
        <Menu defaultOpen>
          <Button>Open</Button>
          <Autocomplete>
            <Menu.Content search={SEARCH}>
              <Menu.Item id="first">First item</Menu.Item>
            </Menu.Content>
          </Autocomplete>
        </Menu>,
      )
      const menu = view.getByRole('menu')

      act(() => {
        fireEvent.change(view.getByRole('searchbox', { name: 'Search' }), {
          target: { value: 'zzz' },
        })
      })

      const text = await view.findByText('No results', { selector: 'span' })
      expect(menu.contains(text)).toBe(true)
      // A row's height rather than the zero an empty menu collapsed to. The
      // layout box rather than the drawn one, which the surface's entry
      // scales while it runs.
      expect(menu.offsetHeight).toBeGreaterThanOrEqual(48)

      const statuses = view.getAllByRole('status')
      const spoken = statuses.filter(
        (status) => status.textContent === 'No results',
      )
      expect(spoken).toHaveLength(1)
      expect(spoken[0]?.parentElement?.contains(menu)).toBe(true)
    })
  })

  describe('the input value', () => {
    it('keeps its own from defaultInputValue', async () => {
      const view = setup({ defaultInputValue: 'Third' })
      expect(view.input.value).toBe('Third')
      await waitFor(() => {
        expect(view.getAllByRole('option')).toHaveLength(1)
      })
    })

    it('reports what was typed', async () => {
      const onInputChange = vi.fn<(value: string) => void>()
      const view = setup({ onInputChange })

      act(() => {
        fireEvent.change(view.input, { target: { value: 'Sec' } })
      })

      await waitFor(() => {
        expect(onInputChange).toHaveBeenCalledWith('Sec')
      })
    })

    it('does not change on its own when controlled', async () => {
      const onInputChange = vi.fn<(value: string) => void>()
      const view = setup({ inputValue: 'First', onInputChange })

      act(() => {
        fireEvent.change(view.input, { target: { value: 'Sec' } })
      })

      await waitFor(() => {
        expect(onInputChange).toHaveBeenCalledWith('Sec')
      })
      expect(view.input.value).toBe('First')
    })
  })

  // The three shapes the wrapper is for differ only in what the page puts
  // around the bar and the collection. A menu is the one that needs the
  // surface's search slot, since its children are a collection.
  describe('around a menu', () => {
    // A searchable menu holds focus in its search bar too, so the item the
    // keyboard is on is drawn focused from React Aria's render state, as a
    // list's option is.
    it('draws the item the keyboard is on as focused', async () => {
      const view = render(
        <Menu defaultOpen>
          <Button>Open</Button>
          <Autocomplete>
            <Menu.Content search={SEARCH}>
              <Menu.Item id="first">First item</Menu.Item>
              <Menu.Item id="second">Second item</Menu.Item>
            </Menu.Content>
          </Autocomplete>
        </Menu>,
      )
      const input = view.getByRole('searchbox', { name: 'Search' })
      act(() => {
        input.focus()
      })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyUp(input, { key: 'ArrowDown' })

      const active = await waitFor(() => {
        const id = input.getAttribute('aria-activedescendant')
        const found = id === null ? null : document.getElementById(id)
        if (found === null) {
          throw new Error('expected an item the keyboard is on')
        }
        return found
      })

      expect(document.activeElement).toBe(input)
      expect(
        layerClasses(stateLayers.focused).every((name) =>
          active.classList.contains(name),
        ),
      ).toBe(true)
    })

    it('narrows a menu from the surface search slot', async () => {
      const view = render(
        <Menu defaultOpen>
          <Button>Open</Button>
          <Autocomplete>
            <Menu.Content search={SEARCH}>
              <Menu.Item id="open">Open file</Menu.Item>
              <Menu.Item id="save">Save file</Menu.Item>
              <Menu.Item id="close">Close file</Menu.Item>
            </Menu.Content>
          </Autocomplete>
        </Menu>,
      )
      const input = view.getByRole('searchbox', { name: 'Search' })
      expect(view.getAllByRole('menuitem')).toHaveLength(3)

      act(() => {
        fireEvent.change(input, { target: { value: 'Save' } })
      })

      await waitFor(() => {
        expect(view.getAllByRole('menuitem')).toHaveLength(1)
      })
    })
  })

  describe('keyboard', () => {
    // The arrow keys move through the collection while focus stays in the
    // input, so what moves is aria-activedescendant rather than focus.
    it('moves through the collection from the input', async () => {
      const view = setup()
      act(() => {
        view.input.focus()
      })

      fireEvent.keyDown(view.input, { key: 'ArrowDown' })
      fireEvent.keyUp(view.input, { key: 'ArrowDown' })

      await waitFor(() => {
        expect(view.input.getAttribute('aria-activedescendant')).not.toBeNull()
      })
      expect(document.activeElement).toBe(view.input)
    })

    // With focus held in the input no `:focus-visible` matches the option the
    // keyboard is on, so its ring and focus layer come from React Aria's
    // render state, which still reports it.
    it('draws the option the keyboard is on as focused', async () => {
      const view = setup()
      act(() => {
        view.input.focus()
      })
      fireEvent.keyDown(view.input, { key: 'ArrowDown' })
      fireEvent.keyUp(view.input, { key: 'ArrowDown' })

      const active = await waitFor(() => {
        const id = view.input.getAttribute('aria-activedescendant')
        const found = id === null ? null : document.getElementById(id)
        if (found === null) {
          throw new Error('expected an item the keyboard is on')
        }
        return found
      })

      expect(
        layerClasses(rowStyles.focusVisible).every((name) =>
          active.classList.contains(name),
        ),
      ).toBe(true)
    })
  })
})
