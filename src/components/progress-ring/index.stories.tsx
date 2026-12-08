import type { Meta, StoryObj } from '@storybook/react-vite'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'

import ProgressRing from '.'
import { docsFrameWidth } from '../../../.storybook/decorators'
import { ThemeScope } from '../../theme-scope'
import { spacing } from '../../tokens/design.tokens.stylex'

const styles = stylex.create({
  // The narrowest container a phone gives a ring: 320px.
  narrow: {
    boxSizing: 'border-box',
    inlineSize: '320px',
  },
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacing.xl,
    justifyContent: 'center',
  },
})

// What a reader's text-only zoom does to the ring's words: every type role
// inside it at twice its size, the number's included. The ring's lengths are
// written in the number's size, so it grows with them.
const LARGER_TEXT = {
  '--kui-typography-t-body-small-line-height': '40px',
  '--kui-typography-t-body-small-size': '28px',
  '--kui-typography-t-figure-hero-line-height': '144px',
  '--kui-typography-t-figure-hero-size': '128px',
  '--kui-typography-t-label-line-height': '36px',
  '--kui-typography-t-label-size': '26px',
}

const meta = {
  args: {
    caption: 'Ends 3:00 pm',
    kind: 'timer',
    label: 'Practice session',
    maxValue: 50,
    status: 'active',
    statusLabel: 'Running',
    value: 22,
    valueLabel: '28:00',
    valueText: '28 minutes left',
  },
  component: ProgressRing,
  title: 'Components/ProgressRing',
} satisfies Meta<typeof ProgressRing>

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
    docs: { story: { height: '420px', inline: false } },
  },
} satisfies Partial<Story>

// A timer running: the arc in the accent with round caps, the accent pill
// and its word, the time left, and when it ends.
const Default: Story = {}

// The three states side by side: running in the accent; paused in ink with
// a pause glyph and its word; done as a whole ring in ink with a check.
const States: Story = {
  render: (args) => (
    <div {...stylex.props(styles.row)}>
      <ProgressRing {...args} />
      <ProgressRing
        {...args}
        caption="Since 2:32 pm"
        status="paused"
        statusLabel="Paused"
      />
      <ProgressRing
        {...args}
        caption="Ended 3:00 pm"
        status="done"
        statusLabel="Done"
        valueLabel="50:00"
        valueText="50 minutes done"
      />
    </div>
  ),
}

// An amount toward a goal, read as a progress bar with its value: steps
// for the day.
const Amount: Story = {
  args: {
    caption: 'Goal 10,000',
    kind: 'amount',
    label: 'Steps today',
    maxValue: 10_000,
    statusLabel: 'On track',
    value: 6240,
    valueLabel: '6,240',
    valueText: '6,240 steps',
  },
}

// The wide-window ring, 340px across with the larger number.
const Large: Story = {
  args: { caption: 'Ends 3:00 pm · 22 of 50 min', size: 'lg' },
}

// At a phone's width.
const OnAPhone: Story = {
  ...PHONE,
}

// Under the sample product colour, which the running arc and its pill take.
// Inside a `ThemeScope`, so it follows the light and dark modes as a
// product's pages do.
const ProductColour: Story = {
  render: (args) => (
    <ThemeScope productTheme={demoProductThemes.violet.productTheme}>
      <div {...stylex.props(styles.row)}>
        <ProgressRing {...args} />
        <ProgressRing {...args} status="paused" statusLabel="Paused" />
      </div>
    </ThemeScope>
  ),
}

// Every word at twice its size at a phone's width, as a reader's text zoom
// draws them. The ring grows with its number up to the phone's width, and
// the number is held to the ring's own width there, so nothing clips.
const LargerText: Story = {
  ...PHONE,
  render: (args) => (
    <ThemeScope theme={LARGER_TEXT}>
      <ProgressRing {...args} />
    </ThemeScope>
  ),
}

// A timer past an hour, whose seven characters are set smaller than
// "28:00" so they stay clear of the stroke.
const LongerNumber: Story = {
  args: { maxValue: 120, value: 32, valueLabel: '1:28:00' },
}

// The timer past an hour at twice the text size, in a 320px container: the
// ring is held to the container's width, and the number is set to what fits
// inside the stroke.
const LongerNumberLargerText: Story = {
  ...PHONE,
  args: { maxValue: 120, value: 32, valueLabel: '1:28:00' },
  render: (args) => (
    <div {...stylex.props(styles.narrow)}>
      <ThemeScope theme={LARGER_TEXT}>
        <ProgressRing {...args} />
      </ThemeScope>
    </div>
  ),
}

// German's long words at a phone's width, wrapping inside the ring. The dark
// snapshot is off, since what it shows is the layout.
const LongWords: Story = {
  ...PHONE,
  args: {
    caption: 'Endet um 15:00 Uhr nach der Übungseinheit',
    label: 'Übungseinheit',
    statusLabel: 'Läuft',
    valueText: '28 Minuten übrig',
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

// Under a right-to-left locale: the arc still runs clockwise from twelve
// o'clock, and the words inside follow the locale. Pinned through `globals`,
// which the toolbar cannot override, and framed on the Overview page, since
// the locale's direction lands on the document and would turn every story
// there over with it. The dark snapshot is off, since none of it depends on
// the theme.
const RightToLeft: Story = {
  args: {
    caption: 'تنتهي ٣:٠٠ م',
    label: 'جلسة تدريب',
    statusLabel: 'قيد التشغيل',
    valueLabel: '٢٨:٠٠',
    valueText: 'بقيت ٢٨ دقيقة',
  },
  globals: { locale: 'ar-EG' },
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
    docs: { story: { height: '340px', inline: false } },
  },
}

export {
  Amount,
  Default,
  Large,
  LargerText,
  LongerNumber,
  LongerNumberLargerText,
  LongWords,
  OnAPhone,
  ProductColour,
  RightToLeft,
  States,
}

export default meta
