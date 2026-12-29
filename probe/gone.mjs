// A page made too short to scroll while it is scrolled: how whole the headline is where it rests.
import { launch, load } from './lib.mjs'
const [tree, name] = process.argv.slice(2); const b = await launch(name); const ctx = await b.newContext({ viewport: { height: 440, width: 540 } }); const sum = {}
const css = name === 'webkit' ? '::-webkit-scrollbar{width:15px}' : ''
for (const lay of ['window', 'pane']) for (const [k, size] of [['plain', 'md'], ['one', 'lg'], ['two', 'lg'], ['fade', 'md'], ['fade', 'lg']]) for (const w of [379, '100%']) for (const read of [false, true]) { const p = await load(ctx, { k, key: 0, lay, size, w }, css); const id = `${k}-${size} ${w} ${read ? 'read' : 'unread'}`; const o = (sum[id] ??= { bad: 0, n: 0, seen: new Set() })
  const r = await p.evaluate(async ([P, read]) => { const f = async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }; const out = []; let key = 1
    for (let t = 0; t < 5; t++) for (const at of [20, 45, 70, 100, 140]) { key++; window.put({ ...P, body: 2000, key }); await f(4); const e = document.querySelector('[data-page]') ?? document.scrollingElement; e.scrollTop = at; await f(3 + (t % 3)); window.put({ ...P, body: 20, key }); if (read) document.querySelector('header').getBoundingClientRect(); await f(20); const h = document.querySelector('header h1'), c = document.querySelector('header [inert]').firstElementChild; out.push([at, e.scrollTop, +(+getComputedStyle(h).opacity).toFixed(2), +(+getComputedStyle(c).opacity).toFixed(2)]) } return out }, [{ k, lay, size, w }, read])
  for (const [at, top, h, c] of r) { o.n++; if (top > 0 || h < 0.99 || c > 0.01) { o.bad++; o.seen.add(`@${at}:${top},${h},${c}`) } } await p.close() }
for (const [id, o] of Object.entries(sum)) console.log('GONE', tree, name, id, `${o.bad} of ${o.n}`, [...o.seen].slice(0, 9).join(' '))
await b.close()
