import playwright from 'playwright'
export const pw = playwright
export const url = (id, theme = 'light') => `http://localhost:6006/iframe.html?viewMode=story&id=navigation-appbar--${id}&globals=theme:${theme}`
export async function open(browser, id, theme, opts = {}) {
  const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 420, height: 800 }, ...opts })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log(id, 'pageerror', String(e).slice(0, 200)))
  await page.goto(url(id, theme))
  await page.waitForSelector('header h1', { timeout: 60000 })
  await page.evaluate(() => document.fonts.ready.then(() => 0))
  await page.waitForTimeout(1500)
  return { ctx, page }
}
export const scroll = (page, tops) => page.evaluate(async (tops) => {
  for (const [n, bar] of [...document.querySelectorAll('header')].entries()) if (tops[n] !== undefined) bar.parentElement.scrollTop = tops[n]
  for (let i = 0; i < 4; i += 1) await new Promise(requestAnimationFrame)
}, tops)
export const tops = (page) => page.evaluate(() => [...document.querySelectorAll('header')].map((bar) => bar.parentElement.scrollTop))
