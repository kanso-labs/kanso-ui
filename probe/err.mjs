/* oxlint-disable */
// Which browser says "ResizeObserver loop", for which page, with and without the wait.
import { J, openPage } from './lib.mjs'
const E = process.argv[2]
const p = await openPage(E, { viewport: { width: 420, height: 700 } }, { headless: !process.env.HEADED })
const LAY = {
  'column holds bar and content': { col: { inlineSize: 379, marginInline: 'auto' } },
  'bar itself in the middle': { css: 'header{inline-size:379px;margin-inline:auto}' },
  'bar as wide as the page': {},
  'whole column of 380': { css: 'header{inline-size:380px;margin-inline:auto}' },
  'max width': { css: '#col{max-inline-size:400px;margin-inline:auto}', col: {} },
}
const PROPS = { plain: { headline: 'Headline of the page' }, 'subtitle, folding button': { headline: 'Headline of the page', subtitle: 'Supporting line', kicker: 'Kicker', trailing: 'add' }, 'two lines': { headline: 'A headline that needs two lines' } }
for (const [w, s] of [['window', { win: 1 }], ['pane', { w: 420, h: 600 }]])
  for (const [ln, { css, ...l }] of Object.entries(LAY))
    for (const [pn, props] of Object.entries(PROPS)) {
      await p.css('lay', css ?? '')
      const out = []
      for (const impl of ['prev', 'new', 'nowait']) {
        const r = []
        for (const [from, to] of [[300, 2000], [2000, 300]]) {
          await p.mount({ impl, ...s, ...l, body: from, props: { size: 'md', ...props } }); await p.page.waitForTimeout(150)
          r.push(await p.page.evaluate(async (to) => {
            errs.length = 0
            document.getElementById('content').style.blockSize = to + 'px'
            await frames2(); await frames2()
            return errs.length ? [...new Set(errs)].join() : 0
          }, to))
        }
        out.push(`${impl} ${J(r)}`)
      }
      console.log('ERR', E, w, ln, pn, out.join(' | '))
    }
await p.browser.close()
