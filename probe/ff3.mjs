/* oxlint-disable */
// The same, for one bar, by how long after a frame the page is made short, with the order of what happens.
import { J, openPage } from './lib.mjs'
const [, , E = 'firefox', N = '10', IM = 'prev,new,nowait', SZ = 'lg', LATE = '0,2,4,6,8,10,12,14,16'] = process.argv
const HE = process.env.TWO ? 'A headline that needs two lines' : 'Headline of the page', FROM = +(process.env.FROM ?? 130)
const p = await openPage(E, { viewport: { width: 420, height: 700 } }, { headless: !process.env.HEADED })
const tot = {}, orders = {}
for (const late of LATE.split(',').map(Number)) {
  const n = {}
  for (let i = 0; i < +N; i++)
    for (const impl of IM.split(',')) {
      await p.page.evaluate(() => { document.scrollingElement.scrollTop = 0 })
      await p.mount({ impl, win: 1, body: 2000, col: { inlineSize: 379, marginInline: 'auto' }, props: { headline: HE, size: SZ } })
      await p.page.waitForTimeout(60)
      await p.at(FROM)
      const [r, o] = await p.page.evaluate(async (late) => {
        const painted = () => new Promise((r) => requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0) }))
        const log = [], bar = document.querySelector('header'), h = bar.querySelector('h1')
        await painted()
        if (late) await new Promise((r) => setTimeout(r, late))
        const on = () => log.push('scroll')
        document.addEventListener('scroll', on, { capture: true })
        const m = new MutationObserver(() => log.push('measured')); m.observe(bar, { attributeFilter: ['style'] })
        const ro = new ResizeObserver(() => log.push('resized')); ro.observe(document.documentElement)
        log.length = 0
        document.getElementById('content').style.blockSize = '300px'
        for (let i = 0; i < 8; i++) { log.push('|'); await painted() }
        document.removeEventListener('scroll', on, { capture: true }); m.disconnect(); ro.disconnect()
        const q = rd()
        return [`${Math.round(q.op * 100)}/${Math.round(q.cop * 100)}`, log.join(' ').replace(/( \|)+$/, '')]
      }, late)
      if (+r.split('/')[0] < 50 && !(tot[impl]?.[r])) await p.page.screenshot({ path: `probe-out/left-${E}-${impl}-${SZ}-${HE.length}.png`, clip: { x: 0, y: 0, width: 420, height: 240 } })
      ;(n[impl] ??= {})[r] = (n[impl][r] ?? 0) + 1
      ;(tot[impl] ??= {})[r] = (tot[impl][r] ?? 0) + 1
      const k = `${impl} ${r} by ${o}`; orders[k] = (orders[k] ?? 0) + 1
    }
  console.log('LATE', E, SZ, late, J(n))
}
console.log('LATESUM', E, SZ, HE, FROM, J(tot))
for (const [k, v] of Object.entries(orders)) console.log('ORDER', v, k)
await p.browser.close()
