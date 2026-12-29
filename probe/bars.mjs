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
  for (const where of ['window', 'pane'])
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
  for (const [where, name, [s, how]] of sets.filter(([, n]) => !process.env.ONLY || n.includes(process.env.ONLY)))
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
  Element.prototype.getBoundingClientRect = function () { if (C.on) { C.rect++; if (this.localName === 'header') this.style.position === 'relative' ? C.full++ : C.ask++ } return g.call(this) }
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
  for (const where of ['window', 'pane'])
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
  for (const where of ['window', 'pane'])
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
  for (const where of ['window', 'pane'])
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
#around.enters { animation: enters 300ms } @keyframes enters { from { transform: translateX(40.5px) scale(0.96) } }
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
  for (const where of ['window', 'pane'])
    for (const w of HEAVY || BUSY ? [379] : [379, 380])
      for (const from of HEAVY || BUSY ? [0] : [0, 40])
        for (const [name, [s, body]] of Object.entries(STY).filter(([n]) => !process.env.ONLY || n.includes(process.env.ONLY))) {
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
console.log('END BARS', E, G, K)
