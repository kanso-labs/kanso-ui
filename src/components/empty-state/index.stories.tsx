import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import type { KuiTheme } from '../../theme-scope'

import EmptyState from '.'
import { ThemeScope } from '../../theme-scope'
import { colors, spacing } from '../../tokens/design.tokens.stylex'
import Card from '../card'
import Link from '../link'

const styles = stylex.create({
  icon: {
    blockSize: '1em',
    inlineSize: '1em',
  },
  // The width of a phone, which is where a first-use screen is usually read.
  screen: {
    backgroundColor: colors.surface,
    inlineSize: '360px',
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.lg,
    inlineSize: '360px',
  },
})

// A plain shape rather than an icon set, so the stories show the empty state
// alone. Sized in `em`, so it takes the size the mark sets.
function CircleIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <circle cx="12" cy="12" r="8" />
    </svg>
  )
}

// Hoisted so each is one stable element per render, which is what
// react-perf's no-jsx-as-prop is after.
const ICON = <CircleIcon />
const noop = () => {}
const ACTION = { label: 'Label', onPress: noop }

// A module's own colour, as an app hands a section of itself through
// ThemeScope: the first-use button takes the scope's accent. A light map, so
// the scope is pinned to the light scheme it was made for.
const MODULE_THEME: KuiTheme = {
  '--kui-color-accent': '#006c4c',
  '--kui-color-on-accent': '#ffffff',
}

const meta = {
  args: {
    action: ACTION,
    description: 'Supporting line that says what will appear here',
    title: 'Headline',
  },
  component: EmptyState,
  render: (args) => (
    <div {...stylex.props(styles.screen)}>
      <EmptyState {...args} />
    </div>
  ),
  title: 'Feedback/EmptyState',
} satisfies Meta<typeof EmptyState>

type Story = StoryObj<typeof meta>

// First use: a list or a screen with nothing in it yet, under the four
// status marks, with the one thing to do about it.
const Default: Story = {}

// Where a list would be in a card, with its title an `h3` under the card's
// section.
const InACard: Story = {
  render: () => (
    <div {...stylex.props(styles.screen)}>
      <Card padding="none" variant="outlined">
        <EmptyState
          action={ACTION}
          description="Supporting line that says what will appear here"
          headingLevel={3}
          title="Headline"
        />
      </Card>
    </div>
  ),
}

// A screen that cannot show what it was opened for: the reason, and a tonal
// button to try again, a way round rather than the screen's main action.
const Status: Story = {
  args: {
    description: 'Supporting line that says what went wrong',
    kind: 'status',
  },
}

// The two row forms inside a card, as they sit among a screen's sections: a
// section with nothing in it yet, and a list emptied, lined up where its
// rows were.
const Rows: Story = {
  render: () => (
    <div {...stylex.props(styles.stack)}>
      <Card padding="none" variant="outlined">
        <EmptyState description="Supporting line" icon={ICON} size="inline" />
      </Card>
      <Card padding="none" variant="outlined">
        <EmptyState description="Supporting line" kind="done" />
      </Card>
    </div>
  ),
}

// Inside a module's own theme scope, where the first-use button takes the
// module's accent rather than the app's, and `status` keeps its tonal one.
// The scope pins its own scheme, so the story is the same in both modes and
// is snapshotted once.
const InAScope: Story = {
  parameters: { chromatic: { modes: { dark: { disable: true } } } },
  render: (args) => (
    <ThemeScope scheme="light" theme={MODULE_THEME}>
      <div {...stylex.props(styles.screen)}>
        <EmptyState {...args} />
        <EmptyState
          action={ACTION}
          description="Supporting line that says what went wrong"
          headingLevel={3}
          kind="status"
          title="Headline"
        />
        <EmptyState description="Supporting line" icon={ICON} size="inline" />
        <EmptyState description="Supporting line" kind="done" />
      </div>
    </ThemeScope>
  ),
}

// A list emptied, with a second line under the sentence: once as plain words,
// once holding a link to what comes next. The row grows to its two-line
// height either way.
const DoneWithDetail: Story = {
  render: () => (
    <div {...stylex.props(styles.stack)}>
      <Card padding="none" variant="outlined">
        <EmptyState
          description="Nothing left here"
          detail="The last one was done just now."
          kind="done"
        />
      </Card>
      <Card padding="none" variant="outlined">
        <EmptyState
          description="Nothing left here"
          detail={
            <>
              Next: <Link href="#next">Label</Link>
            </>
          }
          kind="done"
        />
      </Card>
    </div>
  ),
}

export { Default, DoneWithDetail, InACard, InAScope, Rows, Status }

export default meta
