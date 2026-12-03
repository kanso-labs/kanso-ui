'use client'

// React's event types are aliased because `useHandleDrag` also constructs a
// DOM `PointerEvent`. Imported unaliased, the name shadows that constructor:
// TypeScript still resolves the call to the global, since a type-only import
// takes no value name, but a reader and a static analyser alike read it as
// React's type, which has no runtime value behind it at all.
import type {
  MouseEvent as ReactMouseEvent,
  ReactNode,
  PointerEvent as ReactPointerEvent,
  RefAttributes,
} from 'react'
import type {
  SwitchFieldProps as RACSwitchFieldProps,
  SwitchButtonRenderProps,
  SwitchFieldRenderProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useCallback, useRef, useState } from 'react'
import { SwitchButton, SwitchField } from 'react-aria-components'

import type { AccessibleName } from '../../render/name'

import { ControlLabel } from '../../control'
import { controlStyles } from '../../control/styles'
import { FieldMessage } from '../../field'
import { invalidFrom, useFieldValidationBehavior } from '../../field/root'
import { CheckGlyph, CloseGlyph } from '../../glyphs'
import { usePressType } from '../../hooks/usePressType'
import { useRipple } from '../../hooks/useRipple'
import { focus } from '../../styles/focus'
import { mergeStatefulStyles } from '../../styles/merge'
import { controlLayers } from '../../styles/state-layer'
import {
  colors,
  motion,
  radii,
  stateLayerOpacity,
} from '../../tokens/design.tokens.stylex'

// Kanso's Switch page (`k-switch`): a 52 by 32px pill track with a 2px edge.
// Off, the track is `surface-sunken` inside an `outline` edge, with a 16px
// `outline` thumb at its start. On, the track fills with `ink`, edge and all,
// and the thumb grows to 22px of `on-ink` at its end. The state shows in shape
// — the thumb's size and place — and in fill — an empty or a full track — not
// in hue, so it reads in greyscale; there is no green and no "On" text.
// Disabled, the track empties, and its edge and the thumb drop to `ink` at
// Kanso's 38%, the thumb keeping its size and place.
//
// Material Design's expressive forms stay, as the owner asks, in Kanso's
// colours: the pressed thumb grows to 28px and follows a drag, and the thumb
// can hold an icon when asked for. The thumb slides and grows over Kanso's
// 300ms on its spring, `spring-fast`, and the track fills over 150ms on the
// standard curve; reduced motion takes both at once.
//
// The thumb sits in Material Design's 40dp state layer, which Kanso's states
// guide keeps: `ink` at Kanso's 8% under a hovering pointer, 10% for a
// keyboard's focus and 12% while pressed, the flat pressed layer giving way to
// the ripple while it draws so a press is 12% once. The focus ring is
// Kanso's, 2px of `focus-ring` 2px outside the track, following its pill.
// While any of the three is drawn, the thumb of a switch that is off turns
// `ink-muted`, as Material Design's off handle darkens in the same states:
// the layer darkens the track around it, and the `outline` thumb against that
// ground fell under 3:1 in light, where `ink-muted` holds above 4.5.
//
// The icon forms: `icon` draws on the selected thumb, and `unselectedIcon`
// adds one to the thumb that is off. An off thumb holding an icon is 22px, as
// an on one is. The icon is `ink` in the `on-ink` thumb, and `surface-sunken`
// in the `outline` thumb that is off. Either prop takes `true` for the glyph
// of its own, the check on and the cross off, or a node to draw in its place.
// The thumb sets the 16px as a font size and the colour as `color`, so a
// `1em` icon in `currentColor` takes both, as the README asks of every icon.
//
// Kanso gives a switch no error state, so an invalid switch takes Kanso's
// error colour, `critical`, on its edge, and on the thumb while it is off;
// on, the track keeps its ink fill and the thumb its `on-ink`, so the switch
// still reads as on inside a critical edge. The state layer is `critical`
// either way, and a disabled switch keeps its disabled colours. Under forced
// colours the error colour goes with every other, and the switch keeps the
// mapping below, so there the message says what is wrong.
//
// React Aria's `SwitchField` is the root, a div holding the description and
// error slots; its `SwitchButton` is the label around a visually hidden
// input, and everything drawn is that label's children, chosen from the
// render state React Aria hands them. The field is the two-column grid the
// checkbox uses, with the label `display: contents`, so the description and
// error line up under the text. A disabled switch's reason, as Kanso's page
// asks for one, is its `description`. The adjacent label is Kanso's `t-body`
// in `ink`, the same whichever way the switch is, 12px after the track.
//
// The pressed thumb follows the pointer: it grows, travels with the drag, and
// the switch flips when it is released past the middle of the track or
// springs back when it is not. React Aria's `SwitchButton` has no drag of its
// own, so the travel is this component's — see `useHandleDrag`.
//
// Under forced colours the switch names system colours for its fills. That
// mode paints an author's fill in the page's own `Canvas`, so the thumb
// vanished and on and off drew the same empty pill; a system colour is kept
// rather than repainted. Off is a `ButtonText` thumb in an empty track with
// a `ButtonText` edge. On is a `HighlightText` thumb in a track filled with
// `Highlight`, the pair the mode gives whatever is chosen, with the check in
// `Highlight` over the thumb. Disabled, the same shapes are `GrayText`, and
// the thumb of a switch that is on is emptied to `Canvas` so it still shows
// against its track. Every style that sets a fill repeats its branch, since
// one written without the query replaces the property whole, branch and all.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// Kanso's disabled content, `ink` at 38%, over whatever is behind it.
const DISABLED = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`

const styles = stylex.create({
  // `display: contents`, so the control and the label text sit in the
  // field's two columns themselves. The label element is still what a click
  // on either activates.
  button: {
    display: 'contents',
  },
  // The 40dp state layer the page draws, with the track centred in it, and
  // the page's 48dp target reached by a transparent box over the one axis
  // that is short — the track's own 52 already clears it across. Out of flow,
  // so the row keeps the height it had. src/control/styles.ts carries the
  // same pair for the checkbox and the radio button, and the reasoning for
  // both.
  control: {
    '::before': {
      content: '""',
      insetBlock: '-4px',
      insetInline: 0,
      position: 'absolute',
    },
    alignItems: 'center',
    blockSize: '40px',
    boxSizing: 'border-box',
    cursor: 'pointer',
    display: 'flex',
    flexShrink: 0,
    inlineSize: '52px',
    justifyContent: 'center',
    position: 'relative',
  },
  glyph: {
    blockSize: '16px',
    display: 'block',
    inlineSize: '16px',
  },
  // The handle itself, centred in its travelling box and sized by state. Its
  // `color` and `fontSize` are the icon's, off here and on in `handleOn`.
  // Under forced colours an off icon is `ButtonFace`, the colour paired with
  // the handle's `ButtonText`.
  // The size grows on Kanso's spring over its 300ms, and the colour fades on
  // the standard curve over 150ms, as Kanso's page times the two.
  handle: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    alignItems: 'center',
    backgroundColor: { default: colors.outline, [FORCED_COLORS]: 'ButtonText' },
    blockSize: '16px',
    borderRadius: radii.circle,
    boxSizing: 'border-box',
    color: {
      default: colors.surfaceSunken,
      [FORCED_COLORS]: 'ButtonFace',
    },
    display: 'flex',
    fontSize: '16px',
    inlineSize: '16px',
    justifyContent: 'center',
    transitionDuration: `${motion.durationShort2}, ${motion.durationMedium2}, ${motion.durationMedium2}`,
    transitionProperty: 'background-color, block-size, inline-size',
    transitionTimingFunction: `${motion.easingStandard}, ${motion.easingSpringFast}, ${motion.easingSpringFast}`,
  },
  // Off, under a hover, focus or pressed layer: `ink-muted`, so the thumb
  // keeps its 3:1 against the track the layer has darkened. Under forced
  // colours there is no layer, and the thumb stays `ButtonText`.
  handleActive: {
    backgroundColor: {
      default: colors.inkMuted,
      [FORCED_COLORS]: 'ButtonText',
    },
  },
  // Under forced colours a disabled off icon is `Canvas`, the colour paired
  // with the handle's `GrayText`.
  handleDisabled: {
    backgroundColor: { default: DISABLED, [FORCED_COLORS]: 'GrayText' },
    color: { default: colors.kansoSurface, [FORCED_COLORS]: 'Canvas' },
  },
  // The error state's three — see the comment at the top of this file. Each
  // repeats the forced-colours value of the style it replaces.
  handleError: {
    backgroundColor: {
      default: colors.critical,
      [FORCED_COLORS]: 'ButtonText',
    },
  },
  // On: 22px of `on-ink`, the icon in `ink`.
  handleOn: {
    backgroundColor: {
      default: colors.onInk,
      [FORCED_COLORS]: 'HighlightText',
    },
    blockSize: '22px',
    color: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    inlineSize: '22px',
  },
  // On and disabled, the thumb keeps its size and place in `ink` at 38%, as
  // the track around it empties, and an icon in it shows the surface.
  handleOnDisabled: {
    backgroundColor: { default: DISABLED, [FORCED_COLORS]: 'GrayText' },
    color: { default: colors.kansoSurface, [FORCED_COLORS]: 'Canvas' },
  },
  handlePressed: {
    blockSize: '28px',
    inlineSize: '28px',
  },
  // An off thumb with an icon in it, the size the on thumb is.
  handleWithIcon: {
    blockSize: '22px',
    inlineSize: '22px',
  },
  // The 40dp state layer, centred on the handle: the ripple's host, and
  // where hover and press are painted.
  layer: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    backgroundColor: 'transparent',
    blockSize: '40px',
    borderRadius: radii.circle,
    boxSizing: 'border-box',
    // The ripple's colour, which it takes as `currentColor`.
    color: colors.ink,
    inlineSize: '40px',
    inset: '-6px',
    position: 'absolute',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'background-color',
    transitionTimingFunction: motion.easingStandard,
  },
  // The thumb's travelling box: the pressed thumb's 28px, centred 16px from
  // the start of the track while off and 16px from its end while on, which
  // is where Kanso's thumbs sit to within a pixel. The insets are measured
  // from inside the track's 2px edge, so zero puts the box's centre 16px
  // from the edge. It slides on Kanso's spring, over its 300ms.
  seat: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    alignItems: 'center',
    blockSize: '28px',
    boxSizing: 'border-box',
    display: 'flex',
    inlineSize: '28px',
    insetBlockStart: 0,
    insetInlineStart: 0,
    justifyContent: 'center',
    position: 'absolute',
    transitionDuration: motion.durationMedium2,
    transitionProperty: 'inset-inline-start',
    transitionTimingFunction: motion.easingSpringFast,
  },
  // Where the drag has put the handle, between the two ends. A dynamic
  // style, since StyleX compiles its classes ahead of time and the number
  // comes from the pointer — it is written to a custom property inline.
  seatAt: (offset: number) => ({
    insetInlineStart: `${offset}px`,
  }),
  // A handle that can be dragged keeps a touch that lands on it. Left to the
  // browser, a finger moving across the handle is read as a pan of the page,
  // which takes the pointer and cancels the drag before it can settle. The
  // state layer is inside the seat, so a touch on its wider 40dp is kept too.
  // React Aria sets the same on its slider's thumb and track, and Table's
  // resizer here does too.
  seatDraggable: {
    touchAction: 'none',
  },
  // Following the pointer: the travel is the drag itself, so the transition
  // is off until the handle is let go.
  seatDragging: {
    transitionDuration: '0s',
  },
  seatOn: {
    insetInlineStart: '20px',
  },
  track: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    backgroundColor: {
      default: colors.surfaceSunken,
      [FORCED_COLORS]: 'Canvas',
    },
    blockSize: '32px',
    borderColor: { default: colors.outline, [FORCED_COLORS]: 'ButtonText' },
    borderRadius: radii.kansoPill,
    borderStyle: 'solid',
    borderWidth: '2px',
    boxSizing: 'border-box',
    flexShrink: 0,
    inlineSize: '52px',
    position: 'relative',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'background-color, border-color',
    transitionTimingFunction: motion.easingStandard,
  },
  // Disabled, on or off, the track empties and its edge is `ink` at 38%:
  // the thumb's size and place are what still say which way it is.
  trackDisabled: {
    backgroundColor: { default: 'transparent', [FORCED_COLORS]: 'Canvas' },
    borderColor: { default: DISABLED, [FORCED_COLORS]: 'GrayText' },
  },
  trackError: {
    borderColor: { default: colors.critical, [FORCED_COLORS]: 'ButtonText' },
  },
  trackOn: {
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
  },
  trackOnError: {
    borderColor: { default: colors.critical, [FORCED_COLORS]: 'Highlight' },
  },
})

// Kanso's state layers over the thumb: `ink` at 8% under a hovering pointer,
// 10% for a keyboard's focus and 12% while pressed, on or off, and `critical`
// while the switch is invalid. The pressed layer is the flat one, for a press
// the ripple is not drawing.
// They are `controlLayers`, shared from src/styles/state-layer.ts.

// How far the seat travels: the track's 48dp inside its 2dp rule, less the
// seat's own 28dp.
const TRAVEL = 20

// How far a press has to move before it is a drag, by the pointer making it.
// Anything moves a little between pressing and lifting, and a press inside
// this is still a tap, which flips the switch. A mouse moves a pixel or two,
// so a quarter of the travel is room enough. A finger drifts further on an
// ordinary tap — 6 to 10px was common — and under that same 5px the tap was
// read as a drag let go before the middle, which settled where it began and
// dropped the tap without a sign. A finger and a pen take half the travel,
// the platforms' own touch slop; a drag past it is past the middle too.
const MOUSE_SLOP = TRAVEL / 4
const TOUCH_SLOP = TRAVEL / 2

type Drag = ReturnType<typeof useHandleDrag>

type Ripple = ReturnType<typeof useRipple<HTMLLabelElement>>

type SwitchProps = {
  /**
   * The label, beside the switch. A switch that a row labels some other way
   * leaves it out and passes `aria-label` or `aria-labelledby` instead — one
   * of the three is required, since a switch with none is announced as an
   * unnamed switch.
   *
   * A link or a button in it acts on its own, as in a native label, and
   * leaves the switch as it was. A press anywhere else in the label toggles
   * it.
   */
  children?: ReactNode
  /**
   * A hint under the label. Replaced by `error` when there is one, so the
   * two never stack.
   */
  description?: string
  /**
   * The problem with the current value, in words. Its presence is what puts
   * the switch in its error state — the `critical` edge on the track, and on
   * the thumb while it is off, the message and `aria-invalid` follow from it.
   *
   * Outside a `Form` the message line arrives with the message, so the
   * field grows when this does and moves what is under it. A `Form` holds
   * that space from the start; so does a permanent `description`.
   */
  error?: string
  /**
   * The icon in the thumb while the switch is on: `true` for the check,
   * Material Design's "icon on selected switch" form, or a node to draw in its
   * place. The thumb draws it at 16px in `ink`, so give a node `1em` square in
   * `currentColor`.
   * @default false
   */
  icon?: ReactNode
  /**
   * The icon in the thumb while the switch is off: `true` for the cross, or a
   * node to draw in its place. Given with `icon`, it is Material Design's form
   * with an icon in both states, and the off thumb grows to the on thumb's
   * 22px to hold it.
   * @default false
   */
  unselectedIcon?: ReactNode
} & AccessibleName &
  Omit<RACSwitchFieldProps, 'children' | 'isInvalid' | 'validationBehavior'>

// What the label draws, chosen from the render state React Aria hands it.
// Built by a call rather than written inline at the prop, which is what
// react-perf's no-new-function-as-prop is after; the React Compiler memoises
// the result on its inputs. The ripple's surface goes on the state layer
// while the switch can change, and is left off while it cannot, since a press that changes nothing should not look like one.
// `rippling` is whether the ripple draws the press, which is when the flat
// pressed layer steps aside.
function buttonContent(
  children: ReactNode,
  icons: { off: ReactNode; on: ReactNode },
  ripple: Ripple,
  rippling: boolean,
  drag: Drag,
) {
  return (state: SwitchButtonRenderProps) => {
    const interactive = !state.isDisabled && !state.isReadOnly
    const on = state.isSelected
    const error = state.isInvalid
    const dragging = interactive && drag.offset !== null
    const iconShown = on ? icons.on : icons.off

    return (
      <>
        <span
          {...stylex.props(
            styles.control,
            state.isReadOnly && controlStyles.controlReadOnly,
            state.isDisabled && controlStyles.controlDisabled,
          )}
        >
          <span
            {...stylex.props(
              styles.track,
              on && styles.trackOn,
              state.isInvalid && (on ? styles.trackOnError : styles.trackError),
              state.isDisabled && styles.trackDisabled,
              state.isFocusVisible && focus.kansoRingVisible,
            )}
          >
            <span
              {...(interactive ? drag.handlers(on) : {})}
              {...stylex.props(
                styles.seat,
                on && styles.seatOn,
                interactive && styles.seatDraggable,
                dragging && styles.seatDragging,
                dragging && styles.seatAt(drag.offset ?? 0),
              )}
            >
              <span
                {...stylex.props(
                  styles.layer,
                  interactive &&
                    state.isHovered &&
                    !(state.isPressed && rippling) &&
                    (error
                      ? controlLayers.errorHovered
                      : controlLayers.hovered),
                  interactive &&
                    state.isFocusVisible &&
                    (error
                      ? controlLayers.errorFocused
                      : controlLayers.focused),
                  interactive &&
                    state.isPressed &&
                    !rippling &&
                    (error
                      ? controlLayers.errorPressed
                      : controlLayers.pressed),
                )}
              >
                {interactive ? ripple.surface : null}
              </span>
              <span
                {...stylex.props(
                  styles.handle,
                  on && styles.handleOn,
                  !on &&
                    !state.isInvalid &&
                    interactive &&
                    (state.isHovered ||
                      state.isFocusVisible ||
                      state.isPressed ||
                      dragging) &&
                    styles.handleActive,
                  !on && state.isInvalid && styles.handleError,
                  !on && drawsIcon(icons.off) && styles.handleWithIcon,
                  (dragging || (interactive && state.isPressed)) &&
                    styles.handlePressed,
                  state.isDisabled &&
                    (on ? styles.handleOnDisabled : styles.handleDisabled),
                )}
              >
                {iconShown}
              </span>
            </span>
          </span>
        </span>
        <ControlLabel state={state} wide>
          {children}
        </ControlLabel>
      </>
    )
  }
}

// Whether a handle icon prop draws anything: `false`, `null` and `undefined`
// leave the handle empty, and so at its own size.
function drawsIcon(icon: ReactNode) {
  return icon !== false && icon !== null && icon !== undefined
}

// The button and the line under it, from the field's render state: the
// description fades with a disabled switch, as its label does. Built by a
// call for the same reason as `buttonContent`.
function fieldContent(
  button: ReactNode,
  description: string | undefined,
  error: string | undefined,
) {
  return ({ isDisabled }: SwitchFieldRenderProps) => (
    <>
      {button}
      <div {...stylex.props(controlStyles.messages)}>
        <FieldMessage
          description={description}
          error={error}
          indent="wide"
          inset={false}
          isDisabled={isDisabled}
        />
      </div>
    </>
  )
}

/**
 * A switch that turns a setting on or off, with its label and optionally a
 * description or an error under it. Its state is React Aria's: pass
 * `isSelected` with `onChange` to control it, or `defaultSelected` to let it
 * keep its own. A switch takes effect as it is flipped, which is what sets
 * it apart from a checkbox in a form.
 *
 * Where the row around it already says what it turns on, it takes
 * `aria-label` in place of a label, and draws the track alone.
 *
 * ```tsx
 * const [selected, setSelected] = useState(false)
 *
 * <Switch isSelected={selected} onChange={setSelected}>
 *   Label
 * </Switch>
 * <Switch aria-label="Label" defaultSelected />
 * ```
 *
 * The call site's `className` and `style` land on the field as a whole,
 * which is the element a layout positions.
 */
function Switch({
  children,
  description,
  error,
  icon = false,
  unselectedIcon = false,
  ...props
}: RefAttributes<HTMLDivElement> & SwitchProps) {
  // The ripple listens on the label, as Checkbox's does, so a press on the
  // text beside the switch ripples round the thumb as one on it does. It
  // draws only where its surface is rendered, which is while the switch can
  // change.
  const ripple = useRipple<HTMLLabelElement>(true, {}, true, true, 'kanso')
  // How the press in progress was made: a pointer's is the ripple's to draw,
  // and the flat pressed layer is left for a key.
  const { press, pressType } = usePressType(
    props.onPressStart,
    props.onPressEnd,
  )
  const drag = useHandleDrag()

  const validationBehavior = useFieldValidationBehavior()

  return (
    <SwitchField
      isInvalid={invalidFrom(error)}
      validationBehavior={validationBehavior}
      {...props}
      {...press}
      {...mergeStatefulStyles(stylex.props(controlStyles.field), props)}
    >
      {fieldContent(
        <SwitchButton {...ripple.handlers} {...stylex.props(styles.button)}>
          {buttonContent(
            children,
            {
              off:
                unselectedIcon === true ? (
                  <CloseGlyph {...stylex.props(styles.glyph)} />
                ) : (
                  unselectedIcon
                ),
              on:
                icon === true ? (
                  <CheckGlyph {...stylex.props(styles.glyph)} />
                ) : (
                  icon
                ),
            },
            ripple,
            pressType !== 'keyboard',
            drag,
          )}
        </SwitchButton>,
        description,
        error,
      )}
    </SwitchField>
  )
}

/**
 * The handle following a pointer across the track, as the switch page draws
 * a pressed switch. The seat's inset comes from the drag while one is under
 * way, and the switch settles from where the handle was let go: on past the
 * middle of the track, off before it.
 *
 * What flips the switch on an ordinary tap is React Aria's own press, which
 * ends on the pointer being released and pays no attention to where the
 * handle was dragged to — so a drag has to end that press before releasing,
 * which is what the pointer cancel is for, and settle the switch itself.
 * Settling means clicking the field's own input, the same element a tap
 * reaches in the end: the change goes through React Aria, and a controlled
 * switch stays controlled, since nothing here calls `onChange` or holds any
 * state of the switch's own. The click the pointer's release sends after
 * that is cancelled too, so nothing flips the switch a second time.
 *
 * A press that moves no further than the slop is left alone entirely, so a
 * tap flips the switch however still the pointer was — a drag starts only
 * once the pointer passes it, and from then on the handle follows every move.
 * The slop is the pointer's own: a finger and a pen drift further on a tap
 * than a mouse does. A mouse or pen drag then focuses the input, as a tap
 * does.
 *
 * The guard for the click after a drag is cleared by the next press, not by
 * that click, since the click may never come: a touch dragged past the
 * browser's own slop sends none, and a guard left armed swallowed the next
 * tap instead.
 */
function useHandleDrag() {
  const [offset, setOffset] = useState<null | number>(null)
  const origin = useRef<null | {
    base: number
    focuses: boolean
    on: boolean
    rtl: boolean
    slop: number
    x: number
  }>(null)
  const settled = useRef<null | number>(null)
  const cancelClick = useRef(false)

  const onPointerCancel = useCallback(() => {
    origin.current = null
    settled.current = null
    setOffset(null)
  }, [])

  const onClickCapture = useCallback(
    (event: ReactMouseEvent<HTMLSpanElement>) => {
      if (!cancelClick.current) {
        return
      }
      cancelClick.current = false
      // The label's activation is the browser's own, so this is what stops the
      // input being flipped by a drag that settled where it began.
      event.preventDefault()
      event.stopPropagation()
    },
    [],
  )

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLSpanElement>) => {
      const from = origin.current
      if (from === null) {
        return
      }
      const along = from.rtl ? from.x - event.clientX : event.clientX - from.x
      if (settled.current === null && Math.abs(along) <= from.slop) {
        return
      }
      const next = Math.min(TRAVEL, Math.max(0, from.base + along))
      settled.current = next
      setOffset(next)
    },
    [],
  )

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLSpanElement>) => {
      const from = origin.current
      const stopped = settled.current
      const seat = event.currentTarget
      origin.current = null
      settled.current = null
      setOffset(null)
      // A press that never moved is a tap, which React Aria flips on its own.
      if (from === null || stopped === null) {
        return
      }
      // React Aria's press is about to flip the switch from wherever it
      // started, so it is cancelled first — a pointer cancel is what ends a
      // press without firing it — and the drag settles the switch instead.
      seat.dispatchEvent(
        new PointerEvent('pointercancel', {
          bubbles: true,
          pointerId: event.pointerId,
          pointerType: event.pointerType,
        }),
      )
      // The pointer's own click follows this, by which time the switch has
      // already settled.
      cancelClick.current = true
      const input = seat.closest('label')?.querySelector('input')
      // Where a tap leaves focus, a drag leaves it too, whichever side it
      // settles on. A tap reaches the input through the label, which focuses
      // it; the click below is programmatic and moves nothing, and React
      // Aria's press, which would, was cancelled above — so a mouse drag left
      // focus on the page, and a Space after it did nothing. A touch is left
      // alone, as a touch tap leaves no ring to find.
      if (from.focuses) {
        input?.focus({ preventScroll: true })
      }
      if (stopped > TRAVEL / 2 === from.on) {
        return
      }
      input?.click()
    },
    [],
  )

  const handlers = useCallback(
    (on: boolean) => ({
      onClickCapture,
      onPointerCancel,
      onPointerDown: (event: ReactPointerEvent<HTMLSpanElement>) => {
        cancelClick.current = false
        if (event.pointerType === 'mouse' && event.button !== 0) {
          return
        }
        const touch = event.pointerType === 'touch'
        origin.current = {
          base: on ? TRAVEL : 0,
          focuses: !touch,
          on,
          rtl: getComputedStyle(event.currentTarget).direction === 'rtl',
          slop: touch || event.pointerType === 'pen' ? TOUCH_SLOP : MOUSE_SLOP,
          x: event.clientX,
        }
        settled.current = null
        try {
          event.currentTarget.setPointerCapture(event.pointerId)
        } catch {
          // A pointer the browser is not tracking has no capture to take —
          // a synthetic event in a test, where the moves are dispatched on
          // this element anyway.
        }
      },
      onPointerMove,
      onPointerUp,
    }),
    [onClickCapture, onPointerCancel, onPointerMove, onPointerUp],
  )

  return { handlers, offset }
}

export type { SwitchProps }

export default Switch
