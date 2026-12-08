import type { Meta, StoryObj } from '@storybook/react-vite'
import type { DateValue } from 'react-aria-components'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'
import { expect } from 'storybook/test'

import type { CalendarMarker, CalendarMarkerKind } from '.'

import Calendar from '.'
import { docsFrameWidth } from '../../../.storybook/decorators'
import { CalendarDate, getLocalTimeZone, today } from '../../date'
import { ThemeScope } from '../../theme-scope'

// Fixed months, so every snapshot reads the same whenever it is taken. The
// calendar outlines today wherever it falls in view, so a fixed view holds
// still only once every month in it lies before today: September 2026 for
// the stories that show one month, and February and March 2026 for the one
// that shows two, since September and October 2026 moved the outline every
// day through October. The `Today` story is the one that asks for the real
// date, since what it shows is the outline today carries.
const SEPTEMBER = new CalendarDate(2026, 9, 15)
const FEBRUARY = new CalendarDate(2026, 2, 15)
// December 2025, so a two-month view crosses into a second year and still
// lies wholly before today.
const DECEMBER = new CalendarDate(2025, 12, 15)
const MAX = new CalendarDate(2026, 9, 24)
const MIN = new CalendarDate(2026, 9, 8)
const VISIBLE_TWO = { months: 2 }

const styles = stylex.create({
  // A compact window's content: 360dp less its two 16dp margins.
  compact: {
    inlineSize: '328px',
  },
})

const meta = {
  args: {
    'aria-label': 'Label',
    defaultValue: SEPTEMBER,
  },
  component: Calendar,
  title: 'Components/Calendar',
} satisfies Meta<typeof Calendar>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// Its own story because the outline today carries is the one state that
// cannot be pinned to a fixed month — it moves with the day the page is read
// on, which is the point of it. The calendar opens on today's month and moves
// from it as any other does: `focusedValue` here, with nothing to hand a move
// back, held it on that month whatever was pressed.
//
// Kept from Chromatic, since a snapshot of it would change every day and ask
// for both modes to be accepted again. The outline itself is pinned by the
// `today` cases in index.test.tsx.
const Today: Story = {
  args: {
    defaultFocusedValue: today(getLocalTimeZone()),
    defaultValue: undefined,
  },
  parameters: {
    chromatic: { disableSnapshot: true },
  },
}

// Its own story because bounds change what a date looks like rather than
// where it is, which a snapshot shows and prose cannot. A date outside
// `minValue` and `maxValue` fades to 38% and stops taking a press; one
// `isDateUnavailable` rules out — weekends here — is struck through at full
// contrast instead, since a reader can still land on it and has to read it.
const Bounded: Story = {
  args: {
    isDateUnavailable: isWeekend,
    maxValue: MAX,
    minValue: MIN,
  },
}

// Disabled, holding a date. Every date, the weekday row and the chevrons fade
// to the page's 38%, and the date held stays a circle, in the disabled
// filled container, rather than turning into one more faded date.
const Disabled: Story = {
  args: {
    isDisabled: true,
  },
}

// Read-only, holding a date. The dates stay at full strength, since the
// calendar still reports its value, but a press does not change it, so they
// draw neither the pointer nor a state layer. The chevrons still move the
// month.
const ReadOnly: Story = {
  args: {
    isReadOnly: true,
  },
}

// Invalid, with the reason under the months. The date held turns to the
// error colours, and React Aria points its description at the message.
const Invalid: Story = {
  args: {
    error: 'Choose another date.',
  },
}

// Two months side by side, which is what a range is usually picked from.
const TwoMonths: Story = {
  args: {
    defaultValue: FEBRUARY,
    visibleDuration: VISIBLE_TWO,
  },
}

// The docked date picker's header: the month and the year as menu buttons,
// for a date far from the one shown.
const MonthAndYearMenus: Story = {
  args: {
    showMonthYearMenus: true,
  },
}

// The month menu open, which lists the months in the grid's place with the
// one shown checked. Opened by its `play`, so the snapshot shows the list.
const MonthList: Story = {
  args: {
    showMonthYearMenus: true,
  },
  play: async ({ canvas, userEvent }) => {
    // Found by role and state rather than by name, since the names follow the
    // toolbar's locale: the month and the year are the header's two menu
    // buttons, the only ones that say whether they are open, and the month
    // comes first.
    const [month] = canvas.getAllByRole('button', { expanded: false })
    await userEvent.click(month)
    // September, the ninth of the twelve, is the month shown.
    const months = canvas.getAllByRole('option')
    await expect(months).toHaveLength(12)
    await expect(months[8]).toHaveAttribute('aria-selected', 'true')
  },
}

// The menus asked for beside a second month. They name only the first, so
// the header is the plain one instead, whose heading names both months and
// both years.
const TwoMonthsWithMenus: Story = {
  args: {
    defaultValue: DECEMBER,
    showMonthYearMenus: true,
    visibleDuration: VISIBLE_TWO,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('grid')).toHaveLength(2)
    await expect(
      canvas.queryByRole('button', { name: /month$/ }),
    ).not.toBeInTheDocument()
  },
}

// In a compact window's 328dp, under the page's 360dp docked calendar. The
// columns share what is left, so the calendar fits rather than scrolling the
// page sideways.
const Compact: Story = {
  render: (args) => (
    <div {...stylex.props(styles.compact)}>
      <Calendar {...args} />
    </div>
  ),
}

// Under a right-to-left locale, for the mirrored layout and the Arabic-Indic
// digits. Pinned to Arabic through `globals`, which the locale toolbar cannot
// override, and framed on the Overview page: the locale's direction lands on
// the document, and drawn inline there it would turn every story on the page
// over with it. The dark snapshot is off, since neither depends on the theme.
const RightToLeft: Story = {
  globals: { locale: 'ar-EG' },
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
    docs: { story: { height: '480px', inline: false } },
  },
}

// Two kinds of mark, told apart by shape: the dashes a step that was due
// takes, in the caution tone, and the dot a session takes. The 9th carries
// both, the 15th is the date held, and the 1st of October's copy in the last
// week draws nothing, since October's own grid draws it.
const MARKER_KINDS: Record<string, CalendarMarkerKind> = {
  late: { label: 'Was due', shape: 'dashes', tone: 'caution' },
  session: { label: 'Session', shape: 'dot' },
}

const MARKERS: CalendarMarker[] = [
  { date: new CalendarDate(2026, 9, 3), kind: 'late' },
  { date: new CalendarDate(2026, 9, 9), kind: 'late' },
  { date: new CalendarDate(2026, 9, 9), kind: 'session' },
  { date: new CalendarDate(2026, 9, 15), kind: 'session' },
  { date: new CalendarDate(2026, 9, 22), kind: 'session' },
  { date: new CalendarDate(2026, 10, 1), kind: 'session' },
]

const MARKED = {
  markerKinds: MARKER_KINDS,
  markers: MARKERS,
  showMarkerLegend: true,
}

// A phone's width. Sizes the frame in Storybook itself, and tells Chromatic
// the width through its modes, keeping the project's two mode names — see
// sheet/index.stories.tsx. The Overview page draws it in a frame of its own,
// narrowed to the same width.
const PHONE = {
  decorators: [docsFrameWidth('375px')],
  globals: { viewport: { isRotated: false, value: 'mobile1' } },
  parameters: {
    chromatic: {
      modes: {
        dark: { theme: 'dark', viewport: { height: 700, width: 375 } },
        light: { theme: 'light', viewport: { height: 700, width: 375 } },
      },
    },
    docs: { story: { height: '560px', inline: false } },
  },
} satisfies Partial<Story>

// Marked days with their legend. Each kind is drawn by its shape under the
// number, inside the date's circle, so today's outline, the selected fill and
// the focus ring all stay whole; a marked day's name adds the kind's words,
// "Wednesday, September 9, 2026, Was due, Session".
const Marked: Story = {
  args: MARKED,
}

// The same marks at a phone's width, where the columns narrow and the marks
// keep their size.
const MarkedOnAPhone: Story = {
  ...PHONE,
  args: MARKED,
}

// Under the sample product colour, which the selected date's fill follows;
// the mark on it takes the date's own colour, so it stays apart from the
// fill. Inside a `ThemeScope`, so it follows the light and dark modes as a
// product's pages do.
const MarkedProductColour: Story = {
  args: MARKED,
  render: (args) => (
    <ThemeScope productTheme={demoProductThemes.violet.productTheme}>
      <Calendar {...args} />
    </ThemeScope>
  ),
}

// German's long compound words in the legend, at a phone's width: the
// entries wrap onto rows of their own and nothing leaves the calendar. The
// dark snapshot is off, since what it shows is the wrapping.
const MarkedLongWords: Story = {
  ...PHONE,
  args: {
    ...MARKED,
    markerKinds: {
      late: {
        label: 'Überschrittener Fälligkeitstermin',
        shape: 'dashes',
        tone: 'caution',
      },
      session: { label: 'Wiederholungsveranstaltung', shape: 'dot' },
    },
  },
  globals: { ...PHONE.globals, locale: 'de-DE' },
  parameters: {
    ...PHONE.parameters,
    chromatic: {
      modes: {
        dark: { disable: true },
        light: PHONE.parameters.chromatic.modes.light,
      },
    },
  },
}

// Marked days under a right-to-left locale: the grid turned over, the marks
// still centred under their numbers, and the legend running from the right.
// Pinned and framed as `RightToLeft` is, for the same reasons.
const MarkedRightToLeft: Story = {
  args: MARKED,
  globals: { locale: 'ar-EG' },
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
    docs: { story: { height: '540px', inline: false } },
  },
}

function isWeekend(date: DateValue) {
  const day = date.toDate(getLocalTimeZone()).getDay()
  return day === 0 || day === 6
}

export {
  Bounded,
  Compact,
  Default,
  Disabled,
  Invalid,
  Marked,
  MarkedLongWords,
  MarkedOnAPhone,
  MarkedProductColour,
  MarkedRightToLeft,
  MonthAndYearMenus,
  MonthList,
  ReadOnly,
  RightToLeft,
  Today,
  TwoMonths,
  TwoMonthsWithMenus,
}

export default meta
