import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'
import { useCallback, useMemo, useState } from 'react'

import InlineAlert from '.'
import { spacing } from '../../tokens/design.tokens.stylex'
import Button from '../button'

const styles = stylex.create({
  column: {
    alignItems: 'flex-start',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoMd,
    maxInlineSize: '520px',
  },
})

// A clock face, `1em` square in `currentColor` as an icon slot takes it.
const CLOCK = (
  <svg fill="currentColor" height="1em" viewBox="0 0 24 24" width="1em">
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.6 3.2 1.9-.8 1.3L11 13V7h2v5.6z" />
  </svg>
)

const meta = {
  args: {
    children: 'Supporting line.',
    title: 'Worth knowing',
  },
  component: InlineAlert,
  title: 'Components/InlineAlert',
} satisfies Meta<typeof InlineAlert>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// Each tone names itself in its icon and its lead as well as its colour.
const Tones: Story = {
  render: () => (
    <div {...stylex.props(styles.column)}>
      <InlineAlert title="Late" tone="caution">
        · First item is past its due time.
      </InlineAlert>
      <InlineAlert title="Done" tone="positive">
        · Every item is complete.
      </InlineAlert>
      <InlineAlert title="Worth knowing" tone="info">
        · Second item moved to the next page.
      </InlineAlert>
      <InlineAlert title="Couldn't save the file." tone="critical">
        Check the connection and try again.
      </InlineAlert>
    </div>
  ),
}

// The one action that fixes it, the ink button at the end of the line.
const WithAction: Story = {
  args: {
    action: { label: 'Try again' },
    children: 'Check the connection and try again.',
    title: "Couldn't save the file.",
    tone: 'critical',
  },
}

// Added after the page loaded, so it is live: pressing the action fixes what
// it says, and the alert turns positive with no action left, taking focus
// from the button that went rather than dropping it on the page.
function FixedByItsActionStory() {
  const [shown, setShown] = useState(false)
  const [fixed, setFixed] = useState(false)
  const show = useCallback(() => {
    setShown(true)
    setFixed(false)
  }, [])
  const fix = useCallback(() => {
    setFixed(true)
  }, [])
  const retry = useMemo(() => ({ label: 'Try again', onPress: fix }), [fix])
  return (
    <div {...stylex.props(styles.column)}>
      <Button onPress={show} variant="outlined">
        Show the alert
      </Button>
      {shown ? (
        fixed ? (
          <InlineAlert live title="Saved" tone="positive">
            · The file is up to date.
          </InlineAlert>
        ) : (
          <InlineAlert
            action={retry}
            live
            title="Couldn't save the file."
            tone="critical"
          >
            Check the connection and try again.
          </InlineAlert>
        )
      ) : null}
    </div>
  )
}

const FixedByItsAction: Story = {
  render: () => <FixedByItsActionStory />,
}

// A closer icon in the same tone, drawn in the tone's box and colour.
const WithItsOwnIcon: Story = {
  args: {
    children: '· First item is past its due time.',
    icon: CLOCK,
    title: 'Late',
    tone: 'caution',
  },
}

export { Default, FixedByItsAction, Tones, WithAction, WithItsOwnIcon }

export default meta
