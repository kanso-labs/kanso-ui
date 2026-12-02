import type { StorybookConfig } from '@storybook/react-vite'

import path from 'node:path'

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
    // `components-<name>--overview`, and the index keeps the page and drops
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
  // The logo and favicons manager.ts and Storybook itself use. Relative to
  // this directory.
  staticDirs: ['./public'],
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
}

export default config
