// Every offset down and back by its pixels, and the letters of a label that folds.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { frames, go, load, put, pw } from './lib.mjs'
const { PNG } = createRequire(import.meta.url)('pngjs')
const [tree, name] = process.argv.slice(2); const b = await pw[name].launch(name === 'chromium' ? { args: ['--enable-lcd-text'], headless: false } : { headless: false }); const H = {}; const old = existsSync('/tmp/offs.json') ? JSON.parse(readFileSync('/tmp/offs.json')) : null
let n = 0
for (const dpr of [1, 1.5, 2]) { const ctx = await b.newContext({ deviceScaleFactor: dpr, viewport: { height: 440, width: 540 } }); const p = await load(ctx, { k: 'plain', key: 0, lay: 'pane' })
  for (const [k, size, w] of [['one', 'md', 379], ['two', 'lg', 380], ['fade', 'md', 379.5], ['action', 'md', 380]]) { await put(p, { k, key: ++n, lay: 'pane', size, w }); await p.waitForTimeout(700); const id = `${dpr}-${k}`; H[id] = []
    for (const o of [...Array(100).keys(), ...[...Array(100).keys()].reverse()]) { await go(p, o); H[id].push(createHash('sha1').update(await p.screenshot({ clip: { height: 190, width: 540, x: 0, y: 0 } })).digest('hex').slice(0, 10)) }
    if (old) { const d = H[id].flatMap((h, i) => (h === old[id][i] ? [] : [i])); console.log('OFFS', name, id, 'differ', d.length, 'of', H[id].length, d.slice(0, 8).join(' ')) } }
  await p.close(); if (name === 'chromium') { const q = await load(ctx, { k: 'action', key: 0, lay: 'pane', w: 380 }); await q.evaluate(() => { for (const s of document.querySelectorAll('style')) if (s.textContent.startsWith('*{transition:none')) s.remove() }); const L = []
    for (const o of [0, 40, 100, 160, 60, 20, 0, 160, 0]) { await go(q, o); await q.waitForTimeout(600); const r = await q.evaluate(() => { const x = [...document.querySelectorAll('header button')].find((e) => /Add/.test(e.textContent)).getBoundingClientRect(); return [x.left, x.top, x.right, x.bottom] }); const s = PNG.sync.read(await q.screenshot()); let c = 0; for (let y = Math.round(r[1] * dpr); y < r[3] * dpr; y++) for (let x = Math.round(r[0] * dpr); x < r[2] * dpr; x++) { const i = (y * s.width + x) * 4; const [R, G, B] = s.data.subarray(i, i + 3); if (R - B > 25 || (B - R > 60)) c++ } L.push(`${o}:${c}/${Math.round(r[2] - r[0])}`) }
    H[`${dpr}-label`] = L; console.log('LABEL', tree, dpr, L.join(' '), old ? `same ${JSON.stringify(old[`${dpr}-label`]) === JSON.stringify(L)}` : ''); await q.close() }
  await ctx.close() }
if (!old) writeFileSync('/tmp/offs.json', JSON.stringify(H)); await b.close()
