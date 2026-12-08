import type { Meta, StoryObj } from '@storybook/react-vite'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'

import type { StatusMarkSize } from '.'

import StatusMark from '.'
import { ThemeScope } from '../../theme-scope'
import { colors, spacing, typography } from '../../tokens/design.tokens.stylex'

const styles = stylex.create({
  column: {
    alignItems: 'flex-start',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoMd,
  },
  // One column for the state's name, then one per shape.
  grid: {
    alignItems: 'center',
    color: colors.inkMuted,
    columnGap: spacing.kansoLg,
    display: 'grid',
    fontFamily: typography.fontFamilyPlain,
    fontSize: typography.tLabelSize,
    gridTemplateColumns: 'auto repeat(4, minmax(48px, auto))',
    justifyItems: 'center',
    lineHeight: typography.tLabelLineHeight,
    rowGap: spacing.kansoMd,
  },
  heading: {
    justifySelf: 'start',
  },
  icon: {
    blockSize: '1em',
    inlineSize: '1em',
  },
  sizes: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacing.kansoXl,
  },
})

const SHAPES = ['circle', 'pill', 'diamond', 'square'] as const

const STATES = [
  'done',
  'next',
  'now',
  'late',
  'missed',
  'skipped',
  'caution',
] as const

// A plain glyph standing for a product's own icon, drawn `1em` square in
// `currentColor` as every icon slot takes one.
function FlagIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d="M5 21V4h9l.4 2H20v10h-7l-.4-2H7v7z" />
    </svg>
  )
}

const FLAG = <FlagIcon />

// Every shape in every state at one size, the state named at the start of
// each row and the shape at the head of each column.
function Grid({ size }: { size: StatusMarkSize }) {
  return (
    <div {...stylex.props(styles.grid)}>
      <span>{size}</span>
      {SHAPES.map((shape) => (
        <span key={shape}>{shape}</span>
      ))}
      {STATES.map((state) =>
        [
          <span key={state} {...stylex.props(styles.heading)}>
            {state}
          </span>,
        ].concat(
          SHAPES.map((shape) => (
            <StatusMark
              key={`${state}-${shape}`}
              shape={shape}
              size={size}
              state={state}
            />
          )),
        ),
      )}
    </div>
  )
}

function Grids() {
  return (
    <div {...stylex.props(styles.sizes)}>
      <Grid size="md" />
      <Grid size="xl" />
    </div>
  )
}

const meta = {
  args: {
    children: 'First item · done',
  },
  component: StatusMark,
  title: 'Components/StatusMark',
} satisfies Meta<typeof StatusMark>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// The shape is the kind of thing: a product maps its own four kinds to
// these and keeps the mapping everywhere.
const Shapes: Story = {
  render: () => (
    <div {...stylex.props(styles.column)}>
      <StatusMark shape="circle">First item</StatusMark>
      <StatusMark shape="pill">Second item</StatusMark>
      <StatusMark shape="diamond">Third item</StatusMark>
      <StatusMark shape="square">Fourth item</StatusMark>
    </div>
  ),
}

// Each state, said in the label in words as well: done, now and caution
// differ in colour alone, and late, missed and skipped are told by their
// pattern, slash and bar.
const States: Story = {
  render: () => (
    <div {...stylex.props(styles.column)}>
      <StatusMark state="done">First item · done</StatusMark>
      <StatusMark state="next">Second item · next</StatusMark>
      <StatusMark state="now">Third item · now</StatusMark>
      <StatusMark state="late">Fourth item · late</StatusMark>
      <StatusMark state="missed">Fifth item · missed</StatusMark>
      <StatusMark state="skipped">Sixth item · skipped</StatusMark>
      <StatusMark state="caution">Seventh item · needs attention</StatusMark>
    </div>
  ),
}

// Every shape in every state at the default size and at `xl`, the 24px mark
// that holds a glyph: a check for done, a cross for missed and a minus for
// skipped. Any shape takes any state.
const AllStates: Story = {
  render: () => <Grids />,
}

// The same marks under the sample product colour, which only `now` takes.
// Inside a `ThemeScope` rather than pinned through the toolbar, so it
// follows the light and dark modes as a product's pages do.
const ProductColour: Story = {
  render: () => (
    <ThemeScope productTheme={demoProductThemes.violet.productTheme}>
      <Grids />
    </ThemeScope>
  ),
}

// The large marks with a product's own glyph, in place of each state's: in
// the state's glyph colour, at 16px in a circle or a square, 14 in a pill
// and 12 in a diamond, upright in it. A late mark draws none, since its
// hatch leaves no room.
const OwnGlyph: Story = {
  render: () => (
    <div {...stylex.props(styles.column)}>
      <StatusMark glyph={FLAG} size="xl" state="done">
        First item · done
      </StatusMark>
      <StatusMark glyph={FLAG} shape="square" size="xl" state="next">
        Second item · next
      </StatusMark>
      <StatusMark glyph={FLAG} shape="pill" size="xl" state="now">
        Third item · now
      </StatusMark>
      <StatusMark glyph={FLAG} shape="diamond" size="xl" state="caution">
        Fourth item · needs attention
      </StatusMark>
      <StatusMark glyph={null} shape="square" size="xl" state="missed">
        Fifth item · missed, without a glyph
      </StatusMark>
    </div>
  ),
}

// The legend size, for a key or an empty state.
const Large: Story = {
  render: () => (
    <div {...stylex.props(styles.column)}>
      <StatusMark shape="circle" size="lg" state="now">
        First item · now
      </StatusMark>
      <StatusMark shape="pill" size="lg" state="next">
        Second item · next
      </StatusMark>
      <StatusMark shape="diamond" size="lg" state="late">
        Third item · late
      </StatusMark>
      <StatusMark shape="square" size="lg">
        Fourth item · done
      </StatusMark>
    </div>
  ),
}

// Right to left, under Arabic: the mark moves to the inline start, on the
// right, and does not mirror — the missed slash still runs from the top
// right to the bottom left, and the glyphs face as they do in English.
// Pinned through `globals`, which the toolbar cannot override, and framed on
// the Overview page, since the locale's direction lands on the document.
const RightToLeft: Story = {
  globals: { locale: 'ar-EG' },
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
    docs: { story: { height: '360px', inline: false } },
  },
  render: () => (
    <div {...stylex.props(styles.column)}>
      <StatusMark shape="square" state="missed">
        First item · missed
      </StatusMark>
      <StatusMark shape="pill" state="skipped">
        Second item · skipped
      </StatusMark>
      <StatusMark state="late">Third item · late</StatusMark>
      <StatusMark size="xl">Fourth item · done</StatusMark>
      <StatusMark shape="square" size="xl" state="missed">
        Fifth item · missed
      </StatusMark>
      <StatusMark shape="pill" size="xl" state="skipped">
        Sixth item · skipped
      </StatusMark>
    </div>
  ),
}

export {
  AllStates,
  Default,
  Large,
  OwnGlyph,
  ProductColour,
  RightToLeft,
  Shapes,
  States,
}

export default meta
