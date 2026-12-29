/* oxlint-disable */
// A page made too short to scroll, over and over: what the change of titles rests at.
import { J, openPage } from './lib.mjs'
const E = process.argv[2] ?? 'firefox', N = +(process.argv[3] ?? 40), clock = process.argv[4] !== 'clock'
const p = await openPage(E, { viewport: { width: 420, height: 700 } }, { headless: !process.env.HEADED })
if (clock) await p.css('clock', '*,*::before,*::after{transition:none!important}')
const tot = {}
for (const [size, pn, props] of [['lg', 'one', {}], ['lg', 'subtitle', { subtitle: 'Supporting line' }], ['md', 'one', {}], ['md', 'other words', { collapsedHeadline: 'Headline' }]])
  for (const from of [130, 400]) {
    const n = { prev: {}, new: {} }
    for (let i = 0; i < N; i++)
      for (const impl of i % 2 ? ['prev', 'new'] : ['new', 'prev']) {
        await p.page.evaluate(() => { document.scrollingElement.scrollTop = 0 })
        await p.mount({ impl, win: 1, body: 2000, col: { inlineSize: 379, marginInline: 'auto' }, props: { headline: 'Headline of the page', size, ...props } })
        await p.page.waitForTimeout(60)
        await p.at(from)
        const r = await p.page.evaluate(async ([late, how]) => {
          const painted = () => new Promise((r) => requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0) }))
          await painted()
          if (late) await new Promise((r) => setTimeout(r, late))
          const c = document.getElementById('content')
          const now = () => { const q = rd(); return `${Math.round(q.op * 100)}/${Math.round(q.cop * 100)}` }
          if (how === 1) await new Promise(requestAnimationFrame)
          c.style.blockSize = '300px'
          if (how === 2) c.offsetHeight
          if (how === 3) { const t = performance.now(); while (performance.now() - t < 40); }
          if (how === 4) now()
          const first = []
          for (let i = 0; i < 6; i++) { await painted(); if (how > 3) first.push(now()); if (how === 5) { const t = performance.now(); while (performance.now() - t < 25); } }
          return `how ${how}: ${now()}`
        }, [i % 13, i % 6])
        n[impl][r] = (n[impl][r] ?? 0) + 1
        ;(tot[impl] ??= {})[r] = (tot[impl][r] ?? 0) + 1
        if (+r.split(': ')[1].split('/')[0] < 50 && !n[impl].shot) { n[impl].shot = 1; await p.page.screenshot({ path: `probe-out/stuck-${E}-${impl}-${size}-${pn.replace(' ', '')}-${from}.png`, clip: { x: 0, y: 0, width: 420, height: 240 } }) }
      }
    console.log('STUCK', E, size, pn, from, J(n))
  }
console.log('STUCKSUM', E, J(tot))
await p.browser.close()
