import * as stylex from '@stylexjs/stylex'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { TagProps } from '.'

import Tag from '.'
import { contrastOf, drawn, SCHEMES } from '../../styles/contrast.testing'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'

// Compared against elements styled straight from the tokens rather than hex
// literals, so the assertions pin which role a tone reaches for without also
// pinning what that role currently resolves to.
const probeStyles = stylex.create({
  accent: { backgroundColor: colors.accent, color: colors.onAccent },
  'accent-soft': {
    backgroundColor: colors.accentSoft,
    color: colors.onAccentSoft,
  },
  caution: { backgroundColor: colors.cautionSoft, color: colors.onCautionSoft },
  critical: {
    backgroundColor: colors.criticalSoft,
    color: colors.onCriticalSoft,
  },
  negative: {
    backgroundColor: colors.negativeSoft,
    color: colors.onNegativeSoft,
  },
  neutral: { backgroundColor: colors.container, color: colors.ink },
  outline: { borderColor: colors.outline },
  positive: {
    backgroundColor: colors.positiveSoft,
    color: colors.onPositiveSoft,
  },
})

const TONES = [
  'neutral',
  'accent',
  'accent-soft',
  'positive',
  'caution',
  'negative',
  'critical',
] as const

const LIST_ITEM = <li />
const ICON = <svg data-testid="icon" />
const FORCED_COLORS = 'forced-colors: active'

afterEach(() => {
  vi.restoreAllMocks()
})

// A product colour's scheme, where every tone resolves to a pair of its
// own. Under the library's own scheme, which sets no product colour,
// `accent-soft` is the plain container under ink, as `neutral` is.
const [, VIOLET] = SCHEMES.find(([name]) => name === 'Violet light')!

const TONE_ELEMENTS = (
  <div>
    {TONES.map((tone) => (
      <div
        data-testid={`probe-${tone}`}
        key={tone}
        {...stylex.props(probeStyles[tone])}
      />
    ))}
    {TONES.map((tone) => (
      <Tag data-testid={`tag-${tone}`} key={tone} tone={tone}>
        Label
      </Tag>
    ))}
  </div>
)

function pairOf(element: HTMLElement) {
  const style = getComputedStyle(element)
  return `${style.backgroundColor} ${style.color}`
}

function setup(props: Partial<Parameters<typeof Tag>[0]> = {}) {
  const view = render(
    <Tag data-testid="tag" {...props}>
      {props.children ?? 'Label'}
    </Tag>,
  )
  return { ...view, tag: view.getByTestId('tag') }
}

describe('tag', () => {
  describe('structure', () => {
    it('renders a span carrying its children', () => {
      const { tag } = setup()
      expect(tag.tagName).toBe('SPAN')
      expect(tag.textContent).toBe('Label')
    })

    it('renders as another element when given one', () => {
      const { tag } = setup({ render: LIST_ITEM })
      expect(tag.tagName).toBe('LI')
      expect(tag.textContent).toBe('Label')
    })

    it('passes attributes through to the element', () => {
      const { tag } = setup({ id: 'status', title: 'Supporting line' })
      expect(tag.id).toBe('status')
      expect(tag.getAttribute('title')).toBe('Supporting line')
    })

    it('draws an icon before the words, hidden from assistive technology', () => {
      const { tag } = setup({ icon: ICON })
      const slot = screen.getByTestId('icon').parentElement!
      expect(slot.getAttribute('aria-hidden')).toBe('true')
      expect(tag.firstElementChild).toBe(slot)
      expect(tag.textContent).toBe('Label')
      const style = getComputedStyle(slot)
      expect(style.inlineSize).toBe('16px')
      expect(style.blockSize).toBe('16px')
      expect(style.marginInlineStart).toBe('-2px')
    })
  })

  // The line between this and Chip. A chip is a two-state button and says so
  // through aria-pressed; a tag that grew any of this would put a control
  // in the accessibility tree that nothing can operate.
  describe('semantics', () => {
    it('takes no interaction', () => {
      const { tag } = setup()
      expect(tag.getAttribute('role')).toBe(null)
      expect(tag.getAttribute('aria-pressed')).toBe(null)
      expect(tag.getAttribute('tabindex')).toBe(null)
      expect(tag.closest('button')).toBe(null)
    })
  })

  describe("Kanso's pill", () => {
    it('is 26px tall, 10px either side, with a full corner', () => {
      const { tag } = setup()
      const style = getComputedStyle(tag)
      expect(tag.getBoundingClientRect().height).toBe(26)
      expect(style.paddingLeft).toBe('10px')
      expect(style.paddingRight).toBe('10px')
      expect(style.borderTopWidth).toBe('0px')
      expect(Number.parseFloat(style.borderTopLeftRadius)).toBeGreaterThan(100)
      expect(style.boxSizing).toBe('border-box')
    })

    it('sets its words at 12/16 and weight 700, on a fixed advance', () => {
      const { tag } = setup({ children: '01' })
      const style = getComputedStyle(tag)
      expect(style.fontSize).toBe('12px')
      expect(style.lineHeight).toBe('16px')
      expect(style.fontWeight).toBe('700')
      expect(style.fontVariantNumeric).toBe('tabular-nums')
      expect(style.whiteSpace).toBe('nowrap')
    })

    it('gives each tone its own container and on-colour', () => {
      drawn(VIOLET, TONE_ELEMENTS, () => {
        const expected = TONES.map((tone) =>
          pairOf(screen.getByTestId(`probe-${tone}`)),
        )
        // Seven roles that resolved to one pair would make every assertion
        // here pass without proving anything.
        expect(new Set(expected).size).toBe(TONES.length)
        expect(
          TONES.map((tone) => pairOf(screen.getByTestId(`tag-${tone}`))),
        ).toEqual(expected)
      })
    })

    it('draws neutral by default', () => {
      const plain = setup()
      const classes = plain.tag.className
      plain.unmount()
      expect(setup({ tone: 'neutral' }).tag.className).toBe(classes)
    })

    it('has no state and no motion', () => {
      const { tag } = setup()
      expect(getComputedStyle(tag).transitionDuration).toBe('0s')
      expect(getComputedStyle(tag).animationName).toBe('none')
    })
  })

  describe('dashed', () => {
    it('draws a 1px dashed outline border with no fill, under ink', () => {
      drawn(
        VIOLET,
        <div>
          <div
            data-testid="probe"
            {...stylex.props(probeStyles.neutral, probeStyles.outline)}
          />
          <Tag data-testid="tag" icon={ICON} variant="dashed">
            Not sent yet
          </Tag>
        </div>,
        () => {
          const probe = getComputedStyle(screen.getByTestId('probe'))
          const tag = screen.getByTestId('tag')
          const style = getComputedStyle(tag)
          expect(style.borderTopStyle).toBe('dashed')
          expect(style.borderTopWidth).toBe('1px')
          expect(style.borderTopColor).toBe(probe.borderTopColor)
          expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
          expect(style.color).toBe(probe.color)
        },
      )
    })

    it("keeps the filled tag's height, width and type", () => {
      render(
        <div>
          <Tag data-testid="filled">Not sent yet</Tag>
          <Tag data-testid="tag" variant="dashed">
            Not sent yet
          </Tag>
        </div>,
      )
      const tag = screen.getByTestId('tag')
      const style = getComputedStyle(tag)
      expect(tag.getBoundingClientRect().height).toBe(26)
      // The border comes out of the padding, so the words sit 10px from the
      // edge, as a filled tag's do.
      expect(style.paddingLeft).toBe('9px')
      expect(style.paddingRight).toBe('9px')
      expect(tag.getBoundingClientRect().width).toBe(
        screen.getByTestId('filled').getBoundingClientRect().width,
      )
      expect(style.fontSize).toBe('12px')
      expect(style.fontWeight).toBe('700')
      expect(Number.parseFloat(style.borderTopLeftRadius)).toBeGreaterThan(100)
    })

    it('hides its glyph from assistive technology', () => {
      setup({ icon: ICON, variant: 'dashed' })
      expect(
        screen.getByTestId('icon').parentElement!.getAttribute('aria-hidden'),
      ).toBe('true')
    })

    it('does not warn', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      setup({ variant: 'dashed' }).unmount()
      setup({ tone: 'neutral', variant: 'dashed' })
      expect(warn).not.toHaveBeenCalled()
    })

    it('takes the neutral tone alone', () => {
      // @ts-expect-error -- a dashed tag reads by its outline, not by colour
      const props: TagProps = { tone: 'caution', variant: 'dashed' }
      expect(props.variant).toBe('dashed')
    })
  })

  describe('forced colours', () => {
    it('keeps the dashed border, in CanvasText', () => {
      const { tag } = setup({ variant: 'dashed' })
      const held = declarationsHeld(tag, FORCED_COLORS)
      expect(held.get('border-top-style')).toBe('dashed')
      expect(held.get('border-top-color')?.toLowerCase()).toBe('canvastext')
      expect(held.get('forced-color-adjust')).toBe('auto')
    })

    it('draws a CanvasText border in place of its fill', () => {
      const { tag } = setup({ tone: 'caution' })
      const held = declarationsHeld(tag, FORCED_COLORS)
      expect(held.get('border-top-style')).toBe('solid')
      expect(held.get('border-top-color')?.toLowerCase()).toBe('canvastext')
      expect(held.get('forced-color-adjust')).toBe('auto')
    })
  })

  describe('deprecations', () => {
    it('draws accent-soft for tone="primary" and warns once', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const accent = setup({ tone: 'accent-soft' })
      const classes = accent.tag.className
      accent.unmount()
      expect(warn).not.toHaveBeenCalled()

      const old = setup({ tone: 'primary' })
      expect(old.tag.className).toBe(classes)
      old.unmount()
      setup({ tone: 'primary' })
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(`Tag's tone="primary" is deprecated`),
      )
    })

    it('draws the filled tag for variant="outlined" and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const filled = setup({ tone: 'positive' })
      const classes = filled.tag.className
      filled.unmount()

      const old = setup({ tone: 'positive', variant: 'outlined' })
      expect(old.tag.className).toBe(classes)
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(`Tag's variant="outlined" is deprecated`),
      )
    })
  })
})

describe.each(SCHEMES)('tag in %s', (_name, scheme) => {
  it.each(TONES)('draws %s at 4.5:1 and its icon on the same pair', (tone) => {
    drawn(
      scheme,
      <Tag icon={ICON} tone={tone}>
        Label
      </Tag>,
      () => {
        const tag = screen.getByText('Label')
        const style = getComputedStyle(tag)
        expect(
          contrastOf(style.color, style.backgroundColor),
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          getComputedStyle(screen.getByTestId('icon').parentElement!).color,
        ).toBe(style.color)
      },
    )
  })
})

// A dashed tag has no fill of its own, so it is read against whatever it
// sits on: the page and a surface are the two grounds it is drawn on.
describe.each(SCHEMES)('dashed tag in %s', (_name, scheme) => {
  it.each(['paper', 'surface'] as const)(
    'reads at 4.5:1 with a 3:1 boundary on %s',
    (ground) => {
      drawn(
        scheme,
        <div>
          <div data-testid="probe" {...stylex.props(probeStyles.outline)} />
          <Tag icon={ICON} variant="dashed">
            Label
          </Tag>
        </div>,
        (_root, probes) => {
          const style = getComputedStyle(screen.getByText('Label'))
          expect(
            contrastOf(style.color, probes[ground]),
          ).toBeGreaterThanOrEqual(4.5)
          // The boundary is the dashed outline itself: with no border, the
          // colour read here would be `currentColor`, ink, which clears 3:1
          // without proving anything.
          expect(style.borderTopStyle).toBe('dashed')
          expect(style.borderTopWidth).toBe('1px')
          expect(style.borderTopColor).toBe(
            getComputedStyle(screen.getByTestId('probe')).borderTopColor,
          )
          expect(
            contrastOf(style.borderTopColor, probes[ground]),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    },
  )
})
