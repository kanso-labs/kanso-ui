import type { ReactElement } from 'react'

import * as stylex from '@stylexjs/stylex'
import { render, screen } from '@testing-library/react'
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
import { stateLayerOpacity } from '../tokens/design.tokens.stylex'

// A press is 12% whether the ripple draws it or the flat layer does. The
// actions family hands the ripple Kanso's pressed opacity, which is what its
// flat layer — drawn with `disableRipple`, or while a key holds a button
// down — has used since the family moved, so the two cannot drift apart again
// the way 10% and 12% once did.

const probeStyles = stylex.create({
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

const HOSTS: [string, () => ReactElement, () => HTMLElement][] = [
  ['Button', () => <Button>Label</Button>, () => screen.getByRole('button')],
  [
    'IconButton',
    () => <IconButton aria-label="Label">{ICON}</IconButton>,
    () => screen.getByRole('button'),
  ],
  [
    'Fab',
    () => <Fab aria-label="Label">{ICON}</Fab>,
    () => screen.getByRole('button'),
  ],
  [
    'FabMenu’s action',
    () => (
      <FabMenu aria-label="Label" defaultOpen icon={ICON}>
        <FabMenu.Item id="first">First item</FabMenu.Item>
      </FabMenu>
    ),
    () => screen.getByRole('menuitem'),
  ],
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
    'presses %s at Kanso’s pressed opacity, 12%%',
    (_, element, host) => {
      render(element())
      const target = host()
      firePointer(target, 'pointerdown', { buttons: 1 })

      expect(isPressed(target)).toBe(true)
      expect(settledRipple(target)).toBe(resolvedOpacity(probeStyles.kanso))
      expect(settledRipple(target)).not.toBe(
        resolvedOpacity(probeStyles.standard),
      )
    },
  )
})
