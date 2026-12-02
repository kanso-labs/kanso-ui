import type { ReactElement } from 'react'

import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'

import { colorScheme, productTheme } from '../color-scheme'
import Button from '../components/button'
import Fab from '../components/fab'
import Link from '../components/link'
import { colors } from '../tokens/design.tokens.stylex'

// Kanso's accent rule: `ink` is the strong action and the product's colour is
// spent on the one highlighted action a screen exists for. Under the base
// theme the accent is ink, and so are the focus ring and `secondary`, so a
// variant drawing the wrong one of them passes every test there. Daily's
// colours pull them apart, ai against ink, which is the only place the rule
// is visible — so it is pinned under Daily, in light and in dark.

const SCHEMES = [
  ['Daily light', `${colorScheme.light} ${productTheme.daily}`],
  ['Daily dark', `${colorScheme.dark} ${productTheme.daily}`],
] as const

const probeStyles = stylex.create({
  accent: { color: colors.accent },
  focusRing: { color: colors.focusRing },
  ink: { color: colors.ink },
  secondary: { color: colors.secondary },
})

/** The computed style of `element` drawn inside the scheme's classes. */
function drawn(className: string, element: ReactElement) {
  const view = render(
    <div className={className} data-testid="scheme">
      {element}
    </div>,
  )
  const subject = view.getByTestId('scheme').firstElementChild
  if (!(subject instanceof HTMLElement)) {
    throw new TypeError('expected the subject to render an element')
  }
  const style = getComputedStyle(subject)
  const result = {
    background: style.backgroundColor,
    color: style.color,
    outline: style.outlineColor,
  }
  view.unmount()
  return result
}

/** Each role as the scheme resolves it, as a computed colour. */
function rolesIn(className: string) {
  const view = render(
    <div className={className}>
      {Object.entries(probeStyles).map(([name, style]) => (
        <div data-testid={name} key={name} {...stylex.props(style)} />
      ))}
    </div>,
  )
  const role = (name: keyof typeof probeStyles) =>
    getComputedStyle(view.getByTestId(name)).color
  const roles = {
    accent: role('accent'),
    focusRing: role('focusRing'),
    ink: role('ink'),
    secondary: role('secondary'),
  }
  view.unmount()
  return roles
}

const ICON = <svg aria-hidden="true" />

describe.each(SCHEMES)('the accent rule in %s', (_name, className) => {
  // Read once the suite's stylesheet is in, which `vitest.setup.ts` fetches
  // before the first test rather than at collection.
  let roles: ReturnType<typeof rolesIn>
  beforeAll(() => {
    roles = rolesIn(className)
  })

  // Without this the assertions below could not tell the two apart.
  it('resolves the accent apart from ink, and the ring apart from secondary', () => {
    expect(roles.accent).not.toBe(roles.ink)
    expect(roles.focusRing).not.toBe(roles.secondary)
  })

  it('fills a filled button with ink, not the accent', () => {
    const style = drawn(className, <Button variant="filled">Label</Button>)
    expect(style.background).toBe(roles.ink)
    expect(style.background).not.toBe(roles.accent)
  })

  it('fills an accent button with the accent', () => {
    const style = drawn(className, <Button variant="accent">Label</Button>)
    expect(style.background).toBe(roles.accent)
  })

  it('draws a text button’s label in the accent', () => {
    const style = drawn(className, <Button variant="text">Label</Button>)
    expect(style.color).toBe(roles.accent)
  })

  it('draws a link in the accent', () => {
    const style = drawn(className, <Link href="#">Label</Link>)
    expect(style.color).toBe(roles.accent)
  })

  it('fills the default FAB with ink', () => {
    const style = drawn(className, <Fab aria-label="Label" icon={ICON} />)
    expect(style.background).toBe(roles.ink)
  })

  it('rings a button in the focus-ring role, not secondary', () => {
    const style = drawn(className, <Button>Label</Button>)
    expect(style.outline).toBe(roles.focusRing)
    expect(style.outline).not.toBe(roles.secondary)
  })
})
