import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import Button from '../components/button'
import IconButton from '../components/icon-button'
import List from '../components/list'
import ListBox from '../components/list-box'
import Menu from '../components/menu'
import ProgressIndicator from '../components/progress-indicator'
import Table from '../components/table'
import Tree from '../components/tree'

/** An element's markup, less the id React Aria gives a pending button's bar. */
function markupOf(element: Element) {
  const copy = document.createElement('div')
  copy.innerHTML = element.outerHTML
  copy.firstElementChild?.removeAttribute('id')
  return copy.innerHTML
}

/** ProgressIndicator's own flat ring, turning, at the size every row takes. */
function reference(tone: 'accent' | 'inherit') {
  return render(
    <div data-testid="reference">
      <ProgressIndicator
        aria-label="Loading"
        diameter="24px"
        isIndeterminate
        tone={tone}
        variant="circular"
      />
    </div>,
  ).getByTestId('reference').firstElementChild!
}

describe('the ring a pending button draws', () => {
  // Drawn from src/ring rather than through ProgressIndicator, for its weight,
  // so this is what keeps the two the same ring.
  it.each([
    ['Button', () => <Button isPending>Label</Button>],
    [
      'IconButton',
      () => (
        <IconButton aria-label="Label" isPending>
          <svg aria-hidden="true" />
        </IconButton>
      ),
    ],
  ])('is ProgressIndicator’s, in %s', (_name, draw) => {
    const pending = render(draw()).getByRole('progressbar')
    const indicator = reference('inherit')

    expect(pending.querySelectorAll('circle').length).toBeGreaterThan(0)
    expect(markupOf(pending)).toBe(markupOf(indicator))
  })
})

describe('the ring a collection draws while it loads more', () => {
  // From src/ring too, so a page with a list does not carry the whole
  // progress indicator.
  it.each([
    [
      'List',
      () => (
        <List aria-label="Label">
          <List.LoadMore isLoading label="Loading" />
        </List>
      ),
    ],
    [
      'ListBox',
      () => (
        <ListBox aria-label="Label">
          <ListBox.LoadMore isLoading label="Loading" />
        </ListBox>
      ),
    ],
    [
      'Menu',
      () => (
        <Menu defaultOpen>
          <Button>Open</Button>
          <Menu.Content>
            <Menu.LoadMore isLoading label="Loading" />
          </Menu.Content>
        </Menu>
      ),
    ],
    [
      'Table',
      () => (
        <Table aria-label="Label">
          <Table.Header>
            <Table.Column isRowHeader>First column</Table.Column>
          </Table.Header>
          <Table.Body>
            <Table.LoadMore isLoading label="Loading" />
          </Table.Body>
        </Table>
      ),
    ],
    [
      'Tree',
      () => (
        <Tree aria-label="Label">
          <Tree.LoadMore isLoading label="Loading" />
        </Tree>
      ),
    ],
  ])('is ProgressIndicator’s, in %s', (_name, draw) => {
    const loading = render(draw()).getByRole('progressbar', {
      name: 'Loading',
    })
    const indicator = reference('accent')

    expect(loading.querySelectorAll('circle').length).toBeGreaterThan(0)
    expect(markupOf(loading)).toBe(markupOf(indicator))
  })
})
