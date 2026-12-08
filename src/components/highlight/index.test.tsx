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
const TEXT = 4.5
const LARGE = { fontSize: '21px' }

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
      const view = inLocale('en-US', 'Reading in­surance', 'insurance')
      expect(marked(view.container)).toEqual(['in­surance'])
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
    it('draws the mark a step bolder than the text around it', () => {
      const view = inLocale('en-US', 'Open the reading plan', 'plan')
      const root = view.container.querySelector('span')!
      const mark = view.container.querySelector('mark')!
      expect(Number(getComputedStyle(mark).fontWeight)).toBeGreaterThan(
        Number(getComputedStyle(root).fontWeight),
      )
    })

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
