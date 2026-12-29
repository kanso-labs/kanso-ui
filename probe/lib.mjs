import playwright from 'playwright'
export const pw = playwright
export const launch = (name) => pw[name].launch({ headless: false, ...(name === 'firefox' && { firefoxUserPrefs: { 'ui.useOverlayScrollbars': 0, 'widget.gtk.overlay-scrollbars.enabled': false, 'widget.non-native-theme.enabled': true, 'widget.non-native-theme.scrollbar.size.override': 15 } }) })
export const story = 'http://localhost:6006/iframe.html?viewMode=story&id=navigation-rest--all&globals=theme:light'
export const frames = (p, n = 4) => p.evaluate(async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }, n)
export const load = async (ctx, P, css = '') => { const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)))
  await p.addInitScript(([P, css]) => { window.P = P; window.reads = 0; const f = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { if (this.localName === 'h1') window.reads++; return f.call(this) }
    const add = () => { const s = document.createElement('style'); s.textContent = `*{transition:none!important}${css}`; document.documentElement.append(s) }; if (document.documentElement) add(); else new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); add() } }).observe(document, { childList: true }) }, [P, css])
  await p.goto(story); await p.waitForSelector('header h1', { timeout: 90000 }); await p.evaluate(() => document.fonts.ready.then(() => 0)); await p.waitForTimeout(700); return p }
export const put = async (p, q) => { await p.evaluate((q) => { window.put(q) }, q); await frames(p, 5) }
export const go = async (p, o) => { await p.evaluate((o) => { const e = document.querySelector('[data-page]') ?? document.scrollingElement; e.scrollTop = o }, o); await frames(p) }
export const state = (p) => p.evaluate(() => { const e = document.querySelector('[data-page]') ?? document.documentElement, h = document.querySelector('header h1'), r = document.createRange(); r.selectNodeContents(h); const b = r.getBoundingClientRect(); return { bar: (e.localName === 'html' ? innerWidth : e.offsetWidth) - e.clientWidth, left: h.closest('header').getBoundingClientRect().left, moves: getComputedStyle(h).animationName.split(', ').filter((n) => n !== 'none').length, reads: window.reads, words: [b.left, b.top, b.right, b.bottom] } })
