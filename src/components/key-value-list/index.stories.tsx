import type { Meta, StoryObj } from '@storybook/react-vite'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'

import KeyValueList from '.'
import { docsFrameWidth } from '../../../.storybook/decorators'
import { ThemeScope } from '../../theme-scope'
import Tag from '../tag'

const styles = stylex.create({
  frame: {
    inlineSize: '100%',
    maxInlineSize: '560px',
  },
  narrow: {
    inlineSize: '240px',
  },
})

// An access token's details: what it may do, when it expires, with a Tag
// saying it is soon, and when it was last used.
const TOKEN = [
  { label: 'Access', value: 'Read and change' },
  { label: 'Scopes', value: 'Projects, files' },
  { isFigure: true, label: 'Created', value: '2026-11-14' },
  {
    isFigure: true,
    label: 'Expires',
    tag: <Tag tone="caution">Expires in 9 days</Tag>,
    value: '2026-12-14',
  },
  { label: 'Last used', value: 'Today, 2:05 pm' },
]

// A build's details: figures in the mono face, and an identifier with a Copy
// button at its end.
const BUILD = [
  { isFigure: true, label: 'Version', value: '2.8.1' },
  { isFigure: true, label: 'Build', value: '0142' },
  { label: 'Licence', value: 'MIT' },
  {
    copyValue: 'b7e1c04f9a2d',
    isFigure: true,
    label: 'Commit',
    value: 'b7e1c04f9a2d',
  },
]

// What a reader's text-only zoom does to the list's words: the label role's
// size it sets them in, and the figure role, at twice their size. Its
// lengths stay as they are, as a text zoom leaves them.
const LARGER_TEXT = {
  '--kui-typography-t-figure-small-line-height': '36px',
  '--kui-typography-t-figure-small-size': '26px',
  '--kui-typography-t-label-line-height': '36px',
  '--kui-typography-t-label-size': '26px',
}

const meta = {
  args: {
    'aria-label': 'Token details',
    items: TOKEN,
  },
  component: KeyValueList,
  decorators: [
    (Story) => (
      <div {...stylex.props(styles.frame)}>
        <Story />
      </div>
    ),
  ],
  title: 'Components/KeyValueList',
} satisfies Meta<typeof KeyValueList>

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
    docs: { story: { height: '320px', inline: false } },
  },
} satisfies Partial<Story>

// A token's details, each label beside its value: the labels in ink-muted
// in a column of their own, the dates in the mono figure style, and a
// caution Tag after the expiry date, the two wrapping together.
const Default: Story = {}

// A build's details: the version, the build and the commit as figures, and
// a Copy button at the commit's end, named "Copy Commit".
const FiguresAndCopy: Story = {
  args: { 'aria-label': 'Build details', items: BUILD },
}

// The same details at a phone's width, where the labels still sit beside
// their values.
const OnAPhone: Story = {
  ...PHONE,
}

// In a card narrower than the breakpoint: each label above its value, with
// more room between the pairs.
const Narrow: Story = {
  render: (args) => (
    <div {...stylex.props(styles.narrow)}>
      <KeyValueList {...args} />
    </div>
  ),
}

// A build's details narrower than the breakpoint: each label above its
// value, and the Copy button at the end of the commit's own line.
const NarrowWithCopy: Story = {
  args: { 'aria-label': 'Build details', items: BUILD },
  render: (args) => (
    <div {...stylex.props(styles.narrow)}>
      <KeyValueList {...args} />
    </div>
  ),
}

// Under the sample product colour. The list draws in ink and ink-muted, so
// the colour reaches only the Copy button's text. Inside a `ThemeScope`, so
// it follows the light and dark modes as a product's pages do.
const ProductColour: Story = {
  args: { 'aria-label': 'Build details', items: BUILD },
  render: (args) => (
    <ThemeScope productTheme={demoProductThemes.violet.productTheme}>
      <KeyValueList {...args} />
    </ThemeScope>
  ),
}

// The words at twice their size at a phone's width, as a reader's text zoom
// draws them. The list measures its breakpoint in its own text, so it stacks
// each label above its value rather than squeezing the values into what the
// label column leaves.
const LargerText: Story = {
  ...PHONE,
  render: (args) => (
    <ThemeScope theme={LARGER_TEXT}>
      <KeyValueList {...args} />
    </ThemeScope>
  ),
}

// German's long labels at a phone's width. The label column grows to the
// widest of them up to 40% of the list, and a label wider than that wraps
// rather than being cut short. The dark snapshot is off, since what it shows
// is the layout.
const LongWords: Story = {
  ...PHONE,
  args: {
    'aria-label': 'Token-Details',
    items: [
      { label: 'Zugriff', value: 'Lesen und ändern' },
      { label: 'Berechtigungsbereiche', value: 'Projekte, Dateien' },
      { isFigure: true, label: 'Läuft ab', value: '14.12.2026' },
      { label: 'Zuletzt verwendet', value: 'Heute, 14:05' },
    ],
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

// Under a right-to-left locale: the labels at the right, and the Copy button
// at the left end of its value. Pinned through `globals`, which the toolbar
// cannot override, and framed on the Overview page, since the locale's
// direction lands on the document and would turn every story there over with
// it. The dark snapshot is off, since none of it depends on the theme.
const RightToLeft: Story = {
  args: {
    'aria-label': 'تفاصيل الإصدار',
    items: [
      { isFigure: true, label: 'الإصدار', value: '2.8.1' },
      { label: 'الترخيص', value: 'MIT' },
      {
        copyValue: 'b7e1c04f9a2d',
        isFigure: true,
        label: 'الإيداع',
        value: 'b7e1c04f9a2d',
      },
    ],
  },
  globals: { locale: 'ar-EG' },
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
    docs: { story: { height: '200px', inline: false } },
  },
}

export {
  Default,
  FiguresAndCopy,
  LargerText,
  LongWords,
  Narrow,
  NarrowWithCopy,
  OnAPhone,
  ProductColour,
  RightToLeft,
}

export default meta
