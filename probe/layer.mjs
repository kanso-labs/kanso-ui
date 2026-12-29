/* oxlint-disable */
import { J, L1, openPage, OUT, part, r1, T2 } from './lib.mjs'
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
const E = process.argv[2]
const only = process.argv[3].split(',')
const go = (n, f) => (only.includes(n) ? part(n, f) : undefined)
const SUB = { subtitle: 'Supporting line' }
const HL = 'Headline of the page'
const col = (m) => ({ around: { marginInlineStart: m } })
const add = (o = {}) => ({ headline: HL, trailing: 'addTwo', ...o })
const LAB = {
  kicker: { props: add({ kicker: 'Kicker', leading: null }) },
  bare: { props: add() },
  lg: { props: add({ size: 'lg' }) },
  alone: { props: add({ trailing: 'add' }) },
  subtitle: { props: add(SUB) },
  own: { props: add({ collapsedHeadline: 'Headline', kicker: 'Kicker' }) },
  rtl: { dir: 'rtl', props: add() },
  rtlLg: { dir: 'rtl', props: add({ size: 'lg', kicker: 'Kicker' }) },
  half: { ...col(0.5), props: add() },
  halfRtl: { ...col(0.5), dir: 'rtl', props: add() },
}
const MORE = {
  two: { props: add({ headline: 'A headline of the page that is so long it needs two lines or more' }) },
  sm: { props: add({ size: 'sm' }) },
  center: { props: add({ align: 'center' }) },
  held: { props: add({ collapsed: true }) },
  open: { props: add({ collapsed: false }) },
  short: { props: add(), body: 330 },
  before: { before: 60, props: add() },
  bold: { props: add({ headline: 'boldlong' }) },
}
const NONE = { nMd: { props: { headline: HL } }, nSub: { props: { headline: HL, ...SUB } }, nLg: { props: { headline: HL, size: 'lg', kicker: 'Kicker' } }, nHalf: { ...col(0.5), props: { headline: HL } } }
const STILL = '*,*::before,*::after{transition:none!important}'
const where = () => {
  const q = [...document.querySelectorAll('header button, header a')].find((e) => e.textContent.includes('Add item'))
  const b = q?.getBoundingClientRect()
  return b ? { x: Math.floor(b.left), y: Math.floor(b.top), width: Math.ceil(b.width) + 1, height: Math.ceil(b.height) } : null
}
// Pixels off the line between the ground and the ink: only smoothing per subpixel makes them.
const offline = async (s) => {
  const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode()
  const c = document.createElement('canvas'); c.width = i.width; c.height = i.height
  const x = c.getContext('2d'); x.drawImage(i, 0, 0)
  const d = x.getImageData(0, 0, i.width, i.height).data
  const px = [], n = new Map()
  for (let y = 8; y < i.height - 8; y++) for (let a = 12; a < i.width - 12; a++) { const q = (y * i.width + a) * 4; px.push([d[q], d[q + 1], d[q + 2]]) }
  for (const q of px) n.set(q.join(), (n.get(q.join()) ?? 0) + 1)
  const B = [...n].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number)
  const dist = (a, b) => Math.hypot(...a.map((v, j) => v - b[j]))
  const T = px.reduce((a, q) => (dist(q, B) > dist(a, B) ? q : a), B)
  const u = T.map((v, j) => v - B[j]), l = Math.hypot(...u) || 1
  const out = {}
  for (const lim of [0, 4, 8, 16]) out[lim] = 0
  for (const q of px) { const v = q.map((e, j) => e - B[j]), t = v.reduce((a, e, j) => a + (e * u[j]) / l, 0); const h = Math.hypot(...v.map((e, j) => e - (t * u[j]) / l)); for (const lim of [0, 4, 8, 16]) if (h > lim + 1) out[lim]++ }
  return out
}
await go('rest', async () => {
  for (const [how, launch] of [['headless', { args: ['--enable-lcd-text'] }], ['window', { headless: false, args: ['--enable-lcd-text'] }], ['window as it comes', { headless: false }]])
    for (const scheme of ['light', 'dark'])
      for (const w of how === 'headless' ? [1280, 390] : [1280]) {
        const p = await openPage(E, { viewport: { width: w, height: 700 } }, launch)
        await p.css('scheme', `:root{color-scheme:${scheme}}`)
        const cdp = await p.ctx.newCDPSession(p.page)
        await cdp.send('DOM.enable'); await cdp.send('LayerTree.enable')
        let L
        cdp.on('LayerTree.layerTreeDidChange', (e) => (L = e.layers ?? L))
        const layers = async () => {
          const out = []
          for (const l of L ?? []) {
            let r = [], node = ''
            try { r = (await cdp.send('LayerTree.compositingReasons', { layerId: l.layerId })).compositingReasonIds } catch {}
            try { const d = await cdp.send('DOM.describeNode', { backendNodeId: l.backendNodeId }); node = d.node.nodeName + (d.node.attributes?.includes('inert') ? '[inert]' : '') + (d.node.pseudoType ?? '') } catch {}
            out.push(`${node} ${Math.round(l.width)}x${Math.round(l.height)}${l.drawsContent ? '' : ' empty'} ${r.join('+')}`)
          }
          return out
        }
        for (const [bn, s] of Object.entries(LAB)) {
          const spec = { ...s, w: w - 20, h: 600 }
          const base = {}
          for (const impl of ['old', 'last', 'prev', 'new']) {
            await p.mount({ impl, ...spec })
            await p.page.waitForTimeout(500)
            const look = async () => {
              const clip = await p.page.evaluate(where)
              const shot = await p.page.screenshot({ clip })
              const all = await p.page.screenshot({ clip: { x: 0, y: 0, width: w, height: 230 } })
              return { all, n: await p.page.evaluate(offline, shot.toString('base64')), layers: await layers(), will: await p.page.evaluate(() => getComputedStyle(document.querySelector('header [inert]')).willChange) }
            }
            const top = await look()
            base[impl] = top
            const d = base.last ? await p.diff(base.last.all, top.all) : {}
            console.log('REST', how, scheme, w, bn, impl, 'off-line', J(top.n), 'bar against 0.74.0', d.n, d.max, J(d.box ?? null), 'will', top.will, 'layers', top.layers.length)
            if (impl === 'last' && scheme === 'light' && how !== 'window') console.log('LAYERS', how, w, bn, impl, 'top', J(top.layers))
            if (impl === 'prev' || impl === 'new') {
              await p.at(200); await p.page.waitForTimeout(700)
              const down = [await p.page.evaluate(() => getComputedStyle(document.querySelector('header [inert]')).willChange), await layers()]
              await p.at(0); await p.page.waitForTimeout(700)
              const back = await look()
              const e = await p.diff(top.all, back.all)
              console.log('RESTBACK', how, scheme, w, bn, impl, 'folded: will', down[0], 'layers', down[1].length, '| back at the top: will', back.will, 'layers', back.layers.length, 'off-line', J(back.n), 'pixels off the first', e.n)
              if (scheme === 'light' && how !== 'window') console.log('LAYERS', how, w, bn, impl, 'top', J(top.layers), 'folded', J(down[1]))
            }
          }
        }
        await p.browser.close()
      }
})
// Every offset with nothing on a clock.
await go('ident', async () => {
  for (const k of [1, 1.5, 2])
    for (const w of [420, 1280]) {
      const p = await openPage(E, { deviceScaleFactor: k, viewport: { width: w, height: 700 } })
      await p.css('clock', STILL)
      const run = async (note, set) => {
        for (const [name, s] of Object.entries(set)) {
          const got = []
          for (const impl of ['prev', 'new']) {
            await p.mount({ impl, ...s, w: w - 30 })
            await p.page.waitForTimeout(120)
            const m = []
            const way = [...Array(note === 'light' ? 100 : 34).keys()].map((o) => (note === 'light' ? o : o * 3))
            for (const o of [...way, ...way.slice().reverse()]) {
              await p.at(o)
              m.push([o, await p.page.screenshot({ clip: { x: 0, y: 0, width: w, height: 230 } }), await p.page.evaluate(where)])
            }
            got.push(m)
          }
          let n = 0, out = 0, first = []
          for (let i = 0; i < got[0].length; i++) {
            if (got[0][i][1].equals(got[1][i][1])) continue
            const d = await p.diff(got[0][i][1], got[1][i][1])
            if (!d.n) continue
            n++
            const b = got[0][i][2]
            const inside = b && d.box[0] >= b.x * k - 1 && d.box[2] <= (b.x + b.width) * k + 1 && d.box[1] >= b.y * k - 1 && d.box[3] <= (b.y + b.height) * k + 1
            if (!inside) { out++; first.push([got[0][i][0], d.n, d.max, d.box]) }
          }
          console.log('IDENT', E, k, w, note, name, got[0].length, n ? `DIFFER ${n}, outside the button ${out} ${J(first.slice(0, 5))}` : 'identical')
        }
      }
      await run('light', w === 420 ? { ...LAB, ...MORE, ...NONE } : { ...LAB, two: MORE.two })
      if (w === 420) {
        const some = { kicker: LAB.kicker, bare: LAB.bare, half: LAB.half, rtl: LAB.rtl, own: LAB.own }
        await p.css('scheme', ':root{color-scheme:dark}'); await run('dark', some); await p.css('scheme')
        await p.page.emulateMedia({ reducedMotion: 'reduce' }); await run('reduced', { ...some, two: MORE.two })
        await p.page.emulateMedia({ reducedMotion: 'no-preference', media: 'print' }); await run('print', some)
        await p.page.emulateMedia({ media: 'screen' })
        if (E !== 'webkit') { await p.page.emulateMedia({ forcedColors: 'active' }); await run('forced', some) }
      }
      await p.browser.close()
    }
})
// The label's clock held still at each moment of it, down and back.
await go('clock', async () => {
  for (const k of [1, 2]) {
    const p = await openPage(E, { deviceScaleFactor: k })
    for (const [name, s] of Object.entries({ ...LAB, two: MORE.two })) {
      for (const [from, to] of [[0, 120], [0, 40], [120, 0]]) {
        const got = {}
        for (const impl of ['prev', 'new']) {
          await p.mount({ impl, ...s })
          await p.page.waitForTimeout(150)
          await p.at(from); await p.page.waitForTimeout(700)
          const n = await p.page.evaluate(async (to) => {
            await at(to)
            await frames2()
            const l = document.getAnimations().filter((a) => a instanceof CSSTransition)
            l.forEach((a) => a.pause())
            window.held = l
            return l.map((a) => a.transitionProperty + ':' + a.effect.target.tagName).sort().join(' ')
          }, to)
          const m = []
          for (let t = 0; t <= 480; t += 20) {
            const o = await p.page.evaluate(async (t) => {
              held.forEach((a) => { const e = a.effect.getComputedTiming().endTime; a.currentTime = Math.min(t, e - 0.5) })
              await frames2()
              const c = document.querySelector('header [inert]')
              return [+getComputedStyle(c).opacity, getComputedStyle(c).willChange]
            }, t)
            m.push([t, await p.page.screenshot({ clip: { x: 0, y: 0, width: 420, height: 230 } }), o, await p.page.evaluate(where)])
          }
          await p.page.evaluate(() => held.forEach((a) => { try { a.finish() } catch {} }))
          await p.page.waitForTimeout(700)
          m.push(['end', await p.page.screenshot({ clip: { x: 0, y: 0, width: 420, height: 230 } }), [], null])
          got[impl] = { n, m }
        }
        const a = got.prev, b = got.new
        const bad = []
        for (let i = 0; i < a.m.length; i++) if (!a.m[i][1].equals(b.m[i][1])) { const d = await p.diff(a.m[i][1], b.m[i][1]); if (d.n) { const q = a.m[i][3]; const inside = q && d.box[0] >= q.x * k - 1 && d.box[2] <= (q.x + q.width) * k + 1; bad.push([a.m[i][0], d.n, d.max, d.box, inside ? 'in the button' : 'OUTSIDE']) } }
        const seen = b.m.filter((x) => x[2][0] > 0 && x[2][1] !== 'auto').length
        console.log('CLOCK', E, k, name, from, '>', to, a.n === b.n ? 'same transitions' : `transitions ${a.n} / ${b.n}`, b.n.split(' ').length, 'moments', a.m.length, bad.length ? `DIFFER ${J(bad.slice(0, 6))}` : 'identical', '| title seen while it asks for the layer', seen, '| block', J([...new Set(b.m.map((x) => (x[2] ?? []).join('/')))].slice(0, 6)))
      }
    }
    await p.browser.close()
  }
})
// A real window filmed through the clock: the title's ink and where it stands, frame by frame.
await go('film', async () => {
  const W = 460, H = 130
  const grab = (a) => ['-loglevel', 'error', '-y', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', '60', ...a]
  const cells = []
  for (const [name, s, w] of [['whole subtitle', LAB.subtitle, 400], ['half subtitle', LAB.subtitle, 401], ['whole', LAB.bare, 400], ['half', LAB.bare, 401], ['half kicker', LAB.kicker, 401], ['half rtl', LAB.rtl, 401], ['half lg', LAB.lg, 401]])
    for (const impl of ['last', 'prev', 'new']) {
      const p = await openPage(E, { viewport: null }, { headless: false, args: ['--window-size=520,800', '--window-position=20,20', '--enable-lcd-text'] })
      await p.mount({ impl, win: 1, ...s, around: { inlineSize: w, marginInline: 'auto' } })
      await p.css('paint', '#content{background:#fff!important}header h1{color:#f00!important}header [inert]>*{color:#00f!important}header button,header a{background:#ddd!important;color:#ddd!important}header button *,header a *{color:#ddd!important}')
      await p.page.bringToFront()
      await p.page.evaluate(() => { const d = document.createElement('div'); d.id = 'mark'; d.style.cssText = 'position:fixed;inset:0;background:#f0f;z-index:99999'; document.body.append(d) })
      await p.page.waitForTimeout(400)
      const shot = execFileSync('ffmpeg', grab(['-video_size', '600x900', '-i', process.env.DISPLAY, '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']), { maxBuffer: 1e8 })
      let x = 1e9, y = 1e9
      for (let q = 0; q < 540000; q++) if (shot[q * 3] > 240 && shot[q * 3 + 1] < 15 && shot[q * 3 + 2] > 240) { x = Math.min(x, q % 600); y = Math.min(y, (q / 600) | 0) }
      await p.page.evaluate(() => document.getElementById('mark').remove())
      if (x > 600) throw new Error('no page on the screen')
      for (const [from, to] of [[0, 120], [120, 0]]) {
        const res = []
        for (let rep = 0; rep < (to ? 8 : 3); rep++) {
          await p.at(from); await p.page.waitForTimeout(800)
          const f = spawn('ffmpeg', grab(['-video_size', `${W}x${H}`, '-i', `${process.env.DISPLAY}+${x},${y}`, '-t', '1.4', '-pix_fmt', 'rgb24', '-f', 'rawvideo', OUT + 'f.rgb']), { stdio: 'inherit' })
          const over = new Promise((r) => f.on('exit', r))
          await new Promise((r) => setTimeout(r, 300))
          await p.at(to)
          await over
          const b = fs.readFileSync(OUT + 'f.rgb'), n = W * H * 3
          const rows = []
          for (let i = 0; i + n <= b.length; i += n) {
            let ink = 0, sx = 0, red = 0, l = 1e9, r = -1
            for (let q = 0; q < W * 64; q++) {
              const R = b[i + q * 3], G = b[i + q * 3 + 1], B = b[i + q * 3 + 2]
              const blue = B - (R + G) / 2, rd = R - (G + B) / 2
              if (blue > 24) { ink += blue; sx += blue * (q % W); l = Math.min(l, q % W); r = Math.max(r, q % W) }
              if (rd > 24) red += rd
            }
            rows.push([Math.round(ink / 100), +(sx / (ink || 1)).toFixed(2), red > 500 ? 1 : 0, l, r])
          }
          const seen = rows.filter((q) => q[0] > 20)
          const ups = rows.filter((q, i) => i && q[0] < rows[i - 1][0] - 5).length
          const full = seen.at(-1)
          const mid = seen.filter((q) => full && q[0] < full[0] * 0.95).map((q) => q[1])
          res.push(`title in ${seen.length}f of ${rows.length}, ink goes down in ${ups}f, its middle ${full ? r1(full[1]) : '-'} in the end and ${J([...new Set(mid)].slice(0, 8))} on the way, box ${full ? full.slice(3).join('-') : ''}, frames with neither ${rows.filter((q) => q[0] <= 20 && !q[2]).length} at ${J(rows.map((q, i) => (q[0] <= 20 && !q[2] ? i : -1)).filter((i) => i >= 0).slice(0, 4))} title from ${rows.findIndex((q) => q[0] > 20)}, both ${rows.filter((q) => q[0] > 20 && q[2]).length}`)
        }
        console.log('FILM', name, impl, from, '>', to, res.join(' ;; '))
      }
      await p.browser.close()
    }
})
const TR = { ...LAB, two: MORE.two, nMd: NONE.nMd, nSub: NONE.nSub }
await go('trace', async () => {
  const p = await openPage(E)
  const c = await p.ctx.newCDPSession(p.page)
  const record = async (f) => {
    const ev = [], on = (e) => ev.push(...e.value)
    c.on('Tracing.dataCollected', on)
    await c.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['blink.animations', 'devtools.timeline'] } })
    await f(); await p.page.waitForTimeout(400)
    const done = new Promise((r) => c.once('Tracing.tracingComplete', r))
    await c.send('Tracing.end'); await done
    c.off('Tracing.dataCollected', on)
    return ev.filter((e) => e.name === 'Animation')
  }
  const wheel = async (n) => { await p.page.mouse.move(200, 300); for (let i = 0; i < 14; i++) { await p.page.mouse.wheel(0, n); await p.page.waitForTimeout(30) } }
  for (const [name, s] of Object.entries(TR)) {
    const by = {}
    for (const impl of ['prev', 'new']) {
      const out = []
      const say = async (what, f) => {
        const n = {}
        for (const e of await record(f)) { const d = e.args?.data ?? {}; if ('compositeFailed' in d) { const k = `${d.compositeFailed}${d.unsupportedProperties?.length ? ' ' + d.unsupportedProperties.join('+') : ''}`; n[k] = (n[k] ?? 0) + 1 } }
        out.push(`${what} ${J(Object.fromEntries(Object.entries(n).sort()))}`)
      }
      await p.page.emulateMedia({ reducedMotion: 'no-preference' })
      await say('mounted', async () => { await p.mount({ impl, ...s }) })
      await say('down', () => wheel(12)); await say('up', () => wheel(-14)); await say('half way', () => p.at(30))
      await say('longer', () => p.page.evaluate(() => { document.getElementById('content').style.blockSize = '3000px' }))
      await say('less', () => p.page.emulateMedia({ reducedMotion: 'reduce' })); await say('more', () => p.page.emulateMedia({ reducedMotion: 'no-preference' }))
      await say('down again', () => wheel(12)); await say('up again', () => wheel(-20))
      by[impl] = out
    }
    const d = by.new.filter((x, i) => x !== by.prev[i])
    console.log('TRACE', name, 'code 8 now:', by.new.some((x) => /"8/.test(x)), d.length ? `DIFFER now ${J(d)} was ${J(by.prev.filter((x, i) => x !== by.new[i]))}` : 'same answers', J(by.new))
  }
  await p.browser.close()
})
console.log('END LAYER', E)
