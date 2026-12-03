import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import SearchField from '.'
import { rulesReaching } from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for
// without depending on the browser having applied a rule these tests are the
// first thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  errorText: { color: colors.critical },
  focusRing: { color: colors.focusRing },
  inkMutedText: { color: colors.inkMuted },
  inkText: { color: colors.ink },
  surface: { backgroundColor: colors.surfaceSunken },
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
  surface: classesOf(stylex.props(probeStyles.surface)),
}

/** The bar around the input. */
function barOf(input: HTMLElement) {
  const bar = input.parentElement
  if (!(bar instanceof HTMLElement)) {
    throw new Error('expected the input to sit in the bar')
  }
  return bar
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

/** The magnifier the bar opens on. */
function magnifierOf(bar: HTMLElement) {
  const glyph = bar.firstElementChild
  if (!(glyph instanceof SVGElement)) {
    throw new Error('expected the bar to open on the magnifier')
  }
  return glyph
}

/** A colour token as the browser resolves it, for comparing with a shadow. */
function resolvedColor(style: stylex.StyleXStyles) {
  const view = render(<span data-testid="probe" {...stylex.props(style)} />)
  const { color } = getComputedStyle(view.getByTestId('probe'))
  view.unmount()
  return color
}

/** Finishes the bar's transitions, so a computed style is the settled one. */
function settle(bar: HTMLElement) {
  for (const animation of bar.getAnimations()) {
    animation.finish()
  }
}

function setup(props: Partial<Parameters<typeof SearchField>[0]> = {}) {
  const view = render(
    <SearchField label="Label" placeholder="Supporting text" {...props} />,
  )
  return {
    ...view,
    input: view.getByRole('searchbox', { name: 'Label' }),
  }
}

describe('search field', () => {
  describe('semantics', () => {
    // getByRole with a name resolves through the accessible name, so finding
    // the input this way is the label association itself — and the label is
    // read rather than seen, which is what the hidden wrapper is for.
    it('renders a search box named by a label that is not shown', () => {
      const { input } = setup()
      expect(input.tagName).toBe('INPUT')
      expect(input.getAttribute('type')).toBe('search')
      expect(input.getAttribute('placeholder')).toBe('Supporting text')
    })

    // iOS shows its Search key only for a search input inside a form with an
    // action, and the field is meant to work with `onSubmit` alone.
    it('asks an on-screen keyboard for a Search key', () => {
      const { input } = setup()
      expect(input.getAttribute('enterkeyhint')).toBe('search')
    })

    it('takes another Enter key from the call site', () => {
      const { input } = setup({ enterKeyHint: 'go' })
      expect(input.getAttribute('enterkeyhint')).toBe('go')
    })

    it('associates the description with the input', () => {
      const view = setup({ description: 'Supporting line' })
      expect(view.input.getAttribute('aria-describedby')?.split(' ')).toContain(
        view.getByText('Supporting line').id,
      )
    })

    it('marks the input invalid and shows the error', () => {
      const view = setup({ error: 'Enter a keyword.' })
      expect(view.input.getAttribute('aria-invalid')).toBe('true')
      expect(
        hasClasses(
          view.getByText('Enter a keyword.').parentElement ?? view.container,
          CLASSES.errorText,
        ),
      ).toBe(true)
    })
  })

  describe('value', () => {
    it('keeps its own value when uncontrolled', () => {
      const { input } = setup()
      fireEvent.change(input, { target: { value: 'typed' } })
      expect(input).toHaveProperty('value', 'typed')
    })

    // Controlled means the call site owns the value: typing reports it and
    // nothing moves until the prop comes back different.
    it('reports without moving when controlled', () => {
      const onChange = vi.fn<(value: string) => void>()
      const { input } = setup({ onChange, value: 'kept' })
      fireEvent.change(input, { target: { value: 'typed' } })
      expect(onChange).toHaveBeenCalledWith('typed')
      expect(input).toHaveProperty('value', 'kept')
    })

    it('submits the value on Enter', () => {
      const onSubmit = vi.fn<(value: string) => void>()
      const { input } = setup({ defaultValue: 'typed', onSubmit })
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(onSubmit).toHaveBeenCalledWith('typed')
    })

    it('shows the clear button only while it holds something, and clears from it', () => {
      const onClear = vi.fn<() => void>()
      const view = setup({ onClear })
      expect(view.queryByRole('button', { name: 'Clear search' })).toBeNull()

      fireEvent.change(view.input, { target: { value: 'typed' } })
      fireEvent.click(view.getByRole('button', { name: 'Clear search' }))
      expect(view.input).toHaveProperty('value', '')
      expect(onClear).toHaveBeenCalledTimes(1)
      expect(view.queryByRole('button', { name: 'Clear search' })).toBeNull()
    })

    it('takes another name for the clear button', () => {
      const view = setup({ clearLabel: 'Reset', defaultValue: 'typed' })
      expect(view.getByRole('button', { name: 'Reset' })).not.toBeNull()
    })

    it('clears on Escape', () => {
      const { input } = setup({ defaultValue: 'typed' })
      fireEvent.keyDown(input, { key: 'Escape' })
      expect(input).toHaveProperty('value', '')
    })

    it('disables the input and the clear button', () => {
      const view = setup({ defaultValue: 'typed', isDisabled: true })
      expect(view.input).toHaveProperty('disabled', true)
      expect(view.getByRole('button', { name: 'Clear search' })).toHaveProperty(
        'disabled',
        true,
      )
    })
  })

  describe('focus', () => {
    // Kanso rings the whole pill, 2px of `focus-ring` 2px outside it, while
    // the input inside it is focused, and changes nothing else.
    it('rings the pill while the input is focused', () => {
      const ring = resolvedColor(probeStyles.focusRing)
      const { input } = setup()
      const bar = barOf(input)
      const resting = getComputedStyle(bar).backgroundColor
      expect(getComputedStyle(bar).outlineStyle).toBe('none')

      act(() => {
        input.focus()
      })
      settle(bar)
      expect({
        background: getComputedStyle(bar).backgroundColor,
        colour: getComputedStyle(bar).outlineColor,
        offset: getComputedStyle(bar).outlineOffset,
        style: getComputedStyle(bar).outlineStyle,
        width: getComputedStyle(bar).outlineWidth,
      }).toEqual({
        background: resting,
        colour: ring,
        offset: '2px',
        style: 'solid',
        width: '2px',
      })

      act(() => {
        input.blur()
      })
      settle(bar)
      expect(getComputedStyle(bar).outlineStyle).toBe('none')
    })

    // Kanso's search page names no error state, so the pill takes
    // TextField's: a 2px `critical` border, with the padding giving the
    // border's width back so the magnifier and the text stay still.
    it('draws an invalid pill a 2px critical border without moving its contents', () => {
      const critical = resolvedColor(probeStyles.errorText)
      const valid = setup()
      const before = magnifierOf(barOf(valid.input)).getBoundingClientRect()
      const left = before.left - barOf(valid.input).getBoundingClientRect().left
      valid.unmount()

      const { input } = setup({ error: 'Enter a keyword.' })
      const bar = barOf(input)
      const style = getComputedStyle(bar)
      expect({
        colour: style.borderTopColor,
        style: style.borderTopStyle,
        width: style.borderTopWidth,
      }).toEqual({ colour: critical, style: 'solid', width: '2px' })
      expect(
        magnifierOf(bar).getBoundingClientRect().left -
          bar.getBoundingClientRect().left,
      ).toBe(left)
    })

    it('draws no error border on a disabled pill', () => {
      const { input } = setup({ error: 'Enter a keyword.', isDisabled: true })
      expect(getComputedStyle(barOf(input)).borderTopWidth).toBe('0px')
    })

    // The input's line is only part of the pill: a press on the magnifier,
    // the padding or the strips above and below the text focused nothing
    // until the pill handed it on.
    it.each([
      ['the bar around the input', (bar: HTMLElement) => bar],
      ['the magnifier', (bar: HTMLElement) => bar.querySelector('svg') ?? bar],
    ])('focuses the input from a press on %s', (_case, target) => {
      const { input } = setup()
      const pressed = target(barOf(input))
      expect(pressed).not.toBe(input)

      fireEvent.pointerDown(pressed, { button: 0 })

      expect(document.activeElement).toBe(input)
    })

    // The clear button is a press of its own: it clears and hands focus back
    // to the input rather than to the bar or the page.
    it('leaves a press on the clear button to the button', () => {
      const { getByRole, input } = setup({ defaultValue: 'typed' })
      const clear = getByRole('button')

      act(() => {
        fireEvent.pointerDown(clear, { button: 0 })
        fireEvent.pointerUp(clear, { button: 0 })
        fireEvent.click(clear)
      })

      expect(input).toHaveProperty('value', '')
      expect(document.activeElement).toBe(input)
    })

    it('takes no press while disabled', () => {
      const { input } = setup({ isDisabled: true })
      const before = document.activeElement

      fireEvent.pointerDown(barOf(input), { button: 0 })

      expect(document.activeElement).toBe(before)
      expect(document.activeElement).not.toBe(input)
    })

    it('shows a text cursor over the whole bar', () => {
      const { input } = setup()
      expect(getComputedStyle(barOf(input)).cursor).toBe('text')
    })

    // The clear button is disabled with the field and shows the cursor every
    // disabled button does, so the bar and the input show it too.
    it('shows one disabled cursor over the bar, the input and the clear button', () => {
      const view = setup({ defaultValue: 'typed', isDisabled: true })
      const button = view.getByRole('button', { name: 'Clear search' })
      expect({
        bar: getComputedStyle(barOf(view.input)).cursor,
        button: getComputedStyle(button).cursor,
        input: getComputedStyle(view.input).cursor,
      }).toEqual({
        bar: 'not-allowed',
        button: 'not-allowed',
        input: 'not-allowed',
      })
    })
  })

  describe('appearance', () => {
    it('draws the pill on surface-sunken', () => {
      const { input } = setup()
      expect(hasClasses(barOf(input), CLASSES.surface)).toBe(true)
    })

    // Kanso's magnifier is `ink-muted`, as the placeholder is, and the value
    // the person types is `ink`.
    it('draws the magnifier and the placeholder in ink-muted and the value in ink', () => {
      const inkMuted = resolvedColor(probeStyles.inkMutedText)
      const ink = resolvedColor(probeStyles.inkText)
      expect(ink).not.toBe(inkMuted)
      const { input } = setup()
      const bar = barOf(input)
      expect({
        magnifier: getComputedStyle(magnifierOf(bar)).color,
        placeholder: getComputedStyle(input, '::placeholder').color,
        value: getComputedStyle(input).color,
      }).toEqual({ magnifier: inkMuted, placeholder: inkMuted, value: ink })
    })

    // The magnifier's own colour would otherwise hold against the pill's
    // faded one, as it would against the `GrayText` forced colours gives it.
    it('fades the magnifier with the rest of a disabled pill', () => {
      const { input } = setup({ isDisabled: true })
      const bar = barOf(input)
      const faded = getComputedStyle(bar).color
      expect(faded).not.toBe(resolvedColor(probeStyles.inkMutedText))
      expect(getComputedStyle(magnifierOf(bar)).color).toBe(faded)
    })

    // A translated placeholder is the one most likely to outrun the input,
    // and it was cut off mid-glyph.
    it('ends a placeholder wider than the input in an ellipsis', () => {
      const { input } = setup({
        placeholder:
          'Supporting text long enough to run well past the end of the bar it sits in',
      })
      expect(getComputedStyle(input).textOverflow).toBe('ellipsis')
    })

    // Kanso's pill changes only the cursor on hover, and the clear button
    // draws its own layers, so no rule reaching the pill, hovered, pressed
    // or under the button, paints it anything but its resting fill.
    it('paints no layer of its own on hover or press', () => {
      const { input } = setup({ defaultValue: 'typed' })
      const backgrounds = new Set(
        rulesReaching(barOf(input), { holding: 'hover: hover' })
          .map((rule) => rule.style.getPropertyValue('background-color'))
          .filter((colour) => colour !== ''),
      )
      expect(backgrounds.size).toBe(1)
    })

    // Kanso's pill: 48 tall with the pill corner, the magnifier 16 in and
    // the text 10 past it, and the small clear button's icon ending 6 inside
    // the button, itself at the 16 of end padding.
    it("lays the pill out to Kanso's page", () => {
      const { input } = setup({ defaultValue: 'typed' })
      const bar = barOf(input)
      const edge = bar.getBoundingClientRect()
      const glyph = bar.firstElementChild
      const clearIcon = bar.querySelector('button svg')
      if (
        !(glyph instanceof SVGElement) ||
        !(clearIcon instanceof SVGElement)
      ) {
        throw new Error(
          'expected the bar to hold the magnifier and the clear icon',
        )
      }
      expect(edge.height).toBe(48)
      // A full corner: any radius from half the height up draws a pill.
      expect(
        Number.parseFloat(getComputedStyle(bar).borderTopLeftRadius),
      ).toBeGreaterThanOrEqual(24)
      expect(glyph.getBoundingClientRect().width).toBe(20)
      expect(glyph.getBoundingClientRect().left - edge.left).toBe(16)
      expect(input.getBoundingClientRect().left - edge.left).toBe(46)
      expect(edge.right - clearIcon.getBoundingClientRect().right).toBe(22)
    })
  })
})
