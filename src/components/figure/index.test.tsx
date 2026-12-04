import { render, screen } from '@testing-library/react'
import { I18nProvider } from 'react-aria-components'
import { describe, expect, it } from 'vitest'

import Figure from '.'
import { contrastOf, drawn, SCHEMES } from '../../styles/contrast.testing'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'

const MINUS = '−'

const NINETEEN = { fontSize: '19px' }

function numberOf(view: ReturnType<typeof render>) {
  return view.container.querySelector('[lang]')!
}

describe('Figure', () => {
  describe('the number', () => {
    it('writes a plain number in the locale, with a true minus', () => {
      const view = render(<Figure minimumFractionDigits={2} value={-1240.5} />)
      expect(numberOf(view).textContent).toBe(`${MINUS}1,240.50`)
      expect(numberOf(view).textContent).not.toContain('-')
    })

    it("writes the provider's locale, separators and all", () => {
      const view = render(
        <I18nProvider locale="pt-BR">
          <Figure minimumFractionDigits={2} value={1234.56} />
        </I18nProvider>,
      )
      expect(numberOf(view).textContent).toBe('1.234,56')
      expect(numberOf(view).getAttribute('lang')).toBe('pt-BR')
      expect(numberOf(view).getAttribute('dir')).toBe('ltr')
    })

    it('writes an amount in its currency, as Currency does', () => {
      const view = render(
        <Figure currency="BRL" locale="pt-BR" value={1234.56} />,
      )
      // The symbol and the number are held together by the no-break space
      // the locale writes between them.
      expect(numberOf(view).textContent).toBe('R$ 1.234,56')
    })

    it("carries a right-to-left locale's direction", () => {
      const view = render(<Figure locale="ar-EG" value={12} />)
      expect(numberOf(view).getAttribute('dir')).toBe('rtl')
    })

    it('shows no number while the value loads, and keeps its line', () => {
      const view = render(<Figure label="Label" value={null} variant="hero" />)
      const [, number] = view.container.firstElementChild!.children
      expect(number.textContent).toBe('')
      expect(number.getBoundingClientRect().height).toBe(58)
      expect(view.container.firstElementChild!.getAttribute('aria-busy')).toBe(
        'true',
      )
    })

    it('keeps a loading figure inline in running text, marked busy', () => {
      const view = render(
        <p>
          Before <Figure value={null} /> after
        </p>,
      )
      const figure = view.container.querySelector('p > span')!
      expect(getComputedStyle(figure).display).toBe('inline-block')
      expect(figure.getAttribute('aria-busy')).toBe('true')
      const loading = view.container.firstElementChild!.getBoundingClientRect()
      view.unmount()
      const plain = render(<p>Before 12 after</p>)
      const line = plain.container.firstElementChild!.getBoundingClientRect()
      expect(loading.height).toBeLessThan(line.height * 2)
    })

    it('is not busy once the value is in', () => {
      const view = render(<Figure value={12} />)
      expect(numberOf(view).hasAttribute('aria-busy')).toBe(false)
    })

    it('puts the unit after the number, joined by a no-break space', () => {
      const view = render(<Figure unit="min" value={50} />)
      expect(numberOf(view).textContent).toBe('50 min')
      const unit = screen.getByText('min')
      expect(getComputedStyle(unit).fontSize).toBe('14px')
      expect(getComputedStyle(unit).fontWeight).toBe('500')
    })
  })

  describe('the sign rule', () => {
    it('signs a positive and a negative tone on both sides', () => {
      const up = render(<Figure tone="positive" value={106.2} />)
      expect(numberOf(up).textContent).toBe('+106.2')
      up.unmount()
      const down = render(<Figure tone="negative" value={-88} />)
      expect(numberOf(down).textContent).toBe(`${MINUS}88`)
    })

    it('leaves a plain figure its minus and no plus', () => {
      const out = render(<Figure value={-11.95} />)
      expect(numberOf(out).textContent).toBe(`${MINUS}11.95`)
      out.unmount()
      const count = render(<Figure value={3} />)
      expect(numberOf(count).textContent).toBe('3')
    })

    it('puts no sign on a zero, whatever the tone', () => {
      const view = render(<Figure tone="positive" value={0} />)
      expect(numberOf(view).textContent).toBe('0')
    })

    it('takes the sign the call site names over the default', () => {
      const view = render(<Figure sign="never" tone="positive" value={5} />)
      expect(numberOf(view).textContent).toBe('5')
    })

    it('draws an ordinary payment out in ink, not in negative', () => {
      const view = render(
        <>
          <Figure value={-11.95} />
          <Figure tone="negative" value={-88} />
        </>,
      )
      const [plain, negative] = view.container.querySelectorAll('[lang]')
      expect(getComputedStyle(plain).color).not.toBe(
        getComputedStyle(negative).color,
      )
    })
  })

  describe('the look', () => {
    it('sets the hero at 52/58 in the voice face, light, tabular', () => {
      const view = render(<Figure value={1} variant="hero" />)
      const style = getComputedStyle(numberOf(view))
      expect(style.fontSize).toBe('52px')
      expect(style.lineHeight).toBe('58px')
      expect(style.fontWeight).toBe('300')
      expect(style.letterSpacing).toBe('-0.78px')
      expect(style.fontFamily).toContain('Roboto Serif')
      expect(style.fontVariantNumeric).toBe('tabular-nums')
    })

    it('sets the display size at 32/38 in the voice face', () => {
      const view = render(<Figure value={1} variant="display" />)
      const style = getComputedStyle(numberOf(view))
      expect(style.fontSize).toBe('32px')
      expect(style.lineHeight).toBe('38px')
      expect(style.fontWeight).toBe('300')
      expect(style.fontFamily).toContain('Roboto Serif')
    })

    it('sets an inline figure in mono at 500, at the size around it', () => {
      const view = render(
        <div style={NINETEEN}>
          <Figure value={1} />
        </div>,
      )
      const style = getComputedStyle(numberOf(view))
      expect(style.fontFamily).toContain('Roboto Mono')
      expect(style.fontWeight).toBe('500')
      expect(style.fontVariantNumeric).toBe('tabular-nums')
      expect(style.fontSize).toBe('19px')
      expect(style.whiteSpace).toBe('nowrap')
    })

    it('puts the label before the number and the caption after it', () => {
      const view = render(
        <Figure caption="Supporting line" label="Label" value={1} />,
      )
      const root = view.container.firstElementChild!
      expect([...root.children].map((child) => child.textContent)).toEqual([
        'Label',
        '1',
        'Supporting line',
      ])
      const label = getComputedStyle(screen.getByText('Label'))
      expect(label.fontSize).toBe('13px')
      expect(label.fontWeight).toBe('500')
      const caption = getComputedStyle(screen.getByText('Supporting line'))
      expect(caption.fontSize).toBe('12px')
      expect(caption.lineHeight).toBe('16px')
    })

    it('is not focusable', () => {
      const view = render(<Figure label="Label" value={1} />)
      expect(view.container.querySelector('[tabindex]')).toBeNull()
    })

    it('lands the className on the stack when there is a label', () => {
      const view = render(<Figure className="probe" label="Label" value={1} />)
      expect(view.container.firstElementChild!.className).toContain('probe')
      expect(numberOf(view).className).not.toContain('probe')
    })
  })

  describe('motion and forced colours', () => {
    it('draws no motion at all', () => {
      const view = render(<Figure label="Label" value={1} variant="hero" />)
      const number = numberOf(view)
      expect(getComputedStyle(number).transitionDuration).toBe('0s')
      expect(getComputedStyle(number).animationName).toBe('none')
      expect(reducedMotionOf(number, 'transition-duration').resting).toBe(
        undefined,
      )
    })

    it('leaves its colours to the mode, and its sign in place', () => {
      const view = render(<Figure tone="positive" value={5} />)
      const number = numberOf(view)
      expect(
        declarationsHeld(number, 'forced-colors: active').get(
          'forced-color-adjust',
        ),
      ).toBeUndefined()
      expect(getComputedStyle(number).forcedColorAdjust).toBe('auto')
      expect(number.textContent).toBe('+5')
    })
  })
})

describe.each(SCHEMES)('Figure in %s', (_name, scheme) => {
  it.each(['neutral', 'positive', 'negative'] as const)(
    'draws the %s tone at 4.5:1 on paper and on surface',
    (tone) => {
      drawn(scheme, <Figure tone={tone} value={-1} />, (root, probes) => {
        const colour = getComputedStyle(root.querySelector('[lang]')!).color
        expect(contrastOf(colour, probes.paper)).toBeGreaterThanOrEqual(4.5)
        expect(contrastOf(colour, probes.surface)).toBeGreaterThanOrEqual(4.5)
      })
    },
  )

  it('draws the label, the unit and the caption at 4.5:1 on paper', () => {
    drawn(
      scheme,
      <Figure caption="Supporting line" label="Label" unit="min" value={1} />,
      (_root, probes) => {
        for (const text of ['Label', 'min', 'Supporting line']) {
          const colour = getComputedStyle(screen.getByText(text)).color
          expect(contrastOf(colour, probes.paper)).toBeGreaterThanOrEqual(4.5)
          expect(contrastOf(colour, probes.surface)).toBeGreaterThanOrEqual(4.5)
        }
      },
    )
  })
})
