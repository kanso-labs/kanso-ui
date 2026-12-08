/* oxlint-disable typescript/no-deprecated -- `showSelectedIcon` is deprecated, still works, and is what these tests draw the check with */
import type { ComponentProps, ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import SegmentedControl from '.'
import { firePointer } from '../../hooks/useRipple.testing'
import { layerVars } from '../../styles/state-layer.stylex'
import {
  declarationsHeld,
  reducedMotionOf,
} from '../../styles/stylesheet.testing'
import { colors, stateLayerOpacity } from '../../tokens/design.tokens.stylex'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for without
// depending on the browser having applied a rule these tests are the first
// thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  // Kanso's chosen segment: lifted onto the surface. There is one chosen
  // container whether or not the deprecated check is drawn, so the two
  // names below are the same probe.
  chosenContainer: { backgroundColor: colors.kansoSurface },
  chosenUnmarked: { backgroundColor: colors.kansoSurface },
  disabledContainer: {
    borderColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContainer} * 100%), transparent)`,
  },
  disabledContent: {
    color: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`,
  },
  // The share of the layer a ripple's fade leaves it — see `RETURNING` in
  // ./index.tsx.
  focusLayer: {
    opacity: `calc(${stateLayerOpacity.kansoFocus} * ${layerVars.returning})`,
  },
  // The glyph slot is the only thing in a segment sized in Kanso's 18px
  // icon font, which is what tells it apart from the spacer it sits in.
  glyphSlot: { fontSize: '18px' },
  hidden: { opacity: 0 },
  hoverLayer: {
    opacity: `calc(${stateLayerOpacity.kansoHover} * ${layerVars.returning})`,
  },
  pressedLayer: { opacity: stateLayerOpacity.kansoPressed },
  selected: { color: colors.ink },
  selectedUnmarked: { color: colors.ink },
  stateLayer: { backgroundColor: 'currentColor' },
  unselected: { color: colors.inkMuted },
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
  chosenContainer: classesOf(stylex.props(probeStyles.chosenContainer)),
  chosenUnmarked: classesOf(stylex.props(probeStyles.chosenUnmarked)),
  disabledContainer: classesOf(stylex.props(probeStyles.disabledContainer)),
  disabledContent: classesOf(stylex.props(probeStyles.disabledContent)),
  focusLayer: classesOf(stylex.props(probeStyles.focusLayer)),
  glyphSlot: classesOf(stylex.props(probeStyles.glyphSlot)),
  hidden: classesOf(stylex.props(probeStyles.hidden)),
  hoverLayer: classesOf(stylex.props(probeStyles.hoverLayer)),
  pressedLayer: classesOf(stylex.props(probeStyles.pressedLayer)),
  selected: classesOf(stylex.props(probeStyles.selected)),
  selectedUnmarked: classesOf(stylex.props(probeStyles.selectedUnmarked)),
  stateLayer: classesOf(stylex.props(probeStyles.stateLayer)),
  unselected: classesOf(stylex.props(probeStyles.unselected)),
}

// A container of a given width, for a track squeezed below what it asks.
const sizeStyles = stylex.create({
  width: (width: string) => ({ inlineSize: width }),
})

// The query a forced-colours rule is held under, for `declarationsHeld`.
const FORCED = 'forced-colors: active'

const FIRST = ['first']
const SECOND = ['second']
const THIRD = ['third']
const FIRST_AND_THIRD = ['first', 'third']

const ICON = <svg aria-hidden="true" data-testid="icon" viewBox="0 0 24 24" />

// A button after the set, for focus to leave it to. Found in its own
// container, since the set's queries are bound to the whole document.
function buttonOutside() {
  const button = render(<button type="button">After</button>).container
    .firstElementChild
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error('expected a button')
  }
  return button
}

// Which segments are chosen, as each one reports it to a screen reader.
function checked(view: ReturnType<typeof setup>) {
  return view
    .getAllByRole('radio')
    .map((radio) => radio.getAttribute('aria-checked'))
}

// The chosen container is an element React Aria renders inside the chosen
// segment alone, so an unchosen segment has none at all. It is the segment's
// only child element that is a div — the state layer, the glyph, the label
// and the ripple are all spans.
//
// Throws rather than returning null, so its callers read straight through;
// `hasContainer` is the one for asking whether a segment has one.
function containerOf(segment: Element) {
  const found = segment.querySelector(':scope > div')
  if (!(found instanceof HTMLElement)) {
    throw new Error('expected the segment to carry a chosen container')
  }
  return found
}

// Every container the track is drawing, which is two while one is sliding.
function containersIn(view: ReturnType<typeof setup>) {
  return [...view.container.querySelectorAll('button > div')]
}

// The two leading corners of the container drawn in one segment, under a
// given selection.
function cornersFor(keys: string[], index: number) {
  const view = setup({ defaultSelectedKeys: keys })
  const style = getComputedStyle(containerOf(view.getAllByRole('radio')[index]))
  const corners = [style.borderStartStartRadius, style.borderStartEndRadius]
  view.unmount()
  return corners
}

// The glyph slot, which every segment that could ever draw a check or an
// icon carries whether or not it is drawing one, inside its leading spacer.
function glyphSlotOf(segment: Element) {
  const found = [...segment.querySelectorAll('span')].find((child) =>
    hasClasses(child, CLASSES.glyphSlot),
  )
  if (!(found instanceof HTMLElement)) {
    throw new Error('expected the segment to carry a glyph slot')
  }
  return found
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

function hasContainer(segment: Element) {
  return segment.querySelector(':scope > div') !== null
}

// Three segments of an icon each and no label, the second chosen.
function iconOnly(dir: 'ltr' | 'rtl') {
  return render(
    <div dir={dir}>
      <SegmentedControl aria-label="Label" defaultSelectedKeys={SECOND}>
        <SegmentedControl.Segment
          aria-label="First item"
          icon={ICON}
          id="first"
        />
        <SegmentedControl.Segment
          aria-label="Second item"
          icon={ICON}
          id="second"
        />
        <SegmentedControl.Segment
          aria-label="Third item"
          icon={ICON}
          id="third"
        />
      </SegmentedControl>
    </div>,
  )
}

// The label. The glyph slot, the state layer and the ripple surface are
// spans too, and it is the only one of the four holding text.
function labelOf(segment: Element) {
  const found = [...segment.children].find(
    (child) => child.tagName === 'SPAN' && child.textContent !== '',
  )
  if (!(found instanceof HTMLElement)) {
    throw new Error('expected the segment to carry a label')
  }
  return found
}

// How wide each of the default set's labels is laid out, to the fraction of
// a pixel, measured where nothing cuts it. A range over the text rather than
// `scrollWidth`, which rounds.
function labelWidths() {
  const view = setup()
  const widths = view.getAllByRole('radio').map((segment) => {
    const range = document.createRange()
    range.selectNodeContents(labelOf(segment))
    return range.getBoundingClientRect().width
  })
  view.unmount()
  return widths
}

// The state layer, above the container and below the label. `currentColor`
// is what nothing else in the segment is painted with.
function layerOf(segment: Element) {
  const found = [...segment.children].find((child) =>
    hasClasses(child, CLASSES.stateLayer),
  )
  if (!(found instanceof HTMLElement)) {
    throw new Error('expected the segment to carry a state layer')
  }
  return found
}

// A press with a mouse, in the order the browser makes it: the pointer goes
// down, the browser focuses the segment under it, and the click follows. A
// synthetic pointerdown moves no focus, so that step is taken by hand.
function pointerPress(segment: HTMLElement) {
  fireEvent.pointerDown(segment, { button: 0, pointerType: 'mouse' })
  act(() => {
    segment.focus()
  })
  fireEvent.pointerUp(segment, { button: 0, pointerType: 'mouse' })
  fireEvent.click(segment)
}

// A key pressed and let go on the focused segment.
function press(segment: Element, key: string) {
  fireEvent.keyDown(segment, { key })
  fireEvent.keyUp(segment, { key })
}

// The default set's three segments, each with the given icon, if any.
function segmentsWith(icon?: ReactNode) {
  return (
    <>
      <SegmentedControl.Segment icon={icon} id="first">
        First item
      </SegmentedControl.Segment>
      <SegmentedControl.Segment icon={icon} id="second">
        Second item
      </SegmentedControl.Segment>
      <SegmentedControl.Segment icon={icon} id="third">
        Third item
      </SegmentedControl.Segment>
    </>
  )
}

// Every transition the track has running, played out.
//
// A width read straight after a press is not the width of either state: the
// glyph slot's own size and the label's margins both transition, so for a
// moment the track still holds the shape it is leaving. That shape is the one
// the width tests are checking is the same as the one it is arriving at, so
// reading it early is how a test of this passes with the defect still in
// place — which is what an earlier draft of those tests did.
//
// Waiting on the animations rather than on a clock is what keeps that
// deterministic. There is nothing to advance here: a CSS transition runs on
// the document timeline, which fake timers do not drive, and polling for a
// settled value would race the thing being measured.
async function settle(track: Element) {
  await Promise.all(
    track.getAnimations({ subtree: true }).map(async (animation) => {
      try {
        await animation.finished
      } catch {
        // A transition interrupted by the next press is cancelled rather
        // than finished, and rejects.
      }
    }),
  )
}

function setup(
  props: Partial<Parameters<typeof SegmentedControl>[0]> = {},
  children?: Parameters<typeof SegmentedControl>[0]['children'],
) {
  return render(
    <SegmentedControl aria-label="Label" {...props}>
      {children ?? (
        <>
          <SegmentedControl.Segment id="first">
            First item
          </SegmentedControl.Segment>
          <SegmentedControl.Segment id="second">
            Second item
          </SegmentedControl.Segment>
          <SegmentedControl.Segment id="third">
            Third item
          </SegmentedControl.Segment>
        </>
      )}
    </SegmentedControl>,
  )
}

// The default set drawing the deprecated check, in a container wide enough
// for all of it. The test frame is 414px wide, which a Kanso track holding
// the check's room overflows, and a squeezed track drops its glyphs.
function setupChecked(
  props: Partial<Parameters<typeof SegmentedControl>[0]> = {},
  children?: Parameters<typeof SegmentedControl>[0]['children'],
) {
  return render(
    <div {...stylex.props(sizeStyles.width('2000px'))}>
      <SegmentedControl aria-label="Label" showSelectedIcon {...props}>
        {children ?? segmentsWith()}
      </SegmentedControl>
    </div>,
  )
}

// The leading and trailing spacers, in that order: the children laid out
// in flow that hold no text, which the label is the one that does.
function spacersOf(segment: Element) {
  const found = [...segment.children].filter(
    (child) =>
      getComputedStyle(child).position === 'static' && child.textContent === '',
  )
  if (found.length !== 2) {
    throw new Error('expected the segment to carry two spacers')
  }
  return found
}

// How wide each spacer of a segment is drawn, leading first.
function spacerWidths(segment: Element) {
  return spacersOf(segment).map(
    (spacer) => spacer.getBoundingClientRect().width,
  )
}

// The default set in a container of the given width, drawing the deprecated
// check, since what a squeezed track does with a glyph is what these measure.
function squeezed(
  width: number,
  props: Partial<Parameters<typeof SegmentedControl>[0]> = {},
  icon?: ReactNode,
) {
  return render(
    <div {...stylex.props(sizeStyles.width(`${width}px`))}>
      <SegmentedControl
        aria-label="Label"
        defaultSelectedKeys={FIRST}
        showSelectedIcon
        {...props}
      >
        {segmentsWith(icon)}
      </SegmentedControl>
    </div>,
  )
}

function trackOf(segment: Element) {
  const track = segment.parentElement
  if (track === null) {
    throw new Error('expected the segment to sit in a track')
  }
  return track
}

/**
 * What the container's transition reaches `element` as — the duration it
 * rests at, the duration `@media (prefers-reduced-motion: reduce)` gives it,
 * and the properties it names — read out of the stylesheet through the
 * shared walker in src/styles/stylesheet.testing.ts. This file once drove
 * Chromium's media emulation for it instead, which is what timed out a
 * different handful of these tests on every full run; AGENTS.md, "Media
 * queries a test cannot set", has the account.
 */
function transitionRules(element: Element) {
  return {
    ...reducedMotionOf(element, 'transition-duration'),
    properties: reducedMotionOf(element, 'transition-property').resting,
  }
}

// The widest of the default set's labels, measured where nothing cuts it.
function widestLabel() {
  const view = setup()
  const widest = Math.max(
    ...view
      .getAllByRole('radio')
      .map((segment) => labelOf(segment).scrollWidth),
  )
  view.unmount()
  return widest
}

// One press, played out, and what the track measures once it has settled.
async function widthAfterPressing(segment: Element) {
  const track = trackOf(segment)
  fireEvent.click(segment)
  await settle(track)
  return track.getBoundingClientRect().width
}

// A call site's own element in place of the plain <button>: the same tag, as
// React Aria requires, marked so a test can tell this one rendered. Hoisted,
// since react-perf rejects a function built at the prop.
function wrapped(props: ComponentProps<'button'>) {
  return createElement('button', { ...props, 'data-wrapped': '' })
}

// The same, writing down the selected state it was handed beside the props.
function wrappedWithState(
  props: ComponentProps<'button'>,
  state: { isSelected: boolean },
) {
  return createElement('button', {
    ...props,
    'data-state-selected': String(state.isSelected),
  })
}

describe('segmented control', () => {
  // React Aria maps the selection mode onto two different sets of roles, and
  // both are the right ones: one of several is a radio group, any of several
  // is a toolbar of two-state buttons. Pinned here because the mapping is
  // what a screen reader announces, and it is not visible in the styles.
  describe('semantics', () => {
    it('is a radio group of radios while one is chosen', () => {
      const view = setup({ defaultSelectedKeys: SECOND })
      expect(view.getByRole('radiogroup', { name: 'Label' })).not.toBeNull()

      const radios = view.getAllByRole('radio')
      expect(radios).toHaveLength(3)
      expect(radios[1].getAttribute('aria-checked')).toBe('true')
      expect(radios[0].getAttribute('aria-checked')).toBe('false')
    })

    it('is a toolbar of two-state buttons while several may be', () => {
      const view = setup({
        defaultSelectedKeys: FIRST_AND_THIRD,
        selectionMode: 'multiple',
      })
      expect(view.getByRole('toolbar', { name: 'Label' })).not.toBeNull()

      const buttons = view.getAllByRole('button')
      expect(buttons).toHaveLength(3)
      expect(buttons[0].getAttribute('aria-pressed')).toBe('true')
      expect(buttons[1].getAttribute('aria-pressed')).toBe('false')
    })

    it('names each segment by its label', () => {
      const view = setup()
      expect(view.getByRole('radio', { name: 'First item' })).not.toBeNull()
    })

    // React Aria joins a toggle to its group's selection by its id alone, so
    // a segment without one keeps a pressed state of its own and is announced
    // as a button. The type is what stops one being written; `tsc -b` fails
    // here once the directive has nothing to expect.
    it('requires an id on every segment', () => {
      // @ts-expect-error -- a segment without an id is not part of the set
      const unkeyed = <SegmentedControl.Segment>Label</SegmentedControl.Segment>

      expect(unkeyed).toBeDefined()
    })

    it('reports a disabled segment as one', () => {
      const view = setup(
        {},
        <>
          <SegmentedControl.Segment id="first">
            First item
          </SegmentedControl.Segment>
          <SegmentedControl.Segment id="second" isDisabled>
            Second item
          </SegmentedControl.Segment>
        </>,
      )
      expect(view.getAllByRole('radio')[1].hasAttribute('disabled')).toBe(true)
    })
  })

  describe('selection', () => {
    it('keeps its own from defaultSelectedKeys', () => {
      const view = setup({ defaultSelectedKeys: SECOND })
      expect(view.getAllByRole('radio')[1].getAttribute('aria-checked')).toBe(
        'true',
      )
    })

    it('chooses the segment that is pressed', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const [first, second] = view.getAllByRole('radio')

      fireEvent.click(second)

      expect(second.getAttribute('aria-checked')).toBe('true')
      expect(first.getAttribute('aria-checked')).toBe('false')
    })

    it('replaces rather than adds while one is chosen', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const radios = view.getAllByRole('radio')

      fireEvent.click(radios[1])
      fireEvent.click(radios[2])

      expect(
        radios.map((radio) => radio.getAttribute('aria-checked')),
      ).toStrictEqual(['false', 'false', 'true'])
    })

    it('adds rather than replaces while several may be', () => {
      const view = setup({
        defaultSelectedKeys: FIRST,
        selectionMode: 'multiple',
      })
      const buttons = view.getAllByRole('button')

      fireEvent.click(buttons[1])

      expect(
        buttons.map((button) => button.getAttribute('aria-pressed')),
      ).toStrictEqual(['true', 'true', 'false'])
    })

    // A radio group always holds a choice, and so does the page's
    // single-select set: React Aria's own default lets a press clear it,
    // which left a radio group with nothing checked.
    it('keeps the chosen segment chosen when it is pressed again', () => {
      const onSelectionChange = vi.fn<(keys: Set<unknown>) => void>()
      const view = setup({ defaultSelectedKeys: FIRST, onSelectionChange })
      const [first] = view.getAllByRole('radio')

      fireEvent.click(first)
      act(() => {
        first.focus()
      })
      press(first, ' ')

      expect(checked(view)).toStrictEqual(['true', 'false', 'false'])
      for (const [keys] of onSelectionChange.mock.calls) {
        expect(keys.size).toBe(1)
      }
    })

    it('lets a press clear the choice when empty selection is allowed', () => {
      const view = setup({
        defaultSelectedKeys: FIRST,
        disallowEmptySelection: false,
      })

      fireEvent.click(view.getAllByRole('radio')[0])

      expect(checked(view)).toStrictEqual(['false', 'false', 'false'])
    })

    it('lets a press turn a segment off while several may be', () => {
      const view = setup({
        defaultSelectedKeys: FIRST,
        selectionMode: 'multiple',
      })
      const buttons = view.getAllByRole('button')

      fireEvent.click(buttons[0])

      expect(buttons[0].getAttribute('aria-pressed')).toBe('false')
    })

    it('does not choose on its own when controlled', () => {
      const onSelectionChange = vi.fn<(keys: unknown) => void>()
      const view = setup({ onSelectionChange, selectedKeys: FIRST })
      const [first, second] = view.getAllByRole('radio')

      fireEvent.click(second)

      expect(onSelectionChange).toHaveBeenCalledTimes(1)
      expect(first.getAttribute('aria-checked')).toBe('true')
      expect(second.getAttribute('aria-checked')).toBe('false')
    })
  })

  describe('keyboard', () => {
    // The radio group pattern rather than React Aria's toolbar: an arrow
    // moves focus and the choice together, so what a screen reader announces
    // on arrival is the segment now checked, and it wraps at both ends.
    it('moves to a segment and chooses it with the arrow keys, wrapping at the ends', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const [first, second, third] = view.getAllByRole('radio')

      act(() => {
        first.focus()
      })
      press(first, 'ArrowRight')
      expect(document.activeElement).toBe(second)
      expect(checked(view)).toStrictEqual(['false', 'true', 'false'])

      press(second, 'ArrowRight')
      press(third, 'ArrowRight')
      expect(document.activeElement).toBe(first)
      expect(checked(view)).toStrictEqual(['true', 'false', 'false'])

      press(first, 'ArrowLeft')
      expect(document.activeElement).toBe(third)
      expect(checked(view)).toStrictEqual(['false', 'false', 'true'])
    })

    it('takes up and down as back and on, as a radio group does', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const [first, second] = view.getAllByRole('radio')

      act(() => {
        first.focus()
      })
      press(first, 'ArrowDown')
      expect(checked(view)).toStrictEqual(['false', 'true', 'false'])

      press(second, 'ArrowUp')
      expect(document.activeElement).toBe(first)
      expect(checked(view)).toStrictEqual(['true', 'false', 'false'])
    })

    it('moves to the first and last segment, choosing each, with Home and End', () => {
      const view = setup({ defaultSelectedKeys: SECOND })
      const [first, second, third] = view.getAllByRole('radio')

      act(() => {
        second.focus()
      })
      press(second, 'End')
      expect(document.activeElement).toBe(third)
      expect(checked(view)).toStrictEqual(['false', 'false', 'true'])

      press(third, 'Home')
      expect(document.activeElement).toBe(first)
      expect(checked(view)).toStrictEqual(['true', 'false', 'false'])
    })

    // A real Tab, through the browser: which segment it lands on is the
    // browser's decision, made from the Tab order the set leaves it.
    it('takes one Tab stop, on the chosen segment', async () => {
      const view = render(
        <>
          <button type="button">Before</button>
          <SegmentedControl aria-label="Label" defaultSelectedKeys={SECOND}>
            <SegmentedControl.Segment id="first">
              First item
            </SegmentedControl.Segment>
            <SegmentedControl.Segment id="second">
              Second item
            </SegmentedControl.Segment>
            <SegmentedControl.Segment id="third">
              Third item
            </SegmentedControl.Segment>
          </SegmentedControl>
          <button type="button">After</button>
        </>,
      )

      act(() => {
        view.getByRole('button', { name: 'Before' }).focus()
      })
      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(
        view.getByRole('radio', { name: 'Second item' }),
      )

      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(
        view.getByRole('button', { name: 'After' }),
      )
    })

    // React Aria's toolbar hands focus back to the segment it last left from
    // whenever focus comes back into the set, and a press is focus coming
    // back too: the pressed segment was chosen while focus went to the one
    // the keyboard had left, and the next arrow moved on from there.
    it('keeps focus on the segment a pointer pressed, wherever the keyboard left it', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const [first, , third] = view.getAllByRole('radio')
      const outside = buttonOutside()

      act(() => {
        first.focus()
      })
      act(() => {
        outside.focus()
      })
      pointerPress(third)

      expect(document.activeElement).toBe(third)
      expect(checked(view)).toStrictEqual(['false', 'false', 'true'])

      press(third, 'ArrowRight')
      expect(document.activeElement).toBe(first)
      expect(checked(view)).toStrictEqual(['true', 'false', 'false'])
    })

    it('keeps focus on the segment a pointer pressed while several may be chosen', () => {
      const view = setup({ selectionMode: 'multiple' })
      const [first, second] = view.getAllByRole('button')
      const outside = buttonOutside()

      act(() => {
        first.focus()
      })
      act(() => {
        outside.focus()
      })
      pointerPress(second)

      expect(document.activeElement).toBe(second)
      expect(second).toHaveAttribute('aria-pressed', 'true')
    })

    // The toolbar's half of it still stands for the keyboard: focus coming
    // back into the set by any other way returns to where it left.
    it('still hands focus back to the segment it left from when it returns by another way', () => {
      const view = setup({ selectionMode: 'multiple' })
      const [, second, third] = view.getAllByRole('button')
      const outside = buttonOutside()

      act(() => {
        second.focus()
      })
      act(() => {
        outside.focus()
      })
      act(() => {
        third.focus()
      })

      expect(document.activeElement).toBe(second)
    })

    // Focus can still be put on a segment that is not the chosen one, by a
    // call site or a pointer, and Home there is a move of no distance that
    // still has to choose.
    it('chooses the focused segment when a key leaves focus where it is', () => {
      const view = setup({ defaultSelectedKeys: SECOND })
      const [first] = view.getAllByRole('radio')

      act(() => {
        first.focus()
      })
      press(first, 'Home')

      expect(document.activeElement).toBe(first)
      expect(checked(view)).toStrictEqual(['true', 'false', 'false'])
    })

    it('passes over a disabled segment', () => {
      const view = setup(
        { defaultSelectedKeys: FIRST },
        <>
          <SegmentedControl.Segment id="first">
            First item
          </SegmentedControl.Segment>
          <SegmentedControl.Segment id="second" isDisabled>
            Second item
          </SegmentedControl.Segment>
          <SegmentedControl.Segment id="third">
            Third item
          </SegmentedControl.Segment>
        </>,
      )
      const [first, , third] = view.getAllByRole('radio')

      act(() => {
        first.focus()
      })
      press(first, 'ArrowRight')

      expect(document.activeElement).toBe(third)
      expect(checked(view)).toStrictEqual(['false', 'false', 'true'])
    })

    // Right and left follow the track, so under `dir="rtl"` the right arrow
    // heads for the segment drawn to the right, which is the one before.
    it('turns right and left over in a right-to-left track', () => {
      const view = render(
        <div dir="rtl">
          <SegmentedControl aria-label="Label" defaultSelectedKeys={SECOND}>
            <SegmentedControl.Segment id="first">
              First item
            </SegmentedControl.Segment>
            <SegmentedControl.Segment id="second">
              Second item
            </SegmentedControl.Segment>
            <SegmentedControl.Segment id="third">
              Third item
            </SegmentedControl.Segment>
          </SegmentedControl>
        </div>,
      )
      const [first, second, third] = view.getAllByRole('radio')
      expect(first.getBoundingClientRect().left).toBeGreaterThan(
        second.getBoundingClientRect().left,
      )

      act(() => {
        second.focus()
      })
      press(second, 'ArrowRight')
      expect(document.activeElement).toBe(first)

      press(first, 'ArrowLeft')
      expect(document.activeElement).toBe(second)
      press(second, 'ArrowLeft')
      expect(document.activeElement).toBe(third)
    })

    // Through `onSelectionChange` like any other choice, so a controlled set
    // hears of it and moves only once its keys come back.
    it('reports an arrow-key choice without making it when controlled', () => {
      const onSelectionChange = vi.fn<(keys: Set<unknown>) => void>()
      const view = setup({ onSelectionChange, selectedKeys: FIRST })
      const [first, second] = view.getAllByRole('radio')

      act(() => {
        first.focus()
      })
      press(first, 'ArrowRight')

      expect(document.activeElement).toBe(second)
      expect(onSelectionChange).toHaveBeenCalledTimes(1)
      expect([...onSelectionChange.mock.calls[0][0]]).toStrictEqual(['second'])
      expect(checked(view)).toStrictEqual(['true', 'false', 'false'])
    })

    // A numeric key has to come back from the element a number, or it never
    // matches the one React Aria's selection holds.
    it('chooses a segment with a numeric key', () => {
      const view = setup(
        { defaultSelectedKeys: [1] },
        <>
          <SegmentedControl.Segment id={1}>First item</SegmentedControl.Segment>
          <SegmentedControl.Segment id={2}>
            Second item
          </SegmentedControl.Segment>
        </>,
      )
      const [first] = view.getAllByRole('radio')

      act(() => {
        first.focus()
      })
      press(first, 'ArrowRight')

      expect(checked(view)).toStrictEqual(['false', 'true'])
    })

    it('leaves an arrow held with a modifier to the browser', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const [first] = view.getAllByRole('radio')

      act(() => {
        first.focus()
      })
      fireEvent.keyDown(first, { altKey: true, key: 'ArrowRight' })

      expect(checked(view)).toStrictEqual(['true', 'false', 'false'])
    })

    // Choosing several is a toolbar rather than a radio group, and React Aria
    // gives the two the same keys: the arrows move focus between segments
    // and choose nothing, Space and Enter toggle the focused segment on its
    // own, and Tab leaves the set rather than stepping through it.
    it('moves between segments with the arrow keys, choosing nothing, while several may be', () => {
      const view = setup({
        defaultSelectedKeys: FIRST,
        selectionMode: 'multiple',
      })
      const buttons = view.getAllByRole('button')

      act(() => {
        buttons[0].focus()
      })
      fireEvent.keyDown(buttons[0], { key: 'ArrowRight' })
      fireEvent.keyUp(buttons[0], { key: 'ArrowRight' })

      expect(document.activeElement).toBe(buttons[1])
      expect(
        buttons.map((button) => button.getAttribute('aria-pressed')),
      ).toStrictEqual(['true', 'false', 'false'])
    })

    it('toggles the focused segment alone with Space and Enter while several may be', () => {
      const view = setup({
        defaultSelectedKeys: FIRST,
        selectionMode: 'multiple',
      })
      const buttons = view.getAllByRole('button')

      act(() => {
        buttons[1].focus()
      })
      fireEvent.keyDown(buttons[1], { key: ' ' })
      fireEvent.keyUp(buttons[1], { key: ' ' })
      expect(
        buttons.map((button) => button.getAttribute('aria-pressed')),
      ).toStrictEqual(['true', 'true', 'false'])

      fireEvent.keyDown(buttons[1], { key: 'Enter' })
      fireEvent.keyUp(buttons[1], { key: 'Enter' })
      expect(
        buttons.map((button) => button.getAttribute('aria-pressed')),
      ).toStrictEqual(['true', 'false', 'false'])
    })

    // A synthetic Tab moves nothing by itself, so this reads React Aria's
    // half of it: focus is handed to the last segment and the key is left to
    // the browser, whose own Tab then carries it out of the set from there.
    it('leaves the set on Tab rather than stepping through it while several may be', () => {
      const view = setup({ selectionMode: 'multiple' })
      const buttons = view.getAllByRole('button')

      act(() => {
        buttons[0].focus()
      })
      const leftToBrowser = fireEvent.keyDown(buttons[0], { key: 'Tab' })

      expect(leftToBrowser).toBe(true)
      expect(document.activeElement).toBe(buttons[2])
    })
  })

  // The check is deprecated: Kanso draws none, and `showSelectedIcon` still
  // draws Material Design's. These pin that it still works.
  describe('the check', () => {
    it('is not drawn unless the set asks for it', () => {
      const view = setup({ defaultSelectedKeys: SECOND })
      expect(view.container.querySelectorAll('button svg')).toHaveLength(0)
    })

    // The page draws it in the icon slot, so a segment with an icon of its
    // own shows the icon until it is chosen and the check after.
    it('is drawn on the chosen segment alone', () => {
      const view = setupChecked({ defaultSelectedKeys: SECOND })
      const svgs = view.container.querySelectorAll('button svg')
      expect(svgs).toHaveLength(1)
      expect(
        view.getAllByRole('radio')[1].querySelector('span > svg'),
      ).not.toBeNull()
    })

    it('is left out when the set turns it off', () => {
      const view = setupChecked({
        defaultSelectedKeys: SECOND,
        showSelectedIcon: false,
      })
      expect(view.container.querySelectorAll('button svg')).toHaveLength(0)
    })

    it('replaces the segment icon while chosen, and not before', () => {
      const view = setupChecked(
        { defaultSelectedKeys: FIRST },
        <>
          <SegmentedControl.Segment icon={ICON} id="first">
            First item
          </SegmentedControl.Segment>
          <SegmentedControl.Segment icon={ICON} id="second">
            Second item
          </SegmentedControl.Segment>
        </>,
      )
      const [first, second] = view.getAllByRole('radio')

      expect(first.querySelector('[data-testid="icon"]')).toBeNull()
      expect(second.querySelector('[data-testid="icon"]')).not.toBeNull()
    })

    it('leaves a segment icon alone when the set turns it off', () => {
      const view = setup(
        { defaultSelectedKeys: FIRST, showSelectedIcon: false },
        <SegmentedControl.Segment icon={ICON} id="first">
          First item
        </SegmentedControl.Segment>,
      )
      expect(
        view.getByRole('radio').querySelector('[data-testid="icon"]'),
      ).not.toBeNull()
    })
  })

  // The check used to be laid out beside the label, so it was part of the
  // segment's content size — and with `1fr` columns, every column is as wide
  // as the widest segment asks. The widest segment was therefore whichever
  // one was chosen, and the whole track grew and shrank with the choice.
  //
  // The three labels the default set carries are of different lengths, which
  // is what lets the check change which of them is the widest. A set of
  // equal labels would pass every one of these with the defect in place.
  describe("the track's width", () => {
    // Guards the three below: a track measuring zero, or labels that were
    // all one width, would make an unchanging width prove nothing.
    it('is measurable, and its labels are of different widths', () => {
      const view = setupChecked({ defaultSelectedKeys: FIRST })
      const segments = view.getAllByRole('radio')
      const labels = segments.map(
        (segment) => labelOf(segment).getBoundingClientRect().width,
      )

      expect(
        trackOf(segments[0]).getBoundingClientRect().width,
      ).toBeGreaterThan(0)
      expect(new Set(labels).size).toBe(labels.length)
    })

    it('does not change as the choice moves between segments', async () => {
      const view = setupChecked({ defaultSelectedKeys: FIRST })
      const segments = view.getAllByRole('radio')
      const widths = [trackOf(segments[0]).getBoundingClientRect().width]

      for (const segment of segments) {
        // Sequential on purpose: each press has to have settled before the
        // next one starts, or the width read is one part-way between them.
        // oxlint-disable-next-line eslint/no-await-in-loop -- see above
        widths.push(await widthAfterPressing(segment))
      }

      expect(new Set(widths).size).toBe(1)
    })

    // A set allowing an empty choice is cleared by pressing the chosen
    // segment, which used to take the check out of the track and shrink it a
    // second time.
    it('does not change when the choice is cleared', async () => {
      const view = setupChecked({
        defaultSelectedKeys: FIRST,
        disallowEmptySelection: false,
      })
      const first = view.getAllByRole('radio')[0]
      const chosen = trackOf(first).getBoundingClientRect().width

      const cleared = await widthAfterPressing(first)

      expect(first.getAttribute('aria-checked')).toBe('false')
      expect(cleared).toBe(chosen)
    })

    // Choosing several draws several checks, so the defect compounded rather
    // than cancelling out.
    it('does not change as segments are added to the choice', async () => {
      const view = setupChecked({
        defaultSelectedKeys: FIRST,
        selectionMode: 'multiple',
      })
      const buttons = view.getAllByRole('button')
      const widths = [trackOf(buttons[0]).getBoundingClientRect().width]

      for (const button of buttons.slice(1)) {
        // oxlint-disable-next-line eslint/no-await-in-loop -- see the test above
        widths.push(await widthAfterPressing(button))
      }

      expect(new Set(widths).size).toBe(1)
    })

    // The room the glyph needs belongs to the segment rather than to the
    // choice, so drawing one costs the label nothing: a label that fits
    // unchosen fits chosen, and none of the three ever truncates.
    it('leaves the label the same room whether or not a glyph is drawn', async () => {
      const view = setupChecked({ defaultSelectedKeys: FIRST })
      const second = view.getAllByRole('radio')[1]
      const unchosen = labelOf(second).getBoundingClientRect().width

      await widthAfterPressing(second)

      expect(labelOf(second).getBoundingClientRect().width).toBe(unchosen)
    })

    it('never truncates a label, chosen or not', async () => {
      const view = setupChecked({ defaultSelectedKeys: FIRST })
      const segments = view.getAllByRole('radio')
      const overflowing: string[] = []

      for (const segment of segments) {
        // oxlint-disable-next-line eslint/no-await-in-loop -- see the widths test above
        await widthAfterPressing(segment)
        for (const each of segments) {
          const label = labelOf(each)
          if (label.scrollWidth > label.clientWidth) {
            overflowing.push(label.textContent)
          }
        }
      }

      expect(overflowing).toStrictEqual([])
    })

    // The other half of what the room buys: a label that did not move for
    // the slot would have the check drawn against its first characters — on
    // the widest segment, which is the one whose label fills its column
    // exactly.
    it('leaves the page gap between the glyph and the label', async () => {
      const view = setupChecked({ defaultSelectedKeys: FIRST })
      const segments = view.getAllByRole('radio')
      const gaps: number[] = []

      for (const segment of segments) {
        // oxlint-disable-next-line eslint/no-await-in-loop -- see the widths test above
        await widthAfterPressing(segment)
        gaps.push(
          labelOf(segment).getBoundingClientRect().left -
            glyphSlotOf(segment).getBoundingClientRect().right,
        )
      }

      expect(gaps.filter((gap) => gap < 8)).toStrictEqual([])
    })

    // And what splitting the room across both sides buys. A whole reserve on
    // the leading side would hold the track just as still, and leave every
    // label that draws no glyph sitting 13px right of where it belongs.
    //
    // Measured from the padding box rather than the border box, since every
    // segment but the first drops its leading rule to share its neighbour's
    // — so a segment's own borders are not symmetric and its content's
    // centre is not the centre of what it draws.
    it('centres a label with nothing drawn beside it', () => {
      const view = setupChecked({ defaultSelectedKeys: FIRST })
      const second = view.getAllByRole('radio')[1]
      const segment = second.getBoundingClientRect()
      const label = labelOf(second).getBoundingClientRect()
      const rules = getComputedStyle(second)

      const leading =
        label.left - segment.left - parseFloat(rules.borderInlineStartWidth)
      const trailing =
        segment.right - parseFloat(rules.borderInlineEndWidth) - label.right

      expect(leading).toBeCloseTo(trailing, 1)
    })

    // The mechanism the rest rest on: the room is two spacers either side of
    // the label, half on each side while nothing is drawn and all of it on
    // the leading side, where the slot sits, once something is. The total is
    // the same in both states, so the segment asks for the same width.
    it('keeps the same room either side of the label in both states', () => {
      const view = setupChecked({ defaultSelectedKeys: FIRST })
      const [chosen, unchosen] = view.getAllByRole('radio')

      expect(spacerWidths(chosen)).toStrictEqual([34, 8])
      expect(spacerWidths(unchosen)).toStrictEqual([21, 21])
    })

    // A set that can draw neither a check nor an icon has no slot to keep
    // room for, and reserving it would be dead space in every segment.
    it('keeps no room when the set draws no check and no segment has an icon', () => {
      const view = setupChecked({
        defaultSelectedKeys: FIRST,
        showSelectedIcon: false,
      })

      expect(spacerWidths(view.getAllByRole('radio')[0])).toStrictEqual([8, 8])
    })
  })

  // A track squeezed below the width it asks for — long labels on a phone —
  // gives the room back before it cuts a label. The widths are worked out
  // from the labels as this browser draws them rather than written down, so
  // the font a run happens to have changes nothing about what is checked.
  describe('a narrow track', () => {
    // Columns 26px wider than the widest label: the reserve alone was 26 on
    // top of the padding, so every label but the shortest was cut, while
    // given back it leaves each one room to spare.
    it('gives the room back before cutting a label', async () => {
      const widest = widestLabel()
      const view = squeezed(3 * (widest + 26))
      const segments = view.getAllByRole('radio')

      expect(trackOf(segments[0]).getBoundingClientRect().width).toBeCloseTo(
        3 * (widest + 26),
        0,
      )
      await waitFor(() => {
        expect(
          segments
            .map((segment) => labelOf(segment))
            .filter((label) => label.scrollWidth > label.clientWidth)
            .map((label) => label.textContent),
        ).toStrictEqual([])
      })
    })

    // The chosen segment keeps its glyph and the gap beside it whatever
    // happens, so it is the spacers of the others that went to nothing.
    it('keeps the glyph and its gap while giving the rest back', () => {
      const widest = widestLabel()
      const view = squeezed(3 * (widest + 26))
      const [chosen, , third] = view.getAllByRole('radio')

      expect(spacerWidths(chosen)[0]).toBeGreaterThanOrEqual(26)
      expect(spacerWidths(third).every((width) => width < 21)).toBe(true)
    })

    it('titles a label it cuts with the label, and nothing it does not', async () => {
      const widest = widestLabel()
      const view = squeezed(3 * (widest + 4))
      const labels = view
        .getAllByRole('radio')
        .map((segment) => labelOf(segment))

      await waitFor(() => {
        for (const label of labels) {
          const cut = label.scrollWidth > label.clientWidth
          expect(label.getAttribute('title')).toBe(
            cut ? label.textContent : null,
          )
        }
      })
      expect(labels.some((label) => label.hasAttribute('title'))).toBe(true)
    })

    it('drops the title once the label fits again', async () => {
      const widest = widestLabel()
      const view = squeezed(3 * (widest + 4))
      const second = labelOf(view.getAllByRole('radio')[1])
      await waitFor(() => {
        expect(second.getAttribute('title')).toBe('Second item')
      })

      view.rerender(
        <div {...stylex.props(sizeStyles.width('2000px'))}>
          <SegmentedControl
            aria-label="Label"
            defaultSelectedKeys={FIRST}
            showSelectedIcon
          >
            <SegmentedControl.Segment id="first">
              First item
            </SegmentedControl.Segment>
            <SegmentedControl.Segment id="second">
              Second item
            </SegmentedControl.Segment>
            <SegmentedControl.Segment id="third">
              Third item
            </SegmentedControl.Segment>
          </SegmentedControl>
        </div>,
      )

      await waitFor(() => {
        expect(second.hasAttribute('title')).toBe(false)
      })
    })
  })

  // A track narrow enough that a glyph would cut a label the segment could
  // otherwise show whole: the set stops drawing glyphs, and the chosen
  // segment says so by its lifted container and heavier label alone. Columns 10px wider
  // than the widest label's content box, which holds every label bare and
  // none of them beside a glyph's 26.
  describe('a track a glyph would crowd', () => {
    it('draws no glyph and cuts no label', async () => {
      const widest = widestLabel()
      const view = squeezed(3 * (widest + 27), {}, ICON)
      const segments = view.getAllByRole('radio')

      await waitFor(() => {
        expect(
          segments
            .map((segment) => labelOf(segment))
            .filter((label) => label.scrollWidth > label.clientWidth)
            .map((label) => label.textContent),
        ).toStrictEqual([])
      })
      expect(view.queryAllByTestId('icon')).toStrictEqual([])
      expect(
        segments.map((segment) => glyphSlotOf(segment).childElementCount),
      ).toStrictEqual([0, 0, 0])
    })

    it('draws the chosen segment lifted, with no glyph to say so', async () => {
      const widest = widestLabel()
      const view = squeezed(3 * (widest + 27), {}, ICON)
      const chosen = view.getAllByRole('radio')[0]

      await waitFor(() => {
        expect(hasClasses(chosen, CLASSES.selectedUnmarked)).toBe(true)
      })
      expect(hasClasses(containerOf(chosen), CLASSES.chosenUnmarked)).toBe(true)
    })

    // Choosing several, a chosen segment whose label fits beside the check
    // and one whose label does not are still drawn alike: the decision is
    // the set's, not each segment's. The columns' content box lies halfway
    // between what "First item" and "Third item" need beside a glyph, so
    // the first would keep its check if each segment decided for itself.
    it('draws every chosen segment alike while several are chosen', async () => {
      const [firstWidth, , thirdWidth] = labelWidths()
      expect(thirdWidth - firstWidth).toBeGreaterThan(4)
      const view = squeezed(3 * ((firstWidth + thirdWidth) / 2 + 26 + 17), {
        defaultSelectedKeys: FIRST_AND_THIRD,
        selectionMode: 'multiple',
      })
      const [first, , third] = view.getAllByRole('button')

      await waitFor(() => {
        expect(
          [first, third].map((segment) =>
            hasClasses(segment, CLASSES.selectedUnmarked),
          ),
        ).toStrictEqual([true, true])
      })
      expect(
        [first, third].map((segment) => glyphSlotOf(segment).childElementCount),
      ).toStrictEqual([0, 0])
    })

    // A set choosing one asks of every segment whether its label would be
    // cut beside a check, not only of the chosen one, so choosing another
    // never turns the checks off or on. The columns' content box lies
    // halfway between what "First item" and "Second item" need beside a
    // glyph: the chosen first has room for its check, and the second would
    // not if it were chosen.
    it('decides by every segment rather than the chosen one', async () => {
      const [firstWidth, secondWidth] = labelWidths()
      expect(secondWidth - firstWidth).toBeGreaterThan(4)
      const view = squeezed(3 * ((firstWidth + secondWidth) / 2 + 26 + 17))
      const chosen = view.getAllByRole('radio')[0]

      await waitFor(() => {
        expect(hasClasses(chosen, CLASSES.selectedUnmarked)).toBe(true)
      })
      expect(glyphSlotOf(chosen).childElementCount).toBe(0)
    })

    // The glyphs come back as the room does, and the track keeps its width
    // across both, since the room a glyph keeps is never given up to it.
    it('draws its glyphs again once there is room', async () => {
      const widest = widestLabel()
      const view = squeezed(3 * (widest + 27), {}, ICON)
      const chosen = view.getAllByRole('radio')[0]
      await waitFor(() => {
        expect(view.queryAllByTestId('icon')).toStrictEqual([])
      })

      view.rerender(
        <div {...stylex.props(sizeStyles.width('2000px'))}>
          <SegmentedControl
            aria-label="Label"
            defaultSelectedKeys={FIRST}
            showSelectedIcon
          >
            {segmentsWith(ICON)}
          </SegmentedControl>
        </div>,
      )

      await waitFor(() => {
        expect(view.queryAllByTestId('icon')).toHaveLength(2)
      })
      expect(glyphSlotOf(chosen).childElementCount).toBe(1)
      expect(hasClasses(chosen, CLASSES.selected)).toBe(true)
    })

    // A segment that never draws a glyph has no glyph to cut its label with,
    // so a long label there leaves its neighbours' icons where they are. The
    // columns' content box holds "First item" beside its icon and not
    // "Second item" beside one, which the second never draws.
    it('leaves the glyphs alone for a label beside no glyph', async () => {
      const [firstWidth, secondWidth] = labelWidths()
      const view = render(
        <div
          {...stylex.props(
            sizeStyles.width(
              `${3 * ((firstWidth + secondWidth) / 2 + 26 + 17)}px`,
            ),
          )}
        >
          <SegmentedControl
            aria-label="Label"
            defaultSelectedKeys={SECOND}
            showSelectedIcon={false}
          >
            <SegmentedControl.Segment icon={ICON} id="first">
              First item
            </SegmentedControl.Segment>
            <SegmentedControl.Segment id="second">
              Second item
            </SegmentedControl.Segment>
            <SegmentedControl.Segment id="third">
              Third item
            </SegmentedControl.Segment>
          </SegmentedControl>
        </div>,
      )

      // Settled once the layout effects have measured and any report has
      // reached the set, which a frame is enough for.
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      expect(view.queryAllByTestId('icon')).toHaveLength(1)
    })

    it('leaves a track with room drawing its glyphs', async () => {
      const view = squeezed(2000, {}, ICON)
      await waitFor(() => {
        expect(view.queryAllByTestId('icon')).toHaveLength(2)
      })
      expect(glyphSlotOf(view.getAllByRole('radio')[0]).childElementCount).toBe(
        1,
      )
    })
  })

  // A segment with an icon and no label is the icon alone, so it has no label
  // to keep room beside and no reason to stand the icon off centre.
  describe('an icon-only segment', () => {
    it.each(['ltr', 'rtl'] as const)(
      'centres its icon in the segment, %s',
      (dir) => {
        const view = iconOnly(dir)
        const offsets = view.getAllByRole('radio').map((segment) => {
          const box = segment.getBoundingClientRect()
          const glyph = glyphSlotOf(segment).getBoundingClientRect()
          return Math.abs(
            glyph.left + glyph.width / 2 - (box.left + box.width / 2),
          )
        })

        expect(offsets.every((offset) => offset <= 1)).toBe(true)
      },
    )

    // The icon is all that tells it from its neighbours, so a check in its
    // place would hide which of them is chosen; the lifted container and the
    // heavier weight say so instead.
    it('keeps its icon while chosen, on the lifted container', () => {
      const view = iconOnly('ltr')
      const chosen = view.getAllByRole('radio')[1]

      expect(chosen.querySelector('[data-testid="icon"]')).not.toBeNull()
      expect(hasClasses(chosen, CLASSES.selectedUnmarked)).toBe(true)
    })

    it('is named by its aria-label', () => {
      const view = iconOnly('ltr')
      expect(view.getByRole('radio', { name: 'Second item' })).not.toBeNull()
    })
  })

  describe('the ripple', () => {
    it('renders a surface to grow in', () => {
      const view = setup()
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).not.toBeNull()
    })

    it('renders none when the segment turns it off', () => {
      const view = setup(
        {},
        <SegmentedControl.Segment disableRipple id="first">
          First item
        </SegmentedControl.Segment>,
      )
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).toBeNull()
    })

    it('renders none while the segment is disabled', () => {
      const view = setup(
        {},
        <SegmentedControl.Segment id="first" isDisabled>
          First item
        </SegmentedControl.Segment>,
      )
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).toBeNull()
    })

    // A disabled set disables its segments through React Aria's group state
    // rather than their props, and the ripple has to hear of it: a press
    // that started one on a disabled segment waited for a click the segment
    // never receives.
    it('renders none while the whole set is disabled', () => {
      const view = setup({ isDisabled: true })
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).toBeNull()
    })

    // The ripple runs its own handling first and then the call site's
    // handler of the same name. Spread beside the ripple's own, the call
    // site's were written over, and none of the six ran.
    it('calls every pointer handler the call site passed', () => {
      const handlers = {
        onClick: vi.fn<() => void>(),
        onContextMenu: vi.fn<() => void>(),
        onPointerCancel: vi.fn<() => void>(),
        onPointerDown: vi.fn<() => void>(),
        onPointerLeave: vi.fn<() => void>(),
        onPointerUp: vi.fn<() => void>(),
      }
      const view = setup(
        {},
        <SegmentedControl.Segment id="first" {...handlers}>
          First item
        </SegmentedControl.Segment>,
      )
      const segment = view.getByRole('radio')

      firePointer(segment, 'pointerdown', { buttons: 1 })
      // React derives a leave from the bubbling `pointerout`.
      firePointer(segment, 'pointerout', {
        buttons: 1,
        relatedTarget: document.body,
      })
      firePointer(segment, 'pointercancel', { buttons: 1 })
      firePointer(segment, 'pointerup', { buttons: 0 })
      fireEvent.click(segment)
      fireEvent.contextMenu(segment)

      for (const handler of Object.values(handlers)) {
        expect(handler).toHaveBeenCalled()
      }
    })
  })

  // React Aria builds a toggle button's DOM props from an allowlist: no
  // keyboard handler is on it, and of the `aria-*` props only the labelling
  // four and the state it manages itself. Everything else a call site passes
  // is dropped before it reaches the element, which is what
  // `src/render/aria.tsx` exists to put back. Chip's tests, copied.
  describe('what it puts on the element', () => {
    it('calls a keyboard handler the call site passed', () => {
      const onKeyDown = vi.fn<() => void>()
      const onKeyUp = vi.fn<() => void>()
      const view = setup(
        {},
        <SegmentedControl.Segment
          id="first"
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
        >
          First item
        </SegmentedControl.Segment>,
      )
      const segment = view.getByRole('radio')

      fireEvent.keyDown(segment, { key: 'a' })
      fireEvent.keyUp(segment, { key: 'a' })

      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(onKeyUp).toHaveBeenCalledTimes(1)
    })

    // React Aria wraps a handler it is given so that it stops propagation
    // unless the handler asks otherwise, which is its convention rather than
    // the DOM's. On the element directly it bubbles, so an Escape pressed on
    // a segment inside a dialog still reaches the dialog.
    //
    // The segment has to carry its own handler for this to mean anything:
    // React Aria installs no wrapper when there is none to wrap, so a segment
    // without one bubbles either way.
    it('lets that handler bubble to an ancestor', () => {
      const onAncestorKeyDown = vi.fn<() => void>()
      const onKeyDown = vi.fn<() => void>()
      const view = render(
        // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the listener is the subject of the test
        <div onKeyDown={onAncestorKeyDown}>
          <SegmentedControl aria-label="Label">
            <SegmentedControl.Segment id="first" onKeyDown={onKeyDown}>
              First item
            </SegmentedControl.Segment>
          </SegmentedControl>
        </div>,
      )

      fireEvent.keyDown(view.getByRole('radio'), { key: 'Escape' })

      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(onAncestorKeyDown).toHaveBeenCalledTimes(1)
    })

    it('keeps the non-labelling aria attributes the call site set', () => {
      const view = setup(
        {},
        <SegmentedControl.Segment
          aria-controls="panel"
          aria-keyshortcuts="Control+K"
          id="first"
        >
          First item
        </SegmentedControl.Segment>,
      )
      const segment = view.getByRole('radio')

      expect(segment).toHaveAttribute('aria-controls', 'panel')
      expect(segment).toHaveAttribute('aria-keyshortcuts', 'Control+K')
    })

    // The labelling four are React Aria's own, and may combine with what a
    // parent gives through context, so they are left to it rather than
    // written over with the call site's copy.
    it('leaves the labelling attributes to React Aria', () => {
      const view = setup(
        {},
        <SegmentedControl.Segment aria-label="Label" id="first">
          First item
        </SegmentedControl.Segment>,
      )
      const segment = view.getByRole('radio')

      expect(segment).toHaveAttribute('aria-label', 'Label')
      // The state React Aria manages itself still reaches the element too.
      expect(segment).toHaveAttribute('aria-checked', 'false')
    })
  })

  // React Aria's `render` is how a call site swaps in an element of its own,
  // and what the segment adds past React Aria — the props above, and its
  // styles — has to reach that element too.
  describe('a render function from the call site', () => {
    it('renders the element it returns, with the classes the segment carries', () => {
      const plain = setup(
        {},
        <SegmentedControl.Segment id="first">
          First item
        </SegmentedControl.Segment>,
      )
      const classes = plain.getByRole('radio').className
      plain.unmount()
      // Two empty class lists would compare equal however the styles were
      // lost.
      expect(classes).not.toBe('')

      const view = setup(
        {},
        <SegmentedControl.Segment id="first" render={wrapped}>
          First item
        </SegmentedControl.Segment>,
      )
      const segment = view.getByRole('radio')

      expect(segment).toHaveAttribute('data-wrapped')
      expect(segment.className).toBe(classes)
    })

    it('hands it the render state', () => {
      const view = setup(
        { defaultSelectedKeys: FIRST },
        <SegmentedControl.Segment id="first" render={wrappedWithState}>
          First item
        </SegmentedControl.Segment>,
      )

      expect(view.getByRole('radio')).toHaveAttribute(
        'data-state-selected',
        'true',
      )
    })

    it('hands it the aria attributes React Aria would drop', () => {
      const view = setup(
        {},
        <SegmentedControl.Segment
          aria-keyshortcuts="Control+K"
          id="first"
          render={wrapped}
        >
          First item
        </SegmentedControl.Segment>,
      )

      expect(view.getByRole('radio')).toHaveAttribute(
        'aria-keyshortcuts',
        'Control+K',
      )
    })

    it('hands it keyboard handlers that bubble', () => {
      const inner = vi.fn<() => void>()
      const outer = vi.fn<() => void>()
      const view = render(
        <div onKeyDown={outer} role="presentation">
          <SegmentedControl aria-label="Label">
            <SegmentedControl.Segment
              id="first"
              onKeyDown={inner}
              render={wrapped}
            >
              First item
            </SegmentedControl.Segment>
          </SegmentedControl>
        </div>,
      )

      fireEvent.keyDown(view.getByRole('radio'), { key: 'Escape' })

      expect(inner).toHaveBeenCalledOnce()
      expect(outer).toHaveBeenCalledOnce()
    })
  })

  describe('appearance', () => {
    it('draws the chosen segment in the selected roles', () => {
      const view = setup({ defaultSelectedKeys: SECOND })
      const [first, second] = view.getAllByRole('radio')

      expect(hasClasses(second as Element, CLASSES.selected)).toBe(true)
      expect(hasClasses(first as Element, CLASSES.unselected)).toBe(true)
    })

    it('fades a disabled segment and keeps its chosen container', () => {
      const view = setup({ defaultSelectedKeys: FIRST, isDisabled: true })
      const [first, second] = view.getAllByRole('radio')
      const container = containerOf(first)

      expect(hasClasses(first as Element, CLASSES.disabledContent)).toBe(true)
      expect(hasClasses(container, CLASSES.disabledContainer)).toBe(true)
      // Lifted no longer: the shadow would read as enabled.
      expect(getComputedStyle(container).boxShadow).toBe('none')
      expect(hasContainer(second)).toBe(false)
    })

    // Kanso's segmented control: 36px segments in a sunken pill track with
    // 4px of padding, 44px in all.
    it("draws Kanso's segment and track heights", () => {
      const view = setup()
      const first = view.getAllByRole('radio')[0]
      expect(getComputedStyle(first).blockSize).toBe('36px')
      expect(trackOf(first).getBoundingClientRect().height).toBe(44)
    })

    it('rounds every segment to a pill', () => {
      const view = setup()
      const corners = view.getAllByRole('radio').flatMap((segment) => {
        const style = getComputedStyle(segment)
        return [style.borderStartStartRadius, style.borderStartEndRadius]
      })

      expect(new Set(corners)).toStrictEqual(new Set(['999px']))
    })

    // Each segment keeps an edge of its own, transparent until forced
    // colours draw it, so the segments stand apart in that mode too.
    it('keeps every segment its own edge', () => {
      const view = setup()
      const widths = view
        .getAllByRole('radio')
        .map((segment) => getComputedStyle(segment).borderInlineStartWidth)

      expect(widths).toStrictEqual(['1px', '1px', '1px'])
    })

    // The page gives the segment width as the container's over their number,
    // so a long label widens every segment rather than only its own.
    it('draws every segment the same width', () => {
      const view = setup(
        {},
        <>
          <SegmentedControl.Segment id="first">A</SegmentedControl.Segment>
          <SegmentedControl.Segment id="second">
            A much longer label
          </SegmentedControl.Segment>
          <SegmentedControl.Segment id="third">B</SegmentedControl.Segment>
        </>,
      )
      const widths = view
        .getAllByRole('radio')
        .map((segment) => segment.getBoundingClientRect().width)

      expect(widths[0]).toBeGreaterThan(0)
      expect(widths[1]).toBeCloseTo(widths[0], 1)
      expect(widths[2]).toBeCloseTo(widths[0], 1)
    })
  })

  // The chosen container is drawn as an element of its own rather than as
  // the segment's background, which is what lets it move between segments.
  // The component's comment says why the two selection modes move it
  // differently.
  describe('the chosen container', () => {
    it('draws it in the chosen segment alone, covering it', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const [first, second] = view.getAllByRole('radio')
      const container = containerOf(first)

      expect(hasContainer(second)).toBe(false)
      expect(hasClasses(container, CLASSES.chosenContainer)).toBe(true)

      // The whole segment, outline included, since that is the box a
      // background would have painted and it has to look the same standing
      // still.
      const box = container.getBoundingClientRect()
      const segment = first.getBoundingClientRect()
      expect(box.height).toBeCloseTo(segment.height, 0)
      expect(box.width).toBeCloseTo(segment.width, 0)
    })

    // Behind the segments rather than inside one, which is what lets the
    // labels and the track's rules draw over a container crossing them. The
    // state layer is behind with it and written after it, so of the two it
    // is the one on top.
    it('draws it behind the segment, under the state layer', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const segment = view.getAllByRole('radio')[0]
      const children = [...segment.children]

      expect(getComputedStyle(containerOf(segment)).zIndex).toBe('-1')
      expect(getComputedStyle(layerOf(segment)).zIndex).toBe('-1')
      expect(children.indexOf(containerOf(segment))).toBe(0)
      expect(children.indexOf(layerOf(segment))).toBe(1)
      // And the track is a stacking context, or "behind" would reach past it.
      expect(getComputedStyle(view.getByRole('radiogroup')).isolation).toBe(
        'isolate',
      )
    })

    // Every segment is a pill, so the container is one in any of them. The
    // value is the token taken down to what the browser draws it at, half
    // the 36px segment, since the token's own 999px is clamped and a clamped
    // value cannot be interpolated.
    it('takes the corners of the segment it is in', () => {
      expect(cornersFor(FIRST, 0)).toStrictEqual(['18px', '18px'])
      expect(cornersFor(SECOND, 1)).toStrictEqual(['18px', '18px'])
      expect(cornersFor(THIRD, 2)).toStrictEqual(['18px', '18px'])
    })

    // What makes it a slide rather than a switch: React Aria puts the
    // arriving container where the departing one was — an inline translate
    // of the gap between them, and the departing one's corners with it — and
    // takes both off a frame later so the transition carries it home. For as
    // long as it is moving, two containers exist.
    it('slides from one segment to the next while one is chosen', async () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const [first, second] = view.getAllByRole('radio')

      expect(containersIn(view)).toHaveLength(1)

      fireEvent.click(second)

      const arriving = containerOf(second)
      const offset = Number.parseFloat(arriving.style.translate)
      // Finite first: an unset `translate` parses to NaN, and NaN is not 0,
      // so the plain inequality passes on a container that never moved.
      expect(Number.isFinite(offset)).toBe(true)
      expect(offset).not.toBe(0)
      // The first segment's corners, replayed on the arriving container: the
      // shape is carried as well as the place.
      expect(arriving.style.borderRadius).toContain('18px')
      expect(containersIn(view)).toHaveLength(2)

      await waitFor(() => {
        expect(containersIn(view)).toHaveLength(1)
      })
      expect(hasContainer(second)).toBe(true)
      expect(hasContainer(first)).toBe(false)
    })

    // The line that makes it slide, and the one most easily lost: React
    // Aria's shared element snapshots only the properties a transition
    // names, and reads `none` as an element that does not animate. Without
    // it the container still draws in the right place and never moves.
    it('names the properties it slides on, which is what animates it', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const style = getComputedStyle(containerOf(view.getAllByRole('radio')[0]))

      expect(style.transitionProperty).toContain('translate')
      expect(style.transitionProperty).toContain('border-radius')
      expect(style.transitionDuration).not.toBe('0s')
    })

    // A shared element is one element, and with several chosen there is no
    // single segment for it to be at. Naming `opacity` alone is what keeps
    // each container where it is: with nothing positional snapshotted there
    // is no position for the next one to arrive from.
    it('stays where it is while several may be chosen', () => {
      const view = setup({
        defaultSelectedKeys: FIRST,
        selectionMode: 'multiple',
      })
      const [first, second] = view.getAllByRole('button')
      const style = getComputedStyle(containerOf(first))

      expect(style.transitionProperty).toBe('opacity')
      expect(style.transitionDuration).not.toBe('0s')

      fireEvent.click(second)

      const arriving = containerOf(second)
      expect(arriving.style.translate).toBe('')
      expect(arriving.style.borderRadius).toBe('')
      // The container already chosen is left alone, which is the difference
      // from the sliding mode — there the two segments are one change.
      expect(hasContainer(first)).toBe(true)
      expect(containersIn(view)).toHaveLength(2)
    })

    it('fades a newly chosen container in where it is', async () => {
      const view = setup({
        defaultSelectedKeys: FIRST,
        selectionMode: 'multiple',
      })
      const second = view.getAllByRole('button')[1]
      // React Aria marks the entering state in a microtask and clears it on
      // the next frame, so the frame is held to look at the state at all.
      const frames = vi
        .spyOn(window, 'requestAnimationFrame')
        .mockReturnValue(0)

      try {
        fireEvent.click(second)
        await act(async () => {
          await Promise.resolve()
        })

        const arriving = containerOf(second)
        expect(arriving.hasAttribute('data-entering')).toBe(true)
        expect(hasClasses(arriving, CLASSES.hidden)).toBe(true)
      } finally {
        frames.mockRestore()
      }
    })

    // Dropping the transition would take the snapshot with it, and the
    // container would stop being positioned correctly — a worse outcome than
    // the motion it was meant to avoid.
    it('stops sliding for a reader who asked for less motion', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const { properties, reduced, resting } = transitionRules(
        containerOf(view.getAllByRole('radio')[0]),
      )

      // The container moves at all to begin with, so the zero below is the
      // media query's doing rather than a transition that was never there.
      expect(resting).toBeDefined()
      expect(resting).not.toBe('0s')
      expect(reduced).toBe('0s')

      // The properties stay named, which is what keeps React Aria's snapshot
      // and so the container's position — it just gets there in no time.
      expect(properties).toContain('translate')
    })
  })

  // The state layers sit on a layer of their own above the container, since
  // one mixed into a container that slides away would take the hover off the
  // segment under the pointer. The layer is `currentColor` at the state's
  // opacity, and the segment's own label colour is already the right role in
  // every state.
  describe('the state layers', () => {
    // React derives `onPointerEnter` from the bubbling `pointerover`, which
    // is what React Aria's hover tracking listens for.
    it('lays the chosen segment over while hovered', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const first = view.getAllByRole('radio')[0]
      const layer = layerOf(first)

      expect(hasClasses(layer, CLASSES.hoverLayer)).toBe(false)

      act(() => {
        fireEvent.pointerOver(first, { pointerType: 'mouse' })
      })
      expect(hasClasses(layer, CLASSES.hoverLayer)).toBe(true)
      expect(hasClasses(first, CLASSES.selected)).toBe(true)

      act(() => {
        fireEvent.pointerOut(first, { pointerType: 'mouse' })
      })
      expect(hasClasses(layer, CLASSES.hoverLayer)).toBe(false)
    })

    it('lays an unchosen segment over the same way', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const second = view.getAllByRole('radio')[1]

      act(() => {
        fireEvent.pointerOver(second, { pointerType: 'mouse' })
      })
      expect(hasClasses(layerOf(second), CLASSES.hoverLayer)).toBe(true)
      expect(hasClasses(second, CLASSES.unselected)).toBe(true)
    })

    // The press layer is drawn over the hover one, which is the order the
    // three are applied in.
    // A pointer's press is the ripple's to draw, so the flat layer stays off
    // and the hover layer gives way: the press is 12% once, not stacked.
    it('leaves a pointer press to the ripple, hover included', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const first = view.getAllByRole('radio')[0]
      const layer = layerOf(first)

      act(() => {
        fireEvent.pointerOver(first, { pointerType: 'mouse' })
        fireEvent.pointerDown(first, {
          button: 0,
          pointerId: 1,
          pointerType: 'mouse',
        })
      })
      expect(hasClasses(layer, CLASSES.pressedLayer)).toBe(false)
      expect(hasClasses(layer, CLASSES.hoverLayer)).toBe(false)
    })

    // A key's press has no ripple, so the flat layer draws it.
    it('draws the press opacity for a key press', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const second = view.getAllByRole('radio')[1]
      act(() => {
        second.focus()
      })
      fireEvent.keyDown(second, { key: ' ' })

      expect(hasClasses(layerOf(second), CLASSES.pressedLayer)).toBe(true)
      fireEvent.keyUp(second, { key: ' ' })
    })

    it('lays the segment over while focused from the keyboard', () => {
      const view = setup({ defaultSelectedKeys: FIRST })
      const [first, second] = view.getAllByRole('radio')

      expect(hasClasses(layerOf(second), CLASSES.focusLayer)).toBe(false)

      // Focus becomes visible off a keyboard interaction, which is what the
      // arrow key is here for as much as the move it makes.
      act(() => {
        first.focus()
      })
      fireEvent.keyDown(first, { key: 'ArrowRight' })
      fireEvent.keyUp(first, { key: 'ArrowRight' })

      expect(second.getAttribute('data-focus-visible')).toBe('true')
      expect(hasClasses(layerOf(second), CLASSES.focusLayer)).toBe(true)
      expect(hasClasses(layerOf(first), CLASSES.focusLayer)).toBe(false)
    })

    // React Aria reports none of the three for a control that cannot be
    // pressed, which is what leaves the layer inert without a rule of its
    // own — where a `:hover` would have matched a disabled segment.
    it('shows none while the segment is disabled', () => {
      const view = setup({ defaultSelectedKeys: FIRST, isDisabled: true })
      const first = view.getAllByRole('radio')[0]

      act(() => {
        fireEvent.pointerOver(first, { pointerType: 'mouse' })
      })
      expect(hasClasses(layerOf(first), CLASSES.hoverLayer)).toBe(false)
    })
  })
})

// The chosen segment's container is the page's secondary container, about
// 1.2:1 against the page, with the same label colour as an unchosen
// segment. The check is what says which is chosen, so a set that turns the
// check off needs a stronger cue, and forced colours, which paints every
// fill in the page's own Canvas, needs a system colour.
// A set with no name is an unnamed radio group, and nothing warns.
describe('its accessible name', () => {
  it('requires aria-label or aria-labelledby', () => {
    // @ts-expect-error -- a set needs aria-label or aria-labelledby
    const unnamed = <SegmentedControl />

    expect(unnamed).toBeDefined()
  })

  it('names the set', () => {
    const view = render(
      <SegmentedControl aria-label="Label" defaultSelectedKeys={NAMED_FIRST}>
        <SegmentedControl.Segment id="first">
          First item
        </SegmentedControl.Segment>
        <SegmentedControl.Segment id="second">
          Second item
        </SegmentedControl.Segment>
      </SegmentedControl>,
    )

    expect(view.getByRole('radiogroup', { name: 'Label' })).not.toBeNull()
  })
})

// Hoisted so the selection is one stable array, for react-perf.
const NAMED_FIRST = ['first']

describe('the chosen segment', () => {
  // Two cues, neither of them a hue: the lifted surface, and the label
  // turning heavier, whether or not the deprecated check is drawn.
  it.each([true, false])(
    'is lifted and heavier, with the check drawn: %s',
    (showSelectedIcon) => {
      const view = setup({ defaultSelectedKeys: FIRST, showSelectedIcon })
      const [first, second] = view.getAllByRole('radio')

      expect(hasClasses(containerOf(first), CLASSES.chosenContainer)).toBe(true)
      expect(hasClasses(first, CLASSES.selected)).toBe(true)
      expect(Number(getComputedStyle(first).fontWeight)).toBeGreaterThan(
        Number(getComputedStyle(second).fontWeight),
      )
      expect(hasContainer(second)).toBe(false)
    },
  )

  it.each([true, false])(
    'is Highlight under forced colours, with the check drawn: %s',
    (showSelectedIcon) => {
      const view = setup({ defaultSelectedKeys: FIRST, showSelectedIcon })
      const [first, second] = view.getAllByRole('radio')

      expect(
        declarationsHeld(containerOf(first), FORCED).get('background-color'),
      ).toBe('highlight')
      expect(declarationsHeld(first, FORCED).get('color')).toBe('highlighttext')
      // Without the backplate the mode draws behind text, which put the
      // label's HighlightText on white.
      expect(
        declarationsHeld(labelOf(first), FORCED).get('forced-color-adjust'),
      ).toBe('none')
      expect(declarationsHeld(second, FORCED).get('color')).toBeUndefined()
    },
  )

  // A ring rather than a fill, so the disabled label inside it stays
  // readable on the page's own ground.
  it('rings a disabled chosen segment in GrayText under forced colours', () => {
    const view = setup({ defaultSelectedKeys: FIRST, isDisabled: true })
    const [first] = view.getAllByRole('radio')
    const rules = declarationsHeld(containerOf(first), FORCED)

    expect(rules.get('background-color')).toBe('canvas')
    expect(rules.get('border-top-color')).toBe('graytext')
    expect(getComputedStyle(containerOf(first)).borderTopStyle).toBe('solid')
    expect(declarationsHeld(first, FORCED).get('color')).toBe('graytext')
  })
})
