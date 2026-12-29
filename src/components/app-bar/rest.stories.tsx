// @ts-nocheck
import optical from '@fontsource-variable/roboto-serif/files/roboto-serif-latin-opsz-normal.woff2'
import { useLayoutEffect, useReducer, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import AppBar from '.'
import IconButton from '../icon-button'
import Button from '../button'
export default { title: 'Navigation/Rest', parameters: { layout: 'fullscreen' } }
window.optical = optical
const I = (l) => { 'use no memo'; return <IconButton aria-label={l} key={l}><svg width="24" height="24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" /></svg></IconButton> }
const S = { subtitle: 'Supporting line' }, K = { kicker: 'Kicker words' }
const THREE = <>{I('a')}{I('b')}{I('c')}</>
const V = { page: { headline: 'Headline of the page', kicker: 'Kicker', ...S }, action: { headline: 'Headline words', ...S, trailing: <Button collapsesLabel icon={<svg width="20" height="20"><circle cx="10" cy="10" r="8" /></svg>} variant="accent">Add item</Button> }, sub: { headline: 'Headline words', ...S },  plain: { headline: 'Headline words' }, one: { headline: 'Headline words', ...S, ...K }, two: { headline: 'A headline that needs two lines', ...S }, three: { headline: 'A headline long enough to need three lines of a phone or so', ...K }, long: { headline: 'Headline of one line w', trailing: THREE }, fade: { headline: 'Headline words', collapsedHeadline: 'Short', ...K } }
// A shadow root with the page's styles, and what is in it straight in that.
function Shadow({ children }) {
  'use no memo'
  const host = useRef(null), [root, setRoot] = useState(null)
  useLayoutEffect(() => { const r = host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' }); const c = new CSSStyleSheet(); c.replaceSync(Array.from(document.styleSheets).flatMap((x) => { try { return Array.from(x.cssRules) } catch { return [] } }).map((x) => x.cssText).join('\n')); r.adoptedStyleSheets = [c]; setRoot(r) }, [])
  return <div data-host ref={host}>{root ? createPortal(children, root) : null}</div>
}
// What is in it is made in an element of its own, which is put in the page after that.
function Loose({ children }) {
  'use no memo'
  const host = useRef(null), [own] = useState(() => document.createElement('div'))
  useLayoutEffect(() => { window.wasLoose = !own.isConnected && own.querySelector('header')?.getAttribute('style')?.includes('--app-bar'); host.current.append(own) }, [])
  return <div ref={host}>{createPortal(children, own)}</div>
}
// `left` is a column in a pane, `w` its width, `panel` a panel beside it.
function Page() {
  'use no memo'
  const [, again] = useReducer((n) => n + 1, 0)
  useLayoutEffect(() => { window.put = (p) => { window.P = p; flushSync(again) } }, [])
  const p = window.P ?? { k: 'plain', left: 10 }
  const { k, left = 10, w = 380, size = 'md', dir, zoom, scale, panel, mid, key } = p
  const Bar = <div data-col style={mid ? { marginInline: 'auto', width: w } : { marginLeft: left, width: w }}>{k === 'plainpage' || k === 'sticky' ? <header key={key} style={{ background: '#fafafa', boxSizing: 'border-box', height: 170, paddingTop: 60, ...(k === 'sticky' ? { position: 'sticky', top: -100, zIndex: 1 } : {}) }}><p style={{ font: '14px/20px sans-serif', margin: 0 }}>Kicker words</p><h1 style={{ font: "400 36px/44px 'Roboto Serif Variable', serif", margin: 0 }}>Headline words</h1></header> : <AppBar key={key} leading={I('Back')} pinned size={size} trailing={I('More')} {...V[k]} />}<div style={{ height: 2000 }}><p data-text style={{ font: '16px/24px sans-serif', margin: '12px 0' }}>Plain words of the page</p><svg data-ring width="24" height="24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" /></svg></div></div>
  if (p.lay) { // A column in the middle of a holder, with a panel after it, in the window or in a pane.
    let Col = <div data-col style={{ marginInline: p.start ? 0 : 'auto', width: w }}><AppBar leading={I('Back')} pinned size={size} trailing={I('More')} {...V[k]} /><div data-body style={{ height: p.body ?? 2000 }} /></div>
    for (let i = 0; i < (p.deep ?? 0); i++) Col = <div>{Col}</div>
    if (p.lay === 'shadow') return <div key={key}><Shadow>{p.block ? <div>{Col}</div> : Col}</Shadow></div>
    if (p.lay === 'loose') return <div key={key}><div data-hold><Loose>{Col}</Loose></div></div>
    const Row = <div style={{ display: 'flex' }}><div data-hold style={{ flex: 1, minWidth: 0, marginInlineEnd: p.margin, paddingInlineEnd: p.pad }}>{Col}</div>{p.panel ? <div data-panel style={{ flex: 'none', width: p.panel }} /> : null}</div>
    if (p.lay === 'window') return <div dir={dir} key={key}>{Row}</div>
    if (p.lay === 'pane') return <div dir={dir} key={key}><div data-page style={{ height: 400, overflowY: 'auto' }}>{Row}</div></div>
    return <div dir={dir} key={key}><div data-page style={{ height: 400, marginInline: 'auto', overflowY: 'auto', width: 480 }}>{Col}</div><div style={{ height: p.outer ?? 0 }} /></div>
  }
  if (p.flow) { // A page that grows and shrinks, in the window or in a pane, with a column in the middle.
    const Col = <div data-col style={{ marginInline: 'auto', width: w }}><AppBar key={key} leading={I('Back')} pinned size={size} trailing={I('More')} {...V[k]} /><div style={{ height: p.body }} /></div>
    return <div dir={dir}>{p.flow === 'window' ? Col : <div data-page style={{ height: 400, overflowY: 'auto', scrollbarGutter: p.gutter }}>{Col}</div>}</div>
  }
  return <div dir={dir} style={{ height: 420, width: 520, display: 'flex' }}>{panel ? <div style={{ flex: 'none', width: panel }} /> : null}<div data-page style={{ flex: 1, minWidth: 0, height: 400, overflowY: 'auto', overflowX: 'hidden', zoom, transform: scale ? `scale(${scale})` : undefined, transformOrigin: '0 0' }}>{Bar}</div></div>
}
export const All = { render: () => <Page /> }
