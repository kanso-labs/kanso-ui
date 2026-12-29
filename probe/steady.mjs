// What never comes to rest: whether a width is answered, how soon, and what it costs.
import { createRequire } from 'node:module'
import { frames, go, launch, load } from './lib.mjs'
const { PNG } = createRequire(import.meta.url)('pngjs')
const [tree, name] = process.argv.slice(2); const b = await launch(name); console.log(name, b.version()); const H = '[data-hold]'
const differ = (a, f) => { const A = PNG.sync.read(a), F = PNG.sync.read(f); let d = 0, m = 0; for (let y = 0; y < 200; y++) for (let x = 0; x < 520; x++) { const j = (y * 540 + x) * 4, e = Math.max(...[0, 1, 2].map((c) => Math.abs(A.data[j + c] - F.data[j + c]))); if (e) { d++; m = Math.max(m, e) } } return `${d}/${m}` }
const setup = async (P, css) => { const ctx = await b.newContext({ viewport: { height: 440, width: 540 } }); const p = await load(ctx, { ...P, key: 0 }, (name === 'webkit' ? '::-webkit-scrollbar{width:15px}' : '') + css)
  await p.evaluate(() => { window.M = 0; window.R = 0; window.A = 0; const f = CSSStyleDeclaration.prototype.removeProperty; CSSStyleDeclaration.prototype.removeProperty = function (n) { if (n === '--app-bar-slots') window.M++; return f.call(this, n) }; const g = Element.prototype.getBoundingClientRect; window.rect = g; Element.prototype.getBoundingClientRect = function () { window.A++; if (this.localName === 'header') window.R++; return g.call(this) }
    const ga = Element.prototype.getAnimations; window.G = 0; Element.prototype.getAnimations = function (...a) { window.G++; return ga.apply(this, a) }
    window.nums = () => { const s = document.querySelector('header').style; return JSON.stringify(Array.from(s).filter((n) => n.startsWith('--app-bar-')).sort().map((n) => [n, s.getPropertyValue(n)])) }; window.moves = () => getComputedStyle(document.querySelector('header h1')).animationName.split(', ').filter((n) => n !== 'none').length })
  return [ctx, p] }
const act = (p, what, ms) => p.evaluate(async ([what, ms]) => { M = 0; R = 0; const e = document.querySelector('[data-hold]'); const was = nums(), t0 = performance.now(); let at = -1; if (what === 'scrollbar') document.querySelector('[data-body]').style.height = '2000px'; else if (what === 'panel') window.put({ ...window.P, panel: 61 }); else if (what === 'margin') e.style.marginInlineEnd = '15px'; while (performance.now() - t0 < ms) { await new Promise(requestAnimationFrame); await new Promise((r) => setTimeout(r)); if (window.each) each(); if (at < 0 && M > 0) at = Math.round(performance.now() - t0) } return `answered after ${at}ms, full ${M}, asked ${R}, moves ${moves()}` }, [what, ms])

// Moved by script for three seconds and back where it began, and then a property written on it each 50ms.
for (const lay of ['window', 'pane']) for (const w of [380, 379]) for (const what of ['scrollbar', 'panel']) for (const i of [1, 2, 3]) {
  const P = { body: what === 'scrollbar' ? 20 : 2000, k: 'one', lay, size: 'md', w }; const [ctx, p] = await setup(P, '')
  await p.evaluate(async () => { const e = document.querySelector('[data-hold]'), t0 = performance.now(); let i = 0; while (performance.now() - t0 < 3000) { e.style.transform = `translateY(${10 + (++i % 40)}px)`; await new Promise(requestAnimationFrame) } e.style.transform = 'translateY(0px)'; window.D = M; let n = 0; setInterval(() => { e.style.setProperty('--n', ++n) }, 50) })
  await p.waitForTimeout(500 + 40 * i); const r = await act(p, what, 3000); const n = await p.evaluate(() => nums()), S = await p.screenshot()
  await p.evaluate(() => dispatchEvent(new Event('resize'))); await frames(p, 4); console.log('STEADY', tree, name, lay, w, what, i, `${await p.evaluate(() => D)} full on its way;`, r, `fresh moves ${await p.evaluate(() => moves())}`, (await p.evaluate(() => nums())) === n ? 'SAME' : 'NOT FRESH', `px ${differ(S, await p.screenshot())}`); await ctx.close() }
await b.close()
