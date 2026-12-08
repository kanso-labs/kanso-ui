import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import type { ShowcaseProps } from './showcase'

import { COMPONENT_GROUP, COMPONENT_GROUPS } from '../story-groups'
import Showcase from './showcase'

// The showcase is the only page that draws the whole library under a scheme
// that is not the library's own, which makes it the only place a hard-coded
// colour, corner or spacing step shows up at all — everywhere else a literal
// and the token it should have been render identically. A component missing
// from it is therefore never checked under a theme.
//
// Without this the page still renders, every scheme's snapshot still passes,
// and nothing says the new component is absent. The other two lists a
// component has to join are both pinned, in src/components/index.test.ts and
// src/components/styling.test.tsx. This is the third.
//
// The expected set comes from the directories rather than the barrel's export
// names. A directory under src/components is a public component, so the two
// are 1:1, while the export surface carries two more names — Radio and
// FileTrigger are sub-components of another module — which would need a
// hand-kept exception list, and that list would be a fourth thing to
// remember.
const EXPECTED = Object.keys(import.meta.glob('../components/*/index.tsx'))
  .map((path) => path.split('/').at(-2) ?? '')
  .map((directory) =>
    directory
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(''),
  )

// The section headings a render of the page draws, in order, scoped as the
// first case below explains.
function titlesOf(half?: ShowcaseProps['half']) {
  const { container } = render(<Showcase half={half} name="editorial" />)

  return [...container.querySelectorAll('section > div > h3')].map(
    (heading) => heading.textContent,
  )
}

// The gutter Storybook's ThemeWrapper puts around a story, which is the
// frame a Theming page is read in.
const frame = stylex.create({
  canvas: { boxSizing: 'border-box', padding: '1rem' },
})

// The runner's own viewport, put back after the case that narrows it.
const DEFAULT_VIEWPORT = {
  height: window.innerHeight,
  width: window.innerWidth,
}

describe('the showcase', () => {
  afterEach(async () => {
    await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
  })

  // What this catches is omission, not hollowness: a Section with a title and
  // no children satisfies it. That is deliberate — AppBar's own section is
  // exactly that, because the bar is drawn at the top of the page and its
  // entry points at it.
  it('gives every component a section', () => {
    const { container } = render(<Showcase name="editorial" />)

    // Scoped to the sections rather than asked of the document, so neither
    // the page's own scheme label nor a group's heading, both h2s outside
    // every section, counts as a component.
    // And to the headings a section opens with rather than to every section,
    // because a component can render a section of its own — a carousel is a
    // region, which is what a named section is — and that one has no title.
    const titles = [...container.querySelectorAll('section > div > h3')].map(
      (heading) => heading.textContent,
    )

    // Compared as named differences rather than as whole lists, because two
    // arrays of 69 elide to "…(66)" against "…(67)" and say nothing about
    // which component went missing. The count after it is what catches a
    // section that is duplicated rather than absent.
    const missing = EXPECTED.filter((name) => !titles.includes(name))
    const unexpected = titles.filter((title) => !EXPECTED.includes(title))

    expect({ missing, unexpected }).toEqual({ missing: [], unexpected: [] })
    expect(titles).toHaveLength(EXPECTED.length)
  })

  // The page follows the sidebar: each group's heading, then its components
  // by name, the groups in the order src/story-groups.ts gives them. A
  // section out of place reads as a member of the group above it.
  it("lists the components under the sidebar's groups", () => {
    const { container } = render(<Showcase name="editorial" />)

    // The group headings and the section headings together, in page order.
    const outline = [
      ...container.querySelectorAll(':scope h2, section > div > h3'),
    ]
      .filter(
        (heading) =>
          heading.tagName === 'H3' || heading.closest('section') === null,
      )
      .map((heading) => `${heading.tagName} ${heading.textContent}`)

    const expected: string[] = []
    for (const group of COMPONENT_GROUPS) {
      const names = EXPECTED.filter((name) => COMPONENT_GROUP[name] === group)
      // `toSorted` is ES2023 and the tests compile to ES2022, so the filter's
      // fresh array is the copy sorted in place.
      // oxlint-disable-next-line unicorn/no-array-sort -- the filter is the copy
      names.sort()
      expected.push(`H2 ${group}`, ...names.map((name) => `H3 ${name}`))
    }

    // The page's own scheme label is the first h2, ahead of every group.
    expect(outline.slice(1)).toEqual(expected)
  })

  // Chromatic snapshots the two halves rather than the page, so a section
  // neither half draws is one no snapshot ever shows.
  it('draws every section in exactly one half', () => {
    const first = titlesOf('first')
    const second = titlesOf('second')

    expect(first.length).toBeGreaterThan(0)
    expect(second.length).toBeGreaterThan(0)
    expect([...first, ...second]).toEqual(titlesOf())
  })

  // Every Theming page renders this one, so a section wider than a phone's
  // window scrolled each of them sideways. The NavigationRail section did,
  // by its expanded rail.
  it("fits a phone's window", async () => {
    await page.viewport(360, 640)
    render(
      <div {...stylex.props(frame.canvas)}>
        <Showcase name="editorial" />
      </div>,
    )

    const root = document.documentElement
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
  })
})
