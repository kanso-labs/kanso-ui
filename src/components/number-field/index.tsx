'use client'

import type { ReactNode, Ref, RefAttributes } from 'react'
import type {
  ButtonRenderProps,
  NumberFieldProps as RACNumberFieldProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  Button as RACButton,
  NumberField as RACNumberField,
} from 'react-aria-components'

import type { FieldVariant } from '../../field'

import { FieldBox, FieldInput, FieldMessage } from '../../field'
import {
  fieldStyles,
  invalidFrom,
  useFieldValidationBehavior,
} from '../../field/root'
import { MinusGlyph, PlusGlyph } from '../../glyphs'
import { mergeStatefulStyles } from '../../styles/merge'
import {
  colors,
  motion,
  radii,
  sizing,
  spacing,
  stateLayerOpacity,
  typography,
} from '../../tokens/design.tokens.stylex'
import IconButton from '../icon-button'

// The text fields page's field, holding a number: the same box, floating
// label, underline and message as TextField, with the value in the mono
// face and tabular figures by default, since a number is what those are
// for, and two steppers at the trailing end.
//
// The steppers come in two layouts. Stacked, the plus over the minus, they
// are a column flush with the box's top, end and bottom, each half of the
// box's 56dp and 32dp wide, drawn here since the smallest icon button is
// 32dp and two of those do not fit; the glyph is the icon buttons page's
// 20dp for that size, and the hover, pressed, focus and disabled treatments
// are the standard icon button's. Side by side, they are extra-small icon
// buttons, the page's trailing icons in the library's own control, 12dp
// from the end where the page puts a field's icons — the box's 16dp of
// padding less the 4dp they pull back.
//
// **The stacked pair is the one control here that does not reach the 48dp
// target**, and it is the layout rather than an oversight. Every other small
// control in the library draws that target out of flow, over whatever sits
// beside it — src/control/styles.ts carries the decision. These two have only
// each other beside them: the column is 56dp tall in total, so two 48dp
// targets inside it would overlap across most of their height, and the half
// of a press that landed in the overlap would go to whichever box was
// uppermost rather than to the glyph under the finger. Incrementing when a
// reader meant to decrement is worse than a target that is short, so the
// stacked layout keeps its 32 by 28 and the reader who needs the larger one
// has `steppers="horizontal"`, where each is an extra-small icon button and
// gets the target from there — with the gap that keeps those two targets off
// each other, which is the room the column has none of.
//
// A value that is typed rather than stepped — an amount, a year, an
// identifier — can leave the steppers out with `steppers="none"`. The box is
// then a text field's, the input running to the box's own end padding, and
// the arrow keys and Page Up and Page Down still step the value.
//
// React Aria's `NumberField` is the root and the box is its `Group`, which
// is what names the box and the two steppers as one control; the steppers
// are its increment and decrement buttons through context, disabled at the
// ends of the range and kept out of the tab order, and the formatting is its
// `formatOptions`.
// Half the box, spelled from the same tokens the box derives its height
// from rather than as the 28 that half of 56 comes to. A theme with a longer
// body line makes the box taller — `Editorial` in kanso-ui-core's themes does
// — and a stated half leaves the pair short of the bottom edge they are
// flush with.
//
// Written here rather than imported from src/field/styles.ts, which spells
// the same two expressions: the StyleX compiler resolves a constant across
// files only out of a `.stylex.ts` module, the same reason that file gives
// for re-declaring the forced-colours query. The two have to move together.
const BOX_HALF = `calc((2 * ${spacing.sm} + ${typography.bodySmallLineHeight} + ${typography.bodyLargeLineHeight}) / 2)`
const BOX_OUTLINED_HALF = `calc((2 * ${spacing.lg} + ${typography.bodyLargeLineHeight}) / 2)`

// How much of the end of the box's column the steppers take, with the 8dp
// between them and the input, which the label stops short of — FieldBox's
// `endInset`. Without it the label ran the column's width, under the
// steppers, and a long one was cut short beneath them. Each is the input's
// own end, so the label ends where the value does.
//
// Stacked, the 32dp column less the 16dp of the box's padding it reaches
// into; side by side, the two extra-small buttons and the gap between them,
// less the 4dp they reach into the padding.
// How far a side-by-side stepper reaches past the control's line above and
// below it: a negative margin, half the difference between the two.
const STEPPER_REACH = `calc((${typography.bodyLargeLineHeight} - ${sizing.controlXs}) / 2)`

// The press area an extra-small icon button draws around itself, a literal
// for the reason IconButton's `TARGET_SIZE` gives, and spelled again here
// rather than imported for the reason `BOX_HALF` gives. Two of them side by
// side need the target less the button between them, 16dp at the defaults,
// for their targets to meet edge to edge. It is worked out from the button
// rather than taken from the spacing scale, so a theme that resizes either
// keeps the two apart.
const TARGET_SIZE = '48px'
const STEPPER_GAP = `max(0px, calc(${TARGET_SIZE} - ${sizing.kansoControlSm}))`

const STACKED_INSET = `calc(32px - ${spacing.lg} + ${spacing.sm})`
const INLINE_INSET = `calc(2 * ${sizing.kansoControlSm} + ${STEPPER_GAP} + ${spacing.md} - ${spacing.lg} + ${spacing.sm})`

// Each layout's inset, keyed by the prop. With no steppers there is nothing
// for the label to stop short of, so the box's own default holds.
const END_INSETS = {
  horizontal: INLINE_INSET,
  none: undefined,
  vertical: STACKED_INSET,
} as const

const styles = stylex.create({
  // The input and the steppers on one line, the input taking the room. The
  // input keeps the 16 of margin that clears the label, so the row lines it
  // up with the top rather than centring it, and the stacked steppers fill
  // the 48 beside it.
  row: {
    alignItems: 'flex-start',
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.sm,
  },
  // Side by side, the icon buttons centre on the input's line instead.
  rowInline: {
    alignItems: 'center',
  },
  stepper: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    alignItems: 'center',
    backgroundColor: 'transparent',
    blockSize: BOX_HALF,
    borderRadius: 0,
    borderWidth: 0,
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
    cursor: 'pointer',
    display: 'flex',
    inlineSize: '32px',
    justifyContent: 'center',
    outlineColor: colors.secondary,
    outlineOffset: '-3px',
    outlineStyle: 'none',
    outlineWidth: '3px',
    padding: 0,
    transitionDuration: motion.durationShort2,
    transitionProperty: 'background-color, color',
    transitionTimingFunction: motion.easingStandard,
  },
  // The top stepper takes the box's own top-end corner, so the two read as
  // one edge, and the bottom one the outlined box's bottom-end corner — the
  // filled box is square there.
  stepperBottomOutlined: {
    borderEndEndRadius: radii.xs,
  },
  stepperDisabled: {
    color: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surface})`,
    cursor: 'not-allowed',
  },
  stepperFocused: {
    outlineStyle: 'solid',
  },
  // Stacked, the buttons are drawn here rather than by IconButton, so the
  // glyph takes that same 20dp itself.
  stepperGlyph: {
    blockSize: '20px',
    display: 'block',
    inlineSize: '20px',
  },
  // Side by side, the button sizes its icon through its font size, and an
  // icon drawn in `em` follows it — which is what gives the extra-small
  // button the icon buttons page's 20dp.
  stepperGlyphInline: {
    blockSize: '1em',
    display: 'block',
    inlineSize: '1em',
  },
  stepperHovered: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurfaceVariant} calc(${stateLayerOpacity.hover} * 100%), transparent)`,
  },
  // The outlined box holds its own padding twice and the control's line
  // alone, so its halves come from that expression instead.
  stepperOutlined: {
    blockSize: BOX_OUTLINED_HALF,
  },
  stepperPressed: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurfaceVariant} calc(${stateLayerOpacity.pressed} * 100%), transparent)`,
  },
  // Stacked: the column reaches out of the box's padding to sit flush with
  // its top, end and bottom.
  steppers: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    marginBlockStart: `calc(-1 * ${spacing.sm})`,
    marginInlineEnd: `calc(-1 * ${spacing.lg})`,
  },
  // Side by side: 12dp from the end, as the page places a field's icons,
  // out of the box's 16dp of padding.
  // Side by side, the two need the room their targets take. An extra-small
  // icon button is 32dp drawing a 48dp target, so each reaches 8dp past its
  // own edge — flush against each other, every press on the inner 8dp of one
  // glyph would land on its neighbour's target, and a reader pressing minus
  // would increment. The gap is twice that reach, `STEPPER_GAP`, so the two
  // targets meet edge to edge in its middle and each keeps its whole 48dp.
  // With the gap only one reach wide, each target ran to the other's glyph
  // and the later, plus, took the whole gap, which left minus a target 40dp
  // across.
  //
  // They take no more of the row's height than the control's line, the
  // 32dp buttons reaching past it by the same amount above and below. As
  // tall as the buttons, the row sat on the outlined box's 16dp of padding
  // and dropped the value and the buttons 4dp below the box's centre; the
  // filled box's row is as tall as its input and its label, which holds
  // either way.
  steppersInline: {
    flexDirection: 'row',
    gap: STEPPER_GAP,
    marginBlockEnd: STEPPER_REACH,
    marginBlockStart: STEPPER_REACH,
    marginInlineEnd: `calc(${spacing.md} - ${spacing.lg})`,
  },
  // In the outlined box the column starts 16dp down rather than 8, so the
  // stack reaches up that far to sit on the outline.
  steppersOutlined: {
    marginBlockStart: `calc(-1 * ${spacing.lg})`,
  },
  stepperTop: {
    borderStartEndRadius: radii.xs,
  },
})

type NumberFieldProps = {
  /**
   * The name of the stepper that lowers the value, for a screen reader. Left
   * out, React Aria names it in the reader's locale, followed by the field's
   * own label — "Decrease Quantity" in English.
   */
  decrementLabel?: string
  /**
   * A hint shown under the field. Replaced by `error` when there is one, so
   * the two never stack.
   */
  description?: string
  /**
   * The problem with the current value, in words. Its presence is what puts
   * the field in its error state — the message, the red underline, and
   * `aria-invalid` all follow from it.
   *
   * Outside a `Form` the message line arrives with the message, so the
   * field grows when this does and moves what is under it. A `Form` holds
   * that space from the start; so does a permanent `description`.
   */
  error?: string
  /**
   * Whether the label sits in the empty box and floats to the top once the
   * field is focused or holds a value, as the text fields page draws it.
   * `false` keeps it small at the top in every state.
   * @default true
   */
  floatingLabel?: boolean
  /**
   * The name of the stepper that raises the value, for a screen reader. Left
   * out, React Aria names it in the reader's locale, followed by the field's
   * own label — "Increase Quantity" in English.
   */
  incrementLabel?: string
  /**
   * A ref to the field's own `<input>`, which is the element a call site moves
   * focus to — after a server's error, say. `ref` is the field as a whole.
   */
  inputRef?: Ref<HTMLInputElement>
  /**
   * Whether the mouse wheel and a trackpad's scroll leave the value alone.
   * React Aria steps a focused number field's value with the wheel, so a
   * reader scrolling a long form past a field they had left focused changed
   * its value instead of moving the page. Stepping from the wheel is the
   * call site's to ask for, with `false`.
   * @default true
   */
  isWheelDisabled?: boolean
  /**
   * What the field is for. Required rather than optional: a field with no
   * label is a box a screen reader cannot name.
   */
  label: string
  /**
   * Renders the value in the mono face with tabular figures, for amounts and
   * other numbers meant to be compared down a column. On by default, since a
   * number field holds nothing else.
   * @default true
   */
  numeric?: boolean
  /**
   * How the two steppers sit at the end of the box: stacked, the plus over
   * the minus, flush with the box's edge, or side by side as extra-small
   * icon buttons. `'none'` draws neither, for a value that is typed rather
   * than stepped; the keyboard still steps it.
   * @default 'vertical'
   */
  steppers?: 'horizontal' | 'none' | 'vertical'
  /**
   * The filled box, or the outlined one: no fill, an outline that thickens
   * and takes the primary role while focused, and the label cutting it once
   * it floats — the text fields page's two fields.
   * @default 'filled'
   */
  variant?: FieldVariant
} & Omit<
  RACNumberFieldProps,
  'children' | 'isInvalid' | 'isWheelDisabled' | 'validationBehavior'
>

/**
 * A labelled number input with steppers. Its value is React Aria's: pass
 * `value` with `onChange` to control it, or `defaultValue` to let it keep
 * its own — and `onChange` is handed the number, `NaN` while the field is
 * empty. `minValue`, `maxValue` and `step` shape it, and `formatOptions`
 * says how it reads, in the locale the page is in: a currency, a percentage,
 * a unit. The arrow keys and Page Up and Page Down step the value by one
 * `step` each. Given a `minValue`, Home sets the value to it, and given a
 * `maxValue`, End sets it to the last step that does not pass it.
 * The mouse wheel scrolls the page past it rather than stepping it, unless
 * `isWheelDisabled` is `false`.
 *
 * ```tsx
 * <NumberField defaultValue={1} label="Label" minValue={0} />
 * ```
 *
 * The call site's `className` and `style` land on the field as a whole,
 * which is the element a layout positions. The box, label, input and message
 * are the field chrome in `src/field`, shared with every other field.
 */
function NumberField({
  decrementLabel,
  description,
  error,
  floatingLabel = true,
  incrementLabel,
  inputRef,
  isDisabled = false,
  isWheelDisabled = true,
  label,
  numeric = true,
  steppers = 'vertical',
  variant = 'filled',
  ...props
}: NumberFieldProps & RefAttributes<HTMLDivElement>) {
  const inline = steppers === 'horizontal'

  const validationBehavior = useFieldValidationBehavior()

  return (
    <RACNumberField
      isDisabled={isDisabled}
      isInvalid={invalidFrom(error)}
      isWheelDisabled={isWheelDisabled}
      validationBehavior={validationBehavior}
      {...props}
      {...mergeStatefulStyles(stylex.props(fieldStyles.root), props)}
    >
      <FieldBox
        endInset={END_INSETS[steppers]}
        floatingLabel={floatingLabel}
        isRequired={props.isRequired}
        label={label}
        variant={variant}
      >
        {steppers === 'none' ? (
          <FieldInput numeric={numeric} ref={inputRef} />
        ) : (
          <div {...stylex.props(styles.row, inline && styles.rowInline)}>
            <FieldInput numeric={numeric} ref={inputRef} />
            <div
              {...stylex.props(
                styles.steppers,
                inline && styles.steppersInline,
                !inline && variant === 'outlined' && styles.steppersOutlined,
              )}
            >
              {inline ? (
                <>
                  <IconButton
                    aria-label={decrementLabel}
                    size="xs"
                    slot="decrement"
                  >
                    <MinusGlyph {...stylex.props(styles.stepperGlyphInline)} />
                  </IconButton>
                  <IconButton
                    aria-label={incrementLabel}
                    size="xs"
                    slot="increment"
                  >
                    <PlusGlyph {...stylex.props(styles.stepperGlyphInline)} />
                  </IconButton>
                </>
              ) : (
                <>
                  <StackedStepper
                    label={incrementLabel}
                    outlined={variant === 'outlined'}
                    slot="increment"
                  >
                    <PlusGlyph {...stylex.props(styles.stepperGlyph)} />
                  </StackedStepper>
                  <StackedStepper
                    label={decrementLabel}
                    outlined={variant === 'outlined'}
                    slot="decrement"
                  >
                    <MinusGlyph {...stylex.props(styles.stepperGlyph)} />
                  </StackedStepper>
                </>
              )}
            </div>
          </div>
        )}
      </FieldBox>
      <FieldMessage description={description} error={error} />
    </RACNumberField>
  )
}

function StackedStepper({
  children,
  label,
  outlined,
  slot,
}: {
  children: ReactNode
  label: string | undefined
  outlined: boolean
  slot: 'decrement' | 'increment'
}) {
  return (
    <RACButton
      aria-label={label}
      slot={slot}
      {...mergeStatefulStyles(
        stepperStyles(slot === 'increment', outlined),
        {},
      )}
    >
      {children}
    </RACButton>
  )
}

// A stacked stepper: React Aria's button with the slot the field's context
// looks for, drawn from its render state. Built by a call rather than
// written inline at the prop, which is what react-perf's
// no-new-function-as-prop is after.
function stepperStyles(top: boolean, outlined: boolean) {
  return (state: ButtonRenderProps) =>
    stylex.props(
      styles.stepper,
      outlined && styles.stepperOutlined,
      top && styles.stepperTop,
      !top && outlined && styles.stepperBottomOutlined,
      state.isHovered && !state.isDisabled && styles.stepperHovered,
      state.isPressed && !state.isDisabled && styles.stepperPressed,
      state.isFocusVisible && styles.stepperFocused,
      state.isDisabled && styles.stepperDisabled,
    )
}

export type { NumberFieldProps }

export default NumberField
