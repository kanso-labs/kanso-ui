// How much the bar's own ResizeObserver watches, how often it answers and what is read, by what the page does.
import { frames, launch, story } from './lib.mjs'
const [tree, name] = process.argv.slice(2); const b = await launch(name)
const css = name === 'webkit' ? '::-webkit-scrollbar{width:15px}' : ''
for (const k of ['plain', 'fade']) for (const lay of ['window', 'pane']) for (const deep of [0, 30]) { const ctx = await b.newContext({ viewport: { height: 440, width: 540 } }); const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 160)))
  await p.addInitScript(([P, css]) => { window.P = P; window.N = {}; const up = (n) => { N[n] = (N[n] ?? 0) + 1 }; window.ros = []
    const R = ResizeObserver; window.ResizeObserver = class { constructor(cb) { this.on = new Map(); this.r = new R((e, o) => { if ([...this.on.keys()].some((x) => x.localName === 'header')) { up('callbacks'); N.entries = (N.entries ?? 0) + e.length } cb(e, o) }); ros.push(this) } observe(e, o) { this.on.set(e, 1); this.r.observe(e, o) } unobserve(e) { this.on.delete(e); this.r.unobserve(e) } disconnect() { this.on.clear(); this.r.disconnect() } }
    const g = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { up('rects'); return g.call(this) }; const c = getComputedStyle; window.getComputedStyle = (...a) => { up('styles'); return c(...a) }
    for (const q of ['clientWidth', 'scrollHeight']) { const d = Object.getOwnPropertyDescriptor(Element.prototype, q); Object.defineProperty(Element.prototype, q, { ...d, get() { up(q); return d.get.call(this) } }) }
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `*{transition:none!important}${css}`; document.head.append(s) }) }, [{ deep, k, key: 1, lay, w: 380 }, css])
  await p.goto(story); await p.waitForSelector('header h1', { timeout: 90000 }); await p.evaluate(() => document.fonts.ready.then(() => 0)); await p.waitForTimeout(900)
  const w = await p.evaluate(() => { const o = ros.filter((r) => [...r.on.keys()].some((x) => x.localName === 'header')); return o.map((r) => `${r.on.size} watched, ${[...r.on.keys()].filter((e) => e.localName !== 'header' && e.contains(document.querySelector('header'))).length} around`).join('; ') })
  const cdp = name === 'chromium' ? await ctx.newCDPSession(p) : null; await cdp?.send('Performance.enable'); const met = async () => cdp ? Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.filter((m) => /LayoutCount|RecalcStyleCount/.test(m.name)).map((m) => [m.name, m.value])) : {}
  console.log('WATCH', tree, name, k, lay, 'deep', deep, w)
  const phase = async (what, f) => { await frames(p, 6); await p.evaluate(() => { window.N = {} }); const a = await met(); await f(); await frames(p, 4); const N = await p.evaluate(() => ({ ...window.N })), z = await met(); for (const m in z) N[m] = z[m] - a[m]; console.log('COST', tree, name, k, lay, deep, what, JSON.stringify(N)) }
  const each = (n, body) => p.evaluate(async ([n, body]) => { const f = new Function('i', body); for (let i = 0; i < n; i++) { f(i); await new Promise(requestAnimationFrame) } }, [n, body])
  await phase('60 growths', () => each(60, "document.querySelector('[data-body]').style.height = 2000 + (i + 1) * 20 + 'px'"))
  await phase('60 scroll frames', () => each(60, "(document.querySelector('[data-page]') ?? document.scrollingElement).scrollTop = i"))
  await phase('back to the top', () => each(1, "(document.querySelector('[data-page]') ?? document.scrollingElement).scrollTop = 0"))
  await phase('a margin once', () => each(1, "document.querySelector('[data-hold]').style.marginInlineEnd = '15px'"))
  await phase('30 frames of a slide', () => each(30, "document.querySelector('[data-hold]').style.marginInlineEnd = 15 + i + 'px'"))
  await phase('30 styles around it', () => each(30, "document.querySelector('[data-hold]').style.setProperty('--x', i)"))
  await phase('a scrollbar goes', () => each(1, "document.querySelector('[data-body]').style.height = '20px'"))
  await phase('10 sizes of the window', async () => { for (let i = 1; i <= 10; i++) { await p.setViewportSize({ height: 440, width: 540 + i * 3 }); await frames(p, 2) } })
  await phase('nothing', () => frames(p, 60)); await ctx.close() }
await b.close()
