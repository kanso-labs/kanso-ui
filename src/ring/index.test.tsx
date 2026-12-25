import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import Button from '../components/button'
import IconButton from '../components/icon-button'
import ProgressIndicator from '../components/progress-indicator'

/** An element's markup, less the id React Aria gives a pending button's bar. */
function markupOf(element: Element) {
  const copy = document.createElement('div')
  copy.innerHTML = element.outerHTML
  copy.firstElementChild?.removeAttribute('id')
  return copy.innerHTML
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
    const indicator = render(
      <div data-testid="reference">
        <ProgressIndicator
          aria-label="Loading"
          diameter="24px"
          isIndeterminate
          tone="inherit"
          variant="circular"
        />
      </div>,
    ).getByTestId('reference').firstElementChild!

    expect(pending.querySelectorAll('circle').length).toBeGreaterThan(0)
    expect(markupOf(pending)).toBe(markupOf(indicator))
  })
})
