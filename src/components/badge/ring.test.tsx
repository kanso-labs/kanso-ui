import type { ReactElement } from 'react'

import { describe, expect, it } from 'vitest'

import Badge from '.'
import {
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  SCHEMES,
} from '../../styles/contrast.testing'
import Card from '../card'
import List from '../list'
import SpotlightCard from '../spotlight-card'

// Every container that can hold a badge sets the badge's ring to its own
// fill, so the ring reads as a gap in that ground, and the mark has to stand
// at 3:1 against it, a graphic: `ink` on a Card's `kanso-surface` and on a
// selected row's `accent-soft`, and on a SpotlightCard the inverted mark,
// `on-spotlight`, on `spotlight`. Read off what the browser draws, over the
// library's four schemes and every demo scheme, since a scheme moves each
// of those fills.

const ICON = <svg aria-hidden="true" height="24" width="24" />

const BADGE = (
  <Badge count={3} data-testid="badge">
    {ICON}
  </Badge>
)

type Container = {
  // The element whose fill the ring takes.
  ground: (root: HTMLElement) => HTMLElement
  render: ReactElement
}

/** The mark inside `root`'s badge: the element drawing the count. */
function markIn(root: HTMLElement) {
  const mark = root.querySelector<HTMLElement>(
    '[data-testid="badge"] [data-count]',
  )
  expect(mark).not.toBeNull()
  return mark!
}

/** The ring's colour, the leading colour of the mark's shadow. */
function ringOf(mark: HTMLElement) {
  const shadow = getComputedStyle(mark).boxShadow
  const colour = /^(?:rgba?\([^)]*\)|color\([^)]*\))/u.exec(shadow)?.[0]
  expect(colour).toBeDefined()
  return colour!
}

const CONTAINERS: Record<string, Container> = {
  'a selected List row': {
    ground: (root) => root.querySelector<HTMLElement>('[role="row"]')!,
    render: (
      <List
        aria-label="Label"
        defaultSelectedKeys={['first']}
        selectionMode="single"
      >
        <List.Item id="first" leading={BADGE} textValue="First item">
          First item
        </List.Item>
      </List>
    ),
  },
  Card: {
    ground: (root) => root.querySelector<HTMLElement>(':scope > *')!,
    render: <Card>{BADGE}</Card>,
  },
  SpotlightCard: {
    ground: (root) => root.querySelector<HTMLElement>('section')!,
    render: <SpotlightCard eyebrow={BADGE} title="Headline" />,
  },
}

describe.each([...SCHEMES, ...DEMO_SCHEMES])('a badge in %s', (_, scheme) => {
  it.each(Object.keys(CONTAINERS))(
    'rings itself in the fill of %s, and stands at 3:1 against it',
    (name) => {
      const container = CONTAINERS[name]
      drawn(scheme, container.render, (root) => {
        const mark = markIn(root)
        const fill = getComputedStyle(container.ground(root)).backgroundColor
        const ring = ringOf(mark)

        expect(ring).toBe(fill)
        expect(
          contrastOf(getComputedStyle(mark).backgroundColor, ring),
        ).toBeGreaterThanOrEqual(3)
      })
    },
  )

  // The spotlight is `ink` in the light scheme, so the card's mark inverts:
  // `on-spotlight`, with its count in `spotlight`, the card's own text pair.
  it('draws the mark on a SpotlightCard in the card’s own colours', () => {
    drawn(scheme, CONTAINERS.SpotlightCard.render, (root) => {
      const card = getComputedStyle(root.querySelector('section')!)
      const mark = getComputedStyle(markIn(root))

      expect(mark.backgroundColor).toBe(card.color)
      expect(mark.color).toBe(card.backgroundColor)
      expect(
        contrastOf(mark.color, mark.backgroundColor),
      ).toBeGreaterThanOrEqual(4.5)
    })
  })

  // A Card inside a SpotlightCard is a ground of its own, so its badge is the
  // `ink` mark on its `kanso-surface` again.
  it('draws the ink mark again on a Card inside a SpotlightCard', () => {
    drawn(
      scheme,
      <SpotlightCard title="Headline">
        <Card>{BADGE}</Card>
      </SpotlightCard>,
      (root, probes) => {
        // The Card is the element the badge is drawn in.
        const card = markIn(root).closest(
          '[data-testid="badge"]',
        )!.parentElement!
        const mark = getComputedStyle(markIn(root))

        expect(mark.backgroundColor).toBe(probes.ink)
        expect(ringOf(markIn(root))).toBe(probes.surface)
        expect(getComputedStyle(card).backgroundColor).toBe(probes.surface)
        expect(
          contrastOf(mark.backgroundColor, probes.surface),
        ).toBeGreaterThanOrEqual(3)
      },
    )
  })
})
