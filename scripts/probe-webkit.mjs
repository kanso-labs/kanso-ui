import { spawnSync } from 'node:child_process'
import { chromium, webkit } from 'playwright'

const HTML = `<div id=s style="height:100px;overflow:auto"><style>@keyframes k{from{opacity:0}to{opacity:1}}</style>
<p id=p style="animation:k linear both;animation-timeline:scroll();animation-range:0px 100px">x</p><div style="height:1000px"></div></div>`
const ask = async (type, args = []) => {
  try {
    const browser = await type.launch({ args })
    const page = await browser.newPage()
    await page.setContent(HTML)
    const said = await page.evaluate(async () => {
      const s = document.querySelector('#s')
      s.scrollTop = 50
      for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r))
      return {
        halfway: getComputedStyle(document.querySelector('#p')).opacity,
        hyphenLimit: CSS.supports('hyphenate-limit-chars: 16'),
        timelines: CSS.supports('animation-timeline: scroll()'),
        ua: navigator.userAgent,
      }
    })
    console.log(type.name(), browser.version(), args.join(' '), JSON.stringify(said))
    await browser.close()
    return said.timelines
  } catch (error) {
    console.log(type.name(), args.join(' '), 'FAILED', String(error).slice(0, 1500))
    return false
  }
}
await ask(chromium)
if (!(await ask(webkit))) {
  const path = webkit.executablePath()
  console.log(path)
  const list = spawnSync(path, ['--features=help'], { encoding: 'utf8', timeout: 20_000 })
  console.log(list.stdout, list.stderr)
  for (const name of ['ScrollDrivenAnimations', 'ScrollDrivenAnimationsEnabled']) {
    await ask(webkit, [`--features=${name}`])
  }
}
