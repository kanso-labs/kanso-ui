import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'
import { useCallback, useState } from 'react'
import { expect } from 'storybook/test'

import TextField, { type TextFieldProps } from '.'
import { CloseGlyph, SearchGlyph } from '../../glyphs'
import { sizing, spacing } from '../../tokens/design.tokens.stylex'
import IconButton from '../icon-button'

const styles = stylex.create({
  // The `xs` button is 32px around its 20px icon, 6px more on each side than
  // the icon alone, so it reaches 6px into the gap before it and the padding
  // after it, and its icon lands where a bare trailing icon sits.
  clear: {
    marginInline: `calc((${sizing.kansoIconMd} - ${sizing.kansoControlSm}) / 2)`,
  },
  // A field fills its container, so the samples need a width to fill.
  columns: {
    display: 'grid',
    gap: spacing.lg,
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  },
  // Sized in `em`, so the icon takes the slot's 20.
  icon: {
    blockSize: '1em',
    inlineSize: '1em',
  },
})

// The library's own glyphs stand in for an icon set, so the stories stay a
// demonstration of the field alone.
const LEADING_ICON = <SearchGlyph {...stylex.props(styles.icon)} />
const CLOSE_ICON = <CloseGlyph {...stylex.props(styles.icon)} />

// A field whose trailing icon is a control: an icon button that clears it.
// The field is controlled so the button can empty it, and the press hands
// focus back to the input, since the button it landed on is gone once the
// field is empty. The input is held in state rather than a ref, since the
// handler that reads it is handed to a call during render.
function ClearableField({
  defaultValue = '',
  ...props
}: Omit<TextFieldProps, 'onChange' | 'trailingIcon' | 'value'>) {
  const [value, setValue] = useState(defaultValue)
  const [input, setInput] = useState<HTMLInputElement | null>(null)
  const clear = useCallback(() => {
    setValue('')
    input?.focus()
  }, [input])

  return (
    <TextField
      {...props}
      inputRef={setInput}
      onChange={setValue}
      trailingIcon={clearButton(value, clear)}
      value={value}
    />
  )
}

// The clear button, while there is something to clear. Built by a call
// rather than written at the prop, which is what react-perf's
// no-jsx-as-prop is after.
function clearButton(value: string, clear: () => void) {
  return value === '' ? undefined : (
    <IconButton
      aria-label="Clear"
      onPress={clear}
      size="xs"
      {...stylex.props(styles.clear)}
    >
      {CLOSE_ICON}
    </IconButton>
  )
}

const LONG_LABEL =
  'A label long enough that it has nowhere left to go on one line, so it wraps'

const meta = {
  args: {
    defaultValue: 'Value',
    label: 'Label',
  },
  component: TextField,
  title: 'Inputs/TextField',
} satisfies Meta<typeof TextField>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// Nothing typed yet: the placeholder shows an example value in `ink-muted`,
// under a label that stays where it is.
const Empty: Story = {
  args: {
    defaultValue: '',
    placeholder: 'Placeholder',
  },
}

const WithDescription: Story = {
  args: {
    description: 'Supporting line',
  },
}

// Its own story because the error state is three changes at once — the
// border thickens to 2px in `critical`, the `error` icon appears, and the
// message replaces the description — so it is never told by colour alone.
const WithError: Story = {
  args: {
    defaultValue: '',
    description: 'Supporting line',
    error: 'Enter a value.',
  },
}

const Numeric: Story = {
  args: {
    defaultValue: '01234.56',
    numeric: true,
  },
}

// A negative value under a right-to-left locale. The value runs left to
// right, so the minus stays before the digits, and still sits at the line's
// start, its right edge. Pinned to Arabic through `globals`, which the locale
// toolbar cannot override.
const NumericRightToLeft: Story = {
  args: {
    defaultValue: '-01234.56',
    numeric: true,
  },
  globals: { locale: 'ar-EG' },
}

// A password field with its show and hide toggle, the password hidden: the
// eye struck through and the toggle off. The toggle is the field's own, so
// nothing goes in the trailing slot.
const Password: Story = {
  args: {
    autoComplete: 'current-password',
    description: 'Supporting line',
    label: 'Password',
    passwordToggle: true,
  },
}

// The toggle pressed: the password reads as text, and the eye is open and
// turns from `ink-muted` to `ink`, so the state is told by the glyph as well
// as the colour. Its name is the same, "Show password"; `aria-pressed` is
// what says it is on.
const PasswordShown: Story = {
  args: Password.args,
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole('button')
    await userEvent.click(toggle)
    // The click leaves its pointer over the toggle; moved away, the story
    // shows the toggle at rest rather than under its hover layer.
    await userEvent.unhover(toggle)
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.getByLabelText('Password')).toHaveAttribute(
      'type',
      'text',
    )
  },
}

// A code of six digits sent by message: the phone offers a code it has just
// received above its digit keypad, the field takes six digits and no more,
// and they are drawn mono and tabular, left to right in any locale.
const OneTimeCode: Story = {
  args: {
    defaultValue: '012345',
    description: 'Supporting line',
    label: 'Code',
    oneTimeCode: 6,
  },
}

// A leading icon, and a trailing one that is a control: an icon button that
// clears the field and hands focus back to the input.
const WithIcons: Story = {
  args: {
    leadingIcon: LEADING_ICON,
  },
  render: (args) => <ClearableField {...args} />,
}

// The clear button pressed: the field is empty, the button gone, and focus
// on the input. A check rather than a state to look at, since what it leaves
// is Empty's field focused, so it is kept out of the sidebar, the Overview
// page and Chromatic. It is a story because the button is the stories' own.
const Cleared: Story = {
  args: {
    leadingIcon: LEADING_ICON,
  },
  parameters: { chromatic: { disableSnapshot: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Clear' }))
    const input = canvas.getByRole('textbox', { name: 'Label' })
    await expect(input).toHaveValue('')
    await expect(input).toHaveFocus()
    await expect(canvas.queryByRole('button')).toBeNull()
  },
  render: (args) => <ClearableField {...args} />,
  tags: ['!autodocs', '!dev'],
}

// A search input, which the browser would otherwise decorate with a clear
// button of its own, beside the trailing one.
const Search: Story = {
  args: {
    leadingIcon: LEADING_ICON,
    type: 'search',
  },
  render: (args) => <ClearableField {...args} />,
}

const WithPrefixAndSuffix: Story = {
  args: {
    prefix: 'Prefix',
    suffix: 'Suffix',
  },
}

const WithCharacterCount: Story = {
  args: {
    characterCount: true,
    description: 'Supporting line',
    maxLength: 20,
  },
}

// The label, the value and the description fade together, as Checkbox's
// `Disabled` does, and `color-contrast` is off for this story alone for the
// reason given there: WCAG 1.4.3 exempts text that is part of an inactive
// component, and axe passes the label tied to the disabled input but reads
// the description under it as ordinary body text. The rest of the rules
// still run here.
const Disabled: Story = {
  args: {
    description: 'Supporting line',
    isDisabled: true,
  },
  parameters: {
    a11y: {
      config: {
        rules: [{ enabled: false, id: 'color-contrast' }],
      },
    },
  },
}

// A value that can be read, selected and copied but not changed: the box on
// `surface-sunken`, its border and its ring as they are.
const ReadOnly: Story = {
  args: {
    description: 'Supporting line',
    isReadOnly: true,
  },
}

// A label sits above the box and wraps rather than being cut off, so a long
// or translated one stays whole, with or without a trailing icon.
const LongLabels: Story = {
  render: () => (
    <div {...stylex.props(styles.columns)}>
      <TextField defaultValue="" label={LONG_LABEL} />
      <ClearableField defaultValue="Value" label={LONG_LABEL} />
    </div>
  ),
}

export {
  Cleared,
  Default,
  Disabled,
  Empty,
  LongLabels,
  Numeric,
  NumericRightToLeft,
  OneTimeCode,
  Password,
  PasswordShown,
  ReadOnly,
  Search,
  WithCharacterCount,
  WithDescription,
  WithError,
  WithIcons,
  WithPrefixAndSuffix,
}

export default meta
