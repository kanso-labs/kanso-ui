import type { ReactElement, ReactNode } from 'react'

import { demoProductThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

import Badge from '.'
import {
  contrastOf,
  DEMO_SCHEMES,
  drawn,
  SCHEMES,
} from '../../styles/contrast.testing'
import { ThemeScope } from '../../theme-scope'
import { colors } from '../../tokens/design.tokens.stylex'
import Button from '../button'
import Card from '../card'
import Dialog from '../dialog'
import List from '../list'
import ListBox from '../list-box'
import Menu from '../menu'
import Popover from '../popover'
import Select from '../select'
import Sheet from '../sheet'
import SpotlightCard from '../spotlight-card'
import Table from '../table'
import Toolbar from '../toolbar'

// Every container that can hold a badge sets the badge's ring to its own
// fill, so the ring reads as a gap in that ground, and the mark has to stand
// at 3:1 against it, a graphic: `ink` on a Card's `kanso-surface`, on a
// selected row's `accent-soft` and on each overlay's surface, and on a
// SpotlightCard the inverted mark, `on-spotlight`, on `spotlight`. Read off
// what the browser draws, over the library's four schemes and every demo
// scheme, since a scheme moves each of those fills.
//
// The overlays are portalled; `Hosted` puts the portal inside the scheme
// and outside everything else the test draws, which is where a `ThemeScope`
// puts it too.

const ICON = <svg aria-hidden="true" height="24" width="24" />

// A swatch of `ink` where it is drawn, for a test whose badge sits under a
// product scope, which may move the role from the scheme's own.
const probeStyles = stylex.create({
  ink: { backgroundColor: colors.ink },
})

const INK = <div data-testid="scoped-ink" {...stylex.props(probeStyles.ink)} />

// The sample product's scope, as a product puts one inside a SpotlightCard.
const VIOLET = demoProductThemes.violet.productTheme

const BADGE = (
  <Badge count={3} data-testid="badge">
    {ICON}
  </Badge>
)

// A badge under the sample product's scope.
const SCOPED_BADGE = <ThemeScope productTheme={VIOLET}>{BADGE}</ThemeScope>

// A Select's one option, with the badge on it.
const OPTION = (
  <ListBox.Item id="first" leading={BADGE} textValue="First item">
    First item
  </ListBox.Item>
)

type Container = {
  // The element whose fill the ring takes.
  ground: (root: HTMLElement) => HTMLElement
  render: ReactElement
}

/** Renders `children` with an element inside the scheme to portal into. */
function Hosted({
  children,
}: {
  children: (container: HTMLElement) => ReactNode
}) {
  const [host, setHost] = useState<HTMLElement | null>(null)
  return (
    <>
      <div ref={setHost} />
      {host === null ? null : children(host)}
    </>
  )
}

/** The mark inside `root`'s badge: the element drawing the count. */
function markIn(root: HTMLElement) {
  const mark = root.querySelector<HTMLElement>(
    '[data-testid="badge"] [data-count]',
  )
  expect(mark).not.toBeNull()
  return mark!
}

/** A modal's panel: the element around the one carrying the role. */
function panelOf(root: HTMLElement) {
  return markIn(root).closest('[role="dialog"]')!.parentElement!
}

/** An anchored surface: React Aria's popover, which names its trigger. */
function popupOf(root: HTMLElement) {
  return markIn(root).closest<HTMLElement>('[data-trigger]')!
}

/** The ring's colour, the leading colour of the mark's shadow. */
function ringOf(mark: HTMLElement) {
  const shadow = getComputedStyle(mark).boxShadow
  const colour = /^(?:rgba?\([^)]*\)|color\([^)]*\))/u.exec(shadow)?.[0]
  expect(colour).toBeDefined()
  return colour!
}

const CONTAINERS: Record<string, Container> = {
  // A product scope sets its own roles and leaves `ring` alone unless the
  // product sets it, so the scope keeps the ring of the container around it.
  'a Card around a product scope': {
    ground: (root) => root.querySelector<HTMLElement>(':scope > *')!,
    render: (
      <Card>
        <ThemeScope productTheme={demoProductThemes.violet.productTheme}>
          {BADGE}
        </ThemeScope>
      </Card>
    ),
  },
  'a Dialog': {
    ground: panelOf,
    render: (
      <Hosted>
        {(host) => (
          <Dialog.Content aria-label="Label" container={host} isOpen>
            <Dialog.Body>{BADGE}</Dialog.Body>
          </Dialog.Content>
        )}
      </Hosted>
    ),
  },
  'a Menu': {
    ground: popupOf,
    render: (
      <Hosted>
        {(host) => (
          <Menu defaultOpen>
            <Button>Open</Button>
            <Menu.Content container={host}>
              <Menu.Item id="first" leading={BADGE} textValue="First item">
                First item
              </Menu.Item>
            </Menu.Content>
          </Menu>
        )}
      </Hosted>
    ),
  },
  'a Popover': {
    ground: popupOf,
    render: (
      <Hosted>
        {(host) => (
          <Popover defaultOpen>
            <Button>Open</Button>
            <Popover.Content aria-label="Label" container={host}>
              {BADGE}
            </Popover.Content>
          </Popover>
        )}
      </Hosted>
    ),
  },
  'a Select': {
    ground: popupOf,
    render: (
      <Hosted>
        {(host) => (
          <Select container={host} defaultOpen label="Label" options={OPTION} />
        )}
      </Hosted>
    ),
  },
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
  'a selected Table row': {
    ground: (root) => root.querySelector<HTMLElement>('tbody [role="row"]')!,
    render: (
      <Table
        aria-label="Label"
        defaultSelectedKeys={['first']}
        selectionMode="single"
      >
        <Table.Header>
          <Table.Column isRowHeader>Label</Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.Row id="first">
            <Table.Cell>{BADGE}</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    ),
  },
  'a Sheet': {
    ground: panelOf,
    render: (
      <Hosted>
        {(host) => (
          <Sheet.Content aria-label="Label" container={host} isOpen>
            <Sheet.Body>{BADGE}</Sheet.Body>
          </Sheet.Content>
        )}
      </Hosted>
    ),
  },
  'a vibrant Toolbar': {
    ground: (root) => root.querySelector<HTMLElement>('[role="toolbar"]')!,
    render: (
      <Toolbar aria-label="Label" tone="vibrant">
        {BADGE}
      </Toolbar>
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
  Toolbar: {
    ground: (root) => root.querySelector<HTMLElement>('[role="toolbar"]')!,
    render: <Toolbar aria-label="Label">{BADGE}</Toolbar>,
  },
}

// Grounds with a fill of their own, put inside a SpotlightCard. Each sets the
// badge's pair back as it sets the ring, so each draws the `ink` mark on its
// own fill however the spotlight inverted it. The overlays take their
// default portal, which a ThemeScope inside the card holds inside the card,
// so the custom properties the card sets reach them unless they reset them.
const IN_SPOTLIGHT: Record<string, Container> = {
  'a Dialog in a ThemeScope': {
    ground: panelOf,
    render: (
      <SpotlightCard title="Headline">
        <ThemeScope productTheme={VIOLET}>
          {INK}
          <Dialog.Content aria-label="Label" isOpen>
            <Dialog.Body>{BADGE}</Dialog.Body>
          </Dialog.Content>
        </ThemeScope>
      </SpotlightCard>
    ),
  },
  'a Menu in a ThemeScope': {
    ground: popupOf,
    render: (
      <SpotlightCard title="Headline">
        <ThemeScope productTheme={VIOLET}>
          {INK}
          <Menu defaultOpen>
            <Button>Open</Button>
            <Menu.Content>
              <Menu.Item id="first" leading={BADGE} textValue="First item">
                First item
              </Menu.Item>
            </Menu.Content>
          </Menu>
        </ThemeScope>
      </SpotlightCard>
    ),
  },
  'a selected List row': {
    ground: (root) => root.querySelector<HTMLElement>('[role="row"]')!,
    render: (
      <SpotlightCard title="Headline">
        {INK}
        <List
          aria-label="Label"
          defaultSelectedKeys={['first']}
          selectionMode="single"
        >
          <List.Item id="first" leading={BADGE} textValue="First item">
            First item
          </List.Item>
        </List>
      </SpotlightCard>
    ),
  },
  'a Toolbar': {
    ground: (root) => root.querySelector<HTMLElement>('[role="toolbar"]')!,
    render: (
      <SpotlightCard title="Headline">
        {INK}
        <Toolbar aria-label="Label">{BADGE}</Toolbar>
      </SpotlightCard>
    ),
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

  // The inversion is custom properties the card sets, so it stays in the
  // card: a menu opened from one is portalled out of it, onto a surface of
  // its own, and its badge is the `ink` mark ringed in that surface.
  it('draws the ink mark in a Menu opened from a SpotlightCard', () => {
    drawn(
      scheme,
      <Hosted>
        {(host) => (
          <SpotlightCard title="Headline">
            <Menu defaultOpen>
              <Button>Open</Button>
              <Menu.Content container={host}>
                <Menu.Item id="first" leading={BADGE} textValue="First item">
                  First item
                </Menu.Item>
              </Menu.Content>
            </Menu>
          </SpotlightCard>
        )}
      </Hosted>,
      (root, probes) => {
        const surface = getComputedStyle(popupOf(root)).backgroundColor
        const mark = getComputedStyle(markIn(root))

        expect(markIn(root).closest('section')).toBeNull()
        expect(mark.backgroundColor).toBe(probes.ink)
        expect(ringOf(markIn(root))).toBe(surface)
        expect(
          contrastOf(mark.backgroundColor, surface),
        ).toBeGreaterThanOrEqual(3)
        expect(
          contrastOf(mark.color, mark.backgroundColor),
        ).toBeGreaterThanOrEqual(4.5)
      },
    )
  })

  it.each(Object.keys(IN_SPOTLIGHT))(
    'draws the ink mark on %s inside a SpotlightCard',
    (name) => {
      const container = IN_SPOTLIGHT[name]
      drawn(scheme, container.render, (root) => {
        const ink = getComputedStyle(
          root.querySelector('[data-testid="scoped-ink"]')!,
        ).backgroundColor
        const fill = getComputedStyle(container.ground(root)).backgroundColor
        const mark = getComputedStyle(markIn(root))

        // Inside the card, so the card's custom properties reach it.
        expect(markIn(root).closest('section')).not.toBeNull()
        expect(mark.backgroundColor).toBe(ink)
        expect(ringOf(markIn(root))).toBe(fill)
        expect(contrastOf(mark.backgroundColor, fill)).toBeGreaterThanOrEqual(3)
        expect(
          contrastOf(mark.color, mark.backgroundColor),
        ).toBeGreaterThanOrEqual(4.5)
      })
    },
  )

  // A product scope sets roles, not the badge's pair, so a badge in one on
  // the card keeps the card's inversion: the card's own text pair.
  it('keeps the inversion in a product scope inside a SpotlightCard', () => {
    drawn(
      scheme,
      <SpotlightCard eyebrow={SCOPED_BADGE} title="Headline" />,
      (root) => {
        const card = getComputedStyle(root.querySelector('section')!)
        const mark = getComputedStyle(markIn(root))

        expect(mark.backgroundColor).toBe(card.color)
        expect(mark.color).toBe(card.backgroundColor)
        expect(
          contrastOf(mark.backgroundColor, card.backgroundColor),
        ).toBeGreaterThanOrEqual(3)
      },
    )
  })
})
