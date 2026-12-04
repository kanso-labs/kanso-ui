// What the collections actually measure, for the layouts a virtualized one is
// given. React Aria's `ListLayout`, `GridLayout`, `TableLayout` and
// `WaterfallLayout` position rows from a size rather than from the DOM, so a
// virtualized List, ListBox, Table or Tree has to be told how tall its rows
// are — and a number guessed at the call site puts every row in the wrong
// place the moment a component's own height changes.
//
// These are that number, and `src/layout.test.tsx` renders each collection and
// measures it, so a constant here cannot drift from what the component draws.
//
// They are the heights as rendered, which is what a virtualizer needs — not
// what a spec page names, where the two can differ. They agree today.

/**
 * The heights the collections draw, in pixels, for a virtualized one's
 * layout options.
 *
 * ```tsx
 * <Virtualizer
 *   layout={ListLayout}
 *   layoutOptions={{
 *     rowSize: collectionSizes.listRow,
 *     headingSize: collectionSizes.sectionHeading,
 *   }}
 * >
 *   <List aria-label="Label" items={items}>{renderItem}</List>
 * </Virtualizer>
 * ```
 *
 * A row that wraps is taller than any of these, so a collection whose content
 * varies takes `estimatedRowSize` rather than `rowSize` and lets React Aria
 * measure the rest.
 */
const collectionSizes = {
  /** The thickness of the line a drag draws between two rows. */
  dropIndicator: 2,
  /**
   * A `ListBox` or `Tree` row with a headline alone, with or without the
   * checkbox a selecting tree draws beside it.
   */
  listBoxRow: 56,
  /** A `ListBox` or `Tree` row with a headline and a supporting line. */
  listBoxRowTwoLine: 72,
  /**
   * A `List` row, with or without the checkbox a selecting list draws beside
   * it. One line or two, the row stands 60px: its title and the line under
   * it fit inside it.
   */
  listRow: 60,
  /** A `List` row at `density="compact"`, with a title alone. */
  listRowCompact: 44,
  /** A `List` row with a title and the line under it, the same 60px. */
  listRowTwoLine: 60,
  /** A `Menu` item, which the menus page gives a shorter floor than a list's. */
  menuRow: 48,
  /** A `List.Section` or `Tree.Section` heading. */
  sectionHeading: 38,
  /** A `Table` header row. */
  tableHeaderRow: 40,
  /** A `Table` body row. */
  tableRow: 44,
} as const

export { collectionSizes }
