import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'
import { TokenFieldValue } from 'react-aria-components'

import Toolbar from '.'
import Button from '../button'
import ColorField from '../color-field'
import ComboBox from '../combo-box'
import DateField from '../date-field'
import DatePicker from '../date-picker'
import DateRangePicker from '../date-range-picker'
import IconButton from '../icon-button'
import ListBox from '../list-box'
import NumberField from '../number-field'
import SearchField from '../search-field'
import Select from '../select'
import Separator from '../separator'
import Stack from '../stack'
import TextArea from '../text-area'
import TextField from '../text-field'
import TimeField from '../time-field'
import TimePicker from '../time-picker'
import TokenField from '../token-field'

const styles = stylex.create({
  // Sized in `em` so it follows the button's own type size.
  icon: {
    blockSize: '1em',
    inlineSize: '1em',
  },
})

// Plain glyphs rather than an icon set, so the stories stay a demonstration
// of the toolbar alone.
function Glyph({ path }: { path: string }) {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      viewBox="0 0 24 24"
      {...stylex.props(styles.icon)}
    >
      <path d={path} />
    </svg>
  )
}

const FIRST = 'M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z'
const SECOND = 'M6 4h12v2H6zm-2 5h16v2H4zm2 5h12v2H6zm-2 5h16v2H4z'
const THIRD = 'M4 6h16v2H4zm6 5h10v2H10zm-6 5h16v2H4z'
const FOURTH = 'M12 3 4 9v12h6v-7h4v7h6V9z'

const CONTROLS = (
  <>
    <IconButton aria-label="First item">
      <Glyph path={FIRST} />
    </IconButton>
    <IconButton aria-label="Second item">
      <Glyph path={SECOND} />
    </IconButton>
    <IconButton aria-label="Third item">
      <Glyph path={THIRD} />
    </IconButton>
    <Separator />
    <IconButton aria-label="Fourth item">
      <Glyph path={FOURTH} />
    </IconButton>
  </>
)

const OPTIONS = (
  <>
    <ListBox.Item id="first">First item</ListBox.Item>
    <ListBox.Item id="second">Second item</ListBox.Item>
    <ListBox.Item id="third">Third item</ListBox.Item>
  </>
)

// A button and a field beside the icon buttons, which the bar holds as
// readily. The field is a select rather than a text field: the bar takes the
// left and right arrows before anything inside it sees them, which costs a
// select only its shortcut for stepping through the options while closed —
// the up and down arrows still open it — and would leave a text field's
// caret unable to move along the line. In the bar it is compact: Kanso's
// 40px box, its label inside it before the value, so the bar keeps the 64dp
// it keeps for icon buttons.
const MIXED = (
  <>
    <IconButton aria-label="First item">
      <Glyph path={FIRST} />
    </IconButton>
    <IconButton aria-label="Second item">
      <Glyph path={SECOND} />
    </IconButton>
    <Separator />
    <Select defaultValue="first" label="Label" options={OPTIONS} />
    <Button variant="tonal">Label</Button>
  </>
)

// Every kind of field on the shared chrome, each in a bar of its own beside
// an icon button, so the compact box of each is seen at the bar's height.
// Each draws its label inside its box, before the value, and is named by it;
// SearchField alone keeps its label out of sight, its magnifier saying what
// it is for.
const TOKENS = new TokenFieldValue([
  { text: '#first', type: 'token' },
  { text: ' ', type: 'text' },
  { text: '#second', type: 'token' },
])

const FIELD_KINDS = [
  ['ColorField', <ColorField key="color" label="Colour" />],
  ['ComboBox', <ComboBox key="combo" label="Label" options={OPTIONS} />],
  ['DateField', <DateField key="date" label="Date" />],
  ['DatePicker', <DatePicker key="picker" label="Date" />],
  ['DateRangePicker', <DateRangePicker key="range" label="Dates" />],
  ['NumberField', <NumberField defaultValue={1} key="number" label="Count" />],
  [
    'SearchField',
    <SearchField key="search" label="Search" placeholder="Search" />,
  ],
  [
    'Select',
    <Select
      defaultValue="first"
      key="select"
      label="Label"
      options={OPTIONS}
    />,
  ],
  ['TextArea', <TextArea key="area" label="Label" />],
  ['TextField', <TextField key="text" label="Label" />],
  ['TimeField', <TimeField key="time" label="Time" />],
  ['TimePicker', <TimePicker key="time-picker" label="Time" />],
  ['TokenField', <TokenField defaultValue={TOKENS} key="token" label="Tags" />],
] as const

function FieldsStory() {
  return (
    <Stack gap="md">
      {FIELD_KINDS.map(([name, field]) => (
        <Toolbar aria-label={name} key={name}>
          <IconButton aria-label="First item">
            <Glyph path={FIRST} />
          </IconButton>
          <Separator />
          {field}
        </Toolbar>
      ))}
    </Stack>
  )
}

const meta = {
  args: {
    'aria-label': 'Label',
    children: CONTROLS,
  },
  component: Toolbar,
  title: 'Components/Toolbar',
} satisfies Meta<typeof Toolbar>

type Story = StoryObj<typeof meta>

const Default: Story = {}

const Vibrant: Story = {
  args: { tone: 'vibrant' },
}

const Vertical: Story = {
  args: { orientation: 'vertical' },
}

// Its own story because a field is what a bar would grow for, and does not:
// the compact field keeps it at 64dp.
const WithButtonAndField: Story = {
  args: { children: MIXED },
}

// Each field kind at the compact density a bar gives it.
const Fields: Story = {
  render: () => <FieldsStory />,
}

// A field showing an error draws it under its box, so the bar grows by that
// line while the field is invalid, its other controls level with the box.
const InvalidField: Story = {
  args: {
    children: (
      <>
        <IconButton aria-label="First item">
          <Glyph path={FIRST} />
        </IconButton>
        <Separator />
        <TextField error="Supporting line" label="Label" />
        <Button variant="tonal">Label</Button>
      </>
    ),
  },
}

// The vibrant scheme with a field in it: the box's border takes the bar's
// content role there, since the field's own outline cleared only 2.8:1
// against primary container.
const VibrantWithField: Story = {
  args: { children: MIXED, tone: 'vibrant' },
}

// `fieldDensity="comfortable"`: the field drawn as anywhere else, its label
// above the box, for a bar whose fields need their labels in view. The bar
// grows to hold it.
const ComfortableFields: Story = {
  args: { children: MIXED, fieldDensity: 'comfortable' },
}

const Disabled: Story = {
  args: {
    children: (
      <>
        <IconButton aria-label="First item">
          <Glyph path={FIRST} />
        </IconButton>
        <IconButton aria-label="Second item" isDisabled>
          <Glyph path={SECOND} />
        </IconButton>
        <Separator />
        <IconButton aria-label="Third item">
          <Glyph path={THIRD} />
        </IconButton>
      </>
    ),
  },
}

export {
  ComfortableFields,
  Default,
  Disabled,
  Fields,
  InvalidField,
  Vertical,
  Vibrant,
  VibrantWithField,
  WithButtonAndField,
}

export default meta
