import * as stylex from '@stylexjs/stylex'
import { describe, expect, it } from 'vitest'

import type { Scheme } from '../styles/contrast.testing'

import {
  composite,
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  SCHEMES,
} from '../styles/contrast.testing'
import { declarationsHeld } from '../styles/stylesheet.testing'
import { colors } from '../tokens/design.tokens.stylex'
import LoadingIndicator from './loading-indicator'
import Meter from './meter'
import ProgressIndicator from './progress-indicator'

// The status family on Kanso — Meter, ProgressIndicator and
// LoadingIndicator — read off what the browser draws, in every scheme the
// library is shown in: 4.5:1 for text against what it sits on, and 3:1 for
// an indicator against the track it fills and the page around it, as WCAG
// 2.2 AA asks. The track itself is a ground rather than a boundary: what
// says how far along a meter is, is the fill, and that is what is held to
// 3:1 against both its neighbours.

const probeStyles = stylex.create({
  caution: { backgroundColor: colors.caution },
})

const REDUCED_MOTION = 'prefers-reduced-motion: reduce'
const TEXT = 4.5
const GRAPHIC = 3

/** The fill a part is drawn in. */
function fillOf(element: Element | null | undefined) {
  if (!(element instanceof Element)) {
    throw new Error('expected the part')
  }
  return getComputedStyle(element).backgroundColor
}

/** A meter's track, the last `<div>` it holds. */
function trackOf(root: HTMLElement) {
  const meter = root.querySelector('[role="progressbar"]')
  const track = meter?.querySelector(':scope > div:last-of-type')
  if (!(track instanceof HTMLElement)) {
    throw new Error('expected the meter to draw a track')
  }
  return track
}

describe.each(SCHEMES)('the status family in %s', (_name, scheme) => {
  it('sets the meter head row and caption in readable ink', () => {
    drawn(
      scheme,
      <Meter caption="Supporting line" label="Label" value={40} />,
      (root, { paper }) => {
        for (const text of ['Label', '40%', 'Supporting line']) {
          const element = [...root.querySelectorAll('span')].find(
            (span) => span.textContent === text,
          )
          if (element === undefined) {
            throw new Error(`expected ${text}`)
          }
          expect({
            ratio: contrastOf(getComputedStyle(element).color, paper) >= TEXT,
            text,
          }).toEqual({ ratio: true, text })
        }
      },
    )
  })

  it('sets the late caption in caution, readable on paper', () => {
    drawn(
      scheme,
      <Meter
        caption="1 late"
        label="Label"
        late={1}
        maxValue={4}
        segments={4}
        value={2}
      />,
      (root, { paper }) => {
        const caption = [...root.querySelectorAll('span')].find(
          (span) => span.textContent === '1 late',
        )
        expect(
          contrastOf(getComputedStyle(caption!).color, paper),
        ).toBeGreaterThanOrEqual(TEXT)
      },
    )
  })

  it.each(['accent', 'ink', 'negative', 'positive'] as const)(
    'draws a %s fill apart from its track and the page',
    (tone) => {
      drawn(
        scheme,
        <Meter label="Label" tone={tone} value={40} />,
        (root, { paper }) => {
          const track = trackOf(root)
          const fill = fillOf(track.firstElementChild)
          expect(contrastOf(fill, fillOf(track))).toBeGreaterThanOrEqual(
            GRAPHIC,
          )
          expect(contrastOf(fill, paper)).toBeGreaterThanOrEqual(GRAPHIC)
        },
      )
    },
  )

  // A done segment says how far a count has come, so it stands apart from
  // an empty one beside it and from the ground, on the page or on a card.
  it.each(['accent', 'ink', 'negative', 'positive'] as const)(
    'draws a done %s segment apart from an empty one and its ground',
    (tone) => {
      drawn(
        scheme,
        <Meter label="Label" maxValue={4} segments={4} tone={tone} value={2} />,
        (root, { paper, surface }) => {
          const [done, , , empty] = [...trackOf(root).children]
          const fill = fillOf(done)
          expect(contrastOf(fill, fillOf(empty))).toBeGreaterThanOrEqual(
            GRAPHIC,
          )
          expect(contrastOf(fill, paper)).toBeGreaterThanOrEqual(GRAPHIC)
          expect(contrastOf(fill, surface)).toBeGreaterThanOrEqual(GRAPHIC)
        },
      )
    },
  )

  // The library's own late caption, and the figures it is beside, are text
  // on the page or on a card.
  it("sets a segmented meter's figures and its own late caption readably", () => {
    drawn(
      scheme,
      <Meter label="Label" late={1} maxValue={4} segments={4} value={2} />,
      (root, { paper, surface }) => {
        for (const text of ['2/4', '1 late']) {
          const element = [...root.querySelectorAll('span')].find(
            (span) => span.textContent === text,
          )
          if (element === undefined) {
            throw new Error(`expected ${text}`)
          }
          const colour = getComputedStyle(element).color
          expect({ paper: contrastOf(colour, paper) >= TEXT, text }).toEqual({
            paper: true,
            text,
          })
          expect({
            surface: contrastOf(colour, surface) >= TEXT,
            text,
          }).toEqual({ surface: true, text })
        }
      },
    )
  })

  it.each(['negative', 'positive'] as const)(
    'draws the %s glyph apart from the page',
    (tone) => {
      drawn(
        scheme,
        <Meter label="Label" tone={tone} value={40} />,
        (root, { paper }) => {
          const glyph = root.querySelector('svg')
          expect(
            contrastOf(getComputedStyle(glyph!).color, paper),
          ).toBeGreaterThanOrEqual(GRAPHIC)
        },
      )
    },
  )

  // The hatch is a pattern, so it reads without its colour; its darker
  // stripe still stands apart from the page and the empty segments.
  it('draws the hatch apart from an empty segment and the page', () => {
    drawn(
      scheme,
      <>
        <Meter label="Label" late={1} maxValue={4} segments={4} value={2} />
        <div {...stylex.props(probeStyles.caution)} data-testid="caution" />
      </>,
      (root, { paper }) => {
        const caution = fillOf(root.querySelector('[data-testid="caution"]'))
        const [, , late, empty] = [...trackOf(root).children]
        expect(getComputedStyle(late).backgroundImage).toContain(
          caution.replaceAll(/\s/gu, ' '),
        )
        expect(contrastOf(caution, fillOf(empty))).toBeGreaterThanOrEqual(
          GRAPHIC,
        )
        expect(contrastOf(caution, paper)).toBeGreaterThanOrEqual(GRAPHIC)
      },
    )
  })

  it.each([
    ['on the fill', 81],
    ['on the track', 20],
  ])(
    'draws the target marker apart from what it crosses, %s',
    (_where, value) => {
      drawn(
        scheme,
        <Meter label="Label" size="lg" target={50} tone="ink" value={value} />,
        (root) => {
          const [fill, marker] = [...trackOf(root).children]
          const under = value > 50 ? fillOf(fill) : fillOf(trackOf(root))
          expect(contrastOf(fillOf(marker), under)).toBeGreaterThanOrEqual(
            GRAPHIC,
          )
        },
      )
    },
  )

  it('draws the progress bar apart from its track and the page', () => {
    drawn(
      scheme,
      <ProgressIndicator label="Label" value={40} />,
      (root, { paper }) => {
        const track = root.querySelector(
          '[role="progressbar"]',
        )?.lastElementChild
        const bar = fillOf(track?.firstElementChild)
        expect(contrastOf(bar, fillOf(track))).toBeGreaterThanOrEqual(GRAPHIC)
        expect(contrastOf(bar, paper)).toBeGreaterThanOrEqual(GRAPHIC)
      },
    )
  })

  it('draws the ring arc apart from its track and the page', () => {
    drawn(
      scheme,
      <ProgressIndicator label="Label" value={40} variant="circular" />,
      (root, { paper }) => {
        const [track, arc] = [...root.querySelectorAll('circle')]
        const arcColour = getComputedStyle(arc).stroke
        expect(
          contrastOf(arcColour, getComputedStyle(track).stroke),
        ).toBeGreaterThanOrEqual(GRAPHIC)
        expect(contrastOf(arcColour, paper)).toBeGreaterThanOrEqual(GRAPHIC)
      },
    )
  })

  it.each([
    ['bare', false],
    ['contained', true],
  ])('draws the %s loading shape apart from its ground', (_what, contained) => {
    drawn(
      scheme,
      <LoadingIndicator aria-label="Label" contained={contained} />,
      (root, { paper }) => {
        const indicator = root.querySelector('[role="progressbar"]')
        const shape = indicator?.querySelector('[aria-hidden] > span')
        const ground = contained ? fillOf(indicator) : paper
        expect(contrastOf(fillOf(shape), ground)).toBeGreaterThanOrEqual(
          GRAPHIC,
        )
      },
    )
  })
})

// Kanso's still bar under reduced motion is the whole track with the
// accent laid over it, and it is all a sighted reader sees of the wait, so
// it is held to 3:1 against the page in every scheme it can be drawn in:
// the library's four and each demo scheme. Kanso's page gives 40%, which
// Nordic's tinted ground and the sample product colour fail; the bar is at
// 66%, the lowest whole percentage that clears all of them.
const STILL_SCHEMES: readonly (readonly [string, Scheme])[] = [
  ...SCHEMES,
  ...DEMO_SCHEMES,
]

describe.each(STILL_SCHEMES)("Kanso's still bar in %s", (_name, scheme) => {
  it('stands apart from the page', () => {
    drawn(
      scheme,
      <ProgressIndicator isIndeterminate label="Label" />,
      (root, { paper }) => {
        const track = root.querySelector(
          '[role="progressbar"]',
        )?.lastElementChild
        const bar = track?.firstElementChild
        if (!(bar instanceof HTMLElement)) {
          throw new Error('expected the bar')
        }
        // The bar as drawn, at the opacity the reduced-motion rule holds it
        // to, rather than at a number written here as well.
        const opacity = Number(
          declarationsHeld(bar, REDUCED_MOTION).get('opacity'),
        )
        const colour = /^rgb\((?<channels>[^)]*)\)$/u.exec(fillOf(bar))
        if (colour?.groups === undefined || !(opacity > 0 && opacity < 1)) {
          throw new Error('expected an opaque rgb() bar held below 1')
        }
        const still = composite(
          `rgba(${colour.groups.channels}, ${opacity})`,
          fillOf(track),
        )
        expect(contrastOf(still, paper)).toBeGreaterThanOrEqual(GRAPHIC)
      },
    )
  })
})
