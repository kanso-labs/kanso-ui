import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import EmptyState from '.'
import { colors } from '../../tokens/design.tokens.stylex'
import Link from '../link'

// The roles each part is drawn in, read off probes drawn in them.
const roleStyles = stylex.create({
  accent: { color: colors.accent },
  container: { backgroundColor: colors.container },
  ink: { color: colors.ink },
  inkMuted: { color: colors.inkMuted },
})

// What sits above the empty state, as a screen's bar would.
const frameStyles = stylex.create({
  above: { blockSize: '64px' },
  narrow: { inlineSize: '200px' },
})

function Icon() {
  return (
    <svg
      aria-hidden="true"
      data-testid="icon"
      fill="currentColor"
      height="1em"
      viewBox="0 0 24 24"
      width="1em"
    >
      <circle cx="12" cy="12" r="8" />
    </svg>
  )
}

function roleOf(role: keyof typeof roleStyles) {
  const probe = document.createElement('span')
  probe.className = stylex.props(roleStyles[role]).className ?? ''
  document.body.append(probe)
  const style = getComputedStyle(probe)
  const read = { background: style.backgroundColor, color: style.color }
  probe.remove()
  return read
}

// Hoisted so each is one stable element per render, which is what
// react-perf's no-jsx-as-prop is after.
const ICON = <Icon />
// No test but the one pressing it presses this action.
const onActionPress = vi.fn<() => void>()
const ACTION = { label: 'Label', onPress: onActionPress }
const LINK_ACTION = { href: '#first', label: 'Label' }
// Spread rather than written out, so only `detail?: never` refuses it.
const INLINE_WITH_DETAIL = {
  description: 'Supporting line',
  detail: 'Detail',
  size: 'inline' as const,
}
const LINKED_DETAIL = (
  <>
    Next: <Link href="#next">Label</Link>
  </>
)

function boxOf(element: Element) {
  return element.getBoundingClientRect()
}

/** A first-use empty state under a 64px bar, with every part. */
function firstUse() {
  return render(
    <div>
      <div data-testid="above" {...stylex.props(frameStyles.above)} />
      <EmptyState
        action={ACTION}
        data-testid="state"
        description="Supporting line"
        title="Headline"
      />
    </div>,
  )
}

// Never rendered: each line is a form the types refuse.
// `tsc -b` checks it, which is what fails when a line stops being refused.
function InvalidForms() {
  return (
    <>
      {/* @ts-expect-error -- `done` draws no title */}
      <EmptyState description="Supporting line" kind="done" title="Headline" />
      {/* @ts-expect-error -- `done` draws a check of its own */}
      <EmptyState description="Supporting line" icon={ICON} kind="done" />
      {/* @ts-expect-error -- `done` draws no button */}
      <EmptyState action={ACTION} description="Supporting line" kind="done" />
      {/* @ts-expect-error -- `done` has no heading to level */}
      <EmptyState description="Supporting line" headingLevel={3} kind="done" />
      {/* @ts-expect-error -- `done` is a row of one size */}
      <EmptyState description="Supporting line" kind="done" size="inline" />
      {/* @ts-expect-error -- `done` says what is done */}
      <EmptyState kind="done" />
      {/* @ts-expect-error -- only `done` draws a second line */}
      <EmptyState description="Supporting line" detail="Detail line" />
      {/* @ts-expect-error -- only `done` draws a second line */}
      <EmptyState detail="Detail line" kind="status" title="Headline" />
      {/* @ts-expect-error -- only `done` draws a second line */}
      <EmptyState description="Supporting line" detail="Detail" size="inline" />
      {/* @ts-expect-error -- a spread escapes the excess-property check */}
      <EmptyState {...INLINE_WITH_DETAIL} />
      {/* @ts-expect-error -- an inline row draws no button */}
      <EmptyState action={ACTION} description="Supporting line" size="inline" />
      {/* @ts-expect-error -- an inline row draws no title */}
      <EmptyState
        description="Supporting line"
        size="inline"
        title="Headline"
      />
      {/* @ts-expect-error -- `status` has no inline row */}
      <EmptyState description="Supporting line" kind="status" size="inline" />
    </>
  )
}

/** The circle the row's icon is drawn in. */
function markOf(view: ReturnType<typeof render>) {
  const mark = view.getByTestId('icon').parentElement
  if (mark === null) {
    throw new Error('expected the icon to sit in a mark')
  }
  return mark
}

/** The row of four status marks over a column layout's title. */
function marksOf(view: ReturnType<typeof render>) {
  const marks = view
    .getByTestId('state')
    .querySelector(':scope > [aria-hidden="true"]')
  if (marks === null) {
    throw new Error('expected the marks over the title')
  }
  return marks
}

// And the forms it takes, which must keep compiling.
function ValidForms() {
  return (
    <>
      <EmptyState
        description="Supporting line"
        icon={ICON}
        kind="first"
        size="inline"
      />
      <EmptyState kind="status" size="default" title="Headline" />
      <EmptyState description="Supporting line" kind="done" />
      <EmptyState
        description="Supporting line"
        detail="Detail line"
        kind="done"
      />
    </>
  )
}

describe('empty state', () => {
  describe('first use', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    // Kanso's picture: the four status marks, outlined, in their order.
    it('draws the four status marks in their next state, hidden', () => {
      const view = firstUse()
      const marks = marksOf(view)
      // Each StatusMark is a span holding the mark itself.
      const shapes = [...marks.children].map(
        (wrapper) => wrapper.firstElementChild!,
      )

      expect(shapes).toHaveLength(4)
      expect(marks).toHaveAttribute('aria-hidden', 'true')
      for (const shape of shapes) {
        const style = getComputedStyle(shape)
        expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
        expect(style.borderTopColor).toBe(roleOf('ink').color)
      }
      // Large: the circle at 16 and the pill at 22 by 12.
      expect([boxOf(shapes[0]).width, boxOf(shapes[0]).height]).toEqual([
        16, 16,
      ])
      expect([boxOf(shapes[1]).width, boxOf(shapes[1]).height]).toEqual([
        22, 12,
      ])
    })

    it("titles it in Kanso's section style at level 2, the line in ink-muted", () => {
      const view = firstUse()
      const title = view.getByRole('heading', { level: 2, name: 'Headline' })
      const line = view.getByText('Supporting line')

      expect(getComputedStyle(title).fontSize).toBe('22px')
      expect(getComputedStyle(title).lineHeight).toBe('28px')
      expect(getComputedStyle(title).fontWeight).toBe('300')
      expect(getComputedStyle(title).color).toBe(roleOf('ink').color)
      expect(getComputedStyle(line).fontSize).toBe('15px')
      expect(getComputedStyle(line).lineHeight).toBe('22px')
      expect(getComputedStyle(line).color).toBe(roleOf('inkMuted').color)
      expect(boxOf(line).width).toBeLessThanOrEqual(320)
    })

    it('spaces the marks, title, line and button 20, 12 and 12 apart', () => {
      const view = firstUse()
      const marks = boxOf(marksOf(view))
      const title = boxOf(view.getByRole('heading'))
      const line = boxOf(view.getByText('Supporting line'))
      const button = boxOf(view.getByRole('button', { name: 'Label' }))

      expect(title.top - marks.bottom).toBe(20)
      expect(line.top - title.bottom).toBe(12)
      expect(button.top - line.bottom).toBe(12)
    })

    it('starts 32px under what is above, 20px in at the sides, centred', () => {
      const view = firstUse()
      const above = boxOf(view.getByTestId('above'))
      const state = view.getByTestId('state')
      const marks = boxOf(marksOf(view))
      const box = boxOf(state)

      expect(marks.top - above.bottom).toBe(32)
      expect(getComputedStyle(state).paddingLeft).toBe('20px')
      expect(getComputedStyle(state).paddingBottom).toBe('32px')
      expect(marks.left - box.left).toBeCloseTo(box.right - marks.right, 0)
    })

    it('draws one 48px accent button that runs its action', () => {
      const view = render(
        <EmptyState
          action={ACTION}
          description="Supporting line"
          title="Headline"
        />,
      )

      const button = view.getByRole('button', { name: 'Label' })
      button.click()
      expect(onActionPress).toHaveBeenCalledOnce()
      expect(view.getAllByRole('button')).toHaveLength(1)
      expect(getComputedStyle(button).backgroundColor).toBe(
        roleOf('accent').color,
      )
      expect(boxOf(button).height).toBe(48)
    })

    it('draws nothing for a slot handed false, null or an empty string', () => {
      const view = render(
        <EmptyState data-testid="state" description="" title={null} />,
      )
      const state = view.getByTestId('state')

      expect(view.queryByRole('heading')).toBeNull()
      expect(state.querySelector('p')).toBeNull()
    })

    // The marks take the icon's place: it compiles, draws nothing, and a
    // development build says so once.
    it('draws no icon, and warns that it is deprecated', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const view = render(
        <EmptyState data-testid="state" icon={ICON} title="Headline" />,
      )

      expect(view.queryByTestId('icon')).toBeNull()
      expect(marksOf(view).children).toHaveLength(4)
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("EmptyState's icon is deprecated"),
      )
    })

    // A value from a call site the type does not reach still draws a heading.
    it.each([Number.NaN, 0, 2.5, 9])(
      'falls back to an h2 for a level of %s',
      (level) => {
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the untyped call site under test
        const untyped = level as 2
        const view = render(
          <EmptyState headingLevel={untyped} title="Headline" />,
        )

        expect(
          view.getByRole('heading', { level: 2, name: 'Headline' }),
        ).toBeVisible()
      },
    )

    // A centred column sizes each line to its content, so a word with no
    // break in it ran past the container rather than breaking.
    it('keeps a long unbroken title and line inside a narrow container', () => {
      const word = 'Unterstützungszeilenüberschrift'.repeat(2)
      const view = render(
        <div {...stylex.props(frameStyles.narrow)}>
          <EmptyState data-testid="state" description={word} title={word} />
        </div>,
      )
      const state = boxOf(view.getByTestId('state'))

      for (const element of [
        view.getByRole('heading'),
        view.getByText(word, { selector: 'p' }),
      ]) {
        expect(boxOf(element).right).toBeLessThanOrEqual(state.right)
        expect(boxOf(element).left).toBeGreaterThanOrEqual(state.left)
      }
    })

    it('draws the button as a link where it has somewhere to go', () => {
      const view = render(<EmptyState action={LINK_ACTION} title="Headline" />)

      expect(view.getByRole('link', { name: 'Label' })).toHaveAttribute(
        'href',
        '#first',
      )
    })

    it('sets the title at the level the app chooses', () => {
      const view = render(<EmptyState headingLevel={3} title="Headline" />)

      expect(
        view.getByRole('heading', { level: 3, name: 'Headline' }),
      ).toBeVisible()
    })
  })

  describe('inline', () => {
    it('draws a 72px row with a 40px container circle, its glyph at 20px, and the line alone', () => {
      const view = render(
        <EmptyState
          data-testid="state"
          description="Supporting line"
          icon={ICON}
          size="inline"
        />,
      )
      const state = boxOf(view.getByTestId('state'))
      const mark = markOf(view)

      expect(state.height).toBe(72)
      expect([boxOf(mark).width, boxOf(mark).height]).toEqual([40, 40])
      expect(boxOf(view.getByTestId('icon')).width).toBe(20)
      expect(getComputedStyle(mark).backgroundColor).toBe(
        roleOf('container').background,
      )
      expect(getComputedStyle(mark).color).toBe(roleOf('ink').color)
      expect(view.queryByRole('heading')).toBeNull()
      expect(view.queryByRole('button')).toBeNull()
      // Left-aligned, after the mark, as a row's headline is.
      expect(boxOf(view.getByText('Supporting line')).left).toBeGreaterThan(
        boxOf(mark).right,
      )
    })
  })

  describe('done', () => {
    it('draws a 24px check in ink and the line, in a 56px row', () => {
      const view = render(
        <EmptyState
          data-testid="state"
          description="Supporting line"
          kind="done"
        />,
      )
      const state = view.getByTestId('state')
      const check = state.querySelector('svg')
      if (check === null) {
        throw new Error('expected a check')
      }

      expect(boxOf(state).height).toBe(56)
      expect([boxOf(check).width, boxOf(check).height]).toEqual([24, 24])
      expect(getComputedStyle(check).color).toBe(roleOf('ink').color)
      expect(check).toHaveAttribute('aria-hidden', 'true')
      // Lined up where the rows were: 16px in, as a row's leading slot is.
      expect(boxOf(check).left - boxOf(state).left).toBe(16)
      expect(view.queryByRole('heading')).toBeNull()
      expect(view.queryByRole('button')).toBeNull()
    })

    it('draws `detail` under the line, body-small in ink-muted, in a 72px row', () => {
      const view = render(
        <EmptyState
          data-testid="state"
          description="Supporting line"
          detail="Detail line"
          kind="done"
        />,
      )
      const state = view.getByTestId('state')
      const line = view.getByText('Supporting line')
      const detail = view.getByText('Detail line')
      const check = state.querySelector('svg')
      if (check === null) {
        throw new Error('expected a check')
      }

      expect(boxOf(state).height).toBe(72)
      // Under the line, starting where it starts, after the check.
      expect(boxOf(detail).top).toBeGreaterThanOrEqual(boxOf(line).bottom)
      expect(boxOf(detail).left).toBe(boxOf(line).left)
      expect(boxOf(line).left).toBeGreaterThan(boxOf(check).right)
      expect(getComputedStyle(detail).color).toBe(roleOf('inkMuted').color)
      expect(getComputedStyle(detail).fontSize).toBe('14px')
      expect(getComputedStyle(detail).lineHeight).toBe('20px')
      expect(getComputedStyle(line).fontSize).toBe('15px')
    })

    // A call site writes `detail={next && …}`, so each of the values React
    // draws nothing for keeps the one-line row.
    it.each(['', null, false, undefined])(
      'keeps the one-line row when `detail` is %o',
      (detail) => {
        const view = render(
          <EmptyState
            data-testid="state"
            description="Supporting line"
            detail={detail}
            kind="done"
          />,
        )

        expect(boxOf(view.getByTestId('state')).height).toBe(56)
        expect(view.getByTestId('state').querySelectorAll('p')).toHaveLength(1)
      },
    )

    it('makes a Link in `detail` a Tab stop', async () => {
      const view = render(
        <EmptyState
          description="Supporting line"
          detail={LINKED_DETAIL}
          kind="done"
        />,
      )
      const link = view.getByRole('link', { name: 'Label' })

      await userEvent.tab()
      expect(document.activeElement).toBe(link)
      expect(link).toHaveAttribute('href', '#next')
    })
  })

  describe('status', () => {
    it('draws the first-use column with a tonal button', () => {
      const view = render(
        <EmptyState
          action={ACTION}
          data-testid="state"
          description="Supporting line"
          kind="status"
          title="Headline"
        />,
      )
      const button = view.getByRole('button', { name: 'Label' })

      expect(marksOf(view).children).toHaveLength(4)
      expect(getComputedStyle(button).backgroundColor).toBe(
        roleOf('container').background,
      )
      expect(getComputedStyle(button).color).toBe(roleOf('ink').color)
      expect(boxOf(button).height).toBe(48)
      expect(view.getByRole('heading', { name: 'Headline' })).toBeVisible()
    })
  })

  // Each form's props are its own, so a part a layout does not draw is a
  // compile error rather than something quietly left out.
  it('takes only the parts each form draws', () => {
    expect([typeof InvalidForms, typeof ValidForms]).toEqual([
      'function',
      'function',
    ])
  })
})
