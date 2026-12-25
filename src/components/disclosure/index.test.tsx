import type { CSSProperties, ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Disclosure from '.'
import {
  advance,
  firePointer,
  hasRipple,
  installFakeAnimate,
  isPressed,
  MINIMUM_PRESS_MS,
} from '../../hooks/useRipple.testing'
import {
  declarationsHeld,
  rulesReaching,
} from '../../styles/stylesheet.testing'
import { colors, stateLayerOpacity } from '../../tokens/design.tokens.stylex'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for without
// depending on the browser having applied a rule these tests are the first
// thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  disabled: {
    color: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surface})`,
  },
  turned: {
    transform: {
      ':dir(rtl)': 'rotate(-90deg) scaleX(-1)',
      default: 'rotate(90deg)',
    },
  },
})

function classesOf(props: { className?: string | undefined }) {
  const classes = (props.className ?? '').split(' ').filter(Boolean)
  // An empty list would make every `every` below vacuously true, so it is a
  // broken assertion rather than a passing one.
  if (classes.length === 0) {
    throw new Error('expected the probe style to generate at least one class')
  }
  return classes
}

const CLASSES = {
  disabled: classesOf(stylex.props(probeStyles.disabled)),
  turned: classesOf(stylex.props(probeStyles.turned)),
}

/**
 * The chevron's transform as the browser resolved it, with the disclosure
 * rendered inside a `<div>` carrying `attributes`. `a` is the matrix's
 * horizontal scale and `b` the sine of its turn, which is enough to tell a
 * mirror and a quarter turn each way apart.
 */
function chevronUnder(
  attributes: { dir?: 'ltr' | 'rtl'; lang?: string },
  isExpanded = false,
) {
  const view = render(
    <div {...attributes}>
      <Disclosure defaultExpanded={isExpanded}>
        <Disclosure.Header>Headline</Disclosure.Header>
        <Disclosure.Panel>Panel body</Disclosure.Panel>
      </Disclosure>
    </div>,
  )
  const chevron = view.container.querySelector('svg')
  if (chevron === null) {
    throw new Error('expected the header to draw its chevron')
  }
  const { a, b } = new DOMMatrixReadOnly(getComputedStyle(chevron).transform)
  view.unmount()
  return { a: Math.round(a), b: Math.round(b) }
}

// Every animation on the panel finished, and what React Aria does after.
async function finished(panel: HTMLElement) {
  const animations = panel.getAnimations()
  await act(async () => {
    for (const animation of animations) animation.finish()
    await Promise.all(animations.map(async (animation) => animation.finished))
  })
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

function hit(element: HTMLElement) {
  const box = element.getBoundingClientRect()
  return document.elementFromPoint(
    box.left + box.width / 2,
    box.top + box.height / 2,
  )
}

// Frames until the panel has left its open height, a dozen at most.
async function partway(panel: HTMLElement, open: number) {
  await act(async () => {
    await new Promise<void>((resolve) => {
      let frames = 0
      const check = () => {
        frames += 1
        if (panel.getBoundingClientRect().height < open - 2 || frames > 12) {
          resolve()
        } else {
          requestAnimationFrame(check)
        }
      }
      requestAnimationFrame(check)
    })
  })
}

// Two frames, which is when a cancelled transition reports its cancel.
async function settled() {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await new Promise((resolve) => requestAnimationFrame(resolve))
  })
}

function setup(props: Partial<Parameters<typeof Disclosure>[0]> = {}) {
  const view = render(
    <Disclosure {...props}>
      <Disclosure.Header supporting="Supporting line">
        Headline
      </Disclosure.Header>
      <Disclosure.Panel>Panel body</Disclosure.Panel>
    </Disclosure>,
  )
  const trigger = view.getByRole('button')
  const panel = () =>
    view.container.querySelector<HTMLElement>('[role="group"]')

  return { ...view, panel, trigger }
}

function withAction(style?: CSSProperties) {
  const onPress = vi.fn<() => void>()
  const view = render(
    <Disclosure defaultExpanded>
      <Disclosure.Header>Headline</Disclosure.Header>
      <Disclosure.Panel style={style}>
        <button onClick={onPress} type="button">
          Action
        </button>
      </Disclosure.Panel>
    </Disclosure>,
  )
  const trigger = view.getAllByRole('button')[0]
  const action = view.getByText('Action')
  const panel = view.container.querySelector<HTMLElement>('[role="group"]')!
  return { action, onPress, panel, trigger }
}

describe('disclosure', () => {
  // The ripple a list's rows draw, since the header is the same row. It is a
  // button, which hears its own click, so that is where the press ends.
  describe('the press ripple', () => {
    let restoreAnimate: () => void

    beforeEach(() => {
      vi.useFakeTimers()
      restoreAnimate = installFakeAnimate()
    })

    afterEach(() => {
      restoreAnimate()
      vi.useRealTimers()
    })

    it('ripples from a press on the header, and lets go once the press ends', async () => {
      const { trigger } = setup()

      firePointer(trigger, 'pointerdown', { buttons: 1 })
      expect(isPressed(trigger)).toBe(true)

      firePointer(trigger, 'pointerup', { buttons: 0 })
      fireEvent.click(trigger)
      await advance(MINIMUM_PRESS_MS)
      expect(isPressed(trigger)).toBe(false)
    })

    it('draws no ripple while disabled', () => {
      const { trigger } = setup({ isDisabled: true })

      expect(hasRipple(trigger)).toBe(false)
    })
  })

  describe('semantics', () => {
    // React Aria wants a heading around the trigger — the heading is what a
    // screen reader jumps between, the button is what opens the section — so
    // the header renders the pair rather than leaving a call site to
    // remember.
    it('renders the trigger inside a heading', () => {
      const view = setup()
      const heading = view.getByRole('heading', { level: 3 })

      expect(heading.querySelector('button')).not.toBeNull()
      expect(view.trigger.textContent).toContain('Headline')
    })

    it('takes a heading level of its own', () => {
      const view = render(
        <Disclosure>
          <Disclosure.Header headingLevel={2}>Headline</Disclosure.Header>
          <Disclosure.Panel>Panel body</Disclosure.Panel>
        </Disclosure>,
      )
      expect(view.getByRole('heading', { level: 2 })).not.toBeNull()
    })

    it('reports what the trigger controls and whether it is open', () => {
      const view = setup()

      expect(view.trigger.getAttribute('aria-expanded')).toBe('false')
      expect(view.trigger.getAttribute('aria-controls')).toBe(
        view.panel()?.getAttribute('id'),
      )
    })

    it('names the panel by the trigger', () => {
      const view = setup({ defaultExpanded: true })
      expect(view.panel()?.getAttribute('aria-labelledby')).toBe(
        view.trigger.getAttribute('id'),
      )
    })

    it('hides the panel from a screen reader while it is closed', () => {
      const view = setup()
      expect(view.panel()?.getAttribute('aria-hidden')).toBe('true')
    })
  })

  describe('opening', () => {
    it('opens and closes on a press', () => {
      const view = setup()

      fireEvent.click(view.trigger)
      expect(view.trigger.getAttribute('aria-expanded')).toBe('true')

      fireEvent.click(view.trigger)
      expect(view.trigger.getAttribute('aria-expanded')).toBe('false')
    })

    it('keeps its own state from defaultExpanded', () => {
      const view = setup({ defaultExpanded: true })
      expect(view.trigger.getAttribute('aria-expanded')).toBe('true')
    })

    it('does not open on its own when controlled', () => {
      const onExpandedChange = vi.fn<(isExpanded: boolean) => void>()
      const view = setup({ isExpanded: false, onExpandedChange })

      fireEvent.click(view.trigger)

      expect(onExpandedChange).toHaveBeenCalledWith(true)
      expect(view.trigger.getAttribute('aria-expanded')).toBe('false')
    })

    it('opens from the keyboard', () => {
      const view = setup()

      fireEvent.keyDown(view.trigger, { key: ' ' })
      fireEvent.keyUp(view.trigger, { key: ' ' })

      expect(view.trigger.getAttribute('aria-expanded')).toBe('true')
    })

    it('stops responding while disabled', () => {
      const onExpandedChange = vi.fn<(isExpanded: boolean) => void>()
      const view = setup({ isDisabled: true, onExpandedChange })

      fireEvent.click(view.trigger)

      expect(onExpandedChange).not.toHaveBeenCalled()
      expect(view.trigger).toHaveProperty('disabled', true)
    })
  })

  describe('the chevron', () => {
    it('points along the row while the section is closed', () => {
      const view = setup()
      const chevron = view.container.querySelector('svg')

      expect(chevron).not.toBeNull()
      expect(hasClasses(chevron!, CLASSES.turned)).toBe(false)
    })

    it('turns a quarter once the section is open', () => {
      const view = setup({ defaultExpanded: true })
      const chevron = view.container.querySelector('svg')

      expect(hasClasses(chevron!, CLASSES.turned)).toBe(true)
    })

    // Read as the browser resolved it rather than as a class, since what is
    // under test is that the rule reaches an element whose direction is set
    // by `dir` — the only thing `:dir()` reads. The glyph points to the
    // inline end, so it mirrors while closed; open, it points down either
    // way, since the block axis does not turn over with the writing
    // direction. `{ a: 0, b: -1 }` was up, which is what the turn alone did
    // to the unmirrored glyph.
    it('points to the inline end while closed, and down once open', () => {
      expect(chevronUnder({ dir: 'ltr' })).toEqual({ a: 1, b: 0 })
      expect(chevronUnder({ dir: 'rtl' })).toEqual({ a: -1, b: 0 })

      expect(chevronUnder({ dir: 'ltr' }, true)).toEqual({ a: 0, b: 1 })
      expect(chevronUnder({ dir: 'rtl' }, true)).toEqual({ a: 0, b: 1 })
    })

    // A language does not reverse a document's text on its own, so it must
    // not reverse the chevron beside that text either.
    it('follows the direction rather than the language', () => {
      expect(chevronUnder({ lang: 'ar' })).toEqual({ a: 1, b: 0 })
      expect(chevronUnder({ dir: 'rtl', lang: 'en' })).toEqual({ a: -1, b: 0 })
    })
  })

  // The panel clips while it opens and closes, and a focusable first child
  // sits flush with its top, so the clip has to leave room for that child's
  // ring — 2px outside it and 2px wide.
  describe("a focused child's ring", () => {
    it('clips 4px past the panel, where the ring ends', () => {
      const panel = setup({ defaultExpanded: true }).panel()
      if (panel === null) {
        throw new Error('expected the open section to draw its panel')
      }
      const computed = getComputedStyle(panel)

      expect(computed.overflow).toBe('clip')
      expect(computed.overflowClipMargin).toBe('4px')
    })

    // A browser without the clip margin clips at the very edge, so the
    // content steps 4px down there instead. This runner has the margin, so
    // the step is written and draws nothing here — the pair is what says it
    // is a fallback rather than a gap every browser shows.
    it('steps the content down only where the clip margin is missing', () => {
      const inner = setup({ defaultExpanded: true }).getByText('Panel body')
      const fallback = rulesReaching(inner).some((rule) =>
        ['padding-top', 'padding-block-start'].some(
          (property) => rule.style.getPropertyValue(property) === '4px',
        ),
      )

      expect(fallback).toBe(true)
      expect(getComputedStyle(inner).paddingTop).toBe('0px')
    })
  })

  describe('appearance', () => {
    // The header is the row every list here draws, so a section above a list
    // of rows lines up with them: the lists page's container heights and its
    // 16dp inset. `setup` gives the header a supporting line, which is the
    // page's two-line row at 72; a header with a headline alone is its
    // one-line row at 56.
    it('draws the header as the shared row', () => {
      const view = setup()
      const style = getComputedStyle(view.trigger)

      expect(style.minBlockSize).toBe('72px')
      expect(style.paddingLeft).toBe('16px')
      expect(style.paddingRight).toBe('16px')
    })

    it('draws a header with no supporting line at the one-line height', () => {
      const view = render(
        <Disclosure>
          <Disclosure.Header>Headline</Disclosure.Header>
          <Disclosure.Panel>Panel body</Disclosure.Panel>
        </Disclosure>,
      )

      expect(getComputedStyle(view.getByRole('button')).minBlockSize).toBe(
        '56px',
      )
    })

    it('fades the header while disabled', () => {
      const view = setup({ isDisabled: true })
      expect(hasClasses(view.trigger, CLASSES.disabled)).toBe(true)
    })

    // React Aria writes the content's height to the panel, so none is read
    // here. The closed measurement is what the panel's padding placement
    // buys: `hidden="until-found"` skips an element's contents but keeps its
    // own box, so padding on the panel itself would leave a closed section a
    // band of empty space tall.
    it('measures nothing while the section is closed', () => {
      const panel = setup().panel()!

      expect(panel.getBoundingClientRect().height).toBe(0)
      expect(panel.getAttribute('hidden')).toBe('until-found')
    })

    it('opens to the height its content turns out to have', () => {
      const panel = setup({ defaultExpanded: true }).panel()!

      expect(panel.getBoundingClientRect().height).toBeGreaterThan(0)
      expect(panel.hasAttribute('hidden')).toBe(false)
    })

    it('puts the panel padding inside what React Aria hides', () => {
      const view = setup({ defaultExpanded: true })
      const panel = view.panel()
      const inner = panel?.firstElementChild

      expect(getComputedStyle(panel!).paddingLeft).toBe('0px')
      expect(getComputedStyle(inner!).paddingLeft).toBe('16px')
    })
  })

  // React Aria marks a closed panel `hidden="until-found"` only once the
  // animations running on the panel itself have finished, so the transition
  // sits on the panel: on an element around it, the attribute landed in the
  // first frame and the section snapped shut.
  describe('closing', () => {
    it('keeps the panel laid out while it closes, then hides it findable', async () => {
      const view = setup({ defaultExpanded: true })
      const panel = view.panel()!
      const open = panel.getBoundingClientRect().height

      fireEvent.click(view.trigger)

      const animations = panel.getAnimations()
      expect(animations.length).toBeGreaterThan(0)
      expect(panel.hasAttribute('hidden')).toBe(false)
      expect(getComputedStyle(panel).transitionProperty).toBe('block-size')
      expect(panel.getBoundingClientRect().height).toBe(open)

      await act(async () => {
        for (const animation of animations) animation.finish()
        await Promise.all(
          animations.map(async (animation) => animation.finished),
        )
      })

      expect(panel.getAttribute('hidden')).toBe('until-found')
      expect(panel.getBoundingClientRect().height).toBe(0)
    })

    it('opens again when pressed partway through closing', async () => {
      const view = setup({ defaultExpanded: true })
      const panel = view.panel()!

      fireEvent.click(view.trigger)
      const closing = panel.getAnimations()
      fireEvent.click(view.trigger)

      await act(async () => {
        await Promise.allSettled(
          closing.map(async (animation) => animation.finished),
        )
      })

      expect(view.trigger.getAttribute('aria-expanded')).toBe('true')
      expect(panel.hasAttribute('hidden')).toBe(false)
    })

    // At rest the panel moves, so the query is doing its job rather than a
    // transition nobody wrote; under it there is nothing for React Aria to
    // wait for, and the attribute lands at once.
    it('snaps under reduced motion', () => {
      const panel = setup().panel()!

      expect(getComputedStyle(panel).transitionDuration).not.toBe('0s')
      expect(
        declarationsHeld(panel, 'prefers-reduced-motion: reduce').get(
          'transition-duration',
        ),
      ).toBe('0s')
    })
  })

  // A transition cancelled rather than finished — an ancestor going
  // `display: none` partway — still leaves the panel where React Aria would
  // have: hidden and findable once closed, at its own height once open.
  describe('a cancelled transition', () => {
    it('still hides the panel findable when it was closing', async () => {
      const view = setup({ defaultExpanded: true })
      const panel = view.panel()!

      fireEvent.click(view.trigger)
      expect(panel.getAnimations().length).toBeGreaterThan(0)
      view.container.style.display = 'none'
      await settled()

      expect(panel.getAttribute('hidden')).toBe('until-found')
      expect(panel.inert).toBe(false)
    })

    // A reversal cancels the transition it replaces too, with the new one
    // already running; that one is left to animate rather than settled.
    it('keeps animating when reopened partway through closing', async () => {
      const view = setup({ defaultExpanded: true })
      const panel = view.panel()!
      const open = panel.getBoundingClientRect().height

      fireEvent.click(view.trigger)
      await partway(panel, open)
      expect(panel.getBoundingClientRect().height).toBeLessThan(open)
      fireEvent.click(view.trigger)
      await settled()

      expect(panel.getAnimations().length).toBeGreaterThan(0)
      expect(panel.style.getPropertyValue('--disclosure-panel-height')).toMatch(
        /px$/u,
      )
      expect(panel.getBoundingClientRect().height).toBeLessThan(open)
    })

    it('still lets the panel follow its content when it was opening', async () => {
      const view = setup()
      const panel = view.panel()!

      fireEvent.click(view.trigger)
      expect(panel.getAnimations().length).toBeGreaterThan(0)
      view.container.style.display = 'none'
      await settled()

      expect(panel.style.getPropertyValue('--disclosure-panel-height')).toBe(
        'auto',
      )
    })
  })

  // React Aria marks the panel `aria-hidden` as the close starts, while its
  // content stays laid out until the transition ends. It takes neither a
  // press nor focus meanwhile, and stops being inert once the panel is
  // hidden, since an inert subtree is not searchable.
  describe('while closing', () => {
    // The panels it made inert are the only ones it releases.
    it('keeps an inert the call site set', async () => {
      const view = render(
        <Disclosure defaultExpanded>
          <Disclosure.Header>Headline</Disclosure.Header>
          <Disclosure.Panel inert>Panel body</Disclosure.Panel>
        </Disclosure>,
      )
      const trigger = view.getByRole('button')
      const panel = view.container.querySelector<HTMLElement>('[role="group"]')!
      expect(panel.inert).toBe(true)

      fireEvent.click(trigger)
      await finished(panel)
      expect(panel.getAttribute('hidden')).toBe('until-found')
      expect(panel.inert).toBe(true)

      fireEvent.click(trigger)
      await finished(panel)
      expect(panel.hasAttribute('hidden')).toBe(false)
      expect(panel.inert).toBe(true)
    })

    it('takes no press on its content', () => {
      const { action, panel, trigger } = withAction()
      expect(hit(action)).toBe(action)

      fireEvent.click(trigger)

      expect(action.getBoundingClientRect().height).toBeGreaterThan(0)
      expect(hit(action)).not.toBe(action)
      // Inert would block the hit on its own; the pointer is taken off
      // as well, for the whole time the panel is collapsed.
      expect(getComputedStyle(panel).pointerEvents).toBe('none')
    })

    it('takes no focus, then stops being inert once hidden', async () => {
      const { action, panel, trigger } = withAction()

      fireEvent.click(trigger)
      trigger.focus()
      action.focus()
      expect(document.activeElement).toBe(trigger)
      expect(panel.inert).toBe(true)

      await finished(panel)

      expect(panel.getAttribute('hidden')).toBe('until-found')
      expect(panel.inert).toBe(false)

      // Find-in-page reaches it again: the browser's match opens it.
      act(() => {
        panel.dispatchEvent(new Event('beforematch', { bubbles: true }))
      })
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
    })

    // A zero duration stands in for the reduced-motion query, which a test
    // cannot set: React Aria then hides the panel with nothing to wait for.
    it('is not left inert when nothing animates', async () => {
      const { action, panel, trigger } = withAction({
        transitionDuration: '0s',
      })

      fireEvent.click(trigger)
      await act(async () => {
        await Promise.resolve()
      })

      expect(panel.getAttribute('hidden')).toBe('until-found')
      expect(panel.inert).toBe(false)
      expect(hit(action)).not.toBe(action)

      fireEvent.click(trigger)
      await act(async () => {
        await Promise.resolve()
      })

      expect(panel.hasAttribute('hidden')).toBe(false)
      expect(panel.inert).toBe(false)
      action.focus()
      expect(document.activeElement).toBe(action)
      expect(hit(action)).toBe(action)
    })
  })

  // The panel's content starts where the headline does. With nothing in the
  // header's leading slot that is the row's 16dp inset; with an avatar or an
  // icon there it is that inset, the slot and the row's gap after it.
  describe("the panel's start edge", () => {
    it.each([
      ['ltr', 40],
      ['rtl', 40],
      ['ltr', 24],
      ['rtl', 24],
    ] as const)(
      'lines up with the headline under %s, after a %ipx leading slot',
      (dir, size) => {
        const edges = edgesUnder(dir, <Square size={size} />)

        expect(edges.panel).toBe(edges.headline)
        expect(edges.panel).not.toBe(edges.row)
      },
    )

    it.each(['ltr', 'rtl'] as const)(
      'keeps the row inset with no leading slot, under %s',
      (dir) => {
        const edges = edgesUnder(dir)

        expect(edges.panel).toBe(edges.headline)
        expect(Math.abs(edges.panel - edges.row)).toBe(16)
      },
    )

    it('follows the leading slot as it changes size', async () => {
      const view = render(
        <Disclosure defaultExpanded>
          <Disclosure.Header leading={ICON_SIZED}>Headline</Disclosure.Header>
          <Disclosure.Panel>
            <span>Panel body</span>
          </Disclosure.Panel>
        </Disclosure>,
      )
      view.rerender(
        <Disclosure defaultExpanded>
          <Disclosure.Header leading={AVATAR_SIZED}>Headline</Disclosure.Header>
          <Disclosure.Panel>
            <span>Panel body</span>
          </Disclosure.Panel>
        </Disclosure>,
      )

      await expect
        .poll(() => startOf(view.getByText('Panel body'), 'ltr'))
        .toBe(startOf(view.getByText('Headline'), 'ltr'))
    })
  })
})

const squareStyles = stylex.create({
  square: (size: string) => ({
    blockSize: size,
    display: 'block',
    inlineSize: size,
  }),
})

// The start edges of the header row, its headline and the panel's content,
// with the disclosure open inside a `<div dir>`.
function edgesUnder(dir: 'ltr' | 'rtl', leading?: ReactNode) {
  const view = render(
    <div dir={dir}>
      <Disclosure defaultExpanded>
        <Disclosure.Header leading={leading}>Headline</Disclosure.Header>
        <Disclosure.Panel>
          <span>Panel body</span>
        </Disclosure.Panel>
      </Disclosure>
    </div>,
  )
  const edges = {
    headline: startOf(view.getByText('Headline'), dir),
    panel: startOf(view.getByText('Panel body'), dir),
    row: startOf(view.getByRole('button'), dir),
  }
  view.unmount()
  return edges
}

// A leading slot's content at a size of its own: an avatar's 40 or an
// icon's 24.
function Square({ size }: { size: number }) {
  return <span {...stylex.props(squareStyles.square(`${size}px`))} />
}

// Hoisted so neither is a new element on every render, which is what
// react-perf's jsx-no-jsx-as-prop is after.
const ICON_SIZED = <Square size={24} />
const AVATAR_SIZED = <Square size={40} />

// Where an element starts along the line, from the inline start of `dir`.
function startOf(element: Element, dir: 'ltr' | 'rtl') {
  const box = element.getBoundingClientRect()
  return dir === 'rtl' ? box.right : box.left
}
