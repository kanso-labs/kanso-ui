import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import Code from '.'
import { spacing } from '../../tokens/design.tokens.stylex'
import Text from '../text'

const styles = stylex.create({
  // A column about as wide as a phone's, so a long line has somewhere to
  // overflow at every viewport width.
  column: {
    maxInlineSize: '360px',
  },
  narrow: {
    borderColor: 'currentcolor',
    borderStyle: 'dashed',
    borderWidth: '1px',
    maxInlineSize: '220px',
    padding: spacing.sm,
  },
  sample: {
    alignItems: 'flex-start',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.xs,
  },
})

const meta = {
  args: {
    children: 'identifier',
  },
  component: Code,
  title: 'Content/Code',
} satisfies Meta<typeof Code>

type Story = StoryObj<typeof meta>

// Code takes its colour and its size from the text it interrupts, so it is
// shown inside a line of body text, the way a call site uses it.
const Default: Story = {
  render: (args) => (
    <Text variant="bodyLarge">
      A sentence naming <Code {...args} />
    </Text>
  ),
}

// Its own story because it takes a narrow container as well as a long value: a
// package path or a hash has no spaces to break at, so rather than pushing its
// container wider it breaks inside it, and only when the line cannot fit.
const LongIdentifier: Story = {
  render: () => (
    <div {...stylex.props(styles.sample)}>
      <div {...stylex.props(styles.narrow)}>
        <Text variant="bodyMedium">
          <Code>registry.example/first-second/a-long-unbroken-name</Code>
        </Text>
      </div>
      <Text tone="muted" variant="labelSmall">
        the dashed rule is the container, not the component
      </Text>
    </div>
  ),
}

// Its own story because the point is the text around it: sized in em, the same
// component serves a heading and a footnote, and a mono face reads larger than
// prose at the same nominal size, so the ratio is what keeps the two level.
const Scale: Story = {
  render: () => (
    <div {...stylex.props(styles.sample)}>
      <Text variant="headlineSmall">
        A heading naming <Code>identifier</Code>
      </Text>
      <Text tone="muted" variant="bodySmall">
        A footnote naming <Code>identifier</Code>
      </Text>
    </div>
  ),
}

const REQUEST = `curl https://api.example/v1/items?limit=20 \\
  -H "Accept: application/json"`

const RESPONSE = `{
  "items": [
    { "id": "01", "name": "First item" },
    { "id": "02", "name": "Second item" }
  ]
}`

const LONG_LINE = `curl -X POST https://api.example/v1/items -H "Content-Type: application/json" -d '{"name":"Third item","position":3}'`

// The block form: a sample of its own on the sunken surface, its line breaks
// and its indentation kept as written.
const Block: Story = {
  render: () => <Code block>{RESPONSE}</Code>,
}

// A caption naming what the sample is, and a Copy button beside it that
// copies the sample's text and confirms on itself, as CopyField's does.
const BlockWithLabelAndCopy: Story = {
  render: () => (
    <Code block copyable label="curl">
      {REQUEST}
    </Code>
  ),
}

// Its own story because the point is the width: a line longer than the block
// scrolls sideways inside it rather than wrapping, since a wrapped line reads
// as two lines of code, and the block then takes a tab stop and a name so a
// keyboard can scroll it too.
const LongLines: Story = {
  render: () => (
    <div {...stylex.props(styles.column)}>
      <Code block copyable label="curl">
        {LONG_LINE}
      </Code>
    </div>
  ),
}

export {
  Block,
  BlockWithLabelAndCopy,
  Default,
  LongIdentifier,
  LongLines,
  Scale,
}

export default meta
