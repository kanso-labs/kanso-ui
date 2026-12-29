/* oxlint-disable */
import { J, openPage } from './lib.mjs'
const E = process.argv[2]
const offs = [0, 8, 16, 24, 40, 56, 80, 96, 120, 40, 0]
const p = await openPage(E, { viewport: { width: 520, height: 700 } }, { headless: !!process.env.QUICK })
const read = async () => { const m = []; for (const o of offs) { await p.at(o); await p.page.waitForTimeout(60); m.push(await p.page.screenshot({ clip: { x: 0, y: 0, width: 500, height: 230 } })) } return m }
for (let round = 0; round < 1; round++) for (const w of [379, 380]) for (const from of [0, 40]) {
  const got = {}
  for (const impl of ['prev', 'new']) for (const how of ['untouched', 'locked', 'untouched again']) {
    await p.page.evaluate(() => { document.scrollingElement.scrollTop = 0 })
    await p.mount({ impl, win: 1, body: 2000, col: { inlineSize: w, marginInline: 'auto' }, props: { headline: 'Headline of the page', kicker: 'Kicker', subtitle: 'Supporting line', size: 'md' } }); await p.page.waitForTimeout(200); await p.at(from); await p.page.waitForTimeout(250)
    if (how === 'locked') await p.page.evaluate(async () => { const s = (n) => new Promise((r) => setTimeout(r, n)), h = document.documentElement, w = innerWidth - h.clientWidth; h.style.overflow = 'hidden'; document.body.style.paddingRight = w + 'px'; await s(150); h.style.overflow = ''; document.body.style.paddingRight = ''; await s(500) })
    got[impl + ' ' + how] = await read()
  }
  const base = got['prev untouched'], out = []
  for (const [k, m] of Object.entries(got)) { const d = []; for (const [i, x] of m.entries()) if (!x.equals(base[i])) { const q = await p.diff(x, base[i]); if (q.n) d.push([offs[i], q.n, q.max]) } out.push(`${k}: ${d.length ? J(d.slice(0, 4)) + d.length : 'same'}`) }
  console.log('LOCK', E, w, 'from', from, out.join(' | '))
}
await p.browser.close()
