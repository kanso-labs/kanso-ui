/* oxlint-disable */
// A window on a screen, filmed at 60 frames a second: what is shown while the
// main thread is at work, and as a page starts to scroll.
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import { J, L1, openPage, OUT, r1, T2 } from './lib.mjs'
const SUB = { subtitle: 'Supporting line' }
const RED =
  'header h1,header [inert]>:first-child{color:#f00!important}#content{border-block-start:4px solid #00f}'
const H = 300
const film = async (box, ms, act) => {
  const file = OUT + 'f.rgb'
  const f = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'x11grab',
      '-draw_mouse',
      '0',
      '-framerate',
      '60',
      '-video_size',
      `${box.w}x${H}`,
      '-i',
      `${process.env.DISPLAY}+${box.x},${box.y}`,
      '-t',
      String(ms / 1000),
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      file,
    ],
    { stdio: 'inherit' },
  )
  const over = new Promise((r) => f.on('exit', r))
  await new Promise((r) => setTimeout(r, 350))
  await act()
  await over
  const b = fs.readFileSync(file)
  const n = box.w * H * 3
  const out = []
  for (let i = 0; i + n <= b.length; i += n) {
    let s = 0,
      l = 1e9,
      t = 1e9,
      rr = -1,
      ft = -1,
      blue = -1
    for (let q = 0; q < n; q += 3) {
      const R = b[i + q],
        G = b[i + q + 1],
        B = b[i + q + 2]
      const y = Math.floor(q / 3 / box.w),
        x = (q / 3) % box.w
      if (R - (G + B) / 2 > 90) {
        s += R - (G + B) / 2
        l = Math.min(l, x)
        t = Math.min(t, y)
        rr = Math.max(rr, x)
        ft = Math.max(ft, y)
      }
      if (blue < 0 && x === 60 && B > 200 && R < 90 && G < 90) blue = y
    }
    out.push({
      red: Math.round(s / 1000),
      l,
      t,
      r: rr,
      f: ft,
      blue,
      at: i,
      buf: b.subarray(i, i + n),
    })
  }
  return out
}
const png = (p, f, w) =>
  p.page
    .evaluate(
      async ([b, w, h]) => {
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const x = c.getContext('2d'),
          d = x.createImageData(w, h),
          s = atob(b)
        for (let i = 0, j = 0; i < s.length; i += 3, j += 4) {
          d.data[j] = s.charCodeAt(i)
          d.data[j + 1] = s.charCodeAt(i + 1)
          d.data[j + 2] = s.charCodeAt(i + 2)
          d.data[j + 3] = 255
        }
        x.putImageData(d, 0, 0)
        return c.toDataURL('image/png').split(',')[1]
      },
      [f.buf.toString('base64'), w, H],
    )
    .then((s) => Buffer.from(s, 'base64'))
for (const [name, w, props] of [
  ['whole', 420, { headline: L1, ...SUB }],
  ['half', 421, { headline: L1, ...SUB }],
  ['two', 420, { headline: T2, ...SUB }],
])
  for (const [way, from, turn] of [
    ['down', 0, 20],
    ['up', 130, -20],
  ])
    for (const ms of [0, 400]) {
      const cells = []
      for (const impl of ['last', 'new']) {
        const p = await openPage(
          'chromium',
          { viewport: null },
          { headless: false, args: ['--window-position=0,0', '--window-size=500,800', '--hide-scrollbars'] },
        )
        await p.mount({
          impl,
          win: 1,
          around: { inlineSize: w, marginInline: 'auto' },
          props,
        })
        await p.css('red', RED)
        await p.at(from)
        await p.page.mouse.move(200, 400)
        await p.page.waitForTimeout(500)
        await p.page.bringToFront()
        await p.page.evaluate(() => {
          const d = document.createElement('div')
          d.id = 'mark'
          d.style.cssText = 'position:fixed;inset:0;background:#f0f;z-index:99999'
          document.body.append(d)
        })
        await p.page.waitForTimeout(400)
        const shot = execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'x11grab', '-draw_mouse', '0', '-video_size', '600x900', '-i', process.env.DISPLAY, '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], { maxBuffer: 1e8 })
        let x0 = 1e9, y0 = 1e9
        for (let q = 0; q < 600 * 900; q++)
          if (shot[q * 3] > 240 && shot[q * 3 + 1] < 15 && shot[q * 3 + 2] > 240) { x0 = Math.min(x0, q % 600); y0 = Math.min(y0, Math.floor(q / 600)) }
        const box = await p.page.evaluate(() => {
          document.getElementById('mark').remove()
          return { w: 480, inner: innerWidth, left: document.querySelector('h1').getBoundingClientRect().left, k: devicePixelRatio, start: getComputedStyle(document.querySelector('h1')).animationName }
        })
        box.x = x0
        box.y = y0
        if (x0 > 600) { console.log('NOPAGE', p.ctx.pages().length); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'x11grab', '-video_size', '600x900', '-i', process.env.DISPLAY, '-frames:v', '1', OUT + 'nopage.png']); process.exit(1) }
        await p.page.waitForTimeout(300)
        const cdp = await p.ctx.newCDPSession(p.page)
        const got = await film(box, 1900, async () => {
          if (ms)
            await p.page.evaluate((ms) => {
              setTimeout(() => {
                const t = performance.now()
                while (performance.now() - t < ms);
              }, 20)
            }, ms)
          await new Promise((r) => setTimeout(r, 40))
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
            await new Promise((r) => setTimeout(r, 33))
          }
        })
        const rows = []
        let last
        got.forEach((g, i) => {
          const k = [g.blue, g.red, g.l, g.t, g.r, g.f].join(' ')
          if (k !== last) rows.push([Math.round((i * 1000) / 60), k, g])
          last = k
        })
        console.log(
          'FILM',
          name,
          way,
          'main thread at work for',
          ms,
          impl,
          J(box),
          'frames',
          got.length,
          '[ms | edge of the page, red, left, top, right, foot]',
          J(rows.map((r) => r[0] + '|' + r[1])),
        )
        const step = Math.max(1, Math.ceil(rows.length / 11))
        const pick = rows.filter((_, i) => i % step === 0).slice(0, 11)
        for (const r of pick)
          cells.push([`${impl} ${r[0]}ms`, await png(p, r[2], box.w)])
        while (cells.length % 11) cells.push(['', await png(p, got[0], box.w)])
        await p.browser.close()
      }
      const p = await openPage('chromium')
      await p.sheet(`film-${name}-${way}-${ms}`, cells, 200, 11)
      await p.browser.close()
    }
fs.unlinkSync(OUT + 'f.rgb')
console.log('END FILM')
