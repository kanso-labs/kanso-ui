import type { CSSProperties, ReactElement } from 'react'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { colorScheme } from '../color-scheme'
import { productThemeStyle } from '../product-theme'
import { colors } from '../tokens/design.tokens.stylex'
import Checkbox from './checkbox'
import Chip from './chip'
import ChipGroup from './chip-group'
import RadioGroup, { Radio } from './radio-group'
import SegmentedButton from './segmented-button'
import Slider from './slider'
import Switch from './switch'

// The selection family on Kanso, read off what the browser draws. Four
// things are held here, in every scheme the library is shown in — its own
// light and dark, and the sample product colour, kanso-ui-core's violet, over
// each:
//
// - the colour pairs, 4.5:1 for text against what it sits on and 3:1 for a
//   boundary or a state indicator against what is around it, as WCAG 2.2 AA
//   asks;
// - where a product's accent may go: a slider's filled track, and nowhere
//   else in the family, whose selections stay ink;
// - two cues for every selected or checked state, neither of them a hue
//   alone;
// - and that nothing changes width when it is selected.
//
// The pairs are read from the rendered components rather than from the
// tokens, so a component that draws a pair in another role fails here even
// when every token is fine.

/** The classes and the declarations a scheme puts on the element around. */
type Scheme = { className: string; style?: CSSProperties }

// The sample product colour's declarations, kanso-ui-core's violet.
const VIOLET = productThemeStyle(demoProductThemes.violet.productTheme)

const SCHEMES: readonly (readonly [string, Scheme])[] = [
  ['light', { className: colorScheme.light }],
  ['dark', { className: colorScheme.dark }],
  ['Violet light', { className: colorScheme.light, style: VIOLET }],
  ['Violet dark', { className: colorScheme.dark, style: VIOLET }],
]

const probeStyles = stylex.create({
  accent: { backgroundColor: colors.accent },
  ink: { backgroundColor: colors.ink },
  paper: { backgroundColor: colors.paper },
})

type Probes = { accent: string; ink: string; paper: string }

/**
 * The channels of a computed colour, 0 to 255, and its alpha. Chromium
 * computes a `color-mix()` in srgb as `color(srgb r g b / a)`, its channels 0
 * to 1, and everything else as `rgb()` or `rgba()`.
 */
function channelsOf(colour: string) {
  const parts = (colour.match(/[\d.]+/g) ?? []).map(Number)
  if (colour.startsWith('color(srgb')) {
    const [r, g, b, a = 1] = parts
    return { a, b: b * 255, g: g * 255, r: r * 255 }
  }
  const [r, g, b, a = 1] = parts
  return { a, b, g, r }
}

/** A translucent `layer` laid over an opaque `ground`, as an `rgb()` colour. */
function composite(layer: string, ground: string) {
  const top = channelsOf(layer)
  const under = channelsOf(ground)
  const mix = (one: number, two: number) =>
    Math.round(one * top.a + two * (1 - top.a))
  return `rgb(${mix(top.r, under.r)}, ${mix(top.g, under.g)}, ${mix(top.b, under.b)})`
}

/** WCAG's contrast ratio between two `rgb()` colours. */
function contrastOf(one: string, two: string) {
  const a = luminanceOf(one)
  const b = luminanceOf(two)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/**
 * Renders `element` inside the scheme, beside probes of the roles the
 * assertions compare with, and hands both to `read` before unmounting.
 */
function drawn<T>(
  scheme: Scheme,
  element: ReactElement,
  read: (root: HTMLElement, probes: Probes) => T,
): T {
  const view = render(
    <div {...scheme}>
      <div data-testid="accent" {...stylex.props(probeStyles.accent)} />
      <div data-testid="ink" {...stylex.props(probeStyles.ink)} />
      <div data-testid="paper" {...stylex.props(probeStyles.paper)} />
      <div data-testid="subject">{element}</div>
    </div>,
  )
  const colourOf = (id: string) =>
    getComputedStyle(view.getByTestId(id)).backgroundColor
  const probes = {
    accent: colourOf('accent'),
    ink: colourOf('ink'),
    paper: colourOf('paper'),
  }
  const result = read(view.getByTestId('subject'), probes)
  view.unmount()
  return result
}

/** WCAG's relative luminance of an opaque `rgb()` colour. */
function luminanceOf(colour: string) {
  const parts = (colour.match(/[\d.]+/g) ?? []).map(Number)
  // A translucent colour would be read here as though it were solid, which
  // would report a ratio nothing on screen has.
  if (parts.length !== 3 && parts[3] !== 1) {
    throw new Error(`expected an opaque colour, got ${colour}`)
  }
  const [r, g, b] = parts.slice(0, 3).map((part) => {
    const channel = part / 255
    return channel <= 0.039_28
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Finishes `element`'s transitions, so a computed colour is where it rests. */
function settle(element: Element) {
  for (const animation of element.getAnimations()) {
    animation.finish()
  }
  return getComputedStyle(element)
}

/**
 * The first element under `root` drawn at `width` by `height` pixels, which
 * is how the parts with no role of their own — a box, a ring, a track, a
 * thumb — are found.
 */
function sized(root: Element, width: number, height = width) {
  for (const element of root.querySelectorAll('*')) {
    const box = element.getBoundingClientRect()
    if (
      Math.abs(box.width - width) < 0.5 &&
      Math.abs(box.height - height) < 0.5
    ) {
      return element
    }
  }
  throw new Error(`expected an element ${width} by ${height}px`)
}

function styleOf(element: Element | null) {
  if (element === null) {
    throw new Error('expected an element')
  }
  return getComputedStyle(element)
}

const SEGMENTS = (
  <>
    <SegmentedButton.Segment id="first">First item</SegmentedButton.Segment>
    <SegmentedButton.Segment id="second">Second item</SegmentedButton.Segment>
  </>
)

// Hoisted so each is one stable array per render rather than a fresh one,
// which is what react-perf's no-new-array-as-prop is after.
const KEYS = { first: ['first'], none: [], second: ['second'] }

const ICON = <svg aria-hidden="true" />

function segments(selected: 'first' | 'second') {
  return (
    <SegmentedButton aria-label="Label" defaultSelectedKeys={KEYS[selected]}>
      {SEGMENTS}
    </SegmentedButton>
  )
}

describe.each(SCHEMES)('the selection family in %s', (_name, scheme) => {
  describe('text, 4.5:1 against what it sits on', () => {
    it("draws a control's label on the page", () => {
      drawn(scheme, <Checkbox>Label</Checkbox>, (_root, probes) => {
        const { color } = styleOf(screen.getByText('Label'))
        expect(contrastOf(color, probes.paper)).toBeGreaterThanOrEqual(4.5)
      })
    })

    it("draws a group's legend on the page", () => {
      drawn(scheme, <LegendSample />, (_root, probes) => {
        const { color } = styleOf(screen.getByText('Legend'))
        expect(contrastOf(color, probes.paper)).toBeGreaterThanOrEqual(4.5)
      })
    })

    it.each([
      ['unselected', false],
      ['selected', true],
    ])('draws a %s chip label', (_case, selected) => {
      drawn(
        scheme,
        <Chip defaultSelected={selected}>Label</Chip>,
        (_root, probes) => {
          const style = styleOf(screen.getByRole('button'))
          const ground = selected ? style.backgroundColor : probes.paper
          expect(contrastOf(style.color, ground)).toBeGreaterThanOrEqual(4.5)
        },
      )
    })

    it('draws a segment label on the track and on the lifted segment', () => {
      drawn(scheme, segments('first'), () => {
        const [chosen, other] = screen.getAllByRole('radio')
        const track = styleOf(screen.getByRole('radiogroup')).backgroundColor
        const lifted = styleOf(chosen.firstElementChild)
        expect(contrastOf(styleOf(other).color, track)).toBeGreaterThanOrEqual(
          4.5,
        )
        expect(
          contrastOf(styleOf(chosen).color, lifted.backgroundColor),
        ).toBeGreaterThanOrEqual(4.5)
      })
    })

    it("draws a slider's value on the page", () => {
      drawn(
        scheme,
        <Slider defaultValue={40} label="Label" />,
        (root, probes) => {
          const { color } = styleOf(root.querySelector('output'))
          expect(contrastOf(color, probes.paper)).toBeGreaterThanOrEqual(4.5)
        },
      )
    })
  })

  describe('boundaries and indicators, 3:1 against what is around them', () => {
    it.each([
      ['empty', false],
      ['checked', true],
    ])("draws an %s checkbox's box", (_case, selected) => {
      drawn(
        scheme,
        <Checkbox defaultSelected={selected}>Label</Checkbox>,
        (root, probes) => {
          const box = styleOf(sized(root, 20))
          const mark = selected ? box.backgroundColor : box.borderTopColor
          expect(contrastOf(mark, probes.paper)).toBeGreaterThanOrEqual(3)
        },
      )
    })

    it.each([
      ['empty', 'second'],
      ['chosen', 'first'],
    ])("draws a %s radio's ring", (_case, value) => {
      drawn(
        scheme,
        <RadioGroup defaultValue={value} label="Label">
          <Radio value="first">Label</Radio>
        </RadioGroup>,
        (root, probes) => {
          const ring = styleOf(sized(root, 20))
          expect(
            contrastOf(ring.borderTopColor, probes.paper),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    })

    it("draws a switch's track and thumb, off and on", () => {
      drawn(scheme, <Switch>Label</Switch>, (root, probes) => {
        const track = styleOf(sized(root, 52, 32))
        const thumb = styleOf(sized(root, 16))
        expect(
          contrastOf(track.borderTopColor, probes.paper),
        ).toBeGreaterThanOrEqual(3)
        expect(
          contrastOf(thumb.backgroundColor, track.backgroundColor),
        ).toBeGreaterThanOrEqual(3)
      })
      drawn(scheme, <Switch defaultSelected>Label</Switch>, (root, probes) => {
        const track = styleOf(sized(root, 52, 32))
        const thumb = styleOf(sized(root, 22))
        expect(
          contrastOf(track.backgroundColor, probes.paper),
        ).toBeGreaterThanOrEqual(3)
        expect(
          contrastOf(thumb.backgroundColor, track.backgroundColor),
        ).toBeGreaterThanOrEqual(3)
      })
    })

    // The 40px state layer is centred on the thumb and drawn over the track,
    // so what the thumb of a switch that is off stands against while hovered
    // or focused is the track with the layer laid over it.
    it.each([
      [
        'hovered',
        (root: HTMLElement) => {
          fireEvent.pointerOver(sized(root, 40), { pointerType: 'mouse' })
        },
      ],
      [
        'focused',
        () => {
          fireEvent.keyDown(document.body, { key: 'Tab' })
          screen.getByRole('switch').focus()
        },
      ],
    ])("draws an off switch's thumb on its %s layer", (_case, enter) => {
      drawn(scheme, <Switch>Label</Switch>, (root) => {
        act(() => {
          enter(root)
        })
        const track = settle(sized(root, 52, 32)).backgroundColor
        const layer = settle(sized(root, 40)).backgroundColor
        const thumb = settle(sized(root, 16)).backgroundColor
        // A layer that is not drawn would leave the rest state, which this
        // test is not about.
        expect(channelsOf(layer).a).toBeGreaterThan(0)
        expect(
          contrastOf(thumb, composite(layer, track)),
        ).toBeGreaterThanOrEqual(3)
      })
    })

    it("draws a chip's edge and its selected fill", () => {
      drawn(scheme, <Chip>Label</Chip>, (_root, probes) => {
        const { borderTopColor } = styleOf(screen.getByRole('button'))
        expect(contrastOf(borderTopColor, probes.paper)).toBeGreaterThanOrEqual(
          3,
        )
      })
      drawn(scheme, <Chip defaultSelected>Label</Chip>, (_root, probes) => {
        const { backgroundColor } = styleOf(screen.getByRole('button'))
        expect(
          contrastOf(backgroundColor, probes.paper),
        ).toBeGreaterThanOrEqual(3)
      })
    })

    it("draws the chosen segment's edge on the track", () => {
      drawn(scheme, segments('first'), () => {
        const [chosen] = screen.getAllByRole('radio')
        const track = styleOf(screen.getByRole('radiogroup')).backgroundColor
        const lifted = styleOf(chosen.firstElementChild)
        expect(contrastOf(lifted.borderTopColor, track)).toBeGreaterThanOrEqual(
          3,
        )
      })
    })

    it("draws a slider's filled track and thumb", () => {
      drawn(
        scheme,
        <Slider defaultValue={40} label="Label" />,
        (root, probes) => {
          const [filled, rest] = [...root.querySelectorAll('span')].filter(
            (part) => part.getBoundingClientRect().height === 6,
          )
          const fill = styleOf(filled).backgroundColor
          expect(contrastOf(fill, probes.paper)).toBeGreaterThanOrEqual(3)
          expect(
            contrastOf(fill, styleOf(rest).backgroundColor),
          ).toBeGreaterThanOrEqual(3)
          const thumb = styleOf(sized(root, 24))
          expect(
            contrastOf(thumb.backgroundColor, probes.paper),
          ).toBeGreaterThanOrEqual(3)
        },
      )
    })

    it("draws Kanso's focus ring", () => {
      drawn(scheme, <Chip>Label</Chip>, (_root, probes) => {
        const { outlineColor } = styleOf(screen.getByRole('button'))
        expect(contrastOf(outlineColor, probes.paper)).toBeGreaterThanOrEqual(3)
      })
    })
  })

  // Kanso's pages keep a product's accent off a selection: chosen is ink in
  // every product, so the violet schemes are the ones this tells apart. A
  // slider's filled track is the one place the accent goes.
  describe('the accent', () => {
    it.each([
      [
        "a checked checkbox's box",
        <Checkbox defaultSelected key="checkbox">
          Label
        </Checkbox>,
        (root: HTMLElement) => styleOf(sized(root, 20)).backgroundColor,
      ],
      [
        'a selected chip',
        <Chip defaultSelected key="chip">
          Label
        </Chip>,
        () => styleOf(screen.getByRole('button')).backgroundColor,
      ],
      [
        "a switch's track that is on",
        <Switch defaultSelected key="switch">
          Label
        </Switch>,
        (root: HTMLElement) => styleOf(sized(root, 52, 32)).backgroundColor,
      ],
      [
        "a chosen radio's ring",
        <RadioGroup defaultValue="first" key="radio" label="Label">
          <Radio value="first">Label</Radio>
        </RadioGroup>,
        (root: HTMLElement) => styleOf(sized(root, 20)).borderTopColor,
      ],
    ])('keeps %s ink', (_case, element, read) => {
      drawn(scheme, element, (root, probes) => {
        expect(read(root)).toBe(probes.ink)
      })
    })

    it("fills a slider's track with the accent", () => {
      drawn(
        scheme,
        <Slider defaultValue={40} label="Label" />,
        (root, probes) => {
          const filled = [...root.querySelectorAll('span')].find(
            (part) => part.getBoundingClientRect().height === 6,
          )
          expect(styleOf(filled ?? null).backgroundColor).toBe(probes.accent)
          expect(styleOf(sized(root, 24)).backgroundColor).toBe(probes.ink)
        },
      )
    })
  })
})

// A group with a legend, for the legend's colour.
function LegendSample() {
  return (
    <ChipGroup label="Legend">
      <ChipGroup.Chip id="first">First item</ChipGroup.Chip>
    </ChipGroup>
  )
}

const LIGHT: Scheme = { className: colorScheme.light }

/** A checkbox's fill and how far its tick shows. */
function boxCues(selected: boolean) {
  return drawn(
    LIGHT,
    <Checkbox defaultSelected={selected}>Label</Checkbox>,
    (root) => {
      const box = sized(root, 20)
      return {
        fill: styleOf(box).backgroundColor,
        tick: styleOf(box.querySelector('svg')).opacity,
      }
    },
  )
}

/** A chip's fill and the width its check takes. */
function chipCues(selected: boolean) {
  return drawn(LIGHT, <Chip defaultSelected={selected}>Label</Chip>, () => {
    const chip = screen.getByRole('button')
    return {
      check: chip.querySelector('svg')?.parentElement?.getBoundingClientRect()
        .width,
      fill: styleOf(chip).backgroundColor,
    }
  })
}

/** A radio's ring colour and its dot's width, with `value` chosen. */
function radioCues(value: string) {
  return drawn(
    LIGHT,
    <RadioGroup defaultValue={value} label="Label">
      <Radio value="first">Label</Radio>
    </RadioGroup>,
    (root) => {
      const ring = sized(root, 20)
      return {
        dot: ring.firstElementChild?.getBoundingClientRect().width,
        ring: styleOf(ring).borderTopColor,
      }
    },
  )
}

/** The first segment's label width, with `selected` chosen. */
function segmentLabelWidth(selected: 'first' | 'second') {
  return drawn(
    LIGHT,
    segments(selected),
    () => screen.getByText('First item').getBoundingClientRect().width,
  )
}

/** A switch's track fill. */
function switchTrack(selected: boolean) {
  return drawn(
    LIGHT,
    <Switch defaultSelected={selected}>Label</Switch>,
    (root) => styleOf(sized(root, 52, 32)).backgroundColor,
  )
}

// Two cues for every selected or checked state, so none rests on a colour
// alone: each pair below is one change of colour and one of shape, glyph,
// size or weight.
describe('the selection family’s two cues', () => {
  it('checks a box with its fill and its tick', () => {
    const off = boxCues(false)
    const on = boxCues(true)
    expect(on.fill).not.toBe(off.fill)
    expect([off.tick, on.tick]).toStrictEqual(['0', '1'])
  })

  it('chooses a radio with its ring and its dot', () => {
    const off = radioCues('second')
    const on = radioCues('first')
    expect(on.ring).not.toBe(off.ring)
    expect([off.dot, on.dot]).toStrictEqual([0, 10])
  })

  it('turns a switch on with its track and its thumb', () => {
    expect(switchTrack(true)).not.toBe(switchTrack(false))
    drawn(LIGHT, <Switch>Label</Switch>, (root) => {
      expect(() => sized(root, 16)).not.toThrow()
    })
    drawn(LIGHT, <Switch defaultSelected>Label</Switch>, (root) => {
      expect(() => sized(root, 22)).not.toThrow()
    })
  })

  it('selects a chip with its fill and its check', () => {
    const off = chipCues(false)
    const on = chipCues(true)
    expect(on.fill).not.toBe(off.fill)
    expect([off.check, on.check]).toStrictEqual([0, 18])
  })

  it('chooses a segment with a lifted surface and a heavier label', () => {
    drawn(LIGHT, segments('first'), () => {
      const [chosen, other] = screen.getAllByRole('radio')
      expect(styleOf(chosen).fontWeight).toBe('600')
      expect(styleOf(other).fontWeight).toBe('500')
      const lifted = styleOf(chosen.firstElementChild)
      expect(lifted.boxShadow).not.toBe('none')
      expect(lifted.backgroundColor).not.toBe(
        styleOf(screen.getByRole('radiogroup')).backgroundColor,
      )
    })
  })
})

// Selecting something moves nothing: a chip keeps the check's room while it
// is not drawing it, and a segment's label keeps the width of its heavier
// weight.
describe('the selection family’s widths', () => {
  it.each([
    [
      'a filter chip',
      (selected: boolean) => <Chip defaultSelected={selected}>Label</Chip>,
    ],
    [
      'a dropdown chip',
      (selected: boolean) => (
        <Chip isSelected={selected} variant="dropdown">
          Label
        </Chip>
      ),
    ],
  ])('keeps %s as wide selected as not', (_case, element) => {
    const width = (selected: boolean) =>
      drawn(
        LIGHT,
        element(selected),
        () => screen.getByRole('button').getBoundingClientRect().width,
      )
    expect(width(true)).toBeCloseTo(width(false), 1)
  })

  it.each([
    ['selects', undefined],
    ['removes', () => undefined],
  ])(
    'keeps a chip in a group that %s as wide selected as not',
    (_case, onRemove) => {
      const width = (selected: boolean) =>
        drawn(
          LIGHT,
          <ChipGroup
            defaultSelectedKeys={selected ? KEYS.first : KEYS.none}
            label="Legend"
            onRemove={onRemove}
            selectionMode="multiple"
          >
            <ChipGroup.Chip id="first">First item</ChipGroup.Chip>
          </ChipGroup>,
          () => screen.getByRole('row').getBoundingClientRect().width,
        )
      expect(width(true)).toBeCloseTo(width(false), 1)
    },
  )

  it("keeps a segment's label as wide chosen as not", () => {
    expect(segmentLabelWidth('first')).toBeCloseTo(
      segmentLabelWidth('second'),
      1,
    )
  })
})

// What Kanso drops keeps working, and says so once in development.
describe('the selection family’s deprecations', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    [
      "RadioGroup's horizontal orientation",
      <RadioGroup key="radio" label="Label" orientation="horizontal">
        <Radio value="first">First item</Radio>
      </RadioGroup>,
      'orientation="horizontal"',
    ],
    [
      "Chip's elevated",
      // oxlint-disable-next-line typescript/no-deprecated -- the deprecated prop under test
      <Chip elevated key="elevated">
        Label
      </Chip>,
      'elevated',
    ],
    [
      'the suggestion chip',
      <Chip key="suggestion" variant="suggestion">
        Label
      </Chip>,
      'variant="suggestion"',
    ],
    [
      "SegmentedButton's check",
      // oxlint-disable-next-line typescript/no-deprecated -- the deprecated prop under test
      <SegmentedButton aria-label="Label" key="segments" showSelectedIcon>
        {SEGMENTS}
      </SegmentedButton>,
      'showSelectedIcon',
    ],
    [
      "Slider's sizes",
      <Slider defaultValue={40} key="size" label="Label" size="md" />,
      'size="md"',
    ],
    [
      "Slider's icon",
      <Slider
        defaultValue={40}
        // oxlint-disable-next-line typescript/no-deprecated -- the deprecated prop under test
        icon={ICON}
        key="icon"
        label="Label"
      />,
      'icon',
    ],
  ])('warns about %s and still draws', (_case, element, prop) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const view = render(element)
    expect(view.container.firstElementChild).not.toBeNull()
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(`${prop} is deprecated`),
    )
    view.unmount()
  })
})
