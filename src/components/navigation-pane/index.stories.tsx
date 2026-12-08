import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import NavigationPane from '.'
import Avatar from '../avatar'

const styles = stylex.create({
  icon: {
    blockSize: '1em',
    inlineSize: '1em',
  },
})

// Plain shapes rather than an icon set, so the stories show the pane alone.
// Sized in `em`, so each takes the 22px the row's icon slot sets. Each is
// outlined, as an icon at rest is; the filled forms are the current row's
// `currentIcon`.
function Shape({ filled, path }: { filled?: boolean; path: string }) {
  return (
    <svg
      aria-hidden="true"
      fill={filled === true ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d={path} />
    </svg>
  )
}

const CIRCLE_PATH = 'M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14Z'
const SQUARE_PATH = 'M5.5 5.5h13v13h-13Z'
const TRIANGLE_PATH = 'M12 5 20 19H4Z'

// Hoisted so each is one stable element per render, which is what
// react-perf's no-jsx-as-prop is after.
const CIRCLE = <Shape path={CIRCLE_PATH} />
const CIRCLE_FILLED = <Shape filled path={CIRCLE_PATH} />
const SQUARE = <Shape path={SQUARE_PATH} />
const SQUARE_FILLED = <Shape filled path={SQUARE_PATH} />
const TRIANGLE = <Shape path={TRIANGLE_PATH} />
const TRIANGLE_FILLED = <Shape filled path={TRIANGLE_PATH} />
const FIRST_LEAD = <Avatar decorative group name="First project" size="sm" />
const SECOND_LEAD = <Avatar decorative group name="Second project" size="sm" />
// Plain signed figures, as Kanso's page draws a row's: the pane sets them in
// mono and tabular figures, so nothing more is needed to line them up.
const FIRST_FIGURE = '+241.86'
const SECOND_FIGURE = '−18.40'

const DESTINATIONS = (
  <>
    <NavigationPane.Item
      currentIcon={CIRCLE_FILLED}
      href="#first"
      icon={CIRCLE}
    >
      First
    </NavigationPane.Item>
    <NavigationPane.Item
      currentIcon={SQUARE_FILLED}
      href="#second"
      icon={SQUARE}
    >
      Second
    </NavigationPane.Item>
    <NavigationPane.Item
      badge={3}
      badgeLabel="3 new"
      currentIcon={TRIANGLE_FILLED}
      href="#third"
      icon={TRIANGLE}
    >
      Third
    </NavigationPane.Item>
  </>
)

// The destinations and, under a heading, the places the reader returns to:
// each led by a team's avatar and ending in its signed balance, money in as
// `positive` with a plus and money out in `ink` with a minus. Each row is
// named by what its figure means, starting with its label.
const WITH_SECTION = (
  <>
    {DESTINATIONS}
    <NavigationPane.Section title="Projects">
      <NavigationPane.Item
        aria-label="First project, balance plus 241.86"
        href="#first-project"
        icon={FIRST_LEAD}
        trailing={FIRST_FIGURE}
      >
        First project
      </NavigationPane.Item>
      <NavigationPane.Item
        aria-label="Second project, balance minus 18.40"
        href="#second-project"
        icon={SECOND_LEAD}
        trailing={SECOND_FIGURE}
      >
        Second project
      </NavigationPane.Item>
    </NavigationPane.Section>
  </>
)

const meta = {
  args: {
    'aria-label': 'Main',
    children: DESTINATIONS,
    selectedRoute: '#first',
  },
  component: NavigationPane,
  // A tab of its own for each part beside the pane's in the Overview page's
  // props table, since a pane is written with its destinations.
  subcomponents: {
    'NavigationPane.Item': NavigationPane.Item,
    'NavigationPane.Section': NavigationPane.Section,
  },
  title: 'Navigation/NavigationPane',
} satisfies Meta<typeof NavigationPane>

type Story = StoryObj<typeof meta>

// The destinations, the current one lifted onto the surface with its
// accent selection bar, filled icon and heavier label.
const Default: Story = {}

// The destinations with a section of projects under them.
const WithSection: Story = {
  args: {
    children: WITH_SECTION,
  },
}

// A project as the current row: the selection bar, the surface and the
// heavier label, with its avatar and figure as they are.
const CurrentProject: Story = {
  args: {
    children: WITH_SECTION,
    selectedRoute: '#first-project',
  },
}

export { CurrentProject, Default, WithSection }

export default meta
