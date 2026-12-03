// What a family moving to Kanso keeps working after Kanso drops it: the prop
// or the value still compiles and still draws something sensible, and a
// development build says so once, so a call site learns of it before a later
// breaking release removes it. The actions family's sizes warn through
// src/button/size.ts, which reads `isDevelopment` from here; the selection
// family's props warn through `warnDeprecated`.

// Declared here rather than taken from @types/node, which the library's own
// sources do not load. Bundlers replace the text `process.env.NODE_ENV` with
// its value, and that is the only way most browser pages reach it: plain Vite
// and webpack 5 define no `process` global, so a `typeof process` guard read
// `undefined` there and kept the warning from ever firing in a real app.
declare const process: { env: Record<string, string | undefined> }

const warned = new Set<string>()

/**
 * Whether the page is a development build. The expression is read bare, for
 * a bundler to replace, and a page that no bundler rewrote and that has no
 * `process` throws a `ReferenceError` instead, which counts as production:
 * such a page has no build to tell it otherwise, and a warning there is noise
 * rather than a call site's own development build.
 */
function isDevelopment() {
  try {
    return process.env.NODE_ENV !== 'production'
  } catch {
    return false
  }
}

/**
 * Warns, once per component and prop in development, that `prop` is
 * deprecated, with `advice` on what to write instead.
 */
function warnDeprecated(component: string, prop: string, advice: string) {
  const key = `${component}:${prop}`
  if (isDevelopment() && !warned.has(key)) {
    warned.add(key)
    console.warn(
      `kanso-ui: ${component}'s ${prop} is deprecated. ${advice}; it will be removed in a later breaking release.`,
    )
  }
}

export { isDevelopment, warnDeprecated }
