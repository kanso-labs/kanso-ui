import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import StatusMark from '.'
import { contrastOf, drawn, SCHEMES } from '../../styles/contrast.testing'
import {
  declarationsHeld,
  rulesReaching,
} from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the class the component produces. The
// forced-colours branch is written out too, since it is part of the value.
const FORCED_COLORS = '@media (forced-colors: active)'
const probeStyles = stylex.create({
  accent: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'CanvasText' },
  },
  caution: {
    backgroundColor: {
      default: colors.caution,
      [FORCED_COLORS]: 'CanvasText',
    },
  },
  ink: {
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
  },
})

// The grounds a row puts a mark on beyond the page: a sunken surface, and
// a selected row's soft accent.
const groundStyles = stylex.create({
  accentSoft: { backgroundColor: colors.accentSoft },
  surfaceSunken: { backgroundColor: colors.surfaceSunken },
})

const GROUNDS = ['accentSoft', 'surfaceSunken'] as const

const LIST_ITEM = <li />

const FORCED = 'forced-colors: active'

function setup(props: Partial<Parameters<typeof StatusMark>[0]> = {}) {
  const view = render(
    <StatusMark data-testid="status" {...props}>
      First item · done
    </StatusMark>,
  )
  const status = view.getByTestId('status')
  const mark = status.firstElementChild
  if (!(mark instanceof HTMLElement)) {
    throw new Error('expected the mark')
  }
  return { ...view, mark, status }
}

describe('status mark', () => {
  describe('structure', () => {
    it('draws the mark before its label', () => {
      const { mark, status } = setup()
      expect(status.textContent).toBe('First item · done')
      expect(mark.textContent).toBe('')
      expect(status.firstChild).toBe(mark)
    })

    // The label carries the meaning: a screen reader reads the words,
    // never a shape.
    it('hides the mark from assistive technology', () => {
      expect(setup().mark.getAttribute('aria-hidden')).toBe('true')
    })

    it('draws the mark alone without a label', () => {
      const view = render(<StatusMark data-testid="status" />)
      expect(view.getByTestId('status').childElementCount).toBe(1)
    })

    // A label written as a condition, such as `{shown && label}`, renders
    // nothing when it is off, and the mark stands alone rather than beside
    // an empty label and the row's gap.
    it.each([
      ['false', false],
      ['an empty string', ''],
    ])('draws the mark alone for %s', (_, children) => {
      const view = render(
        <StatusMark data-testid="status">{children}</StatusMark>,
      )
      const status = view.getByTestId('status')
      expect(status.childElementCount).toBe(1)
      expect(status.firstElementChild!.getAttribute('aria-hidden')).toBe('true')
      expect(status.getBoundingClientRect().width).toBe(
        status.firstElementChild!.getBoundingClientRect().width,
      )
    })

    // The label is one flex item beside the mark, so an element inside it
    // stays in the run of text with its spaces rather than taking the row's
    // gap either side of it.
    it('keeps an element inside the label in its run of text', () => {
      const view = render(
        <StatusMark data-testid="status">
          First item · <span>01</span>
        </StatusMark>,
      )
      const status = view.getByTestId('status')
      expect(status.childElementCount).toBe(2)
      expect(status.innerText).toBe('First item · 01')
    })

    it('renders as another element when given one', () => {
      expect(setup({ render: LIST_ITEM }).status.tagName).toBe('LI')
    })

    it('passes attributes through to the element', () => {
      expect(setup({ id: 'first' }).status.id).toBe('first')
    })
  })

  // Kanso's `k-status`: ink-muted at 13 on 18 and weight 400, 8px after the
  // mark, which is centred on the label.
  describe('the label', () => {
    it("is set in Kanso's status line", () => {
      const style = getComputedStyle(setup().status)
      expect(style.fontSize).toBe('13px')
      expect(style.lineHeight).toBe('18px')
      expect(style.fontWeight).toBe('400')
      expect(style.columnGap).toBe('8px')
      expect(style.alignItems).toBe('center')
      expect(style.display).toBe('inline-flex')
    })
  })

  describe('shapes', () => {
    it.each([
      ['circle', 'md', 10, 10, '50%'],
      ['pill', 'md', 14, 8, '4px'],
      ['diamond', 'md', 8, 8, '1.5px'],
      ['square', 'md', 9, 9, '2.5px'],
      ['circle', 'lg', 16, 16, '50%'],
      ['pill', 'lg', 22, 12, '6px'],
      ['diamond', 'lg', 12, 12, '2px'],
      ['square', 'lg', 14, 14, '3.5px'],
    ] as const)(
      'draws the %s at %s as %i by %i with %s corners',
      (shape, size, width, height, radius) => {
        const { mark } = setup({ shape, size })
        const style = getComputedStyle(mark)
        expect(style.width).toBe(`${width}px`)
        expect(style.height).toBe(`${height}px`)
        expect(style.borderTopLeftRadius).toBe(radius)
        expect(style.boxSizing).toBe('border-box')
      },
    )

    it('is a circle by default', () => {
      expect(getComputedStyle(setup().mark).width).toBe('10px')
    })

    // The diamond is a square turned 45°, kept clear of the label by the
    // room its corners reach.
    it('turns the diamond and gives its corners room', () => {
      const style = getComputedStyle(setup({ shape: 'diamond' }).mark)
      expect(style.transform).not.toBe('none')
      expect(style.marginLeft).toBe('1px')
      expect(style.marginRight).toBe('1px')
    })
  })

  describe('states', () => {
    // In the default scheme `accent` is `ink`, so done and now can look the
    // same: which role each fills with is what is pinned, and the label says
    // the state in words.
    it.each([
      ['done', 'ink'],
      ['late', 'caution'],
      ['now', 'accent'],
    ] as const)('fills a %s mark with %s', (state, role) => {
      const { mark } = setup({ state })
      const probe = (stylex.props(probeStyles[role]).className ?? '')
        .split(' ')
        .filter(Boolean)
      expect(probe.length).toBeGreaterThan(0)
      expect(probe.every((name) => mark.classList.contains(name))).toBe(true)
      expect(getComputedStyle(mark).borderTopStyle).toBe('none')
    })

    it('outlines next and leaves it empty', () => {
      const { mark } = setup({ state: 'next' })
      const next = getComputedStyle(mark)
      expect(next.backgroundColor).toBe('rgba(0, 0, 0, 0)')
      expect(next.borderTopStyle).toBe('solid')
      // Chrome draws a border whole device pixels wide, so the computed
      // width at 1x is 1px; the stylesheet holds Kanso's 1.5.
      const widths = [...rulesReaching(mark, { holding: FORCED })]
        .filter((rule) => !rule.held && rule.pseudo === '')
        .map((rule) => rule.style.getPropertyValue('border-top-width'))
        .filter(Boolean)
      expect(new Set(widths)).toEqual(new Set(['1.5px']))
    })

    it('outlines next in the colour done fills with', () => {
      const done = getComputedStyle(setup().mark).backgroundColor
      document.body.replaceChildren()
      expect(
        getComputedStyle(setup({ state: 'next' }).mark).borderTopColor,
      ).toBe(done)
    })
  })

  // A forced palette repaints backgrounds as the canvas, which would leave a
  // filled mark invisible.
  describe('forced colours', () => {
    it.each(['done', 'late', 'now'] as const)(
      'keeps the %s mark in CanvasText',
      (state) => {
        const held = declarationsHeld(setup({ state }).mark, FORCED)
        expect(held.get('forced-color-adjust')).toBe('none')
        expect(held.get('background-color')?.toLowerCase()).toBe('canvastext')
      },
    )

    it('keeps the next mark its border in CanvasText', () => {
      const held = declarationsHeld(setup({ state: 'next' }).mark, FORCED)
      expect(held.get('border-top-color')?.toLowerCase()).toBe('canvastext')
    })
  })
})

// Marks are graphics, at 3:1 against the page, and the label is text, at
// 4.5:1, in every scheme the library is shown in.
describe.each(SCHEMES)('a status mark in %s', (_name, scheme) => {
  it.each(['done', 'late', 'now'] as const)(
    'draws the %s mark apart from the page',
    (state) => {
      drawn(
        scheme,
        <StatusMark state={state}>First item</StatusMark>,
        (root, { paper }) => {
          const mark = root.querySelector('[aria-hidden]')!
          expect(
            contrastOf(getComputedStyle(mark).backgroundColor, paper),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    },
  )

  it("draws the next mark's outline apart from the page", () => {
    drawn(
      scheme,
      <StatusMark state="next">First item</StatusMark>,
      (root, { paper }) => {
        const mark = root.querySelector('[aria-hidden]')!
        expect(
          contrastOf(getComputedStyle(mark).borderTopColor, paper),
        ).toBeGreaterThanOrEqual(3)
      },
    )
  })

  it.each(
    GROUNDS.flatMap((ground) =>
      (['done', 'late', 'now'] as const).map(
        (state) => [state, ground] as const,
      ),
    ),
  )('draws the %s mark apart from %s', (state, ground) => {
    drawn(
      scheme,
      <div {...stylex.props(groundStyles[ground])}>
        <StatusMark state={state}>First item</StatusMark>
      </div>,
      (root) => {
        const fill = getComputedStyle(root.firstElementChild!).backgroundColor
        const mark = root.querySelector('[aria-hidden]')!
        expect(
          contrastOf(getComputedStyle(mark).backgroundColor, fill),
        ).toBeGreaterThanOrEqual(3)
      },
    )
  })

  it.each(GROUNDS)('sets the label readable on %s', (ground) => {
    drawn(
      scheme,
      <div {...stylex.props(groundStyles[ground])}>
        <StatusMark>First item</StatusMark>
      </div>,
      (root) => {
        const fill = getComputedStyle(root.firstElementChild!).backgroundColor
        const status = root.querySelector('[aria-hidden]')!.parentElement!
        expect(
          contrastOf(getComputedStyle(status).color, fill),
        ).toBeGreaterThanOrEqual(4.5)
      },
    )
  })

  it('sets the label readable on the page', () => {
    drawn(scheme, <StatusMark>First item</StatusMark>, (root, { paper }) => {
      const status = root.firstElementChild!
      expect(
        contrastOf(getComputedStyle(status).color, paper),
      ).toBeGreaterThanOrEqual(4.5)
    })
  })
})
