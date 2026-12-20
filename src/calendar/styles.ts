import * as stylex from '@stylexjs/stylex'

import {
  colors,
  media,
  radii,
  sizing,
  spacing,
  stateLayerOpacity,
  typography,
} from '../tokens/design.tokens.stylex'

// The styles Calendar and RangeCalendar both draw. Apart from either
// component so the two cannot drift, and outside `src/components` because a
// directory there is a public component with stories, a barrel entry and a
// `styling.test.tsx` case — which shared styles are none of.
//
// The values are the date pickers page's docked calendar, named in
// `src/components/calendar/index.tsx` along with the departures from it. What
// is only a range's — the band between the two ends — takes its colours from
// the modal date picker's range-selection tokens instead, since the docked
// token set stops at the selected date; see `cellInRange`.
//
// Under forced colours a selected date and a range's band are fills, which
// that mode paints in a system colour, so a calendar showed no selection and
// no range there, only today's outline. Both take `Highlight` with
// `HighlightText` over it, the pair the mode gives whatever is chosen, which
// draws a range as one run from its first day to its last.
//
// They take the pair with `forced-color-adjust: none`. Left to adjust, the
// mode lays a `Canvas` backplate behind every run of text, and a date in
// `HighlightText` on that backplate is a blank box. With it off nothing is
// forced on those cells, so they name a system colour for everything they
// draw — the fill, the date, today's outline and the focus ring. A day ruled
// out or disabled stays adjusted, which keeps the backplate behind its text.
// A ruled-out day names nothing and keeps the mode's colours, its
// strikethrough being the cue — apart from one inside a range, which keeps
// the band's pair under its strikethrough, so the run does not break around
// it; see `cellUnavailableInRange`. A disabled day names `GrayText` for its
// date and outline, since the mode gives an `aria-disabled` cell no colour of its
// own; see `cellDisabled`. The date a disabled calendar holds takes
// `GrayText` as its fill instead; see `cellSelectedDisabled`.

// One row of the grid. The weekday row and every week of dates are the same
// 48dp, the page's date container and Compose's own row, so `headerCell`, the
// room around each date and the room `months` reserves all follow this one
// number — a row resized without the reservation following it would put the
// calendar's height back on its month.
const ROW_BLOCK_SIZE = '48px'

// The date's state layer: the 40dp circle a selected date fills and a hover
// tints, inside the 48dp row and column it sits in.
const DATE_SIZE = '40px'

// The room either side of a date's circle, which is the difference between
// the two: the circle sits in the middle of its 48dp square.
const DATE_ROOM = `calc((${ROW_BLOCK_SIZE} - ${DATE_SIZE}) / 2)`

// A whole column: the page's 48dp date container, seven to a week. The grid
// is at most seven of them and narrows with its container below that.
const WEEK_INLINE_SIZE = `calc(${ROW_BLOCK_SIZE} * 7)`

// What every press target in the calendar reaches to: the page's 48dp, for
// controls drawn at 40.
const TARGET_REACH = `calc((${DATE_SIZE} - ${ROW_BLOCK_SIZE}) / 2)`

// Today's outline, which `cellToday` draws around its date.
const TODAY_RULE = '1px'

// How far a date's focus ring reaches past its box: `focus.ring`'s 2px
// offset and 3px width. A date in range fills its whole column, so this is
// also how far the ring reaches past the column.
const RING_REACH = '5px'

// The weeks the grid holds room for, which is the most any month occupies: a
// 31-day month beginning on the last day of a week runs one day, then four
// whole weeks, then two days. February 2026 is the other end at four. Holding
// six draws every month in the box the longest one fills.
const WEEKS_HELD = 6

// The room one month is held at, the weekday row and the six weeks, which
// the open month or year list takes too.
const MONTH_BLOCK_SIZE = `calc(${ROW_BLOCK_SIZE} * ${WEEKS_HELD} + ${ROW_BLOCK_SIZE})`

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

const calendarStyles = stylex.create({
  // The date itself: the page's 40dp state layer, which is the circle a
  // selected date fills and the shape a hover tints. The 48dp the page gives
  // it is the square around that circle, and a press anywhere in the square
  // is a press on the date: a transparent box reaches the 4dp past the
  // circle on every side, taking the press because a pseudo-element is part
  // of the element it belongs to. The circle sits in the middle of its
  // column, whose width is the grid's seventh — 48dp, or less where the grid
  // has narrowed to its container.
  cell: {
    '::before': {
      content: '""',
      inset: TARGET_REACH,
      position: 'absolute',
    },
    alignItems: 'center',
    backgroundColor: 'transparent',
    blockSize: DATE_SIZE,
    borderRadius: radii.circle,
    boxSizing: 'border-box',
    color: colors.onSurface,
    cursor: 'pointer',
    display: 'flex',
    fontFamily: typography.bodyLargeFont,
    fontSize: typography.bodyLargeSize,
    fontWeight: typography.bodyLargeWeight,
    inlineSize: DATE_SIZE,
    justifyContent: 'center',
    letterSpacing: typography.bodyLargeTracking,
    lineHeight: typography.bodyLargeLineHeight,
    // The page's 48dp row: this 40dp layer with 4dp above and below. Across,
    // the column is what centres it.
    marginBlock: DATE_ROOM,
    marginInline: 'auto',
    position: 'relative',
  },
  // A date outside `minValue` and `maxValue`, or in a month either side of
  // the one shown. The page's own 38% on the content role, which is the same
  // fade every disabled control here takes. A date ruled out one at a time is
  // `cellUnavailable` instead, for the reason recorded there.
  //
  // The border takes the same fade, which is today's outline in a disabled
  // calendar: left to `cellToday` it stayed at full primary around a date
  // faded to 38%.
  //
  // Under forced colours both are `GrayText`, the mode's disabled colour.
  // The cell is React Aria's `aria-disabled` element rather than a disabled
  // native control, so the mode has no state of its own to map and painted
  // it `CanvasText`, the same as a date that can be picked — the fade was
  // the one cue, and the mode drops it.
  cellDisabled: {
    backgroundColor: 'transparent',
    borderColor: {
      default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surfaceContainerHigh})`,
      [FORCED_COLORS]: 'GrayText',
    },
    color: {
      default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surfaceContainerHigh})`,
      [FORCED_COLORS]: 'GrayText',
    },
    cursor: 'not-allowed',
    // Left to adjust — see the header.
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'auto' },
  },
  // The days between the two ends of a range, in the modal date picker's
  // range-selection tokens: the secondary container, one step down from the
  // primary the two ends take, with the label in on secondary container and
  // the hover and pressed state layers in on primary container. The docked
  // token set this calendar otherwise follows stops at the selected date, so
  // the band borrows from the modal one, which is where Material draws a
  // range.
  //
  // Square rather than round, so consecutive days join into one band — the
  // library's own shape, where the modal picker draws a 40dp pill. The two
  // ends round their outer edge back, which is what makes the band start and
  // stop at a circle.
  cellInRange: {
    backgroundColor: {
      default: colors.secondaryContainer,
      [FORCED_COLORS]: 'Highlight',
    },
    borderColor: { default: colors.primary, [FORCED_COLORS]: 'Highlight' },
    borderRadius: 0,
    color: {
      default: colors.onSecondaryContainer,
      [FORCED_COLORS]: 'HighlightText',
    },
    // The mode's own chosen pair, named rather than forced — see the header.
    // The border is today's outline, drawn into the fill, and the outline is
    // the focus ring, drawn on the page around the cell.
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
    // The band fills the whole column its date occupies, rather than the
    // 40dp circle inside it — which is what lets one day's band meet the next
    // one's. A negative margin cannot do this: a margin moves a box without
    // widening it, so an earlier version had one and still drew the band as a
    // dashed run of separate blocks.
    inlineSize: '100%',
    marginInline: 0,
    outlineColor: { default: colors.secondary, [FORCED_COLORS]: 'CanvasText' },
  },
  // The date an invalid calendar holds, in the error and on error roles
  // rather than the primary ones, so the circle says the choice was refused
  // as well as where it is. The page gives a date no error colour of its
  // own, so the circle takes the error role at the emphasis the selected one
  // has: error in place of primary, on error in place of on primary. The
  // error container roles are the quieter pair, and on the high surface
  // container they came to 1.04:1 in light and 1.58:1 in dark, which read as
  // a hover rather than a choice; error clears WCAG's 3:1 for a state
  // indicator in both. Applied over `cellSelected`, which it repaints
  // whole: the border too, so today's outline still disappears into the
  // fill.
  // Under forced colours it keeps the `Highlight` pair every chosen date
  // takes, since a system palette has no error colour to tell it apart by;
  // the calendar's `error` message is what says so there.
  cellInvalid: {
    backgroundColor: {
      default: colors.error,
      [FORCED_COLORS]: 'Highlight',
    },
    borderColor: {
      default: colors.error,
      [FORCED_COLORS]: 'Highlight',
    },
    color: {
      default: colors.onError,
      [FORCED_COLORS]: 'HighlightText',
    },
  },
  // The last day, rounded on the side the band ends at.
  cellRangeEnd: {
    borderEndEndRadius: radii.circle,
    borderStartEndRadius: radii.circle,
  },
  // The first day of a range: a circle on its leading side, square on the
  // side the band continues from.
  cellRangeStart: {
    borderEndStartRadius: radii.circle,
    borderStartStartRadius: radii.circle,
  },
  // A date in a read-only calendar, which a press does not change. The
  // pointer the base cell takes says the opposite, so it goes back to the
  // arrow; the state layers go with it, left off by the cell's classes.
  cellReadOnly: {
    cursor: 'default',
  },
  // The date the calendar holds. A filled circle in the primary role, with
  // the on-primary state layer over it while hovered or pressed, which is
  // what the page gives it — see `dateLayers`.
  cellSelected: {
    backgroundColor: {
      default: colors.primary,
      [FORCED_COLORS]: 'Highlight',
    },
    borderColor: { default: colors.primary, [FORCED_COLORS]: 'Highlight' },
    color: { default: colors.onPrimary, [FORCED_COLORS]: 'HighlightText' },
    // Named rather than forced, as the band's are — see the header.
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
    outlineColor: { default: colors.secondary, [FORCED_COLORS]: 'CanvasText' },
  },
  // The date a disabled calendar holds. React Aria stops marking a disabled
  // date as selected, so without this the calendar lost its value the moment
  // it was disabled and drew it as one more faded date. The disabled filled
  // container every control here takes instead: on surface at 12% under the
  // 38% content fade, applied over `cellDisabled`. The border is the fill's,
  // so today's outline disappears into it as it does into the selected
  // circle.
  //
  // Under forced colours, `GrayText` with `Canvas` over it — the mode's
  // disabled colour as a fill, which is a chosen date that cannot be changed.
  cellSelectedDisabled: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContainer} * 100%), transparent)`,
      [FORCED_COLORS]: 'GrayText',
    },
    borderColor: { default: 'transparent', [FORCED_COLORS]: 'GrayText' },
    color: {
      default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surfaceContainerHigh})`,
      [FORCED_COLORS]: 'Canvas',
    },
    // Named rather than forced, as a selected date's are — see the header.
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
  },
  // Today, when it is not the date held: the page's 1dp outline in the
  // primary role, with the label to match.
  //
  // The press area reaches the outline's 1dp further. The outline is a
  // border, and an absolutely placed box is set against its element's
  // padding box, inside the border, so the 4dp `cell` reaches stopped 1dp
  // short on every side and today alone took 46dp of its 48.
  cellToday: {
    '::before': {
      content: '""',
      inset: `calc(${TARGET_REACH} - ${TODAY_RULE})`,
      position: 'absolute',
    },
    borderColor: colors.primary,
    borderStyle: 'solid',
    borderWidth: TODAY_RULE,
    color: colors.primary,
  },
  // A date ruled out one at a time by `isDateUnavailable`. React Aria keeps
  // it focusable, unlike a date outside the bounds, so a reader can land on
  // it and be told it is unavailable — which is why it cannot take
  // `cellDisabled`'s fade: at 38% it would leave a reader on a cell they
  // cannot read, against the 4.5:1 that staying focusable obliges.
  //
  // The strikethrough is the affordance React Aria names for this state, and
  // it is the library's own: the date pickers page carries no treatment for
  // a date that is shown but cannot be taken. It keeps the full content
  // role, so the date stays legible and is still told apart from a date that
  // can be picked.
  cellUnavailable: {
    backgroundColor: 'transparent',
    cursor: 'not-allowed',
    // Back to the mode's own colours — see the header.
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'auto' },
    textDecorationLine: 'line-through',
  },
  // A ruled-out date between the two ends of a range: the strikethrough
  // `cellUnavailable` draws, over the band rather than in place of it, so
  // the range stays one shape from its first day to its last. The ground,
  // and the band's forced-colours pair with it, are `cellInRange`'s.
  cellUnavailableInRange: {
    cursor: 'not-allowed',
    textDecorationLine: 'line-through',
  },
  // What the chevrons that move the month add to the shared icon-button
  // chrome in src/styles/icon-button.ts, which is where the reason for
  // drawing that square by hand is recorded.
  chevron: {
    // The page's 48dp target, reached past the shared 40dp square as a
    // date's is.
    '::before': {
      content: '""',
      inset: TARGET_REACH,
      position: 'absolute',
    },
    // The page's 48dp column: the shared 40dp square with 4dp either side.
    marginInline: spacing.xs,
    position: 'relative',
  },
  // The one that goes back, which is the forward chevron turned around. It
  // says "back" rather than "to the left", so it mirrors with the writing
  // mode like every other chevron here.
  chevronGlyph: {
    blockSize: '24px',
    inlineSize: '24px',
    transform: { ':dir(rtl)': 'scaleX(-1)', default: 'none' },
  },
  chevronGlyphPrevious: {
    transform: { ':dir(rtl)': 'scaleX(1)', default: 'scaleX(-1)' },
  },
  // The chevrons while a month or year list is open, which the page draws
  // without them. Hidden rather than removed, so the month's menu button
  // stays where it was, and out of the tab order with it.
  chevronHidden: {
    visibility: 'hidden',
  },
  // The grid, with no spacing of its own: the columns are the page's 48dp,
  // each date's circle centred in its own, rather than a 48dp box drawn
  // around each one. It fills the month around it, and a fixed layout shares
  // that width out evenly whatever the dates hold — see `month`.
  grid: {
    borderCollapse: 'separate',
    // Zero, with the room put inside each column instead. A range's band has
    // to be able to fill the whole column, which it cannot do while the gap
    // belongs to the table rather than to the cell.
    borderSpacing: 0,
    inlineSize: '100%',
    tableLayout: 'fixed',
  },
  // The row the chevrons and the month sit in, at the page's 40dp button
  // height. A `<div>` rather than a `<header>`: a header is a banner
  // landmark, landmarks may not nest, and React Aria puts the calendar in
  // `role="application"` — axe fails the page on it, and the stories run axe
  // as an error.
  header: {
    alignItems: 'center',
    display: 'flex',
    gap: spacing.sm,
    justifyContent: 'space-between',
    minBlockSize: '40px',
  },
  // The weekday row. The page gives it the same body-large the dates take,
  // in the full content role rather than a muted one.
  headerCell: {
    blockSize: ROW_BLOCK_SIZE,
    color: colors.onSurface,
    fontFamily: typography.bodyLargeFont,
    fontSize: typography.bodyLargeSize,
    fontWeight: typography.bodyLargeWeight,
    letterSpacing: typography.bodyLargeTracking,
    lineHeight: typography.bodyLargeLineHeight,
  },
  // The weekday row of a disabled calendar, at the 38% its dates, chevrons
  // and menu buttons fade to.
  headerCellDisabled: {
    color: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surfaceContainerHigh})`,
  },
  // The month's menu button between the chevrons that step it, for a
  // calendar with `showMonthYearMenus`.
  headerGroup: {
    alignItems: 'center',
    display: 'flex',
  },
  // The month and year, between the two chevrons.
  heading: {
    color: colors.onSurfaceVariant,
    fontFamily: typography.labelLargeFont,
    fontSize: typography.labelLargeSize,
    fontWeight: typography.labelLargeWeight,
    letterSpacing: typography.labelLargeTracking,
    lineHeight: typography.labelLargeLineHeight,
    margin: 0,
    textAlign: 'center',
  },
  // The arrow after a menu button's label, at the page's 18dp. It turns over
  // while the button's list is open, which says the next press closes it.
  menuArrow: {
    blockSize: '18px',
    flexShrink: 0,
    inlineSize: '18px',
  },
  menuArrowExpanded: {
    transform: 'rotate(180deg)',
  },
  // The date pickers page's menu button: a 40dp pill holding the month or
  // year in label large, both in on surface variant, with the arrow after
  // it. Its state layers are the icon buttons' own on-surface-variant pair,
  // which `src/styles/icon-button.ts` already holds.
  menuButton: {
    // The page's 48dp target, reached past the 40dp pill as a date's is.
    '::before': {
      content: '""',
      insetBlock: TARGET_REACH,
      insetInline: 0,
      position: 'absolute',
    },
    alignItems: 'center',
    backgroundColor: 'transparent',
    blockSize: sizing.controlSm,
    borderRadius: radii.pill,
    borderWidth: 0,
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
    cursor: 'pointer',
    display: 'flex',
    flexShrink: 0,
    fontFamily: typography.labelLargeFont,
    fontSize: typography.labelLargeSize,
    fontWeight: typography.labelLargeWeight,
    gap: spacing.xs,
    letterSpacing: typography.labelLargeTracking,
    lineHeight: typography.labelLargeLineHeight,
    paddingInline: spacing.sm,
    position: 'relative',
  },
  // The check before the entry the calendar shows, at the page's 24dp, and
  // the room it takes on every other row — so every label starts at the same
  // place whether or not its row is the one checked.
  menuCheck: {
    blockSize: '24px',
    color: colors.onSurface,
    flexShrink: 0,
    inlineSize: '24px',
  },
  // One month or year in the open list: the page's 48dp row, its label in
  // body large on surface, 16dp in from the container's edge with the check's
  // column first.
  menuItem: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    blockSize: sizing.controlMd,
    boxSizing: 'border-box',
    color: colors.onSurface,
    cursor: 'pointer',
    display: 'flex',
    fontFamily: typography.bodyLargeFont,
    fontSize: typography.bodyLargeSize,
    fontWeight: typography.bodyLargeWeight,
    gap: spacing.lg,
    letterSpacing: typography.bodyLargeTracking,
    lineHeight: typography.bodyLargeLineHeight,
    outlineStyle: 'none',
    paddingInline: spacing.lg,
  },
  // A month the calendar's bounds leave no day of. The 38% every disabled
  // control here takes, drawn over the container as a date's is.
  menuItemDisabled: {
    backgroundColor: 'transparent',
    color: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surfaceContainerHigh})`,
    cursor: 'not-allowed',
  },
  // Inside the row rather than around it: the rows run to the list's edges,
  // where its scrolling would clip a ring drawn outside them.
  menuItemFocused: {
    outlineColor: colors.secondary,
    outlineOffset: '-3px',
    outlineStyle: 'solid',
    outlineWidth: '3px',
  },
  // The month or year the calendar shows, on the page's surface variant.
  menuItemSelected: {
    backgroundColor: colors.surfaceVariant,
  },
  // The open list, in the place the months were. It takes their height, so
  // opening it moves nothing under the calendar, and scrolls inside it. The
  // negative margin runs its rows to the container's edges, as the page
  // draws them, and the rule above it is the page's outline variant divider
  // between the header and the list.
  menuList: {
    blockSize: MONTH_BLOCK_SIZE,
    borderBlockStartColor: colors.outlineVariant,
    borderBlockStartStyle: 'solid',
    borderBlockStartWidth: '1px',
    boxSizing: 'border-box',
    marginInline: `calc(${spacing.md} * -1)`,
    outlineStyle: 'none',
    overflowY: 'auto',
  },
  // One month's grid: seven of the page's 48dp columns, or the width of the
  // container where that is narrower, so a calendar fits a compact window's
  // 328dp of content rather than holding its 336 and scrolling the page
  // sideways. A box around the table rather than a width on it: a table
  // ignores a maximum width, and a percentage width leaves a container sized
  // to its content nothing to size to, which ran the calendar the width of
  // the page.
  //
  // It clips what overflows it sideways, which is the weeks while they slide
  // in from beside the month — see ./slide.ts. Unclipped, a popover that
  // scrolls its content showed a scrollbar for the length of the slide. A
  // `clip` rather than a `hidden`, so the month is not a scroll container of
  // its own. The focus ring around a date in the first or last column
  // reaches past the column, so the month leaves it that much room inside
  // its edges, given back by a negative margin so the dates sit where they
  // did.
  month: {
    boxSizing: 'border-box',
    inlineSize: `calc(${WEEK_INLINE_SIZE} + ${RING_REACH} * 2)`,
    marginInline: `calc(${RING_REACH} * -1)`,
    maxInlineSize: `calc(100% + ${RING_REACH} * 2)`,
    overflowX: 'clip',
    paddingInline: RING_REACH,
  },
  // The name of a month while two or more stack below the expanded
  // breakpoint. The heading between the chevrons names the whole range, and
  // reads across months side by side in order; stacked, the second month sat
  // under the first's last week with nothing saying which month it was.
  // Material Design's full-screen range picker names each month of its list
  // the same way: title small in on surface variant, at the start of a 48dp
  // row with its text at the row's foot, so it reads with the month below it
  // rather than the one above. Inset as that list's subhead is from the
  // dates, by the 12dp the picker's own padding leaves.
  //
  // Hidden from assistive technology by the component, since React Aria
  // already names each grid with its month.
  monthCaption: {
    alignItems: 'end',
    blockSize: ROW_BLOCK_SIZE,
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
    display: { default: 'none', [media.belowExpanded]: 'flex' },
    fontFamily: typography.titleSmallFont,
    fontSize: typography.titleSmallSize,
    fontWeight: typography.titleSmallWeight,
    letterSpacing: typography.titleSmallTracking,
    lineHeight: typography.titleSmallLineHeight,
    paddingBlockEnd: spacing.sm,
    paddingInline: spacing.md,
  },
  // Two months side by side, for a `visibleDuration` of more than one, and
  // the room the grid is held at.
  //
  // The grids sit at their natural height at the top of that room rather than
  // stretching into it. A stretched table spreads the height it is given
  // across the rows it has, which holds the calendar still while moving every
  // date inside it — February's four weeks drew at a 60px pitch against a
  // six-week month's 40. Two months of different lengths top-align for the
  // same reason.
  //
  // Below the expanded breakpoint the months stack, one under another. Two
  // side by side come to 720dp with the calendar's padding, wider than a
  // compact window and most of a medium one, so they sit side by side only
  // from the expanded window size up, whether a picker holding them is
  // docked or modal. Stacked, each month takes its own height under its
  // `monthCaption`, so a short month leaves no gap before the next one's
  // name, and `monthsStacked` lets the stack follow them.
  months: {
    alignItems: 'start',
    display: { default: 'flex', [media.belowExpanded]: 'grid' },
    gap: spacing.xl,
    // One column, as wide as the calendar's content box and no wider: a track
    // left to size to its month holds the month's full 336 and runs past a
    // compact window's edge.
    gridTemplateColumns: {
      default: null,
      [media.belowExpanded]: 'minmax(0, 1fr)',
    },
    // The weekday row plus six weeks of dates. Left to the month the grid is
    // as tall as its weeks, so the calendar grew by 80px between February
    // 2026 and May, taking whatever sat under it down the page — and inside a
    // picker's popover moving the panel's own edge while it was open.
    minBlockSize: MONTH_BLOCK_SIZE,
  },
  // Stacked months below the expanded breakpoint, as tall as the weeks they
  // hold and no taller. Held at the most any two months fill, the stack kept
  // still as it paged but left rows empty under every shorter pair, two
  // under February and March 2026, which read as a calendar missing its
  // foot. So paging grows or shrinks the stack by the weeks the months shown
  // differ by instead. Side by side they keep one month's room, as `months`
  // holds it.
  monthsStacked: {
    minBlockSize: { default: MONTH_BLOCK_SIZE, [media.belowExpanded]: 'auto' },
  },
  // The page's docked container: 360dp on the high surface container, or
  // the width of its container where that is narrower — a compact window
  // leaves 328dp between its margins, and the grid narrows to fit. Its height
  // follows the room `months` holds, which is what keeps it from month to
  // month while one month shows or two sit side by side.
  root: {
    backgroundColor: colors.surfaceContainerHigh,
    borderRadius: radii.lg,
    boxSizing: 'border-box',
    color: colors.onSurface,
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.md,
    inlineSize: 'fit-content',
    maxInlineSize: '100%',
    minInlineSize: 'min(360px, 100%)',
    padding: spacing.md,
  },
})

// The marks Calendar draws under a marked day's number, and the legend that
// names them. Their sizes are the component's own, named in
// `src/components/calendar/index.tsx`: a 14 × 3px run of 3px dashes with 2px
// gaps, and a 4px dot, 4px above the foot of the date's 40px circle.
//
// Each is drawn in `currentColor`, so a mark takes whatever colour its box is
// given: the tone's on a plain date, and the date's own on a selected,
// invalid or disabled one, which is what keeps it readable on the fill and
// faded with the number. Under forced colours the mode would drop the dashes'
// gradient and repaint the dot's fill, so both opt out of the mode and keep
// drawing in `currentColor`, which the mode has already set to `CanvasText`,
// or to the `HighlightText` the selected date names.
const MARK_DASHES =
  'repeating-linear-gradient(to right, currentColor 0 3px, transparent 3px 5px)'

const markerStyles = stylex.create({
  dashes: {
    backgroundImage: MARK_DASHES,
    blockSize: '3px',
    borderRadius: '2px',
    boxSizing: 'border-box',
    flexShrink: 0,
    inlineSize: '14px',
  },
  dot: {
    backgroundColor: 'currentColor',
    blockSize: '4px',
    borderRadius: radii.circle,
    boxSizing: 'border-box',
    flexShrink: 0,
    inlineSize: '4px',
  },
  // The legend: one entry per kind, wrapping, centred under the months, in
  // the field's supporting type.
  legend: {
    alignItems: 'center',
    boxSizing: 'border-box',
    color: colors.onSurfaceVariant,
    columnGap: spacing.lg,
    display: 'flex',
    flexWrap: 'wrap',
    fontFamily: typography.bodySmallFont,
    fontSize: typography.bodySmallSize,
    fontWeight: typography.bodySmallWeight,
    justifyContent: 'center',
    letterSpacing: typography.bodySmallTracking,
    lineHeight: typography.bodySmallLineHeight,
    listStyle: 'none',
    margin: 0,
    padding: 0,
    rowGap: spacing.xs,
  },
  legendEntry: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'inline-flex',
    gap: spacing.xs,
    minInlineSize: 0,
    overflowWrap: 'anywhere',
  },
  // The row the marks sit in, centred under the number inside the circle,
  // so it covers neither today's outline nor the focus ring, and moves
  // nothing in the cell.
  marks: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    forcedColorAdjust: 'none',
    gap: '2px',
    insetBlockEnd: '4px',
    insetInline: 0,
    justifyContent: 'center',
    pointerEvents: 'none',
    position: 'absolute',
  },
  // A mark drawn on its own, at the legend's start, rather than in a date.
  marksInline: {
    insetBlockEnd: 'auto',
    position: 'static',
  },
  // The tones a mark takes on a plain date. Neutral is the calendar's own
  // quieter text role; caution is the Kanso role a late thing takes.
  toneCaution: {
    color: { default: colors.caution, [FORCED_COLORS]: 'CanvasText' },
  },
  toneNeutral: {
    color: {
      default: colors.onSurfaceVariant,
      [FORCED_COLORS]: 'CanvasText',
    },
  },
})

// A date's hover and pressed layers, one pair per ground it sits on: nothing,
// the range band, the selected circle, and the invalid one. From React Aria's
// render state rather than `:hover` and `:active`, for Button's reasons — see
// its header: a hover layer stayed on after a tap, and no pressed layer
// showed for a press made from the keyboard.
// Each layer is written whole for its ground because StyleX replaces a
// property whole, and the band and the circles keep their forced-colours
// `Highlight` under the layer.
const dateLayers = stylex.create({
  inRangeHovered: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.onPrimaryContainer} calc(${stateLayerOpacity.hover} * 100%), ${colors.secondaryContainer})`,
      [FORCED_COLORS]: 'Highlight',
    },
  },
  inRangePressed: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.onPrimaryContainer} calc(${stateLayerOpacity.pressed} * 100%), ${colors.secondaryContainer})`,
      [FORCED_COLORS]: 'Highlight',
    },
  },
  invalidHovered: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.onError} calc(${stateLayerOpacity.hover} * 100%), ${colors.error})`,
      [FORCED_COLORS]: 'Highlight',
    },
  },
  invalidPressed: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.onError} calc(${stateLayerOpacity.pressed} * 100%), ${colors.error})`,
      [FORCED_COLORS]: 'Highlight',
    },
  },
  plainHovered: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.hover} * 100%), transparent)`,
  },
  plainPressed: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.pressed} * 100%), transparent)`,
  },
  selectedHovered: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.onPrimary} calc(${stateLayerOpacity.hover} * 100%), ${colors.primary})`,
      [FORCED_COLORS]: 'Highlight',
    },
  },
  selectedPressed: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.onPrimary} calc(${stateLayerOpacity.pressed} * 100%), ${colors.primary})`,
      [FORCED_COLORS]: 'Highlight',
    },
  },
})

// A list row's hover and pressed layers over the checked row's surface
// variant. Over nothing a row takes a date's own pair, `dateLayers.plain*`,
// since the page gives both the same on-surface layer.
const menuLayers = stylex.create({
  selectedHovered: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.hover} * 100%), ${colors.surfaceVariant})`,
  },
  selectedPressed: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.pressed} * 100%), ${colors.surfaceVariant})`,
  },
})

export { calendarStyles, dateLayers, markerStyles, menuLayers }
