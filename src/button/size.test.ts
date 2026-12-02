import { afterEach, describe, expect, it, vi } from 'vitest'

import { drawnSize, isDevelopment } from './size'

// The deprecated sizes warn in development. Plain Vite and webpack 5 give a
// browser page no `process` global and replace the text `process.env.NODE_ENV`
// instead, so the warning has to fire on a page with no `process` at all: a
// `typeof process` guard once read `undefined` there and kept it silent in
// every real app, while the suites, whose runner defines a `process`, passed.
//
// The suites run under the same replacement, which `vite.config.ts` names in
// its `define`, so taking the global away here is the page a consumer's Vite
// build serves. The other half, a page no bundler rewrote, is the `catch` in
// `isDevelopment`; no test reaches it, since every page this repository
// serves goes through Vite and has the text replaced before it runs.
describe('the deprecated-size warning', () => {
  const holder = globalThis as { process?: unknown }
  const original = holder.process

  afterEach(() => {
    holder.process = original
    vi.restoreAllMocks()
  })

  it('reads a page with no process global as development', () => {
    delete holder.process

    expect(typeof holder.process).toBe('undefined')
    expect(isDevelopment()).toBe(true)
  })

  it('warns on a page with no process global', () => {
    delete holder.process
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(drawnSize('xl', 'NoProcessProbe')).toBe('lg')
    expect(warn).toHaveBeenCalledOnce()
    expect(warn.mock.calls.flat().join(' ')).toContain(
      'NoProcessProbe\'s size="xl" is deprecated',
    )
  })

  it('warns once per component and size', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    drawnSize('xxl', 'OnceProbe')
    drawnSize('xxl', 'OnceProbe')

    expect(warn).toHaveBeenCalledOnce()
  })

  it('draws a size Kanso keeps without a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(drawnSize('md', 'KeptProbe')).toBe('md')
    expect(warn).not.toHaveBeenCalled()
  })
})
