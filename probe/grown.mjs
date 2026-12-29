// A page that grows at its top, further down or not at all: where the headline rests on the way back, what is
// measured, and what a scroll past the change of titles reads.
import { createRequire } from 'node:module'
import { frames, go, launch, load } from './lib.mjs'
import playwright from 'playwright'
const { PNG } = createRequire(import.meta.url)('pngjs')
const [tree, name, quick] = process.argv.slice(2)
// Without a head as the review had it, and with one as on the hosted screen.
for (const headless of name === 'chromium' ? [true, false] : [false]) {
if (quick && !headless) continue
const b = headless ? await playwright[name].launch({ ignoreDefaultArgs: ['--hide-scrollbars'] }) : await launch(name), H = headless ? 'headless' : 'headed'; console.log(name, b.version(), H)
const scan = (a, f) => { const A = PNG.sync.read(a), F = PNG.sync.read(f); let d = 0, m = 0; for (let j = 0; j < A.data.length; j += 4) { const e = Math.max(...[0, 1, 2].map((c) => Math.abs(A.data[j + c] - F.data[j + c]))); if (e) { d++; m = Math.max(m, e) } } return [d, m] }
// How far apart the middles of the ink are, over the headline's box.
const aside = (a, f, box, k) => { const mid = (u) => { const P = PNG.sync.read(u), [x, y, w, h] = box.map((n) => Math.round(n * k)), at = (i, j) => P.data[((y + j) * P.width + x + i) * 4 + 1], bg = at(0, 0); let s = 0, t = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = Math.abs(bg - at(i, j)); s += v; t += v * i } return t / s / k }; return +(mid(a) - mid(f)).toFixed(3) }
const INIT = () => { window.N = {}; window.E = []; const up = (n) => { N[n] = (N[n] ?? 0) + 1 }
  const f = CSSStyleDeclaration.prototype.removeProperty; CSSStyleDeclaration.prototype.removeProperty = function (n) { if (n === '--app-bar-slots') up('measures'); return f.call(this, n) }
  const g = Element.prototype.getBoundingClientRect; window.rect = g; Element.prototype.getBoundingClientRect = function () { up('rects'); return g.call(this) }
  const a = Element.prototype.getAnimations; Element.prototype.getAnimations = function (...x) { up('lists'); return a.apply(this, x) }
  for (const t of ['animationend', 'animationcancel', 'transitionend']) document.addEventListener(t, (e) => { E.push(`${e.type} of ${e.target.localName}${e.pseudoElement} on ${e.animation ? e.animation.timeline?.constructor.name : 'no .animation'}`) }, true) }
const page = (p) => p.evaluate(() => document.querySelector('[data-page]') ? 1 : 0)
const HOW = { 'never grew': [2040, 2040], 'never grew, longer': [3000, 3000], 'by 40 at the top': [2000, 2040], 'later at the top': [900, 3000], 'at its end': [900, 3000, 'end'], 'at 400': [2000, 2040, 400], 'resized while folded': [2040, 2040, 'resize'] }
const count = async (p, cdp, f) => { await frames(p, 6); await p.evaluate(() => { window.N = {}; window.E = [] }); const met = async () => cdp ? (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'LayoutCount').value : 0; const x = await met(); await f(); await frames(p, 4); return { ...(await p.evaluate(() => window.N)), layouts: cdp ? (await met()) - x : undefined, ends: await p.evaluate(() => E.reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {})) } }
for (const dpr of quick ? [1] : [Number(process.env.DPR ?? 1)]) for (const lay of ['window', 'pane']) for (const w of quick ? [380] : [379, 380, 340.25]) for (const size of ['md', 'lg']) { const refs = {}
  for (const [how, [from, to, at]] of Object.entries(HOW)) {
    const ctx = await b.newContext({ deviceScaleFactor: dpr, viewport: { height: 700, width: 520 } }); const p = await load(ctx, { body: from, k: 'page', key: 0, lay, size, w }, name === 'webkit' ? '::-webkit-scrollbar{width:15px}' : '')
    await p.evaluate(INIT); const cdp = name === 'chromium' ? await ctx.newCDPSession(p) : null; await cdp?.send('Performance.enable')
    const grow = async () => { await p.evaluate((to) => { document.querySelector('[data-body]').style.height = `${to}px` }, to); await p.waitForTimeout(250) }
    if (at === undefined) await grow()
    // Sixty frames, over the change of titles.
    const down = await count(p, cdp, () => p.evaluate(async () => { const e = document.querySelector('[data-page]') ?? document.scrollingElement; for (let i = 1; i <= 60; i++) { e.scrollTop = i * 4; await new Promise(requestAnimationFrame) } }))
    if (at === 'end') { await go(p, 9999); await p.waitForTimeout(150); await grow(); await go(p, 700) } else if (at === 400) { await go(p, 400); await p.waitForTimeout(150); await grow(); await go(p, 460) } else if (at === 'resize') { await p.evaluate(() => dispatchEvent(new Event('resize'))); await frames(p, 4) }
    const back = await count(p, cdp, async () => { for (let o = 240; o >= 60; o -= 10) await go(p, o) })
    await p.waitForTimeout(700); const S = await p.screenshot({ clip: { height: 200, width: 500, x: 0, y: 0 } }); 
    if (how.startsWith('never')) refs[to] = S; const F = refs[to]; const box = await p.evaluate(() => { const r = rect.call(document.querySelector('header h1')); return [r.left - 2, Math.max(0, r.top), r.width + 4, r.height] })
    await go(p, 0); await p.waitForTimeout(300); for (const o of [30, 60]) await go(p, o); await p.waitForTimeout(500); const T = await p.screenshot({ clip: { height: 200, width: 500, x: 0, y: 0 } })
    console.log('GROWN', tree, name, H, dpr, lay, w, size, `[${how}]`, `${scan(S, F).join('/')} px, ${aside(S, F, box, dpr)}; after its top ${scan(T, F).join('/')}`)
    if (dpr === 1) console.log('COUNT', tree, name, H, lay, w, size, `[${how}]`, 'down', JSON.stringify(down), 'back', JSON.stringify(back))
    await ctx.close() } }
await b.close() }
