// The leading and trailing slots take nodes, so passing JSX to them is this
// component's API rather than a misuse of it — and in a list the node depends
// on the row's own data, so there is nothing to hoist. react-perf guards
// against a fresh element identity defeating memoization, which the React
// Compiler this repo builds with already handles.
// oxlint-disable react-perf/jsx-no-jsx-as-prop

import type { StyleXStyles } from '@stylexjs/stylex'
import type { ReactElement } from 'react'

import * as stylex from '@stylexjs/stylex'
import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ListItem from '.'
import { rowStyles } from '../../row/styles'
import { kansoDisabled } from '../../styles/kanso-disabled'
import {
  disabledContentOpacity,
  opacityWithin,
} from '../../styles/opacity.testing'
import { rippleStyles } from '../../styles/ripple'
import { pseudoLayers } from '../../styles/state-layer'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import { colors, typography } from '../../tokens/design.tokens.stylex'
import { motionDurationMs } from '../../tokens/values'
import Avatar from '../avatar'
import Text from '../text'

// The query the row's hover waits on, spelled as src/row/styles.ts spells it.
const probeStyles = stylex.create({
  inkMuted: { color: colors.inkMuted },
  tBodyStrong: { fontSize: typography.tBodyStrongSize },
  tLabel: { fontSize: typography.tLabelSize },
})

// An empty list would make an `every` vacuously true and a `some` vacuously
// false, so it is a broken assertion rather than a passing one.
function classesOf(style: StyleXStyles) {
  const classes = (stylex.props(style).className ?? '')
    .split(' ')
    .filter(Boolean)
  if (classes.length === 0) {
    throw new Error('expected the style to generate at least one class')
  }
  return classes
}

function probeColor(element: ReactElement) {
  const view = render(element)
  const color = getComputedStyle(view.getByTestId('probe')).color
  view.unmount()
  return color
}

function probeFontSize(element: ReactElement) {
  const view = render(element)
  const size = getComputedStyle(view.getByTestId('probe')).fontSize
  view.unmount()
  return size
}

function rowIn(container: HTMLElement) {
  const row = container.firstElementChild
  if (!(row instanceof HTMLElement)) {
    throw new Error('expected the row to render an element')
  }
  return row
}

// Narrows with instanceof rather than an assertion, so a row that failed to
// render fails here instead of further down with something obscure.
// Where an element's text ends, which a block's own box does not say: the
// column it sits in is narrower than a string that paints out past it.
function textRight(element: Element) {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect().right
}

/** How far below the top edge of the row in `container` an element starts. */
function topInRow(container: HTMLElement, element: Element) {
  return (
    element.getBoundingClientRect().top -
    rowIn(container).getBoundingClientRect().top
  )
}

// The floor the hook holds a short press open to, taken from the token it
// spends rather than copied as a number.
const MINIMUM_PRESS_MS = motionDurationMs.medium1

// The ripple's inner span carries these classes only while the hook considers
// itself pressed, so their presence reads its state off the DOM rather than
// out of React.
const pressedClassNames = (stylex.props(rippleStyles.pressed).className ?? '')
  .split(' ')
  .filter(Boolean)

/** Advances the fake clock and lets React flush what that triggered. */
async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

function firePointer(
  target: Element,
  type: string,
  init: PointerEventInit = {},
) {
  fireEvent(target, new PointerEvent(type, pointerInit(target, init)))
}

/**
 * Stands in for the Web Animations API, whose document timeline fake timers do
 * not drive — left alone `currentTime` stays at zero and the hook never sees a
 * press reach its minimum. The pattern is Button's, in its own test file.
 */
function installFakeAnimate() {
  const native = Object.getOwnPropertyDescriptor(Element.prototype, 'animate')!

  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value(this: Element, _keyframes: unknown, options: { duration: number }) {
      const startedAt = Date.now()
      let cancelled = false
      return {
        cancel() {
          cancelled = true
        },
        get currentTime() {
          return cancelled
            ? null
            : Math.min(Date.now() - startedAt, options.duration)
        },
      }
    },
    writable: true,
  })

  return () => {
    Object.defineProperty(Element.prototype, 'animate', native)
  }
}

// The length check matters: `[].every()` is vacuously true, so an empty class
// list would report "pressed" unconditionally.
function isPressed(container: HTMLElement) {
  const span = container.querySelector('span[aria-hidden="true"] > span')
  if (!span) {
    return false
  }
  return (
    pressedClassNames.length > 0 &&
    pressedClassNames.every((className) => span.classList.contains(className))
  )
}

function pointerInit(target: Element, init: PointerEventInit = {}) {
  const rect = target.getBoundingClientRect()
  return {
    bubbles: true,
    cancelable: true,
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
    ...init,
  }
}

describe('list item', () => {
  describe('slots', () => {
    it('renders only the slots it was given', () => {
      const view = render(<ListItem>Headline</ListItem>)
      expect(view.getByText('Headline')).not.toBeNull()
      expect(view.queryByText('leading')).toBeNull()
      expect(view.queryByText('trailing')).toBeNull()
      // Headline only: the row is the headline's wrapper plus nothing else.
      expect(rowIn(view.container).childElementCount).toBe(1)
    })

    it('places leading, headline, supporting, and trailing in reading order', () => {
      const view = render(
        <ListItem
          leading={<span>leading</span>}
          supporting="supporting"
          trailing={<span>trailing</span>}
        >
          headline
        </ListItem>,
      )
      const text = rowIn(view.container).textContent
      expect(text).toBe('leadingheadlinesupportingtrailing')
    })

    // The lists spec page's type roles: a body-large headline over a
    // body-medium supporting line, compared by computed size against probes
    // styled from the tokens so a retuned scale moves both together.
    it("sets the title in Kanso's 16px and the meta line in its 13px", () => {
      const headlineSize = probeFontSize(
        <div data-testid="probe" {...stylex.props(probeStyles.tBodyStrong)} />,
      )
      const supportingSize = probeFontSize(
        <div data-testid="probe" {...stylex.props(probeStyles.tLabel)} />,
      )
      expect(headlineSize).not.toBe(supportingSize)

      const view = render(<ListItem supporting="supporting">headline</ListItem>)
      expect(getComputedStyle(view.getByText('headline')).fontSize).toBe(
        headlineSize,
      )
      expect(getComputedStyle(view.getByText('supporting')).fontSize).toBe(
        supportingSize,
      )
    })

    it('keeps the supporting line in the muted role', () => {
      const expected = probeColor(
        <div data-testid="probe" {...stylex.props(probeStyles.inkMuted)} />,
      )
      const view = render(<ListItem supporting="supporting">headline</ListItem>)
      const supporting = view.getByText('supporting')
      expect(getComputedStyle(supporting).color).toBe(expected)
      // Guards the comparison: the headline must not already be this colour,
      // or the assertion would hold however the supporting line was styled.
      expect(getComputedStyle(view.getByText('headline')).color).not.toBe(
        expected,
      )
    })
  })

  describe('layout', () => {
    it('holds a minimum row height even with a single line', () => {
      const view = render(<ListItem>headline</ListItem>)
      expect(getComputedStyle(rowIn(view.container)).minHeight).toBe('60px')
    })

    // Deliberately one unbroken token. Ordinary prose wraps, so its
    // min-content width is a single word and the column shrinks whether or
    // not min-width: 0 is set — a version of this test written with a normal
    // sentence passes against a component that has lost it.
    it('keeps an unbreakable headline from pushing the trailing slot out', () => {
      const view = render(
        <ListItem
          leading={<span>lead</span>}
          trailing={<span data-testid="trailing">trailing</span>}
        >
          aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
        </ListItem>,
      )
      const row = rowIn(view.container)
      row.style.width = '260px'

      const rowRight = row.getBoundingClientRect().right
      const trailingRight = view
        .getByTestId('trailing')
        .getBoundingClientRect().right
      expect(trailingRight).toBeLessThanOrEqual(rowRight)
    })
  })

  // The column giving way kept the trailing slot inside the row, but the
  // string itself still painted on past the column, over the slot. Text with
  // no hyphen or slash in it, since a browser breaks at either anyway.
  describe('an unbroken string', () => {
    it('breaks inside its column rather than painting over the trailing slot', () => {
      const view = render(
        <ListItem
          leading={<span>lead</span>}
          supporting="firstname.lastname@organisation.example.com"
          trailing={<span data-testid="trailing">trailing</span>}
        >
          Unterstützungszeilenüberschriftenbearbeitung
        </ListItem>,
      )
      rowIn(view.container).style.width = '260px'
      const trailingLeft = view
        .getByTestId('trailing')
        .getBoundingClientRect().left

      for (const text of [
        view.getByText('Unterstützungszeilenüberschriftenbearbeitung'),
        view.getByText('firstname.lastname@organisation.example.com'),
      ]) {
        expect(textRight(text)).toBeLessThanOrEqual(trailingLeft)
      }
    })
  })

  // The lists page's overline: a line above the headline in label-small,
  // taking the same muted role the supporting line does.
  describe('overline', () => {
    it('draws it above the headline', () => {
      const view = render(<ListItem overline="Overline">Headline</ListItem>)
      const main = view.getByText('Headline').parentElement

      expect(main?.textContent).toBe('OverlineHeadline')
      expect(main?.firstElementChild?.textContent).toBe('Overline')
    })

    it("sets it in Kanso's 13px meta line", () => {
      const expected = probeFontSize(
        <span data-testid="probe" {...stylex.props(probeStyles.tLabel)} />,
      )
      const view = render(<ListItem overline="Overline">Headline</ListItem>)

      expect(getComputedStyle(view.getByText('Overline')).fontSize).toBe(
        expected,
      )
      expect(expected).not.toBe(
        getComputedStyle(view.getByText('Headline')).fontSize,
      )
    })

    it('draws it in the muted role', () => {
      const expected = probeColor(
        <span data-testid="probe" {...stylex.props(probeStyles.inkMuted)} />,
      )
      const view = render(<ListItem overline="Overline">Headline</ListItem>)

      expect(getComputedStyle(view.getByText('Overline')).color).toBe(expected)
    })

    it('draws nothing when it is not given', () => {
      const view = render(<ListItem>Headline</ListItem>)
      expect(view.queryByText('Overline')).toBeNull()
    })
  })

  // The page's three-line item, which is the only row whose slots move: an
  // overline, a headline and a supporting line together take an 88dp
  // container with the leading and trailing slots held at the top.
  describe('lines', () => {
    // Kanso's row is centred top to bottom whatever it holds, so its slots
    // stay beside the middle of its lines however many it has.
    it('centres its slots with an overline and a meta line', () => {
      const view = render(
        <ListItem overline="Overline" supporting="Supporting line">
          Headline
        </ListItem>,
      )
      const style = getComputedStyle(rowIn(view.container))

      expect(style.minHeight).toBe('60px')
      expect(style.alignItems).toBe('center')
    })

    // Measured rather than read off `min-height`: two lines fit inside the
    // 60px floor, and three grow the row past it by their own height and
    // the 8px above and below.
    it('stands 60px with one or two lines, and grows with three', () => {
      const oneLine = render(<ListItem>Headline</ListItem>)
      const withSupporting = render(
        <ListItem supporting="Supporting line">Headline</ListItem>,
      )
      const threeLine = render(
        <ListItem overline="Overline" supporting="Supporting line">
          Headline
        </ListItem>,
      )

      expect(rowIn(oneLine.container).offsetHeight).toBe(60)
      expect(rowIn(withSupporting.container).offsetHeight).toBe(60)
      expect(rowIn(threeLine.container).offsetHeight).toBe(78)
    })

    it('stands 44px compact', () => {
      const view = render(<ListItem density="compact">Headline</ListItem>)
      expect(rowIn(view.container).offsetHeight).toBe(44)
    })

    // 8px above and below, so a 56px avatar takes the row to 72 and the two
    // smaller ones sit inside its floor.
    it.each([
      ['sm', 60],
      ['md', 60],
      ['lg', 72],
    ] as const)('holds a row with a %s avatar to %ipx', (size, height) => {
      const view = render(
        <ListItem leading={<Avatar name="Ada Lovelace" size={size} />}>
          Headline
        </ListItem>,
      )

      expect(rowIn(view.container).offsetHeight).toBe(height)
      expect(
        topInRow(
          view.container,
          view.getByRole('img', { name: 'Ada Lovelace' }),
        ),
      ).toBe((height - { lg: 56, md: 36, sm: 28 }[size]) / 2)
    })

    it('sets its trailing slot in mono with tabular figures', () => {
      const view = render(<ListItem trailing="01">Headline</ListItem>)
      const trail = getComputedStyle(view.getByText('01'))
      expect(trail.fontVariantNumeric).toBe('tabular-nums')
      expect(trail.fontFamily).not.toBe(
        getComputedStyle(view.getByText('Headline')).fontFamily,
      )
    })
  })

  describe('interactive', () => {
    it('renders a plain container with no ripple by default', () => {
      const view = render(<ListItem>headline</ListItem>)
      expect(view.queryByRole('button')).toBeNull()
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).toBeNull()
    })

    it('renders a button that ripples when interactive', () => {
      const view = render(<ListItem interactive>headline</ListItem>)
      const button = view.getByRole('button')
      expect(button.getAttribute('type')).toBe('button')
      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).not.toBeNull()
    })

    it('calls onClick when an interactive row is pressed', () => {
      const onClick = vi.fn<() => void>()
      const view = render(
        <ListItem interactive onClick={onClick}>
          headline
        </ListItem>,
      )
      view.getByRole('button').click()
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    // The row's own background is transparent so it tints whatever it sits
    // on, which is why this composites over transparent rather than over a
    // container colour the way Card's does.
    it('is transparent at rest so it takes the colour behind it', () => {
      const view = render(<ListItem interactive>headline</ListItem>)
      expect(getComputedStyle(view.getByRole('button')).backgroundColor).toBe(
        'rgba(0, 0, 0, 0)',
      )
    })

    // The ring alone left a focused ListItem looking unlike a focused List
    // row, which lays the focus layer under the same ring.
    it('lays the focus layer under its ring for a keyboard', () => {
      const view = render(<ListItem interactive>headline</ListItem>)
      const button = view.getByRole('button')
      fireEvent.keyDown(document.body, { key: 'Tab' })
      act(() => {
        button.focus()
      })
      const computed = getComputedStyle(button)

      expect(button.matches(':focus-visible')).toBe(true)
      expect(computed.backgroundImage).toContain('gradient')
      expect(computed.outlineStyle).toBe('solid')
      expect(computed.outlineWidth).toBe('2px')
      expect(computed.outlineOffset).toBe('-2px')
    })
  })

  // The treatment the row module gives every disabled row, which each
  // collection item already draws from React Aria's render state.
  describe('disabled', () => {
    // Both lines take the row's faded colour rather than the muted role, which
    // at full strength under a faded headline would leave the lines the row is
    // least about as the ones that stand out.
    it('fades the headline and both of its lines', () => {
      const expected = probeColor(
        <div
          data-testid="probe"
          {...stylex.props(kansoDisabled.colorContentGray)}
        />,
      )
      // Guards the comparison: the muted role the two lines draw at rest must
      // not already be this colour, or the assertions would hold however the
      // row was styled.
      expect(expected).not.toBe(
        probeColor(
          <div data-testid="probe" {...stylex.props(probeStyles.inkMuted)} />,
        ),
      )

      const view = render(
        <ListItem isDisabled overline="Overline" supporting="Supporting line">
          Headline
        </ListItem>,
      )

      expect(getComputedStyle(view.getByText('Overline')).color).toBe(expected)
      expect(getComputedStyle(view.getByText('Headline')).color).toBe(expected)
      expect(getComputedStyle(view.getByText('Supporting line')).color).toBe(
        expected,
      )
    })

    // What sits in the slots carries colours of its own, an avatar's
    // container and a tone of its own, which the faded colour above never
    // reaches. So each slot fades as a whole, to the 38% the lists page fades
    // a disabled row's icons to.
    it('fades its leading and trailing content as a whole', () => {
      const expected = disabledContentOpacity()
      expect(expected).toBeLessThan(1)

      const view = render(
        <>
          <ListItem
            interactive
            isDisabled
            leading={<Avatar name="Ada Lovelace" />}
            trailing={<Text tone="muted">01</Text>}
          >
            Disabled
          </ListItem>
          <ListItem
            interactive
            leading={<Avatar name="Ada Lovelace" />}
            trailing={<Text tone="muted">01</Text>}
          >
            Enabled
          </ListItem>
        </>,
      )
      const [disabled, enabled] = view.getAllByRole('button')
      const [disabledInitials, enabledInitials] = view.getAllByText('AL')
      const [disabledValue, enabledValue] = view.getAllByText('01')

      expect(opacityWithin(disabled, disabledInitials)).toBeCloseTo(expected)
      expect(opacityWithin(disabled, disabledValue)).toBeCloseTo(expected)
      expect(opacityWithin(enabled, enabledInitials)).toBe(1)
      expect(opacityWithin(enabled, enabledValue)).toBe(1)
    })

    // The mode greys a disabled row's text rather than fading it, so a slot
    // faded as well would sit at 38% of a system colour the reader chose.
    it('greys its slots at full strength under forced colours', () => {
      const view = render(
        <ListItem
          interactive
          isDisabled
          leading={<Avatar name="Ada Lovelace" />}
        >
          Headline
        </ListItem>,
      )
      const slot = view.getByText('AL').closest('button > span')
      if (slot === null) {
        throw new Error('expected the avatar to sit in a slot of the row')
      }
      const held = declarationsHeld(slot, 'forced-colors: active')

      expect(held.get('color')).toBe('graytext')
      expect(held.get('opacity')).toBe('1')
    })

    it('marks a row that only presents as disabled', () => {
      const disabled = render(<ListItem isDisabled>Headline</ListItem>)
      const enabled = render(<ListItem>Headline</ListItem>)

      expect(rowIn(disabled.container).getAttribute('aria-disabled')).toBe(
        'true',
      )
      expect(rowIn(enabled.container).hasAttribute('aria-disabled')).toBe(false)
    })

    it('disables the button an interactive row renders', () => {
      const onClick = vi.fn<() => void>()
      const view = render(
        <ListItem interactive isDisabled onClick={onClick}>
          Headline
        </ListItem>,
      )
      const button = view.getByRole('button')

      expect(button).toHaveProperty('disabled', true)
      button.click()
      expect(onClick).not.toHaveBeenCalled()
    })

    // A press on a disabled button still delivers its pointerdown and
    // pointerup, and withholds only the click, which is what ends a press.
    // With the ripple left on, the press would start and then stay drawn.
    it('draws no ripple', () => {
      const view = render(
        <ListItem interactive isDisabled>
          Headline
        </ListItem>,
      )
      const button = view.getByRole('button')

      firePointer(button, 'pointerdown', { buttons: 1 })
      firePointer(button, 'pointerup', { buttons: 0 })

      expect(
        view.container.querySelector('span[aria-hidden="true"]'),
      ).toBeNull()
    })

    // Read off the classes StyleX writes rather than hovered for real: every
    // test file is a frame in one shared page, and a real pointer aimed at
    // this one passed alone and timed out under a full run. The enabled row
    // beside it is what proves these are the tint's classes to look for.
    it('drops the hover, focus and pressed layers and shows a not-allowed cursor', () => {
      const tints = classesOf(pseudoLayers.hoverAndFocus)
      const view = render(
        <>
          <ListItem interactive>Enabled</ListItem>
          <ListItem interactive isDisabled>
            Disabled
          </ListItem>
        </>,
      )
      const [enabled, disabled] = view.getAllByRole('button')

      expect(tints.every((name) => enabled.classList.contains(name))).toBe(true)
      // `none` is the disabled row's own background image too, so the class
      // the layers rest at is left out of the check.
      const rest = classesOf(rowStyles.kansoDisabled)
      expect(
        tints
          .filter((name) => !rest.includes(name))
          .some((name) => disabled.classList.contains(name)),
      ).toBe(false)
      expect(getComputedStyle(disabled).cursor).toBe('not-allowed')
    })
  })

  // The six handlers the ripple returns are the six a call site can pass, so
  // a row that spread the consumer's over the hook's would lose whichever it
  // was given — the handler still fires, which is why the case above passes
  // either way, but the animation it drives is gone. Each case here presses
  // the row with one of those props set and asserts the ripple's own half
  // still ran.
  describe('ripple handlers', () => {
    let restoreAnimate: () => void

    beforeEach(() => {
      vi.useFakeTimers()
      restoreAnimate = installFakeAnimate()
    })

    afterEach(() => {
      restoreAnimate()
      vi.useRealTimers()
    })

    // Losing onClick leaves the press with no path to its end, so the row
    // stays visibly pressed however long is waited. Advancing past the floor
    // is what separates that from the hook correctly holding a short press.
    it('still ends the press when the call site passes an onClick', async () => {
      const onClick = vi.fn<() => void>()
      const view = render(
        <ListItem interactive onClick={onClick}>
          headline
        </ListItem>,
      )
      const button = view.getByRole('button')

      firePointer(button, 'pointerdown', { buttons: 1 })
      expect(isPressed(view.container)).toBe(true)

      firePointer(button, 'pointerup', { buttons: 0 })
      fireEvent.click(button)
      expect(onClick).toHaveBeenCalledTimes(1)

      await advance(MINIMUM_PRESS_MS - 1)
      expect(isPressed(view.container)).toBe(true)

      await advance(1)
      expect(isPressed(view.container)).toBe(false)
    })

    // Losing onPointerDown leaves nothing to start the animation, so the
    // surface renders with the press never reaching it.
    it('still starts the press when the call site passes an onPointerDown', () => {
      const onPointerDown = vi.fn<() => void>()
      const view = render(
        <ListItem interactive onPointerDown={onPointerDown}>
          headline
        </ListItem>,
      )
      const button = view.getByRole('button')

      firePointer(button, 'pointerdown', { buttons: 1 })

      expect(onPointerDown).toHaveBeenCalledTimes(1)
      expect(isPressed(view.container)).toBe(true)
    })

    // A row that only presents takes no press handlers, since it is a <div>
    // nothing but a pointer can operate.
    it('refuses press handlers on a row that only presents', () => {
      const onClick = vi.fn<() => void>()
      const rows = [
        // @ts-expect-error -- a row that only presents takes no onClick
        <ListItem key="click" onClick={onClick} />,
        // @ts-expect-error -- nor onPointerDown
        <ListItem key="down" onPointerDown={onClick} />,
        // @ts-expect-error -- nor onPointerUp
        <ListItem key="up" onPointerUp={onClick} />,
        // @ts-expect-error -- nor onPointerLeave
        <ListItem key="leave" onPointerLeave={onClick} />,
        // @ts-expect-error -- nor onPointerCancel
        <ListItem key="cancel" onPointerCancel={onClick} />,
        // @ts-expect-error -- nor onContextMenu
        <ListItem key="menu" onContextMenu={onClick} />,
        // @ts-expect-error -- nor onClick when it says so outright
        <ListItem interactive={false} key="explicit" onClick={onClick} />,
      ]

      expect(rows).toHaveLength(7)
    })

    // A flag the call site only knows at run time still compiles, as long as
    // no press handler rides on it.
    it('takes a computed interactive flag without handlers', () => {
      const flags: boolean[] = [true, false]
      const view = render(
        <>
          {flags.map((flag) => (
            <ListItem interactive={flag} key={String(flag)}>
              headline
            </ListItem>
          ))}
        </>,
      )

      expect(view.getAllByRole('button')).toHaveLength(1)
    })

    // The type is the guard, and the runtime is unchanged: a presenting row
    // has no ripple to merge with, so the hook hands the six back untouched,
    // and a JavaScript caller that still passes one keeps it.
    it('keeps a handler a JavaScript caller hands a row that only presents', () => {
      const onClick = vi.fn<() => void>()
      // @ts-expect-error -- what a JavaScript caller can still pass
      const view = render(<ListItem onClick={onClick}>headline</ListItem>)

      fireEvent.click(rowIn(view.container))

      expect(onClick).toHaveBeenCalledTimes(1)
    })
  })
})
