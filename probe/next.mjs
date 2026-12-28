/* oxlint-disable */
import { J, L1, openPage, OUT, part, r1, T2, T3 } from './lib.mjs'
const E = process.argv[2]
const only = process.argv[3]?.split(',')
const go = (n, f) => (!only || only.includes(n) ? part(n, f) : undefined)
const SUB = { subtitle: 'Supporting line' }
const WRAP = {
  subtitle:
    'A supporting line that is long enough to take more than one line in the page',
}
const LONG = 'A headline of more than one line'
const three = { trailing: 'three' }
const TOK2 =
  ':root{--kui-typography-t-section-size:44px;--kui-typography-t-section-line-height:56px;--kui-typography-t-headline-size:56px;--kui-typography-t-headline-line-height:72px;--kui-typography-t-display-size:72px;--kui-typography-t-display-line-height:88px;--kui-typography-t-body-small-size:24px;--kui-typography-t-body-small-line-height:32px;--kui-typography-t-body-size:32px;--kui-typography-t-body-line-height:48px}'
const HEAD = {
  1: 'Headline',
  2: { 320: T2, 390: 'A headline that needs two lines in here' },
  3: {
    320: 'A headline that needs a third line in here to fit',
    390: 'A headline that needs a third line in here to fit, wide as it is',
  },
}
const sweepOf = async (p, max = 230) =>
  p.page.evaluate(async (max) => {
    const out = []
    const t = parseFloat(vars()['--app-bar-rule-to']) || 0
    for (let o = 0; o <= Math.min(420, Math.max(max, t + 8)); o++) {
      await at(o)
      const x = rd()
      out.push([
        o,
        x.sub?.[0] ?? 0,
        x.sub?.[1] ?? 0,
        x.last ?? 0,
        x.small ?? 0,
        x.op,
        x.cop,
        x.over,
        x.lines,
      ])
    }
    return out
  }, max)
const stretch = (r, f) => {
  const h = r.filter(f).map((x) => x[0])
  return h.length ? `${h.length}px ${h[0]}..${h.at(-1)}` : '0px'
}
const report = (r) =>
  [
    'neither',
    stretch(r, (x) => Math.max(x[1] * x[2], x[4]) < 0.3),
    '| both',
    stretch(r, (x) => Math.min(x[1] * x[2], x[4]) > 0.3),
    '| by last line: neither',
    stretch(r, (x) => Math.max(x[1] * x[3], x[4]) < 0.3),
    'both',
    stretch(r, (x) => Math.min(x[1] * x[3], x[4]) > 0.3),
    '| over the headline',
    stretch(r, (x) => x[7] && x[4] > 0.01 && x[5] > 0.01),
    '| no title',
    stretch(r, (x) => Math.max(x[5], x[6]) < 0.3),
  ].join(' ')

// A. The two subtitles at every pixel.
await go('hand', async () => {
  const p = await openPage(E)
  for (const size of ['md', 'lg'])
    for (const w of [320, 390])
      for (const lines of [1, 2, 3])
        for (const kicker of [undefined, 'Kicker'])
          for (const dir of ['ltr', 'rtl'])
            for (const impl of ['old', 'last', 'new']) {
              if (impl !== 'new' && (kicker || dir === 'rtl')) continue
              await p.mount({
                impl,
                w,
                dir,
                props: {
                  size,
                  kicker,
                  headline: HEAD[lines][w] ?? HEAD[lines],
                  ...SUB,
                },
              })
              const r = await sweepOf(p, 160)
              console.log(
                'HAND',
                E,
                size,
                w,
                `lines ${r[0][8]}`,
                kicker ? 'kicker' : '-',
                dir,
                impl,
                (await p.vars())['--app-bar-travel'] ? 'travels' : 'fades',
                report(r),
              )
            }
  await p.browser.close()
})

// A2. The ink itself: where both are drawn, what pixels both take.
await go('inkover', async () => {
  const p = await openPage(E, { deviceScaleFactor: 2 })
  for (const size of ['md', 'lg'])
    for (const headline of [
      'Headline',
      'Typography gjpqy',
      T2,
      T3,
      'low',
      'clipicon',
      'padded',
    ])
      for (const impl of ['last', 'new']) {
        await p.mount({ impl, w: 320, props: { size, headline, ...SUB } })
        const v = await p.vars()
        if (!v['--app-bar-travel']) {
          console.log('INKOVER', E, size, headline, impl, 'fades')
          continue
        }
        const hits = []
        for (let o = 20; o < 200; o++) {
          await p.at(o)
          const x = await p.rd()
          if (!(x.small > 0.01 && x.op > 0.01)) continue
          const shot = async (css) => {
            await p.css('ink', css)
            await p.page.evaluate(() => frames2())
            return p.page.screenshot({
              clip: { x: 0, y: 0, width: 320, height: 120 },
            })
          }
          const H =
            'header h1{visibility:hidden!important}header h1::after{visibility:hidden!important}'
          const S = 'header [inert]{visibility:hidden!important}'
          const P = 'header h1 + *{visibility:hidden!important}'
          const T = 'header [inert]>:first-child{visibility:hidden!important}'
          const none = await shot(H + S + P)
          const h = await shot(S + P)
          const s = await shot(H + P + T)
          await p.css('ink')
          const both = await p.page.evaluate(
            async (all) => {
              const px = await Promise.all(
                all.map(async (b) => {
                  const i = new Image()
                  i.src = 'data:image/png;base64,' + b
                  await i.decode()
                  const c = document.createElement('canvas')
                  c.width = i.width
                  c.height = i.height
                  const x = c.getContext('2d')
                  x.drawImage(i, 0, 0)
                  return x.getImageData(0, 0, i.width, i.height).data
                }),
              )
              let n = 0
              for (let i = 0; i < px[0].length; i += 4) {
                const d = (q) =>
                  Math.max(
                    Math.abs(px[q][i] - px[0][i]),
                    Math.abs(px[q][i + 1] - px[0][i + 1]),
                    Math.abs(px[q][i + 2] - px[0][i + 2]),
                  )
                if (d(1) > 24 && d(2) > 24) n++
              }
              return n
            },
            [none, h, s].map((b) => b.toString('base64')),
          )
          if (both) hits.push([o, both, r1(x.small), r1(x.op)])
        }
        console.log(
          'INKOVER',
          E,
          size,
          headline,
          impl,
          hits.length
            ? `${hits.length} offsets ${J(hits.slice(0, 12))}`
            : 'none',
        )
      }
  await p.browser.close()
})

// B. A headline without a subtitle against 0.74.0.
await go('plain', async () => {
  const p = await openPage(E, { deviceScaleFactor: 2 })
  for (const size of ['md', 'lg'])
    for (const w of [320, 390])
      for (const headline of [
        'Headline',
        'Ace',
        'gjpqy',
        'ÅÉÎ Ü',
        '日本語',
        'العربية',
        L1,
        T2,
        T3,
        LONG,
        'boldlong',
        'icon',
        'em',
        'link',
        'icon32',
        'chip',
        'padded',
        'shadow',
        'low',
        'bigicon',
        'clipicon',
      ])
        for (const trailing of ['more', 'three', 'tall80']) {
          const got = []
          for (const impl of ['last', 'new']) {
            await p.mount({ impl, w, props: { size, headline, trailing } })
            const v = await p.vars()
            const m = await p.page.evaluate(async () => {
              const o = []
              for (let i = 0; i <= 90; i += 2) {
                await at(i)
                const x = rd()
                o.push([x.hs[0], x.hs[1], x.he[0], x.op, x.cop, x.hbox.width])
              }
              return o
            })
            got.push([v, m])
          }
          const [a, b] = got
          const keys = [
            ...new Set([...Object.keys(a[0]), ...Object.keys(b[0])]),
          ]
            .filter((k) => a[0][k] !== b[0][k])
            .filter((k) => !/swap|leave|title-(from|to)/.test(k))
          let far = 0,
            where
          a[1].forEach((x, i) => {
            const d = Math.hypot(
              x[0] - b[1][i][0],
              x[1] - b[1][i][1],
              x[2] - b[1][i][2],
            )
            if (d > far) {
              far = d
              where = i * 2
            }
          })
          if (keys.length || far > 0.02)
            console.log(
              'PLAIN',
              E,
              size,
              w,
              headline,
              trailing,
              'furthest apart',
              r1(far),
              'at',
              where,
              J(
                keys.map((k) => [
                  k.replace('--app-bar-', ''),
                  a[0][k]?.slice(0, 40),
                  b[0][k]?.slice(0, 40),
                ]),
              ),
            )
        }
  console.log(
    'PLAIN',
    E,
    'done; everything else has the same properties and places',
  )
  await p.browser.close()
})

// C. What the patch covers, with the headline's own words not drawn.
await go('patch', async () => {
  for (const k of [1, 2, 3]) {
    const p = await openPage(E, { deviceScaleFactor: k })
    for (const [name, s] of Object.entries({
      long: { w: 320, props: { ...three, headline: LONG } },
      lines: {
        w: 320,
        props: {
          ...three,
          headline: LONG,
          kicker: 'Kicker gjpqy that is as long as the page is wide gjpqy',
          subtitle: 'ÅÉÎ Supporting line that is as wide ÅÉÎ as it all',
        },
      },
      linesLg: {
        w: 320,
        props: {
          ...three,
          size: 'lg',
          headline: L1,
          kicker: 'Kicker gjpqy that is as long as the page is wide gjpqy',
          subtitle: 'ÅÉÎ Supporting line that is as wide ÅÉÎ as it all',
        },
      },
      one: {
        w: 320,
        props: {
          ...three,
          headline: 'Headline words',
          kicker: 'Kicker gjpqy that is as long as the page is wide gjpqy',
          subtitle: 'ÅÉÎ Supporting line that is as wide ÅÉÎ as it all',
        },
      },
      rtl: {
        w: 320,
        dir: 'rtl',
        props: {
          ...three,
          headline: LONG,
          kicker: 'Kicker gjpqy that is as long as the page is wide gjpqy',
          subtitle: 'ÅÉÎ Supporting line that is as wide ÅÉÎ as it all',
        },
      },
      padded: {
        w: 320,
        props: {
          ...three,
          headline: 'padded',
          kicker: 'Kicker gjpqy that is as long as the page is wide gjpqy',
          subtitle: 'ÅÉÎ Supporting line that is as wide ÅÉÎ as it all',
        },
      },
      menu: { w: 320, props: { ...three, headline: LONG, kicker: 'menu' } },
    }))
      for (const impl of ['last', 'new']) {
        await p.mount({ impl, ...s })
        const v = await p.vars()
        const hits = []
        for (const o of [
          0, 1, 2, 3, 5, 8, 11, 14, 18, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58,
          62, 66, 70, 74, 80, 300,
        ]) {
          await p.at(o)
          const W =
            'header h1, header h1 *{color:transparent!important;background-image:none!important;background-color:transparent!important;text-shadow:none!important}header h1 svg{visibility:hidden!important}'
          await p.css('w', W)
          await p.page.evaluate(() => frames2())
          const a = await p.page.screenshot()
          await p.css('w', W + 'header h1::after{display:none!important}')
          await p.page.evaluate(() => frames2())
          const b = await p.page.screenshot()
          await p.css('w')
          const d = await p.diff(a, b)
          if (d.n) hits.push([o, d.n, d.big, d.max, d.box])
        }
        console.log(
          'PATCH',
          E,
          k,
          name,
          impl,
          'fades',
          v['--app-bar-fade'] !== undefined,
          'foot',
          v['--app-bar-fade-foot'],
          'top',
          v['--app-bar-fade-top'],
          hits.length ? 'COVERS ' + J(hits) : 'covers nothing',
        )
      }
    await p.browser.close()
  }
})
// C2. A selection, and what is taller than its line, beside the controls.
await go('hairline', async () => {
  for (const k of [1, 1.5, 2, 3]) {
    const p = await openPage(E, { deviceScaleFactor: k })
    const cells = []
    for (const [name, s, sel] of [
      ['selected', { w: 320, props: { ...three, headline: LONG } }, 1],
      [
        'selected lg',
        { w: 320, props: { ...three, size: 'lg', headline: L1 } },
        1,
      ],
      ['padded', { w: 320, props: { ...three, headline: 'padded' } }],
      ['bigicon', { w: 320, props: { ...three, headline: 'bigicon' } }],
      ['iconlong', { w: 320, props: { ...three, headline: 'iconlong' } }],
      ['chip', { w: 320, props: { ...three, headline: 'chip' } }],
      ['shadow', { w: 320, props: { ...three, headline: 'shadow' } }],
    ])
      for (const impl of ['last', 'new']) {
        await p.mount({ impl, ...s })
        const row = []
        for (const o of [10, 20, 30, 36, 40, 44, 48, 52, 56, 60, 64, 68]) {
          await p.at(o)
          const pick = (on) =>
            p.page.evaluate((on) => {
              getSelection().removeAllRanges()
              if (on)
                getSelection().selectAllChildren(
                  document.querySelector('header h1'),
                )
            }, on)
          if (sel) await pick(1)
          const a = await p.page.screenshot()
          const x = await p.rd()
          await p.css(
            'no',
            'header h1,header h1::after{visibility:hidden!important}',
          )
          await p.page.evaluate(() => frames2())
          const b = await p.page.screenshot()
          await p.css('no')
          const d = await p.diff(a, b, [
            (x.roomEnd + 0.5) * k,
            0,
            320 * k,
            x.foot * k,
          ])
          const small = x.hbox.height
          if (d.n && o >= 30) row.push([o, d.n, d.max, r1(x.op), d.box])
          if (k === 2 && o === 44)
            cells.push([
              `${name} ${impl} ${o}`,
              await p.page.screenshot({
                clip: { x: 0, y: 0, width: 320, height: 130 },
              }),
            ])
          if (sel) await pick(0)
        }
        console.log(
          'HAIRLINE',
          E,
          k,
          name,
          impl,
          'travels',
          (await p.vars())['--app-bar-travel'] !== undefined,
          row.length
            ? 'BESIDE ' + J(row)
            : 'nothing beside the controls from 30px on',
        )
      }
    if (cells.length) await p.sheet(`${E}-hairline`, cells, 320, 4)
    await p.browser.close()
  }
})

// D. A slot so wide that the box is made narrower, at rest.
await go('hug', async () => {
  for (const k of [1, 2, 3])
    for (const dir of ['ltr', 'rtl']) {
      const p = await openPage(E, { deviceScaleFactor: k })
      for (const w of [320, 387.5, 390])
        for (const headline of ['Item', 'Page', 'Settings', 'gjpqy ÅÉ']) {
          const b = [],
            v = []
          for (const impl of ['old', 'last', 'new']) {
            await p.mount({
              impl,
              w,
              dir,
              props: {
                leading: w === 320 ? 'wide160' : 'wide',
                trailing: null,
                headline,
              },
            })
            v.push(await p.vars())
            b.push(await p.page.screenshot())
          }
          const x = await p.diff(b[0], b[2]),
            y = await p.diff(b[0], b[1])
          const side = await p.page.evaluate(async () => {
            let m = 0
            for (let o = 0; o < 100; o += 2) {
              await at(o)
              m = Math.max(m, rd().sw)
            }
            return m
          })
          console.log(
            'HUG',
            E,
            k,
            dir,
            w,
            headline,
            'hug',
            v[1]['--app-bar-hug'] ?? '-',
            v[2]['--app-bar-hug'] ?? '-',
            'against 0.73.0: 0.74.0',
            y.n,
            'now',
            x.n,
            x.max,
            'sideways',
            side,
          )
        }
      await p.browser.close()
    }
})

// E. The colour, once a transition of it ends or is given up; what is heard.
await go('turns', async () => {
  const p = await openPage(E)
  const spec = (c, t = '300ms', extra = {}) => ({
    w: 320,
    props: {
      ...three,
      headline: LONG,
      style: {
        backgroundColor: c,
        transition: t === 'none' ? 'none' : `background-color ${t} linear`,
        ...extra,
      },
    },
  })
  await p.page.evaluate(() => {
    window.calls = 0
    const g = window.getComputedStyle
    window.getComputedStyle = (...a) => (window.calls++, g(...a))
    window.ev = []
    for (const t of [
      'transitionend',
      'transitioncancel',
      'transitionrun',
      'transitionstart',
    ])
      document.addEventListener(
        t,
        (e) => ev.push([t, e.target.tagName, e.propertyName, e.pseudoElement]),
        true,
      )
    window.heard = new Map()
    const add = EventTarget.prototype.addEventListener,
      rem = EventTarget.prototype.removeEventListener
    EventTarget.prototype.addEventListener = function (t, f, o) {
      if (this instanceof Element && this.tagName === 'HEADER')
        heard.set(t, (heard.get(t) ?? 0) + 1)
      return add.call(this, t, f, o)
    }
    EventTarget.prototype.removeEventListener = function (t, f, o) {
      if (this instanceof Element && this.tagName === 'HEADER')
        heard.set(t, (heard.get(t) ?? 0) - 1)
      return rem.call(this, t, f, o)
    }
  })
  const S = 'rgb(200 0 0)',
    H = 'rgb(200 0 0 / 0.5)'
  const state = async () => {
    const v = await p.vars()
    return [
      v['--app-bar-travel'] ? 'travels' : 'fades across',
      await p.page.evaluate(
        () =>
          getComputedStyle(document.querySelector('header')).backgroundColor,
      ),
      J(
        await p.page.evaluate(() =>
          ev
            .splice(0)
            .filter((e) => e[0] !== 'transitionstart')
            .map((e) => e.join(' ')),
        ),
      ),
    ].join(' | ')
  }
  for (const impl of ['last', 'new'])
    for (const [a, b] of [
      [S, H],
      [H, S],
    ]) {
      const d = `${a === S ? 'opaque>sheer' : 'sheer>opaque'}`
      const to = async (s) => p.page.evaluate((s) => update(s), { impl, ...s })
      await p.mount({ impl, ...spec(a) })
      await p.page.waitForTimeout(80)
      await p.page.evaluate(() => ev.splice(0))
      await to(spec(b))
      await p.page.waitForTimeout(700)
      console.log('TURNS', E, impl, d, 'finished:', await state())
      await p.mount({ impl, ...spec(a, '2s') })
      await p.page.waitForTimeout(80)
      await p.page.evaluate(() => ev.splice(0))
      await to(spec(b, '2s'))
      await p.page.waitForTimeout(300)
      await p.page.evaluate(() =>
        document
          .querySelector('header')
          .getAnimations()
          .forEach((x) => x.transitionProperty && x.cancel()),
      )
      await p.page.waitForTimeout(200)
      console.log('TURNS', E, impl, d, 'cancelled by script:', await state())
      // Given up by a rule: no style of the bar's own changes then.
      await p.mount({ impl, ...spec(a, '2s') })
      await p.page.waitForTimeout(80)
      await p.page.evaluate(() => ev.splice(0))
      await to(spec(b, '2s'))
      await p.page.waitForTimeout(300)
      await p.css('stop', 'header{transition:none!important}')
      await p.page.waitForTimeout(300)
      console.log('TURNS', E, impl, d, 'cancelled by a rule:', await state())
      await p.css('stop')
      await p.mount({ impl, ...spec(a, '2s') })
      await p.page.waitForTimeout(80)
      await p.page.evaluate(() => ev.splice(0))
      await to(spec(b, '2s'))
      await p.page.waitForTimeout(300)
      await p.page.evaluate(async () => {
        const h = document.getElementById('scroller')
        h.style.display = 'none'
        await frames2()
        await frames2()
        h.style.display = ''
        await frames2()
      })
      await p.page.waitForTimeout(200)
      console.log(
        'TURNS',
        E,
        impl,
        d,
        'cancelled by being hidden:',
        await state(),
      )
      // A colour a rule sets, on its way back half way through.
      await p.mount({ impl, ...spec(a, '500ms') })
      await p.page.waitForTimeout(80)
      await p.page.evaluate(() => ev.splice(0))
      await to(spec(b, '500ms'))
      await p.page.waitForTimeout(200)
      await to(spec(a, '500ms'))
      await p.page.waitForTimeout(900)
      console.log('TURNS', E, impl, d, 'turned back half way:', await state())
    }
  // What each costs.
  await p.mount({})
  const cost = await p.page.evaluate(async () => {
    const bar = document.querySelector('header')
    const out = {}
    const send = (name, el, type, propertyName) => {
      calls = 0
      const t = performance.now()
      el.dispatchEvent(
        new TransitionEvent(type, { bubbles: true, propertyName }),
      )
      out[name] = [calls, +(performance.now() - t).toFixed(2)]
    }
    send('colour ends on the bar', bar, 'transitionend', 'background-color')
    send(
      'background-image ends on the bar',
      bar,
      'transitionend',
      'background-image',
    )
    send(
      'colour is cancelled on the bar',
      bar,
      'transitioncancel',
      'background-color',
    )
    send(
      'one of a button',
      bar.querySelector('button'),
      'transitionend',
      'opacity',
    )
    send(
      'one of the copy',
      bar.querySelector('[inert]'),
      'transitionend',
      'opacity',
    )
    out.heard = [...heard]
    unmount()
    await frames2()
    send('on a bar that is gone', bar, 'transitionend', 'background-color')
    out.heardAfter = [...heard]
    return out
  })
  console.log('TURNCOST', E, J(cost))
  // What the bar's own styles start as it scrolls.
  for (const props of [
    {},
    { trailing: 'add' },
    { collapsedHeadline: 'Short' },
  ]) {
    await p.mount({ props })
    await p.page.waitForTimeout(200)
    await p.page.evaluate(() => ev.splice(0))
    for (const o of [5, 50, 300, 0]) {
      await p.at(o)
      await p.page.waitForTimeout(400)
    }
    console.log(
      'TURNEVENTS',
      E,
      J(props),
      J(
        await p.page.evaluate(() =>
          ev
            .splice(0)
            .filter(
              (e) => e[0] !== 'transitionstart' && e[0] !== 'transitionrun',
            )
            .map((e) => e.join(' ')),
        ),
      ),
    )
  }
  await p.browser.close()
})

// F. A page that changes length while it rests on the way.
await go('length', async () => {
  const p = await openPage(E)
  const CASES = {
    'one line': { props: SUB },
    'one line lg': { props: { size: 'lg', ...SUB } },
    'one line without': {},
    'two lines': { w: 320, props: { headline: T2, ...SUB } },
    'three lines': { w: 320, props: { ...three, headline: T3, ...SUB } },
  }
  for (const [name, s] of Object.entries(CASES)) {
    for (const impl of ['new']) {
      const r = await p.page.evaluate(
        async ({ spec, impl }) => {
          const step = impl === 'new' ? 1 : 2
          const look = () => {
            const x = rd()
            const own = x.sub ? x.sub[0] * x.sub[1] : 1
            return {
              o: x.o,
              t: Math.max(x.op, x.cop),
              s: x.sub ? Math.max(own > 0.97 ? 1 : own, x.small) : 1,
              own,
              small: x.small ?? 0,
              travels: !!vars()['--app-bar-travel'],
              at: x.hs,
              w: x.he[0] - x.hs[0],
              op: x.op,
              cop: x.cop,
            }
          }
          mount({ impl, ...spec })
          await frames2()
          const head = document.querySelector('header').offsetHeight
          const set = (room) =>
            (document.getElementById('content').style.blockSize =
              400 - head + room + 'px')
          const end = parseFloat(vars()['--app-bar-rule-to'])
          const R = { shorter: [], later: [], jumps: { shorter: 0, longer: 0 } }
          for (let L = 20; L < end; L += step) {
            // It becomes shorter while it rests further down.
            mount({ impl, ...spec, body: 2000 })
            await frames2()
            const from = Math.min(end - 1, L + 6)
            await at(from)
            const before = look()
            set(L)
            await frames2()
            await frames2()
            const x = look()
            if (x.t < 0.97 || x.s < 0.97)
              R.shorter.push([
                L,
                +x.t.toFixed(2),
                +x.own.toFixed(2),
                +x.small.toFixed(2),
              ])
            // Further up by a pixel, and back at the end: what a reader tries.
            await at(L - 2)
            const y = look()
            await at(9999)
            const z = look()
            await at(0)
            await frames2()
            await at(9999)
            const q = look()
            if (z.t < 0.97 || z.s < 0.97)
              R.later.push([
                L,
                'after a nudge',
                +z.t.toFixed(2),
                +z.s.toFixed(2),
              ])
            if (q.t < 0.97 || q.s < 0.97)
              R.later.push([
                L,
                'after the top',
                +q.t.toFixed(2),
                +q.s.toFixed(2),
              ])
            // How far the headline is from where it was, at one offset.
            mount({ impl, ...spec, body: 2000 })
            await frames2()
            const m = Math.max(1, Math.min(L - 1, 34))
            await at(m)
            const a = look()
            set(L)
            await frames2()
            await at(m + 1)
            const b = look()
            if (a.op > 0.5 && b.op > 0.3)
              R.jumps.shorter = Math.max(
                R.jumps.shorter,
                Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]),
                Math.abs(a.w - b.w),
              )
            mount({ impl, ...spec, body: 400 - head + L })
            await frames2()
            await at(m)
            const c = look()
            set(900)
            await frames2()
            await at(m + 1)
            const d = look()
            if (c.op > 0.5 && d.op > 0.3)
              R.jumps.longer = Math.max(
                R.jumps.longer,
                Math.hypot(c.at[0] - d.at[0], c.at[1] - d.at[1]),
                Math.abs(c.w - d.w),
              )
          }
          // A page whose rows come after the bar, read to its end at once.
          R.async = []
          for (let L = 20; L < end; L += step) {
            mount({ impl, ...spec, body: 0 })
            await frames2()
            set(L)
            await frames2()
            await at(9999)
            const x = look()
            if (x.t < 0.97 || x.s < 0.97)
              R.async.push([
                L,
                +x.t.toFixed(2),
                +x.own.toFixed(2),
                +x.small.toFixed(2),
              ])
          }
          R.asyncSteps = []
          for (let L = 20; L < end; L += step) {
            mount({ impl, ...spec, body: 0 })
            await frames2()
            set(L)
            await frames2()
            for (let o = 7; o < L; o += 7) await at(o)
            await at(9999)
            const x = look()
            if (x.t < 0.97 || x.s < 0.97)
              R.asyncSteps.push([
                L,
                +x.t.toFixed(2),
                +x.own.toFixed(2),
                +x.small.toFixed(2),
              ])
          }
          return R
        },
        { spec: s, impl },
      )
      const g = (a) =>
        a.length
          ? `${a.length} lengths ${J(a.length > 8 ? [...a.slice(0, 5), '…', ...a.slice(-3)] : a)}`
          : 'none'
      console.log(
        'LENGTH',
        E,
        name,
        impl,
        '\n   rests short of a title or a subtitle, page made shorter [length, title, own, small]:',
        g(r.shorter),
        '\n   still so later:',
        g(r.later),
        '\n   page that grew after the bar came, straight to the end:',
        g(r.async),
        '\n   the same by 7px:',
        g(r.asyncSteps),
        '\n   jumps',
        r1(r.jumps.shorter),
        r1(r.jumps.longer),
      )
    }
  }
  // Pictures of one that rests so.
  const cells = []
  for (const impl of ['old', 'last', 'new']) {
    await p.mount({ impl, props: SUB })
    const head = await p.page.evaluate(
      () => document.querySelector('header').offsetHeight,
    )
    for (const L of [58, 62, 66, 70, 74]) {
      await p.mount({ impl, props: SUB })
      await p.at(L + 6)
      await p.page.evaluate(
        (h) => (document.getElementById('content').style.blockSize = h + 'px'),
        400 - head + L,
      )
      await p.page.waitForTimeout(100)
      cells.push([
        `${impl} made ${L}px long`,
        await p.page.screenshot({
          clip: { x: 0, y: 0, width: 390, height: 150 },
        }),
      ])
    }
  }
  await p.sheet(`${E}-length`, cells, 300, 5)
  await p.browser.close()
})

// G. Every length of a short page.
await go('lengths', async () => {
  const p = await openPage(E)
  for (const size of ['md', 'lg'])
    for (const [name, s] of Object.entries({
      'one line': { props: SUB },
      'one line and a kicker': { props: { kicker: 'Kicker', ...SUB } },
      'one line, no subtitle': {},
      'two lines': { w: 320, props: { headline: T2, ...SUB } },
      'three lines': { w: 320, props: { ...three, headline: T3, ...SUB } },
      'three lines, no subtitle': { w: 320, props: { ...three, headline: T3 } },
      'wrapped subtitle': { w: 320, props: { ...WRAP } },
      'wrapped, two lines': { w: 320, props: { headline: T2, ...WRAP } },
      'doubled type': { css: TOK2, props: { headline: 'Item', ...SUB } },
      'zoom 2': { w: 210, h: 200, around: { zoom: 2 }, props: SUB },
      tall80: { props: { trailing: 'tall80', ...SUB } },
    }))
      for (const impl of ['last', 'new']) {
        const { css, ...rest } = s
        await p.css('own', css)
        const spec = { impl, ...rest, props: { ...rest.props, size } }
        const r = await p.page.evaluate(async (spec) => {
          mount(spec)
          await frames2()
          const head = document.querySelector('header').offsetHeight,
            h = spec.h ?? 400
          const end = parseFloat(vars()['--app-bar-rule-to'])
          const poor = [],
            fades = []
          for (let L = 1; L <= end + 2; L++) {
            mount({ ...spec, body: h - head + L })
            await frames2()
            if (document.getElementById('scroller').scrollHeight - h < L - 1)
              continue
            await at(9999)
            const x = rd()
            const t = Math.max(x.op, x.cop),
              own = x.sub ? x.sub[0] * x.last : 1,
              s = x.sub ? Math.max(own, x.small) : 1
            if (t < 0.99 || s < 0.97)
              poor.push([L, +t.toFixed(2), +s.toFixed(2)])
            if (!vars()['--app-bar-travel']) fades.push(L)
          }
          return { end, poor, fades }
        }, spec)
        console.log(
          'SHORTEVERY',
          E,
          size,
          name,
          impl,
          'to',
          r.end,
          'fades across',
          r.fades.length
            ? `${r.fades.length}px ${r.fades[0]}..${r.fades.at(-1)}`
            : '0',
          'poor',
          r.poor.length ? `${r.poor.length} ${J(r.poor.slice(0, 14))}` : 'none',
        )
        await p.css('own')
      }
  await p.browser.close()
})

// H. Text at 200%, a subtitle that wraps, other slots.
await go('large', async () => {
  const p = await openPage(E)
  for (const size of ['md', 'lg'])
    for (const [name, s] of Object.entries({
      'doubled type': { css: TOK2, props: { headline: 'Item', ...SUB } },
      'doubled type, two lines': {
        css: TOK2,
        props: { headline: 'Two lines of it', ...SUB },
      },
      'zoom 2': { w: 210, h: 200, around: { zoom: 2 }, props: SUB },
      'zoom 2, two lines': {
        w: 210,
        h: 200,
        around: { zoom: 2 },
        props: { headline: L1, ...SUB },
      },
      'wrapped subtitle': { w: 320, props: WRAP },
      'wrapped subtitle, 390': { props: WRAP },
      'wrapped, two lines': { w: 320, props: { headline: T2, ...WRAP } },
      'wrapped, three lines': {
        w: 320,
        props: { ...three, headline: T3, ...WRAP },
      },
      tall80: { props: { trailing: 'tall80', ...SUB } },
      tall120: { props: { trailing: 'tall120', ...SUB } },
      'tall80, two lines': {
        w: 320,
        props: { trailing: 'tall80', headline: T2, ...SUB },
      },
      'padding at the top': {
        props: { style: { paddingBlockStart: 30 }, ...SUB },
      },
      'something before it': { before: 60, props: SUB },
      'a wide slot': {
        props: { leading: 'wide', trailing: null, headline: 'Item', ...SUB },
      },
      'too long': { w: 320, props: { ...three, headline: LONG, ...SUB } },
      low: { props: { headline: 'low', ...SUB } },
      'tall icon': { props: { headline: 'clipicon', ...SUB } },
    }))
      for (const impl of ['old', 'last', 'new']) {
        const { css, ...rest } = s
        await p.css('own', css)
        await p.mount({ impl, ...rest, props: { ...rest.props, size } })
        const r = await sweepOf(p, 200)
        console.log(
          'LARGE',
          E,
          size,
          name,
          `lines ${r[0][8]}`,
          impl,
          (await p.vars())['--app-bar-travel'] ? 'travels' : 'fades',
          report(r),
        )
        await p.css('own')
      }
  await p.browser.close()
})

// I. Whose opacity is read where, and what assistive technology is given.
await go('block', async () => {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const p = await openPage(E, { reducedMotion })
    for (const [name, props] of Object.entries({
      travels: SUB,
      collapsedHeadline: { collapsedHeadline: 'Short', ...SUB },
      centre: { align: 'center', ...SUB },
      sm: { size: 'sm', ...SUB },
      'collapsed true': { collapsed: true, ...SUB },
      'collapsed false': { collapsed: false, ...SUB },
      label: { trailing: 'add', ...SUB },
    }))
      for (const impl of ['last', 'new']) {
        await p.mount({ impl, w: 360, props })
        const row = []
        for (const o of [0, 40, 60, 300]) {
          await p.at(o)
          await p.page.waitForTimeout(name === 'label' ? 500 : 20)
          row.push(
            await p.page.evaluate(() => {
              const c = document.querySelector('header [inert]')
              return c
                ? [c, ...c.children].map(
                    (e) => +(+getComputedStyle(e).opacity).toFixed(2),
                  )
                : 'no block'
            }),
          )
        }
        const tree = []
        for (const o of [0, 60, 300]) {
          await p.at(o)
          tree.push(await p.page.locator('header').ariaSnapshot())
        }
        const attrs = await p.page.evaluate(() => {
          const c = document.querySelector('header [inert]')
          return c && [c.getAttribute('aria-hidden'), c.inert]
        })
        console.log(
          'BLOCK',
          E,
          reducedMotion,
          name,
          impl,
          '[block, title, subtitle] at 0, 40, 60, 300:',
          J(row),
          J(attrs),
          'tree',
          tree.every((t) => t === tree[0])
            ? 'the same at each offset'
            : 'CHANGES',
          tree[0].replace(/\n/g, ' / '),
        )
      }
    await p.browser.close()
  }
})

// J. A button that gives up its label, over both lines, frame by frame.
await go('label', async () => {
  const p = await openPage(E)
  for (const [ln, lp] of [
    ['one', { headline: L1 }],
    ['lg', { size: 'lg', headline: 'Headline one' }],
    ['two', { headline: T2 }],
    ['bare', { headline: L1, subtitle: undefined }],
  ])
    for (const impl of ln === 'one' ? ['prev', 'new'] : ['new'])
      for (const seq of [
        [500],
        [500, 0],
        [500, 0, 500],
        [60, 10, 65, 300],
        [30, 200],
        [70, 0],
      ])
        for (const gap of [60, 200, 500]) {
          await p.mount({
            impl,
            w: 340,
            props: { trailing: 'add', ...SUB, ...lp },
          })
          await p.page.waitForTimeout(100)
          const r = await p.page.evaluate(
            async ({ seq, gap }) => {
              const s = document.getElementById('scroller')
              let go = true,
                title = 1,
                under = 0,
                both = 0,
                odd = 0,
                n = 0
              const f = (async () => {
                while (go) {
                  await new Promise(requestAnimationFrame)
                  n++
                  const x = rd()
                  title = Math.min(title, Math.max(x.op, x.cop))
                  if (Math.min(x.op, x.cop) > 0.01) both++
                  if (Math.abs(x.op + x.cop - 1) > 0.02) odd++
                  const c = document.querySelector('header [inert]')
                  const b = [...document.querySelectorAll('header button')]
                    .at(-1)
                    .getBoundingClientRect()
                  for (const [i, line] of [...c.children].entries()) {
                    const g = document.createRange()
                    g.selectNodeContents(line)
                    const q = g.getBoundingClientRect()
                    if (
                      (i ? x.small : x.cop) > 0.05 &&
                      b.left <
                        Math.min(q.right, c.getBoundingClientRect().right) - 1
                    )
                      under++
                  }
                }
              })()
              for (const o of seq) {
                s.scrollTop = o
                await new Promise((r) => setTimeout(r, gap))
              }
              await new Promise((r) => setTimeout(r, 700))
              go = false
              await f
              const x = rd()
              return [
                +title.toFixed(2),
                under,
                n,
                [x.op, x.cop, x.small].map((v) => v && +v.toFixed(2)),
                both,
                odd,
              ]
            },
            { seq, gap },
          )
          console.log(
            'LABELS',
            E,
            ln,
            impl,
            'frames with both',
            r[4],
            'not adding to one',
            r[5],
            seq.join('>'),
            gap,
            'least title',
            r[0],
            'frames with a line under the button',
            r[1],
            'of',
            r[2],
            'at the end [headline, title, small]',
            J(r[3]),
          )
        }
  await p.browser.close()
})
await go('film', async () => {
  const p = await openPage(E, { deviceScaleFactor: 2 })
  for (const [name, s] of Object.entries({
    one: { props: SUB },
    lg: { props: { size: 'lg', ...SUB } },
    two: { w: 320, props: { headline: T2, ...SUB } },
    three: { w: 320, props: { ...three, headline: T3, ...SUB } },
    wrapped: { w: 320, props: WRAP },
  })) {
    const cells = []
    await p.mount({ impl: 'new', ...s })
    const v = await p.vars()
    const f = (k) => parseFloat(v[`--app-bar-${k}`])
    const a = Math.min(f('small-from'), f('dock-from')) - 14,
      b = Math.max(f('small-to'), f('swap-to')) + 2
    for (const impl of ['last', 'new']) {
      await p.mount({ impl, ...s })
      for (let i = 0; i < 12; i++) {
        const o = Math.round(a + ((b - a) * i) / 11)
        await p.at(o)
        cells.push([
          `${impl} ${o}`,
          await p.page.screenshot({
            clip: { x: 0, y: 0, width: 300, height: 110 },
          }),
        ])
      }
    }
    await p.sheet(`${E}-film-${name}`, cells, 300, 6)
    console.log('FILM', name, J(v))
  }
  await p.browser.close()
})
// K. A column that starts part of the way through a pixel, at rest.
await go('half', async () => {
  for (const [k, reducedMotion, scheme] of [
    [1, 'no-preference', 'light'],
    [1, 'no-preference', 'dark'],
    [2, 'no-preference', 'light'],
    [2, 'no-preference', 'dark'],
    [1.5, 'no-preference', 'light'],
    [2, 'reduce', 'light'],
  ]) {
    const p = await openPage(E, {
      deviceScaleFactor: k,
      reducedMotion,
      viewport: { width: 1280, height: 700 },
    })
    await p.css('scheme', `:root{color-scheme:${scheme}}`)
    const cells = []
    const tally = {}
    for (const [wn, wide] of [
      ['.5', 671],
      ['.25', 671.5],
      ['.75', 670.5],
      ['.0', 672],
    ])
      for (const [kind, where] of [
        [
          'window',
          { win: 1, around: { inlineSize: wide, marginInline: 'auto' } },
        ],
        [
          'pane',
          { w: wide, around: { inlineSize: wide, marginInline: 'auto' } },
        ],
        ['bar as wide as the window', { win: 1, own: wide }],
      ])
        for (const size of ['md', 'lg'])
          for (const [kn, extra] of [
            ['bare', {}],
            ['words', { kicker: 'Kicker of words' }],
            ['icon and words, subtitle', { kicker: 'kickericon', ...SUB }],
            [
              'icon and words in a row, subtitle',
              { kicker: 'kickerflex', ...SUB },
            ],
            ['no leading, words', { kicker: 'Kicker of words', leading: null }],
          ])
            for (const dir of ['ltr', 'rtl']) {
              if (dir === 'rtl' && (wn !== '.5' || size === 'lg')) continue
              const { own, ...rest } = where
              const shots = [],
                boxes = []
              for (const impl of ['old', 'new']) {
                await p.mount({
                  impl,
                  dir,
                  ...rest,
                  props: {
                    size,
                    headline: 'Headline words',
                    ...(own ? { contentMaxInlineSize: own + 'px' } : {}),
                    ...extra,
                  },
                })
                await p.page.waitForTimeout(40)
                shots.push(
                  await p.page.screenshot({
                    clip: { x: 0, y: 0, width: 1280, height: 220 },
                  }),
                )
                boxes.push(
                  await p.page.evaluate(() => {
                    const h = document.querySelector('h1')
                    return [
                      h.previousElementSibling,
                      h,
                      h.nextElementSibling,
                    ].map((e) => {
                      if (!e) return null
                      const r = document.createRange()
                      r.selectNodeContents(e)
                      const b = r.getBoundingClientRect()
                      return [b.left, b.top, b.right, b.bottom]
                    })
                  }),
                )
              }
              const cmp = (a, b, box) =>
                p.page.evaluate(
                  async ([a, b, [l, t, r, m], k]) => {
                    const px = async (s) => {
                      const i = new Image()
                      i.src = 'data:image/png;base64,' + s
                      await i.decode()
                      const c = document.createElement('canvas')
                      c.width = i.width
                      c.height = i.height
                      const x = c.getContext('2d')
                      x.drawImage(i, 0, 0)
                      return x.getImageData(0, 0, i.width, i.height)
                    }
                    const A = await px(a),
                      B = await px(b)
                    let best = [0, 1e12],
                      zero
                    for (let dx = -3; dx <= 3; dx++)
                      for (let dy = -2; dy <= 2; dy++) {
                        let n = 0
                        for (let y = Math.floor(t * k) - 2; y < m * k + 2; y++)
                          for (
                            let x = Math.floor(l * k) - 6;
                            x < r * k + 6;
                            x++
                          ) {
                            const p = (y * A.width + x) * 4,
                              q = ((y + dy) * A.width + x + dx) * 4
                            n += Math.abs(A.data[p] - (B.data[q] ?? 0))
                          }
                        if (!dx && !dy) zero = n
                        if (n < best[1]) best = [[dx, dy], n]
                      }
                    return zero === 0
                      ? 'same'
                      : zero === best[1]
                        ? 'redrawn in place ' + zero
                        : `moved ${best[0]} (${zero}>${best[1]})`
                  },
                  [a.toString('base64'), b.toString('base64'), box, k],
                )
              const names = ['kicker', 'headline', 'subtitle']
              const row = []
              for (const [i, impl] of [[1, 'now']])
                for (let j = 0; j < 3; j++)
                  if (boxes[0][j])
                    row.push([
                      impl,
                      names[j],
                      await cmp(shots[0], shots[i], boxes[0][j]),
                    ])
              const bad = row.filter((r) => r[2] !== 'same')
              for (const r of row) {
                const key = `${r[0]} ${r[1]} ${r[2].split(' ').slice(0, 2).join(' ')}`
                tally[key] = (tally[key] ?? 0) + 1
              }
              if (bad.length)
                console.log(
                  'HALF',
                  E,
                  k,
                  reducedMotion,
                  scheme,
                  wn,
                  kind,
                  size,
                  kn,
                  dir,
                  'headline starts at',
                  boxes.map((b) => r1(b[1][0])).join('/'),
                  bad.length ? J(bad) : 'all same',
                )
              if (
                wn === '.5' &&
                kind === 'window' &&
                size === 'md' &&
                dir === 'ltr' &&
                kn !== 'bare'
              ) {
                const [l, t] = boxes[0][1]
                for (const [i, n] of ['0.73.0', 'now'].entries()) {
                  const q = await p.ctx.newPage()
                  await q.setViewportSize({ width: 300, height: 110 })
                  await q.setContent(
                    `<body style="margin:0"><div style="width:300px;height:110px;overflow:hidden;position:relative"><img style="position:absolute;width:1280px;left:${-Math.floor(l) + 10}px;top:${-Math.floor(t) + 30}px" src="data:image/png;base64,${shots[i].toString('base64')}">`,
                  )
                  await q.waitForTimeout(60)
                  cells.push([`${n} ${kn}`, await q.screenshot()])
                  await q.close()
                }
              }
            }
    console.log('HALFTALLY', E, k, reducedMotion, scheme, J(tally))
    await p.sheet(`${E}-half-${k}-${reducedMotion}-${scheme}`, cells, 300, 4)
    await p.browser.close()
  }
})
console.log('END NEXT', E)
