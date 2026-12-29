/* oxlint-disable */
import playwright from 'playwright'
import { createRequire } from 'node:module'
const { PNG } = createRequire(import.meta.url)('pngjs')
const b = await playwright.chromium.launch({ headless: true })
const f = (p, n) => p.evaluate(async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }, n)
const put = async (p, q) => { await p.evaluate((q) => window.put(q), q); await f(p, 11) }
const run = async (name, where, prep) => {
  const ctx = await b.newContext({ viewport: { width: 540, height: 440 } }), p = await ctx.newPage()
  if (where === 'sb') { await p.addInitScript(() => { window.P = { k: 'plain', key: 0, lay: 'window' } }); await p.goto('http://localhost:6006/iframe.html?viewMode=story&id=navigation-rest--all&globals=theme:light'); await p.waitForSelector('header h1') }
  else { await p.goto('http://localhost:5199/probe.html'); await p.waitForFunction(() => window.ready); await p.evaluate(() => { window.P = { k: 'plain', key: 0, lay: 'window' }; theirs() }) }
  await p.waitForTimeout(700); if (prep) await p.evaluate(prep)
  const cdp = await ctx.newCDPSession(p); let layers = []; cdp.on('LayerTree.layerTreeDidChange', (e) => { if (e.layers) layers = e.layers }); await cdp.send('LayerTree.enable')
  const rows = []; let key = 0
  for (const w of [379, 380]) { const P = { k: 'one', lay: 'window', size: 'md', w }, k = ++key
    await put(p, { ...P, key: k }); await put(p, { ...P, panel: 61, key: k }); const a = PNG.sync.read(await p.screenshot())
    const an = await p.evaluate(() => document.querySelector('header h1').getAnimations().length)
    if (w === 380 && !prep) console.log(name, layers.filter((l) => l.drawsContent).map((l) => `${Math.round(l.offsetX * 10) / 10},${l.offsetY} ${l.width}x${l.height}${l.transform ? ' T' + l.transform.slice(12, 14).map((x) => Math.round(x * 100) / 100) : ''}`).join(' | '))
    await put(p, { ...P, panel: 61, key: ++key }); const c = PNG.sync.read(await p.screenshot())
    let d = 0; for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== c.data[i]) d++; rows.push([w, an, await p.evaluate(() => document.querySelector('header h1').getAnimations().length), d]) }
  console.log('DOC', name, JSON.stringify(rows)); await ctx.close()
}
await run('storybook', 'sb'); await run('mine', 'mine')
await run('storybook, html without lang and dir', 'sb', () => { document.documentElement.removeAttribute('lang'); document.documentElement.removeAttribute('dir') })
await run('mine, lang and dir', 'mine', () => { document.documentElement.lang = 'en-US'; document.documentElement.dir = 'ltr' })
await run('mine, 16px around', 'mine', () => { document.getElementById('root').style.padding = '16px' })
await run('mine, 16px around, surface', 'mine', () => { document.getElementById('root').style.cssText = 'padding:16px;background:#fafafa;min-height:100vh;box-sizing:border-box' })
await b.close()
