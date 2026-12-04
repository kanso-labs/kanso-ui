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
import { useCompactField } from '../../field/density'
import { warnFieldDeprecations } from '../../field/deprecated'
import {
  fieldStyles,
  invalidFrom,
  useFieldValidationBehavior,
} from '../../field/root'
import { MinusGlyph, PlusGlyph } from '../../glyphs'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStatefulStyles } from '../../styles/merge'
import { controlLayers } from '../../styles/state-layer'
import {
  colors,
  radii,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'
import IconButton from '../icon-button'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records.
const FORCED_COLORS = '@media (forced-colors: active)'

// Kanso's text field, holding a number: the same label, box and message as
// TextField, with the value in the mono face and tabular figures by default,
// since a number is what those are for, and two steppers at the trailing
// end. Kanso has no page of its own for it, so it takes TextField's metrics
// and states, and its steppers take Kanso's icon button colours and layers.
//
// The steppers come in two layouts. Stacked, the plus over the minus, they
// are a column flush with the box's top, end and bottom, inside its border,
// each half of the box's height and 32px wide, drawn here since the smallest
// icon button is 32px and two of those do not fit; the glyph is Kanso's 20px,
// and the hover, pressed, focus and disabled treatments are Kanso's icon
// button's: `ink`, with its 8% and 12% layers. Side by side, they are
// extra-small icon buttons, 12px from the end where Kanso puts a field's
// icons.
//
// **The stacked pair departs from Kanso's 48px target**, and it is the
// layout rather than an oversight. Every other small control in the library
// draws that target out of flow, over whatever sits beside it —
// src/control/styles.ts carries the decision. These two have only each other
// beside them: the column is 46px tall in total, so two 48px targets inside
// it would overlap across most of their height, and the half of a press that
// landed in the overlap would go to whichever box was uppermost rather than
// to the glyph under the finger. Incrementing when a reader meant to
// decrement is worse than a target that is short. So each stepper is drawn
// 32 by 23 and takes its press over at least 24 by 24, WCAG 2.2 AA's minimum
// for a target on its own: a `::before` reaches outward from the pair, over
// the box's border, the plus upward and the minus downward, so the two never
// share a pixel — under an error's 2px border too, where each is drawn 22
// tall. A touch-first layout that wants Kanso's whole 48px has
// `steppers="horizontal"`, where each is an extra-small icon button and gets
// the target from there, with the gap that keeps those two targets off each
// other, which is the room the column has none of.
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

// The press area an extra-small icon button draws around itself, a literal
// for the reason IconButton's `TARGET_SIZE` gives. Two of them side by side
// need the target less the button between them, 16px at the defaults, for
// their targets to meet edge to edge. It is worked out from the button
// rather than taken from the spacing scale, so a theme that resizes either
// keeps the two apart.
const TARGET_SIZE = '48px'
const STEPPER_GAP = `max(0px, calc(${TARGET_SIZE} - ${sizing.kansoControlSm}))`

// The stacked column's width, and the room the input leaves it with Kanso's
// 8px beside it. The box's own end padding is 14px; the input stops that far
// short of the column's edge less the padding it already has.
const STACK_WIDTH = '32px'

// The least press area a stacked stepper takes, WCAG 2.2 AA's target
// minimum. A literal, since it is the guideline's number and no theme's.
const STACK_TARGET = '24px'
const STACK_ROOM = `calc(${STACK_WIDTH} + ${spacing.kansoSm} - ${spacing.kansoMd} - ${spacing.kanso2xs})`

// How far a side-by-side stepper reaches past the control's line above and
// below it: a negative margin, half the difference between the two.
const STEPPER_REACH = `calc((${typography.tBodyLineHeight} - ${sizing.kansoControlSm}) / 2)`

const styles = stylex.create({
  // The input and the side-by-side steppers on one line, the input taking
  // the room and the buttons centred on its line.
  row: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.kansoSm,
  },
  // Stacked, the input leaves the column its room at the end of the line.
  rowStacked: {
    paddingInlineEnd: STACK_ROOM,
  },
  stepper: {
    // The press area, at least `STACK_TARGET` tall: the stepper's own height
    // where that is enough, and past its outer edge over the box's border
    // where it is not — `stepperUp` and `stepperDown` say which edge.
    '::before': {
      blockSize: `max(100%, ${STACK_TARGET})`,
      content: '""',
      insetInline: 0,
      position: 'absolute',
    },
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderRadius: 0,
    borderWidth: 0,
    boxSizing: 'border-box',
    color: colors.ink,
    cursor: 'pointer',
    display: 'flex',
    flexBasis: 0,
    flexGrow: 1,
    justifyContent: 'center',
    // Inside the stepper rather than around it, since the column sits flush
    // with the box's border and a ring outside would run over it.
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '-2px',
    outlineStyle: 'none',
    outlineWidth: '2px',
    padding: 0,
    position: 'relative',
  },
  stepperDisabled: {
    cursor: 'not-allowed',
  },
  // The minus, against the column's bottom, its press area growing down.
  stepperDown: {
    '::before': { insetBlockStart: 0 },
    borderEndEndRadius: `calc(${radii.kansoMd} - 1px)`,
  },
  stepperFocused: {
    outlineStyle: 'solid',
  },
  // Stacked, the buttons are drawn here rather than by IconButton, so the
  // glyph takes Kanso's 20px itself.
  stepperGlyph: {
    blockSize: sizing.kansoIconMd,
    display: 'block',
    inlineSize: sizing.kansoIconMd,
  },
  // At the compact density a stepper is half of a 40px box, 19px inside its
  // border, and Kanso's 20px glyph would touch the box's top and bottom
  // edges. Its 16px icon size keeps the glyph clear of both, centred in its
  // half, while the press area still reaches 24px through `::before`.
  stepperGlyphCompact: {
    blockSize: sizing.kansoIconSm,
    inlineSize: sizing.kansoIconSm,
  },
  // Side by side, the button sizes its icon through its font size, and an
  // icon drawn in `em` follows it — which is what gives the extra-small
  // button Kanso's 20px.
  stepperGlyphInline: {
    blockSize: '1em',
    display: 'block',
    inlineSize: '1em',
  },
  // Stacked: a column laid over the box's end, inside its border — the box
  // is what it is positioned against, and its padding box is the border's
  // inside edge, so the column stays flush however wide an error makes the
  // border. It clips nothing, so each stepper's press area can reach over
  // the border; the steppers round their own end corners instead.
  steppers: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    inlineSize: STACK_WIDTH,
    insetBlock: 0,
    insetInlineEnd: 0,
    position: 'absolute',
  },
  // Side by side, the two need the room their targets take. An extra-small
  // icon button is 32px drawing a 48px target, so each reaches 8px past its
  // own edge — flush against each other, every press on the inner 8px of one
  // glyph would land on its neighbour's target, and a reader pressing minus
  // would increment. The gap is twice that reach, `STEPPER_GAP`, so the two
  // targets meet edge to edge in its middle and each keeps its whole 48px.
  //
  // They take no more of the row's height than the control's line, the
  // 32px buttons reaching past it by the same amount above and below, and
  // they pull 3px into the box's 14px of padding, so the last one ends 12px
  // from the box's outer edge, over its 1px border, where Kanso puts a
  // field's icons.
  steppersInline: {
    display: 'flex',
    flexDirection: 'row',
    gap: STEPPER_GAP,
    marginBlockEnd: STEPPER_REACH,
    marginBlockStart: STEPPER_REACH,
    marginInlineEnd: `calc(-1 * (${spacing.kanso2xs} + 1px))`,
  },
  // The plus, against the column's top: its corner is the box's, and its
  // press area grows upward from its bottom edge.
  stepperUp: {
    '::before': { insetBlockEnd: 0 },
    borderStartEndRadius: `calc(${radii.kansoMd} - 1px)`,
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
   * the field in its error state — the 2px `critical` border, the message
   * after its `error` icon, and `aria-invalid` all follow from it.
   *
   * Outside a `Form` the message line arrives with the message, so the
   * field grows when this does and moves what is under it. A `Form` holds
   * that space from the start; so does a permanent `description`.
   */
  error?: string
  /**
   * Whether the label floated in Material Design's text field. Kanso's label
   * sits above the box in every state, so this changes nothing and warns in
   * development.
   * @deprecated Kanso's label sits above the field in every state; leave the
   * prop out.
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
   * Which of Material Design's two text fields to draw. Kanso has one, a
   * bordered box, which both values draw, so this changes nothing and warns
   * in development.
   * @deprecated Kanso has one field, a bordered box; leave the prop out.
   */
  // oxlint-disable-next-line typescript/no-deprecated -- the deprecated prop and the warning about it name the deprecated type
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
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  floatingLabel,
  incrementLabel,
  inputRef,
  isDisabled = false,
  isWheelDisabled = true,
  label,
  numeric = true,
  steppers = 'vertical',
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  variant,
  ...props
}: NumberFieldProps & RefAttributes<HTMLDivElement>) {
  const inline = steppers === 'horizontal'
  const compact = useCompactField()
  const glyph = stylex.props(
    styles.stepperGlyph,
    compact && styles.stepperGlyphCompact,
  )

  const validationBehavior = useFieldValidationBehavior()
  warnFieldDeprecations('NumberField', floatingLabel, variant)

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
        // React Aria hands this box's group `aria-disabled` rather than
        // `isDisabled`, so the label is told outright as well.
        isDisabled={isDisabled}
        isReadOnly={props.isReadOnly}
        isRequired={props.isRequired}
        label={label}
      >
        {steppers === 'none' ? (
          <FieldInput numeric={numeric} ref={inputRef} />
        ) : inline ? (
          <div {...stylex.props(styles.row)}>
            <FieldInput numeric={numeric} ref={inputRef} />
            <div {...stylex.props(styles.steppersInline)}>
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
            </div>
          </div>
        ) : (
          <>
            <div {...stylex.props(styles.row, styles.rowStacked)}>
              <FieldInput numeric={numeric} ref={inputRef} />
            </div>
            <div {...stylex.props(styles.steppers)}>
              <StackedStepper label={incrementLabel} slot="increment">
                <PlusGlyph {...glyph} />
              </StackedStepper>
              <StackedStepper label={decrementLabel} slot="decrement">
                <MinusGlyph {...glyph} />
              </StackedStepper>
            </div>
          </>
        )}
      </FieldBox>
      <FieldMessage
        description={description}
        error={error}
        isDisabled={isDisabled}
      />
    </RACNumberField>
  )
}

function StackedStepper({
  children,
  label,
  slot,
}: {
  children: ReactNode
  label: string | undefined
  slot: 'decrement' | 'increment'
}) {
  return (
    <RACButton
      aria-label={label}
      slot={slot}
      {...mergeStatefulStyles(
        (state: ButtonRenderProps) => stepperStyles(state, slot),
        {},
      )}
    >
      {children}
    </RACButton>
  )
}

// A stacked stepper: React Aria's button with the slot the field's context
// looks for, drawn from its render state, with Kanso's shared layers.
function stepperStyles(
  state: ButtonRenderProps,
  slot: 'decrement' | 'increment',
) {
  const active = !state.isDisabled
  return stylex.props(
    styles.stepper,
    slot === 'increment' ? styles.stepperUp : styles.stepperDown,
    active && state.isHovered && !state.isPressed && controlLayers.hovered,
    active && state.isPressed && controlLayers.pressed,
    state.isFocusVisible && styles.stepperFocused,
    state.isDisabled && kansoDisabled.colorContentGray,
    state.isDisabled && styles.stepperDisabled,
  )
}

export type { NumberFieldProps }

export default NumberField
