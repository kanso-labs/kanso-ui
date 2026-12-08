import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'
import { expect, waitFor } from 'storybook/test'

import Button from '.'
import { rippleStyles } from '../../styles/ripple'
import { spacing } from '../../tokens/design.tokens.stylex'
import Text from '../text'

// The classes StyleX generates for the pressed state are the observable signal
// that the hook considers itself pressed, without reaching into React.
const pressedClassNames = (stylex.props(rippleStyles.pressed).className ?? '')
  .split(' ')
  .filter(Boolean)

function isPressed(button: HTMLElement) {
  const span = button.querySelector('span[aria-hidden="true"] > span')
  if (!span) {
    return false
  }
  // The length check matters: `[].every()` is vacuously true, so an empty
  // class list would report "pressed" unconditionally.
  return (
    pressedClassNames.length > 0 &&
    pressedClassNames.every((className) => span.classList.contains(className))
  )
}

const styles = stylex.create({
  // Narrower than the long label on one line, so it wraps.
  // A column that stretches what it holds, as a form's footer or a sheet's
  // actions do.
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoLg,
    inlineSize: '240px',
    maxInlineSize: '100%',
  },
  inline: {
    alignItems: 'flex-end',
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacing.kansoLg,
  },
  narrow: {
    alignItems: 'flex-start',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoLg,
    inlineSize: '240px',
    maxInlineSize: '100%',
  },
  // One size's pair, the filled button over the outlined one, each at its
  // own width so the two ends can be compared.
  pair: {
    alignItems: 'flex-start',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoSm,
  },
  // Disabled buttons over the line that says why.
  withReason: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoSm,
  },
})

// A cloud struck through, the shape of Material Symbols' `cloud_off`, drawn
// as PlusIcon is.
function CloudOffIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="1em"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width="1em"
    >
      <path d="M7 18h10.5a3.5 3.5 0 0 0 1.6-6.6A6 6 0 0 0 9.2 7.4M5.6 9.6A4.3 4.3 0 0 0 7 18" />
      <path d="M3 3l18 18" />
    </svg>
  )
}

// A plain shape rather than an icon set, so the stories show the button
// alone. Drawn `1em` square in `currentColor`, as the README asks of every
// icon, so it takes the size and colour the button's slot sets.
function PlusIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="1em"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width="1em"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

// Hoisted so it is one stable element per render, which is what react-perf's
// no-jsx-as-prop is after.
const CLOUD_OFF = <CloudOffIcon />

const PLUS = <PlusIcon />

const SIZES = ['xs', 'md', 'lg'] as const

// The default first, then Kanso's highlight, then by how much weight each
// pulls, with the destructive one last, rather than the order the type
// spells them in. `elevated` is deprecated and left out.
const VARIANTS = [
  'filled',
  'accent',
  'tonal',
  'outlined',
  'text',
  'critical',
] as const

// The variants a toggle takes, each shown off and on.
const TOGGLE_VARIANTS = ['filled', 'tonal', 'outlined'] as const

const meta = {
  args: {
    children: 'Button',
  },
  argTypes: {
    variant: { options: [...VARIANTS, 'elevated'] },
  },
  component: Button,
  title: 'Actions/Button',
} satisfies Meta<typeof Button>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// One full press against real timers and real animations. index.test.tsx stubs
// both the clock and the Web Animations API, so it proves the state machine but
// not that the two work together — this story is where that gets proven, and it
// is deliberately the only copy of that check. It also happens to be the sole
// interaction the Storybook Testing widget can attribute to useRipple, since
// that widget runs this project alone and never the unit tests.
//
// So it is a test rather than documentation, and is kept out of the sidebar to
// stay one: `!dev` subtracts the tag the sidebar filters on, leaving `test`
// untouched, so the story still runs under `npm test` and still counts toward
// the widget's percentage. Hidden, not removed — it stays in the index and is
// still reachable by URL, which is also why Chromatic needs telling separately.
// It skips this one because the ripple is mid-animation for most of the play
// function, so a snapshot would diff against itself. Default already covers
// the filled button visually.
const Pressed: Story = {
  parameters: {
    chromatic: { disableSnapshot: true },
  },
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button')

    // Held rather than clicked: while the press is down the hook has no timer
    // running that could clear `pressed`, so the first assertion can't race a
    // release that already happened. The state machine's own edges — touch
    // delay, cancel, context menu, non-primary pointers — stay in
    // index.test.tsx, where the clock can be controlled.
    await userEvent.pointer({ keys: '[MouseLeft>]', target: button })
    await waitFor(
      async () => {
        await expect(isPressed(button)).toBe(true)
      },
      { timeout: 2000 },
    )

    await userEvent.pointer({ keys: '[/MouseLeft]', target: button })
    await waitFor(
      async () => {
        await expect(isPressed(button)).toBe(false)
      },
      { timeout: 2000 },
    )
  },
  tags: ['!autodocs', '!dev'],
}

// The label is kept in the flow while the ring shows, so the button stays
// the width it was.
const Pending: Story = {
  args: {
    children: 'Label',
    isPending: true,
  },
}

// Its own story because it takes a narrow container as well as a long label: a
// label too long for the row wraps, as a translation often does at a phone's
// width, and the container grows to hold every line rather than keeping its
// height. A label on one line still draws the size's own height, and a single
// word wider than the room breaks inside itself rather than widening it.
const LongLabels: Story = {
  render: () => (
    <div {...stylex.props(styles.narrow)}>
      <Button variant="filled">
        A label long enough that it wraps onto more lines than one
      </Button>
      <Button variant="filled">Unterstützungszeilenüberschrift</Button>
      <Button variant="tonal">
        A label long enough that it wraps onto more lines than one
      </Button>
      <Button variant="outlined">
        A label long enough that it wraps onto more lines than one
      </Button>
    </div>
  ),
}

// Its own story because a button is often wider than its label: stretched by
// a column, as here, or given a width. The label sits in the middle either
// way, and a link wraps its lines centred, as the button form does.
const FullWidth: Story = {
  render: () => (
    <div {...stylex.props(styles.column)}>
      <Button variant="filled">Label</Button>
      <Button href="#label" variant="outlined">
        A label long enough that it wraps onto more lines than one
      </Button>
    </div>
  ),
}

// A filled button over an outlined one with the same label at each size,
// which come out one width: the outlined edge is drawn inside the padding
// rather than beside it, so a row or a group mixing the two lines up.
const OutlinedBesideFilled: Story = {
  render: () => (
    <div {...stylex.props(styles.inline)}>
      {SIZES.map((size) => (
        <div key={size} {...stylex.props(styles.pair)}>
          <Button size={size} variant="filled">
            Label
          </Button>
          <Button size={size} variant="outlined">
            Label
          </Button>
        </div>
      ))}
    </div>
  ),
}

// Each toggle off and then on. Selecting one changes its container and
// trades the pill for the square corner: filled and outlined fill ink, and
// tonal lifts to the surface inside an ink edge.
const Toggle: Story = {
  render: () => (
    <div {...stylex.props(styles.inline)}>
      {TOGGLE_VARIANTS.map((variant) => (
        <div key={variant} {...stylex.props(styles.pair)}>
          <Button defaultSelected={false} variant={variant}>
            Label
          </Button>
          <Button defaultSelected variant={variant}>
            Label
          </Button>
        </div>
      ))}
    </div>
  ),
}

const Square: Story = {
  args: { shape: 'square' },
}

// Every variant at rest: ink, the product's accent, a container, an edge, a
// label alone, and the destructive red.
const Variants: Story = {
  render: () => (
    <div {...stylex.props(styles.inline)}>
      {VARIANTS.map((variant) => (
        <Button key={variant} variant={variant}>
          Label
        </Button>
      ))}
    </div>
  ),
}

// Every variant disabled, then a selected toggle, with the reason they are
// disabled beside them: Kanso's Button page asks for one, since a disabled
// button that does not say why leaves a reader nothing to do. Each button
// names the reason as its description, so a screen reader announces it with
// the button. Disabled is Kanso's one look for every variant, ink at 12%
// behind a label at 38%. The toggle keeps the tight corner it takes once
// selected, which is how its state still reads.
const Disabled: Story = {
  render: () => (
    <div {...stylex.props(styles.withReason)}>
      <div {...stylex.props(styles.inline)}>
        {VARIANTS.map((variant) => (
          <Button
            aria-describedby="disabled-reason"
            isDisabled
            key={variant}
            variant={variant}
          >
            Save
          </Button>
        ))}
        <Button
          aria-describedby="disabled-reason"
          defaultSelected
          isDisabled
          variant="tonal"
        >
          Save
        </Button>
      </div>
      <Text id="disabled-reason" tone="muted">
        Add a title to save
      </Text>
    </div>
  ),
}

// The three sizes, 32px to 56px, round over square, each at its own height,
// padding, type and corner.
// Unavailable rather than disabled: each button says why after its label,
// stays in the tab order and is read with the reason as its description, and
// takes no press. One look for every variant, over no fill inside a dashed
// edge, so the state does not rest on colour; the first carries a glyph, as
// an action that needs a connection does.
const Unavailable: Story = {
  render: () => (
    <div {...stylex.props(styles.inline)}>
      <Button icon={CLOUD_OFF} unavailableReason="Needs a connection">
        Search
      </Button>
      {VARIANTS.map((variant) => (
        <Button
          key={variant}
          unavailableReason="Needs a connection"
          variant={variant}
        >
          Save
        </Button>
      ))}
    </div>
  ),
}

const Sizes: Story = {
  render: () => (
    <div {...stylex.props(styles.inline)}>
      {SIZES.map((size) => (
        <div key={size} {...stylex.props(styles.pair)}>
          <Button size={size}>Label</Button>
          <Button shape="square" size={size}>
            Label
          </Button>
        </div>
      ))}
    </div>
  ),
}

// Given `href`, the button is React Aria's `Link`: an `<a>` drawn the same
// way, which a reader can open in a new tab as they would any link.
const Link: Story = {
  args: { href: '#label' },
}

// An icon before the label at each of the three sizes: Kanso's 20px, and
// 24px at `lg`, with the size's gap before the label.
const WithIcon: Story = {
  render: (args) => (
    <div {...stylex.props(styles.inline)}>
      {SIZES.map((size) => (
        <Button {...args} icon={PLUS} key={size} size={size} />
      ))}
    </div>
  ),
}

export {
  Default,
  Disabled,
  FullWidth,
  Link,
  LongLabels,
  OutlinedBesideFilled,
  Pending,
  Pressed,
  Sizes,
  Square,
  Toggle,
  Unavailable,
  Variants,
  WithIcon,
}

export default meta
