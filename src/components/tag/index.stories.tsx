// ListItem's trailing slot takes a node, so passing a Tag to it is that
// component's API rather than a misuse of it. react-perf guards against a
// fresh element identity defeating memoization, which the React Compiler this
// repo builds with already handles.
// oxlint-disable react-perf/jsx-no-jsx-as-prop

import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import Tag from '.'
import { spacing } from '../../tokens/design.tokens.stylex'
import ListItem from '../list-item'
import Separator from '../separator'

const styles = stylex.create({
  list: {
    display: 'flex',
    flexDirection: 'column',
    maxInlineSize: '420px',
  },
  // Centred, so a row of tags lines up on their middles.
  row: {
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
})

// The default first, then the product's accent, then the states in the
// order a status moves through them.
const TONES = [
  'neutral',
  'accent',
  'accent-soft',
  'positive',
  'caution',
  'negative',
  'critical',
] as const

// A different word for each tone, so the words, not the colour, tell them
// apart, as Kanso's Badge page asks.
const WORDS = {
  accent: 'Now',
  'accent-soft': 'Next',
  caution: 'Late',
  critical: 'Not saved',
  negative: 'Over limit',
  neutral: 'Label',
  positive: 'Done',
} as const satisfies Record<(typeof TONES)[number], string>

// A clock in the current colour, drawn at 1em so the slot sizes it.
const CLOCK = (
  <svg fill="currentColor" height="1em" viewBox="0 0 24 24" width="1em">
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7Z" />
  </svg>
)

const meta = {
  args: {
    children: 'Label',
  },
  component: Tag,
  title: 'Components/Tag',
} satisfies Meta<typeof Tag>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// The common home for a tag is a list row's trailing slot, so it is drawn
// there: figures sit on a fixed advance, which keeps a column of them lined up
// rather than wobbling from row to row.
const InListRow: Story = {
  render: () => (
    <div {...stylex.props(styles.list)}>
      <ListItem supporting="Supporting line" trailing={<Tag>01</Tag>}>
        First item
      </ListItem>
      <Separator />
      <ListItem supporting="Supporting line" trailing={<Tag>02</Tag>}>
        Second item
      </ListItem>
      <Separator />
      <ListItem
        supporting="Supporting line"
        trailing={<Tag tone="positive">03</Tag>}
      >
        Third item
      </ListItem>
    </div>
  ),
}

// Each tone, Kanso's status pill: the plain container under ink for an
// attribute; the solid accent, which Kanso keeps for "Now" alone; then the
// soft accent, positive, caution, negative and critical containers under
// their own on-colours. The words say the state, so the colour is never the
// only cue. Avatar's `accent` is the soft fill, which is `accent-soft` here.
const Tones: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      {TONES.map((tone) => (
        <Tag key={tone} tone={tone}>
          {WORDS[tone]}
        </Tag>
      ))}
    </div>
  ),
}

// A 16px icon before the words, tucked 2px into the padding and hidden from
// assistive technology, since the words already say what it shows.
const WithIcon: Story = {
  args: {
    children: 'Label',
    icon: CLOCK,
    tone: 'caution',
  },
  argTypes: {
    icon: { control: false },
  },
}

export { Default, InListRow, Tones, WithIcon }

export default meta
