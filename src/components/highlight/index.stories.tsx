// A result's slots take nodes, so a Highlight passed to them is this
// component's use rather than a misuse of the slot, and each depends on the
// row's own text, so there is nothing to hoist.
// oxlint-disable react-perf/jsx-no-jsx-as-prop

import type { Meta, StoryObj } from '@storybook/react-vite'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'

import Highlight from '.'
import { docsFrameWidth } from '../../../.storybook/decorators'
import { ThemeScope } from '../../theme-scope'
import { spacing } from '../../tokens/design.tokens.stylex'
import ListItem from '../list-item'
import Text from '../text'

const styles = stylex.create({
  rows: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.sm,
    inlineSize: '100%',
    maxInlineSize: '480px',
  },
})

const meta = {
  args: {
    children: 'Open the reading plan before the next session',
    query: 'plan',
  },
  component: Highlight,
  render: (args) => (
    <Text block variant="bodyLarge">
      <Highlight {...args} />
    </Text>
  ),
  title: 'Components/Highlight',
} satisfies Meta<typeof Highlight>

type Story = StoryObj<typeof meta>

// The results of one search, each title and its line under it marked where
// the typed term falls. Shared by the stories that show a list.
const RESULTS = [
  ['Reading plan', 'Supporting line of the plan · next'],
  ['Plan the build', 'First item · done'],
  ['Session notes', 'A planned session · next'],
] as const

function Results({ query }: { query: string }) {
  return (
    <div {...stylex.props(styles.rows)}>
      {RESULTS.map(([title, supporting]) => (
        <ListItem
          key={title}
          supporting={<Highlight query={query}>{supporting}</Highlight>}
        >
          <Highlight query={query}>{title}</Highlight>
        </ListItem>
      ))}
    </div>
  )
}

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
    docs: { story: { height: '320px', inline: false } },
  },
} satisfies Partial<Story>

// The term marked in a line of text: the soft accent fill, its text on it,
// and a thin underline, at the weight of the words around it.
const Default: Story = {}

// Case and accents are ignored through the locale: "cafe" marks "Café", and
// every term of the query is marked wherever it falls.
const CaseAndAccents: Story = {
  args: {
    children: 'Café session, then the CAFE plan',
    query: 'cafe plan',
  },
}

// Search results: each row's title and the line under it marked.
const InResults: Story = {
  render: (args) => <Results query={args.query} />,
}

// The same results at a phone's width, where a title that wraps carries its
// mark onto the next line.
const OnAPhone: Story = {
  ...PHONE,
  render: (args) => <Results query={args.query} />,
}

// Under the sample product colour, which the mark's soft fill and its text
// follow. Inside a `ThemeScope`, so it follows the light and dark modes as a
// product's pages do.
const ProductColour: Story = {
  render: (args) => (
    <ThemeScope productTheme={demoProductThemes.violet.productTheme}>
      <Results query={args.query} />
    </ThemeScope>
  ),
}

// German's long compound words at a phone's width: each term is marked
// inside the word it falls in, the rest of the word left plain, and the
// words wrap whole onto lines of their own. The dark snapshot is off, since
// what it shows is the wrapping.
const LongWords: Story = {
  ...PHONE,
  args: {
    children:
      'Dokumentationsverwaltungsbereich und Benutzeroberflächengestaltungsrichtlinien',
    query: 'verwaltung gestaltung',
  },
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
}

// Under a right-to-left locale, with Arabic text and an Arabic term. Pinned
// through `globals`, which the toolbar cannot override, and framed on the
// Overview page, since the locale's direction lands on the document and
// would turn every story there over with it. The dark snapshot is off, since
// none of it depends on the theme.
const RightToLeft: Story = {
  args: {
    children: 'خطة القراءة قبل الجلسة التالية',
    query: 'القراءة',
  },
  globals: { locale: 'ar-EG' },
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
    docs: { story: { height: '160px', inline: false } },
  },
}

export {
  CaseAndAccents,
  Default,
  InResults,
  LongWords,
  OnAPhone,
  ProductColour,
  RightToLeft,
}

export default meta
