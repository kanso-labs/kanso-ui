import {
  checkPath,
  closePath,
  minusPath,
} from '@kanso-labs/kanso-ui-core/glyphs'
import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import axe from 'axe-core'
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
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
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

// A product's own glyph, a node drawn `1em` square in `currentColor`.
const OWN_GLYPH = (
  <svg data-testid="own" fill="currentColor" viewBox="0 0 24 24">
    <path d="M5 21V4h9l.4 2H20v10h-7l-.4-2H7v7z" />
  </svg>
)

const STATES = [
  'caution',
  'done',
  'late',
  'missed',
  'next',
  'now',
  'skipped',
] as const

const SHAPES = ['circle', 'diamond', 'pill', 'square'] as const

// Which states draw a fill and which an outline: what a mark's edge against
// the page is.
const FILLED = new Set(['caution', 'done', 'now'])

// The glyph each state draws at xl when given none.
const DEFAULT_GLYPHS = [
  ['done', checkPath],
  ['missed', closePath],
  ['skipped', minusPath],
] as const

/** The colour a mark is told apart from the page by: its fill or outline. */
function edgeOf(mark: Element, state: string) {
  const style = getComputedStyle(mark)
  return FILLED.has(state) ? style.backgroundColor : style.borderTopColor
}

/** The slot a mark draws its glyph in, if it draws one. */
function glyphOf(mark: HTMLElement) {
  const slot = mark.firstElementChild
  return slot instanceof HTMLElement ? slot : null
}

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
      ['circle', 'xl', 24, 24, '50%'],
      ['pill', 'xl', 24, 14, '7px'],
      ['diamond', 'xl', 16, 16, '3px'],
      ['square', 'xl', 24, 24, '5px'],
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

    // Every xl mark takes the whole 24px box, so a column of mixed shapes
    // lines up.
    it.each(SHAPES)('takes the whole 24px box with the %s at xl', (shape) => {
      const style = getComputedStyle(setup({ shape, size: 'xl' }).mark)
      const outer = (side: 'Block' | 'Inline') =>
        side === 'Block'
          ? parseFloat(style.height) +
            parseFloat(style.marginTop) +
            parseFloat(style.marginBottom)
          : parseFloat(style.width) +
            parseFloat(style.marginLeft) +
            parseFloat(style.marginRight)
      expect(outer('Block')).toBe(24)
      expect(outer('Inline')).toBe(24)
    })
  })

  describe('states', () => {
    // In the default scheme `accent` is `ink`, so done and now can look the
    // same: which role each fills with is what is pinned, and the label says
    // the state in words.
    it.each([
      ['done', 'ink'],
      ['caution', 'caution'],
      ['now', 'accent'],
    ] as const)('fills a %s mark with %s', (state, role) => {
      const { mark } = setup({ state })
      const probe = (stylex.props(probeStyles[role]).className ?? '')
        .split(' ')
        .filter(Boolean)
      expect(probe.length).toBeGreaterThan(0)
      expect(probe.every((name) => mark.classList.contains(name))).toBe(true)
      expect(getComputedStyle(mark).borderTopStyle).toBe('none')
      expect(getComputedStyle(mark).backgroundImage).toBe('none')
    })

    it('outlines next and leaves it empty', () => {
      const { mark } = setup({ state: 'next' })
      const next = getComputedStyle(mark)
      expect(next.backgroundColor).toBe('rgba(0, 0, 0, 0)')
      expect(next.backgroundImage).toBe('none')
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

    // Late reads by its pattern, not its colour alone: a caution outline
    // over the caution and caution-stripe hatch at 135°.
    it.each(['md', 'xl'] as const)('hatches late at %s', (size) => {
      const caution = getComputedStyle(
        setup({ state: 'caution' }).mark,
      ).backgroundColor
      document.body.replaceChildren()
      const style = getComputedStyle(setup({ size, state: 'late' }).mark)
      expect(style.borderTopStyle).toBe('solid')
      expect(style.borderTopColor).toBe(caution)
      expect(style.backgroundImage).toMatch(
        /^repeating-linear-gradient\(135deg, /u,
      )
      expect(style.backgroundImage).toContain(caution)
    })

    // Missed is crossed by one stroke from the top right corner to the
    // bottom left, the line a gradient towards the bottom right runs along.
    it('crosses missed from the top right to the bottom left', () => {
      const done = getComputedStyle(setup().mark).backgroundColor
      document.body.replaceChildren()
      const style = getComputedStyle(setup({ state: 'missed' }).mark)
      expect(style.borderTopStyle).toBe('solid')
      expect(style.borderTopColor).toBe(done)
      expect(style.backgroundImage).toMatch(
        /^linear-gradient\(to right bottom, /u,
      )
      expect(style.backgroundImage).toContain(done)
      expect(style.backgroundImage).toContain('0.75px')
    })

    // Skipped is outlined in ink-muted, the label's colour, with a bar
    // across its middle.
    it('outlines skipped in ink-muted with a bar across it', () => {
      const { mark, status } = setup({ state: 'skipped' })
      const style = getComputedStyle(mark)
      const muted = getComputedStyle(status).color
      expect(style.borderTopStyle).toBe('solid')
      expect(style.borderTopColor).toBe(muted)
      expect(style.backgroundImage).toMatch(/^linear-gradient\(/u)
      expect(style.backgroundImage).not.toContain(' right')
      expect(style.backgroundImage).toContain(muted)
    })

    // On the diamond the stroke, the bar and the hatch turn back against its
    // 45°, so they read on screen as on the other shapes.
    it.each([
      ['late', /^repeating-linear-gradient\(90deg, /u],
      ['missed', /^linear-gradient\(to left bottom, /u],
      ['skipped', /^linear-gradient\(to right bottom, /u],
    ] as const)('turns the %s stroke back on the diamond', (state, image) => {
      const { mark } = setup({ shape: 'diamond', state })
      expect(getComputedStyle(mark).backgroundImage).toMatch(image)
    })

    // At xl the hatch is 2px stripes 3px apart, turned back on the diamond
    // as at md.
    it('turns the xl hatch back on the diamond', () => {
      const { mark } = setup({ shape: 'diamond', size: 'xl', state: 'late' })
      const image = getComputedStyle(mark).backgroundImage
      expect(image).toMatch(/^repeating-linear-gradient\(90deg, /u)
      expect(image).toContain('5px')
    })

    it.each(['missed', 'next', 'skipped', 'late'] as const)(
      'outlines %s 2px at xl',
      (state) => {
        const style = getComputedStyle(setup({ size: 'xl', state }).mark)
        expect(style.borderTopWidth).toBe('2px')
      },
    )

    // At xl the glyph carries missed's cross and skipped's minus, so the
    // outline is drawn alone.
    it.each(['missed', 'skipped'] as const)(
      'draws %s without its stroke at xl',
      (state) => {
        const style = getComputedStyle(setup({ size: 'xl', state }).mark)
        expect(style.backgroundImage).toBe('none')
      },
    )
  })

  describe('the glyph', () => {
    it.each(DEFAULT_GLYPHS)('draws its own glyph for %s at xl', (state, d) => {
      const slot = glyphOf(setup({ size: 'xl', state }).mark)
      expect(slot?.querySelector('path')?.getAttribute('d')).toBe(d)
    })

    it.each(['caution', 'next', 'now'] as const)(
      'draws no glyph of its own for %s',
      (state) => {
        expect(setup({ size: 'xl', state }).mark.childElementCount).toBe(0)
      },
    )

    it.each(STATES.filter((state) => state !== 'late'))(
      "draws the product's own glyph for %s",
      (state) => {
        const { getByTestId, mark } = setup({
          glyph: OWN_GLYPH,
          size: 'xl',
          state,
        })
        expect(glyphOf(mark)).toBe(getByTestId('own').parentElement)
        expect(mark.querySelectorAll('svg')).toHaveLength(1)
      },
    )

    it.each(
      DEFAULT_GLYPHS.flatMap(([state]) =>
        ([null, false, ''] as const).map((glyph) => [state, glyph] as const),
      ),
    )('draws none for %s given %j', (state, glyph) => {
      expect(setup({ glyph, size: 'xl', state }).mark.childElementCount).toBe(0)
    })

    // The hatch leaves no room for one.
    it('ignores the glyph with late', () => {
      expect(
        setup({ glyph: OWN_GLYPH, size: 'xl', state: 'late' }).mark
          .childElementCount,
      ).toBe(0)
    })

    it.each(
      (['md', 'lg'] as const).flatMap((size) =>
        (['done', 'missed', 'skipped', 'next'] as const).map(
          (state) => [size, state] as const,
        ),
      ),
    )('draws no glyph at %s for %s', (size, state) => {
      expect(
        setup({ glyph: OWN_GLYPH, size, state }).mark.childElementCount,
      ).toBe(0)
    })

    it.each([
      ['circle', 16],
      ['square', 16],
      ['pill', 14],
      ['diamond', 12],
    ] as const)('draws it at %spx in the %s', (shape, px) => {
      const slot = glyphOf(setup({ shape, size: 'xl' }).mark)!
      const style = getComputedStyle(slot)
      expect(style.fontSize).toBe(`${px}px`)
      expect(style.width).toBe(`${px}px`)
      expect(style.height).toBe(`${px}px`)
      const svg = slot.querySelector('svg')!.getBoundingClientRect()
      expect(svg.width).toBe(px)
    })

    // Weight 700 and unfilled, for a Material Symbols glyph drawn as text.
    it('sets the weight 700 and unfilled axes', () => {
      const slot = glyphOf(setup({ size: 'xl' }).mark)!
      const axes = getComputedStyle(slot).fontVariationSettings
      expect(axes).toContain('"FILL" 0')
      expect(axes).toContain('"wght" 700')
    })

    // The diamond turns 45°, so its glyph turns back to stand upright.
    it('stands the glyph upright in the diamond', () => {
      const slot = glyphOf(setup({ shape: 'diamond', size: 'xl' }).mark)!
      expect(getComputedStyle(slot).transform).toBe(
        'matrix(0.707107, -0.707107, 0.707107, 0.707107, 0, 0)',
      )
    })
  })

  // The mark is decoration: the words beside it say the state.
  describe('assistive technology', () => {
    it.each(
      (['md', 'lg', 'xl'] as const).flatMap((size) =>
        STATES.map((state) => [size, state] as const),
      ),
    )('hides the %s %s mark, glyph and all', (size, state) => {
      const { mark, status } = setup({ glyph: OWN_GLYPH, size, state })
      expect(mark.getAttribute('aria-hidden')).toBe('true')
      for (const element of mark.querySelectorAll('*')) {
        expect(element.closest('[aria-hidden="true"]')).toBe(mark)
      }
      expect(status.textContent).toBe('First item · done')
    })

    it('passes axe at every size and state', async () => {
      const view = render(
        <ul>
          {(['md', 'xl'] as const).flatMap((size) =>
            STATES.map((state) => (
              <StatusMark
                key={`${size}-${state}`}
                render={LIST_ITEM}
                size={size}
                state={state}
              >
                First item · {state}
              </StatusMark>
            )),
          )}
        </ul>,
      )
      const results = await axe.run(view.container)
      expect(results.violations).toEqual([])
    })
  })

  // The slash is not a direction: it runs the same way in both.
  describe('right to left', () => {
    it.each(['md', 'xl'] as const)(
      'puts the mark at the inline start at %s',
      (size) => {
        const view = render(
          <div dir="rtl">
            <StatusMark data-testid="status" size={size} state="missed">
              First item · missed
            </StatusMark>
          </div>,
        )
        const status = view.getByTestId('status')
        const mark = status.firstElementChild!
        const label = status.lastElementChild!
        expect(mark).not.toBe(label)
        expect(mark.getBoundingClientRect().left).toBeGreaterThan(
          label.getBoundingClientRect().left,
        )
      },
    )

    it.each(['missed', 'skipped', 'late'] as const)(
      'draws the %s mark unmirrored',
      (state) => {
        const ltr = getComputedStyle(setup({ state }).mark).backgroundImage
        document.body.replaceChildren()
        const view = render(
          <div dir="rtl">
            <StatusMark data-testid="status" state={state} />
          </div>,
        )
        const mark = view.getByTestId('status').firstElementChild!
        expect(getComputedStyle(mark).backgroundImage).toBe(ltr)
        expect(getComputedStyle(mark).transform).toBe('none')
      },
    )

    it('draws the glyph unmirrored', () => {
      const view = render(
        <div dir="rtl">
          <StatusMark data-testid="status" size="xl" />
        </div>,
      )
      const slot =
        view.getByTestId('status').firstElementChild!.firstElementChild!
      expect(getComputedStyle(slot).transform).toBe('none')
      expect(getComputedStyle(slot.firstElementChild!).transform).toBe('none')
    })
  })

  // A forced palette repaints backgrounds as the canvas, which would leave a
  // filled mark invisible, so the mark keeps its own colours with the
  // adjustment off.
  describe('forced colours', () => {
    it.each([
      ['done', 'canvastext'],
      ['caution', 'canvastext'],
      ['now', 'highlight'],
    ] as const)('fills the %s mark in %s', (state, color) => {
      const held = declarationsHeld(setup({ state }).mark, FORCED)
      expect(held.get('forced-color-adjust')).toBe('none')
      expect(held.get('background-color')?.toLowerCase()).toBe(color)
    })

    it.each([
      ['next', 'canvastext'],
      ['missed', 'canvastext'],
      ['late', 'canvastext'],
      ['skipped', 'graytext'],
    ] as const)('outlines the %s mark in %s', (state, color) => {
      const held = declarationsHeld(setup({ state }).mark, FORCED)
      expect(held.get('forced-color-adjust')).toBe('none')
      expect(held.get('border-top-color')?.toLowerCase()).toBe(color)
    })

    it.each([
      ['missed', 'canvastext'],
      ['skipped', 'graytext'],
    ] as const)('draws the %s stroke in %s', (state, color) => {
      const held = declarationsHeld(setup({ state }).mark, FORCED)
      expect(held.get('background-image')?.toLowerCase()).toContain(color)
    })

    it.each(['md', 'xl'] as const)(
      'hatches late in CanvasText on Canvas at %s',
      (size) => {
        const image = declarationsHeld(
          setup({ size, state: 'late' }).mark,
          FORCED,
        )
          .get('background-image')
          ?.toLowerCase()
        expect(image).toContain('canvastext 0')
        expect(image).toContain('canvas 2px')
      },
    )

    it.each([
      ['done', 'canvas'],
      ['caution', 'canvas'],
      ['now', 'highlighttext'],
      ['next', 'canvastext'],
      ['missed', 'canvastext'],
      ['skipped', 'graytext'],
    ] as const)('draws the %s glyph in %s', (state, color) => {
      const held = declarationsHeld(
        setup({ glyph: OWN_GLYPH, size: 'xl', state }).mark,
        FORCED,
      )
      expect(held.get('color')?.toLowerCase()).toBe(color)
    })
  })
})

// Marks are graphics, at 3:1 against the page, and so is a glyph against
// what it sits on; the label is text, at 4.5:1, in every scheme the library
// is shown in.
describe.each(SCHEMES)('a status mark in %s', (_name, scheme) => {
  it.each(
    (['md', 'xl'] as const).flatMap((size) =>
      STATES.map((state) => [size, state] as const),
    ),
  )('draws the %s %s mark apart from the page', (size, state) => {
    drawn(
      scheme,
      <StatusMark size={size} state={state}>
        First item
      </StatusMark>,
      (root, { paper }) => {
        const mark = root.querySelector('[aria-hidden]')!
        expect(contrastOf(edgeOf(mark, state), paper)).toBeGreaterThanOrEqual(3)
      },
    )
  })

  it.each(STATES.filter((state) => state !== 'late'))(
    'draws the %s glyph apart from what it sits on',
    (state) => {
      drawn(
        scheme,
        <StatusMark glyph={OWN_GLYPH} size="xl" state={state}>
          First item
        </StatusMark>,
        (root, { paper }) => {
          const mark = root.querySelector('[aria-hidden]')!
          const ground = FILLED.has(state)
            ? getComputedStyle(mark).backgroundColor
            : paper
          const glyph = root.querySelector('[data-testid="own"]')!
          expect(
            contrastOf(getComputedStyle(glyph).color, ground),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    },
  )

  it.each(DEFAULT_GLYPHS.map(([state]) => state))(
    'draws the %s mark its own glyph apart from what it sits on',
    (state) => {
      drawn(
        scheme,
        <StatusMark size="xl" state={state}>
          First item
        </StatusMark>,
        (root, { paper }) => {
          const mark = root.querySelector('[aria-hidden]')!
          const ground = FILLED.has(state)
            ? getComputedStyle(mark).backgroundColor
            : paper
          const glyph = mark.querySelector('svg')!
          expect(
            contrastOf(getComputedStyle(glyph).color, ground),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    },
  )

  it.each(
    GROUNDS.flatMap((ground) =>
      (['done', 'caution', 'now'] as const).map(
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
