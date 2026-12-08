import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import NavigationBar from '.'
import { docsFrameWidth } from '../../../.storybook/decorators'

const styles = stylex.create({
  icon: {
    blockSize: '1em',
    inlineSize: '1em',
  },
})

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

// Plain shapes rather than an icon set, so the stories show the bar alone.
// Sized in `em`, so each takes the 24px the destination's icon slot sets.
// Each is outlined, as an icon at rest is; the filled forms are the current
// destination's `currentIcon`.
function CircleOutlineIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <circle cx="12" cy="12" r="7" />
    </svg>
  )
}

function DiamondIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d="M12 3 21 12 12 21 3 12z" />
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

function SquareOutlineIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <rect height="13" rx="2" width="13" x="5.5" y="5.5" />
    </svg>
  )
}

function StarIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d="m12 3 2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.4l6.1-.8z" />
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

function TriangleOutlineIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d="M12 5 20 19H4z" />
    </svg>
  )
}

// Hoisted so each is one stable element per render, which is what
// react-perf's no-jsx-as-prop is after.
const CIRCLE = <CircleIcon />
const CIRCLE_OUTLINE = <CircleOutlineIcon />
const DIAMOND = <DiamondIcon />
const SQUARE = <SquareIcon />
const SQUARE_OUTLINE = <SquareOutlineIcon />
const STAR = <StarIcon />
const TRIANGLE = <TriangleIcon />
const TRIANGLE_OUTLINE = <TriangleOutlineIcon />

// One-word labels, as Kanso's page asks, each icon outlined at rest and
// filled while current.
const THREE = (
  <>
    <NavigationBar.Item
      currentIcon={CIRCLE}
      href="#first"
      icon={CIRCLE_OUTLINE}
    >
      First
    </NavigationBar.Item>
    <NavigationBar.Item
      currentIcon={SQUARE}
      href="#second"
      icon={SQUARE_OUTLINE}
    >
      Second
    </NavigationBar.Item>
    <NavigationBar.Item
      currentIcon={TRIANGLE}
      href="#third"
      icon={TRIANGLE_OUTLINE}
    >
      Third
    </NavigationBar.Item>
  </>
)

// A route nested under the second destination, which no `href` matches
// whole, so that destination marks itself current with `isCurrent`.
const NESTED = (
  <>
    <NavigationBar.Item href="#first" icon={CIRCLE}>
      First item
    </NavigationBar.Item>
    <NavigationBar.Item href="#second" icon={SQUARE} isCurrent>
      Second item
    </NavigationBar.Item>
    <NavigationBar.Item href="#third" icon={TRIANGLE}>
      Third item
    </NavigationBar.Item>
  </>
)

// Short enough for the 73px each of five destinations has at a 375px
// window, less 4px either side of its label.
const FIVE = (
  <>
    <NavigationBar.Item href="#first" icon={CIRCLE}>
      Item 1
    </NavigationBar.Item>
    <NavigationBar.Item href="#second" icon={SQUARE}>
      Item 2
    </NavigationBar.Item>
    <NavigationBar.Item href="#third" icon={TRIANGLE}>
      Item 3
    </NavigationBar.Item>
    <NavigationBar.Item href="#fourth" icon={STAR}>
      Item 4
    </NavigationBar.Item>
    <NavigationBar.Item href="#fifth" icon={DIAMOND}>
      Item 5
    </NavigationBar.Item>
  </>
)

const BADGED = (
  <>
    <NavigationBar.Item href="#first" icon={CIRCLE}>
      First item
    </NavigationBar.Item>
    <NavigationBar.Item
      badge={3}
      badgeLabel="3 new"
      href="#second"
      icon={SQUARE}
    >
      Second item
    </NavigationBar.Item>
    <NavigationBar.Item badge badgeLabel="new" href="#third" icon={TRIANGLE}>
      Third item
    </NavigationBar.Item>
  </>
)

const LARGE_COUNTS = (
  <>
    <NavigationBar.Item
      badge={99}
      badgeLabel="99 new"
      href="#first"
      icon={CIRCLE}
    >
      First item
    </NavigationBar.Item>
    <NavigationBar.Item
      badge={1000}
      badgeLabel="more than 999 new"
      href="#second"
      icon={SQUARE}
    >
      Second item
    </NavigationBar.Item>
    <NavigationBar.Item href="#third" icon={TRIANGLE}>
      Third item
    </NavigationBar.Item>
  </>
)

const LONG_LABELS = (
  <>
    <NavigationBar.Item href="#first" icon={CIRCLE}>
      First destination
    </NavigationBar.Item>
    <NavigationBar.Item href="#second" icon={SQUARE}>
      Second destination
    </NavigationBar.Item>
    <NavigationBar.Item href="#third" icon={TRIANGLE}>
      Third destination
    </NavigationBar.Item>
    <NavigationBar.Item href="#fourth" icon={STAR}>
      Fourth destination
    </NavigationBar.Item>
    <NavigationBar.Item href="#fifth" icon={DIAMOND}>
      Fifth destination
    </NavigationBar.Item>
  </>
)

// A phone's width, where the bar belongs. Sizes the frame in Storybook
// itself, and tells Chromatic the width through its modes — see
// sheet/index.stories.tsx, `BottomSheet`, for why both. The Overview page
// draws each such story in a frame of its own, narrowed to the same width,
// since that page's own is as wide as its column.
const COMPACT = {
  decorators: [docsFrameWidth('375px')],
  globals: { viewport: { isRotated: false, value: 'mobile1' } },
  parameters: {
    chromatic: {
      modes: {
        dark: { theme: 'dark', viewport: { height: 700, width: 375 } },
        light: { theme: 'light', viewport: { height: 700, width: 375 } },
      },
    },
    docs: { story: { height: '160px', inline: false } },
  },
} satisfies Story

const meta = {
  args: {
    'aria-label': 'Label',
    children: THREE,
    selectedRoute: '#first',
  },
  component: NavigationBar,
  // A tab of its own beside the bar's in the Overview page's props table,
  // since a bar is written with its destinations.
  subcomponents: { 'NavigationBar.Item': NavigationBar.Item },
  title: 'Navigation/NavigationBar',
} satisfies Meta<typeof NavigationBar>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// The bar at a 375px phone, its destinations sharing the width.
const Compact: Story = {
  ...COMPACT,
}

// The five destinations the page allows at most, at a phone's width.
const FiveDestinations: Story = {
  ...COMPACT,
  args: {
    children: FIVE,
  },
}

// Badges on two destinations' icons, at a phone's width. Each says what it
// says in `badgeLabel`, which follows the label in the destination's name:
// "Second item 3 new". The bar sets the badge's ring to its own surface, so
// a mark over the current destination's ink pill keeps a cut around it.
const WithBadges: Story = {
  ...COMPACT,
  args: {
    children: BADGED,
  },
}

// Counts of two and four characters on the icons, each growing toward the
// destination's end from the icon's corner.
const WithLargeCounts: Story = {
  args: {
    children: LARGE_COUNTS,
  },
}

// The bar's 12px plus the 34px an iPhone's home indicator asks for, as the
// bar's bottom padding, which adds to its height rather than taking out of
// the destinations. An app passes `calc(12px +
// env(safe-area-inset-bottom))` instead, which a desktop browser reads as
// 12px, so the story gives the number.
const HomeIndicatorPadding: Story = {
  ...COMPACT,
  args: {
    style: { paddingBlockEnd: '46px' },
  },
}

// The bar on `#second/detail`, a page nested under the second destination,
// which marks itself current by hand. Matched alone, the route would leave
// no destination current.
const NestedRoute: Story = {
  args: {
    children: NESTED,
    selectedRoute: '#second/detail',
  },
}

// Five labels longer than a fifth of a 375px phone, each cut short with an
// ellipsis 4px in from its column, with its full text in a tooltip on hover.
const LongLabels: Story = {
  ...COMPACT,
  args: {
    children: LONG_LABELS,
  },
}

export {
  Compact,
  Default,
  FiveDestinations,
  HomeIndicatorPadding,
  LongLabels,
  NestedRoute,
  WithBadges,
  WithLargeCounts,
}

export default meta
