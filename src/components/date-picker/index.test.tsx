import * as stylex from '@stylexjs/stylex'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'

import DatePicker from '.'
import { CalendarDate } from '../../date'
import { I18nProvider } from '../../i18n/provider'
import { colors } from '../../tokens/design.tokens.stylex'

// The runner's own viewport, restored after any test that changes it.
const DEFAULT_VIEWPORT = {
  height: window.innerHeight,
  width: window.innerWidth,
}

const probeStyles = stylex.create({
  narrow: { inlineSize: '170px' },
  onSurface: { color: colors.onSurface },
  onSurfaceVariant: { color: colors.onSurfaceVariant },
})

function probe(style: stylex.StyleXStyles) {
  const view = render(<span data-testid="probe" {...stylex.props(style)} />)
  const read = getComputedStyle(view.getByTestId('probe')).color
  view.unmount()
  return read
}

const DATE = new CalendarDate(2026, 9, 15)

const TWO_MONTHS = { months: 2 }

// The button whose press a point in the window lands on, if any.
// Room either side of a field, for a reading just past its edge.
const ROOM = { paddingInline: '16px' }

function buttonAt(x: number, y: number) {
  return document.elementFromPoint(x, y)?.closest('button')
}

// The surface stays in the document while it animates out, so closed is
// a state it reaches rather than one it is in the moment it is told.
async function closed(view: ReturnType<typeof render>) {
  await waitFor(() => {
    expect(view.queryByRole('dialog')).toBeNull()
  })
}

// Opens a picker holding the 15th, reporting to the spy it is given.
function openPicker(onChange = vi.fn<(value: CalendarDate | null) => void>()) {
  const view = render(
    <DatePicker defaultValue={DATE} label="Label" onChange={onChange} />,
  )
  fireEvent.click(triggerOf(view))
  return { onChange, view }
}

// Matched on a pattern rather than the whole name: React Aria composes the
// field's own label into the trigger's accessible name, so an exact string
// finds nothing.
// The box the field draws, and the trigger the chrome puts in its trailing
// slot. The box is the outer of the two groups, which is the one a
// `querySelector` reaches first.
function parts(container: HTMLElement) {
  const box = container.querySelector('[role="group"]')
  const trigger = container.querySelector('button')
  if (!(box instanceof HTMLElement) || !(trigger instanceof HTMLElement)) {
    throw new Error('expected the field to draw a box and a trigger')
  }
  return {
    box: box.getBoundingClientRect(),
    trigger: trigger.getBoundingClientRect(),
  }
}

function pickSixteenth(view: ReturnType<typeof render>) {
  fireEvent.click(view.getByRole('button', { name: /September 16, 2026/ }))
}

function segmentsOf(view: ReturnType<typeof render>) {
  return view.getAllByRole('spinbutton')
}

// React Aria's own name for the button, "Calendar", composed with the field's
// label.
function triggerOf(view: ReturnType<typeof render>, label = 'Calendar') {
  return view.getByRole('button', { name: new RegExp(label) })
}

// How much more room the trigger leaves above it than below it, in a field
// of one variant.
function triggerOffCentre() {
  const view = render(<DatePicker label="Label" />)
  const { box, trigger } = parts(view.container)
  view.unmount()
  return trigger.top - box.top - (box.bottom - trigger.bottom)
}

describe('date picker', () => {
  describe('the field half', () => {
    it('draws the same segments a date field does', () => {
      const view = render(<DatePicker defaultValue={DATE} label="Label" />)

      expect(segmentsOf(view)).toHaveLength(3)
    })

    // Kanso's label sits above the box rather than over the segments, so a
    // press on it is React Aria's: it focuses the first segment, wherever
    // along the label it lands.
    it('focuses the first segment from a press anywhere on the label', () => {
      const view = render(<DatePicker defaultValue={DATE} label="Label" />)
      const label = view.getByText('Label')
      const [first, last] = [
        view.getAllByRole('spinbutton')[0],
        view.getAllByRole('spinbutton').at(-1),
      ]
      if (last === undefined) {
        throw new Error('expected the field to draw its segments')
      }
      const { left, width } = last.getBoundingClientRect()
      fireEvent.pointerDown(label, { clientX: left + width / 2 })
      fireEvent.click(label, { detail: 1 })

      expect(document.activeElement).toBe(first)
    })

    it('holds the segments and the trigger in one group', () => {
      const view = render(<DatePicker defaultValue={DATE} label="Label" />)
      // Two groups: React Aria's, around the segments, and the field box
      // around that. The trigger is the box's trailing icon, so the box is
      // the one holding both — found by what it contains rather than by its
      // place in the pair, since which group that is belongs to the layout.
      const [segment] = segmentsOf(view)
      const trigger = triggerOf(view)
      const group = view
        .getAllByRole('group')
        .find(
          (candidate) =>
            candidate.contains(segment) && candidate.contains(trigger),
        )
      if (!(group instanceof HTMLElement)) {
        throw new Error('expected one group to hold the segments and trigger')
      }

      // One field rather than a field beside a button: the group draws once
      // around both, under the field's own label, and a reader reaches the
      // trigger after the segments rather than as a separate control.
      expect(group.getAttribute('aria-labelledby')).toBe(
        view.getByText('Label').id,
      )
      expect(
        segment.compareDocumentPosition(trigger) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeGreaterThan(0)
    })

    it('sets the label above the segments, even with no value', () => {
      const view = render(<DatePicker label="Label" />)
      const label = view.getByText('Label').getBoundingClientRect()
      const [first] = segmentsOf(view)

      expect(label.bottom).toBeLessThanOrEqual(
        first.getBoundingClientRect().top,
      )
    })

    it('mutes a segment not yet filled, as the shared module does', () => {
      const view = render(<DatePicker label="Label" />)
      const [first] = segmentsOf(view)
      const colour = getComputedStyle(first).color

      expect(first.getAttribute('data-placeholder')).toBe('true')
      expect(colour).toBe(probe(probeStyles.onSurfaceVariant))
    })
  })

  describe('the calendar half', () => {
    // The dialog the calendar opens in is named by React Aria rather than by
    // this component: its picker hook hands the dialog `aria-labelledby`
    // through context, pointing at the trigger's own label and the field's.
    // Nothing here passes a name, which is why it looked unnamed from the
    // source — the name is only visible once rendered. The first half is
    // React Aria's localized string and moves with it; the second is the
    // label the call site gave, which is what a reader chose the field by.
    it('names the dialog it opens in after the trigger and the label', () => {
      const view = render(<DatePicker defaultOpen label="Label" />)

      expect(
        view.getByRole('dialog', { name: 'Calendar Label' }),
      ).not.toBeNull()
    })

    // The weeks slide 30px in from the side the next month comes from, and
    // the popover scrolls whatever overflows it. Held at the slide's first
    // frame, the weeks are still inside the month, so no scrollbar flashes
    // up for the length of the slide.
    it('keeps the sliding weeks inside the popover', () => {
      const { view } = openPicker()
      const next = view.getByRole('dialog').querySelector('button[slot="next"]')
      if (!(next instanceof HTMLElement)) {
        throw new Error('expected the calendar to draw a Next chevron')
      }

      fireEvent.click(next)
      const weeks = view.getByRole('grid').querySelector('tbody')
      const slide = weeks?.getAnimations().at(0)
      if (slide === undefined) {
        throw new Error('expected the weeks to slide in')
      }
      slide.pause()
      slide.currentTime = 0

      let surface = weeks?.parentElement ?? null
      while (
        surface !== null &&
        getComputedStyle(surface).overflowY !== 'auto'
      ) {
        surface = surface.parentElement
      }
      if (surface === null) {
        throw new Error('expected the popover to scroll its content')
      }
      expect(surface.scrollWidth).toBeLessThanOrEqual(surface.clientWidth)
    })

    it('hands its calendar the month and year menus', () => {
      const view = render(
        <DatePicker
          defaultOpen
          defaultValue={DATE}
          label="Label"
          showMonthYearMenus
        />,
      )

      expect(view.getByRole('button', { name: 'Sep month' })).not.toBeNull()
      expect(view.getByRole('button', { name: '2026 year' })).not.toBeNull()
    })

    it('keeps the calendar closed until the trigger is pressed', () => {
      const view = render(<DatePicker defaultValue={DATE} label="Label" />)

      expect(view.queryByRole('application')).toBeNull()

      fireEvent.click(triggerOf(view))

      expect(view.getByRole('application')).not.toBeNull()
    })

    it('opens on the month the field holds', () => {
      const view = render(<DatePicker defaultValue={DATE} label="Label" />)

      fireEvent.click(triggerOf(view))

      expect(view.getByRole('grid', { name: /September 2026/ })).not.toBeNull()
    })

    it('names the trigger, and takes the name it was given', () => {
      const view = render(
        <DatePicker
          defaultValue={DATE}
          label="Label"
          triggerLabel="Open the calendar"
        />,
      )

      expect(triggerOf(view, 'Open the calendar')).not.toBeNull()
    })

    it('passes the bounds through to the calendar', () => {
      const view = render(
        <DatePicker
          defaultValue={DATE}
          label="Label"
          minValue={new CalendarDate(2026, 9, 10)}
        />,
      )

      fireEvent.click(triggerOf(view))

      expect(
        view
          .getByRole('button', { name: /September 1, 2026/ })
          .getAttribute('aria-disabled'),
      ).toBe('true')
    })
  })

  // The page's two pickers, which this one is by window size: docked to the
  // field above the medium breakpoint, where a pick is the answer, and a
  // modal below it, where a pick waits under a headline for OK or Cancel.
  describe('docked and modal', () => {
    afterEach(async () => {
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    it('reports the date picked from the docked calendar at once', async () => {
      await page.viewport(1024, 768)
      const { onChange, view } = openPicker()

      // Docked, the picker draws neither the headline nor the actions.
      expect(view.getByText('Select date').checkVisibility()).toBe(false)
      expect(view.queryByRole('button', { name: 'OK' })).toBeNull()

      pickSixteenth(view)

      expect(onChange.mock.calls.at(-1)?.[0]?.toString()).toBe('2026-09-16')
      await closed(view)
    })

    it('heads the modal with the date it holds, over Cancel and OK', async () => {
      await page.viewport(360, 640)
      const { view } = openPicker()
      const dialog = view.getByRole('dialog')

      expect(view.getByText('Select date').checkVisibility()).toBe(true)
      expect(dialog.textContent).toContain('Tue, Sep 15')
      expect(view.getByRole('button', { name: 'Cancel' })).not.toBeNull()
      expect(view.getByRole('button', { name: 'OK' })).not.toBeNull()
    })

    it('holds a date picked in the modal until OK writes it', async () => {
      await page.viewport(360, 640)
      const { onChange, view } = openPicker()

      pickSixteenth(view)

      // The pick moves the headline and the selection, and nothing else:
      // the field still holds the 15th and the modal is still open.
      expect(onChange).not.toHaveBeenCalled()
      expect(view.getByRole('dialog').textContent).toContain('Wed, Sep 16')

      fireEvent.click(view.getByRole('button', { name: 'OK' }))

      expect(onChange.mock.calls.at(-1)?.[0]?.toString()).toBe('2026-09-16')
      await closed(view)
    })

    it('leaves the value as it was on Cancel', async () => {
      await page.viewport(360, 640)
      const { onChange, view } = openPicker()

      pickSixteenth(view)
      fireEvent.click(view.getByRole('button', { name: 'Cancel' }))

      expect(onChange).not.toHaveBeenCalled()
      await closed(view)
      expect(segmentsOf(view).map((segment) => segment.textContent)).toEqual([
        '9',
        '15',
        '2026',
      ])
    })

    it('opens on the value again after a Cancel', async () => {
      await page.viewport(360, 640)
      const { view } = openPicker()

      pickSixteenth(view)
      fireEvent.click(view.getByRole('button', { name: 'Cancel' }))
      await closed(view)
      fireEvent.click(triggerOf(view))

      expect(view.getByRole('dialog').textContent).toContain('Tue, Sep 15')
    })

    // Docked with the months stacked, two are taller than the room under
    // the field, so the calendar shows one at a time there.
    it.each([
      [720, 1],
      [840, 2],
    ])('docks %ipx with %i of two months', async (width, shown) => {
      await page.viewport(width, 768)
      const view = render(
        <DatePicker
          defaultOpen
          defaultValue={DATE}
          label="Label"
          visibleDuration={TWO_MONTHS}
        />,
      )

      expect(view.getAllByRole('grid')).toHaveLength(shown)
    })

    it('takes the words it is given for the headline and the actions', async () => {
      await page.viewport(360, 640)
      const view = render(
        <DatePicker
          cancelLabel="Close"
          confirmLabel="Done"
          defaultOpen
          defaultValue={DATE}
          label="Label"
          selectDateLabel="Headline"
        />,
      )

      expect(view.getByText('Headline')).not.toBeNull()
      expect(view.getByRole('button', { name: 'Close' })).not.toBeNull()
      expect(view.getByRole('button', { name: 'Done' })).not.toBeNull()
    })
  })

  describe('the field chrome', () => {
    // A date read in part reads wrong, so a field given less room than its
    // segments take is as wide as they are rather than clipping the year:
    // in a 170px column the segments needed some 120px of the 90 left
    // beside the calendar button.
    it.each(['en-US', 'pt-BR'])(
      'shows its whole value in a column too narrow for it, in %s',
      (locale) => {
        const view = render(
          <I18nProvider locale={locale}>
            <div {...stylex.props(probeStyles.narrow)}>
              <DatePicker defaultValue={DATE} label="Label" />
            </div>
          </I18nProvider>,
        )
        const segments = segmentsOf(view)
        let line = segments[0].parentElement
        while (line && getComputedStyle(line).overflowX !== 'hidden') {
          line = line.parentElement
        }
        const { box, trigger } = parts(view.container)
        const last = segments.at(-1)?.getBoundingClientRect()

        expect(line).not.toBeNull()
        expect(line?.scrollWidth).toBeLessThanOrEqual(line?.clientWidth ?? 0)
        expect(last?.right).toBeLessThanOrEqual(trigger.left)
        // The box grows with them, so the trigger is still inside it.
        expect(trigger.right).toBeLessThanOrEqual(box.right)
      },
    )

    it('shows an error in place of the description, and marks the field', () => {
      const view = render(
        <DatePicker
          defaultValue={DATE}
          error="Supporting line"
          label="Label"
        />,
      )

      expect(view.getByText('Supporting line')).not.toBeNull()
      expect(view.container.querySelector('[data-invalid]')).not.toBeNull()
    })

    it('fades the field and stops the trigger while disabled', () => {
      const view = render(
        <DatePicker defaultValue={DATE} isDisabled label="Label" />,
      )
      const [first] = segmentsOf(view)
      const colour = getComputedStyle(first).color

      expect(colour).not.toBe(probe(probeStyles.onSurface))
      expect(triggerOf(view).getAttribute('disabled')).not.toBeNull()
    })
  })
  // The trigger is the chrome's trailing icon rather than something on the
  // segments' line. On that line it was taller than the row holding it, so
  // it hung past the box's edge and pulled the segments down with it.
  describe('the calendar trigger', () => {
    it('keeps the trigger inside the box', () => {
      const view = render(<DatePicker label="Label" />)
      const { box, trigger } = parts(view.container)

      expect(trigger.top).toBeGreaterThanOrEqual(box.top)
      expect(trigger.bottom).toBeLessThanOrEqual(box.bottom)
    })

    // The slot is one line tall and centres what it holds, so a trigger
    // taller than the line reaches evenly into the padding above and below.
    it('centres the trigger in the box', () => {
      expect(triggerOffCentre()).toBe(0)
    })

    // The trigger is a 40px button whose press reaches 48px, 4px past it on
    // every side — the whole height of Kanso's 48px box. Along the line it
    // reaches 2px past the box's end edge, so the field sits in some room
    // here for that edge to be on the page.
    it('takes a press 4px past the trigger on every side', () => {
      const view = render(
        <div style={ROOM}>
          <DatePicker label="Label" />
        </div>,
      )
      const button = triggerOf(view)
      const { box, trigger } = parts(view.container)
      const middleX = trigger.left + trigger.width / 2
      const middleY = trigger.top + trigger.height / 2

      expect(trigger.width).toBe(40)
      expect(buttonAt(middleX, trigger.top - 3.5)).toBe(button)
      expect(buttonAt(middleX, trigger.bottom + 3.5)).toBe(button)
      expect(buttonAt(trigger.left - 3.5, middleY)).toBe(button)
      expect(buttonAt(trigger.right + 3.5, middleY)).toBe(button)
      expect(trigger.top - 4).toBeGreaterThanOrEqual(box.top)
      expect(trigger.bottom + 4).toBeLessThanOrEqual(box.bottom)
    })

    // Along the line the trigger takes the room of Kanso's 20px trailing
    // icon, so its glyph sits where Kanso pins one, centred 22px from the
    // box's end edge, and the segments keep the 20px its overhang took.
    it('centres the trigger where Kanso pins a trailing icon', () => {
      const view = render(<DatePicker label="Label" />)
      const { box, trigger } = parts(view.container)

      expect(box.right - (trigger.left + trigger.right) / 2).toBe(22)
    })
  })
})
