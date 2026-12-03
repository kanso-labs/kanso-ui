// The sizes the actions family draws, and the ones it accepts but no longer
// draws. Kanso keeps Material Design's expressive scale for buttons but not
// its oversized end: a button, an icon button or a FAB stops at Kanso's
// largest control, 56px. Button's and IconButton's `xl` and `xxl` — 96px and
// 136px once — still compile and render, at `lg`, and so do the FAB's `lg`
// and `xl`, at its one 56px size. Each warns once in development, so a call
// site learns of it before a later breaking release removes them.

import { isDevelopment } from '../deprecation'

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
