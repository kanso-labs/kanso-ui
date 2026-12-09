import type { AriaAttributes, KeyboardEventHandler, MouseEvent } from 'react'
import type {
  ButtonProps,
  LinkProps,
  ToggleButtonProps,
} from 'react-aria-components'

import { createElement } from 'react'

// The four React Aria forwards on its own, and may combine with what a parent
// provides through context — a dialog's trigger names its dialog this way.
// Everything else it drops, so those stay out of the spread below rather
// than overriding a value React Aria computed.
const LABELLING = new Set([
  'aria-describedby',
  'aria-details',
  'aria-label',
  'aria-labelledby',
])

/**
 * What a component puts on the element itself, past React Aria: the `aria-*`
 * props it would drop, and the keyboard handlers it would wrap.
 *
 * React Aria forwards only the labelling attributes, which is right for the
 * states it manages but leaves a call site no way to mark a button as
 * expanded, pressed, or in control of something React Aria does not know
 * about. Its keyboard handlers stop propagation unless the handler asks
 * otherwise, which is its own convention rather than the DOM's; attached to
 * the element directly they bubble as a call site expects, and an Escape
 * pressed on a button inside a dialog still reaches the dialog.
 */
interface ElementProps {
  aria: AriaAttributes
  /**
   * Whether the control is unavailable: reached and read, but taking no
   * press. See {@link withoutInteractions}.
   */
  isUnavailable?: boolean
  onKeyDown?: KeyboardEventHandler<HTMLElement> | undefined
  onKeyUp?: KeyboardEventHandler<HTMLElement> | undefined
}

// The events an unavailable control keeps: focus, so it is reached and
// ringed, and hover, so a tooltip over it still opens. React Aria's own list
// for a pending button.
const KEPT_EVENTS =
  /Focus|Blur|Hover|Pointer(Enter|Leave|Over|Out)|Mouse(Enter|Leave|Over|Out)/

/** The `aria-*` props React Aria would drop, collected for {@link ElementProps}. */
function ariaAttributesOf(props: object): AriaAttributes {
  const aria: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('aria-') && !LABELLING.has(key)) {
      aria[key] = value
    }
  }
  return aria
}

/**
 * The `render` function for a React Aria `Button`: the element it would have
 * rendered, plus {@link ElementProps}, handed on to the call site's own
 * `render` when there is one. Built by a call rather than written inline at
 * the prop, which is what react-perf's no-new-function-as-prop is after.
 *
 * `createElement` rather than JSX, here and below: React Aria types the
 * props it hands over as a union of the elements it might have rendered, and
 * a spread of that union onto one tag does not type-check, where the plain
 * call takes any props object.
 */
function buttonRenderer(
  element: ElementProps,
  render: ButtonProps['render'],
): NonNullable<ButtonProps['render']> {
  return (domProps, state) => {
    const merged = withElementProps(domProps, element)
    if (render !== undefined) {
      return render(merged, state)
    }
    return createElement('button', merged)
  }
}

// An unavailable control's one click handler — see `withoutInteractions`.
function cancelActivation(event: MouseEvent<HTMLElement>) {
  event.preventDefault()
}

// React Aria's own keyboard handling comes first, then the call site's.
function chain<Event>(
  first: ((event: Event) => void) | undefined,
  second: ((event: Event) => void) | undefined,
) {
  if (second === undefined) {
    return first
  }
  return (event: Event) => {
    first?.(event)
    second(event)
  }
}

/**
 * The ids an element is described or labelled by, joined in order, the call
 * site's first, with the empty ones left out — so a component adding its own
 * description keeps the one a call site passed rather than replacing it.
 */
function joinIds(...ids: (string | undefined)[]) {
  return ids.filter((id) => id !== undefined && id !== '').join(' ')
}

/**
 * The same for a React Aria `Link`, handed on to the call site's own `render`
 * when there is one. React Aria expects an anchor while the link is enabled
 * and has somewhere to go, and a span in every other case — a disabled anchor
 * is no link at all, and one without `href` is a placeholder — and it leaves
 * `href` out of what it hands over in both span cases, which is what the
 * element is chosen from.
 */
function linkRenderer(
  element: ElementProps,
  render?: LinkProps['render'],
): NonNullable<LinkProps['render']> {
  return (domProps, state) => {
    const merged = withElementProps(domProps, element)
    if (render !== undefined) {
      return render(merged, state)
    }
    if (state.isDisabled || !('href' in merged)) {
      return createElement('span', { ...merged, href: undefined })
    }
    return createElement('a', merged)
  }
}

/**
 * The same for a React Aria `ToggleButton`. Written out rather than made
 * generic over `buttonRenderer`: React Aria hands a toggle button a render
 * state of its own — no `isPending`, plus `isSelected` — and a function
 * written against the plain button's state does not type-check where that
 * one is expected.
 */
function toggleButtonRenderer(
  element: ElementProps,
  render: ToggleButtonProps['render'],
): NonNullable<ToggleButtonProps['render']> {
  return (domProps, state) => {
    const merged = withElementProps(domProps, element)
    if (render !== undefined) {
      return render(merged, state)
    }
    return createElement('button', merged)
  }
}

function withElementProps<Props extends object>(
  domProps: Props,
  element: ElementProps,
) {
  if (element.isUnavailable === true) {
    return { ...withoutInteractions(domProps), ...element.aria }
  }
  const dom = domProps as Props & {
    onKeyDown?: KeyboardEventHandler<HTMLElement>
    onKeyUp?: KeyboardEventHandler<HTMLElement>
  }
  return {
    ...domProps,
    ...element.aria,
    onKeyDown: chain(dom.onKeyDown, element.onKeyDown),
    onKeyUp: chain(dom.onKeyUp, element.onKeyUp),
  }
}

/**
 * An unavailable control's props: every handler but focus and hover taken
 * off, so no pointer, key or click presses it, and one `onClick` put back
 * that cancels the click's default action. A submit button keeps its `type`,
 * so it is still its form's default button: Enter in a field submits a form
 * by firing a synthetic click on that button, and cancelling the click
 * cancels the submit, as it does a click of the button itself. A plain
 * button in its place would leave the form with no default button, and a
 * form with one field and no default button submits on Enter. Done here, on the props React Aria hands its
 * `render`, rather than on the call site's: those are the element's whole
 * set, a trigger's press from a parent's context included, so a
 * `DialogTrigger` or `MenuTrigger` around an unavailable button opens nothing
 * either. React Aria does the same for a pending button, which this is not: a
 * pending button draws a ring and says it is busy.
 */
function withoutInteractions<Props extends object>(domProps: Props): Props {
  const props = { ...domProps }
  for (const key of Object.keys(props)) {
    if (/^on[A-Z]/.test(key) && !KEPT_EVENTS.test(key)) {
      Reflect.set(props, key, undefined)
    }
  }
  Reflect.set(props, 'onClick', cancelActivation)
  return props
}

export type { ElementProps }

export {
  ariaAttributesOf,
  buttonRenderer,
  joinIds,
  linkRenderer,
  toggleButtonRenderer,
}
