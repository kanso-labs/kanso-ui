// Every column at rest against the same one of the tree that ran first, and a column that moves.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { pw } from './lib.mjs'
const [tree, name, against] = process.argv.slice(2)
const J = `/tmp/rest/${tree}-${name}`; mkdirSync(J, { recursive: true }); mkdirSync('probe-out/rest', { recursive: true })
const b = await pw[name].launch(); const zb = await pw.chromium.launch(); const z = await zb.newPage()
const cmp = (a, c) => z.evaluate(async (d) => { const [a, b] = await Promise.all(d.map(async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height) })); let n = 0, m = 0, B = [1e9, 1e9, 0, 0]; if (a.data.length !== b.data.length) return { n: -1 }; for (let i = 0; i < a.data.length; i++) { const e = Math.abs(a.data[i] - b.data[i]); if (e) { n++; m = Math.max(m, e); const x = (i >> 2) % a.width, y = Math.floor((i >> 2) / a.width); B = [Math.min(B[0], x), Math.min(B[1], y), Math.max(B[2], x), Math.max(B[3], y)] } } return { B, m, n } }, [a, c].map((x) => x.toString('base64')))
const clip = { height: 190, width: 520, x: 0, y: 0 }
const PUT = async (p) => { put(p); for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame) }
const go = (p, o) => p.evaluate(async (o) => { document.querySelector('[data-page]').scrollTop = o; for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame) }, o)
const start = async (dpr, theme) => { const ctx = await b.newContext({ deviceScaleFactor: dpr, viewport: { height: 440, width: 540 } }); const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200))); await p.goto(`http://localhost:6006/iframe.html?viewMode=story&id=navigation-rest--all&globals=theme:${theme}`); await p.waitForSelector('header h1', { timeout: 90000 }); await p.evaluate(() => document.fonts.ready.then(() => 0)); await p.waitForTimeout(700); await p.addStyleTag({ content: '*{scrollbar-width:none!important;transition:none!important}' }); return { ctx, p } }
let n = 0
const seenBars = new Set()
for (const [dpr, theme] of [[1, 'light'], [1.5, 'light'], [2, 'light'], [1, 'dark'], [1.5, 'dark']]) { const { ctx, p } = await start(dpr, theme)
  for (const [around, more] of Object.entries({ none: {}, zoom11: { zoom: 1.1 }, scale9: { scale: 0.9 } })) {
    const by = {}; const key = `${dpr}-${theme}-${around}`
    for (const left of [10, 10.5, 10.25]) for (const k of ['plain', 'one', 'two', 'three', 'long', 'fade']) for (const size of ['md', 'lg']) for (const dir of ['ltr', 'rtl']) { if (theme === 'dark' && (dir === 'rtl' || size === 'lg')) continue
      const w = /two|three|long/.test(k) ? 300 : 380; await p.evaluate(PUT, { dir, k, key: ++n, left, size, w, ...more }); seenBars.add(await p.evaluate(() => { const h = document.querySelector('header h1'); return `${h.textContent.length}@${h.getBoundingClientRect().left.toFixed(2)}` })); const shots = [await p.screenshot({ clip })]; await go(p, 1); await go(p, 0); shots.push(await p.screenshot({ clip })); await go(p, 170); await go(p, 0); shots.push(await p.screenshot({ clip }))
      shots.forEach((shot, i) => { const f = `${key}-${left.toFixed(2)}-${k}-${size}-${dir}-${i}.png`; if (!against) { writeFileSync(`${J}/${f}`, shot); return } })
      if (against) for (const [i, shot] of shots.entries()) { const f = `${key}-${left.toFixed(2)}-${k}-${size}-${dir}-${i}.png`; const o = `/tmp/rest/${against}-${name}/${f}`; const c = (by[left.toFixed(2)] ??= { bad: [], same: 0 }); if (!existsSync(o)) continue; const old = readFileSync(o); const r = old.equals(shot) ? { n: 0 } : await cmp(old, shot); if (!r.n) c.same++; else { c.bad.push(`${k}-${size}-${dir}-${i}:${r.n}/${r.m}@${r.B}`); if (c.bad.length < 3) { writeFileSync(`probe-out/rest/${name}-${against}-${f}`, old); writeFileSync(`probe-out/rest/${name}-${tree}-${f}`, shot) } } } }
    if (against) for (const [left, { bad, same }] of Object.entries(by)) console.log('REST', tree, name, key, left, 'same', same, 'differ', bad.length, bad.slice(0, 5).join(' ')) }
  await ctx.close() }
console.log('BARS', tree, name, seenBars.size, [...seenBars].slice(0, 12).join(' '))
await b.close(); await zb.close()
