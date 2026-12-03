import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'

import Card from '.'
import { spacing } from '../../tokens/design.tokens.stylex'
import Separator from '../separator'
import Text from '../text'

const styles = stylex.create({
  // Wider than the other samples, because list rows need room to read as rows.
  list: {
    inlineSize: '320px',
  },
  // The card sets no padding in this mode, so the rows carry their own and
  // the rules between them reach both edges.
  listRow: {
    paddingBlock: spacing.md,
    paddingInline: spacing.lg,
  },
  // A row that stretches the cards in it to the tallest, as a feed's row
  // does: three cards of 160px where there is room for them. Where there is
  // not, the row wraps rather than narrow a card below 120px, the width that
  // still holds its headline on one line, so a phone-sized window and the
  // Overview page's narrower frame neither scroll sideways nor break a word.
  row: {
    display: 'grid',
    gap: spacing.md,
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 120px), 1fr))',
    maxInlineSize: `calc(3 * 160px + 2 * ${spacing.md})`,
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.xs,
  },
  wide: {
    inlineSize: '240px',
  },
})

// A span rather than a div, since an interactive card is a <button>, which
// holds phrasing content only. A static card takes the same content.
function Body() {
  return (
    <span {...stylex.props(styles.stack)}>
      <Text variant="titleMedium">Headline</Text>
      <Text tone="muted" variant="bodySmall">
        Supporting line
      </Text>
    </span>
  )
}

const ROWS = ['First item', 'Second item', 'Third item']

function List() {
  return (
    <>
      {ROWS.map((label, index) => (
        <div key={label}>
          {index === 0 ? null : <Separator />}
          <div {...stylex.props(styles.listRow)}>
            <Text variant="bodyMedium">{label}</Text>
          </div>
        </div>
      ))}
    </>
  )
}

// A card fills its container, so every sample needs one to have a width. It
// has to be a wrapper rather than a prop: Card spreads its own StyleX
// className last and so cannot be widened from the outside.
const Wide: Decorator = (Story) => (
  <div {...stylex.props(styles.wide)}>
    <Story />
  </div>
)

const CONTENT = <Body />

// Declared at module scope so it is one stable element rather than a fresh one
// per render, which is what react-perf's no-jsx-as-prop is after. Empty, and
// disabled below, because useRender injects the children, so the anchor
// jsx-a11y sees has no content yet.
// oxlint-disable-next-line jsx-a11y/anchor-has-content, jsx-a11y/control-has-associated-label -- filled by useRender
const EXAMPLE_LINK = <a href="https://example.com" />

const meta = {
  args: {
    children: CONTENT,
  },
  component: Card,
  title: 'Components/Card',
} satisfies Meta<typeof Card>

type Story = StoryObj<typeof meta>

// Its own story because it is a composition rather than a variant: an outlined
// card with no padding of its own, holding rows separated by rules, which is
// the design's bordered list container.
const BorderedList: Story = {
  render: () => (
    <div {...stylex.props(styles.list)}>
      <Card padding="none" variant="outlined">
        <List />
      </Card>
    </div>
  ),
}

const Default: Story = {
  decorators: [Wide],
}

// Its own story because it is a different element — a button rather than a
// div — with focus and ripple behaviour a snapshot cannot show. One card per
// variant: a hover lays `ink` at 8% over each, Tab rings each in Kanso's
// focus ring, and the flat card's border is drawn in `outline`, its
// control's boundary.
const Interactive: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      <Card interactive variant="elevated">
        {CONTENT}
      </Card>
      <Card interactive variant="outlined">
        {CONTENT}
      </Card>
    </div>
  ),
}

// A third element again, and the only place the anchor's own behaviour can be
// exercised: tabbing to it, the status bar showing where it goes, the browser
// menu on a right-click. `render` takes an element rather than a string, so
// none of that is reachable through the controls panel either.
// A static card, an interactive one and a link card in one row, stretched to
// the tallest, which is the static card holding a longer supporting line.
// Each draws its content at the top, under its padding, whichever element it
// is.
const Stretched: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      <Card>
        <div {...stylex.props(styles.stack)}>
          <Text variant="titleMedium">Headline</Text>
          <Text tone="muted" variant="bodySmall">
            A supporting line long enough to take more lines than the others
          </Text>
        </div>
      </Card>
      <Card interactive>{CONTENT}</Card>
      <Card interactive render={EXAMPLE_LINK}>
        {CONTENT}
      </Card>
    </div>
  ),
}

// Kanso's disabled state for each variant: the container at 12% of `ink`,
// the flat card's border at 12%, the content at 38%, and the default card
// flat. Each takes no press and no focus.
const Disabled: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      <Card interactive isDisabled variant="elevated">
        {CONTENT}
      </Card>
      <Card interactive isDisabled variant="outlined">
        {CONTENT}
      </Card>
    </div>
  ),
}

const Link: Story = {
  args: {
    interactive: true,
    render: EXAMPLE_LINK,
  },
  decorators: [Wide],
}

// Kanso's two cards side by side: the default card, lifted by `shadow-1`,
// and the flat card, with a hairline in place of the shadow.
const Variants: Story = {
  render: () => (
    <div {...stylex.props(styles.row)}>
      <Card variant="elevated">{CONTENT}</Card>
      <Card variant="outlined">{CONTENT}</Card>
    </div>
  ),
}

export {
  BorderedList,
  Default,
  Disabled,
  Interactive,
  Link,
  Stretched,
  Variants,
}

export default meta
