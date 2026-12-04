import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import Tooltip from '.'
import { SearchGlyph } from '../../glyphs'
import { spacing } from '../../tokens/design.tokens.stylex'
import IconButton from '../icon-button'

const styles = stylex.create({
  // Sized in `em`, so the glyph takes the button's own icon size.
  glyph: {
    blockSize: '1em',
    inlineSize: '1em',
  },
  // Room around the samples, so a tooltip opens on the side it is asked for
  // rather than flipping for want of space.
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacing.xxl,
    paddingBlock: spacing.xxl,
  },
})

// Kanso's tooltip names an icon-only control, so every story here sits on
// one: a button whose name is already written on it takes none.
function Searchable(props: {
  label: string
  side?: 'bottom' | 'left' | 'right' | 'top'
}) {
  return (
    <Tooltip label={props.label} side={props.side}>
      <IconButton aria-label={props.label}>
        <SearchGlyph {...stylex.props(styles.glyph)} />
      </IconButton>
    </Tooltip>
  )
}

const meta = {
  args: {
    label: 'Search',
  },
  component: Tooltip,
  title: 'Components/Tooltip',
} satisfies Meta<typeof Tooltip>

type Story = StoryObj<typeof meta>

// Below the icon button it names, 4px away, as it opens by default.
const Default: Story = {
  render: (args) => (
    <div {...stylex.props(styles.row)}>
      <Tooltip {...args} defaultOpen>
        <IconButton aria-label="Search">
          <SearchGlyph {...stylex.props(styles.glyph)} />
        </IconButton>
      </Tooltip>
    </div>
  ),
}

// Its own story because the cap is what a long label runs into, and a
// snapshot is what shows the shape it wraps to: 240px wide at most, with
// the label running on over as many lines as it needs. Kanso keeps a label
// to one to three words; this is what happens past that.
const LongLabel: Story = {
  args: {
    label:
      'Supporting text long enough to pass the width the tooltip allows. It wraps onto further lines rather than running the width of the window.',
  },
  render: (args) => (
    <div {...stylex.props(styles.row)}>
      <Tooltip {...args} defaultOpen>
        <IconButton aria-label="Search">
          <SearchGlyph {...stylex.props(styles.glyph)} />
        </IconButton>
      </Tooltip>
    </div>
  ),
}

// Opens below by default and flips to the opposite side when there is no
// room; `side` and `align` place it and `sideOffset` sets the gap. Hover or
// focus a button here to see each tooltip open.
const Sides: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      <Searchable label="Above" side="top" />
      <Searchable label="Below" side="bottom" />
      <Searchable label="Before" side="left" />
      <Searchable label="After" side="right" />
    </div>
  ),
}

export { Default, LongLabel, Sides }

export default meta
