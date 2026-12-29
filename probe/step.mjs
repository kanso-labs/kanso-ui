/* oxlint-disable */
import { J, L1, openPage, OUT, part, r1, T2, T3 } from './lib.mjs'
const landing = (v) => Math.max(parseFloat(v['--app-bar-swap-from']) || 0, parseFloat(v['--app-bar-dock-from']) || 0)
const E = process.argv[2]
const only = process.argv[3]?.split(',')
const go = (n, f) => (!only || only.includes(n) ? part(n, f) : undefined)
const SUB = { subtitle: 'Supporting line' }
const LONG = 'A headline of more than one line'
const three = { trailing: 'three' }
const f1 = (v, k) => parseFloat(v[`--app-bar-${k}`])
const LAYOUTS = {
  md: {},
  lg: { props: { size: 'lg' } },
  sub: { props: SUB },
  subLg: { props: { size: 'lg', ...SUB } },
  kicker: { props: { kicker: 'Kicker', ...SUB } },
  line: { props: { headline: L1, ...SUB } },
  rtl: { dir: 'rtl', props: SUB },
  narrow: { w: 320, props: SUB },
  icon: { props: { headline: 'icon', ...SUB } },
  bold: { props: { headline: 'boldlong' } },
  long: { w: 320, props: { ...three, headline: LONG } },
  longLg: { w: 320, props: { ...three, size: 'lg', headline: L1 } },
  tall80: { props: { trailing: 'tall80', ...SUB } },
  odd: { w: 389.5, props: SUB },
  before: { before: 37.5, props: SUB },
  zoom: { w: 210, h: 200, around: { zoom: 2 }, props: SUB },
  window: { win: 1, props: SUB },
  two: { w: 320, props: { headline: T2, ...SUB } },
  three: { w: 320, props: { ...three, headline: T3, ...SUB } },
  short80: { short: 80, props: SUB },
}
const place = async (p, impl, s) => {
  const { short, ...rest } = s
  await p.mount({ impl, ...rest })
  if (short) {
    const f = await p.page.evaluate(
      () => document.querySelector('header').offsetHeight,
    )
    await p.mount({ impl, ...rest, body: 400 - f + short })
  }
}
// The ink in the title's line, against the paper beside it.
const inkOf = (p, shot, k) =>
  p.page.evaluate(
    async ([b, k]) => {
      const i = new Image()
      i.src = 'data:image/png;base64,' + b
      await i.decode()
      const c = document.createElement('canvas')
      c.width = i.width
      c.height = i.height
      const x = c.getContext('2d')
      x.drawImage(i, 0, 0)
      const d = x.getImageData(0, 0, i.width, i.height).data
      let s = 0
      for (let q = 0; q < d.length; q += 4)
        s +=
          Math.abs(d[q] - d[0]) +
          Math.abs(d[q + 1] - d[1]) +
          Math.abs(d[q + 2] - d[2])
      return s
    },
    [shot.toString('base64'), k],
  )

// 1. Any offset with both titles, or with neither; and where the headline is.
await go('step', async () => {
  for (const k of [1, 2, 1.5]) {
    const p = await openPage(E, { deviceScaleFactor: k })
    for (const [name, s] of Object.entries(LAYOUTS))
      for (const impl of k === 1 ? ['prev', 'new'] : ['new']) {
        await place(p, impl, s)
        const v = await p.vars()
        const r = await p.page.evaluate(
          async ([swap, end]) => {
            const out = { both: [], neither: [], sum: 0, back: 0, sub: null }
            const seen = {}
            const put = (o, x, way) => {
              const m = Math.min(x.op, x.cop),
                n = Math.max(x.op, x.cop)
              if (m > 0.005)
                out.both.push([way, x.o, +x.op.toFixed(2), +x.cop.toFixed(2)])
              if (n < 0.995)
                out.neither.push([
                  way,
                  x.o,
                  +x.op.toFixed(2),
                  +x.cop.toFixed(2),
                ])
              out.sum = Math.max(out.sum, Math.abs(x.op + x.cop - 1))
            }
            const offs = []
            for (let o = 0; o <= end + 10; o++) offs.push(o)
            for (let o = swap - 2; o <= swap + 2; o += 0.125) offs.push(o)
            offs.push(swap)
            offs.sort((a, b) => a - b)
            let first
            for (const o of offs) {
              await at(o)
              const x = rd()
              put(o, x, 'down')
              seen[o] = [x.op, x.cop, x.small]
              if (x.cop > 0.99 && first === undefined) {
                first = [
                  x.o,
                  x.cs &&
                    [x.hs[0] - x.cs[0], x.hs[1] - x.cs[1]].map(
                      (q) => +q.toFixed(2),
                    ),
                  x.small,
                ]
              }
            }
            for (const o of offs.reverse()) {
              await at(o)
              const x = rd()
              put(o, x, 'up')
              const q = seen[o]
              out.back = Math.max(
                out.back,
                Math.abs(q[0] - x.op),
                Math.abs(q[1] - x.cop),
                Math.abs((q[2] ?? 0) - (x.small ?? 0)),
              )
            }
            // Resting there for a while.
            await at(swap)
            await new Promise((r) => setTimeout(r, 700))
            const x = rd()
            return { ...out, first, rest: [x.o, x.op, x.cop, x.small] }
          },
          [
            landing(v) || 40,
            f1(v, 'rule-to') || 130,
          ],
        )
        const g = (a) =>
          a.length
            ? `${a.length} ${J(a.length > 5 ? [...a.slice(0, 3), '…', ...a.slice(-2)] : a)}`
            : 'none'
        console.log(
          'STEP',
          E,
          k,
          name,
          impl,
          v['--app-bar-travel'] ? 'travels' : 'fades',
          'swap',
          v['--app-bar-swap-from'],
          v['--app-bar-swap-to'],
          'dock',
          v['--app-bar-dock-from'],
          '| both',
          g(r.both),
          '| neither',
          g(r.neither),
          '| off one by',
          r1(r.sum),
          '| title first whole at, headline from it by, subtitle',
          J(r.first),
          '| way back differs',
          r1(r.back),
          '| resting on it',
          J(r.rest),
        )
      }
    await p.browser.close()
  }
})

// 2. How heavy the words are around it, against the title alone.
await go('weight', async () => {
  for (const k of [1, 2])
    for (const scheme of ['light', 'dark']) {
      const p = await openPage(E, { deviceScaleFactor: k })
      await p.css('scheme', `:root{color-scheme:${scheme}}`)
      const cells = []
      for (const [name, s] of Object.entries({
        md: {},
        lg: LAYOUTS.lg,
        sub: LAYOUTS.sub,
        subLg: LAYOUTS.subLg,
        line: { props: { headline: L1 } },
        rtl: { dir: 'rtl' },
        serif: { props: { headline: 'gjpqy ÅÉ' } },
        cjk: { props: { headline: '日本語の見出し' } },
        two: LAYOUTS.two,
        twoBare: { w: 320, props: { headline: T2 } },
        twoLg: {
          w: 320,
          props: { size: 'lg', headline: 'Headline words that wrap' },
        },
        three: LAYOUTS.three,
      }))
        for (const impl of ['last', 'prev', 'new']) {
          await p.mount({ impl, ...s })
          const v = await p.vars()
          const from = landing(v),
            to = f1(v, 'swap-to') || f1(v, 'leave-to')
          // The title alone, at rest, and where its first line is.
          await p.at(400)
          const box = await p.page.evaluate(() => {
            const c = document.querySelector('header [inert]')
            const g = document.createRange()
            g.selectNodeContents(c.children[0])
            const b = g.getBoundingClientRect(),
              q = c.getBoundingClientRect()
            return [
              Math.max(b.left, q.left),
              b.top,
              Math.min(b.right, q.right),
              b.bottom,
            ]
          })
          // The words both have: up to where the headline's first line ends.
          await p.at(0)
          const share = await p.page.evaluate(() => {
            const h = document.querySelector('h1'),
              g = document.createRange()
            g.selectNodeContents(h)
            const rects = [...g.getClientRects()].filter((q) => q.width > 1)
            const top = rects[0].top
            return (
              Math.max(
                ...rects
                  .filter((q) => Math.abs(q.top - top) < 8)
                  .map((q) => q.right),
              ) - rects[0].left
            )
          })
          const isTwo = name.startsWith('t')
          const scale = parseFloat(
            v['--app-bar-travel']?.match(/scale\(([\d.]+)/)?.[1] ?? 0.78,
          )
          const right = isTwo
            ? Math.min(box[2], box[0] + share * scale - 4)
            : box[2]
          const clip = {
            x: Math.floor(box[0]) - 2,
            y: Math.floor(box[1]) + 1,
            width: Math.ceil(right - box[0]) + 4,
            height: Math.ceil(box[3] - box[1]) - 2,
          }
          const ink = async (o) => {
            await p.at(o)
            return inkOf(p, await p.page.screenshot({ clip }), k)
          }
          const alone = await ink(400)
          const row = []
          for (let o = Math.floor(from) - 4; o <= Math.ceil(to) + 3; o++)
            row.push([o, Math.round((100 * (await ink(o))) / alone)])
          const all = row.map((r) => r[1])
          const inside = row.filter((r) => r[0] >= from - 1).map((r) => r[1])
          console.log(
            'WEIGHT',
            E,
            k,
            scheme,
            name,
            impl,
            'change',
            from,
            to,
            'from 1px before on: least',
            Math.min(...inside),
            'most',
            Math.max(...inside),
            J(row.map((r) => r.join(':')).join(' ')),
          )
          if (['md', 'sub', 'two'].includes(name) && impl !== 'prev')
            for (const o of [-2, -1, 0, 1, 4, 8]) {
              await p.at(Math.round(from) + o)
              cells.push([
                `${name} ${impl} ${o}`,
                await p.page.screenshot({
                  clip: { x: 40, y: 0, width: 200, height: 60 },
                }),
              ])
            }
        }
      await p.sheet(`${E}-weight-${k}-${scheme}`, cells, 200, 6)
      await p.browser.close()
    }
})

// 3. A page read by a real wheel, frame by frame: what is in the title's place.
await go('frames', async () => {
  if (E !== 'chromium') return
  for (const name of ['sub', 'md', 'subLg', 'line']) {
    for (const impl of ['prev', 'new'])
      for (const turn of [3, 17, 120]) {
        const p = await openPage(E, { deviceScaleFactor: 1 })
        await p.mount({ impl, win: 1, ...LAYOUTS[name] })
        await p.css(
          'red',
          'header h1,header [inert]>:first-child{color:#f00!important}',
        )
        await p.page.waitForTimeout(200)
        const cdp = await p.ctx.newCDPSession(p.page)
        const got = []
        cdp.on('Page.screencastFrame', (e) => {
          got.push([e.metadata.scrollOffsetY, e.data])
          cdp
            .send('Page.screencastFrameAck', { sessionId: e.sessionId })
            .catch(() => {})
        })
        await cdp.send('Page.startScreencast', {
          format: 'png',
          everyNthFrame: 1,
        })
        await p.page.mouse.move(200, 400)
        for (let y = 0; y < 170; y += turn) {
          await p.page.mouse.wheel(0, turn)
          await p.page.waitForTimeout(turn > 100 ? 300 : 24)
        }
        for (let y = 0; y < 170; y += turn) {
          await p.page.mouse.wheel(0, -turn)
          await p.page.waitForTimeout(turn > 100 ? 300 : 24)
        }
        await p.page.waitForTimeout(300)
        await cdp.send('Page.stopScreencast')
        const reds = await p.page.evaluate(
          async (all) => {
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
              const d = x.getImageData(
                0,
                0,
                i.width,
                Math.min(i.height, 160),
              ).data
              let s = 0,
                top = 1e9,
                foot = -1,
                left = 1e9
              for (let q = 0; q < d.length; q += 4) {
                const r = Math.max(0, d[q] - (d[q + 1] + d[q + 2]) / 2)
                s += r
                if (r > 60) {
                  const y = Math.floor(q / 4 / i.width)
                  top = Math.min(top, y)
                  foot = Math.max(foot, y)
                  left = Math.min(left, (q / 4) % i.width)
                }
              }
              out.push([Math.round(s), left, top, foot])
            }
            return out
          },
          got.map((g) => g[1]),
        )
        const alone = reds[0][0]
        console.log(
          'FRAMES',
          E,
          name,
          impl,
          turn,
          'frames',
          reds.length,
          'least red',
          Math.min(...reds.map((r) => r[0])),
          'of a headline',
          alone,
          J(
            reds
              .map((r, i) => [Math.round(got[i][0]), r[0], r[2]].join('/'))
              .filter((x, i, a) => x !== a[i - 1]),
          ).slice(0, 1500),
        )
        await p.browser.close()
      }
  }
})

// 4. A page made shorter while it rests on the way: what is seen at its end.
await go('ends', async () => {
  const p = await openPage(E, { deviceScaleFactor: 2 })
  for (const size of ['md', 'lg']) {
    const cells = []
    for (const [impl, rest] of [
      ['last', 30],
      ['prev', 30],
      ['new', 10],
      ['new', 30],
    ]) {
      const row = []
      for (
        let L = size === 'md' ? 44 : 56;
        L <= (size === 'md' ? 78 : 88);
        L++
      ) {
        await p.mount({ impl, props: { size, ...SUB } })
        const r = await p.page.evaluate(
          async ([L, rest]) => {
            const head = document.querySelector('header').offsetHeight
            const look = () => {
              const x = rd()
              return {
                o: x.o,
                op: +x.op.toFixed(2),
                cop: +x.cop.toFixed(2),
                own: +(x.sub[0] * x.last).toFixed(2),
                small: +x.small.toFixed(2),
                y: x.hs[1],
                x: x.hs[0],
                cy: x.cs[1],
                cx: x.cs[0],
                t: !!vars()['--app-bar-travel'],
              }
            }
            await at(rest)
            const a = look()
            document.getElementById('content').style.blockSize =
              400 - head + L + 'px'
            await frames2()
            const b = look()
            let last = b,
              worst = 0
            for (let o = rest + 1; o < L - 1; o++) {
              await at(o)
              const n = look()
              if (
                Math.max(n.op, last.op) > 0.3 &&
                n.op > 0.01 &&
                last.op > 0.01
              )
                worst = Math.max(
                  worst,
                  Math.abs(n.y - last.y + (n.t ? 0 : 0)),
                  Math.abs(n.x - last.x),
                )
              last = n
            }
            const before = last
            await at(L)
            const e = look()
            // Back up by steps from there, and to the top.
            const flips = []
            let t = e.t
            for (let o = L - 1; o >= 0; o -= 3) {
              await at(o)
              const n = look()
              if (n.t !== t) flips.push(o)
              t = n.t
            }
            return { a, b, before, e, worst, flips }
          },
          [L, rest],
        )
        const seen = (q) => (q.op > q.cop ? [q.x, q.y] : [q.cx, q.cy])
        const m = seen(r.before),
          n = seen(r.e)
        const whole =
          Math.max(r.e.op, r.e.cop) > 0.97 &&
          Math.max(r.e.own, r.e.small) > 0.97
        row.push(
          [
            L,
            r.e.t ? 't' : 'f',
            whole ? '' : 'POOR',
            'words move',
            r1(n[0] - m[0]),
            r1(n[1] - m[1]),
            'before',
            r.before.op,
            r.before.cop,
            r.before.own,
            r.before.small,
            'end',
            r.e.op,
            r.e.cop,
            r.e.own,
            r.e.small,
            'step',
            r1(r.worst),
            'flips',
            r.flips.join('+'),
          ].join(' '),
        )
        if (rest === 30 && [52, 58, 64, 68].includes(L)) {
          await p.mount({ impl, props: { size, ...SUB } })
          const head = await p.page.evaluate(
            () => document.querySelector('header').offsetHeight,
          )
          await p.at(30)
          await p.page.evaluate(
            (h) =>
              (document.getElementById('content').style.blockSize = h + 'px'),
            400 - head + L,
          )
          for (const o of [L - 2, L]) {
            await p.at(o)
            cells.push([
              `${impl} ${L} long, at ${o}`,
              await p.page.screenshot({
                clip: { x: 0, y: 0, width: 260, height: 110 },
              }),
            ])
          }
        }
      }
      console.log(
        'ENDS',
        E,
        size,
        impl,
        'rests at',
        rest,
        '\n   ' + row.join('\n   '),
      )
    }
    await p.sheet(`${E}-ends-${size}`, cells, 240, 8)
  }
  await p.browser.close()
})

// 5. A column between two pixels once it moves, and what changes it.
await go('still', async () => {
  const count = `getComputedStyle(document.querySelector('header h1')).animationName.split(', ').filter((n) => n !== 'none').length`
  for (const k of [1, 2]) {
    const p = await openPage(E, { deviceScaleFactor: k })
    // a. Every pixel of the way, down, back at the top, and down again.
    for (const part of [0, 0.5, 0.25, 0.75])
      for (const [name, s] of Object.entries({
        sub: LAYOUTS.sub,
        lg: LAYOUTS.lg,
        two: LAYOUTS.two,
        long: LAYOUTS.long,
        rtl: LAYOUTS.rtl,
        before: LAYOUTS.before,
      })) {
        const got = []
        for (const impl of ['prev', 'new']) {
          await p.mount({ impl, ...s, around: { marginInlineStart: part } })
          got.push(
            await p.page.evaluate(async () => {
              const out = []
              const n = () =>
                getComputedStyle(document.querySelector('header h1'))
                  .animationName.split(', ')
                  .filter((n) => n !== 'none').length
              const go = async (o) => {
                await at(o)
                const x = rd()
                out.push([o, x.hs[0], x.hs[1], x.he[0], x.op, x.cop, n()])
              }
              for (let o = 0; o <= 120; o++) await go(o)
              await go(0)
              for (const o of [1, 5, 30, 60, 0, 90, 0, 40]) await go(o)
              return out
            }),
          )
        }
        let far = 0,
          where
        got[0].forEach((a, i) => {
          const b = got[1][i]
          const d = Math.max(
            Math.abs(a[1] - b[1]),
            Math.abs(a[2] - b[2]),
            Math.abs(a[3] - b[3]),
          )
          if (a[0] && d > far) {
            far = d
            where = a[0]
          }
        })
        console.log(
          'STILL',
          E,
          k,
          'column',
          part,
          name,
          'furthest from 0499edeb once it moves',
          r1(far),
          'at',
          where,
          'animations at 0, 1, 60, back at 0, then 1, 5, 30, 60, 0, 90, 0, 40:',
          J(
            [0, 1, 60, 121, 122, 123, 124, 125, 126, 127, 128, 129].map(
              (i) => got[1][i][6],
            ),
          ),
        )
      }
    // b. What one frame without the two would show.
    for (const [name, s] of Object.entries({
      sub: LAYOUTS.sub,
      lg: LAYOUTS.lg,
    })) {
      await p.mount({ ...s, around: { marginInlineStart: 0.5 } })
      const row = []
      for (const o of [1, 2, 4, 8, 15, 30, 60]) {
        await p.at(o)
        const a = await p.rd()
        await p.css(
          'late',
          'header h1{animation-name:none!important;opacity:1!important}',
        )
        const b = await p.rd()
        await p.css('late')
        row.push([
          o,
          r1(b.hs[0] - a.hs[0]),
          r1(b.hs[1] - a.hs[1]),
          r1(b.he[0] - b.hs[0] - (a.he[0] - a.hs[0])),
        ])
      }
      console.log(
        'LATE',
        E,
        k,
        name,
        'one frame late the words are off by [offset, across, down, wider]',
        J(row),
      )
    }
    await p.browser.close()
  }
  // c. What moves the column at rest, against 0.73.0's bar in the same place.
  for (const k of [1, 2]) {
    const p = await openPage(E, {
      deviceScaleFactor: k,
      viewport: { width: 1000, height: 600 },
    })
    const shoot = async (impl, steps) => {
      await p.page.setViewportSize({ width: 1000, height: 600 })
      await p.page.emulateMedia({ reducedMotion: 'no-preference' })
      await p.mount({
        impl,
        w: 400,
        around: { inlineSize: 400, marginInline: 'auto' },
        props: { kicker: 'Kicker', ...SUB },
      })
      const n = []
      for (const st of steps) {
        if (st.width)
          await p.page.setViewportSize({ width: st.width, height: 600 })
        if (st.at !== undefined) await p.at(st.at)
        if (st.media) await p.page.emulateMedia({ reducedMotion: st.media })
        if (st.shift !== undefined)
          await p.page.evaluate(
            (x) =>
              (document.getElementById(
                'scroller',
              ).parentElement.style.marginInline = x + 'px'),
            st.shift,
          )
        if (st.pad !== undefined)
          await p.page.evaluate(
            (x) =>
              (document.getElementById('root').style.paddingInlineStart =
                x + 'px'),
            st.pad,
          )
        if (st.moved !== undefined)
          await p.page.evaluate(
            (x) =>
              (document.getElementById(
                'scroller',
              ).parentElement.style.transform = `translateX(${x}px)`),
            st.moved,
          )
        await p.page.waitForTimeout(120)
        n.push(await p.page.evaluate(count))
      }
      const b = await p.page.screenshot({
        clip: { x: 0, y: 0, width: 1000, height: 200 },
      })
      const left = await p.page.evaluate(() => {
        const g = document.createRange()
        g.selectNodeContents(document.querySelector('header h1'))
        return g.getBoundingClientRect().left
      })
      await p.page.evaluate(
        () => (document.getElementById('root').style.paddingInlineStart = ''),
      )
      return [b, n, left]
    }
    for (const [name, steps] of Object.entries({
      'whole, window made half': [{ width: 1001 }],
      'half, window made whole': [{ width: 1001 }, { width: 1002 }],
      'half, whole, half': [{ width: 1001 }, { width: 1002 }, { width: 1003 }],
      'half, scrolled, back': [{ width: 1001 }, { at: 40 }, { at: 0 }],
      'half, scrolled, window made whole there, back': [
        { width: 1001 },
        { at: 40 },
        { width: 1002 },
        { at: 0 },
      ],
      'whole, scrolled, window made half there, back': [
        { at: 40 },
        { width: 1001 },
        { at: 0 },
      ],
      'moved by half by its margin': [{ shift: 20.5 }],
      'moved by half by what holds it': [{ pad: 21 }],
      'moved by half by a sibling, then scrolled and back': [
        { pad: 21 },
        { at: 40 },
        { at: 0 },
      ],
      'moved by a transform': [{ moved: 0.5 }],
      'less motion, at rest': [{ width: 1001 }, { media: 'reduce' }],
      'less motion, on the way, back': [
        { width: 1001 },
        { at: 40 },
        { media: 'reduce' },
        { at: 0 },
      ],
      'less motion and more again, at rest': [
        { width: 1001 },
        { media: 'reduce' },
        { media: 'no-preference' },
      ],
      'less motion and more again on the way, back': [
        { width: 1001 },
        { at: 40 },
        { media: 'reduce' },
        { media: 'no-preference' },
        { at: 0 },
      ],
      'less motion, scrolled': [
        { width: 1001 },
        { media: 'reduce' },
        { at: 40 },
      ],
      'less motion and more again, scrolled': [
        { width: 1001 },
        { media: 'reduce' },
        { media: 'no-preference' },
        { at: 40 },
      ],
      'whole column, less motion, at rest': [{ media: 'reduce' }],
      'whole column, less motion and more again, scrolled': [
        { media: 'reduce' },
        { media: 'no-preference' },
        { at: 40 },
      ],
    })) {
      const a = await shoot('old', steps),
        b = await shoot('prev', steps),
        c = await shoot('new', steps)
      const x = await p.diff(a[0], b[0]),
        y = await p.diff(a[0], c[0])
      let fresh = ''
      if (steps.at(-1).at === 40 && steps.length > 1) {
        // Against one that was opened so.
        const d = await shoot(
          'new',
          steps.some((q) => q.media) &&
            steps.filter((q) => q.media).at(-1).media === 'reduce'
            ? steps
            : steps.filter((q) => !q.media),
        )
        const z = await p.diff(c[0], d[0])
        fresh = `; against one never asked for less motion ${z.n} px differ, most ${z.max}`
      }
      console.log(
        'COLUMN',
        E,
        k,
        name,
        'headline starts at',
        r1(c[2]),
        'pixels off 0.73.0: 0499edeb',
        x.n,
        'now',
        y.n,
        y.max,
        'animations',
        J(c[1]),
        fresh,
      )
    }
    await p.browser.close()
  }
})

// 6. What the first scroll of such a column runs, and what it looks like.
await go('start', async () => {
  if (E !== 'chromium') return
  for (const [name, part] of [
    ['whole', 10],
    ['half', 10.5],
  ])
    for (const impl of ['prev', 'new']) {
      const p = await openPage(E)
      await p.mount({
        impl,
        w: 390,
        around: { marginInlineStart: part },
        props: { headline: L1, ...SUB },
      })
      await p.page.waitForTimeout(400)
      const b = p.browser
      await b.startTracing(p.page, {
        categories: [
          'devtools.timeline',
          'disabled-by-default-devtools.timeline',
          'blink.animations',
          'cc',
        ],
      })
      await p.page.mouse.move(200, 300)
      for (let i = 0; i < 6; i++) {
        await p.page.mouse.wheel(0, 9)
        await p.page.waitForTimeout(120)
      }
      await p.at(0)
      await p.page.waitForTimeout(200)
      const t = JSON.parse((await b.stopTracing()).toString()).traceEvents
      const sum = {}
      for (const e of t)
        if (
          [
            'Layout',
            'UpdateLayoutTree',
            'Paint',
            'PrePaint',
            'EventDispatch',
            'FunctionCall',
            'Layerize',
            'Commit',
          ].includes(e.name) &&
          e.dur
        ) {
          if (e.name === 'EventDispatch' && e.args?.data?.type !== 'scroll')
            continue
          sum[e.name] ??= [0, 0, 0]
          sum[e.name][0]++
          sum[e.name][1] += e.dur / 1000
          sum[e.name][2] = Math.max(sum[e.name][2], e.dur / 1000)
        }
      const anim = t
        .filter((e) => e.name === 'Animation')
        .map((e) =>
          [
            e.ph,
            e.args?.data?.compositeFailed,
            e.args?.data?.displayName ?? e.args?.data?.name,
          ].join(' '),
        )
      console.log(
        'START',
        name,
        impl,
        J(
          Object.fromEntries(
            Object.entries(sum).map(([a, [n, d, m]]) => [a, [n, r1(d), r1(m)]]),
          ),
        ),
        'animation records',
        anim.length,
        J([...new Set(anim)]).slice(0, 400),
      )
      await b.close()
    }
  // The frames of it, in the window, whose offset each frame says.
  for (const [name, w] of [
    ['whole', 420],
    ['half', 421],
  ])
    for (const impl of ['prev', 'new'])
      for (const turn of [2, 12, 60, 120]) {
        const p = await openPage(E, { viewport: { width: w, height: 600 } })
        await p.mount({
          impl,
          win: 1,
          around: { inlineSize: 400, marginInline: 'auto' },
          props: { headline: L1, ...SUB },
        })
        await p.css(
          'red',
          'header h1,header [inert]>:first-child{color:#f00!important}',
        )
        await p.page.waitForTimeout(200)
        const redOf = (all) =>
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
                right = -1
              for (let q = 0; q < d.length; q += 4)
                if (d[q] - (d[q + 1] + d[q + 2]) / 2 > 90) {
                  const y = Math.floor(q / 4 / i.width),
                    z = (q / 4) % i.width
                  top = Math.min(top, y)
                  foot = Math.max(foot, y)
                  left = Math.min(left, z)
                  right = Math.max(right, z)
                }
              out.push([left, top, right, foot])
            }
            return out
          }, all)
        const table = []
        for (let o = 0; o <= 130; o++) {
          await p.at(o)
          table.push((await p.page.screenshot()).toString('base64'))
        }
        const want = await redOf(table)
        const cdp = await p.ctx.newCDPSession(p.page)
        const got = []
        cdp.on('Page.screencastFrame', (e) => {
          got.push([e.metadata.scrollOffsetY, e.data])
          cdp
            .send('Page.screencastFrameAck', { sessionId: e.sessionId })
            .catch(() => {})
        })
        const rows = []
        for (let i = 0; i < 6; i++) {
          await p.at(0)
          await p.page.waitForTimeout(200)
          got.length = 0
          await cdp.send('Page.startScreencast', {
            format: 'png',
            everyNthFrame: 1,
          })
          await p.page.mouse.move(200, 400)
          await p.page.mouse.wheel(0, turn)
          await p.page.waitForTimeout(500)
          await cdp.send('Page.stopScreencast')
          const all = got.slice()
          const is = await redOf(all.map((g) => g[1]))
          // The nearest offset within a pixel and a half of what the frame says.
          const off = is.map((q, j) => {
            const o = all[j][0]
            let best = 1e9
            for (
              let c = Math.max(0, Math.floor(o - 1));
              c <= Math.min(130, Math.ceil(o + 1));
              c++
            )
              best = Math.min(
                best,
                Math.max(...q.map((z, m) => Math.abs(z - want[c][m]))),
              )
            return [Math.round(o * 10) / 10, best]
          })
          rows.push(off.filter((q) => q[1] > 1))
        }
        console.log(
          'FIRSTFRAMES',
          name,
          impl,
          'wheel',
          turn,
          'frames whose headline is over a pixel off where that offset has it, over 6 starts [offset, off by]:',
          J(rows),
        )
        await p.browser.close()
      }
})

// 7. A finger that rests on the step, and one let go there.
await go('finger', async () => {
  if (E !== 'chromium') return
  const t = await openPage(E, {
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2.625,
  })
  const cdp = await t.ctx.newCDPSession(t.page)
  for (const [name, spec] of Object.entries({
    md: {},
    sub: { props: SUB },
    lg: { props: { size: 'lg', ...SUB } },
    short: { short: 80, props: SUB },
  }))
    for (const off of [-2, -1, -0.5, 0, 0.5, 1, 2]) {
      await place(t, 'new', spec)
      const v = await t.vars()
      const swap = landing(v)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: 200, y: 300 }],
      })
      for (let i = 1; i <= 12; i++) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: 200, y: 300 - ((swap + off + 15) * i) / 12 }],
        })
        await t.page.waitForTimeout(20)
      }
      const seen = []
      // Trembling there by a third of a pixel.
      for (let i = 0; i < 12; i++) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [
            { x: 200, y: 300 - (swap + off + 15) + (i % 2 ? 0.35 : 0) },
          ],
        })
        await t.page.waitForTimeout(30)
        const x = await t.rd()
        seen.push([r1(x.o), r1(x.op), r1(x.cop)].join('/'))
      }
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
      await t.page.waitForTimeout(900)
      const x = await t.rd()
      console.log(
        'FINGER',
        name,
        'swap',
        swap,
        off,
        'held [offset/headline/title]',
        J([...new Set(seen)]),
        'let go ->',
        J([x.o, x.op, x.cop, x.small]),
      )
    }
  await t.browser.close()
})
console.log('END STEP', E)
