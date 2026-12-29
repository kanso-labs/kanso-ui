/* oxlint-disable */
import { J, openPage } from './lib.mjs'
const E = process.argv[2]
const p = await openPage(E, { viewport: { width: 520, height: 700 } }, { headless: !!process.env.QUICK })
await p.css('s', '#around.moves{transition:transform 300ms}#around.small{transform:scale(.95)}')
for (const where of ['window', 'pane']) {
  const im = []
  for (const impl of ['prev', 'new', 'calm']) {
    await p.page.evaluate(() => { document.scrollingElement.scrollTop = 0 })
    await p.mount({ impl, body: 2000, col: { inlineSize: 379, marginInline: 'auto' }, ...(where === 'window' ? { win: 1 } : { w: 520, h: 600 }), props: { headline: 'Headline of the page', kicker: 'Kicker', subtitle: 'Supporting line', size: 'md' } })
    await p.page.waitForTimeout(200)
    await p.page.evaluate(async () => { const a = document.getElementById('around'), s = (n) => new Promise((r) => setTimeout(r, n)); a.classList.add('moves'); await frames2(); a.classList.add('small'); await s(450); a.classList.remove('small'); await s(500) })
    for (const o of [0, 32, 48, 72, 96, 120, 200, 72, 0]) { await p.at(o); await p.page.waitForTimeout(80); const s = await p.page.screenshot({ clip: { x: 0, y: 0, width: 520, height: 180 } }); im.push([`${impl} ${o}`, s]); if (impl !== 'prev') { const d = await p.diff(s, im.find(([n]) => n === `prev ${o}`)[1]); console.log('SEEN', E, where, impl, o, d.n, d.max) } }
    console.log(E, where, impl, 'handover', await p.page.evaluate(() => document.querySelector('header').style.getPropertyValue('--app-bar-handover-from')))
  }
  await p.sheet(`seen-${E}-${where}`, im.filter((x, i) => [2, 3, 4, 5].includes(i % 9)), 520, 4)
}
await p.browser.close()
