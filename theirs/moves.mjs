// What moves a column without resizing its bar, against the same final page laid out afresh.
import { writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { frames, launch, load, put, state } from './lib.mjs'
const { PNG } = createRequire(import.meta.url)('pngjs')
const [tree, name] = process.argv.slice(2); const out = `probe-out/moves-${tree}`; mkdirSync(out, { recursive: true })
const b = await launch(name); console.log(name, b.version())
const css = name === 'webkit' ? '::-webkit-scrollbar{width:15px;background:#ddd}::-webkit-scrollbar-thumb{background:#888}' : ''
const differ = (A, B, [x0, y0, x1, y1]) => { let n = 0, m = 0; for (let y = Math.max(0, y0); y < Math.min(A.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(A.width, x1); x++) { const i = (y * A.width + x) * 4, e = Math.max(...[0, 1, 2].map((c) => Math.abs(A.data[i + c] - B.data[i + c]))); if (e) { n++; m = Math.max(m, e) } } return n ? { m, n } : null }
const ALL = { opens: [{}, { panel: 61 }], closes: [{ panel: 61 }, {}], resized: [{ panel: 61 }, { panel: 30 }], slides: [{}, { panel: 61 }], margin: [{}, { margin: 15 }], padding: [{}, { pad: 15 }], moved: [{}, { margin: 15 }], toStart: [{}, { start: true }], toMiddle: [{ start: true }, {}], outerComes: [{ outer: 0 }, { outer: 900 }], outerGoes: [{ outer: 900 }, { outer: 0 }] }
const C = Object.fromEntries(Object.entries(ALL).filter(([k]) => ['opens', 'margin'].includes(k)))
const PRE = process.env.PRE, LATE = +(process.env.LATE ?? 0)
const sum = {}; let n = 0
for (const dpr of [1]) { const ctx = await b.newContext({ deviceScaleFactor: dpr, viewport: { height: 440, width: 540 } }); const p = await load(ctx, { k: 'plain', key: 0, lay: 'window' }, css)
  for (const lay of ['window', 'pane']) for (const [w, dir] of [[379], [379.5], [380], [340.25], [379, 'rtl'], [380, 'rtl']]) for (const size of ['md', 'lg']) for (const [c, [from, to]] of Object.entries(C)) {
    const outer = c.startsWith('outer'); if (outer && lay === 'pane') continue
    const P = { dir, k: 'one', lay: outer ? 'around' : lay, size, w }, key = ++n
    await put(p, { ...P, ...from, key }); const s0 = await state(p); if (PRE) await p.screenshot(); if (LATE) await p.waitForTimeout(LATE)
    if (c === 'slides') for (let i = 1; i <= 12; i++) await p.evaluate(async (q) => { window.put(q); await new Promise(requestAnimationFrame) }, { ...P, key, panel: 1 + i * 5 })
    else if (c === 'moved') { await p.evaluate(async () => { const h = document.querySelector('[data-hold]'), d = document.createElement('div'); d.style.cssText = 'flex:1;min-width:0'; h.after(d); d.append(h.firstChild); h.style.display = 'none'; for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); d.style.marginInlineEnd = '15px' }) }
    else await put(p, { ...P, ...to, key })
    await frames(p, 6); if (LATE) await p.waitForTimeout(LATE); const s1 = await state(p), a = await p.screenshot()
    await put(p, { ...P, ...to, key: ++n }); await frames(p, 6); const s2 = await state(p), f = await p.screenshot()
    const A = PNG.sync.read(a), F = PNG.sync.read(f), r = s2.words.map((v, i) => Math.round(v * dpr) + (i < 2 ? -4 : 4)); const head = differ(A, F, r), any = differ(A, F, [0, 0, 540 * dpr, 200 * dpr])
    let load2 = ''; if (c === 'opens' && !PRE && !LATE) { const q = await load(ctx, { ...P, ...to, key: 1 }, css); const L = PNG.sync.read(await q.screenshot()); await q.close(); const d = differ(A, L, r), e = differ(F, L, r); load2 = `load ${d ? d.n + '/' + d.m : 0} fresh-load ${e ? e.n + '/' + e.m : 0}`; const l = (sum['opens, page load'] ??= { any: 0, head: 0, n: 0 }); l.n++; if (d) l.head++; const l2 = (sum['laid out afresh, page load'] ??= { any: 0, head: 0, n: 0 }); l2.n++; if (e) l2.head++ }
    const o = (sum[c] ??= { any: 0, head: 0, n: 0 }); o.n++; if (head) o.head++; if (any) o.any++
    const id = `${c}_${dpr}_${lay}_${w}_${size}_${dir ?? 'ltr'}`; if (s0.left === s1.left && !/moved/.test(c)) console.log('UNMOVED', id, s0.left)
    if (head || any || load2) console.log('ROW', id, `left ${s0.left}>${s1.left}`, 'moves', s0.moves, s1.moves, s2.moves, 'head', head ? `${head.n}/${head.m}` : 0, 'any', any ? `${any.n}/${any.m}` : 0, load2)
    if (dpr === 1 && lay === 'window' && size === 'md' && !dir && /opens|closes|margin|outerComes/.test(c)) { writeFileSync(`${out}/${name}_${id}_after.png`, a); writeFileSync(`${out}/${name}_${id}_fresh.png`, f) } }
  await ctx.close() }
for (const [c, o] of Object.entries(sum)) console.log('SUM', tree, name, c, `headline differs ${o.head} of ${o.n}, anything ${o.any}`)
await b.close()
