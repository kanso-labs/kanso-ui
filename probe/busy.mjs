/* oxlint-disable */
import { J, L1, openPage, OUT, part, r1, T2 } from './lib.mjs'
import fs from 'node:fs'
const E = 'chromium'
const only = process.argv[3]?.split(',')
const go = (n, f) => (!only || only.includes(n) ? part(n, f) : undefined)
const SUB = { subtitle: 'Supporting line' }
const redOf = (p, all) =>
  p.page.evaluate(async (all) => {
    const out = []
    for (const b of all) {
      const i = new Image()
      i.src = 'data:image/png;base64,' + b
      await i.decode()
      const c = document.createElement('canvas')
      c.width = i.width
      c.height = i.height
      const x = c.getContext('2d')
      x.drawImage(i, 0, 0)
      const d = x.getImageData(0, 0, i.width, 200).data
      let top = 1e9,
        foot = -1,
        left = 1e9,
        right = -1,
        s = 0
      for (let q = 0; q < d.length; q += 4) {
        const r = d[q] - (d[q + 1] + d[q + 2]) / 2
        if (r > 90) {
          s += r
          const y = Math.floor(q / 4 / i.width),
            z = (q / 4) % i.width
          top = Math.min(top, y)
          foot = Math.max(foot, y)
          left = Math.min(left, z)
          right = Math.max(right, z)
        }
      }
      out.push([Math.round(s / 1000), left, top, right, foot])
    }
    return out
  }, all)
const film = async (p, act, wait) => {
  const cdp = await p.ctx.newCDPSession(p.page)
  const got = []
  cdp.on('Page.screencastFrame', (e) => {
    got.push([e.metadata.scrollOffsetY, e.data, e.metadata.timestamp])
    cdp
      .send('Page.screencastFrameAck', { sessionId: e.sessionId })
      .catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
  await act(cdp)
  await p.page.waitForTimeout(wait)
  await cdp.send('Page.stopScreencast')
  await cdp.detach()
  return got
}
const block = (p, ms) =>
  p.page.evaluate((ms) => {
    setTimeout(() => {
      const t = performance.now()
      while (performance.now() - t < ms);
    }, 30)
  }, ms)
const RED = 'header h1,header [inert]>:first-child{color:#f00!important}'

// The page is scrolled while its main thread is at work, as a list that renders rows has it.
await go('busy', async () => {
  for (const [name, w, props] of [
    ['whole', 420, { headline: L1, ...SUB }],
    ['half', 421, { headline: L1, ...SUB }],
    ['whole lg', 420, { size: 'lg', headline: 'Headline one', ...SUB }],
    ['whole two lines', 420, { headline: T2, ...SUB }],
  ])
    for (const [way, from, turn] of [
      ['down', 0, 14],
      ['up', 110, -14],
    ]) {
      const cells = []
      for (const impl of ['last', 'prev', 'new']) {
        const p = await openPage(E, { viewport: { width: w, height: 600 } })
        await p.mount({
          impl,
          win: 1,
          w: 400,
          around: { inlineSize: 400, marginInline: 'auto' },
          props,
        })
        await p.css('red', RED)
        await p.at(from)
        await p.page.waitForTimeout(250)
        await p.page.mouse.move(200, 400)
        const got = await film(
          p,
          async (cdp) => {
            await block(p, 500)
            await new Promise((r) => setTimeout(r, 90))
            for (let i = 0; i < 8; i++) {
              cdp
                .send('Input.dispatchMouseEvent', {
                  type: 'mouseWheel',
                  x: 200,
                  y: 400,
                  deltaX: 0,
                  deltaY: turn,
                })
                .catch(() => {})
              await new Promise((r) => setTimeout(r, 32))
            }
          },
          900,
        )
        const is = await redOf(
          p,
          got.map((g) => g[1]),
        )
        const t0 = got[0]?.[2]
        console.log(
          'BUSY',
          name,
          way,
          impl,
          '[ms, offset, red, left, top, right, foot]',
          J(
            is.map((q, i) =>
              [
                Math.round((got[i][2] - t0) * 1000),
                Math.round(got[i][0]),
                ...q,
              ].join(' '),
            ),
          ),
        )
        const pick = got
          .map((g, i) => [i, g])
          .filter(
            ([i]) =>
              i % Math.max(1, Math.ceil(got.length / 10)) === 0 ||
              i === got.length - 1,
          )
          .slice(0, 11)
        for (const [i, g] of pick)
          cells.push([
            `${impl} ${Math.round((g[2] - t0) * 1000)}ms at ${Math.round(g[0])}`,
            Buffer.from(g[1], 'base64'),
          ])
        while (cells.length % 11)
          cells.push(['', Buffer.from(got[0][1], 'base64')])
        await p.browser.close()
      }
      const p = await openPage(E)
      await p.sheet(`busy-${name.replace(/ /g, '-')}-${way}`, cells, 210, 11)
      await p.browser.close()
    }
})

// The first frames under a finger, which moves the page a few pixels at a time.
await go('touch', async () => {
  for (const [name, w] of [
    ['whole', 412],
    ['half', 411],
  ])
    for (const impl of ['prev', 'new'])
      for (const v of [2, 6, 14]) {
        const p = await openPage(E, {
          viewport: { width: w, height: 700 },
          hasTouch: true,
          isMobile: true,
          deviceScaleFactor: 1,
        })
        await p.mount({
          impl,
          win: 1,
          around: { inlineSize: 380, marginInline: 'auto' },
          props: { headline: L1, ...SUB },
        })
        await p.css('red', RED)
        const table = []
        for (let o = 0; o <= 100; o++) {
          await p.at(o)
          table.push((await p.page.screenshot()).toString('base64'))
        }
        const want = await redOf(p, table)
        const rows = []
        for (let i = 0; i < 4; i++) {
          await p.at(0)
          await p.page.waitForTimeout(300)
          const got = await film(
            p,
            async (cdp) => {
              await cdp.send('Input.dispatchTouchEvent', {
                type: 'touchStart',
                touchPoints: [{ x: 200, y: 500 }],
              })
              for (let k = 1; k * v < 90; k++) {
                cdp
                  .send('Input.dispatchTouchEvent', {
                    type: 'touchMove',
                    touchPoints: [{ x: 200, y: 500 - k * v }],
                  })
                  .catch(() => {})
                await new Promise((r) => setTimeout(r, 16))
              }
            },
            60,
          )
          const cdp = await p.ctx.newCDPSession(p.page)
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
          })
          const is = await redOf(
            p,
            got.map((g) => g[1]),
          )
          rows.push(
            is
              .map((q, j) => {
                const o = got[j][0]
                let best = 1e9
                for (
                  let c = Math.max(0, Math.floor(o - 1));
                  c <= Math.min(100, Math.ceil(o + 1));
                  c++
                )
                  best = Math.min(
                    best,
                    Math.max(
                      ...q.slice(1).map((z, m) => Math.abs(z - want[c][m + 1])),
                    ),
                  )
                return [Math.round(o * 10) / 10, best]
              })
              .filter((q) => q[1] > 1),
          )
          await p.page.waitForTimeout(700)
        }
        console.log(
          'TOUCH',
          name,
          impl,
          'moves',
          v,
          'px each; frames over a pixel off [offset, off by]',
          J(rows),
        )
        await p.browser.close()
      }
})

// Under the label's clock, with no subtitle: every frame.
await go('labelbare', async () => {
  const p = await openPage(E)
  for (const impl of ['last', 'prev', 'new'])
    for (const [w, headline] of [
      [340, L1],
      [390, L1],
      [340, 'Headline'],
    ])
      for (const seq of [[70], [70, 0], [60, 10, 65, 300], [66]]) {
        await p.mount({ impl, w, props: { headline, trailing: 'add' } })
        await p.page.waitForTimeout(200)
        const r = await p.page.evaluate(async (seq) => {
          const s = document.getElementById('scroller')
          const out = []
          let go = true
          const t = performance.now()
          const f = (async () => {
            while (go) {
              await new Promise(requestAnimationFrame)
              const x = rd(),
                v = vars()
              const b = [...document.querySelectorAll('header button')]
                .at(-1)
                .getBoundingClientRect()
              out.push([
                Math.round(performance.now() - t),
                s.scrollTop,
                +x.op.toFixed(2),
                +x.cop.toFixed(2),
                Math.round(b.width),
                Math.round(x.roomEnd - x.roomStart),
                v['--app-bar-swap-from'],
                v['--app-bar-swap-to'],
              ])
            }
          })()
          for (const o of seq) {
            s.scrollTop = o
            await new Promise((r) => setTimeout(r, 500))
          }
          await new Promise((r) => setTimeout(r, 500))
          go = false
          await f
          return out
        }, seq)
        const both = r.filter((x) => Math.min(x[2], x[3]) > 0.01)
        console.log(
          'LABELBARE',
          impl,
          w,
          headline,
          seq.join('>'),
          'both in',
          both.length,
          'of',
          r.length,
          J(both.slice(0, 14).map((x) => x.join(' '))),
        )
      }
  await p.browser.close()
})
console.log('END BUSY')
