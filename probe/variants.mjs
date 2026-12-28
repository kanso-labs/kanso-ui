import { open, pw, scroll } from './lib.mjs'
const b = await pw.chromium.launch({ channel: 'chromium' })
const head = 'header > div > div:has(> h1)'
const V = {
  asis: '',
  'head no clip, no colour': `${head}{background:none!important;background-clip:border-box!important}`,
  'heading no clip, no colour': `h1{background:none!important;background-clip:border-box!important}`,
  neither: `${head},h1{background:none!important;background-clip:border-box!important}`,
  'both opaque': `${head},h1{background-clip:border-box!important}`,
  'head opaque, heading text': `${head}{background-clip:border-box!important}`,
  'no pseudo': `h1::after{display:none!important}`,
  'neither, no pseudo': `${head},h1{background:none!important;background-clip:border-box!important}h1::after{display:none!important}`,
  'both opaque, no pseudo': `${head},h1{background-clip:border-box!important}h1::after{display:none!important}`,
  'both opaque, no mask': `${head},h1{background-clip:border-box!important}h1::after{mask-image:none!important}`,
  'neither, pseudo its own colour': `${head},h1{background:none!important;background-clip:border-box!important}h1::after{background-color:#fafafa!important}`,
}
for (const id of ['travelling-too-long-narrow', 'travelling']) for (const [name, css] of Object.entries(V)) {
  const { ctx, page } = await open(b, id, 'light')
  if (css) await page.addStyleTag({ content: css })
  await page.waitForTimeout(300)
  await scroll(page, [0, 0])
  await page.waitForTimeout(400)
  const cdp = await ctx.newCDPSession(page)
  const events = []
  cdp.on('Tracing.dataCollected', ({ value }) => events.push(...value))
  await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['devtools.timeline'] }, transferMode: 'ReportEvents' })
  for (let i = 0; i < 14; i += 1) {
    await cdp.send('Input.dispatchMouseEvent', { deltaX: 0, deltaY: 6, type: 'mouseWheel', x: 100, y: 200 })
    await page.waitForTimeout(120)
  }
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r))
  await cdp.send('Tracing.end')
  await done
  const n = {}
  for (const e of events) if (['Paint', 'Layout', 'UpdateLayoutTree'].includes(e.name) && e.ph !== 'E') n[e.name] = (n[e.name] ?? 0) + 1
  console.log('VARIANT', id, '|', name, '|', JSON.stringify(n))
  await ctx.close()
}
await b.close()
