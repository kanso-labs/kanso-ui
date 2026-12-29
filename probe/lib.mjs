/* oxlint-disable */
import fs from 'node:fs'
import * as pw from 'playwright'
export const OUT = 'probe-out/'
fs.mkdirSync(OUT, { recursive: true })
export const T2 = 'A headline that needs two lines',
  L1 = 'Headline of one line',
  T3 = 'A headline that needs three lines or so here'
export const r1 = (x) => (x == null ? x : Math.round(x * 100) / 100)
export const J = JSON.stringify
// Scrollbars that take room, in each browser. FFBAR is Firefox's width, 15 unless said.
export const BARS = {
  chromium: process.env.NOBARS ? {} : { ignoreDefaultArgs: ['--hide-scrollbars'] },
  firefox: { firefoxUserPrefs: { 'ui.useOverlayScrollbars': 0, 'widget.gtk.overlay-scrollbars.enabled': false, 'widget.non-native-theme.scrollbar.size.override': +(process.env.FFBAR ?? 15) } },
  webkit: {},
}
export async function openPage(engine = 'chromium', opts = {}, launch = {}, init) {
  launch = { ...BARS[engine], ...launch }
  const browser = await pw[engine].launch(launch)
  const ctx = await browser.newContext({
    viewport: { width: 420, height: 700 },
    ...opts,
  })
  const page = await ctx.newPage()
  await page.addInitScript(() => { window.errs = []; addEventListener('error', (e) => errs.push(String(e.message).slice(0, 90))) })
  if (init) await page.addInitScript(init)
  page.on('pageerror', (e) => process.env.QUIET || console.log('PAGEERROR', e.message.slice(0, 300)))
  for (let i = 0; ; i++) try { await page.goto('http://localhost:5199/probe.html', { timeout: 60000 }); break } catch (e) { if (i > 4) throw e }
  await page.waitForFunction(() => window.ready, null, { timeout: 90000 })
  await page.evaluate(() => {
    window.frames2 = () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    window.at = async (o) => {
      const s = document.getElementById('scroller') ?? document.scrollingElement
      s.scrollTop = o
      await frames2()
      return s.scrollTop
    }
    window.rd = () => {
      const s =
          document.getElementById('scroller') ?? document.scrollingElement,
        bar = document.querySelector('header'),
        h = bar.querySelector('h1'),
        c = bar.querySelector('[inert]')
      const m = (t, e) => {
        const r = t?.querySelector(`[data-mark=${e}]`)?.getBoundingClientRect()
        return r ? [r.left, r.bottom] : null
      }
      const g = getComputedStyle(h),
        own = h.nextElementSibling
      const strip = c.getBoundingClientRect()
      let sub = null
      if (own) {
        const r = document.createRange()
        r.selectNodeContents(own)
        const b = r.getBoundingClientRect()
        const seen = Math.max(
          0,
          Math.min(1, (b.bottom - Math.max(b.top, strip.bottom)) / b.height),
        )
        sub = [+getComputedStyle(own).opacity, seen]
      }
      const small = c.children[1]
        ? +getComputedStyle(c).opacity *
          +getComputedStyle(c.children[1]).opacity
        : null
      return {
        o: s.scrollTop,
        op: +g.opacity,
        cop:
          +getComputedStyle(c).opacity *
          +getComputedStyle(c.children[0]).opacity,
        block: +getComputedStyle(c).opacity,
        hs: m(h, 'start'),
        he: m(h, 'end'),
        cs: m(c, 'start'),
        ce: m(c, 'end'),
        sw: s.scrollWidth - s.clientWidth,
        foot: bar.getBoundingClientRect().bottom,
        stripFoot: strip.bottom,
        roomEnd: strip.right,
        roomStart: strip.left,
        sub,
        small,
        last: own
          ? (() => {
              const b = own.getBoundingClientRect(),
                lh = parseFloat(getComputedStyle(own).lineHeight) || b.height,
                k = b.height / own.offsetHeight,
                t = b.bottom - Math.min(b.height, lh * k)
              return Math.max(
                0,
                Math.min(
                  1,
                  (b.bottom - Math.max(t, strip.bottom)) / (b.bottom - t),
                ),
              )
            })()
          : null,
        over: (() => {
          if (!c.children[1]) return false
          const f = (e) => {
            const r = document.createRange()
            r.selectNodeContents(e)
            return [...r.getClientRects()].filter((q) => q.width > 0)
          }
          const b = f(c.children[1])[0]
          return f(h).some(
            (q) =>
              q.top < b.bottom - 0.5 &&
              q.bottom > b.top + 0.5 &&
              q.left < b.right &&
              q.right > b.left,
          )
        })(),
        lines: Math.round(
          h.offsetHeight / parseFloat(getComputedStyle(h).lineHeight),
        ),
        after: +getComputedStyle(h, '::after').opacity,
        hbox: h.getBoundingClientRect().toJSON(),
      }
    }
    window.vars = () => {
      const b = document.querySelector('header')
      return Object.fromEntries(
        [...b.style].map((n) => [n, b.style.getPropertyValue(n)]),
      )
    }
    window.css = (id, t) => {
      document.getElementById(id)?.remove()
      if (t) {
        const s = document.createElement('style')
        s.id = id
        s.textContent = t
        document.head.append(s)
      }
    }
  })
  if (engine === 'webkit') await page.evaluate(() => css('bars', '::-webkit-scrollbar{width:15px;height:15px}::-webkit-scrollbar-thumb{background:#999}::-webkit-scrollbar-track{background:#eee}'))
  const util = await ctx.newPage()
  await page.bringToFront()
  const mount = async (spec) => {
    await page.evaluate((s) => mount(s), spec)
    await page.evaluate(() => frames2())
  }
  // How two pictures differ: pixels, the most of it, the box, inside `rect`.
  const diff = (a, b, rect) =>
    util.evaluate(
      async ([a, b, rect]) => {
        const px = async (s) => {
          const i = new Image()
          i.src = 'data:image/png;base64,' + s
          await i.decode()
          const c = document.createElement('canvas')
          c.width = i.width
          c.height = i.height
          const x = c.getContext('2d')
          x.drawImage(i, 0, 0)
          return x.getImageData(0, 0, i.width, i.height)
        }
        const A = await px(a),
          B = await px(b)
        const [x0, y0, x1, y1] = rect ?? [0, 0, A.width, A.height]
        let n = 0,
          big = 0,
          max = 0,
          box = [1e9, 1e9, -1, -1]
        for (
          let y = Math.max(0, Math.floor(y0));
          y < Math.min(A.height, y1);
          y++
        )
          for (
            let x = Math.max(0, Math.ceil(x0));
            x < Math.min(A.width, x1);
            x++
          ) {
            const i = (y * A.width + x) * 4
            const d = Math.max(
              Math.abs(A.data[i] - B.data[i]),
              Math.abs(A.data[i + 1] - B.data[i + 1]),
              Math.abs(A.data[i + 2] - B.data[i + 2]),
            )
            if (d) {
              n++
              if (d > 8) big++
              max = Math.max(max, d)
              box = [
                Math.min(box[0], x),
                Math.min(box[1], y),
                Math.max(box[2], x),
                Math.max(box[3], y),
              ]
            }
          }
        return { n, big, max, box }
      },
      [a.toString('base64'), b.toString('base64'), rect],
    )
  const sheet = async (file, cells, width, columns = 4) => {
    const q = await ctx.newPage()
    await q.setViewportSize({ width: (width + 10) * columns, height: 800 })
    await q.setContent(
      `<body style="margin:4px;display:grid;grid-template-columns:repeat(${columns},max-content);gap:5px;font:11px sans-serif;background:#bbb;color:#000">${cells.map(([n, b]) => `<div>${n}<br><img width=${width} src="data:image/png;base64,${b.toString('base64')}"></div>`).join('')}`,
    )
    await q.waitForTimeout(150)
    await q.screenshot({ path: OUT + file + '.png', fullPage: true })
    await q.close()
  }
  return {
    browser,
    ctx,
    page,
    mount,
    diff,
    sheet,
    at: (o) => page.evaluate((o) => at(o), o),
    rd: () => page.evaluate(() => rd()),
    vars: () => page.evaluate(() => vars()),
    css: (id, t) => page.evaluate(([id, t]) => css(id, t), [id, t]),
  }
}
export const part = async (name, f) => {
  const t = Date.now()
  try {
    await f()
  } catch (e) {
    console.log('PARTFAILED', name, e.message.slice(0, 500))
  }
  console.log(`-- ${name} ${Math.round((Date.now() - t) / 1000)}s`)
}
