/* oxlint-disable typescript/no-deprecated -- NavigationRail is deprecated, and this file documents and tests it for as long as it ships. */
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useCallback, useMemo, useState } from 'react'
import { expect } from 'storybook/test'

import NavigationRail from '.'
import IconButton from '../icon-button'

const styles = stylex.create({
  // The rail runs the height of what holds it, as it would the window's.
  frame: {
    blockSize: '440px',
    display: 'flex',
  },
  // A collapsed and an expanded rail side by side, for the stories that show
  // the two forms of what the rail holds at once.
  frames: {
    blockSize: '520px',
    display: 'flex',
    gap: '24px',
  },
  icon: {
    blockSize: '1em',
    inlineSize: '1em',
  },
})

// Plain shapes rather than an icon set, so the stories show the rail alone.
// Sized in `em`, so each takes the 24dp the destination's icon slot sets.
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

function MenuIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

function SquareIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <rect height="14" rx="2" width="14" x="5" y="5" />
    </svg>
  )
}

function TriangleIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d="M12 4 21 20H3z" />
    </svg>
  )
}

// Hoisted so each is one stable element per render, which is what
// react-perf's no-jsx-as-prop is after.
const CIRCLE = <CircleIcon />
const SQUARE = <SquareIcon />
const TRIANGLE = <TriangleIcon />

const DESTINATIONS = (
  <>
    <NavigationRail.Item href="#first" icon={CIRCLE}>
      First item
    </NavigationRail.Item>
    <NavigationRail.Item
      badge={3}
      badgeLabel="3 new"
      href="#second"
      icon={SQUARE}
    >
      Second item
    </NavigationRail.Item>
    <NavigationRail.Item href="#third" icon={TRIANGLE}>
      Third item
    </NavigationRail.Item>
  </>
)

// A route nested under the second destination, which no `href` matches
// whole, so that destination marks itself current with `isCurrent`.
const NESTED = (
  <>
    <NavigationRail.Item href="#first" icon={CIRCLE}>
      First item
    </NavigationRail.Item>
    <NavigationRail.Item href="#second" icon={SQUARE} isCurrent>
      Second item
    </NavigationRail.Item>
    <NavigationRail.Item href="#third" icon={TRIANGLE}>
      Third item
    </NavigationRail.Item>
  </>
)

// A label far past the collapsed rail's 96dp, between two that fit.
const LONG_LABEL = 'A label long enough to be cut short'

const LONG_LABEL_DESTINATIONS = (
  <>
    <NavigationRail.Item href="#first" icon={CIRCLE}>
      First item
    </NavigationRail.Item>
    <NavigationRail.Item href="#second" icon={SQUARE}>
      {LONG_LABEL}
    </NavigationRail.Item>
    <NavigationRail.Item href="#third" icon={TRIANGLE}>
      Third item
    </NavigationRail.Item>
  </>
)

const ORDINALS = [
  'First',
  'Second',
  'Third',
  'Fourth',
  'Fifth',
  'Sixth',
  'Seventh',
  'Eighth',
  'Ninth',
  'Tenth',
]
const SHAPES = [CIRCLE, SQUARE, TRIANGLE]

// Ten destinations, more than the 440px frame holds.
const TEN_DESTINATIONS = ORDINALS.map((ordinal, index) => (
  <NavigationRail.Item
    href={`#${ordinal.toLowerCase()}`}
    icon={SHAPES[index % SHAPES.length]}
    key={ordinal}
  >
    {`${ordinal} item`}
  </NavigationRail.Item>
))

const MENU_BUTTON = (
  <IconButton aria-label="Menu">
    <MenuIcon />
  </IconButton>
)

const FAB = (
  <NavigationRail.Fab label="Label">
    <PlusIcon />
  </NavigationRail.Fab>
)

// The collapsed and the expanded rail with the same FAB, and the menu button
// over it when `header` is given.
function BothForms({ header }: { header?: ReactNode }) {
  return (
    <div {...stylex.props(styles.frames)}>
      <NavigationRail
        aria-label="Label"
        fab={FAB}
        header={header}
        selectedRoute="#first"
      >
        {DESTINATIONS}
      </NavigationRail>
      <NavigationRail
        aria-label="Second label"
        fab={FAB}
        header={header}
        isExpanded
        selectedRoute="#first"
      >
        {DESTINATIONS}
      </NavigationRail>
    </div>
  )
}

// A rail whose header holds the menu button that expands and collapses it,
// which is how the page has a reader move between the two forms.
function Expandable() {
  const [isExpanded, setExpanded] = useState(false)
  const toggle = useCallback(() => {
    setExpanded((expanded) => !expanded)
  }, [])
  const header = useMemo(
    () => (
      <IconButton aria-expanded={isExpanded} aria-label="Menu" onPress={toggle}>
        <MenuIcon />
      </IconButton>
    ),
    [isExpanded, toggle],
  )

  return (
    <div {...stylex.props(styles.frame)}>
      <NavigationRail
        aria-label="Label"
        fab={FAB}
        header={header}
        isExpanded={isExpanded}
        selectedRoute="#first"
      >
        {DESTINATIONS}
      </NavigationRail>
    </div>
  )
}

const meta = {
  args: {
    'aria-label': 'Label',
    children: DESTINATIONS,
    selectedRoute: '#first',
  },
  component: NavigationRail,
  render: (args) => (
    <div {...stylex.props(styles.frame)}>
      <NavigationRail {...args} />
    </div>
  ),
  subcomponents: {
    'NavigationRail.Fab': NavigationRail.Fab,
    'NavigationRail.Item': NavigationRail.Item,
  },
  title: 'Components/NavigationRail',
} satisfies Meta<typeof NavigationRail>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// The expanded form, each destination a pill.
const Expanded: Story = {
  args: {
    isExpanded: true,
  },
}

// A menu button in the header that expands the rail and collapses it, and
// the FAB under it, which turns into the extended FAB as the rail expands.
const WithHeader: Story = {
  render: () => <Expandable />,
}

// The screen's FAB at the top of the rail, the first destination 40dp under
// it: the icon alone in the collapsed rail, named by its label, and the
// extended FAB in the expanded one, its icon over the pills' icons.
const WithFab: Story = {
  render: () => <BothForms />,
}

// The FAB under a menu button, 4dp below it, with the first destination still
// 40dp under the FAB.
const WithMenuAndFab: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('button', { name: 'Label' })).toHaveLength(
      2,
    )
  },
  render: () => <BothForms header={MENU_BUTTON} />,
}

// A label with no room in the collapsed column stays on one line and ends in
// an ellipsis, and shows its full text in the browser's tooltip on hover.
// Its `play` hovers it, so the title is on the label in the snapshot too.
const LongLabel: Story = {
  args: {
    children: LONG_LABEL_DESTINATIONS,
  },
  play: async ({ canvas, userEvent }) => {
    const label = canvas.getByText(LONG_LABEL)
    await userEvent.hover(label)
    await expect(label).toHaveAttribute('title', LONG_LABEL)
  },
}

// The rail on `#second/detail`, a page nested under the second destination,
// which marks itself current by hand. Matched alone, the route would leave
// no destination current.
const NestedRoute: Story = {
  args: {
    children: NESTED,
    selectedRoute: '#second/detail',
  },
}

// More destinations than the rail has room for: they scroll in their own
// block under the header, each keeping the page's 56dp, rather than
// squashing or running past the rail. The header's menu button sits at the
// leading edge with its icon over the destinations' icons.
const ManyDestinations: Story = {
  args: {
    children: TEN_DESTINATIONS,
    header: MENU_BUTTON,
    isExpanded: true,
  },
}

export {
  Default,
  Expanded,
  LongLabel,
  ManyDestinations,
  NestedRoute,
  WithFab,
  WithHeader,
  WithMenuAndFab,
}

export default meta
