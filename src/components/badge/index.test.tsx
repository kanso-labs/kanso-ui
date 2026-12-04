import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { I18nProvider } from 'react-aria-components'
import { describe, expect, it } from 'vitest'

import Badge from '.'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'
import IconButton from '../icon-button'

// The badge is measured against a 24dp icon, as the badges page measures it.
const probeStyles = stylex.create({
  icon: { blockSize: '24px', display: 'block', inlineSize: '24px' },
  ink: { backgroundColor: colors.ink },
  onInk: { color: colors.onInk },
  paper: { backgroundColor: colors.paper },
  // A ground the badge sits on, naming its colour for the ring.
  ringed: { '--kui-color-ring': 'rgb(1, 2, 3)' },
})

// Hoisted so it is one stable element per render rather than a fresh one,
// which is what react-perf's no-jsx-as-prop is after.
const LIST_ITEM = <li />

// Every declaration reaching an element from inside the forced-colours query,
// read through the shared walker: no rendered element can be put into that
// mode here, so what is proved is that the rule exists and reaches the mark.
const FORCED_COLORS = 'forced-colors: active'

/**
 * The count a mark draws: its generated content, unquoted, or '' for none.
 * Read off the drawn box rather than the mark's text, which it has none of.
 */
function countOf(mark: HTMLElement) {
  const content = getComputedStyle(mark, '::before').content
  return content === 'none' || content === 'normal'
    ? ''
    : content.replaceAll('"', '')
}

function Icon() {
  return (
    <svg
      aria-hidden="true"
      data-testid="icon"
      viewBox="0 0 24 24"
      {...stylex.props(probeStyles.icon)}
    />
  )
}

// What the badge is drawn on and the mark it draws there, which is the last
// thing it renders.
function parts(view: ReturnType<typeof render>) {
  const icon = view.getByTestId('icon')
  const mark = view.getByTestId('badge').lastElementChild
  if (!(mark instanceof HTMLElement) || mark === icon) {
    throw new Error('expected the badge to draw a mark after the icon')
  }
  return { icon: icon.getBoundingClientRect(), mark }
}

function probe(style: stylex.StyleXStyles) {
  const view = render(<span data-testid="probe" {...stylex.props(style)} />)
  const computed = getComputedStyle(view.getByTestId('probe'))
  const read = {
    background: computed.backgroundColor,
    color: computed.color,
    fontSize: computed.fontSize,
  }
  view.unmount()
  return read
}

function setup(props: Partial<Parameters<typeof Badge>[0]> = {}) {
  const view = render(
    <Badge data-testid="badge" {...props}>
      <Icon />
    </Badge>,
  )
  return { ...view, badge: view.getByTestId('badge'), ...parts(view) }
}

describe('badge', () => {
  describe('structure', () => {
    it('wraps what it is drawn on, then draws its mark', () => {
      const { badge } = setup()

      expect(badge.tagName).toBe('SPAN')
      expect(badge.firstElementChild).toBe(badge.querySelector('svg'))
    })

    it('renders as another element when given one', () => {
      const { badge } = setup({ render: LIST_ITEM })
      expect(badge.tagName).toBe('LI')
    })

    it('passes attributes through to the element', () => {
      const { badge } = setup({ id: 'first' })
      expect(badge.id).toBe('first')
    })

    // With nothing to be drawn on, the mark takes a place in the line rather
    // than one over a corner, so the badge is as big as its mark.
    it('stands in the line as the mark alone when it wraps nothing', () => {
      const view = render(<Badge count={3} data-testid="badge" />)
      const badge = view.getByTestId('badge')
      const mark = badge.lastElementChild
      if (!(mark instanceof HTMLElement)) {
        throw new Error('expected the badge to draw a mark')
      }

      expect(getComputedStyle(mark).position).toBe('static')
      expect(badge.getBoundingClientRect().width).toBe(
        mark.getBoundingClientRect().width,
      )
      expect(badge.getBoundingClientRect().height).toBe(20)
    })
  })

  describe('the small badge', () => {
    it('is a 6px dot in ink', () => {
      const { mark } = setup()
      const box = mark.getBoundingClientRect()

      expect([box.width, box.height]).toEqual([6, 6])
      expect(getComputedStyle(mark).backgroundColor).toBe(
        probe(probeStyles.ink).background,
      )
      expect(countOf(mark)).toBe('')
    })

    it("fills the icon's top trailing corner", () => {
      const { icon, mark } = setup()
      const box = mark.getBoundingClientRect()

      expect(box.top).toBe(icon.top)
      expect(box.right).toBe(icon.right)
    })
  })

  describe('the large badge', () => {
    it("holds the count in Kanso's ink pill, 20px tall at 11px bold", () => {
      const { mark } = setup({ count: 3 })
      const style = getComputedStyle(mark)

      expect(countOf(mark)).toBe('3')
      expect(mark.getBoundingClientRect().height).toBe(20)
      expect(mark.getBoundingClientRect().width).toBe(20)
      expect(style.backgroundColor).toBe(probe(probeStyles.ink).background)
      expect(style.color).toBe(probe(probeStyles.onInk).color)
      expect(style.fontSize).toBe('11px')
      expect(style.fontWeight).toBe('700')
    })

    // The count's top edge sits 2px above the icon's and its leading edge
    // 12px in from the icon's trailing one.
    it('stands 2px above the icon, its leading edge 12px inside it', () => {
      const { icon, mark } = setup({ count: 3 })
      const box = mark.getBoundingClientRect()

      expect(icon.top - box.top).toBe(2)
      expect(icon.right - box.left).toBe(12)
    })

    it('grows toward the end as the count lengthens', () => {
      const one = setup({ count: 3 })
      const short = one.mark.getBoundingClientRect()
      one.unmount()

      const { mark } = setup({ count: 42 })
      const long = mark.getBoundingClientRect()

      expect(long.left).toBe(short.left)
      expect(long.width).toBeGreaterThan(short.width)
    })

    it('caps a count above max with a plus', () => {
      const capped = setup({ count: 1200 })
      expect(countOf(capped.mark)).toBe('999+')
      capped.unmount()

      const lowered = setup({ count: 120, max: 99 })
      expect(countOf(lowered.mark)).toBe('99+')
      lowered.unmount()

      const atMax = setup({ count: 99, max: 99 })
      expect(countOf(atMax.mark)).toBe('99')
    })

    it("writes the count in the reader's own digits", () => {
      const view = render(
        <I18nProvider locale="ar-EG">
          <Badge count={3} data-testid="badge">
            <Icon />
          </Badge>
        </I18nProvider>,
      )

      expect(countOf(parts(view).mark)).toBe('٣')
    })
  })

  describe('the ring', () => {
    it('is a 2px ring in paper by default', () => {
      const { mark } = setup()

      expect(getComputedStyle(mark).boxShadow).toBe(
        `${probe(probeStyles.paper).background} 0px 0px 0px 2px`,
      )
    })

    it('takes --kui-color-ring from the ground around the badge', () => {
      const view = render(
        <div {...stylex.props(probeStyles.ringed)}>
          <Badge data-testid="badge">
            <Icon />
          </Badge>
        </div>,
      )
      const { mark } = parts(view)

      expect(getComputedStyle(mark).boxShadow).toBe(
        'rgb(1, 2, 3) 0px 0px 0px 2px',
      )
    })
  })

  describe('for assistive technology', () => {
    it('hides the mark, leaving the name to the control it sits on', () => {
      const view = render(
        <IconButton aria-label="Label, 3 new">
          <Badge count={3} data-testid="badge">
            <Icon />
          </Badge>
        </IconButton>,
      )

      expect(parts(view).mark).toHaveAttribute('aria-hidden', 'true')
      expect(
        view.getByRole('button', { name: 'Label, 3 new' }),
      ).toBeInTheDocument()
    })

    // The count is drawn rather than written, so it is no part of the text
    // of what it sits on. Written, a destination labelled "Second item" with
    // a count of 3 read "3Second item": no name a speech-input user could
    // say, and one axe's label-in-name check fails against "Second item, 3
    // new".
    it('keeps the count out of the text of the control it sits on', () => {
      const view = render(
        <a aria-label="Label, 3 new" href="#first">
          <Badge count={3} data-testid="badge">
            <Icon />
          </Badge>
          Label
        </a>,
      )

      expect(parts(view).mark.childNodes).toHaveLength(0)
      expect(view.getByRole('link').textContent).toBe('Label')
    })
  })

  describe('under right-to-left', () => {
    it('keeps the small badge on the trailing corner', () => {
      const view = render(
        <div dir="rtl">
          <Badge data-testid="badge">
            <Icon />
          </Badge>
        </div>,
      )
      const { icon, mark } = parts(view)
      const box = mark.getBoundingClientRect()

      expect(box.left).toBe(icon.left)
      expect(box.top).toBe(icon.top)
    })

    it('grows the large badge toward the end, from 12dp inside the icon', () => {
      const view = render(
        <div dir="rtl">
          <Badge count={42} data-testid="badge">
            <Icon />
          </Badge>
        </div>,
      )
      const { icon, mark } = parts(view)

      expect(mark.getBoundingClientRect().right - icon.left).toBe(12)
    })
  })

  describe('under forced colours', () => {
    // The mode paints the error fill over in its background, which left the
    // small badge as nothing at all; a border is what it keeps.
    it('draws a 1px border in the text colour around either badge', () => {
      for (const count of [undefined, 3]) {
        const view = setup({ count })
        const rules = declarationsHeld(view.mark, FORCED_COLORS)

        expect(rules.get('border-top-style')).toBe('solid')
        expect(rules.get('border-top-width')).toBe('1px')
        expect(rules.get('border-top-color')).toBe('canvastext')
        view.unmount()
      }
    })
  })
})
