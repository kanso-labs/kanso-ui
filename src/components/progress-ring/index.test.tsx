import robotoMono from '@fontsource-variable/roboto-mono/files/roboto-mono-latin-wght-normal.woff2'
import * as stylex from '@stylexjs/stylex'
import { render, screen, waitFor } from '@testing-library/react'
import axe from 'axe-core'
import { I18nProvider } from 'react-aria-components'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { ProgressRingProps } from '.'

import ProgressRing from '.'
import {
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  SCHEMES,
  settle,
} from '../../styles/contrast.testing'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'
import { ThemeScope } from '../../theme-scope'

const widths = stylex.create({
  narrow: { inlineSize: '320px' },
  phone: { inlineSize: '343px' },
  wide: { inlineSize: '600px' },
})

const TIMER: ProgressRingProps = {
  caption: 'Ends 3:00 pm',
  kind: 'timer',
  label: 'Practice session',
  maxValue: 50,
  statusLabel: 'Running',
  value: 22,
  valueLabel: '28:00',
  valueText: '28 minutes left',
}

function arcOf(root: Element) {
  return root.querySelector<SVGCircleElement>('[data-arc]')
}

/** The words inside the ring, below `root`. */
function contentOf(root: Element) {
  const content = root.querySelector('[data-testid="ring"] > div')
  if (content === null) {
    throw new Error('expected the content')
  }
  return content
}

function liveText() {
  return [...document.querySelectorAll('[aria-live="polite"]')]
    .map((region) => region.textContent)
    .join(' ')
}

function ring(
  props: Partial<ProgressRingProps> = {},
  width: keyof typeof widths = 'wide',
) {
  return (
    <div {...stylex.props(widths[width])}>
      <ProgressRing data-testid="ring" {...TIMER} {...props} />
    </div>
  )
}

function setup(
  props: Partial<ProgressRingProps> = {},
  width: keyof typeof widths = 'wide',
) {
  const view = render(ring(props, width))
  return { ...view, root: view.getByTestId('ring') }
}

function trackOf(root: Element) {
  const track = root.querySelector<SVGCircleElement>('[data-track]')
  if (track === null) {
    throw new Error('expected the track')
  }
  return track
}

// The number's size as a text zoom draws it, declared through a scope as a
// consumer's override is: the theme's variables resolve where they are
// declared, so the scope re-declares them.
const ENLARGED = {
  '96px': { '--kui-typography-t-figure-hero-size': '96px' },
  '128px': {
    '--kui-typography-t-figure-hero-line-height': '144px',
    '--kui-typography-t-figure-hero-size': '128px',
  },
}

function enlarged(
  size: keyof typeof ENLARGED,
  width: keyof typeof widths,
  props: Partial<ProgressRingProps> = {},
) {
  return render(
    <ThemeScope theme={ENLARGED[size]}>{ring(props, width)}</ThemeScope>,
  ).getByTestId('ring')
}

/**
 * How far the number's farthest corner reaches past the inside edge of the
 * stroke, in pixels: zero or less is clear of it.
 */
function overlapOfStroke(root: HTMLElement, stroke: number, diameter: number) {
  const box = root.getBoundingClientRect()
  const number = root.querySelector('[data-number]')!.getBoundingClientRect()
  const scale = box.width / diameter
  const inner = box.width / 2 - stroke * scale
  const centreX = box.left + box.width / 2
  const centreY = box.top + box.height / 2
  const corners = [
    [number.left, number.top],
    [number.right, number.top],
    [number.left, number.bottom],
    [number.right, number.bottom],
  ]
  // The line box is taller than the figures; the glyphs sit in its middle
  // 70%, which is what can meet the stroke.
  const inset = number.height * 0.15
  return Math.max(
    ...corners.map(
      ([x, y]) =>
        Math.hypot(
          x - centreX,
          (y < centreY ? y + inset : y - inset) - centreY,
        ) - inner,
    ),
  )
}

// The number is measured in the face the tokens name, the one Storybook
// loads, rather than a fallback whose advance differs.
const MONO = new FontFace('Roboto Mono', `url(${robotoMono}) format('woff2')`, {
  weight: '100 700',
})

beforeAll(async () => {
  document.fonts.add(MONO)
  await MONO.load()
})

afterAll(() => {
  document.fonts.delete(MONO)
})

describe('progress ring', () => {
  describe('as a timer', () => {
    it('is a timer that does not speak as it counts', () => {
      const { root } = setup()
      expect(root.getAttribute('role')).toBe('timer')
      expect(root.getAttribute('aria-live')).toBe('off')
    })

    it('is named by its label, state, spoken value and line under', () => {
      setup()
      expect(
        screen.getByRole('timer', {
          name: 'Practice session, Running, 28 minutes left, Ends 3:00 pm',
        }),
      ).toBeTruthy()
    })

    it('says the drawn value where no spoken one is given', () => {
      const { root } = setup({ caption: undefined, valueText: undefined })
      expect(root.getAttribute('aria-label')).toBe(
        'Practice session, Running, 28:00',
      )
    })

    it("joins its words with the locale's joiner", () => {
      render(
        <I18nProvider locale="ar-EG">
          <ProgressRing {...TIMER} caption={undefined} data-testid="ring" />
        </I18nProvider>,
      )
      expect(screen.getByTestId('ring').getAttribute('aria-label')).toBe(
        'Practice session وRunning و28 minutes left',
      )
    })
  })

  describe('as an amount', () => {
    it('is a progress bar with its scale, value and value text', () => {
      const { root } = setup({
        caption: 'Goal 10,000',
        kind: 'amount',
        label: 'Steps today',
        maxValue: 10_000,
        statusLabel: 'Paused',
        value: 6240,
        valueLabel: '6,240',
        valueText: '6,240 steps',
      })
      expect(root.getAttribute('role')).toBe('progressbar')
      expect(root.getAttribute('aria-label')).toBe('Steps today')
      expect(root.getAttribute('aria-valuemin')).toBe('0')
      expect(root.getAttribute('aria-valuemax')).toBe('10000')
      expect(root.getAttribute('aria-valuenow')).toBe('6240')
      expect(root.getAttribute('aria-valuetext')).toBe(
        'Paused, 6,240 steps, Goal 10,000',
      )
    })

    it('holds the value it reports to its scale', () => {
      const { root } = setup({ kind: 'amount', maxValue: 10, value: 12 })
      expect(root.getAttribute('aria-valuenow')).toBe('10')
    })
  })

  describe('the content', () => {
    it('hides the drawing and the words inside', () => {
      const { root } = setup()
      const hidden = [...root.children].map((child) =>
        child.getAttribute('aria-hidden'),
      )
      expect(hidden).toEqual(['true', 'true'])
      expect(root.textContent).toBe('Running28:00Ends 3:00 pm')
    })

    it('sets the number in the mono face, tabular and nowrap', () => {
      const { root } = setup()
      const number = root.querySelector('[data-number]')!
      const style = getComputedStyle(number)
      expect(style.fontFamily).toContain('Mono')
      expect(style.fontVariantNumeric).toBe('tabular-nums')
      expect(style.fontWeight).toBe('400')
      expect(Number.parseFloat(style.fontSize)).toBeCloseTo(64, 1)
      expect(style.letterSpacing).toBe('-1px')
      expect(Number.parseFloat(style.lineHeight)).toBeCloseTo(72, 1)
    })

    it('draws 280px with a 14px stroke, and 340px with 16px at lg', () => {
      const { rerender, root } = setup()
      expect(root.getBoundingClientRect().width).toBeCloseTo(280, 0)
      expect(trackOf(root).getAttribute('stroke-width')).toBe('14')
      rerender(ring({ size: 'lg' }))
      expect(root.getBoundingClientRect().width).toBeCloseTo(340, 0)
      expect(trackOf(root).getAttribute('stroke-width')).toBe('16')
      expect(
        Number.parseFloat(
          getComputedStyle(root.querySelector('[data-number]')!).fontSize,
        ),
      ).toBeCloseTo(76, 1)
    })
  })

  describe('states', () => {
    it('runs the arc for the value’s share, with round caps', () => {
      const { root } = setup()
      const arc = arcOf(root)!
      expect(arc.getAttribute('stroke-dasharray')).toBe('44 100')
      expect(arc.getAttribute('stroke-linecap')).toBe('round')
    })

    it('draws no arc at nothing', () => {
      const { root } = setup({ value: 0 })
      expect(arcOf(root)).toBeNull()
    })

    it('opens the eyebrow on the accent pill while active', () => {
      const { root } = setup()
      const eyebrow = root.children[1].firstElementChild!
      // The pill and the word, and no glyph.
      expect(eyebrow.children).toHaveLength(2)
      expect(eyebrow.querySelector('svg')).toBeNull()
      expect(eyebrow.lastElementChild?.textContent).toBe('Running')
      const pill = eyebrow.firstElementChild!.getBoundingClientRect()
      expect([pill.width, pill.height]).toEqual([14, 8])
    })

    it('draws a pause glyph and the word at 600 while paused', () => {
      const { root } = setup({ status: 'paused', statusLabel: 'Paused' })
      const eyebrow = root.children[1].firstElementChild!
      expect(eyebrow.querySelector('svg path')?.getAttribute('d')).toBe(
        'M14 19V5h4v14h-4Zm-8 0V5h4v14H6Z',
      )
      expect(getComputedStyle(eyebrow.lastElementChild!).fontWeight).toBe('600')
    })

    it('draws the whole ring with a check when done', () => {
      const { root } = setup({ status: 'done', statusLabel: 'Done', value: 3 })
      const arc = arcOf(root)!
      expect(arc.getAttribute('stroke-dasharray')).toBe('100 100')
      expect(arc.getAttribute('stroke-linecap')).toBe('butt')
      expect(root.children[1].querySelector('svg')).not.toBeNull()
    })

    it('draws the arc in the accent while active and in ink otherwise', () => {
      for (const status of ['active', 'paused', 'done'] as const) {
        drawn(SCHEMES[2][1], ring({ status }), (root, { accent, ink }) => {
          const arc = arcOf(root)!
          expect(settle(arc).stroke).toBe(status === 'active' ? accent : ink)
        })
      }
    })
  })

  describe('announcing a change of state', () => {
    it('says nothing as it mounts', async () => {
      setup({ label: 'Mounted ring' })
      await new Promise((resolve) => setTimeout(resolve, 200))
      expect(liveText()).not.toContain('Mounted ring')
    })

    it('says a new state once, with its label', async () => {
      const { rerender } = setup({ label: 'Changing ring' })
      rerender(ring({ label: 'Changing ring', value: 23 }))
      rerender(
        ring({
          label: 'Changing ring',
          status: 'paused',
          statusLabel: 'Paused',
        }),
      )
      await waitFor(() => {
        expect(liveText()).toContain('Changing ring, Paused')
      })
      expect(liveText().split('Changing ring').length - 1).toBe(1)
    })
  })

  describe('a longer number', () => {
    it('sets "28:00" at its style’s size at rest', () => {
      const { root } = setup()
      const number = root.querySelector<HTMLElement>('[data-number]')!
      expect(Number.parseFloat(getComputedStyle(number).fontSize)).toBeCloseTo(
        64,
        1,
      )
    })

    it.each([
      ['md', 64, 14, 280],
      ['lg', 76, 16, 340],
    ] as const)(
      'sets "10,000" at its style’s size at rest in %s, clear of the stroke',
      (size, style, stroke, diameter) => {
        const { root } = setup({ size, valueLabel: '10,000' })
        const number = root.querySelector<HTMLElement>('[data-number]')!
        expect(
          Number.parseFloat(getComputedStyle(number).fontSize),
        ).toBeCloseTo(style, 1)
        expect(overlapOfStroke(root, stroke, diameter)).toBeLessThanOrEqual(0)
      },
    )

    it.each(['md', 'lg'] as const)(
      'sets "1:28:00" clear of the stroke at rest in %s',
      (size) => {
        const { root } = setup({ size, valueLabel: '1:28:00' })
        const [stroke, diameter] = size === 'md' ? [14, 280] : [16, 340]
        expect(root.getBoundingClientRect().width).toBeCloseTo(diameter, 0)
        expect(overlapOfStroke(root, stroke, diameter)).toBeLessThanOrEqual(0)
      },
    )
  })

  describe('enlarged text', () => {
    it('grows with its number, up to its container', () => {
      expect(
        enlarged('96px', 'wide').getBoundingClientRect().width,
      ).toBeCloseTo(420, 0)
    })

    it('grows to twice its size at twice the number', () => {
      expect(
        enlarged('128px', 'wide').getBoundingClientRect().width,
      ).toBeCloseTo(560, 0)
    })

    it('keeps the line height to the number’s capped size', () => {
      const number = enlarged('128px', 'phone').querySelector<HTMLElement>(
        '[data-number]',
      )!
      const style = getComputedStyle(number)
      expect(Number.parseFloat(style.lineHeight)).toBeCloseTo(
        Number.parseFloat(style.fontSize) * (72 / 64),
        0,
      )
    })

    it('sets "1:28:00" clear of the stroke at 200% in a 320px ring', () => {
      const root = enlarged('128px', 'narrow', { valueLabel: '1:28:00' })
      expect(root.getBoundingClientRect().width).toBeCloseTo(320, 0)
      expect(overlapOfStroke(root, 14, 280)).toBeLessThanOrEqual(0)
    })

    it('holds the number to the ring’s width at a phone’s', () => {
      const root = enlarged('128px', 'phone')
      const width = root.getBoundingClientRect().width
      expect(width).toBeCloseTo(343, 0)
      const number = root.querySelector<HTMLElement>('[data-number]')!
      expect(overlapOfStroke(root, 14, 280)).toBeLessThanOrEqual(0)
      expect(Number.parseFloat(getComputedStyle(number).fontSize)).toBeLessThan(
        128,
      )
    })
  })

  describe('right to left', () => {
    it('runs the arc clockwise from twelve, unmirrored', () => {
      render(
        <I18nProvider locale="ar-EG">
          <div dir="rtl">{ring()}</div>
        </I18nProvider>,
      )
      const ringDrawn = screen.getByTestId('ring')
      const svg = ringDrawn.querySelector('svg')!
      // A quarter turn back, and no flip.
      expect(getComputedStyle(svg).transform).toBe('matrix(0, -1, 1, 0, 0, 0)')
      expect(getComputedStyle(ringDrawn).direction).toBe('rtl')
    })
  })

  describe('forced colours', () => {
    const FORCED = 'forced-colors: active'

    it.each(['paused', 'done'] as const)(
      'draws the %s glyph in CanvasText',
      (status) => {
        const { root } = setup({ status })
        const glyph = root.querySelector<SVGElement>('[aria-hidden] span svg')
        expect(glyph).not.toBeNull()
        expect(declarationsHeld(glyph!, FORCED).get('color')).toBe('canvastext')
      },
    )

    it('keeps the arc and the track in distinct system colours', () => {
      const { rerender, root } = setup()
      expect(declarationsHeld(arcOf(root)!, FORCED).get('stroke')).toBe(
        'highlight',
      )
      expect(declarationsHeld(trackOf(root), FORCED).get('stroke')).toBe(
        'graytext',
      )
      rerender(ring({ status: 'paused' }))
      expect(declarationsHeld(arcOf(root)!, FORCED).get('stroke')).toBe(
        'canvastext',
      )
      expect(
        getComputedStyle(root.querySelector('svg')!).forcedColorAdjust,
      ).toBe('none')
    })
  })

  describe('reduced motion', () => {
    it('moves the arc at rest and not under reduced motion', () => {
      const { root } = setup()
      const { reduced, resting } = reducedMotionOf(
        arcOf(root)!,
        'transition-duration',
      )
      expect(resting).not.toBe('0s')
      expect(resting).toBeDefined()
      expect(reduced).toBe('0s')
    })
  })

  describe('assistive technology', () => {
    it.each([
      ['active', 'timer'],
      ['paused', 'timer'],
      ['done', 'timer'],
      ['active', 'amount'],
      ['paused', 'amount'],
      ['done', 'amount'],
    ] as const)('passes axe %s as a %s', async (status, kind) => {
      const { container } = setup({ kind, status })
      const { violations } = await axe.run(container)
      expect(violations).toEqual([])
    })
  })
})

// The arc in every state at 3:1 against the track and the page, the glyphs
// at 3:1 on the page, and the words at 4.5:1, in every scheme the library is
// shown in. The marks are counted before they are read.
describe.each([...SCHEMES, ...DEMO_SCHEMES])(
  'a progress ring in %s',
  (_name, scheme) => {
    it.each(['active', 'paused', 'done'] as const)(
      'draws its %s arc readable',
      (status) => {
        drawn(
          scheme,
          ring({ status, statusLabel: 'Label' }),
          (root, { paper, surface }) => {
            const arc = arcOf(root)
            const glyphs = [...contentOf(root).querySelectorAll('svg')]
            expect(arc).not.toBeNull()
            expect(glyphs).toHaveLength(status === 'active' ? 0 : 1)
            const stroke = settle(arc!).stroke
            const track = getComputedStyle(trackOf(root)).stroke
            for (const ground of [track, paper, surface]) {
              expect(contrastOf(stroke, ground)).toBeGreaterThanOrEqual(3)
            }
            for (const glyph of glyphs) {
              for (const ground of [paper, surface]) {
                expect(
                  contrastOf(getComputedStyle(glyph).color, ground),
                ).toBeGreaterThanOrEqual(3)
              }
            }
          },
        )
      },
    )

    it('sets its words readable on the page', () => {
      drawn(scheme, ring(), (root, { paper, surface }) => {
        const content = contentOf(root)
        const words = [...content.querySelectorAll('span')].filter(
          (span) => span.childElementCount === 0 && span.textContent !== '',
        )
        expect(words.map((word) => word.textContent)).toEqual([
          'Running',
          '28:00',
          'Ends 3:00 pm',
        ])
        for (const word of words) {
          for (const ground of [paper, surface]) {
            expect(
              contrastOf(getComputedStyle(word).color, ground),
            ).toBeGreaterThanOrEqual(4.5)
          }
        }
      })
    })
  },
)
