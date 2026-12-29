/* oxlint-disable */
import playwright from 'playwright'
import { createRequire } from 'node:module'
const { PNG } = createRequire(import.meta.url)('pngjs')
const b = await playwright.chromium.launch({ headless: !!process.env.QUICK, ...(process.env.BARS && { ignoreDefaultArgs: ['--hide-scrollbars'] }) })
const f = (p, n) => p.evaluate(async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }, n)
const put = async (p, q) => { await p.evaluate((q) => window.put(q), q); await f(p, 11) }
const TRY = {}
for (let i = 0; i < 9; i++) TRY['without sheet ' + i] = 'JS:const s = document.querySelectorAll("style,link[rel=stylesheet]")[' + i + ']; window.gone = s ? (s.href ?? "") + s.id + " " + s.textContent.length + " " + s.textContent.slice(0, 260).replace(/\\s+/g, " ") : "none"; s?.remove()'
TRY['animations not reduced'] = ''
for (const [name, css] of Object.entries(TRY)) {
  const p = await (await b.newContext({ viewport: { width: 540, height: 440 } })).newPage()
  await p.addInitScript(() => { window.P = { k: 'plain', key: 0, lay: 'window' } })
  await p.goto('http://localhost:6006/iframe.html?viewMode=story&id=navigation-rest--all&globals=theme:light'); await p.waitForSelector('header h1', { timeout: 90000 }); await p.evaluate(() => document.fonts.ready.then(() => 0)); await p.waitForTimeout(700)
  if (css.startsWith('JS:')) await p.evaluate((c) => { new Function(c)() }, css.slice(3)); else if (css) await p.addStyleTag({ content: css })
  const rows = []; let key = 0, n = 0
  for (const [w, dir] of [[379], [380]]) {
    const P = { dir, k: 'one', lay: 'window', size: 'md', w }, k = ++key
    await put(p, { ...P, key: k }); const l0 = await p.evaluate(() => document.querySelector('header h1').getBoundingClientRect().left); await put(p, { ...P, panel: 61, key: k })
    const l = await p.evaluate(() => document.querySelector('header h1').getBoundingClientRect().left), a = PNG.sync.read(await p.screenshot())
    await put(p, { ...P, panel: 61, key: ++key }); const c = PNG.sync.read(await p.screenshot())
    let d = 0, m = 0; for (let i = 0; i < a.data.length; i += 4) { const e = Math.max(...[0, 1, 2].map((j) => Math.abs(a.data[i + j] - c.data[i + j]))); if (e) { d++; m = Math.max(m, e) } } if (d) n++
    rows.push([w, l0, l, d, m])
  }
  console.log('SBWHY', name, n, JSON.stringify(rows), await p.evaluate(() => window.gone))
  if (false) console.log(await p.evaluate(() => { const o = []; for (let e = document.querySelector('header h1'); e; e = e.parentElement) { const g = getComputedStyle(e); o.push([e.localName, e.id, e.className.slice(0, 20), g.backgroundColor, g.position, g.overflow, g.isolation, g.contain, g.textRendering, g.webkitFontSmoothing, g.fontKerning, g.colorScheme, g.willChange, g.transform].join(' ')) } return o.join('\n') }))
  await p.close()
}
await b.close()
