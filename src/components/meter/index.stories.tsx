import type { Meta, StoryObj } from '@storybook/react-vite'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'

import Meter from '.'
import { docsFrameWidth } from '../../../.storybook/decorators'
import { ThemeScope } from '../../theme-scope'
import { spacing } from '../../tokens/design.tokens.stylex'

const styles = stylex.create({
  // Two meters to a row, as a summary of a few counts lays them out.
  glance: {
    columnGap: spacing.kansoXl,
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    rowGap: spacing.kansoLg,
  },
  // Narrower than the label's one word, so it has to break.
  narrow: {
    inlineSize: '200px',
  },
})

// A segmented count at each of its states — none done, some, some with one
// late, all — beside a continuous meter, as a summary of a few counts lays
// them out. Shared by the stories that show the same set somewhere else.
function Glance() {
  return (
    <div {...stylex.props(styles.glance)}>
      <Meter label="First item" maxValue={4} segments={4} value={0} />
      <Meter label="Second item" maxValue={4} segments={4} value={2} />
      <Meter label="Third item" late={1} maxValue={4} segments={4} value={2} />
      <Meter label="Fourth item" maxValue={4} segments={4} value={4} />
      <Meter label="Fifth item" value={72} />
      <Meter
        label="Sixth item"
        late={2}
        maxValue={6}
        segments={6}
        tone="ink"
        value={3}
      />
    </div>
  )
}

// A phone's width, where two meters share a row and each has half of it.
// Sizes the frame in Storybook itself, and tells Chromatic the width through
// its modes, keeping the project's two mode names — see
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
    docs: { story: { height: '260px', inline: false } },
  },
} satisfies Story

const BYTES = {
  notation: 'compact',
  style: 'unit',
  unit: 'gigabyte',
} as const

const meta = {
  args: {
    label: 'Label',
    value: 40,
  },
  component: Meter,
  title: 'Components/Meter',
} satisfies Meta<typeof Meter>

type Story = StoryObj<typeof meta>

const Default: Story = {}

const WithoutValue: Story = {
  args: {
    showValue: false,
  },
}

// Kanso's ink fill, for a bar that compares people rather than counting
// towards a goal.
const Ink: Story = {
  args: {
    caption: 'Supporting line',
    tone: 'ink',
  },
}

// Each ranked tone says what it means in words and a glyph as well as in
// its colour.
const Positive: Story = {
  args: {
    caption: 'Within range',
    tone: 'positive',
  },
}

const Negative: Story = {
  args: {
    caption: 'Over the limit',
    tone: 'negative',
    value: 94,
  },
}

// One segment per item, for a count up to eight. The value is drawn as the
// count, done out of the total, and a screen reader hears it in words, "2 of
// 4", without a `valueLabel`.
const Segmented: Story = {
  args: {
    maxValue: 4,
    segments: 4,
    value: 2,
  },
}

// A late item is hatched, and the meter writes "1 late" under it in words,
// so neither the colour nor the pattern has to carry it alone. A screen
// reader hears the same in the value, "2 of 4, 1 late", and not twice.
const Late: Story = {
  args: {
    late: 1,
    maxValue: 4,
    segments: 4,
    value: 2,
  },
}

// The product's own words for what a screen reader hears, beside the same
// figures drawn: "2 of 4 steps, 1 late". Nothing drawn changes.
const OwnWords: Story = {
  args: {
    late: 1,
    maxValue: 4,
    segments: 4,
    value: 2,
    valueText: '2 of 4 steps, 1 late',
  },
}

// The segmented counts at each state, at the width a desktop gives a
// summary of them.
const Counts: Story = {
  render: () => <Glance />,
}

// The same counts at a phone's width.
const CountsOnAPhone: Story = {
  ...PHONE,
  render: () => <Glance />,
}

// Under the sample product colour, which every accent fill takes and the
// hatch and the track do not. Inside a `ThemeScope` rather than pinned
// through the toolbar, so it follows the light and dark modes as a product's
// pages do.
const ProductColour: Story = {
  render: () => (
    <ThemeScope productTheme={demoProductThemes.violet.productTheme}>
      <Glance />
    </ThemeScope>
  ),
}

// Under a right-to-left locale, for segments that fill from the right and the
// library's words in Arabic with Arabic-Indic digits. Pinned through
// `globals`, which the toolbar cannot override, and framed on the Overview
// page, since the locale's direction lands on the document and would turn
// every story there over with it. The dark snapshot is off, since neither
// depends on the theme.
const RightToLeft: Story = {
  globals: { locale: 'ar-EG' },
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
    docs: { story: { height: '200px', inline: false } },
  },
  render: () => <Glance />,
}

// German's long compound words, in a label with nowhere to break and in the
// library's own words, at a phone's width.
const LongWords: Story = {
  ...PHONE,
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
  render: () => (
    <div {...stylex.props(styles.glance)}>
      <Meter
        label="Unterstützungszeilenüberschrift"
        late={1}
        maxValue={4}
        segments={4}
        value={2}
      />
      <Meter
        label="Dokumentationsverwaltungsbereich"
        maxValue={8}
        segments={8}
        value={5}
      />
    </div>
  ),
}

// Kanso's thick meter with a marker at the target, for a share against a
// goal. A screen reader hears no marker, so the caption, which describes the
// meter, names the target in words.
const Target: Story = {
  args: {
    caption: 'Target 50%',
    size: 'lg',
    target: 50,
    tone: 'ink',
    value: 64,
  },
}

const OnItsOwnScale: Story = {
  args: {
    formatOptions: BYTES,
    label: 'Label',
    maxValue: 512,
    value: 318,
  },
}

// Its own story because a label with nowhere to break — a file name, a long
// compound — breaks inside itself, and the value keeps its place at the end
// of the line rather than being pushed out of it.
const LongLabel: Story = {
  args: {
    label: 'Unterstützungszeilenüberschrift',
  },
  render: (args) => (
    <div {...stylex.props(styles.narrow)}>
      <Meter {...args} />
    </div>
  ),
}

export {
  Counts,
  CountsOnAPhone,
  Default,
  Ink,
  Late,
  LongLabel,
  LongWords,
  Negative,
  OnItsOwnScale,
  OwnWords,
  Positive,
  ProductColour,
  RightToLeft,
  Segmented,
  Target,
  WithoutValue,
}

export default meta
