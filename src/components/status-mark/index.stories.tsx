import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import StatusMark from '.'
import { spacing } from '../../tokens/design.tokens.stylex'

const styles = stylex.create({
  column: {
    alignItems: 'flex-start',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoMd,
  },
})

const meta = {
  args: {
    children: 'First item · done',
  },
  component: StatusMark,
  title: 'Components/StatusMark',
} satisfies Meta<typeof StatusMark>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// The shape is the type: a product maps its own four types to these and
// keeps the mapping everywhere.
const Shapes: Story = {
  render: () => (
    <div {...stylex.props(styles.column)}>
      <StatusMark shape="circle">First item</StatusMark>
      <StatusMark shape="pill">Second item</StatusMark>
      <StatusMark shape="diamond">Third item</StatusMark>
      <StatusMark shape="square">Fourth item</StatusMark>
    </div>
  ),
}

// The fill is the state, and the label says it in words, since done, late
// and now differ in colour alone.
const States: Story = {
  render: () => (
    <div {...stylex.props(styles.column)}>
      <StatusMark state="done">First item · done</StatusMark>
      <StatusMark state="next">Second item · next</StatusMark>
      <StatusMark state="late">Third item · late</StatusMark>
      <StatusMark state="now">Fourth item · now</StatusMark>
    </div>
  ),
}

// The large marks, for a legend, a key or an empty state.
const Large: Story = {
  render: () => (
    <div {...stylex.props(styles.column)}>
      <StatusMark shape="circle" size="lg" state="now">
        First item · now
      </StatusMark>
      <StatusMark shape="pill" size="lg" state="next">
        Second item · next
      </StatusMark>
      <StatusMark shape="diamond" size="lg" state="late">
        Third item · late
      </StatusMark>
      <StatusMark shape="square" size="lg">
        Fourth item · done
      </StatusMark>
    </div>
  ),
}

export { Default, Large, Shapes, States }

export default meta
