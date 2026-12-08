import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'
import { expect } from 'storybook/test'

import SegmentedControl from '.'

// Hoisted so the keys are not new arrays on every render, which is what
// react-perf's no-new-array-as-prop is after.
const FIRST = ['first']
const FIRST_AND_THIRD = ['first', 'third']

// An icon slot takes any node; a plain glyph keeps the sample generic. The
// library's own glyphs are private to it, so a story draws its own.
const DOT = (
  <svg aria-hidden="true" fill="currentColor" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="6" />
  </svg>
)

const styles = stylex.create({
  // A phone's 360dp less the 16dp margins either side.
  narrow: {
    inlineSize: '328px',
  },
})

const SEGMENTS = (
  <>
    <SegmentedControl.Segment id="first">First item</SegmentedControl.Segment>
    <SegmentedControl.Segment id="second">Second item</SegmentedControl.Segment>
    <SegmentedControl.Segment id="third">Third item</SegmentedControl.Segment>
  </>
)

// The default set with an icon before every label.
const ICON_SEGMENTS = (
  <>
    <SegmentedControl.Segment icon={DOT} id="first">
      First item
    </SegmentedControl.Segment>
    <SegmentedControl.Segment icon={DOT} id="second">
      Second item
    </SegmentedControl.Segment>
    <SegmentedControl.Segment icon={DOT} id="third">
      Third item
    </SegmentedControl.Segment>
  </>
)

const meta = {
  args: {
    'aria-label': 'Label',
    children: SEGMENTS,
    defaultSelectedKeys: FIRST,
  },
  component: SegmentedControl,
  // A tab of its own beside the button's in the Overview page's props table,
  // since a segmented control is written with its segments.
  subcomponents: { 'SegmentedControl.Segment': SegmentedControl.Segment },
  title: 'Components/SegmentedControl',
} satisfies Meta<typeof SegmentedControl>

type Story = StoryObj<typeof meta>

const Default: Story = {}

const MultipleSelection: Story = {
  args: {
    defaultSelectedKeys: FIRST_AND_THIRD,
    selectionMode: 'multiple',
  },
}

const WithIcons: Story = {
  args: {
    children: ICON_SEGMENTS,
  },
}

// An icon and an `aria-label` with no label: the icon is centred in its
// segment and kept while chosen, on the stronger container a set without a
// check draws, since a check in its place would hide which one is chosen.
const IconOnly: Story = {
  args: {
    children: (
      <>
        <SegmentedControl.Segment
          aria-label="First item"
          icon={DOT}
          id="first"
        />
        <SegmentedControl.Segment
          aria-label="Second item"
          icon={DOT}
          id="second"
        />
        <SegmentedControl.Segment
          aria-label="Third item"
          icon={DOT}
          id="third"
        />
      </>
    ),
  },
}

// The set on a phone-width container, narrower than the track asks for.
// The columns share the container out equally, and every label shows whole
// or ends in an ellipsis with its full text in a tooltip.
const Narrow: Story = {
  render: (args) => (
    <div {...stylex.props(styles.narrow)}>
      <SegmentedControl {...args} />
    </div>
  ),
}

// The same container with an icon on every segment, where an icon would cut
// a label that fits on its own. The set draws no icons, so every label shows
// whole, and the lifted segment and its heavier label still say which is
// chosen.
const NarrowWithIcons: Story = {
  args: {
    children: ICON_SEGMENTS,
  },
  render: (args) => (
    <div {...stylex.props(styles.narrow)}>
      <SegmentedControl {...args} />
    </div>
  ),
}

const TwoSegments: Story = {
  args: {
    children: (
      <>
        <SegmentedControl.Segment id="first">
          First item
        </SegmentedControl.Segment>
        <SegmentedControl.Segment id="second">
          Second item
        </SegmentedControl.Segment>
      </>
    ),
  },
}

const Disabled: Story = {
  args: { isDisabled: true },
}

// What `disallowEmptySelection={false}` gives back: pressing the chosen
// segment clears it, leaving nothing chosen, which a single-select set
// otherwise never allows. Pressed from the keyboard as the story opens, so
// it opens on the cleared set rather than on one that looks like Default.
const EmptySelectionAllowed: Story = {
  args: { disallowEmptySelection: false },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const first = canvas.getByRole('radio', { name: 'First item' })
    first.focus()
    await userEvent.keyboard(' ')
    await expect(first).toHaveAttribute('aria-checked', 'false')

    // The press ripple and the chosen container's fade, played out, so what
    // is snapshotted is the state they end in. One cut short by the next
    // rejects rather than finishing.
    await Promise.all(
      canvasElement
        .getAnimations({ subtree: true })
        .map(async (animation) => animation.finished.catch(() => null)),
    )
  },
}

// Its own story because a single segment can be turned off without the set,
// which is a prop of the segment that the Controls panel cannot reach.
const DisabledSegment: Story = {
  args: {
    children: (
      <>
        <SegmentedControl.Segment id="first">
          First item
        </SegmentedControl.Segment>
        <SegmentedControl.Segment id="second" isDisabled>
          Second item
        </SegmentedControl.Segment>
        <SegmentedControl.Segment id="third">
          Third item
        </SegmentedControl.Segment>
      </>
    ),
  },
}

export {
  Default,
  Disabled,
  DisabledSegment,
  EmptySelectionAllowed,
  IconOnly,
  MultipleSelection,
  Narrow,
  NarrowWithIcons,
  TwoSegments,
  WithIcons,
}

export default meta
