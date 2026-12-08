import { describe, expect, it } from 'vitest'

import {
  COMPONENT_GROUP,
  COMPONENT_GROUPS,
  STORY_SECTIONS,
} from './story-groups'

// The sidebar files every component under the design system's groups, and
// three places have to agree on them that cannot share one copy: the list in
// story-groups.ts, each story's `title`, which Storybook's indexer needs as a
// literal, and the order in `storySort`, which is eval()d with nothing in
// scope. This holds the last two to the first, without building Storybook.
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

const PREVIEW = Object.values(
  import.meta.glob<string>('../.storybook/preview.tsx', {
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

// What storySort compares: an index entry's title and story name.
type StoryEntry = { name: string; title: string }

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
    // The function as Storybook runs it: cut out of the file as text and
    // evaluated with nothing in scope.
    const source = /storySort: (\(a, b\) => \{[\s\S]*?\n {6}\}),\n/.exec(
      PREVIEW ?? '',
    )?.[1]
    // oxlint-disable-next-line typescript/no-implied-eval, typescript/no-unsafe-call, typescript/no-unsafe-type-assertion -- what Storybook's indexer does with it, and untyped for the same reason
    const storySort = new Function(`return ${source ?? 'undefined'}`)() as (
      a: StoryEntry,
      b: StoryEntry,
    ) => number

    const titles = COMPONENTS.map(
      ({ name }) => `${COMPONENT_GROUP[name] ?? ''}/${name}`,
    )
    const entries = titles.map((title) => ({ name: 'Default', title }))
    // oxlint-disable-next-line unicorn/no-array-sort -- the map is the copy
    entries.sort(storySort)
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

  it('sorts the sidebar in the same order', () => {
    const literal =
      /storySort: \(a, b\) => \{\s*const sections = \[([^\]]*)\]/.exec(
        PREVIEW ?? '',
      )?.[1]
    const order = [...(literal ?? '').matchAll(/'([^']+)'/g)].map(
      (match) => match[1],
    )

    expect(
      order,
      'storySort in .storybook/preview.tsx spells out STORY_SECTIONS from src/story-groups.ts, in its order',
    ).toEqual([...STORY_SECTIONS])
  })
})
