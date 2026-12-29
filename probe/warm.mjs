/* oxlint-disable */
import { openPage } from './lib.mjs'
const p = await openPage(process.argv[2])
await p.page.waitForTimeout(8000)
await p.browser.close()
const q = await openPage(process.argv[2])
await q.mount({})
console.log(q.browser.version(), JSON.stringify(await q.vars()))
await q.browser.close()
