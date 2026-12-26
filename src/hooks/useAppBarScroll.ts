'use client'

import type { RefObject, UIEvent } from 'react'

import { useState } from 'react'

/**
 * The small bar's height in pixels, which is what a flexible bar collapses
 * to. AppBar draws its small height from this, so the hook's arithmetic and
 * the bar it measures cannot disagree.
 */
const COLLAPSED_BLOCK_SIZE = 56

/**
 * What AppBar puts on a bar that follows its scroller by itself, which is
 * how the hook knows to leave it to.
 */
const FOLLOWS_SCROLL = 'data-follows-scroll'

// The refs this hook has handed out. `collapsed` is false from a hook that has
// seen no scroll and from an app that wants its bar held open, and only the
// second keeps a pinned bar from following: the ref is what tells them apart.
const HOOK_REFS = new WeakSet()

type AppBarScroll = {
  /**
   * For the bar's `collapsed`. It stays `false` for a bar `pinned` inside the
   * element that scrolls, which follows the scroll itself.
   */
  collapsed: boolean
  /** For the `onScroll` of the element that scrolls. */
  onScroll: (event: UIEvent<HTMLElement>) => void
  /**
   * For the bar's `ref`. The bar's height is what tells the hook how much
   * room collapsing gives back, so without it every page counts as long
   * enough to collapse on.
   */
  ref: RefObject<HTMLElement | null>
  /** For the bar's `scrolled`. */
  scrolled: boolean
}

type AppBarScrollOptions = {
  /**
   * How far the page scrolls, in pixels, before the bar collapses. It
   * expands again once the page is scrolled back to this offset or less. A
   * bar following the scroll itself collapses with it, and has no threshold.
   * @default 0
   */
  collapseAfter?: number
}

function createHookRef(): RefObject<HTMLElement | null> {
  const ref = { current: null }
  HOOK_REFS.add(ref)
  return ref
}

/**
 * Derives an `AppBar`'s `scrolled` and `collapsed` from the element its page
 * scrolls in, for a bar beside that element rather than inside it. Pass `ref`
 * to the bar and `onScroll` to that element, and hand the bar the two states.
 *
 * ```tsx
 * const { collapsed, onScroll, ref, scrolled } = useAppBarScroll()
 *
 * <AppBar collapsed={collapsed} ref={ref} scrolled={scrolled} size="lg" />
 * <div onScroll={onScroll}>…</div>
 * ```
 *
 * A bar inside the element that scrolls needs none of it: `pinned` alone has
 * it follow the scroll. Given to such a bar anyway, with its `ref`, the hook
 * leaves `collapsed` at `false` and the bar still follows.
 *
 * It collapses the bar only on a page long enough to stay collapsed.
 * Collapsing gives the scroller the height the bar loses, and a page that
 * overflows by less than that plus `collapseAfter` cannot scroll that far any
 * more: the browser pulls the offset back inside the shorter range, below
 * `collapseAfter`, the bar expands, and the two take turns on every scroll
 * event. On such a page the bar stays expanded, which is also all there is
 * room for.
 */
function useAppBarScroll({
  collapseAfter = 0,
}: AppBarScrollOptions = {}): AppBarScroll {
  const [ref] = useState(createHookRef)
  const [collapsed, setCollapsed] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  const onScroll = (event: UIEvent<HTMLElement>) => {
    const { clientHeight, scrollHeight, scrollTop } = event.currentTarget

    setScrolled(scrollTop > 0)
    const bar = ref.current
    if (
      bar?.hasAttribute(FOLLOWS_SCROLL) &&
      event.currentTarget.contains(bar)
    ) {
      return
    }
    if (scrollTop <= collapseAfter) {
      setCollapsed(false)
    } else if (!collapsed) {
      const givesBack = Math.max(
        0,
        (bar?.offsetHeight ?? COLLAPSED_BLOCK_SIZE) - COLLAPSED_BLOCK_SIZE,
      )
      setCollapsed(scrollHeight - clientHeight - givesBack > collapseAfter)
    }
  }

  return { collapsed, onScroll, ref, scrolled }
}

/**
 * Whether `ref` is one a `useAppBarScroll` handed out. A hook only in name:
 * the React Compiler takes what a component hands a plain function to be
 * changed by it, and then keeps nothing the component draws from render to
 * render.
 */
function useIsHookRef(ref: unknown) {
  return typeof ref === 'object' && ref !== null && HOOK_REFS.has(ref)
}

export type { AppBarScroll, AppBarScrollOptions }
export { COLLAPSED_BLOCK_SIZE, FOLLOWS_SCROLL, useAppBarScroll, useIsHookRef }
