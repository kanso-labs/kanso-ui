// A page made too short to scroll while it is scrolled: how whole the page head is where it rests.
import { createHash } from 'node:crypto'
import { launch, load, pw } from './lib.mjs'
const [tree, name, prefs] = process.argv.slice(2); const b = prefs ? await pw[name].launch() : await launch(name); const ctx = await b.newContext({ viewport: { height: 440, width: 540 } }); const sum = {}, how = {}
const css = name === 'webkit' && !prefs ? '::-webkit-scrollbar{width:15px}' : ''
const sha = async (p) => createHash('sha1').update(await p.screenshot({ clip: { height: 190, width: 520, x: 0, y: 0 } })).digest('hex').slice(0, 8)
for (const lay of ['window', 'pane']) for (const [k, size] of [['plain', 'md'], ['one', 'lg'], ['two', 'lg'], ['fade', 'md'], ['fade', 'lg']]) for (const w of [380, '100%']) { const p = await load(ctx, { k, key: 0, lay, size, w }, css)
  await p.evaluate(() => { window.ev = 0; document.addEventListener('scroll', () => window.ev++, { capture: true, passive: true }) })
  await p.evaluate(([P]) => window.put({ ...P, body: 20, key: 'fresh' }), [{ k, lay, size, w }]); await p.waitForTimeout(300); const fresh = await sha(p); let key = 0
  for (const way of ['unread', 'read', 'slow', ...(lay === 'pane' ? ['tall'] : [])]) { const id = `${lay} ${k}-${size} ${w} ${way}`; const o = (sum[id] = { bad: 0, late: 0, n: 0, pix: 0, seen: new Set() })
    for (let t = 0; t < 4; t++) for (const at of [20, 45, 70, 100, 140]) { key++
      const r = await p.evaluate(async ([P, way, at, t, key]) => { const f = async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }
        window.put({ ...P, body: 2000, key }); await f(4); const e = document.querySelector('[data-page]') ?? document.scrollingElement; e.scrollTop = at; await f(3 + (t % 3)); window.ev = 0
        if (way === 'tall') e.style.height = '3000px'; else if (way === 'slow') for (const h of [1200, 700, 390, 330, 20]) { window.put({ ...P, body: h, key }); await f(1) } else window.put({ ...P, body: 20, key })
        if (way === 'read') document.querySelector('header').getBoundingClientRect()
        const s = () => { const d = document.querySelector('header'), h = d.querySelector('h1'), c = d.querySelector('[inert]').firstElementChild, g = (x, q) => +(+getComputedStyle(x, q).opacity).toFixed(2); return [e.scrollTop, g(h), g(c), g(d, '::after'), getComputedStyle(h).transform === 'none' ? 0 : 1] }
        await f(4); const a = s(); await f(16); const z = s(); const anim = document.querySelector('header h1').getAnimations().map((x) => `${x.playState}/${x.currentTime}/${x.timeline?.currentTime}`)[0]; return { a, anim, ev: window.ev, z } }, [{ k, lay, size, w }, way, at, t, key])
      const bad = ([top, h, c, u, m]) => top > 0 || h < 0.99 || c > 0.01 || u > 0.01 || m; o.n++; if (bad(r.a)) o.late++; if (bad(r.z)) { o.bad++; o.seen.add(`@${at}:${r.z}`); how[`${r.anim} ev${r.ev}`] = (how[`${r.anim} ev${r.ev}`] ?? 0) + 1 } else how[`ok ${r.anim} ev${r.ev}`] = (how[`ok ${r.anim} ev${r.ev}`] ?? 0) + 1
      if (t === 0) { const q = await sha(p); if (q !== fresh) o.pix++ } } }
  if (true) { const r = await p.evaluate(async (P) => { const f = async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }, out = []; window.put({ ...P, body: 2000, key: 'x' }); await f(4); const e = document.querySelector('[data-page]') ?? document.scrollingElement; e.scrollTop = 200; await f(4); window.put({ ...P, body: 20, key: 'x' }); await f(10); window.put({ ...P, body: 2000, key: 'x' }); await f(10); e.scrollTop = 200
      const h = document.querySelector('header h1'), c = document.querySelector('header [inert]').firstElementChild; for (let i = 0; i < 8; i++) { await f(1); out.push(`${(+getComputedStyle(h).opacity).toFixed(1)}/${(+getComputedStyle(c).opacity).toFixed(1)}`) } return out }, { k, lay, size, w }); console.log('REGROW', tree, name, `${lay} ${k}-${size} ${w}`, r.join(' ')) }
  await p.close() }
for (const [id, o] of Object.entries(sum)) console.log('GONE', tree, name, prefs ?? '', id, `bad ${o.bad} at4 ${o.late} of ${o.n} pix ${o.pix} of 5`, [...o.seen].slice(0, 6).join(' '))
for (const [k, n] of Object.entries(how)) console.log('HOW', tree, name, n, k)
await b.close()
