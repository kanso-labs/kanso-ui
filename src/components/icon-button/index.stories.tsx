import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'
import { useState } from 'react'

import IconButton from '.'
import { spacing } from '../../tokens/design.tokens.stylex'

const styles = stylex.create({
  // Sized in `em` so it follows the button's own type size, which is what
  // makes one icon serve all five sizes.
  icon: {
    blockSize: '1em',
    inlineSize: '1em',
  },
  // One variant's pair, unchosen beside chosen.
  pair: {
    display: 'flex',
    gap: spacing.kansoSm,
  },
  // Centred, so a row of the five sizes lines up on their middles.
  row: {
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacing.kansoLg,
  },
  // Rows a story draws one under the other.
  rows: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoLg,
  },
})

// From the most weight to the least.
const VARIANTS = ['filled', 'tonal', 'outlined', 'standard'] as const

const SIZES = ['xs', 'md', 'lg'] as const

// A plain glyph rather than an icon set, so the stories stay a demonstration
// of the button alone.
function PlusIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

// A standard toggle that swaps its glyph as it turns on, which is how its
// state reads: with no container, its icon's colour alone is under 3:1.
function StandardToggle({ defaultSelected }: { defaultSelected: boolean }) {
  const [selected, setSelected] = useState(defaultSelected)
  return (
    <IconButton
      aria-label="Star"
      isSelected={selected}
      onChange={setSelected}
      variant="standard"
    >
      {selected ? <StarIcon /> : <StarOutlineIcon />}
    </IconButton>
  )
}

// A second glyph for the toggle samples: a plus that turns on and off reads
// as an odd thing to do, where a star is the shape a toggle usually carries.
function StarIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d="m12 3 2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.4l6.1-.8z" />
    </svg>
  )
}

// The star outlined, which a toggle rests with, for StandardToggleGlyphs.
function StarOutlineIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d="m12 3 2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.4l6.1-.8z" />
    </svg>
  )
}

const meta = {
  args: {
    'aria-label': 'Add',
    children: <PlusIcon />,
  },
  component: IconButton,
  title: 'Actions/IconButton',
} satisfies Meta<typeof IconButton>

type Story = StoryObj<typeof meta>

const Default: Story = {}

const Pending: Story = {
  args: {
    'aria-label': 'Add',
    isPending: true,
  },
}

const Toggle: Story = {
  args: {
    'aria-label': 'Star',
    children: <StarIcon />,
    defaultSelected: false,
    variant: 'filled',
  },
}

const ToggleSelected: Story = {
  args: {
    'aria-label': 'Star',
    children: <StarIcon />,
    defaultSelected: true,
    variant: 'filled',
  },
}

// A toggle whose new state is still being saved: the ring takes the icon's
// place, and a press changes nothing until the call site clears `isPending`.
const TogglePending: Story = {
  args: {
    'aria-label': 'Star',
    children: <StarIcon />,
    defaultSelected: true,
    isPending: true,
    variant: 'filled',
  },
}

// Each variant disabled, off beside on. The corner is what tells the two
// apart, so each one that is on keeps a faint container for it to show on.
const ToggleDisabled: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      {VARIANTS.map((variant) => (
        <div key={variant} {...stylex.props(styles.pair)}>
          <IconButton
            aria-label="Star"
            defaultSelected={false}
            isDisabled
            variant={variant}
          >
            <StarIcon />
          </IconButton>
          <IconButton
            aria-label="Star"
            defaultSelected
            isDisabled
            variant={variant}
          >
            <StarIcon />
          </IconButton>
        </div>
      ))}
    </div>
  ),
}

const Outlined: Story = {
  args: { variant: 'outlined' },
}

// The four variants at rest, over the same four disabled.
const Variants: Story = {
  render: () => (
    <div {...stylex.props(styles.rows)}>
      {[false, true].map((isDisabled) => (
        <div key={String(isDisabled)} {...stylex.props(styles.row)}>
          {VARIANTS.map((variant) => (
            <IconButton
              aria-label="Add"
              isDisabled={isDisabled}
              key={variant}
              variant={variant}
            >
              <PlusIcon />
            </IconButton>
          ))}
        </div>
      ))}
    </div>
  ),
}

// The three sizes, filled over outlined. The icon is 20px at `xs` and 24px
// above, and the outlined ring is 1px at every size.
const Sizes: Story = {
  render: () => (
    <div {...stylex.props(styles.rows)}>
      {(['filled', 'outlined'] as const).map((variant) => (
        <div key={variant} {...stylex.props(styles.row)}>
          {SIZES.map((size) => (
            <IconButton
              aria-label="Add"
              key={size}
              size={size}
              variant={variant}
            >
              <PlusIcon />
            </IconButton>
          ))}
        </div>
      ))}
    </div>
  ),
}

// Each variant as a toggle, off beside on. A toggle that is on fills ink —
// or, tonal, lifts to the surface inside an ink edge, and standard turns its
// icon from ink-muted to ink — and rests at the rounded square a press
// morphs to. ToggleDisabled draws the same pairs disabled.
const ToggleVariants: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      {VARIANTS.map((variant) => (
        <div key={variant} {...stylex.props(styles.pair)}>
          <IconButton
            aria-label="Star"
            defaultSelected={false}
            variant={variant}
          >
            <StarIcon />
          </IconButton>
          <IconButton aria-label="Star" defaultSelected variant={variant}>
            <StarIcon />
          </IconButton>
        </div>
      ))}
    </div>
  ),
}

// A standard toggle has no container, so it needs a second glyph for its
// selected state: the outlined star while off beside the filled star once
// on. Its icon's colour changes too, but `ink` against `ink-muted` is under
// 3:1, so the glyph is the cue that carries the state. Each one toggles.
const StandardToggleGlyphs: Story = {
  render: () => (
    <div {...stylex.props(styles.pair)}>
      <StandardToggle defaultSelected={false} />
      <StandardToggle defaultSelected />
    </div>
  ),
}

// Given `href`, the button is a link drawn the same way, as Button's is.
// Unavailable rather than disabled: each button stays in the tab order, is
// read with the reason as its description, and takes no press, and its own
// tooltip shows its name and the reason on hover or keyboard focus. One look
// for every variant, over no fill inside a dashed ring, so the state does
// not rest on colour.
const Unavailable: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      {VARIANTS.map((variant) => (
        <IconButton
          aria-label="Add"
          key={variant}
          unavailableReason="Needs a connection"
          variant={variant}
        >
          <PlusIcon />
        </IconButton>
      ))}
    </div>
  ),
}

const Link: Story = {
  args: { href: '#add', variant: 'filled' },
}

export {
  Default,
  Link,
  Outlined,
  Pending,
  Sizes,
  StandardToggleGlyphs,
  Toggle,
  ToggleDisabled,
  TogglePending,
  ToggleSelected,
  ToggleVariants,
  Unavailable,
  Variants,
}

export default meta
