import { fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Button from '../components/button'
import { RIPPLE_FADE_OUT_MS, RIPPLE_SHOWN } from '../styles/ripple'
import { motionDurationMs } from '../tokens/values'
import { useRipple } from './useRipple'
import {
  advance,
  firePointer,
  installFakeAnimate,
  isPressed,
  MINIMUM_PRESS_MS,
  surfaceOf,
} from './useRipple.testing'

// Sized so the ripple has somewhere to grow, and positioned, as the hook asks
// of its host. Hoisted so it is one object rather than a new one per render.
const HOST_STYLE = {
  height: '40px',
  position: 'relative',
  width: '100px',
} as const

/** A host that ends its press on its click, as a button does. */
function ClickHost() {
  const ripple = useRipple<HTMLDivElement>()

  return (
    <div data-testid="host" style={HOST_STYLE} {...ripple.handlers}>
      {ripple.surface}
    </div>
  )
}

// Smaller than its host and away from the host's middle, as a navigation
// destination's indicator sits inside the destination.
const PART_STYLE = {
  height: '24px',
  left: '60px',
  position: 'absolute',
  top: '8px',
  width: '32px',
} as const

/** A host drawing its ripple in a part of itself, `part`. */
function PartHost({ hidden = false }: { hidden?: boolean }) {
  const ripple = useRipple<HTMLDivElement>()

  return (
    <div data-testid="host" style={HOST_STYLE} {...ripple.handlers}>
      <span data-testid="part" hidden={hidden} style={PART_STYLE}>
        {ripple.surface}
      </span>
    </div>
  )
}

/** Presses `button` with a mouse, which is what starts the growth. */
function press(button: Element) {
  const rect = button.getBoundingClientRect()

  button.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      buttons: 1,
      cancelable: true,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'mouse',
    }),
  )
}

/**
 * Stands in for `element.animate`, recording the options every call is given
 * and the transforms it moves between.
 *
 * The growth animation is the one piece of motion in the library that no
 * `@media (prefers-reduced-motion: reduce)` branch can reach, since it is a
 * Web Animations call rather than a rule — so what a test can read is the
 * duration the hook asks for, which is what this captures.
 */
function recordAnimations() {
  // Captured as a descriptor rather than as a bare method reference, so the
  // native implementation is restored exactly as it was found.
  const native = Object.getOwnPropertyDescriptor(Element.prototype, 'animate')!
  const durations: number[] = []
  const transforms: string[][] = []

  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value(keyframes: { transform: string[] }, options: { duration: number }) {
      durations.push(options.duration)
      transforms.push(keyframes.transform)
      return { cancel() {}, currentTime: 0 }
    },
    writable: true,
  })

  return {
    durations,
    restore() {
      Object.defineProperty(Element.prototype, 'animate', native)
    },
    transforms,
  }
}

/** A host that ends its press on the release, as a collection row does. */
function ReleaseHost() {
  const ripple = useRipple<HTMLDivElement>(true, {}, true)

  return (
    <div data-testid="host" style={HOST_STYLE} {...ripple.handlers}>
      {ripple.surface}
    </div>
  )
}

/**
 * Answers the reduced-motion query with `matches`, and every other query the
 * way the page would.
 *
 * A stub rather than Chromium's own emulation: `Emulation.setEmulatedMedia` is
 * a page-level command and Vitest runs every file as an iframe inside one
 * shared page, so two files driving it write one setting. The hook reads the
 * query through `window.matchMedia` and nothing else, which makes this the
 * whole of what it sees.
 */
function stubMatchMedia(matches: boolean) {
  const native = window.matchMedia.bind(window)

  vi.spyOn(window, 'matchMedia').mockImplementation((query) => {
    // The real list, with its one answer redefined, rather than an object
    // shaped like one: a stand-in would have to claim to be a MediaQueryList
    // while carrying none of its members, and the list is built per call so
    // nothing else ever sees this one.
    const list = native(query)

    if (query.includes('prefers-reduced-motion')) {
      Object.defineProperty(list, 'matches', {
        configurable: true,
        value: matches,
      })
    }

    return list
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("the ripple's growth, which is driven rather than declared", () => {
  it('grows over the motion scale for a reader who asked for nothing', () => {
    stubMatchMedia(false)
    const animate = recordAnimations()

    try {
      const view = render(<Button>Label</Button>)
      press(view.getByRole('button'))

      expect(animate.durations).toEqual([motionDurationMs.long1])
    } finally {
      animate.restore()
    }
  })

  it('lands at full size at once for a reader who asked for less', () => {
    stubMatchMedia(true)
    const animate = recordAnimations()

    try {
      const view = render(<Button>Label</Button>)
      press(view.getByRole('button'))

      expect(animate.durations).toEqual([0])
    } finally {
      animate.restore()
    }
  })

  // The resting case above is what makes the reduced one mean something: a
  // press that never animated at all would report `[0]` for both, and the pair
  // is what tells a preference being honoured from a ripple that is broken.
  it('still animates, rather than having stopped calling at all', () => {
    stubMatchMedia(false)
    const animate = recordAnimations()

    try {
      const view = render(<Button>Label</Button>)
      press(view.getByRole('button'))

      expect(animate.durations).toHaveLength(1)
      expect(motionDurationMs.long1).toBeGreaterThan(0)
    } finally {
      animate.restore()
    }
  })
})

// The surface is what the ripple is placed in, so it is what the press is
// measured against: a fifth of the part's longest side to start, growing
// from the pointer to the part's middle.
describe('a ripple drawn in a part of its host', () => {
  it('starts at the pointer and ends in the middle of the part', () => {
    const animate = recordAnimations()

    try {
      const view = render(<PartHost />)
      // The middle of the part, 16px and 12px into it.
      press(view.getByTestId('part'))

      // A fifth of 32 is 6, which sits 13px and 9px in to be centred.
      const [start, end] = animate.transforms[0]
      expect(start).toBe('translate(13px, 9px) scale(1)')
      expect(end).toMatch(/^translate\(13px, 9px\) scale\(\d/)
    } finally {
      animate.restore()
    }
  })

  // Forced colours draws no ripple, and a surface with no box would give it
  // no size to grow from and an infinite scale.
  it('measures the host while the surface has no box', () => {
    const animate = recordAnimations()

    try {
      const view = render(<PartHost hidden />)
      press(view.getByTestId('host'))

      // A fifth of the host's 100 is 20, centred at 40px and 10px.
      const [start, end] = animate.transforms[0]
      expect(start).toBe('translate(40px, 10px) scale(1)')
      expect(end).toMatch(/^translate\(40px, 10px\) scale\(\d+(\.\d+)?\)$/)
    } finally {
      animate.restore()
    }
  })
})

// A press can reach a host that has no box: one hidden while it is pressed,
// or a row whose press hides the pane it sits in, which is gone before the
// click that plays the keyboard's ripple arrives. Growth is
// sized against the box, and a disc grown from 0px took `scale(Infinity)`,
// which the browser rejects with a warning on every such press.
describe('a host with no box', () => {
  it('grows no ripple', () => {
    const animate = recordAnimations()

    try {
      const view = render(
        <div hidden>
          <ClickHost />
        </div>,
      )
      fireEvent.click(view.getByTestId('host'))

      expect(animate.transforms).toEqual([])
    } finally {
      animate.restore()
    }
  })
})

// A collection row never hears its own click, so a host asking for it ends
// the press on the release. The rows' own tests press with a mouse; these
// are the two touch paths, where a press is only confirmed after a delay.
describe('a press that ends on its release', () => {
  let restoreAnimate: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    restoreAnimate = installFakeAnimate()
  })

  afterEach(() => {
    restoreAnimate()
    vi.useRealTimers()
  })

  it('plays a touch tap released before the delay through to its end', async () => {
    const view = render(<ReleaseHost />)
    const host = view.getByTestId('host')

    firePointer(host, 'pointerdown', { pointerType: 'touch' })
    expect(isPressed(host)).toBe(false)

    firePointer(host, 'pointerup', { pointerType: 'touch' })
    expect(isPressed(host)).toBe(true)

    await advance(MINIMUM_PRESS_MS)
    expect(isPressed(host)).toBe(false)
  })

  it('lets a held touch go on its release', async () => {
    const view = render(<ReleaseHost />)
    const host = view.getByTestId('host')

    firePointer(host, 'pointerdown', { pointerType: 'touch' })
    await advance(motionDurationMs.short2)
    expect(isPressed(host)).toBe(true)

    firePointer(host, 'pointerup', { pointerType: 'touch' })
    await advance(MINIMUM_PRESS_MS)
    expect(isPressed(host)).toBe(false)
  })
})

// React Aria's press handling releases the capture a touch takes, so a press
// that turns into a scroll, or a finger that slides off the host and lifts,
// ends on whatever element is under it. The host hears none of that, and the
// ripple held at its pressed opacity until the next press on it.
describe('a press that ends away from its host', () => {
  let restoreAnimate: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    restoreAnimate = installFakeAnimate()
  })

  afterEach(() => {
    restoreAnimate()
    vi.useRealTimers()
  })

  it('lets a held touch go when the touch is cancelled elsewhere', async () => {
    const view = render(<ClickHost />)
    const host = view.getByTestId('host')

    firePointer(host, 'pointerdown', { pointerType: 'touch' })
    await advance(motionDurationMs.short2)
    expect(isPressed(host)).toBe(true)

    firePointer(document.body, 'pointercancel', { pointerType: 'touch' })
    await advance(MINIMUM_PRESS_MS)
    expect(isPressed(host)).toBe(false)
  })

  it('lets a held touch go when the finger lifts elsewhere', async () => {
    const view = render(<ClickHost />)
    const host = view.getByTestId('host')

    firePointer(host, 'pointerdown', { pointerType: 'touch' })
    await advance(motionDurationMs.short2)
    firePointer(document.body, 'pointerup', { pointerType: 'touch' })
    await advance(MINIMUM_PRESS_MS)

    expect(isPressed(host)).toBe(false)
  })

  // A quick flick cancels before the delay is out, and the delay used to
  // start the ripple regardless, since nothing on the host had said so.
  it('starts no ripple for a touch cancelled elsewhere during the delay', async () => {
    const view = render(<ClickHost />)
    const host = view.getByTestId('host')

    firePointer(host, 'pointerdown', { pointerType: 'touch' })
    firePointer(document.body, 'pointercancel', { pointerType: 'touch' })
    await advance(motionDurationMs.short2)

    expect(isPressed(host)).toBe(false)
  })

  it('keeps the press through the end of another pointer', async () => {
    const view = render(<ClickHost />)
    const host = view.getByTestId('host')

    firePointer(host, 'pointerdown', { pointerType: 'touch' })
    await advance(motionDurationMs.short2)
    firePointer(document.body, 'pointercancel', {
      pointerId: 2,
      pointerType: 'touch',
    })
    await advance(MINIMUM_PRESS_MS)

    expect(isPressed(host)).toBe(true)
  })

  // A release on the host is the host's own to handle: the press waits for
  // the click that follows it, as it always has.
  it('leaves a release on the host to the host', async () => {
    const view = render(<ClickHost />)
    const host = view.getByTestId('host')

    firePointer(host, 'pointerdown', { pointerType: 'touch' })
    await advance(motionDurationMs.short2)
    firePointer(host, 'pointerup', { pointerType: 'touch' })
    await advance(MINIMUM_PRESS_MS)
    expect(isPressed(host)).toBe(true)

    fireEvent.click(host)
    await advance(MINIMUM_PRESS_MS)
    expect(isPressed(host)).toBe(false)
  })

  it('stops listening once the host is gone', () => {
    const remove = vi.spyOn(document, 'removeEventListener')
    const view = render(<ClickHost />)

    firePointer(view.getByTestId('host'), 'pointerdown', {
      pointerType: 'touch',
    })
    view.unmount()

    expect(new Set(remove.mock.calls.map(([type]) => type))).toEqual(
      new Set(['pointercancel', 'pointerup']),
    )
  })
})

/** A mouse press on `host`, ended by its click as a button's is. */
function click(host: Element) {
  firePointer(host, 'pointerdown', { buttons: 1 })
  fireEvent.click(host)
}

/** Whether the surface inside `host` is marked as drawn. */
function isShown(host: Element) {
  return surfaceOf(host).hasAttribute(RIPPLE_SHOWN)
}

/** What the surface inside `host` is marked as: pressed, fading or neither. */
function markOf(host: Element) {
  return surfaceOf(host).getAttribute(RIPPLE_SHOWN)
}

// The surface is marked for as long as the ripple is drawn, from the press
// until its fade has run, and says which of the two it is: a host's own hover
// and focus layers step aside while it is pressed and ease back in while it
// fades — see `RIPPLE_SHOWN` in src/styles/ripple.ts.
describe('the mark of a ripple being drawn', () => {
  let restoreAnimate: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    restoreAnimate = installFakeAnimate()
  })

  afterEach(() => {
    restoreAnimate()
    vi.useRealTimers()
  })

  it('marks the surface from the press until the fade has run', async () => {
    stubMatchMedia(false)
    const view = render(<ClickHost />)
    const host = view.getByTestId('host')
    expect(isShown(host)).toBe(false)

    click(host)
    expect(markOf(host)).toBe('pressed')

    await advance(MINIMUM_PRESS_MS)
    // Released: no longer pressed, but still fading.
    expect(isPressed(host)).toBe(false)
    expect(markOf(host)).toBe('fading')

    await advance(RIPPLE_FADE_OUT_MS - 1)
    expect(markOf(host)).toBe('fading')

    await advance(1)
    expect(isShown(host)).toBe(false)
  })

  it('stays marked through a press made while the last one fades', async () => {
    stubMatchMedia(false)
    const view = render(<ClickHost />)
    const host = view.getByTestId('host')

    click(host)
    await advance(MINIMUM_PRESS_MS + RIPPLE_FADE_OUT_MS / 2)
    firePointer(host, 'pointerdown', { buttons: 1 })
    // A press while the last one fades holds the layers back again.
    expect(markOf(host)).toBe('pressed')

    // The first fade's count runs out under the second press.
    await advance(RIPPLE_FADE_OUT_MS)
    expect(markOf(host)).toBe('pressed')
  })

  // The fade takes no time for a reader who asked for less motion, so the
  // layers it held back return as the press ends.
  it('lets the mark go as the press ends, under reduced motion', async () => {
    stubMatchMedia(true)
    const view = render(<ClickHost />)
    const host = view.getByTestId('host')

    click(host)
    await advance(MINIMUM_PRESS_MS)
    expect(isShown(host)).toBe(false)
  })
})
