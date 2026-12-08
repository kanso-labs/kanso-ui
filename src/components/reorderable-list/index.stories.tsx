import type { Meta, StoryObj } from '@storybook/react-vite'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'
import { useCallback, useState } from 'react'
import { expect, fn } from 'storybook/test'

import type { ReorderableListItem, ReorderableListProps } from '.'

import ReorderableList from '.'
import { docsFrameWidth } from '../../../.storybook/decorators'
import {
  CalendarGlyph,
  ClockGlyph,
  KeyboardGlyph,
  PersonGlyph,
  SearchGlyph,
} from '../../glyphs'
import { ThemeScope } from '../../theme-scope'

const styles = stylex.create({
  frame: {
    inlineSize: '100%',
    maxInlineSize: '560px',
  },
  glyph: {
    blockSize: '24px',
    inlineSize: '24px',
  },
})

// Five rows with a glyph each, the order a reader puts them in.
const ROWS: readonly ReorderableListItem[] = [
  {
    id: 'first',
    label: 'First item',
    leading: <CalendarGlyph {...stylex.props(styles.glyph)} />,
  },
  {
    id: 'second',
    label: 'Second item',
    leading: <ClockGlyph {...stylex.props(styles.glyph)} />,
  },
  {
    id: 'third',
    label: 'Third item',
    leading: <SearchGlyph {...stylex.props(styles.glyph)} />,
  },
  {
    id: 'fourth',
    label: 'Fourth item',
    leading: <PersonGlyph {...stylex.props(styles.glyph)} />,
  },
  {
    id: 'fifth',
    label: 'Fifth item',
    leading: <KeyboardGlyph {...stylex.props(styles.glyph)} />,
  },
]

// German's long compound words, as a row's name and the words around it.
const LONG_ROWS: readonly ReorderableListItem[] = [
  { id: 'first', label: 'Benachrichtigungseinstellungen' },
  { id: 'second', label: 'Kalenderfreigabeberechtigungen' },
  { id: 'third', label: 'Datenschutzvoreinstellungen' },
]

// Arabic names, for the right-to-left story.
const ARABIC_ROWS: readonly ReorderableListItem[] = [
  { id: 'first', label: 'العنصر الأول' },
  { id: 'second', label: 'العنصر الثاني' },
  { id: 'third', label: 'العنصر الثالث' },
]

// What a reader's text-only zoom does to the list's words: the three type
// roles it sets them in at twice their size, its lengths as they were.
const LARGER_TEXT = {
  '--kui-typography-t-body-small-line-height': '40px',
  '--kui-typography-t-body-small-size': '28px',
  '--kui-typography-t-body-strong-line-height': '44px',
  '--kui-typography-t-body-strong-size': '32px',
  '--kui-typography-t-label-line-height': '36px',
  '--kui-typography-t-label-size': '26px',
}

/**
 * The list as a product holds it: its own order, which each move changes.
 * The story's `items` are where it starts.
 */
function Ordered({ onMove: report, ...props }: ReorderableListProps) {
  const [items, setItems] = useState(props.items)
  const onMove = useCallback<ReorderableListProps['onMove']>(
    (move) => {
      setItems((current) => {
        const byId = new Map(current.map((item) => [item.id, item]))
        return move.keys.flatMap((key) => byId.get(key) ?? [])
      })
      report(move)
    },
    [report],
  )
  return <ReorderableList {...props} items={items} onMove={onMove} />
}

const meta = {
  args: {
    'aria-label': 'Order',
    items: ROWS,
    onMove: fn(),
  },
  component: ReorderableList,
  decorators: [
    (Story) => (
      <div {...stylex.props(styles.frame)}>
        <Story />
      </div>
    ),
  ],
  render: (args) => <Ordered {...args} />,
  title: 'Components/ReorderableList',
} satisfies Meta<typeof ReorderableList>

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
    docs: { story: { height: '480px', inline: false } },
  },
} satisfies Partial<Story>

// Five rows, each with its handle, its glyph, its name and its place, and
// the up and down arrows. The first row's up and the last row's down are
// disabled. Drag a handle, press an arrow, or focus a handle and press Space.
const Default: Story = {}

// A row picked up from the keyboard and moved a place: on the surface, with
// its outline and shadow, reaching past the list either side, its place
// reading "3 of 5 · moving", and the status line under the list saying
// where it is and how to drop it.
const Lifted: Story = {
  parameters: {
    docs: { story: { height: '480px', inline: false } },
  },
  play: async ({ canvas, userEvent }) => {
    const handle = canvas.getByRole('button', {
      name: 'Drag to reorder Second item',
    })
    handle.focus()
    await userEvent.keyboard(' ')
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Moving Second item: now 3 of 5.',
    )
  },
}

// The same rows at a phone's width.
const OnAPhone: Story = {
  ...PHONE,
}

// Under the sample product colour, which the lifted row's outline is drawn
// in. Inside a `ThemeScope`, so it follows the light and dark modes as a
// product's pages do.
const ProductColour: Story = {
  parameters: Lifted.parameters,
  play: Lifted.play,
  render: (args) => (
    <ThemeScope productTheme={demoProductThemes.violet.productTheme}>
      <Ordered {...args} />
    </ThemeScope>
  ),
}

// The words at twice their size at a phone's width, as a reader's text zoom
// draws them: each row grows to hold its name and place, which wrap rather
// than pushing the arrows out of the row.
const LargerText: Story = {
  ...PHONE,
  render: (args) => (
    <ThemeScope theme={LARGER_TEXT}>
      <Ordered {...args} />
    </ThemeScope>
  ),
}

// German's long names and longer words at a phone's width: a name wider
// than the row wraps, and the buttons keep their size. The dark snapshot is
// off, since what it shows is the layout.
const LongWords: Story = {
  ...PHONE,
  args: { 'aria-label': 'Reihenfolge', items: LONG_ROWS },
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

// Under a right-to-left locale: the handle at the right, the arrows at the
// left, and the places in Arabic-Indic digits. The arrows point up and down
// as they do in any direction. Pinned through `globals`, which the toolbar
// cannot override, and framed on the Overview page, since the locale's
// direction lands on the document. The dark snapshot is off, since none of
// it depends on the theme.
const RightToLeft: Story = {
  args: { 'aria-label': 'الترتيب', items: ARABIC_ROWS },
  globals: { locale: 'ar-EG' },
  parameters: {
    chromatic: { modes: { dark: { disable: true } } },
    docs: { story: { height: '300px', inline: false } },
  },
}

export {
  Default,
  LargerText,
  Lifted,
  LongWords,
  OnAPhone,
  ProductColour,
  RightToLeft,
}

export default meta
