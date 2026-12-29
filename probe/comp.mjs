/* oxlint-disable */
import crypto from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import { J, L1, openPage, OUT, part, r1, T2, T3 } from './lib.mjs'
const E = process.argv[2]
const only = process.argv[3].split(',')
const go = (n, f) => (only.includes(n) ? part(n, f) : undefined)
const SUB = { subtitle: 'Supporting line' }
const LONG = 'A headline of more than one line'
const three = { trailing: 'three' }
const f1 = (v, k) => parseFloat(v[`--app-bar-${k}`])
const col = (m) => ({ around: { marginInlineStart: m } })
const STEPS = {
  md: {}, lg: { props: { size: 'lg' } }, sub: { props: SUB }, subLg: { props: { size: 'lg', ...SUB } },
  kicker: { props: { kicker: 'Kicker', ...SUB } }, line: { props: { headline: L1, ...SUB } }, rtl: { dir: 'rtl', props: SUB },
  narrow: { w: 320, props: SUB }, tall80: { props: { trailing: 'tall80', ...SUB } }, odd: { w: 389.5, props: SUB },
  before: { before: 37.5, props: SUB }, window: { win: 1, props: SUB }, wide: { w: 320, props: { leading: 'wide130', ...SUB } },
  add: { props: { trailing: 'add', ...SUB } }, half: { ...col(0.5), props: { headline: L1, ...SUB } }, halfLg: { ...col(0.5), props: { size: 'lg', ...SUB } },
  halfRtl: { ...col(0.5), dir: 'rtl', props: SUB }, quarter: { ...col(0.25), props: { headline: L1, ...SUB } }, halfBefore: { ...col(0.5), before: 60, props: SUB },
}
const OTHERS = {
  icon: { props: { headline: 'icon', ...SUB } }, bold: { props: { headline: 'boldlong' } }, long: { w: 320, props: { ...three, headline: LONG } },
  two: { w: 320, props: { headline: T2, ...SUB } }, three: { w: 320, props: { ...three, headline: T3, ...SUB } }, halfTwo: { ...col(0.5), w: 320, props: { headline: T2, ...SUB } },
  zoom: { w: 210, h: 200, around: { zoom: 2 }, props: SUB }, scaled: { w: 260, around: { transform: 'scale(1.5)', transformOrigin: '0 0' }, props: SUB },
  short60: { short: 60, props: SUB }, short64: { short: 64, props: SUB }, short80: { short: 80, props: SUB },
  short72half: { short: 80, ...col(0.5), props: SUB }, shortTwo: { short: 80, w: 320, props: { headline: T2 } },
  own: { props: { collapsedHeadline: 'Short', ...SUB } }, center: { props: { align: 'center', ...SUB } },
  held: { props: { collapsed: true, ...SUB } }, small: { props: { size: 'sm', ...SUB } },
}
const ALL = { ...STEPS, ...OTHERS }
const place = async (p, impl, s) => {
  const { short, ...rest } = s
  await p.mount({ impl, ...rest })
  if (short) {
    const f = await p.page.evaluate(() => document.querySelector('header').offsetHeight)
    await p.mount({ impl, ...rest, body: 400 - f + short })
  }
}

// Every offset, down and back, as pictures: this against 0.74.1.
const ident = async (k) => {
  let shots = 0, off = 0
  const run = async (p, name, s, note) => {
    const got = []
    let end, swap
    for (const impl of ['prev', 'new']) {
      await place(p, impl, s)
      if (impl === 'prev') {
        const v = await p.vars()
        end = Math.ceil(f1(v, 'rule-to') || 90) + 8
        swap = f1(v, 'swap-to') || f1(v, 'handover-to') || 40
      }
      const offs = new Set()
      for (let o = 0; o <= end; o++) offs.add(o)
      for (let o = -2; o <= 2; o += k === 1 ? 0.5 : 0.25) offs.add(swap + o)
      const way = [...offs].sort((a, b) => a - b)
      const all = [...way, ...way.slice().reverse()]
      const m = []
      for (const o of all) {
        await p.at(o)
        const b = await p.page.screenshot({ clip: { x: 0, y: 0, width: 420, height: 230 } })
        m.push([o, crypto.createHash('sha1').update(b).digest('hex'), b])
      }
      got.push(m)
    }
    const bad = []
    for (let i = 0; i < got[0].length; i++) {
      shots++
      if (got[0][i][1] !== got[1][i][1]) {
        const d = await p.diff(got[0][i][2], got[1][i][2])
        if (d.n) bad.push([i < got[0].length / 2 ? 'down' : 'up', r1(got[0][i][0]), d.n, d.max, d.box])
      }
    }
    off += bad.length
    console.log('IDENT', E, k, note, name, 'landing', swap, 'pictures', got[0].length, bad.length ? `DIFFER ${bad.length} ${J(bad.slice(0, 8))}` : 'identical')
  }
  const p = await openPage(E, { deviceScaleFactor: k })
  for (const [name, s] of Object.entries(ALL)) await run(p, name, s, 'light')
  await p.css('scheme', ':root{color-scheme:dark}')
  for (const name of ['md', 'sub', 'subLg', 'two', 'half']) await run(p, name, ALL[name], 'dark')
  await p.css('scheme')
  await p.page.emulateMedia({ reducedMotion: 'reduce' })
  for (const name of ['sub', 'two', 'half']) await run(p, name, ALL[name], 'reduced')
  if (E === 'chromium' || E === 'firefox') {
    await p.page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'active' })
    for (const name of ['sub', 'two']) await run(p, name, ALL[name], 'forced')
  }
  console.log('IDENTSUM', E, k, 'pictures', shots, 'differ', off)
  await p.browser.close()
}
for (const k of [1, 1.5, 2]) await go('ident' + k, () => ident(k))

// Which animations Chromium refuses its compositor, at each moment.
await go('trace2', async () => {
  const p = await openPage(E)
  const c = await p.ctx.newCDPSession(p.page)
  const record = async (f) => {
    const ev = [], on = (e) => ev.push(...e.value)
    c.on('Tracing.dataCollected', on)
    await c.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['blink.animations', 'devtools.timeline'] } })
    await f()
    await p.page.waitForTimeout(150)
    const done = new Promise((r) => c.once('Tracing.tracingComplete', r))
    await c.send('Tracing.end')
    await done
    c.off('Tracing.dataCollected', on)
    return ev.filter((e) => e.name === 'Animation')
  }
  const wheel = async (n) => {
    await p.page.mouse.move(200, 300)
    for (let i = 0; i < 12; i++) {
      await p.page.mouse.wheel(0, n)
      await p.page.waitForTimeout(30)
    }
  }
  for (const [name, s] of Object.entries({ ...STEPS, two: OTHERS.two, icon: OTHERS.icon }))
    for (const impl of ['last', 'prev', 'new']) {
      if (impl === 'last' && !['sub', 'half', 'two'].includes(name)) continue
      const out = []
      const say = async (what, f) => {
        const ev = await record(f)
        const n = {}
        for (const e of ev) {
          const d = e.args?.data ?? {}
          const id = e.id2?.local ?? e.id
          if ('compositeFailed' in d) {
            const k = `${d.compositeFailed}${d.unsupportedProperties?.length ? ' ' + d.unsupportedProperties.join('+') : ''}`
            n[k] = (n[k] ?? 0) + 1
          }
        }
        out.push(`${what}: ${ev.length} records, refused ${J(n)}`)
      }
      await p.page.setViewportSize({ width: 420, height: 700 })
      await p.page.emulateMedia({ reducedMotion: 'no-preference' })
      await say('mounted', () => place(p, impl, s))
      await say('down', () => wheel(12))
      await say('up', () => wheel(-12))
      await say('half way', () => p.at(30))
      await say('resized there', async () => { await p.page.evaluate(() => { const s = document.getElementById('scroller') ?? document.getElementById('content'); s.style.inlineSize = s.offsetWidth - 7 + 'px' }); await p.page.setViewportSize({ width: 413, height: 690 }) })
      await say('longer', () => p.page.evaluate(() => { document.getElementById('content').style.blockSize = '3000px' }))
      await say('on', () => wheel(8))
      await say('less motion', () => p.page.emulateMedia({ reducedMotion: 'reduce' }))
      await say('more motion', () => p.page.emulateMedia({ reducedMotion: 'no-preference' }))
      await say('up again', () => wheel(-20))
      await say('down again', () => wheel(12))
      const live = await p.page.evaluate(() => [document.querySelector('header h1'), document.querySelector('header [inert]').children[0]].map((e) => e.getAnimations().map((a) => { const t = a.effect.getComputedTiming(); return [a.playState, a.effect.getKeyframes().some((f) => 'opacity' in f) ? 'fade' : 'move', String(t.duration), t.easing].join(' ') })))
      console.log('TRACE2', name, impl, out.join(' | '), 'at the end', J(live))
    }
  await p.browser.close()
})

// A window filmed while the browser scrolls it by itself and the main thread is at work.
const H = 300, W = 480
const boxes = (b, i) => {
  const o = [[1e9, 1e9, -1, -1, 0], [1e9, 1e9, -1, -1, 0]]
  for (let q = 0; q < W * 130; q++) {
    const R = b[i + q * 3], G = b[i + q * 3 + 1], B = b[i + q * 3 + 2]
    const c = R - (G + B) / 2 > 90 ? o[0] : B - (R + G) / 2 > 90 ? o[1] : undefined
    if (c) {
      const x = q % W, y = (q / W) | 0
      c[0] = Math.min(c[0], x); c[1] = Math.min(c[1], y); c[2] = Math.max(c[2], x); c[3] = Math.max(c[3], y); c[4]++
    }
  }
  return o.map((c) => (c[4] > 3 ? c : null))
}
const grab = (args) => ['-loglevel', 'error', '-y', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', '60', ...args]
const PAINT = 'header h1{color:#f00!important}header [inert]>:first-child{color:#00f!important}#content{position:relative;background:#fff!important}#content::before{content:"";position:absolute;inset-inline-start:0;inset-block-start:0;inline-size:12px;block-size:255px;background:linear-gradient(rgb(0,0,0),rgb(0,255,0))}'
const film = async (box, ms, act) => {
  const file = OUT + 'f.rgb'
  const f = spawn('ffmpeg', grab(['-video_size', `${W}x${H}`, '-i', `${process.env.DISPLAY}+${box.x},${box.y}`, '-t', String(ms / 1000), '-pix_fmt', 'rgb24', '-f', 'rawvideo', file]), { stdio: 'inherit' })
  const over = new Promise((r) => f.on('exit', r))
  await new Promise((r) => setTimeout(r, 350))
  await act()
  await over
  return fs.readFileSync(file)
}
const one = (box) => execFileSync('ffmpeg', grab(['-video_size', `${W}x${H}`, '-i', `${process.env.DISPLAY}+${box.x},${box.y}`, '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']), { maxBuffer: 1e8 })
const crop = (b, i, w = 460, h = 130) => {
  const o = Buffer.alloc(w * h * 3)
  for (let y = 0; y < h; y++) b.copy(o, y * w * 3, i + y * W * 3, i + (y * W + w) * 3)
  return o
}
const toPng = (b, w = 460, h = 130) => {
  fs.writeFileSync(OUT + 'c.rgb', b)
  return execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-video_size', `${w}x${h}`, '-i', OUT + 'c.rgb', '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'], { maxBuffer: 1e8 })
}
const open = async (impl, w, spec) => {
  const p = await openPage('chromium', { viewport: null }, { headless: false, args: ['--window-position=0,0', '--window-size=500,800', '--hide-scrollbars'] })
  await p.mount({ impl, win: 1, ...spec, around: { inlineSize: w, marginInline: 'auto', ...spec.around } })
  await p.css('paint', PAINT)
  await p.page.bringToFront()
  await p.page.evaluate(() => {
    const d = document.createElement('div')
    d.id = 'mark'
    d.style.cssText = 'position:fixed;inset:0;background:#f0f;z-index:99999'
    document.body.append(d)
  })
  await p.page.waitForTimeout(400)
  const shot = execFileSync('ffmpeg', grab(['-video_size', '600x900', '-i', process.env.DISPLAY, '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']), { maxBuffer: 1e8 })
  let x = 1e9, y = 1e9
  for (let q = 0; q < 540000; q++) if (shot[q * 3] > 240 && shot[q * 3 + 1] < 15 && shot[q * 3 + 2] > 240) { x = Math.min(x, q % 600); y = Math.min(y, (q / 600) | 0) }
  await p.page.evaluate(() => document.getElementById('mark').remove())
  if (x > 600) throw new Error('no page on the screen')
  return Object.assign(p, { box: { x, y }, cdp: await p.ctx.newCDPSession(p.page) })
}
const TOP = 160
const tableOf = async (p) => {
  await p.at(0)
  p.top = await p.page.evaluate(() => document.getElementById('content').getBoundingClientRect().top)
  p.left = await p.page.evaluate(() => Math.round(document.getElementById('content').getBoundingClientRect()[getComputedStyle(document.getElementById('content')).direction === 'rtl' ? 'right' : 'left']) + (getComputedStyle(document.getElementById('content')).direction === 'rtl' ? -5 : 4))
  p.table = []
  for (let o = 0; o <= TOP + 40; o++) {
    await p.at(o)
    p.table.push(boxes(await (async () => { await p.page.waitForTimeout(25); return one(p.box) })(), 0))
  }
}
const gesture = async (p, { from, to, block, jump, via, speed = 500 }) => {
  await p.at(from === undefined ? 0 : from)
  await p.page.waitForTimeout(350)
  if (jump !== undefined) { await p.at(jump); await p.page.waitForTimeout(350) }
  if (via !== undefined) {
    await p.cdp.send('Input.synthesizeScrollGesture', { x: 240, y: 500, yDistance: (jump ?? from ?? 0) - via, speed, gestureSourceType: 'mouse', preventFling: true })
    await p.page.waitForTimeout(500)
    await p.page.evaluate(() => scrollY) }
  const at = via ?? jump ?? from ?? 0
  await p.page.evaluate((ms) => {
    window.long = null
    if (!ms) return
    window.addEventListener('scroll', () => {
      const t = performance.now()
      while (performance.now() - t < ms);
      window.long = [t, performance.now(), scrollY]
    }, { capture: true, once: true })
  }, block)
  const b = await film(p.box, 1500, () => p.cdp.send('Input.synthesizeScrollGesture', { x: 240, y: 500, yDistance: at - to, speed, gestureSourceType: 'mouse', preventFling: true }))
  const n = W * H * 3, rows = []
  const y = Math.round(p.top) + 10
  for (let i = 0; i + n <= b.length; i += n) {
    const q = i + (y * W + p.left) * 3
    const o = Math.max(0, b[q + 1] - 10 - 0.5)
    const [red, blue] = boxes(b, i)
    let best = 1e9, same = false
    for (let c = Math.max(0, Math.floor(o - 1.5)); c <= Math.min(TOP + 40, Math.ceil(o + 1.5)); c++) {
      const [r, l] = p.table[c]
      if (!!r !== !!red || !!l !== !!blue) continue
      same = true
      let d = 0
      for (const [u, v] of [[r, red], [l, blue]]) if (u) for (let m = 0; m < 4; m++) d = Math.max(d, Math.abs(u[m] - v[m]))
      best = Math.min(best, d)
    }
    const s = red && blue ? 'both' : !red && !blue ? 'neither' : same ? (best > 2 ? 'off' : 'right') : 'wrong'
    rows.push({ o: Math.round(o), s, best: same ? best : 0, i })
  }
  const count = (s) => rows.filter((r) => r.s === s)
  const moved = new Set(rows.map((r) => r.o)).size
  const sum = ['wrong', 'off', 'both', 'neither'].map((s) => { const c = count(s); return c.length ? `${s} ${c.length}f @${Math.min(...c.map((r) => r.o))}-${Math.max(...c.map((r) => r.o))}${s === 'off' ? ' by ' + Math.max(...c.map((r) => r.best)) : ''}` : '' }).filter(Boolean).join(', ') || 'right'
  return { sum, moved, rows, b, long: await p.page.evaluate(() => window.long && [Math.round(window.long[1] - window.long[0]), Math.round(window.long[2]), scrollY]) }
}
const WAYS = {
  whole: { w: 400, base: 'whole' },
}
const report = async (tag, p, ways, reps, cells) => {
  for (const [way, g] of Object.entries(ways))
    for (const block of g.blocks ?? [0, 400]) {
      const out = []
      for (let i = 0; i < reps; i++) {
        const r = await gesture(p, { ...g, block })
        out.push(`${r.sum} (${r.moved} offsets, long ${J(r.long)})`)
        if (i === 0 && block && cells) {
          const m = r.rows.filter((q, j, a) => j && q.o !== a[j - 1].o)
          const step = Math.max(1, Math.floor(m.length / 7))
          const pick = m.filter((_, j) => j % step === 0).slice(0, 8)
          while (pick.length && pick.length < 8) pick.push(pick.at(-1))
          for (const q of pick) cells.push([`${tag} ${way} at ${q.o} ${q.s}`, toPng(crop(r.b, q.i))])
        }
      }
      console.log('GEST', tag, way, 'long task', block, '->', out.join(' ; '))
    }
}
const sheet = async (name, cells) => {
  const p = await openPage('chromium')
  await p.sheet(name, cells, 230, 8)
  await p.browser.close()
}
const BASE = { props: { headline: L1, ...SUB } }
await go('gestwhole', async () => {
  const cells = []
  for (const impl of ['last', 'prev', 'new']) {
    const p = await open(impl, 400, BASE)
    await tableOf(p)
    console.log('GESTPAGE', impl, 'animations at rest', await p.page.evaluate(() => document.querySelector('header h1').getAnimations().length), 'headline left', await p.page.evaluate(() => document.querySelector('header h1').getBoundingClientRect().left), 'landing', J((await p.vars())['--app-bar-swap-to'] ?? (await p.vars())['--app-bar-dock-from']))
    await report(impl, p, { top: { from: 0, to: 180 }, down: { from: 40, to: 200 }, up: { from: 140, to: 0 } }, 4, cells)
    await p.browser.close()
  }
  await sheet('gest-whole', cells)
})
await go('gesthalf', async () => {
  const cells = []
  for (const impl of ['last', 'prev', 'new']) {
    const p = await open(impl, 401, BASE)
    await tableOf(p)
    await p.at(0)
    console.log('GESTPAGE half', impl, 'animations at rest', await p.page.evaluate(() => document.querySelector('header h1').getAnimations().length), 'headline left', await p.page.evaluate(() => document.querySelector('header h1').getBoundingClientRect().left))
    await report('half ' + impl, p, { top: { from: 0, to: 180 }, topslow: { from: 0, to: 60, speed: 150, blocks: [0] }, upmid: { from: 0, jump: 45, to: 0 }, uppast: { from: 0, jump: 140, to: 0 }, uppastslow: { from: 0, jump: 90, to: 40, speed: 150, blocks: [0, 400] }, up: { from: 140, to: 0, blocks: [400] }, upmid2: { from: 0, jump: 45, via: 140, to: 0, blocks: [0, 400] }, upread: { from: 0, via: 140, to: 0, blocks: [0, 400] } }, 4, cells)
    await p.browser.close()
  }
  await sheet('gest-half', cells)
})
await go('gestmore', async () => {
  const down = { from: 40, to: 200, blocks: [400] }, up = { from: 140, to: 0, blocks: [400] }
  for (const [name, w, spec] of [['lg', 400, { props: { size: 'lg', ...SUB } }], ['md bare', 400, {}], ['rtl', 400, { dir: 'rtl', props: SUB }], ['kicker', 400, { props: { kicker: 'Kicker', ...SUB } }], ['tall80', 400, { props: { trailing: 'tall80', ...SUB } }], ['wide', 400, { props: { leading: 'wide130', ...SUB } }], ['before', 400, { before: 37, props: SUB }], ['half lg', 401, { props: { size: 'lg', ...SUB } }], ['half rtl', 401, { dir: 'rtl', props: SUB }]]) {
    const p = await open('new', w, spec)
    await tableOf(p)
    await report(name + ' new', p, { down, up }, 2)
    await p.browser.close()
  }
  const size = async (p, width) => {
    const { windowId } = await p.cdp.send('Browser.getWindowForTarget')
    await p.cdp.send('Browser.setWindowBounds', { windowId, bounds: { width } })
    await p.page.waitForTimeout(400)
  }
  for (const [name, w, f] of [
    ['resized at the top', 400, async (p) => { await p.at(0); await size(p, 520) }],
    ['resized half way', 400, async (p) => { await p.at(40); await size(p, 520) }],
    ['resized from whole to half and back, scrolled between', 400, async (p) => { await p.at(0); await size(p, 521); await p.at(50); await p.at(0); await size(p, 520) }],
    ['resized from half to whole', 401, async (p) => { await p.at(0); await size(p, 521) }],
    ['page made shorter', 400, async (p) => { await p.at(40); await p.page.evaluate(() => (document.getElementById('content').style.blockSize = '1200px')); await p.at(44) }],
    ['page made longer', 400, async (p) => { await p.at(40); await p.page.evaluate(() => (document.getElementById('content').style.blockSize = '4200px')); await p.at(44) }],
    ['page of 50 that grows', 400, async (p) => { await p.at(0); await p.page.evaluate(() => { const c = document.getElementById('content'); c.style.blockSize = innerHeight - c.offsetTop + 60 + 'px' }); await p.at(20); await p.page.evaluate(() => (document.getElementById('content').style.blockSize = '4200px')); await p.at(0); await p.at(5) }],
    ['less motion and back', 400, async (p) => { await p.at(0); await p.page.emulateMedia({ reducedMotion: 'reduce' }); await p.at(60); await p.page.emulateMedia({ reducedMotion: 'no-preference' }); await p.at(0) }],
    ['less motion and back, past it', 400, async (p) => { await p.at(120); await p.page.emulateMedia({ reducedMotion: 'reduce' }); await p.page.waitForTimeout(100); await p.page.emulateMedia({ reducedMotion: 'no-preference' }) }],
  ])
    for (const impl of ['new', 'last']) {
      const p = await open(impl, w, BASE)
      await f(p)
      await p.page.waitForTimeout(200)
      const still = await p.page.evaluate(() => [scrollY, document.querySelector('header h1').getAnimations().length, !!vars()['--app-bar-travel']])
      await tableOf(p)
      await report(`${name}, ${impl} ${J(still)}`, p, { down, up }, 2)
      await p.browser.close()
    }
  // The same gesture straight after the change, with nothing in between: the table comes last.
  for (const [name, f] of [
    ['straight after less motion and back', async (p) => { await p.page.emulateMedia({ reducedMotion: 'reduce' }); await p.page.waitForTimeout(100); await p.page.emulateMedia({ reducedMotion: 'no-preference' }) }],
    ['straight after a resize', async (p) => { await size(p, 520); await size(p, 500) }],
    ['straight after longer', async (p) => { await p.page.evaluate(() => (document.getElementById('content').style.blockSize = '4200px')) }],
  ])
    for (const impl of ['new', 'last'])
      for (const [from, to] of [[40, 200], [140, 0]]) {
        const p = await open(impl, 400, BASE)
        await tableOf(p)
        const out = []
        for (let i = 0; i < 2; i++) {
          await p.at(from)
          await f(p)
          const r = await gesture(p, { from, to, block: 400 })
          out.push(`${r.sum} (${r.moved} offsets, long ${J(r.long)})`)
        }
        console.log('GEST', name, impl, from, '>', to, '->', out.join(' ; '))
        await p.browser.close()
      }
})
// The bar beside a button that gives up its label, with nothing on a clock.
await go('identadd', async () => {
  for (const k of [1, 1.5, 2]) {
    const p = await openPage(E, { deviceScaleFactor: k })
    await p.css('clock', '*,*::before,*::after{transition:none!important}')
    for (const [name, s] of Object.entries({ add: { props: { trailing: 'add', ...SUB } }, addHalf: { ...col(0.5), props: { trailing: 'add', headline: L1, ...SUB } }, addOwn: { props: { trailing: 'add', headline: '1,234.56', collapsedHeadline: '1,234', ...SUB } } })) {
      const got = []
      for (const impl of ['prev', 'new']) {
        await place(p, impl, s)
        const m = []
        for (const o of [...Array(96).keys(), ...[...Array(96).keys()].reverse()]) {
          await p.at(o)
          await p.page.evaluate(() => frames2())
          m.push([o, await p.page.screenshot({ clip: { x: 0, y: 0, width: 420, height: 230 } })])
        }
        got.push(m)
      }
      const bad = []
      for (let i = 0; i < got[0].length; i++) if (!got[0][i][1].equals(got[1][i][1])) { const d = await p.diff(got[0][i][1], got[1][i][1]); if (d.n) bad.push([got[0][i][0], d.n, d.max, d.box]) }
      console.log('IDENTADD', E, k, name, got[0].length, bad.length ? `DIFFER ${bad.length} ${J(bad.slice(0, 6))}` : 'identical')
    }
    await p.browser.close()
  }
})


// The label at rest: how its edges are smoothed, and what layer it is in. The bar is the one it was
// seen on: in a pane of its own, the label first in the slot with two icon buttons after it.
await go('labelrest', async () => {
  for (const [how, launch] of [['headless', { args: ['--enable-lcd-text'] }], ['window', { headless: false, args: ['--enable-lcd-text'] }]])
    for (const scheme of how === 'window' ? ['light'] : ['light', 'dark'])
      for (const w of [1280, 390]) {
        const p = await openPage(E, { viewport: { width: w, height: 700 } }, launch)
        await p.css('scheme', `:root{color-scheme:${scheme}}`)
        const cdp = await p.ctx.newCDPSession(p.page)
        await cdp.send('DOM.enable'); await cdp.send('LayerTree.enable')
        const bars = {
          'kicker': { headline: 'Headline of the page', kicker: 'Kicker', leading: null, trailing: 'addTwo' },
          'subtitle': { headline: 'Headline of the page', trailing: 'addTwo', ...SUB },
          'no kicker, no subtitle': { headline: 'Headline of the page', trailing: 'addTwo' },
          'label alone': { headline: 'Headline of the page', trailing: 'add' },
          'own headline': { headline: 'Headline of the page', collapsedHeadline: 'Headline', kicker: 'Kicker', trailing: 'addTwo' },
        }
        for (const [bn, props] of Object.entries(bars)) {
          const look = async (impl, extra, reduce) => {
            let L
            const f = (e) => (L = e.layers ?? L)
            cdp.on('LayerTree.layerTreeDidChange', f)
            await p.page.emulateMedia({ reducedMotion: reduce ? 'reduce' : 'no-preference' })
            await p.css('try', extra ?? '')
            await p.mount({ impl, w: w - 20, h: 600, props })
            await p.page.waitForTimeout(600)
            cdp.off('LayerTree.layerTreeDidChange', f)
            const b = await p.page.evaluate(() => {
              const q = [...document.querySelectorAll('header button, header a')].find((e) => e.textContent.includes('Add item')).getBoundingClientRect()
              return { x: Math.floor(q.left), y: Math.floor(q.top), width: Math.ceil(q.width) + 1, height: Math.ceil(q.height) }
            })
            const shot = await p.page.screenshot({ clip: b })
            // Pixels whose colour is off the line between the ground and the ink: only smoothing per subpixel makes them.
            const lcd = await p.page.evaluate(async (s) => {
              const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode()
              const c = document.createElement('canvas'); c.width = i.width; c.height = i.height
              const x = c.getContext('2d'); x.drawImage(i, 0, 0)
              const d = x.getImageData(0, 0, i.width, i.height).data
              const at = (q) => [d[q], d[q + 1], d[q + 2]]
              const n = new Map()
              const x0 = 44, x1 = i.width - 12
              const px = []
              for (let y = 8; y < i.height - 8; y++) for (let a = x0; a < x1; a++) px.push(at((y * i.width + a) * 4))
              for (const q of px) n.set(q.join(), (n.get(q.join()) ?? 0) + 1)
              const B = [...n].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number)
              const dist = (a, b) => Math.hypot(...a.map((v, j) => v - b[j]))
              const T = px.reduce((a, q) => (dist(q, B) > dist(a, B) ? q : a), B)
              const u = T.map((v, j) => v - B[j]), l = Math.hypot(...u) || 1
              let off = 0
              for (const q of px) { const v = q.map((e, j) => e - B[j]), t = v.reduce((a, e, j) => a + (e * u[j]) / l, 0); if (Math.hypot(...v.map((e, j) => e - (t * u[j]) / l)) > 8) off++ }
              return off
            }, shot.toString('base64'))
            const layers = []
            for (const l of L ?? []) {
              if (!l.drawsContent) continue
              let r = []
              try { r = (await cdp.send('LayerTree.compositingReasons', { layerId: l.layerId })).compositingReasonIds } catch {}
              let node = ''
              try { const d = await cdp.send('DOM.describeNode', { backendNodeId: l.backendNodeId }); node = d.node.nodeName + (d.node.pseudoType ?? '') } catch {}
              layers.push(`${node} ${Math.round(l.width)}x${Math.round(l.height)}@${Math.round(l.offsetX)},${Math.round(l.offsetY)} ${r.join('+')}`)
            }
            return { shot, lcd, layers }
          }
          const tag = `${E} ${how} ${scheme} ${w} "${bn}"`
          const base = await look('old')
          console.log('LABELREST', tag, '0.73.0 off-line pixels', base.lcd, J(base.layers))
          for (const impl of ['last', 'prev', 'new']) {
            const r = await look(impl)
            const d = await p.diff(base.shot, r.shot)
            console.log('LABELREST', tag, impl, 'off-line pixels', r.lcd, 'differ from 0.73.0', d.n, d.max, J(r.layers))
          }
          const q = await look('new', '', true)
          console.log('LABELREST', tag, 'new, less motion', 'off-line pixels', q.lcd, q.layers.length, 'layers')
          if (how === 'headless' && scheme === 'light' && w === 1280)
            for (const impl of ['prev', 'new'])
              for (const [what, css] of Object.entries({
                'as it is': '',
                'headline not animated': 'header h1{animation:none!important}',
                'patch not animated': 'header h1::after{animation:none!important}', 'patch not there': 'header h1::after{display:none!important}',
                'title lines not animated': 'header [inert]>*{animation:none!important}', 'block not animated': 'header [inert]{animation:none!important}',
                'top bar text gone': 'header [inert]{display:none!important}',
                'subtitle not animated': 'header p{animation:none!important}',
                'neither headline nor patch': 'header h1,header h1::after{animation:none!important}',
                'nothing in the bar animated': 'header *,header *::before,header *::after{animation:none!important}',
                'slot on its own ground': 'header button{will-change:auto}',
              })) {
                const r = await look(impl, css)
                console.log('LABELTRY', `"${bn}"`, impl, what, 'off-line pixels', r.lcd, r.layers.length, 'layers')
              }
        }
        await p.browser.close()
      }
})
console.log('END COMP', E)
