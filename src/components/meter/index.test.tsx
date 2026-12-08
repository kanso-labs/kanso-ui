import { composeStory } from '@storybook/react-vite'
import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { I18nProvider } from 'react-aria-components'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Meter from '.'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'
import meta, { Target } from './index.stories'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for without
// depending on the browser having applied a rule these tests are the first
// thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  accent: { backgroundColor: colors.accent },
  caution: { color: colors.caution },
  ink: { backgroundColor: colors.ink },
  inkMuted: { color: colors.inkMuted },
  negative: { backgroundColor: colors.negative },
  negativeText: { color: colors.negative },
  onInk: { backgroundColor: colors.onInk },
  positive: { backgroundColor: colors.positive },
  positiveText: { color: colors.positive },
  track: { backgroundColor: colors.container },
})

function classesOf(props: { className?: string | undefined }) {
  const classes = (props.className ?? '').split(' ').filter(Boolean)
  // An empty list would make every `every` below vacuously true, so it is a
  // broken assertion rather than a passing one.
  if (classes.length === 0) {
    throw new Error('expected the probe style to generate at least one class')
  }
  return classes
}

const CLASSES = {
  accent: classesOf(stylex.props(probeStyles.accent)),
  caution: classesOf(stylex.props(probeStyles.caution)),
  ink: classesOf(stylex.props(probeStyles.ink)),
  inkMuted: classesOf(stylex.props(probeStyles.inkMuted)),
  negative: classesOf(stylex.props(probeStyles.negative)),
  negativeText: classesOf(stylex.props(probeStyles.negativeText)),
  onInk: classesOf(stylex.props(probeStyles.onInk)),
  positive: classesOf(stylex.props(probeStyles.positive)),
  positiveText: classesOf(stylex.props(probeStyles.positiveText)),
  track: classesOf(stylex.props(probeStyles.track)),
}

const FORCED = 'forced-colors: active'

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

/** The height of the label row a meter in `tone` draws. */
function labelRowHeightUnder(tone: 'accent' | 'negative') {
  const { meter } = setup({ tone })
  const height = meter.firstElementChild?.getBoundingClientRect().height
  document.body.replaceChildren()
  return height
}

function markerOf(props: Partial<Parameters<typeof Meter>[0]>) {
  const { meter } = setup({ size: 'lg', tone: 'ink', ...props })
  const { parts, track } = trackOf(meter)
  const marker = parts[1]
  return { marker, track }
}

function segmentsOf(props: Partial<Parameters<typeof Meter>[0]>) {
  const { meter } = setup({ maxValue: 4, segments: 4, value: 2, ...props })
  return trackOf(meter)
}

function setup(props: Partial<Parameters<typeof Meter>[0]> = {}) {
  const view = render(<Meter label="Label" value={40} {...props} />)
  return { ...view, meter: view.getByRole('progressbar', { name: 'Label' }) }
}

/** The path a glyph draws, which is its shape. */
function shapeOf(glyph: Element | null) {
  return glyph?.querySelector('path')?.getAttribute('d') ?? null
}

/** The glyph a tone draws before the value, or null without one. */
function statusOf(meter: HTMLElement) {
  return meter.querySelector('svg')
}

/** The track, the last `<div>` the meter holds, and what it holds. */
function trackOf(meter: HTMLElement) {
  const track = meter.querySelector(':scope > div:last-of-type')
  if (!(track instanceof HTMLElement)) {
    throw new Error('expected the meter to draw a track')
  }
  const parts = [...track.children].filter(
    (part) => part instanceof HTMLElement,
  )
  return { parts, track }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('meter', () => {
  describe('semantics', () => {
    // getByRole with a name resolves through the accessible name, so finding
    // the meter this way is the label association itself.
    it('renders a meter named by its label', () => {
      const { meter } = setup()
      expect(meter.getAttribute('aria-valuenow')).toBe('40')
      expect(meter.getAttribute('aria-valuemin')).toBe('0')
      expect(meter.getAttribute('aria-valuemax')).toBe('100')
      expect(meter.getAttribute('aria-valuetext')).toBe('40%')
    })

    // Kanso's page asks for progressbar, which screen readers announce
    // evenly where they do not the meter role; nothing is left a meter.
    it('is a progress bar rather than a meter', () => {
      const view = setup()
      expect(view.meter.getAttribute('role')).toBe('progressbar')
      expect(view.queryByRole('meter', { queryFallbacks: true })).toBeNull()
    })

    // The role goes on through React Aria's `render`, and a call site's own
    // `render` is handed it too.
    it("hands the role to a call site's render", () => {
      const view = render(
        <Meter
          label="Label"
          // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop -- a call site's own render is what is under test
          render={(props) => <div {...props} data-rendered="" />}
          value={40}
        />,
      )
      const meter = view.getByRole('progressbar', { name: 'Label' })
      expect(meter.getAttribute('role')).toBe('progressbar')
      expect(meter.hasAttribute('data-rendered')).toBe(true)
    })

    // A screen reader hears no marker, so the Target story, which is the
    // documented way to draw one, says the target in its value text or its
    // caption.
    it('names the target in words where it marks one', () => {
      const Story = composeStory(Target, meta)
      const view = render(<Story />)
      const meter = view.getByRole('progressbar', { name: 'Label' })
      const spoken = [
        meter.getAttribute('aria-valuetext'),
        ...(meter.getAttribute('aria-describedby') ?? '')
          .split(' ')
          .filter(Boolean)
          .map((id) => document.getElementById(id)?.textContent),
      ].join(' ')
      expect(spoken).toMatch(/target 50%/i)
    })

    // A segmented meter counts items, so its value is drawn as Kanso writes
    // it, in figures, and heard in words, which a screen reader cannot
    // mistake for a fraction or a date.
    it('draws a segmented value in figures and says it in words', () => {
      const view = setup({ maxValue: 4, segments: 4, value: 2 })
      expect(view.meter.getAttribute('aria-valuetext')).toBe('2 of 4')
      expect(view.getByText('2/4')).not.toBeNull()
    })

    it('says how many are late after the count', () => {
      const view = setup({ late: 1, maxValue: 4, segments: 4, value: 2 })
      expect(view.meter.getAttribute('aria-valuetext')).toBe('2 of 4, 1 late')
    })

    // The count is done out of the range, so it starts from `minValue` and
    // stops at the range's end, as the bar and `aria-valuenow` do; the late
    // ones are as many as the range leaves room for after the done ones.
    it.each([
      [{ maxValue: 4, segments: 4, value: 5 }, '4/4', '4 of 4'],
      [{ maxValue: 4, segments: 4, value: -1 }, '0/4', '0 of 4'],
      [{ maxValue: 5, minValue: 1, segments: 4, value: 3 }, '2/4', '2 of 4'],
      [
        { late: 3, maxValue: 4, segments: 4, value: 2 },
        '2/4',
        '2 of 4, 2 late',
      ],
      [{ late: -1, maxValue: 4, segments: 4, value: 2 }, '2/4', '2 of 4'],
    ])('counts %o as %s, said %s', (props, figures, words) => {
      const view = setup(props)
      expect(view.getByText(figures)).not.toBeNull()
      expect(view.meter.getAttribute('aria-valuetext')).toBe(words)
    })

    // The library's words are the I18nProvider's locale's: its digits, its
    // plural forms and its list comma.
    it.each([
      ['de-DE', 2, 1, '2 von 4, 1 verspätet'],
      ['ru-RU', 1, 3, '1 из 4, 3 просрочено'],
      ['ar-EG', 2, 1, '٢ من ٤ ومتأخر واحد'],
      ['ja-JP', 2, 1, '4件中2件、1件遅れ'],
      ['ko-KR', 2, 1, '4개 중 2개, 1개 지연'],
      ['hu-HU', 2, 1, '4 közül 2, 1 késésben'],
      ['fi-FI', 2, 1, '2 neljästä, 1 myöhässä'],
      ['et-EE', 3, 0, '3 neljast'],
      ['tr-TR', 1, 2, 'dörtte 1, 2 gecikmiş'],
    ])('says the count in %s', (locale, value, late, expected) => {
      const view = render(
        <I18nProvider locale={locale}>
          <Meter
            label="Label"
            late={late}
            maxValue={4}
            segments={4}
            value={value}
          />
        </I18nProvider>,
      )
      expect(
        view
          .getByRole('progressbar', { name: 'Label' })
          .getAttribute('aria-valuetext'),
      ).toBe(expected)
    })

    // A runtime without Intl.ListFormat — an older engine, or Hermes as
    // React Native's copy of this meter runs on — still renders, and joins
    // with a plain comma. zh-CN is a locale no other test here renders, so
    // the separator kept per locale cannot answer from a run that had the
    // formatter; its own list comma is "、", so ", " is the fallback.
    it('joins with a comma where Intl.ListFormat is missing', () => {
      const original = Intl.ListFormat
      Object.defineProperty(Intl, 'ListFormat', {
        configurable: true,
        value: undefined,
        writable: true,
      })
      try {
        const view = render(
          <I18nProvider locale="zh-CN">
            <Meter label="Label" late={1} maxValue={4} segments={4} value={2} />
          </I18nProvider>,
        )
        expect(
          view
            .getByRole('progressbar', { name: 'Label' })
            .getAttribute('aria-valuetext'),
        ).toBe('4 项中的 2 项, 1 项逾期')
      } finally {
        Object.defineProperty(Intl, 'ListFormat', {
          configurable: true,
          value: original,
          writable: true,
        })
      }
    })

    // The product's own words, heard in place of the library's, while the
    // figures stay drawn.
    it('says valueText in place of the count, and draws the figures', () => {
      const view = setup({
        late: 1,
        maxValue: 4,
        segments: 4,
        value: 2,
        valueText: '2 of 4 steps, 1 late',
      })
      expect(view.meter.getAttribute('aria-valuetext')).toBe(
        '2 of 4 steps, 1 late',
      )
      expect(view.getByText('2/4')).not.toBeNull()
    })

    it('says valueText on a continuous meter too', () => {
      const view = setup({ valueText: 'Forty percent' })
      expect(view.meter.getAttribute('aria-valuetext')).toBe('Forty percent')
      expect(view.getByText('40%')).not.toBeNull()
    })

    it('keeps a segmented meter its own value label', () => {
      const view = setup({
        maxValue: 4,
        segments: 4,
        value: 2,
        valueLabel: '2 of 4 done',
      })
      expect(view.meter.getAttribute('aria-valuetext')).toBe('2 of 4 done')
    })

    it('takes a name from aria-label instead', () => {
      const view = render(<Meter aria-label="Label" value={40} />)
      expect(view.getByRole('progressbar', { name: 'Label' })).not.toBeNull()
    })

    it('reads the value on the range it is given', () => {
      const { meter } = setup({ maxValue: 5, minValue: 1, value: 4 })
      expect(meter.getAttribute('aria-valuenow')).toBe('4')
      expect(meter.getAttribute('aria-valuemin')).toBe('1')
      expect(meter.getAttribute('aria-valuemax')).toBe('5')
    })

    it('reads its value text from valueLabel', () => {
      const { meter } = setup({
        maxValue: 4,
        segments: 4,
        value: 2,
        valueLabel: '2 of 4 done, 1 late',
      })
      expect(meter.getAttribute('aria-valuetext')).toBe('2 of 4 done, 1 late')
    })

    // The caption is the meter's description, so a screen reader hears it
    // after the name and the value.
    it('is described by its caption', () => {
      const view = setup({ caption: 'Supporting line' })
      expect(view.meter).toHaveAccessibleDescription('Supporting line')
    })

    // A hatch is never drawn without its word: the meter writes the
    // library's own caption when the call site gives none. Its value
    // already says how many are late, so that caption is drawn and not
    // heard a second time.
    it('writes its own late caption, drawn and not heard twice', () => {
      const view = setup({ late: 1, maxValue: 4, segments: 4, value: 2 })
      const caption = view.getByText('1 late')
      expect(caption.getAttribute('aria-hidden')).toBe('true')
      expect(view.meter).toHaveAccessibleDescription('')
    })

    // Beside the product's own value text, which may not say it, the
    // library's caption describes the meter as any caption does.
    it.each([
      [{ valueText: '2 of 4 steps' }],
      [{ valueLabel: '2 of 4 steps' }],
    ])('describes the meter by its own late caption beside %o', (props) => {
      const view = setup({
        late: 1,
        maxValue: 4,
        segments: 4,
        value: 2,
        ...props,
      })
      expect(view.meter).toHaveAccessibleDescription('1 late')
    })

    it("draws the call site's caption in place of its own", () => {
      const view = setup({
        caption: 'One behind',
        late: 1,
        maxValue: 4,
        segments: 4,
        value: 2,
      })
      expect(view.queryByText('1 late')).toBeNull()
      expect(view.meter).toHaveAccessibleDescription('One behind')
    })

    it('draws no caption when told null', () => {
      const view = setup({
        caption: null,
        late: 1,
        maxValue: 4,
        segments: 4,
        value: 2,
      })
      expect(view.queryByText('1 late')).toBeNull()
    })

    it.each([
      ['an empty string', ''],
      ['false', false],
    ])('draws no caption when told %s', (_, caption) => {
      const view = setup({
        caption,
        late: 1,
        maxValue: 4,
        segments: 4,
        value: 2,
      })
      expect(view.meter.lastElementChild?.tagName).toBe('DIV')
      expect(view.meter.getAttribute('aria-describedby')).toBeNull()
    })

    // The late count is what the bar hatches, in whole segments, so the
    // words and the caption say how many are drawn hatched: a count wider
    // than its segments fills fewer of them, and a value between two
    // segments fills the nearer. A value exactly half a segment in fills
    // what React Aria's percentage rounds to, as the app's meter does.
    it.each([
      [{ late: 3, maxValue: 8, segments: 4, value: 4 }, '4 of 8, 2 late', 2, 2],
      [
        { late: 3, maxValue: 4, segments: 4, value: 2.5 },
        '2.5 of 4, 1 late',
        3,
        1,
      ],
      [{ late: 1, maxValue: 6, segments: 3, value: 1 }, '1 of 6, 1 late', 0, 1],
      [{ late: 3, maxValue: 6, segments: 3, value: 1 }, '1 of 6, 3 late', 0, 3],
      [
        { late: 1, maxValue: 3, segments: 3, value: 0.5 },
        '0.5 of 3, 1 late',
        0,
        1,
      ],
      [
        { late: 1, maxValue: 9, segments: 3, value: 1.5 },
        '1.5 of 9, 1 late',
        0,
        1,
      ],
    ])(
      'says and captions %o as hatched, %s',
      (props, words, filled, hatched) => {
        const view = setup(props)
        const hatching = trackOf(view.meter).parts.map((part) =>
          getComputedStyle(part).backgroundImage.includes(
            'repeating-linear-gradient',
          ),
        )
        expect(hatching.indexOf(true)).toBe(filled)
        expect(hatching.filter(Boolean)).toHaveLength(hatched)
        expect(view.meter.getAttribute('aria-valuetext')).toBe(words)
        expect(view.getByText(`${hatched} late`)).not.toBeNull()
      },
    )

    it('writes no late caption without any late', () => {
      const view = setup({ late: 0, maxValue: 4, segments: 4, value: 2 })
      expect(view.queryByText(/late/u)).toBeNull()
    })

    // After the spread, so a wrapper forwarding an unset description still
    // has the caption describe the meter, and one passing its own keeps it.
    it.each([
      [undefined, 'Supporting line'],
      ['other', 'Other line Supporting line'],
    ])(
      'joins the caption to aria-describedby %s',
      (describedBy, description) => {
        const view = render(
          <>
            <span id="other">Other line</span>
            <Meter
              aria-describedby={describedBy}
              caption="Supporting line"
              label="Label"
              value={40}
            />
          </>,
        )
        expect(
          view.getByRole('progressbar', { name: 'Label' }),
        ).toHaveAccessibleDescription(description)
      },
    )
  })

  describe('value', () => {
    // A meter is the number, so it is shown without being asked for —
    // the opposite default from ProgressIndicator's.
    it('shows the value beside the label', () => {
      const view = setup()
      expect(view.getByText('40%')).not.toBeNull()
    })

    it('hides the value when asked', () => {
      const view = setup({ showValue: false })
      expect(view.queryByText('40%')).toBeNull()
      expect(view.getByText('Label')).not.toBeNull()
    })

    it('formats the value the way it is told', () => {
      const view = setup({
        formatOptions: { style: 'unit', unit: 'gigabyte' },
        maxValue: 512,
        value: 318,
      })
      expect(view.getByText(/318/)).not.toBeNull()
    })

    it('draws no label row when there is neither a label nor a value', () => {
      const view = render(
        <Meter aria-label="Label" showValue={false} value={40} />,
      )
      const meter = view.getByRole('progressbar', { name: 'Label' })
      expect(meter.children).toHaveLength(1)
    })
  })

  // Kanso's `k-meter__head`: the label in `t-label` and `ink-muted`, and the
  // value in the mono face in `ink`.
  describe('the head row', () => {
    it("sets the label and the value in Kanso's type", () => {
      const view = setup()
      const label = getComputedStyle(view.getByText('Label'))
      const value = getComputedStyle(view.getByText('40%'))

      expect(label.fontSize).toBe('13px')
      expect(label.lineHeight).toBe('18px')
      expect(label.fontWeight).toBe('500')
      expect(hasClasses(view.getByText('Label'), CLASSES.inkMuted)).toBe(true)
      expect(value.fontSize).toBe('14px')
      expect(value.lineHeight).toBe('20px')
      expect(value.fontWeight).toBe('500')
      expect(value.fontFamily).toContain('Roboto Mono')
      expect(value.fontVariantNumeric).toBe('tabular-nums')
    })

    it('stacks the head row 6 above the track', () => {
      const { meter } = setup()
      expect(getComputedStyle(meter).rowGap).toBe('6px')
    })
  })

  describe('appearance', () => {
    // Kanso's page: a 4px track in `container` with 2px corners, the fill in
    // `accent` from its start, no stop and no gap.
    it("draws Kanso's track and fill", () => {
      const { meter } = setup({ value: 25 })
      const { parts, track } = trackOf(meter)
      const [fill] = parts
      const box = track.getBoundingClientRect()

      expect(parts).toHaveLength(1)
      expect(box.height).toBe(4)
      expect(getComputedStyle(track).borderTopLeftRadius).toBe('2px')
      expect(hasClasses(track, CLASSES.track)).toBe(true)
      expect(hasClasses(fill, CLASSES.accent)).toBe(true)
      expect(getComputedStyle(fill).borderTopLeftRadius).toBe('2px')
      expect(fill.getBoundingClientRect().left).toBeCloseTo(box.left, 1)
      expect(fill.getBoundingClientRect().width).toBeCloseTo(box.width / 4, 0)
    })

    it('starts the fill at the inline start, right to left', () => {
      const view = render(
        <div dir="rtl">
          <Meter label="Label" value={25} />
        </div>,
      )
      const { parts, track } = trackOf(
        view.getByRole('progressbar', { name: 'Label' }),
      )
      expect(parts[0]?.getBoundingClientRect().right).toBeCloseTo(
        track.getBoundingClientRect().right,
        1,
      )
    })

    // The page: the fill does not animate.
    it('does not animate the fill', () => {
      const { meter } = setup()
      const [fill] = trackOf(meter).parts
      expect(getComputedStyle(fill).transitionDuration).toBe('0s')
      expect(getComputedStyle(fill).animationName).toBe('none')
    })

    it.each([
      ['ink', CLASSES.ink],
      ['negative', CLASSES.negative],
      ['positive', CLASSES.positive],
    ] as const)('fills a %s meter in its role', (tone, classes) => {
      const { meter } = setup({ tone })
      const { parts, track } = trackOf(meter)
      expect(hasClasses(parts[0], classes)).toBe(true)
      expect(hasClasses(parts[0], CLASSES.accent)).toBe(false)
      expect(hasClasses(track, CLASSES.track)).toBe(true)
    })

    // Kanso's thick meter, 8px with 4px corners.
    it('draws the thick meter at size lg', () => {
      const { meter } = setup({ size: 'lg' })
      const { track } = trackOf(meter)
      expect(track.getBoundingClientRect().height).toBe(8)
      expect(getComputedStyle(track).borderTopLeftRadius).toBe('4px')
    })
  })

  describe('segments', () => {
    // One segment per item, 2px apart, the done ones in the tone and the
    // rest in `container`, on a track that draws nothing of its own.
    it('draws one segment per item', () => {
      const { parts, track } = segmentsOf({})
      expect(parts).toHaveLength(4)
      expect(hasClasses(track, CLASSES.track)).toBe(false)
      expect(parts.map((part) => hasClasses(part, CLASSES.accent))).toEqual([
        true,
        true,
        false,
        false,
      ])
      expect(hasClasses(parts[3], CLASSES.track)).toBe(true)
      const [first, second] = parts.map((part) => part.getBoundingClientRect())
      expect(second.left - first.right).toBeCloseTo(2, 1)
      expect(first.width).toBeCloseTo(second.width, 1)
    })

    // Late segments come after the done ones, hatched in `caution` and
    // `caution-stripe`, and the caption says so in `caution` at 700.
    it('hatches the late ones and says so in the caption', () => {
      const view = setup({
        caption: '1 late',
        late: 1,
        maxValue: 4,
        segments: 4,
        value: 2,
      })
      const { parts } = trackOf(view.meter)
      const late = parts[2]
      const image = getComputedStyle(late).backgroundImage

      expect(image).toContain('repeating-linear-gradient')
      expect(image).toContain('135deg')
      expect(getComputedStyle(parts[3]).backgroundImage).toBe('none')
      expect(getComputedStyle(parts[1]).backgroundImage).toBe('none')
      const caption = view.getByText('1 late')
      expect(hasClasses(caption, CLASSES.caution)).toBe(true)
      expect(getComputedStyle(caption).fontWeight).toBe('700')
    })

    it('draws a caption without late ones in ink-muted', () => {
      const view = setup({ caption: 'Supporting line' })
      const caption = view.getByText('Supporting line')
      expect(hasClasses(caption, CLASSES.inkMuted)).toBe(true)
      expect(getComputedStyle(caption).fontSize).toBe('12px')
      expect(getComputedStyle(caption).lineHeight).toBe('16px')
    })

    it.each([
      [0, 1],
      [12, 8],
      [3.4, 3],
    ])('draws %f segments as %i', (segments, drawn) => {
      const { meter } = setup({ segments })
      expect(trackOf(meter).parts).toHaveLength(drawn)
    })

    // The done ones start at the inline start, so right to left they are
    // the rightmost, with the late one after them to their left.
    it('draws the done ones from the inline start, right to left', () => {
      const view = render(
        <div dir="rtl">
          <Meter label="Label" late={1} maxValue={4} segments={4} value={2} />
        </div>,
      )
      const { parts } = trackOf(
        view.getByRole('progressbar', { name: 'Label' }),
      )
      const [first, second, late, empty] = parts.map((part) =>
        part.getBoundingClientRect(),
      )
      expect(first.left).toBeGreaterThan(second.left)
      expect(second.left).toBeGreaterThan(late.left)
      expect(late.left).toBeGreaterThan(empty.left)
      expect(hasClasses(parts[0], CLASSES.accent)).toBe(true)
      expect(getComputedStyle(parts[2]).backgroundImage).toContain(
        'repeating-linear-gradient',
      )
    })

    // Nothing on a segmented meter moves, as on a continuous one, so
    // reduced motion has nothing to stop.
    it('animates no segment', () => {
      const { parts } = segmentsOf({ late: 1 })
      for (const part of parts) {
        expect(getComputedStyle(part).transitionDuration).toBe('0s')
        expect(getComputedStyle(part).animationName).toBe('none')
      }
    })

    // A forced palette paints every background in a system colour, so the
    // done ones are `Highlight` and the ones not done keep an edge, which
    // is what tells them apart there.
    it('tells done from not done under forced colours', () => {
      const { parts } = segmentsOf({})
      expect(
        declarationsHeld(parts[0], FORCED)
          .get('background-color')
          ?.toLowerCase(),
      ).toBe('highlight')
      const edge = declarationsHeld(parts[3], FORCED)
      expect(edge.get('outline-color')?.toLowerCase()).toBe('canvastext')
      expect(edge.get('outline-style')).toBe('solid')
    })

    // A meter reports a value and is not a control: nothing in it takes
    // focus, so Tab passes it by.
    it('is not a focus stop', () => {
      const { meter } = setup({ late: 1, maxValue: 4, segments: 4, value: 2 })
      expect(meter.hasAttribute('tabindex')).toBe(false)
      expect(
        meter.querySelectorAll('a, button, input, [tabindex]'),
      ).toHaveLength(0)
    })

    // A hatch is a background image, which a forced palette would drop; it
    // is drawn in the mode's own colours with the adjustment turned off.
    it('keeps the hatch under forced colours', () => {
      const { parts } = segmentsOf({ late: 1 })
      const held = declarationsHeld(parts[2], FORCED)
      expect(held.get('forced-color-adjust')).toBe('none')
      expect(held.get('background-image')?.toLowerCase()).toContain(
        'canvastext',
      )
    })
  })

  describe('target', () => {
    it('marks the target across the track', () => {
      const { marker, track } = markerOf({ target: 50, value: 81 })
      const box = track.getBoundingClientRect()
      const mark = marker.getBoundingClientRect()

      expect(mark.width).toBe(2)
      expect(mark.height).toBe(box.height)
      expect(mark.left + 1 - box.left).toBeCloseTo(box.width / 2, 0)
    })

    // On the fill it takes the fill's content colour, and on the empty
    // track `ink`, so it always shows.
    it('draws the marker in the colour of what it crosses', () => {
      const onFill = markerOf({ target: 50, value: 81 }).marker
      expect(hasClasses(onFill, CLASSES.onInk)).toBe(true)
      document.body.replaceChildren()

      const onTrack = markerOf({ target: 50, value: 20 }).marker
      expect(hasClasses(onTrack, CLASSES.ink)).toBe(true)
    })

    it('draws no marker on a segmented meter', () => {
      const { meter } = setup({ maxValue: 4, segments: 4, target: 2, value: 1 })
      expect(trackOf(meter).parts).toHaveLength(4)
    })
  })

  // The two ranked roles can be equally light, so a reader who cannot tell
  // their hues apart, or a forced palette that paints both bars in
  // Highlight, sees one bar either way. The glyph is what says which.
  describe('the tone without its colour', () => {
    it('draws no glyph for the accent tone', () => {
      const { meter } = setup()
      expect(statusOf(meter)).toBeNull()
    })

    it('draws a different glyph for each of the two ranked tones', () => {
      const negative = shapeOf(statusOf(setup({ tone: 'negative' }).meter))
      document.body.replaceChildren()
      const positive = shapeOf(statusOf(setup({ tone: 'positive' }).meter))

      expect(negative).not.toBeNull()
      expect(positive).not.toBeNull()
      expect(negative).not.toBe(positive)
    })

    it.each([
      ['negative', CLASSES.negativeText],
      ['positive', CLASSES.positiveText],
    ] as const)('draws the %s glyph in its own role', (tone, classes) => {
      const glyph = statusOf(setup({ tone }).meter)
      if (glyph === null) {
        throw new Error('expected the tone to draw a glyph')
      }
      expect(hasClasses(glyph, classes)).toBe(true)
    })

    // A screen reader hears the label and the value; the glyph would only
    // repeat the tone as an unnamed image.
    it('hides the glyph from the accessibility tree', () => {
      const glyph = statusOf(setup({ tone: 'negative' }).meter)
      expect(glyph?.getAttribute('aria-hidden')).toBe('true')
    })

    it('puts the glyph just before the value, at the end of the line', () => {
      const view = setup({ tone: 'negative', value: 94 })
      const glyph = statusOf(view.meter)
      const figure = [...view.getByText('94%').childNodes].find(
        (node) => node.nodeType === Node.TEXT_NODE,
      )
      const labels = view.meter.firstElementChild
      if (glyph === null || figure === undefined || labels === null) {
        throw new Error('expected the label row, the glyph and the figure')
      }
      const text = document.createRange()
      text.selectNode(figure)

      expect(glyph.getBoundingClientRect().right).toBeLessThanOrEqual(
        text.getBoundingClientRect().left,
      )
      expect(text.getBoundingClientRect().right).toBeCloseTo(
        labels.getBoundingClientRect().right,
        0,
      )
    })

    // The glyph is centred on the line rather than set on its baseline, so
    // the label row keeps the height it has without one.
    it('keeps the label row the height it is without a glyph', () => {
      expect(labelRowHeightUnder('negative')).toBe(
        labelRowHeightUnder('accent'),
      )
    })

    // With neither a label nor a value to stand beside, the glyph still
    // draws, at the end of a row of its own: it is the only cue the tone
    // has that is not a colour.
    it('draws the glyph without a label or a value', () => {
      const view = render(
        <Meter
          aria-label="Label"
          showValue={false}
          tone="positive"
          value={40}
        />,
      )
      const meter = view.getByRole('progressbar', { name: 'Label' })
      expect(meter.children).toHaveLength(2)
      expect(statusOf(meter)).not.toBeNull()
    })
  })

  describe('forced colours', () => {
    it('draws the fill in Highlight and keeps the edge of the track', () => {
      const { meter } = setup()
      const { parts, track } = trackOf(meter)
      expect(
        declarationsHeld(parts[0], FORCED)
          .get('background-color')
          ?.toLowerCase(),
      ).toBe('highlight')
      const edge = declarationsHeld(track, FORCED)
      expect(edge.get('outline-color')?.toLowerCase()).toBe('canvastext')
      expect(edge.get('outline-style')).toBe('solid')
    })
  })

  describe('deprecations', () => {
    // `primary` is Material Design's name for the accent: it keeps drawing
    // it and says so once in development.
    it('draws tone primary as the accent and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { meter } = setup({ tone: 'primary' })
      expect(hasClasses(trackOf(meter).parts[0], CLASSES.accent)).toBe(true)
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('tone="primary" is deprecated'),
      )
    })
  })
})
