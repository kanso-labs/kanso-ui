'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  RadioGroupProps as RACRadioGroupProps,
  RadioButtonRenderProps,
  RadioFieldProps,
  RadioFieldRenderProps,
  RadioGroupRenderProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  RadioGroup as RACRadioGroup,
  RadioButton,
  RadioField,
} from 'react-aria-components'

import { ControlDescription, ControlLabel } from '../../control'
import { controlStyles } from '../../control/styles'
import { warnDeprecated } from '../../deprecation'
import { FieldLabel, FieldMessage } from '../../field'
import { invalidFrom, useFieldValidationBehavior } from '../../field/root'
import { groupStyles as fieldGroupStyles } from '../../field/styles'
import { usePressType } from '../../hooks/usePressType'
import { useRipple } from '../../hooks/useRipple'
import { focus } from '../../styles/focus'
import { mergeStatefulStyles } from '../../styles/merge'
import {
  colors,
  motion,
  radii,
  spacing,
  stateLayerOpacity,
} from '../../tokens/design.tokens.stylex'

// Kanso's RadioGroup page (`k-radio`): a 20px circle with a 2px `outline`
// ring on `kanso-surface`. Chosen, the ring turns `ink` and a 10px `ink` dot
// fills its centre — told by the dot's shape and fill, not by a hue, so it
// reads in greyscale. Disabled, the ring, the dot and the label drop to `ink`
// at Kanso's 38%. Kanso draws no error on the radio itself: an invalid group
// says so through its legend and the message under it, and the radios keep
// their colours.
//
// The ring sits in Material Design's 40dp state layer, which Kanso's states
// guide keeps: `ink` at Kanso's 8% under a hovering pointer, 10% for a
// keyboard's focus and 12% while pressed, the flat pressed layer giving way to
// the ripple while it draws so a press is 12% once. The focus ring is
// Kanso's, 2px of `focus-ring` 2px outside the circle.
//
// Two components from one module, since neither means anything without the
// other: a radio button is a member of a group, and the group is what holds
// the value. React Aria's `RadioGroup` is the group, a div with the label,
// description and error slots; `RadioField` is one button's root, a div with
// its description slot; and `RadioButton` is the label around the visually
// hidden input, whose children draw the button from the render state React
// Aria hands them. The field is the same two-column grid Checkbox uses, with
// the label `display: contents` so the description lines up under the text.
// A disabled option's reason, as Kanso's page asks for one, is its
// `description`.
//
// The group's label is Kanso's legend, `t-label` in `ink-muted`, and each
// option's is `t-body` in `ink`, the same whether or not it is chosen. Kanso
// stacks the options, so long labels wrap cleanly, and a group laid along a
// line, `orientation="horizontal"`, is deprecated: it still lays the radios
// out along a line and moves between them with the left and right keys, and
// warns in development.
//
// A change of selection moves together: the ring's colour fades, and the dot
// grows in from nothing or shrinks away, over the same duration and curve —
// Material Design's expressive form, kept as the owner asks, where Kanso's
// page draws no motion. Reduced motion takes it at once. The dot is always
// drawn, at no size while the button is not selected.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

const styles = stylex.create({
  // `display: contents`, so the control and the label text sit in the
  // field's two columns themselves. The label element is still what a click
  // on either activates.
  button: {
    display: 'contents',
  },
  // The 40dp state layer, and the host of the ripple. The disc is shared;
  // its content colour, which the ripple is drawn in, is this component's.
  control: {
    color: colors.ink,
  },
  // The dot, drawn in the ring's colour so the two never disagree. Its
  // colour fades with the ring's while it grows or shrinks, so a dot leaving
  // a button keeps the ring's colour to the end. Under reduced motion it
  // changes at once, as the ring does.
  //
  // Not under forced colours. That mode paints an author's fill in the
  // page's own `Canvas`, so the dot vanished and a chosen radio drew the same
  // empty ring as every other. A system colour is kept rather than repainted,
  // so there the dot is `Highlight`, the colour the mode gives whatever is
  // chosen, and `GrayText` while disabled.
  dot: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    backgroundColor: { default: 'currentColor', [FORCED_COLORS]: 'Highlight' },
    blockSize: '10px',
    borderRadius: radii.circle,
    inlineSize: '10px',
    transform: 'scale(0)',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'background-color, transform',
    transitionTimingFunction: motion.easingStandard,
  },
  dotDisabled: {
    backgroundColor: { default: 'currentColor', [FORCED_COLORS]: 'GrayText' },
  },
  dotSelected: {
    transform: 'scale(1)',
  },
  // The group's buttons along a line, for a horizontal group, which is
  // deprecated. One under another is the shared `stack`, whose row gap this
  // keeps for the lines a long group wraps onto.
  itemsHorizontal: {
    columnGap: spacing.kansoLg,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  // The ring, on Kanso's surface, in `outline` until chosen. The dot is
  // drawn in the ring's colour.
  ring: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    alignItems: 'center',
    backgroundColor: colors.kansoSurface,
    blockSize: '20px',
    borderColor: 'currentColor',
    borderRadius: radii.circle,
    borderStyle: 'solid',
    borderWidth: '2px',
    boxSizing: 'border-box',
    color: { default: colors.outline, [FORCED_COLORS]: 'ButtonText' },
    display: 'flex',
    inlineSize: '20px',
    justifyContent: 'center',
    transitionDuration: motion.durationShort2,
    transitionProperty: 'border-color',
    transitionTimingFunction: motion.easingStandard,
  },
  ringDisabled: {
    backgroundColor: 'transparent',
  },
  // The ring's colour in each state, which the dot follows.
  //
  // `GrayText` under forced colours, which the ring follows: the mode greys
  // the hidden native input but not the ring drawn for it, so a disabled
  // unselected radio was drawn as an enabled one.
  toneDisabled: {
    color: {
      default: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`,
      [FORCED_COLORS]: 'GrayText',
    },
  },
  toneSelected: {
    color: { default: colors.ink, [FORCED_COLORS]: 'Highlight' },
  },
})

// Kanso's state layers over the ring: `ink` at 8% under a hovering pointer,
// 10% for a keyboard's focus and 12% while pressed, chosen or not. The pressed
// layer is the flat one, for a press the ripple is not drawing.
const layers = stylex.create({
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

type RadioGroupProps = {
  /** The radio buttons, each with a `value` of its own. */
  children?: ReactNode
  /**
   * A hint under the group. Replaced by `error` when there is one, so the
   * two never stack.
   */
  description?: string
  /**
   * The problem with the current selection, in words. Its presence is what
   * puts the group in its error state — the message, the label's colour and
   * `aria-invalid` on the group all follow from it.
   *
   * Outside a `Form` the message line arrives with the message, so the
   * field grows when this does and moves what is under it. A `Form` holds
   * that space from the start; so does a permanent `description`.
   */
  error?: string
  /**
   * What the group is for. Required rather than optional: a set of radio
   * buttons with no name is a set a screen reader cannot introduce.
   */
  label: string
} & Omit<RACRadioGroupProps, 'children' | 'isInvalid' | 'validationBehavior'>

type RadioProps = Omit<RadioFieldProps, 'children'> & {
  /**
   * The label, beside the button. A button that a row labels some other way
   * leaves it out and passes `aria-label` instead.
   *
   * A link or a button in it acts on its own, as in a native label, and
   * leaves the selection as it was. A press anywhere else in the label
   * selects this option.
   */
  children?: ReactNode
  /** A hint under the label, read with the button. */
  description?: string
}

type Ripple = ReturnType<typeof useRipple<HTMLLabelElement>>

// What the label draws, chosen from the render state React Aria hands it.
// Built by a call rather than written inline at the prop, which is what
// react-perf's no-new-function-as-prop is after; the React Compiler memoises
// the result on its inputs. The ripple's surface goes on the control while
// the button can change, and is left off while it cannot,
// since a press that changes nothing should not look like one. `rippling` is
// whether the ripple draws the press, which is when the flat pressed layer
// steps aside.
function buttonContent(children: ReactNode, ripple: Ripple, rippling: boolean) {
  return (state: RadioButtonRenderProps) => {
    const interactive = !state.isDisabled && !state.isReadOnly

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
              !(state.isPressed && rippling) &&
              layers.hovered,
            interactive && state.isFocusVisible && layers.focused,
            interactive && state.isPressed && !rippling && layers.pressed,
          )}
        >
          <span
            {...stylex.props(
              styles.ring,
              state.isSelected && styles.toneSelected,
              state.isDisabled && styles.toneDisabled,
              state.isDisabled && styles.ringDisabled,
              state.isFocusVisible && focus.kansoRingVisible,
            )}
          >
            <span
              {...stylex.props(
                styles.dot,
                state.isSelected && styles.dotSelected,
                state.isDisabled && styles.dotDisabled,
              )}
            />
          </span>
          {interactive ? ripple.surface : null}
        </span>
        <ControlLabel state={state}>{children}</ControlLabel>
      </>
    )
  }
}

// The group's parts, from its render state: the label's colour follows
// disabled and invalid the way a field's follows its box.
function groupContent(
  label: string,
  children: ReactNode,
  description: string | undefined,
  error: string | undefined,
  horizontal: boolean,
) {
  return (state: RadioGroupRenderProps) => (
    <>
      <FieldLabel
        isDisabled={state.isDisabled}
        isInvalid={state.isInvalid}
        isRequired={state.isRequired}
        variant="legend"
      >
        {label}
      </FieldLabel>
      <div
        {...stylex.props(
          controlStyles.stack,
          horizontal && styles.itemsHorizontal,
        )}
      >
        {children}
      </div>
      <FieldMessage
        description={description}
        error={error}
        inset={false}
        isDisabled={state.isDisabled}
      />
    </>
  )
}

// The option's button and its description, from the option's render state:
// the description fades with the option whether the option is disabled by
// itself or by its group, as its label does.
function optionContent(button: ReactNode, description: string | undefined) {
  return ({ isDisabled }: RadioFieldRenderProps) => (
    <>
      {button}
      <ControlDescription isDisabled={isDisabled}>
        {description}
      </ControlDescription>
    </>
  )
}

/**
 * One option of a `RadioGroup`, with its label and optionally a description
 * under it. It names the entry it stands for with `value`; the selection is
 * the group's. Rendered on its own, outside a group, it has no state to
 * belong to.
 *
 * The call site's `className` and `style` land on the option as a whole,
 * which is the element a layout positions.
 */
function Radio({
  children,
  description,
  ...props
}: RadioProps & RefAttributes<HTMLDivElement>) {
  // The ripple listens on the label, as Checkbox's does, so a press on the
  // text beside the ring ripples as one on the ring does, from its centre.
  // It draws only where its surface is rendered, which is while the radio
  // can change.
  const ripple = useRipple<HTMLLabelElement>(true, {}, true, true, 'kanso')
  // How the press in progress was made: a pointer's is the ripple's to draw,
  // and the flat pressed layer is left for a key.
  const { press, pressType } = usePressType(
    props.onPressStart,
    props.onPressEnd,
  )

  return (
    <RadioField
      {...props}
      {...press}
      {...mergeStatefulStyles(stylex.props(controlStyles.field), props)}
    >
      {optionContent(
        <RadioButton {...ripple.handlers} {...stylex.props(styles.button)}>
          {buttonContent(children, ripple, pressType !== 'keyboard')}
        </RadioButton>,
        description,
      )}
    </RadioField>
  )
}

/**
 * A labelled set of radio buttons with one selected value between them. The
 * value is React Aria's: pass `value` with `onChange` to control it, or
 * `defaultValue` to let the group keep its own, and each `Radio` inside
 * names the entry it stands for. Arrow keys move the selection; disabled,
 * read-only and the error state reach every button from here. The radios
 * stack, as Kanso's page has them; `orientation="horizontal"`, which lays
 * them along a line, is deprecated and warns in development.
 *
 * ```tsx
 * <RadioGroup defaultValue="first" label="Label">
 *   <Radio value="first">First item</Radio>
 *   <Radio value="second">Second item</Radio>
 * </RadioGroup>
 * ```
 *
 * The call site's `className` and `style` land on the group as a whole,
 * which is the element a layout positions.
 */
function RadioGroup({
  children,
  description,
  error,
  label,
  orientation = 'vertical',
  ...props
}: RadioGroupProps & RefAttributes<HTMLDivElement>) {
  const validationBehavior = useFieldValidationBehavior()
  if (orientation === 'horizontal') {
    warnDeprecated(
      'RadioGroup',
      'orientation="horizontal"',
      "Kanso stacks a group's radios so long labels wrap cleanly. Leave `orientation` out, or use SegmentedButton for a short row of choices",
    )
  }

  return (
    <RACRadioGroup
      isInvalid={invalidFrom(error)}
      orientation={orientation}
      validationBehavior={validationBehavior}
      {...props}
      {...mergeStatefulStyles(stylex.props(fieldGroupStyles.root), props)}
    >
      {groupContent(
        label,
        children,
        description,
        error,
        orientation === 'horizontal',
      )}
    </RACRadioGroup>
  )
}

export type { RadioGroupProps, RadioProps }

export { Radio }

export default RadioGroup
