import type { CSSProperties } from 'react'

import { act, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { AppBarProps } from '.'

import AppBar from '.'
import IconButton from '../icon-button'

// A following bar on a page that is made too short to scroll. Its own file,
// since it runs in Firefox as well as in Chromium: what an animation leaves on
// a page with nowhere to scroll is the browser's own answer, and Firefox's is
// the one that left the headline all but gone.

const PANE = {
  blockSize: '400px',
  inlineSize: '390px',
  overflowY: 'auto',
} satisfies CSSProperties
const LONG = { blockSize: '2000px' } satisfies CSSProperties
const SHORT = { blockSize: '20px' } satisfies CSSProperties

const BACK = <IconButton aria-label="Back" />

// Each way a headline leaves: it travels, over one line or two, or fades.
const BARS = {
  'a headline of one line': { headline: 'Headline', size: 'md' },
  'a headline of two lines': {
    headline: 'A headline that needs two lines',
    size: 'lg',
  },
  'a short headline of its own': {
    collapsedHeadline: 'Short',
    headline: 'Headline',
    kicker: 'Kicker',
    size: 'lg',
    subtitle: 'Supporting line',
  },
} satisfies Record<string, AppBarProps>

type PageProps = { bar: AppBarProps; body: CSSProperties; page: CSSProperties }

function opacityOf(element: Element | null, pseudo?: string) {
  if (element === null) {
    throw new Error('expected the bar to draw its headline twice')
  }
  return Number(getComputedStyle(element, pseudo).opacity)
}

function open(bar: AppBarProps, page: CSSProperties) {
  const view = render(<Page bar={bar} body={LONG} page={page} />)
  const header = view.getByRole('banner')
  const pane = view.getByTestId('page')
  const heading = view.getByRole('heading')
  const scroller =
    page === PANE ? pane : (document.scrollingElement ?? document.body)
  return {
    drawn: () => ({
      headline: opacityOf(heading),
      kicker: opacityOf(heading.previousElementSibling ?? heading),
      moved: getComputedStyle(heading).transform,
      rule: opacityOf(header, '::after'),
      title: opacityOf(header.querySelector('[inert] > div')),
      top: scroller.scrollTop,
    }),
    resize: (body: CSSProperties) => {
      view.rerender(<Page bar={bar} body={body} page={page} />)
    },
    scroller,
  }
}

function Page({ bar, body, page }: PageProps) {
  return (
    <div data-testid="page" style={page}>
      <AppBar leading={BACK} pinned {...bar} />
      <div style={body} />
    </div>
  )
}

/** Waits as long as a change of the page takes to be drawn, and to settle. */
async function settled() {
  await act(
    async () =>
      new Promise<void>((resolve) => {
        let left = 8
        const next = () => {
          left--
          if (left === 0) {
            resolve()
          } else {
            requestAnimationFrame(next)
          }
        }
        requestAnimationFrame(next)
      }),
  )
}

const WHOLE = {
  headline: 1,
  kicker: 1,
  moved: 'none',
  rule: 0,
  title: 0,
  top: 0,
}

describe.each(Object.entries(BARS))(
  'AppBar on a page made too short to scroll, with %s',
  (_, bar) => {
    // Read or not right after the change, which has the browser lay the page
    // out, and clamp its scroll, before the next frame or in it.
    describe.each([
      ['a pane', PANE, false],
      ['a pane that is read', PANE, true],
      ['the window', {}, false],
      ['the window that is read', {}, true],
    ])('in %s', (_name, page, reads) => {
      it.each([20, 45, 70, 100, 140])('rests whole from %i', async (offset) => {
        const { drawn, resize, scroller } = open(bar, page)
        await settled()
        scroller.scrollTop = offset
        await settled()
        expect(scroller.scrollTop).toBe(offset)

        resize(SHORT)
        if (reads) {
          scroller.getBoundingClientRect()
        }
        await settled()
        expect(drawn()).toEqual(WHOLE)
      })
    })

    it('hands over again once the page is long', async () => {
      const { drawn, resize, scroller } = open(bar, PANE)
      scroller.scrollTop = 200
      await settled()
      const gone = drawn()
      expect(gone).toMatchObject({ headline: 0, title: 1, top: 200 })

      resize(SHORT)
      await settled()
      resize(LONG)
      await settled()
      expect(drawn()).toMatchObject({ headline: 1, title: 0, top: 0 })
      scroller.scrollTop = 200
      await settled()
      expect(drawn()).toEqual(gone)
    })
  },
)
