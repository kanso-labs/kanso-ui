import type { Meta, StoryObj } from '@storybook/react-vite'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'

import BarChart from '.'
import { docsFrameWidth } from '../../../.storybook/decorators'
import { ThemeScope } from '../../theme-scope'

const styles = stylex.create({
  frame: {
    inlineSize: '100%',
    maxInlineSize: '480px',
  },
})

// A week of minutes read, the last day the current one.
const WEEK = [
  { label: 'Su', value: 0 },
  { label: 'Mo', value: 100 },
  { label: 'Tu', value: 125 },
  { label: 'We', value: 75 },
  { label: 'Th', value: 100 },
  { label: 'Fr', value: 50 },
  { isCurrent: true, label: 'Today', value: 72 },
]

const GOAL = { label: '100 min goal', metLabel: 'Goal met', value: 100 }

function minutes(value: number) {
  return `${String(value)} min`
}

// What a reader's text-only zoom does to the chart's words: the caption
// role it sets them in, at twice its size. The chart's lengths stay as they
// are, as a text zoom leaves them.
const LARGER_TEXT = {
  '--kui-typography-t-caption-line-height': '32px',
  '--kui-typography-t-caption-size': '24px',
}

const meta = {
  args: {
    goal: GOAL,
    items: WEEK,
    label: 'Minutes read, last 7 days',
  },
  component: BarChart,
  decorators: [
    (Story) => (
      <div {...stylex.props(styles.frame)}>
        <Story />
      </div>
    ),
  ],
  title: 'Components/BarChart',
} satisfies Meta<typeof BarChart>

type Story = StoryObj<typeof meta>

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
    docs: { story: { height: '360px', inline: false } },
  },
} satisfies Partial<Story>

// A week as columns: every bar in ink and the current one in the accent,
// its label bold; a check over each bar that reached the dashed goal rule,
// and a 2px stub for the day with nothing. The legend names the rule and the
// check.
const Default: Story = {
  args: { formatValue: minutes },
}

// The values in the locale's plain numbers, which is what the chart writes
// when given no format, and no goal: no rule, no checks and no legend.
const WithoutAGoal: Story = {
  args: { goal: undefined },
}

// The same week at a phone's width, where seven columns still hold their
// words.
const OnAPhone: Story = {
  ...PHONE,
}

// Under the sample product colour, which the current bar takes. Inside a
// `ThemeScope`, so it follows the light and dark modes as a product's pages
// do.
const ProductColour: Story = {
  args: { formatValue: minutes },
  render: (args) => (
    <ThemeScope productTheme={demoProductThemes.violet.productTheme}>
      <BarChart {...args} />
    </ThemeScope>
  ),
}

// The words at twice their size at a phone's width, as a reader's text zoom
// draws them. The same week as OnAPhone, whose seven columns hold their
// three-digit values at the size they are written at; at twice it they no
// longer do, so the chart turns into rows: each label at its start, the bar
// along the row with its check past it, and the value at its end, the goal a
// dashed rule down them.
const LargerText: Story = {
  ...PHONE,
  render: (args) => (
    <ThemeScope theme={LARGER_TEXT}>
      <BarChart {...args} />
    </ThemeScope>
  ),
}

// German's long words for the days at a phone's width. A label wider than
// its column turns the chart into rows rather than cutting the word short.
// The dark snapshot is off, since what it shows is the layout.
const LongWords: Story = {
  ...PHONE,
  args: {
    goal: { label: 'Ziel: 100 Minuten', metLabel: 'Ziel erreicht', value: 100 },
    items: [
      { label: 'Sonntag', value: 0 },
      { label: 'Montag', value: 100 },
      { label: 'Dienstag', value: 125 },
      { label: 'Mittwoch', value: 75 },
      { label: 'Donnerstag', value: 100 },
      { label: 'Freitag', value: 50 },
      { isCurrent: true, label: 'Heute', value: 72 },
    ],
    label: 'Gelesene Minuten, letzte 7 Tage',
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

// Under a right-to-left locale: the first day at the right, and the values in
// the locale's own digits, which the chart writes when given no format.
// Pinned through `globals`, which the toolbar cannot override, and framed on
// the Overview page, since the locale's direction lands on the document and
// would turn every story there over with it. The dark snapshot is off, since
// none of it depends on the theme.
const RightToLeft: Story = {
  args: {
    goal: { label: 'الهدف ١٠٠ دقيقة', metLabel: 'تحقق الهدف', value: 100 },
    items: [
      { label: 'أحد', value: 0 },
      { label: 'إثنين', value: 100 },
      { label: 'ثلاثاء', value: 125 },
      { label: 'أربعاء', value: 75 },
      { label: 'خميس', value: 100 },
      { label: 'جمعة', value: 50 },
      { isCurrent: true, label: 'اليوم', value: 72 },
    ],
    label: 'دقائق القراءة، آخر ٧ أيام',
  },
  globals: { locale: 'ar-EG' },
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
    docs: { story: { height: '300px', inline: false } },
  },
}

export {
  Default,
  LargerText,
  LongWords,
  OnAPhone,
  ProductColour,
  RightToLeft,
  WithoutAGoal,
}

export default meta
