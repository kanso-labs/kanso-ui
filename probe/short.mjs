// What a short page with a subtitle is decided to be, and when, as its length changes.
import { frames, go, launch, load, put } from './lib.mjs'
const [tree, name] = process.argv.slice(2); const b = await launch(name); const ctx = await b.newContext({ viewport: { height: 440, width: 540 } })
const says = (p) => p.evaluate(() => { const bar = document.querySelector('header'); const e = document.querySelector('[data-page]') ?? document.scrollingElement; return [Math.round(e.scrollTop), ...['--app-bar-travel', '--app-bar-swap-pace', '--app-bar-swap-to', '--app-bar-small-from', '--app-bar-small-to'].map((n) => bar.style.getPropertyValue(n) ? (/travel|pace/.test(n) ? 'yes' : Math.round(parseFloat(bar.style.getPropertyValue(n)) * 10) / 10) : '-')].join(',') })
for (const flow of ['pane', 'window']) for (const w of [380, '100%']) for (const size of ['md', 'lg']) { const P = { flow, k: 'sub', key: 1, size, w }; const p = await load(ctx, { ...P, body: 20 }, name === 'webkit' ? '::-webkit-scrollbar{width:15px}' : ''); let n = 1
  const base = await p.evaluate(() => { const e = document.querySelector('[data-page]') ?? document.documentElement; return e.clientHeight - document.querySelector('header').offsetHeight })
  for (let room = 30; room <= 140; room += 4) { const O = []; const at = async (o) => { await go(p, o); O.push(await says(p)) }
    n++; const q = { ...P, key: n }; await put(p, { ...q, body: 20 }); await put(p, { ...q, body: base + room }); await at(3); await at(40); await put(p, { ...q, body: base + room + 60 }); await at(42); await at(999); await at(40); await put(p, { ...q, body: base + room }); await at(44); await at(999); await at(0); await put(p, { ...q, body: 20 }); O.push(await says(p)); await put(p, { ...q, body: 2000 }); await at(2)
    console.log('SHORT', flow, w, size, room, O.join(' | ')) }
  await p.close() }
await b.close()
