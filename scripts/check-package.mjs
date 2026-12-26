#!/usr/bin/env node
// Checks the twelve things about the built package that publint and attw
// cannot see.
//
// publint reads package.json and the packed file list, so it catches an
// exports target pointing at a file that is not there. It never opens an
// emitted module or stylesheet and never asks Node to resolve anything, which
// leaves three failures it reports as "All good!".
//
// The first is the exports map's `default` condition. It is what lets a
// require() reach this ESM-only package at all: under `import` instead, the
// same call fails with ERR_PACKAGE_PATH_NOT_EXPORTED and every CommonJS
// consumer is silently dropped. Measured — rewriting `default` to `import`
// on both entries still gives publint "All good!".
//
// The second is the `./styles.css` side-effect import in dist/index.js. That
// import is what carries the library's compiled rules into a consumer's
// bundle; without it every component renders unstyled, which is what 0.8.0
// shipped. Four separate pieces keep it there — see "How the compiled CSS
// reaches a consumer" in AGENTS.md — and nothing failed the build when it
// went missing.
//
// The third is the right-to-left mirroring in dist/styles.css. lightningcss
// rewrites `:dir(rtl)` into a list of `:lang()` selectors for any target
// without `:dir()`, which matches on a reader's language rather than their
// writing direction, and the build turns that rewrite off in
// tsdown.config.ts. The tests read the dev server's stylesheet rather than
// this one, so this is the only place the build's half is checked.
//
// The fourth is the name of the cascade layer the library's rules land in,
// which an app with layered CSS of its own orders the library by — see
// tsdown.config.ts.
//
// The sixth is the published types under the defaults TypeScript has had
// since 6.0, which turn `noUncheckedSideEffectImports` on. attw reports whether
// each entry resolves to a declaration; it does not compile a consumer, and a
// declaration that imports a stylesheet is what TS2882 is about. So the types
// are read for that import, and a consumer with no `*.css` declaration of its
// own is compiled against them with `skipLibCheck` off — see
// scripts/consumer-types.
//
// The fifth is the client boundary a server component meets. Every component
// module has to open with "use client" in dist, not only in src, since that is
// the file a consumer's bundler reads — and rolldown warns that it may not
// keep a module's directive, a warning the build suppresses on the strength of
// this check. The other side matters as much: the entry and the modules it
// reaches without crossing that line run on the server, so none of them may
// import React or React Aria, which a server bundle cannot evaluate.
//
// The seventh is whether that import outlives an app's production build. A
// bundler honouring `sideEffects` follows a named import through the entry's
// re-exports to the module defining it, and drops the entry, stylesheet import
// and all, unless the field names the entry as having side effects. The
// import is still in dist/index.js when that happens, so the second check
// passes; only bundling a consumer shows it.
//
// The eighth is what the package takes from @kanso-labs/kanso-ui-core, a
// devDependency no consumer installs. tokens.css and tokens.json are copied
// from it and have to arrive as they are, since the override contract is the
// stylesheet's text; and no emitted module or declaration may still import
// the package, which a consumer's bundler or compiler would fail to find —
// `KuiTheme` is re-exported from it, so its declaration has to be written into
// dist rather than referenced.
//
// The ninth is what a field alone costs a consumer. Every field shares one
// chrome module, so whatever it imports from React Aria reaches every bundle
// holding a field, and a field that reached React Aria's `Select` module
// made its overlays a static dependency of every page with a text field.
// The package's own tests never bundle, so only a consumer's bundle shows it.
//
// The tenth is the scheme a colour takes. Every colour is `light-dark()`, read
// against `color-scheme`, so the stylesheet has to open with the rule setting
// it on `:root` and keep `light-dark()` as written; and since a consumer's own
// Vite build lowers it anyway, the pins have to resolve in that build as well,
// which only a browser reading the consumer's stylesheet shows. That one needs
// Chromium, which the Build job installs for it.
//
// The eleventh is what the library's words cost a page. They load a locale
// at a time, English built in and every other locale a chunk of its own
// behind an `import()`, and nothing in the package's own tests bundles, so
// only a consumer's bundle shows that a locale stayed out of the page and how
// much the words it does carry weigh. Each has a budget, and a change that
// grows one past it raises the budget in the same pull request, on purpose.
//
// The twelfth is what one component costs a page that uses nothing else. A
// static import inside a component reaches every app that renders it, whether
// or not the app uses what it is for, and tree-shaking cannot take it out:
// IconButton came to weigh a fifth more for a tooltip few of them open, and
// nothing said so until an app measured its pages. So three components every
// app ends up with have a ceiling each. So do the three that bring the most
// with them, a menu, a list and a popover, and a page holding all of them
// beside an icon button, where what the parts share is counted once and a
// second copy of something they could have shared shows.

import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { build } from 'vite'

const require = createRequire(import.meta.url)

/** @type {string[]} */
const failures = []

/**
 * @param {string} description
 * @param {() => void} assertion
 */
function check(description, assertion) {
  try {
    assertion()
    console.log(`  ok    ${description}`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    failures.push(`${description}\n          ${message}`)
    console.log(`  FAIL  ${description}`)
  }
}

/**
 * @param {string} specifier
 * @param {string} expected
 */
function resolvesTo(specifier, expected) {
  const resolved = require.resolve(specifier).replaceAll('\\', '/')

  if (!resolved.endsWith(expected)) {
    throw new Error(
      `resolved to ${resolved}, expected it to end with ${expected}`,
    )
  }
}

console.log('Checking what publint cannot see...')

// Resolution alone, because plain Node cannot evaluate the main entry: it
// imports ./styles.css, and Node has no loader for CSS. A consumer reaches it
// through a bundler that does. What is under test here is which file the
// exports map hands back for a require(), which is what `default` decides.
check('the main entry resolves under require()', () => {
  resolvesTo('@kanso-labs/kanso-ui', '/dist/index.js')
})

check('the ./date subpath resolves under require()', () => {
  resolvesTo('@kanso-labs/kanso-ui/date', '/dist/date.js')
})

// ./date carries no stylesheet import, so it is the one entry a bare Node
// require() can run start to finish — which is what proves require(esm)
// genuinely works here rather than merely resolving.
check('the ./date subpath evaluates under require()', () => {
  /** @type {unknown} */
  const entry = require('@kanso-labs/kanso-ui/date')

  if (typeof entry !== 'object' || entry === null) {
    throw new Error(`required the module and got ${typeof entry} back`)
  }

  if (Object.keys(entry).length === 0) {
    throw new Error('required the module and got no exports back')
  }
})

check('dist/index.js still imports ./styles.css', () => {
  // Located from this file rather than the working directory, so the check
  // runs the same from anywhere — and deliberately not through the exports
  // map, so a broken map fails the resolution checks above and this one keeps
  // reporting only on what it is actually about.
  const source = readFileSync(
    new URL('../dist/index.js', import.meta.url),
    'utf8',
  )

  if (!source.includes('./styles.css')) {
    throw new Error(
      'the side-effect import is gone, so a consumer gets no compiled rules',
    )
  }
})

// A module importing one component by name, bundled as an app's production
// build bundles it, with nothing else on the page to pull the stylesheet in.
// It is served from a plugin rather than a file, and reaches the package by
// its own name, so the bundler reads this package.json's `sideEffects` as it
// would read the installed copy's.
const CONSUMER = '\0consumer'

/**
 * @param {string} name the component the consumer imports, or several with a
 *   comma between
 * @returns {Promise<{ chunks: Chunk[], files: string[], modules: string[] }>}
 *   the chunks the bundle emits, the names of every file it emits, and the ids
 *   of every module its chunks render
 */
async function bundleConsumer(name) {
  const result = await build({
    build: {
      // React is the app's own, there whatever it takes from this package.
      rolldownOptions: {
        external: /^react(?:-dom)?(?:\/|$)/u,
        input: 'consumer',
      },
      write: false,
    },
    configFile: false,
    logLevel: 'silent',
    plugins: [
      {
        load: (id) =>
          id === CONSUMER
            ? `import { ${name} } from '@kanso-labs/kanso-ui'\n${name
                .split(', ')
                .map((each) => `globalThis.${each} = ${each}\n`)
                .join('')}`
            : null,
        name: 'consumer',
        resolveId: (id) => (id === 'consumer' ? CONSUMER : null),
      },
    ],
    root: fileURLToPath(new URL('..', import.meta.url)),
  })

  if (!Array.isArray(result) && !('output' in result)) {
    throw new TypeError('the build started a watcher rather than bundling')
  }

  const outputs = (Array.isArray(result) ? result : [result]).flatMap(
    (bundle) => bundle.output,
  )

  return {
    chunks: outputs.flatMap((file) =>
      file.type === 'chunk'
        ? [
            {
              code: file.code,
              fileName: file.fileName,
              imports: file.imports,
              isEntry: file.isEntry,
              modules: Object.fromEntries(
                Object.entries(file.modules)
                  .filter(([, module]) => module.renderedLength > 0)
                  .map(([id, module]) => [
                    id.replaceAll('\\', '/'),
                    module.code ?? '',
                  ]),
              ),
            },
          ]
        : [],
    ),
    files: outputs.map((file) => file.fileName),
    // Only what renders: a module the tree-shaking emptied out is no cost.
    modules: outputs.flatMap((file) =>
      file.type === 'chunk'
        ? Object.entries(file.modules)
            .filter(([, module]) => module.renderedLength > 0)
            .map(([id]) => id)
        : [],
    ),
  }
}

/**
 * @typedef {{ code: string, fileName: string, imports: string[], isEntry: boolean, modules: Record<string, string> }} Chunk
 *   a chunk's code, its file, the chunks it imports statically, whether it is
 *   the page's own, and the code each module it renders contributes to it, by
 *   the module's id
 */

/**
 * @param {string} name
 * @returns {Promise<Error | { chunks: Chunk[], files: string[], modules: string[] }>}
 */
async function bundleOf(name) {
  try {
    return await bundleConsumer(name)
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error))
  }
}

const consumerBundle = await bundleOf('Button')

check("a consumer's production bundle keeps the stylesheet", () => {
  if (consumerBundle instanceof Error) {
    throw consumerBundle
  }

  if (!consumerBundle.files.some((name) => name.endsWith('.js'))) {
    throw new Error('the bundle holds no JavaScript, so this proves nothing')
  }

  if (!consumerBundle.files.some((name) => name.endsWith('.css'))) {
    throw new Error(
      'the bundle holds no stylesheet: the entry was dropped, and its ./styles.css import with it',
    )
  }
})

// The field chrome is one module every field shares, so whatever it imports
// from React Aria reaches every bundle holding a field. Its `Select` module
// pulls in the popover, the list box and the dialog, which is what a field
// that chooses nothing has no use for: the chrome once read the select's
// state itself, and one text field then cost an app every overlay React Aria
// has. The select bundle is the control, since it must hold the module, and
// without it this check could pass on a module that was merely renamed.
const RAC_SELECT = /react-aria-components\/dist\/(private\/)?Select\.m?js$/
/** @param {{ modules: string[] }} bundle */
function holdsSelect(bundle) {
  return bundle.modules.some((id) => RAC_SELECT.test(id.replaceAll('\\', '/')))
}

// The words a page carries whatever its locale, gzipped: English, the list
// of locales and the loader, and the formatting around them, as a consumer's
// minified bundle renders them. Measured at 3,493 bytes, and the budget is the
// 500 after the next, since it measured within 100 bytes of 3,500.
const BUILT_IN_WORDS_BUDGET = 4000

// The most any one locale's chunk weighs, gzipped: what a page in that locale
// fetches on top. The largest measured 1,058 bytes, rounded up to the next 500.
const LOCALE_CHUNK_BUDGET = 1500

// How many locales the package has words for besides English: one module each
// under dist/i18n/locales, English's among them.
const OTHER_LOCALES =
  readdirSync(new URL('../dist/i18n/locales/', import.meta.url)).filter(
    (name) => name.endsWith('.js'),
  ).length - 1

const WORDS_MODULE = /\/dist\/i18n\/(?!locales\/)[^/]+\.js$/u
const LOCALE_MODULE = /\/dist\/i18n\/locales\/([A-Za-z-]+)\.js$/u

/**
 * What a page loads before it renders: the entry chunk, and whatever it
 * imports statically. A chunk only an `import()` reaches is fetched on demand.
 * @param {{ chunks: Chunk[] }} bundle
 */
function pageChunks(bundle) {
  const byFile = new Map(bundle.chunks.map((chunk) => [chunk.fileName, chunk]))
  /** @type {Set<string>} */
  const files = new Set()
  const queue = bundle.chunks
    .filter((chunk) => chunk.isEntry)
    .map((chunk) => chunk.fileName)
  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    if (!files.has(file)) {
      files.add(file)
      queue.push(...(byFile.get(file)?.imports ?? []))
    }
  }
  return bundle.chunks.filter((chunk) => files.has(chunk.fileName))
}

/** @param {string} code */
function gzipped(code) {
  return gzipSync(code, { level: 9 }).length
}

check("a page carries English's words alone, and each locale's apart", () => {
  if (consumerBundle instanceof Error) {
    throw consumerBundle
  }

  const page = pageChunks(consumerBundle)
  const pageFiles = new Set(page.map((chunk) => chunk.fileName))
  const pageIds = page.flatMap((chunk) => Object.keys(chunk.modules))
  const words = pageIds.filter(
    (id) => WORDS_MODULE.test(id) || LOCALE_MODULE.test(id),
  )

  if (!words.some((id) => id.endsWith('/i18n/catalog.js'))) {
    throw new Error(
      "the page holds no catalog module, so a Button no longer reads the library's words and this measures nothing",
    )
  }

  const stray = words
    .map((id) => LOCALE_MODULE.exec(id)?.[1])
    .filter((locale) => locale !== undefined && locale !== 'en-US')
  if (stray.length > 0) {
    throw new Error(
      `the page loads the words of ${stray.join(', ')} up front: a locale has to stay behind its import()`,
    )
  }

  const builtIn = gzipped(
    page
      .flatMap((chunk) =>
        Object.entries(chunk.modules)
          .filter(([id]) => words.includes(id))
          .map(([, code]) => code),
      )
      .join('\n'),
  )
  if (builtIn > BUILT_IN_WORDS_BUDGET) {
    throw new Error(
      `the words every page carries weigh ${builtIn} bytes gzipped, over the budget of ${BUILT_IN_WORDS_BUDGET}`,
    )
  }

  const locales = consumerBundle.chunks
    .filter((chunk) => !pageFiles.has(chunk.fileName))
    .flatMap((chunk) =>
      Object.keys(chunk.modules)
        .map((id) => LOCALE_MODULE.exec(id)?.[1])
        .filter((locale) => locale !== undefined)
        .map((locale) => ({ locale, size: gzipped(chunk.code) })),
    )
  if (locales.length < OTHER_LOCALES) {
    throw new Error(
      `${locales.length} locales came out as chunks of their own, expected every one but English, ${OTHER_LOCALES}`,
    )
  }

  const over = locales.filter(({ size }) => size > LOCALE_CHUNK_BUDGET)
  if (over.length > 0) {
    throw new Error(
      `over the budget of ${LOCALE_CHUNK_BUDGET} bytes gzipped per locale: ${over
        .map(({ locale, size }) => `${locale} ${size}`)
        .join(', ')}`,
    )
  }

  console.log(
    `        words: ${builtIn} bytes built in, ${Math.max(...locales.map(({ size }) => size))} at most per locale`,
  )
})

// A page of the parts that share the most: the popups' positioning, the rows
// and the loading ring, beside the lighter copies an icon button has.
const TOGETHER = 'Menu, List, Popover, IconButton'

const [
  iconButtonBundle,
  fieldBundle,
  selectBundle,
  menuBundle,
  listBundle,
  popoverBundle,
  togetherBundle,
] = await Promise.all([
  bundleOf('IconButton'),
  bundleOf('TextField'),
  bundleOf('Select'),
  bundleOf('Menu'),
  bundleOf('List'),
  bundleOf('Popover'),
  bundleOf(TOGETHER),
])

// What a component must not bring along however little it weighs, by the module
// that shows it is there. The ring a pending button and a collection's loading
// row draw comes from src/ring rather than the whole progress indicator, and
// the tooltip an unavailable icon button shows from src/tooltip rather than
// Tooltip. React Aria's overlay positioning is what a popup needs, and a
// button, a field or a list on its own does not.
const INDICATOR = /\/dist\/components\/progress-indicator\//u
const INDICATOR_OR_TOOLTIP =
  /\/dist\/components\/(?:progress-indicator|tooltip)\//u
const INDICATOR_TOOLTIP_OR_POSITIONING =
  /\/overlays\/(?:calculatePosition|useOverlayPosition)\.m?js$|\/dist\/components\/(?:progress-indicator|tooltip)\//u

// The most a page weighs that renders one of these and nothing else, minified
// and gzipped, with React left out: each measured, then rounded up to the next
// 500 bytes, or to the one after where the next is within about 100, which is
// as much as the order of its modules moves a page's gzipped size by. A change
// that takes one past its ceiling either imports something the component does
// not need on every page, which goes, or is worth its weight, and raises the
// ceiling here in the same pull request.
const CEILINGS = [
  {
    bundle: consumerBundle,
    ceiling: 29_500,
    name: 'Button',
    stray: INDICATOR,
  },
  {
    bundle: iconButtonBundle,
    ceiling: 33_000,
    name: 'IconButton',
    stray: INDICATOR_TOOLTIP_OR_POSITIONING,
  },
  {
    bundle: fieldBundle,
    ceiling: 43_500,
    name: 'TextField',
    stray: INDICATOR_TOOLTIP_OR_POSITIONING,
  },
  {
    bundle: listBundle,
    ceiling: 66_000,
    name: 'List',
    stray: INDICATOR_TOOLTIP_OR_POSITIONING,
  },
  {
    bundle: menuBundle,
    ceiling: 67_000,
    name: 'Menu',
    stray: INDICATOR_OR_TOOLTIP,
  },
  {
    bundle: popoverBundle,
    ceiling: 38_500,
    name: 'Popover',
    stray: INDICATOR_OR_TOOLTIP,
  },
  {
    bundle: togetherBundle,
    ceiling: 102_500,
    name: TOGETHER,
    stray: INDICATOR_OR_TOOLTIP,
  },
]

for (const { bundle, ceiling, name, stray: unwanted } of CEILINGS) {
  check(`a page with only ${name} stays under its ceiling`, () => {
    if (bundle instanceof Error) {
      throw bundle
    }

    const page = pageChunks(bundle)
    const modules = page.flatMap((chunk) => Object.entries(chunk.modules))
    const stray = modules.map(([id]) => id).filter((id) => unwanted.test(id))
    if (stray.length > 0) {
      throw new Error(
        `${name} brings ${stray.map(nameOf).join(', ')} to every page that renders one`,
      )
    }

    const size = page.reduce((sum, chunk) => sum + gzipped(chunk.code), 0)
    if (size > ceiling) {
      const heaviest = modules
        .toSorted(([, a], [, b]) => b.length - a.length)
        .slice(0, 8)
        .map(([id, code]) => `${nameOf(id)} (${code.length})`)
      throw new Error(
        `${name} on its own weighs ${size} bytes gzipped, ${size - ceiling} over its ceiling of ${ceiling}. Look for a new static import before raising CEILINGS in scripts/check-package.mjs. Its heaviest modules, in bytes before gzip: ${heaviest.join(', ')}`,
      )
    }

    console.log(`        ${name}: ${size} bytes of ${ceiling}`)
  })
}

/**
 * A module's id from its package's name on, or from dist on where it is one of
 * ours, which is what tells two apart in a message.
 * @param {string} id
 */
function nameOf(id) {
  return id.replace(/^.*\/node_modules\/|^.*\/(?=dist\/)/u, '')
}

check("a field's bundle leaves out React Aria's Select", () => {
  if (fieldBundle instanceof Error) {
    throw fieldBundle
  }

  if (selectBundle instanceof Error) {
    throw selectBundle
  }

  if (!holdsSelect(selectBundle)) {
    throw new Error(
      'a Select bundle holds no React Aria Select module, so this check matches nothing',
    )
  }

  if (holdsSelect(fieldBundle)) {
    throw new Error(
      "a TextField bundle holds React Aria's Select module: something every field shares imports it",
    )
  }
})

check('dist/styles.css mirrors on dir rather than on lang', () => {
  const css = readFileSync(
    new URL('../dist/styles.css', import.meta.url),
    'utf8',
  )

  if (!css.includes(':dir(rtl)')) {
    throw new Error(
      'no :dir(rtl) rule survived the build, so nothing mirrors under dir="rtl"',
    )
  }
})

// The colours follow `color-scheme`, so the stylesheet has to set it on the
// root and keep `light-dark()` as written; see ROOT_RULE in tsdown.config.ts
// and colorDefaultsBlock in scripts/build-tokens.mjs. Lowered, the colours
// resolve on `:root` and no pinned scheme takes; without the root rule, a page
// pinning nothing draws light on a dark OS.
check('dist/styles.css follows color-scheme from the root', () => {
  const css = readFileSync(
    new URL('../dist/styles.css', import.meta.url),
    'utf8',
  )

  if (
    !/^@layer kanso\.root \{\s*:root \{\s*color-scheme: light dark;/u.test(css)
  ) {
    throw new Error(
      'dist/styles.css does not open with the kanso.root rule setting color-scheme: light dark on :root',
    )
  }

  if (!css.includes('light-dark(') || css.includes('--lightningcss-')) {
    throw new Error(
      'light-dark() was lowered or dropped, so a pinned scheme would not reach the colours',
    )
  }
})

// The same, in the stylesheet a consumer actually ships. Vite minifies CSS
// with lightningcss against targets of its own — `baseline-widely-available`
// by default, none of which has `light-dark()` — so an app's production build
// lowers every colour default into `--lightningcss-light` and `-dark`
// switches. Those resolve where a default is declared, and the library
// declares the defaults again on every pin and scope (see colorDefaultsBlock
// in scripts/build-tokens.mjs) so that a pin below `:root` still reaches them.
// Neither the dev server, the tests nor Storybook minify that way, so this is
// the only place that sees it: a consumer bundle built with Vite's defaults,
// loaded into Chromium beside the package's real classes, and the primary a
// probe reads in each arrangement of pins, products and scopes, on each OS
// scheme. The unlowered stylesheet is probed the same way beside it.
const CONSUMER_STYLES = '\0consumer-styles'

/** @returns {Promise<string>} the CSS a consumer's default Vite build emits */
async function consumerStylesheet() {
  const result = await build({
    build: { rolldownOptions: { input: 'consumer-styles' }, write: false },
    configFile: false,
    logLevel: 'silent',
    plugins: [
      {
        load: (id) =>
          id === CONSUMER_STYLES
            ? `import { colorScheme } from '@kanso-labs/kanso-ui'\nglobalThis.colorScheme = colorScheme\n`
            : null,
        name: 'consumer-styles',
        resolveId: (id) => (id === 'consumer-styles' ? CONSUMER_STYLES : null),
      },
    ],
    root: fileURLToPath(new URL('..', import.meta.url)),
  })
  if (!Array.isArray(result) && !('output' in result)) {
    throw new TypeError('the build started a watcher rather than bundling')
  }
  const css = (Array.isArray(result) ? result : [result])
    .flatMap((bundle) => bundle.output)
    .find((file) => file.type === 'asset' && file.fileName.endsWith('.css'))
  if (css?.type !== 'asset') {
    throw new Error('the consumer bundle emitted no stylesheet')
  }
  return String(css.source)
}

/**
 * The string at `keys` inside a module read from dist, which has no types
 * this script can see.
 * @param {unknown} value @param {string[]} keys @returns {string}
 */
function stringAt(value, ...keys) {
  let at = value
  for (const key of keys) {
    at =
      typeof at === 'object' && at !== null ? Reflect.get(at, key) : undefined
  }
  if (typeof at !== 'string') {
    throw new TypeError(`dist has no string at ${keys.join('.')}`)
  }
  return at
}

/** @type {unknown} */
const schemeModule = await import(
  new URL('../dist/color-scheme.js', import.meta.url).href
)
/** @type {unknown} */
const tokensModule = await import(
  new URL('../dist/tokens/design.tokens.stylex.js', import.meta.url).href
)
const colorScheme = {
  dark: stringAt(schemeModule, 'colorScheme', 'dark'),
  light: stringAt(schemeModule, 'colorScheme', 'light'),
}
const themeScope = stringAt(schemeModule, 'themeScope')
const primaryToken = stringAt(tokensModule, 'colors', 'primary')
const { dark: coreDark, light: coreLight } =
  await import('@kanso-labs/kanso-ui-core')
const { demoProductThemes } = await import('@kanso-labs/kanso-ui-core/themes')
/** @type {unknown} */
const productModule = await import(
  new URL('../dist/product-theme.js', import.meta.url).href
)
const { productTheme: violet } = demoProductThemes.violet

/**
 * The sample product's declarations, as the published helper makes them.
 * @returns {Record<string, string>}
 */
function violetStyle() {
  /** @type {unknown} */
  const helper = Reflect.get(Object(productModule), 'productThemeStyle')
  if (typeof helper !== 'function') {
    throw new TypeError('dist/product-theme.js exports no productThemeStyle')
  }
  /** @type {unknown} */
  const style = Reflect.apply(helper, undefined, [violet])
  if (typeof style !== 'object' || style === null) {
    throw new TypeError('productThemeStyle returned no object')
  }
  return Object.fromEntries(
    Object.entries(style).map(([property, value]) => [property, String(value)]),
  )
}
const PRODUCT = { className: '', style: violetStyle() }

/** @param {Record<string, string | undefined>} map @returns {string} */
function primaryIn(map) {
  return map['--kui-color-primary'] ?? ''
}

const BASE = { dark: primaryIn(coreDark), light: primaryIn(coreLight) }
const VIOLET = { dark: primaryIn(violet.dark), light: primaryIn(violet.light) }
const VIOLET_DARK = { className: colorScheme.dark, style: PRODUCT.style }

/**
 * Each arrangement: its name, what is on `<html>`, what is on the elements
 * inside it from the outermost in — a class, or a class and the declarations
 * `productThemeStyle` makes — and the primary the innermost reads on a light
 * OS and on a dark one. They are what `ThemeScope` applies too, for the same
 * props.
 * @typedef {string | { className: string, style: Record<string, string> }} Layer
 * @type {[name: string, root: Layer, chain: Layer[], wanted: { dark: string, light: string }][]}
 */
const PIN_CASES = [
  ['nothing pinned', '', [], BASE],
  [
    'a dark pin below <html>',
    '',
    [colorScheme.dark],
    { dark: BASE.dark, light: BASE.dark },
  ],
  [
    'a light pin below <html>',
    '',
    [colorScheme.light],
    { dark: BASE.light, light: BASE.light },
  ],
  [
    'a light pin inside a dark one on <html>',
    colorScheme.dark,
    [colorScheme.light],
    { dark: BASE.light, light: BASE.light },
  ],
  [
    'a dark pin inside a light one',
    '',
    [colorScheme.light, colorScheme.dark],
    { dark: BASE.dark, light: BASE.dark },
  ],
  ['a product on <html>', PRODUCT, [], VIOLET],
  [
    'a product scope on its own',
    '',
    [{ className: themeScope, style: PRODUCT.style }],
    VIOLET,
  ],
  [
    'a product scope under a dark pin',
    colorScheme.dark,
    [{ className: themeScope, style: PRODUCT.style }],
    { dark: VIOLET.dark, light: VIOLET.dark },
  ],
  [
    'a light pin inside a dark product on <html>',
    VIOLET_DARK,
    [colorScheme.light],
    { dark: VIOLET.light, light: VIOLET.light },
  ],
  [
    'a scope inside a light pin inside a dark product',
    '',
    [VIOLET_DARK, colorScheme.light, themeScope],
    { dark: VIOLET.light, light: VIOLET.light },
  ],
]

/**
 * Every case that reads wrong under `css` on an OS scheme, as a line saying
 * what it read and what it should have.
 * @param {import('playwright').Browser} browser @param {string} css
 * @param {'dark' | 'light'} os @returns {Promise<string[]>}
 */
async function wrongPinsOn(browser, css, os) {
  const page = await browser.newPage({ colorScheme: os })
  await page.setContent(
    `<!DOCTYPE html><html><head><style>${css}</style></head><body></body></html>`,
  )
  // The page's half as source text, since this script is linted without the
  // DOM's types: it builds each arrangement, paints a probe in the primary
  // and a reference in the colour wanted, and reads both back.
  const arrangements = PIN_CASES.map(([, root, chain, wanted]) => ({
    chain,
    root,
    wanted: wanted[os],
  }))
  /** @type {unknown} */
  const read =
    await page.evaluate(`(${JSON.stringify(arrangements)}).map(({ chain, root, wanted }) => {
      const dress = (element, layer) => {
        const { className, style = {} } =
          typeof layer === 'string' ? { className: layer } : layer
        element.className = className
        element.removeAttribute('style')
        for (const [property, value] of Object.entries(style)) {
          element.style.setProperty(property, value)
        }
      }
      dress(document.documentElement, root)
      let parent = document.body
      for (const layer of chain) {
        const element = document.createElement('div')
        dress(element, layer)
        parent.append(element)
        parent = element
      }
      const probe = document.createElement('span')
      probe.style.color = ${JSON.stringify(primaryToken)}
      parent.append(probe)
      const reference = document.createElement('span')
      reference.style.color = wanted
      document.body.append(reference)
      const pair = [getComputedStyle(probe).color, getComputedStyle(reference).color]
      document.body.replaceChildren()
      return pair
    })`)
  await page.close()
  return PIN_CASES.flatMap(([name], index) => {
    const pair = Array.isArray(read)
      ? /** @type {unknown} */ (read[index])
      : undefined
    const got = stringAt(pair, '0')
    const expected = stringAt(pair, '1')
    return got === expected
      ? []
      : [`${name}, ${os} OS: ${got}, wanted ${expected}`]
  })
}

/**
 * @param {import('playwright').Browser} browser @param {string} css
 * @returns {Promise<string[]>}
 */
async function wrongPins(browser, css) {
  const [light, dark] = await Promise.all([
    wrongPinsOn(browser, css, 'light'),
    wrongPinsOn(browser, css, 'dark'),
  ])
  return [...light, ...dark]
}

/** @returns {Promise<Error | { lowered: boolean, published: string[], shipped: string[] }>} */
async function probePins() {
  try {
    const shipped = await consumerStylesheet()
    const browser = await chromium.launch()
    try {
      return {
        lowered: shipped.includes('--lightningcss-light'),
        published: await wrongPins(
          browser,
          readFileSync(new URL('../dist/styles.css', import.meta.url), 'utf8'),
        ),
        shipped: await wrongPins(browser, shipped),
      }
    } finally {
      await browser.close()
    }
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error))
  }
}

const pins = await probePins()

check('pins and products resolve in the published stylesheet', () => {
  if (pins instanceof Error) throw pins
  if (pins.published.length > 0) throw new Error(pins.published.join('; '))
})

check(
  "pins and products resolve once a consumer's Vite build lowers light-dark()",
  () => {
    if (pins instanceof Error) throw pins
    // Without the lowering this would pass for the wrong reason. Should Vite's
    // defaults stop lowering it, lower it here instead, at the oldest targets
    // an app may still ask for.
    if (!pins.lowered) {
      throw new Error(
        "Vite's default build no longer lowers light-dark(), so this probes nothing",
      )
    }
    if (pins.shipped.length > 0) throw new Error(pins.shipped.join('; '))
  },
)

// The layer an app orders the library by. Its name is a public contract:
// the README tells a Tailwind v4 app to declare `@layer theme, base, kanso,
// components, utilities`, and every rule outside it would sit in a layer of
// its own that app never named.
check('dist/styles.css puts every rule in the kanso layer', () => {
  const css = readFileSync(
    new URL('../dist/styles.css', import.meta.url),
    'utf8',
  )
  const layers = [...css.matchAll(/@layer\s+([^{;]+)/gu)].flatMap((match) =>
    match[1].split(',').map((name) => name.trim()),
  )

  if (!layers.includes('kanso.priority1')) {
    throw new Error(
      'no kanso.priority1 layer, so the library has no name to order by',
    )
  }

  const unnamed = layers.filter((name) => !name.startsWith('kanso.'))

  if (unnamed.length > 0) {
    throw new Error(`layers outside kanso: ${[...new Set(unnamed)].join(', ')}`)
  }
})

const DIST = new URL('../dist/', import.meta.url)

/** @param {string} path */
function distSource(path) {
  return readFileSync(new URL(path, DIST), 'utf8')
}

/** @param {string} path */
function isClientModule(path) {
  return /^"use client";?\n/u.test(distSource(path))
}

check('every client module opens with "use client" in dist', () => {
  const components = readdirSync(new URL('components/', DIST))
    .map((name) => `components/${name}/index.js`)
    .filter((path) => existsSync(new URL(path, DIST)))

  if (components.length < 60) {
    throw new Error(
      `found ${components.length} component modules, expected every one`,
    )
  }

  const missing = [
    ...components,
    'react-aria.js',
    'drag/hooks.js',
    'i18n/provider.js',
    'theme-scope.js',
  ].filter((path) => !isClientModule(path))

  if (missing.length > 0) {
    throw new Error(`no directive at the top of ${missing.join(', ')}`)
  }
})

// What a server component's bundle evaluates when it imports the package: the
// entries, and every module they reach without crossing into a client one.
// A client module is a reference on that side, so the walk stops at it.
const CLIENT_ONLY =
  /^(?:react|react-dom|react-aria|react-aria-components|react-stately|client-only|@react-aria\/|@react-stately\/)(?:\/|$)/u

check('the server side of the entries imports no client code', () => {
  const reached = new Set()
  /** @type {string[]} */
  const offending = []
  const queue = ['index.js', 'date.js']

  for (let path = queue.shift(); path !== undefined; path = queue.shift()) {
    if (reached.has(path) || isClientModule(path)) {
      continue
    }

    reached.add(path)

    const specifiers = [
      ...distSource(path).matchAll(/(?:from|import)\s*"([^"]+)"/gu),
    ].map((match) => match[1])

    for (const specifier of specifiers) {
      if (specifier.startsWith('.')) {
        if (specifier.endsWith('.js')) {
          queue.push(
            new URL(specifier, new URL(path, DIST)).href.slice(
              DIST.href.length,
            ),
          )
        }
      } else if (CLIENT_ONLY.test(specifier)) {
        offending.push(`${path} imports ${specifier}`)
      }
    }
  }

  if (!reached.has('layout.js')) {
    throw new Error('the walk never reached layout.js, so it proves nothing')
  }

  if (offending.length > 0) {
    throw new Error(offending.join('; '))
  }
})

// The constants a virtualized collection is laid out with are the one thing
// in the entry a server component needs as a value rather than a reference,
// and they live in a module plain Node can run.
check('collectionSizes is a value a server can read', () => {
  /** @type {unknown} */
  const layout = require('../dist/layout.js')
  const sizes =
    typeof layout === 'object' && layout !== null && 'collectionSizes' in layout
      ? layout.collectionSizes
      : undefined

  if (
    typeof sizes !== 'object' ||
    sizes === null ||
    !('listRow' in sizes) ||
    typeof sizes.listRow !== 'number'
  ) {
    throw new TypeError('dist/layout.js did not hand back collectionSizes')
  }
})

check('no published declaration imports a stylesheet', () => {
  const declarations = readdirSync(DIST, { recursive: true })
    .map(String)
    .filter((path) => path.endsWith('.d.ts'))
  const importing = declarations.filter((path) =>
    /^\s*import\s*["'][^"']+\.css["']/mu.test(distSource(path)),
  )

  if (declarations.length === 0) {
    throw new Error('found no declarations in dist, so this proves nothing')
  }

  if (importing.length > 0) {
    throw new Error(`a stylesheet import in ${importing.join(', ')}`)
  }
})

check("a consumer type-checks under TypeScript's defaults", () => {
  // TypeScript 7's exports map names no `bin/tsc`, so the binary is found
  // beside its package.json, which it does export.
  const manifest = require.resolve('typescript/package.json')
  const result = spawnSync(
    process.execPath,
    [
      join(dirname(manifest), 'bin', 'tsc'),
      '-p',
      new URL('consumer-types/tsconfig.json', import.meta.url).pathname,
    ],
    { encoding: 'utf8' },
  )

  if (result.status !== 0) {
    throw new Error(result.stdout.trim() || result.stderr.trim())
  }
})

check("dist/tokens.css and dist/tokens.json are kanso-ui-core's", () => {
  for (const name of ['tokens.css', 'tokens.json']) {
    const published = readFileSync(new URL(name, DIST))
    const source = readFileSync(
      require.resolve(`@kanso-labs/kanso-ui-core/${name}`),
    )

    if (!published.equals(source)) {
      throw new Error(`dist/${name} differs from the package's ${name}`)
    }
  }
})

check('nothing in dist imports @kanso-labs/kanso-ui-core', () => {
  const importing = readdirSync(DIST, { recursive: true })
    .map(String)
    .filter((file) => /\.(?:d\.ts|js)$/u.test(file))
    .filter((file) =>
      /(?:from|import\(?)\s*['"]@kanso-labs\/kanso-ui-core[/'"]/u.test(
        readFileSync(new URL(file, DIST), 'utf8'),
      ),
    )

  if (importing.length > 0) {
    throw new Error(`an import of the package in ${importing.join(', ')}`)
  }
})

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed:\n`)
  for (const failure of failures) {
    console.error(`  - ${failure}`)
  }
  process.exit(1)
}

console.log('\nAll good!')
