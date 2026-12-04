import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import Figure from '.'
import { colors, radii, spacing } from '../../tokens/design.tokens.stylex'
import List from '../list'

const styles = stylex.create({
  // A list fills what it is given, so the sample needs a width and something
  // to sit on, as List's own stories give it.
  list: {
    backgroundColor: colors.kansoSurface,
    borderRadius: radii.kansoLg,
    boxSizing: 'border-box',
    inlineSize: '100%',
    maxInlineSize: '360px',
    overflow: 'hidden',
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoXl,
    maxInlineSize: '400px',
  },
})

// Hoisted so the slots are not new values on every render.
const COMING_IN = <Figure tone="positive" value={106.2} />
const PAID_OUT = <Figure value={-11.95} />
const OVER = <Figure tone="negative" value={-88} />
const DURATION = <Figure unit="min" value={50} />

// No story names a locale it is not about, so the figures follow the Locale
// toolbar through the decorator's I18nProvider, which opens on English.
const meta = {
  args: {
    minimumFractionDigits: 2,
    tone: 'neutral',
    value: 1240.5,
    variant: 'inline',
  },
  argTypes: {
    caption: { control: 'text' },
    label: { control: 'text' },
    unit: { control: 'text' },
  },
  component: Figure,
  title: 'Components/Figure',
} satisfies Meta<typeof Figure>

type Story = StoryObj<typeof meta>

// One figure, so every control drives it.
const Default: Story = {}

// The one number that matters on a screen, with the label that says what it
// is above it and the caption that measures it below.
const Hero: Story = {
  args: {
    caption: 'Supporting line',
    label: 'Label',
    variant: 'hero',
  },
}

// The hero's place where 52px does not fit: a sheet, a dialog, a narrow
// column.
const Display: Story = {
  args: {
    caption: '7-day average 133.68',
    label: 'Label',
    value: 69.3,
    variant: 'display',
  },
}

// Every other figure, in mono at the end of a row. The sign says which way
// each moves, and the colour is extra: coming in is positive, an ordinary
// payment out stays ink with its minus, and a loss that needs action is
// negative. The last row is a count with its unit.
const Signed: Story = {
  render: () => (
    <div {...stylex.props(styles.list)}>
      <List aria-label="Label">
        <List.Item id="first" supporting="Supporting line" trailing={COMING_IN}>
          First item
        </List.Item>
        <List.Item id="second" supporting="Supporting line" trailing={PAID_OUT}>
          Second item
        </List.Item>
        <List.Item id="third" supporting="Supporting line" trailing={OVER}>
          Third item
        </List.Item>
        <List.Item id="fourth" supporting="Supporting line" trailing={DURATION}>
          Fourth item
        </List.Item>
      </List>
    </div>
  ),
}

// The same three sizes in a locale with a decimal comma and a dot for
// thousands, as an amount in its currency: the figure writes what the locale
// writes, with the symbol and the number held together.
const InACurrency: Story = {
  render: (args) => (
    <div {...stylex.props(styles.stack)}>
      <Figure
        {...args}
        currency="BRL"
        label="Label"
        locale="pt-BR"
        value={1234.56}
        variant="hero"
      />
      <Figure
        {...args}
        currency="BRL"
        label="Label"
        locale="pt-BR"
        value={69.3}
        variant="display"
      />
      <Figure
        {...args}
        currency="BRL"
        locale="pt-BR"
        tone="positive"
        value={106.2}
      />
    </div>
  ),
}

// A value still loading shows no number rather than a zero, and keeps the
// number's line so nothing moves when it arrives.
const Loading: Story = {
  args: {
    caption: 'Supporting line',
    label: 'Label',
    value: null,
    variant: 'hero',
  },
}

export { Default, Display, Hero, InACurrency, Loading, Signed }

export default meta
