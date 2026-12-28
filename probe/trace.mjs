import { open, pw, scroll } from './lib.mjs'
console.log('TREE', process.argv[2])
const b = await pw.chromium.launch({ channel: 'chromium' })
console.log(b.version())
for (const id of ['travelling-too-long-narrow', 'travelling-with-supporting-lines', 'travelling']) {
  const { ctx, page } = await open(b, id, 'light')
  const cdp = await ctx.newCDPSession(page)
  const trace = async (fn) => {
    const events = []
    const on = ({ value }) => events.push(...value)
    cdp.on('Tracing.dataCollected', on)
    await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['blink.animations', 'devtools.timeline'] }, transferMode: 'ReportEvents' })
    await fn()
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r))
    await cdp.send('Tracing.end')
    await done
    cdp.off('Tracing.dataCollected', on)
    return events
  }
  const failed = (ev) => ev.filter((e) => e.name === 'Animation' && JSON.stringify(e.args).includes('ompositeFailed')).map((e) => JSON.stringify(e.args).slice(0, 260))
  await scroll(page, [0, 0])
  const load = await trace(async () => {
    await page.reload()
    await page.waitForSelector('header h1')
    await page.waitForTimeout(2000)
    await scroll(page, [20, 20])
    await page.waitForTimeout(500)
  })
  console.log(id, 'animations', load.filter((e) => e.name === 'Animation' && e.ph === 'b').length, 'failed', failed(load))
  console.log(await page.evaluate(() => document.getAnimations().filter((a) => a.timeline?.constructor.name === 'ScrollTimeline').map((a) => [a.effect.target.tagName, a.effect.pseudoElement, Object.keys(a.effect.getKeyframes()[1]).at(-1), a.playState].join(' '))))
  const control = await trace(async () => {
    await page.evaluate(() => {
      const s = document.createElement('style')
      s.textContent = '@keyframes ctl{from{width:10px}to{width:90px}} .ctl{animation:ctl linear both;animation-timeline:scroll()}'
      document.head.append(s)
      const d = document.createElement('div')
      d.className = 'ctl'
      document.querySelector('header').parentElement.append(d)
    })
    await page.waitForTimeout(800)
  })
  console.log('control failed', failed(control))
  await page.evaluate(() => document.querySelector('.ctl').remove())
  await scroll(page, [0, 0])
  await page.waitForTimeout(400)
  const wheel = await trace(async () => {
    for (let i = 0; i < 14; i += 1) {
      await cdp.send('Input.dispatchMouseEvent', { deltaX: 0, deltaY: 6, type: 'mouseWheel', x: 100, y: 200 })
      await page.waitForTimeout(150)
    }
  })
  const sums = {}
  for (const e of wheel) if (['Layout', 'Paint', 'PrePaint', 'UpdateLayoutTree', 'RasterTask'].includes(e.name) && e.ph !== 'E') { (sums[e.name] ??= [0, 0])[0] += 1; sums[e.name][1] += (e.dur ?? 0) / 1000 }
  console.log('14 wheel turns', JSON.stringify(sums), 'at', await page.evaluate(() => document.querySelector('header').parentElement.scrollTop))
  const who = {}
  for (const e of wheel) if (e.name === 'Paint') { const d = e.args.data ?? {}; const k = `${d.nodeName ?? d.nodeId} ${JSON.stringify(d.clip ?? '')}`; who[k] = (who[k] ?? 0) + 1 }
  console.log('painted', JSON.stringify(who))
  await ctx.close()
}
await b.close()
