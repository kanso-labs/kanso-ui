import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
const [tag] = process.argv.slice(2)
writeFileSync('dist/size-entry.js', "export { AppBar } from './index.js'\n")
const out = await build({ bundle: true, entryPoints: ['dist/size-entry.js'], external: ['react', 'react-dom', 'react/*', 'react-dom/*'], format: 'esm', loader: { '.css': 'empty' }, minify: true, write: false })
const js = out.outputFiles[0].contents
const all = readdirSync('dist', { recursive: true }).filter((f) => String(f).endsWith('.js') && !String(f).includes('size-entry')).map((f) => readFileSync(`dist/${f}`))
const css = readFileSync('dist/styles.css')
console.log('SIZE', tag, JSON.stringify({ appBarMin: js.length, appBarMinGz: gzipSync(js).length, css: css.length, cssGz: gzipSync(css).length, esmUnminified: all.reduce((n, b) => n + b.length, 0) }))
