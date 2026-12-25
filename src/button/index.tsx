import type { DOMAttributes, ReactNode, RefAttributes } from 'react'
import type {
  ButtonRenderProps,
  ClassNameOrFunction,
  ButtonProps as RACButtonProps,
  ToggleButtonProps as RACToggleButtonProps,
  StyleOrFunction,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  ProgressBar,
  Button as RACButton,
  Link as RACLink,
  ToggleButton as RACToggleButton,
} from 'react-aria-components'

import type { ElementProps } from '../render/aria'

import { useToggleGroupDisabled } from '../hooks/useToggleGroupDisabled'
import { useMessages } from '../i18n'
import {
  buttonRenderer,
  linkRenderer,
  toggleButtonRenderer,
} from '../render/aria'
import { IndeterminateRing } from '../ring'
import { ringStyles } from '../ring/styles'
import { kansoDisabled } from '../styles/kanso-disabled'
import { mergeStatefulStyles } from '../styles/merge'
import { useRadioItem } from '../toggle-group'
import { useButtonBase, useOwnPress } from './hooks'
import { buttonBaseStyles } from './styles'

// The press-button core Button and IconButton both render through. A button
// is React Aria's `Button`, its `Link` once given `href`, or its
// `ToggleButton` inside a selecting group, and around each this adds what
// React Aria leaves out: the ripple, the disabled state a parent's context
// sets, the `aria-*` props and keyboard handlers it would drop or wrap, and
// the ring drawn over the label while the button is pending, with the
// `aria-busy` that says so. Each component
// brings its own classes, as a function of the render state, and the call
// site's `className` and `style` are merged over them.
//
// **The classes are told a button is pressed only while it is being
// pressed.** React Aria reports an overlay's trigger pressed for as long as
// the overlay is open — `DialogTrigger` and `MenuTrigger` through the press
// context, `Select` through `ButtonContext` — so a Button or IconButton that
// opened a menu, popover or dialog took its pressed corner and held it,
// with its hover layer off, until the overlay closed. The pressed corner is
// the short answer to a press, and an open trigger is not one, so the state
// the component's classes see has `isPressed` only while a pointer or a key
// is actually pressing it, from `useOwnPress`. An open trigger therefore
// rests as it did before it opened and still answers the pointer. A call
// site's own `className` and `style` functions are handed React Aria's state
// unchanged, as is its `data-pressed`.
//
// **An unavailable button is reached and read, and takes no press.** It is
// a button an action cannot be taken with for now, for a reason the
// component draws in words — Button beside its label, IconButton in its
// tooltip. Unlike a disabled button it stays enabled to React Aria, so it
// keeps its place in the tab order and is read with its name, and its
// element says `aria-disabled="true"`. What would press it is taken off the
// element — see `withoutInteractions` in src/render/aria.tsx — and a link
// loses its `href`, so it is React Aria's link with nowhere to go: a
// focusable `<span>` with the role of a link, which nothing can follow. The
// ripple stays off, and the component's classes are told, through
// `isUnavailable`, so they can draw it.
//
// One module rather than a copy in each, since the copies had already drifted
// once: IconButton read `ButtonContext` for a parent's disabled state and
// Button did not. Not a component of the library's own and not exported from
// the package; see `src/row` for the same arrangement around a list's row.

/**
 * Whether a button is unavailable, and why. Written apart from the three
 * forms, which it crosses: a plain button and a link may be unavailable, and
 * a toggle may not. Each branch names what the other refuses, so a reason
 * beside `isDisabled`, `isPending` or a toggle's props is a compile error
 * rather than two states drawn at once. The reason may be `undefined`, so a
 * call site can pass one only while it holds — `offline ? reason :
 * undefined`.
 */
type ButtonAvailability =
  | {
      defaultSelected?: never
      /** Refused beside `unavailableReason`: a button is one or the other. */
      isDisabled?: false
      /** Refused beside `unavailableReason`: a button is one or the other. */
      isPending?: false
      isSelected?: never
      onChange?: never
      /**
       * Why the button cannot be used for now, in words, such as "Needs a
       * connection". Given one, the button is unavailable rather than
       * disabled: it stays in the tab order and is read, with the reason as
       * its description, and it takes no press — no `onPress`, no click and
       * no submit, and a link goes nowhere. It is drawn over no fill inside
       * a dashed 1px edge, with its label in `ink-muted` and the
       * not-allowed cursor, so the state does not rest on colour.
       *
       * Refused beside `isDisabled`, `isPending` and a toggle's props.
       */
      unavailableReason?: string
    }
  | { unavailableReason?: undefined }

type ButtonBaseProps = {
  children?: ReactNode
  /**
   * The component's own classes, from the render state. The call site's
   * `className` and `style` are merged over them.
   */
  classes: (state: ButtonClassesState) => ReturnType<typeof stylex.props>
  className?: ClassNameOrFunction<ButtonState>
  disableRipple?: boolean
  href?: string
  /**
   * A toggle's state, for a button that reports one through `aria-pressed`.
   * Left undefined, the button reports none. Handed to every function of the
   * render state, so the classes can draw it.
   */
  isSelected?: boolean
  /**
   * Whether the button is unavailable — see the header. The component draws
   * the reason and describes the button by it.
   */
  isUnavailable?: boolean
  pendingLabel?: string
  rel?: string
  style?: StyleOrFunction<ButtonState>
  target?: string
} & ButtonDOMProps &
  RefAttributes<HTMLAnchorElement | HTMLButtonElement>

// The state a component's own classes are handed: the render state above,
// and whether the button is pending, so the classes can draw it. React
// Aria's `Button` reports that and its `Link` and `ToggleButton` do not, so
// it is optional — a link, and a toggle in a selecting group, are never
// pending — and it stays out of ButtonState, which a call site's own
// `className` and `style` are written against. `isUnavailable` is
// ButtonBase's own, for the same classes — see the header.
type ButtonClassesState = ButtonState & {
  isPending?: boolean
  isUnavailable?: boolean
}

// The props a button hands React Aria. React Aria types the global DOM events
// — pointer, mouse, touch, wheel and the rest — against the element each
// component renders, and a handler written for a <button> does not type-check
// against an <a>. The keys are retyped against HTMLElement here so one set of
// props serves both forms; the events React Aria defines itself (press,
// focus, keyboard) keep its types, since it hands those its own event objects.
type ButtonDOMProps = Omit<
  RACButtonProps,
  'children' | 'className' | 'style' | GlobalEventKey
> &
  Pick<DOMAttributes<HTMLElement>, GlobalEventKey>

/**
 * The three forms a button takes, of which a call site writes exactly one:
 * a plain button, a link, or a toggle. Each names the props of the other two
 * as `never`, so a combination the rendered form would ignore — a toggle
 * given `href`, a link given `isPending` — is a compile error rather than a
 * prop that silently does nothing.
 */
type ButtonForm = ButtonLinkForm | ButtonPressForm | ButtonToggleForm

type ButtonLinkForm = {
  defaultSelected?: never
  /**
   * Where the button leads. Given one, the button is rendered as a link —
   * an `<a>`, announced as the link it is — with the same styles and ripple.
   * A link is never a toggle and never pending, and `render`, `type` and the
   * form props apply to the other two forms only.
   */
  href: string
  isPending?: never
  isSelected?: never
  onChange?: never
  pendingLabel?: never
  /** The link's `rel`. */
  rel?: string
  /** The link's `target`. */
  target?: string
}

type ButtonPressForm = {
  defaultSelected?: never
  href?: never
  isSelected?: never
  onChange?: never
  rel?: never
  target?: never
}

// The render state React Aria's three elements share. A className or style
// function written against it serves the button, the link and the toggle
// alike; `isPending` belongs to the button alone, and `isCurrent` to the
// link, so neither is here. What the button draws while pending is decided
// in `buttonContent`, which sees React Aria's own state rather than this one.
//
// `isSelected` is optional because only the toggle has one: React Aria hands
// the button and the link a state without it and the toggle a state with
// it, and a parameter type this wide accepts either.
type ButtonState = Pick<
  ButtonRenderProps,
  'isDisabled' | 'isFocused' | 'isFocusVisible' | 'isHovered' | 'isPressed'
> & { isSelected?: boolean }

type ButtonToggleForm = {
  /**
   * Whether a toggle starts selected, when it keeps its own state. Passing
   * this, `isSelected` or `onChange` is what makes the button a toggle.
   */
  defaultSelected?: boolean
  href?: never
  /**
   * Whether a toggle is selected, when the call site holds the state. Pass
   * it with `onChange`; passing this, `defaultSelected` or `onChange` is what
   * makes the button a toggle. A value still loading may be `undefined` for a
   * while: the button stays the same element when it arrives.
   *
   * On an IconButton, a toggle draws a different glyph while it is
   * selected — a filled one in place of the outlined one it rests with — and
   * a `standard` one must: it has no container, so without a second glyph
   * its selection shows only as `ink` against `ink-muted`, under 3:1.
   */
  isSelected?: boolean
  /**
   * Called with the new state when a toggle is pressed. Passing this,
   * `isSelected` or `defaultSelected` is what makes the button a toggle.
   */
  onChange?: (isSelected: boolean) => void
  rel?: never
  target?: never
}

type GlobalEventKey = Exclude<
  keyof DOMAttributes<HTMLElement> & keyof RACButtonProps,
  'onBlur' | 'onClick' | 'onFocus'
>

type ToggleButtonBaseProps = {
  children?: ReactNode
  /** As for ButtonBase, handed `isSelected` as well. */
  classes: (state: ButtonState) => ReturnType<typeof stylex.props>
  className?: ClassNameOrFunction<ButtonState>
  defaultSelected?: boolean
  disableRipple?: boolean
  isSelected?: boolean
  onChange?: (isSelected: boolean) => void
  style?: StyleOrFunction<ButtonState>
} & ButtonDOMProps &
  RefAttributes<HTMLAnchorElement | HTMLButtonElement>

// A pending button says it is busy on the element itself. React Aria marks
// it disabled and nests the ring's progress bar inside it, but a button's
// children are presentational, and assistive technology that flattens them
// never announces the bar. Only the button takes it, since a link is never
// pending, and a call site's own `aria-busy` still wins.
function busyElement(element: ElementProps, isPending: boolean) {
  return isPending
    ? { ...element, aria: { 'aria-busy': true, ...element.aria } }
    : element
}

/**
 * A button drawn with the classes a component hands it: React Aria's
 * `Button`, or its `Link` given `href`. See the header.
 */
function ButtonBase({
  children,
  classes,
  href,
  isPending = false,
  isSelected,
  isUnavailable = false,
  pendingLabel,
  rel,
  render,
  target,
  ...input
}: ButtonBaseProps) {
  const messages = useMessages()
  // The second argument keeps the ripple off, which an unavailable button
  // wants as a pending one does.
  const base = useButtonBase(input, isPending || isUnavailable)
  const { disabled, props, ref, ripple } = base
  const press = useOwnPress(props.onPressChange)
  const merged = mergeStatefulStyles(
    pressedByPress(classes, press.isPressing, isUnavailable),
    props,
  )

  // A toggle is still React Aria's `Button`, which knows nothing of a
  // selected state, so the state goes onto the element as `aria-pressed` and
  // into every function of the render state from here. Being the same
  // component as the plain button is what keeps a button the same element
  // when it becomes a toggle — `isSelected` arriving once its data loads.
  const element = unavailableElement(
    isSelected === undefined
      ? base.element
      : {
          ...base.element,
          aria: { ...base.element.aria, 'aria-pressed': isSelected },
        },
    isUnavailable,
  )
  const styleProps =
    isSelected === undefined
      ? merged
      : {
          className: (state: Parameters<typeof merged.className>[0]) =>
            merged.className({ ...state, isSelected }),
          style: (state: Parameters<typeof merged.style>[0]) =>
            merged.style({ ...state, isSelected }),
        }

  if (href !== undefined) {
    return (
      <RACLink
        // An unavailable link has nowhere to go — see the header.
        href={isUnavailable ? undefined : href}
        isDisabled={disabled}
        ref={ref}
        rel={isUnavailable ? undefined : rel}
        render={linkRenderer(element)}
        target={isUnavailable ? undefined : target}
        {...ripple.handlers}
        {...props}
        onPressChange={press.onPressChange}
        {...styleProps}
      >
        {children}
        {ripple.surface}
      </RACLink>
    )
  }

  return (
    <RACButton
      isDisabled={disabled}
      isPending={isPending}
      ref={ref}
      render={buttonRenderer(
        busyElement(element, isPending),
        selectedRender(render, isSelected),
      )}
      {...ripple.handlers}
      {...props}
      onPressChange={press.onPressChange}
      {...styleProps}
    >
      {buttonContent(
        children,
        pendingLabel ?? messages.loading,
        ripple.surface,
      )}
    </RACButton>
  )
}

// What the button draws: its label, hidden while the button is pending, with
// the ring over it. The ring is Kanso's spinner, which its ProgressIndicator
// page draws at 24px "in rows, buttons and small areas": 24 in every size,
// rather than the label's size, so a pending button shows the same ring
// wherever it sits. It fits the smallest, the 32px `xs`, with 4px to spare
// above and below. It takes the button's own content colour rather than the
// accent, which on an accent button is the fill itself and so invisible. The
// label stays in the flow so the button keeps its width, which is what stops
// a form jumping the moment it is submitted.
// It is the ring from `src/ring` inside React Aria's `ProgressBar`, which is
// what ProgressIndicator renders for it, without the rest of that component.
// React Aria wants the progress bar in the accessibility tree as soon as the
// button goes pending, so it is rendered from the render state rather than
// after a delay.
//
// Built by a call rather than written inline at the prop, which is what
// react-perf's no-new-function-as-prop is after; the React Compiler
// memoises the result on its inputs.
function buttonContent(
  children: ReactNode,
  pendingLabel: string,
  surface: ReactNode,
) {
  return (state: ButtonRenderProps) => (
    <>
      <span
        {...stylex.props(
          buttonBaseStyles.label,
          state.isPending && buttonBaseStyles.labelPending,
        )}
      >
        {children}
      </span>
      {state.isPending ? (
        <span
          {...stylex.props(
            buttonBaseStyles.pending,
            state.isDisabled && buttonBaseStyles.pendingDisabled,
            state.isDisabled && kansoDisabled.opacityContent,
          )}
        >
          <ProgressBar
            aria-label={pendingLabel}
            isIndeterminate
            {...stylex.props(ringStyles.root)}
          >
            <IndeterminateRing diameter="24px" inherit />
          </ProgressBar>
        </span>
      ) : null}
      {surface}
    </>
  )
}

// The component's classes, handed a state that is pressed only while the
// button is being pressed — see the header.
function pressedByPress(
  classes: ButtonBaseProps['classes'],
  isPressing: boolean,
  isUnavailable: boolean,
) {
  return (state: ButtonClassesState) =>
    classes({
      ...state,
      isPressed: state.isPressed && isPressing,
      isUnavailable,
    })
}

// A toggle drawn through ButtonBase hands a call site's `render` the state of
// React Aria's plain button, which has no `isSelected`; this fills it in.
function selectedRender(
  render: RACButtonProps['render'],
  isSelected: boolean | undefined,
): RACButtonProps['render'] {
  if (render === undefined || isSelected === undefined) {
    return render
  }
  // Through a binding rather than as a literal at the call: React Aria types
  // the state as its plain button's, and a call site's `render` is written
  // against ButtonState, which is that plus `isSelected`.
  return (props, state) => {
    const selected = { ...state, isSelected }
    return render(props, selected)
  }
}

/**
 * A toggle in a selecting group, drawn with the classes a component hands
 * it: React Aria's `ToggleButton`, which is what takes part in the group's
 * selection and reports its state through `aria-pressed`. A toggle on its
 * own is ButtonBase given `isSelected` instead — see there. React Aria's
 * toggle takes no pending state, so `isPending` reaches it only to keep the
 * ripple off.
 */
function ToggleButtonBase({
  children,
  classes,
  defaultSelected,
  isPending = false,
  isSelected,
  onChange,
  render,
  ...input
}: ToggleButtonBaseProps) {
  // A selecting ButtonGroup disables its toggles through React Aria's group
  // state, which no prop here carries, so the ripple would stay on in a
  // disabled group and answer a press with an animation. Handed on as the
  // toggle's own `isDisabled`, which is what React Aria makes of it anyway.
  const disabledByGroup = useToggleGroupDisabled(input.id)
  const { disabled, element, props, ref, ripple } = useButtonBase(
    disabledByGroup ? { ...input, isDisabled: true } : input,
    isPending,
  )
  // A ButtonGroup choosing one button at a time is a radio group, and this
  // is each button's part in it; see src/toggle-group.
  const radio = useRadioItem(input.id)

  return (
    <RACToggleButton
      {...radio}
      defaultSelected={defaultSelected}
      isDisabled={disabled}
      isSelected={isSelected}
      onChange={onChange}
      ref={ref}
      render={toggleButtonRenderer(element, toggleRender(render))}
      {...ripple.handlers}
      {...props}
      {...mergeStatefulStyles(classes, props)}
    >
      {toggleContent(children, ripple.surface)}
    </RACToggleButton>
  )
}

// What a toggle draws: its label and the ripple. No pending ring — see
// ToggleButtonBase. Built by a call for the reason `buttonContent` is.
function toggleContent(children: ReactNode, surface: ReactNode) {
  return () => (
    <>
      {children}
      {surface}
    </>
  )
}

// A call site's `render` is written for React Aria's button, whose render
// state says whether it is pending; a toggle's says nothing of it, and a
// toggle never is. So the toggle hands that function its own state with
// `isPending` filled in, which is what lets one `render` prop serve a button
// whichever element it turns out to be.
function toggleRender(
  render: RACButtonProps['render'],
): RACToggleButtonProps['render'] {
  if (render === undefined) {
    return undefined
  }
  return (props, state) => render(props, { ...state, isPending: false })
}

// An unavailable button's element: marked `aria-disabled`, over whatever the
// call site wrote there, and stripped of what would press it — see the
// header.
function unavailableElement(element: ElementProps, isUnavailable: boolean) {
  return isUnavailable
    ? {
        ...element,
        aria: { ...element.aria, 'aria-disabled': true },
        isUnavailable,
      }
    : element
}

export type {
  ButtonAvailability,
  ButtonClassesState,
  ButtonDOMProps,
  ButtonForm,
  ButtonLinkForm,
  ButtonPressForm,
  ButtonState,
  ButtonToggleForm,
}

export { ButtonBase, ToggleButtonBase }
