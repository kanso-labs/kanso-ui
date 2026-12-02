// The sample product colour, kanso-ui-core's violet, which is no demo scheme
// but a product theme: `ThemeScope` with `productTheme`, over either of the
// library's two schemes, as an app brings its own colour. The Theme toolbar
// offers both, and this is the page that shows them, so each pins one with
// `globals` the way the schemes' files do, and the project's dark mode is
// turned off as theirs is.
//
// The two showcases run the accessibility check every story gets, which is what
// holds the product's pairs to AA, and leave Chromatic alone: what the library
// looks like in a product's colours is the same page as in its own schemes but
// for the accent, and the whole page costs two snapshots per scheme. The two
// `Scrim` stories are what Chromatic snapshots instead. A dialog open on the
// page is the one state no other snapshot holds — the showcase's dialog is
// closed — and it is where the scrim shows, at the strength Kanso gives it in
// each scheme rather than as an opaque black.

import type { Meta, StoryObj } from '@storybook/react-vite'

import Button from '../components/button'
import Dialog from '../components/dialog'
import Stack from '../components/stack'
import Text from '../components/text'
import Showcase from './showcase'

const meta = {
  args: { name: 'violet-light' },
  component: Showcase,
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
  },
  tags: ['!autodocs'],
  title: 'Theming/Violet',
} satisfies Meta<typeof Showcase>

type Story = StoryObj<typeof meta>

const Light: Story = {
  globals: { theme: 'violet-light' },
  parameters: { chromatic: { disableSnapshot: true } },
}

const Dark: Story = {
  args: { name: 'violet-dark' },
  globals: { theme: 'violet-dark' },
  parameters: { chromatic: { disableSnapshot: true } },
}

// Some of the page behind the dialog, so the scrim has something to dim.
function OpenDialog() {
  return (
    <Stack gap="md">
      <Text variant="headlineSmall">Headline</Text>
      <Text tone="muted" variant="bodyLarge">
        Supporting line that sits behind the dialog, so the scrim over it shows.
      </Text>
      <Button variant="filled">Label</Button>
      <Dialog defaultOpen>
        <Button variant="outlined">Open dialog</Button>
        <Dialog.Content>
          <Dialog.Header>
            <Dialog.Title>Headline</Dialog.Title>
          </Dialog.Header>
          <Dialog.Body>
            <Text tone="muted" variant="bodyMedium">
              Supporting text explains what the dialog is asking, in as many
              lines as it needs.
            </Text>
          </Dialog.Body>
          <Dialog.Footer>
            <Button slot="close" variant="text">
              Cancel
            </Button>
            <Button slot="close" variant="text">
              Confirm
            </Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog>
    </Stack>
  )
}

const ScrimLight: Story = {
  globals: { theme: 'violet-light' },
  render: () => <OpenDialog />,
}

const ScrimDark: Story = {
  globals: { theme: 'violet-dark' },
  render: () => <OpenDialog />,
}

export { Dark, Light, ScrimDark, ScrimLight }

export default meta
