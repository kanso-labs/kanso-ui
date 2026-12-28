/* oxlint-disable */
import { J, openPage, part, r1 } from './lib.mjs'
const E = process.argv[2]
// How far a headline beside a wide slot stands from where main has it.
await part('hug at rest', async () => {
  for (const k of [1, 2, 3])
    for (const dir of ['ltr', 'rtl'])
      for (const headline of ['Item', 'Page', 'Settings']) {
        const p = await openPage(E, { deviceScaleFactor: k })
        const b = [],
          pos = []
        for (const impl of ['old', 'new']) {
          await p.mount({
            impl,
            dir,
            props: { leading: 'wide', trailing: null, headline },
          })
          b.push(await p.page.screenshot())
          const x = await p.rd()
          pos.push([x.hs, x.he])
        }
        const v = await p.vars()
        const best = await p.page.evaluate(
          async ([a, b, w]) => {
            const px = async (s) => {
              const i = new Image()
              i.src = 'data:image/png;base64,' + s
              await i.decode()
              const c = document.createElement('canvas')
              c.width = i.width
              c.height = i.height
              const x = c.getContext('2d')
              x.drawImage(i, 0, 0)
              return x.getImageData(0, 0, i.width, Math.min(i.height, w))
            }
            const A = await px(a),
              B = await px(b),
              out = []
            for (let d = -3; d <= 3; d++) {
              let n = 0,
                m = 0
              for (let y = 0; y < A.height; y++)
                for (let x = 4; x < A.width - 4; x++) {
                  const q = Math.abs(
                    A.data[(y * A.width + x) * 4] -
                      B.data[(y * A.width + x + d) * 4],
                  )
                  if (y > 60 * (A.width / 420)) {
                    n += q
                    m = Math.max(m, q)
                  }
                }
              out.push([d, n, m])
            }
            return out.sort((x, y) => x[1] - y[1]).slice(0, 2)
          },
          [b[0].toString('base64'), b[1].toString('base64'), 120 * k],
        )
        console.log(
          'HUGREST',
          E,
          k,
          dir,
          headline,
          v['--app-bar-hug'] ?? '-',
          'same',
          b[0].equals(b[1]),
          'by rects',
          J(pos.map((q) => q.map((z) => z.map(r1)))),
          'best shift in device px',
          J(best),
        )
        await p.browser.close()
      }
})
await part('length', async () => {
  const p = await openPage(E)
  for (const impl of ['old', 'new'])
    for (const o of [56, 64]) {
      await p.mount({ impl, props: { subtitle: 'Supporting line' } })
      console.log(
        'LENGTH',
        E,
        impl,
        o,
        J(
          await p.page.evaluate(async (o) => {
            const c = document.getElementById('content'),
              f = document.querySelector('header').offsetHeight,
              out = []
            for (const room of [2000, 90, 78, 70, 66, 90, 2000]) {
              c.style.blockSize = 400 - f + room + 'px'
              await frames2()
              await at(o)
              await frames2()
              const x = rd()
              out.push([
                room,
                Math.round(x.o),
                +x.op.toFixed(2),
                +x.cop.toFixed(2),
                x.hs.map(Math.round),
                vars()['--app-bar-travel'] ? 'travel' : 'fade',
              ])
            }
            return out
          }, o),
        ),
      )
    }
  await p.browser.close()
})
