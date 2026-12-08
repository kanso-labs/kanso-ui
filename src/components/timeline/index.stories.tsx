import type { Meta, StoryObj } from '@storybook/react-vite'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'

import Timeline from '.'
import { docsFrameWidth } from '../../../.storybook/decorators'
import { ThemeScope } from '../../theme-scope'
import IconButton from '../icon-button'

const styles = stylex.create({
  icon: {
    blockSize: '24px',
    inlineSize: '24px',
  },
})

// A day fixed in local time, so every snapshot draws the same rows and the
// same mark whatever the clock says.
const at = (hours: number, minutes = 0) => new Date(2026, 0, 5, hours, minutes)
const NOW = at(14, 15)

function PauseIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
    </svg>
  )
}

const PAUSE = (
  <IconButton aria-label="Pause" variant="outlined">
    <PauseIcon />
  </IconButton>
)

// A day: two done rows before now, which fold away; a late build and a
// session under way before now, which stay above the mark; and what is still
// to come. Shared by every story, so each shows the same day another way.
const DAY = [
  <Timeline.Item
    key="first"
    state="done"
    supporting="Step · done"
    time={at(8, 4)}
  >
    First item
  </Timeline.Item>,
  <Timeline.Item
    key="second"
    shape="pill"
    state="done"
    supporting="Session · done"
    time={at(9, 10)}
  >
    Second item
  </Timeline.Item>,
  <Timeline.Item
    key="third"
    shape="diamond"
    state="late"
    supporting="Build · late"
    time={at(11, 20)}
  >
    Third item
  </Timeline.Item>,
  <Timeline.Item
    action={PAUSE}
    key="fourth"
    shape="pill"
    state="now"
    supporting="Session · under way"
    time={at(14, 10)}
  >
    Fourth item
  </Timeline.Item>,
  <Timeline.Item
    key="fifth"
    shape="square"
    supporting="Reading plan · next"
    time={at(15)}
  >
    Fifth item
  </Timeline.Item>,
  <Timeline.Item key="sixth" supporting="Step · next" time={at(22)}>
    Sixth item
  </Timeline.Item>,
]

const meta = {
  args: {
    children: DAY,
    now: NOW,
  },
  component: Timeline,
  subcomponents: { 'Timeline.Item': Timeline.Item },
  title: 'Components/Timeline',
} satisfies Meta<typeof Timeline>

type Story = StoryObj<typeof meta>

// A phone's width, where the time column and the mark keep their places and
// the titles have what is left. Sizes the frame in Storybook itself, and
// tells Chromatic the width through its modes, keeping the project's two
// mode names — see sheet/index.stories.tsx. The Overview page draws it in a
// frame of its own, narrowed to the same width.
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
    docs: { story: { height: '520px', inline: false } },
  },
} satisfies Partial<Story>

// The day from now: the done rows before now folded behind "Earlier", the
// late one and the one under way above the mark, and the rest after it.
const Default: Story = {}

// The earlier part open, its rows on the same columns as the rest.
const EarlierOpen: Story = {
  args: { defaultEarlierExpanded: true },
}

// The same day at a phone's width.
const OnAPhone: Story = {
  ...PHONE,
}

// Under the sample product colour, which the now mark and the mark under way
// take, and nothing else here. Inside a `ThemeScope` rather than pinned
// through the toolbar, so it follows the light and dark modes as a product's
// pages do.
const ProductColour: Story = {
  render: (args) => (
    <ThemeScope productTheme={demoProductThemes.violet.productTheme}>
      <Timeline {...args} />
    </ThemeScope>
  ),
}

// The product's own words: a time column that says "Tonight", the fold's
// title and count, and what a screen reader hears at the mark.
const OwnWords: Story = {
  args: {
    children: [
      ...DAY.slice(0, 5),
      <Timeline.Item
        key="sixth"
        supporting="Step · next"
        time={at(22)}
        timeLabel="Tonight"
      >
        Sixth item
      </Timeline.Item>,
    ],
    earlierCount: (count) => `${count} finished`,
    earlierLabel: 'Before now',
    nowLabel: 'Right now',
  },
}

// Under a right-to-left locale: the columns turned over, the line running
// from the right, the chevron mirrored, and the times and the library's
// words in Arabic with Arabic-Indic digits. Pinned through `globals`, which
// the toolbar cannot override, and framed on the Overview page, since the
// locale's direction lands on the document and would turn every story there
// over with it. The dark snapshot is off, since none of it depends on the
// theme.
const RightToLeft: Story = {
  args: { defaultEarlierExpanded: true },
  globals: { locale: 'ar-EG' },
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
    docs: { story: { height: '640px', inline: false } },
  },
}

// German's long compound words in the titles and the meta lines, and the
// library's words in German, at a phone's width: titles wrap and nothing
// leaves the columns.
const LongWords: Story = {
  ...PHONE,
  args: {
    children: [
      <Timeline.Item
        key="first"
        state="done"
        supporting="Schritt · erledigt"
        time={at(8, 4)}
      >
        Dokumentationsverwaltungsbereich
      </Timeline.Item>,
      <Timeline.Item
        key="second"
        shape="diamond"
        state="late"
        supporting="Erstellungsvorgang · verspätet"
        time={at(11, 20)}
      >
        Unterstützungszeilenüberschrift
      </Timeline.Item>,
      <Timeline.Item
        key="third"
        shape="square"
        supporting="Leseplan · als Nächstes"
        time={at(15)}
      >
        Benutzeroberflächengestaltungsrichtlinien
      </Timeline.Item>,
    ],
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

export {
  Default,
  EarlierOpen,
  LongWords,
  OnAPhone,
  OwnWords,
  ProductColour,
  RightToLeft,
}

export default meta
