import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'
import { useCallback, useState } from 'react'

import SpotlightCard from '.'
import Text from '../text'

const styles = stylex.create({
  // Kanso's page draws the card at most 400px wide, at the top of a screen.
  width: {
    inlineSize: '100%',
    maxInlineSize: '400px',
  },
})

// A check in a box, the item's icon in the lead disc.
const ITEM = (
  <svg
    aria-hidden="true"
    fill="currentColor"
    height="1em"
    viewBox="0 0 24 24"
    width="1em"
  >
    <path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm-9 14-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9Z" />
  </svg>
)

// A clock, before the words that say how late the item is.
const CLOCK = (
  <svg
    aria-hidden="true"
    fill="currentColor"
    height="1em"
    viewBox="0 0 24 24"
    width="1em"
  >
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7Z" />
  </svg>
)

const Constrained: Decorator = (Story) => (
  <div {...stylex.props(styles.width)}>
    <Story />
  </div>
)

const meta = {
  args: {
    children: (
      <>
        <SpotlightCard.Action>First action</SpotlightCard.Action>
        <SpotlightCard.Action variant="tonal">
          Second action
        </SpotlightCard.Action>
        <SpotlightCard.Action variant="outlined">
          Third action
        </SpotlightCard.Action>
      </>
    ),
    eyebrow: '1 of 3',
    icon: ITEM,
    meta: 'Supporting line',
    status: 'Late',
    statusIcon: CLOCK,
    title: 'Headline',
  },
  argTypes: {
    children: { control: false },
    eyebrow: { control: 'text' },
    icon: { control: false },
    meta: { control: 'text' },
    status: { control: 'text' },
    statusIcon: { control: false },
    title: { control: 'text' },
  },
  component: SpotlightCard,
  decorators: [Constrained],
  subcomponents: { 'SpotlightCard.Action': SpotlightCard.Action },
  title: 'Components/SpotlightCard',
} satisfies Meta<typeof SpotlightCard>

type Story = StoryObj<typeof meta>

// The first item in the queue, late, with its three actions: the main one
// across the card and the two others below it.
const Default: Story = {}

// An item on time leaves the status out.
const OnTime: Story = {
  args: {
    eyebrow: '1 of 1',
    meta: 'Supporting line',
    status: undefined,
    statusIcon: undefined,
    title: 'Headline',
  },
}

// An item that has one other action: the two share the card, the main one
// above and the other across the row below it.
const TwoActions: Story = {
  args: {
    children: (
      <>
        <SpotlightCard.Action>First action</SpotlightCard.Action>
        <SpotlightCard.Action variant="tonal">
          Second action
        </SpotlightCard.Action>
      </>
    ),
  },
}

const QUEUE = [
  {
    meta: 'Supporting line',
    status: 'Late',
    title: 'First item',
  },
  {
    meta: 'Supporting line',
    status: '32 min late',
    title: 'Second item',
  },
  { meta: 'Supporting line', status: undefined, title: 'Third item' },
]

// The queue behind the card. Each action resolves the item, and the next one
// takes the card: its text fades in, its eyebrow counting what is left, while
// the card and its actions stay, so an action pressed from the keyboard keeps
// focus and the next press resolves the next item. Once the queue is empty,
// the card goes away.
function Queue() {
  const [done, setDone] = useState(0)
  const next = useCallback(() => {
    setDone((count) => count + 1)
  }, [])
  const item = QUEUE.at(done)
  if (item === undefined) {
    return <Text variant="bodyMedium">Supporting line</Text>
  }
  return (
    <SpotlightCard
      eyebrow={`1 of ${QUEUE.length - done}`}
      icon={ITEM}
      itemKey={item.title}
      meta={item.meta}
      status={item.status}
      statusIcon={item.status === undefined ? undefined : CLOCK}
      title={item.title}
    >
      <SpotlightCard.Action onPress={next}>First action</SpotlightCard.Action>
      <SpotlightCard.Action onPress={next} variant="tonal">
        Second action
      </SpotlightCard.Action>
      <SpotlightCard.Action onPress={next} variant="outlined">
        Skip
      </SpotlightCard.Action>
    </SpotlightCard>
  )
}

const InAQueue: Story = {
  render: () => <Queue />,
}

export { Default, InAQueue, OnTime, TwoActions }

export default meta
