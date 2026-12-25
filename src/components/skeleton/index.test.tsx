import type { ReactElement } from 'react'

import * as stylex from '@stylexjs/stylex'
import { act, render, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Skeleton from '.'
import { I18nProvider } from '../../i18n/provider'
import {
  reducedMotionOf,
  rulesReaching,
  valueIn,
} from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'

// The role every shape is drawn in, read off a probe drawn in it.
const roleStyles = stylex.create({
  surfaceContainerHighest: {
    backgroundColor: colors.surfaceContainerHighest,
  },
})

function boxOf(element: Element) {
  return element.getBoundingClientRect()
}

function surfaceContainerHighest() {
  const probe = document.createElement('span')
  probe.className =
    stylex.props(roleStyles.surfaceContainerHighest).className ?? ''
  document.body.append(probe)
  const colour = getComputedStyle(probe).backgroundColor
  probe.remove()
  return colour
}

// Hoisted so each is one stable element per render, which is what
// react-perf's no-jsx-as-prop is after.
const CIRCLE = <Skeleton.Circle data-testid="circle" />
const FIGURE = <Skeleton.Bar data-testid="figure" size="md" width={48} />

/** Moves the fake clock on, with React flushing what its timers set. */
function advance(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds)
  })
}

/** The element everything inside fades on. */
function fadingIn(skeleton: HTMLElement) {
  const fading = skeleton.firstElementChild
  if (!(fading instanceof HTMLElement)) {
    throw new Error('expected the skeleton to hold its shapes in one element')
  }
  return fading
}

function Rows() {
  return (
    <Skeleton data-testid="skeleton">
      <Skeleton.Row data-testid="one">
        <Skeleton.Bar data-testid="title" size="md" width="60%" />
      </Skeleton.Row>
      <Skeleton.Row
        data-testid="two"
        leading={CIRCLE}
        lines={2}
        trailing={FIGURE}
      >
        <Skeleton.Bar data-testid="eyebrow" width="40%" />
        <Skeleton.Bar data-testid="headline" size="lg" width="120px" />
      </Skeleton.Row>
    </Skeleton>
  )
}

describe('skeleton', () => {
  describe('for a screen reader', () => {
    it('is one busy progress bar named "Loading", its shapes hidden', () => {
      const view = render(<Rows />)
      const skeleton = view.getByRole('progressbar', { name: 'Loading' })

      expect(skeleton).toHaveAttribute('aria-busy', 'true')
      expect(view.getAllByRole('progressbar')).toHaveLength(1)
      expect(fadingIn(skeleton)).toHaveAttribute('aria-hidden', 'true')
    })

    it('says loading in the locale around it', () => {
      const view = render(
        <I18nProvider locale="de-DE">
          <Skeleton />
        </I18nProvider>,
      )

      expect(view.getByRole('progressbar')).toHaveAccessibleName('Wird geladen')
    })

    it('falls back to "Loading" for an empty name', () => {
      const view = render(<Skeleton aria-label="" />)

      expect(view.getByRole('progressbar')).toHaveAccessibleName('Loading')
    })

    it('takes the name a call site gives it', () => {
      const view = render(<Skeleton aria-label="Label" />)

      expect(
        view.getByRole('progressbar', { name: 'Label' }),
      ).toBeInTheDocument()
    })
  })

  describe('the delay', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('renders nothing before it has passed', () => {
      const view = render(
        <Skeleton delay={1000}>
          <Skeleton.Bar width="50%" />
        </Skeleton>,
      )

      expect(view.container).toBeEmptyDOMElement()
      advance(999)
      expect(view.container).toBeEmptyDOMElement()
    })

    it('draws one busy progress bar named "Loading" once it has', () => {
      const view = render(<Skeleton delay={1000} />)
      advance(1000)

      const skeleton = view.getByRole('progressbar', { name: 'Loading' })
      expect(view.getAllByRole('progressbar')).toHaveLength(1)
      expect(skeleton).toHaveAttribute('aria-busy', 'true')
      expect(fadingIn(skeleton)).toHaveAttribute('aria-hidden', 'true')
    })

    it('draws exactly what it draws with none', () => {
      const without = render(<Skeleton aria-label="Label" className="own" />)
      const view = render(
        <Skeleton aria-label="Label" className="own" delay={1000} />,
      )
      advance(1000)

      expect(view.container.innerHTML).toBe(without.container.innerHTML)
    })

    it('hands its ref the element once it draws', () => {
      const ref = vi.fn<(element: HTMLDivElement | null) => void>()
      const view = render(<Skeleton delay={1000} ref={ref} />)

      expect(ref).not.toHaveBeenCalled()
      advance(1000)
      expect(ref).toHaveBeenCalledExactlyOnceWith(view.getByRole('progressbar'))
    })

    it('leaves no timer behind when it unmounts before it', () => {
      const before = vi.getTimerCount()
      const view = render(<Skeleton delay={1000} />)

      expect(vi.getTimerCount()).toBe(before + 1)
      view.unmount()
      expect(vi.getTimerCount()).toBe(before)
    })

    it('waits again when it mounts again', () => {
      const view = render(<Skeleton delay={1000} key="first" />)
      advance(1000)
      expect(view.queryByRole('progressbar')).not.toBeNull()

      view.rerender(<Skeleton delay={1000} key="second" />)
      expect(view.queryByRole('progressbar')).toBeNull()
      advance(1000)
      expect(view.queryByRole('progressbar')).not.toBeNull()
    })

    it('waits once under StrictMode', () => {
      const view = render(
        <StrictMode>
          <Skeleton delay={1000} />
        </StrictMode>,
      )

      advance(999)
      expect(view.queryByRole('progressbar')).toBeNull()
      advance(1)
      expect(view.queryByRole('progressbar')).not.toBeNull()
    })

    it.each([undefined, 0, -1, Number.NaN])(
      'draws in the first render, with no timer, for %s',
      (delay) => {
        const before = vi.getTimerCount()
        // Read from the server's markup, which holds the first render alone.
        expect(renderToString(<Skeleton delay={delay} />)).toContain(
          'role="progressbar"',
        )
        const view = render(<Skeleton delay={delay} />)

        expect(view.queryByRole('progressbar')).not.toBeNull()
        expect(vi.getTimerCount()).toBe(before)
      },
    )

    it.each([
      ['longer', 500, 1000],
      ['shorter', 1000, 500],
    ])(
      'counts a %s one, given while it waits, from the mount',
      (_, first, second) => {
        const view = render(<Skeleton delay={first} />)

        advance(300)
        view.rerender(<Skeleton delay={second} />)
        advance(second - 300 - 1)
        expect(view.queryByRole('progressbar')).toBeNull()
        advance(1)
        expect(view.queryByRole('progressbar')).not.toBeNull()
      },
    )

    it('draws at the next tick for a shorter one that has already passed', () => {
      const view = render(<Skeleton delay={1000} />)

      advance(600)
      view.rerender(<Skeleton delay={500} />)
      advance(0)
      expect(view.queryByRole('progressbar')).not.toBeNull()
    })

    it('draws in the render that changes it to 0, and stays drawn', () => {
      const view = render(<Skeleton delay={1000} />)

      advance(300)
      view.rerender(<Skeleton delay={0} />)
      expect(view.queryByRole('progressbar')).not.toBeNull()
      // Back to a wait before any timer has had its tick.
      view.rerender(<Skeleton delay={1000} />)
      expect(view.queryByRole('progressbar')).not.toBeNull()
    })

    it('stays drawn when it grows after the skeleton has drawn', () => {
      const view = render(<Skeleton delay={500} />)

      advance(500)
      view.rerender(<Skeleton delay={5000} />)
      expect(view.queryByRole('progressbar')).not.toBeNull()
      advance(5000)
      expect(view.queryByRole('progressbar')).not.toBeNull()
    })

    // Longer than the 32-bit count a timer keeps, which would fire at once.
    it.each([Infinity, 2 ** 32])('is still waiting a day into %d', (delay) => {
      const view = render(<Skeleton delay={delay} />)

      advance(24 * 60 * 60 * 1000)
      expect(view.queryByRole('progressbar')).toBeNull()
    })

    it('counts on a clock a change of the date does not move', () => {
      const view = render(<Skeleton delay={1000} />)

      advance(300)
      vi.setSystemTime(Date.now() + 60 * 60 * 1000)
      view.rerender(<Skeleton delay={500} />)
      advance(0)
      expect(view.queryByRole('progressbar')).toBeNull()
      advance(200)
      expect(view.queryByRole('progressbar')).not.toBeNull()
    })
  })

  describe('from a server', () => {
    /** Hydrates the server's markup, and what React reported as it did. */
    function hydrate(element: ReactElement) {
      const host = document.createElement('div')
      host.innerHTML = renderToString(element)
      document.body.append(host)
      const served = host.innerHTML
      const servedElement = host.firstElementChild
      const problems: unknown[] = []
      const error = vi
        .spyOn(console, 'error')
        .mockImplementation((...args: unknown[]) => {
          problems.push(args)
        })
      let root: ReturnType<typeof hydrateRoot> | undefined
      act(() => {
        root = hydrateRoot(host, element, {
          onRecoverableError: (problem) => {
            problems.push(problem)
          },
        })
      })
      hydrated.push(() => {
        act(() => {
          root?.unmount()
        })
        error.mockRestore()
        host.remove()
      })
      return { host, problems, served, servedElement }
    }

    const hydrated: (() => void)[] = []

    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      for (const undo of hydrated.splice(0)) {
        undo()
      }
      vi.useRealTimers()
    })

    it('is nothing with a delay, hydrates as nothing, then draws', () => {
      const { host, problems, served } = hydrate(<Skeleton delay={1000} />)

      expect(served).toBe('')
      expect(host).toBeEmptyDOMElement()
      // The wait counts from the hydration, which is when it mounts.
      advance(999)
      expect(host).toBeEmptyDOMElement()
      advance(1)
      expect(within(host).getAllByRole('progressbar')).toHaveLength(1)
      expect(problems).toEqual([])
    })

    it('is drawn with none, and hydrates in place', () => {
      const { host, problems, served, servedElement } = hydrate(<Skeleton />)

      expect(served).toContain('role="progressbar"')
      expect(host.innerHTML).toBe(served)
      // The server's own element, not one drawn again after a mismatch.
      expect(within(host).getByRole('progressbar')).toBe(servedElement)
      expect(problems).toEqual([])
    })
  })

  describe('rows', () => {
    it("draws the lists page's 56px and 72px rows", () => {
      const view = render(<Rows />)

      expect(boxOf(view.getByTestId('one')).height).toBe(56)
      expect(boxOf(view.getByTestId('two')).height).toBe(72)
    })

    it('draws a 40px circle 16px in, and the lines 16px after it', () => {
      const view = render(<Rows />)
      const row = boxOf(view.getByTestId('two'))
      const circle = boxOf(view.getByTestId('circle'))
      const eyebrow = boxOf(view.getByTestId('eyebrow'))

      expect([circle.width, circle.height]).toEqual([40, 40])
      expect(circle.left - row.left).toBe(16)
      expect(eyebrow.left - circle.right).toBe(16)
      expect(boxOf(view.getByTestId('figure')).right).toBe(row.right - 16)
    })
  })

  describe('slots', () => {
    it('draws no slot for one handed false, the lines starting 16px in', () => {
      const view = render(
        <Skeleton>
          <Skeleton.Row data-testid="row" leading={false} trailing={null}>
            <Skeleton.Bar data-testid="bar" width="50%" />
          </Skeleton.Row>
        </Skeleton>,
      )
      const row = view.getByTestId('row')

      expect(row.children).toHaveLength(1)
      expect(boxOf(view.getByTestId('bar')).left - boxOf(row).left).toBe(16)
    })

    // Nothing here is portalled, so a `dir` wrapper turns it over.
    it('puts the leading circle 16px from the right in a right-to-left page', () => {
      const view = render(
        <div dir="rtl">
          <Rows />
        </div>,
      )

      expect(
        boxOf(view.getByTestId('two')).right -
          boxOf(view.getByTestId('circle')).right,
      ).toBe(16)
    })
  })

  describe('bars', () => {
    it('stands 12, 14 and 28px tall for an eyebrow, a title and a headline', () => {
      const view = render(<Rows />)

      expect(boxOf(view.getByTestId('eyebrow')).height).toBe(12)
      expect(boxOf(view.getByTestId('title')).height).toBe(14)
      expect(boxOf(view.getByTestId('headline')).height).toBe(28)
    })

    it('takes the width the call site gives', () => {
      const view = render(<Rows />)

      expect(boxOf(view.getByTestId('headline')).width).toBe(120)
      expect(boxOf(view.getByTestId('figure')).width).toBe(48)
    })

    it('draws every shape in surface container highest, bars at a 4px corner', () => {
      const view = render(<Rows />)
      const bar = getComputedStyle(view.getByTestId('title'))
      const circle = getComputedStyle(view.getByTestId('circle'))

      expect(bar.backgroundColor).toBe(surfaceContainerHighest())
      expect(circle.backgroundColor).toBe(surfaceContainerHighest())
      expect(bar.borderTopLeftRadius).toBe('4px')
      expect(
        Number.parseFloat(circle.borderTopLeftRadius),
      ).toBeGreaterThanOrEqual(20)
    })
  })

  describe('the fade', () => {
    it('fades everything inside together, 1.5s down to 60% and back', () => {
      const view = render(<Rows />)
      const style = getComputedStyle(fadingIn(view.getByTestId('skeleton')))

      expect(style.animationDuration).toBe('1.5s')
      expect(style.animationDirection).toBe('alternate')
      expect(style.animationIterationCount).toBe('infinite')
      expect(style.animationTimingFunction).toBe('ease-in-out')
      const [keyframes] = fadingIn(view.getByTestId('skeleton'))
        .getAnimations()
        .map((animation) =>
          animation.effect instanceof KeyframeEffect
            ? animation.effect.getKeyframes().map((frame) => frame.opacity)
            : [],
        )
      expect(keyframes).toEqual(['1', '0.6'])
    })

    // Read out of the stylesheet rather than by emulating the media query —
    // see AGENTS.md's "Media queries a test cannot set".
    it('stops under reduced motion', () => {
      const view = render(<Rows />)

      const fading = fadingIn(view.getByTestId('skeleton'))
      const { reduced, resting } = reducedMotionOf(fading, 'animation-name')

      expect(resting).not.toBe('none')
      expect(reduced).toBe('none')
      // And under forced colours, where GrayText at 60% is barely there.
      const forced = rulesReaching(fading, { holding: 'forced-colors: active' })
      expect(
        valueIn(
          forced.filter((rule) => rule.held),
          'animation-name',
        ),
      ).toBe('none')
    })
  })
})
