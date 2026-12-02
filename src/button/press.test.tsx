import type { ReactElement } from 'react'

import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Button from '../components/button'
import Fab from '../components/fab'
import FabMenu from '../components/fab-menu'
import IconButton from '../components/icon-button'
import {
  firePointer,
  installFakeAnimate,
  isPressed,
} from '../hooks/useRipple.testing'
import { stateLayers } from '../styles/state-layer'
import { stateLayerOpacity } from '../tokens/design.tokens.stylex'

// A press is 12% whether the ripple draws it or the flat layer does. The
// actions family hands the ripple Kanso's pressed opacity, which is what its
// flat layer — drawn with `disableRipple`, or while a key holds a button
// down — has used since the family moved, so the two cannot drift apart again
// the way 10% and 12% once did. And a press is one of the two, never both:
// drawn together under a pointer they stacked to about 23%.

const probeStyles = stylex.create({
  // A host's own colour, which the pressed layer's `currentColor` takes.
  colour: (value: string) => ({ color: value }),
  kanso: { opacity: stateLayerOpacity.kansoPressed },
  standard: { opacity: stateLayerOpacity.pressed },
})

const ICON = (
  <svg
    aria-hidden="true"
    fill="currentColor"
    height="1em"
    viewBox="0 0 24 24"
    width="1em"
  />
)

// Each host, drawn with its ripple on and, where it takes `disableRipple`,
// off. An action in FabMenu has no such prop and the FAB that opens the menu
// none either; for those the flat layer is a key's press, which the ripple
// does not draw.
type Host = {
  element: (disableRipple: boolean) => ReactElement
  flatBy: 'disableRipple' | 'key'
  host: () => HTMLElement
  name: string
}

// The flat pressed layer as `host` would draw it: Kanso's 12% gradient of
// the host's own colour, read off a probe given that colour, since the
// gradient is written in `currentColor`.
function flatPressedLayer(host: Element) {
  const view = render(
    <div {...stylex.props(probeStyles.colour(getComputedStyle(host).color))}>
      <div data-testid="layer" {...stylex.props(stateLayers.pressed)} />
    </div>,
  )
  const image = getComputedStyle(view.getByTestId('layer')).backgroundImage
  view.unmount()
  return image
}

// The opacity a probe style resolves to, with the probe torn down again.
function resolvedOpacity(style: stylex.StyleXStyles) {
  const view = render(<div data-testid="probe" {...stylex.props(style)} />)
  const opacity = getComputedStyle(view.getByTestId('probe')).opacity
  view.unmount()
  return opacity
}

// The ripple's own span, with its fade finished, so the opacity read is where
// the press lands rather than part way along the 105ms fade-in.
function settledRipple(host: Element) {
  const ripple = host.querySelector('span[aria-hidden="true"] > span')
  if (ripple === null) {
    throw new Error('expected the host to render its ripple')
  }
  for (const animation of ripple.getAnimations()) {
    animation.finish()
  }
  return getComputedStyle(ripple).opacity
}

const HOSTS: Host[] = [
  {
    element: (disableRipple) => (
      <Button disableRipple={disableRipple}>Label</Button>
    ),
    flatBy: 'disableRipple',
    host: () => screen.getByRole('button'),
    name: 'Button',
  },
  {
    element: (disableRipple) => (
      <IconButton aria-label="Label" disableRipple={disableRipple}>
        {ICON}
      </IconButton>
    ),
    flatBy: 'disableRipple',
    host: () => screen.getByRole('button'),
    name: 'IconButton',
  },
  {
    element: (disableRipple) => (
      <IconButton
        aria-label="Label"
        defaultSelected={false}
        disableRipple={disableRipple}
      >
        {ICON}
      </IconButton>
    ),
    flatBy: 'disableRipple',
    host: () => screen.getByRole('button'),
    name: 'IconButton’s toggle',
  },
  {
    element: (disableRipple) => (
      <Fab aria-label="Label" disableRipple={disableRipple}>
        {ICON}
      </Fab>
    ),
    flatBy: 'disableRipple',
    host: () => screen.getByRole('button'),
    name: 'Fab',
  },
  {
    element: () => (
      <FabMenu aria-label="Label" icon={ICON}>
        <FabMenu.Item id="first">First item</FabMenu.Item>
      </FabMenu>
    ),
    flatBy: 'key',
    host: () => screen.getByRole('button'),
    name: 'FabMenu’s FAB',
  },
  {
    element: () => (
      <FabMenu aria-label="Label" defaultOpen icon={ICON}>
        <FabMenu.Item id="first">First item</FabMenu.Item>
      </FabMenu>
    ),
    flatBy: 'key',
    host: () => screen.getByRole('menuitem'),
    name: 'FabMenu’s action',
  },
]

describe('the actions family’s press ripple', () => {
  let restoreAnimate: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    restoreAnimate = installFakeAnimate()
  })

  afterEach(() => {
    restoreAnimate()
    vi.useRealTimers()
  })

  // The two scales differ, or the assertions below could not tell them apart.
  it('reads two different opacities off the two scales', () => {
    expect(resolvedOpacity(probeStyles.kanso)).toBe('0.12')
    expect(resolvedOpacity(probeStyles.standard)).toBe('0.1')
  })

  it.each(HOSTS)(
    'presses $name at Kanso’s pressed opacity, 12%',
    ({ element, host }) => {
      render(element(false))
      const target = host()
      firePointer(target, 'pointerdown', { buttons: 1 })

      expect(isPressed(target)).toBe(true)
      expect(settledRipple(target)).toBe(resolvedOpacity(probeStyles.kanso))
      expect(settledRipple(target)).not.toBe(
        resolvedOpacity(probeStyles.standard),
      )
    },
  )

  it.each(HOSTS)(
    'draws no flat layer on $name while the ripple draws the press',
    ({ element, host }) => {
      render(element(false))
      const target = host()
      // A mouse is over what it presses, so the hover layer has to give way
      // as well, or it lies under the ripple as the pressed one did.
      firePointer(target, 'pointerover')
      expect(getComputedStyle(target).backgroundImage).not.toBe('none')
      firePointer(target, 'pointerdown', { buttons: 1 })

      expect(isPressed(target)).toBe(true)
      expect(getComputedStyle(target).backgroundImage).toBe('none')
    },
  )

  it.each(HOSTS)(
    'draws the flat 12% layer on $name where the ripple does not',
    ({ element, flatBy, host }) => {
      render(element(flatBy === 'disableRipple'))
      const target = host()
      if (flatBy === 'disableRipple') {
        firePointer(target, 'pointerdown', { buttons: 1 })
      } else {
        act(() => {
          target.focus()
        })
        fireEvent.keyDown(target, { key: 'Enter' })
      }

      const image = getComputedStyle(target).backgroundImage
      expect(image).not.toBe('none')
      // The pressed layer comes after the focus layer a key brings, and the
      // one property holds one value, so the image is the pressed layer alone.
      expect(image).toBe(flatPressedLayer(target))
      expect(target.className).toContain(
        stylex.props(stateLayers.pressed).className,
      )
    },
  )
})
