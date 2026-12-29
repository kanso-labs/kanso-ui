/* oxlint-disable */
import { J, L1, openPage, OUT, part, r1, T2, T3 } from './lib.mjs'
const E = process.argv[2]
const isC = E === 'chromium'
const SUB = { subtitle: 'Supporting line' }
const LONG = 'A headline of more than one line'
const three = { trailing: 'three' }

// 1. Where nothing travels: byte for byte what main draws, at each offset.
const fall = {
  collapsedHeadline: {
    props: { collapsedHeadline: 'Short', kicker: 'Kicker', ...SUB },
  },
  centre: { props: { align: 'center' } },
  sm: { props: { size: 'sm' } },
  web: { props: { variant: 'web', size: 'sm' } },
  heldTrue: { props: { collapsed: true } },
  heldFalse: { props: { collapsed: false } },
  reducedMd: { reduced: 1, props: { kicker: 'Kicker', ...SUB, headline: T2 } },
  reducedLg: { reduced: 1, props: { size: 'lg' } },
  reducedAdd: { reduced: 1, props: { trailing: 'add' } },
  print: { print: 1, props: { headline: T2, kicker: 'Kicker', ...SUB } },
  printLong: { print: 1, w: 320, props: { headline: LONG, ...three } },
  printHug: {
    print: 1,
    props: { leading: 'wide', trailing: null, headline: 'Item' },
  },
  sheerLong: {
    w: 320,
    props: {
      ...three,
      headline: T2,
      style: { backgroundColor: 'rgb(200 0 0 / 0.5)' },
    },
  },
  wideTooFar: {
    w: 390,
    props: {
      leading: 'wide',
      trailing: null,
      headline: 'Headline of a line as wide as it gets here',
    },
  },
  wideTwoLines: {
    w: 320,
    props: { leading: 'wide', trailing: null, headline: T2 },
  },
  bigSection: {
    css: ':root{--kui-typography-t-section-line-height:40px;--kui-typography-t-section-size:34px}',
    props: { headline: T2, ...SUB },
  },
  reducedForced: { reduced: 1, forced: 1, props: { headline: T2, ...SUB } },
}
await part('parity', async () => {
  for (const [name, c] of Object.entries(fall)) {
    const p = await openPage(E, {
      reducedMotion: c.reduced ? 'reduce' : 'no-preference',
      forcedColors: c.forced ? 'active' : 'none',
    })
    if (c.css) await p.css('own', c.css)
    const bad = []
    let travels
    for (const o of [0, 10, 22, 26, 30, 40, 55, 65, 72, 90, 300]) {
      const s = []
      for (const impl of ['old', 'new']) {
        await p.mount({ impl, w: c.w, props: c.props })
        await p.at(o)
        if (c.print) await p.page.emulateMedia({ media: 'print' })
        await p.page.waitForTimeout(c.props.trailing === 'add' ? 500 : 30)
        s.push(await p.page.screenshot())
        if (c.print) await p.page.emulateMedia({ media: null })
        if (impl === 'new')
          travels = (await p.vars())['--app-bar-travel'] !== undefined
      }
      if (!s[0].equals(s[1])) {
        const d = await p.diff(...s)
        if (d.n) bad.push([o, d.n, d.max])
      }
    }
    console.log(
      'PARITY',
      E,
      name,
      'travels',
      travels,
      bad.length ? 'DIFFERS ' + J(bad) : 'identical',
    )
    await p.browser.close()
  }
})
if (!isC)
  await part('no timelines', async () => {
    const p = await openPage(
      E,
      {},
      {
        firefoxUserPrefs: {
          'layout.css.scroll-driven-animations.enabled': false,
        },
      },
    )
    for (const [name, s] of Object.entries({
      md: {},
      two: { w: 320, props: { headline: T2 } },
      long: { w: 320, props: { ...three, headline: LONG } },
      rtl: { dir: 'rtl' },
      kicker: { props: { size: 'lg', kicker: 'Kicker', ...SUB } },
      hug: { props: { leading: 'wide', trailing: null, headline: 'Item' } },
    })) {
      const bad = []
      for (const o of [0, 22, 30, 45, 66, 300]) {
        const b = []
        for (const impl of ['old', 'new']) {
          await p.mount({ impl, ...s })
          await p.at(o)
          b.push(await p.page.screenshot())
        }
        const d = await p.diff(...b)
        if (d.n) bad.push([o, d])
      }
      console.log('NOTIMELINES', name, bad.length ? J(bad) : 'identical')
    }
    await p.browser.close()
  })

// 2. At rest, travelling layouts against main; and at each offset, with and
// without the colour handed through the words.
const rich = {
  md: {},
  lg: { props: { size: 'lg' } },
  two: { w: 320, props: { headline: T2 } },
  long: { w: 320, props: { ...three, headline: LONG } },
  long3: { w: 320, props: { ...three, headline: T3 } },
  longLg: { w: 320, props: { ...three, size: 'lg', headline: L1 } },
  longRtl: { w: 320, dir: 'rtl', props: { ...three, headline: LONG } },
  colored: { w: 320, props: { ...three, headline: 'colored' } },
  gradient: { w: 320, props: { ...three, headline: 'gradient' } },
  iconlong: { w: 320, props: { ...three, headline: 'iconlong' } },
  bigicon: { w: 320, props: { ...three, headline: 'bigicon' } },
  chip: { w: 320, props: { ...three, headline: 'chip' } },
  shadow: { w: 320, props: { ...three, headline: 'shadow' } },
  hug: { props: { leading: 'wide', trailing: null, headline: 'Item' } },
  hugRtl: {
    dir: 'rtl',
    props: { leading: 'wide', trailing: null, headline: 'Item' },
  },
  kicker: {
    w: 320,
    props: { ...three, headline: LONG, kicker: 'Kicker', ...SUB },
  },
  bgimage: {
    w: 320,
    props: {
      ...three,
      headline: LONG,
      style: { backgroundImage: 'linear-gradient(90deg, gold, deepskyblue)' },
    },
  },
}
const modes = {
  light: {},
  dark: { colorScheme: 'dark' },
  forced: { forcedColors: 'active' },
  forcedDark: { forcedColors: 'active', colorScheme: 'dark' },
}
const OFF =
  'header h1, header > div > div:has(> h1){background-clip:border-box!important;background-color:transparent!important} header h1::after{display:none!important}'
await part('rest', async () => {
  for (const [mode, opts] of Object.entries(modes)) {
    const p = await openPage(E, { deviceScaleFactor: 2, ...opts })
    for (const [name, s] of Object.entries(rich)) {
      const b = []
      for (const impl of ['old', 'new']) {
        await p.mount({ impl, ...s })
        b.push(await p.page.screenshot())
      }
      const v = await p.vars()
      const d = await p.diff(...b)
      const words = []
      if (v['--app-bar-fade'] && mode !== 'dark')
        for (const o of [2, 6, 12, 20, 30, 45, 60, 68]) {
          await p.at(o)
          const on = await p.page.screenshot()
          const x = await p.rd()
          await p.css('off', OFF)
          await p.page.evaluate(() => frames2())
          const off = await p.page.screenshot()
          await p.css('off')
          const clear =
            s.dir === 'rtl'
              ? [(x.roomStart + 26) * 2, 0, 840, x.foot * 2]
              : [0, 0, (x.roomEnd - 26) * 2, x.foot * 2]
          const dd = await p.diff(on, off, clear)
          if (dd.n) words.push([o, dd.n, dd.max, dd.box])
        }
      console.log(
        'REST',
        E,
        mode,
        name,
        'travels',
        v['--app-bar-travel'] !== undefined,
        'fade',
        v['--app-bar-fade'] !== undefined,
        'hug',
        v['--app-bar-hug'] ?? '-',
        d.n ? 'DIFFERS ' + J(d) : 'identical',
        words.length ? 'WORDS ' + J(words) : '',
      )
    }
    await p.browser.close()
  }
})

// 3. The travel: at the dock, sideways, titles and subtitles.
const sweep = {
  md: {},
  lg: { props: { size: 'lg' } },
  two: { w: 320, props: { headline: T2 } },
  kicker: { props: { kicker: 'Kicker', ...SUB } },
  rtl: { dir: 'rtl', props: { headline: L1 } },
  icon: { props: { headline: 'icon' } },
  tall80: { props: { trailing: 'tall80' } },
  tall120: { props: { trailing: 'tall120' } },
  tall160: { props: { trailing: 'tall160' } },
  tall160two: { w: 320, props: { trailing: 'tall160', headline: T2 } },
  wide130short: {
    w: 320,
    props: { leading: 'wide130', trailing: null, headline: 'Item' },
  },
  wide160short: {
    w: 320,
    props: { leading: 'wide160', trailing: null, headline: 'Item' },
  },
  wide200short: {
    props: { leading: 'wide', trailing: null, headline: 'Item' },
  },
  wide200rtl: {
    dir: 'rtl',
    props: { leading: 'wide', trailing: null, headline: 'Item' },
  },
  wide200lg: {
    props: { size: 'lg', leading: 'wide', trailing: null, headline: 'Item' },
  },
  slotText: { props: { trailing: 'Trailing text here', headline: L1 } },
  window: { win: 1 },
  before: { before: 100 },
  bodyMargin: { props: { style: { paddingBlockStart: 30 } } },
  zoom2: { w: 210, h: 200, around: { zoom: 2 }, props: {} },
  text200: { css: 'html{font-size:200%}', props: {} },
  text200two: { css: 'html{font-size:200%}', props: { headline: T2, ...SUB } },
  tokens2: {
    css: ':root{--kui-typography-t-section-size:44px;--kui-typography-t-section-line-height:56px;--kui-typography-t-headline-size:56px;--kui-typography-t-headline-line-height:72px}',
    props: { headline: 'Item', ...SUB },
  },
}
await part('sweep', async () => {
  const p = await openPage(E, { deviceScaleFactor: 2 })
  for (const [name, s] of Object.entries(sweep)) {
    await p.css('own', s.css)
    await p.mount(s)
    const r = await p.page.evaluate(async () => {
      const out = [],
        v = vars()
      const max = Math.min(260, (parseFloat(v['--app-bar-rule-to']) || 120) + 6)
      for (let o = 0; o <= max; o++) {
        await at(o)
        out.push(rd())
      }
      const back = []
      for (let o = max; o >= 0; o -= 7) {
        await at(o)
        back.push(rd())
      }
      return { v, out, back }
    })
    const dock = parseFloat(r.v['--app-bar-dock-from'])
    const a = r.out.filter((x) => x.o >= dock && x.op > 0.01)
    const mx = (f) => (a.length ? r1(Math.max(...a.map(f).map(Math.abs))) : '-')
    const back = Math.max(
      ...r.back.map((b) => {
        const f = r.out.find((x) => x.o === b.o)
        return f
          ? Math.max(
              Math.abs(f.hs[0] - b.hs[0]),
              Math.abs(f.hs[1] - b.hs[1]),
              Math.abs(f.op - b.op),
            )
          : 0
      }),
    )
    console.log(
      'SWEEP',
      E,
      name,
      'dock',
      r1(dock),
      'end',
      r.v['--app-bar-rule-to'],
      'dx',
      mx((x) => x.hs[0] - x.cs[0]),
      'dy',
      mx((x) => x.hs[1] - x.cs[1]),
      'ex',
      mx((x) => x.he[0] - x.ce[0]),
      'sideways',
      Math.max(...r.out.map((x) => x.sw)),
      'leastTitle',
      r1(Math.min(...r.out.map((x) => Math.max(x.op, x.cop)))),
      'leastSum',
      r1(Math.min(...r.out.map((x) => x.op + x.cop))),
      'way back',
      r1(back),
    )
    await p.css('own')
  }
  // The two subtitles, by opacity and by how much of each one is in sight.
  for (const [name, s] of Object.entries({
    one: { props: { ...SUB } },
    lg: { props: { size: 'lg', ...SUB } },
    two: { w: 320, props: { headline: T2, ...SUB } },
    three: { w: 320, props: { ...three, headline: T3, ...SUB } },
  }))
    for (const impl of ['old', 'last', 'new']) {
      await p.mount({ impl, ...s })
      const r = await p.page.evaluate(async () => {
        const out = []
        for (let o = 0; o <= 200; o++) {
          await at(o)
          const x = rd()
          out.push([o, x.sub[0], x.sub[1], x.small, x.op, x.cop])
        }
        return out
      })
      const run = (f) => {
        const h = r.filter(f).map((x) => x[0])
        return h.length ? `${h[0]}..${h.at(-1)} (${h.length})` : 'none'
      }
      console.log(
        'SUBTITLE',
        E,
        name,
        impl,
        'both under .3 by opacity',
        run((x) => Math.max(x[1], x[3]) < 0.3),
        '| by sight',
        run((x) => Math.max(x[1] * x[2], x[3]) < 0.3),
        '| both over .3 in sight',
        run((x) => Math.min(x[1] * x[2], x[3]) > 0.3),
        '| title under .3',
        run((x) => Math.max(x[4], x[5]) < 0.3),
      )
    }
  await p.browser.close()
})

// 4. What of the headline is painted beside the controls, against the same page
// without the headline; and whether the patch's own paper is seen.
const INK = [
  'long',
  'long3',
  'longLg',
  'longRtl',
  'colored',
  'gradient',
  'iconlong',
  'bigicon',
  'chip',
  'shadow',
  'kicker',
  'bgimage',
]
await part('ink', async () => {
  for (const mode of ['light', 'forced']) {
    const p = await openPage(E, { deviceScaleFactor: 2, ...modes[mode] })
    for (const name of INK) {
      await p.mount(rich[name])
      const v = await p.vars()
      if (!v['--app-bar-fade']) {
        console.log(
          'INK',
          E,
          mode,
          name,
          'no fade',
          v['--app-bar-travel'] !== undefined,
        )
        continue
      }
      const dock = parseFloat(v['--app-bar-dock-from']),
        row = []
      for (const o of [
        0,
        8,
        14,
        20,
        26,
        32,
        38,
        44,
        Math.floor(dock) - 2,
        Math.ceil(dock),
        Math.ceil(dock) + 5,
        Math.ceil(dock) + 10,
      ]) {
        await p.at(o)
        const on = await p.page.screenshot()
        const x = await p.rd()
        await p.css(
          'no',
          'header h1{visibility:hidden!important} header h1::after{visibility:hidden!important}',
        )
        await p.page.evaluate(() => frames2())
        const off = await p.page.screenshot()
        await p.css('no')
        const y = [0, (x.stripFoot - 8) * 2]
        const cols =
          rich[name].dir === 'rtl'
            ? [(420 - 320) * 2, (x.roomStart - 0.5) * 2]
            : [(x.roomEnd + 0.5) * 2, 640]
        const d = await p.diff(on, off, [cols[0], y[0], cols[1], y[1]])
        const all = await p.diff(on, off, [cols[0], 0, cols[1], x.foot * 2])
        row.push([
          o,
          'strip',
          d.big,
          d.max,
          'bar',
          all.big,
          all.max,
          r1(x.after),
        ])
      }
      console.log('INK', E, mode, name, 'dock', r1(dock), J(row))
    }
    await p.browser.close()
  }
})

// 5. Pictures.
await part('pictures', async () => {
  const S = {
    ...rich,
    tall160: sweep.tall160,
    tall160two: sweep.tall160two,
    icon: sweep.icon,
    sub: { props: { ...SUB } },
    subTwo: { w: 320, props: { headline: T2, ...SUB } },
    text200two: sweep.text200two,
    add: { w: 360, props: { trailing: 'add', headline: L1 } },
  }
  const want = {
    light: Object.keys(S),
    dark: ['long', 'colored'],
    forced: ['long', 'colored', 'two', 'kicker'],
    forcedDark: ['long'],
  }
  for (const [mode, names] of Object.entries(want)) {
    const p = await openPage(E, { deviceScaleFactor: 2, ...modes[mode] })
    for (const name of names) {
      const s = S[name]
      await p.css('own', s.css)
      await p.mount(s)
      const v = await p.vars()
      const e = parseFloat(v['--app-bar-travel-to']) || 30,
        d = parseFloat(v['--app-bar-dock-from']) || 60,
        cells = []
      for (const o of [
        0,
        e / 3,
        (2 * e) / 3,
        e,
        (e + d) / 2,
        d,
        d + 4,
        d + 8,
        d + 12,
        d + 16,
        d + 26,
        300,
      ]) {
        await p.at(Math.round(o))
        if (name === 'add') await p.page.waitForTimeout(450)
        cells.push([
          `${name} ${Math.round(o)}`,
          await p.page.screenshot({
            clip: {
              x: 0,
              y: 0,
              width: s.w ?? 390,
              height: name.startsWith('text') ? 330 : 190,
            },
          }),
        ])
      }
      await p.sheet(`${E}-${mode}-${name}`, cells, s.w ?? 390)
      await p.css('own')
    }
    if (mode === 'light') {
      const cells = []
      for (const o of [0, 10, 20, 40, 58, 66]) {
        await p.mount(rich.long)
        await p.page.evaluate(() =>
          getSelection().selectAllChildren(document.querySelector('header h1')),
        )
        await p.at(o)
        cells.push([
          `selected ${o}`,
          await p.page.screenshot({
            clip: { x: 0, y: 0, width: 320, height: 190 },
          }),
        ])
      }
      await p.page.evaluate(() => getSelection().removeAllRanges())
      await p.sheet(`${E}-selected`, cells, 320, 3)
      const more = []
      for (const impl of ['old', 'new']) {
        for (const [n, s, c] of [
          ['menu', { props: { kicker: 'menu' } }],
          [
            'menu two lines',
            { w: 320, props: { kicker: 'menu', headline: T2 } },
          ],
          [
            'ring',
            { props: { leading: 'wide', trailing: null, headline: 'Item' } },
            'h1:focus{outline:3px solid blue;outline-offset:2px}',
          ],
          [
            'bg on heading',
            { props: { leading: 'wide', trailing: null, headline: 'Item' } },
            'h1{outline:1px solid red;text-align:end}',
          ],
        ]) {
          await p.css('own', c)
          await p.mount({ impl, ...s })
          if (n === 'ring')
            await p.page.evaluate(() => {
              const h = document.querySelector('h1')
              h.tabIndex = -1
              h.focus()
            })
          if (n.startsWith('menu'))
            console.log(
              'MENU',
              E,
              impl,
              n,
              J(
                await p.page.evaluate(() => {
                  const m = document
                    .getElementById('menu')
                    .getBoundingClientRect()
                  return [10, 60, 100, 180].map(
                    (y) =>
                      document.elementFromPoint(m.left + 60, m.top + y)?.id,
                  )
                }),
              ),
            )
          more.push([
            `${impl} ${n}`,
            await p.page.screenshot({
              clip: { x: 0, y: 0, width: 390, height: 300 },
            }),
          ])
          await p.css('own')
        }
      }
      await p.sheet(`${E}-rest`, more, 300, 4)
      const pr = []
      for (const impl of ['old', 'new'])
        for (const [n, s, o] of [
          ['long', rich.long, 0],
          ['long', rich.long, 40],
          ['long', rich.long, 300],
          ['hug', rich.hug, 300],
        ]) {
          await p.mount({ impl, ...s })
          await p.at(o)
          await p.page.emulateMedia({ media: 'print' })
          await p.page.waitForTimeout(60)
          pr.push([
            `print ${impl} ${n} ${o}`,
            await p.page.screenshot({
              clip: { x: 0, y: 0, width: 390, height: 220 },
            }),
          ])
          await p.page.emulateMedia({ media: null })
        }
      await p.sheet(`${E}-print`, pr, 300, 4)
    }
    await p.browser.close()
  }
})

// 6. An icon of a fixed size, by how far it is from what the title draws.
await part('icons', async () => {
  const p = await openPage(E, { deviceScaleFactor: 2 })
  const cells = []
  for (const size of ['md', 'lg'])
    for (const k of [14, 18, 20, 22, 24, 26, 28, 30, 32]) {
      await p.mount({ props: { size, headline: `icon${k}` } })
      const v = await p.vars()
      const d = parseFloat(v['--app-bar-dock-from'])
      const m = await p.page.evaluate(async (d) => {
        let both = 0
        for (let o = Math.ceil(d); o < d + 20; o++) {
          await at(o)
          const x = rd()
          if (x.op > 0.9 && x.cop > 0.3) both++
        }
        await at(Math.ceil(d) + 3)
        const g = (q) => document.querySelector(q).getBoundingClientRect()
        const a = g('h1 svg'),
          b = g('[inert] svg')
        return {
          over: both,
          dw: a.width - b.width,
          dt: a.top - b.top,
          db: a.bottom - b.bottom,
          o: [rd().op, rd().cop],
        }
      }, d)
      console.log(
        'ICONSIZE',
        E,
        size,
        k,
        m.over ? 'OVER' : 'CROSS',
        r1(m.dw),
        r1(m.dt),
        r1(m.db),
      )
      if (size === 'md')
        cells.push([
          `${k}px ${m.over ? 'over' : 'cross'}`,
          await p.page.screenshot({
            clip: { x: 0, y: 0, width: 250, height: 70 },
          }),
        ])
    }
  await p.sheet(`${E}-icons`, cells, 250, 3)
  await p.browser.close()
})

// 7. Short pages, by a pixel, and pages that change length.
await part('short', async () => {
  const p = await openPage(E)
  for (const [name, s] of Object.entries({
    one: { props: { ...SUB } },
    two: { w: 320, props: { headline: T2, ...SUB } },
    bare: {},
  }))
    for (const impl of ['old', 'new']) {
      const poor = []
      const trav = []
      await p.mount({ impl, ...s })
      const f = await p.page.evaluate(
        () => document.querySelector('header').offsetHeight,
      )
      for (let room = 4; room <= 130; room += 3) {
        await p.mount({ impl, ...s, body: 400 - f + room })
        await p.at(9999)
        const x = await p.rd()
        const title = Math.max(x.op, x.cop),
          sub = x.sub
            ? Math.max(
                x.sub[0] * (x.sub[1] > 0.95 ? 1 : x.sub[1]),
                x.small ?? 0,
              )
            : 1
        if (title < 0.95 || sub < 0.95)
          poor.push([Math.round(x.o), r1(title), r1(sub)])
        if (impl === 'new' && !(await p.vars())['--app-bar-travel'])
          trav.push(room)
      }
      console.log(
        'SHORT',
        E,
        name,
        impl,
        'rests without a whole title or subtitle at',
        J(poor),
        'cross-fades at',
        J(trav),
      )
    }
  for (const impl of ['old', 'new']) {
    await p.mount({ impl, props: { ...SUB } })
    const r = await p.page.evaluate(async () => {
      const c = document.getElementById('content'),
        f = document.querySelector('header').offsetHeight,
        out = []
      for (const room of [2000, 70, 66, 62, 58, 54, 50, 46, 42, 70]) {
        c.style.blockSize = 400 - f + room + 'px'
        await at(40)
        await frames2()
        const x = rd()
        out.push([
          room,
          x.o,
          +x.op.toFixed(2),
          +x.cop.toFixed(2),
          Math.round(x.hs[1]),
          vars()['--app-bar-travel'] ? 'travel' : 'fade',
        ])
      }
      return out
    })
    console.log('LENGTH', E, impl, J(r))
  }
  // A bar whose colour is on its way when it is looked at.
  for (const [from, to] of [
    ['rgb(200 0 0 / 0)', 'rgb(200 0 0)'],
    ['rgb(200 0 0)', 'rgb(200 0 0 / 0.2)'],
  ]) {
    const spec = (c) => ({
      w: 320,
      props: {
        ...three,
        headline: LONG,
        style: { backgroundColor: c, transition: 'background-color 200ms' },
      },
    })
    await p.mount(spec(from))
    await p.page.evaluate((s) => update(s), spec(to))
    await p.page.waitForTimeout(600)
    const v = await p.vars()
    await p.at(45)
    await p.page.screenshot({
      path: `${OUT}${E}-colour-${to.includes('/') ? 'to-sheer' : 'to-opaque'}.png`,
      clip: { x: 0, y: 0, width: 320, height: 190 },
    })
    console.log(
      'COLOUR',
      E,
      from,
      '->',
      to,
      'travels',
      v['--app-bar-travel'] !== undefined,
      'fades',
      v['--app-bar-fade'] !== undefined,
      'now',
      await p.page.evaluate(
        () =>
          getComputedStyle(document.querySelector('header')).backgroundColor,
      ),
    )
  }
  await p.browser.close()
})

// 8. Late stylesheet, a grown icon, focus, the label button.
await part('answers', async () => {
  const p = await openPage(E, { deviceScaleFactor: 2 })
  await p.mount({ props: { headline: L1, trailing: null } })
  await p.page.route('**/late.css', async (r) => {
    await new Promise((f) => setTimeout(f, 400))
    await r.fulfill({
      contentType: 'text/css',
      body: ':root{--kui-typography-t-section-tracking:3px}',
    })
  })
  console.log(
    'LATECSS',
    E,
    J(
      await p.page.evaluate(async () => {
        const l = document.createElement('link')
        l.rel = 'stylesheet'
        l.href = '/late.css'
        document.head.append(l)
        await new Promise((r) => (l.onload = r))
        await new Promise((r) => setTimeout(r, 300))
        await at(parseFloat(vars()['--app-bar-dock-from']) + 1)
        const x = rd()
        l.remove()
        await new Promise((r) => setTimeout(r, 100))
        const y = rd()
        return [x.he[0] - x.ce[0], y.he[0] - y.ce[0]]
      }),
    ),
  )
  await p.mount({ props: { headline: 'icon', trailing: null } })
  console.log(
    'ICONGROWS',
    E,
    J(
      await p.page.evaluate(async () => {
        for (const s of document.querySelectorAll('header svg#ic'))
          s.setAttribute('width', 80)
        await new Promise((r) => setTimeout(r, 300))
        await at(parseFloat(vars()['--app-bar-dock-from']) + 1)
        const x = rd()
        return x.he[0] - x.ce[0]
      }),
    ),
  )
  for (const s of [
    { props: { kicker: 'parent', ...SUB } },
    { w: 320, props: { ...three, headline: LONG, kicker: 'parent', ...SUB } },
  ]) {
    await p.mount(s)
    await p.at(400)
    await p.page.evaluate(() =>
      document.querySelector('header button').focus({ preventScroll: true }),
    )
    await p.page.keyboard.press('Tab')
    await p.page.waitForTimeout(150)
    const x = await p.rd()
    console.log(
      'HELD',
      E,
      J([x.o, x.op, x.cop, x.sub, x.after]),
      await p.page.evaluate(() => document.activeElement.textContent),
    )
    await p.page.screenshot({
      path: `${OUT}${E}-held-${s.w ?? 390}.png`,
      clip: { x: 0, y: 0, width: 390, height: 220 },
    })
    await p.page.mouse.move(200, 300)
    await p.page.mouse.wheel(0, 30)
    await p.page.waitForTimeout(400)
    const y = await p.rd()
    console.log('HELDTHENWHEEL', E, J([y.o, y.op, y.cop, y.after]))
  }
  for (const headline of [L1, T2, LONG])
    for (const seq of [
      [500],
      [500, 0],
      [500, 0, 500],
      [60, 10, 65, 300],
      [30, 200],
    ])
      for (const gap of [60, 200]) {
        await p.mount({ w: 360, props: { headline, trailing: 'add' } })
        await p.page.waitForTimeout(80)
        const r = await p.page.evaluate(
          async ({ seq, gap }) => {
            const s = document.getElementById('scroller')
            let min = 1,
              worst,
              go = true
            const t0 = performance.now()
            ;(async () => {
              while (go) {
                await new Promise(requestAnimationFrame)
                const h = document.querySelector('h1'),
                  c = document.querySelector('[inert]'),
                  t = c.firstElementChild
                const hh = +getComputedStyle(h).opacity,
                  cc =
                    +getComputedStyle(c).opacity * +getComputedStyle(t).opacity
                const v = Math.max(hh, cc)
                if (v < min) {
                  min = v
                  worst = [
                    Math.round(performance.now() - t0),
                    s.scrollTop,
                    hh,
                    cc,
                  ]
                }
              }
            })()
            for (const o of seq) {
              s.scrollTop = o
              await new Promise((r) => setTimeout(r, gap))
            }
            await new Promise((r) => setTimeout(r, 700))
            go = false
            return { min, worst }
          },
          { seq, gap },
        )
        if (r.min < 0.95 || seq.length === 1)
          console.log('LABEL', E, headline.length, seq.join('>'), gap, J(r))
      }
  await p.browser.close()
})
if (isC) {
  await part('settle', async () => {
    const t = await openPage(E, { hasTouch: true, isMobile: true })
    const cdp = await t.ctx.newCDPSession(t.page)
    await t.mount({})
    const f = await t.page.evaluate(
      () => document.querySelector('header').offsetHeight,
    )
    await t.mount({ props: SUB })
    const fs = await t.page.evaluate(
      () => document.querySelector('header').offsetHeight,
    )
    for (const [name, spec, d] of [
      ['long', {}, 30],
      ['long', {}, 50],
      ['short 45', { body: 400 - f + 45 }, 26],
      ['old short 45', { impl: 'old', body: 400 - f + 45 }, 26],
      ['short 90 sub', { body: 400 - fs + 90, props: SUB }, 50],
      ['short 90 sub', { body: 400 - fs + 90, props: SUB }, 58],
      ['short 90 sub', { body: 400 - fs + 90, props: SUB }, 66],
      ['long sub', { props: SUB }, 55],
    ]) {
      await t.mount(spec)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: 200, y: 300 }],
      })
      for (let i = 1; i <= 12; i++) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: 200, y: 300 - ((d + 15) * i) / 12 }],
        })
        await t.page.waitForTimeout(25)
      }
      await t.page.waitForTimeout(150)
      const a = (await t.rd()).o
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
      await t.page.waitForTimeout(900)
      const x = await t.rd()
      console.log(
        'SETTLE',
        name,
        a,
        '->',
        J([x.o, x.op, x.cop, x.sub, x.small]),
      )
    }
    await t.browser.close()
  })
  await part('trace', async () => {
    const q = await openPage(E)
    const c = await q.ctx.newCDPSession(q.page)
    const record = async (cats, f) => {
      const ev = [],
        on = (e) => ev.push(...e.value)
      c.on('Tracing.dataCollected', on)
      await c.send('Tracing.start', {
        transferMode: 'ReportEvents',
        traceConfig: { includedCategories: cats },
      })
      await f()
      const done = new Promise((r) => c.once('Tracing.tracingComplete', r))
      await c.send('Tracing.end')
      await done
      c.off('Tracing.dataCollected', on)
      return ev
    }
    const wide = {
        w: 320,
        props: { ...three, headline: LONG, kicker: 'Kicker', ...SUB },
      },
      fits = { props: { kicker: 'Kicker', ...SUB } }
    for (const [name, spec] of [
      ['old fits', { impl: 'old', ...fits }],
      ['last fits', { impl: 'last', ...fits }],
      ['new fits', fits],
      ['new bare', {}],
      ['last bare', { impl: 'last' }],
      ['old wide', { impl: 'old', ...wide }],
      ['last wide', { impl: 'last', ...wide }],
      ['new wide', wide],
      ['control', { control: 1 }],
    ]) {
      const a = await record(['blink.animations'], async () => {
        await q.mount(spec)
        if (spec.control)
          await q.page.evaluate(async () => {
            css(
              'w',
              '@keyframes w{from{width:10px}to{width:200px}} .w{animation:w auto linear both;animation-timeline:scroll()}',
            )
            const d = document.createElement('div')
            d.className = 'w'
            d.style.height = '10px'
            document.getElementById('content').append(d)
            await frames2()
          })
        await q.page.waitForTimeout(300)
        await q.at(20)
        await q.at(0)
      })
      const failed = a
        .filter((e) => J(e.args).includes('compositeFailed'))
        .map((e) => J(e.args.data))
      const s = await record(['devtools.timeline'], async () => {
        await q.page.mouse.move(200, 300)
        for (let i = 0; i < 14; i++) {
          await q.page.mouse.wheel(0, 8)
          await q.page.waitForTimeout(40)
        }
        await q.page.waitForTimeout(300)
      })
      const n = {}
      for (const e of s)
        if (
          ['Layout', 'UpdateLayoutTree', 'Paint', 'PrePaint'].includes(
            e.name,
          ) &&
          e.ph !== 'E'
        ) {
          n[e.name] = (n[e.name] ?? 0) + 1
          n[e.name + 'ms'] = r1((n[e.name + 'ms'] ?? 0) + (e.dur ?? 0) / 1000)
        }
      console.log(
        'TRACE',
        name,
        'animation events',
        a.length,
        'failed',
        failed.length,
        J([...new Set(failed)]).slice(0, 700),
        'scroll',
        J(n),
      )
    }
    await c.send('DOM.enable')
    await c.send('LayerTree.enable')
    for (const [name, spec] of [
      ['old', { impl: 'old', ...fits }],
      ['last', { impl: 'last', ...fits }],
      ['new', fits],
      ['old wide', { impl: 'old', ...wide }],
      ['last wide', { impl: 'last', ...wide }],
      ['new wide', wide],
    ]) {
      let L
      const f = (e) => (L = e.layers ?? L)
      c.on('LayerTree.layerTreeDidChange', f)
      await q.mount(spec)
      await q.page.waitForTimeout(400)
      c.off('LayerTree.layerTreeDidChange', f)
      console.log(
        'LAYERS',
        name,
        (L ?? []).length,
        J(
          (L ?? []).map(
            (l) => `${Math.round(l.width)}x${Math.round(l.height)}`,
          ),
        ),
      )
    }
    await q.browser.close()
  })
}
console.log('END', E)
