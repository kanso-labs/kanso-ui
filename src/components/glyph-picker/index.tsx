'use client'

import type { KeyboardEvent, ReactNode, RefAttributes } from 'react'
import type {
  RadioGroupProps as RACRadioGroupProps,
  RadioButtonRenderProps,
  RadioFieldProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  RadioGroup as RACRadioGroup,
  RadioButton,
  RadioField,
} from 'react-aria-components'

import { focus } from '../../styles/focus'
import { mergeStatefulStyles } from '../../styles/merge'
import {
  colors,
  radii,
  sizing,
  spacing,
  stateLayerOpacity,
} from '../../tokens/design.tokens.stylex'

// A grid of glyphs to choose one from: the mark a person gives something
// they made. No Material Design page draws one; the nearest is the icon
// button, whose metrics it takes — a 48px target, a 24px glyph, a state layer
// over it — at Kanso's 12px corner.
//
// **It is a radio group**, not a listbox as ColorSwatchPicker is: one choice
// from a few in view, so the arrow keys move and choose at once and Tab
// enters on the chosen cell, and each cell is a native radio a screen reader
// announces as one, "Book, radio button, checked, 1 of 6". What it shares with
// ColorSwatchPicker is that the choice and the focus are drawn by different
// properties, so a cell that is both shows both.
//
// **Up and Down keep the column.** React Aria's radio group walks its radios
// in order on all four arrows, which in a grid of rows sends Down to the next
// cell along. Here Up and Down move to the cell drawn above or below, read off
// the cells' boxes so it follows however the row wraps and whichever way the
// writing runs, and stay at the top and bottom rows; Home and End go to the
// first and last cell. Left and Right are React Aria's, mirrored in right to
// left and wrapping at the ends. Every move skips a disabled cell and chooses
// what it lands on, as React Aria's arrows do.
//
// **The choice is a ring, never a colour.** A 2px `ink` ring inside the
// cell's edge; the glyph and the ground do not change. Focus is Kanso's ring,
// 2px outside the edge, so a chosen and focused cell shows both. Hover and
// press are Kanso's `ink` state layer, which forced colours drop; there the
// ring is `CanvasText`, the focus ring `Highlight` and a disabled glyph
// `GrayText`.

const FORCED_COLORS = '@media (forced-colors: active)'

const HOVER = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoHover} * 100%), transparent)`
const PRESSED = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent)`

const styles = stylex.create({
  cell: {
    alignItems: 'center',
    blockSize: sizing.kansoControlLg,
    borderColor: 'transparent',
    borderRadius: radii.kansoMd,
    borderStyle: 'solid',
    borderWidth: '2px',
    boxSizing: 'border-box',
    color: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
    cursor: 'pointer',
    display: 'inline-flex',
    flexShrink: 0,
    inlineSize: sizing.kansoControlLg,
    justifyContent: 'center',
    position: 'relative',
    WebkitTapHighlightColor: 'transparent',
  },
  cellChosen: {
    borderColor: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
  },
  cellDisabled: {
    color: {
      default: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`,
      [FORCED_COLORS]: 'GrayText',
    },
    cursor: 'default',
  },
  cellHovered: {
    backgroundColor: { default: HOVER, [FORCED_COLORS]: 'transparent' },
  },
  cellPressed: {
    backgroundColor: { default: PRESSED, [FORCED_COLORS]: 'transparent' },
  },
  field: {
    boxSizing: 'border-box',
    display: 'inline-flex',
  },
  glyph: {
    alignItems: 'center',
    blockSize: sizing.kansoIconLg,
    boxSizing: 'border-box',
    display: 'inline-flex',
    fontSize: sizing.kansoIconLg,
    inlineSize: sizing.kansoIconLg,
    justifyContent: 'center',
    lineHeight: 1,
  },
  grid: {
    display: 'contents',
  },
  group: {
    boxSizing: 'border-box',
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacing.kansoSm,
  },
})

type GlyphPickerItemProps = Omit<
  RadioFieldProps,
  'children' | 'className' | 'style' | 'value'
> & {
  /**
   * The glyph, in a 24px box whose font size is 24px, so an icon sized in
   * `em` fills it, in `currentColor`, and hidden from assistive technology:
   * the cell is named by `label`.
   */
  children: ReactNode
  /** A function may compute the class from the cell's render state. */
  className?: RadioFieldProps['className']
  /**
   * The cell's name, in the product's words — "Book" — read where the glyph
   * is seen.
   */
  label: string
  /** A function may compute the style from the cell's render state. */
  style?: RadioFieldProps['style']
  /** What choosing the cell sets the group's value to. */
  value: string
}

type GlyphPickerProps = Omit<
  RACRadioGroupProps,
  'children' | 'className' | 'orientation' | 'style'
> & {
  /** The `GlyphPicker.Item`s to choose from. */
  children: ReactNode
  /** A function may compute the class from the group's render state. */
  className?: RACRadioGroupProps['className']
  /** A function may compute the style from the group's render state. */
  style?: RACRadioGroupProps['style']
}

// A radio's drawn box: its cell, the label the hidden input sits in.
function boxOf(input: HTMLInputElement) {
  return (input.closest('label') ?? input).getBoundingClientRect()
}

// The cell's class for its state. A string, since that is what React Aria's
// `className` function returns.
function cellClassName(state: RadioButtonRenderProps) {
  const isActive = !state.isDisabled && !state.isReadOnly
  return (
    stylex.props(
      styles.cell,
      isActive && state.isHovered && styles.cellHovered,
      isActive && state.isPressed && styles.cellPressed,
      state.isSelected && styles.cellChosen,
      state.isFocusVisible && focus.kansoRingVisible,
      state.isDisabled && styles.cellDisabled,
    ).className ?? ''
  )
}

// The group's cells, inside a box that draws nothing, which is where Up,
// Down, Home and End are caught before React Aria's own arrows see them.
function Cells({ children }: { children: ReactNode }) {
  return (
    <div
      {...stylex.props(styles.grid)}
      onKeyDownCapture={moveOnKey}
      role="presentation"
    >
      {children}
    </div>
  )
}

/**
 * A grid of glyphs to choose one from: a radio group whose cells wrap into
 * rows.
 *
 * ```tsx
 * <GlyphPicker aria-label="Glyph" defaultValue="book">
 *   <GlyphPicker.Item label="Book" value="book">
 *     <BookIcon />
 *   </GlyphPicker.Item>
 *   <GlyphPicker.Item label="Flag" value="flag">
 *     <FlagIcon />
 *   </GlyphPicker.Item>
 * </GlyphPicker>
 * ```
 *
 * The value is React Aria's — `value` with `onChange`, or `defaultValue` —
 * the chosen cell's `value`. Name the group with `aria-label` or
 * `aria-labelledby`. The arrow keys move and choose, Up and Down keeping the
 * column as drawn, and the chosen cell carries a ring inside its edge.
 *
 * The call site's `className` and `style` land on the group, which is the
 * element a layout positions.
 *
 * The picker draws no description and no error message, though the group
 * takes React Aria's `isInvalid`, `isRequired` and validation props: a form
 * puts its own beside the picker and ties them to the group with
 * `aria-describedby`.
 */
function GlyphPicker({
  children,
  ...props
}: GlyphPickerProps & RefAttributes<HTMLDivElement>) {
  return (
    <RACRadioGroup
      {...props}
      {...mergeStatefulStyles(stylex.props(styles.group), props)}
      // Horizontal is what has React Aria mirror Left and Right in right to
      // left. The group then reads as horizontal to a screen reader, though
      // Up and Down move by column; Left and Right are the keys it hands to
      // React Aria, so they are the ones the orientation has to describe.
      orientation="horizontal"
    >
      <Cells>{children}</Cells>
    </RACRadioGroup>
  )
}

/**
 * One glyph in a {@link GlyphPicker}, named by its `label`. It takes React
 * Aria's `RadioField` props — `isDisabled`, `autoFocus`, the focus handlers,
 * `id` and the rest — and its `className`, `style` and `ref` land on that
 * field, the box around the drawn cell.
 */
function GlyphPickerItem({
  children,
  label,
  ...props
}: GlyphPickerItemProps & RefAttributes<HTMLDivElement>) {
  return (
    <RadioField
      {...props}
      {...mergeStatefulStyles(stylex.props(styles.field), props)}
      aria-label={label}
    >
      <RadioButton className={cellClassName}>
        <span aria-hidden="true" {...stylex.props(styles.glyph)}>
          {children}
        </span>
      </RadioButton>
    </RadioField>
  )
}

// Moves to the cell a key names and chooses it through the radio's own
// click, so React Aria's state, and a read-only group's refusal, apply as
// they do to a press. Shift changes nothing here, so Shift with Up, Down,
// Home or End moves as the plain key does rather than reaching React Aria's
// walk in reading order; Ctrl, Alt and Meta are left to the browser.
function moveOnKey(event: KeyboardEvent<HTMLDivElement>) {
  const from = event.target
  if (
    !(from instanceof HTMLInputElement) ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  ) {
    return
  }
  const cells = [
    ...event.currentTarget.querySelectorAll<HTMLInputElement>(
      'input[type="radio"]:not(:disabled)',
    ),
  ]
  const to = nextCell(event.key, from, cells)
  if (to === undefined) {
    return
  }
  event.preventDefault()
  event.stopPropagation()
  if (to !== from) {
    to.focus()
    to.click()
  }
}

/**
 * The cell a key moves to from `from`, or `undefined` for a key this grid
 * leaves to React Aria. Up and Down find the nearest row drawn above or
 * below and the cell in it whose centre is nearest `from`'s, and stay where
 * they are when there is none.
 */
function nextCell(
  key: string,
  from: HTMLInputElement,
  cells: HTMLInputElement[],
): HTMLInputElement | undefined {
  if (key === 'Home') {
    return cells[0] ?? from
  }
  if (key === 'End') {
    return cells.at(-1) ?? from
  }
  if (key !== 'ArrowDown' && key !== 'ArrowUp') {
    return undefined
  }
  const box = boxOf(from)
  const centre = box.left + box.width / 2
  const below = key === 'ArrowDown'
  const rows = cells
    .map((cell) => ({ box: boxOf(cell), cell }))
    .filter(({ box: other }) =>
      below ? other.top >= box.bottom - 1 : other.bottom <= box.top + 1,
    )
  if (rows.length === 0) {
    return from
  }
  const rowTop = below
    ? Math.min(...rows.map(({ box: other }) => other.top))
    : Math.max(...rows.map(({ box: other }) => other.top))
  const row = rows.filter(({ box: other }) => Math.abs(other.top - rowTop) < 1)
  row.sort(
    (one, two) =>
      Math.abs(one.box.left + one.box.width / 2 - centre) -
      Math.abs(two.box.left + two.box.width / 2 - centre),
  )
  return row[0].cell
}

GlyphPicker.Item = GlyphPickerItem

export type { GlyphPickerItemProps, GlyphPickerProps }

export { GlyphPickerItem }

export default GlyphPicker
