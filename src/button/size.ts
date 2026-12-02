// The sizes the actions family draws, and the ones it accepts but no longer
// draws. Kanso keeps Material Design's expressive scale for buttons but not
// its oversized end: a button, an icon button or a FAB stops at Kanso's
// largest control, 56px. Button's and IconButton's `xl` and `xxl` — 96px and
// 136px once — still compile and render, at `lg`, and so do the FAB's `lg`
// and `xl`, at its one 56px size. Each warns once in development, so a call
// site learns of it before a later breaking release removes them.

// Declared here rather than taken from @types/node, which the library's own
// sources do not load. Bundlers replace the text `process.env.NODE_ENV` with
// its value, and that is the only way most browser pages reach it: plain Vite
// and webpack 5 define no `process` global, so a `typeof process` guard read
// `undefined` there and kept the warning from ever firing in a real app.
declare const process: { env: Record<string, string | undefined> }

/** A size as a component may be given it, deprecated steps included. */
type ActionSize = 'lg' | 'md' | 'xl' | 'xs' | 'xxl'

/** A size a component draws: Kanso's 32px, 40px and 56px. */
type DrawnSize = 'lg' | 'md' | 'xs'

const warned = new Set<string>()

/**
 * The size a component draws for the one it was given: itself, or `lg` for
 * the deprecated `xl` and `xxl`, which it warns about.
 */
function drawnSize(size: ActionSize, component: string): DrawnSize {
  if (size !== 'xl' && size !== 'xxl') {
    return size
  }
  warnDeprecatedSize(component, size, 'lg')
  return 'lg'
}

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
 * Warns, once per component and size in development, that `size` is
 * deprecated and renders at `drawn`.
 */
function warnDeprecatedSize(component: string, size: string, drawn: string) {
  const key = `${component}:${size}`
  if (isDevelopment() && !warned.has(key)) {
    warned.add(key)
    console.warn(
      `kanso-ui: ${component}'s size="${size}" is deprecated and renders at size="${drawn}", Kanso's largest. Use size="${drawn}"; "${size}" will be removed in a later breaking release.`,
    )
  }
}

export type { ActionSize, DrawnSize }
export { drawnSize, isDevelopment, warnDeprecatedSize }
