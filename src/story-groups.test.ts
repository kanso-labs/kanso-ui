import { describe, expect, it } from 'vitest'

import {
  COMPONENT_GROUP,
  COMPONENT_GROUPS,
  sortStories,
  STORY_SECTIONS,
} from './story-groups'

// The sidebar files every component under the design system's groups. The
// list in story-groups.ts is the one copy, and two things have to follow it:
// each story's `title`, which Storybook's indexer needs as a literal, and the
// sort `.storybook/main.ts` hands Storybook. This holds both to the list,
// without building Storybook.
//
// Read as source rather than as modules, so no story is evaluated and nothing
// renders — the title is what the indexer reads, and it reads it as text too.
const STORY_FILES: Partial<Record<string, string>> = import.meta.glob<string>(
  './**/*.stories.tsx',
  {
    eager: true,
    import: 'default',
    query: '?raw',
  },
)

const MAIN = Object.values(
  import.meta.glob<string>('../.storybook/main.ts', {
    eager: true,
    import: 'default',
    query: '?raw',
  }),
).at(0)

// The component directories, as the showcase test reads them, and the name
// each one's story and section carry.
const COMPONENTS = Object.keys(import.meta.glob('./components/*/index.tsx'))
  .map((path) => path.split('/').at(-2) ?? '')
  .map((directory) => ({
    directory,
    name: directory
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(''),
  }))

const GROUPS = COMPONENT_GROUPS.join(', ')
const SECTIONS = STORY_SECTIONS.join(', ')

// The meta's own `title`, two spaces in. A story's `args` can carry a `title`
// of its own — EmptyState's and InlineAlert's do — and sits deeper.
function titleOf(source: string) {
  return [...source.matchAll(/^ {2}title: '([^']+)',$/gm)].map(
    (match) => match[1],
  )
}

const TITLES = Object.entries(STORY_FILES).map(([path, source]) => ({
  path,
  titles: titleOf(source ?? ''),
}))

describe('the story groups', () => {
  it('has stories to check', () => {
    // A glob that matched nothing would make every case below pass over an
    // empty list.
    expect(TITLES.length).toBeGreaterThan(COMPONENTS.length)
    expect(COMPONENTS.length).toBeGreaterThan(0)
  })

  it('reads one title from every story file', () => {
    const unreadable = TITLES.filter(({ titles }) => titles.length !== 1).map(
      ({ path }) => path,
    )

    expect(
      unreadable,
      "each story file's meta takes one `title: '<section>/<Name>',`, two spaces in",
    ).toEqual([])
  })

  it('puts every story under a section of the sidebar', () => {
    const outside = TITLES.filter(
      ({ titles }) =>
        !(STORY_SECTIONS as readonly string[]).includes(
          titles[0]?.split('/')[0] ?? '',
        ),
    ).map(({ path, titles }) => `${path}: ${titles[0]}`)

    expect(
      outside,
      `a story title starts with one of these sections: ${SECTIONS}`,
    ).toEqual([])
  })

  it('titles every component story <group>/<Component>', () => {
    const misfiled = COMPONENTS.flatMap(({ directory, name }) => {
      const group = COMPONENT_GROUP[name]
      const title = STORY_FILES[`./components/${directory}/index.stories.tsx`]
      const actual = title === undefined ? undefined : titleOf(title)[0]
      return group !== undefined && actual === `${group}/${name}`
        ? []
        : [`${directory}: ${actual} (expected ${group ?? '<group>'}/${name})`]
    })

    expect(
      misfiled,
      `give the component a group in src/story-groups.ts and its story the title '<group>/<Component>', the group one of: ${GROUPS}`,
    ).toEqual([])
  })

  it('groups every component and nothing else', () => {
    const names = COMPONENTS.map(({ name }) => name)
    const ungrouped = names.filter((name) => !(name in COMPONENT_GROUP))
    const stale = Object.keys(COMPONENT_GROUP).filter(
      (name) => !names.includes(name),
    )

    expect(
      { stale, ungrouped },
      `COMPONENT_GROUP in src/story-groups.ts names every directory under src/components, each in one of: ${GROUPS}`,
    ).toEqual({ stale: [], ungrouped: [] })
  })

  it('keeps the component groups to the components', () => {
    // A page that is not one component's — the Foundations pages, a scheme —
    // stays out of the groups, which list components alone.
    const borrowed = TITLES.filter(
      ({ path, titles }) =>
        !path.startsWith('./components/') &&
        (COMPONENT_GROUPS as readonly string[]).includes(
          titles[0]?.split('/')[0] ?? '',
        ),
    ).map(({ path, titles }) => `${path}: ${titles[0]}`)

    expect(borrowed).toEqual([])
  })

  it('sorts components by name inside their group', () => {
    const titles = COMPONENTS.map(
      ({ name }) => `${COMPONENT_GROUP[name] ?? ''}/${name}`,
    )
    const entries = titles.map((title) => ({ name: 'Default', title }))
    // oxlint-disable-next-line unicorn/no-array-sort -- the map is the copy
    entries.sort(sortStories)
    const sorted = entries.map(({ title }) => title)

    const expected: string[] = []
    for (const group of COMPONENT_GROUPS) {
      const names = titles.filter((title) => title.startsWith(`${group}/`))
      // `toSorted` is ES2023 and the tests compile to ES2022, so the
      // filter's fresh array is the copy sorted in place.
      // oxlint-disable-next-line unicorn/no-array-sort -- the filter is the copy
      names.sort()
      expected.push(...names)
    }

    expect(sorted).toEqual(expected)
  })

  it('sorts the sidebar in the order of its sections', () => {
    // One entry per section, handed over back to front.
    const entries = STORY_SECTIONS.map((section) => ({
      name: 'Default',
      title: `${section}/Page`,
    }))
    // oxlint-disable-next-line unicorn/no-array-reverse -- the map is the copy
    entries.reverse()
    // oxlint-disable-next-line unicorn/no-array-sort -- the map is the copy
    entries.sort(sortStories)

    expect(entries.map(({ title }) => title.split('/')[0])).toEqual([
      ...STORY_SECTIONS,
    ])
  })

  it('leads a component with its Overview page, then its Default story', () => {
    const entries = ['Alpha', 'Default', 'Overview', 'Zeta'].map((name) => ({
      name,
      title: 'Actions/Button',
    }))
    // oxlint-disable-next-line unicorn/no-array-sort -- the map is the copy
    entries.sort(sortStories)

    expect(entries.map(({ name }) => name)).toEqual([
      'Overview',
      'Default',
      'Alpha',
      'Zeta',
    ])
  })

  it('hands Storybook the sort', () => {
    // Storybook reads the order from main.ts's `storySorts` alone, and drops
    // a `storySort` among the preview's parameters without a word.
    expect(
      MAIN,
      '.storybook/main.ts passes sortStories from src/story-groups.ts as storySorts',
    ).toMatch(/^ {2}storySorts: \[sortStories\],$/m)
  })
})
