import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { RippleOpacity } from '../styles/ripple'

import {
  Button,
  Calendar,
  Card,
  Checkbox,
  Chip,
  ChipGroup,
  ColorPicker,
  DatePicker,
  Disclosure,
  Fab,
  IconButton,
  List,
  ListBox,
  ListItem,
  Menu,
  NavigationBar,
  NavigationTree,
  NumberField,
  Radio,
  RadioGroup,
  RangeCalendar,
  SegmentedControl,
  Snackbar,
  Switch,
  Table,
  Tabs,
  Tree,
} from '.'
import { CalendarDate } from '../date'
import { surfaceOf } from '../hooks/useRipple.testing'
import {
  RIPPLE_FADE_OUT_MS,
  RIPPLE_SHOWN,
  rippleOpacity as rippleOpacities,
} from '../styles/ripple'
import { rulesReaching } from '../styles/stylesheet.testing'

// Every surface whose hover and pressed layers React Aria's render state
// draws, rather than `:hover` and `:active`. The browser left `:hover` on
// whatever a touch had tapped, which kept the layer drawn after the tap had
// ended, and React Aria prevents the default of a Space or Enter keydown, so
// `:active` never matched a press made from the keyboard.
//
// Read as the computed value of the property each layer changes, compared
// with itself at rest, so a case proves the state reached the element without
// pinning which tint it is — each component's own tests own that. None of the
// events below moves the browser's own pointer, so a `:hover` or `:active`
// rule cannot match during them: reverting any surface to one fails here.

type Case = {
  // Whether a press draws a layer of its own over the hover. The outlined
  // field's box and an elevated button's shadow change on hover alone.
  press: boolean
  property: Property
  // The element the class lands on, and the one the pointer enters, which
  // differ only for the field: the box is the group around its input.
  setup: () => { hover?: HTMLElement; target: HTMLElement }
}

type Property = 'backgroundColor' | 'backgroundImage' | 'boxShadow' | 'color'

const SEPTEMBER = new CalendarDate(2026, 9, 15)

const AROUND_SEPTEMBER = {
  end: SEPTEMBER.add({ days: 3 }),
  start: SEPTEMBER.subtract({ days: 3 }),
}

// The remove handler, which only has to exist for the button to be drawn.
const ignore = () => {}

// The field's box, the group its label sits two levels inside. React Aria
// gives the group no role a query can find, since it is presentational.
// The value a layer leaves once it is drawn. A component that eases its
// layer in would otherwise be read at the start of the transition, which is
// the value it started from rather than the one it is moving to.
function settled(element: HTMLElement, property: Property) {
  for (const animation of element.getAnimations()) {
    animation.finish()
  }
  return getComputedStyle(element)[property]
}

const CASES: Record<string, Case> = {
  // Kanso's layer is an image over the container, and nothing lifts on
  // hover, so the deprecated elevated button reads its layer there too.
  'Button, elevated': {
    press: false,
    property: 'backgroundImage',
    setup: () => ({
      target: render(<Button variant="elevated">Label</Button>).getByRole(
        'button',
      ),
    }),
  },
  'Button, filled': {
    press: true,
    property: 'backgroundImage',
    setup: () => ({
      target: render(<Button variant="filled">Label</Button>).getByRole(
        'button',
      ),
    }),
  },
  'Calendar, a date': {
    press: true,
    property: 'backgroundColor',
    setup: () => ({
      target: render(
        <Calendar aria-label="Label" defaultFocusedValue={SEPTEMBER} />,
      ).getByRole('button', { name: /September 16, 2026/ }),
    }),
  },
  // The first of two: React Aria draws a second, visually hidden, after the
  // grid for a screen reader.
  'Calendar, the chevron': {
    press: true,
    property: 'backgroundColor',
    setup: () => ({
      target: render(
        <Calendar aria-label="Label" defaultFocusedValue={SEPTEMBER} />,
      ).getAllByRole('button', { name: 'Next' })[0],
    }),
  },
  'Calendar, the selected date': {
    press: true,
    property: 'backgroundColor',
    setup: () => ({
      target: render(
        <Calendar aria-label="Label" defaultValue={SEPTEMBER} />,
      ).getByRole('button', { name: /September 15, 2026/ }),
    }),
  },
  Chip: {
    press: true,
    property: 'backgroundImage',
    setup: () => ({
      target: render(<Chip>Label</Chip>).getByRole('button'),
    }),
  },
  // A chip in a group is a control only when the group lets it be selected;
  // React Aria reports no hover or press on one that cannot be, and so it
  // draws no layer either.
  'ChipGroup, a chip': {
    press: true,
    property: 'backgroundImage',
    setup: () => ({
      target: render(
        <ChipGroup label="Label" selectionMode="multiple">
          <ChipGroup.Chip id="first">First item</ChipGroup.Chip>
        </ChipGroup>,
      ).getByRole('row'),
    }),
  },
  'ChipGroup, the remove button': {
    press: true,
    property: 'backgroundColor',
    setup: () => ({
      target: render(
        <ChipGroup label="Label" onRemove={ignore}>
          <ChipGroup.Chip id="first">First item</ChipGroup.Chip>
        </ChipGroup>,
      ).getByRole('button'),
    }),
  },
  'ColorPicker, the trigger': {
    press: true,
    property: 'backgroundColor',
    setup: () => ({
      target: render(
        <ColorPicker defaultValue="#6750A4" label="Label" />,
      ).getByRole('button'),
    }),
  },
  'DatePicker, the trigger': {
    press: true,
    property: 'backgroundColor',
    setup: () => ({
      target: render(<DatePicker label="Label" />).getByRole('button', {
        name: /Calendar/,
      }),
    }),
  },
  // A row draws its layers as an image over its fill — see `focusVisible` in
  // src/row/styles.ts.
  'Disclosure, the header': {
    press: true,
    property: 'backgroundImage',
    setup: () => ({
      target: render(
        <Disclosure>
          <Disclosure.Header>Headline</Disclosure.Header>
          <Disclosure.Panel>Supporting line</Disclosure.Panel>
        </Disclosure>,
      ).getByRole('button', { name: 'Headline' }),
    }),
  },
  // The stacked stepper is the one part of the inputs family drawing a
  // layer: Kanso's field takes none on hover, so a press on the field shows
  // only as the ring it gives focus.
  'NumberField, a stacked stepper': {
    press: true,
    property: 'backgroundColor',
    setup: () => ({
      target: render(
        <NumberField defaultValue={1} label="Label" />,
      ).getAllByRole('button')[0],
    }),
  },
  'RangeCalendar, a date in the range': {
    press: true,
    property: 'backgroundColor',
    setup: () => ({
      target: render(
        <RangeCalendar aria-label="Label" defaultValue={AROUND_SEPTEMBER} />,
      ).getByRole('button', { name: /September 15, 2026/ }),
    }),
  },
  'Snackbar, the action': {
    press: true,
    property: 'backgroundImage',
    setup: () => {
      const queue = new Snackbar.Queue()
      queue.add('First item', { action: { label: 'Label', onPress() {} } })
      render(<Snackbar queue={queue} />)
      return { target: screen.getByRole('button', { name: 'Label' }) }
    },
  },
  'Snackbar, the close button': {
    press: true,
    property: 'backgroundImage',
    setup: () => {
      const queue = new Snackbar.Queue()
      queue.add('First item', { showCloseButton: true })
      render(<Snackbar closeLabel="Label" queue={queue} />)
      return { target: screen.getByRole('button', { name: 'Label' }) }
    },
  },
  'Table, a sortable column': {
    press: true,
    property: 'backgroundColor',
    setup: () => ({
      target: render(
        <Table aria-label="Label">
          <Table.Header>
            <Table.Column allowsSorting id="label" isRowHeader>
              Label
            </Table.Column>
          </Table.Header>
          <Table.Body>
            <Table.Row id="first">
              <Table.Cell>First item</Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table>,
      ).getByRole('columnheader'),
    }),
  },
  // Kanso's tab lays its layer as a gradient over the bar, as every family
  // moved to Kanso does.
  'Tabs, the selected tab': {
    press: true,
    property: 'backgroundImage',
    setup: () => ({
      target: render(
        <Tabs defaultSelectedKey="first">
          <Tabs.List aria-label="Label">
            <Tabs.Tab id="first">First item</Tabs.Tab>
            <Tabs.Tab id="second">Second item</Tabs.Tab>
          </Tabs.List>
        </Tabs>,
      ).getByRole('tab', { name: 'First item' }),
    }),
  },
}

const ENTRIES = Object.entries(CASES)

describe('state layers', () => {
  describe.each(ENTRIES)('%s', (_, { property, setup }) => {
    it('draws a hover layer for a mouse', () => {
      const { hover, target } = setup()
      const rest = settled(target, property)

      fireEvent.pointerOver(hover ?? target, { pointerType: 'mouse' })
      expect(settled(target, property)).not.toBe(rest)
    })

    // React Aria ignores a touch for hover, which is the whole of the fix
    // for the layer staying on after a tap: the pointer a tap reports is
    // what the class is drawn from.
    it('draws no hover layer for a touch', () => {
      const { hover, target } = setup()
      const rest = settled(target, property)

      fireEvent.pointerOver(hover ?? target, { pointerType: 'touch' })
      expect(settled(target, property)).toBe(rest)
    })
  })

  // Pressed while hovered, so the press has to draw a layer of its own over
  // the hover's rather than merely one over nothing.
  describe.each(ENTRIES.filter(([, { press }]) => press))(
    '%s',
    (_, { property, setup }) => {
      it('draws a pressed layer for a key', () => {
        const { hover, target } = setup()
        const rest = settled(target, property)
        fireEvent.pointerOver(hover ?? target, { pointerType: 'mouse' })
        const hovered = settled(target, property)

        // Space is the key React Aria prevents the default of, which is
        // what kept `:active` from ever matching.
        fireEvent.keyDown(target, { key: ' ' })
        const pressed = settled(target, property)
        fireEvent.keyUp(target, { key: ' ' })

        expect(pressed).not.toBe(hovered)
        expect(pressed).not.toBe(rest)
      })
    },
  )
})

// Three surfaces are plain elements rather than ones React Aria hosts, so
// there is no render state to draw them from. Their hover waits on
// `@media (hover: hover)` instead, which a touch screen does not match. Their
// press is the ripple's alone, which a key plays as well, so no rule draws a
// flat pressed layer over it: the two together read as about 23%. Read off
// the stylesheet with the shared walker, since no test can turn the query
// off.
const PLAIN: Record<string, () => HTMLElement> = {
  'Card, elevated': () =>
    render(
      <Card interactive variant="elevated">
        Headline
      </Card>,
    ).getByRole('button'),
  'Card, outlined': () =>
    render(
      <Card interactive variant="outlined">
        Headline
      </Card>,
    ).getByRole('button'),
  'ListItem, interactive': () =>
    render(<ListItem interactive>Headline</ListItem>).getByRole('button'),
}

// Where the rules reaching `element` set `property` through a hover or a
// press, inside the query and out of it.
function hoverRulesOf(element: HTMLElement, property: string) {
  const rules = rulesReaching(element, { holding: 'hover: hover' })
  const lastIndex = (held: boolean, pseudo: string) => {
    let found = -1
    for (const [index, rule] of rules.entries()) {
      if (
        rule.held === held &&
        rule.pseudo === pseudo &&
        rule.style.getPropertyValue(property) !== ''
      ) {
        found = index
      }
    }
    return found
  }

  return {
    bareHover: lastIndex(false, 'hover') !== -1,
    barePress: lastIndex(false, 'active') !== -1,
    heldHover: lastIndex(true, 'hover') !== -1,
    pressOverHover: lastIndex(true, 'active') > lastIndex(true, 'hover'),
  }
}

describe('state layers on a plain element', () => {
  describe.each(Object.entries(PLAIN))('%s', (_, target) => {
    it('hovers only for a pointer that can, and leaves the press to the ripple', () => {
      const element = target()
      const rules = hoverRulesOf(element, 'background-image')

      expect(rules.bareHover).toBe(false)
      expect(rules.heldHover).toBe(true)
      expect(rules.barePress).toBe(false)
      expect(hoverRulesOf(element, 'background-color').barePress).toBe(false)
    })
  })
})

// The hover or focus layer a release brings back steps aside while the
// ripple is pressed and eases back in over its fade: a 12% ripple fading over
// an 8% hover or a 10% focus stacked to 19-21% for as long as the fade ran,
// and a layer held back for the whole fade left the ground lighter than the
// layer at rest before it snapped in. Read by marking the surface as the
// ripple marks it, which is deterministic where catching a real release
// inside its fade is not; the hook's own tests pin when each mark is there. `layer` is the element the layer is painted on, the
// surface's parent unless the host says otherwise.
//
// `ripple` is what the host's ripple presses to: Kanso's 12% unless the host
// is one of the older rows, which press at the library's 10%.
type Returning = {
  hovered: (target: HTMLElement) => void
  layer?: (surface: Element) => Element
  ripple?: RippleOpacity
  setup: () => HTMLElement
}

const hover = (target: HTMLElement) => {
  fireEvent.pointerOver(target, { pointerType: 'mouse' })
}

// A key that does nothing on a button puts React Aria in keyboard modality,
// which is what draws the focus layer.
const focusVisible = (target: HTMLElement) => {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  act(() => {
    target.focus()
  })
}

// A destination's icon, which only has to exist.
const ICON = <svg />

// NavigationTree is deprecated, and ships, ripple and all, until it is
// removed.
/* oxlint-disable typescript/no-deprecated */
function navigationTreeRow() {
  return render(
    <NavigationTree aria-label="Label">
      <NavigationTree.Item href="#first" id="first" label="First item" />
    </NavigationTree>,
  ).getByRole('row')
}
/* oxlint-enable typescript/no-deprecated */

const RETURNING: Record<string, Returning> = {
  'Button, focused': {
    hovered: focusVisible,
    setup: () => render(<Button>Label</Button>).getByRole('button'),
  },
  'Button, hovered': {
    hovered: hover,
    setup: () => render(<Button>Label</Button>).getByRole('button'),
  },
  // Card and ListItem key their layers on `:focus-visible` and `:hover`, and
  // no test moves the browser's pointer, so they are read under focus.
  'Card, focused': {
    hovered: focusVisible,
    setup: () => render(<Card interactive>Headline</Card>).getByRole('button'),
  },
  'Checkbox, hovered': {
    hovered: hover,
    setup: () =>
      render(<Checkbox>Label</Checkbox>)
        .getByText('Label')
        .closest('label')!,
  },
  'Chip, hovered': {
    hovered: hover,
    setup: () => render(<Chip>Label</Chip>).getByRole('button'),
  },
  // The older rows: the library's 8% and 10% under a 10% ripple, drawn
  // through `rowStyles` rather than the layers above.
  'Disclosure, the header, hovered': {
    hovered: hover,
    ripple: 'standard',
    setup: () =>
      render(
        <Disclosure>
          <Disclosure.Header>Headline</Disclosure.Header>
          <Disclosure.Panel>Supporting line</Disclosure.Panel>
        </Disclosure>,
      ).getByRole('button'),
  },
  'Fab, hovered': {
    hovered: hover,
    setup: () =>
      render(
        <Fab aria-label="Label">
          <svg />
        </Fab>,
      ).getByRole('button'),
  },
  'IconButton, hovered': {
    hovered: hover,
    setup: () =>
      render(
        <IconButton aria-label="Label">
          <svg />
        </IconButton>,
      ).getByRole('button'),
  },
  // React Aria wraps a row's content in a cell, so the surface is the row's
  // grandchild.
  'List, a row, focused': {
    hovered: focusVisible,
    layer: (surface) => surface.parentElement!.parentElement!,
    setup: () =>
      render(
        <List aria-label="Label" selectionMode="single">
          <List.Item id="first">First item</List.Item>
        </List>,
      ).getByRole('row'),
  },
  'ListBox, an option, focused': {
    hovered: focusVisible,
    ripple: 'standard',
    setup: () =>
      render(
        <ListBox aria-label="Label" selectionMode="single">
          <ListBox.Item id="first">First item</ListBox.Item>
        </ListBox>,
      ).getByRole('option'),
  },
  'ListBox, an option, hovered': {
    hovered: hover,
    ripple: 'standard',
    setup: () =>
      render(
        <ListBox aria-label="Label" selectionMode="single">
          <ListBox.Item id="first">First item</ListBox.Item>
        </ListBox>,
      ).getByRole('option'),
  },
  'ListItem, focused': {
    hovered: focusVisible,
    setup: () =>
      render(<ListItem interactive>Headline</ListItem>).getByRole('button'),
  },
  'Menu, an item, hovered': {
    hovered: hover,
    setup: () => {
      render(
        <Menu defaultOpen>
          <Button>Label</Button>
          <Menu.Content>
            <Menu.Item id="first">First item</Menu.Item>
          </Menu.Content>
        </Menu>,
      )
      return screen.getByRole('menuitem')
    },
  },
  // The destination draws its layer and its ripple in its indicator.
  'NavigationBar, a destination, hovered': {
    hovered: hover,
    setup: () =>
      render(
        <NavigationBar aria-label="Label" selectedRoute="#second">
          <NavigationBar.Item href="#first" icon={ICON}>
            First item
          </NavigationBar.Item>
          <NavigationBar.Item href="#second" icon={ICON}>
            Second item
          </NavigationBar.Item>
        </NavigationBar>,
      ).getByRole('link', { name: 'First item' }),
  },
  // Both trees paint the layer on the row: Tree's surface is in its cell,
  // NavigationTree's in a span of its cell.
  'NavigationTree, a row, hovered': {
    hovered: hover,
    layer: (surface) => surface.closest('[role="row"]')!,
    ripple: 'standard',
    setup: () => navigationTreeRow(),
  },
  'Radio, hovered': {
    hovered: hover,
    setup: () =>
      render(
        <RadioGroup label="Label">
          <Radio value="first">First item</Radio>
        </RadioGroup>,
      )
        .getByText('First item')
        .closest('label')!,
  },
  'SegmentedControl, hovered': {
    hovered: hover,
    // The layer is the segment's span before the surface, drawn behind it.
    layer: (surface) => {
      let at = surface.previousElementSibling
      while (at !== null && getComputedStyle(at).opacity === '1') {
        at = at.previousElementSibling
      }
      return at!
    },
    setup: () =>
      render(
        <SegmentedControl aria-label="Label">
          <SegmentedControl.Segment id="first">
            First item
          </SegmentedControl.Segment>
          <SegmentedControl.Segment id="second">
            Second item
          </SegmentedControl.Segment>
        </SegmentedControl>,
      ).getByRole('radio', { name: 'Second item' }),
  },
  'Switch, hovered': {
    hovered: hover,
    setup: () =>
      render(<Switch>Label</Switch>)
        .getByText('Label')
        .closest('label')!,
  },
  'Tree, a row, focused': {
    hovered: focusVisible,
    layer: (surface) => surface.closest('[role="row"]')!,
    ripple: 'standard',
    setup: () =>
      render(
        <Tree aria-label="Label" selectionMode="single">
          <Tree.Item headline="First item" id="first" />
        </Tree>,
      ).getByRole('row'),
  },
}

// The alpha of the first colour in `value`, which Chromium serializes as
// `rgb()`, `rgba()` or `color(srgb …)` once it has resolved a `color-mix()`.
function alphaOf(value: string) {
  const color = /(rgba?|color)\(([^)]*)\)/.exec(value)
  if (color === null) {
    throw new Error(`expected a colour in ${value}`)
  }
  const [, fn, args] = color
  if (fn === 'color') {
    const alpha = args.split('/').at(1)
    return alpha === undefined ? 1 : Number(alpha)
  }
  const parts = args.split(/[\s,/]+/).filter(Boolean)
  return parts.length > 3 ? Number(parts[3]) : 1
}

/**
 * The opacity of the ink `layer` paints: the alpha of its gradient where it
 * draws one, of its fill where it does not, times its own opacity. Read only
 * on a layer a state draws, since at rest a gradient host's fill is its
 * container rather than a layer. A transition still running — the segment's
 * layer has one — is finished first, so the read is where it lands; an
 * animation, which is what the moment under test is, is left alone.
 */
function inkOf(layer: Element) {
  for (const animation of layer.getAnimations()) {
    if (animation instanceof CSSTransition) {
      animation.finish()
    }
  }
  const style = getComputedStyle(layer)
  const painted =
    style.backgroundImage === 'none'
      ? style.backgroundColor
      : style.backgroundImage
  return alphaOf(painted) * Number(style.opacity)
}

// What a host's ripple presses to, read off the style rather than copied as
// a number.
function rippleOpacity(which: RippleOpacity = 'kanso') {
  const view = render(<span {...stylex.props(rippleOpacities[which])} />)
  const opacity = Number(
    getComputedStyle(view.container.firstElementChild!).opacity,
  )
  view.unmount()
  return opacity
}

/** Two inks laid one over the other, as the page composites them. */
function stacked(under: number, over: number) {
  return 1 - (1 - under) * (1 - over)
}

// Rounding in the serialized colours, well under the 1% between two steps of
// the opacity scale.
const EPSILON = 0.002

describe('a layer brought back under a fading ripple', () => {
  describe.each(Object.entries(RETURNING))('%s', (_, host) => {
    it('steps aside while the ripple is pressed', () => {
      const target = host.setup()
      const surface = surfaceOf(target)
      const layer = host.layer?.(surface) ?? surface.parentElement!

      host.hovered(target)
      const drawn = inkOf(layer)
      // The state draws a layer, so stepping aside means something.
      expect(drawn).toBeGreaterThan(0.05)

      surface.setAttribute(RIPPLE_SHOWN, 'pressed')
      expect(inkOf(layer)).toBe(0)

      surface.removeAttribute(RIPPLE_SHOWN)
      expect(inkOf(layer)).toBeCloseTo(drawn, 3)
    })

    // The moment of the stack, rather than its two ends. The ripple's fade
    // is a linear transition from the pressed opacity to nothing, which the
    // last test in this file pins; the layer's return is an animation over
    // the same length, which is read here by holding it at each moment and
    // reading what the layer paints there.
    it('eases back in over the fade, never under the layer nor over the ripple', () => {
      const pressed = rippleOpacity(host.ripple)
      const target = host.setup()
      const surface = surfaceOf(target)
      const layer = host.layer?.(surface) ?? surface.parentElement!

      host.hovered(target)
      const resting = inkOf(layer)

      surface.setAttribute(RIPPLE_SHOWN, 'fading')
      const returning = layer
        .getAnimations()
        .find((animation) => animation instanceof CSSAnimation)
      if (returning === undefined) {
        throw new Error('expected the layer to be easing back in')
      }
      const timing = returning.effect!.getComputedTiming()
      expect(timing.duration).toBe(RIPPLE_FADE_OUT_MS)
      expect(getComputedStyle(layer).animationTimingFunction).toBe('linear')

      returning.pause()
      const inks = [0, 0.25, 0.5, 0.75, 0.9, 0.99].map((progress) => {
        returning.currentTime = progress * RIPPLE_FADE_OUT_MS
        const ripple = pressed * (1 - progress)
        return { layer: inkOf(layer), progress, ripple }
      })

      // Where the ripple presses to no more than the layer — a 10% focus
      // under an older row's 10% ripple — two halves laid one over the other
      // come to a little less than one whole: at most a quarter of the two
      // multiplied, a quarter of a percent, half way through.
      const overlap = pressed > resting ? 0 : (resting * pressed) / 4
      for (const ink of inks) {
        // It eases rather than snaps, in step with the ripple's fade.
        expect(ink.layer, `at ${ink.progress}`).toBeCloseTo(
          resting * ink.progress,
          2,
        )
        const both = stacked(ink.layer, ink.ripple)
        expect(both, `at ${ink.progress}`).toBeGreaterThanOrEqual(
          resting - overlap - EPSILON,
        )
        expect(both, `at ${ink.progress}`).toBeLessThanOrEqual(
          Math.max(pressed, resting) + EPSILON,
        )
      }

      returning.finish()
      surface.removeAttribute(RIPPLE_SHOWN)
      expect(inkOf(layer)).toBeCloseTo(resting, 3)
    })
  })

  // The ripple's half of the stack: a linear fade over the length the layer
  // returns over, which is what lets the bound above model it.
  it('fades the ripple linearly over the same length', () => {
    const target = render(<Button>Label</Button>).getByRole('button')
    const ripple = surfaceOf(target).firstElementChild!
    const style = getComputedStyle(ripple)
    expect(style.transitionProperty).toBe('opacity')
    expect(style.transitionTimingFunction).toBe('linear')
    expect(Number.parseFloat(style.transitionDuration) * 1000).toBe(
      RIPPLE_FADE_OUT_MS,
    )
  })
})
