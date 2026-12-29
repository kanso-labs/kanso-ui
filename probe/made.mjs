// What Chromium answers for each animation, by event, as a scrollbar comes and goes.
import { frames, go, load, put, pw } from './lib.mjs'
const [tree] = process.argv.slice(2); const b = await pw.chromium.launch({ headless: false })
for (const w of [379, 380, '100%']) for (const k of ['plain', 'one', 'two', 'fade']) for (const size of ['md', 'lg']) { const ctx = await b.newContext({ viewport: { height: 440, width: 540 } }); const P = { flow: 'pane', k, key: 1, size, w }
  const p = await load(ctx, { ...P, body: 20 }); const cdp = await ctx.newCDPSession(p); const ev = []; cdp.on('Tracing.dataCollected', ({ value }) => ev.push(...value))
  await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['blink.animations', 'devtools.timeline'] }, transferMode: 'ReportEvents' })
  for (const [body, offs] of [[2000, [20, 50, 70, 100, 0]], [20, [0]], [2000, [20, 100, 0]]]) { await put(p, { ...P, body }); for (const o of offs) await go(p, o) }
  await put(p, { ...P, body: 2000, key: 2 }); for (const o of [20, 100, 0]) await go(p, o)
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); await done; ev.sort((a, c) => a.ts - c.ts)
  const now = {}, fail = {}; for (const e of ev) if (e.name === 'Animation') { const id = e.id2?.local ?? e.id2?.global ?? e.id, d = e.args?.data ?? {}; if (e.ph === 'b' || d.nodeName) now[id] = `${(d.nodeName ?? '?').split(' ')[0]}:${d.displayName ?? d.name ?? ''}`; if ('compositeFailed' in d) (fail[now[id] ?? '?'] ??= {})[d.compositeFailed] = (fail[now[id] ?? '?'][d.compositeFailed] ?? 0) + 1 }
  console.log('MADE', w, k, size, JSON.stringify(Object.fromEntries(Object.entries(fail).sort()))); await ctx.close() }
await b.close()
