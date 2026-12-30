/* oxlint-disable */
import { openPage, J, part } from './lib.mjs'
const E = process.argv[2], [G, KS] = process.argv[3].split(':'), K = +(KS ?? 1)
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : undefined
const WHERES = (process.env.WHERE ?? 'window,pane').split(',')
const IMPLS = (process.env.IMPLS ?? 'prev,calm,new').split(',')
const FULLP = { headline: 'Headline of the page', kicker: 'Kicker', subtitle: 'Supporting line' }
const HEAD = { headless: !!process.env.QUICK, ...(process.env.NOTL ? { firefoxUserPrefs: { 'layout.css.scroll-driven-animations.enabled': false, 'ui.useOverlayScrollbars': 0 } } : {}) }
const p = await openPage(E, { viewport: { width: 520, height: 700 }, deviceScaleFactor: K }, HEAD, () => {
  window.N = { full: 0, ask: 0, rect: 0 }
  const g = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = function () { N.rect++; if (this.localName === 'header') this.style.position === 'relative' ? N.full++ : N.ask++; return g.call(this) }
})
await p.page.evaluate(() => {
  window.sleep = (n) => new Promise((r) => setTimeout(r, n)); window.nf = async (n = 1) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }
  window.vals = () => { const b = document.querySelector('header'), h = b.querySelector('h1'); return { n: h.getAnimations().length, v: Object.fromEntries([...b.style].filter((n) => n.startsWith('--app-bar')).map((n) => [n.slice(10), b.style.getPropertyValue(n)])) } }
  window.S = () => document.getElementById('scroller') ?? document.scrollingElement
  window.go = async (list) => { for (const o of list) { S().scrollTop = o; await nf(2) } }
  window.range = (a, b, d) => { const o = []; for (let i = a; d > 0 ? i <= b : i >= b; i += d) o.push(i); return o }
  window.grow = (n) => { document.getElementById('content').style.blockSize = n + 'px' }
  window.fresh = async () => { dispatchEvent(new Event('resize')); await nf(3); await sleep(80); return vals() }
  const st = document.createElement('style'); document.head.append(st)
  window.rules = (t) => { while (st.sheet.cssRules.length) st.sheet.deleteRule(0); for (const r of t.split('\n').map((x) => x.trim()).filter(Boolean)) st.sheet.insertRule(r, st.sheet.cssRules.length) }
  window.rule = (r) => { st.sheet.insertRule(r, st.sheet.cssRules.length); return () => { for (let i = st.sheet.cssRules.length; i--;) if (st.sheet.cssRules[i].cssText.includes(r.split('{')[0].trim())) { st.sheet.deleteRule(i); break } } }
  addEventListener('animationend', (e) => ends.push(`${e.target.localName}${e.pseudoElement} ${e.animationName.slice(0, 12)}`), true); window.ends = []
})
const nums = (t) => (t.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number)
const same = (x, y) => { if (x === y) return true; if (!x || !y) return false; const a = nums(x), b = nums(y); return x.replace(/-?[\d.]+(?:e-?\d+)?/g, '') === y.replace(/-?[\d.]+(?:e-?\d+)?/g, '') && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.05) }
const off = (a, b) => { const k = Object.keys({ ...a.v, ...b.v }).filter((k) => !same(a.v[k], b.v[k])); return k.length || a.n !== b.n ? `${a.n}/${b.n} ${k.length}: ${['handover-from', ...k].slice(0, 2).map((x) => `${x} ${a.v[x]} for ${b.v[x]}`).join(', ')}` : '' }
const clip = { x: 0, y: 0, width: 500, height: 200 }
const pic = () => p.page.screenshot({ clip })
const SHIFT = async ([a, b, box]) => { const px = async (u) => { const i = new Image(); i.src = 'data:image/png;base64,' + u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const k = i.width / 500, r = box.map((n) => Math.round(n * k)); const d = g.getImageData(...r).data; let bg = d[1], s = 0, t = 0; for (let j = 0; j < d.length; j += 4) { const v = Math.abs(bg - d[j + 1]); s += v; t += v * ((j / 4) % r[2]) } return t / s / k }; return +((await px(a)) - (await px(b))).toFixed(3) }
const box = () => p.page.evaluate(() => { const r = document.querySelector('header h1').getBoundingClientRect(); return [r.left - 2, Math.max(0, r.top), r.width + 4, r.height] })
const spec = (where, w, size, impl, body = 2000) => ({ impl, body, col: { inlineSize: w, marginInline: 'auto' }, ...(where === 'window' ? { win: 1 } : { w: 520, h: 600 }), props: { ...FULLP, size } })
const mount = async (s, css = '') => { await p.page.evaluate(() => { document.scrollingElement.scrollTop = 0; document.body.className = ''; rules('') }); await p.page.evaluate((c) => rules(c), css); await p.mount(s); await p.page.waitForTimeout(250); await p.page.evaluate(() => { N.full = N.ask = N.rect = 0; ends.length = 0 }) }
const run = (body) => p.page.evaluate(async (body) => await new Function('return (async () => {' + body + '})()')(), body)
const SUM = {}
const add = (k, impl, bad) => { const s = ((SUM[k] ??= {})[impl] ??= [0, 0]); s[0]++; if (bad) s[1]++ }
const go = (n, f) => (G === n ? part(n, f) : undefined)

// The page has grown at its top; the way back at 60px, against the page that never grew.
await go('grown5', async () => {
  const cases = { 'by 40 at the top': `grow(2040); await sleep(250); await go(range(0,200,10))`, 'later, 900 to 2000': [900, `grow(2000); await sleep(250); await go(range(0,200,10))`], 'at the top, one jump': `grow(2040); await sleep(250); await go([400])`, 'at the end': `await go(range(0,200,10)); S().scrollTop = 1300; await sleep(150); grow(3000); await sleep(200); await go([1360, 200])`, 'at 400': `await go(range(0,200,10)); await go([400]); await sleep(150); grow(3000); await sleep(200); await go([460, 200])`, 'resized while folded': `await go(range(0,200,10)); dispatchEvent(new Event('resize')); await nf(3)` }
  for (const [name, c] of Object.entries(cases)) for (const where of WHERES) for (const w of [379, 380, 340.25]) for (const size of ['md', 'lg']) {
    const [start, body] = Array.isArray(c) ? c : [2000, c]; const out = []
    await mount(spec(where, w, size, 'prev', 3000)); await run('await go(range(0,200,10)); await go(range(200,60,-10)); await sleep(500)'); const ref = await pic(); await run('await go(range(60,0,-10)); await sleep(200)'); const top = await pic()
    for (const impl of IMPLS) {
      await mount(spec(where, w, size, impl, start)); await run(body); const full = await p.page.evaluate(() => N.full); await run('await go(range(200,60,-10)); await sleep(500)')
      const b = await box(), u = await pic(), d = u.equals(ref) ? 0 : (await p.diff(u, ref)).n, sh = d ? await p.page.evaluate(SHIFT, [u.toString('base64'), ref.toString('base64'), b]) : 0
      await run('await go(range(60,0,-10)); await sleep(300)'); const t = await pic(), dt = t.equals(top) ? 0 : (await p.diff(t, top)).n; const now = await p.page.evaluate(() => vals()), o = off(now, await p.page.evaluate(() => fresh()))
      add(name + ' pictures at 60', impl, d); add(name + ' pictures at the top', impl, dt); add(name + ' numbers at the top', impl, o); add(name + ' measured more than once', impl, full > 1)
      out.push(`${impl} full ${full} ${d}px ${sh} top ${dt}px ${o}`)
    }
    console.log('GROWN5', E, 'x' + K, name, where, w, size, '|', out.join(' | '))
  }
})
const KEYS = `@keyframes a-x { to { transform: translateX(20.5px); } }
@keyframes a-y { to { transform: translateY(20px); } }
@keyframes a-s { to { transform: scale(0.95); } }
@keyframes a-m { to { margin-inline-start: 41px; } }
@keyframes a-o { from { opacity: 0.9; } }
@keyframes a-c { from { background-color: rgb(200 0 0); } }
@keyframes a-p { to { --an-app-s-own: 20px; } }
`
const MOVES = ['x', 'y', 's', 'm']
// Ends by the clock, of an app's own, with a place and with none. Begun by a rule alone.
await go('ends5', async () => {
  const cases = {}
  for (const [on, sel] of [['the bar', 'header'], ['its divider', 'header::after'], ['the column', '#col'], ['body', 'body']]) for (const k of on === 'its divider' ? ['o', 'x'] : ['x', 'y', 's', 'o', 'p']) for (const ms of [200, 2600]) {
    cases[`animation ${k} ${ms} on ${on}`] = [KEYS, `rule("${sel} { animation: a-${k} ${ms}ms linear both !important; }"); await sleep(${ms + 900})`]
    const to = { x: 'transform: translateX(20.5px)', y: 'transform: translateY(20px)', s: 'transform: scale(0.95)', o: 'opacity: 0.9' }[k]
    if (to) cases[`transition ${k} ${ms} on ${on}`] = [`${sel} { transition: ${to.split(':')[0]} ${ms}ms linear !important; }`, `rule("${sel} { ${to}${on === 'its divider' ? ' !important' : ''}; }"); await sleep(${ms + 900})`]
  }
  for (const [name, [css, body]] of Object.entries(cases)) if (!only || only.test(name)) for (const where of WHERES) for (const w of [380]) for (const state of ['with a place', 'with none, at 10', 'with none, folded']) {
    const out = []
    for (const impl of IMPLS) {
      await mount(spec(where, w, 'md', impl), css); if (state !== 'with a place') await run(`grow(2100); await sleep(100); await go([${state.endsWith('10') ? 10 : 400}]); await sleep(150)`)
      await p.page.evaluate(() => { N.full = N.ask = 0; ends.length = 0 }); await run(body); const r = await p.page.evaluate(() => ({ ...N, e: ends.length })); const now = await p.page.evaluate(() => vals()), o = off(now, await p.page.evaluate(() => fresh()))
      add(name.replace(/ \d+/, '') + ', ' + state, impl, o); out.push(`${impl} full ${r.full} ask ${r.ask} ${o || 'ok'}`)
    }
    console.log('ENDS5', E, name, where, state, '|', out.join(' | '))
  }
})
// Ends on the scroll.
await go('scroll5', async () => {
  const TL = { nearest: 'scroll()', named: '--own', view: 'view()' }
  for (const [on, sel] of [['the bar', 'header'], ['the column', '#col']]) for (const k of ['x', 'y', 's', 'm', 'o', 'c', 'p']) for (const end of [40, 100]) for (const tl of k === 'y' && on === 'the column' ? ['nearest', 'named'] : ['nearest']) {
    const css = KEYS + `${sel} { animation: a-${k} linear both; animation-timeline: ${TL[tl]}; animation-range: 0px ${end}px; }\n` + (tl === 'named' ? 'html, #scroller { scroll-timeline: --own block; }' : '')
    const name = `${k} on ${on} to ${end}px${tl === 'nearest' ? '' : ' ' + tl}`; if (only && !only.test(name)) continue
    for (const where of WHERES) for (const w of [379, 380]) for (const [page, pre] of [['as long', ''], ['grown at the top', 'grow(2100); await sleep(200);']]) for (const [how, steps] of [['by 10', 'range(10,900,10).slice(0,30)'], ['one jump', '[900]']]) {
      const out = []; let ref60, refT, refG
      for (const impl of IMPLS) {
        await mount(spec(where, w, 'md', impl), css); await run(`${pre} await go(${how === 'by 10' ? `range(10, ${end + 20}, 10)` : '[900]'}); await sleep(700)`)
        const there = await p.page.evaluate(() => ({ ...N, v: vals() }))
        // Numbers where it stands, in a page of its own so that nothing is put right.
        const at = await p.page.evaluate(() => S().scrollTop); await run(`await go(range(Math.min(at0(), 200), 60, -10)); await sleep(400)`.replace('at0()', at)); const u = await pic(), b = await box(); await run('await go(range(50,0,-10)); await sleep(700)')
        const r = await p.page.evaluate(() => ({ ...N, v: vals() })), t = await pic(), gl = []; for (const y of [10, 20, 30, 40, 50]) { await run(`await go([${y}]); await sleep(60)`); gl.push(await pic()) }
        await run('await go([40,30,20,10,0]); await sleep(300)'); const f = await p.page.evaluate(() => fresh()), o = off(r.v, f)
        await mount(spec(where, w, 'md', impl), css); await run(`${pre} await go(${how === 'by 10' ? `range(10, ${end + 20}, 10)` : '[900]'}); await sleep(700); await fresh()`); const o2 = off(there.v, await p.page.evaluate(() => vals()))
        ref60 ??= u; refT ??= t; refG ??= gl; let g = 0; for (let i = 0; i < 5; i++) if (!gl[i].equals(refG[i])) g = Math.max(g, (await p.diff(gl[i], refG[i])).n); const d = u.equals(ref60) ? 0 : (await p.diff(u, ref60)).n, dt = t.equals(refT) ? 0 : (await p.diff(t, refT)).n, sh = d ? await p.page.evaluate(SHIFT, [u.toString('base64'), ref60.toString('base64'), b]) : 0
        const kk = `${MOVES.includes(k) ? 'moves' : 'moves nothing'}, ${on}, to ${end}, ${page}, ${how}`
        add(kk + ': at the top', impl, o); add(kk + ': where it stands', impl, o2); add(kk + ': picture at 60', impl, d); add(kk + ': picture on the way again', impl, g); add(kk + ': measured', impl, there.full + r.full > (page === 'as long' ? 0 : 2))
        out.push(`${impl} full ${there.full}>${r.full} ask ${there.ask}>${r.ask} there ${o2 || 'ok'}; top ${o || 'ok'}; at 60 ${d}px ${sh} top ${dt}px again ${g}px`)
      }
      console.log('SCROLL5', E, name, where, w, page, how, '|', out.join(' | '))
    }
  }
})
// The class written on the way; the divider's fade there or not.
await go('class5', async () => {
  for (const k of MOVES) for (const on of ['#col', 'header']) for (const at of (process.env.AT ?? '30,60,900').split(',').map(Number)) for (const fade of [1, 0]) for (const where of WHERES) for (const w of [379, 380]) for (const page of ['as long', 'grown']) for (const range of ['whole', '100px']) {
    const css = KEYS + `${on} { animation: a-${k} linear both; animation-timeline: scroll();${range === 'whole' ? '' : ' animation-range: 0px 100px;'} }\n` + (fade ? '' : 'header::after { animation: none !important; opacity: 1 !important; }')
    const out = []
    for (const impl of IMPLS) {
      await mount(spec(where, w, 'md', impl), css); await run(`${page === 'grown' ? 'grow(2100); await sleep(150);' : ''} await go([${at}]); document.getElementById('around').classList.add('on'); await sleep(900); await go([0]); await sleep(900)`)
      const r = await p.page.evaluate(() => vals()), o = off(r, await p.page.evaluate(() => fresh())); add(`class at ${at}, ${fade ? 'the divider fades' : 'no fade'}, ${page}, ${on}, over ${range}`, impl, o); out.push(`${impl} ${o || 'ok'}`)
    }
    console.log('CLASS5', E, k, on, at, fade ? 'fades' : 'no fade', where, w, page, range, '|', out.join(' | '))
  }
})
// Doubt, and the helper.
await go('doubt5', async () => {
  const none = 'grow(2100); await sleep(100); await go([10]); await sleep(150); N.full = 0; ends.length = 0;'
  const cases = {
    // name: [css, body, answered: must it be measured?]
    'by the clock, taken away as it ends': [KEYS, `${none} const back = rule('#col { animation: a-x 300ms linear; }'); document.addEventListener('animationend', () => back(), { capture: true, once: true }); await sleep(900)`, 1],
    'by the clock, taken away on its way': [KEYS, `${none} const back = rule('#col { animation: a-x 9s linear; }'); await sleep(400); back(); await sleep(900)`, 1],
    'one name, clock and scroll, the clock moves': [KEYS, `${none} rule('#col { animation: a-x 300ms linear both, a-x linear both; animation-timeline: auto, scroll(); animation-range: normal, 1000px 1100px; }'); await sleep(900)`, 1],
    'three names, two timelines, the third is by the clock': [KEYS, `${none} rule('#col { animation: a-c 9s, a-o linear both, a-x 300ms linear both; animation-timeline: auto, scroll(); animation-range: normal, 0px 5px, normal; }'); await sleep(1000)`, 1],
    'three names, the second is by the clock': [KEYS, `${none} rule('#col { animation: a-c linear both, a-y 300ms linear both, a-o linear both; animation-timeline: scroll(), auto; animation-range: 1000px 1100px, normal, 1000px 1100px; }'); await sleep(1000)`, 1],
    'none first, then by the clock': [KEYS, `${none} rule('#col { animation: none, a-y 300ms linear both; animation-timeline: scroll(), auto; }'); await sleep(1000)`, 1],
    'three names, the one on the scroll ends': [KEYS + '#col { animation: a-c 90s, a-o linear both, a-p 90s; animation-timeline: auto, scroll(), auto; animation-range: normal, 20px 50px, normal; }', `${none} await go(range(20,70,10)); await sleep(800)`, 0],
    'a list with a timeline to spare': [KEYS + '#col { animation: a-o linear both; animation-timeline: scroll(), auto; animation-range: 20px 50px; }', `${none} await go(range(20,70,10)); await sleep(800)`, 0],
    'a named scroll timeline': [KEYS + 'html, #scroller { scroll-timeline: --own-one block; }\n#col { animation: a-o linear both; animation-timeline: --own-one; animation-range: 20px 50px; }', `${none} await go(range(20,70,10)); await sleep(800)`, 0],
    'a view timeline': [KEYS + 'header { animation: a-o linear both; animation-timeline: view(); animation-range: exit 0px exit 40px; }\nheader { position: relative !important; }', `${none} await go(range(20,120,10)); await sleep(800)`, 0],
    'a named view timeline of what comes after': [KEYS + '#around { timeline-scope: --own-two; }\n#content { view-timeline: --own-two block; }\n#col { animation: a-o linear both; animation-timeline: --own-two; animation-range: contain 0px contain 20px; }', `${none} await go(range(20,400,20)); await sleep(800)`, 0],
    'a name with an escape, on the scroll': ['@keyframes a\\:b { from { opacity: 0.9; } }\n#col { animation: a\\:b linear both; animation-timeline: scroll(); animation-range: 20px 50px; }', `${none} await go(range(20,70,10)); await sleep(800)`, 0],
    'a name in quotes, on the scroll': ['@keyframes "my own" { from { opacity: 0.9; } }\n#col { animation: "my own" linear both; animation-timeline: scroll(); animation-range: 20px 50px; }', `${none} await go(range(20,70,10)); await sleep(800)`, 0],
    'a name in quotes, by the clock': ['@keyframes "my own" { to { transform: translateY(20px); } }', `${none} rule('#col { animation: "my own" 300ms linear both; }'); await sleep(900)`, 1],
    'on the scroll in the style, given the clock by script': [KEYS + '#col { animation: a-y linear both; animation-timeline: scroll(); animation-range: 1000px 1100px; }', `${none} const a = document.getElementById('col').getAnimations()[0]; a.timeline = document.timeline; a.effect.updateTiming({ duration: 300 }); a.play(); await sleep(1000)`, 1],
    'on the scroll, its rule goes as the page is moved': [KEYS + '#col { animation: a-y linear both; animation-timeline: scroll(); animation-range: 0px 100px; }', `${none} await go([60]); for (let i = document.styleSheets.length; i--;) for (let j = document.styleSheets[i].cssRules.length; j--;) if (/^#col \\{/.test(document.styleSheets[i].cssRules[j].cssText)) document.styleSheets[i].deleteRule(j); await sleep(900)`, 1],
    'by the clock on ::before of what it is in': [KEYS + '#col::before { content: ""; position: absolute; }', `${none} rule('#col::before { animation: a-o 300ms linear both; }'); await sleep(900)`, 1],
    'another, inside the bar': [KEYS, `${none} rule('header h1 i { animation: a-o 300ms linear both; }'); await sleep(900)`, 0],
    'a shorthand by script, on the scroll': [KEYS, `${none} const a = document.getElementById('col').animate({ opacity: [0.9, 1] }, { fill: 'both', timeline: window.ScrollTimeline ? new ScrollTimeline({ source: S() }) : document.timeline, rangeStart: '20px', rangeEnd: '50px' }); await go(range(20,70,10)); await sleep(800); a.cancel()`, 0],
  }
  for (const [name, [css, body, want]] of Object.entries(cases)) if (!only || only.test(name)) for (const where of WHERES) {
    const out = []
    for (const impl of IMPLS) {
      let r; try { await mount(spec(where, 380, 'md', impl), css); await run(body); r = await p.page.evaluate(() => ({ ...N, e: [...new Set(ends)].join(','), v: vals() })) } catch (e) { out.push(impl + ' FAILED ' + e.message.slice(0, 90)); await p.page.evaluate(() => rules('')); continue }
      const o = off(r.v, await p.page.evaluate(() => fresh())); add(name + ' wrong', impl, o); add(name + (want ? ' not measured' : ' measured'), impl, want ? !r.full : r.full); out.push(`${impl} full ${r.full} ask ${r.ask} ${o || 'ok'} ends ${r.e}`)
    }
    console.log('DOUBT5', E, name, where, '|', out.join(' | '))
  }
})
// Written while the title is folded, on a page that has grown at its top. None of it moves anything.
await go('folded5', async () => {
  const cases = {
    'nothing': '',
    'a class on what holds it': "document.getElementById('around').classList.add('t');",
    'a class on body': "document.body.classList.add('t');",
    'a class on the bar': "document.querySelector('header').classList.add('t');",
    'a style on html, there and back': "document.documentElement.style.setProperty('--an-app-s-own', '1'); await sleep(300); document.documentElement.style.removeProperty('--an-app-s-own');",
    'the scroll of html locked, and let go': "document.documentElement.style.overflow = 'hidden'; document.documentElement.style.scrollbarGutter = 'stable'; await sleep(300); document.documentElement.style.overflow = ''; document.documentElement.style.scrollbarGutter = '';",
    'a colour of the bar by a transition of 200ms': "rule('header { background-color: rgb(250 240 250) !important; }');",
    'an opacity of body by a transition of 200ms': "rule('body { opacity: 0.99; }');",
  }
  for (const [name, body] of Object.entries(cases)) if (!only || only.test(name)) for (const page of ['grown', 'as long']) for (const where of WHERES) for (const w of [379, 380, 340.25]) for (const size of ['md', 'lg']) {
    const css = 'header { transition: background-color 200ms linear !important; }\nbody { transition: opacity 200ms linear; }', out = []
    const undo = "document.body.className = ''; document.getElementById('around').classList.remove('t');"
    await mount(spec(where, w, size, 'prev', 2100), css); await run(`await go(range(0,200,10)); ${body} await sleep(600); await go(range(200,60,-10)); await sleep(400)`); const ref = await pic()
    for (const impl of IMPLS) {
      await mount(spec(where, w, size, impl), css); await run(`${page === 'grown' ? 'grow(2100); await sleep(250);' : ''} await go(range(0,200,10)); await sleep(200)`); const before = await p.page.evaluate(() => N.full)
      await run(`${body} await sleep(600)`); const full = (await p.page.evaluate(() => N.full)) - before; await run('await go(range(200,60,-10)); await sleep(400)')
      const b = await box(), u = await pic(), d = u.equals(ref) ? 0 : (await p.diff(u, ref)).n, sh = d ? await p.page.evaluate(SHIFT, [u.toString('base64'), ref.toString('base64'), b]) : 0
      add(`${name}, ${page}: pictures at 60`, impl, d); add(`${name}, ${page}: measured folded`, impl, full); out.push(`${impl} +${full} ${d}px ${sh}`)
    }
    console.log('FOLDED5', E, 'x' + K, name, page, where, w, size, '|', out.join(' | '))
  }
})
// A look under way as a longer page is measured.
await go('under5', async () => {
  const ways = {
    'a class, then grown and scrolled at once': (to) => `document.getElementById('col').classList.add('q'); grow(2100); S().scrollTop = ${to}; await sleep(700)`,
    'a class, a frame later grown and scrolled': (to) => `document.getElementById('col').classList.add('q'); await nf(1); grow(2100); S().scrollTop = ${to}; await sleep(700)`,
    'a class, two frames later': (to) => `document.getElementById('col').classList.add('q'); await nf(2); grow(2100); S().scrollTop = ${to}; await sleep(700)`,
    'grown and scrolled, then a class': (to) => `grow(2100); S().scrollTop = ${to}; document.getElementById('col').classList.add('q'); await sleep(700)`,
    'grown and scrolled, a class a frame later': (to) => `grow(2100); S().scrollTop = ${to}; await nf(1); document.getElementById('col').classList.add('q'); await sleep(700)`,
    'a transition of 300ms on its way': (to) => `document.getElementById('col').classList.add('mv'); await sleep(100); grow(2100); S().scrollTop = ${to}; await sleep(1200)`,
    'a transition of 300ms, there and back': (to) => `document.getElementById('col').classList.add('mv'); await sleep(100); grow(2100); S().scrollTop = ${to}; await sleep(100); document.getElementById('col').classList.remove('mv'); await sleep(1200)`,
    'a transition of 300ms, grown at its end': (to) => `document.getElementById('col').classList.add('mv'); await sleep(290); for (let i = 0; i < 4; i++) { grow(2100 + i); S().scrollTop = ${to} + i; await nf(1) } await sleep(900)`,
    'a panel that slides, grown on its way': (to) => `const c = document.getElementById('col'); for (let i = 0; i < 12; i++) { c.style.marginInlineStart = 40 + i * 1.5 + 'px'; if (i === 6) { grow(2100); S().scrollTop = ${to} } await nf(1) } await sleep(700)`,
    'scrolled on by steps with a class in each frame': (to) => `grow(2100); for (let i = 1; i <= 20; i++) { S().scrollTop = ${to} * i / 20; document.getElementById('col').className = 'q' + i; await nf(1) } await sleep(700)`,
  }
  for (const [n, c] of [['none', ''], ['a class', "document.getElementById('col').classList.add('q');"], ['a class a frame before', "document.getElementById('col').classList.add('q'); await nf(1);"], ['a class two frames before', "document.getElementById('col').classList.add('q'); await nf(2);"], ['a transition of 300ms', "document.getElementById('col').classList.add('mw'); await sleep(100);"]]) for (const k of [1, 2]) ways[`${n}, grown, 10px, ${k} frames later on`] = (to) => `${c} grow(2100); S().scrollTop = 10; await nf(${k}); S().scrollTop = ${to}; await sleep(1000); document.getElementById('col').className = ''; await sleep(20)`.replace("document.getElementById('col').className = ''; await sleep(20)", '')
  const css = '#col { transition: transform 300ms linear, opacity 300ms linear; }\n#col.mw { opacity: 0.9; }\n#col.mv { transform: translate(20.5px, 20px); }'
  for (const [name, f] of Object.entries(ways)) if (!only || only.test(name)) for (const where of WHERES) for (const w of [379, 380]) for (const to of [20, 200]) for (let n = 0; n < +(process.env.TIMES ?? 3); n++) {
    const out = []; let ref
    for (const impl of IMPLS) {
      await mount(spec(where, w, 'md', impl), css); await run(f(to)); const r = await p.page.evaluate(() => ({ ...N, v: vals() }))
      if (to > 60) { await run('await go(range(200,60,-10)); await sleep(300)') } const u = await pic(); ref ??= u; const d = u.equals(ref) ? 0 : (await p.diff(u, ref)).n, sh = d && to > 60 ? await p.page.evaluate(SHIFT, [u.toString('base64'), ref.toString('base64'), await box()]) : 0
      // A place that is not its own: a class that moves nothing finds it unmoved, and the numbers stay wrong.
      await run(`document.getElementById('around').classList.toggle('t'); await sleep(400)`); const t = await p.page.evaluate(() => ({ ...N, v: vals() })), fr = await p.page.evaluate(() => fresh()), o = off(r.v, fr), o2 = off(t.v, fr)
      add(`${name} to ${to}: wrong at rest`, impl, to < 60 && o); add(`${name} to ${to}: a place not its own`, impl, o2); add(`${name} to ${to}: measured more than once`, impl, r.full > 1); add(`${name} to ${to}: other pixels than 0.74.4`, impl, d)
      out.push(`${impl} full ${r.full} ask ${r.ask} ${o || 'ok'}; after a class ${o2 || 'ok'} (+${t.full - r.full}); ${d}px ${sh}`)
    }
    console.log('UNDER5', E, name, 'to', to, where, w, n, '|', out.join(' | '))
  }
})
for (const [k, v] of Object.entries(SUM)) console.log('SUM5', E, G, 'x' + K, k, '|', J(v))
await p.browser.close()
console.log('END FIFTH', E, G, K)
