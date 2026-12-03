import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'
import { useState } from 'react'
import { TokenFieldValue } from 'react-aria-components'
import { expect, waitFor } from 'storybook/test'

import TokenField from '.'

// What counts as a token is the call site's, which is what subclassing the
// value is for: here, a word beginning with a hash, once a space after it
// says it is finished. The value is tokenised on every key, so a tag with
// nothing after it is one still being typed: without the space it became a
// pill at its first letter, `#a`, and the rest was left as text after it.
//
// A token is a part the pattern matched, which `split` puts at the odd
// indices, rather than any part that starts with a hash: a lone `#`, or a
// tag not yet finished, starts with one too and is still text.
class TaggedValue extends TokenFieldValue {
  protected override tokenize(text: string) {
    return text
      .split(/(#[\w-]+)(?=\s)/u)
      .map((part, index) =>
        index % 2 === 1
          ? ({ text: part, type: 'token' } as const)
          : ({ text: part, type: 'text' } as const),
      )
      .filter((segment) => segment.text.length > 0)
  }
}

// A token, as React Aria draws it: the one element inside the editable area
// the caret cannot enter.
const TOKEN = '[contenteditable="false"]'

// The zero-width space React Aria pads either side of a token with, so the
// caret has somewhere to land beside it.
const CARET_PADDING = /\u200B/gu

/** The field's text outside its tokens, without the caret's padding. */
function looseTextIn(box: HTMLElement) {
  const copy = box.cloneNode(true)
  if (!(copy instanceof HTMLElement)) {
    return ''
  }
  for (const token of copy.querySelectorAll(TOKEN)) {
    token.remove()
  }
  return copy.textContent.replaceAll(CARET_PADDING, '').trim()
}

/** The text of each token in the field, in order. */
function tokensIn(box: HTMLElement) {
  return [...box.querySelectorAll(TOKEN)].map((token) => token.textContent)
}

const EMPTY = new TokenFieldValue([])
const TAGGED = new TaggedValue([
  { text: '#first', type: 'token' },
  { text: ' and ', type: 'text' },
  { text: '#second', type: 'token' },
])

const styles = stylex.create({
  // A field fills its container, so the samples need a width to fill. A cap
  // rather than a fixed width, so a phone-sized window narrows it rather
  // than scrolling sideways.
  width: {
    inlineSize: '100%',
    maxInlineSize: '420px',
  },
})

// A field that actually tokenises as it is typed, since that is the one thing
// a static story cannot show. It starts empty, so there is nothing to delete
// before typing, and its supporting line says how a tag is finished.
function Editable() {
  const [value, setValue] = useState<TokenFieldValue>(() => new TaggedValue([]))

  return (
    <TokenField
      description="End a #tag with a space"
      label="Tags"
      onChange={setValue}
      value={value}
    />
  )
}

const meta = {
  args: {
    defaultValue: TAGGED,
    label: 'Label',
  },
  component: TokenField,
  title: 'Components/TokenField',
} satisfies Meta<typeof TokenField>

type Story = StoryObj<typeof meta>

const Default: Story = {
  render: (args) => (
    <div {...stylex.props(styles.width)}>
      <TokenField {...args} />
    </div>
  ),
}

const Empty: Story = {
  args: { defaultValue: EMPTY },
  render: Default.render,
}

const WithDescription: Story = {
  args: { description: 'Supporting line' },
  render: Default.render,
}

const Invalid: Story = {
  args: { error: 'Add at least one tag' },
  render: Default.render,
}

const Disabled: Story = {
  args: { isDisabled: true },
  render: Default.render,
}

// Type a word beginning with a hash, then a space, and it becomes a token. The
// box is the one every other field draws and the pill is the one Chip and
// ChipGroup draw; what counts as a token is the call site's, through the
// TaggedValue above.
//
// Its `play` types a tag a key at a time and checks it stays text until a
// space finishes it, then becomes one pill. A genuine key press, for the
// reason `Typed` below gives: nothing short of one moves this field's value.
const Editing: Story = {
  play: async ({ canvas, step, userEvent }) => {
    const box = canvas.getByRole('textbox', { name: 'Tags' })

    await step('type a tag, a key at a time', async () => {
      await userEvent.click(box)
      await userEvent.keyboard('#alpha')
    })

    await expect(tokensIn(box)).toEqual([])

    await step('finish it with a space', async () => {
      await userEvent.keyboard(' ')
    })

    await waitFor(async () => {
      await expect(tokensIn(box)).toEqual(['#alpha'])
    })
    await expect(looseTextIn(box)).toBe('')
  },
  render: () => (
    <div {...stylex.props(styles.width)}>
      <Editable />
    </div>
  ),
}

// Typing into the field and taking it back out, driven by real key presses.
// It is here and not in index.test.tsx because nothing else moves this
// component's value: React Aria drives it from the target ranges on a
// `beforeinput`, so a dispatched event changes nothing and `execCommand`
// edits the DOM without the state hearing of it. Only a genuine key press
// does — and a genuine key press is a page-level resource, which under the
// unit project's parallel run timed out rather than failing, the same
// pathology this suite documents for media emulation.
//
// The label sits above the box whatever the field holds, so it is read
// before and after: a label that moved, or changed size, with what the field
// holds would be the floating label coming back.
//
// Every wait here takes `UNDER_LOAD` rather than `waitFor`'s default second.
// A key press goes through the page every story in the run shares, and with
// six stories at once one edit landed after that second, a failure that
// would not come back with the file run alone. Five seconds still leaves room
// for every wait inside the story's own fifteen.
//
// A test rather than documentation, so it is kept out of the sidebar the way
// button's `Pressed` is — `!dev` subtracts the tag the sidebar filters on and
// leaves `test`, and Chromatic is told separately since it reads the index.
// `Empty` already covers this field visually.
const UNDER_LOAD = { timeout: 5000 }

const Typed: Story = {
  args: { defaultValue: EMPTY },
  parameters: {
    chromatic: { disableSnapshot: true },
  },
  play: async ({ canvas, step, userEvent }) => {
    const label = canvas.getByText('Label')
    const box = canvas.getByRole('textbox', { name: 'Label' })
    const resting = label.getBoundingClientRect()
    const restingSize = getComputedStyle(label).fontSize

    // One character, so the backspace below is a whole round trip rather than
    // a partial deletion — a token would go in one press and plain text a
    // character at a time, and the two need not agree.
    await step('type into it, then leave', async () => {
      await userEvent.click(box)
      await userEvent.keyboard('a')
      await waitFor(async () => {
        await expect(looseTextIn(box)).toBe('a')
      }, UNDER_LOAD)
      await userEvent.tab()
    })

    await expect(label.getBoundingClientRect().top).toBe(resting.top)
    await expect(getComputedStyle(label).fontSize).toBe(restingSize)

    await step('take it back out, then leave again', async () => {
      await userEvent.click(box)
      await userEvent.keyboard('{Backspace}')
      await waitFor(async () => {
        await expect(looseTextIn(box)).toBe('')
      }, UNDER_LOAD)
      await userEvent.tab()
    })

    await expect(label.getBoundingClientRect().top).toBe(resting.top)
  },
  render: Default.render,
  tags: ['!autodocs', '!dev'],
}

export { Default, Disabled, Editing, Empty, Invalid, Typed, WithDescription }

export default meta
