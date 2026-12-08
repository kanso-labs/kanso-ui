import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import axe from 'axe-core'
import { I18nProvider } from 'react-aria-components'
import { describe, expect, it } from 'vitest'

import Highlight from '.'
import {
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  SCHEMES,
} from '../../styles/contrast.testing'
import { declarationsHeld } from '../../styles/stylesheet.testing'

const FORCED = 'forced-colors: active'

const weights = stylex.create({
  bold: { fontWeight: 700 },
  regular: { fontWeight: 400 },
})
const TEXT = 4.5
const LARGE = { fontSize: '21px' }

/** The text drawn, and the text of each mark in it, in order. */
function drawnWith(text: string, query: string) {
  const { container } = inLocale('en-US', text, query)
  return [container.textContent, marked(container)]
}

function inLocale(locale: string, text: string, query: string) {
  return render(
    <I18nProvider locale={locale}>
      <Highlight query={query}>{text}</Highlight>
    </I18nProvider>,
  )
}

/** The text of each mark drawn, in order. */
function marked(container: Element) {
  return [...container.querySelectorAll('mark')].map((mark) => mark.textContent)
}

describe('highlight', () => {
  describe('matching', () => {
    it('marks the term where it occurs', () => {
      const view = inLocale('en-US', 'Open the reading plan', 'plan')
      expect(marked(view.container)).toEqual(['plan'])
      expect(view.container.textContent).toBe('Open the reading plan')
    })

    it('marks every place a term occurs', () => {
      const view = inLocale('en-US', 'Step one, step two', 'step')
      expect(marked(view.container)).toEqual(['Step', 'step'])
    })

    it('ignores case and accents', () => {
      expect(marked(inLocale('en-US', 'Café opens', 'cafe').container)).toEqual(
        ['Café'],
      )
      expect(
        marked(inLocale('en-US', 'The cafe opens', 'CAFÉ').container),
      ).toEqual(['cafe'])
    })

    it('marks a decomposed accent with its letter', () => {
      const view = inLocale('en-US', 'Café opens', 'cafe')
      expect(marked(view.container)).toEqual(['Café'])
    })

    it('takes in a soft hyphen inside the term', () => {
      const view = inLocale('en-US', 'Reading in\u00ADformation', 'information')
      expect(marked(view.container)).toEqual(['in\u00ADformation'])
    })

    it('matches "ss" against "ß"', () => {
      const view = inLocale('de-DE', 'Die Straße entlang', 'strasse')
      expect(marked(view.container)).toEqual(['Straße'])
    })

    it('keeps apart the letters a locale keeps apart', () => {
      expect(marked(inLocale('en-US', 'Åra', 'ara').container)).toEqual(['Åra'])
      expect(marked(inLocale('sv-SE', 'Åra', 'ara').container)).toEqual([])
    })

    it('marks each term of a query, joining those that meet', () => {
      expect(
        marked(inLocale('en-US', 'The reading plan', 'plan reading').container),
      ).toEqual(['reading', 'plan'])
      expect(
        marked(inLocale('en-US', 'The reading plan', 'read reading').container),
      ).toEqual(['reading'])
    })

    // One term's own repeats that overlap mark the first: the scan goes on
    // past a match.
    it("marks the first of a term's overlapping repeats", () => {
      const view = inLocale('en-US', 'banana', 'ana')
      expect(marked(view.container)).toEqual(['ana'])
      expect(
        view.container.querySelector('mark')?.previousSibling?.textContent,
      ).toBe('b')
    })

    it('draws the text alone for an empty query', () => {
      for (const query of ['', '   ']) {
        const view = inLocale('en-US', 'Open the reading plan', query)
        expect(marked(view.container)).toEqual([])
        expect(view.container.textContent).toBe('Open the reading plan')
        view.unmount()
      }
    })

    it('draws the text alone when nothing matches', () => {
      const view = inLocale('en-US', 'Open the reading plan', 'build')
      expect(marked(view.container)).toEqual([])
    })
  })

  // A mark never ends inside what a reader sees as one character: the text
  // is drawn whole, and every mark is a run of whole clusters.
  describe('whole characters', () => {
    it('keeps an emoji with its skin-tone modifier', () => {
      expect(drawnWith('Thumbs 👍🏽 up', '👍')).toEqual(['Thumbs 👍🏽 up', []])
      expect(drawnWith('Thumbs 👍🏽 up', '👍🏽')).toEqual(['Thumbs 👍🏽 up', ['👍🏽']])
    })

    it('keeps a joined sequence whole', () => {
      expect(drawnWith('Family 👨‍👩‍👧 here', '👨')).toEqual(['Family 👨‍👩‍👧 here', []])
      expect(drawnWith('Family 👨‍👩‍👧 here', '👨‍👩‍👧')).toEqual([
        'Family 👨‍👩‍👧 here',
        ['👨‍👩‍👧'],
      ])
    })

    it('keeps two flags side by side apart and whole', () => {
      // The second half of one flag and the first of the next spell a third.
      expect(drawnWith('Flags 🇧🇷🇨🇦', '🇷🇨')).toEqual(['Flags 🇧🇷🇨🇦', []])
      expect(drawnWith('Flags 🇧🇷🇨🇦', '🇨🇦')).toEqual(['Flags 🇧🇷🇨🇦', ['🇨🇦']])
    })

    it('keeps a keycap whole', () => {
      // The collator ignores the selector and the square, so the digit finds
      // the keycap, and marks all of it.
      expect(drawnWith('Press 1️⃣ now', '1')).toEqual(['Press 1️⃣ now', ['1️⃣']])
      expect(drawnWith('Press 1️⃣ now', '1️⃣')).toEqual(['Press 1️⃣ now', ['1️⃣']])
    })

    it('keeps a tag sequence whole', () => {
      const flag = '🏴\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}'
      // The collator ignores the tags, so the black flag finds the whole
      // sequence rather than its first character.
      expect(drawnWith(`Flag ${flag} here`, '🏴')).toEqual([
        `Flag ${flag} here`,
        [flag],
      ])
      expect(drawnWith(`Flag ${flag} here`, flag)).toEqual([
        `Flag ${flag} here`,
        [flag],
      ])
    })

    // Conjoining jamo spell a syllable in three characters that the composed
    // form spells in one, so either matches the other.
    it('matches decomposed Hangul against composed', () => {
      const composed = '한국'
      const decomposed = composed.normalize('NFD')
      expect(drawnWith(`${decomposed} 어`, composed)).toEqual([
        `${decomposed} 어`,
        [decomposed],
      ])
      expect(drawnWith(`${composed} 어`, decomposed)).toEqual([
        `${composed} 어`,
        [composed],
      ])
    })
  })

  describe('semantics', () => {
    it('adds nothing to what is read', () => {
      const view = render(
        <button type="button">
          <Highlight query="plan">Open the reading plan</Highlight>
        </button>,
      )
      expect(
        view.getByRole('button', { name: 'Open the reading plan' }),
      ).toBeInTheDocument()
      expect(view.container.querySelector('mark')?.getAttribute('role')).toBe(
        'presentation',
      )
    })

    it('finds nothing for axe to report', async () => {
      const view = render(
        <p>
          <Highlight query="plan">Open the reading plan</Highlight>
        </p>,
      )
      const results = await axe.run(view.container)
      expect(results.violations).toEqual([])
    })
  })

  describe('appearance', () => {
    // The cue is an underline rather than a heavier weight, which is none
    // at 700 and above, so it is held at 400 and at 700 alike.
    it.each([
      ['400', weights.regular],
      ['700', weights.bold],
    ] as const)(
      'underlines the mark at the weight of the text around it, %s',
      (weight, style) => {
        const view = render(
          <p {...stylex.props(style)}>
            <Highlight query="plan">Open the reading plan</Highlight>
          </p>,
        )
        const root = getComputedStyle(view.container.querySelector('span')!)
        const mark = getComputedStyle(view.container.querySelector('mark')!)
        expect(mark.fontWeight).toBe(weight)
        expect(mark.fontWeight).toBe(root.fontWeight)
        expect(mark.textDecorationLine).toBe('underline')
        expect(mark.textDecorationStyle).toBe('solid')
        expect(mark.textDecorationThickness).toBe('1px')
        expect(mark.textUnderlineOffset).toBe('2px')
        expect(mark.textDecorationColor).toBe(mark.color)
      },
    )

    it('takes its type from the text around it', () => {
      const view = render(
        <p style={LARGE}>
          <Highlight query="plan">Open the reading plan</Highlight>
        </p>,
      )
      expect(
        getComputedStyle(view.container.querySelector('mark')!).fontSize,
      ).toBe('21px')
    })

    it('marks a run in right to left', () => {
      const view = render(
        <I18nProvider locale="ar-EG">
          <p dir="rtl">
            <Highlight query="القراءة">خطة القراءة</Highlight>
          </p>
        </I18nProvider>,
      )
      expect(marked(view.container)).toEqual(['القراءة'])
      const mark = view.container.querySelector('mark')!.getBoundingClientRect()
      const line = view.container
        .querySelector('p > span')!
        .getBoundingClientRect()
      // The second word sits at the inline end, the left in right to left.
      expect(mark.left - line.left).toBeLessThan(line.right - mark.right)
    })
  })

  describe('forced colours', () => {
    it("takes the system's highlight pair", () => {
      const view = inLocale('en-US', 'Open the reading plan', 'plan')
      const held = declarationsHeld(
        view.container.querySelector('mark')!,
        FORCED,
      )
      expect(held.get('background-color')?.toLowerCase()).toBe('mark')
      expect(held.get('color')?.toLowerCase()).toBe('marktext')
      // The underline is drawn in the text's colour, so in `MarkText`: a cue
      // that stays where a light forced theme draws `Mark` near the page.
      const mark = getComputedStyle(view.container.querySelector('mark')!)
      expect(mark.textDecorationLine).toBe('underline')
      expect(mark.textDecorationColor).toBe(mark.color)
      expect(
        getComputedStyle(view.container.querySelector('mark')!)
          .forcedColorAdjust,
      ).toBe('none')
    })
  })
})

// Read off what is drawn: the marked text 4.5:1 on its fill, and on the page
// and the surface it would sit on without it.
describe.each([...SCHEMES, ...DEMO_SCHEMES])(
  'a highlight in %s',
  (_name, scheme) => {
    it('sets the marked text readably', () => {
      drawn(
        scheme,
        <Highlight query="plan">Open the reading plan</Highlight>,
        (root, { paper, surface }) => {
          const style = getComputedStyle(root.querySelector('mark')!)
          expect(
            contrastOf(style.color, style.backgroundColor),
          ).toBeGreaterThanOrEqual(TEXT)
          expect(contrastOf(style.color, paper)).toBeGreaterThanOrEqual(TEXT)
          expect(contrastOf(style.color, surface)).toBeGreaterThanOrEqual(TEXT)
        },
      )
    })
  },
)
