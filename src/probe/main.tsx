/* oxlint-disable */
// @ts-nocheck
import { loadMessages, LOCALES } from '../i18n/catalog'
import '../../.storybook/fonts'
import optical from '@fontsource-variable/roboto-serif/files/roboto-serif-latin-opsz-normal.woff2'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import New from '../components/app-bar'
import Old from '../components/app-bar-main'
import Last from '../components/app-bar-last'
import Calm from '../components/app-bar-calm'
import Prev from '../components/app-bar-prev'
import Button from '../components/button'
import IconButton from '../components/icon-button'
import Link from '../components/link'
const of = new FontFace('Optical Serif', `url(${optical}) format('woff2')`, {
  weight: '100 900',
})
document.fonts.add(of)
void of.load()
const D = ({ w = 12, h = 12, s = {} }: any) => (
  <svg height={24} width={24} viewBox="0 0 24 24">
    <path d="M4 12h16M12 4v16" stroke="currentColor" strokeWidth="2" />
  </svg>
)
const M = { display: 'inline-block' } as const
const N: Record<string, any> = {
  back: (
    <IconButton aria-label="Back">
      <D />
    </IconButton>
  ),
  more: (
    <IconButton aria-label="More">
      <D />
    </IconButton>
  ),
  three: (
    <>
      <IconButton aria-label="A">
        <D />
      </IconButton>
      <IconButton aria-label="B">
        <D />
      </IconButton>
      <IconButton aria-label="C">
        <D />
      </IconButton>
    </>
  ),
  add: (
    <Button collapsesLabel icon={<D />} variant="accent">
      Add item
    </Button>
  ),
  addTwo: (
    <>
      <Button collapsesLabel href="#a" icon={<D />} variant="accent">
        Add item
      </Button>
      <IconButton aria-label="A">
        <D />
      </IconButton>
      <IconButton aria-label="B">
        <D />
      </IconButton>
    </>
  ),
  wide: <div style={{ inlineSize: 200, blockSize: 40, background: '#8a8' }} />,
  wide130: (
    <div style={{ inlineSize: 130, blockSize: 40, background: '#8a8' }} />
  ),
  wide160: (
    <div style={{ inlineSize: 160, blockSize: 40, background: '#8a8' }} />
  ),
  tall80: <div style={{ inlineSize: 40, blockSize: 80, background: '#8a8' }} />,
  tall120: (
    <div style={{ inlineSize: 40, blockSize: 120, background: '#8a8' }} />
  ),
  tall160: (
    <div style={{ inlineSize: 40, blockSize: 160, background: '#8a8' }} />
  ),
  parent: <Link href="#p">Parent</Link>,
  menu: (
    <span style={{ position: 'relative' }}>
      Kicker
      <span
        id="menu"
        style={{
          position: 'absolute',
          insetBlockStart: '100%',
          insetInlineStart: 0,
          inlineSize: 150,
          blockSize: 200,
          background: 'gold',
        }}
      >
        menu
      </span>
    </span>
  ),
  icon: (
    <>
      <svg id="ic" height={28} width={28} viewBox="0 0 28 28">
        <rect width="28" height="28" fill="crimson" />
      </svg>{' '}
      Item name
    </>
  ),
  colored: (
    <>
      A <span style={{ color: 'crimson' }}>headline of </span>
      <a href="#x">more than</a> <b style={{ color: 'seagreen' }}>one line</b>
    </>
  ),
  gradient: (
    <span
      style={{
        backgroundImage: 'linear-gradient(90deg, crimson, royalblue)',
        backgroundClip: 'text',
        color: 'transparent',
      }}
    >
      A headline of more than one line
    </span>
  ),
  iconlong: (
    <>
      <svg height={28} width={28} viewBox="0 0 28 28">
        <rect width="28" height="28" fill="crimson" />
      </svg>{' '}
      A headline of one line{' '}
      <svg height={28} width={28} viewBox="0 0 28 28">
        <rect width="28" height="28" fill="royalblue" />
      </svg>
    </>
  ),
  bigicon: (
    <>
      A headline of one{' '}
      <svg
        height={64}
        width={64}
        viewBox="0 0 28 28"
        style={{ marginBlock: -20, verticalAlign: 'middle' }}
      >
        <rect width="28" height="28" fill="crimson" />
      </svg>{' '}
      line
    </>
  ),
  chip: (
    <>
      A headline of{' '}
      <span
        style={{
          background: 'gold',
          borderRadius: 8,
          paddingInline: 8,
          paddingBlock: 4,
        }}
      >
        more than one
      </span>
    </>
  ),
  shadow: (
    <span style={{ textShadow: '0 6px 0 crimson' }}>
      A headline of more than one line
    </span>
  ),
  em: (
    <>
      <svg height="1em" width="1em" viewBox="0 0 28 28">
        <rect width="28" height="28" fill="crimson" />
      </svg>{' '}
      Item name
    </>
  ),
  link: <a href="#x">Item</a>,
}
for (const k of [14, 18, 20, 22, 24, 26, 28, 30, 32])
  N[`icon${k}`] = (
    <>
      <svg height={k} width={k} viewBox="0 0 28 28">
        <rect width="28" height="28" fill="crimson" />
      </svg>{' '}
      Item name
    </>
  )
N.low = (
  <>
    Item <b style={{ position: 'relative', top: 12 }}>one</b>
  </>
)
N.padded = (
  <span style={{ background: 'gold', paddingBlock: 8 }}>
    A headline of more than one line
  </span>
)
N.boldlong = (
  <>
    A <b>headline</b> of <em>more</em> than one line
  </>
)
N.clipicon = (
  <>
    <svg
      height={48}
      width={48}
      viewBox="0 0 28 28"
      style={{ marginBlock: -12, verticalAlign: '-14px' }}
    >
      <rect width="28" height="28" fill="crimson" />
    </svg>{' '}
    Item name
  </>
)
N.kickericon = (
  <>
    <svg height={16} width={16} viewBox="0 0 28 28">
      <rect width="28" height="28" fill="crimson" />
    </svg>{' '}
    Kicker of words
  </>
)
N.kickerflex = (
  <span style={{ alignItems: 'center', display: 'inline-flex', gap: 4 }}>
    <svg height={16} width={16} viewBox="0 0 28 28">
      <rect width="28" height="28" fill="crimson" />
    </svg>
    Kicker of words
  </span>
)
const n = (v: any) => (typeof v === 'string' && v in N ? N[v] : v)
const mark = (v: any) => (
  <>
    <i data-mark="start" style={M} />
    {n(v)}
    <i data-mark="end" style={M} />
  </>
)
const root = createRoot(document.getElementById('root')!)
// A plain sticky header, for what the browser does by itself.
const Plain = ({ headline, kicker, subtitle, size }: any) => (
  <header style={{ position: 'sticky', top: 0, background: '#f5f4ef', color: '#222', padding: 16, boxSizing: 'border-box', zIndex: 2, font: '14px/20px Roboto, sans-serif' }}>
    <div inert />
    {kicker ? <div>{kicker}</div> : null}
    <h1 style={{ font: `400 ${size === 'lg' ? 36 : 28}px/44px Roboto, sans-serif`, margin: 0 }}>{headline}</h1>
    {subtitle ? <p style={{ margin: 0 }}>{subtitle}</p> : null}
  </header>
)
function P({
  col,
  deep = 0,
  panel,
  impl = 'new',
  props = {},
  w = 390,
  h = 400,
  body = 2000,
  dir,
  around,
  win,
  before = 0,
  scroller = {},
}: any) {
  const Bar: any =
    impl === 'new' ? New : impl === 'calm' ? Calm : impl === 'plain' ? Plain : impl === 'last' ? Last : impl === 'prev' ? Prev : Old
  const p: any = {
    leading: N.back,
    pinned: true,
    size: 'md',
    trailing: N.more,
    headline: 'Headline',
    ...props,
  }
  for (const k of ['leading', 'trailing', 'kicker', 'subtitle'])
    if (p[k] != null) p[k] = n(p[k])
    else delete p[k]
  p.headline = p.raw ? n(p.headline) : mark(p.headline)
  delete p.raw
  const bare = (
    <>
      {before ? (
        <div style={{ blockSize: before, background: '#ddd' }} />
      ) : null}
      <Bar {...p} />
      <div
        id="content"
        style={{
          blockSize: body,
          background: 'repeating-linear-gradient(#eef 0 20px,#fff 20px 40px)',
        }}
      />
    </>
  )
  let inCol: any = col ? <div id="col" style={col}>{bare}</div> : bare
  for (let i = 0; i < deep; i++) inCol = <div>{inCol}</div>
  const content = panel ? (
    <div id="flex" style={{ display: 'flex' }}>
      {panel.side === 'before' ? <div id="panel" style={{ flex: 'none', inlineSize: panel.size, blockSize: 100, background: '#cdf' }} /> : null}
      <div id="rest" style={{ flex: 1, minInlineSize: 0 }}>{inCol}</div>
      {panel.side === 'after' ? <div id="panel" style={{ flex: 'none', inlineSize: panel.size, blockSize: 100, background: '#cdf' }} /> : null}
    </div>
  ) : inCol
  return (
    <div dir={dir} id="around" style={around}>
      {win ? (
        content
      ) : (
        <div
          id="scroller"
          style={{
            blockSize: h,
            inlineSize: w,
            overflowY: 'auto',
            ...scroller,
          }}
        >
          {content}
        </div>
      )}
    </div>
  )
}
;(window as any).mount = (spec: any) => {
  flushSync(() => root.render(null))
  flushSync(() =>
    root.render(
      Array.isArray(spec) ? (
        spec.map((s, i) => <P key={i} {...s} />)
      ) : (
        <P {...spec} />
      ),
    ),
  )
}
;(window as any).mountIn = (host: Element, spec: any) => {
  const shadow = host.attachShadow({ mode: 'open' })
  for (const e of document.querySelectorAll('style')) shadow.append(e.cloneNode(true))
  const at = document.createElement('div')
  shadow.append(at)
  const r = createRoot(spec.direct ? (shadow as any) : at)
  flushSync(() => r.render(<P {...spec} />))
  ;(window as any).shadowed = { root: r, shadow }
}
;(window as any).mountDetached = (spec: any) => {
  const held = document.createElement('div')
  const r = createRoot(held)
  flushSync(() => r.render(<P {...spec} />))
  ;(window as any).detached = { held, root: r }
}
;(window as any).mountBeside = (spec: any) => {
  const held = document.createElement('div')
  held.id = 'outer'
  document.body.append(held)
  const r = createRoot(held)
  flushSync(() => r.render(<P {...spec} />))
  ;(window as any).detached = { held, root: r }
}
;(window as any).unmount = () => flushSync(() => root.render(null))
;(window as any).update = (spec: any) =>
  flushSync(() => root.render(<P {...spec} />))
await Promise.all(LOCALES.map(loadMessages))
await document.fonts.ready
const css = await (await fetch('/virtual:stylex.css?t=' + Date.now())).text()
const st = document.createElement('style')
st.textContent = css
document.head.append(st)
;(window as any).ready = css.length
