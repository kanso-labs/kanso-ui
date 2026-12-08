import type { StorybookConfig } from '@storybook/react-vite'

import path from 'node:path'

import { sortStories } from '../src/story-groups.ts'

const config: StorybookConfig = {
  addons: [
    '@chromatic-com/storybook',
    '@storybook/addon-docs',
    '@storybook/addon-a11y',
    '@storybook/addon-vitest',
  ],
  docs: {
    // The page autodocs writes for each component is its overview — the
    // description, the usage example, the props and every story — so it
    // takes that name rather than Storybook's own "Docs". A story exported
    // as `Overview` would now share the page's id,
    // `<group>-<name>--overview`, and the index keeps the page and drops
    // the story without a word — see AGENTS.md.
    defaultName: 'Overview',
  },
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  // Kanso's faces, which fonts.ts registers. An annotation of its own rather
  // than an import in preview.tsx, where an import kept for its side effect
  // alone is one the linter rejects.
  previewAnnotations: (entries = []) => [
    ...entries,
    path.join(import.meta.dirname, 'fonts.ts'),
  ],
  // The favicons Storybook uses. Relative to this directory.
  staticDirs: ['./public'],
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  // The sidebar's order, from the one list of its sections and groups.
  // Storybook reads the order from here alone: a `storySort` among the
  // preview's parameters is ignored, without a warning.
  storySorts: [sortStories],
  // The built page's title, which Storybook writes as "<title> - Storybook"
  // and otherwise takes from the package's name. manager.ts rewrites it to
  // "Kanso UI" once the manager loads; this is the title crawlers read.
  title: 'Kanso UI',
}

export default config
