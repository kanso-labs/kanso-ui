import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import Slider from '.'

// Hoisted so each is one stable array per render rather than a fresh one,
// which is what react-perf's no-new-array-as-prop is after.
const RANGE = [20, 60]
const THUMB_LABELS = ['Start', 'End']

const styles = stylex.create({
  // A slider fills its container, so the samples need a width to fill.
  sample: {
    maxInlineSize: '420px',
  },
})

const meta = {
  args: {
    defaultValue: 40,
    label: 'Label',
  },
  component: Slider,
  title: 'Components/Slider',
} satisfies Meta<typeof Slider>

type Story = StoryObj<typeof meta>

const Default: Story = {
  render: (args) => (
    <div {...stylex.props(styles.sample)}>
      <Slider {...args} />
    </div>
  ),
}

// A pair of values: the accent runs between the two thumbs, and the head row
// reads both ends.
const Range: Story = {
  args: {
    defaultValue: RANGE,
    thumbLabels: THUMB_LABELS,
  },
  render: (args) => (
    <div {...stylex.props(styles.sample)}>
      <Slider {...args} />
    </div>
  ),
}

const Stops: Story = {
  args: {
    label: 'In steps of ten',
    showStops: true,
    step: 10,
  },
  render: (args) => (
    <div {...stylex.props(styles.sample)}>
      <Slider {...args} />
    </div>
  ),
}

const Vertical: Story = {
  args: {
    orientation: 'vertical',
  },
}

const Disabled: Story = {
  args: {
    isDisabled: true,
  },
  render: (args) => (
    <div {...stylex.props(styles.sample)}>
      <Slider {...args} />
    </div>
  ),
}

export { Default, Disabled, Range, Stops, Vertical }

export default meta
