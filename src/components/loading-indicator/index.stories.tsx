import type { Meta, StoryObj } from '@storybook/react-vite'

import LoadingIndicator from '.'

const meta = {
  args: {
    'aria-label': 'Label',
  },
  component: LoadingIndicator,
  title: 'Components/LoadingIndicator',
} satisfies Meta<typeof LoadingIndicator>

type Story = StoryObj<typeof meta>

const Default: Story = {}

const Contained: Story = {
  args: {
    contained: true,
  },
}

// Kanso's small spinner, for a row or a button.
const Small: Story = {
  args: {
    size: 'sm',
  },
}

export { Contained, Default, Small }

export default meta
