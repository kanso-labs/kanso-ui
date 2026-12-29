/// <reference types="vitest/config" />

import type { Plugin, ServerHook } from 'vite'

import styleDictionary from '@kanso-labs/unplugin-style-dictionary'
import babel from '@rolldown/plugin-babel'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import stylex from '@stylexjs/unplugin'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { Features } from 'lightningcss'
import { Server } from 'node:http'
import path from 'node:path'
import { defineConfig } from 'vite'

import {
  registerFormats,
  styleDictionaryConfig,
} from './scripts/build-tokens.mjs'

// `@stylexjs/unplugin` declares every framework entry as returning `any`, so
// the plugin each one does return is named once here rather than asserted at
// the call below.
const stylexVite: (options?: Parameters<typeof stylex.vite>[0]) => Plugin =
  stylex.vite

// The StyleX plugin, with the timer it leaks under Vitest cleared.
//
// Its `configureServer` starts a 150ms `setInterval` that polls the plugin's
// shared store and sends a `stylex:css-update` over the websocket whenever the
// rules it has collected change, and it clears that interval from
// `server.httpServer?.once('close')`. Vitest builds two Vite servers: the
// browser one, which owns an `httpServer`, and the root one, which runs in
// middleware mode and has none — so there the optional chain does nothing,
// nothing ever clears the interval, and a timer nobody unrefs keeps the event
// loop alive once the run is over. `close timed out after 10000ms` and `Tests
// closed successfully but something prevents the main process from exiting` on
// stderr at the end of every run is that timer, and so are the ten seconds
// Vitest waits before giving up and exiting anyway. Raising `teardownTimeout`
// only lengthens the wait: at 60s it still times out.
//
// Standing an unstarted `http.Server` in while the plugin's hook runs is what
// gives it a listener to register on — one that has called neither `listen`
// nor anything else, so it holds no handle of its own — and wrapping
// `server.close` is what fires the event. `httpServer` is put straight back
// afterwards, so Vite and every other plugin see the server they expect, and
// the browser server, which has a real one, is left alone.
//
// Upstream, in @stylexjs/unplugin: the interval wants clearing from somewhere
// that runs whether or not the server owns an HTTP listener. Drop this once a
// release does that.
function stylexPlugin(options?: Parameters<typeof stylex.vite>[0]): Plugin {
  const plugin = stylexVite(options)
  const { configureServer } = plugin

  // The hook may also be given as `{ handler, order }`, which this does not
  // unwrap — the plugin gives a plain function, and a release that changed
  // that should be read before being wrapped.
  if (typeof configureServer !== 'function') {
    return plugin
  }

  const hook: ServerHook = configureServer

  return {
    ...plugin,
    configureServer(server): ReturnType<ServerHook> {
      if (server.httpServer) {
        return hook.call(this, server)
      }

      const stand = new Server()
      server.httpServer = stand
      const result = hook.call(this, server)
      server.httpServer = null

      const close = server.close.bind(server)
      server.close = async () => {
        stand.emit('close')
        await close()
      }

      return result
    },
  }
}

export default defineConfig(({ command }) => ({
  // React Aria's virtualizer reads `process.env.NODE_ENV` and
  // `process.env.VIRT_ON` at runtime rather than behind a build-time
  // replacement, so a browser with no `process` throws `process is not
  // defined` the moment a `Virtualizer` renders — in Storybook and in both
  // test projects alike. Naming the two here is what replaces them with
  // literals before the code reaches the browser.
  //
  // Node's own value is passed through rather than a value chosen here.
  // `NODE_ENV` is `test` under vitest, and the field tests read it: inventing
  // `development` there changed what they were asserting on and failed five
  // of them. It is also what the virtualizer is asking about — under `test`
  // it renders every row rather than the window, which is what makes a
  // virtualized collection assertable at all.
  //
  // The whole of `process.env` is deliberately not shimmed: an empty object
  // would leave a consumer's own bundler doing the same thing in a way this
  // repo never exercises, and these are the two the virtualizer reads.
  define: {
    'process.env.NODE_ENV': JSON.stringify(
      process.env.NODE_ENV ?? 'development',
    ),
    'process.env.VIRT_ON': 'undefined',
  },
  // Named because nothing reaches it until late in a run. `ThemeScope` is the
  // one module importing it, and almost every story and spec imports its
  // component directly rather than through the entry, so Vite first meets the
  // import a few minutes in — then re-bundles its dependencies and reloads,
  // and whatever was importing at that moment fails to fetch a module whose
  // hash just changed. Two files failed that way on the first full run.
  // `extends: true` merges this list into each project's own.
  optimizeDeps: {
    include: ['react-aria/PortalProvider'],
  },
  plugins: [
    // @kanso-labs/unplugin-style-dictionary@^0.2.1+ only — 0.2.0's
    // watchChange had no filtering, so it reacted to design.tokens.stylex.ts
    // regenerating (real components import it, putting it in the module
    // graph) and rebuilt forever under storybook dev. Fixed upstream in
    // kanso-labs/unplugin-style-dictionary#30; do not downgrade below 0.2.1.
    styleDictionary.vite({
      config: () => {
        registerFormats()
        return styleDictionaryConfig
      },
      // Quiet under Vitest only. Every Vite server in a process runs this
      // plugin's `buildStart`, and a `vitest run` here stands up four of them
      // — the root server, one per test project, and one more per browser-mode
      // project once its HTTP server listens — so the compile banner, Style
      // Dictionary's own per-platform lines and the size table all landed four
      // times before a single test reported. `silent` rather than a lower
      // level because 0.5.0 stopped forcing Style Dictionary's verbosity, and
      // only this level maps through to it; a failed compile is still reported
      // at every level, so nothing is hidden that matters.
      //
      // Scoped rather than set outright: under `storybook dev` the rebuild
      // notice is how you know a token edit landed, and at build time the size
      // table is worth having. Drop this once the plugin writes through the
      // host's own logger (kanso-labs/unplugin-style-dictionary#210) — Vitest
      // builds its Vite loggers at `warn`, so it will silence this itself.
      logLevel: process.env.VITEST ? 'silent' : undefined,
    }),
    stylexPlugin({
      dev: process.env.NODE_ENV === 'development',
      // The dev server answers `/virtual:stylex.css` from whatever modules
      // the plugin has transformed so far. The `media` queries the pane
      // layouts and Sheet key their styles on are `defineConsts`, which
      // compile into each consumer as a `var(--hash)` placeholder that is
      // only substituted once the tokens module's own rules are in the
      // plugin's store — and on a cold start that module, the largest the
      // plugin handles, lands last. An answer assembled in between holds
      // `var(--x){.x.x{…}}`, which lightningcss rejects as an empty
      // selector: the request fails with `Internal server error: Invalid
      // empty selector`, Vite puts its error overlay into every open iframe,
      // and the a11y check then fails every story on the page. "Testing" in
      // AGENTS.md says which runs that lands on.
      //
      // errorRecovery has lightningcss drop what it cannot parse instead, so
      // an intermediate answer is incomplete rather than an error, and the
      // plugin's runtime refetches the stylesheet as soon as the tokens land
      // — the path every late rule already reaches the page by. Dev server
      // only, which is `serve` for Vitest and Storybook alike: a build's
      // stylesheet is final and has to parse.
      //
      // `exclude` is the package build's, for the reasons tsdown.config.ts
      // gives: it keeps `:dir(rtl)` from being rewritten into `:lang()`
      // selectors and `light-dark()` from being lowered into switches that
      // resolve on `:root`, so what the tests and Storybook mirror and pin on
      // is what a consumer's copy does.
      lightningcssOptions: {
        errorRecovery: command === 'serve',
        exclude: Features.DirSelector | Features.LightDark,
      },
      runtimeInjection: false,
      // The package build's named layer, for the reason tsdown.config.ts
      // gives, so the cascade the tests read is the one a consumer orders.
      useCSSLayers: { prefix: 'kanso' },
    }),
    react(),
    // The React Compiler the package is built with — the same Babel preset at
    // the same panic threshold as tsdown.config.ts — so the stories, the tests
    // and Chromatic render the code a consumer installs, and a function the
    // compiler cannot compile fails here too, at the story or the test that
    // renders it, rather than only at `npm run build`. See the comment beside
    // it in tsdown.config.ts for why the threshold is `all_errors`.
    //
    // Not plugin-react's own `compiler` option: that runs
    // `oxc-transform-react`, a Rust port of the compiler the package build
    // never uses, so the suite would be checking output nobody ships.
    // `src/components/compiler.test.ts` fails if the components stop
    // arriving compiled.
    babel({
      presets: [reactCompilerPreset({ panicThreshold: 'all_errors' })],
    }),
  ],
  test: {
    coverage: {
      exclude: [
        'src/**/*.stories.tsx',
        'src/**/*.test.{ts,tsx}',
        // Helpers the tests share, which are theirs rather than the library's.
        'src/**/*.testing.ts',
        // Storybook material rather than library source, like the generated
        // tokens beside it: the demo schemes are `createTheme` calls with
        // nothing to execute, so counting them would only report 100% for a
        // file no test could ever move.
        'src/theming/**',
        'src/tokens/**',
      ],
      include: ['src/**/*.{ts,tsx}'],
      provider: 'v8',
      reporter: ['text', 'cobertura'],
    },
    // The file `Upload test results to Codecov` hands over. It goes under
    // `.vitest/`, named for the tool that writes it the way `.vite/` beside it
    // in `.gitignore` already is, so one ignored directory covers this report
    // and anything Vitest writes next to it.
    //
    // Set here rather than inside a project, because both of them report into
    // one file: a suite Codecov can read as a whole is the point, and a
    // per-project setting would have the second overwrite the first.
    outputFile: { junit: '.vitest/test-results.junit.xml' },
    projects: [
      {
        extends: true,
        optimizeDeps: {
          include: ['@testing-library/dom', '@testing-library/jest-dom'],
        },
        plugins: [
          storybookTest({
            configDir: path.join(import.meta.dirname, '.storybook'),
          }),
        ],
        test: {
          browser: {
            enabled: true,
            headless: true,
            instances: [
              {
                browser: 'chromium',
              },
            ],
            provider: playwright({}),
          },
          name: 'storybook',
        },
      },
      // Runs in the same browser as the storybook project on purpose. Under
      // `environment: 'node'` these files get a different transform pipeline,
      // so sources shared with that project are instrumented twice with
      // mismatched statement maps and the merged coverage totals go wrong.
      {
        extends: true,
        // `react-dom/server` for the one spec rendering markup, and
        // `@storybook/react-vite` for the one composing stories, named for the
        // reason the root list gives: met late, it re-bundles and reloads
        // whatever is importing at that moment.
        optimizeDeps: {
          include: [
            '@storybook/react-vite',
            '@testing-library/dom',
            '@testing-library/react',
            'react-dom/server',
          ],
        },
        test: {
          browser: {
            enabled: true,
            headless: true,
            instances: [
              {
                browser: 'chromium',
              },
            ],
            provider: playwright({}),
            // storybookTest sets this for the other project; without it a
            // failure here writes a stray PNG into src/.
            screenshotFailures: false,
          },
          include: ['src/**/*.test.{ts,tsx}'],
          name: 'unit',
          setupFiles: [path.join(import.meta.dirname, 'vitest.setup.ts')],
        },
      },
      // The specs of what Firefox answers in a way of its own, which run in the
      // project above as well. `npm run test:coverage` names the other two
      // projects, since the v8 provider reads Chromium alone and stops a run
      // that holds another browser.
      {
        extends: true,
        optimizeDeps: {
          include: ['@testing-library/dom', '@testing-library/react'],
        },
        test: {
          browser: {
            enabled: true,
            headless: true,
            instances: [
              {
                browser: 'firefox',
              },
            ],
            provider: playwright({}),
            screenshotFailures: false,
          },
          include: ['src/**/*.firefox.test.{ts,tsx}'],
          name: 'firefox',
          setupFiles: [path.join(import.meta.dirname, 'vitest.setup.ts')],
        },
      },
    ],
    // `default` stays in the list so the run still reads the same in a
    // terminal — a `junit` reporter on its own replaces that output rather
    // than adding to it. `outputFile` above says where the second one writes.
    reporters: ['default', 'junit'],
  },
}))
