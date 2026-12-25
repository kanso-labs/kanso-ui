import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'
import { expect, waitFor } from 'storybook/test'

import Skeleton from '.'
import { spacing } from '../../tokens/design.tokens.stylex'
import Card from '../card'
import Text from '../text'

const styles = stylex.create({
  // The heading over the card `Delayed` draws its skeleton in.
  column: {
    display: 'grid',
    gap: spacing.md,
  },
  // The width of a phone, which is where a list is usually read.
  frame: {
    inlineSize: '360px',
  },
})

// Hoisted so each is one stable element per render, which is what
// react-perf's no-jsx-as-prop is after.
const CIRCLE = <Skeleton.Circle />
const FIGURE = <Skeleton.Bar size="md" width="48px" />
// oxlint-disable-next-line jsx-a11y/heading-has-content -- filled by useRender
const HEADING = <h2 />

const meta = {
  args: {
    children: (
      <>
        <Skeleton.Row>
          <Skeleton.Bar size="md" width="60%" />
        </Skeleton.Row>
        <Skeleton.Row leading={CIRCLE} lines={2} trailing={FIGURE}>
          <Skeleton.Bar width="40%" />
          <Skeleton.Bar size="md" width="70%" />
        </Skeleton.Row>
        <Skeleton.Row leading={CIRCLE} lines={2} trailing={FIGURE}>
          <Skeleton.Bar width="30%" />
          <Skeleton.Bar size="md" width="55%" />
        </Skeleton.Row>
      </>
    ),
  },
  component: Skeleton,
  // An outlined card holding both heights, as a list in a card is read.
  render: (args) => (
    <div {...stylex.props(styles.frame)}>
      <Card padding="none" variant="outlined">
        <Skeleton {...args} />
      </Card>
    </div>
  ),
  subcomponents: {
    'Skeleton.Bar': Skeleton.Bar,
    'Skeleton.Circle': Skeleton.Circle,
    'Skeleton.Row': Skeleton.Row,
  },
  title: 'Status/Skeleton',
} satisfies Meta<typeof Skeleton>

type Story = StoryObj<typeof meta>

// A one-line row at 56px and two two-line rows at 72px, each with a circle
// in place of a mark and a bar in place of a figure.
const Default: Story = {}

// A headline's 28px bar over the rows, standing in for a screen's figure.
const WithHeadline: Story = {
  args: {
    children: (
      <>
        <Skeleton.Row lines={2}>
          <Skeleton.Bar width="30%" />
          <Skeleton.Bar size="lg" width="50%" />
        </Skeleton.Row>
        <Skeleton.Row leading={CIRCLE}>
          <Skeleton.Bar size="md" width="60%" />
        </Skeleton.Row>
      </>
    ),
  },
}

// A skeleton that waits a second before it draws, under a heading the page
// already knows, which is real text outside it. For that second the card is
// empty and a screen reader finds only the heading; then the rows draw, heard
// as one "Loading". Reload the story to see the wait again. Chromatic waits
// past the second before its snapshot, so that is the drawn skeleton rather
// than the empty card.
//
// The play is the one check of the wait on real timers: index.test.tsx runs
// every edge of it on fake ones. It watches the page from before the story
// mounts and reads what was there when each part first appeared, so a slow
// machine can only make the wait longer, never fail it.
const Delayed: Story = {
  args: {
    children: (
      <>
        <Skeleton.Row leading={CIRCLE} lines={2} trailing={FIGURE}>
          <Skeleton.Bar size="md" width="60%" />
          <Skeleton.Bar width="40%" />
        </Skeleton.Row>
        <Skeleton.Row leading={CIRCLE} lines={2} trailing={FIGURE}>
          <Skeleton.Bar size="md" width="50%" />
          <Skeleton.Bar width="30%" />
        </Skeleton.Row>
      </>
    ),
    delay: 1000,
  },
  parameters: { chromatic: { delay: 1500 } },
  play: async ({ canvas, canvasElement, mount }) => {
    let drawnAt: number | undefined
    let drawnWithHeading: boolean | undefined
    const observer = new MutationObserver(() => {
      const drawn = canvas.queryByRole('progressbar') !== null
      if (canvas.queryByRole('heading') !== null) {
        drawnWithHeading ??= drawn
      }
      if (drawn) {
        drawnAt ??= performance.now()
      }
    })
    observer.observe(canvasElement, { childList: true, subtree: true })

    try {
      const started = performance.now()
      await mount()
      await waitFor(
        async () => {
          await expect(drawnAt).toBeDefined()
        },
        { timeout: 5000 },
      )

      await expect(drawnWithHeading).toBe(false)
      // A browser's timer may fire a few milliseconds early, which the margin
      // leaves room for.
      await expect((drawnAt ?? 0) - started).toBeGreaterThanOrEqual(1000 - 20)
      const skeleton = canvas.getByRole('progressbar')
      await expect(skeleton).toHaveAttribute('aria-busy', 'true')
      await expect(skeleton).toHaveAccessibleName()
      await expect(skeleton).not.toContainElement(canvas.getByRole('heading'))
    } finally {
      observer.disconnect()
    }
  },
  render: (args) => (
    <div {...stylex.props(styles.frame, styles.column)}>
      <Text render={HEADING} variant="titleMedium">
        Headline
      </Text>
      <Card padding="none" variant="outlined">
        <Skeleton {...args} />
      </Card>
    </div>
  ),
}

export { Default, Delayed, WithHeadline }

export default meta
