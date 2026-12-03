import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import SearchField from '.'

const styles = stylex.create({
  // A pill fills its container up to 720px, so the samples need a width to
  // fill.
  sample: {
    maxInlineSize: '420px',
  },
})

// The name contains the placeholder's words, since the placeholder is the
// only text a sighted reader has to call the field by.
const meta = {
  args: {
    label: 'Search items',
    placeholder: 'Search items',
  },
  component: SearchField,
  title: 'Components/SearchField',
} satisfies Meta<typeof SearchField>

type Story = StoryObj<typeof meta>

const Default: Story = {
  render: (args) => (
    <div {...stylex.props(styles.sample)}>
      <SearchField {...args} />
    </div>
  ),
}

const WithValue: Story = {
  args: {
    defaultValue: 'Typed keyword',
  },
  render: (args) => (
    <div {...stylex.props(styles.sample)}>
      <SearchField {...args} />
    </div>
  ),
}

const WithError: Story = {
  args: {
    error: 'Enter a keyword.',
  },
  render: (args) => (
    <div {...stylex.props(styles.sample)}>
      <SearchField {...args} />
    </div>
  ),
}

const LONG_PLACEHOLDER =
  'Supporting text long enough to run well past the end of the pill it sits in'

// Supporting text wider than the input ends in an ellipsis rather than being
// cut off mid-letter, which a translated placeholder runs into first.
const LongPlaceholder: Story = {
  args: {
    label: LONG_PLACEHOLDER,
    placeholder: LONG_PLACEHOLDER,
  },
  render: (args) => (
    <div {...stylex.props(styles.sample)}>
      <SearchField {...args} />
    </div>
  ),
}

const Disabled: Story = {
  args: {
    defaultValue: 'Typed keyword',
    isDisabled: true,
  },
  render: (args) => (
    <div {...stylex.props(styles.sample)}>
      <SearchField {...args} />
    </div>
  ),
}

// Focus rings the whole pill — 2px of `focus-ring`, 2px outside it — rather
// than the input inside it. Focused from the story so the ring is in the
// snapshot.
const Focused: Story = {
  play: ({ canvas }) => {
    canvas.getByRole('searchbox').focus()
  },
  render: (args) => (
    <div {...stylex.props(styles.sample)}>
      <SearchField {...args} />
    </div>
  ),
}

export { Default, Disabled, Focused, LongPlaceholder, WithError, WithValue }

export default meta
