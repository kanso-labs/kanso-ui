import * as stylex from '@stylexjs/stylex'
import { fireEvent, render } from '@testing-library/react'
import { TokenFieldValue } from 'react-aria-components'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import Chip from '../components/chip'
import ChipGroup from '../components/chip-group'
import TokenField from '../components/token-field'
import { reducedMotionOf, transitionOf } from '../styles/stylesheet.testing'
import { leftOf } from './label.testing'

const LONG_LABEL =
  'A label long enough that it has nowhere left to go on one line'

const probeStyles = stylex.create({
  // Narrower than the label on one line, which is where wrapping it and
  // cutting it short part ways.
  room: { inlineSize: '160px' },
})

const LONG_TOKEN = new TokenFieldValue([{ text: LONG_LABEL, type: 'token' }])

// Where a pill ends up in a room too narrow for its label. The label is the
// element holding the text, which is the pill itself for as long as the pill
// holds its text directly.
//
// An ellipsis is paint, which nothing here can read, so `cutShort` is every
// condition CSS sets for drawing one: text wider than its box, a box that
// clips, and `text-overflow` asking for the ellipsis. Without the clip the
// declaration draws nothing and the text runs on past the pill's end.
//
// `oneLine` holds the label's box to the pill's height rather than reading
// the pill's own overflow: a chip's transparent 48dp target is an absolute
// box that overflows the pill by design, which a scroll height counts.
function fitOf(pill: Element, label: HTMLElement, room: HTMLElement) {
  if (!(pill instanceof HTMLElement)) {
    throw new TypeError('expected the pill to be an element')
  }
  const style = getComputedStyle(label)
  return {
    cutShort:
      style.textOverflow === 'ellipsis' &&
      style.overflowX !== 'visible' &&
      label.scrollWidth > label.clientWidth,
    inRoom:
      pill.getBoundingClientRect().width <= room.getBoundingClientRect().width,
    oneLine:
      label.getBoundingClientRect().height <=
      pill.getBoundingClientRect().height,
  }
}

const FITS = { cutShort: true, inRoom: true, oneLine: true }

// A chip and a group's chip holding `label`, for the cases each of them is
// read in.
function pills(label: string) {
  return [
    ['a chip', <Chip key="chip">{label}</Chip>],
    [
      "a group's chip",
      <ChipGroup key="group" label="Label">
        <ChipGroup.Chip id="only">{label}</ChipGroup.Chip>
      </ChipGroup>,
    ],
  ] as const
}

// The pill is a fixed 32dp, so a label with no room on one line is cut short
// with an ellipsis where it meets the pill's end, as Material's own chips do,
// rather than wrapped onto lines the pill has no height for. Each of the three
// components that draw the pill is read, since each puts its own label in it.
describe('chip', () => {
  describe('a label with no room on one line', () => {
    it('is cut short in a chip', () => {
      const view = render(
        <div data-testid="room" {...stylex.props(probeStyles.room)}>
          <Chip>{LONG_LABEL}</Chip>
        </div>,
      )
      // Found by its whole label, since the cut is drawn rather than written.
      const chip = view.getByRole('button', { name: LONG_LABEL })

      expect(
        fitOf(chip, view.getByText(LONG_LABEL), view.getByTestId('room')),
      ).toEqual(FITS)
    })

    it("is cut short in a group's chip", () => {
      const view = render(
        <div data-testid="room" {...stylex.props(probeStyles.room)}>
          <ChipGroup label="Label">
            <ChipGroup.Chip id="long">{LONG_LABEL}</ChipGroup.Chip>
          </ChipGroup>
        </div>,
      )
      const chip = view.getByRole('row', { name: LONG_LABEL })

      expect(
        fitOf(chip, view.getByText(LONG_LABEL), view.getByTestId('room')),
      ).toEqual(FITS)
    })

    it('is cut short in a token', () => {
      const view = render(
        <div data-testid="room" {...stylex.props(probeStyles.room)}>
          <TokenField defaultValue={LONG_TOKEN} label="Label" />
        </div>,
      )
      const label = view.getByText(LONG_LABEL)
      // React Aria's token: the span inside the field it stops the caret
      // entering.
      const token = label.closest('[contenteditable="false"]')
      if (token === null) {
        throw new Error('expected the label to sit in a token')
      }

      expect(fitOf(token, label, view.getByTestId('room'))).toEqual(FITS)
    })

    // Cut short, the rest of the label is out of sight, so the label hands
    // the browser its full text as a title, read when the pointer arrives.
    //
    // A real pointer, moved over the middle of the pill where its text is,
    // since what is under test is the browser's hit test: a chip's 48dp
    // target is a box painted over the pill, and while it covered the label
    // the pointer reached the chip and never the span, so the span had no
    // title and the browser no tooltip to show. A fired event skips the hit
    // test and passed throughout.
    it.each([
      ['a chip', <Chip key="chip">{LONG_LABEL}</Chip>, 'button'],
      [
        "a group's chip",
        <ChipGroup key="group" label="Label">
          <ChipGroup.Chip id="long">{LONG_LABEL}</ChipGroup.Chip>
        </ChipGroup>,
        'row',
      ],
    ])('shows its full text on hover in %s', async (_name, pill, role) => {
      const view = render(<div {...stylex.props(probeStyles.room)}>{pill}</div>)

      await userEvent.hover(view.getByRole(role, { name: LONG_LABEL }))

      expect(view.getByText(LONG_LABEL)).toHaveAttribute('title', LONG_LABEL)
    })

    // A token takes no target, so nothing is painted over its label and an
    // event fired on the span is the one a pointer would send it. React
    // derives onPointerEnter from the bubbling pointerover.
    it('shows its full text on hover in a token', () => {
      const view = render(
        <div {...stylex.props(probeStyles.room)}>
          <TokenField defaultValue={LONG_TOKEN} label="Label" />
        </div>,
      )
      const label = view.getByText(LONG_LABEL)

      fireEvent.pointerOver(label)

      expect(label).toHaveAttribute('title', LONG_LABEL)
    })

    it('shows nothing on hover once the label fits', () => {
      const view = render(<Chip>Label</Chip>)
      const label = view.getByText('Label')

      fireEvent.pointerOver(label)

      expect(label).not.toHaveAttribute('title')
    })
  })

  // The label is isolated from the text around it and runs the way its own
  // first strong letter says, as a `<bdi>` does. Without that a label's
  // leading `#` or `@` is a neutral character that takes the paragraph's
  // direction, so a Latin tag read `tag#` in a right-to-left page and an
  // Arabic one read `#تسمية` the wrong way round in a left-to-right one.
  // Read off where the browser lays each character, for each of the two
  // components besides TokenField that draw the label; its own spec reads
  // the token.
  describe("a label's direction", () => {
    it.each(pills('#label'))(
      'keeps a leading # before a Latin word under right-to-left in %s',
      (_name, pill) => {
        const view = render(<div dir="rtl">{pill}</div>)
        const label = view.getByText('#label')

        expect(leftOf(label, 0)).toBeLessThan(leftOf(label, 1))
      },
    )

    it.each(pills('#تسمية'))(
      'keeps a leading # before an Arabic word under left-to-right in %s',
      (_name, pill) => {
        const view = render(pill)
        const label = view.getByText('#تسمية')

        expect(leftOf(label, 0)).toBeGreaterThan(leftOf(label, 1))
      },
    )

    // Its own direction, and not the page's, also decides which end an
    // ellipsis cuts: a Latin label cut short in a right-to-left page keeps
    // its first words and loses its last, rather than the other way round.
    // The tooltip that hands back the rest still answers.
    it('cuts a Latin label short at its own end under right-to-left', async () => {
      const view = render(
        <div dir="rtl" {...stylex.props(probeStyles.room)}>
          <Chip>{LONG_LABEL}</Chip>
        </div>,
      )
      const label = view.getByText(LONG_LABEL)
      const box = label.getBoundingClientRect()

      expect(leftOf(label, 0)).toBeGreaterThanOrEqual(box.left)
      expect(leftOf(label, 0)).toBeLessThan(box.left + 1)

      // A real pointer, for the reason the hover tests above give.
      await userEvent.hover(view.getByRole('button', { name: LONG_LABEL }))

      expect(label).toHaveAttribute('title', LONG_LABEL)
    })
  })

  // A chip with no icon grows by the check's slot once selected, and the slot
  // opens over the chip's own motion rather than in one frame, so the chips
  // after it in a wrapped row glide. It stays mounted while folded, which is
  // what gives the growth a width to start from. See the header of
  // ./styles.ts.
  describe('the slot a chip with no icon opens once selected', () => {
    it("opens and folds with the chip's own duration and curve", () => {
      const view = render(<Chip>Label</Chip>)
      const chip = view.getByRole('button', { name: 'Label' })
      const slot = slotOf(chip)
      const { durations, easings, properties } = transitionOf(slot)
      const own = transitionOf(chip)

      expect(properties).toEqual(
        expect.arrayContaining(['inline-size', 'opacity']),
      )
      expect(durations).toEqual(own.durations)
      expect(easings).toEqual(own.easings)
      for (const duration of durations) {
        expect(Number.parseFloat(duration)).toBeGreaterThan(0)
      }
    })

    it('opens at once under reduced motion', () => {
      const view = render(<Chip>Label</Chip>)
      const { reduced, resting } = reducedMotionOf(
        slotOf(view.getByRole('button', { name: 'Label' })),
        'transition-duration',
      )

      expect(resting).toBeDefined()
      expect(resting).not.toBe('0s')
      expect(reduced).toBe('0s')
    })

    // Folded, the slot gives back the chip's gap after it, and the chip holds
    // the room as padding instead — the slot less its 2px tuck, and the 6px
    // gap — so it is wider than one that can never be selected by exactly
    // that, and does not grow when it is selected.
    it('measures nothing while folded, its room held as padding', () => {
      const view = render(
        <>
          <Chip>Label</Chip>
          <Chip variant="suggestion">Label</Chip>
        </>,
      )
      const [filter, suggestion] = view.getAllByRole('button')

      expect(
        filter.getBoundingClientRect().width -
          suggestion.getBoundingClientRect().width,
      ).toBeCloseTo(22, 3)
    })

    it("is the group's chip's too, in a group that selects", () => {
      const view = render(
        <>
          <ChipGroup label="Selecting" selectionMode="multiple">
            <ChipGroup.Chip id="first">Label</ChipGroup.Chip>
          </ChipGroup>
          <ChipGroup label="Not selecting">
            <ChipGroup.Chip id="first">Label</ChipGroup.Chip>
          </ChipGroup>
        </>,
      )
      const [selecting, still] = view.getAllByRole('row')

      expect(transitionOf(slotOf(selecting)).properties).toEqual(
        expect.arrayContaining(['inline-size', 'opacity']),
      )
      expect(
        selecting.getBoundingClientRect().width -
          still.getBoundingClientRect().width,
      ).toBeCloseTo(22, 3)
    })

    // An action chip and a chip in a group that selects nothing are never
    // selected, so they have no slot to open.
    it('is left out of a chip that is never selected', () => {
      const view = render(
        <>
          <Chip variant="assist">Label</Chip>
          <ChipGroup label="Label">
            <ChipGroup.Chip id="first">Label</ChipGroup.Chip>
          </ChipGroup>
        </>,
      )

      expect(view.getByRole('button').querySelector('svg')).toBeNull()
      expect(view.getByRole('row').querySelector('svg')).toBeNull()
    })
  })
})

// The slot a chip draws its check in: the check's parent, since the check is
// the only SVG a chip with no icon renders.
function slotOf(chip: Element) {
  const slot = chip.querySelector('svg')?.parentElement
  if (!(slot instanceof HTMLElement)) {
    throw new TypeError('expected the chip to hold a slot for its check')
  }
  return slot
}
