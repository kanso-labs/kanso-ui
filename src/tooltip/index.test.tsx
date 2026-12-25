import type { CSSProperties } from 'react'

import { act, render } from '@testing-library/react'
import { StrictMode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import IconButton from '../components/icon-button'
import Tooltip from '../components/tooltip'
import { ThemeScope } from '../theme-scope'

// The tooltip an unavailable IconButton shows its reason in, which stands in
// for Tooltip, so most of what is asserted is that nobody could tell.

const REASON = 'Needs a connection'
const LONG_REASON =
  'Supporting text long enough to run past the width a tooltip is given and wrap'
const ICON = <svg aria-hidden="true" />

// Where the two are put, and so what React Aria's positioning sets and
// `placeTooltip` need not: the offsets it is moved by, and the height it caps.
const PLACE =
  /^(?:top|right|bottom|left|inset-.*|max-height|max-block-size|transform-origin)$/u

function at(style: CSSProperties) {
  return { position: 'fixed', ...style } as const
}

/** What a tooltip draws, and where, to compare one with another. */
function drawn(tooltip: HTMLElement) {
  const style = getComputedStyle(settled(tooltip))
  const { height, left, top, width } = tooltip.getBoundingClientRect()
  return {
    box: { height, left, top, width },
    style: Object.fromEntries(
      [...style]
        .filter((property) => !PLACE.test(property))
        .map((property) => [property, style.getPropertyValue(property)]),
    ),
    text: tooltip.textContent,
  }
}

function inStrictMode(reason: string | undefined) {
  return (
    <StrictMode>
      <IconButton aria-label="Search" unavailableReason={reason}>
        {ICON}
      </IconButton>
    </StrictMode>
  )
}

function inTooltip(reason: string | undefined) {
  return (
    <Tooltip label="Around">
      <IconButton aria-label="Search" unavailableReason={reason}>
        {ICON}
      </IconButton>
    </Tooltip>
  )
}

/** Out of its fade, so its styles are the ones it rests in. */
function settled(tooltip: HTMLElement) {
  for (const animation of tooltip.getAnimations()) {
    animation.finish()
  }
  return tooltip
}

describe("a reason's tooltip", () => {
  it.each([
    ['in the middle', REASON, at({ left: '40%', top: '40%' })],
    ['between pixels', REASON, at({ left: '101.3px', top: '80.6px' })],
    ['at the bottom', REASON, at({ bottom: '4.3px', left: '40%' })],
    ['at the left', REASON, at({ left: 0, top: '40%' })],
    ['at the right', REASON, at({ right: 0, top: '40%' })],
    ['at the bottom right', LONG_REASON, at({ bottom: 0, right: 0 })],
    ['over several lines', LONG_REASON, at({ left: '40%', top: '40%' })],
  ])('is drawn where and as Tooltip is, %s', async (_name, reason, style) => {
    const reference = render(
      <div style={style}>
        <Tooltip defaultOpen label={`Search · ${reason}`} purpose="hint">
          <IconButton aria-label="Search">{ICON}</IconButton>
        </Tooltip>
      </div>,
    )
    const expected = drawn(reference.getByRole('tooltip'))
    reference.unmount()

    const view = render(
      <div style={style}>
        <IconButton aria-label="Search" unavailableReason={reason}>
          {ICON}
        </IconButton>
      </div>,
    )
    await userEvent.tab()

    expect(Object.keys(expected.style).length).toBeGreaterThan(100)
    expect(drawn(view.getByRole('tooltip'))).toEqual(expected)
  })

  it('shows while a pointer rests on the button', async () => {
    const view = render(
      <IconButton aria-label="Search" unavailableReason={REASON}>
        {ICON}
      </IconButton>,
    )

    await userEvent.hover(view.getByRole('button'), { force: true })

    expect((await view.findByRole('tooltip')).textContent).toContain(REASON)
  })

  it('goes on Escape', async () => {
    const view = render(
      <IconButton aria-label="Search" unavailableReason={REASON}>
        {ICON}
      </IconButton>,
    )
    await userEvent.tab()
    expect(view.queryByRole('tooltip')).not.toBeNull()

    await userEvent.keyboard('{Escape}')

    expect(view.queryByRole('tooltip')).toBeNull()
  })

  it('goes as its button scrolls, and not as something else does', async () => {
    const view = render(
      <>
        <div data-testid="around">
          <IconButton aria-label="Search" unavailableReason={REASON}>
            {ICON}
          </IconButton>
        </div>
        <div data-testid="beside" />
      </>,
    )
    await userEvent.tab()

    act(() => {
      view.getByTestId('beside').dispatchEvent(new Event('scroll'))
    })
    expect(view.queryByRole('tooltip')).not.toBeNull()

    act(() => {
      view.getByTestId('around').dispatchEvent(new Event('scroll'))
    })
    expect(view.queryByRole('tooltip')).toBeNull()
  })

  it('stays inside a ThemeScope around its button', async () => {
    const view = render(
      <ThemeScope data-testid="scope">
        <IconButton aria-label="Search" unavailableReason={REASON}>
          {ICON}
        </IconButton>
      </ThemeScope>,
    )
    await userEvent.tab()

    expect(view.getByTestId('scope').contains(view.getByRole('tooltip'))).toBe(
      true,
    )
  })

  describe('as the reason comes and goes', () => {
    it('leaves the button the same element, with its focus', async () => {
      const view = render(inStrictMode(undefined))
      const before = view.getByRole('button')
      await userEvent.tab()
      expect(document.activeElement).toBe(before)

      view.rerender(inStrictMode(REASON))
      expect(view.getByRole('button')).toBe(before)
      expect(document.activeElement).toBe(before)
      expect(before).toHaveAccessibleDescription(REASON)

      view.rerender(inStrictMode(undefined))
      expect(view.getByRole('button')).toBe(before)
      expect(document.activeElement).toBe(before)
      expect(before).toHaveAccessibleDescription('')
    })

    it('closes for good once there is none', async () => {
      const view = render(inStrictMode(REASON))
      await userEvent.tab()
      expect(view.queryByRole('tooltip')).not.toBeNull()

      view.rerender(inStrictMode(undefined))
      expect(view.queryByRole('tooltip')).toBeNull()

      view.rerender(inStrictMode(REASON))
      expect(view.queryByRole('tooltip')).toBeNull()
    })

    it('gives way to a Tooltip around the button', async () => {
      const available = render(inTooltip(undefined))
      await userEvent.tab()
      expect(available.getByRole('tooltip').textContent).toBe('Around')
      available.unmount()

      const unavailable = render(inTooltip(REASON))
      await userEvent.tab()
      expect(unavailable.getByRole('tooltip').textContent).toContain(REASON)
    })
  })

  it('hydrates what the server wrote, reason and all', async () => {
    const element = (
      <StrictMode>
        <IconButton aria-label="Search" unavailableReason={REASON}>
          {ICON}
        </IconButton>
      </StrictMode>
    )
    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = renderToString(element)
    const written = container.querySelector('button')!
    expect(written).toHaveAccessibleDescription(REASON)

    const onRecoverableError = vi.fn<(error: unknown) => void>()
    const root = await act(async () => {
      await Promise.resolve()
      return hydrateRoot(container, element, { onRecoverableError })
    })

    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(container.querySelector('button')).toBe(written)
    act(() => {
      root.unmount()
    })
    container.remove()
  })
})
