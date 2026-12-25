import type { ComponentProps, CSSProperties } from 'react'

import { act, fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import Timeline from '.'
import { I18nProvider } from '../../i18n/provider'
import {
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  SCHEMES,
} from '../../styles/contrast.testing'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import { type KuiTheme, ThemeScope } from '../../theme-scope'

// A day fixed in local time, so every run places and writes it the same.
const at = (hours: number, minutes = 0) => new Date(2026, 0, 5, hours, minutes)
const NOW = at(14, 15)

const FORCED = 'forced-colors: active'

// Hoisted so each is one stable element or object per render rather than a
// fresh one, which is what react-perf's no-jsx-as-prop is after.
const PAUSE = <button type="button">Pause</button>
const IN_UTC: Intl.DateTimeFormatOptions = { timeZone: 'UTC' }
const NARROW = { inlineSize: 320 }
// Where an Arabic title's last line ends a space's width from the edge.
const TO_THE_EDGE = { inlineSize: 304 }
// Twice the text size: every role the timeline draws at double its default
// — the title's 16/22, the meta line's 13/18, the time's 13/18 and the
// pill's 12/16.
const TWICE: KuiTheme = {
  '--kui-typography-t-body-strong-line-height': '44px',
  '--kui-typography-t-body-strong-size': '32px',
  '--kui-typography-t-caption-line-height': '32px',
  '--kui-typography-t-caption-size': '24px',
  '--kui-typography-t-figure-small-line-height': '36px',
  '--kui-typography-t-figure-small-size': '26px',
  '--kui-typography-t-label-line-height': '36px',
  '--kui-typography-t-label-size': '26px',
}
// One and a half times the time's text: a 111px column, well under a quarter
// of a 600px timeline.
const HALF_AGAIN: KuiTheme = {
  '--kui-typography-t-figure-small-line-height': '28px',
  '--kui-typography-t-figure-small-size': '20px',
}
// A 115px column side by side, whose time is too wide for it: the time at
// 115/72 of its 13px, which is what makes the column 115px, with 3px of
// tracking, and the pill at 24px. "11:20 A" fits each and "11:20 AM" neither,
// so a break anywhere and a break at the space come apart.
const TIGHT: KuiTheme = {
  '--kui-typography-t-caption-line-height': '32px',
  '--kui-typography-t-caption-size': '24px',
  '--kui-typography-t-figure-small-size': `${(115 / 72) * 13}px`,
  '--kui-typography-t-figure-small-tracking': '3px',
}
// A phone, a tablet, and either side of four 72px columns.
const PHONE = { inlineSize: 360 }
const TABLET = { inlineSize: 768 }
const WIDE = { inlineSize: 600 }
const UNDER_FOUR = { inlineSize: 280 }
const OVER_FOUR = { inlineSize: 296 }
// Where a timeline's width comes from its content.
const ROW: CSSProperties = { display: 'flex' }
const CENTRED: CSSProperties = {
  alignItems: 'center',
  display: 'flex',
  flexDirection: 'column',
}
const INLINE_BLOCK: CSSProperties = { display: 'inline-block' }
const MIN_CONTENT: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'min-content',
}
// The class the width tests find the timeline by, whatever its markup.
const UNDER_TEST = 'timeline-under-test'

const REDUCED_MOTION = 'prefers-reduced-motion: reduce'
const TEXT = 4.5
const GRAPHIC = 3

type Props = Partial<ComponentProps<typeof Timeline>>

/**
 * The width a timeline takes inside `around`, itself in a parent `width`
 * wide, rounded to the pixel, and whether it stacked.
 */
function contentSized(
  around: CSSProperties,
  width: { inlineSize: number },
  theme: KuiTheme,
) {
  const view = render(
    <I18nProvider locale="en-US">
      <ThemeScope theme={theme}>
        <div style={width}>
          <div style={around}>{day({ className: UNDER_TEST })}</div>
        </div>
      </ThemeScope>
    </I18nProvider>,
  )
  const root = view.container.querySelector(`.${UNDER_TEST}`)!
  const time = view.getByText('11:20 AM', { selector: 'time' })
  const title = view.getByText('Third item')
  const result = {
    stacked: isStacked(time),
    title: Math.round(title.getBoundingClientRect().width),
    width: Math.round(root.getBoundingClientRect().width),
  }
  view.unmount()
  return result
}

// Two done rows before now, which fold away; a late one and one under way
// before now, which stay in view; two still to come.
function day(props: Props = {}) {
  return (
    <Timeline now={NOW} {...props}>
      <Timeline.Item state="done" supporting="First item · done" time={at(8)}>
        First item
      </Timeline.Item>
      <Timeline.Item
        shape="pill"
        state="done"
        supporting="Second item · done"
        time={at(9, 10)}
      >
        Second item
      </Timeline.Item>
      <Timeline.Item
        shape="square"
        state="late"
        supporting="Third item · late"
        time={at(11, 20)}
      >
        Third item
      </Timeline.Item>
      <Timeline.Item
        action={PAUSE}
        shape="pill"
        state="now"
        supporting="Fourth item · under way"
        time={at(14)}
      >
        Fourth item
      </Timeline.Item>
      <Timeline.Item
        shape="square"
        supporting="Fifth item · next"
        time={at(15)}
      >
        Fifth item
      </Timeline.Item>
      <Timeline.Item supporting="Sixth item · next" time={at(22)}>
        Sixth item
      </Timeline.Item>
    </Timeline>
  )
}

/** The panel the disclosure's trigger opens. */
// Two frames, which is when a cancelled transition reports its cancel.
async function frames() {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await new Promise((resolve) => requestAnimationFrame(resolve))
  })
}

/** Each row's top hairline, as its title and the width drawn. */
function hairlines() {
  return screen
    .getAllByRole('listitem')
    .filter((row) => row.querySelector('time') !== null)
    .map((row) => [
      /[A-Z][a-z]+ item/u.exec(row.textContent)?.[0],
      getComputedStyle(row).borderTopWidth,
    ])
}

/** Whether a row's time has left its column, as a stacked timeline's does. */
function isStacked(time: Element) {
  return getComputedStyle(time.parentElement!).display === 'contents'
}

/** One line's words alone, or every line's. */
function lineOrLines(lines: string[]) {
  return lines.length === 1 ? lines[0] : lines
}

/** Each line an element's first words take, and the box around them. */
function linesOf(element: Element) {
  const words = document.createRange()
  words.selectNodeContents(element.firstChild!)
  const { height, top, width } = element.getBoundingClientRect()
  return {
    box: { height, width },
    lines: [...words.getClientRects()].map((line) => ({
      top: line.top - top,
      width: line.width,
    })),
  }
}

/** The vertical middle of a box. */
function middle(rect: DOMRect) {
  return rect.top + rect.height / 2
}

/** The now mark's list item. */
function nowMark() {
  const mark = screen
    .getAllByRole('listitem')
    .find((row) => row.querySelector('time') === null)
  if (mark === undefined) {
    throw new Error('expected a now mark')
  }
  return mark
}

/** The pill, the dot and the line the now mark draws. */
function nowParts() {
  const mark = nowMark()
  const pill = mark.querySelector('[aria-hidden] > span')
  const [dot, line] = mark.lastElementChild?.children ?? []
  if (
    !(pill instanceof HTMLElement) ||
    !(dot instanceof HTMLElement) ||
    !(line instanceof HTMLElement)
  ) {
    throw new Error('expected the pill, the dot and the line')
  }
  return { dot, line, pill }
}

function panelOf(trigger: HTMLElement) {
  const panel = document.getElementById(
    trigger.getAttribute('aria-controls') ?? '',
  )
  if (panel === null) {
    throw new Error('expected the panel the trigger controls')
  }
  return panel
}

/** A list's rows, each as its title or `now` for the now mark. */
function rowsIn(list: Element) {
  return [...list.children].map((row) =>
    row.querySelector('time') === null
      ? 'now'
      : /[A-Z][a-z]+ item/u.exec(row.textContent)?.[0],
  )
}

function setup(props: Props = {}, locale = 'en-US') {
  const view = render(<I18nProvider locale={locale}>{day(props)}</I18nProvider>)
  const trigger = () => view.getByRole('button', { name: /Earlier/u })
  return { ...view, trigger }
}

/** The day at twice the size on a phone, in a writing direction. */
function stackedDay(dir: 'ltr' | 'rtl') {
  render(
    <I18nProvider locale="en-US">
      <ThemeScope theme={TWICE}>
        <div dir={dir} style={PHONE}>
          {day()}
        </div>
      </ThemeScope>
    </I18nProvider>,
  )
}

/** The box an element's text takes, rather than the element's own. */
function textBox(element: Element) {
  const text = document.createRange()
  text.selectNodeContents(element)
  return text.getBoundingClientRect()
}

/**
 * A timeline at a width, its now mark and one row both at 11:20 AM, with
 * every time role as `theme` sets it.
 */
function timesAt(width: { inlineSize: number }, theme: KuiTheme = {}) {
  render(
    <I18nProvider locale="en-US">
      <ThemeScope theme={theme}>
        <div style={width}>
          <Timeline now={at(11, 20)}>
            <Timeline.Item time={at(11, 20)}>First item</Timeline.Item>
          </Timeline>
        </div>
      </ThemeScope>
    </I18nProvider>,
  )
  const time = screen.getByText('11:20 AM', { selector: 'time' })
  const { pill } = nowParts()
  return {
    column: time.parentElement!.getBoundingClientRect().width,
    pill,
    pillColumn: pill.parentElement!.getBoundingClientRect().width,
    time,
  }
}

/**
 * What a reader meets in the day at twice the size at a width: each row's
 * words, in order, and the fold's name.
 */
function whatIsRead(width: { inlineSize: number }) {
  const view = render(
    <I18nProvider locale="en-US">
      <ThemeScope theme={TWICE}>
        <div style={width}>{day()}</div>
      </ThemeScope>
    </I18nProvider>,
  )
  const rows = view.getAllByRole('listitem').map((row) => row.textContent)
  // Found by its whole name, which is what holds it to that name.
  const fold = view.getByRole('button', { name: 'Earlier, 2 done' })
  const name = fold.textContent
  view.unmount()
  return { name, rows }
}

/**
 * The words on each line an element draws, top to bottom, each line's
 * characters joined with its spaces left out — "11:20 AM" broken at its
 * space is `['11:20', 'AM']`, broken inside its number `['11:2', '0AM']`.
 */
function wordsByLine(element: Element) {
  const lines = new Map<number, string>()
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node.textContent ?? ''
    for (let index = 0; index < text.length; index += 1) {
      if (/\s/u.test(text.charAt(index))) {
        continue
      }
      range.setStart(node, index)
      range.setEnd(node, index + 1)
      const top = Math.round(range.getBoundingClientRect().top)
      lines.set(top, (lines.get(top) ?? '') + text.charAt(index))
    }
  }
  // Read in document order, which is top to bottom.
  return [...lines.values()]
}

describe('timeline', () => {
  describe('where the rows go', () => {
    // The done rows before now fold away; the late one and the one under
    // way stay above the mark, and the rest come after it.
    it('places the now mark between the rows by time', () => {
      setup()
      expect(rowsIn(screen.getAllByRole('list').at(-1)!)).toEqual([
        'Third item',
        'Fourth item',
        'now',
        'Fifth item',
        'Sixth item',
      ])
    })

    it('folds the done rows before now behind the disclosure', () => {
      const view = setup()
      expect(view.trigger().getAttribute('aria-expanded')).toBe('false')
      const panel = document.getElementById(
        view.trigger().getAttribute('aria-controls') ?? '',
      )
      expect(panel?.textContent).toContain('First item')
      expect(panel?.textContent).toContain('Second item')
      expect(panel?.textContent).not.toContain('Third item')
    })

    // Only what is done folds away: a missed, skipped or cautioning row
    // before now still says something the reader needs.
    it('keeps missed, skipped and caution rows before now in view', () => {
      render(
        <Timeline now={NOW}>
          <Timeline.Item state="done" time={at(8)}>
            First item
          </Timeline.Item>
          <Timeline.Item shape="square" state="missed" time={at(9)}>
            Second item
          </Timeline.Item>
          <Timeline.Item shape="pill" state="skipped" time={at(10)}>
            Third item
          </Timeline.Item>
          <Timeline.Item shape="diamond" state="caution" time={at(11)}>
            Fourth item
          </Timeline.Item>
          <Timeline.Item time={at(15)}>Fifth item</Timeline.Item>
        </Timeline>,
      )
      expect(rowsIn(screen.getAllByRole('list').at(-1)!)).toEqual([
        'Second item',
        'Third item',
        'Fourth item',
        'now',
        'Fifth item',
      ])
      expect(screen.getByRole('button').textContent).toContain('1 done')
    })

    // A row's mark is StatusMark's at its default size, so the new states
    // draw as small marks without a glyph.
    it('draws the missed and skipped marks small, without a glyph', () => {
      const view = render(
        <Timeline now={NOW}>
          <Timeline.Item shape="square" state="missed" time={at(9)}>
            First item
          </Timeline.Item>
          <Timeline.Item shape="pill" state="skipped" time={at(10)}>
            Second item
          </Timeline.Item>
        </Timeline>,
      )
      const marks = [
        ...view.container.querySelectorAll('li [aria-hidden="true"]'),
      ].filter((mark) => getComputedStyle(mark).borderTopStyle === 'solid')
      expect(marks).toHaveLength(2)
      for (const mark of marks) {
        expect(mark.childElementCount).toBe(0)
        expect(mark.getBoundingClientRect().height).toBeLessThanOrEqual(10)
      }
    })

    it('draws no disclosure with nothing done before now', () => {
      render(
        <Timeline now={NOW}>
          <Timeline.Item state="late" time={at(9)}>
            First item
          </Timeline.Item>
          <Timeline.Item time={at(15)}>Second item</Timeline.Item>
        </Timeline>,
      )
      expect(screen.queryByRole('button')).toBeNull()
      expect(screen.getAllByRole('list')).toHaveLength(1)
    })

    it.each([
      ['at the top when every row is later', at(6), 0],
      ['at the end when every row is earlier', at(23), 2],
    ])('puts the mark %s', (_where, now, index) => {
      render(
        <Timeline now={now}>
          <Timeline.Item time={at(9)}>First item</Timeline.Item>
          <Timeline.Item time={at(15)}>Second item</Timeline.Item>
        </Timeline>,
      )
      const rows = [...screen.getByRole('list').children]
      expect(rows[index].querySelector('time')).toBeNull()
    })

    // A row exactly at now is not before it, so it comes after the mark.
    it('puts a row at now after the mark', () => {
      render(
        <Timeline now={NOW}>
          <Timeline.Item time={NOW}>First item</Timeline.Item>
        </Timeline>,
      )
      const [mark, row] = screen.getByRole('list').children
      expect(mark.querySelector('time')).toBeNull()
      expect(row.textContent).toContain('First item')
    })

    // The order is the caller's: the mark goes before the first row, in
    // child order, at or after now, so a 9:00 row given after a 16:00 one
    // lands after the mark with it.
    it('places by child order and does not sort', () => {
      render(
        <Timeline now={NOW}>
          <Timeline.Item time={at(16)}>First item</Timeline.Item>
          <Timeline.Item time={at(9)}>Second item</Timeline.Item>
        </Timeline>,
      )
      expect(rowsIn(screen.getByRole('list'))).toEqual([
        'now',
        'First item',
        'Second item',
      ])
    })

    // Only what is before now folds; a done row after it is not earlier.
    it('keeps a done row after now in view, after the mark', () => {
      render(
        <Timeline now={NOW}>
          <Timeline.Item state="done" time={at(15)}>
            First item
          </Timeline.Item>
        </Timeline>,
      )
      expect(screen.queryByRole('button')).toBeNull()
      expect(rowsIn(screen.getByRole('list'))).toEqual(['now', 'First item'])
    })

    it('draws the now mark alone with no rows', () => {
      render(<Timeline now={NOW} />)
      expect(screen.queryByRole('button')).toBeNull()
      expect(rowsIn(screen.getByRole('list'))).toEqual(['now'])
      expect(nowMark().textContent).toContain('Now, 2:15 PM')
    })
  })

  describe('children', () => {
    // Rows mapped inside a Fragment are rows all the same.
    it('takes the rows inside a Fragment', () => {
      render(
        <Timeline now={NOW}>
          <>
            <Timeline.Item state="done" time={at(9)}>
              First item
            </Timeline.Item>
            <Timeline.Item time={at(10)}>Second item</Timeline.Item>
          </>
          <Timeline.Item time={at(16)}>Third item</Timeline.Item>
        </Timeline>,
      )
      expect(screen.getByRole('button', { name: /Earlier/u })).not.toBeNull()
      expect(rowsIn(screen.getAllByRole('list').at(-1)!)).toEqual([
        'Second item',
        'now',
        'Third item',
      ])
    })

    // Anything else is skipped, with a warning naming the rule, rather
    // than taking the timeline down.
    it('skips any other child with a warning', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      render(
        <Timeline now={NOW}>
          <Timeline.Item time={at(9)}>First item</Timeline.Item>
          <span>Stray</span>
          plain text
          <Timeline.Item time={at(16)}>Second item</Timeline.Item>
        </Timeline>,
      )
      expect(screen.queryByText('Stray')).toBeNull()
      expect(rowsIn(screen.getByRole('list'))).toEqual([
        'First item',
        'now',
        'Second item',
      ])
      expect(warn).toHaveBeenCalledWith(
        expect.stringMatching(/Timeline\.Items as its direct children/u),
      )
      warn.mockRestore()
    })
  })

  describe('semantics', () => {
    it('draws its rows as list items with their time', () => {
      setup()
      const time = screen.getByText('11:20 AM')
      expect(time.tagName).toBe('TIME')
      expect(time.getAttribute('dateTime')).toBe(at(11, 20).toISOString())
      expect(time.closest('li')).not.toBeNull()
    })

    // The mark reads in its place among the rows, once, and the drawn time
    // is hidden so it is not read twice.
    it('reads the now mark in order, as now and the time', () => {
      setup()
      const mark = nowMark()
      expect(mark.tagName).toBe('LI')
      expect(mark.textContent).toContain('Now, 2:15 PM')
      const drawnTime = [...mark.querySelectorAll('[aria-hidden="true"]')].map(
        (part) => part.textContent,
      )
      expect(drawnTime).toContain('2:15 PM')
      expect(mark.hasAttribute('role')).toBe(false)
    })

    it("reads the product's own words at the mark", () => {
      setup({ nowLabel: 'Right now' })
      expect(nowMark().textContent).toContain('Right now')
      expect(nowMark().textContent).not.toContain('Now, 2:15 PM')
    })

    // The title and the count are drawn on two lines; the name joins them
    // with the locale's pause, drawn unseen between them. Chromium puts a
    // space at the break between the lines, which a separator with no space
    // of its own reads with.
    it.each([
      ['en-US', 'Earlier, 2 done'],
      ['de-DE', 'Früher, 2 erledigt'],
      ['ar-EG', 'سابقًا و تم إنجاز اثنين'],
      ['ja-JP', 'これより前、 2件完了'],
    ])('names the disclosure by what it draws in %s', (locale, name) => {
      setup({}, locale)
      const trigger = screen.getByRole('button', { expanded: false })
      expect(trigger).toHaveAccessibleName(name)
      expect(trigger.hasAttribute('aria-label')).toBe(false)
      expect(trigger.closest('h1, h2, h3, h4, h5, h6')).toBeNull()
    })

    // WCAG 2.5.3, Label in Name: the name holds the words the trigger draws.
    it.each(['en-US', 'de-DE', 'ar-EG', 'ja-JP'])(
      'holds its drawn words in its name in %s',
      async (locale) => {
        const view = setup({}, locale)
        const results = await axe.run(view.container, {
          rules: { 'label-content-name-mismatch': { enabled: true } },
          runOnly: ['label-content-name-mismatch'],
        })
        expect(results.violations).toEqual([])
      },
    )

    // The pause is read, never drawn: it takes no room on the title's line,
    // so the title sets and wraps as it would alone, in forced colours too.
    // Arabic's separator opens with a space, which would be a place to break
    // the line if it were drawn: at 304px a title ending near the column's
    // edge then took a third, empty line for the unseen mark.
    it.each([
      ['the title', 'en-US', undefined, NARROW, ',', false],
      [
        'a long title wrapped',
        'en-US',
        'Headline long enough to wrap onto lines',
        NARROW,
        ',',
        true,
      ],
      [
        'a long title wrapped to the edge',
        'ar-EG',
        'Headline long enough to wrap onto lines',
        TO_THE_EDGE,
        ' و',
        true,
      ],
    ])(
      'draws nothing for the pause beside %s in %s',
      (_name, locale, earlierLabel, width, mark, wraps) => {
        render(
          <I18nProvider locale={locale}>
            <div style={width}>
              {day(earlierLabel === undefined ? {} : { earlierLabel })}
            </div>
          </I18nProvider>,
        )
        const title = screen.getByText(earlierLabel ?? 'Earlier', {
          exact: false,
          selector: 'button span',
        })
        const pause = title.lastElementChild!
        expect(pause.textContent).toBe(mark)
        expect(pause.getBoundingClientRect().width).toBe(0)
        expect(getComputedStyle(pause).fontSize).toBe('0px')
        const held = declarationsHeld(pause, FORCED)
        expect(held.has('font-size')).toBe(false)
        expect(held.has('clip-path')).toBe(false)
        expect(held.has('line-height')).toBe(false)

        // The same title with nothing beside it, in the same place.
        const alone = document.createElement('span')
        alone.className = title.className
        alone.textContent = earlierLabel ?? 'Earlier'
        title.after(alone)
        expect(linesOf(title)).toEqual(linesOf(alone))
        expect(linesOf(title).lines.length > 1).toBe(wraps)
        alone.remove()
      },
    )

    // Closed, the panel stays in the page for find-in-page, which opens it
    // and tells a controlling call site so.
    it('keeps the closed panel findable, and opens it on a match', () => {
      const onEarlierExpandedChange = vi.fn<(isExpanded: boolean) => void>()
      const view = setup({ onEarlierExpandedChange })
      const panel = document.getElementById(
        view.trigger().getAttribute('aria-controls') ?? '',
      )!
      expect(panel.getAttribute('hidden')).toBe('until-found')
      act(() => {
        panel.dispatchEvent(new Event('beforematch', { bubbles: true }))
      })
      expect(view.trigger().getAttribute('aria-expanded')).toBe('true')
      expect(onEarlierExpandedChange).toHaveBeenCalledWith(true)
      expect(panel.hasAttribute('hidden')).toBe(false)
    })

    it("names the disclosure in the product's own words", () => {
      const view = render(
        day({
          earlierCount: (count) => `${count} finished`,
          earlierLabel: 'Before now',
        }),
      )
      expect(
        view.getByRole('button', { name: 'Before now, 2 finished' }),
      ).not.toBeNull()
    })

    it('hides each mark from assistive technology', () => {
      setup()
      const row = screen.getByText('Fifth item').closest('li')!
      const mark = row.querySelector('time')!.parentElement!.nextElementSibling
      expect(mark?.querySelector('[aria-hidden="true"]')).not.toBeNull()
    })
  })

  describe('time', () => {
    // The library's words and the times, in the I18nProvider's locale.
    it('writes every time and the mark in the locale', () => {
      setup({}, 'de-DE')
      expect(screen.getByText('11:20')).not.toBeNull()
      expect(nowMark().textContent).toContain('Jetzt, 14:15')
      expect(screen.getByText('Früher')).not.toBeNull()
      expect(screen.getByText('2 erledigt')).not.toBeNull()
    })

    it('writes the times as it is told', () => {
      setup({
        formatOptions: { hour: '2-digit', hour12: false, minute: '2-digit' },
      })
      expect(screen.getByText('08:00', { exact: false })).not.toBeNull()
      expect(nowMark().textContent).toContain('14:15')
    })

    // A server and a browser name the same instant in their own zones, so
    // a zone written here writes the same time in both — and a zone alone
    // keeps the hour and the minute, on the rows and on the mark.
    it('writes the times in the zone it is given', () => {
      const instant = new Date(Date.UTC(2026, 0, 5, 12, 0))
      render(
        <I18nProvider locale="en-US">
          <Timeline formatOptions={IN_UTC} now={instant}>
            <Timeline.Item time={instant}>First item</Timeline.Item>
          </Timeline>
        </I18nProvider>,
      )
      expect(screen.getByText('12:00 PM', { selector: 'time' })).not.toBeNull()
      expect(nowMark().textContent).toContain('Now, 12:00 PM')
    })

    // Options that pick no field say how the default hour and minute are
    // written; they do not replace them.
    it.each([
      ['hourCycle', { hourCycle: 'h23' }, /^11:20$/u],
      ['timeZoneName', { timeZoneName: 'short' }, /^11:20 AM \S+$/u],
    ] as const)('keeps the hour and minute with %s', (_name, options, time) => {
      setup({ formatOptions: options })
      expect(
        screen.getByText(time, { selector: 'time' }).textContent,
      ).toBeTruthy()
    })

    // Any option that picks a field replaces the default.
    it('writes the hour alone when told to', () => {
      setup({ formatOptions: { hour: 'numeric' } })
      expect(screen.getByText('11 AM', { selector: 'time' })).not.toBeNull()
      expect(nowMark().textContent).toContain('Now, 2 PM')
    })

    // A style beside the default's fields would throw; a style replaces
    // them.
    it('takes a time style', () => {
      setup({ formatOptions: { timeStyle: 'short' } })
      expect(screen.getByText('11:20 AM', { selector: 'time' })).not.toBeNull()
    })

    it("draws the product's own words in the time column", () => {
      render(
        <Timeline now={NOW}>
          <Timeline.Item time={at(22)} timeLabel="Tonight">
            First item
          </Timeline.Item>
        </Timeline>,
      )
      expect(screen.getByText('Tonight').tagName).toBe('TIME')
    })
  })

  describe('keyboard', () => {
    // Tab reaches the disclosure and each row's action; the now mark and
    // the rows themselves are not stops.
    it('stops on the disclosure and the actions alone', async () => {
      const view = render(
        <>
          <button type="button">Before</button>
          {day()}
          <button type="button">After</button>
        </>,
      )
      act(() => {
        view.getByRole('button', { name: 'Before' }).focus()
      })
      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: /Earlier/u }),
      )
      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'Pause' }),
      )
      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'After' }),
      )
    })

    it.each([
      ['Enter', 'Enter'],
      ['Space', ' '],
    ])('opens and closes the earlier part with %s', (_name, key) => {
      const view = setup()
      fireEvent.keyDown(view.trigger(), { key })
      fireEvent.keyUp(view.trigger(), { key })
      expect(view.trigger().getAttribute('aria-expanded')).toBe('true')
      fireEvent.keyDown(view.trigger(), { key })
      fireEvent.keyUp(view.trigger(), { key })
      expect(view.trigger().getAttribute('aria-expanded')).toBe('false')
    })

    it('reports the open state to a controlling call site', () => {
      const onEarlierExpandedChange = vi.fn<(isExpanded: boolean) => void>()
      const view = setup({ isEarlierExpanded: false, onEarlierExpandedChange })
      fireEvent.click(view.trigger())
      expect(onEarlierExpandedChange).toHaveBeenCalledWith(true)
      expect(view.trigger().getAttribute('aria-expanded')).toBe('false')
    })

    it('opens on its own from defaultEarlierExpanded', () => {
      const view = setup({ defaultEarlierExpanded: true })
      expect(view.trigger().getAttribute('aria-expanded')).toBe('true')
    })
  })

  describe('appearance', () => {
    // The rows are Kanso's ListItem row: 60px floor, the times in a 72px
    // column at its end, the marks in a 16px one, so the titles line up.
    it('lines up the times, the marks and the titles', () => {
      setup({ defaultEarlierExpanded: true })
      const titles = ['First item', 'Third item', 'Sixth item'].map((text) =>
        screen.getByText(text).getBoundingClientRect(),
      )
      for (const title of titles) {
        expect(title.left).toBeCloseTo(titles[0].left, 0)
      }
      const fold = screen.getByText('Earlier').getBoundingClientRect()
      expect(fold.left).toBeCloseTo(titles[0].left, 0)
      const row = screen.getByText('Fifth item').closest('li')!
      expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(60)
      const time = screen.getByText('3:00 PM')
      expect(getComputedStyle(time).fontVariantNumeric).toBe('tabular-nums')
      // Exactly, since a 64th of a pixel off moves every mark and title.
      expect(time.parentElement!.getBoundingClientRect().width).toBe(72)
    })

    it('draws the now mark as a pill, a dot and a line', () => {
      setup()
      const { dot, line, pill } = nowParts()
      expect(pill.getBoundingClientRect().height).toBeCloseTo(24, 0)
      expect(dot.getBoundingClientRect().width).toBeCloseTo(10, 0)
      expect(line.getBoundingClientRect().height).toBeCloseTo(2, 0)
      expect(line.getBoundingClientRect().width).toBeGreaterThan(100)
    })

    // Right to left the columns turn over: the time sits at the right, and
    // the line runs from the dot towards the left.
    it('turns the columns over right to left', () => {
      render(<div dir="rtl">{day()}</div>)
      const row = screen.getByText('Fifth item').closest('li')!
      const time = row.querySelector('time')!.getBoundingClientRect()
      const title = screen.getByText('Fifth item').getBoundingClientRect()
      expect(time.left).toBeGreaterThan(title.right)
      const { dot, line } = nowParts()
      expect(dot.getBoundingClientRect().left).toBeGreaterThan(
        line.getBoundingClientRect().left,
      )
    })

    // The chevron points at the inline end, so right to left it is mirrored.
    it('mirrors the chevron right to left', () => {
      render(
        <>
          <div dir="ltr">{day()}</div>
          <div dir="rtl">{day()}</div>
        </>,
      )
      const [ltr, rtl] = screen
        .getAllByRole('button', { name: /Earlier/u })
        .map((trigger) => [...trigger.querySelectorAll('svg')].at(-1)!)
      expect(getComputedStyle(ltr).transform).toBe('none')
      expect(getComputedStyle(rtl).transform).toBe('matrix(-1, 0, 0, 1, 0, 0)')
    })
  })

  describe('the now pill', () => {
    // At most a line of it fits the column, and anything longer wraps in it;
    // either way it stays at least 24px tall, inside the row, with the dot
    // and the line centred on it.
    it.each([
      ['a short time on one line', 'en-US', undefined, true],
      ['a long locale wrapped', 'el-GR', undefined, false],
      [
        'a day period written out, wrapped',
        'en-US',
        { dayPeriod: 'long', hour: 'numeric', minute: '2-digit' },
        false,
      ],
    ] as const)('holds %s', (_name, locale, formatOptions, oneLine) => {
      render(
        <I18nProvider locale={locale}>
          <Timeline formatOptions={formatOptions} now={at(12, 45)}>
            <Timeline.Item time={at(9)}>First item</Timeline.Item>
          </Timeline>
        </I18nProvider>,
      )
      const { dot, pill } = nowParts()
      const box = pill.getBoundingClientRect()
      const row = nowMark().getBoundingClientRect()
      const column = pill.parentElement!.getBoundingClientRect()
      expect(box.height).toBeGreaterThanOrEqual(24 - 0.5)
      expect(box.height < 24.5).toBe(oneLine)
      expect(box.width).toBeLessThanOrEqual(72 + 0.5)
      expect(box.left).toBeGreaterThanOrEqual(column.left - 0.5)
      expect(box.left).toBeGreaterThanOrEqual(row.left)
      expect(middle(dot.getBoundingClientRect())).toBeCloseTo(middle(box), 0)
    })
  })

  describe('the time column', () => {
    // 72px at the default size, growing in proportion to the time's text,
    // and never narrower than 72px.
    it.each([
      ['the default size', WIDE, {}, 72],
      ['the default size just over four columns', OVER_FOUR, {}, 72],
      ['one and a half times the size', WIDE, HALF_AGAIN, (72 * 20) / 13],
      ['twice the size on a tablet', TABLET, TWICE, 144],
    ] as const)('is as wide as %s asks', (_name, width, theme, expected) => {
      const { column, pillColumn, time } = timesAt(width, theme)
      expect(isStacked(time)).toBe(false)
      expect(column).toBeCloseTo(expected, 0)
      expect(pillColumn).toBeCloseTo(expected, 0)
    })

    // At the default size a time is one line, in a row and in the pill.
    it('draws a time on one line at the default size', () => {
      const { pill, time } = timesAt(WIDE)
      expect(wordsByLine(time)).toEqual(['11:20AM'])
      expect(wordsByLine(pill)).toEqual(['11:20AM'])
    })

    // A time too wide for its column wraps, and only between its words, in
    // a row and in the pill: "11:20" over "AM", never inside the number.
    it('breaks a time only between its words', () => {
      const { column, pill, time } = timesAt(WIDE, TIGHT)
      expect(column).toBeCloseTo(115, 0)
      expect(wordsByLine(time)).toEqual(['11:20', 'AM'])
      expect(wordsByLine(pill)).toEqual(['11:20', 'AM'])
    })

    // Some engines join "11:20" to "AM" with a no-break space, where no
    // line breaks; the timeline writes a plain space there instead, so the
    // time breaks between its words all the same.
    it('writes a plain space where an engine writes a no-break space', () => {
      const { prototype } = Intl.DateTimeFormat
      const formatToParts = Object.getOwnPropertyDescriptor(
        prototype,
        'formatToParts',
      )!
      const parts: Intl.DateTimeFormatPart[] = [
        { type: 'hour', value: '11' },
        { type: 'literal', value: ':' },
        { type: 'minute', value: '20' },
        { type: 'literal', value: '\u202f' },
        { type: 'dayPeriod', value: 'AM' },
      ]
      Object.defineProperty(prototype, 'formatToParts', {
        configurable: true,
        value: () => parts,
      })
      try {
        const { pill, time } = timesAt(WIDE, TIGHT)
        expect(time.textContent).toBe('11:20 AM')
        expect(pill.textContent).toBe('11:20 AM')
        expect(wordsByLine(time)).toEqual(['11:20', 'AM'])
        expect(wordsByLine(pill)).toEqual(['11:20', 'AM'])
      } finally {
        Object.defineProperty(prototype, 'formatToParts', formatToParts)
      }
    })

    // A product's own words are drawn as given, no-break spaces and all.
    it("keeps a product's own words as given", () => {
      render(
        <Timeline now={NOW}>
          <Timeline.Item time={at(22)} timeLabel={'Late\u202fon'}>
            First item
          </Timeline.Item>
        </Timeline>,
      )
      expect(screen.getByText('Late on').textContent).toBe('Late\u202fon')
    })
  })

  describe('stacked', () => {
    // Once the column would pass a quarter of the timeline, the timeline
    // stacks; under that, it stays side by side. At the default size that
    // is 288px, either side of which these sit.
    it.each([
      ['the default size, under four columns', UNDER_FOUR, {}, true],
      ['the default size, over four columns', OVER_FOUR, {}, false],
      ['one and a half times the size, wide', WIDE, HALF_AGAIN, false],
      ['twice the size on a phone', PHONE, TWICE, true],
      ['twice the size on a tablet', TABLET, TWICE, false],
    ] as const)('decides for %s', (_name, width, theme, stacked) => {
      const { time } = timesAt(width, theme)
      expect(isStacked(time)).toBe(stacked)
    })

    // Twice the size on a phone: the time over its title at the start, the
    // pill on the line at the start of the content column, the fold's title
    // in line with the rows', and no word broken inside.
    it.each(['ltr', 'rtl'] as const)(
      'puts each time over its title, %s',
      (dir) => {
        stackedDay(dir)
        const start = (rect: DOMRect) =>
          dir === 'ltr' ? rect.left : rect.right
        const row = screen.getByText('Fourth item').closest('li')!
        const time = row.querySelector('time')!
        const title = screen.getByText('Fourth item')
        expect(isStacked(time)).toBe(true)
        expect(time.getBoundingClientRect().bottom).toBeLessThanOrEqual(
          title.getBoundingClientRect().top + 0.5,
        )
        expect(start(textBox(time))).toBeCloseTo(start(textBox(title)), 0)
        expect(['Fourthitem', 'Fourth item'.split(' ')]).toContainEqual(
          lineOrLines(wordsByLine(title)),
        )
        expect(['11:20AM', ['11:20', 'AM']]).toContainEqual(
          lineOrLines(
            wordsByLine(screen.getByText('11:20 AM', { selector: 'time' })),
          ),
        )

        const { dot, line, pill } = nowParts()
        const box = pill.getBoundingClientRect()
        expect(start(box)).toBeCloseTo(start(textBox(title)), 0)
        expect(middle(box)).toBeCloseTo(middle(line.getBoundingClientRect()), 0)
        expect(box.width).toBeCloseTo(textBox(pill).width + 2 * 6, 0)
        const ends = [dot, line].map((part) => part.getBoundingClientRect())
        expect(start(ends[1])).toBeCloseTo(
          dir === 'ltr' ? ends[0].left + 7 : ends[0].right - 7,
          0,
        )

        const fold = screen.getByText('Earlier').getBoundingClientRect()
        expect(start(fold)).toBeCloseTo(start(textBox(title)), 0)
      },
    )

    // Stacking moves nothing a reader hears: the same rows in the same
    // order, the same words in each, and the same names.
    it('keeps the reading order and the names', () => {
      expect(whatIsRead(PHONE)).toEqual(whatIsRead(TABLET))
    })
  })

  describe('where its width comes from its content', () => {
    // Five time columns wide where they fit, 360px at the default size and
    // 720px at twice it, and otherwise as wide as the parent, stacked once
    // that is under four.
    it.each([
      ['a flex row', ROW],
      ['a centred column', CENTRED],
      ['an inline-block', INLINE_BLOCK],
    ] as const)('takes five columns in %s', (_name, around) => {
      expect(
        [
          contentSized(around, WIDE, {}),
          contentSized(around, UNDER_FOUR, {}),
          contentSized(around, TABLET, TWICE),
          contentSized(around, PHONE, TWICE),
        ].map(({ stacked, width }) => ({ stacked, width })),
      ).toEqual([
        { stacked: false, width: 360 },
        { stacked: true, width: 280 },
        { stacked: false, width: 720 },
        { stacked: true, width: 360 },
      ])
    })

    // A `min-content` track gets the narrowest the timeline takes: one time
    // column for the title, plus the stacked layout's 72px around it.
    it('gives the title a time column in a min-content track', () => {
      expect([
        contentSized(MIN_CONTENT, WIDE, {}),
        contentSized(MIN_CONTENT, TABLET, TWICE),
      ]).toEqual([
        { stacked: true, title: 72, width: 144 },
        { stacked: true, title: 144, width: 216 },
      ])
    })
  })

  describe('hairlines', () => {
    // One between every two rows, the fold's trigger and the open fold's
    // rows among them, and none beside the now mark.
    it('draws one between every two rows but beside the mark', () => {
      const view = setup({ defaultEarlierExpanded: true })
      expect(getComputedStyle(view.trigger()).borderTopWidth).toBe('0px')
      expect(hairlines()).toEqual([
        ['First item', '1px'],
        ['Second item', '1px'],
        ['Third item', '1px'],
        ['Fourth item', '1px'],
        ['Fifth item', '0px'],
        ['Sixth item', '1px'],
      ])
      expect(getComputedStyle(nowMark()).borderTopWidth).toBe('0px')
    })

    it('draws none above the top row', () => {
      render(
        <Timeline now={NOW}>
          <Timeline.Item time={at(9)}>First item</Timeline.Item>
          <Timeline.Item time={at(10)}>Second item</Timeline.Item>
          <Timeline.Item time={at(16)}>Third item</Timeline.Item>
        </Timeline>,
      )
      expect(hairlines()).toEqual([
        ['First item', '0px'],
        ['Second item', '1px'],
        ['Third item', '0px'],
      ])
    })
  })

  describe('motion', () => {
    // The panel opens to its own height and the chevron turns; both snap
    // under reduced motion, and both move at rest, so the query is doing
    // its job rather than a transition nobody wrote.
    it('snaps the panel and the chevron under reduced motion', () => {
      const view = setup()
      const panel = panelOf(view.trigger())
      const chevron = [...view.trigger().querySelectorAll('svg')].at(-1)!
      for (const element of [panel, chevron]) {
        expect(getComputedStyle(element).transitionDuration).not.toBe('0s')
        expect(
          declarationsHeld(element, REDUCED_MOTION).get('transition-duration'),
        ).toBe('0s')
      }
    })

    it('opens the panel to its own height', () => {
      const view = setup()
      const panel = panelOf(view.trigger())
      expect(panel.getBoundingClientRect().height).toBe(0)
      fireEvent.click(view.trigger())
      expect(getComputedStyle(panel).transitionProperty).toBe('block-size')
      expect(panel.getAnimations().length).toBeGreaterThan(0)
    })

    // React Aria hides the panel only once the panel's own animations have
    // finished, so the fold stays laid out while it closes.
    it('keeps the panel laid out while it closes, then hides it findable', async () => {
      const view = setup({ defaultEarlierExpanded: true })
      const panel = panelOf(view.trigger())
      fireEvent.click(view.trigger())
      const animations = panel.getAnimations()
      expect(animations.length).toBeGreaterThan(0)
      expect(panel.hasAttribute('hidden')).toBe(false)
      expect(panel.getBoundingClientRect().height).toBeGreaterThan(0)
      await act(async () => {
        for (const animation of animations) animation.finish()
        await Promise.all(
          animations.map(async (animation) => animation.finished),
        )
      })
      expect(panel.getAttribute('hidden')).toBe('until-found')
    })
  })

  // A cancelled transition still settles the fold, and a closing fold takes
  // neither a press nor focus until it is hidden — Disclosure's, whose tests
  // walk each case.
  describe('settling', () => {
    it('hides the fold findable when its closing is cancelled', async () => {
      const view = setup({ defaultEarlierExpanded: true })
      const panel = panelOf(view.trigger())
      fireEvent.click(view.trigger())
      expect(panel.getAnimations().length).toBeGreaterThan(0)
      view.container.style.display = 'none'
      await frames()
      expect(panel.getAttribute('hidden')).toBe('until-found')
      expect(panel.inert).toBe(false)
    })

    it('lets the fold follow its rows when its opening is cancelled', async () => {
      const view = setup()
      const panel = panelOf(view.trigger())
      fireEvent.click(view.trigger())
      expect(panel.getAnimations().length).toBeGreaterThan(0)
      view.container.style.display = 'none'
      await frames()
      expect(panel.style.getPropertyValue('--disclosure-panel-height')).toBe(
        'auto',
      )
    })

    it('takes no press or focus while closing, and is not inert once hidden', async () => {
      const view = setup({ defaultEarlierExpanded: true })
      const panel = panelOf(view.trigger())
      const row = panel.querySelector('li')!
      fireEvent.click(view.trigger())
      const box = row.getBoundingClientRect()
      expect(box.height).toBeGreaterThan(0)
      expect(
        row.contains(
          document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          ),
        ),
      ).toBe(false)
      expect(getComputedStyle(panel).pointerEvents).toBe('none')
      expect(panel.inert).toBe(true)
      const animations = panel.getAnimations()
      await act(async () => {
        for (const animation of animations) animation.finish()
        await Promise.all(
          animations.map(async (animation) => animation.finished),
        )
      })
      expect(panel.getAttribute('hidden')).toBe('until-found')
      expect(panel.inert).toBe(false)
    })
  })

  describe('forced colours', () => {
    // The pill, the dot and the line are backgrounds, which the mode would
    // repaint as the canvas; they keep their shapes in Highlight.
    it('keeps the now mark in Highlight', () => {
      setup()
      const { dot, line, pill } = nowParts()
      for (const part of [dot, line, pill]) {
        const held = declarationsHeld(part, FORCED)
        expect(held.get('background-color')?.toLowerCase()).toBe('highlight')
        expect(held.get('forced-color-adjust')).toBe('none')
      }
      expect(declarationsHeld(pill, FORCED).get('color')?.toLowerCase()).toBe(
        'highlighttext',
      )
    })

    it('rings the disclosure in Highlight', () => {
      const view = setup()
      expect(
        declarationsHeld(view.trigger(), FORCED)
          .get('outline-color')
          ?.toLowerCase(),
      ).toBe('highlight')
    })
  })
})

// Read off what the browser draws, in every scheme the library is shown in:
// 3:1 for the now mark against the page, 4.5:1 for its time on the pill and
// for each row's text on the page.
describe.each(SCHEMES)('a timeline in %s', (_name, scheme) => {
  it('draws the now mark apart from the page', () => {
    drawn(scheme, day(), (root, { paper, surface }) => {
      const mark = [...root.querySelectorAll('li')].find(
        (row) => row.querySelector('time') === null,
      )!
      const [dot, line] = [...(mark.lastElementChild?.children ?? [])]
      const pill = mark.querySelector('[aria-hidden] > span')!
      for (const part of [dot, line, pill]) {
        const fill = getComputedStyle(part).backgroundColor
        expect(contrastOf(fill, paper)).toBeGreaterThanOrEqual(GRAPHIC)
        expect(contrastOf(fill, surface)).toBeGreaterThanOrEqual(GRAPHIC)
      }
      expect(
        contrastOf(
          getComputedStyle(pill).color,
          getComputedStyle(pill).backgroundColor,
        ),
      ).toBeGreaterThanOrEqual(TEXT)
    })
  })

  it("sets the rows' text readably on the page and on a card", () => {
    drawn(scheme, day(), (root, { paper, surface }) => {
      const row = [...root.querySelectorAll('li')].find((item) =>
        item.textContent.includes('Fifth item'),
      )!
      const texts = [
        row.querySelector('time')!,
        ...[...row.querySelectorAll('span')].filter(
          (span) =>
            span.children.length === 0 &&
            ['Fifth item', 'Fifth item · next'].includes(span.textContent),
        ),
      ]
      expect(texts).toHaveLength(3)
      for (const text of texts) {
        const colour = getComputedStyle(text).color
        expect(contrastOf(colour, paper)).toBeGreaterThanOrEqual(TEXT)
        expect(contrastOf(colour, surface)).toBeGreaterThanOrEqual(TEXT)
      }
    })
  })

  it.each([
    'caution',
    'done',
    'late',
    'missed',
    'next',
    'now',
    'skipped',
  ] as const)('draws a %s mark apart from the page', (state) => {
    drawn(
      scheme,
      <Timeline now={NOW}>
        <Timeline.Item state={state} time={at(15)}>
          First item
        </Timeline.Item>
      </Timeline>,
      (root, { paper }) => {
        const mark = root
          .querySelector('time')!
          .parentElement!.nextElementSibling!.querySelector(
            '[aria-hidden="true"]',
          )!
        const style = getComputedStyle(mark)
        // A filled mark by its fill, an outlined or hatched one by its
        // outline.
        const colour = ['caution', 'done', 'now'].includes(state)
          ? style.backgroundColor
          : style.borderTopColor
        expect(contrastOf(colour, paper)).toBeGreaterThanOrEqual(GRAPHIC)
      },
    )
  })

  it("sets the disclosure's title, count and clock readably", () => {
    drawn(scheme, day(), (root, { paper }) => {
      const trigger = root.querySelector('button')!
      for (const text of ['Earlier', '2 done']) {
        const span = [...trigger.querySelectorAll('span')].find(
          (element) => element.firstChild?.textContent === text,
        )!
        expect(
          contrastOf(getComputedStyle(span).color, paper),
        ).toBeGreaterThanOrEqual(TEXT)
      }
      const clock = trigger.querySelector('svg')!
      expect(
        contrastOf(getComputedStyle(clock).color, paper),
      ).toBeGreaterThanOrEqual(GRAPHIC)
    })
  })
})

// The demo schemes move `accent` and `on-accent` together, so the pill's
// time is held to 4.5:1 under each of them too.
describe.each(DEMO_SCHEMES)(
  'a timeline in the %s demo scheme',
  (_n, scheme) => {
    it("sets the now pill's time readably", () => {
      drawn(scheme, day(), () => {
        const { pill } = nowParts()
        const style = getComputedStyle(pill)
        expect(
          contrastOf(style.color, style.backgroundColor),
        ).toBeGreaterThanOrEqual(TEXT)
      })
    })
  },
)
