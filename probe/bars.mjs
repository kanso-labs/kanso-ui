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
          for (const impl of ['old', 'prev', 'new', 'nowait', 'plain']) {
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
// What else moves a column in the middle, and what holds the bar still while it does.
const PAN = (side, size) => ({ panel: { side, size } })
const set = (id, o) => [id, o]
const WAYS = {
  'panel after opens': [{ ...PAN('after', 0), win: 1 }, set('panel', { inlineSize: '41px' })],
  'panel after closes': [{ ...PAN('after', 41), win: 1 }, set('panel', { inlineSize: '0px' })],
  'panel after is taken out': [{ ...PAN('after', 41), win: 1 }, set('panel', { display: 'none' })],
  'panel after resizes': [{ ...PAN('after', 20), win: 1 }, set('panel', { inlineSize: '41px' })],
  'panel after slides open': [{ ...PAN('after', 0), win: 1 }, set('panel', { transition: 'inline-size 200ms', inlineSize: '41px' })],
  'panel before opens': [{ ...PAN('before', 0), win: 1 }, set('panel', { inlineSize: '41px' })],
  'panel before closes': [{ ...PAN('before', 41), win: 1 }, set('panel', { inlineSize: '0px' })],
  'panel before slides open': [{ ...PAN('before', 0), win: 1 }, set('panel', { transition: 'inline-size 200ms', inlineSize: '41px' })],
  'panel beside a pane opens': [{ ...PAN('after', 0), w: W, h: 600 }, set('panel', { inlineSize: '41px' })],
  'margin of what holds it': [{ win: 1 }, set('around', { marginInlineStart: '21px' })],
  'padding of what holds it': [{ win: 1 }, set('around', { paddingInlineEnd: '21px' })],
  'centred to start': [{ win: 1, from: 380 }, set('col', { marginInline: '0' })],
  'start to centred': [{ win: 1, col: { marginInline: '0' }, from: 379 }, set('col', { marginInline: 'auto' })],
  'narrower pane, fixed column': [{ w: W, h: 600 }, set('scroller', { inlineSize: '401px' })],
  'pane in the middle moves': [{ w: 379, h: 500, col: { inlineSize: 'auto' }, scroller: { marginInline: 'auto' } }, set('around', { paddingInlineEnd: '21px' })],
  "the page's scrollbar, a pane follows": [{ w: 379, h: 500, col: { inlineSize: 'auto' }, scroller: { marginInline: 'auto' }, outer: 1 }, set('around', { minBlockSize: '1500px' })],
  'scroll locked, room kept': [{ win: 1 }, set('html', { overflow: 'hidden', scrollbarGutter: 'stable' })],
  'scroll locked, room given up': [{ win: 1 }, set('html', { overflow: 'hidden' })],
  'gutter kept, comes': [{ win: 1, body: 300, gutter: 1 }, set('content', { blockSize: '2000px' })],
  'gutter kept, goes': [{ win: 1, gutter: 1 }, set('content', { blockSize: '300px' })],
  'gutter kept in a pane, comes': [{ w: W, h: 600, body: 300, scroller: { scrollbarGutter: 'stable' } }, set('content', { blockSize: '2000px' })],
  'larger, comes': [{ win: 1, body: 300, around: { zoom: 1.1 }, colw: 340 }, set('content', { blockSize: '2000px' })],
  'scaled, comes in a pane': [{ w: W, h: 600, body: 300, around: { transform: 'scale(0.9)', transformOrigin: '0 0' } }, set('content', { blockSize: '2000px' })],
  'dark, comes': [{ win: 1, body: 300, dark: 1 }, set('content', { blockSize: '2000px' })],
}
await go('ways', async () => {
  const p = await openPage(E, { viewport: { width: 520, height: H }, deviceScaleFactor: K }, HEAD)
  const apply = (id, o) => p.page.evaluate(([id, o]) => { const e = id === 'html' ? document.documentElement : document.getElementById(id); Object.assign(e.style, o) }, [id, o])
  for (const [name, [s, [id, o]]] of Object.entries(WAYS))
    for (const w of s.from ? [s.from] : [379, 380]) {
      const out = []
      for (const impl of ['old', 'prev', 'new', 'anc']) {
        const { from, outer, gutter, dark, colw, ...q } = s
        const spec = { impl, body: 2000, props: { ...FULL, size: 'md' }, ...q, col: mid(colw ?? w, s.col) }
        await p.page.evaluate(([g]) => { document.documentElement.removeAttribute('style'); document.scrollingElement.scrollTop = 0; if (g) document.documentElement.style.scrollbarGutter = 'stable' }, [gutter])
        await p.css('scheme', dark ? ':root{color-scheme:dark}' : '')
        await p.mount(spec); await wait(p, 120)
        const start = await look(p)
        await p.page.evaluate(() => { errs.length = 0 })
        await apply(id, o); await frames(p); await wait(p, 400)
        const now = await look(p)
        // The same page as it would have been measured afresh: another bar mounted in it.
        await p.page.evaluate(() => dispatchEvent(new Event('resize'))); await frames(p); await wait(p, 100)
        const sized = await look(p)
        await p.mount(spec)
        await apply(id, o); await frames(p); await wait(p, 350)
        await p.page.evaluate(() => dispatchEvent(new Event('resize'))); await frames(p)
        // Laid down again, so that nothing drawn before the change is kept.
        await p.page.evaluate(async () => { const b = document.getElementById('around'); b.style.display = 'none'; await frames2(); b.style.display = '' }); await wait(p, 150)
        const fresh = await look(p)
        const d = await differ(p, now, fresh, K), z = await differ(p, sized, fresh, K)
        const errs = await p.page.evaluate(() => [...new Set(errs)])
        out.push(`${impl}: ${r1(start.h[0])}>${r1(now.h[0])} (${r1(fresh.h[0])}) anim ${start.n}>${now.n}(${fresh.n}) head ${d.head}/${d.max ?? 0} rest ${d.rest} resized ${z.head}/${z.rest}${errs.length ? ' ERR ' + J(errs) : ''}${d.at ?? ''}`)
      }
      console.log('WAY', E, K, name, w, '|', out.join(' | '))
    }
  await p.browser.close()
})
const COUNT = () => {
  const R = window.ResizeObserver, C = (window.C = { cb: 0, scb: 0, observed: [], cw: 0, rect: 0, style: 0, on: false })
  const name = (e) => e.id || e.tagName
  window.ResizeObserver = class extends R {
    constructor(f) { super((a, o) => { if (C.on) { C.cb++; if (a.some((e) => e.target.id === 'scroller' || e.target === document.documentElement)) C.scb++; C.in = true } try { f(a, o) } finally { C.in = false } }) }
    observe(e, o) { if (C.on) C.observed.push(name(e) + (o?.box ? '' : ':content')); super.observe(e, o) }
  }
  const d = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')
  Object.defineProperty(Element.prototype, 'clientWidth', { ...d, get() { if (C.on) C.cw++; return d.get.call(this) } })
  const g = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = function () { if (C.on) C.rect++; return g.call(this) }
  const s = window.getComputedStyle
  window.getComputedStyle = (...a) => { if (C.on) C.style++; return s(...a) }
  window.count = (on) => { const o = { ...C, observed: [...C.observed] }; Object.assign(C, { cb: 0, scb: 0, observed: [], cw: 0, rect: 0, style: 0, on }); return o }
}
await go('work', async () => {
  const p = await openPage(E, { viewport: { width: W, height: H } }, HEAD, COUNT)
  const cdp = E === 'chromium' ? await p.ctx.newCDPSession(p.page) : undefined
  if (cdp) await cdp.send('Performance.enable')
  const mets = async () => cdp ? Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.filter((m) => /^(LayoutCount|RecalcStyleCount)$/.test(m.name)).map((m) => [m.name, m.value])) : {}
  const show = (c) => `cb ${c.cb} (${c.scb} with the scroller) clientWidth ${c.cw} rects ${c.rect} styles ${c.style}`
  const run = async (what, spec, f) => {
    for (const impl of ['prev', 'new', 'anc']) {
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
      for (const impl of ['prev', 'new', 'nowait']) {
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
console.log('END BARS', E, G, K)
