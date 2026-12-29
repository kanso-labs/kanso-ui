/* oxlint-disable */
import { J, openPage, part, r1, T2 } from './lib.mjs'
const E = process.argv[2]
const [G, KS] = process.argv[3].split(':')
const K = +(KS ?? 1)
const go = (n, f) => (G === n ? part(n, f) : undefined)
const HEAD = { headless: !!process.env.QUICK }
const HL = 'Headline of the page'
const FULL = { headline: HL, kicker: 'Kicker', subtitle: 'Supporting line' }
const W = 420, H = 700
const wait = (p, n) => p.page.waitForTimeout(n)
const mid = (w, o = {}) => ({ inlineSize: w, marginInline: 'auto', ...o })
const height = (p, n) => p.page.evaluate((n) => { document.getElementById('content').style.blockSize = n + 'px' }, n)
const frames = (p) => p.page.evaluate(async () => { await frames2(); await frames2() })
/** The bar as it is drawn, and where the headline is in it. */
const look = async (p) => {
  const s = await p.page.evaluate(() => {
    const b = document.querySelector('header').getBoundingClientRect(), h = document.querySelector('header h1').getBoundingClientRect()
    const s = document.getElementById('scroller') ?? document.scrollingElement
    return { bar: [b.left, b.top, b.right, b.bottom], h: [h.left, h.top, h.right, h.bottom], laid: document.querySelector('header').offsetLeft, n: document.querySelector('header h1').getAnimations().length, cw: s.clientWidth, sw: innerWidth }
  })
  const x = Math.max(0, Math.floor(s.bar[0]) - 2), w = Math.min(s.sw - x, Math.ceil(s.bar[2] - x) + 2)
  s.clip = { x, y: 0, width: w, height: Math.min(260, Math.ceil(s.bar[3]) + 2) }
  s.shot = await p.page.screenshot({ clip: s.clip })
  return s
}
const differ = async (p, a, b, k) => {
  if (J(a.clip) !== J(b.clip)) return { at: 'ELSEWHERE ' + J([a.clip, b.clip]), head: -1, rest: -1 }
  if (a.shot.equals(b.shot)) return { head: 0, rest: 0, max: 0 }
  const all = await p.diff(a.shot, b.shot)
  const r = b.h, c = b.clip
  const head = await p.diff(a.shot, b.shot, [(r[0] - c.x - 3) * k, (r[1] - c.y) * k, (r[2] - c.x + 3) * k, (r[3] - c.y) * k])
  return { head: head.n, max: head.max, rest: all.n - head.n, rbox: all.n > head.n ? all.box : undefined }
}
const EVENTS = { comes: [300, [2000]], goes: [2000, [300]], comesBack: [300, [2000, 300]], goesBack: [2000, [300, 2000]] }
await go('bars', async () => {
  const p = await openPage(E, { viewport: { width: W, height: H }, deviceScaleFactor: K }, HEAD)
  const cols = [[379], [379.5], [380], [340.25], [379, 'rtl'], [380, 'rtl']]
  const sum = {}
  let pics = 0
  for (const where of (process.env.WHERE ?? 'window,pane').split(','))
    for (const size of ['md', 'lg'])
      for (const [w, dir] of cols)
        for (const [ev, [from, steps]] of Object.entries(EVENTS)) {
          const out = []
          for (const impl of ['old', 'prev', 'new', 'calm', 'plain']) {
            const spec = { impl, dir, col: mid(w), props: { ...FULL, size }, ...(where === 'window' ? { win: 1 } : { w: W, h: 600 }) }
            await p.page.evaluate(() => { document.scrollingElement.scrollTop = 0; errs.length = 0 })
            await p.mount({ ...spec, body: steps.at(-1) }); await wait(p, 120)
            const fresh = await look(p)
            await p.mount({ ...spec, body: steps.at(-1) }); await wait(p, 120)
            const again = await differ(p, await look(p), fresh, K)
            await p.mount({ ...spec, body: from }); await wait(p, 120)
            const start = await look(p)
            await p.page.evaluate(() => { errs.length = 0 })
            for (const s of steps) { await height(p, s); await frames(p); await wait(p, 60) }
            const errs = await p.page.evaluate(() => [...new Set(errs)])
            const now = await look(p), d = await differ(p, now, fresh, K)
            let after, sized
            if (d.head || d.rest) {
              if (fresh.cw < W) { await p.at(40); await wait(p, 60); await p.at(0); await wait(p, 200); after = await differ(p, await look(p), fresh, K) }
              if ((after ?? d).head) { await p.page.evaluate(() => dispatchEvent(new Event('resize'))); await frames(p); await wait(p, 60); sized = await differ(p, await look(p), fresh, K) }
            }
            const key = [impl, ev].join(' ')
            const S = (sum[key] ??= { rows: 0, head: 0, rest: 0, headAfterScroll: 0, restAfterScroll: 0, errs: 0, unlike: 0 })
            S.rows++; S.head += d.head ? 1 : 0; S.rest += d.rest ? 1 : 0; S.headAfterScroll += after?.head ? 1 : 0; S.restAfterScroll += after?.rest ? 1 : 0; S.errs += errs.length ? 1 : 0; S.unlike += again.head || again.rest ? 1 : 0
            out.push(`${impl}: moved ${r1(now.laid - start.laid)} of ${start.cw}>${now.cw} at ${now.h[0]} anim ${start.n}>${now.n}(${fresh.n}) head ${d.head}${d.max ? '/' + d.max : ''} rest ${d.rest}${after ? ` scrolled ${after.head}/${after.rest}` : ''}${sized ? ` resized ${sized.head}` : ''}${again.head || again.rest ? ' FRESH UNLIKE ITSELF' : ''}${errs.length ? ' ERR ' + J(errs) : ''}${d.at ?? ''}`)
            if (size === 'md' && w === 379 && !dir && ev === 'comes' && ['prev', 'new', 'old', 'plain'].includes(impl)) {
              const im = [['fresh', fresh.shot], [impl, now.shot]]
              await p.sheet(`pair-${E}-${K}-${where}-${impl}`, im, 760, 1); await p.page.bringToFront()
            }
          }
          console.log('BARS', E, K, where, size, w, dir ?? 'ltr', ev, '|', out.join(' | '))
        }
  for (const [k, v] of Object.entries(sum)) console.log('SUM', E, K, k, J(v))
  await p.browser.close()
})
// What moves a column in the middle, and what holds the bar still while it does.
const PAN = (side, size) => ({ panel: { side, size } })
const css = (id, o) => ({ id, o })
const BOTH = {
  'panel after opens': [PAN('after', 0), css('panel', { inlineSize: '41px' })],
  'panel after closes': [PAN('after', 41), css('panel', { inlineSize: '0px' })],
  'panel after is taken out': [PAN('after', 41), css('panel', { display: 'none' })],
  'panel after resizes': [PAN('after', 20), css('panel', { inlineSize: '41px' })],
  'panel after slides open': [PAN('after', 0), css('panel', { transition: 'inline-size 200ms', inlineSize: '41px' })],
  'panel before opens': [PAN('before', 0), css('panel', { inlineSize: '41px' })],
  'margin of what holds it': [{ deep: 1 }, css('hold', { marginInlineStart: '21px' })],
  'padding of what holds it': [{ deep: 1 }, css('hold', { paddingInlineEnd: '21px' })],
  'middle to start': [{}, css('col', { marginInline: '0' })],
  'start to middle': [{ col: { marginInline: '0' } }, css('col', { marginInline: 'auto' })],
  'moved into another': [{ deep: 1 }, 'moved'],
  'scrollbar comes': [{ body: 300 }, css('content', { blockSize: '2000px' })],
  'scrollbar goes': [{}, css('content', { blockSize: '300px' })],
}
const PANE = {
  "the page's scrollbar comes, a pane follows": [{ h: 500, scroller: { marginInline: 'auto' }, inner: 1 }, css('around', { minBlockSize: '1500px' })],
  "the page's scrollbar goes, a pane follows": [{ h: 500, scroller: { marginInline: 'auto' }, inner: 1, around: { minBlockSize: '1500px' } }, css('around', { minBlockSize: '0' })],
}
const change = (p, how) => p.page.evaluate((how) => {
  const holder = () => document.getElementById('col').parentElement
  if (how === 'moved') { const h = holder(), d = document.createElement('div'); d.style.paddingInlineEnd = '21px'; h.after(d); d.append(document.getElementById('col')); return }
  const e = how.id === 'html' ? document.documentElement : how.id === 'hold' ? holder() : document.getElementById(how.id)
  Object.assign(e.style, how.o)
}, how)
await go('ways', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD)
  const sum = {}
  const sets = [...Object.entries(BOTH).flatMap(([n, w]) => [['window', n, w], ['pane', n, w]]), ...Object.entries(PANE).map(([n, w]) => ['pane', n, w])]
  for (const [where, name, [s, how]] of sets.filter(([, n]) => !process.env.ONLY || new RegExp(process.env.ONLY).test(n)))
    for (const [w, dir, size] of [[379, , 'md'], [379.5, , 'md'], [380, , 'md'], [340.25, , 'md'], [379, 'rtl', 'md'], [380, 'rtl', 'md'], [379, , 'lg'], [380, , 'lg']]) {
      const out = []
      for (const impl of (process.env.IMPLS ?? 'prev,new,calm').split(',')) {
        const { inner, ...q } = s
        const spec = { impl, dir, body: 2000, props: { ...FULL, size }, ...(where === 'window' ? { win: 1 } : { w: inner ? w : 520, h: 600 }), ...q, col: inner ? { inlineSize: 'auto' } : mid(w, s.col) }
        const reset = () => p.page.evaluate(() => { document.scrollingElement.scrollTop = 0 })
        await reset(); await p.mount(spec); await wait(p, 100)
        const start = await look(p)
        await change(p, how); await frames(p); await wait(p, name.includes('slides') ? 380 : 100)
        const now = await look(p)
        await reset(); await p.mount(spec); await change(p, how); await frames(p); await wait(p, name.includes('slides') ? 300 : 40)
        await p.page.evaluate(() => dispatchEvent(new Event('resize'))); await frames(p)
        await p.page.evaluate(async () => { const b = document.getElementById('around'); b.style.display = 'none'; await frames2(); b.style.display = ''; await frames2(); await frames2() }); await wait(p, 60)
        const fresh = await look(p)
        const d = await differ(p, now, fresh, K)
        const S = ((sum[name] ??= {})[impl] ??= [0, 0, 0]); S[0]++; if (d.head) S[1]++; if (d.rest) S[2]++
        out.push(`${impl}: ${r1(start.h[0])}>${r1(now.h[0])} anim ${start.n}>${now.n}(${fresh.n}) head ${d.head}/${d.max ?? 0} rest ${d.rest}${d.at ?? ''}`)
      }
      console.log('WAY', E, K, where, name, w, dir ?? '', size, '|', out.join(' | '))
    }
  for (const [n, v] of Object.entries(sum)) console.log('WAYSUM', E, K, n, 'rows/headline off/rest off', J(v))
  await p.browser.close()
})
// Why Chromium was off in more rows of theirs than of mine: a picture before the change, and the time after it.
await go('why', async () => {
  for (const [pre, late] of [[1, 0], [0, 0], [1, 400], [0, 400]]) {
    const p = await openPage(E, { viewport: { width: 540, height: 440 }, deviceScaleFactor: K }, HEAD)
    const S = {}
    for (const pn of ['kicker', 'plain'])
      for (const size of ['md', 'lg'])
        for (const [w, dir] of [[379], [379.5], [380], [340.25], [379, 'rtl'], [380, 'rtl']])
          for (const impl of ['old', 'prev', 'new', 'plain']) {
            const spec = { impl, dir, win: 1, ...PAN('after', 0), col: mid(w), props: pn === 'kicker' ? { ...FULL, size } : { headline: HL, size } }
            await p.mount(spec); await frames(p); if (late) await wait(p, late)
            if (pre) await look(p)
            await change(p, css('panel', { inlineSize: '61px' })); await frames(p); if (late) await wait(p, late)
            const now = await look(p)
            await p.mount({ ...spec, ...PAN('after', 61) }); await frames(p); await wait(p, late || 60)
            const fresh = await look(p), d = await differ(p, now, fresh, K)
            const s = (S[impl] ??= { rows: 0, head: 0, rest: 0 }); s.rows++; if (d.head) s.head++; if (d.rest) s.rest++
          }
    console.log('WHY', E, K, 'picture before', pre, 'waited', late, J(S))
    await p.browser.close()
  }
})
const COUNT = () => {
  const R = window.ResizeObserver, C = (window.C = { cb: 0, scb: 0, observed: [], cw: 0, rect: 0, style: 0, full: 0, ask: 0, on: false })
  const name = (e) => e.id || e.tagName
  window.ResizeObserver = class extends R {
    constructor(f) { super((a, o) => { if (C.on) { C.cb++; if (a.some((e) => e.target.id === 'scroller' || e.target === document.documentElement)) C.scb++; C.in = true } try { f(a, o) } finally { C.in = false } }) }
    observe(e, o) { if (C.on) C.observed.push(name(e) + (o?.box ? '' : ':content')); super.observe(e, o) }
  }
  const d = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')
  Object.defineProperty(Element.prototype, 'clientWidth', { ...d, get() { if (C.on) C.cw++; return d.get.call(this) } })
  const g = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = function () { if (C.on) { C.rect++; if (this.localName === 'header') this.style.position === 'relative' ? (C.full++, (window.fullAt ??= []).push(performance.now())) : C.ask++ } return g.call(this) }
  const s = window.getComputedStyle
  window.getComputedStyle = (...a) => { if (C.on) C.style++; return s(...a) }
  window.count = (on) => { const o = { ...C, observed: [...C.observed] }; Object.assign(C, { cb: 0, scb: 0, observed: [], cw: 0, rect: 0, style: 0, full: 0, ask: 0, on }); return o }
}
await go('work', async () => {
  const p = await openPage(E, { viewport: { width: W, height: H } }, HEAD, COUNT)
  const cdp = E === 'chromium' ? await p.ctx.newCDPSession(p.page) : undefined
  if (cdp) await cdp.send('Performance.enable')
  const mets = async () => cdp ? Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.filter((m) => /^(LayoutCount|RecalcStyleCount)$/.test(m.name)).map((m) => [m.name, m.value])) : {}
  const show = (c) => `cb ${c.cb} (${c.scb} with the scroller) clientWidth ${c.cw} rects ${c.rect} styles ${c.style}`
  const run = async (what, spec, f) => {
    for (const impl of ['prev', 'new', 'calm']) {
      await p.mount({ impl, col: mid(379), props: { ...FULL, size: 'md' }, ...spec }); await wait(p, 300)
      await p.page.evaluate(() => count(true))
      const a = await mets()
      await p.page.evaluate(f); await wait(p, 100)
      const b = await mets()
      const c = await p.page.evaluate(() => count(false))
      console.log('WORK', E, what, impl, show(c), cdp ? `layouts ${b.LayoutCount - a.LayoutCount} styles ${b.RecalcStyleCount - a.RecalcStyleCount}` : '')
    }
  }
  const grow = async () => { for (let i = 1; i <= 60; i++) { document.getElementById('content').style.blockSize = 2000 + i * 40 + 'px'; await new Promise(requestAnimationFrame) } }
  const none = async () => { for (let i = 1; i <= 60; i++) await new Promise(requestAnimationFrame) }
  const scroll = async () => { const s = document.getElementById('scroller') ?? document.scrollingElement; for (let i = 1; i <= 60; i++) { s.scrollTop = i * 5; await new Promise(requestAnimationFrame) } }
  const panel = async () => { const c = document.getElementById('content'); c.style.transition = 'block-size 500ms'; c.style.blockSize = '2600px'; await new Promise((r) => setTimeout(r, 700)) }
  const bar = async () => { document.getElementById('content').style.blockSize = '2000px'; await frames2(); await frames2() }
  const list = async () => { const c = document.getElementById('content'); c.style.blockSize = 'auto'; for (let i = 0; i < 60; i++) { const d = document.createElement('div'); d.style.blockSize = '40px'; c.append(d); await new Promise(requestAnimationFrame) } }
  for (const [w, s] of [['window', { win: 1 }], ['pane', { w: W, h: 600 }], ['held bar, window', { win: 1, held: 1 }], ['small bar, window', { win: 1, sm: 1 }]]) {
    const { held, sm, ...q } = s
    const props = { ...FULL, size: sm ? 'sm' : 'md', ...(held ? { collapsed: false } : {}) }
    await run(w + ': nothing', { ...q, props }, none)
    await run(w + ': 60 growths', { ...q, props }, grow)
    await run(w + ': rows come from 300', { ...q, props, body: 300 }, list)
    await run(w + ': a part slides open', { ...q, props }, panel)
    await run(w + ': 60 scroll frames', { ...q, props }, scroll)
    await run(w + ': its scrollbar comes', { ...q, props, body: 300 }, bar)
    for (const impl of ['prev', 'new']) {
      await p.page.evaluate(() => count(true))
      await p.mount({ impl, col: mid(379), ...q, props })
      const c = await p.page.evaluate(() => count(false))
      console.log('OBSERVED', E, w, impl, J(c.observed))
    }
  }
  // About the length at which the scrollbar comes: does it ever go on for ever?
  for (const [w, s] of [['window', { win: 1 }], ['pane', { w: W, h: 600 }]])
    for (const [cn, col] of [['full', { inlineSize: 'auto' }], ['middle', mid(379)]])
      for (const props of [{ headline: T2, subtitle: 'A supporting line that is long enough to need two lines', size: 'md' }, { headline: HL, size: 'lg', trailing: 'tall80' }]) {
        const bad = [], seen = new Set()
        await p.mount({ impl: process.env.STEADY ?? 'new', body: 300, ...s, col, props })
        const bh = await p.page.evaluate(() => document.querySelector('header').offsetHeight)
        const top = (s.win ? H : 600) - bh
        for (let b = top - 60; b <= top + 60; b += 4) {
          await height(p, b); await frames(p)
          await p.page.evaluate(() => count(true)); await p.page.evaluate(none)
          const c = await p.page.evaluate(() => count(false))
          seen.add(await p.page.evaluate(() => (document.getElementById('scroller') ?? document.documentElement).clientWidth))
          if (c.cb || c.rect) bad.push([b - top, show(c)])
        }
        console.log('STEADY', E, w, cn, props.size, 'widths', J([...seen]), bad.length ? `STILL AT WORK ${J(bad)}` : 'still after every length')
      }
  // The frames themselves, one by one, and two changes within a frame.
  for (const [w, s] of [['window', { win: 1 }], ['pane', { w: W, h: 600 }]])
    for (const [ev, from, steps] of [['comes', 300, [2000]], ['goes', 2000, [300]], ['comes and goes in a frame', 300, [[2000, 300]]], ['goes and comes in a frame', 2000, [[300, 2000]]], ['comes, goes a frame later', 300, [2000, 300]], ['goes, comes a frame later', 2000, [300, 2000]], ['three in three', 300, [2000, 300, 2000]]])
      for (const impl of ['prev', 'new', 'calm']) {
        await p.mount({ impl, col: mid(379), props: { ...FULL, size: 'md' }, ...s, body: from }); await wait(p, 200)
        const r = await p.page.evaluate(async (steps) => {
          errs.length = 0
          const c = document.getElementById('content'), h = document.querySelector('header h1'), out = []
          const see = () => { const b = document.querySelector('header').getBoundingClientRect().left; out.push([b, h.getAnimations().length]) }
          const painted = () => new Promise((r) => requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0) }))
          await painted()
          for (const s of steps) { for (const v of [s].flat()) { c.style.blockSize = v + 'px'; if (Array.isArray(s)) c.offsetHeight } await painted(); see() }
          for (let i = 0; i < 4; i++) { await painted(); see() }
          return { out, errs: [...new Set(errs)] }
        }, steps)
        console.log('FRAMES', E, w, ev, impl, J(r.out), r.errs.length ? J(r.errs) : '')
      }
  // Taken away, or given another way to be, while it waits.
  for (const [what, spec] of [['unmounted', null], ['no longer travels', { props: { ...FULL, size: 'md', collapsed: true } }], ['travels by another headline', { props: { ...FULL, size: 'lg', headline: 'Another' } }]])
    for (const impl of ['new']) {
      const base = { impl, col: mid(379), win: 1, body: 300, props: { ...FULL, size: 'md' } }
      await p.mount(base); await wait(p, 200)
      await p.page.evaluate(() => { window.asked = []; const r = window.requestAnimationFrame, c = window.cancelAnimationFrame; window.requestAnimationFrame = (f) => { const i = r(f); if (f.name === 'remeasure') asked.push(['asked', i]); return i }; window.cancelAnimationFrame = (i) => { if (asked.some((a) => a[1] === i)) asked.push(['dropped', i]); c(i) } })
      const r = await p.page.evaluate(async ([base, spec]) => {
        document.getElementById('content').style.blockSize = '2000px'
        await new Promise((r) => requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0) }))
        const n = asked.length
        if (spec) update({ ...base, ...spec, body: 2000 })
        else unmount()
        const then = asked.slice()
        await frames2(); await frames2()
        return { n, then: then.map((a) => a[0]), end: document.querySelector('header h1')?.getAnimations().length }
      }, [base, spec])
      await p.page.evaluate(() => { location.hash = '' })
      console.log('WAITING', E, what, J(r), J(await p.page.evaluate(() => errs)))
    }
  // Hidden as it comes.
  if (E === 'chromium') {
    const { windowId } = await cdp.send('Browser.getWindowForTarget')
    await p.mount({ impl: 'new', col: mid(379), win: 1, body: 300, props: { ...FULL, size: 'md' } }); await wait(p, 200)
    const other = await p.ctx.newPage(); await other.bringToFront(); await other.waitForTimeout(300)
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } }).catch((e) => console.log('min', e.message))
    await wait(p, 300)
    const v = await p.page.evaluate(() => { let n = 0; window.ticks = 0; const t = () => { ticks++; requestAnimationFrame(t) }; requestAnimationFrame(t); document.getElementById('content').style.blockSize = '2000px'; return document.visibilityState })
    await wait(p, 600)
    const during = await p.page.evaluate(() => [ticks, document.querySelector('header h1').getAnimations().length])
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }).catch(() => {})
    await other.close(); await p.page.bringToFront(); await wait(p, 300)
    console.log('HIDDEN', v, 'frames and animations while so', J(during), 'after', await p.page.evaluate(() => document.querySelector('header h1').getAnimations().length))
  }
  await p.browser.close()
})
// A page made too short to scroll, or shorter, with the reader part way down it.
await go('short', async () => {
  const p = await openPage(E, { viewport: { width: W, height: H }, deviceScaleFactor: K }, HEAD)
  await p.css('clock', '*,*::before,*::after{transition:none!important}')
  const state = () => p.page.evaluate(() => { const q = rd(); return [q.o, Math.round(q.op * 100), Math.round(q.cop * 100), q.small == null ? null : Math.round(q.small * 100), document.querySelector('header h1').getAnimations().length] })
  let rows = 0, frameDiff = 0, endDiff = 0, farDiff = 0, worse = 0
  for (const where of (process.env.WHERE ?? 'window,pane').split(','))
    for (const size of ['md', 'lg'])
      for (const [pn, props] of [['one', { headline: HL }], ['subtitle', { headline: HL, subtitle: 'Supporting line' }], ['two', { headline: T2, subtitle: 'Supporting line' }]])
        for (const from of [20, 45, 70, 130, 400]) {
          const bh = size === 'md' ? 112 : 152
          for (const to of [300, 'fits+10', 'fits+40', 'fits+70']) {
            const got = {}
            for (const impl of ['prev', 'new']) {
              const spec = { impl, col: mid(379), props: { ...props, size }, ...(where === 'window' ? { win: 1 } : { w: W, h: 600 }) }
              await p.page.evaluate(() => { document.scrollingElement.scrollTop = 0 })
              await p.mount({ ...spec, body: 2000 }); await wait(p, 60)
              const h = await p.page.evaluate(() => document.querySelector('header').offsetHeight)
              const end = typeof to === 'number' ? to : (where === 'window' ? H : 600) - h + +to.slice(5)
              await p.at(from)
              const seq = await p.page.evaluate(async (end) => {
                const out = [], c = document.getElementById('content')
                const painted = () => new Promise((r) => requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0) }))
                await painted(); c.style.blockSize = end + 'px'
                for (let i = 0; i < 5; i++) { await painted(); const q = rd(); out.push([q.o, Math.round(q.op * 100), Math.round(q.cop * 100), q.small == null ? null : Math.round(q.small * 100)].join('/')) }
                return out
              }, end)
              const shots = [await p.page.screenshot({ clip: { x: 0, y: 0, width: W, height: 240 } })]
              // On through what is left of it, and back.
              const way = []
              for (const o of [5, 15, 30, 60, 30, 0]) { await p.at(o); way.push((await state()).join('/')); shots.push(await p.page.screenshot({ clip: { x: 0, y: 0, width: W, height: 240 } })) }
              await p.mount({ ...spec, body: end }); await wait(p, 60); await p.at(9999)
              got[impl] = { seq, way, shots, fresh: (await state()).join('/') }
            }
            rows++
            const a = got.prev, b = got.new
            const s = a.seq.map((x, i) => (x === b.seq[i] ? '' : `f${i} ${x} > ${b.seq[i]}`)).filter(Boolean)
            const w = a.way.map((x, i) => (x === b.way[i] ? '' : `${i} ${x} > ${b.way[i]}`)).filter(Boolean)
            const sh = []
            for (let i = 0; i < a.shots.length; i++) if (!a.shots[i].equals(b.shots[i])) { const d = await p.diff(a.shots[i], b.shots[i]); if (d.n) sh.push([i, d.n, d.max]) }
            if (s.length) frameDiff++
            if (sh.some((x) => x[0] === 0)) endDiff++
            if (sh.some((x) => x[0] > 0)) farDiff++
            if (s.length || w.length || sh.length) console.log('SHORT', E, where, size, pn, from, '>', to, 'frames', J(s), 'way', J(w), 'pictures', J(sh), 'new', J(b.seq), 'fresh at its end', b.fresh)
          }
        }
  console.log('SHORTSUM', E, 'rows', rows, 'differ within 5 frames', frameDiff, 'at rest after', endDiff, 'further on', farDiff)
  await p.browser.close()
})
// A window of its own size and scale, nothing emulated, against a page loaded afresh in another browser.
await go('real', async () => {
  const size = [560, 860]
  const open = () => {
    const l = { chromium: { args: [`--window-size=${size}`, '--window-position=0,0', `--force-device-scale-factor=${K}`] }, firefox: { args: ['--width', String(size[0]), '--height', String(size[1])], firefoxUserPrefs: { 'ui.useOverlayScrollbars': 0, 'widget.gtk.overlay-scrollbars.enabled': false, 'widget.non-native-theme.scrollbar.size.override': 15, 'layout.css.devPixelsPerPx': String(K) } }, webkit: {} }[E]
    return openPage(E, { viewport: null }, { ...HEAD, ...l })
  }
  const LAYS = { 'bar and content': (w) => ({ col: mid(w) }), 'the bar alone': (w) => ({ css: `header{inline-size:${w}px;margin-inline:auto}` }) }
  const PR = { ...FULL }
  const sum = {}
  const boxes = (p) => p.page.evaluate(() => [...document.querySelectorAll('header h1, header h1 ~ p, header h1 ~ div, header :has(> h1) > div, header button, header > p, header > div')].map((e) => { const b = e.getBoundingClientRect(); return [e.tagName + (e.getAttribute('aria-label') ?? ''), b.left, b.top, b.right, b.bottom] }))
  const p = await open()
  console.log('REAL', E, K, J(await p.page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio, document.documentElement.clientWidth])))
  const vw = await p.page.evaluate(() => innerWidth)
  for (const where of (process.env.WHERE ?? 'window,pane').split(','))
    for (const [ln, lay] of Object.entries(LAYS))
      for (const sz of ['md', 'lg'])
        for (const [w0, dir] of [[379], [379.5], [380], [380, 'rtl']])
          for (const [ev, [from, to]] of [['comes', [300, 2000]], ['goes', [2000, 300]]]) {
            const w = w0, out = []
            for (const impl of ['old', 'prev', 'new', 'plain']) {
              const { css, ...l } = lay(w)
              const spec = { impl, dir, ...l, props: { ...PR, size: sz }, ...(where === 'window' ? { win: 1 } : { w: vw, h: 600 }) }
              const q = await open()
              await q.css('lay', css ?? ''); await q.mount({ ...spec, body: to }); await q.page.waitForTimeout(250)
              const fresh = await look(q); await q.browser.close()
              await p.page.bringToFront()
              await p.css('lay', css ?? ''); await p.page.evaluate(() => { document.scrollingElement.scrollTop = 0 })
              await p.mount({ ...spec, body: from }); await wait(p, 250)
              const start = await look(p)
              await height(p, to); await frames(p); await wait(p, 300)
              const now = await look(p), d = await differ(p, now, fresh, K)
              const bx = d.rbox ? (await boxes(p)).filter((b) => (b[1] - now.clip.x) * K <= d.rbox[2] && (b[3] - now.clip.x) * K >= d.rbox[0] && b[2] * K <= d.rbox[3] && b[4] * K >= d.rbox[1]).map((b) => b[0]) : []
              // The headline against the lines beside it: how far apart the two pictures of each are.
              const S = (sum[`${impl} ${ev} ${ln}`] ??= { rows: 0, head: 0, rest: 0 })
              S.rows++; S.head += d.head ? 1 : 0; S.rest += d.rest ? 1 : 0
              out.push(`${impl}: ${r1(start.h[0])}>${r1(now.h[0])} anim ${start.n}>${now.n}(${fresh.n}) head ${d.head}/${d.max ?? 0} rest ${d.rest}${d.rbox ? ' ' + J(d.rbox) + ' of ' + J(bx) : ''}${d.at ?? ''}`)
              if (d.rest && impl !== 'plain' && (sum.shots = (sum.shots ?? 0) + 1) < 12) { await p.sheet(`real-${E}-${K}-${where}-${sz}-${w}-${dir ?? 'ltr'}-${ev}-${impl}-${ln.replaceAll(' ', '')}`, [['fresh', fresh.shot], [impl, now.shot]], 760, 1); await p.page.bringToFront() }
            }
            console.log('REAL', E, K, where, ln, sz, w, dir ?? 'ltr', ev, '|', out.join(' | '))
          }
  delete sum.shots
  for (const [k, v] of Object.entries(sum)) console.log('REALSUM', E, K, k, J(v))
  await p.browser.close()
})
// Made short with the reader at the top, or a little way down, and long again, then read on.
await go('again', async () => {
  const p = await openPage(E, { viewport: { width: W, height: H } }, HEAD)
  await p.css('clock', '*,*::before,*::after{transition:none!important}')
  let rows = 0, off = 0, offFresh = 0, offPrevFresh = 0
  for (const where of (process.env.WHERE ?? 'window,pane').split(','))
    for (const size of ['md', 'lg'])
      for (const [pn, props] of [['subtitle', { headline: HL, subtitle: 'Supporting line' }], ['two', { headline: T2, subtitle: 'Supporting line' }], ['one', { headline: HL }]])
        for (const from of [0, 5, 40, 90, 300])
          for (const via of [-40, 12, 40]) {
            const got = {}
            const cap = async () => { const m = []; for (const o of [0, 8, 16, 28, 40, 52, 64, 80, 100, 140, 100, 64, 40, 16, 0]) { await p.at(o); m.push(await p.page.screenshot({ clip: { x: 0, y: 0, width: W, height: 230 } })) } return m }
            for (const impl of ['prev', 'new']) {
              const spec = { impl, col: mid(379), props: { ...props, size }, ...(where === 'window' ? { win: 1 } : { w: W, h: 600 }) }
              await p.page.evaluate(() => { document.scrollingElement.scrollTop = 0 })
              await p.mount({ ...spec, body: 2000 }); await wait(p, 60)
              const h = await p.page.evaluate(() => document.querySelector('header').offsetHeight)
              await p.at(from); await height(p, (where === 'window' ? H : 600) - h + via); await frames(p); await wait(p, 40)
              const short = await p.page.screenshot({ clip: { x: 0, y: 0, width: W, height: 230 } })
              await height(p, 2000); await frames(p); await wait(p, 40)
              const long = await p.page.screenshot({ clip: { x: 0, y: 0, width: W, height: 230 } })
              got[impl] = [short, long, ...(await cap())]
              if (impl === 'new') { await p.mount({ ...spec, body: 2000 }); await wait(p, 60); got.fresh = [null, null, ...(await cap())] }
            }
            rows++
            const cmp = async (a, b) => { const o = []; for (let i = 0; i < a.length; i++) if (a[i] && b[i] && !a[i].equals(b[i])) { const d = await p.diff(a[i], b[i]); if (d.n) o.push([i, d.n, d.max]) } return o }
            const a = await cmp(got.prev, got.new), b = await cmp(got.new, got.fresh), c = await cmp(got.prev, got.fresh)
            if (a.length) off++; if (b.length) offFresh++; if (c.length) offPrevFresh++
            if (a.length || b.length) console.log('AGAIN', E, where, size, pn, from, 'made', via, 'prev to new', J(a), 'new to fresh', J(b), 'prev to fresh', J(c))
          }
  console.log('AGAINSUM', E, 'rows', rows, 'prev and new differ', off, 'new and fresh', offFresh, 'prev and fresh', offPrevFresh)
  await p.browser.close()
})
// What writes a class or a style around a bar.
const RAF = 'await new Promise(requestAnimationFrame)'
const SHEET = `
#around.moves, .kept #around { transition: transform 300ms }
#around.away { transform: translateX(41px) }
#around.small { transform: scale(0.95) } #around.byhalf { transform: translateX(20.5px) }
#around.smalltop { transform: scale(0.95); transform-origin: 50% 0 }
#around.up { transform: translate(41px, 60px) }
#around.dim { opacity: 0.5 } #around.fades { transition: opacity 300ms }
#around.enters { animation: enters 300ms } @keyframes in-x { from { transform: translateX(60px) } } @keyframes in-y { from { transform: translateY(60px) } } @keyframes in-s { from { transform: scale(0.9) } } @keyframes bobs { to { transform: translateY(4px) } }
@keyframes enters { from { transform: translateX(40.5px) scale(0.96) } }
:root.dark { color-scheme: dark; --x: 1 }
#panel.wide { inline-size: 61px !important } #panel { transition: inline-size 300ms }`
const step = (body, n = 18) => `for (let i = 1; i <= ${n}; i++) { const t = i / ${n}; ${body}; ${RAF} }`
const A = "document.getElementById('around')"
const STY = {
  'slides in, inline transform': [{ around: { transform: 'translateX(60px)' } }, step(`${A}.style.transform = i === 18 ? 'none' : 'translateX(' + 60 * (1 - t) ** 3 + 'px)'`)],
  'slides up, inline transform': [{ around: { transform: 'translateY(60px)' } }, step(`${A}.style.transform = i === 18 ? 'none' : 'translateY(' + 60 * (1 - t) ** 3 + 'px)'`)],
  'grows in, inline transform': [{ around: { transform: 'scale(0.9)' } }, step(`${A}.style.transform = i === 18 ? 'none' : 'scale(' + (0.9 + 0.1 * t) + ')'`)],
  'fades in, inline opacity': [{ around: { opacity: 0 } }, step(`${A}.style.opacity = t`)],
  'pushed aside and back, a class': [{}, `${A}.classList.add('moves'); await frames2(); ${A}.classList.add('away'); await sleep(450); ${A}.classList.remove('away')`],
  'pushed aside, a class': [{}, `${A}.classList.add('moves'); await frames2(); ${A}.classList.add('away')`],
  'comes to rest by half a pixel, a class': [{}, `${A}.classList.add('moves'); await frames2(); ${A}.classList.add('byhalf')`],
  'comes to rest by half a pixel, no transition': [{}, `${A}.classList.add('byhalf')`],
  'made smaller and back, a class': [{}, `${A}.classList.add('moves'); await frames2(); ${A}.classList.add('small'); await sleep(450); ${A}.classList.remove('small')`],
  'made smaller from the top and back, a class': [{}, `${A}.classList.add('moves'); await frames2(); ${A}.classList.add('smalltop'); await sleep(450); ${A}.classList.remove('smalltop')`],
  'aside and down and back, a class': [{}, `${A}.classList.add('moves'); await frames2(); ${A}.classList.add('up'); await sleep(450); ${A}.classList.remove('up')`],
  'enters by keyframes, a class': [{}, `${A}.classList.add('enters')`],
  'dimmed and back, a class': [{}, `${A}.classList.add('fades'); await frames2(); ${A}.classList.add('dim'); await sleep(450); ${A}.classList.remove('dim')`],
  'a theme on html': [{}, `document.documentElement.classList.add('dark'); await sleep(100); document.documentElement.classList.remove('dark')`],
  'scroll locked, body padded, and back': [{}, `const h = document.documentElement, w = innerWidth - h.clientWidth; h.style.overflow = 'hidden'; document.body.style.paddingRight = w + 'px'; await sleep(150); h.style.overflow = ''; document.body.style.paddingRight = ''`],
  'styled at every render': [{}, step(`${A}.style.setProperty('--x', i); ${A}.className = 'r' + i`, 60)],
  'a panel slides, inline': [PAN('after', 0), step(`document.getElementById('panel').style.transition = 'none'; document.getElementById('panel').style.inlineSize = 61 * t + 'px'`)],
  'a panel slides, a class': [PAN('after', 0), `document.getElementById('panel').classList.add('wide')`],
  'enters by keyframes as it mounts, across': [{ around: { animation: 'in-x 900ms' } }, 'await sleep(700)'],
  'enters by keyframes as it mounts, up': [{ around: { animation: 'in-y 900ms' } }, 'await sleep(700)'],
  'enters by keyframes as it mounts, smaller': [{ around: { animation: 'in-s 900ms' } }, 'await sleep(700)'],
  'enters by Element.animate, across': [{}, `${A}.animate({ transform: ['translateX(60.5px)', 'none'] }, 300)`],
  'made smaller and back by Element.animate': [{}, `await ${A}.animate({ transform: ['none', 'scale(0.95)', 'none'] }, 450).finished`],
  'pushed by a rule of the page': [{}, `const s = document.createElement('style'); s.textContent = '#around { transform: translateX(20.5px) }'; document.body.append(s); await sleep(200); s.remove()`],
  'a class while a transform loops, 3s': [{ around: { animation: 'bobs 900ms infinite alternate' } }, `${A}.className = 'q'; await sleep(3000)`],
  'nothing': [{}, ''],
}
const HEAVY = +(process.env.ROWS ?? 0), BUSY = +(process.env.BUSY ?? 0), THR = +(process.env.THR ?? 1)
await go('styles', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT)
  await p.css('sheet', SHEET)
  await p.page.evaluate(() => { window.sleep = (n) => new Promise((r) => setTimeout(r, n)) })
  const cdp = E === 'chromium' ? await p.ctx.newCDPSession(p.page) : undefined
  if (cdp) { await cdp.send('Performance.enable'); if (THR > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THR }) }
  const mets = async () => cdp ? Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])) : {}
  const clear = () => p.page.evaluate(() => { document.documentElement.removeAttribute('style'); document.documentElement.classList.remove('dark'); document.body.removeAttribute('style'); document.scrollingElement.scrollTop = 0 })
  const vars = () => p.page.evaluate(() => { const b = document.querySelector('header'); return Object.fromEntries([...b.style].filter((n) => n.startsWith('--app-bar')).map((n) => [n, b.style.getPropertyValue(n)])) })
  const offs = [0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 96, 120, 80, 56, 32, 16, 0]
  const read = async () => { const m = []; for (const o of offs) { await p.at(o); m.push(await p.page.screenshot({ clip: { x: 0, y: 0, width: 520, height: 230 } })) } return m }
  for (const where of (process.env.WHERE ?? 'window,pane').split(','))
    for (const w of HEAVY || BUSY ? [379] : [379, 380])
      for (const from of HEAVY || BUSY ? [0] : [0, 40])
        for (const [name, [s, body]] of Object.entries(STY).filter(([n]) => !process.env.ONLY || new RegExp(process.env.ONLY).test(n))) {
          const got = {}
          for (const impl of ['prev', 'new', 'calm']) {
            const spec = { impl, body: 2000, col: mid(w), ...(where === 'window' ? { win: 1 } : { w: 520, h: 600 }), ...s, props: { ...FULL, size: 'md' } }
            await clear(); await p.mount(spec)
            if (HEAVY) await p.page.evaluate((n) => { const c = document.getElementById('content'); c.style.blockSize = 'auto'; c.innerHTML = Array.from({ length: n }, (_, i) => `<div style="display:flex;padding:4px"><b>Item ${i}</b><span style="flex:1">Supporting line of the item, and more of it</span><i>0${i}</i></div>`).join('') }, HEAVY)
            await wait(p, 200); await p.at(from); await wait(p, 250)
            await p.page.evaluate(() => count(true))
            const a = await mets()
            const log = await p.page.evaluate(async ([body, busy]) => {
              const out = [], h = document.querySelector('header h1'), t = []
              let on = true, last = performance.now()
              const see = () => { if (!on) return; const n = performance.now(); t.push(n - last); last = n; out.push(h.getAnimations().length); if (busy) { const q = performance.now(); while (performance.now() - q < busy); } requestAnimationFrame(see) }
              requestAnimationFrame(see)
              await new Function('return (async () => {' + body + '})()')()
              await sleep(500); on = false
              return { out, t }
            }, [body, BUSY])
            const b = await mets(), c = await p.page.evaluate(() => count(false))
            await wait(p, 100)
            const v = await vars(), end = await p.page.screenshot({ clip: { x: 0, y: 0, width: 520, height: 230 } }), st = await p.page.evaluate(() => { const q = rd(); return [q.o, Math.round(q.op * 100), Math.round(q.cop * 100), document.querySelector('header h1').getAnimations().length] })
            const way = HEAVY || BUSY ? [] : await read()
            const long = log.t.filter((x) => x > 25).length, turns = log.out.filter((x, i) => i && x !== log.out[i - 1]).length
            const D = (n) => (cdp ? +((b[n] - a[n]) * (n.includes('Count') ? 1 : 1000)).toFixed(1) : 0)
            got[impl] = { v, end, way, st, line: `asked ${c.ask} full ${c.full} rects ${c.rect} styles ${c.style} layouts ${D('LayoutCount')} (${D('LayoutDuration')}ms) recalc ${D('RecalcStyleCount')} (${D('RecalcStyleDuration')}ms) script ${D('ScriptDuration')}ms frames ${log.t.length} long ${long} longest ${Math.round(Math.max(...log.t))} state turns ${turns}` }
          }
          // The same page as it ends, measured afresh there.
          await p.page.evaluate(() => dispatchEvent(new Event('resize'))); await frames(p); const fv = await vars()
          const say = []
          for (const impl of ['prev', 'new', 'calm']) {
            const g = got[impl], dv = Object.keys({ ...fv, ...g.v }).filter((k) => fv[k] !== g.v[k]).map((k) => `${k.slice(10)} ${g.v[k]} for ${fv[k]}`)
            const d = []; if (impl !== 'prev') for (const [i, x] of [g.end, ...g.way].entries()) if (!x.equals([got.prev.end, ...got.prev.way][i])) { const q = await p.diff(x, [got.prev.end, ...got.prev.way][i]); if (q.n) d.push([i ? offs[i - 1] : 'end', q.n, q.max]) }
            say.push(`${impl}: ${g.line} | rests ${J(g.st)} | not as measured there: ${dv.length ? J(dv.slice(0, 6)) + dv.length : 'nothing'}${impl === 'prev' ? '' : ` | off main ${d.length ? J(d.slice(0, 7)) + d.length : 'nowhere'}`}`)
          }
          console.log('STYLE', E, where, w, 'from', from, HEAVY ? `rows ${HEAVY} x${THR}` : '', BUSY ? `busy ${BUSY}` : '', name, '\n   ' + say.join('\n   '))
        }
  await p.browser.close()
})
// What is watched, and what is let go.
const WATCH = () => {
  const R = window.ResizeObserver, M = window.MutationObserver
  window.held = []
  window.ResizeObserver = class extends R { constructor(f) { super(f); this.t = new Set(); held.push(['size', this]) } observe(e, o) { this.t.add(e); super.observe(e, o) } unobserve(e) { this.t.delete(e); super.unobserve(e) } disconnect() { this.t.clear(); super.disconnect() } }
  window.MutationObserver = class extends M { constructor(f) { super(f); this.t = new Set(); held.push(['change', this]) } observe(e, o) { this.t.add(e); super.observe(e, o) } disconnect() { this.t.clear(); super.disconnect() } }
  window.watched = () => { const bar = window.theBar; const say = (e) => (e.id ? '#' + e.id : e.localName ?? e.nodeName); return held.filter(([, o]) => o.t.has(bar) || [...o.t].some((e) => e.contains?.(bar) || bar.contains(e))).map(([k, o]) => `${k} ${o.t.size}: around ${[...o.t].filter((e) => e !== bar && e.contains(bar)).length}, not in the page ${[...o.t].filter((e) => !e.isConnected).length}, strangers ${[...o.t].filter((e) => !e.contains(bar) && !bar.contains(e) && !(e.compareDocumentPosition(bar) & 4)).map(say)}`) }
}
await go('tree', async () => {
  const p = await openPage(E, { viewport: { width: W, height: H } }, HEAD, WATCH)
  const cdp = E === 'chromium' ? await p.ctx.newCDPSession(p.page) : undefined
  if (cdp) await cdp.send('Performance.enable')
  const script = async () => cdp ? Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])) : {}
  if (!process.env.SKIPDEEP) for (const deep of [0, 38, 200])
    for (const impl of ['prev', 'new', 'prev', 'new']) {
      const spec = { impl, win: 1, deep, col: mid(379), props: { ...FULL, size: 'md' }, body: 2000 }
      await p.mount(spec); await wait(p, 200)
      const m = await p.page.evaluate(async (spec) => { const t = []; for (let i = 0; i < 40; i++) { unmount(); await new Promise(requestAnimationFrame); const a = performance.now(); mount(spec); await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); document.body.offsetHeight; t.push(performance.now() - a) } return t.sort((a, b) => a - b)[20] }, spec)
      const s0 = await script()
      const m2 = await p.page.evaluate(async (spec) => { const t = []; for (let i = 0; i < 60; i++) { const a = performance.now(); mount(spec); t.push(performance.now() - a) } return t.sort((a, b) => a - b)[30] }, spec)
      const s1 = await script(); await wait(p, 200); const s2 = await script()
      await p.page.evaluate(async () => { const c = document.getElementById('content'); for (let i = 0; i < 300; i++) { c.style.blockSize = 2000 + i + 'px'; await new Promise(requestAnimationFrame) } })
      const s3 = await script()
      const w = await p.page.evaluate(() => { window.theBar = document.querySelector('header'); return watched() })
      console.log('DEEP', E, deep, impl, 'mount to the third frame', m.toFixed(1), 'the mount itself', m2.toFixed(2), 'ms, 300 growths', cdp ? `script ${((s3.ScriptDuration - s2.ScriptDuration) * 1000).toFixed(1)}ms task ${((s3.TaskDuration - s2.TaskDuration) * 1000).toFixed(1)}ms` : '', J(w))
    }
  for (const impl of ['prev', 'new', 'calm']) {
    const spec = { impl, win: 1, deep: 2, col: mid(379), props: { ...FULL, size: 'md' }, body: 2000 }
    const say = (n) => p.page.evaluate((n) => { window.theBar = document.querySelector('header'); return n + ' ' + JSON.stringify(watched()) }, n)
    await p.mount(spec); await wait(p, 150); const out = [await say('at first')]
    await p.page.evaluate(async () => { const c = document.getElementById('col'), h = c.parentElement; const d = document.createElement('section'); d.id = 'next'; h.id = 'last'; h.after(d); d.append(c); await frames2(); await frames2() }); out.push(await say('moved'))
    await p.page.evaluate(async () => { const c = document.getElementById('col'), h = document.getElementById('next'), d = document.createElement('article'); h.replaceWith(d); d.append(c); window.gone = new WeakRef(h); await frames2(); await frames2() }); out.push(await say('its holder replaced'))
    await p.page.evaluate(async () => { const c = document.getElementById('col'), o = document.getElementById('last'); o.prepend(c); await frames2(); await frames2() }); out.push(await say('back'))
    await p.page.evaluate(async () => { const bar = document.querySelector('header'), c = document.getElementById('col'), x = document.createElement('aside'); c.append(x); x.append(bar); await frames2(); await frames2(); c.prepend(bar); x.remove(); await frames2(); await frames2() }); out.push(await say('the bar alone, moved and back'))
    if (cdp) { await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage'); await wait(p, 100); await cdp.send('HeapProfiler.collectGarbage'); out.push('the replaced holder is ' + (await p.page.evaluate(() => (gone.deref() ? 'STILL HELD' : 'let go')))) }
    // Taken out while something is on its way.
    for (const [n, f] of [['a width', "document.getElementById('around').style.paddingInlineEnd = '21px'"], ['a class', "document.getElementById('around').className = 'q'"]])
      for (const late of [0, 1, 2])
        for (const how of ['unmount', 'collapsed']) {
          await p.mount(spec); await wait(p, 120)
          const r = await p.page.evaluate(async ([f, late, how, spec]) => {
            const bar = document.querySelector('header'); let n = 0
            const asks = new Set(), a = requestAnimationFrame, c = cancelAnimationFrame
            new Function(f)()
            for (let i = 0; i < late; i++) await new Promise(a)
            how === 'unmount' ? unmount() : update({ ...spec, props: { ...spec.props, collapsed: true } })
            const g = Element.prototype.getBoundingClientRect
            Element.prototype.getBoundingClientRect = function () { if (this === bar) n++; return g.call(this) }
            await frames2(); await frames2(); Element.prototype.getBoundingClientRect = g
            return n + (how === 'unmount' ? '' : '/' + (document.querySelector('header') === bar ? 'same bar' : 'another'))
          }, [f, late, how, spec])
          out.push(`${n}, ${how} ${late} frames later: read ${r}`)
        }
    await p.page.evaluate(() => unmount()); await wait(p, 100)
    out.push('after it is gone: ' + (await p.page.evaluate(() => held.filter(([, o]) => [...o.t].some((e) => e === window.theBar || e.contains?.(window.theBar))).length)) + ' observers left')
    console.log('TREE', E, impl, '\n   ' + out.join('\n   '))
  }
  // In a shadow root.
  for (const direct of [false, true])
    for (const [how, w] of [['scrollbar comes', 379], ['scrollbar comes', 380], ['scrollbar goes', 379], ['scrollbar goes', 380], ['a panel beside the host', 379], ['a panel beside the host', 380]])
      for (const impl of ['old', 'prev', 'new', 'calm']) {
        const from = how === 'scrollbar comes' ? 300 : 2000, to = how === 'scrollbar comes' ? 2000 : how === 'scrollbar goes' ? 300 : 2000
        const make = (body) => p.page.evaluate(async ([spec, body]) => { unmount(); window.shadowed?.root.unmount(); document.getElementById('host')?.remove(); document.body.style.display = 'flex'; document.scrollingElement.scrollTop = 0; const h = document.createElement('div'); h.id = 'host'; h.style.cssText = 'flex:1;min-width:0'; document.body.append(h); mountIn(h, { ...spec, body }); await frames2(); await frames2() }, [{ impl, win: 1, direct, col: undefined, around: mid(w), props: { ...FULL, size: 'md' } }, body])
        const act2 = () => p.page.evaluate(async ([how, to]) => { if (how.startsWith('a panel')) document.body.style.paddingInlineEnd = '41px'; else shadowed.shadow.getElementById('content').style.blockSize = to + 'px'; await frames2(); await frames2(); await new Promise((r) => setTimeout(r, 80)) }, [how, to])
        const pic = async () => ({ s: await p.page.screenshot({ clip: { x: 0, y: 0, width: 400, height: 230 } }), n: await p.page.evaluate(() => { const h = shadowed.shadow.querySelector('header h1'); return [h.getBoundingClientRect().left, h.getAnimations().length] }) })
        await make(from); await act2(); const now = await pic()
        await make(to); await act2(); await p.page.evaluate(async () => { dispatchEvent(new Event('resize')); const h = document.getElementById('host'); h.style.display = 'none'; await frames2(); h.style.display = ''; await frames2(); await frames2() }); const fresh = await pic()
        await p.page.evaluate(() => document.body.removeAttribute('style'))
        const d = await p.diff(now.s, fresh.s)
        console.log('SHADOW', E, direct ? 'straight in the root' : 'a block around it', how, w, impl, J(now.n), 'fresh', J(fresh.n), 'differ', d.n, d.max)
      }
  await p.browser.close()
})
// What never comes to rest, what is written for ever, and changes that come close together.
const LOOPSHEET = `
@property --angle { syntax: '<angle>'; inherits: true; initial-value: 0deg }
@keyframes spin { to { transform: rotate(360deg) } }
@keyframes pulse { to { opacity: 0.6 } }
@keyframes bob { to { transform: translateY(4px) } }
@keyframes sway { to { transform: translateX(3px) } }
@keyframes angle { to { --angle: 360deg } }
@keyframes plainvar { to { --turn: 1 } }
@keyframes maskmove { from { mask-position: 0 0 } to { mask-position: 0 0.01px } }
@keyframes radius { to { border-radius: 12px } }
@keyframes clip { from { clip-path: inset(0) } to { clip-path: inset(0 0 0 0.001px) } }
@keyframes textshade { to { text-shadow: 0 0 1px #0000 } }
@keyframes outline { to { outline-offset: 2px } }
@keyframes shade { to { box-shadow: 0 0 9px #0003 } }
@keyframes slide { to { background-position: 90px 0 } }
@keyframes three { from { transform: translateX(60px) } }
.spinner { position: absolute; inset: 200px auto auto 4px; width: 20px; height: 20px; border: 3px solid #88f; border-top-color: #0000; border-radius: 50%; animation: spin 700ms linear infinite }
html[data-loop=pulse] #around { animation: pulse 700ms infinite alternate }
html[data-loop=bob] #around { animation: bob 900ms infinite alternate ease-in-out }
html[data-loop=sway] #around { animation: sway 900ms infinite alternate ease-in-out }
html[data-loop=angle] #around { animation: angle 2s infinite linear }
html[data-loop=plainvar] #around { animation: plainvar 2s infinite }
html[data-loop=mask] #around { mask-image: linear-gradient(#000, #000); animation: maskmove 2s infinite linear }
html[data-loop=radius] #around { animation: radius 2s infinite alternate }
html[data-loop=clip] #around { animation: clip 2s infinite alternate }
html[data-loop=textshade] #around { animation: textshade 2s infinite alternate }
html[data-loop=outline] #around { animation: outline 2s infinite alternate }
html[data-loop=shade] #around { animation: shade 2s infinite alternate }
html[data-loop=slide] #around { background-image: linear-gradient(90deg, #fff, #fefefe); animation: slide 2s infinite linear }
html[data-loop=anglebody] body { animation: angle 2s infinite linear }
html[data-loop=shimmer] #content { animation: slide 1s infinite linear }
html[data-loop=before] #col > div:first-child { animation: sway 700ms infinite alternate }
#around.moves { transition: transform 300ms } #around.slow { transition: transform 3000ms linear }
#around.away { transform: translateX(41px) } #around.byhalf { transform: translateX(20.5px) } #around.small { transform: scale(0.95) }
`
const LOOPS = {
  'nothing': {}, 'a spinner beside the bar': { spin: 1 }, 'a shimmer in the page': { loop: 'shimmer' }, 'a mover before the bar': { loop: 'before', before: 30 },
  'opacity': { loop: 'pulse' }, 'box-shadow': { loop: 'shade' }, 'background-position': { loop: 'slide' },
  'transform along the page': { loop: 'bob' }, 'transform across': { loop: 'sway' },
  'a registered property': { loop: 'angle' }, 'a registered property on body': { loop: 'anglebody' }, 'a plain property': { loop: 'plainvar' }, 'mask-position': { loop: 'mask' }, 'border-radius': { loop: 'radius' }, 'clip-path': { loop: 'clip' }, 'text-shadow': { loop: 'textshade' }, 'outline-offset': { loop: 'outline' },
  'a property written each frame': { js: "document.getElementById('around').style.setProperty('--x', i)" }, 'a property written on html each 50ms': { js: "document.documentElement.style.setProperty('--x', i)", every: 50 },
  'a transform written each frame': { js: "document.getElementById('around').style.transform = 'translateX(' + 2 * Math.sin(i / 9) + 'px)'" },
}
const CHANGES = {
  'panel opens': [PAN('after', 0), "document.getElementById('panel').style.inlineSize = '61px'"],
  'scrollbar comes': [{ body: 300 }, "document.getElementById('content').style.blockSize = '2000px'"],
}
const prep = async (p) => {
  await p.css('sheet', LOOPSHEET)
  await p.page.evaluate(() => {
    window.sleep = (n) => new Promise((r) => setTimeout(r, n)); window.nextf = async (n = 1) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }
    window.vals = () => { const b = document.querySelector('header'), h = b.querySelector('h1'); return { n: h.getAnimations().length, v: Object.fromEntries([...b.style].filter((n) => n.startsWith('--app-bar')).map((n) => [n.slice(10), b.style.getPropertyValue(n)])) } }
    window.hush = () => { window.stop = true; for (const a of document.getAnimations()) if (a.timeline === document.timeline) { a.pause(); a.currentTime = 0 } }
  })
}
const clean = (p) => p.page.evaluate(() => { window.stop = true; document.documentElement.removeAttribute('style'); document.documentElement.removeAttribute('data-loop'); document.documentElement.className = ''; document.body.removeAttribute('style'); document.querySelectorAll('.spinner').forEach((e) => e.remove()); document.scrollingElement.scrollTop = 0 })
const same = (x, y) => { if (x === y) return true; if (!x || !y) return false; const n = (t) => (t.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number), p = n(x), q = n(y); return x.replace(/-?[\d.]+(?:e-?\d+)?/g, '') === y.replace(/-?[\d.]+(?:e-?\d+)?/g, '') && p.length === q.length && p.every((v, i) => Math.abs(v - q[i]) < 0.05) }
const off = (a, b) => { const k = Object.keys({ ...a.v, ...b.v }).filter((k) => !same(a.v[k], b.v[k])); return `${a.n}(${b.n}) ${k.length ? k.length + ' off: ' + k.slice(0, 3).map((x) => `${x} ${a.v[x]} for ${b.v[x]}`).join(', ') : 'as fresh'}` }
const shots = async (p) => { const m = []; for (const o of [0, 32, 72]) { await p.at(o); await wait(p, 60); m.push(await p.page.screenshot({ clip: { x: 0, y: 0, width: 500, height: 230 } })) } return m }
const pics = async (p, a, b) => { const d = []; for (let i = 0; i < a.length; i++) d.push(a[i].equals(b[i]) ? 0 : (await p.diff(a[i], b[i])).n); return d }
await go('never', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p)
  for (const [ln, L] of Object.entries(LOOPS).filter(([n]) => !process.env.ONLY || new RegExp(process.env.ONLY).test(n)))
    for (const [cn, [s, body]] of Object.entries(CHANGES))
      for (const [w, before] of [[379, 300], [380, 300], [379, 2800]]) {
        const out = [], tally = {}
        for (const impl of ['prev', 'calm', 'new']) {
          await clean(p)
          await p.page.evaluate((L) => { if (L.loop) document.documentElement.dataset.loop = L.loop; if (L.spin) { const e = document.createElement('div'); e.className = 'spinner'; document.body.append(e) } }, L)
          await p.mount({ impl, win: 1, body: 2000, col: mid(w), before: L.before ?? 0, ...s, props: { ...FULL, size: 'md' } }); await wait(p, 120)
          await p.page.evaluate((L) => { if (!L.js) return; window.stop = false; const f = new Function('i', L.js); let i = 0; const go = () => { if (window.stop) return; f(i++); L.every ? setTimeout(go, L.every) : requestAnimationFrame(go) }; go() }, L)
          await wait(p, before)
          await p.page.evaluate(() => count(true))
          const [soon, late] = await p.page.evaluate(async (body) => { new Function(body)(); await sleep(150); const a = vals(); await sleep(2500); return [a, vals()] }, body)
          const c = await p.page.evaluate(() => count(false))
          await p.page.evaluate(() => { hush() }); await wait(p, 40)
          const at = await shots(p); await p.at(0)
          await p.page.evaluate(async () => { dispatchEvent(new Event('resize')); await frames2() }); const fresh = await p.page.evaluate(() => vals()), then = await shots(p)
          out.push(`${impl}: 150ms ${off(soon, fresh)} | 2650ms ${off(late, fresh)} | pixels off ${J(await pics(p, at, then))} asked ${c.ask} full ${c.full}`)
          tally[impl] = [off(soon, fresh).endsWith('as fresh') ? 'ok' : 'OFF', off(late, fresh).endsWith('as fresh') ? 'ok' : 'OFF', 'full ' + c.full, 'asked ' + c.ask, 'px ' + J(await pics(p, at, then))]
        }
        console.log('NEVER', E, ln, '/', cn, w, 'after', before, '|', Object.entries(tally).map(([i, x]) => `${i} ${x.join(' ')}`).join(' | ')); if (process.env.ALL) console.log('   ' + out.join('\n   '))
      }
  await clean(p); await p.browser.close()
})
const AR = "document.getElementById('around')", PA = "document.getElementById('panel')"
const lockFixed = "const s = document.scrollingElement, y = s.scrollTop, b = document.body.style, w = innerWidth - document.documentElement.clientWidth; b.position = 'fixed'; b.top = -y + 'px'; b.left = '0'; b.right = w + 'px'; await sleep(300); window.mid = vals(); b.position = b.top = b.left = b.right = ''; s.scrollTop = y"
const CLOSE = {
  ...Object.fromEntries([0, 1, 2, 3].map((n) => [`a panel, then a margin ${n} frames later`, [PAN('after', 0), `${PA}.style.inlineSize = '61px'; await nextf(${n}); ${AR}.style.marginInlineEnd = '20px'`]])),
  ...Object.fromEntries([0, 1, 2, 3].map((n) => [`half a pixel aside, back ${n} frames later`, [{}, `${AR}.style.transform = 'translateX(20.5px)'; await nextf(${n}); ${AR}.style.transform = ''`]])),
  ...Object.fromEntries([1, 2, 3].map((n) => [`a write that moves nothing, half a pixel ${n} frames later`, [{}, `${AR}.className = 'q'; await nextf(${n}); ${AR}.style.transform = 'translateX(20.5px)'`]])),
  ...Object.fromEntries([1, 2, 3].map((n) => [`a write that moves nothing, a panel ${n} frames later`, [PAN('after', 0), `${AR}.className = 'q'; await nextf(${n}); ${PA}.style.inlineSize = '61px'`]])),
  ...Object.fromEntries([20, 150, 280, 300, 320].map((n) => [`a transition of 300ms, a panel ${n}ms in`, [PAN('after', 0), `${AR}.classList.add('moves'); await frames2(); ${AR}.classList.add('away'); await sleep(${n}); ${PA}.style.inlineSize = '61px'`]])),
  'a transition of 300ms, the window resized half way': [{}, `${AR}.classList.add('moves'); await frames2(); ${AR}.classList.add('small'); await sleep(150); dispatchEvent(new Event('resize'))`],
  'a transition of 300ms and back, the window resized half way': [{}, `${AR}.classList.add('moves'); await frames2(); ${AR}.classList.add('small'); await sleep(450); ${AR}.classList.remove('small'); await sleep(150); dispatchEvent(new Event('resize'))`],
  'a transition of 3s': [{}, `${AR}.classList.add('slow'); await frames2(); ${AR}.classList.add('byhalf'); await sleep(3200)`],
  'a transition of 3s, a panel 2.5s in': [PAN('after', 0), `${AR}.classList.add('slow'); await frames2(); ${AR}.classList.add('away'); await sleep(2500); ${PA}.style.inlineSize = '61px'; await sleep(700)`],
  'moved to another element while it waits': [{ deep: 1 }, `const c = document.getElementById('col'), h = c.parentElement; ${AR}.classList.add('moves'); await frames2(); ${AR}.classList.add('byhalf'); await sleep(100); const d = document.createElement('div'); d.style.paddingInlineEnd = '21px'; ${AR}.after(d); d.append(c)`],
  'moved to another element, which then moves': [{ deep: 1 }, `const c = document.getElementById('col'); const d = document.createElement('div'); ${AR}.after(d); d.append(c); await nextf(1); d.style.paddingInlineEnd = '21px'`],
  'a transition cut short by display': [{}, `${AR}.classList.add('moves'); await frames2(); ${AR}.classList.add('small'); await sleep(100); ${AR}.style.display = 'none'; await nextf(3); ${AR}.className = ''; ${AR}.style.display = ''`],
  'a script that writes every 2nd frame': [{}, `for (let i = 20; i >= 0; i--) { ${AR}.style.transform = 'translate(' + (i + 0.5) + 'px,' + i + 'px)'; await nextf(2) }`],
  'a script that writes every 3rd frame': [{}, `for (let i = 20; i >= 0; i--) { ${AR}.style.transform = 'translate(' + (i + 0.5) + 'px,' + i + 'px)'; await nextf(3) }`],
  'a script for 3s, then a panel': [PAN('after', 0), `const t = performance.now(); while (performance.now() - t < 3000) { ${AR}.style.transform = 'translateX(' + (performance.now() - t) / 100 + 'px)'; await nextf(1) } ${AR}.style.transform = ''; ${PA}.style.inlineSize = '61px'`],
  'a script for 3s, then a panel 200ms later': [PAN('after', 0), `const t = performance.now(); while (performance.now() - t < 3000) { ${AR}.style.transform = 'translateX(' + (performance.now() - t) / 100 + 'px)'; await nextf(1) } ${AR}.style.transform = ''; await sleep(200); ${PA}.style.inlineSize = '61px'`],
  'Element.animate, half a pixel, filled': [{}, `${AR}.animate({ transform: ['none', 'translateX(20.5px)'] }, { duration: 300, fill: 'forwards' })`],
  'Element.animate, committed': [{}, `const a = ${AR}.animate({ transform: ['none', 'translateX(20.5px)'] }, { duration: 300, fill: 'forwards' }); await a.finished; a.commitStyles(); a.cancel()`],
  'a script for 3s, a ticker, then the page made long': [{ body: 300 }, `const t = performance.now(); while (performance.now() - t < 3000) { ${AR}.style.transform = 'translateX(' + (performance.now() - t) / 100 + 'px)'; await nextf(1) } ${AR}.style.transform = ''; window.stop = false; let i = 0; const tick = () => { if (window.stop) return; ${AR}.style.setProperty('--x', i++); setTimeout(tick, 50) }; tick(); document.getElementById('content').style.blockSize = '2000px'; await sleep(1500)`],
  'body fixed and back': [{}, lockFixed],
  'a column at the start, the page made short': [{ col: { inlineSize: 379 } }, "document.getElementById('content').style.blockSize = '300px'"],
  'a column at the start, the page made long': [{ col: { inlineSize: 379 }, body: 300 }, "document.getElementById('content').style.blockSize = '2000px'"],
  'a theme, in a wrapper that is contents': [{ around: { display: 'contents' } }, "document.documentElement.classList.add('dark')"],
  'a theme, in a wrapper that sticks': [{ around: { position: 'sticky', insetBlockStart: 0 } }, "document.documentElement.classList.add('dark')"],
  'a class each frame as it scrolls': [{}, `const s = document.scrollingElement, y = s.scrollTop; for (let i = 1; i <= 60; i++) { s.scrollTop = y + i * 3; ${AR}.className = 'r' + i; await nextf(1) } s.scrollTop = y`],
  'a class each frame as it scrolls, contents': [{ around: { display: 'contents' } }, `const s = document.scrollingElement, y = s.scrollTop; for (let i = 1; i <= 60; i++) { s.scrollTop = y + i * 3; ${AR}.className = 'r' + i; await nextf(1) } s.scrollTop = y`],
  'a panel while it scrolls': [PAN('after', 0), `const s = document.scrollingElement, y = s.scrollTop; for (let i = 1; i <= 40; i++) { s.scrollTop = y + i * 3; if (i === 10) ${PA}.style.inlineSize = '61px'; await nextf(1) } s.scrollTop = y`],
}
await go('close', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p)
  const S = {}
  for (const where of (process.env.WHERE ?? 'window,pane').split(','))
    for (const w of [379, 380])
      for (const from of (process.env.FROM ?? '0,40,300').split(',').map(Number))
        for (const [name, [s, body]] of Object.entries(CLOSE).filter(([n]) => !process.env.ONLY || new RegExp(process.env.ONLY).test(n))) {
          if (where === 'pane' && /body fixed/.test(name)) continue
          const out = []; let show = false
          for (const impl of ['prev', 'calm', 'new']) {
            await clean(p)
            await p.mount({ impl, body: 2000, col: mid(w), ...(where === 'window' ? { win: 1 } : { w: 520, h: 600 }), ...s, props: { ...FULL, size: 'md' } }); await wait(p, 80); await p.at(from); await wait(p, 220)
            await p.page.evaluate(() => count(true))
            const v = await p.page.evaluate(async (body) => { window.mid = undefined; await new Function('return (async () => {' + body + '})()')(); await sleep(480); const e = document.getElementById('scroller') ?? document['scrolling' + 'Element'], o = e.scrollTop; e.scrollTop = 0; await sleep(80); return { ...vals(), o, mid: window.mid?.v?.['-handover-from'] } }, body.replaceAll('document.scrollingElement', "(document.getElementById('scroller') ?? document.scrollingElement)"))
            const c = await p.page.evaluate(() => count(false)), at = await shots(p)
            await p.at(0); await p.page.evaluate(async () => { dispatchEvent(new Event('resize')); await frames2() }); const fresh = await p.page.evaluate(() => vals()), d = await pics(p, at, await shots(p))
            const o = off(v, fresh), bad = !o.endsWith('as fresh') || v.n !== fresh.n
            const q = ((S[name] ??= {})[impl] ??= { rows: 0, numbers: 0, pixels: 0, full: [99, 0], ask: [999, 0] }); q.rows++; if (bad) q.numbers++; if (d.some(Boolean)) q.pixels++; q.full = [Math.min(q.full[0], c.full), Math.max(q.full[1], c.full)]; q.ask = [Math.min(q.ask[0], c.ask), Math.max(q.ask[1], c.ask)]
            if (impl === 'new' && (bad || d.some(Boolean))) show = true
            out.push(`${impl}: ${o} pixels ${J(d)} at ${v.o} full ${c.full}${v.mid ? ' while locked ' + v.mid : ''}`)
          }
          if (process.env.ALL) console.log('CLOSE', E, where, w, 'from', from, name, '\n   ' + out.join('\n   '))
        }
  for (const [n, q] of Object.entries(S)) console.log('CLOSESUM', E, n, '|', Object.entries(q).map(([i, x]) => `${i}: numbers ${x.numbers} pixels ${x.pixels} of ${x.rows} full ${x.full.join('-')} asked ${x.ask.join('-')}`).join(' | '))
  await clean(p); await p.browser.close()
})

// The third look: what stands still on its way, what is told of the end, and changes that come late.
const SHEET3 = `
@keyframes hold-small { 0%, 100% { transform: none } 12%, 88% { transform: scale(0.95) } }
@keyframes hold-half { 0%, 100% { transform: none } 12%, 88% { transform: translateX(20.5px) } }
@keyframes hold-down { 0%, 100% { transform: none } 12%, 88% { transform: translateY(30px) } }
@keyframes long-small { from { transform: scale(0.95) } } @keyframes long-half { from { transform: translateX(20.5px) } } @keyframes long-down { from { transform: translateY(30px) } }
@keyframes step-small { from { transform: none } to { transform: scale(0.9) } }
@keyframes step-half { from { transform: none } to { transform: translateX(41px) } }
@keyframes step-down { from { transform: none } to { transform: translateY(60px) } }
${['small', 'half', 'down'].map((m) => `#around.c-hold-${m} { animation: hold-${m} 1600ms linear } #around.c-step-${m} { animation: step-${m} 700ms steps(2) 2 alternate } #around.c-delay-${m} { animation: hold-${m} 900ms linear 700ms } #around.c-long-${m} { animation: long-${m} 3000ms linear }`).join('\n')}
#around.moves { transition: transform 300ms } #around.small { transform: scale(0.95) } #around.byhalf { transform: translateX(20.5px) }
#outer { transition: transform 3000ms linear } #outer.half { transform: translateX(20.5px) } #outer.small { transform: scale(0.95) }
html.rule #around { transform: scale(0.95) }
`
const TO = { small: 'scale(0.95)', half: 'translateX(20.5px)', down: 'translateY(30px)' }
const KF = {
  hold: (m) => `[{ transform: 'none' }, { transform: '${TO[m]}', offset: 0.12 }, { transform: '${TO[m]}', offset: 0.88 }, { transform: 'none' }], { duration: 1600 }`,
  step: (m) => `[{ transform: 'none' }, { transform: '${{ small: 'scale(0.9)', half: 'translateX(41px)', down: 'translateY(60px)' }[m]}' }], { duration: 700, easing: 'steps(2)', iterations: 2, direction: 'alternate' }`,
  delay: (m) => `[{ transform: 'none' }, { transform: '${TO[m]}', offset: 0.12 }, { transform: '${TO[m]}', offset: 0.88 }, { transform: 'none' }], { duration: 900, delay: 700 }`,
  long: (m) => `[{ transform: '${TO[m]}' }, { transform: 'none' }], { duration: 3000 }`,
}
const BAR = "document.getElementById('content').style.blockSize = '2000px'"
const TRIG = { 'a class': [{ body: 2000 }, `${AR}.classList.add('q')`], 'a scrollbar': [{ body: 300 }, BAR] }
const LONGS = 3400
const byScript = (ms, to = 'none', every = '') => `{ const t0 = performance.now(); let t; while ((t = performance.now() - t0) < ${ms}) { ${AR}.style.transform = 'translateX(' + (3 + t / 50) + 'px)'; ${every} await nextf(1) } ${AR}.style.transform = '${to}' }`
const ruled = "const st = document.createElement('style'); document.body.append(st); st.sheet.insertRule('#around { transform: none }'); const rl = st.sheet.cssRules[0];"
const H1 = (m, extra = '') => `const a = ${AR}.animate(${KF.hold(m)}); ${extra}`
const THIRD = {
  hold: Object.fromEntries(['small', 'half', 'down'].flatMap((m) => ['hold', 'step', 'delay', 'long'].flatMap((k) => Object.entries(TRIG).flatMap(([tn, [s, t]]) => [
    [`css ${k} ${m}, ${tn}`, [s, `${AR}.classList.add('c-${k}-${m}'); ${t}; await sleep(${LONGS})`]],
    [`animate ${k} ${m}, ${tn}`, [s, `${AR}.animate(${KF[k](m)}); ${t}; await sleep(${LONGS})`]],
  ])))),
  promise: Object.fromEntries(['small', 'half'].flatMap((m) => Object.entries(TRIG).flatMap(([tn, [s, t]]) => Object.entries({
    'cut short in the hold': `${H1(m)} ${t}; await sleep(1100); a.cancel(); await sleep(400)`,
    'turned back in the hold': `${H1(m)} ${t}; await sleep(1100); a.reverse(); await sleep(1300)`,
    'paused after the measure, played on': `${H1(m)} ${t}; await sleep(1000); a.pause(); await sleep(600); a.play(); await sleep(900)`,
    'paused before the measure, played on': `${H1(m)} ${t}; await sleep(300); a.pause(); await sleep(900); a.play(); await sleep(1700)`,
    'finished and played again': `${H1(m)} ${t}; await sleep(1100); a.finish(); a.play(); await sleep(2100)`,
    'finished, then a slow one played again': `const a = ${AR}.animate([{ transform: '${TO[m]}' }, { transform: '${TO[m]}', offset: 0.3 }, { transform: 'none' }], { duration: 3600 }); ${t}; await sleep(1000); a.finish(); a.play(); await sleep(4100)`,
    'given another rate': `${H1(m)} ${t}; await sleep(1000); a.updatePlaybackRate(0.4); await sleep(2200)`,
    'given another rate, and back to front': `${H1(m)} ${t}; await sleep(1000); a.updatePlaybackRate(-1); await sleep(1400)`,
    'a second that lasts, begun at the end of the first': `const a = ${AR}.animate([{ transform: 'none' }, { transform: '${TO[m]}', offset: 0.1 }, { transform: '${TO[m]}' }], 1200); ${t}; await a.finished; ${AR}.animate([{ transform: '${TO[m]}' }, { transform: 'none' }], 3000); await sleep(3500)`,
    'cut short, and a second that lasts': `${H1(m)} ${t}; await sleep(1100); a.cancel(); ${AR}.animate([{ transform: '${TO[m]}' }, { transform: 'none' }], 3000); await sleep(3500)`,
    'scrubbed for 3s': `const a = ${AR}.animate([{ transform: 'none' }, { transform: '${TO[m]}' }], 1000); a.pause(); ${t}; { const t0 = performance.now(); let u; while ((u = performance.now() - t0) < 3000) { a.currentTime = u < 2600 ? u / 2.7 : 960 * (3000 - u) / 400; await nextf(1) } a.currentTime = 0 } await sleep(400)`,
    'scrubbed, held, and let go': `const a = ${AR}.animate([{ transform: 'none' }, { transform: '${TO[m]}' }], 1000); a.pause(); ${t}; a.currentTime = 999; await sleep(700); { const t0 = performance.now(); let u; while ((u = performance.now() - t0) < 300) { a.currentTime = 999 - 3.3 * u; await nextf(1) } a.currentTime = 0 } await sleep(500)`,
    'filled, then turned back': `const a = ${AR}.animate([{ transform: 'none' }, { transform: '${TO[m]}' }], { duration: 300, fill: 'both' }); ${t}; await sleep(900); a.reverse(); await sleep(900)`,
    'filled, then taken away': `const a = ${AR}.animate([{ transform: 'none' }, { transform: '${TO[m]}' }], { duration: 300, fill: 'both' }); ${t}; await sleep(900); a.cancel(); await sleep(700)`,
    'filled, then back by a second': `const a = ${AR}.animate([{ transform: 'none' }, { transform: '${TO[m]}' }], { duration: 300, fill: 'both' }); ${t}; await sleep(900); const b = ${AR}.animate([{ transform: '${TO[m]}' }, { transform: 'none' }], 300); a.cancel(); await sleep(900)`,
    'moved by a rule of the page, and back': `${ruled} rl.style.transform = '${TO[m]}'; ${t}; await sleep(700); rl.style.transform = 'none'; await sleep(700); st.remove()`,
  }).map(([n, b]) => [`${n} ${m}, ${tn}`, [s, b]])))),
  attr: {
    'an attribute, a class, the attribute gone': [{ body: 2000 }, "const st = document.createElement('style'); st.textContent = '#around[data-open] { transform: scale(0.95) } #around.eased { transition: transform 300ms }'; document.head.append(st); document.getElementById('around').dataset.open = ''; document.getElementById('around').classList.add('any'); await sleep(700); delete document.getElementById('around').dataset.open; await sleep(900); st.remove()"],
    'the same with a transition': [{ body: 2000 }, "const st = document.createElement('style'); st.textContent = '#around[data-open] { transform: scale(0.95) } #around.eased { transition: transform 300ms }'; document.head.append(st); document.getElementById('around').classList.add('eased'); await sleep(50); document.getElementById('around').dataset.open = ''; document.getElementById('around').classList.add('any'); await sleep(700); delete document.getElementById('around').dataset.open; await sleep(900); st.remove()"],
    'an attribute, the scroll locked on html, both gone': [{ body: 2000 }, "const st = document.createElement('style'); st.textContent = '#around[data-open] { transform: scale(0.95) } #around.eased { transition: transform 300ms }'; document.head.append(st); document.getElementById('around').dataset.open = ''; document.documentElement.style.overscrollBehavior = 'none'; await sleep(700); delete document.getElementById('around').dataset.open; document.documentElement.style.overscrollBehavior = ''; await sleep(900); st.remove()"],
    'an attribute and back, no class': [{ body: 2000 }, "const st = document.createElement('style'); st.textContent = '#around[data-open] { transform: scale(0.95) } #around.eased { transition: transform 300ms }'; document.head.append(st); document.getElementById('around').dataset.open = ''; await sleep(700); delete document.getElementById('around').dataset.open; await sleep(900); st.remove()"],
  },
  late: {
    ...Object.fromEntries([0, 500, 1500, 2500, 2950].flatMap((n) => [['a scrollbar', { body: 300 }, BAR], ['a panel', PAN('after', 0), `${PA}.style.inlineSize = '61px'`]].map(([tn, s, t]) => [`3s by script, ${tn} at ${n}`, [s, `setTimeout(() => { ${t} }, ${n}); ${byScript(3000)} await sleep(700)`]]))),
    '5s by script, a scrollbar at 500': [{ body: 300 }, `setTimeout(() => { ${BAR} }, 500); ${byScript(5000)} await sleep(700)`],
    '3s by script to half a pixel, a scrollbar at 500': [{ body: 300 }, `setTimeout(() => { ${BAR} }, 500); ${byScript(3000, 'translateX(20.5px)')} await sleep(700)`],
    '3s by a rule of the page, a scrollbar at 0': [{ body: 300 }, `${ruled} ${BAR}; { const t0 = performance.now(); let t; while ((t = performance.now() - t0) < 3000) { rl.style.transform = 'translateX(' + (3 + t / 50) + 'px) scale(0.96)'; await nextf(1) } rl.style.transform = 'none' } await sleep(700); st.remove()`],
    '3s by css, a scrollbar at 1000': [{ body: 300 }, `${AR}.classList.add('c-long-small'); await sleep(1000); ${BAR}; await sleep(2700)`],
    '3s by css, a scrollbar at 2800': [{ body: 300 }, `${AR}.classList.add('c-long-small'); await sleep(2800); ${BAR}; await sleep(900)`],
    '3s by animate, a scrollbar at 1000': [{ body: 300 }, `${AR}.animate(${KF.long('small')}); await sleep(1000); ${BAR}; await sleep(2700)`],
    '3s by animate, a scrollbar at 2800': [{ body: 300 }, `${AR}.animate(${KF.long('small')}); await sleep(2800); ${BAR}; await sleep(900)`],
    ...Object.fromEntries([1900, 1950, 1980, 2000, 2020].flatMap((n) => ['linear', 'ease'].map((e) => [`a transition of ${n}ms ${e}`, [{}, `${AR}.style.transition = 'transform ${n}ms ${e}'; await frames2(); ${AR}.classList.add('small'); await sleep(${n + 700})`]]))),
    'a transition of 300ms, the page busy for 2.2s in it': [{}, `${AR}.classList.add('moves'); await frames2(); ${AR}.classList.add('small'); await sleep(100); { const q = performance.now(); while (performance.now() - q < 2200); } await sleep(700)`],
    ...Object.fromEntries([0, 100, 500, 3000].flatMap((n) => [['a scrollbar', { body: 300 }, BAR], ['a panel', PAN('after', 0), `${PA}.style.inlineSize = '61px'`], ['a class that moves it', {}, `${AR}.classList.add('byhalf')`], ['a class that makes it smaller', {}, `${AR}.classList.add('small')`]].map(([tn, s, t]) => [`3s by script, a writer each 50ms, ${tn} ${n} later`, [s, `${byScript(3000, '')} let i = 0; const tick = () => { if (window.stop) return; ${AR}.style.setProperty('--x', i++); setTimeout(tick, 50) }; window.stop = false; tick(); await sleep(${n}); ${t}; await sleep(${tn.startsWith('a class') ? 2600 : 500})`]]))),
    '3s by script and a writer, both going on, a scrollbar': [{ body: 300 }, `setTimeout(() => { ${BAR} }, 2600); ${byScript(6000, '')} await sleep(700)`],
  },
  root: {
    ...Object.fromEntries(['small', 'half'].map((m) => [`attached after it is made, 3s around it, ${m}`, ['detached', `document.getElementById('outer').className = '${m}'; await sleep(3700)`]])),
    ...Object.fromEntries(['small', 'half'].map((m) => [`attached after it is made, 3s around it, ${m}, a scrollbar`, ['detached300', `document.getElementById('outer').className = '${m}'; ${BAR}; await sleep(3700)`]])),
    ...Object.fromEntries(['small', 'half'].map((m) => [`attached after it is made, 3s around it and back, ${m}, a scrollbar`, ['detached300', `const o = document.getElementById('outer'); o.className = '${m}'; ${BAR}; await sleep(2300); o.className = ''; await sleep(3700)`]])),
  },
}
const TIMES = `window.timeline = () => { const T = []; let last = ''; const t0 = performance.now(); let on = true; const see = () => { if (!on) return; const { v, n } = vals(), s = JSON.stringify(v); if (s !== last) { last = s; T.push([Math.round(performance.now() - t0), v, n]) } requestAnimationFrame(see) }; see(); window.fullAt = []; return () => { on = false; return { T, fulls: fullAt.map((x) => Math.round(x - t0)), t: Math.round(performance.now() - t0) } } }`
THIRD.listen = Object.fromEntries(['small', 'half'].flatMap((m) => Object.entries(TRIG).flatMap(([tn, [s, t]]) => { const T = `'${TO[m]}'`, quick = `[{ transform: 'none' }, { transform: ${T}, offset: 0.12 }, { transform: ${T}, offset: 0.88 }, { transform: 'none' }]`, kept = `const a = ${AR}.animate([{ transform: 'none' }, { transform: ${T} }], { duration: 300, fill: 'both' });`, back = `${AR}.animate([{ transform: ${T} }, { transform: 'none' }], { duration: 300, fill: 'both' })`; return Object.entries({
    'played again ten times, 300ms each': `const a = ${AR}.animate(${quick}, 300); let n = 0; a.onfinish = () => { if (n++ < 10) a.play() }; ${t}; await sleep(4300)`,
    'played again three times, with a hold': `${H1(m)} let n = 0; a.onfinish = () => { if (n++ < 2) a.play() }; ${t}; await sleep(5700)`,
    'played again by its promise, five times': `${H1(m)} a.updatePlaybackRate(2); ${t}; for (let i = 0; i < 5; i++) { await a.finished; if (i < 4) a.play() } await sleep(800)`,
    'replaced by one that is kept': `${kept} ${t}; await sleep(900); ${back}; await sleep(1000)`,
    'replaced three times over': `${kept} ${t}; await sleep(900); ${back}; await sleep(600); ${AR}.animate([{ transform: 'none' }, { transform: ${T} }], { duration: 300, fill: 'both' }); await sleep(900); ${back}; await sleep(1000)`,
    'replaced, and the other taken away': `${kept} ${t}; await sleep(900); const b = ${AR}.animate([{ transform: ${T} }, { transform: 'scale(0.9)' }], { duration: 300, fill: 'both' }); await sleep(700); b.cancel(); await sleep(700)`,
    'replaced as a look waits': `${kept} await sleep(500); ${t}; await sleep(10); ${back}; await sleep(1000)`,
    'persisted, and back by one that is kept (unheard)': `${kept} a.persist(); ${t}; await sleep(900); ${back}; await sleep(1000)`,
    'cancelled at 100ms, a look waits': `${H1(m)} ${t}; await sleep(100); a.cancel(); await sleep(700)`,
    'cancelled as the timer waits': `const a = ${AR}.animate([{ transform: ${T} }, { transform: 'translateX(90px)' }], 9000); ${t}; await sleep(2100); ${AR}.classList.add('q2'); await sleep(50); a.cancel(); await sleep(900)`,
    'cancelled in the frame it is measured': `${kept} await sleep(500); ${t}; await nextf(2); a.cancel(); await sleep(900)`,
    'over, and one that waits 800ms begun then': `${H1(m)} ${t}; await a.finished; ${AR}.animate([{ transform: ${T} }, { transform: 'none' }], { duration: 300, delay: 800, fill: 'backwards' }); await sleep(2000)`,
    'written to the style, and that taken away': `${kept} ${t}; await sleep(900); a.commitStyles(); a.cancel(); await sleep(400); ${AR}.style.transform = ''; await sleep(700)`,
    'made shorter in the hold': `${H1(m)} ${t}; await sleep(1100); a.effect.updateTiming({ duration: 1150 }); await sleep(700)`,
    'given other keyframes (unheard)': `${kept} ${t}; await sleep(900); a.effect.setKeyframes({ transform: ['none', 'none'] }); await sleep(700)`,
    'a loop that is cancelled': `const a = ${AR}.animate([{ transform: ${T} }, { transform: ${T} }], { duration: 700, iterations: Infinity }); ${t}; await sleep(1500); a.cancel(); await sleep(700)`,
    'body first, then the wrapper': `const a = document.body.animate(${quick}, 1600); ${t}; await a.finished; const b = ${AR}.animate(${quick}, 1600); await sleep(2300)`,
    'the bar itself': `const a = document.querySelector('header').animate(${quick}, 1600); ${t}; await a.finished; a.play(); await sleep(2300)`,
  }).map(([n, b]) => [`${n} ${m}, ${tn}`, [s, b]]) })))
const third = async (which, name, cases) => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p); await p.css('sheet3', SHEET3); await p.page.evaluate(TIMES)
  const S = {}
  for (const where of (process.env.WHERE ?? 'window,pane').split(','))
    for (const w of (process.env.WID ?? '379,380').split(',').map(Number))
      for (const [name, [s, body]] of Object.entries(cases).filter(([n]) => !process.env.ONLY || new RegExp(process.env.ONLY).test(n))) {
        const det = typeof s === 'string'
        if (det && where === 'pane') continue
        // A pane has its scrollbar from its own content, as the window has.
        const out = [], tally = {}
        for (const impl of ['prev', 'calm', 'new']) {
          await clean(p); await p.page.evaluate(() => { window.detached?.root.unmount(); document.getElementById('outer')?.remove(); window.detached = undefined })
          const spec = { impl, body: 2000, col: mid(w), ...(where === 'window' ? { win: 1 } : { w: 520, h: 600 }), ...(det ? { body: s === 'detached300' ? 300 : 2000 } : s), props: { ...FULL, size: 'md' } }
          if (det) await p.page.evaluate((spec) => { unmount(); mountDetached(spec); const o = document.createElement('div'); o.id = 'outer'; document.body.append(o); o.append(detached.held) }, spec)
          else await p.mount(spec)
          await wait(p, 250); await p.page.evaluate(() => count(true))
          const r = await p.page.evaluate(async (body) => { const end = timeline(); await new Function('return (async () => {' + body + '})()')(); await sleep(300); return { ...end(), ...vals() } }, body)
          const c = await p.page.evaluate(() => count(false)); await p.page.evaluate(() => { window.stop = true }); await wait(p, 40)
          const at = await shots(p); await p.at(0)
          await p.page.evaluate(async () => { dispatchEvent(new Event('resize')); await frames2() }); const fresh = await p.page.evaluate(() => vals())
          const px = await pics(p, at, await shots(p)), o = off(r, fresh), bad = !o.endsWith('as fresh') || r.n !== fresh.n
          // How long, and by how much, its numbers were not those of the end.
          let ms = 0, most = 0
          for (const [i, [t, v]] of r.T.entries()) { const to = r.T[i + 1]?.[0] ?? r.t; if (Object.keys({ ...v, ...fresh.v }).some((k) => !same(v[k], fresh.v[k]))) { ms += to - t; most = Math.max(most, Math.abs(parseFloat(v['-handover-from'] ?? v['handover-from'] ?? 0) - parseFloat(fresh.v['-handover-from'] ?? fresh.v['handover-from'] ?? 0)) || 0) } }
          tally[impl] = bad ? 'OFF' : px.some(Boolean) ? 'px' : 'ok'
          out.push(`${impl}: ${o} px ${J(px)} measured at ${J(r.fulls.slice(0, 12))} of ${r.t} asked ${c.ask}; otherwise than at the end ${ms}ms by ${most.toFixed(1)}px`)
        }
        console.log(`THIRD ${E} ${which} ${where} ${w} | ${name} | ${Object.entries(tally).map((x) => x.join(' ')).join(' ')}\n   ` + out.join('\n   '))
        const q = (S[name.replace(/ (small|half|down)(?=,|$)/, '')] ??= { prev: [0, 0], calm: [0, 0], new: [0, 0], rows: 0 }); q.rows++
        for (const i of ['prev', 'calm', 'new']) { if (tally[i] === 'OFF') q[i][0]++; if (tally[i] === 'px') q[i][1]++ }
      }
  for (const [n, q] of Object.entries(S)) console.log(`THIRDSUM ${E} ${which} ${n} | of ${q.rows}: prev ${q.prev} calm ${q.calm} new ${q.new}`)
  await clean(p); await p.browser.close()
}
for (const k of Object.keys(THIRD)) await go('third-' + k, () => third(k, k, THIRD[k]))
// Under a loop: when it is answered, and what it has once the loop has ended.
Object.assign(LOOPS, { 'perspective-origin': { loop: 'persp' }, 'mask on body': { loop: 'maskb' }, 'radius on body': { loop: 'radiusb' }, 'clip on body': { loop: 'clipb' }, 'text-shadow on body': { loop: 'textb' }, 'outline on body': { loop: 'outb' }, 'plain property on body': { loop: 'plainb' } })
const REPLAY = (k, o) => `if (!i) { const el = document.getElementById('around'), a = el.animate(${k}, ${o}); a.onfinish = () => { if (!window.stop) a.play() } }`
Object.assign(LOOPS, {
  'a transform replayed by script': { js: REPLAY("[{ transform: 'none' }, { transform: 'translateX(3px)' }, { transform: 'none' }]", 700), every: 100 },
  'a transform that holds, replayed by script': { js: REPLAY("[{ transform: 'none' }, { transform: 'translateX(3px)', offset: 0.1 }, { transform: 'translateX(3px)', offset: 0.9 }, { transform: 'none' }]", 1500), every: 100 },
  'opacity replayed by script': { js: REPLAY("{ opacity: [1, 0.9, 1] }", 200), every: 100 },
})
await go('loops', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p); await p.css('sheet3', "@keyframes persp { to { perspective-origin: 10px 10px } } html[data-loop=persp] #around { animation: persp 2s infinite alternate } html[data-loop=maskb] body { mask-image: linear-gradient(#000, #000); animation: maskmove 2s infinite alternate } html[data-loop=radiusb] body { animation: radius 2s infinite alternate } html[data-loop=clipb] body { animation: clip 2s infinite alternate } html[data-loop=textb] body { animation: textshade 2s infinite alternate } html[data-loop=outb] body { animation: outline 2s infinite alternate } html[data-loop=plainb] body { animation: plainvar 2s infinite alternate }"); await p.page.evaluate(TIMES)
  for (const [ln, L] of Object.entries(LOOPS).filter(([n]) => !process.env.ONLY || new RegExp(process.env.ONLY).test(n)))
    for (const [cn, [s, body]] of Object.entries(CHANGES)) for (const where of (process.env.WHERE ?? 'window,pane').split(',')) for (const w of [379, 380]) {
      const out = []
      for (const impl of ['prev', 'calm', 'new']) {
        await clean(p); await p.page.evaluate((L) => { if (L.loop) document.documentElement.dataset.loop = L.loop; if (L.spin) { const e = document.createElement('div'); e.className = 'spinner'; document.body.append(e) } }, L)
        await p.mount({ impl, body: 2000, col: mid(w), before: L.before ?? 0, ...(where === 'window' ? { win: 1 } : { w: 520, h: 600 }), ...s, props: { ...FULL, size: 'md' } }); await wait(p, 120)
        await p.page.evaluate((L) => { if (!L.js) return; window.stop = false; const f = new Function('i', L.js); let i = 0; const go = () => { if (window.stop) return; f(i++); L.every ? setTimeout(go, L.every) : requestAnimationFrame(go) }; go() }, L)
        await wait(p, 400); await p.page.evaluate(() => count(true))
        const r = await p.page.evaluate(async (body) => { const end = timeline(); new Function(body)(); await sleep(2900); return { ...end(), ...vals() } }, body); const c = await p.page.evaluate(() => count(false))
        await p.page.evaluate(() => { window.stop = true; delete document.documentElement.dataset.loop; document.getElementById('around').style.transform = '' }); await wait(p, 400)
        const e = await p.page.evaluate(() => vals()), at = await shots(p); await p.at(0)
        await p.page.evaluate(async () => { dispatchEvent(new Event('resize')); await frames2() }); const fresh = await p.page.evaluate(() => vals()), px = await pics(p, at, await shots(p)), good = (x) => off(x, fresh).endsWith('as fresh') && x.n === fresh.n ? 'ok' : 'OFF'
        out.push(`${impl} runs ${good(r)} ended ${good(e)} px ${J(px)} answered ${J(r.fulls)} asked ${c.ask}`)
      }
      console.log('LOOP', E, ln, '/', cn, where, w, '|', out.join(' | '))
    }
  await clean(p); await p.browser.close()
})
await go('many', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p)
  for (const N of [1, 20, 200, 1000]) for (const impl of ['prev', 'calm', 'new']) {
    await clean(p); await p.mount({ impl, body: 2000, col: mid(380), win: 1, props: { ...FULL, size: 'md' } }); await wait(p, 200)
    await p.page.evaluate(() => count(true))
    const r = await p.page.evaluate(async (N) => {
      const g = Element.prototype.getAnimations, k = KeyframeEffect.prototype.getKeyframes, th = Promise.prototype.then; let reads = 0, calls = 0, thens = 0
      Element.prototype.getAnimations = function (...a) { calls++; const r = g.apply(this, a); return r }
      KeyframeEffect.prototype.getKeyframes = function () { reads++; return k.call(this) }
      Promise.prototype.then = function (...a) { if (window.finals?.has(this)) thens++; return th.apply(this, a) }
      const el = document.getElementById('around'); const all = []
      for (let i = 0; i < N; i++) all.push(el.animate([{ transform: 'translateX(41px)' }, { transform: 'translateX(41px)', offset: 0.9 }, { transform: 'none' }], { duration: 2500 }))
      window.finals = new Set(all.map((a) => a.finished))
      el.classList.add('any'); let long = 0, last = performance.now(); const t0 = last; const fs = []
      while (performance.now() - t0 < 3200) { await new Promise(requestAnimationFrame); const n = performance.now(); fs.push(n - last); last = n }
      Element.prototype.getAnimations = g; KeyframeEffect.prototype.getKeyframes = k; Promise.prototype.then = th; window.finals = undefined
      return { calls, reads, thens, longest: Math.round(Math.max(...fs.slice(2))), first: fs.slice(0, 2).map(Math.round) }
    }, N)
    const c = await p.page.evaluate(() => count(false)); console.log('MANY', E, N, impl, J(r), J({ full: c.full, ask: c.ask, layouts: c.layouts }))
  }
  // Taken out of the page in the hold: what still reads after.
  for (const impl of ['prev', 'calm', 'new']) {
    await clean(p); await p.page.evaluate(() => mountDetached.length); 
    const r = await p.page.evaluate(async (impl) => {
      const outer = document.createElement('div'); document.body.append(outer); const got = {}
      got.src = String(mountDetached).slice(0, 300); return got
    }, impl); if (impl === 'prev') console.log(J(r))
  }
  await p.browser.close()
})
await go('left', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p)
  for (const [n, at, dur, inf] of [['in the hold, measured', 1000, 2500], ['before it is measured', 200, 2500], ['given up, timer waiting', 2060, 9000, 1], ['given up at 2s', 2500, 3500, 1]]) for (const impl of ['prev', 'calm', 'new']) {
    await clean(p); await p.mount({ impl, body: 2000, col: mid(380), win: 1, props: { ...FULL, size: 'md' } }); await wait(p, 200)
    const r = await p.page.evaluate(async ([at, dur, inf]) => {
      errs.length = 0; const el = document.getElementById('around')
      const a = el.animate(inf ? [{ transform: 'translateX(0)' }, { transform: 'translateX(90px)' }] : [{ transform: 'translateX(41px)' }, { transform: 'translateX(41px)', offset: 0.9 }, { transform: 'none' }], { duration: dur })
      el.classList.add('any'); await sleep(at - 60); el.classList.add('any2'); await sleep(60); unmount(); count(true); const st = []
      await sleep(Math.min(3000, dur)); a.cancel(); await sleep(400); const c = count(false); return { ask: c.ask, full: c.full, errs: [...errs] }
    }, [at, dur, inf]); console.log('LEFT', E, n, impl, J(r))
  }
  await p.browser.close()
})

// What the listeners leave, with several bars.
const SPY = () => { const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener; window.L = []; window.gone = 0; window.spent = 0; window.looks = 0
  EventTarget.prototype.addEventListener = function (t, f, o) { const isA = this instanceof Animation, isD = this === document && /^(animation|transition)(end|cancel)$/.test(t); if (isA || isD) L.push({ on: isA ? 'animation' : 'document', t, f, s: o?.signal }); const z = performance.now(); const r = add.call(this, t, f, o); if (isA) window.spent += performance.now() - z; return r }
  EventTarget.prototype.removeEventListener = function (t, f, o) { if (this === document) { const i = L.findIndex((x) => x.on === 'document' && x.t === t && x.f === f); if (i >= 0) L.splice(i, 1) } return rem.call(this, t, f, o) }
  window.live = () => { const c = { animation: 0, document: 0 }; for (const x of L) if (!x.s?.aborted) c[x.on]++; return c }
  const g = Element.prototype.getAnimations, k = KeyframeEffect.prototype.getKeyframes; window.G = { calls: 0, ms: 0, keys: 0 }
  Element.prototype.getAnimations = function (...a) { const z = performance.now(), r = g.apply(this, a); G.calls++; G.ms += performance.now() - z; return r }
  KeyframeEffect.prototype.getKeyframes = function () { const z = performance.now(), r = k.call(this); G.keys++; G.ms += performance.now() - z; return r }
  const b = Element.prototype.getBoundingClientRect; window.R = {}
  Element.prototype.getBoundingClientRect = function () { if (!this.isConnected) window.gone++; const n = this.localName + (this.id ? '#' + this.id : ''); R[n] = (R[n] ?? 0) + 1; return b.call(this) } }
await go('several', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p); await p.page.evaluate(SPY)
  const spec = (impl) => ({ impl, body: 2000, col: mid(380), win: 1, props: { ...FULL, size: 'md' } })
  for (const impl of ['prev', 'calm', 'new']) for (const [n, at] of [['before the measure', 200], ['in the hold', 1000], ['given up', 2300]]) {
    await clean(p); await p.mount(spec(impl)); await p.page.evaluate((s) => { L.length = 0; mountBeside(s) }, spec(impl)); await wait(p, 200)
    const r = await p.page.evaluate(async ([at, up]) => {
      const T = 'scale(0.95)', a = document.body.animate(up ? [{ transform: 'none' }, { transform: T }, { transform: 'none' }] : [{ transform: 'none' }, { transform: T, offset: 0.1 }, { transform: T, offset: 0.9 }, { transform: 'none' }], up ? 3600 : 2600)
      const both = live(); document.body.classList.add('q'); await sleep(at); const heard = live(); gone = 0; errs.length = 0
      detached.root.unmount(); const one = live(); await a.finished; await sleep(800); const reads = gone; return { both, heard, one, reads, v: vals(), errs: [...errs] }
    }, [at, n === 'given up'])
    const fresh = await p.page.evaluate(async () => { dispatchEvent(new Event('resize')); await frames2(); return vals() }), last = await p.page.evaluate(() => { unmount(); document.getElementById('outer').remove(); return live() })
    console.log('SEVERAL', E, n, impl, 'the other bar', off(r.v, fresh).slice(0, 90), J({ both: r.both, heard: r.heard, one: r.one, last, reads: r.reads, errs: r.errs }))
  }
  // Mounted and gone 20 times under a loop.
  for (const impl of ['prev', 'calm', 'new']) { await clean(p); await p.page.evaluate(() => { L.length = 0; window.lp = document.body.animate({ transform: ['none', 'translateX(2px)'] }, { duration: 900, iterations: Infinity }) }); for (let i = 0; i < 20; i++) { await p.mount(spec(impl)); await p.page.evaluate(async () => { document.body.classList.toggle('q'); await sleep(120); }) } const r = await p.page.evaluate(async () => { unmount(); gone = 0; const l = { ...live(), added: L.length }; lp.cancel(); await sleep(400); return { l, gone } }); console.log('SEVERAL', E, 'twenty times', impl, J(r)) }
  await p.browser.close()
})
await go('cost4', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p); await p.page.evaluate(SPY)
  const cdp = E === 'chromium' ? await p.page.context().newCDPSession(p.page) : undefined; await cdp?.send('Performance.enable')
  const mets = async () => cdp ? Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])) : {}
  const spec = (impl) => ({ impl, body: 2000, col: mid(380), win: 1, props: { ...FULL, size: 'md' } })
  const FR = "const fs = []; let q = performance.now(); const t0 = q;"
  const CASES = {
    'a class': `const e = document.getElementById('around'); e.classList.toggle('q'); ${FR} for (let i = 0; i < 30; i++) { await nextf(); const n = performance.now(); fs.push(n - q); q = n }`,
    'a style each frame, 3s': `const e = document.getElementById('around'); ${FR} for (let i = 0; q - t0 < 3000; i++) { e.style.setProperty('--x', i); await nextf(); const n = performance.now(); fs.push(n - q); q = n }`,
    'a margin': `const e = document.getElementById('around'); e.style.marginInlineStart = '9px'; ${FR} for (let i = 0; i < 60; i++) { await nextf(); const n = performance.now(); fs.push(n - q); q = n }`,
    'elsewhere, 200 that end': `const h = document.createElement('div'); document.body.append(h); for (let i = 0; i < 200; i++) { const d = document.createElement('i'); h.append(d); if (i % 2) d.animate({ opacity: [0, 1] }, 100 + i * 8); else { d.style.cssText = 'opacity:0;transition:opacity ' + (100 + i * 8) + 'ms'; d.offsetTop; d.style.opacity = 1 } } ${FR} while (q - t0 < 2200) { await nextf(); const n = performance.now(); fs.push(n - q); q = n } h.remove()`,
  }
  for (const thr of cdp ? [1, 4] : [1]) for (const [ln, lk] of [['none', 0], ['200 opacity', { opacity: [1, 0.99] }], ['200 perspective-origin', { perspectiveOrigin: ['0px 0px', '9px 9px'] }], ['200 transform', { transform: ['none', 'translateX(1px)'] }], ['200 kept', 'kept']]) for (const [n, body] of Object.entries(CASES)) for (const impl of ['prev', 'calm', 'new', 'calm', 'new']) {
    await clean(p); await p.mount(spec(impl)); await p.page.evaluate((k) => { let e = document.getElementById('around'); const all = []; for (let i = 0; k && i < 200; i++) { all.push(k === 'kept' ? e.animate({ opacity: [1, 0.99] }, { duration: 1e7, delay: -i, fill: 'both' }) : e.animate(k, { duration: 3000 + i, iterations: Infinity, direction: 'alternate' })); e = i % 2 ? document.getElementById('around') : document.body } window.all200 = all }, lk); await wait(p, 300)
    if (thr > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: thr })
    const a = await mets(); const r = await p.page.evaluate(async (body) => { G = { calls: 0, ms: 0, keys: 0 }; spent = 0; L.length = 0; count(true); const fs = await new Function('return (async () => {' + body + '; return fs })()')(); const c = count(false); fs.sort((x, y) => x - y); return { get: G.calls, keys: G.keys, ms: +(G.ms + spent).toFixed(2), added: L.filter((x) => x.on === 'animation').length, ask: c.ask, full: c.full, long: Math.round(fs.at(-1)), p95: Math.round(fs[Math.floor(fs.length * 0.95)]), frames: fs.length } }, body); const b = await mets()
    if (thr > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    await p.page.evaluate(() => { for (const x of all200) x.cancel() })
    console.log('COST4', E, 'x' + thr, ln, '/', n, impl, J(r), cdp ? `script ${((b.ScriptDuration - a.ScriptDuration) * 1e3).toFixed(1)}ms layouts ${b.LayoutCount - a.LayoutCount} recalc ${b.RecalcStyleCount - a.RecalcStyleCount}` : '')
  }
  await p.browser.close()
})
// What a scroll past the change of titles reads, and of what.
await go('scroll4', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p); await p.page.evaluate(SPY)
  const cdp = E === 'chromium' ? await p.page.context().newCDPSession(p.page) : undefined; await cdp?.send('Performance.enable')
  const mets = async () => cdp ? Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])) : {}
  for (const [where, s] of [['window', { win: 1 }], ['pane', { w: 520, h: 600 }]]) for (const grown of [0, 40, 700, 'before the first scroll']) for (const [st, step] of [['2px', 2], ['5px', 5]]) for (const impl of ['prev', 'calm', 'new']) {
    await clean(p); await p.mount({ impl, body: 2000, col: mid(380), ...s, props: { ...FULL, size: 'md' } }); await wait(p, 300)
    if (grown) { await p.page.evaluate((g) => { document.getElementById('content').style.blockSize = 2000 + (+g || 900) + 'px' }, grown); if (grown !== 'before the first scroll') await wait(p, 300) }
    const a = await mets(); const r = await p.page.evaluate(async (step) => { R = {}; count(true); const s = document.getElementById('scroller') ?? document.scrollingElement, at = []; let was = 0; for (let i = 1; i <= 60; i++) { s.scrollTop = i * step; await nextf(); const n = Object.values(R).reduce((x, y) => x + y, 0); if (n > was) at.push([i * step, n - was]); was = n } const c = count(false); return { all: was, at, R, full: c.full, ask: c.ask, style: c.style, cw: c.cw } }, step); const b = await mets()
    console.log('SCROLL4', E, where, 'grown', grown, st, impl, J(r), cdp ? `layouts ${b.LayoutCount - a.LayoutCount} recalc ${b.RecalcStyleCount - a.RecalcStyleCount} script ${((b.ScriptDuration - a.ScriptDuration) * 1e3).toFixed(1)}ms` : '')
  }
  await p.browser.close()
})
// The page grows, is scrolled past the change of titles and back. Is it as a page that did not grow, and as measured afresh?
await go('back4', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p)
  const clip = { x: 0, y: 0, width: 500, height: 200 }, shot = () => p.page.screenshot({ clip }), S = {}
  for (const [where, s] of [['window', { win: 1 }], ['pane', { w: 520, h: 600 }]]) for (const w of [379, 379.5, 380, 340.25]) for (const size of ['md', 'lg']) for (const [how, stops] of Object.entries({ 'by steps': Array.from({ length: 35 }, (_, i) => (i + 1) * 4), 'at once': [140], 'to 140 by steps, back at once': Array.from({ length: 35 }, (_, i) => (i + 1) * 4), 'half way, 60': [60], 'twice': [140, 0, 140] })) for (const grown of [0, 40]) {
    const out = [], ref = {}
    for (const impl of ['prev', 'calm', 'new']) {
      await clean(p); await p.mount({ impl, body: 2000, col: mid(w), ...s, props: { ...FULL, size } }); await wait(p, 250)
      const at = [0, 24, 60], before = []; const first = await p.page.evaluate(() => vals())
      if (grown) { await height(p, 2000 + grown); await wait(p, 200) }
      await p.page.evaluate(() => count(true))
      for (const o of stops) { await p.at(o); await frames(p) }
      const up = how.includes('back at once') || how === 'at once' ? [0] : stops.toReversed().map((o) => Math.max(0, o - 4)).concat(0)
      for (const o of up) { await p.at(o); await frames(p) } await wait(p, 300)
      const now = await p.page.evaluate(() => vals()), full = (await p.page.evaluate(() => count(false))).full, m = []
      m.push(await shot()); for (const o of [24, 60]) { await p.at(o); await wait(p, 60); m.push(await shot()) } await p.at(0); await wait(p, 100)
      await p.page.evaluate(async () => { dispatchEvent(new Event('resize')); await frames2() }); await wait(p, 100); const fresh = await p.page.evaluate(() => vals()), f = [await shot()]; for (const o of [24, 60]) { await p.at(o); await wait(p, 60); f.push(await shot()) }
      const px = await pics(p, m, f), st = off(now, fresh), bad = !st.endsWith('as fresh') || now.n !== fresh.n
      out.push(`${impl} full ${full} ${st} px ${J(px)}`); const q = ((S[`${how} grown ${grown}`] ??= { rows: 0 })[impl] ??= [0, 0]); if (bad) q[0]++; if (px.some(Boolean)) q[1]++
    }
    S[`${how} grown ${grown}`].rows++; console.log('BACK4', E, where, w, size, how, 'grown', grown, '|', out.join(' | '))
  }
  for (const [n, q] of Object.entries(S)) console.log('BACK4SUM', E, n, J(q))
  await p.browser.close()
})
// The way back after the page has grown, against the page that did not grow.
const CENTRE = async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const k = i.width / 500, a = [119, 34, 230, 24].map((n) => Math.round(n * k)), d = g.getImageData(...a).data; let sum = 0, at = 0; for (let j = 0; j < d.length; j += 4) { const v = 255 - d[j + 1]; sum += v; at += v * ((j / 4) % a[2]) } return (at / sum / k).toFixed(3) }
await go('back5', async () => {
  const fs = await import('node:fs')
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p)
  const clip = { x: 0, y: 0, width: 500, height: 200 }
  for (const [where, s] of [['window', { win: 1 }], ['pane', { w: 520, h: 600 }]]) for (const w of (process.env.WID ?? '379,379.5,380,340.25').split(',').map(Number)) for (const size of ['md', 'lg']) {
    const base = {}, out = []
    for (const grown of [0, 40]) for (const impl of ['prev', 'calm', 'new']) {
      await clean(p); await p.mount({ impl, body: 2000, col: mid(w), ...s, props: { ...FULL, size } }); await wait(p, 250)
      if (grown) { await height(p, 2000 + grown); await wait(p, 200) }
      const m = {}; for (let o = 0; o <= 160; o += 4) { await p.at(o); await frames(p); if (o % 16 === 0) m[o] = await p.page.screenshot({ clip }) }
      for (let o = 156; o >= 0; o -= 4) { await p.at(o); await frames(p); if (o % 8 === 0) m[-o || 'top'] = await p.page.screenshot({ clip }); if (o === 64) m.v = await p.page.evaluate(() => ({ full: 0, v: vals(), t: [...document.querySelectorAll('header h1, header h1 *, header p')].map((e) => { const c = getComputedStyle(e); return [e.localName, c.opacity, c.transform, c.willChange, c.translate, e.getAnimations().length] }) })) }
      // Once more, stopped on the way back for a second and a half, and then down again from the top.
      for (const o of [160, 100, 64]) { await p.at(o); await frames(p) } await wait(p, 1500); m.held = await p.page.screenshot({ clip }); m.shift = await p.page.evaluate(CENTRE, 'data:image/png;base64,' + m.held.toString('base64'))
      await p.at(0); await frames(p); await p.at(64); await wait(p, 300); m.again = await p.page.screenshot({ clip })
      if (!base.m) base.m = m; const d = []; for (const k of Object.keys(m)) if (k !== 'v' && k !== 'shift' && !m[k].equals(base.m[k])) d.push([k, (await p.diff(m[k], base.m[k])).n]); out.push(`${impl} ${d.length} differ ${J(d.slice(0, 3))} last ${J(d.slice(-3))} centre ${m.shift}${J(m.v) === J(base.m.v) ? '' : ' STYLE ' + J(m.v).slice(0, 700)}`)
      if (process.env.SAVE && w === 380 && size === 'md' && where === 'window') fs.writeFileSync(`${process.env.SAVE}/${grown}-${impl}.png`, m[-64])
      if (impl === 'new') out.push(grown ? '' : '\n  GROWN')
    }
    console.log('BACK5', E, where, w, size, out.join(' | '))
  }
  await p.browser.close()
})
// Scrolled past the change of titles after the page has grown: what is drawn, and how long the frames are.
await go('grown', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD, COUNT); await prep(p)
  const cdp = E === 'chromium' ? await p.page.context().newCDPSession(p.page) : undefined
  for (const [where, s] of [['window', { win: 1 }], ['pane', { w: 520, h: 600 }]]) for (const w of [379, 380]) for (const grown of [0, 40]) {
    const pics4 = {}
    for (const impl of ['prev', 'new']) {
      await clean(p); await p.mount({ impl, body: 2000, col: mid(w), ...s, props: { ...FULL, size: 'md' } }); await wait(p, 300)
      if (grown) { await height(p, 2000 + grown); await wait(p, 200) }
      const m = []; await p.page.evaluate(() => count(true)); for (let o = 0; o <= 140; o += 4) { await p.at(o); await frames(p); if (o % 8 === 0 || (o > 90 && o < 130)) m.push([o, await p.page.screenshot({ clip: { x: 0, y: 0, width: 500, height: 200 } })]) }
      const full = (await p.page.evaluate(() => count(false))).full; for (let o = 140; o >= 0; o -= 4) { await p.at(o); await frames(p); if (o % 8 === 0) m.push([-o, await p.page.screenshot({ clip: { x: 0, y: 0, width: 500, height: 200 } })]) }
      pics4[impl] = { m, full }
    }
    const d = []; for (let i = 0; i < pics4.prev.m.length; i++) { const [a, b] = [pics4.prev.m[i], pics4.new.m[i]]; if (!a[1].equals(b[1])) d.push([a[0], (await p.diff(a[1], b[1])).n]) }
    console.log('GROWN', E, where, w, 'grown', grown, 'pictures', pics4.prev.m.length, 'differ', J(d), 'full', pics4.prev.full, pics4.new.full)
  }
  for (const rows of [0, 2000]) for (const thr of cdp ? [1, 4] : [1]) for (const grown of [0, 40]) for (const impl of ['prev', 'calm', 'new', 'prev', 'calm', 'new']) {
    await clean(p); await p.mount({ impl, body: 2000, col: mid(380), win: 1, props: { ...FULL, size: 'md' } })
    await p.page.evaluate((n) => { const c = document.getElementById('content'); if (n) { c.style.blockSize = 'auto'; for (let i = 0; i < n; i++) { const d = document.createElement('div'); d.innerHTML = '<b>Item</b> <span>Supporting line ' + i + '</span>'; c.append(d) } } }, rows); await wait(p, 400); await p.at(0); await wait(p, 200)
    if (grown) await p.page.evaluate(() => { const d = document.createElement('div'); d.style.blockSize = '40px'; document.getElementById('content').append(d); if (!document.getElementById('content').children.length) 0; document.getElementById('content').style.paddingBlockEnd = '40px' }); await wait(p, 300)
    if (thr > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: thr })
    const r = await p.page.evaluate(async () => { count(true); const s = document.scrollingElement, fs = []; let q = performance.now(); for (let i = 1; i <= 80; i++) { s.scrollTop = i * 2; await nextf(); const n = performance.now(); fs.push([i * 2, Math.round(n - q)]); q = n } const c = count(false); const t = fs.toSorted((a, b) => b[1] - a[1]); return { full: c.full, longest: t.slice(0, 4), over20: fs.filter((x) => x[1] > 20).length } })
    if (thr > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    console.log('GROWNCOST', E, 'rows', rows, 'x' + thr, 'grown', grown, impl, J(r))
  }
  await p.browser.close()
})
console.log('END BARS', E, G, K)
