'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  CheckboxButtonRenderProps,
  CheckboxFieldRenderProps,
  PressEvent,
  CheckboxFieldProps as RACCheckboxFieldProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { useContext } from 'react'
import {
  CheckboxButton,
  CheckboxField,
  CheckboxGroupStateContext,
} from 'react-aria-components'

import { ControlLabel } from '../../control'
import { controlStyles } from '../../control/styles'
import { FieldMessage } from '../../field'
import { invalidFrom, useFieldValidationBehavior } from '../../field/root'
import { CheckGlyph, IndeterminateGlyph } from '../../glyphs'
import { usePressType } from '../../hooks/usePressType'
import { useRipple } from '../../hooks/useRipple'
import { focus } from '../../styles/focus'
import { mergeStatefulStyles } from '../../styles/merge'
import {
  colors,
  motion,
  stateLayerOpacity,
} from '../../tokens/design.tokens.stylex'

// Kanso's Checkbox page (`k-check`): a 20px box with 6px corners and a 2px
// `outline` edge on `kanso-surface`. Checked, it fills with `ink` and shows a
// tick in `on-ink`; indeterminate, the same fill with a bar. A checked box is
// told by its fill and its mark, not by a hue, so it reads in greyscale.
// Disabled, the edge, the fill and the label drop to `ink` at Kanso's 38%,
// with the mark in the surface showing through. Invalid, the edge, or the
// fill once checked, is `critical`, Kanso's error colour, 2px as the states
// guide asks, beside the message under the label.
//
// The box sits in Material Design's 40dp state layer, which Kanso's states
// guide keeps: `ink` at Kanso's 8% under a hovering pointer, 10% for a
// keyboard's focus and 12% while pressed. The press is that 12% once: the
// flat pressed layer is drawn for a press the ripple is not drawing — a key
// held down — and gives way to the ripple, which reaches the same 12%, while
// it draws, so the two never stack. A 48dp target reaches past the layer;
// see src/control/styles.ts. The focus ring is Kanso's, 2px of `focus-ring`
// 2px outside the box itself, following its corners, with the focus layer
// round it.
//
// React Aria's `CheckboxField` is the root, a div holding the description
// and error slots; its `CheckboxButton` is the label around a visually
// hidden input, and everything drawn is that label's children, chosen from
// the render state React Aria hands them. The field is a two-column grid —
// the control, then the text — and the label is `display: contents`, so the
// control and the label text each take a column and the description and
// error line up under the text rather than under the box. A disabled box's
// reason, as Kanso's page asks for one, is its `description`.
//
// The adjacent label is Kanso's `t-body` in `ink`, the same whether or not
// the box is checked. The corner is a literal: Kanso's page gives 6px, a step
// the shape scale does not carry.
//
// A change of state moves together: the fill and the edge fade, and the mark
// fades and grows in or shrinks out with them, over the same duration and
// curve — Material Design's expressive form, kept as the owner asks, where
// Kanso's page draws no motion. Reduced motion takes it at once. Both marks
// are always drawn, one over the other, so a box moving between checked and
// indeterminate crosses from one to the other, and one being cleared fades
// out the mark it had.
//
// The ripple answers every press: on the control, on the text beside it, or
// from a key, and grows from the middle of the control whichever it is. The
// text runs the width of the row, so a ripple following the pointer there
// reached the control only as it finished growing. A key press ripples once
// the key has activated the checkbox, as Button's does.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// Kanso's disabled content, `ink` at 38%, over whatever is behind it.
const DISABLED = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`

const styles = stylex.create({
  box: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    backgroundColor: colors.kansoSurface,
    blockSize: '20px',
    borderColor: { default: colors.outline, [FORCED_COLORS]: 'ButtonText' },
    borderRadius: '6px',
    borderStyle: 'solid',
    borderWidth: '2px',
    boxSizing: 'border-box',
    color: colors.onInk,
    display: 'block',
    inlineSize: '20px',
    position: 'relative',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'background-color, border-color',
    transitionTimingFunction: motion.easingStandard,
  },
  // Checked or indeterminate: the `ink` fill, its edge the same `ink`. Under
  // forced colours the fill is `Highlight` and the mark `HighlightText`, the
  // pair the mode gives whatever is chosen: a mode that paints an author's
  // fill in `Canvas` would otherwise leave the box looking empty.
  boxMarked: {
    backgroundColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
    color: { default: colors.onInk, [FORCED_COLORS]: 'HighlightText' },
  },
  // Disabled, the box and the mark are `GrayText` under forced colours,
  // which greys the hidden native input but not the box drawn for it.
  boxMarkedDisabled: {
    backgroundColor: { default: DISABLED, [FORCED_COLORS]: 'GrayText' },
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'GrayText' },
    color: { default: colors.kansoSurface, [FORCED_COLORS]: 'Canvas' },
  },
  boxMarkedError: {
    backgroundColor: { default: colors.critical, [FORCED_COLORS]: 'Highlight' },
    borderColor: { default: colors.critical, [FORCED_COLORS]: 'Highlight' },
    color: { default: colors.onCritical, [FORCED_COLORS]: 'HighlightText' },
  },
  boxUnmarkedDisabled: {
    backgroundColor: 'transparent',
    borderColor: { default: DISABLED, [FORCED_COLORS]: 'GrayText' },
  },
  boxUnmarkedError: {
    borderColor: { default: colors.critical, [FORCED_COLORS]: 'ButtonText' },
  },
  // `display: contents`, so the control and the label text below sit in the
  // field's two columns themselves. The label element is still what a click
  // on either activates.
  button: {
    display: 'contents',
  },
  // The 40dp state layer, and the host of the ripple. The disc is shared;
  // its content colour, which the layers and the ripple are drawn in, is
  // this component's own.
  control: {
    color: colors.ink,
  },
  // The box has 16dp of content inside its 2dp edge, so the mark is placed
  // rather than laid out: it holds 18dp, centred over the whole box, edge
  // included, which a checked box fills like the rest. Placing them is also
  // what lets the two lie one over the other.
  //
  // Hidden, a mark is clear and at half its size, and it fades and grows
  // with the fill. Under reduced motion it changes at once, as the box does.
  glyph: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    blockSize: '18px',
    display: 'block',
    inlineSize: '18px',
    insetBlockStart: '-1px',
    insetInlineStart: '-1px',
    opacity: 0,
    position: 'absolute',
    transform: 'scale(0.5)',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'opacity, transform',
    transitionTimingFunction: motion.easingStandard,
  },
  glyphShown: {
    opacity: 1,
    transform: 'scale(1)',
  },
})

// Kanso's state layers over the box: `ink` at 8% under a hovering pointer,
// 10% for a keyboard's focus and 12% while pressed, whether or not the box is
// checked — the layer is the content colour, and the content is ink either
// way. An invalid box draws its layer in `critical`, as its edge is. The
// pressed layer is the flat one, for a press the ripple is not drawing.
const layers = stylex.create({
  errorFocused: {
    backgroundColor: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoFocus} * 100%), transparent)`,
  },
  errorHovered: {
    backgroundColor: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoHover} * 100%), transparent)`,
  },
  errorPressed: {
    backgroundColor: `color-mix(in srgb, ${colors.critical} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`,
  },
  focused: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoFocus} * 100%), transparent)`,
  },
  hovered: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoHover} * 100%), transparent)`,
  },
  pressed: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`,
  },
})

type CheckboxProps = {
  /**
   * The label, beside the box. A checkbox that a row labels some other way
   * leaves it out and passes `aria-label` instead.
   *
   * A link or a button in it acts on its own, as in a native label: a press
   * or Enter on "the terms" in "I agree to the terms" follows the link and
   * leaves the checkbox as it was. A press anywhere else in the label
   * toggles it.
   */
  children?: ReactNode
  /**
   * A hint under the label. Replaced by `error` when there is one, so the
   * two never stack.
   */
  description?: string
  /**
   * The problem with the current value, in words. Its presence is what puts
   * the checkbox in its error state — the message, the error colours and
   * `aria-invalid` all follow from it.
   *
   * Outside a `Form` the message line arrives with the message, so the
   * field grows when this does and moves what is under it. A `Form` holds
   * that space from the start; so does a permanent `description`.
   */
  error?: string
} & Omit<RACCheckboxFieldProps, 'children' | 'isInvalid' | 'validationBehavior'>

type Ripple = ReturnType<typeof useRipple<HTMLLabelElement>>

// What the label draws, chosen from the render state React Aria hands it.
// Built by a call rather than written inline at the prop, which is what
// react-perf's no-new-function-as-prop is after; the React Compiler memoises
// the result on its inputs. The ripple's surface goes on the control while
// the checkbox can change, and is left off while it cannot, since a press
// that changes nothing should not look like one. Its handlers are the
// label's, in `Checkbox` below. `rippling` is whether the ripple draws a
// press, which is when the flat pressed layer steps aside.
function buttonContent(
  children: ReactNode,
  ripple: { rippling: boolean; surface: Ripple['surface'] },
  inGroup: boolean,
) {
  return (state: CheckboxButtonRenderProps) => {
    // A checkbox in a group is marked by the group's label rather than its
    // own: the group is what has to have a choice made in it.
    const required = state.isRequired && !inGroup
    const marked = state.isSelected || state.isIndeterminate
    const interactive = !state.isDisabled && !state.isReadOnly
    const error = state.isInvalid

    return (
      <>
        <span
          {...stylex.props(
            controlStyles.disc,
            styles.control,
            state.isReadOnly && controlStyles.controlReadOnly,
            state.isDisabled && controlStyles.controlDisabled,
            interactive &&
              state.isHovered &&
              !(state.isPressed && ripple.rippling) &&
              (error ? layers.errorHovered : layers.hovered),
            interactive &&
              state.isFocusVisible &&
              (error ? layers.errorFocused : layers.focused),
            interactive &&
              state.isPressed &&
              !ripple.rippling &&
              (error ? layers.errorPressed : layers.pressed),
          )}
        >
          <span
            {...stylex.props(
              styles.box,
              marked && styles.boxMarked,
              !marked && error && styles.boxUnmarkedError,
              marked && error && styles.boxMarkedError,
              state.isDisabled &&
                (marked
                  ? styles.boxMarkedDisabled
                  : styles.boxUnmarkedDisabled),
              state.isFocusVisible && focus.kansoRingVisible,
            )}
          >
            <CheckGlyph
              {...stylex.props(
                styles.glyph,
                state.isSelected && !state.isIndeterminate && styles.glyphShown,
              )}
            />
            <IndeterminateGlyph
              {...stylex.props(
                styles.glyph,
                state.isIndeterminate && styles.glyphShown,
              )}
            />
          </span>
          {interactive ? ripple.surface : null}
        </span>
        <ControlLabel isRequired={required} state={state}>
          {children}
        </ControlLabel>
      </>
    )
  }
}

/**
 * A checkbox with its label, and optionally a description or an error under
 * it. Its state is React Aria's: pass `isSelected` with `onChange` to
 * control it, or `defaultSelected` to let it keep its own; `isIndeterminate`
 * draws the dash for a box that stands for a partly selected set. Inside a
 * `CheckboxGroup` it takes its `value` and the group's selection instead.
 *
 * `isRequired` ends the label in the asterisk every required field's label
 * ends in. Inside a `CheckboxGroup` the group's label carries it instead,
 * since the group is what must have a choice made in it.
 *
 * The call site's `className` and `style` land on the field as a whole,
 * which is the element a layout positions.
 */
function Checkbox({
  children,
  description,
  error,
  ...props
}: CheckboxProps & RefAttributes<HTMLDivElement>) {
  const validationBehavior = useFieldValidationBehavior()

  // Whether a message can ever reach this checkbox, which is what a form
  // keeps an empty line under a field for. One in a group cannot — the
  // group owns the one message and keeps its own line for it — and one on
  // its own can only where something can find it wanting: a requirement, a
  // check of its own, or a name a form's errors can be keyed by. Without
  // this every checkbox in a form sat a line taller than it draws, and a
  // group of them in a form gained a line after every item.
  const group = useContext(CheckboxGroupStateContext)
  const inGroup = group !== null
  const reachable =
    !inGroup &&
    (props.isRequired === true ||
      props.validate !== undefined ||
      props.name !== undefined)

  // The ripple listens on the label, which hears a pointer on the control and
  // on the text alike, and grows from the middle of the control for both.
  // React Aria drops a click handler there, so a press ends on its release
  // instead. A key reaches the input rather than the label, so its press is
  // played once it activates the checkbox. React Aria reports that
  // activation twice, as the key and then as the click the browser makes of
  // it, and only the first plays. A checkbox that a press cannot change
  // listens for neither, as in `buttonContent`.
  const interactive =
    props.isDisabled !== true &&
    props.isReadOnly !== true &&
    group?.isDisabled !== true &&
    group?.isReadOnly !== true
  const ripple = useRipple<HTMLLabelElement>(
    interactive,
    {},
    true,
    true,
    'kanso',
  )
  // How the press in progress was made: a pointer's is the ripple's to draw,
  // and the flat pressed layer is left for a key — see the header.
  const { press: pressType, pressType: pressedBy } = usePressType(
    props.onPressStart,
    props.onPressEnd,
  )
  const rippling = interactive && pressedBy !== 'keyboard'

  // Whether the line under the checkbox is drawn at all. It is drawn even
  // empty, since it holds the live region an error is read out from, and a
  // region has to be in the document before the error it announces arrives
  // — see `FieldMessage`. A collection's selection checkbox is the one that
  // never has anything to say: the row it selects labels it, nothing
  // validates it, and it is drawn by the List, Tree or Table rather than by
  // a call site, so nothing can hand it a message later either. Drawn, the
  // line was a `FieldMessage` and a `FieldError` in every row, re-rendered
  // with the row on every selection change while showing nothing.
  const speaks =
    props.slot !== 'selection' ||
    description !== undefined ||
    error !== undefined
  const press = {
    ...pressType,
    onPress: (event: PressEvent) => {
      if (event.pointerType === 'keyboard') {
        ripple.play()
      }
      props.onPress?.(event)
    },
  }

  return (
    <CheckboxField
      isInvalid={invalidFrom(error)}
      validationBehavior={validationBehavior}
      {...props}
      {...press}
      {...mergeStatefulStyles(stylex.props(controlStyles.field), props)}
    >
      {fieldContent(
        <CheckboxButton {...ripple.handlers} {...stylex.props(styles.button)}>
          {buttonContent(
            children,
            { rippling, surface: ripple.surface },
            inGroup,
          )}
        </CheckboxButton>,
        description,
        error,
        reachable,
        speaks,
      )}
    </CheckboxField>
  )
}

// The button and the line under it, from the field's render state: the
// description fades with a disabled checkbox, by itself or by its group, as
// its label does. Built by a call for the same reason as `buttonContent`.
// Without `speaks` the button is all there is — see `Checkbox`.
function fieldContent(
  button: ReactNode,
  description: string | undefined,
  error: string | undefined,
  reserve: boolean,
  speaks: boolean,
): RACCheckboxFieldProps['children'] {
  if (!speaks) {
    return button
  }
  return ({ isDisabled }: CheckboxFieldRenderProps) => (
    <>
      {button}
      <div {...stylex.props(controlStyles.messages)}>
        <FieldMessage
          description={description}
          error={error}
          indent
          inset={false}
          isDisabled={isDisabled}
          reserve={reserve}
        />
      </div>
    </>
  )
}

export type { CheckboxProps }

export default Checkbox
