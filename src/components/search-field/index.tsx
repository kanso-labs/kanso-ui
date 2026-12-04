'use client'

import type { Ref, RefAttributes } from 'react'
import type {
  SearchFieldProps as RACSearchFieldProps,
  SearchFieldRenderProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  FieldInputContext,
  Label,
  SearchField as RACSearchField,
  useSlottedContext,
  VisuallyHidden,
} from 'react-aria-components'

import { FieldInput, FieldMessage } from '../../field'
import { useCompactField } from '../../field/density'
import { focusesControl } from '../../field/press'
import {
  fieldStyles,
  invalidFrom,
  useFieldValidationBehavior,
} from '../../field/root'
import { CloseGlyph, SearchGlyph } from '../../glyphs'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStatefulStyles } from '../../styles/merge'
import {
  colors,
  radii,
  sizing,
  spacing,
} from '../../tokens/design.tokens.stylex'
import IconButton from '../icon-button'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// Kanso's search pill, `k-search`: 48px tall, `surface-sunken`, the pill
// corner, 16px of padding at either end and 10px between its parts. The
// search icon is Kanso's 20px `search` in `ink-muted`, decorative; the value
// is `t-body` in `ink` and the placeholder `ink-muted`, as every field's are;
// and Clear search is Kanso's small icon button, 32px around a 20px `close`,
// shown only while there is text, its target reaching Kanso's 48px. Kanso's
// page gives the pill 44px in words and its stylesheet 48px, the field's
// height, which is what this draws: the input fills it, so the whole pill
// takes a tap.
//
// The states are the page's. Hover changes only the cursor. Focus rings the
// whole pill — 2px of `focus-ring`, 2px outside it, on `:focus-within`,
// `focus.kansoRingWithin` — because the pill is the control people see; the
// input draws no ring of its own, and the fill does not change. Disabled
// fades the content to Kanso's disabled `ink` at 38%.
//
// **The fill is a recess, not a 3:1 boundary**, and that is Kanso's page
// rather than an oversight: `surface-sunken` on `paper` is a soft step,
// about 1.1:1 in light and 1.2:1 in dark. WCAG 2.2's 1.4.11 asks 3:1 of the
// visual information needed to identify a control, and the pill's edge is
// not that information here: the search icon, at 3:1 or better in every
// scheme, and the placeholder, at 4.5:1, are what identify it as a field —
// which is why the icon is never dropped — the label names it to a screen
// reader, and focus draws the 2px ring, which does hold 3:1. Under forced
// colours, where the fill is repainted, the pill draws a 1px border in the
// mode's button text, so it keeps an edge there.
//
// Kanso's page names no error state, so an invalid pill takes TextField's:
// a 2px `critical` border, drawn inside the pill as the border of a field's
// box is, with the message and its `error` icon under it. The padding gives
// the border's width back, so the icon and the text stay still.
//
// React Aria's `SearchField` is the root, a div holding the label,
// description and error slots and the clear button's context; the pill is
// its own element around the field chrome's input, and the label is
// visually hidden, since the pill carries no label of its own and the
// placeholder is what a person reads.
const GAP = `calc(${spacing.kansoSm} + ${spacing.kanso2xs})`
const ERROR_BORDER = '2px'

const styles = stylex.create({
  bar: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSunken,
    blockSize: sizing.kansoControlLg,
    // The pill's edge under forced colours alone, where the fill that marks
    // it is repainted. Transparent and 0 wide outside the mode, so the pill
    // is the size Kanso's page draws.
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'ButtonText' },
    borderRadius: radii.kansoPill,
    borderStyle: 'solid',
    borderWidth: { default: 0, [FORCED_COLORS]: '1px' },
    boxSizing: 'border-box',
    color: colors.inkMuted,
    // The whole pill takes a press for the input — see `fieldContent` — so
    // it says as much under a pointer, not only over the input's own line.
    cursor: 'text',
    display: 'flex',
    gap: GAP,
    inlineSize: '100%',
    maxInlineSize: '720px',
    paddingInline: spacing.kansoLg,
  },
  // Kanso's compact density, a pill in a `Toolbar`: its 40px control height
  // rather than 48px, with the input in `t-body-small` from the chrome. The
  // label was hidden already, the magnifier saying what the field is for, and
  // stays the field's name; the line under the pill is hidden there too while
  // there is no error to show — see src/field/density.ts.
  //
  // A departure from Kanso's SearchField page, which gives the pill one size,
  // 48px, and no compact one. Its layout and density page gives every other
  // field 40px at this density, and a 48px pill beside them would stand
  // taller than the bar's other fields and leave it no room for its 12px
  // above and below. So the pill takes the same 40px they do; the
  // `Fields` story in Toolbar shows it beside them, and
  // `fieldDensity="comfortable"` on the bar keeps Kanso's 48px.
  barCompact: {
    blockSize: sizing.kansoControlMd,
  },
  barDisabled: {
    // Grey under forced colours, which no UA greys for itself, so a disabled
    // pill is not drawn exactly like one that can be typed into.
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'GrayText' },
    // The cursor the disabled clear button inside it shows, as every
    // disabled control here does, so a pointer crossing a disabled pill is
    // told one thing from end to end. The input takes it from the pill.
    cursor: 'not-allowed',
  },
  // TextField's error, a 2px `critical` border, with the padding less the
  // border so nothing inside moves. Applied before `barDisabled`, so a
  // disabled field is never drawn invalid.
  barError: {
    borderColor: colors.critical,
    borderWidth: ERROR_BORDER,
    paddingInline: `calc(${spacing.kansoLg} - ${ERROR_BORDER})`,
  },
  // The button sizes its icon through its font size.
  clearGlyph: {
    blockSize: '1em',
    display: 'block',
    inlineSize: '1em',
  },
  // Kanso's 20px `search`, in the pill's `ink-muted`.
  glyph: {
    blockSize: sizing.kansoIconMd,
    display: 'block',
    flexShrink: 0,
    inlineSize: sizing.kansoIconMd,
  },
  // The chrome's input, taking the room between the two icons and the
  // pill's whole height. A search input is the one type the browser
  // decorates on its own — WebKit's rounded field and its cancel button —
  // and the pill draws both itself.
  input: {
    '::-webkit-search-cancel-button': {
      display: 'none',
    },
    '::-webkit-search-decoration': {
      display: 'none',
    },
    alignSelf: 'stretch',
    appearance: 'none',
    // The pill's, rather than the one a browser gives a disabled input, so a
    // disabled pill shows one cursor over its whole length.
    cursor: 'inherit',
    flexGrow: 1,
    minInlineSize: 0,
  },
})

type SearchFieldProps = {
  /**
   * The name of the button that clears the field, for a screen reader.
   * Left out, React Aria names it in the reader's locale — "Clear search" in
   * English.
   */
  clearLabel?: string
  /**
   * A hint shown under the pill. Replaced by `error` when there is one, so
   * the two never stack.
   */
  description?: string
  /**
   * The action an on-screen keyboard labels its Enter key with. A search
   * field asks for Search, which iOS otherwise shows only for a search input
   * inside a form with an action, so a field submitted through `onSubmit`
   * alone gets it too. Inside an `Autocomplete` the field takes the Go key
   * React Aria gives it there, for the option Enter picks.
   *
   * @default 'search'
   */
  enterKeyHint?: RACSearchFieldProps['enterKeyHint']
  /**
   * The problem with the current value, in words. Its presence is what puts
   * the field in its error state — the message and `aria-invalid` follow
   * from it.
   *
   * Outside a `Form` the message line arrives with the message, so the
   * field grows when this does and moves what is under it. A `Form` holds
   * that space from the start; so does a permanent `description`.
   */
  error?: string
  /**
   * A ref to the field's own `<input>`, which is the element a call site moves
   * focus to — after a server's error, say. `ref` is the field as a whole.
   */
  inputRef?: Ref<HTMLInputElement>
  /**
   * What the field searches, for a screen reader. The pill draws no label,
   * so this is read and never shown; `placeholder` is what is seen.
   *
   * Write it so it contains the placeholder's words — `Search` beside a
   * `Search` placeholder, or `Search people`. The placeholder is the only
   * text a sighted reader has to call the field by, so it is what someone
   * driving the page by voice says, and a name that does not contain it
   * leaves them nothing to say.
   */
  label: string
  /**
   * What the empty pill shows, naming what can be found — "Search items,
   * files, people". It is what a person reads, so `label` repeats its words.
   */
  placeholder?: string
} & Omit<
  RACSearchFieldProps,
  'children' | 'enterKeyHint' | 'isInvalid' | 'validationBehavior'
>

// What the pill draws, from the field's render state: the clear button only
// while the field holds something, and the error border while it is
// invalid. Built by a call rather than written inline at the prop, which is
// what react-perf's no-new-function-as-prop is after; the React Compiler
// memoises the result on its inputs.
//
// A press anywhere on the pill focuses the input, as a press anywhere on the
// box of every other field does: the search icon and the padding at either
// end would otherwise take a press and focus nothing. A press on the input
// itself or on the clear button is left to them, and a disabled field takes
// none.
function fieldContent(
  label: string,
  placeholder: string | undefined,
  clearLabel: string | undefined,
  description: string | undefined,
  error: string | undefined,
  inputRef: Ref<HTMLInputElement> | undefined,
  compact: boolean,
) {
  return (state: SearchFieldRenderProps) => (
    <>
      <VisuallyHidden>
        <Label>{label}</Label>
      </VisuallyHidden>
      <div
        onPointerDown={focusesControl(undefined)}
        {...stylex.props(
          styles.bar,
          compact && styles.barCompact,
          focus.kansoRingWithin,
          state.isInvalid && !state.isDisabled && styles.barError,
          state.isDisabled && styles.barDisabled,
          state.isDisabled && kansoDisabled.colorContentGray,
        )}
      >
        <SearchGlyph {...stylex.props(styles.glyph)} />
        <FieldInput
          placeholder={placeholder}
          ref={inputRef}
          {...stylex.props(styles.input)}
        />
        {state.isEmpty ? null : (
          <IconButton aria-label={clearLabel} size="xs">
            <CloseGlyph {...stylex.props(styles.clearGlyph)} />
          </IconButton>
        )}
      </div>
      <FieldMessage
        description={description}
        error={error}
        isDisabled={state.isDisabled}
      />
    </>
  )
}

/**
 * Kanso's search pill: a keyword typed into a pill, submitted with Enter and
 * cleared with Escape or its button. Its value is React Aria's: pass
 * `value` with `onChange` to control it, or `defaultValue` to let it keep
 * its own; `onSubmit` is handed the value on Enter and `onClear` is called
 * when it is emptied.
 *
 * ```tsx
 * <SearchField label="Search" onSubmit={search} placeholder="Search" />
 * ```
 *
 * The call site's `className` and `style` land on the field as a whole,
 * which is the element a layout positions. The input and the message are
 * drawn as every field in the library draws them; the pill around them is
 * Kanso's search pill rather than the box of its text field.
 */
function SearchField({
  clearLabel,
  description,
  enterKeyHint,
  error,
  inputRef,
  isDisabled = false,
  label,
  placeholder,
  ...props
}: RefAttributes<HTMLDivElement> & SearchFieldProps) {
  const validationBehavior = useFieldValidationBehavior()
  // An Autocomplete hands its input `go` through this context, and a prop
  // written here would replace it, so the default steps aside for it; an
  // undefined prop leaves the context's value standing.
  const inherited = useSlottedContext(FieldInputContext)?.enterKeyHint
  const compact = useCompactField()

  return (
    <RACSearchField
      enterKeyHint={
        enterKeyHint ?? (inherited === undefined ? 'search' : undefined)
      }
      isDisabled={isDisabled}
      isInvalid={invalidFrom(error)}
      validationBehavior={validationBehavior}
      {...props}
      {...mergeStatefulStyles(stylex.props(fieldStyles.root), props)}
    >
      {fieldContent(
        label,
        placeholder,
        clearLabel,
        description,
        error,
        inputRef,
        compact,
      )}
    </RACSearchField>
  )
}

export type { SearchFieldProps }

export default SearchField
