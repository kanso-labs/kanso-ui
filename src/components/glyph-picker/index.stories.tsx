import type { Meta, StoryObj } from '@storybook/react-vite'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'

import GlyphPicker from '.'
import { docsFrameWidth } from '../../../.storybook/decorators'
import { ThemeScope } from '../../theme-scope'
import { spacing, typography } from '../../tokens/design.tokens.stylex'

const styles = stylex.create({
  heading: {
    fontFamily: typography.fontFamilyBrand,
    fontSize: typography.titleMediumSize,
    margin: 0,
    overflowWrap: 'anywhere',
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.sm,
  },
})

// The glyphs the stories choose between, each an SVG sized in `em`, so the
// cell's 24px reaches it.
const PATHS = {
  bell: 'M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zm-2 15a2 2 0 0 0 4 0z',
  book: 'M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5zm14 0h-4a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h4z',
  flag: 'M5 3h2v18H5zm3 1h10l-2 4 2 4H8z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  leaf: 'M5 19C5 10 10 5 20 4c-1 10-6 15-15 15zm0 0 8-8',
  moon: 'M15 3a9 9 0 1 0 6 15A8 8 0 0 1 15 3z',
  star: 'm12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v3h-2zm0 19h2v3h-2zM1 11h3v2H1zm19 0h3v2h-3z',
} as const

const GLYPHS: ReadonlyArray<readonly [keyof typeof PATHS, string]> = [
  ['book', 'Book'],
  ['flag', 'Flag'],
  ['star', 'Star'],
  ['leaf', 'Leaf'],
  ['bell', 'Bell'],
  ['heart', 'Heart'],
  ['sun', 'Sun'],
  ['moon', 'Moon'],
]

function Glyph({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg fill="currentColor" height="1em" viewBox="0 0 24 24" width="1em">
      <path d={PATHS[name]} />
    </svg>
  )
}

const ITEMS = GLYPHS.map(([value, label]) => (
  <GlyphPicker.Item key={value} label={label} value={value}>
    <Glyph name={value} />
  </GlyphPicker.Item>
))

const meta = {
  args: {
    'aria-label': 'Glyph',
    children: ITEMS,
    defaultValue: 'book',
  },
  component: GlyphPicker,
  subcomponents: { 'GlyphPicker.Item': GlyphPicker.Item },
  title: 'Components/GlyphPicker',
} satisfies Meta<typeof GlyphPicker>

type Story = StoryObj<typeof meta>

// A phone's width. Sizes the frame in Storybook itself, and tells Chromatic
// the width through its modes, keeping the project's two mode names — see
// sheet/index.stories.tsx. The Overview page draws it in a frame of its own,
// narrowed to the same width.
const PHONE = {
  decorators: [docsFrameWidth('375px')],
  globals: { viewport: { isRotated: false, value: 'mobile1' } },
  parameters: {
    chromatic: {
      modes: {
        dark: { theme: 'dark', viewport: { height: 700, width: 375 } },
        light: { theme: 'light', viewport: { height: 700, width: 375 } },
      },
    },
    docs: { story: { height: '240px', inline: false } },
  },
} satisfies Partial<Story>

// Eight glyphs with the first chosen: the ring inside its edge is the
// choice, and nothing else about the cell changes.
const Default: Story = {}

// Two cells that cannot be chosen, faded, which the arrow keys pass over.
const Disabled: Story = {
  args: {
    children: GLYPHS.map(([value, label]) => (
      <GlyphPicker.Item
        isDisabled={value === 'leaf' || value === 'moon'}
        key={value}
        label={label}
        value={value}
      >
        <Glyph name={value} />
      </GlyphPicker.Item>
    )),
  },
}

// The same glyphs at a phone's width, where they wrap into rows and Up and
// Down keep the column.
const OnAPhone: Story = {
  ...PHONE,
}

// Under the sample product colour, which reaches the focus ring alone: the
// glyphs and the choice ring are ink. Inside a `ThemeScope`, so it follows
// the light and dark modes as a product's pages do.
const ProductColour: Story = {
  render: (args) => (
    <ThemeScope productTheme={demoProductThemes.violet.productTheme}>
      <GlyphPicker {...args} />
    </ThemeScope>
  ),
}

// The picker draws no words of its own, so a long German heading names it
// here, through `aria-labelledby`, at a phone's width: the heading wraps and
// the cells keep their size. The dark snapshot is off, since what it shows
// is the wrapping.
const LongWords: Story = {
  ...PHONE,
  args: { 'aria-label': undefined, 'aria-labelledby': 'long-words-heading' },
  globals: { ...PHONE.globals, locale: 'de-DE' },
  parameters: {
    ...PHONE.parameters,
    chromatic: {
      modes: {
        dark: { disable: true },
        light: PHONE.parameters.chromatic.modes.light,
      },
    },
  },
  render: (args) => (
    <div {...stylex.props(styles.stack)}>
      <h2 id="long-words-heading" {...stylex.props(styles.heading)}>
        Benutzeroberflächengestaltungsrichtlinienzeichen
      </h2>
      <GlyphPicker {...args} />
    </div>
  ),
}

// Under a right-to-left locale: the rows run from the right, and Left and
// Right follow what is drawn. Pinned through `globals`, which the toolbar
// cannot override, and framed on the Overview page, since the locale's
// direction lands on the document and would turn every story there over with
// it. The dark snapshot is off, since none of it depends on the theme.
const RightToLeft: Story = {
  globals: { locale: 'ar-EG' },
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
    docs: { story: { height: '160px', inline: false } },
  },
}

export { Default, Disabled, LongWords, OnAPhone, ProductColour, RightToLeft }

export default meta
