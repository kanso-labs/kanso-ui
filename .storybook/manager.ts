import { addons } from 'storybook/manager-api'
import { create } from 'storybook/theming'

// The library's name in words, with its maker under it, as Kanso Labs' brand
// guidelines, at https://design.kansolabs.org/brand, sign a product: "Kanso
// UI", then "by Kanso Labs". No logo image,
// since the Kanso Labs logo would hide the name, and the leaf goes beside no
// name but the company's. Storybook renders `brandTitle` as HTML when
// `brandImage` is null. The manager follows the visitor's scheme as
// Storybook's default theme does, read once as it loads.
const NAME = 'Kanso UI'
const dark = window.matchMedia('(prefers-color-scheme: dark)').matches

addons.setConfig({
  theme: create({
    base: dark ? 'dark' : 'light',
    brandImage: null,
    brandTarget: '_self',
    brandTitle: `<span style="display:flex;flex-direction:column;gap:2px;line-height:1.2"><span style="font-size:16px;font-weight:700">${NAME}</span><span style="font-size:12px;font-weight:400;opacity:0.72">by Kanso Labs</span></span>`,
    brandUrl: 'https://kansolabs.org',
  }),
})

// The page title. Storybook ends every title it sets with its own name,
// "<component> - <story> ⋅ Storybook", and the built page's with
// "- Storybook", so each one is rewritten to end with the library's instead:
// "<component> - <story> · Kanso UI". A docs page, whose component and
// story share a name, gives it once.
function retitle() {
  const title = document.title
  if (!title.endsWith('Storybook')) return
  let page = title.replace(/\s*[⋅-]?\s*Storybook$/, '')
  const pair = /^(.+) - (.+)$/.exec(page)
  if (pair && pair[1].toLowerCase() === pair[2].toLowerCase()) page = pair[1]
  document.title = page && page !== NAME ? `${page} · ${NAME}` : NAME
}

retitle()
new MutationObserver(retitle).observe(document.head, {
  characterData: true,
  childList: true,
  subtree: true,
})
