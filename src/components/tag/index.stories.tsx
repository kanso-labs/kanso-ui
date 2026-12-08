// ListItem's trailing slot takes a node, so passing a Tag to it is that
// component's API rather than a misuse of it. react-perf guards against a
// fresh element identity defeating memoization, which the React Compiler this
// repo builds with already handles.
// oxlint-disable react-perf/jsx-no-jsx-as-prop

import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import Tag from '.'
import { spacing } from '../../tokens/design.tokens.stylex'
import Divider from '../divider'
import ListItem from '../list-item'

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

// Material Symbols' cloud_upload, schedule and rate_review, drawn the same
// way: the glyphs a dashed tag and a caution tag carry in the stories below.
const CLOUD_UPLOAD = (
  <svg fill="currentColor" height="1em" viewBox="0 -960 960 960" width="1em">
    <path d="M260-160q-91 0-155.5-63T40-377q0-78 47-139t123-78q25-92 100-149t170-57q117 0 198.5 81.5T760-520q69 8 114.5 59.5T920-340q0 75-52.5 127.5T740-160H520q-33 0-56.5-23.5T440-240v-206l-64 62-56-56 160-160 160 160-56 56-64-62v206h220q42 0 71-29t29-71q0-42-29-71t-71-29h-60v-80q0-83-58.5-141.5T480-720q-83 0-141.5 58.5T280-520h-20q-58 0-99 41t-41 99q0 58 41 99t99 41h100v80H260Zm220-280Z" />
  </svg>
)

const SCHEDULE = (
  <svg fill="currentColor" height="1em" viewBox="0 -960 960 960" width="1em">
    <path d="m612-292 56-56-148-148v-184h-80v216l172 172ZM480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-400Zm0 320q133 0 226.5-93.5T800-480q0-133-93.5-226.5T480-800q-133 0-226.5 93.5T160-480q0 133 93.5 226.5T480-160Z" />
  </svg>
)

const RATE_REVIEW = (
  <svg fill="currentColor" height="1em" viewBox="0 -960 960 960" width="1em">
    <path d="M240-400h122l200-200q9-9 13.5-20.5T580-643q0-11-5-21.5T562-684l-36-38q-9-9-20-13.5t-23-4.5q-11 0-22.5 4.5T440-722L240-522v122Zm280-243-37-37 37 37ZM300-460v-38l101-101 20 18 18 20-101 101h-38Zm121-121 18 20-38-38 20 18Zm26 181h273v-80H527l-80 80ZM80-80v-720q0-33 23.5-56.5T160-880h640q33 0 56.5 23.5T880-800v480q0 33-23.5 56.5T800-240H240L80-80Zm126-240h594v-480H160v525l46-45Zm-46 0v-480 480Z" />
  </svg>
)

const meta = {
  args: {
    children: 'Label',
  },
  component: Tag,
  title: 'Content/Tag',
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
      <Divider />
      <ListItem supporting="Supporting line" trailing={<Tag>02</Tag>}>
        Second item
      </ListItem>
      <Divider />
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

// What is not settled yet: an outline and no fill, with a glyph saying how —
// a cloud for something not sent, a clock for something not joined. It reads
// by its outline and its glyph, so it takes the neutral tone alone.
const Pending: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      <Tag icon={CLOUD_UPLOAD} variant="dashed">
        Not sent yet
      </Tag>
      <Tag icon={SCHEDULE} variant="dashed">
        Not joined yet
      </Tag>
    </div>
  ),
}

// The two quiet warnings side by side: the dashed tag for what has not
// happened yet, and the caution tone for what needs a look. The outline, the
// fill and the glyphs tell them apart, as much as the words do.
const PendingBesideCaution: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      <Tag icon={CLOUD_UPLOAD} variant="dashed">
        Not sent yet
      </Tag>
      <Tag icon={RATE_REVIEW} tone="caution">
        Needs review
      </Tag>
    </div>
  ),
}

export { Default, InListRow, Pending, PendingBesideCaution, Tones, WithIcon }

export default meta
