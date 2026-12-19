import { codecovRollupPlugin } from '@codecov/rollup-plugin'
import styleDictionaryRolldown from '@kanso-labs/unplugin-style-dictionary/rolldown'
import babel from '@rolldown/plugin-babel'
import stylexRolldown from '@stylexjs/unplugin/rolldown'
import { reactCompilerPreset } from '@vitejs/plugin-react'
import { Features } from 'lightningcss'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'tsdown'

import {
  registerFormats,
  styleDictionaryConfig,
  TOKENS_SOURCE,
} from './scripts/build-tokens.mjs'

let writtenOutput = false

// The rule the compiled stylesheet opens with: the root follows the reader's
// OS. Every colour token is `light-dark()`, which resolves to its light half
// under the initial `color-scheme`, `normal`, so without this a page that pins
// nothing would draw light whatever the OS asks for. It is the one rule StyleX
// cannot write, having no selector for `:root`, so `emit-stylex-css` below puts
// it in front of the compiled rules. In `kanso.root`, the first layer the
// stylesheet names, it sits below every rule of the library's own: a
// `colorScheme` class on `<html>` wins over it. Storybook and the tests pin a
// scheme on every story and probe, so neither reads it, and
// scripts/check-package.mjs checks that it reached dist/styles.css.
const ROOT_RULE =
  '@layer kanso.root {\n  :root {\n    color-scheme: light dark;\n  }\n}\n\n'

// Where an unbundled build would put a module of @kanso-labs/kanso-ui-core.
const CORE_MODULES = 'node_modules/@kanso-labs/kanso-ui-core/dist/'

export default defineConfig({
  // src/index.ts imports './styles.css' for its side effect, and the point of
  // that import is to survive into dist/index.js. Never bundling it is what
  // keeps it there: rolldown then passes the specifier through untouched
  // instead of resolving it, which spares the build both tsdown's css-guard
  // (it fails outright on a CSS module unless @tsdown/css is installed) and
  // any asset hashing that would rewrite the specifier away from the
  // ./styles.css the exports map publishes. The file the specifier names is
  // written by the `emit-stylex-css` plugin below.
  deps: { neverBundle: [/^\.\/styles\.css$/] },
  dts: true,
  // Two entries, not one. `./date` is published as a subpath of its own so a
  // consumer with no date component never pulls `@internationalized/date` in,
  // and a second entry is what gives that subpath a file to point at.
  entry: ['src/index.ts', 'src/date.ts'],
  format: ['esm'],
  // What the build takes from @kanso-labs/kanso-ui-core is written into dist,
  // since no consumer installs that package: today the declaration
  // `KuiTheme` lives in. Unbundled, a module from node_modules keeps its
  // path, and a declaration under `dist/node_modules/` is one API Extractor
  // reads as another package's, which left `etc/index.api.md` naming an
  // import where the type had been. `dist/kanso-ui-core/` is the same file
  // under a path that reads as this package's own.
  outputOptions: (options) => ({
    ...options,
    entryFileNames: (chunk) =>
      chunk.name.startsWith(CORE_MODULES)
        ? `kanso-ui-core/${chunk.name.slice(CORE_MODULES.length)}.js`
        : '[name].js',
  }),
  platform: 'neutral',
  plugins: [
    styleDictionaryRolldown({
      config: () => {
        registerFormats()
        return styleDictionaryConfig
      },
    }),
    stylexRolldown({
      dev: false,
      // Keeps `:dir(rtl)` as it is written. The plugin runs its rules through
      // lightningcss with browserslist's defaults as the targets, since this
      // package declares none, and one of those — Chrome 109 — predates
      // `:dir()`. That alone had lightningcss rewrite every such rule into a
      // list of `:lang()` selectors, which match a reader's language rather
      // than their writing direction: a page with `dir="rtl"` mirrored
      // nothing, and one with `lang="ar"` over left-to-right text mirrored
      // everything.
      //
      // Excluding that one feature leaves every other lowering the targets
      // ask for as it was. What it costs is the mirror in Chrome 109 itself,
      // which drops the rule as a selector it cannot parse — in a browser
      // that already draws none of the library's state layers, since those
      // are `color-mix()`, from Chrome 111. `vite.config.ts` excludes it too,
      // so the tests and Storybook read the rule a consumer gets, and
      // `scripts/check-package.mjs` checks that it reached dist/styles.css.
      //
      // `light-dark()` is kept as written for a reason of its own. Every colour
      // default is one, held in a custom property, and lowered it becomes a
      // `var()` of two switches that the custom property substitutes on the
      // element declaring it, `:root` — so a pinned scheme further down would
      // draw the OS's colours. A browser without it reads the `@supports not`
      // branch the generator writes beside each one instead; see
      // colorDefaultsBlock in scripts/build-tokens.mjs.
      lightningcssOptions: {
        exclude: Features.DirSelector | Features.LightDark,
      },
      runtimeInjection: false,
      // The library's rules land in `kanso.priority1` onward rather than in
      // bare `priorityN` layers, so an app whose own CSS is layered can order
      // the library by one name: Tailwind v4's `base` before it and its
      // `utilities` after, which no import order manages with the bare ones.
      // The name is a public contract — see "Ordering the library's rules"
      // in the README — and `scripts/check-package.mjs` fails if it changes.
      // `vite.config.ts` uses it too, so the tests read the layers a consumer
      // gets.
      useCSSLayers: { prefix: 'kanso' },
    }),
    // The threshold is `all_errors` rather than the default. Left to itself
    // the compiler skips a function it cannot compile and says nothing, so a
    // component stops being memoised on an edit nobody reads as a performance
    // change — which is how most of this library came to be shipping
    // unmemoised under a Babel major the compiler does not support, for as
    // long as it took someone to read the built output. The pin in
    // package.json is what put it back, and this is what would have said so.
    //
    // Both errors this tree has hit sit below `critical_errors`: an
    // expression the compiler cannot reorder yet, and a memoisation it
    // declines to preserve. Only `all_errors` sees either, which makes it
    // the only setting that would have caught them.
    babel({
      presets: [reactCompilerPreset({ panicThreshold: 'all_errors' })],
    }),
    // The published types, made to stand without a `*.css` declaration of a
    // consumer's own. TypeScript has turned `noUncheckedSideEffectImports` on
    // by default since 6.0, which makes a side-effect import of a file with no
    // declaration error TS2882 — and the entry's declaration kept
    // `import "./styles.css"` from src/index.ts, which types never need, while
    // the README tells a consumer to write two such imports of its own.
    //
    // So the import is taken out of `dist/index.d.ts` and left in
    // `dist/index.js`, where it carries the stylesheet, and the two
    // stylesheet subpaths take a `types` condition pointing at an empty
    // declaration this writes. `scripts/check-package.mjs` type-checks a
    // consumer of both under those defaults.
    {
      closeBundle() {
        const entry = 'dist/index.d.ts'

        if (!existsSync(entry)) {
          return
        }

        writeFileSync(
          entry,
          readFileSync(entry, 'utf8').replace(
            /^import "\.\/styles\.css";\n/mu,
            '',
          ),
        )
      },
      name: 'type-stylesheets',
      writeBundle() {
        mkdirSync('dist', { recursive: true })
        writeFileSync(
          'dist/stylesheet.d.ts',
          '// The declaration behind the ./styles.css and ./tokens.css subpaths,\n// which a side-effect import resolves to. A stylesheet exports nothing.\nexport {}\n',
        )
      },
    },
    // tokens.css (the public CSS-custom-property override contract — see
    // build-tokens.mjs) and tokens.json (the DTCG source it is written from)
    // are @kanso-labs/kanso-ui-core's, and nothing in rolldown's module graph
    // imports either, so this copies them into the published package as they
    // are. A consumer installs this package and never that one, which is why
    // the two subpaths are published here as well as there, and
    // scripts/check-package.mjs fails a copy that differs from the package's.
    {
      name: 'copy-tokens',
      writeBundle() {
        mkdirSync('dist', { recursive: true })
        copyFileSync(
          fileURLToPath(
            import.meta.resolve('@kanso-labs/kanso-ui-core/tokens.css'),
          ),
          'dist/tokens.css',
        )
        copyFileSync(TOKENS_SOURCE, 'dist/tokens.json')
      },
    },
    // The StyleX plugin compiles every rule the library uses into one
    // stylesheet, but it is written for application bundles: it looks for a
    // CSS asset already in the graph to append the rules to, and with none
    // there it falls back to writing dist/assets/stylex.css, which nothing
    // imports and no exports entry points at. That is what 0.8.0 published —
    // 38KB of compiled CSS in the tarball that no consumer could reach, so
    // every component rendered unstyled.
    //
    // Moving it to dist/styles.css, behind ROOT_RULE, is what makes the `import './styles.css'`
    // in src/index.ts resolve in the published package, and what the
    // `./styles.css` entry in the exports map points at.
    //
    // closeBundle rather than writeBundle: rollup runs writeBundle hooks in
    // parallel, so ours could read the file before the StyleX plugin's own
    // writeBundle had finished writing it. closeBundle is only reached once
    // every writeBundle has settled.
    //
    // The check speaks only for a build that got as far as writing its
    // output. closeBundle is reached whether or not that happened, so a run
    // that failed earlier — a transform the React Compiler refused, under the
    // panic threshold above — arrives here with no assets at all, and an
    // unconditional check would bury the compiler's own error under one
    // about CSS that is not what went wrong. writtenOutput is what tells the
    // two apart.
    {
      closeBundle() {
        if (!writtenOutput) {
          return
        }

        const compiled = 'dist/assets/stylex.css'

        if (!existsSync(compiled)) {
          throw new Error(
            `${compiled} is missing, so dist/styles.css would not be written and every component would render unstyled. The StyleX plugin writes that file from its own writeBundle hook; check that it still runs and still names the file that way.`,
          )
        }

        writeFileSync(
          'dist/styles.css',
          ROOT_RULE + readFileSync(compiled, 'utf8'),
        )
        rmSync(compiled)

        if (readdirSync('dist/assets').length === 0) {
          rmdirSync('dist/assets')
        }
      },
      name: 'emit-stylex-css',
      writeBundle() {
        writtenOutput = true
      },
    },
    // Last, as Codecov's own instructions ask. Codecov's rollup plugin rather
    // than its Vite one, because tsdown is what builds the published package —
    // vite.config.ts here configures Storybook and Vitest, whose output nobody
    // installs. tsdown drives rolldown, whose plugin API is rollup's.
    //
    // `enableBundleAnalysis` is what keeps a local `npm run build` inert: the
    // token is an organisation secret, so it is undefined everywhere but CI,
    // and the plugin then neither writes its stats file nor uploads anything.
    //
    // It reports the compiled stylesheet as `assets/stylex.css`, the name it
    // has while this runs, rather than the `styles.css` a consumer imports.
    // Its hook is writeBundle and the rename above happens in closeBundle,
    // which rollup only reaches once every writeBundle has settled — so there
    // is no ordering that gives it the later name. The bytes are the same
    // either way, which is what the analysis is measuring.
    //
    // The stats file it writes lands in dist/, which `files` in package.json
    // publishes wholesale — the plugin deletes it again once the upload
    // returns, which is what keeps it out of the tarball.
    codecovRollupPlugin({
      bundleName: 'kanso-ui',
      enableBundleAnalysis: process.env.CODECOV_TOKEN !== undefined,
      uploadToken: process.env.CODECOV_TOKEN,
    }),
  ],
  sourcemap: true,
  // Rolldown warns that a module's "use client" may not survive bundling,
  // once per component. It survives here: `unbundle` writes every module to
  // a file of its own, and rolldown keeps a leading directive in the file
  // its module lands in — which scripts/check-package.mjs asserts of the
  // built package, so the warning would only be noise on every build.
  suppressWarnings: /module level directive "use client"/,
  tsconfig: 'tsconfig.lib.json',
  unbundle: true,
})
