'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  CellRenderProps,
  ColumnRenderProps,
  ColumnResizerRenderProps,
  CellProps as RACCellProps,
  ColumnProps as RACColumnProps,
  RowProps as RACRowProps,
  TableBodyProps as RACTableBodyProps,
  TableFooterProps as RACTableFooterProps,
  TableHeaderProps as RACTableHeaderProps,
  TableLoadMoreItemProps as RACTableLoadMoreItemProps,
  TableProps as RACTableProps,
  ResizableTableContainerProps,
  RowRenderProps,
  TableBodyRenderProps,
  TableRenderProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import {
  Cell as RACCell,
  Column as RACColumn,
  ColumnResizer as RACColumnResizer,
  ResizableTableContainer as RACResizableTableContainer,
  Row as RACRow,
  Table as RACTable,
  TableBody as RACTableBody,
  TableFooter as RACTableFooter,
  TableHeader as RACTableHeader,
  TableLoadMoreItem as RACTableLoadMoreItem,
} from 'react-aria-components'

import type { ScrollEdges } from '../../hooks/useScrollEdges'

import { CollectionLoadMore } from '../../collection'
import { collectionStyles } from '../../collection/styles'
import { ArrowDownwardGlyph, ArrowUpwardGlyph } from '../../glyphs'
import { useScrollEdges } from '../../hooks/useScrollEdges'
import { mergeRefs, refCallback } from '../../render/ref'
import { rowStyles as rowLayers } from '../../row/styles'
import { focus as rings } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStatefulStyles, mergeStyles } from '../../styles/merge'
import { scrollFadeOf } from '../../styles/scroll-fade'
import { controlLayers, stateLayers } from '../../styles/state-layer'
import {
  colors,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'
import Checkbox from '../checkbox'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// A pointer that can hover: a mouse or a trackpad, not a finger. Chromium
// leaves `:hover` on whatever a touch last tapped, so inside this query a
// touch screen draws no hover on a presenting row at all.
const HOVER_CAPABLE = '@media (hover: hover)'

// A grid of rows and columns, with sorting and selection, as Kanso's Table
// page draws it: the compact table of the web. A 40px header row, its names
// at 13/18 and weight 500 in `ink-muted` over a `divider` hairline; 44px
// body rows (`size-row-compact`) at 14/20 in `ink`, with a `divider`
// hairline between rows and none under the last; 16px of padding on each
// side of a cell; no stripes and no vertical lines. A column of figures,
// `align="end"`, is the page's `k-num`: right-aligned, in mono at weight 500
// with tabular digits, so the decimals line up, under a header set in the
// plain face. The table is named by a `caption`, Kanso's title over it, or
// by an `aria-label` or `aria-labelledby` of the call site's.
//
// A row that only presents takes `surface-sunken` under a hovering pointer,
// as the page asks, to help the eye follow it across, which does not make
// it a control. A row a press acts on — one the table selects, or one with
// an action — takes the states guide's layers instead, as a List row does:
// 8% hovered, 10% focused and 12% pressed, from src/styles/state-layer.ts.
// A selected row is a List row's, `accent-soft` under `on-accent-soft`, with
// its checkbox ticked as the second cue. Focus is Kanso's 2px `focus-ring`,
// drawn inside the row, the cell or the header it marks, so the table's
// edge never clips it. A disabled row fades to Kanso's 38%.
//
// The row is not `src/row`, and that is the one place this departs from the
// library's other collections. That module's row is a title with a meta
// line and a slot at each end; a table row is a run of cells with no such
// shape. The selected fill and the layers are shared by being written from
// the same tokens and modules rather than by sharing the row.
//
// Four things are this component's own.
//
// **The rule between rows is drawn on the row, not on its cells.** A cell
// cannot see whether its row is the first one, so a rule per cell either
// doubles under the header or needs the row's position passed down. The
// table collapses its borders, which is what lets a `<tr>` carry one.
//
// **A selecting table draws its checkbox where the call site puts it.**
// `selection` on a column and on a cell renders the library's Checkbox in
// React Aria's selection slot — the column's is select-all, the cell's is
// that row's. It is a prop rather than an injected column because the header
// and every row have to agree on how many columns there are, and only the
// call site can keep that true.
//
// **A sortable column is the press target itself.** React Aria puts no
// button inside the header cell; it makes the cell pressable and sets
// `aria-sort` on it. So the arrow is content next to the name, and the
// hover and pressed layers belong to the cell.
//
// **A numeric column aligns to the end, and says so twice.** The page sets
// a column of numbers flush with the end of its cells, header included, so
// the digits stack by place and the name sits over them. `align="end"` on
// the column moves its header, and on each cell moves that cell: React Aria
// hands a cell nothing of its column's, so the two are the call site's to keep
// together, as `selection` is. On the header the arrow goes before the name
// rather than after it, as the page draws a sorted numeric column, so the
// name meets the digits under it rather than standing an arrow's width short
// of them. Both follow the writing direction.
//
// **The header sticks only when asked.** A sticky header needs an opaque
// background to scroll rows under, and that colour is only right when the
// table is in something that scrolls. `stickyHeader` is what says so.
//
// **Resizing is asked for twice, and both are needed.** React Aria puts the
// resize state on a container around the table and the handle inside a
// column, so `resizable` on the table is what brings the container and
// `resizable` on a column is what draws its handle. The archived page has no
// resizer to take a treatment from — it predates the feature — so the handle
// draws a 1px rule in `outline`, the boundary of a control at 3:1,
// thickening to 2px of `ink` while it is dragged or focused, over a target
// far wider than the rule.
//
// **A resizable table stops filling its width.** The container sets
// `table-layout: fixed` and `width: min-content` on the table as inline
// styles, which no rule here can outrank; the container fills the width
// instead and scrolls when the columns together are wider than it.
//
// **And no column of it is narrower than its longest word.** A fixed layout
// sizes columns without reading what is in them, so a column given less than
// a word took the word apart, "Waitin" over "g", wherever a parent such as a
// `Card` lets words break. So the container keeps words whole, and the table
// measures what each column holds and hands React Aria that as the column's
// `minWidth` — see `useColumnMinWidths`. Columns that stop fitting then
// scroll in the container, as a wide table already does, and a handle stops
// at the word rather than breaking it. A column given a `minWidth` of its own
// keeps it.
//
// One thing about React Aria's collection is worth knowing before writing a
// call site. **A column's `id` and a row's `id` share one namespace**, and a
// value used by both silently drops every column — the table then throws
// "Cell count must match column count", naming the cells rather than the
// duplicate key that caused it. Nothing here can catch it, since both ids
// are the call site's to choose; the docstrings below say to keep them
// apart, and the stories and tests use `col`-prefixed column ids so the two
// sets cannot meet.

// What the selection checkboxes are called. A context rather than a prop on
// every column and cell, since it is the table's decision and repeating it
// per row is how the two drift. Undefined unless the table is given one,
// which leaves the names React Aria gives in the reader's locale.
const SelectAllLabelContext = createContext<string | undefined>(undefined)
const SelectLabelContext = createContext<string | undefined>(undefined)

// Whether a press on a row does anything: the table selects, or runs
// `onRowAction`. A row with an action or a link of its own adds itself.
const RowsActContext = createContext(false)

const styles = stylex.create({
  // The table's name, Kanso's caption: the voice face at 22/28 and weight
  // 300, 16px in from the start as the cells are, and 8px over the table.
  caption: {
    boxSizing: 'border-box',
    color: colors.ink,
    fontFamily: typography.tSectionFont,
    fontSize: typography.tSectionSize,
    fontWeight: typography.tSectionWeight,
    letterSpacing: typography.tSectionTracking,
    lineHeight: typography.tSectionLineHeight,
    margin: 0,
    paddingBlockEnd: spacing.kansoSm,
    paddingInline: spacing.kansoLg,
  },
  // The caption and the table, held together so a layout places them as
  // one.
  captioned: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    minInlineSize: 0,
  },
  // The cell every column and row draws: Kanso's 16px on each side.
  cell: {
    boxSizing: 'border-box',
    paddingInline: spacing.kansoLg,
    textAlign: 'start',
    verticalAlign: 'middle',
  },
  // A cell of a column aligned to the end, its text against the end padding
  // and so on the left right to left: Kanso's `k-num`, in mono at weight
  // 500 with tabular digits, so a column of figures lines up by place.
  cellEnd: {
    fontFamily: typography.fontFamilyMono,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.weightMedium,
    textAlign: 'end',
  },
  // A header over a column of figures: against the end, in the header's own
  // plain face, as the page sets it.
  columnEnd: {
    textAlign: 'end',
  },
  // What the body shows in place of rows. React Aria puts it in a cell of its
  // own spanning every column, and that cell is not this component's — so the
  // padding and the centring are on the box drawn inside it, which has to be
  // a block for either to mean anything.
  empty: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    display: 'block',
    fontFamily: typography.tBodyFont,
    fontSize: typography.tBodySize,
    fontWeight: typography.tBodyWeight,
    letterSpacing: typography.tBodyTracking,
    lineHeight: typography.tBodyLineHeight,
    paddingBlock: spacing.kanso2xl,
    paddingInline: spacing.kansoLg,
    textAlign: 'center',
  },
  // The footer's own rule, above it. On `<tfoot>` rather than on its cells
  // because its first row drops the row rule with every other first row. Set
  // as the header is, a total under its column.
  footer: {
    borderBlockStartColor: colors.divider,
    borderBlockStartStyle: 'solid',
    borderBlockStartWidth: '1px',
    color: colors.inkMuted,
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.tLabelWeight,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
  },
  // Kanso's 40px header row, its names at 13/18 and weight 500 in
  // `ink-muted`, kept on one line.
  header: {
    blockSize: '40px',
    color: colors.inkMuted,
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.tLabelWeight,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
    // The last column's resize handle reaches half its target past the
    // table's edge, where it would only widen the container's scroll by
    // 12px. Clipped there, the half inside the column is its whole target.
    // A cell's own ring is not clipped by its own overflow.
    overflow: { ':last-child': 'clip', default: null },
    // The resize handle is positioned against this cell's trailing edge.
    position: 'relative',
    whiteSpace: 'nowrap',
  },
  // The name and its arrow, on one line, with the arrow after the name as
  // the page puts it.
  headerContent: {
    alignItems: 'center',
    display: 'flex',
    gap: spacing.kansoXs,
  },
  // An end column's name and arrow, against the end padding, with the arrow
  // before the name. Reversed, the row starts at the end, so packing it to
  // its start is what puts the name at the cell's end.
  headerContentEnd: {
    flexDirection: 'row-reverse',
    justifyContent: 'flex-start',
  },
  // The rule under the header, on the group rather than on each cell so it
  // is one declaration rather than one per column — the same placement the
  // footer's own rule takes.
  headerGroup: {
    borderBlockEndColor: colors.divider,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: '1px',
  },
  // A sortable header is pressable, so it takes Kanso's `ink` layers at 8%
  // and 12% — `controlLayers` in src/styles/state-layer.ts — from React
  // Aria's render state rather than `:hover` and `:active`, for Button's
  // reasons — see its header: a hover layer stayed on after a tap, and no
  // pressed layer showed for a press made from the keyboard.
  headerSortable: {
    backgroundColor: 'transparent',
    cursor: 'pointer',
  },
  // The ring shown while more rows are being fetched, centred across the
  // width. React Aria's cell carries no padding of its own, so the box drawn
  // inside it is what does the centring — the same reason the empty state's
  // is a block rather than an inline span.
  loading: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    justifyContent: 'center',
  },
  // The row that ring sits in, at a body row's own height so the list does
  // not jump as the fetched rows replace it.
  loadingRow: {
    blockSize: sizing.kansoRowCompact,
  },
  // The container React Aria needs around a resizable table. It fills the
  // width the table has given up and scrolls when the columns outgrow it,
  // which is also what a sticky header inside it sticks to. Words are kept
  // whole inside it, against a parent that breaks them, since the columns
  // are measured to hold them — see the header.
  //
  // React Aria fits the columns into it, so it scrolls only once a reader
  // widens one past the room — and then a column past the edge was simply
  // not there until the reader happened to scroll. The edge with columns past
  // it fades, as a scrollable tab bar's does: see `resizableContainerClassName`.
  resizableContainer: {
    boxSizing: 'border-box',
    inlineSize: '100%',
    overflowWrap: 'normal',
    overflowX: 'auto',
  },
  // The handle at a column's trailing edge: a target 24px wide, centred on
  // the boundary, that draws nothing itself. A 1px rule was the whole target
  // before, which a mouse could barely find and a finger could not, and 24px
  // is WCAG's minimum target size — no spacing exception applies, since the
  // handle meets the header cell, which is a target of its own when it
  // sorts. It is positioned against the header cell, which is why that cell
  // is relative, and lifted over the next column's cell, which would
  // otherwise take the half of the target that reaches into it.
  resizer: {
    blockSize: '100%',
    boxSizing: 'border-box',
    cursor: 'col-resize',
    inlineSize: '24px',
    insetBlockStart: 0,
    insetInlineEnd: '-12px',
    position: 'absolute',
    touchAction: 'none',
    zIndex: 1,
  },
  // A 1px rule in `outline`, drawn inside the handle on the inner side of
  // the boundary, 3:1 against the paper, since it is the one thing that says
  // a control is there. Under forced colours, which paint a background in `Canvas`, the
  // rule is a `CanvasText` border instead, and its colour is named rather
  // than forced so the active state's `Highlight` survives — it is the
  // handle's only focus indicator.
  resizerRule: {
    backgroundColor: colors.outline,
    blockSize: '100%',
    borderInlineEndColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderInlineEndStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderInlineEndWidth: { default: null, [FORCED_COLORS]: '1px' },
    boxSizing: 'border-box',
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
    inlineSize: '1px',
    insetBlockStart: 0,
    insetInlineEnd: '12px',
    pointerEvents: 'none',
    position: 'absolute',
  },
  // Thickened and in `ink` while it is being dragged or focused, so the
  // boundary being moved is the one that stands out — inward, into the
  // column being sized.
  resizerRuleActive: {
    backgroundColor: colors.ink,
    borderInlineEndColor: { default: null, [FORCED_COLORS]: 'Highlight' },
    borderInlineEndWidth: { default: null, [FORCED_COLORS]: '2px' },
    inlineSize: '2px',
  },
  // Kanso's 44px row, and the hairline above it — dropped on the first row
  // of a group, where the header's own rule or the table's edge already is,
  // which leaves none under the last.
  row: {
    blockSize: sizing.kansoRowCompact,
    borderBlockStartColor: colors.divider,
    borderBlockStartStyle: 'solid',
    borderBlockStartWidth: { ':first-child': 0, default: '1px' },
  },
  // Applied from render state rather than `:disabled`, since a row is a
  // `<tr>` React Aria marks with aria-disabled. Last, so its ground and colour
  // win over the selected row's; React Aria reports no hover or press on a
  // disabled row, so the state layers never meet it. Its text is `ink` at
  // full strength, since the cells holding it fade as a whole to Kanso's
  // 38%, and fading it here as well would fade it twice. Under forced
  // colours it is `GrayText`, as the mode greys a native control.
  rowDisabled: {
    backgroundColor: 'transparent',
    color: { default: colors.ink, [FORCED_COLORS]: 'GrayText' },
    cursor: 'not-allowed',
    // Back to the mode, which a selected row opts out of.
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'auto' },
  },
  // A row a press acts on, under a pointer: the hand that says so.
  rowPointer: {
    cursor: 'pointer',
  },
  // A row that only presents, under a hovering pointer: the page's
  // `surface-sunken`, to help the eye follow it across. Under forced colours
  // the mode paints the ground, and the row draws nothing.
  rowPresentingHover: {
    backgroundColor: {
      ':hover': { default: null, [HOVER_CAPABLE]: colors.surfaceSunken },
      default: 'transparent',
    },
  },
  // The row's layers composite over `transparent` rather than a container
  // colour, so the row tints whatever the table is sitting on. The selected
  // state is the one that brings a container of its own: a List row's,
  // `rowStyles.kansoSelected`, `accent-soft` under `on-accent-soft`, and
  // `Highlight` under `HighlightText` under forced colours.
  // Wide enough for the checkbox and its 16dp on each side, and no wider —
  // a selection column holds one control and should not take the room a
  // column of data would.
  selection: {
    inlineSize: '1%',
    whiteSpace: 'nowrap',
  },
  // A selected row's checkbox cell, handed back to the mode the row opts
  // out of. The property inherits, so out of the mode the checked box kept
  // the theme's primary fill on the row's `Highlight`; back in it, the box
  // is drawn in system colours, as `slotSelected` in src/row/styles.ts draws
  // a List row's. The cell paints no background of its own, so the row's
  // `Highlight` still shows around the box. The cells holding text stay out
  // with the row, since the `Canvas` backplate the mode lays behind text
  // would leave `HighlightText` on `Canvas`.
  selectionSelected: {
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'auto' },
  },
  // The arrow beside a sorted column's name, at Kanso's small icon, 16px,
  // the size its badges and meta lines set an icon beside 13px text.
  sortArrow: {
    blockSize: sizing.kansoIconSm,
    flexShrink: 0,
    inlineSize: sizing.kansoIconSm,
  },
  // Held above the rows it scrolls under, on the surface an outlined Card and
  // the page both draw. It carries the rule under the header itself, since
  // `position: sticky` lifts the cells out of the row group's box and the
  // group's own border stays behind with the scrolled-away `<thead>` — which
  // takes the line away at the moment it is doing the most work, with rows
  // passing directly beneath it.
  //
  // Drawn as an inset shadow rather than a border, and that is what makes it
  // appear at all: under `border-collapse: collapse` the table paints the
  // cell borders, and it paints a sticky cell's at the place the cell has
  // scrolled away from. A shadow is painted by the element, so it travels.
  sticky: {
    backgroundColor: colors.paper,
    boxShadow: `inset 0 -1px 0 ${colors.divider}`,
    insetBlockStart: 0,
    position: 'sticky',
    zIndex: 1,
  },
  table: {
    // A table's own borders are what the row and header rules collapse into
    // a single line rather than two abutting ones.
    borderCollapse: 'collapse',
    boxSizing: 'border-box',
    // Kanso's table text, 14/20 in the plain face, in `ink`.
    color: colors.ink,
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.tBodySmallWeight,
    inlineSize: '100%',
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
    // React Aria moves focus to a row or a cell rather than to the table,
    // and each draws its own ring inside its edges — while there is one. A
    // table with no rows holds focus itself, and draws the ring the other
    // collections' boxes do: see `tableClasses`.
    outlineStyle: 'none',
  },
})

/**
 * Which end of its cells a column's text sits at: `start` for words, `end`
 * for numbers, so the digits stack by place. Both follow the writing
 * direction.
 */
type TableAlign = 'end' | 'start'

type TableBodyProps<T extends object = object> = Omit<
  RACTableBodyProps<T>,
  'className' | 'renderEmptyState' | 'style'
> & {
  /** A function may compute the class from the body's render state. */
  className?: RACTableBodyProps<T>['className']
  /**
   * What the table shows in place of rows when it has none: React Aria's own
   * render function, under React Aria's own name, as List, ListBox, Tree and
   * ChipGroup take it. What it returns is drawn in a row of its own spanning
   * every column, inside the muted, padded box the table draws there.
   */
  renderEmptyState?: RACTableBodyProps<T>['renderEmptyState']
  /** A function may compute the style from the body's render state. */
  style?: RACTableBodyProps<T>['style']
}

type TableCellProps = {
  /**
   * Which end of the cell its text sits at. Give it the value its column was
   * given — React Aria hands a cell nothing of its column's, so a cell does
   * not follow the header on its own.
   * @default 'start'
   */
  align?: TableAlign
  /** What the cell holds. */
  children?: ReactNode
  /** A function may compute the class from the cell's render state. */
  className?: RACCellProps['className']
  /**
   * Draws this row's selection checkbox instead of `children`. The row's own
   * text is what names the row; the box inside it takes the table's
   * `selectLabel`.
   */
  selection?: boolean
  /** A function may compute the style from the cell's render state. */
  style?: RACCellProps['style']
} & Omit<RACCellProps, 'children' | 'className' | 'style'>

type TableColumnProps = {
  /**
   * Which end of the header cell the name sits at. `end` is for a column of
   * numbers: the name goes against the end padding, over the digits, with
   * the sort arrow before it rather than after. Give the column's cells the
   * same `align`.
   * @default 'start'
   */
  align?: TableAlign
  /** The column's name. */
  children?: ReactNode
  /** A function may compute the class from the column's render state. */
  className?: RACColumnProps['className']
  /**
   * Draws a handle at the column's trailing edge that drags its width. Needs
   * the table's own `resizable` as well — React Aria keeps the resize state
   * on a container around the table, and without it there is nothing for a
   * handle to change. `defaultWidth`, `minWidth` and `maxWidth` are React
   * Aria's and apply only inside that container.
   */
  resizable?: boolean
  /**
   * Draws the select-all checkbox instead of `children`, for the column the
   * rows put their own checkboxes in.
   */
  selection?: boolean
  /** A function may compute the style from the column's render state. */
  style?: RACColumnProps['style']
} & Omit<RACColumnProps, 'children' | 'className' | 'style'>

type TableFooterProps<T extends object = object> = RACTableFooterProps<T>

type TableHeaderProps<T extends object = object> = RACTableHeaderProps<T>

type TableLoadMoreProps = Omit<RACTableLoadMoreItemProps, 'children'> & {
  /**
   * What the row says while it is loading. Read by a screen reader; the ring
   * itself carries no text.
   * Left out, it is the word for it in the I18nProvider's locale — "Loading
   * more" in English.
   */
  label?: string
}

type TableProps = Omit<RACTableProps, 'className' | 'style'> & {
  /**
   * The table's title, drawn over it as Kanso's caption, in the voice face
   * at 22/28, and the name a screen reader gives the table, unless an
   * `aria-label` or `aria-labelledby` names it instead.
   *
   * With a caption, the caption and the table sit in one wrapper, and the
   * call site's `ref` and a value `className` and `style` land on that
   * wrapper. A function `className` or `style`, which reads the table's
   * render state, stays on the table itself.
   */
  caption?: ReactNode
  /** A function may compute the class from the table's render state. */
  className?: RACTableProps['className']
  /** Called as a column is dragged, with every column's width. */
  onResize?: ResizableTableContainerProps['onResize']
  /** Called once a drag ends, with every column's width. */
  onResizeEnd?: ResizableTableContainerProps['onResizeEnd']
  /**
   * Lets columns marked `resizable` be dragged, by putting the table in the
   * container React Aria keeps the resize state on. A resizable table sizes
   * to its columns rather than to its parent, and that container is what
   * fills the width and scrolls instead.
   */
  resizable?: boolean
  /**
   * What the resize handle is called, for a screen reader. React Aria
   * composes it with the column's own name. Left out, React Aria names it in
   * the reader's locale — "Resizer" in English.
   */
  resizeLabel?: string
  /**
   * What the select-all checkbox is called, for a screen reader. Left out,
   * React Aria names it in the reader's locale — "Select All" in English.
   */
  selectAllLabel?: string
  /**
   * What each row's selection checkbox is called, for a screen reader. The
   * row's own text is what names the row; this names the box inside it.
   * Left out, React Aria names it in the reader's locale — "Select" in
   * English.
   */
  selectLabel?: string
  /**
   * Holds the header row in place while the rows scroll under it. Needs the
   * table inside something that scrolls; on a table that does not, it draws
   * the same as without it.
   */
  stickyHeader?: boolean
  /** A function may compute the style from the table's render state. */
  style?: RACTableProps['style']
}

type TableRowProps<T extends object = object> = Omit<
  RACRowProps<T>,
  'className' | 'style'
> & {
  /** A function may compute the class from the row's render state. */
  className?: RACRowProps<T>['className']
  /** A function may compute the style from the row's render state. */
  style?: RACRowProps<T>['style']
}

// What the resize handles are called, for the same reason the selection
// labels travel this way: it is the table's decision, and repeating it per
// column is how the two drift. Undefined by default, as they are.
const ResizeLabelContext = createContext<string | undefined>(undefined)

// Whether the table brought the container. React Aria's resizer throws
// outright without one — "Wrap your <Table> in a <ResizableTableContainer>",
// naming a component a consumer of this library never writes — so a column
// asking to resize inside a table that does not would take the whole page
// down. It draws no handle instead.
const ResizableContext = createContext(false)

// Whether the header sticks, so a column reaches it without every call site
// repeating the table's own decision on each one.
const StickyHeaderContext = createContext(false)

// The narrowest each column of a resizable table can be with its words whole,
// by the column's header cell. Empty for a table that does not resize, whose
// columns size to what they hold anyway.
const NO_MIN_WIDTHS: ReadonlyMap<Element, number> = new Map()
const ColumnMinWidthsContext = createContext(NO_MIN_WIDTHS)

// React Aria's own minimum for a column, which a measured one below it would
// otherwise lower.
const REACT_ARIA_MIN_WIDTH = 75

// What a body cell draws, and the classes it draws with. Written as calls
// rather than inline at the props, which is what react-perf's
// no-new-function-as-prop and jsx-no-jsx-as-prop are after; the React
// Compiler memoises the results on their inputs.
// The return type is written out rather than inferred, here and in the two
// below: `ReactNode` is a union that includes a promise, and a function
// inferred as returning one has to be `async`.
function cellContent(
  children: ReactNode,
  selection: boolean,
  label: string | undefined,
): ReactNode {
  if (!selection) {
    return children
  }
  return <Checkbox aria-label={label} slot="selection" />
}

// A cell's classes, faded on a disabled row unless it holds the checkbox,
// which draws its own disabled state, and handed back to forced colours on a
// selected row when it does.
function cellStyles(align: TableAlign, selection: boolean) {
  return (state: CellRenderProps) =>
    stylex.props(
      styles.cell,
      align === 'end' && styles.cellEnd,
      rings.kansoRingInset,
      selection
        ? styles.selection
        : state.isDisabled && kansoDisabled.opacityContent,
      selection && state.isSelected && styles.selectionSelected,
    )
}

function columnContent(
  children: ReactNode,
  align: TableAlign,
  selection: boolean,
  label: string | undefined,
  resizable: boolean,
  resizeLabel: string | undefined,
): RACColumnProps['children'] {
  if (selection) {
    return <Checkbox aria-label={label} slot="selection" />
  }
  // The handle is a sibling of the name rather than part of it: React Aria
  // renders it as its own element, positioned against the cell's trailing
  // edge, which the name's own box does not reach.
  return (state: ColumnRenderProps): ReactNode => (
    <>
      <span
        {...stylex.props(
          styles.headerContent,
          align === 'end' && styles.headerContentEnd,
        )}
      >
        {children}
        {sortArrowFor(state.sortDirection)}
      </span>
      {resizable ? (
        <RACColumnResizer
          aria-label={resizeLabel}
          {...stylex.props(styles.resizer)}
        >
          {resizerRule}
        </RACColumnResizer>
      ) : null}
    </>
  )
}

function columnStyles(align: TableAlign, selection: boolean, sticky: boolean) {
  return (state: ColumnRenderProps) =>
    stylex.props(
      styles.cell,
      align === 'end' && styles.columnEnd,
      styles.header,
      rings.kansoRingInset,
      sticky && styles.sticky,
      selection && styles.selection,
      state.allowsSorting && styles.headerSortable,
      state.allowsSorting && state.isHovered && controlLayers.hovered,
      state.allowsSorting && state.isPressed && controlLayers.pressed,
    )
}

// React Aria puts `aria-level` on the load-more row, and `aria-level` is only
// valid on a row inside a `treegrid` — a grid's rows have no level. axe flags
// it as `aria-conditional-attr`, and this library's stories run axe as an
// error, so a table with a load-more row would fail on an attribute nothing
// here asks for.
//
// It cannot be turned off through props: React Aria writes it after spreading
// what the call site passed, so `aria-level={undefined}` is overwritten. The
// attribute is taken off the element instead. React writes an attribute only
// when its prop changes between renders, and this one is always 1, so the
// removal holds rather than being undone by the next render. `load more` in
// index.test.tsx pins that it is gone, which is what would notice if React
// Aria stopped setting it or started varying it.
function dropAriaLevel(node: HTMLTableRowElement | null) {
  node?.removeAttribute('aria-level')
}

// What the body draws in place of rows: whatever the call site's function
// returns, inside the box that pads and centres it. A call rather than a
// function written at the prop, for the same reason the others are.
//
// The box is the one thing this adds to React Aria's prop, and the one way
// the table differs from its siblings, which pass theirs straight through and
// draw nothing around it. A table's empty state goes in a spanning cell that
// is not this component's and carries no padding, so without the box the
// content would sit against the table's edge with no room around it.
function emptyContent(
  renderEmptyState: (state: TableBodyRenderProps) => ReactNode,
) {
  // The return type is written out rather than inferred: `ReactNode` is a
  // union that includes a promise, and a function inferred as returning one
  // has to be `async`.
  return (state: TableBodyRenderProps): ReactNode => (
    <span {...stylex.props(styles.empty)}>{renderEmptyState(state)}</span>
  )
}

/**
 * Each header cell's width with the table laid out to its content. A fixed
 * layout never reads a cell's content, so the table is laid out the other
 * way for the length of the measurement: automatically, at no width, and
 * with the widths React Aria put on the header cells lifted, which leaves
 * every column at the width of the longest word it holds, its padding
 * included. The styles are put back before returning, so nothing is painted
 * in between.
 */
function measureColumns(table: HTMLTableElement): Map<Element, number> {
  const headers: HTMLTableCellElement[] = []
  for (const row of table.tHead?.rows ?? []) {
    headers.push(...row.cells)
  }
  const held = [table, ...headers].map(
    (element) => [element, element.style.cssText] as const,
  )
  table.style.tableLayout = 'auto'
  table.style.width = '0px'
  for (const header of headers) {
    header.style.width = ''
  }
  const widths = new Map(
    headers.map((header) => [
      header,
      Math.ceil(header.getBoundingClientRect().width),
    ]),
  )
  for (const [element, css] of held) {
    element.style.cssText = css
  }
  return widths
}

// The container's class. React Aria takes a plain string here rather than a
// function of render state, since the container reports none — so this is a
// call rather than the function form the other parts pass. It carries the
// fade on whichever edge has columns past it, from src/styles/scroll-fade.ts.
function resizableContainerClassName(edges: ScrollEdges) {
  return (
    stylex.props(styles.resizableContainer, scrollFadeOf(edges)).className ?? ''
  )
}

// The rule a handle draws, from React Aria's own render state — it reports
// the drag and the keyboard focus separately, and the two get one treatment.
function resizerRule(state: ColumnResizerRenderProps): ReactNode {
  return (
    <span
      {...stylex.props(
        styles.resizerRule,
        (state.isResizing || state.isFocusVisible) && styles.resizerRuleActive,
      )}
    />
  )
}

function rowClasses(state: RowRenderProps, acts: boolean) {
  return stylex.props(
    styles.row,
    // A row no press acts on still helps the eye across on hover, in the
    // page's `surface-sunken`; React Aria reports no hover for it, so the
    // pseudo-class does.
    !acts && styles.rowPresentingHover,
    // The same ring a cell and a column header draw, and for the same
    // reason: React Aria moves focus to the row itself, so the row is where
    // it has to show. Unconditional, as it is on those two — `focus` carries
    // its own `:focus-visible`, and the browser's default ring is what shows
    // through without it: a colour and an offset the rest of the table does
    // not use, and one no forced-colours mode is obliged to keep.
    rings.kansoRingInset,
    // The lists page's dragged row and the drop target a row draws, from
    // `src/row` as every other collection's row takes them — the dragged one
    // before the selected container, so a selected row keeps it while it
    // moves.
    state.isDragging && rowLayers.kansoDragging,
    state.isSelected && rowLayers.kansoSelected,
    // The state layers come from the render state, which is what makes a
    // row that only runs an action — `onRowAction`, a row's `onAction` or
    // `href` — take them as a selectable one does: React Aria reports a row
    // hovered or pressed only when a press does something to it, whether
    // that is selecting it, running its action or dragging it.
    state.isHovered && [stateLayers.hovered, styles.rowPointer],
    state.isFocusVisible && stateLayers.focused,
    state.isPressed && stateLayers.pressed,
    state.isDropTarget && rowLayers.kansoDropTarget,
    state.isDisabled && styles.rowDisabled,
  )
}

function rowStyles(acts: boolean) {
  return (state: RowRenderProps) => rowClasses(state, acts)
}

// The arrow beside a sorted column's name. Nothing is drawn on a column that
// is sortable but not currently sorted: the page puts the arrow next to the
// column being sorted, and an arrow on every sortable column would say every
// one of them was.
function sortArrowFor(direction: 'ascending' | 'descending' | undefined) {
  if (direction === undefined) {
    return null
  }
  return direction === 'ascending' ? (
    <ArrowUpwardGlyph {...stylex.props(styles.sortArrow)} />
  ) : (
    <ArrowDownwardGlyph {...stylex.props(styles.sortArrow)} />
  )
}

/**
 * A grid of rows and columns. Sorting and selection are React Aria's: pass
 * `sortDescriptor` with `onSortChange` and mark the sortable columns
 * `allowsSorting`, and set `selectionMode` to `single` or `multiple` with
 * `selectedKeys` and `onSelectionChange`, or `defaultSelectedKeys`.
 *
 * ```tsx
 * <Table aria-label="Label" selectionMode="multiple">
 *   <Table.Header>
 *     <Table.Column selection />
 *     <Table.Column id="name" isRowHeader>Label</Table.Column>
 *   </Table.Header>
 *   <Table.Body>
 *     <Table.Row id="first">
 *       <Table.Cell selection />
 *       <Table.Cell>First item</Table.Cell>
 *     </Table.Row>
 *   </Table.Body>
 * </Table>
 * ```
 *
 * Composed from parts, since a cell takes arbitrary content: `Table.Header`,
 * `Table.Column`, `Table.Body`, `Table.Row`, `Table.Cell` and
 * `Table.Footer`. Name the table with a `caption`, which draws Kanso's title
 * over it and names it, or with `aria-label` or `aria-labelledby`, and mark
 * one column `isRowHeader` so a screen reader has something to read a row
 * by. A column of figures takes `align="end"` on its column and cells, which
 * sets them in mono with tabular digits.
 *
 * The call site's `className`, `style` and `ref` land on the element a layout
 * positions: the table, or, with a `caption`, the element holding the
 * caption and the table, so the two are placed as one. A `className` or
 * `style` written as a function of the table's render state is the table's
 * own either way, since only the table has that state.
 */
function Table({
  caption,
  onResize,
  onResizeEnd,
  resizable = false,
  resizeLabel,
  selectAllLabel,
  selectLabel,
  stickyHeader = false,
  ...props
}: RefAttributes<HTMLDivElement | HTMLTableElement> & TableProps) {
  // Held as state rather than in a ref object, since the columns are
  // measured from an effect that has to run again when it changes, and only
  // for a table that resizes, so no other table renders twice for it. The
  // call site's ref, read off `props` for the reason NavigationBar gives,
  // lands on the same element without a caption, and on the wrapper with
  // one.
  const [element, setElement] = useState<HTMLTableElement | null>(null)
  const captioned = caption !== undefined && caption !== null
  // The call site's ref lands on one of two elements, so it is handed on as
  // a callback — see `refCallback` in src/render/ref.ts: with a caption, to
  // the wrapper beside its class; without, to the table.
  const minWidths = useColumnMinWidths(resizable ? element : null)
  // The box a resizable table scrolls in, measured for the edges with
  // columns past them. A table that does not resize has no such box.
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const edges = useScrollEdges(resizable ? container : null)
  const captionId = useId()
  const rowsAct =
    (props.selectionMode ?? 'none') !== 'none' ||
    props.onRowAction !== undefined
  // A className or style the call site wrote as a value goes on the wrapper
  // when there is one; written as a function of render state it stays the
  // table's, which is the one element holding that state.
  const { className, style } = props
  const wrapped = {
    className:
      captioned && typeof className !== 'function' ? className : undefined,
    style: captioned && typeof style !== 'function' ? style : undefined,
  }
  const table = (
    <RACTable
      {...props}
      // Written after the spread, and read with `??`, so a wrapper that
      // forwards an unset `aria-label` or `aria-labelledby` still has the
      // caption name the table.
      aria-labelledby={
        props['aria-labelledby'] ??
        (captioned && props['aria-label'] === undefined ? captionId : undefined)
      }
      {...mergeStatefulStyles(tableClasses, {
        className: wrapped.className === undefined ? className : undefined,
        style: wrapped.style === undefined ? style : undefined,
      })}
      ref={
        resizable
          ? mergeRefs<HTMLTableElement>(
              setElement,
              captioned ? undefined : refCallback(props.ref),
            )
          : captioned
            ? undefined
            : refCallback(props.ref)
      }
    />
  )
  const body = resizable ? (
    <RACResizableTableContainer
      className={resizableContainerClassName(edges)}
      onResize={onResize}
      onResizeEnd={onResizeEnd}
      ref={setContainer}
    >
      {table}
    </RACResizableTableContainer>
  ) : (
    table
  )

  return (
    <SelectAllLabelContext value={selectAllLabel}>
      <SelectLabelContext value={selectLabel}>
        <ResizeLabelContext value={resizeLabel}>
          <ResizableContext value={resizable}>
            <StickyHeaderContext value={stickyHeader}>
              <ColumnMinWidthsContext value={minWidths}>
                <RowsActContext value={rowsAct}>
                  {captioned ? (
                    <div
                      ref={refCallback(props.ref)}
                      {...mergeStyles(stylex.props(styles.captioned), wrapped)}
                    >
                      <div id={captionId} {...stylex.props(styles.caption)}>
                        {caption}
                      </div>
                      {body}
                    </div>
                  ) : (
                    body
                  )}
                </RowsActContext>
              </ColumnMinWidthsContext>
            </StickyHeaderContext>
          </ResizableContext>
        </ResizeLabelContext>
      </SelectLabelContext>
    </SelectAllLabelContext>
  )
}

/**
 * The rows. `renderEmptyState` is what it shows when there are none — a table
 * with no rows and nothing to say in their place is a blank area with a
 * header over it.
 *
 * It carries no styles of its own, since every rule a body needs is drawn by
 * the rows inside it, so a `className` here lands on the `<tbody>` through
 * React Aria rather than through a merge.
 */
function TableBody<T extends object = object>({
  renderEmptyState,
  ...props
}: RefAttributes<HTMLTableSectionElement> & TableBodyProps<T>) {
  return (
    <RACTableBody<T>
      {...props}
      renderEmptyState={
        renderEmptyState === undefined
          ? undefined
          : emptyContent(renderEmptyState)
      }
    />
  )
}

/**
 * One cell. `selection` draws this row's checkbox in place of whatever else
 * the cell would hold. On a disabled row the cell fades as a whole, so what
 * it holds fades with its text.
 */
function TableCell({
  align = 'start',
  children,
  selection = false,
  ...props
}: RefAttributes<HTMLTableCellElement> & TableCellProps) {
  const label = useContext(SelectLabelContext)

  return (
    <RACCell
      {...props}
      {...mergeStatefulStyles(cellStyles(align, selection), props)}
    >
      {cellContent(children, selection, label)}
    </RACCell>
  )
}

// The table's own classes, with the ring and the drop target the other
// collections' boxes draw: the ring while the table holds keyboard focus
// itself, which React Aria gives it only while it has no rows, and the drop
// target while a drop would land on the table as a whole.
function tableClasses(state: TableRenderProps) {
  return stylex.props(
    styles.table,
    state.isFocusVisible && rings.kansoRingInsetVisible,
    state.isDropTarget && collectionStyles.kansoDropTarget,
  )
}

/**
 * One column. `allowsSorting` is React Aria's and makes the header cell
 * itself the control that sorts; the arrow appears on the column the
 * `sortDescriptor` names. `isRowHeader` marks the column a screen reader
 * reads a row by.
 *
 * Its `id` shares a namespace with the rows', so give the two sets values
 * that cannot collide — a column and a row with one id between them leaves
 * the table with no columns at all.
 */
function TableColumn({
  align = 'start',
  children,
  resizable = false,
  selection = false,
  ...props
}: RefAttributes<HTMLTableCellElement> & TableColumnProps) {
  const label = useContext(SelectAllLabelContext)
  const resizeLabel = useContext(ResizeLabelContext)
  const resizableTable = useContext(ResizableContext)
  const sticky = useContext(StickyHeaderContext)
  // The header cell, which is what the table's measurements are keyed by,
  // held only in a table that measures them.
  const [element, setElement] = useState<HTMLTableCellElement | null>(null)
  const ref = useMemo(
    () =>
      resizableTable
        ? mergeRefs<HTMLTableCellElement>(setElement, props.ref ?? undefined)
        : props.ref,
    [props.ref, resizableTable],
  )
  const minWidths = useContext(ColumnMinWidthsContext)
  const measured = element === null ? undefined : minWidths.get(element)

  return (
    <RACColumn
      {...props}
      {...mergeStatefulStyles(columnStyles(align, selection, sticky), props)}
      minWidth={
        props.minWidth ??
        (measured === undefined
          ? undefined
          : Math.max(measured, REACT_ARIA_MIN_WIDTH))
      }
      ref={ref}
    >
      {columnContent(
        children,
        align,
        selection,
        label,
        resizable && resizableTable,
        resizeLabel,
      )}
    </RACColumn>
  )
}

/**
 * A row under the body, for totals and the like. It is not part of the
 * selection or the keyboard navigation — React Aria keeps it out of both.
 */
function TableFooter<T extends object = object>(
  props: RefAttributes<HTMLTableSectionElement> & TableFooterProps<T>,
) {
  return (
    <RACTableFooter<T>
      {...props}
      {...mergeStyles(stylex.props(styles.footer), props)}
    />
  )
}

/**
 * The header row, holding the columns, and the rule drawn under it — which
 * moves to the cells when the header sticks, since a row group's border does
 * not travel with cells `position: sticky` has lifted out of it.
 */
function TableHeader<T extends object = object>(
  props: RefAttributes<HTMLTableSectionElement> & TableHeaderProps<T>,
) {
  const sticky = useContext(StickyHeaderContext)

  return (
    <RACTableHeader<T>
      {...props}
      {...mergeStatefulStyles(
        stylex.props(sticky ? undefined : styles.headerGroup),
        props,
      )}
    />
  )
}

/**
 * The row the table shows while it is fetching more. React Aria calls
 * `onLoadMore` when this comes into view, and draws it only while
 * `isLoading`. It goes inside `Table.Body`, after the rows.
 */
function TableLoadMore({
  label,
  ref,
  ...props
}: RefAttributes<HTMLTableRowElement> & TableLoadMoreProps) {
  return (
    <RACTableLoadMoreItem
      {...props}
      {...mergeStyles(stylex.props(styles.loadingRow), props)}
      ref={mergeRefs(dropAriaLevel, ref ?? undefined)}
    >
      <span {...stylex.props(styles.loading)}>
        <CollectionLoadMore diameter="24px" label={label} />
      </span>
    </RACTableLoadMoreItem>
  )
}

/**
 * One row. Give every row an `id` — that is the key selection is reported
 * by, and it has to differ from every column's. `onAction` runs when the
 * row is pressed.
 */
function TableRow<T extends object = object>(
  props: RefAttributes<HTMLTableRowElement> & TableRowProps<T>,
) {
  const acts =
    useContext(RowsActContext) ||
    props.onAction !== undefined ||
    props.href !== undefined

  return (
    <RACRow<T> {...props} {...mergeStatefulStyles(rowStyles(acts), props)} />
  )
}

/**
 * The narrowest each column of a resizable table can be with none of its
 * words broken, by the column's header cell, for the columns to take as
 * their minimum — see the header.
 *
 * Measured again when a row, a cell or its text changes, and when a font
 * finishes loading, which is when a word's width changes; never when the
 * table is resized, since what a column holds does not change with it.
 */
function useColumnMinWidths(table: HTMLTableElement | null) {
  const [widths, setWidths] = useState(NO_MIN_WIDTHS)

  useLayoutEffect(() => {
    if (table === null) {
      return undefined
    }
    const measure = () => {
      const next = measureColumns(table)
      setWidths((current) =>
        current.size === next.size &&
        [...next].every(([header, width]) => current.get(header) === width)
          ? current
          : next,
      )
    }
    measure()
    const changes = new MutationObserver(measure)
    changes.observe(table, {
      characterData: true,
      childList: true,
      subtree: true,
    })
    document.fonts.addEventListener('loadingdone', measure)
    return () => {
      changes.disconnect()
      document.fonts.removeEventListener('loadingdone', measure)
    }
  }, [table])

  return widths
}

Table.Body = TableBody
Table.Cell = TableCell
Table.Column = TableColumn
Table.Footer = TableFooter
Table.Header = TableHeader
Table.LoadMore = TableLoadMore
Table.Row = TableRow

export type {
  TableAlign,
  TableBodyProps,
  TableCellProps,
  TableColumnProps,
  TableFooterProps,
  TableHeaderProps,
  TableLoadMoreProps,
  TableProps,
  TableRowProps,
}

export {
  TableBody,
  TableCell,
  TableColumn,
  TableFooter,
  TableHeader,
  TableLoadMore,
  TableRow,
}

export default Table
