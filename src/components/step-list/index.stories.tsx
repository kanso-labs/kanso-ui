import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import StepList from '.'

const styles = stylex.create({
  // A phone's width, as a cap rather than a fixed width, so a narrow window
  // shows the list as a phone would rather than scrolling sideways.
  phone: {
    inlineSize: '100%',
    maxInlineSize: '390px',
  },
})

const meta = {
  args: {
    children: [
      <StepList.Item key="first" title="Open the account settings">
        Supporting line
      </StepList.Item>,
      <StepList.Item key="second" title="Choose the setting to change">
        Supporting line
      </StepList.Item>,
      <StepList.Item key="third" title="Save the change">
        Supporting line
      </StepList.Item>,
    ],
  },
  component: StepList,
  subcomponents: { 'StepList.Item': StepList.Item },
  title: 'Content/StepList',
} satisfies Meta<typeof StepList>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// Titles and supporting lines long enough to wrap at a phone's width: the
// text wraps beside its numeral, which stays at the top of the step.
const LongSteps: Story = {
  args: {
    children: [
      <StepList.Item
        key="first"
        title="Open the account settings from the menu at the top of the page"
      >
        A supporting line long enough to run onto a second line at a phone’s
        width, to show where the text wraps.
      </StepList.Item>,
      <StepList.Item key="second" title="Choose the setting to change">
        A supporting line long enough to run onto a second line at a phone’s
        width, to show where the text wraps.
      </StepList.Item>,
      <StepList.Item
        key="third"
        title="Confirm the change, then save it before leaving the page"
      />,
    ],
  },
  render: (args) => (
    <div {...stylex.props(styles.phone)}>
      <StepList {...args} />
    </div>
  ),
}

export { Default, LongSteps }

export default meta
