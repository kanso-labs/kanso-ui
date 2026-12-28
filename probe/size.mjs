/* oxlint-disable */
import { gzipSync } from 'node:zlib'
import fs from 'node:fs'
import { build } from 'vite'
for (const name of ['AppBar', 'Button', 'AppBar, Button, IconButton']) {
  const r = await build({
    build: {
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
        name: 'consumer',
        resolveId: (id) => (id === 'consumer' ? '\0consumer' : null),
        load: (id) =>
          id === '\0consumer'
            ? `import { ${name} } from '@kanso-labs/kanso-ui'\n${name
                .split(', ')
                .map((e) => `globalThis.${e} = ${e}\n`)
                .join('')}`
            : null,
      },
    ],
  })
  const out = (Array.isArray(r) ? r : [r]).flatMap((b) => b.output)
  // The locales' own chunks aside, which load one at a time.
  const all = out.filter(
    (f) => f.type === 'chunk' && (f.isEntry || !f.isDynamicEntry),
  )
  console.log(
    'SIZE',
    process.argv[2],
    name,
    'min',
    all.reduce((s, f) => s + Buffer.byteLength(f.code), 0),
    'gzip',
    all.reduce((s, f) => s + gzipSync(f.code, { level: 9 }).length, 0),
    'chunks',
    all.length,
  )
}
const css = fs.readFileSync('dist/styles.css')
console.log(
  'SIZE',
  process.argv[2],
  'styles.css',
  css.length,
  'gzip',
  gzipSync(css, { level: 9 }).length,
)
