import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import TextField from '.'
import { loadMessages } from '../../i18n'
import { I18nProvider } from '../../i18n/provider'
import { rulesReaching, valueIn } from '../../styles/stylesheet.testing'
import { colors, typography } from '../../tokens/design.tokens.stylex'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which token role each state reaches for,
// and unlike reading a computed colour it does not depend on the browser
// having applied a rule these tests are the first thing to use — see
// chip/index.test.tsx for the flake that taught us the difference.
const probeStyles = stylex.create({
  errorText: { color: colors.critical },
  ink: { color: colors.ink },
  mono: { fontFamily: typography.fontFamilyMono },
  mutedLabel: { color: colors.inkMuted },
})

function classesOf(props: { className?: string | undefined }) {
  const classes = (props.className ?? '').split(' ').filter(Boolean)
  // An empty list would make every `every` below vacuously true, so it is a
  // broken assertion rather than a passing one.
  if (classes.length === 0) {
    throw new Error('expected the probe style to generate at least one class')
  }
  return classes
}

const CLASSES = {
  errorText: classesOf(stylex.props(probeStyles.errorText)),
  ink: classesOf(stylex.props(probeStyles.ink)),
  mono: classesOf(stylex.props(probeStyles.mono)),
  mutedLabel: classesOf(stylex.props(probeStyles.mutedLabel)),
}

// The box the control sits in: the element after the label.
function boxOf(label: HTMLElement) {
  const box = label.nextElementSibling
  if (!(box instanceof HTMLElement)) {
    throw new Error('expected the box to follow the label')
  }
  return box
}

function hasClasses(element: HTMLElement, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

// A password field with its toggle, holding a value to select in.
function password(props: Partial<Parameters<typeof TextField>[0]> = {}) {
  const view = setup({
    autoComplete: 'current-password',
    defaultValue: 'first second',
    passwordToggle: true,
    ...props,
  })
  return { ...view, toggle: view.getByRole('button') }
}

function setup(props: Partial<Parameters<typeof TextField>[0]> = {}) {
  const view = render(<TextField label="Label" {...props} />)
  return {
    ...view,
    input: view.getByLabelText('Label'),
    label: view.getByText('Label', { selector: 'label' }),
  }
}

// An icon a story or a call site would pass: sized in `em`, so it takes the
// slot's 20.
const ICON = <svg data-testid="icon" style={{ height: '1em', width: '1em' }} />
const OTHER_ICON = (
  <svg data-testid="other-icon" style={{ height: '1em', width: '1em' }} />
)

describe('text field', () => {
  describe('labelling', () => {
    // getByLabelText resolves through the accessible name, so finding the
    // input this way is the association itself rather than a proxy for it —
    // a label merely sitting next to the box would not satisfy it.
    it('names the control with its label', () => {
      const view = render(<TextField label="Label" />)
      const input = view.getByLabelText('Label')
      expect(input.tagName).toBe('INPUT')
      expect(view.getByRole('textbox')).toBe(input)
    })

    it('associates the description with the control', () => {
      const view = render(
        <TextField description="Supporting line" label="Label" />,
      )
      const input = view.getByLabelText('Label')
      const describedBy = input.getAttribute('aria-describedby')
      expect(describedBy).not.toBeNull()
      const description = view.getByText('Supporting line')
      expect(describedBy?.split(' ')).toContain(description.id)
    })
  })

  describe('error state', () => {
    it('marks the control invalid and shows the message', () => {
      const view = render(<TextField error="Enter a value." label="Label" />)
      const input = view.getByLabelText('Label')
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(view.getByText('Enter a value.')).not.toBeNull()
    })

    it('is not invalid without an error', () => {
      const { input } = setup()
      expect(input.getAttribute('aria-invalid')).not.toBe('true')
    })

    // The description and the error occupy the same line, so showing both
    // would move the field's neighbours as an error appears and clears.
    it('replaces the description rather than stacking with it', () => {
      const view = render(
        <TextField
          description="Supporting line"
          error="Enter a value."
          label="Label"
        />,
      )
      expect(view.queryByText('Supporting line')).toBeNull()
      expect(view.getByText('Enter a value.')).not.toBeNull()
    })

    it('associates the error message with the control', () => {
      const view = render(<TextField error="Enter a value." label="Label" />)
      const describedBy = view
        .getByLabelText('Label')
        .getAttribute('aria-describedby')
      expect(describedBy?.split(' ')).toContain(
        view.getByText('Enter a value.').closest('[id]')?.id,
      )
    })

    // Kanso keeps the label in `ink-muted`: the 2px border, the icon and
    // the message are what say the field is invalid.
    it('leaves the label ink-muted and leads the message with its icon', () => {
      const view = render(<TextField error="Enter a value." label="Label" />)
      const label = view.getByText('Label', { selector: 'label' })
      expect(hasClasses(label, CLASSES.mutedLabel)).toBe(true)
      const message = view.getByText('Enter a value.').parentElement
      if (message === null) {
        throw new Error('expected the words inside the message')
      }
      expect(hasClasses(message, CLASSES.errorText)).toBe(true)
      expect(message.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
        'true',
      )
    })
  })

  describe('focus', () => {
    // Focus is moved for real rather than fired as an event: React Aria
    // ignores a focus event whose target is not the active element, so a
    // synthetic one never reaches the state.
    it('rings the box and turns its border ink, leaving the label as it is', () => {
      const { input, label } = setup()
      const box = boxOf(label)
      act(() => {
        input.focus()
      })
      expect(getComputedStyle(box).outlineStyle).toBe('solid')
      expect(getComputedStyle(box).outlineWidth).toBe('2px')
      expect(hasClasses(label, CLASSES.mutedLabel)).toBe(true)

      act(() => {
        input.blur()
      })
      expect(getComputedStyle(box).outlineStyle).toBe('none')
    })
  })

  describe('label', () => {
    // Kanso's label sits above the box in every state, whatever the field
    // holds — the field chrome's own tests cover its type and colour.
    it('sits above the box, empty or filled', () => {
      for (const defaultValue of ['', 'Value']) {
        const { label, unmount } = setup({ defaultValue })
        expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(
          boxOf(label).getBoundingClientRect().top,
        )
        unmount()
      }
    })

    // The two props of Material Design's field are kept, so a call site
    // passing them still compiles, and they change nothing.
    it('draws the same field whatever the deprecated props say', () => {
      const plain = setup()
      const classes = [plain.label.className, boxOf(plain.label).className]
      plain.unmount()

      // Each says so once in development, which src/components/inputs.test.tsx
      // pins; quiet here.
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      // oxlint-disable-next-line typescript/no-deprecated -- the deprecated props are what is under test
      const old = setup({ floatingLabel: false, variant: 'outlined' })
      expect([old.label.className, boxOf(old.label).className]).toStrictEqual(
        classes,
      )
    })
  })

  describe('placeholder', () => {
    it('shows an example value in ink-muted while the field is empty', () => {
      const { input } = setup({ placeholder: 'Ada Lovelace' })
      expect(input.getAttribute('placeholder')).toBe('Ada Lovelace')
    })
  })

  describe('icons', () => {
    // Kanso's measurements: 20px icons, 12px from the box's edge and 12px
    // from the text, centred in the 48.
    it('draws the icons 12 from the edges and moves the text past the leading one', () => {
      const { input, label } = setup({
        leadingIcon: ICON,
        trailingIcon: OTHER_ICON,
      })
      const box = boxOf(label).getBoundingClientRect()
      const leading = document
        .querySelector('[data-testid="icon"]')
        ?.getBoundingClientRect()
      const trailing = document
        .querySelector('[data-testid="other-icon"]')
        ?.getBoundingClientRect()
      if (leading === undefined || trailing === undefined) {
        throw new Error('expected both icons to render')
      }
      expect(box.height).toBe(48)
      expect(leading.width).toBe(20)
      expect(leading.left - box.left).toBe(12)
      expect(leading.top - box.top).toBe(14)
      expect(input.getBoundingClientRect().left - box.left).toBe(45)
      expect(box.right - trailing.right).toBe(12)
      expect(trailing.top - box.top).toBe(14)
    })

    // Kanso's 14px of padding, inside the 1px border.
    it('keeps the text 15 in without icons', () => {
      const { input, label } = setup()
      const box = boxOf(label).getBoundingClientRect()
      expect(input.getBoundingClientRect().left - box.left).toBe(15)
    })

    // The leading icon is `ink-muted` and the trailing one `ink`, as
    // Kanso's page draws them, invalid or not: the border and the message
    // carry the error.
    it('colours the leading icon ink-muted and the trailing one ink', () => {
      const view = render(
        <TextField
          error="Enter a value."
          label="Label"
          leadingIcon={ICON}
          trailingIcon={OTHER_ICON}
        />,
      )
      const leading = view.getByTestId('icon').parentElement
      const trailing = view.getByTestId('other-icon').parentElement
      if (
        !(leading instanceof HTMLElement) ||
        !(trailing instanceof HTMLElement)
      ) {
        throw new Error('expected the icons to sit in their slots')
      }
      expect(hasClasses(leading, CLASSES.mutedLabel)).toBe(true)
      expect(hasClasses(trailing, CLASSES.ink)).toBe(true)
      expect(hasClasses(trailing, CLASSES.errorText)).toBe(false)
    })
  })

  describe('prefix and suffix', () => {
    it('places the prefix before the value and the suffix after it', () => {
      const view = setup({
        defaultValue: 'Value',
        prefix: 'Prefix',
        suffix: 'Suffix',
      })
      const prefix = view.getByText('Prefix').getBoundingClientRect()
      const suffix = view.getByText('Suffix').getBoundingClientRect()
      const input = view.input.getBoundingClientRect()
      expect(input.left - prefix.right).toBe(2)
      expect(suffix.left - input.right).toBe(2)
      expect(prefix.top).toBe(input.top)
    })

    // A screen reader hears the affixes as part of the field's description,
    // ahead of its own: as bare text they were heard nowhere, and only the
    // label was announced.
    it('describes the input by its prefix and suffix, then its description', () => {
      const view = setup({
        description: 'Supporting line',
        prefix: 'Prefix',
        suffix: 'Suffix',
      })
      const described = (view.input.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent)

      expect(described).toStrictEqual(['Prefix', 'Suffix', 'Supporting line'])
    })

    // The label sits above the box, so nothing shares the affixes' line and
    // they show in every state, in `ink-muted`.
    it('shows the affixes at rest, in ink-muted', () => {
      const view = setup({ defaultValue: '', prefix: 'Prefix' })
      const prefix = view.getByText('Prefix')
      expect(prefix.closest('[class]')).not.toBeNull()
      expect(getComputedStyle(prefix).color).not.toBe('rgba(0, 0, 0, 0)')
    })
  })

  describe('character count', () => {
    it('counts the characters against the limit, and follows typing', () => {
      const view = setup({
        characterCount: true,
        defaultValue: 'typed',
        maxLength: 10,
      })
      expect(view.input.getAttribute('maxlength')).toBe('10')
      expect(view.getByText('5/10')).not.toBeNull()

      act(() => {
        fireEvent.change(view.input, { target: { value: 'typed more' } })
      })
      expect(view.getByText('10/10')).not.toBeNull()
    })

    it('counts alone without a limit', () => {
      const view = setup({ characterCount: true, defaultValue: 'typed' })
      expect(view.getByText('5')).not.toBeNull()
    })

    // The counter sits opposite the supporting text, on one line, ending
    // where the box does, 6px under it.
    it('sits at the end of the supporting line', () => {
      const view = setup({
        characterCount: true,
        defaultValue: 'typed',
        description: 'Supporting line',
        maxLength: 10,
      })
      const box = boxOf(view.label).getBoundingClientRect()
      const counter = view.getByText('5/10').getBoundingClientRect()
      const description = view
        .getByText('Supporting line')
        .getBoundingClientRect()
      expect(box.right - counter.right).toBe(0)
      expect(counter.top).toBe(description.top)
      expect(counter.top - box.bottom).toBe(6)
    })

    it('takes the error colour with the message', () => {
      const view = setup({
        characterCount: true,
        defaultValue: 'typed',
        error: 'Enter a value.',
        maxLength: 10,
      })
      expect(hasClasses(view.getByText('5/10'), CLASSES.errorText)).toBe(true)
      expect(view.getByText('5/10').getBoundingClientRect().top).toBe(
        view.getByText('Enter a value.').parentElement?.getBoundingClientRect()
          .top,
      )
    })
  })

  describe('numeric', () => {
    it('renders the value in the mono face when numeric', () => {
      const { input } = setup({ numeric: true })
      expect(hasClasses(input, CLASSES.mono)).toBe(true)
    })

    it('leaves the value in the body face by default', () => {
      const { input } = setup()
      expect(hasClasses(input, CLASSES.mono)).toBe(false)
    })

    it('asks a phone for the decimal keypad when numeric', () => {
      expect(setup({ numeric: true }).input.getAttribute('inputmode')).toBe(
        'decimal',
      )
    })

    it('asks for no keypad by default', () => {
      expect(setup().input.getAttribute('inputmode')).toBeNull()
    })

    // An integer field asks for the numeric keypad, and one taking negative
    // amounts for a keypad with a minus key.
    it('lets an inputMode given to the field replace the decimal keypad', () => {
      const { input } = setup({ inputMode: 'numeric', numeric: true })
      expect(input.getAttribute('inputmode')).toBe('numeric')
    })

    // Left to right, a leading minus stays before the digits; aligned right,
    // the value still sits at the right-to-left line's start, as the plain
    // field's does.
    it('runs the value left to right at the line start under a right-to-left page', () => {
      const view = render(
        <div dir="rtl">
          <TextField defaultValue="-01234.56" label="First label" numeric />
          <TextField defaultValue="Value" label="Second label" />
        </div>,
      )
      const first = getComputedStyle(view.getByLabelText('First label'))
      const second = getComputedStyle(view.getByLabelText('Second label'))
      expect(first.direction).toBe('ltr')
      expect(first.textAlign).toBe('right')
      expect(second.direction).toBe('rtl')
      expect(second.textAlign).toBe('start')
    })

    it('keeps a numeric value at the start of a left-to-right line', () => {
      const style = getComputedStyle(setup({ numeric: true }).input)
      expect(style.direction).toBe('ltr')
      expect(style.textAlign).toBe('start')
    })
  })

  // The chrome draws its icons in its own slots, and the browser's clear
  // button sat outside them, beside the trailing one. Read from the compiled
  // stylesheet, since Chromium's `getComputedStyle` reports a WebKit search
  // part's own default whatever an author rule says: SearchField's, hidden
  // the same way, reads as `block`.
  describe('search type', () => {
    it('draws neither of the decorations a browser gives a search input', () => {
      const { input } = setup({ type: 'search' })
      expect(input.getAttribute('type')).toBe('search')
      const rules = rulesReaching(input)
      const displayOf = (part: string) =>
        valueIn(
          rules.filter((rule) => rule.pseudoElement === part),
          'display',
        )
      expect(displayOf('-webkit-search-cancel-button')).toBe('none')
      expect(displayOf('-webkit-search-decoration')).toBe('none')
    })
  })

  describe('password toggle', () => {
    beforeAll(async () => {
      await loadMessages('de-DE')
    })

    it('hides the password until the toggle is pressed, and hides it again', async () => {
      const { input, toggle } = password()
      expect(input).toHaveProperty('type', 'password')
      expect(toggle.getAttribute('aria-pressed')).toBe('false')
      await userEvent.click(toggle)
      expect(input).toHaveProperty('type', 'text')
      expect(toggle.getAttribute('aria-pressed')).toBe('true')
      await userEvent.click(toggle)
      expect(input).toHaveProperty('type', 'password')
      expect(toggle.getAttribute('aria-pressed')).toBe('false')
    })

    // The name stays put as the state changes: aria-pressed says which.
    it('names the toggle "Show password" in either state', async () => {
      const { toggle } = password()
      expect(toggle.getAttribute('aria-label')).toBe('Show password')
      await userEvent.click(toggle)
      expect(toggle.getAttribute('aria-label')).toBe('Show password')
    })

    // Chromium keeps the selection across a type change by itself, so the
    // selection staying put above cannot tell the restore apart from the
    // browser. The call is what proves the restore runs, for the engines
    // that reset it.
    it('puts the selection back after a pointer press, and not after a key', async () => {
      const { input, toggle } = password()
      if (!(input instanceof HTMLInputElement)) {
        throw new TypeError('expected the control to be an input')
      }
      const restore = vi.spyOn(HTMLInputElement.prototype, 'setSelectionRange')
      input.focus()
      // Backward, since Chromium reads a selection set with no direction as
      // forward on some platforms and none on others.
      input.setSelectionRange(2, 7, 'backward')
      restore.mockClear()
      await userEvent.click(toggle)
      expect(restore).toHaveBeenCalledWith(2, 7, 'backward')
      restore.mockClear()
      toggle.focus()
      await userEvent.keyboard('{Enter}')
      expect(input.type).toBe('password')
      expect(restore).not.toHaveBeenCalled()
      restore.mockRestore()
    })

    it('keeps focus, the caret and the selection in the input through a pointer press', async () => {
      const { input, toggle } = password()
      if (!(input instanceof HTMLInputElement)) {
        throw new TypeError('expected the control to be an input')
      }
      input.focus()
      input.setSelectionRange(2, 7)
      await userEvent.click(toggle)
      expect(input.type).toBe('text')
      expect(document.activeElement).toBe(input)
      expect([input.selectionStart, input.selectionEnd]).toEqual([2, 7])
      await userEvent.click(toggle)
      expect(input.type).toBe('password')
      expect(document.activeElement).toBe(input)
      expect([input.selectionStart, input.selectionEnd]).toEqual([2, 7])
    })

    // A keyboard reaches the toggle by Tab and keeps it, so pressing it
    // again turns it back.
    it('is a Tab stop after the input that Enter and Space turn', async () => {
      const { input, toggle } = password()
      input.focus()
      await userEvent.tab()
      expect(document.activeElement).toBe(toggle)
      await userEvent.keyboard('{Enter}')
      expect(input).toHaveProperty('type', 'text')
      expect(document.activeElement).toBe(toggle)
      await userEvent.keyboard(' ')
      expect(input).toHaveProperty('type', 'password')
      expect(document.activeElement).toBe(toggle)
      expect(input).toHaveProperty('value', 'first second')
    })

    it('passes autoComplete through, shown or hidden', async () => {
      const { input, toggle } = password({ autoComplete: 'new-password' })
      expect(input.getAttribute('autocomplete')).toBe('new-password')
      await userEvent.click(toggle)
      expect(input.getAttribute('autocomplete')).toBe('new-password')
    })

    // Shown, the password is plain text, which a browser would spellcheck.
    it('turns spellcheck, autocorrect and capitals off', () => {
      const { input } = password()
      expect(input.getAttribute('spellcheck')).toBe('false')
      expect(input.getAttribute('autocorrect')).toBe('off')
      expect(input.getAttribute('autocapitalize')).toBe('none')
    })

    it("names the toggle in the I18nProvider's locale", () => {
      const view = render(
        <I18nProvider locale="de-DE">
          <TextField label="Label" passwordToggle />
        </I18nProvider>,
      )
      expect(view.getByRole('button').getAttribute('aria-label')).toBe(
        'Passwort anzeigen',
      )
    })

    it('takes its name from showPasswordLabel where there is one', () => {
      const { toggle } = password({ showPasswordLabel: 'Reveal' })
      expect(toggle.getAttribute('aria-label')).toBe('Reveal')
    })

    it('is disabled with the field', () => {
      const { toggle } = password({ isDisabled: true })
      expect(toggle).toHaveProperty('disabled', true)
    })

    // The slot is at the box's inline end, so under right-to-left it is at
    // the left, before the value.
    it('sits at the inline end, which is the left in right to left', () => {
      const view = render(
        <div dir="rtl">
          <TextField label="Label" passwordToggle />
        </div>,
      )
      const input = view.getByLabelText('Label').getBoundingClientRect()
      const toggle = view.getByRole('button').getBoundingClientRect()
      expect(toggle.right).toBeLessThanOrEqual(input.left)
    })

    // The warnings below go through warnOnce, which says each one once per
    // page, and every test file is one page. So each of these tests is the
    // first in this file to reach its warning, and this one, which must not
    // warn, runs before the one that spends the same key: moved after it, it
    // would pass whatever the component did.
    it('says nothing of a trailing icon a wrapper forwards as null', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      render(<TextField label="Label" passwordToggle trailingIcon={null} />)
      expect(warn).not.toHaveBeenCalled()
      warn.mockRestore()
    })

    it('draws the toggle in place of a trailing icon, and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const view = render(
        <TextField label="Label" passwordToggle trailingIcon={ICON} />,
      )
      expect(view.queryByTestId('icon')).toBeNull()
      expect(view.getByRole('button')).toBeTruthy()
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('trailingIcon is not drawn'),
      )
      warn.mockRestore()
    })

    it('is a password field whatever type says, and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { input } = setup({ passwordToggle: true, type: 'email' })
      expect(input).toHaveProperty('type', 'password')
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('makes it a password field'),
      )
      warn.mockRestore()
    })
  })

  describe('one-time code', () => {
    it('sets the input up for a code of its length', () => {
      const { input } = setup({ oneTimeCode: 6 })
      expect(input.getAttribute('autocomplete')).toBe('one-time-code')
      expect(input.getAttribute('inputmode')).toBe('numeric')
      expect(input.getAttribute('maxlength')).toBe('6')
      expect(input.getAttribute('minlength')).toBe('6')
      expect(input.getAttribute('pattern')).toBe('[0-9]{6}')
      expect(input).toHaveProperty('type', 'text')
    })

    it('takes no more than the code', async () => {
      const { input } = setup({ oneTimeCode: 6 })
      await userEvent.type(input, '12345678')
      expect(input).toHaveProperty('value', '123456')
    })

    // A code arrives as "123 456" or "123-456", and maxLength would keep the
    // first six characters of that, the wrong code.
    it.each(['123 456', '123-456', ' 123456 '])(
      'takes a pasted %j as the six digits',
      async (text) => {
        const onChange = vi.fn<(value: string) => void>()
        const view = render(
          <>
            <input aria-label="Source" defaultValue={text} />
            <TextField label="Label" onChange={onChange} oneTimeCode={6} />
          </>,
        )
        const input = view.getByLabelText('Label')
        if (!(input instanceof HTMLInputElement)) {
          throw new TypeError('expected the control to be an input')
        }
        const types: string[] = []
        input.addEventListener('beforeinput', (event) => {
          types.push(event.inputType)
        })
        // Copied from another input rather than written to the clipboard,
        // which the page has no permission for: the paste is the browser's
        // own, through its clipboard pipeline, as a reader's would be.
        const source = view.getByLabelText('Source')
        if (!(source instanceof HTMLInputElement)) {
          throw new TypeError('expected the source to be an input')
        }
        source.focus()
        source.select()
        await userEvent.copy()
        input.focus()
        await userEvent.paste()
        expect(types).toContain('insertFromPaste')
        expect(input).toHaveProperty('value', '123456')
        expect(onChange).toHaveBeenLastCalledWith('123456')
        expect(input.validity.valid).toBe(true)
      },
    )

    it('drops a space typed between the halves', async () => {
      const { input } = setup({ oneTimeCode: 6 })
      await userEvent.type(input, '123 456')
      expect(input).toHaveProperty('value', '123456')
    })

    // A code the platform offers, or an autocorrection, arrives as a
    // replacement carrying its text in a DataTransfer rather than in `data`.
    it('takes a replacement of "123-456" as the six digits', () => {
      const onChange = vi.fn<(value: string) => void>()
      const { input } = setup({ onChange, oneTimeCode: 6 })
      if (!(input instanceof HTMLInputElement)) {
        throw new TypeError('expected the control to be an input')
      }
      input.focus()
      const dataTransfer = new DataTransfer()
      dataTransfer.setData('text/plain', '123-456')
      const event = new InputEvent('beforeinput', {
        bubbles: true,
        cancelable: true,
        dataTransfer,
        inputType: 'insertReplacementText',
      })
      act(() => {
        input.dispatchEvent(event)
      })
      expect(event.defaultPrevented).toBe(true)
      expect(input).toHaveProperty('value', '123456')
      expect(onChange).toHaveBeenLastCalledWith('123456')
    })

    it('lets what is not a code in, for its validation to catch', async () => {
      const { input } = setup({ oneTimeCode: 6 })
      await userEvent.type(input, '12a')
      expect(input).toHaveProperty('value', '12a')
    })

    it('says a short code is short once the field is left', async () => {
      const { input, ...view } = setup({ oneTimeCode: 6 })
      await userEvent.type(input, '123')
      expect(input.getAttribute('aria-invalid')).toBeNull()
      expect(view.queryByText('Enter the 6-digit code')).toBeNull()
      await userEvent.tab()
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(view.getByText('Enter the 6-digit code')).toBeTruthy()
      input.focus()
      await userEvent.type(input, '456')
      expect(input.getAttribute('aria-invalid')).toBeNull()
    })

    // The error sits in the field's live region, so bringing it back at the
    // first digit of a fresh code would read it out mid-typing.
    it('starts over once the field is emptied', async () => {
      const { container, input, ...view } = setup({ oneTimeCode: 6 })
      await userEvent.type(input, '12')
      await userEvent.tab()
      expect(input.getAttribute('aria-invalid')).toBe('true')
      await userEvent.clear(input)
      await userEvent.type(input, '1')
      expect(input.getAttribute('aria-invalid')).toBeNull()
      expect(view.queryByText('Enter the 6-digit code')).toBeNull()
      const live = container.querySelector('[aria-live]')
      expect(live).not.toBeNull()
      expect(live?.textContent).not.toContain('Enter the 6-digit code')
      await userEvent.tab()
      expect(input.getAttribute('aria-invalid')).toBe('true')
    })

    it('says a code that is not digits is not the code', async () => {
      const { input, ...view } = setup({ oneTimeCode: 6 })
      await userEvent.type(input, '12345a')
      await userEvent.tab()
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(view.getByText('Enter the 6-digit code')).toBeTruthy()
    })

    it('runs the call site’s own validate first', async () => {
      const { input, ...view } = setup({
        oneTimeCode: 6,
        validate: (value) => (value === '000000' ? 'Expired' : null),
      })
      await userEvent.type(input, '000000')
      await userEvent.tab()
      expect(view.getByText('Expired')).toBeTruthy()
      await userEvent.clear(input)
      await userEvent.type(input, '12')
      await userEvent.tab()
      expect(view.getByText('Enter the 6-digit code')).toBeTruthy()
    })

    it("says what the code wants in the I18nProvider's locale", async () => {
      const view = render(
        <I18nProvider locale="de-DE">
          <TextField label="Label" oneTimeCode={6} />
        </I18nProvider>,
      )
      const input = view.getByLabelText('Label')
      await userEvent.type(input, '1')
      await userEvent.tab()
      expect(view.getByText('Gib den 6-stelligen Code ein')).toBeTruthy()
    })

    // "Up to 6 characters" is a vaguer way of saying "6-digit code", so the
    // code's own length is said only beside a drawn count.
    it('adds no character limit to the description unless the count is drawn', () => {
      const view = render(
        <>
          <TextField label="First label" oneTimeCode={6} />
          <TextField characterCount label="Second label" oneTimeCode={6} />
        </>,
      )
      const limits = view.getAllByText('Up to 6 characters')
      expect(limits).toHaveLength(1)
      expect(
        view.getByLabelText('Second label').getAttribute('aria-describedby'),
      ).toContain(limits[0]?.id)
    })

    it('reports a short code through the input’s own validity', async () => {
      const { input } = setup({ oneTimeCode: 6 })
      await userEvent.type(input, '123')
      if (!(input instanceof HTMLInputElement)) {
        throw new TypeError('expected the control to be an input')
      }
      expect(input.validity.tooShort).toBe(true)
    })

    it('draws the digits in the mono face, left to right in any direction', () => {
      const view = render(
        <div dir="rtl">
          <TextField label="Label" oneTimeCode={6} />
        </div>,
      )
      const input = view.getByLabelText('Label')
      expect(hasClasses(input, CLASSES.mono)).toBe(true)
      expect(getComputedStyle(input).direction).toBe('ltr')
    })

    it('leaves what the call site writes in place', () => {
      const { input } = setup({ autoComplete: 'off', oneTimeCode: 6 })
      expect(input.getAttribute('autocomplete')).toBe('off')
    })

    it('is ignored on a password field, and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { input } = setup({ oneTimeCode: 6, type: 'password' })
      expect(input.getAttribute('autocomplete')).toBeNull()
      expect(input.getAttribute('maxlength')).toBeNull()
      expect(input).toHaveProperty('type', 'password')
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('ignored on a password field'),
      )
      warn.mockRestore()
    })
  })

  describe('value', () => {
    it('accepts typing and reports the value', () => {
      const { input } = setup({ defaultValue: '' })
      fireEvent.change(input, { target: { value: 'typed' } })
      expect(input).toHaveProperty('value', 'typed')
    })

    it('does not accept input when disabled', () => {
      const { input } = setup({ isDisabled: true })
      expect(input).toHaveProperty('disabled', true)
    })
  })
})
