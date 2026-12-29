/* oxlint-disable */
import { J, openPage } from './lib.mjs'
const E = process.argv[2] ?? 'firefox', N = +(process.argv[3] ?? 12), clock = process.argv[4] !== 'clock'
const p = await openPage(E, { viewport: { width: 420, height: 700 } }, { headless: !process.env.HEADED })
if (clock) await p.css('clock', '*,*::before,*::after{transition:none!important}')
for (const size of ['lg', 'md'])
  for (const [pn, props] of [['one', {}], ['subtitle', { subtitle: 'Supporting line' }]])
    for (const from of [70, 130, 400])
      for (const impl of ['old', 'last', 'prev', 'new']) {
        const n = {}
        let shot
        for (let i = 0; i < N; i++) {
          await p.page.evaluate(() => { document.scrollingElement.scrollTop = 0 })
          await p.mount({ impl, win: 1, body: 2000, col: { inlineSize: 379, marginInline: 'auto' }, props: { headline: 'Headline of the page', size, ...props } })
          await p.page.waitForTimeout(60)
          await p.at(from)
          const r = await p.page.evaluate(async () => {
            await new Promise(requestAnimationFrame)
            document.getElementById('content').style.blockSize = '300px'
            await frames2(); await frames2(); await new Promise((r) => setTimeout(r, 700))
            const q = rd(), h = document.querySelector('header h1')
            return [q.o, Math.round(q.op * 100), Math.round(q.cop * 100), J2()]
            function J2() { return getComputedStyle(h).getPropertyValue('--app-bar-swap-from') + '>' + getComputedStyle(h).getPropertyValue('--app-bar-swap-to') + ' ' + getComputedStyle(h).getPropertyValue('--app-bar-swap-pace') + ' ' + h.getAnimations().map((a) => a.animationName.slice(0, 5) + ':' + a.playState + ':' + a.timeline?.currentTime + ':' + a.currentTime + ':' + a.effect.getComputedTiming().progress).join(',') }
          })
          const k = r.join(' | ')
          n[k] = (n[k] ?? 0) + 1
          if (r[1] < 50 && !shot) { shot = 1; await p.page.screenshot({ path: `probe-out/stuck-${E}-${impl}-${size}-${pn}-${from}.png`, clip: { x: 0, y: 0, width: 420, height: 240 } }) }
        }
        console.log(E, size, pn, from, impl, J(n))
      }
await p.browser.close()
