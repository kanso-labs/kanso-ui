/* oxlint-disable */
import { J, openPage } from './lib.mjs'
const f = (p, n) => p.page.evaluate(async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }, n)
const put = async (p, q) => { await p.page.evaluate((q) => window.put(q), q); await f(p, 11) }
const run = async (name, css, viewport, changed = (q) => q) => {
  const p = await openPage('chromium', { viewport }, { headless: !!process.env.QUICK })
  await p.page.evaluate(() => { window.P = { k: 'plain', key: 0, lay: 'window' }; theirs() })
  if (css) await p.css('t', css)
  let head = 0, n = 0, key = 0; const rows = []
  for (const [w, dir] of [[379], [379.5], [380], [340.25], [379, 'rtl'], [380, 'rtl']]) for (const size of ['md', 'lg']) {
    const P = changed({ dir, k: 'one', lay: 'window', size, w }), k = ++key
    await put(p, { ...P, key: k }); await put(p, { ...P, panel: 61, key: k })
    const a = await p.page.screenshot(); const l = await p.page.evaluate(() => document.querySelector('header h1').getBoundingClientRect().left)
    await put(p, { ...P, panel: 61, key: ++key }); const b = await p.page.screenshot(); const d = await p.diff(a, b); n++; if (d.n) head++; rows.push([w, dir ?? '', l, d.n, d.max])
  }
  console.log('WHOSE', name, `differ ${head} of ${n}`, J(rows))
  await p.browser.close()
}
await run('their page in my document', '', { width: 540, height: 440 })
await run('and no transitions', '*{transition:none!important}', { width: 540, height: 440 })
await run('and geometricPrecision', 'body{text-rendering:geometricPrecision}', { width: 540, height: 440 })
await run('and antialiased', 'body{-webkit-font-smoothing:antialiased}', { width: 540, height: 440 })
