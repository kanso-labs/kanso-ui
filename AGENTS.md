# AGENTS.md

Guidance for coding agents working in this repository.

## What this is

kanso-ui is a React component library built on
[React Aria Components](https://react-aria.adobe.com) primitives, styled with
[StyleX](https://stylexjs.com), and compiled with the React Compiler. Components
are developed and documented in Storybook.

## Commands

| Task       | Command                                   | Notes                                                                                              |
| ---------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Dev server | `npm run storybook`                       | Storybook at http://localhost:6006 (`npm run dev` is an alias)                                     |
| Test       | `npm test`                                | Vitest in headless Chromium                                                                        |
| Coverage   | `npm run test:coverage`                   | Same suite with v8 coverage; writes Cobertura XML to `coverage/`                                   |
| Lint       | `npm run lint`                            | oxlint, hosting the ESLint plugins, then oxfmt formatting check                                    |
| Build      | `npm run build`                           | Type-checks (`tsc -b`) then builds ESM into `dist/`                                                |
| Format     | `npm run format`                          | oxfmt; `npm run format:check` is the check `lint` already runs                                     |
| Verify     | `npm run package:check`                   | publint, attw, then `scripts/check-package.mjs`; reads `dist/`, so build first                     |
| API report | `npm run api:update`                      | Rewrites `etc/*.api.md`; `package:check` fails while they differ from `dist/`                      |
| Scaffold   | `npm run component:new -- <name> <group>` | Writes `src/components/<name>`, its story under `<group>`, and its five entries; see "Conventions" |

Tests require Playwright browsers; `npm install` installs them via the `prepare`
script.

**Install with the Node version in `.tool-versions`.** CI resolves it from that
file, and an older npm silently drops the platform entries the lockfile carries
for Linux builds — a rewrite with no visible symptom until a Linux runner
installs the wrong native binary. If `node --version` disagrees, prefix the
command:
`mise exec node@"$(awk '/^nodejs/{print $2}' .tool-versions)" -- npm install`.

**A Claude Code session checks both when it starts**, through
`.claude/hooks/session-setup.sh`. It puts the pinned Node first on `PATH`
through `$CLAUDE_ENV_FILE`: mise's copy where mise is installed, otherwise the
release from nodejs.org, checked against its `SHASUMS256.txt` and cached under
`~/.cache/kanso-ui`. It installs with `npm ci --ignore-scripts` and husky when
`node_modules` is missing, since `prepare`'s `--with-deps` needs root. And it
runs `playwright install chromium` when the revision Playwright pins is not
installed.

The hook runs on every SessionStart rather than on `startup` alone, because a
resumed or cleared session is handed a fresh `$CLAUDE_ENV_FILE` and would
otherwise be back on the shell's Node. What it cannot put right it prints at the
start of the session, with the hosts a proxy has to allow. It never links an
older Chromium in place of the pinned one: the tests read computed styles, and
an older browser changes which CSS features exist.

## Conventions

Shared with the other `kanso-labs` repositories. The canonical text is
[`CONVENTIONS.md`](https://github.com/kanso-labs/.github/blob/main/CONVENTIONS.md)
in `kanso-labs/.github`; this is a copy, kept in step by hand. Change that file
first, then every copy.

- **Keys in JSON and YAML are ordered by name.** Files whose order carries
  meaning are exempt: workflows, where step order is execution order;
  changelogs, which are chronological; and `package.json`, where the npm
  ecosystem expects `name` and `version` first.
- **A workflow's filename is the kebab-case of its `name:` field.** Reusable
  workflows, meaning those triggered only by `workflow_call`, take a leading
  underscore.
- **Job names and step names are imperative verb phrases.** Job ids, step ids,
  and matrix keys are exempt.
- **Actions are pinned to exact release tags**, `actions/checkout@v7.0.1`, never
  `@main` and never a tag the publisher moves — `@v7` and `@v7.0` both move.
  Renovate opens the bump pull requests, and it has nothing to open when the pin
  never changes: `frenck/action-app-linter@v2.21` sat still through a repository
  rename and a release that fixed something a consumer was working around,
  because the tag it named was moved onto both.
- **Dependency versions are pinned exactly.** Every `dependencies`,
  `devDependencies`, and `optionalDependencies` entry is a bare version,
  `1.2.3`, never `^1.2.3`, `~1.2.3`, `>=1.2.3`, `*`, `1.x`, or an `||` union.
  Renovate opens those bumps too. `peerDependencies` are the deliberate
  exception: they state what the consumer's own installed copy must satisfy, so
  ranges are correct there and stay.
- **`.tool-versions` pins a fully-specified version on every line**,
  `nodejs <major>.<minor>.<patch>`, never `nodejs 24` or `nodejs lts`.

Two of those bullets have a local consequence. `react` is the `peerDependencies`
exception in practice — pinned in `devDependencies` and a range in
`peerDependencies` — and installing under a Node version that disagrees with
`.tool-versions` is the lockfile hazard described under "Commands" above.

In TypeScript the ordering rule is enforced rather than trusted:
`eslint-plugin-perfectionist`'s rules run at `natural` order, so object keys,
imports and union members are sorted by the linter — oxlint hosts the plugin, as
"Linting" below explains.

The formatter is not shared: **oxfmt formats this repository**, not Prettier, so
the command is `npm run format` and the check runs inside `npm run lint`.
`LICENSE.md` and the API reports in `etc/` are exempt in `.oxfmtrc.json`, beside
`CHANGELOG.md` — all three are owned elsewhere. The mechanics are in the bullets
below.

Specific to this repository:

- Each component lives in `src/components/<name>/` as `index.tsx` with a
  colocated `index.stories.tsx`, and an `index.test.tsx` alongside it once there
  is behaviour worth pinning. Every component needs stories, since they are both
  its documentation and its render smoke test, **and a place in
  `src/theming/showcase.tsx`** — see "Previewing" below for what that page
  catches that its own stories cannot. `npm run component:new -- <name> <group>`
  writes the directory with its three stubs, its story titled
  `<group>/<Component>`, and the five entries the next two bullets,
  `styling.test.tsx` and `src/story-groups.ts` ask for, in their sorted places,
  and leaves the showcase section to you: its place there is alphabetical under
  its group, but what it shows and the sentence under its headline are
  judgements, which is why the script prints the reminder rather than guessing.
- **Every component story is titled `<group>/<Component>`**, the group one of
  the design system's, in the order its site lists them: Actions, Selection,
  Inputs, Content, Status, Feedback, Navigation and Layout — `Actions/Button`,
  `Selection/SegmentedControl`, `Content/Divider`. The group is the sidebar's
  top level, with no `Components/` above it, and the component keeps its own
  name rather than the site's. `src/story-groups.ts` is the one list: the
  groups, the sidebar's whole top-level order around them, and every component's
  group. A component moving group is an edit there and in its story's title,
  never a move of its directory, so folders, exports and import paths stay as
  they are. `src/story-groups.test.ts` fails a story whose title starts with
  anything but a section that list names, a component story outside its group, a
  component the list does not group, and a sort that puts the sidebar out of its
  order, and its message names the groups allowed. A new group is the design
  system owner's call, not a story author's.
- **Every component's `index.tsx` opens with `'use client'`**, which is what
  lets a server component render it — see "Server components" in the README. The
  scaffold writes it, `src/client-boundary.test.ts` fails a component without
  it, and `npm run package:check` fails a build that dropped it. The entry,
  `src/layout.ts` and `src/date.ts` stay server modules and must not take it.
- Public API is exported from `src/index.ts`: the components barrel, and the
  curated React Aria utilities in `src/react-aria.ts`. **`react-aria-components`
  stays a pinned dependency, never a peer**, and that module is why. A consumer
  with a copy of their own has a second set of contexts, so a `Button` inside a
  `Sheet` stops opening it; re-exporting what they need is what makes installing
  it alongside unnecessary, and the README tells them not to. The list is
  explicit rather than `export *`, so `src/index.test.ts` keeps pinning the
  exact surface — add a name there when adding one here. **Every type a
  component module exports goes in the barrel**, not only its top-level
  `<Name>Props`: a sub-component's props and a public prop's union are what a
  consumer wrapping the component needs, and a name a module keeps to itself
  belongs in the allowlist in `src/components/index.test.ts`, with the reason
  beside it.
- **Every component follows its Material Design spec page**, at
  `https://m3.material.io/components/<component>/specs`: the container heights
  and widths, corner shapes, paddings, icon sizes, type roles and colour roles
  the page gives, in every state it lists. The tokens are the spec's tokens, so
  a value that matches the spec is a token and a literal is usually a sign of
  drift. Where a component has no Material Design counterpart — `Code`,
  `Keycap`, `CopyField`, the layouts — follow the nearest one's metrics and say
  which in the component's comment. A deliberate departure from the spec is
  written down in the component's comment with the reason, and shown in its
  stories, so the next reader can tell a decision from a mistake. Where a page
  gives two sets of values, an older and a newer, the newer one is the spec: it
  is what the page recommends, and it is what the sizes and app bar heights here
  already follow.
- **The design system is called Material Design**, or the Material Design
  System, in comments, stories, tests, docs and commit messages alike — never a
  version or an edition name. The spec site's URL is the one place a version
  appears, and that is a URL rather than prose.
- **Comments describe what the library has.** A comment explains what the code
  in front of it does and why, never a component, variant or configuration the
  library lacks or does not support. What is not built is the plan's business,
  recorded in the project's issues, and a comment that names it goes stale the
  day it lands.
- **Shared internals live beside `src/components`, never inside it.** Every
  other directory under `src` is one, apart from `src/tokens` and `src/theming`:
  `src/render` for the render helpers, `src/styles` for the merge helpers and
  the styles more than one component draws (`overlay.ts`, `ripple.ts`),
  `src/hooks`, `src/field` for the chrome every field renders through, `src/row`
  for the row every list, menu and tree item draws, and others of the same kind
  — `src/calendar`, `src/chip`, `src/segments` and the rest. One that styles
  anything keeps those styles in a `styles.ts` beside its entry, which
  `src/internals.test.ts` holds it to. A directory under `src/components` is a
  public component, with stories, a barrel entry and a `styling.test.tsx` case,
  and an internal module there would look like one that forgot all three.
- **The `exports` map says `default`, not `import`, and that is what lets a
  `require()` resolve the package.** The package ships ESM only. Under a
  `default` condition Node resolves the ESM file for a `require()` too; under
  `import` alone the same call fails outright with
  `ERR_PACKAGE_PATH_NOT_EXPORTED`. Resolving is as far as plain Node gets with
  the main entry, though: it imports `./styles.css`, which Node has no loader
  for, so it evaluates only under a bundler, or a test runner told to hand it to
  one — the settings are in the README's "Server rendering and tests". `./date`
  is the one entry plain Node runs, through `require(esm)`, and
  `scripts/check-package.mjs` pins both halves. Renaming the condition reads
  like a tidy-up next to `type: module` and silently drops every CommonJS
  consumer, a bundler resolving a `require()` among them.
- Styling uses StyleX (`stylex.create` / `stylex.props`) — no CSS files or
  inline `style` objects. `src/styles.css` is the one exception, and it holds no
  rules: it exists so `src/index.ts` has a specifier to import, which is what
  carries the compiled stylesheet into the published package. See "How the
  compiled CSS reaches a consumer" below.
- **`stylex.props()` is never spread over a component's own props.** It always
  returns a `className`, so a plain spread overwrites whatever the call site
  passed rather than merging with it — which is how 0.8.0 shipped a library
  whose every component silently discarded `className` and `style`, leaving no
  way to position one from outside. Merge through `mergeStyles` (plain elements
  and `useRender`) or `mergeStatefulStyles` (React Aria components, whose
  `className` and `style` may be functions of render state — one handed the
  state plus `defaultClassName`, the other the state plus `defaultStyle`), both
  in `src/styles/merge.ts`. `src/components/styling.test.tsx` renders every
  exported component and fails if a new one forgets.
- **A component takes a `ref` where it takes its `className`.** React 19 passes
  `ref` as a prop, so a component's signature adds `RefAttributes<E>` for the
  element its class lands on — React Aria's own props types leave `ref` out, as
  React Aria puts it on the component. An overlay whose root renders nothing
  takes it on its content part, and a component rendering one of two elements
  hands it to each through `refCallback` in `src/render/ref.ts`. A field also
  takes `inputRef` for its own control. Compound parts follow the same rule —
  `Table.Row` takes a ref as `Table` does. `src/components/refs.test.ts` fails
  the build on a component or part whose props reject `ref`, and
  `styling.test.tsx` fails one whose ref lands anywhere but beside the class.
- **React Aria supplies behaviour and nothing visual.** Four of its habits shape
  how a component here is written. Its `render` prop is a function that must
  return the element it would have rendered itself — a `Button` cannot become an
  `<a>` through it, which is why `Button` takes `href` and renders React Aria's
  `Link` instead. It forwards only the labelling `aria-*` props and wraps
  keyboard handlers to stop propagation, so `Button` and `IconButton` put every
  `aria-*` prop and the keyboard handlers back on the element themselves through
  `src/render/aria.tsx`. An overlay's trigger is a `Button` placed directly
  inside `Sheet` or `Popover`, and its close button is any button given
  `slot="close"`, both wired through React Aria's contexts rather than a part of
  ours. And it stamps `data-rac` on what it renders; never assert on it. `Link`
  and `Divider` are React Aria's too, though neither looks interactive: that is
  what lets a `Menu`, `Toolbar` or `Breadcrumbs` reach them through context, and
  why their `render` is React Aria's function form. The `useRender` the
  non-interactive components use is ours, in `src/render/useRender.tsx`, so a
  `render` prop there still takes an element.
- **Every element the library renders sets `boxSizing: 'border-box'`** in the
  style that is always applied to it, and any internal element carrying padding,
  a border, or an explicit size does too. The library ships no reset, so without
  this it silently depends on the consumer providing one: a `Card` in a `Feed`
  overflowed its own grid cell by exactly its padding and border, with no
  consumer CSS involved. A rule the whole library follows is also what keeps two
  of its own components from disagreeing.
- **A focus indicator and an interactive boundary are never drawn in
  `box-shadow` alone.** A UA in forced-colours mode — Windows High Contrast and
  its kin — drops box shadows outright and paints backgrounds in a system
  colour, so a component drawing either of those that way has neither in the
  mode where a boundary matters most. Use a `border` or an `outline`, which that
  mode keeps, whether alone or under a `'@media (forced-colors: active)'` branch
  beside the shadow — `box` in `src/field/styles.ts` takes the second form, and
  names `Highlight` and `GrayText` so the ring, the boundary and a disabled
  field stay apart under a forced palette. Decoration is exempt and stays a
  shadow: a `Card`'s elevation and the rule under a `Tabs` flatten in that mode,
  which loses no focus and no boundary.
- **`Button`, `IconButton`, `TextField`, `List`, `Menu` and `Popover` have a
  size ceiling each**, in `CEILINGS` in `scripts/check-package.mjs`, for a page
  that renders one and nothing else, and so does a page with the last three
  beside an `IconButton`. A static import inside a component reaches every app
  that renders it, so `npm run package:check` fails one that takes a bundle past
  its ceiling, and names the heaviest modules. Take the import out where the
  component can do without it: a pending button and a collection's loading row
  draw `src/ring` rather than `ProgressIndicator`, and an unavailable icon
  button `src/tooltip` rather than `Tooltip`. Raise the ceiling, in the same
  pull request, where it cannot.
- **A generic prop type gives its parameter a default**,
  `<T extends object = object>`, matching whatever it already constrains.
  Written without one the bare name is a compile error, `TS2314`, so a consumer
  who does not care about the item type has to invent an argument to say so —
  and the split is invisible from outside, since the two halves sit in the same
  file: `TreeItemProps` took a default while `TreeProps` two hundred lines below
  it did not. A default fills in only where no argument is written, so inference
  at a call site is untouched.
- Commit messages and pull request titles must follow Conventional Commits — see
  "Commits and pull requests" below, since which of the two reaches `main` is
  not what you would guess.
- Staged `.cjs`, `.js`, `.mjs`, `.ts` and `.tsx` files are linted (oxlint) and
  formatted (oxfmt) automatically on commit via a husky pre-commit hook running
  lint-staged (config in `.lintstagedrc.json`). Staged `.json`, `.md`, `.yaml`,
  and `.yml` files are formatted (oxfmt) wherever they live, since
  `npm run lint` ends in `oxfmt --check` over the whole repo. oxlint is absent
  from that entry because it does not read those formats.
- **That entry's glob excludes lock files on purpose.** It reads
  `!(*-lock|*.api).{json,md,yaml,yml}`, not `*.{json,md,yaml,yml}`, because
  oxfmt exits non-zero when every path handed to it is one of its own ignores —
  `Expected at least one target file` — and lock files are among those ignores.
  Under the plain glob, a commit staging nothing but `package-lock.json` failed
  the hook outright, so a manual bump of a transitive dependency could only land
  with `--no-verify`. Renovate never ran into it because it commits through the
  API rather than through husky. Keeping lock files out of the glob is what
  stops them reaching oxfmt at all, so do not "simplify" the extglob back. The
  API reports, `etc/*.api.md`, are out of it for the same reason: oxfmt ignores
  them, so a commit staging a report alone would fail the same way.
- `CHANGELOG.md` is exempt from formatting, via `ignorePatterns` in
  `.oxfmtrc.json`. `release-please` writes it, in a style oxfmt disagrees with —
  `*` bullets rather than `-`, and one long line per entry against a
  `proseWrap: always` at 80 columns. Since the file is regenerated from the
  commit history on every release, formatting it only holds until the next
  release PR, at which point `Lint` fails again on a branch nobody hand-edits.
  Exempting it is what makes that stop recurring, so reformat the changelog only
  by teaching `release-please` to emit a different style, never by hand.

## Linting

**oxlint is the one linter, and it hosts the ESLint plugins.** ESLint used to
run after it, for the four plugins oxlint has no native port of and for the
handful of core and `@typescript-eslint` rules `eslint-plugin-oxlint` had not
already handed to oxlint. `jsPlugins` in `.oxlintrc.json` now loads
`eslint-plugin-perfectionist`, `eslint-plugin-react-hooks`,
`eslint-plugin-react-refresh` and `eslint-plugin-storybook` unmodified, and its
`overrides` carry the rules and options ESLint applied, scoped as ESLint's
`files` were: `**/*.{ts,tsx}` for most, `**/*.stories.tsx` for Storybook's.
Widen the first and perfectionist starts on `scripts/*.mjs`, which ESLint never
linted. The core and `@typescript-eslint` rules are oxlint natives, the
`typescript/` ones under that prefix.

What changed this was TypeScript 7. typescript-eslint refuses to load when the
`typescript` package is 7 or newer, and its TypeScript 7.1 support is an
experimental backend that still wants TypeScript 6 installed as `typescript`
([typescript-eslint#10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940)).
The ESLint config here used none of its type-aware rules, so the parser was all
it contributed, and without ESLint nothing needs it. Four things follow:

- **`eslint-plugin-react-hooks` loads under the name `react-hooks-js`**, because
  oxlint has a native plugin called `react-hooks` and refuses the clash. Its
  `rules-of-hooks` is off for stories, as Storybook's recommended config had it,
  since a story's `render` calls hooks without being named like a component.
- **`scripts/lint-rules.mjs` is a plugin of the repository's own**, loaded as
  `kanso`, for a rule neither oxlint nor a hosted plugin can say. It holds
  `kanso/no-global-react-namespace`, which ESLint ran as a
  `no-restricted-syntax` selector — oxlint has no `no-restricted-syntax`.
  ESLint's `no-octal` had no counterpart and was dropped: every file here is a
  module (`moduleDetection: force`), where a legacy octal literal is a syntax
  error the parser reports before any rule runs.
- **Perfectionist and the Storybook plugin still depend on
  `@typescript-eslint/utils`**, for AST types and helpers, and it peers on
  `typescript <6.1.0`. The `overrides` entries in `package.json` point the
  `typescript` peer of each plugin's own nested `@typescript-eslint/utils` at
  the root's TypeScript, and reach no further: the hoisted
  `@typescript-eslint/typescript-estree`, `project-service` and `tsconfig-utils`
  keep their `<6.1.0` peer, which `npm ls` marks invalid against the root's 7.1,
  while `npm install` and `npm ci` still resolve. Those invalid entries go once
  a typescript-eslint release widens its `typescript` peer, or once the plugins
  stop depending on it. Do not widen the overrides into a global `typescript`
  entry, which would also replace the TypeScript API Extractor and attw keep for
  themselves. Neither plugin calls the compiler for the rules configured here;
  perfectionist looks for the compiler API only to read `tsconfig` paths for an
  option this config does not set, and does without when the API is absent.
- **Never host `@typescript-eslint/eslint-plugin` itself.** Its type-aware rules
  need `parserServices`, which the JS-plugin API does not provide; the
  `typescript/` rules oxlint runs type-aware through `oxlint-tsgolint` are the
  replacement. JS plugins are also outside oxlint's semver, so a bump that
  breaks one fails `Lint` rather than landing.

Nothing in `.github/renovate.json` holds TypeScript back any more, so Renovate
opens its next minor as it does any bump. Expect a TypeScript 7.2 pull request
to fail `Build` until tsdown and rolldown-plugin-dts widen their `typescript`
peer, since rolldown-plugin-dts pins the 7.1 minor; that failure is the peer
range doing its job, not a regression.

## Testing

Vitest runs two projects, both in headless Chromium (see `vite.config.ts`):

- **`storybook`** — every `*.stories.tsx`, via `@storybook/addon-vitest`. A
  story without a `play` function still counts as a smoke test that the
  component renders.
- **`unit`** — every `*.test.{ts,tsx}`, using Testing Library.

**The `prepare` script installs Chromium alone**, since that is the only browser
either project names. `playwright install` with no argument fetches Firefox and
WebKit as well, and `--with-deps` then apt-installs their system libraries — 181
packages and 114 MB on every CI run, every one of them a Firefox or WebKit
dependency, while the runner image already carries all fifty of Chromium's own.
Adding a browser instance to `vite.config.ts` therefore means naming it in
`prepare` and in the Playwright cache key in `test.yaml` too, or the run fails
on a browser nothing ever downloaded.

`Build` needs Chromium as well, for the one check in `npm run package:check`
that runs a browser: it loads the stylesheet a consumer's Vite build emits,
which lowers `light-dark()`, and probes the scheme pins in it. That job skips
`prepare` and installs Chromium in a step of its own, under the same cache key.

Stories are documentation, and Chromatic snapshots each one **twice** — once per
mode in `.storybook/modes.ts`, currently light and dark — so keep them to states
a consumer would want to look at. Exhaustive behavioural permutations belong in
a `*.test.tsx`, where they cost neither a sidebar entry nor a snapshot.

Each mode carries its own baseline, keyed on the mode's name, so a visual change
has to be accepted in both themes. A story that is genuinely theme-independent
can opt one out with
`parameters: { chromatic: { modes: { dark: { disable: true } } } }`.

A story can be made to cost neither too, for the rare check that has to run as a
story (see "Controlling time" below). `tags: ['!autodocs', '!dev']` subtracts
the tag the sidebar filters on and the one the component's Overview page lists
its stories by, while leaving `test`, so it still runs; Chromatic reads the
index rather than the sidebar and so needs
`parameters.chromatic.disableSnapshot` separately. `Pressed` in
`src/components/button/index.stories.tsx` uses all three. Reach for this only
when a story is the only place a check can live — it is not a way to keep
ordinary behavioural tests out of `*.test.tsx`.

Keep the `unit` project in the browser. Under `environment: 'node'` those files
get a different transform pipeline, so sources shared with the `storybook`
project are instrumented twice with mismatched statement maps and the merged
coverage totals come out wrong.

`getComputedStyle` is only trustworthy in those files because `vitest.setup.ts`
fetches StyleX's stylesheet before the first test in each of them. Under the dev
server the plugin serves that stylesheet from a virtual endpoint, putting a
`<link>` to it in the document and a runtime module that re-fetches it whenever
a newly transformed module contributes rules — and a spec's modules are
transformed only once its page has loaded, so the rules for the component under
test arrive over that refresh rather than with the document. A read that landed
first described an unstyled element, which is what made assertions on colours,
sizes and widths fail under CI's parallel load and pass when a file ran on its
own. One fetch per file, once collection has transformed everything the file
imports, is what makes those rules present rather than imminent. Do not swap it
for a wait.

**A filtered run can open with Vite's error overlay in every story, and
`errorRecovery` in `vite.config.ts` is what stops it.** The symptom is every
story in a file failing the a11y check with
`Expected the HTML found at $('vite-error-overlay,.stack') to have no violations`,
a handful of `[vite] Internal server error: Invalid empty selector` lines
printed in the same second, each with a stack that ends in the plugin's
stylesheet middleware. The error is lightningcss rejecting the stylesheet the
StyleX plugin assembles for `/virtual:stylex.css`, which is built from whatever
modules the plugin has transformed so far. The `media` and `container` queries
the pane layouts and Sheet key their styles on are `defineConsts`, and those
compile into each consumer as a `var(--hash)` placeholder that is only
substituted once the tokens module's own rules have been collected. That module
is the largest file the plugin handles, so on a cold start it lands last, and an
answer assembled in between holds `var(--x){.x.x{display:block}}` — an empty
selector as far as the parser is concerned. The plugin answers 500, Vite
broadcasts its overlay to every open iframe, and axe finds it in each of them.
The window is a couple of hundred milliseconds long and closes for good once the
tokens are in, since the plugin's store is shared by both projects and keeps a
module's rules for the life of the process — which is why it lands on runs whose
first files import those components. Before the workaround,
`npx vitest run src/components/supporting-pane src/components/list-detail src/components/styling.test.tsx`
failed seven runs in ten; each story file alone passed, and `npm test` never
failed, since the files it runs first have the tokens transformed long before it
reaches the panes.

`errorRecovery` has lightningcss drop the rules it cannot parse rather than
reject the stylesheet, so an intermediate answer is incomplete instead of an
error, and the runtime's next refetch — the one the plugin triggers when the
tokens land, the same path every late rule reaches the page by — replaces it.
Nothing a test observes changes: a story renders only after its module graph has
loaded, and a spec's `beforeAll` fetch runs after collection, so both read a
stylesheet the tokens are already in. It is scoped to the dev server because a
build's stylesheet is final and has to parse; `storybook build` and tsdown keep
lightningcss strict. The cause is upstream, in `@stylexjs/unplugin` serving an
unfinished stylesheet as though it were whole, so this is a workaround rather
than a fix: keep it until a plugin release either resolves the constants at
compile time or stops throwing on a partial store.

### Prop vocabularies

Three props recur across the library, and a new component picks its values from
these rather than inventing a spelling. None of this was written down before,
which is how the drift each bullet names came about.

- **`size` takes the abbreviated scale**, `xs` `sm` `md` `lg` `xl` `xxl`, and a
  component uses the steps it has rather than the whole run — `Avatar` and
  `ProductIcon` are `sm`/`md`/`lg`, `Popover` is `sm`/`md`, `Button` and
  `IconButton` are `xs`/`md`/`lg`/`xl`/`xxl`, `AppBar` is `sm`/`md`/`lg`. What a
  step means is the component's own business and belongs in its prop comment:
  `Button` maps its five onto the spec's XS through XL there, and `Avatar` gives
  its three in pixels. A prop that takes a CSS length is not a `size` and takes
  the name of what it measures — `ProgressIndicator`'s `diameter`.
- **`tone` names a colour role, and the neutral one is `neutral`.** `Currency`,
  `Tag`, `Text` and `Toolbar` use that word, `Toolbar` for the scheme its spec
  page calls standard; `inherit` is the separate thing of taking the colour
  around it, and `Currency`'s `auto` is the separate thing of reading the tone
  off a value's sign. A component drawing a container per tone — `Tag` — names
  the container's family rather than the text role, so its `neutral` is the
  surface-container pair and not the on-surface one.
- **A field's `variant` is `FieldVariant`**, imported from `src/field`, never
  the union written out. Every field takes the prop and the type is exported
  from the package, so a call site forwarding it has a name for what it
  forwards.

### Sample copy

kanso-ui is a general-purpose library, so the text inside stories, tests, and
code comments must stay domain-neutral. Nothing may read as though it came from
one particular product, and no wording may be lifted from a consuming app's
screens.

Use placeholder copy that names the slot it fills: `Headline`,
`Supporting line`, `First item` / `Second item` / `Third item`, `Label`. Where a
value has to be numeric to show a typographic property such as tabular figures,
use plain sequence numbers (`01`, `02`, `03`), which carry no units. Person
names should be neutral and recognisably placeholder — `Ada Lovelace`,
`Grace Hopper`. Comments describing a story should name the component's own
behaviour rather than the app feature it was drawn from.

The same applies to new components: write their stories and tests with generic
copy from the start rather than porting text over from wherever the design
originated.

That rule covers what the placeholder text may say. How copy is written — the
sentence case, the imperative CTAs, the things to avoid — lives in the design
tokens `@kanso-labs/kanso-ui-core` publishes as `tokens.json`, under
`$extensions` → `voice`, alongside the visual tokens, so it reaches anything
handed the token file on its own. Both apply to a new component's stories, and
neither is a subset of the other.

### Media queries a test cannot set

**Nothing drives Chromium's media emulation, and nothing should start.**
`Emulation.setEmulatedMedia` over Vitest's `cdp()` is the direct way to put the
page in the state a `prefers-reduced-motion` or `forced-colors` reader is in,
and it is a page-level command while Vitest runs every test file as an iframe
inside one shared page. That costs two ways. Two files driving it write one
setting, so each corrupts the other's. And the send waits on whatever the whole
page is doing: the same call measured 1ms with the file running alone and 1.5s,
2.8s, 12.8s and 14.9s over a full run, while the other files were at peak
concurrency. Half the 30s timeout is inside that noise, which is what timed out
a different handful of `segmented-control/index.test.tsx` on every run — always
as a timeout, never as an assertion, and never reproducible on the one file.

Read the rule out of the compiled stylesheet instead, through `rulesReaching` in
`src/styles/stylesheet.testing.ts`. It walks `document.styleSheets` for the
rules that reach an element's own classes, takes the one query named as
`holding` as true, and asks the page about any other, so a rule keyed on a
breakpoint as well counts only at the widths it names. `declarationsHeld` and
`reducedMotionOf` beside it are the two readings the tests here make of it. It
is deterministic, it needs no restoring afterwards, and it asserts the thing
that was actually written down. Import it rather than writing another walk:
seven copies drifted apart before it existed, one descending into every query
and another asking the page, and it is a `.testing.ts` module, which coverage
leaves out with the tests.

What this cannot prove is that the browser then applies the rule, which is the
same limit `getComputedStyle` has against a query no test can turn on. Pin the
resting value alongside the reduced one — a duration that is `0s` in both is a
transition nobody wrote, not a media query doing its job.

### Writing direction

**Direction is not a media query, so a test sets it and reads the result.**
`:dir(rtl)` reaches the stylesheet as written — both configs stop lightningcss
rewriting it into `:lang()` selectors, for the reason `tsdown.config.ts` gives —
so `dir="rtl"` on a wrapper turns everything inside it over, and `lang` on its
own turns nothing over. `getComputedStyle` then reads the mirrored value.

An overlay needs more than a wrapper, since React Aria portals it to the body,
and two kinds ignore even `dir` on `document.documentElement`. Anything drawn in
a `Popover` — a menu, a select's list, a picker — does, because React Aria's
`Popover` stamps a `dir` of its own from `useLocale()`, and so does a `Sheet`,
whose panel React Aria gives a `direction` from the same place and whose `end`
it resolves to the left or the right by it. What turns one over is an
`I18nProvider` with a right-to-left locale, in a test and in a consumer's app
alike.

### Controlling time

Do not wait in real time for a component's own timers. An assertion can land
exactly when a timer fires, which fails intermittently and is then usually
"fixed" by lengthening a sleep rather than by removing the race.

Use fake timers, and advance them inside `act` so React flushes what they
trigger. Where the code under test reads `currentTime` from the Web Animations
API, that alone is not enough: animations run on the document timeline, which
fake timers do not drive, so the value stays at zero and any branch behind
"enough time has passed" becomes unreachable. Stub `Element.prototype.animate`
with a stand-in whose `currentTime` follows the fake clock. `useRipple` needs
both, and `src/components/button/index.test.tsx` shows the pattern.

Leave at least one check on real timers and real animations, since stubbing both
proves the state machine but not that the two work together. Prefer a story's
`play` function for it, as `Pressed` in
`src/components/button/index.stories.tsx` does. Stories run under `npm test`
exactly as tests do, but they are also the only thing Storybook's own Testing
widget can execute — it starts Vitest filtered to the `storybook` project alone,
so a `*.test.tsx` never counts toward the percentage that widget reports.
Putting the unmocked pass in a story is the one way to have it count in both
places instead of being written twice.

### Writing interaction tests

- Assert against observable DOM, such as the class StyleX generates for a state,
  rather than reaching for React internals.
- Prove a new assertion can fail before trusting it. `[].every()` is `true`, so
  a helper built on an empty class list reports a state that never happened.
- React derives `onPointerLeave` and `onPointerEnter` from the bubbling
  `pointerout` and `pointerover` events. Dispatching a raw `pointerleave` does
  nothing, because it does not bubble and React never listens for it.
- **The library's words load a locale at a time**, so a component whose locale
  has not loaded suspends. `vitest.setup.ts` loads every locale before each file
  and the Storybook preview's loader does the same before each story, so a test
  or story renders in any locale at once. A test of the wait itself calls
  `forgetMessages` and renders outside Testing Library's `render`, whose `act`
  never retries a suspended component; `src/i18n/loading.test.tsx` shows how. A
  new message goes into every module under `src/i18n/locales`, and
  `npm run package:check` holds each locale's chunk to a budget.
- **A story that replaces a global puts it back.** Stories share the preview's
  frame, so a stand-in left behind is still there on the next story a reader
  opens: CopyField's `Copied` once left every later Copy button writing to its
  stub rather than to the clipboard. Install it in the story's `beforeEach` and
  return what restores it, which Storybook runs as the story is left. A queue or
  store kept at module scope is the same kind of thing, and Snackbar's
  `OnDemand` empties its own the same way.

### Coverage

Pull requests report coverage but nothing gates on it, so there are no
thresholds to satisfy. Stories, tests, and generated tokens are excluded,
leaving the percentage to reflect real source only.

`npm run test:coverage` is the number, and it is the one CI uploads. Storybook's
Testing widget reports a much lower one — around 80% against the ~99% that
command prints — and the gap is not a gap. The widget starts Vitest filtered to
the `storybook` project, so only stories run, but `coverage.include` still spans
all of `src`, which leaves everything covered by a `*.test.tsx` counting against
it. `useRipple` is most of that difference. Neither half is configurable: the
project filter is hardcoded in `@storybook/addon-vitest`, and even within that
project it only runs specs the story index has entries for, so a `*.test.tsx`
can never run there. Raising the widget's number means writing a story, which is
worth doing only when the check belongs in one anyway — do not port tests into
stories to move it.

**That report goes to two places from the same `Test` job.**
`actions/upload-code-coverage` reports it under the `code-coverage/vitest`
label, and `codecov/codecov-action` uploads the same Cobertura file to Codecov,
which is what keeps the history the trend lines are drawn from. Neither gates:
the action's `fail_ci_if_error` is left at its default of `false`, so a failed
upload does not fail `Test`, and `.github/codecov.yml` marks both of Codecov's
statuses informational — its default project status fails a pull request that
lowers coverage by any amount, which is a threshold nobody agreed to. That file
is `.yml` rather than the `.yaml` everything else here uses because Codecov
recognises `codecov.yml` and `.codecov.yml` alone.

**A third report goes up beside them, and it is not coverage.** A second
`codecov/codecov-action` step, this one with `report_type: test_results`,
uploads the JUnit XML `vite.config.ts` now writes under `.vitest/`, which
Codecov reads for which tests failed and which are flaky rather than for a
percentage. It is the same action as the coverage step on purpose:
`codecov/test-results-action`, which Codecov's own docs still point at, prints a
deprecation warning naming this one as its replacement.

That step carries `if: ${{ !cancelled() }}`, which makes it the one step in the
job that runs when the suite is red — the only time it has anything to say. The
reporter is set at the root of `test` rather than inside a project, so both
report into one file rather than the second overwriting the first.

Both Codecov uploads want `CODECOV_TOKEN` in the repository's secrets. Without
it they fall back to a tokenless upload, which this repository being public
makes possible but rate-limited, so a report lands intermittently rather than
not at all — which reads as a flaky uploader rather than as a missing secret.

**Statement and branch coverage count the compiler's code as well as yours, and
neither can reach 100%.** The suite runs what the React Compiler emits, and the
source maps Babel writes for it attribute the memoization the compiler
synthesizes to the source lines around it: every cache check is a branch, and
the arm that reuses a cached value runs only when a component re-renders with
nothing changed, which most tests never do. That is why the summary prints about
88% of statements and 72% of branches against 98.5% of lines. Codecov counts a
line holding an uncovered branch as partial, which puts its figure near 82%.

Line records are attributed the same way, so they carry the same artifact: a
zero-hit record on a comment, a blank line or a property of a style object —
`tabs`, `popover` and `drag/hooks` each carry one. Treat an uncovered branch,
statement or line with nothing in the source to run as an artifact rather than a
gap to close, and read the line figure for how much of the library the suite
reaches.

Barrel files always report 100% because re-exports compile to bindings with no
executable statements, so the figure is structural rather than earned and no
test moves it. What guards them is `src/index.test.ts` and
`src/components/index.test.ts`, which assert the exported names exactly.

Running the suite as an agent hides files at 100% from the printed table, so a
file missing from that output is covered rather than absent. The uploaded report
always carries every file.

## How the compiled CSS reaches a consumer

Four pieces, and removing any one of them ships a package whose components all
render unstyled — which is what 0.8.0 did.

**`src/index.ts` imports `./styles.css` for its side effect**, and
`src/styles.css` holds no rules. It exists only so that import resolves twice
over: for `tsc -b`, whose `noUncheckedSideEffectImports` rejects a side-effect
import of a module that is not there, and for Vite, which resolves it for real
under Storybook and the test suite. Neither of those needs rules in it, since
the StyleX plugin serves the compiled stylesheet from a virtual endpoint in dev.

**`deps.neverBundle` in `tsdown.config.ts` lists that specifier**, which is what
makes the import survive into `dist/index.js` rather than being resolved away.
It also spares the build tsdown's `css-guard`, which fails outright on a CSS
module unless `@tsdown/css` is installed, and any asset hashing that would
rewrite the specifier away from the `./styles.css` the exports map publishes.

**The `emit-stylex-css` plugin moves the compiled rules to `dist/styles.css`.**
The StyleX plugin is written for application bundles: it appends its rules to a
CSS asset already in the graph, and with none there it falls back to writing
`dist/assets/stylex.css`, which nothing imports and no exports entry points at.
It throws rather than shipping silently if that file is missing, and runs in
`closeBundle` rather than `writeBundle` because rollup runs `writeBundle` hooks
in parallel — ours could otherwise read the file before the StyleX plugin had
written it. It also puts the one rule StyleX cannot write in front of the
compiled ones, `color-scheme: light dark` on `:root` in a `kanso.root` layer,
which is what has a page that pins nothing follow the OS: every colour is
`light-dark()`, which reads light under the initial `color-scheme`. See
`ROOT_RULE` in `tsdown.config.ts`; `npm run package:check` fails a stylesheet
without it.

**`sideEffects` in `package.json` names `./dist/index.js` beside the
stylesheets.** Left to the stylesheets alone, the field calls the entry free of
side effects, and a bundler honouring it — Vite, and Next.js under Turbopack and
under webpack alike — follows a named import through the entry's re-exports to
the module defining it and drops the entry, its `./styles.css` import with it.
That was the field as published up to 0.44.1, and an app's production build
under any of the three came out with no stylesheet at all. The entry holds
nothing but imports and an export list, so naming it costs no tree-shaking: the
measured bundle was the same size to within a few bytes. `npm run package:check`
bundles a module importing `Button` by name and fails unless a stylesheet comes
out, which is the only check that sees it — the import is still in
`dist/index.js` either way.

`package.json` then publishes `./styles.css` alongside `./tokens.css`, for CSS
that loads the stylesheet apart from the JavaScript — an `@import` or a
`<link>`. It is not a way round the main entry's own import: an environment that
cannot import CSS from JavaScript cannot load the main entry at all, which is
why the README answers a server renderer or a test runner with the setting that
hands the package to its bundler, never with advice to import the stylesheet.
The two are different things: `styles.css` is the library's own compiled rules
and is required, `tokens.css` is the `--kui-*` override contract and is a
reference rather than a runtime dependency.

## The design system artifact

**The design system's source of truth is a Claude Design System artifact**,
<https://claude.ai/artifact/TJSpYMBeBEMx1agnDVuZdv>: the tokens and their usage
notes, the type styles and families, the brand book, and each component's
guidelines and live preview. A person changes the design system there.
[`@kanso-labs/kanso-ui-core`](https://github.com/kanso-labs/kanso-ui-core) holds
the copy of the tokens both libraries build from, and publishes it with
`tokens.css` and the `KuiTheme` type, so a token edited in the artifact reaches
this library through a kanso-ui-core release and the Renovate bump of it that
follows.

**This repository holds no token value.** The package is a pinned devDependency,
and `scripts/build-tokens.mjs` reads its `tokens.json` for the two modules a
StyleX build needs, `src/tokens/design.tokens.stylex.ts` and
`src/tokens/values.ts`. Neither is committed: `build`, `lint`, `test`,
`test:coverage`, `storybook` and `build-storybook` run `npm run tokens:build`
first, so a bump of the package is the whole of a token change. tsdown copies
`tokens.css` and `tokens.json` into `dist/` as they are and writes `KuiTheme`'s
declaration there under `dist/kanso-ui-core/`, since no consumer installs the
package; `scripts/check-package.mjs` fails a copy that differs from the
package's, and a module or declaration in `dist/` that still imports it.
`src/tokens/theme.test.ts` fails a property `tokens.css` declares that the
StyleX theme does not read.

A daily routine runs the sync, after release-please's 12:15 UTC run, in two
halves. kanso-ui-core's `.design-sync/artifact/` is the tokens': it brings a
token or a usage note edited in the artifact into a pull request there, and
builds the artifact's `tokens.json`, so a token edit reaches this library as a
kanso-ui-core release like any other. This repository's
`.design-sync/artifact/README.md` is the rest: it publishes what changed here to
the artifact — the bundle, the types, and the preview and guidelines of a
component whose props, states or behaviour moved — together with that
`tokens.json`. A pull request here never updates the artifact itself.

**The artifact records a commit of each repository**, under `refs` in its
`tokens.json`'s `meta`. kanso-ui-core's is what a token pull merges against;
this repository's is what the diff deciding which component pages to republish
starts from. Neither half can use the other's, since each moves on its own.

## The API reports

**`etc/index.api.md` and `etc/date.api.md` are the package's public types, as a
reviewer reads them.** `src/index.test.ts` pins which names the package exports
but not what their types say, and a prop narrowed from an array to a tuple is a
compile error for a consumer who passed an array — #1090 did exactly that to
`MenuSubmenuProps.children`, released as a `fix`. API Extractor reads each
entry's declarations in `dist/` and writes one report per entry, so the same
change reaches review as a diff of a committed file rather than as a line in a
`.d.ts` nobody opens.

`npm run package:check` ends on `scripts/api-report.mjs`, which fails when a
report no longer matches `dist/` and prints the difference. `npm run api:update`
rewrites the reports: run it after `npm run build` whenever a public type
changes on purpose, and commit the reports with the change. CI's `Build` job
runs `package:check`, so a report left behind fails a required check.

Three things about it are worth knowing:

- **Every message API Extractor raises goes into the report**, not the console,
  apart from release tags and TSDoc's tag vocabulary, which this library does
  not use and `etc/api-extractor.json` turns off. Outside `--local`, a console
  warning fails the run, so that split is what leaves a changed report as the
  one thing that fails the check. The `ae-forgotten-export` comments in a report
  name types a public signature uses that the entry does not export.
- **It analyses with the TypeScript it bundles**, 6.0 against this repository's
  7.1, and prints a notice saying so on every run. It reads declaration files
  rather than source, which is why the gap costs nothing today; a declaration
  the bundled compiler could not read would surface as a compiler message, and
  that fails the check rather than passing it quietly.
- **The reports are exempt from oxfmt** and kept out of lint-staged's glob — see
  "Conventions". API Extractor compares its output with the committed file
  exactly, and oxfmt would rewrite it.

## Previewing

There is no demo app — Storybook is the runtime surface. To see a component
render, start the dev server and open its story. Claude Code's browser preview
is preconfigured in `.claude/launch.json`; other agents can just run
`npm run storybook`.

**The sidebar's top level is `STORY_SECTIONS` in `src/story-groups.ts`, in that
order:** Getting started, Foundations, the component groups, Theming and
Privacy. `sortStories` beside it ranks each entry by the first segment of its
title against that list, then by title, so components sit by name inside their
group — Button before ButtonGroup, in the order the showcase lists them.
`.storybook/main.ts` hands it to Storybook as `storySorts`, and that is the only
place Storybook reads an order from: since Storybook 11 a `storySort` among the
preview's parameters is ignored without a warning, which is how the sidebar sat
in glob order while one was still there. `src/story-groups.test.ts` runs the
function over the story titles, fails a sidebar out of that order, and fails a
`main.ts` that stops passing it.

**The sidebar opens on `Getting started`, and two separate things put it
there.** The page is `src/getting-started.stories.tsx` — a story rather than an
`.mdx` doc, so it is built from the library's own components, snapshotted in
both themes, and run as a smoke test like every other page here. `sortStories`
ranks its title first, since the story glob walks `src/components` and
`src/tokens` before the files sitting at the root of `src` and would otherwise
leave the one page meant to be read first at the bottom of the sidebar. Its
story is then exported as `GettingStarted`, after the title, because Storybook
folds a component holding a single story of the same name into one sidebar leaf
— give it any other name and the first page anyone opens acquires a disclosure
triangle with one child.

Renaming that page, or any top-level section, means editing both halves: the
story's title and `STORY_SECTIONS`. A title whose first segment the list lacks
drops to the bottom of the sidebar, and `src/story-groups.test.ts` fails it.

**Every component opens on an Overview page, from `tags: ['autodocs']` in
`.storybook/preview.tsx`.** It is Storybook's Docs page, under the name
`docs.defaultName` in `.storybook/main.ts` gives it. It shows the component's
JSDoc — its description and any `tsx` usage example — then the component's
`Default` story, then the props table Storybook's docgen server builds from its
types, whose controls drive that story's args, then every story with its source.
`Default` is the story it opens on because `sortStories` puts it first among a
component's stories; left to the alphabet, a story such as `AlertDialog` would
take its place. The JSDoc has to sit directly on the component's function: a
constant declared between the two leaves the page with no description, which is
how `ChipGroup` lost its own. The pages written as stories rather than around a
component — Getting started, the Foundations pages and the Theming schemes —
take `!autodocs`, since an Overview page there would document the page's wrapper
and unfold the single sidebar leaf each of them relies on.

**The props table lists React Aria's props beside the library's own.**
Storybook's docgen server reads each component's props through the TypeScript
API, the ones React Aria's packages declare included, so a `Button` has its
`isDisabled` row and Controls can drive it. It drops only React's own `key` and
`ref` attributes, and takes no filter from `.storybook/main.ts`. Two things
follow for a component's types. Where its own props declare one of React Aria's
again, to describe or narrow it, the type `Omit`s React Aria's: the table joins
every description a prop is declared with, so `Form`'s `validationBehavior` read
as the library's paragraph followed by React Aria's sentence. And a union of
props types shares what its members have in common through one type both extend,
as `Chip`'s `ChipBaseProps` does, for the same reason.

**A compound component lists its parts in `subcomponents`**, in its stories'
meta, which gives each part a tab of its own beside the root's in that table.
Without it the page documents the root alone, and a part's props appear nowhere
on it: `Dialog` holds only the open state, so its dismissal settings are
`Dialog.Content`'s, and a list row's slots are `List.Item`'s. A part exported
under a name of its own is listed the same way, as `Radio` is beside
`RadioGroup`. A part that takes a `<div>`'s attributes and nothing else stays
out, as `Dialog.Header` does: the table drops React's DOM props, so its tab
would be empty, and the component's description names it instead.

**Most of a table's controls are decided in `.storybook/preview.tsx`, and a
story adds only what it alone knows.** Its `argTypesEnhancers` take the editor
off a prop no control can write — a node, a `render`, a handler — while keeping
its row, give a prop a story passes a string a text field, and offer a union of
size or spacing steps smallest first, whatever order lint sorted the type into.
What is left to a story's meta is what only it knows: a slot worth seeing filled
offers the contents its stories use as a `select` with a `mapping`, as
`ListItem`'s `leading` does, and an arg is set to the value it defaults to
anyway where that turns its control on — a boolean is otherwise a "Set boolean"
button and a select opens on "Choose option…".

**No story is exported as `Overview`.** The page takes the id a story of that
name would, `actions-button--overview`, and the index keeps the page and drops
the story. It leaves the sidebar and Chromatic, which both read the index, while
the test run, which reads the file, still runs it — and nothing, neither an
error nor a line in the server's log, says so. The page is also where a
component's stories are read together, so each story is one state a consumer
looks at rather than a page of its own. `npm run component:new` writes a
`Default` story and nothing called `Overview`.

**A story that opens an overlay as it renders is framed on that page.** An
Overview page draws its stories inline, in one document, so a dialog, menu or
popover a story opens lands on the page itself: a modal locks the whole page's
scroll, and whichever overlay takes focus last pulls the page down to it. Such a
story carries `parameters: { docs: { story: { height, inline: false } } }`,
which draws it in an iframe of its own, as the story's own canvas does, sized to
hold what it opens. A new story that opens something gets the same. Inline
stories take their own height there, rather than the full viewport
`ThemeWrapper` gives a story on its own, so a page of six stories is not six
screens long.

**A framed story ignores the toolbar.** Storybook builds the frame's URL from
the story's id alone, so the frame opens on `initialGlobals` — light and English
— whatever theme and locale the page around it is in. The story's own entry in
the sidebar follows the toolbar as every story does, and is where to read one of
them in another theme.

**The published Storybook is the latest release, not the latest merge.** It is
at <https://kanso-ui.kansolabs.org/>, and it is the copy to link someone who
only wants to look, since it documents the version they would install. That
makes it lag `main` by however long it is until the next release rather than by
however long a deploy takes, so it is not a substitute for running a server
while developing — a component merged this morning is not there yet. Chromatic
publishes a Storybook per commit, which is where to look at unreleased work.

**The published Storybook counts visits with Google Analytics, from the manager
only.** `.storybook/manager-head.html` loads
`https://kansolabs.org/analytics.js` with the property's measurement ID,
`G-0GR4GNHHLM`, public by nature and shared with react-native-kanso-ui's
Storybook. The preview iframe loads nothing, so no story is counted twice. The
script is the one copy every Kanso Labs site that loads gtag.js itself loads,
kept in kanso-labs/kanso-labs.github.io, so change it there; if it fails to
load, the Storybook has no analytics and no banner, and nothing else breaks. The
visitor answers once for every Kanso Labs site: the choice is the `kl_consent`
cookie on `.kansolabs.org`. It runs Google Consent Mode v2: ads signals denied
for everyone, analytics storage denied in the EEA, the UK and Switzerland, where
its banner asks before gtag.js loads, and granted elsewhere, where a notice
offers to opt out. It sends nothing from a host outside kansolabs.org, so a
local Storybook, Chromatic's and the test runner's count nothing.
`src/privacy.stories.tsx` is the note the banner links to, and the switch that
stays within reach in the sidebar, where `sortStories` puts it last; it reads
the setting from the manager, its parent frame.

The port is 6006 unless `PORT` says otherwise, which is what lets two agents
preview the repo at once — `.claude/launch.json` sets `autoPort`, so a second
session is handed a free port instead of failing to bind. Read the port off the
URL the preview reports rather than assuming 6006. `scripts/storybook.mjs` reads
`PORT`, not the npm script: npm runs scripts under `cmd.exe` on Windows, which
expands no `${PORT:-6006}`, and Storybook refused the text it was handed as a
port. Keep shell expansion out of `package.json`'s scripts for the same reason.

The toolbar's Theme control sets the `theme` global, which is what the decorator
in `.storybook/preview.tsx` reads to pick a StyleX theme. It defaults to light
rather than following the OS, because `prefers-color-scheme` is not reliably
applied by the time the preview module evaluates. A story can be opened straight
into one theme with `&globals=theme:dark` on the URL — that is also the
mechanism Chromatic's modes use.

**The Locale control beside it renders a story in another language.** The
decorator wraps every story in React Aria's `I18nProvider` and puts the locale's
`lang` and `dir` on `<html>`, which is where a portalled Dialog reads them, and
the provider is where a Sheet reads its direction. It offers English, German,
Arabic (Egypt) and Japanese: long compound words, Arabic-Indic digits running
right to left, and a script with neither spaces nor Latin letters. It defaults
to English, and `&globals=locale:ar-EG` opens a story straight into one. The
stories' own copy stays English, since it is the stories' text rather than the
library's, so what changes is every name, number and direction the components
write.

**That control offers more than light and dark**, and the extra entries come
from `@kanso-labs/kanso-ui-core/themes`: the demo schemes the `Theming` sidebar
section is built from, which react-native-kanso-ui's Storybook renders too. Each
is a `--kui-*` map, the shape a consumer hands `ThemeScope`, and `ThemeWrapper`
renders every story inside a `ThemeScope` and hands it the one the toolbar
picked as its `theme`, so a scheme reaches a story exactly as it reaches an app.
They are Storybook material rather than library API — nothing under
`src/index.ts` reaches them, the package is a devDependency, and no rule or
value of theirs reaches `dist`.

Four things about them are worth knowing before adding another:

- **A scheme states every colour, and they are changed in kanso-ui-core.**
  Colours and shadows are the token groups with a default per scheme — a colour
  as `light-dark()`, a shadow under `prefers-color-scheme` — so a
  `--kui-color-*` or `--kui-shadow-*` property a map leaves out falls through to
  a half the map never chose: a dark scheme missing a colour renders that role
  in its light value, and one missing a shadow follows the machine's OS, so the
  two Chromatic modes then disagree for reasons nothing in the map explains.
  Typography, spacing, radii, motion and the state-layer opacities have one
  value, so partial overrides of those are read the same way everywhere.
  kanso-ui-core's own tests hold every scheme to that and to properties
  `tokens.css` declares, and a scheme changed there reaches this Storybook as
  the Renovate bump of the package.
- **Every pair a component renders has to clear WCAG AA**, since `a11y.test` is
  `'error'` and a scheme that cannot be read is not worth demonstrating. The
  library's own tokens hold to 4.5:1 for text and about 3:1 for the outline
  rule; match that rather than eyeballing it. The library's own dark theme is
  held to it by `Theming/Dark`, a story rendering the showcase in dark and
  hidden from the sidebar and from Chromatic: every other story renders in the
  light theme the toolbar opens on, and the dark mode reaches Chromatic only as
  pixels, so without it a dark pair below AA passed every check.
- **Each scheme is a story file of its own**, titled `Theming/<Name>`, which is
  what makes Theming a section beside `Components` rather than one page holding
  a story per scheme. Those files carry nothing but the scheme: the page itself
  is `src/theming/showcase.tsx`, shared verbatim. Naming the single story after
  the entry matters — Storybook folds a component holding one story of the same
  name into a single leaf, and any other name puts a disclosure triangle with
  one child in front of every scheme.
- **Each of them pins its scheme with `globals`**, which beat both the toolbar
  and a mode's globals, so the page renders the same whatever is asked of it.
  That also makes the project's light and dark modes redundant there, which is
  why the meta disables the dark one. What Chromatic snapshots is not the page
  but its two halves, `FirstHalf` and `SecondHalf`, which the file exports
  beside it under `!dev`: Chromatic refuses a snapshot over 25 million pixels,
  and the whole page reached that, so a new scheme carries the same pair and
  `disableSnapshot` on its own story.

**A new component goes into `src/theming/showcase.tsx` too, not only into its
own stories.** That page is the only one rendering the whole library at once
under a scheme that is not the library's own, which makes it the only place a
hard-coded colour, corner or step of the spacing scale is visible: everywhere
else it is drawn under the default tokens, where a literal and the token it
should have been look exactly alike. On Poster's yellow ground, or with
Terminal's square corners, the two come apart.

The page is one section per component, headed by the component's own name, under
a heading per group in the sidebar's order and by name within a group, so a
component sits under the same heading on the page as in the sidebar. A new
component is a new `Section` in its alphabetical place after its group's
`GroupHeading`, and `showcase.test.tsx` fails a section out of that place.
Chromatic's two halves split by group, at `SECOND_HALF_FROM`, so a group is
never cut in two. Give it the sentence under the headline that says what a
scheme reaches in it, and the same placeholder copy the rest of the page uses,
since the sample-copy rule applies there as everywhere. The page is shared
verbatim by every scheme, so one edit reaches all of them.

`AppBar` is the one component with no section of its own: its headline is the
page's only `<h1>`, so the bar is drawn at the top of the page and its entry in
the list is a headline and a sentence pointing at it.

**`src/theming/showcase.test.tsx` fails if you forget.** It renders the page and
compares its section headings with the directories under `src/components`, since
otherwise the page still renders, every scheme's snapshot still passes, and the
new component is simply never checked under a theme. It is the third list a
component has to join that a test pins, beside `src/components/index.test.ts`
and `src/components/styling.test.tsx`.

## Workflows and checks

**A job name becomes a check name.** Renaming a job edits the merge gate rather
than the label on it, so keep the job name and the ruleset in sync in one
change.

Ruleset `18125383` ("Default") requires five contexts that workflows post —
`Build`, `Check pull request title`, `Lint`, `Test`, and
`Run visual regression tests` — and it matches them by exact string. A job
renamed without the ruleset renamed alongside it stops reporting the context the
ruleset still waits on, so every open pull request sits on a check nothing will
ever post. The ruleset is editable and a clearer job name is worth having, so
this is not a rule against renaming — it is a rule against renaming only one
half, and against forgetting the pull requests already open, which run the
workflow files from their own branches and so keep reporting the old name until
they are refreshed.

Two further required contexts, `Storybook Publish` and `UI Tests`, are posted by
Chromatic as commit statuses rather than by any workflow. Grepping
`.github/workflows` for either turns up nothing, and that absence is expected
rather than evidence something was deleted — nothing in those files affects
them.

**`Deploy Storybook` depends on repository settings no file here holds.** Pages
must have its source set to "GitHub Actions" under Settings → Pages, and
`actions/deploy-pages` fails the run outright while it is set to a branch
instead. The custom domain — `kanso-ui.kansolabs.org` — is a second such
setting, and it is the one that decides the published URL. The root `CNAME` file
is left over from the branch-based build that preceded this workflow: with Pages
building from a branch, that file is how the domain is declared, but an Actions
deployment reads the domain from the Pages configuration and never sees the
file, since it is not part of `storybook-static`. Deleting it therefore changes
nothing today, and re-picking a branch source in the UI would rewrite it anyway
— leave it be.

The build needs no `base`. Storybook's output references every asset relatively,
and the manager derives the preview iframe's URL from its own pathname rather
than from the origin, so the same artifact serves correctly from the domain root
and from a project subpath. That is what makes dropping the custom domain a
settings change rather than a rebuild.

The workflow runs on a published release only, so neither of its jobs posts a
pull request check and neither belongs in the ruleset above — the site follows
what has already shipped rather than gating what reaches it. That trigger works
because release-please publishes the release with an application token: a
release published by `GITHUB_TOKEN` starts no workflow at all, so swapping that
job back to the default token would stop the site updating with no error
anywhere to say so. It would stop npm and GitHub Packages publishing too, since
`release-please.yaml` publishes on the same event; `check-published.yaml` is
what would notice that. `workflow_dispatch` is the manual lever, and it has to
be run from the release's tag — it builds the ref it is given, and main's tip is
ahead of what was released. Chromatic publishes its own Storybook per commit,
which is what the `Storybook Publish` context reports on; the two are
independent, and the Pages copy is the one at a stable URL.

**`Build` also uploads the bundle to Codecov**, through `@codecov/rollup-plugin`
in `tsdown.config.ts`. Codecov's rollup plugin rather than its Vite one: tsdown
is what builds the published package, `vite.config.ts` here configures Storybook
and Vitest, and rolldown's plugin API is rollup's.

`CODECOV_TOKEN` is what switches it on, and `enableBundleAnalysis` reads it
directly. The token is an organisation secret, so it is undefined outside CI and
a local `npm run build` neither writes the stats file nor uploads anything —
which is also what a fork's pull request gets, rather than a failure for want of
a secret it was never going to be given.

**A failed upload does not fail the build**, which is worth knowing before
trusting the absence of an error. An invalid token spends three retries and some
seconds, logs `Failed to get pre-signed URL`, and lets `Run build` pass — so a
bundle that stopped being reported looks exactly like one that is fine. Read the
job log rather than the check mark.

It reports the compiled stylesheet as `assets/stylex.css` rather than the
`styles.css` a consumer imports, because that is its name while the plugin runs:
the rename happens in `emit-stylex-css`'s `closeBundle`, which rollup reaches
only after every `writeBundle` has settled. The bytes are the same, which is
what the analysis measures.

**Most of CI is shared, not configured here.**
[`kanso-labs/actions`](https://github.com/kanso-labs/actions) holds it, pinned
by exact tag, and Renovate opens the bump pull requests:

- `actions/setup-node` installs the pinned Node, restores the npm cache and runs
  `npm ci`. It replaced four copies of the same four steps. Pass
  `ignore-scripts: true` in any job that does not need Playwright's browsers.
- `actions/lint-workflows` runs actionlint. It is a **step of `Lint`**, not a
  job — `Lint` is a context the ruleset requires, and a new job would be a new
  name nothing requires, free to fail without stopping anything. It runs before
  the install so a broken workflow fails in seconds.
- `_release-please.yaml` proposes the releases. What stays in
  `release-please.yaml` here is the trigger, the concurrency group, the
  permissions and the secrets.
- `_publish-npm.yaml` publishes a release from its tag, on the
  `release: published` event or a dispatch of `release-please.yaml` on the tag,
  never from the run that cut it, whose checkout can be a later commit
  (kanso-labs/actions#123). It skips a registry that already has the version, so
  a version that did not publish is recovered by dispatching Release Please on
  its tag, and `check-published.yaml` keeps an issue open with that command
  while one is missing. It publishes to npmjs.com over trusted publishing, then
  the same tarball to GitHub Packages, the second only if the first succeeded.
  It replaced the four steps that job used to spell out, and its
  `ignore-scripts` default of `true` is what keeps `prepare` from downloading
  Playwright's browsers a second time during the publish itself — where failing
  to fetch one would abort a release that has already been tagged. Its two jobs
  want different scopes, so `release-please.yaml` here grants the union:
  `id-token: write` for npm's OIDC exchange, `packages: write` for GitHub
  Packages, which has no trusted publishing and authenticates with
  `GITHUB_TOKEN`. Only the npm half is attested.
- `_renovate-command.yaml` answers `@renovate rebase` on a dependency pull
  request, through `renovate-command.yaml` here. Only the copy on `main` ever
  runs: `issue_comment` is a repository-level event, so a change to that file
  cannot be tested from a branch.

**actionlint is a release behind GitHub, and `.github/actionlint.yaml` is how
that is handled.** It carries its own list of valid permission scopes, so
`code-quality: write` in `test.yaml` — which `actions/upload-code-coverage`
requires — reads as an unknown scope. The suppression is scoped to that one file
rather than passed as a global `-ignore`, so the rule keeps running everywhere
else, and it should be deleted once the pinned actionlint knows the scope.

**`Build`, `Lint` and `Test` run on pushes to `main` as well as on pull
requests**, so `main` is re-verified after a merge rather than taken on trust.
The `pull_request` trigger is deliberately unscoped. Adding `branches: [main]`
would match the sibling repositories, but a pull request opened against any
other base would then post none of the checks the ruleset requires, which reads
as a hang rather than a failure because nothing will ever report.

**`Check pull request title` runs on pull requests alone, and on every edit of
one.** It lints the title against `.commitlintrc.json`, and a push to `main` has
no title to lint. Its trigger names `edited` beside the default three because a
retitle changes no commit, so nothing else would re-run it. A description edit
re-runs it too, on purpose: a job skipped by an `if:` reports success, and that
run would replace a failing one on the same commit and let the bad title merge.

**`Chromatic` is grouped per ref, and cancels only off `main`.** On a branch the
newest commit is the one the pull request is gated on, so a run for an older
commit is answering a question nobody is asking. On `main` each build advances
the baseline every later comparison is made against, so cancelling one silently
leaves the next pull request diffed against an older snapshot.

**Dependencies come from Renovate**, through the org-wide runner in
[`kanso-labs/renovate`](https://github.com/kanso-labs/renovate) rather than an
installed app. This repository is listed in that runner's `config.js`, and
`.github/renovate.json` holds only what is specific to it. Dependabot was
removed for version updates, and `.github/dependabot.yaml` is back for security
updates only, with version updates off, so the two do not open competing pull
requests for the same upgrades.

**Dependabot's minor and patch security fixes merge themselves, through
`dependabot-auto-merge.yaml`.** The shared `_dependabot-auto-merge.yaml` turns
squash auto-merge on for those and leaves a major to a person, the rule the
organization's Renovate preset applies. Auto-merge then waits on the required
checks, so a fix merges once they pass. It merges with `GITHUB_TOKEN`, so the
merge starts no workflow run on `main`. Only `main`'s copy of the file runs,
since a Dependabot pull request takes its workflows from the merge ref and
Dependabot never edits one, so a change to it cannot be tried from a branch. A
green run is not evidence: the job passes when it leaves a major for a person,
so read its notice and check that the pull request shows auto-merge enabled.

**`.github/dependabot.yaml` titles those security updates like Renovate's.**
Dependabot's default title, such as
`chore(deps-dev): Bump brace-expansion from 5.0.9 to 5.0.12 in the npm_and_yarn group across 1 directory`,
is not accepted by `.commitlintrc.json`: the subject is sentence case, and
`Lint` checks the title, so auto-merge would wait for ever. Each ecosystem a
security update can arrive for has an entry, since one without keeps the
defaults. Each sets `open-pull-requests-limit: 0`, which turns version updates
off and leaves security updates on, and `commit-message.prefix: deps`. `deps` is
in commitlint's `type-enum` and is a visible changelog section in
`release-please-config.json`, so a security fix releases a patch, the same as a
Renovate bump. It sets no labels. Grouped security updates, a repository
setting, would append ` in the npm_and_yarn group across 1 directory` to the
title, and the length limit is off here, so only the case matters. Do not add
Dependabot's titles to commitlint's `ignores` instead: an ignored title skips
`type-enum`, so a fix would reach `main` as a `chore` that releases nothing.

**Renovate commits are typed `deps:`, and that is what makes them release.**
release-please computes a patch bump for any commit that is not a `feat` or a
breaking change, but it only opens a release pull request when the notes it
generates are non-empty — a run whose every commit falls in a hidden changelog
section is skipped as "No user facing commits found". Renovate's default,
`chore(deps):`, lands in exactly such a section, so an upgrade never cut a
release of its own: it shipped only when a feature happened to land beside it,
and a run of nothing but upgrades published nothing at all.

`.github/renovate.json` therefore sets `semanticCommits: enabled` and
`semanticCommitScope: null` at the top level, and `semanticCommitType: deps` in
a `packageRule` rather than beside them. `release-please-config.json` spells out
`changelog-sections` with `deps` visible under a `Dependencies` heading. The two
move together: that list replaces release-please's defaults wholesale, so a type
missing from it is invisible rather than merely unstyled, and `deps` with no
matching section would put the upgrades back where they started.

**`semanticCommitType` sits in a `packageRule`, and that is the whole fix.** It
was a top-level key at first and did nothing at all. `config:recommended`
extends `:semanticPrefixFixDepsChoreOthers`, which sets the type through
`packageRules` — `matchPackageNames: ["*"]` to `chore`, plus a narrower
`dependencies` to `fix` — and `packageRules` beat top-level config. So Renovate
went on writing `chore:` while the setting sat there looking correct, and only
production dependencies released at all.

`deps` is not one of the Conventional Commits types, so `.commitlintrc.json`
extends the `type-enum` rule from `@commitlint/config-conventional` to admit it
alongside the standard eleven. A plain `chore:` still publishes nothing, which
is the point — housekeeping should not cut a release.

**Tags are `v0.23.0`, and `include-component-in-tag: false` is what makes them
so.** release-please's manifest mode names a tag after the package it releases,
`kanso-ui-v0.23.0`, which is what a monorepo needs to tell its packages apart
and what a repository publishing one package only pays for nothing. That key
turns three things off together: the prefix on the tag, the `kanso-ui: ` on the
GitHub release's title, and the same prefix inside the compare links every
changelog entry opens with. The 62 tags cut before it was set were rewritten to
match, their releases repointed, and the links in `CHANGELOG.md` rewritten with
them, so the format is uniform rather than split at a date — which is why the
changelog carries an edit that release-please did not write, against the rule
above. Setting the key back would tag the next release alone differently from
every release before it.

The names themselves follow five rules:

1. A workflow's filename is the kebab-case of its `name:` field, with the
   `.yaml` extension. `name: Release Please` lives in `release-please.yaml`. The
   extension is `.yaml` across every `kanso-labs` repository; GitHub accepts
   both, and `.github/dependabot.yml` was the one file that could not follow,
   which stopped mattering once it was renamed to `dependabot.yaml`.
2. A reusable workflow — one triggered only by `workflow_call` — takes a leading
   underscore, so entry points and building blocks separate visually in the
   folder listing. `_build-application.yaml`. There are none here yet; the rule
   is for when there are.
3. A job name is an imperative verb phrase, with any matrix values appended.
4. A step name is an imperative verb phrase in sentence case, with no trailing
   punctuation.
5. Job ids, step ids, and matrix keys are exempt, since renaming them means
   updating every `needs.*` and `steps.*` reference for no visible benefit.

## Commits and pull requests

Pull requests are squash-merged, with the pull request title as the commit
subject and an empty body. That title becomes the only commit on `main`, and
branch commit messages are discarded by the squash and never reach history.

**The pull request title is therefore the one that has to be right.** It is what
`release-please` parses to pick the next version and write the changelog line.
`Check pull request title` holds it to `.commitlintrc.json`, which is
`@commitlint/config-conventional` with two changes: `deps` is admitted as a
type, and the header has no length limit. A title copied from an issue runs past
the preset's 100 characters, and release-please reads one of any length.

Write branch commits conventionally anyway. They are what a reviewer reads while
the pull request is open, even though only the title survives the merge. That
title is what a released changelog is made of —
`feat(sheet): add Sheet component`.

### Pull request bodies

**A pull request that changes what a component renders carries screenshots of
every story it touches, in both themes.** A change to an existing component
carries a before and an after, side by side; a new component carries the after
alone. The reviewer approves what a consumer will see, and a diff of StyleX
declarations does not show it — a Chromatic build does, but only after the
reviewer has already read the description, and only in the Chromatic UI.

Capture them yourself, with whatever the session has: the in-app browser, or
Playwright from `node_modules` run from a scratch file outside the repository.
Do not add a capture script to the repository for it, and do not ask a person
for the images — the rule is about what a reviewer sees, not about tooling. The
story alone is the subject, so load the preview iframe rather than the manager:
`http://localhost:<port>/iframe.html?viewMode=story&id=<story-id>`, with
`&globals=theme:light` and `&globals=theme:dark` for the two themes, full page,
at 2x so the capture reads on a retina screen. Storybook's story id is the one
in its URL — `Default` under `Inputs/TextField` is `inputs-textfield--default`.
A component's Overview page is a docs entry rather than a story, so it loads
with `viewMode=docs` in place of `viewMode=story`.

"Before" comes from `main`. Check it out, or a worktree of it, and capture from
a Storybook serving that tree; the dev server reloads on a checkout, so one
server can serve both captures if the branch is switched underneath it and given
a moment. "After" comes from the branch. Captures go under `.context/`, which is
ignored so they never land in a commit; the pull request is where they belong,
uploaded when it is opened.

**A pull request that changes `etc/*.api.md` says what changed for a consumer**,
and calls out a narrowing — a type that now accepts less than it did — since
that breaks a call site that compiled before. Whether the title carries `!` is
still decided in review; the report makes the change visible rather than
deciding it.

**A breaking pull request carries its migration in a commit override.** The
squash keeps the title and drops every body, so a `BREAKING CHANGE:` footer
written in a branch commit never reaches `main`, and the changelog entry for a
`!` title is the title alone. That is how 0.33.0 renamed Snackbar's
`isDismissable` without naming `showCloseButton`, and how 0.29.0 removed
`--kui-radius-full` without saying so — a consumer overriding a custom property
that is gone gets no error, only an override that stops applying.

release-please reads the merged pull request's body for a block between
`BEGIN_COMMIT_OVERRIDE` and `END_COMMIT_OVERRIDE`, and parses what is inside as
the commit in place of the squash. So a `!` pull request ends its body with one:

```text
BEGIN_COMMIT_OVERRIDE
feat(snackbar)!: rename isDismissable to showCloseButton (#1059)

BREAKING CHANGE: Snackbar's `isDismissable` is now `showCloseButton`; rename the prop at each call site.
END_COMMIT_OVERRIDE
```

- **The footer is the changelog line**, under "⚠ BREAKING CHANGES", so it is a
  sentence a consumer can act on: the old API, the new one, and the edit to
  make. A removed `--kui-*` property is named, with what to override instead.
- **One `BREAKING CHANGE:` footer per block.** Given several, release-please
  keeps the last and drops the rest without a word, so a change that breaks
  three props names all three in one paragraph.
- **The first line is the title with its number**, `(#1059)`. The override
  replaces the squash commit whole, and the squash subject is where the link to
  the pull request otherwise comes from.
- **Nowhere else in the body names the markers.** release-please splits the body
  on the bare word, inside a code span or an HTML comment alike, so a sentence
  mentioning it in passing replaces the commit with whatever text follows. That
  is also why `.github/pull_request_template.md` describes the block rather than
  holding one.
- **It reaches unreleased commits only.** A break that has already shipped is
  beyond it, which is what `UPGRADING.md` is for: every break since 0.1.0 with
  the edit it asks for. A new break goes into both — the override for the
  release's changelog, and a line in the guide.

## Working the coverage plan

The [Kanso UI project](https://github.com/orgs/kanso-labs/projects/1) holds the
plan to give the library a component for every React Aria Components export. It
also covers `react-native-kanso-ui` and `kanso-ui-core`, so an epic's sub-issues
may sit in any of the three. The fields, views and workflows are the
organization's, set out in
[`PROJECTS.md`](https://github.com/kanso-labs/.github/blob/main/PROJECTS.md)
rather than here, and the project's README holds its Area options. What follows
is what is particular to this repository.

**One issue is one pull request**, from #520 on, titled with the Conventional
Commit it will merge as. The pull request takes that title unchanged, since it
becomes the commit on `main` and the changelog line. A component's issue opens
with the Material Design spec page it follows, which "Conventions" above holds
the component to.

**The milestone `v1.0.0` holds the whole plan**, so 1.0 waits for all of it: an
issue the first major release needs carries it. The phases the plan was first
ordered in are epics now, each owning its items as sub-issues.

**Items are worked in priority order, and oldest first within a priority** —
Urgent before High before Medium before Low, and the lower issue number first
among equals. The project is kept current as they are:

- Starting an item sets its Status to In progress. Its pull request closes it
  with `Closes #N`, and the project's workflows do the rest: linking the pull
  request moves the item to In review, and merging it moves it to Done.
- Each item branches from `main`, unless something it is blocked by has not
  merged yet, and its pull request title is the issue title, which is already
  the Conventional Commit the changelog wants.
- A pull request that changes an existing component follows "Pull request
  bodies" above: before from `main`, after from the branch, both themes.
- A decision an item assumes is already taken. It is an issue of type Decision,
  closed with the choice recorded in it; read it there rather than reopening it.

Items are independent unless one is blocked by another, so unblocked items can
run in parallel worktrees.

### Filing an item

An item is an issue titled with the Conventional Commit it will merge as, of the
type that fits it: Feature, Bug or Task, an Epic for work no single pull request
delivers, a Decision or a Spike for a question. It lands in Backlog, and triage
sets what moves it to Ready:

- **Area**, from the options in the project's README.
- **Priority** and **Effort**, which are issue fields rather than project ones.
- **A parent epic**, so the board groups it with the rest of its work.
- **Blocked-by links** to whatever must land first.

**`React Aria parts` is the one field this project adds.** It names the React
Aria exports an item covers, which is worth recording for a component that wraps
several and means nothing for a refactor or a CI item, so it is optional and a
blank one is not a gap.

**A pull request is not a project item.** Its issue is, and the linked pull
request shows against it.

**An archived item is read-only.** The project archives closed issues after a
week, and writing a field to one fails with _The item is archived and cannot be
updated_, so setting one means unarchiving, writing, and archiving again. Worth
knowing before a bulk edit over the whole board reports failures that are not
failures of the edit.

**Project fields are GraphQL-only, and that budget is small.** There is no REST
route to a project item, and GraphQL allows 5,000 points an hour against a limit
that is separate from REST's — so a bulk edit over the board is the one thing
here that can run out of road halfway. Set every field an item needs in **one
mutation with aliased `updateProjectV2ItemFieldValue` calls** rather than one
per field; it is the difference between five points an item and one, and the
limit, once hit, locks out every GraphQL call including the reads that would
tell you what landed.

## Traps

**`npm run lint` does not type-check.** It passes on code that `tsc -b` rejects,
and CI runs a separate Build job that will fail on those errors. Run
`npm run build` before pushing, not just lint and tests.

**Re-enabling merge commits duplicates every changelog entry.** They are
disabled at the repo level, and turning them back on reintroduces a bug worth
knowing about. GitHub was configured to put the PR title in the merge commit's
_body_, so every PR produced two conventional commits on `main` — the merge
commit and the branch commit it brought with it — and `release-please` counted
both. The 0.1.0 changelog carries 22 duplicated entries from that period, every
one of them a merge-plus-branch pair. Squash is the only strategy the repository
allows now, rebase merging included. Rebasing would be equally safe — it adds no
merge commit to double-count — so it is the one to turn on if a pull request
whose individual commits each deserve a changelog line ever needs it.

**commitlint checks the pull request title and nothing else.** `.husky/` carries
a `pre-commit` hook running lint-staged and no `commit-msg` hook, so no branch
commit is ever linted — which costs nothing, since the squash discards them. Two
things still pass the check. A breaking change written without its `!` is a
well-formed title that commitlint has no way to see through, and still ships as
a patch. A title commitlint ignores by default passes unread, such as one
opening `Revert "` — which is what GitHub's revert button writes.
