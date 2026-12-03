import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import Select from '.'
import { fieldChromeStyles } from '../../field/styles'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { atFootOfWindow, originOf } from '../../styles/overlay.testing'
import { colors, motion } from '../../tokens/design.tokens.stylex'
import Button from '../button'
import Dialog from '../dialog'
import ListBox from '../list-box'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for without
// depending on the browser having applied a rule these tests are the first
// thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  error: { color: colors.critical },
  // The focused border, which the box keeps while the list is open.
  focusedBorder: { borderColor: colors.ink },
  // `ink-muted`, which the placeholder, the label and the leading icon take.
  muted: { color: colors.inkMuted },
  // The curve the rest of the library turns a chevron on, read back through
  // the browser so the assertion pins the role rather than the cubic-bezier
  // it currently resolves to.
  standardEasing: { transitionTimingFunction: motion.easingStandard },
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

// The menu's selected container, read back through the browser.
const rowProbeStyles = stylex.create({
  selectedMenu: { backgroundColor: colors.tertiaryContainer },
})

const CLASSES = {
  disabledIcon: classesOf(stylex.props(kansoDisabled.colorContentGray)),
  error: classesOf(stylex.props(probeStyles.error)),
  focusedBorder: classesOf(stylex.props(probeStyles.focusedBorder)),
  muted: classesOf(stylex.props(probeStyles.muted)),
  value: classesOf(stylex.props(fieldChromeStyles.value)),
}

const OPTIONS = (
  <>
    <ListBox.Item id="first">First item</ListBox.Item>
    <ListBox.Item id="second">Second item</ListBox.Item>
    <ListBox.Item id="third">Third item</ListBox.Item>
  </>
)

// Sized in `em`, so it takes the slot's 20.
const ICON = <svg data-testid="icon" style={{ height: '1em', width: '1em' }} />

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

// The field fills what it is given, and React Aria clamps a popover to the
// viewport — so a field as wide as the runner's window would open a list
// narrower than itself for reasons that are the window's rather than the
// component's. A fixed width keeps the two comparable.
const WIDTH = { width: '320px' }

/** The box the field draws, which the press target and the icons sit in. */
function boxOf(view: ReturnType<typeof render>) {
  const box = view.container.querySelector('[role="group"]')
  if (!(box instanceof HTMLElement)) {
    throw new Error('expected the field to draw a box')
  }
  return box
}

// How far the chevron's middle sits from the box's.
function chevronOffCentre() {
  const view = setup()
  const box = view.container.querySelector('[role="group"]')
  if (box === null) {
    throw new Error('expected the field to draw a box')
  }
  const outer = box.getBoundingClientRect()
  const glyph = glyphOf(view).getBoundingClientRect()
  view.unmount()
  return glyph.top + glyph.height / 2 - (outer.top + outer.height / 2)
}

// The chevron is the only svg either field draws. Narrowed here rather than
// asserted at the call site, so a field that failed to draw one fails with
// that sentence instead of further down on a null.
function glyphOf(view: ReturnType<typeof render>) {
  const glyph = view.container.querySelector('svg')
  if (glyph === null) {
    throw new Error('expected the field to draw a chevron')
  }
  return glyph
}

/** Where `element` starts inside `ancestor`'s padding box, transforms aside. */
function offsetWithin(element: HTMLElement, ancestor: HTMLElement) {
  let offset = 0
  let at: Element | null = element
  while (at instanceof HTMLElement && at !== ancestor) {
    offset += at.offsetTop
    at = at.offsetParent
  }
  if (at !== ancestor) {
    throw new Error('expected the element to sit inside the surface')
  }
  return offset
}

/**
 * A press where `element` is drawn, landing on whatever the browser puts on
 * top there — which is the whole question for a box whose press target
 * covers it. Hit-tested by the page rather than clicked by a driver, since a
 * driver's pointer is a command to the whole page, and under a full run's
 * load those wait long enough to time a test out.
 */
function pressAt(element: Element) {
  const box = element.getBoundingClientRect()
  const hit = document.elementFromPoint(
    box.left + box.width / 2,
    box.top + box.height / 2,
  )
  if (hit === null) {
    throw new Error('expected something to be drawn there')
  }
  fireEvent.click(hit)
}

function setup(
  props: Partial<Parameters<typeof Select<object>>[0]> = {},
  container?: HTMLElement,
) {
  const view = render(
    <div style={WIDTH}>
      <Select label="Label" options={OPTIONS} {...props} />
    </div>,
    { baseElement: document.body, container },
  )
  return { ...view, trigger: view.getByRole('button', { name: /Label/ }) }
}

/** The surface the list opens on, once it has opened. */
async function surfaceOf(view: ReturnType<typeof render>) {
  const list = await view.findByRole('listbox')
  if (list.parentElement === null) {
    throw new Error('expected the list to sit on a surface')
  }
  return list.parentElement
}

/** The element React Aria draws the value in, styled by the field chrome. */
function valueOf(view: ReturnType<typeof render>) {
  const value = [...boxOf(view).querySelectorAll('*')].find((element) =>
    hasClasses(element, CLASSES.value),
  )
  if (!(value instanceof HTMLElement)) {
    throw new Error('expected the box to draw a value')
  }
  return value
}

describe('select', () => {
  describe('semantics', () => {
    it('renders a button named by its label', () => {
      const { trigger } = setup()
      expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
    })

    it('renders no list until it is opened', () => {
      const view = setup()
      expect(view.queryByRole('listbox')).toBeNull()
    })

    it('opens the list from the field', async () => {
      const view = setup()
      fireEvent.click(view.trigger)
      await waitFor(() => {
        expect(view.getByRole('listbox')).not.toBeNull()
      })
      expect(view.getAllByRole('option')).toHaveLength(3)
    })

    it('reports its disabled state', () => {
      const { trigger } = setup({ isDisabled: true })
      expect(trigger.getAttribute('disabled')).not.toBeNull()
    })

    // The error is what puts the field in its error state — the message,
    // the 2px border and aria-invalid all follow from it.
    it('reports an error on the field and shows it once', () => {
      const view = setup({
        description: 'Supporting line',
        error: 'Choose an item',
      })
      expect(view.getByText('Choose an item')).not.toBeNull()
      expect(view.queryByText('Supporting line')).toBeNull()
    })

    it('shows the description when there is no error', () => {
      const view = setup({ description: 'Supporting line' })
      expect(view.getByText('Supporting line')).not.toBeNull()
    })
  })

  // The whole box opens the list, which only holds while the press target
  // is what a pointer lands on. Every test here presses at real coordinates:
  // a click dispatched on the button itself skips hit testing, which is how
  // a box whose column covered the button passed every test above.
  describe('pressing the box', () => {
    it('puts the press target under every point across the box', () => {
      const { trigger } = setup()
      const box = trigger.getBoundingClientRect()
      for (const fraction of [0.05, 0.25, 0.5, 0.75, 0.95]) {
        const hit = document.elementFromPoint(
          box.left + box.width * fraction,
          box.top + box.height / 2,
        )
        expect(hit === trigger || trigger.contains(hit)).toBe(true)
      }
    })

    it('opens the list from a press in the middle of the box', async () => {
      const view = setup()
      pressAt(boxOf(view))
      await waitFor(() => {
        expect(view.getByRole('listbox')).not.toBeNull()
      })
      expect(view.trigger.getAttribute('aria-expanded')).toBe('true')
    })

    // Kanso's label sits above the box, as a native select's `<label>` does,
    // and a press on it moves focus to the field rather than opening it.
    it('focuses the field from a press on the label', () => {
      const view = setup()
      fireEvent.click(view.getByText('Label'))
      expect(view.trigger.contains(document.activeElement)).toBe(true)
      expect(view.queryByRole('listbox')).toBeNull()
    })

    it('opens the list inside a dialog and leaves the dialog open', async () => {
      const view = render(
        <Dialog defaultOpen>
          <Button>Open</Button>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Headline</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Select label="Label" options={OPTIONS} />
            </Dialog.Body>
          </Dialog.Content>
        </Dialog>,
      )
      await view.findByText('Label')
      pressAt(view.getByRole('button', { name: /Label/ }))
      await waitFor(() => {
        expect(view.getByRole('listbox')).not.toBeNull()
      })
      expect(view.getByRole('dialog', { name: 'Headline' })).not.toBeNull()
    })
  })

  describe('choosing', () => {
    it('chooses an option and closes the list', async () => {
      const view = setup()
      fireEvent.click(view.trigger)
      await waitFor(() => {
        expect(view.getByRole('listbox')).not.toBeNull()
      })

      fireEvent.click(view.getByRole('option', { name: 'Second item' }))

      await waitFor(() => {
        expect(view.queryByRole('listbox')).toBeNull()
      })
      expect(valueOf(view).textContent).toBe('Second item')
    })

    // The value is what the option is worth as text, which React Aria reads
    // off an option's children. An option here always wraps its headline in
    // the row, so ListBox.Item passes a plain-string headline through as the
    // option's text value; without that the field showed nothing at all.
    it('keeps its own choice from defaultValue', () => {
      const view = setup({ defaultValue: 'third' })
      expect(valueOf(view).textContent).toBe('Third item')
    })

    it('does not change on its own when controlled', async () => {
      const onChange = vi.fn<(key: unknown) => void>()
      const view = setup({ onChange, value: 'first' })
      fireEvent.click(view.trigger)
      await waitFor(() => {
        expect(view.getByRole('listbox')).not.toBeNull()
      })

      fireEvent.click(view.getByRole('option', { name: 'Second item' }))

      await waitFor(() => {
        expect(onChange).toHaveBeenCalledWith('second')
      })
      // The value is still the one it was told to show, not the one pressed.
      expect(valueOf(view).textContent).toBe('First item')
    })

    it('shows the placeholder while nothing is chosen', () => {
      const view = setup({ placeholder: 'Pick one' })
      expect(view.getByText('Pick one')).not.toBeNull()
    })
  })

  describe('keyboard', () => {
    it('opens the list from the keyboard', async () => {
      const view = setup()
      act(() => {
        view.trigger.focus()
      })
      fireEvent.keyDown(view.trigger, { key: 'ArrowDown' })
      fireEvent.keyUp(view.trigger, { key: 'ArrowDown' })

      await waitFor(() => {
        expect(view.getByRole('listbox')).not.toBeNull()
      })
    })

    it('closes on Escape', async () => {
      const view = setup()
      fireEvent.click(view.trigger)
      await waitFor(() => {
        expect(view.getByRole('listbox')).not.toBeNull()
      })

      fireEvent.keyDown(view.getByRole('listbox'), { key: 'Escape' })

      await waitFor(() => {
        expect(view.queryByRole('listbox')).toBeNull()
      })
    })
  })

  describe('the label', () => {
    // Kanso's label sits above the box whatever is chosen.
    it('sits above the box, chosen or not', () => {
      for (const defaultValue of [undefined, 'second']) {
        const view = setup({ defaultValue })
        expect(
          view.getByText('Label').getBoundingClientRect().bottom,
        ).toBeLessThanOrEqual(boxOf(view).getBoundingClientRect().top)
        view.unmount()
      }
    })

    // Kanso keeps a field's label in `ink-muted` while it is invalid: the
    // border and the message say so.
    it('stays ink-muted when there is an error', () => {
      const view = setup({ error: 'Choose an item' })
      expect(hasClasses(view.getByText('Label'), CLASSES.muted)).toBe(true)
      expect(hasClasses(view.getByText('Label'), CLASSES.error)).toBe(false)
    })
  })

  describe('focus', () => {
    // Opening the list moves focus into it, on an overlay outside the box,
    // so the box's `:focus-within` lets go. The box stays focused anyway,
    // which is what keeps its ring and its ink border while the list it
    // opened is up.
    it('keeps the box focused while the list is open', async () => {
      const view = setup()
      expect(hasClasses(boxOf(view), CLASSES.focusedBorder)).toBe(false)

      pressAt(boxOf(view))
      await view.findByRole('listbox')

      expect(view.trigger.contains(document.activeElement)).toBe(false)
      expect(hasClasses(boxOf(view), CLASSES.focusedBorder)).toBe(true)
      expect(getComputedStyle(boxOf(view)).outlineStyle).toBe('solid')
    })

    it('lets go of the focused state once the list closes', async () => {
      const view = setup()
      pressAt(boxOf(view))
      await view.findByRole('listbox')

      fireEvent.click(view.getByRole('option', { name: 'Second item' }))
      await waitFor(() => {
        expect(view.queryByRole('listbox')).toBeNull()
      })
      act(() => {
        view.trigger.blur()
      })

      expect(hasClasses(boxOf(view), CLASSES.focusedBorder)).toBe(false)
    })
  })

  describe('appearance', () => {
    // React Aria moves DOM focus to the option under the pointer, and the
    // browser can match that focus to `:focus-visible` while React Aria,
    // reading the pointer, reports no focus ring. The row's ring is drawn
    // from React Aria's state, so the browser's own `outline: auto` drew a
    // second, black one under the cursor.
    it('draws no outline on an option the pointer focused', async () => {
      const view = setup()
      // Opened by a pointer rather than a bare click: React Aria moves focus
      // on hover only once it has read the input in use as a pointer.
      fireEvent.pointerDown(view.trigger, { button: 0, pointerType: 'mouse' })
      fireEvent.pointerUp(view.trigger, { button: 0, pointerType: 'mouse' })
      const option = await view.findByRole('option', { name: 'Third item' })

      fireEvent.pointerOver(option, { pointerType: 'mouse' })
      fireEvent.pointerMove(option, { pointerType: 'mouse' })

      await waitFor(() => {
        expect(document.activeElement).toBe(option)
      })
      // What the browser's own ring answers to, so the case would fail on
      // the outline below rather than pass for want of it.
      expect(option.matches(':focus-visible')).toBe(true)
      expect(option).not.toHaveAttribute('data-focus-visible')
      expect(getComputedStyle(option).outlineStyle).toBe('none')
    })

    // The value's line is one line tall, so a chosen value too long for it
    // ends in an ellipsis before the chevron. React Aria draws the option's
    // own row there, so the text sits in the row's headline, several
    // elements inside the chrome's value — and an ellipsis on the chrome
    // never reached it, leaving the text cut off flat through a letter.
    it('cuts a long chosen value short with an ellipsis', () => {
      const LONG =
        'First item, with a headline long enough to run past the end of the box'
      const view = setup({
        defaultValue: 'long',
        options: <ListBox.Item id="long">{LONG}</ListBox.Item>,
      })
      const value = valueOf(view)
      const text = within(value).getByText(LONG)

      expect(getComputedStyle(text).textOverflow).toBe('ellipsis')
      expect(getComputedStyle(text).overflowX).toBe('hidden')
      expect(getComputedStyle(text).whiteSpace).toBe('nowrap')
      // Narrowed to the value's line rather than running past it, which is
      // what leaves the ellipsis something to cut.
      expect(text.scrollWidth).toBeGreaterThan(text.clientWidth)
      expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(
        value.getBoundingClientRect().right,
      )
    })

    // A placeholder is drawn on the same line, as React Aria's own text.
    it('cuts a long placeholder short with an ellipsis', () => {
      const LONG =
        'A placeholder long enough to run past the box and into the chevron'
      const view = setup({ placeholder: LONG })
      const text = within(valueOf(view)).getByText(LONG)

      expect(getComputedStyle(text).textOverflow).toBe('ellipsis')
      expect(getComputedStyle(text).overflowX).toBe('hidden')
      expect(text.scrollWidth).toBeGreaterThan(text.clientWidth)
      expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(
        valueOf(view).getBoundingClientRect().right,
      )
    })

    // The label is above the box, so the placeholder shows in `ink-muted`
    // from the start.
    it('draws the placeholder in ink-muted', () => {
      const view = setup({ placeholder: 'Pick one' })
      expect(hasClasses(valueOf(view), CLASSES.muted)).toBe(true)
      expect(valueOf(view).textContent).toBe('Pick one')
    })

    // Kanso's Select asks for the hand, since the whole box opens the list.
    it('shows the hand over the box', () => {
      const view = setup()
      expect(getComputedStyle(boxOf(view)).cursor).toBe('pointer')
    })

    // The press target covers the box rather than the value's line, so the
    // padding and the icons all open the list.
    it('covers the whole box with the press target', () => {
      const view = setup()
      const box = view.container.querySelector('[role="group"]')
      if (box === null) {
        throw new Error('expected the field to draw a box')
      }

      // The trigger covers the box, its 1px border included.
      expect(box.getBoundingClientRect().width).toBe(
        view.trigger.getBoundingClientRect().width,
      )
      expect(box.getBoundingClientRect().height).toBe(
        view.trigger.getBoundingClientRect().height,
      )
    })

    // The chevron is Kanso's 20px trailing icon, in `ink`, centred in the
    // box.
    it('centres the 20px chevron in the box', () => {
      expect(chevronOffCentre()).toBe(0)
      const view = setup()
      expect(glyphOf(view).getBoundingClientRect().width).toBe(20)
    })

    // The list is drawn under the field and as wide as it, which only
    // holds because the popover is anchored to the box rather than to the
    // button inside it.
    it('opens the list at the width of the field', async () => {
      const view = setup()
      const box = view.container.querySelector('[role="group"]')
      if (box === null) {
        throw new Error('expected the field to draw a box')
      }

      fireEvent.click(view.trigger)
      await waitFor(() => {
        expect(view.getByRole('listbox')).not.toBeNull()
      })

      // React Aria reports the anchor's width to the surface as a custom
      // property, and clamps the surface itself to the viewport — so what is
      // pinned here is what it was anchored to, which is the whole point:
      // anchored to the button inside the box, the list came out narrower
      // than the field by the icons either side of it.
      const surface = view.getByRole('listbox').parentElement
      expect(surface?.style.getPropertyValue('--trigger-width')).toBe(
        `${box.getBoundingClientRect().width}px`,
      )
    })

    // The list grows out of the field, from the edge it is anchored by:
    // down from its top edge under the field, and up from its bottom edge
    // when there is no room under the field and React Aria opens it above.
    it('grows the list down from its top edge under the field', async () => {
      const view = setup()

      fireEvent.click(view.trigger)
      const surface = await surfaceOf(view)

      expect(surface.getAttribute('data-placement')).toBe('bottom')
      expect(originOf(surface).y).toBeCloseTo(0)
    })

    it('grows the list up from its bottom edge above the field', async () => {
      const view = setup({}, atFootOfWindow())

      fireEvent.click(view.trigger)
      const surface = await surfaceOf(view)

      expect(surface.getAttribute('data-placement')).toBe('top')
      expect(originOf(surface).y).toBeCloseTo(1)
    })

    // The ListBox inside draws the room above its first option and below
    // its last itself, so the surface around it adds none: padded as well,
    // the list stood twice as far off both edges. Read from layout offsets
    // rather than from the boxes on screen, since the surface is still
    // scaling in as it opens.
    it('stands the first and last options 8dp off the surface', async () => {
      const view = setup()

      fireEvent.click(view.trigger)
      const surface = await surfaceOf(view)
      const options = view.getAllByRole('option')
      const first = options.at(0)
      const last = options.at(-1)
      if (first === undefined || last === undefined) {
        throw new Error('expected the list to hold options')
      }

      expect(offsetWithin(first, surface)).toBe(8)
      expect(
        surface.clientHeight - offsetWithin(last, surface) - last.offsetHeight,
      ).toBe(8)
    })
  })
  // Kanso's 20px leading icon, in the slot every field draws: 12 from the
  // box's outer edge, with the value 45 in, as Kanso's page puts it.
  describe('the leading icon', () => {
    it('draws the icon 12 from the edge and moves the value past it', () => {
      const view = setup({ defaultValue: 'second', leadingIcon: ICON })
      const box = boxOf(view).getBoundingClientRect()
      const icon = view.getByTestId('icon').getBoundingClientRect()

      expect(icon.width).toBe(20)
      expect(icon.left - box.left).toBe(12)
      expect(valueOf(view).getBoundingClientRect().left - box.left).toBe(45)
      expect(valueOf(view).textContent).toBe('Second item')
    })

    // The error goes to the border and the message, and the leading icon
    // stays `ink-muted` through it.
    it('draws the icon in ink-muted, with or without an error', () => {
      for (const error of [undefined, 'Choose an item']) {
        const view = setup({ error, leadingIcon: ICON })
        const slot = view.getByTestId('icon').parentElement

        if (!(slot instanceof HTMLElement)) {
          throw new Error('expected the icon to sit in its slot')
        }
        expect(hasClasses(slot, CLASSES.muted)).toBe(true)
        expect(hasClasses(slot, CLASSES.error)).toBe(false)
        view.unmount()
      }
    })

    // React Aria's Select hands the box no disabled state, so the icon dims
    // only because the field passes it on — see the box in the component.
    it('dims the icon while disabled', () => {
      const view = setup({ isDisabled: true, leadingIcon: ICON })
      const slot = view.getByTestId('icon').parentElement

      if (!(slot instanceof HTMLElement)) {
        throw new Error('expected the icon to sit in its slot')
      }
      expect(hasClasses(slot, CLASSES.disabledIcon)).toBe(true)
    })

    // The press target is drawn over the icon, so a press on the icon opens
    // the list like one anywhere else in the box.
    it('opens the list from a press on the icon', () => {
      const view = setup({ leadingIcon: ICON })
      const icon = view.getByTestId('icon').getBoundingClientRect()
      const hit = document.elementFromPoint(
        icon.left + icon.width / 2,
        icon.top + icon.height / 2,
      )

      expect(hit !== null && view.trigger.contains(hit)).toBe(true)
    })
  })

  // The turn is drawn from the motion tokens rather than written as literals,
  // which is what lets an app retime it: redeclaring
  // `--kui-motion-duration-short3` is the documented way to do that from
  // outside the StyleX toolchain, and a hard-coded duration ignores it.
  describe('the turn', () => {
    // On the document element rather than on a wrapper: StyleX compiles a
    // token into a variable of its own, declared once at the root as the
    // `--kui-*` custom property with its default as the fallback. Resolving
    // there is why an app sets these at the root too, and why setting one
    // further down reaches nothing.
    it('follows an override of the motion duration token', () => {
      const root = document.documentElement
      root.style.setProperty('--kui-motion-duration-short3', '640ms')

      try {
        const view = render(
          <div style={WIDTH}>
            <Select label="Label" options={OPTIONS} />
          </div>,
        )

        expect(getComputedStyle(glyphOf(view)).transitionDuration).toBe('0.64s')
      } finally {
        root.style.removeProperty('--kui-motion-duration-short3')
      }
    })

    // Named rather than left to fall to the CSS initial value, which is
    // `ease` — not the curve every other chevron here turns on.
    it('turns on the standard easing', () => {
      const probe = render(
        <div {...stylex.props(probeStyles.standardEasing)} />,
      )
      const swatch = probe.container.firstElementChild
      if (swatch === null) {
        throw new Error('expected the probe to render an element')
      }
      const expected = getComputedStyle(swatch).transitionTimingFunction
      probe.unmount()

      const view = render(
        <div style={WIDTH}>
          <Select label="Label" options={OPTIONS} />
        </div>,
      )

      expect(getComputedStyle(glyphOf(view)).transitionTimingFunction).toBe(
        expected,
      )
    })
  })
})

// Material Design draws an exposed dropdown menu as a menu, so the options in
// the popup are the menus page's rows — 48dp at its 12dp inset, the label in
// label-large, the menu's selected container — while a ListBox on the page
// keeps the lists page's 56dp row.
describe('options', () => {
  it('draws them as menu rows, where a ListBox on the page keeps list rows', async () => {
    const probe = render(
      <div
        data-testid="probe"
        {...stylex.props(rowProbeStyles.selectedMenu)}
      />,
    )
    const menuSelected = getComputedStyle(
      probe.getByTestId('probe'),
    ).backgroundColor
    probe.unmount()

    const page = render(
      <ListBox aria-label="Page list">
        <ListBox.Item id="page">Page item</ListBox.Item>
      </ListBox>,
    )
    const pageRow = getComputedStyle(
      page.getByRole('option', { name: 'Page item' }),
    )
    expect(pageRow.height).toBe('56px')
    expect(pageRow.paddingLeft).toBe('16px')
    page.unmount()

    const view = setup({ defaultValue: 'second' })
    fireEvent.click(view.trigger)
    const list = await view.findByRole('listbox')
    const first = getComputedStyle(
      within(list).getByRole('option', { name: 'First item' }),
    )
    const chosen = getComputedStyle(
      within(list).getByRole('option', { name: 'Second item' }),
    )

    expect(first.height).toBe('48px')
    expect([first.paddingLeft, first.paddingRight]).toEqual(['12px', '12px'])
    expect(chosen.backgroundColor).toBe(menuSelected)
  })

  it('heads a section at the menu inset its options take', async () => {
    const view = setup({
      options: (
        <ListBox.Section header="First group">
          <ListBox.Item id="first">First item</ListBox.Item>
        </ListBox.Section>
      ),
    })
    fireEvent.click(view.trigger)
    const list = await view.findByRole('listbox')

    expect(
      getComputedStyle(within(list).getByText('First group')).paddingLeft,
    ).toBe('12px')
  })
})
