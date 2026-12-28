import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { open, pw, scroll, tops } from './lib.mjs'
const [tag] = process.argv.slice(2)
const J = 'probe-out'
const seen = existsSync(`${J}/tops.json`) ? JSON.parse(readFileSync(`${J}/tops.json`, 'utf8')) : {}
const b = await pw.chromium.launch()
await (await open(b, 'travelling', 'light')).ctx.close()
const stories = ['travelling', 'travelling-two-lines', 'travelling-too-long', 'travelling-too-long-narrow', 'travelling-with-supporting-lines', 'travelling-with-action', 'travelling-right-to-left', 'travelling-large-text', 'collapsing', 'collapses-label', 'collapsed-headline', 'short-page']
for (const theme of ['light', 'dark']) {
  for (const id of stories) {
    const { ctx, page } = await open(b, id, theme)
    if (tag === 'after') seen[id] = await tops(page)
    else await scroll(page, seen[id] ?? [])
    await page.waitForTimeout(600)
    await page.screenshot({ fullPage: true, path: `${J}/${tag}-${id}-${theme}.png` })
    await ctx.close()
  }
  for (const id of ['travelling', 'travelling-two-lines', 'travelling-right-to-left', 'travelling-too-long-narrow', 'travelling-with-supporting-lines']) {
    const { ctx, page } = await open(b, id, theme, { viewport: { height: 800, width: 376 } })
    const key = `strip-${id}`
    if (tag === 'after') {
      seen[key] = await page.evaluate(() => {
        const bar = document.querySelector('header')
        return { dock: Number.parseFloat(bar.style.getPropertyValue('--app-bar-dock-from')), range: bar.getBoundingClientRect().height - 56, style: Object.fromEntries([...bar.style].map((n) => [n, bar.style.getPropertyValue(n)])) }
      })
    }
    const { dock, range } = seen[key]
    const offs = id.includes('narrow') || id.includes('supporting')
      ? [0, dock * 0.35, dock * 0.55, dock * 0.75, dock * 0.9, Math.ceil(dock), dock + 5, dock + 10, range]
      : [0, dock * 0.25, dock * 0.5, dock * 0.75, Math.ceil(dock), range]
    const box = await page.locator('header').first().locator('xpath=..').boundingBox()
    const shots = []
    for (const o of offs) {
      await scroll(page, [o])
      await page.waitForTimeout(60)
      shots.push((await page.screenshot({ clip: { ...box, height: Math.min(box.height, 200) } })).toString('base64'))
    }
    const p2 = await ctx.newPage()
    await p2.setViewportSize({ height: 480, width: 1140 })
    const dark = theme === 'dark'
    await p2.setContent(`<body style="margin:0;padding:12px;background:${dark ? '#000' : '#ddd'};display:grid;grid-template-columns:repeat(3,1fr);gap:12px;font:13px sans-serif;color:${dark ? '#fff' : '#000'}">${shots.map((s, i) => `<div>${offs[i].toFixed(0)}px of ${range.toFixed(0)}<br><img style="width:100%" src="data:image/png;base64,${s}"></div>`).join('')}`)
    await p2.waitForTimeout(200)
    await p2.locator('body').screenshot({ path: `${J}/${tag}-strip-${id}-${theme}.png` })
    await ctx.close()
  }
}
writeFileSync(`${J}/tops.json`, JSON.stringify(seen, null, 1))
await b.close()
