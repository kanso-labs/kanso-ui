import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import Badge from '.'
import { ThemeScope } from '../../theme-scope'
import { colors, spacing } from '../../tokens/design.tokens.stylex'
import Button from '../button'
import Card from '../card'
import Dialog from '../dialog'
import IconButton from '../icon-button'
import List from '../list'
import Menu from '../menu'
import SpotlightCard from '../spotlight-card'
import Text from '../text'
import Toolbar from '../toolbar'

const styles = stylex.create({
  // The grounds, one under the other, at a phone's width.
  grounds: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.xl,
    inlineSize: '360px',
    maxInlineSize: '100%',
  },
  // The colour a standard icon button gives its icon, so a bare one reads
  // on the surface in either theme.
  icon: {
    blockSize: '24px',
    color: colors.onSurfaceVariant,
    inlineSize: '24px',
  },
  // A label and the badge after it, 4dp apart as the tabs page sets them.
  line: {
    alignItems: 'center',
    display: 'inline-flex',
    gap: spacing.xs,
  },
  row: {
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacing.xl,
  },
})

// A plain glyph rather than an icon set, so the stories show the badge
// alone: the star IconButton's own stories draw, at the 24dp the page
// measures the badge against.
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

// Hoisted so it is one stable element per render, which is what react-perf's
// no-jsx-as-prop is after.
const STAR = <StarIcon />

const COUNTED = <Badge count={3}>{STAR}</Badge>

// On the spotlight the icon takes the card's text colour, as the card's own
// content does.
const COUNTED_ON_SPOTLIGHT = (
  <Badge count={3}>
    <svg
      aria-hidden="true"
      fill="currentColor"
      height="24"
      viewBox="0 0 24 24"
      width="24"
    >
      <path d="m12 3 2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.4l6.1-.8z" />
    </svg>
  </Badge>
)

const SELECTED = ['first']

const meta = {
  args: {
    children: STAR,
  },
  component: Badge,
  title: 'Components/Badge',
} satisfies Meta<typeof Badge>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// Kanso's count, an ink pill holding a number.
const Count: Story = {
  args: {
    count: 3,
  },
}

// A count past `max`, which the badge caps with a plus.
const Capped: Story = {
  args: {
    count: 1200,
  },
}

// Its own story because it is the badge's setting that changes, not a prop:
// with nothing to wrap it is the mark alone and stands in the line after a
// label, which is how a tab draws one. The second takes a `label`, the words
// a screen reader hears in place of the hidden mark.
const InLine: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      <span {...stylex.props(styles.line)}>
        <Text variant="titleSmall">Label</Text>
        <Badge />
      </span>
      <span {...stylex.props(styles.line)}>
        <Text variant="titleSmall">Label</Text>
        <Badge count={3} label="3 new" />
      </span>
    </div>
  ),
}

// On an icon button, whose name carries what the hidden mark says.
const OnControl: Story = {
  render: (args) => (
    <IconButton aria-label="Label, 3 new">
      <Badge {...args} count={3} />
    </IconButton>
  ),
}

// The grounds that set the ring to their own fill, so it reads as a gap in
// each: a card's surface, a selected row's `accent-soft`, and the
// spotlight, where the mark itself inverts to the card's own colours.
const OnGrounds: Story = {
  render: () => (
    <div {...stylex.props(styles.grounds)}>
      <Card>{COUNTED}</Card>
      <List
        aria-label="Label"
        defaultSelectedKeys={SELECTED}
        selectionMode="single"
      >
        <List.Item id="first" leading={COUNTED} textValue="First item">
          First item
        </List.Item>
        <List.Item id="second" leading={COUNTED} textValue="Second item">
          Second item
        </List.Item>
      </List>
      <SpotlightCard eyebrow={COUNTED_ON_SPOTLIGHT} title="Headline" />
    </div>
  ),
}

// An overlay draws on a surface of its own, and the badge in it rings itself
// in that surface's fill, as it does on a card.
const InDialog: Story = {
  parameters: { docs: { story: { height: '360px', inline: false } } },
  render: () => (
    <Dialog.Content aria-label="Headline" isOpen>
      <Dialog.Header>
        <Dialog.Title>Headline</Dialog.Title>
      </Dialog.Header>
      <Dialog.Body>
        <IconButton aria-label="Label, 3 new">{COUNTED}</IconButton>
      </Dialog.Body>
    </Dialog.Content>
  ),
}

// A menu opened from a SpotlightCard is drawn outside the card, on its own
// surface, so its badge keeps the `ink` mark rather than the card's inverted
// one. Open on load, since a closed menu renders nothing for Chromatic to
// compare.
const InMenuFromSpotlight: Story = {
  parameters: { docs: { story: { height: '480px', inline: false } } },
  render: () => (
    <div {...stylex.props(styles.grounds)}>
      <SpotlightCard eyebrow={COUNTED_ON_SPOTLIGHT} title="Headline">
        <Menu defaultOpen>
          <Button>Actions</Button>
          <Menu.Content>
            <Menu.Item id="first" leading={COUNTED} textValue="First item">
              First item
            </Menu.Item>
            <Menu.Item id="second" textValue="Second item">
              Second item
            </Menu.Item>
          </Menu.Content>
        </Menu>
      </SpotlightCard>
    </div>
  ),
}

// Every surface with a fill of its own hands back the `ink` mark inside a
// SpotlightCard: a Toolbar, a selected List row, and a menu opened inside a
// ThemeScope, which portals it into the scope and so inside the card. Open
// on load, since a closed menu renders nothing for Chromatic to compare.
const InsideSpotlight: Story = {
  parameters: { docs: { story: { height: '560px', inline: false } } },
  render: () => (
    <div {...stylex.props(styles.grounds)}>
      <SpotlightCard eyebrow={COUNTED_ON_SPOTLIGHT} title="Headline">
        <Toolbar aria-label="Label">
          <IconButton aria-label="Label, 3 new">{COUNTED}</IconButton>
        </Toolbar>
        <List
          aria-label="Label"
          defaultSelectedKeys={SELECTED}
          selectionMode="single"
        >
          <List.Item id="first" leading={COUNTED} textValue="First item">
            First item
          </List.Item>
        </List>
        <ThemeScope>
          <Menu defaultOpen>
            <Button>Actions</Button>
            <Menu.Content>
              <Menu.Item id="first" leading={COUNTED} textValue="First item">
                First item
              </Menu.Item>
              <Menu.Item id="second" textValue="Second item">
                Second item
              </Menu.Item>
            </Menu.Content>
          </Menu>
        </ThemeScope>
      </SpotlightCard>
    </div>
  ),
}

export {
  Capped,
  Count,
  Default,
  InDialog,
  InLine,
  InMenuFromSpotlight,
  InsideSpotlight,
  OnControl,
  OnGrounds,
}

export default meta
