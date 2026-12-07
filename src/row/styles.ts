import * as stylex from '@stylexjs/stylex'

import type { RowVariant } from '.'

import { layerVars } from '../styles/state-layer.stylex'
import {
  colors,
  radii,
  shadows,
  sizing,
  spacing,
  stateLayerOpacity,
  typography,
} from '../tokens/design.tokens.stylex'

// The row every list draws: ListItem's, and from here on the item of every
// collection the coverage plan adds — ListBox, Menu, List, Tree, the options
// of Select and ComboBox. Apart from the RowContent component in ./index.tsx
// so that file exports components alone, which is what keeps fast refresh
// working for it.
//
// Three variants, because three spec pages draw three rows. The lists page
// gives a list item a 56dp floor, a body-large headline and a body-medium
// supporting line, and primary container when selected. The menus page gives
// a menu item 48dp, a label-large label, 12dp of inline padding and of room
// after its leading icon where the lists page gives 16, and tertiary
// container when selected. The navigation drawer page gives its row 56dp too, with a
// label-large label like a menu's, and marks the current one with a
// secondary-container pill held 12dp off each edge — 336dp of indicator in a
// 360dp container, which is what that inset comes to. The layout, the
// padding, the state layers and the disabled treatment are one row; `list`,
// `menu` and `drawer` carry only what the three pages disagree on, and a
// consumer applies one of them beside `base`.
//
// The block padding is the lists page's 8dp, which is what puts a row's
// 40dp leading element — an avatar, a selection checkbox — on the 56dp
// one-line height, and a 56dp one on 72. The page pads a three-line row 12dp
// instead, which `threeLine` carries. A menu item and a drawer row hold one
// line of text inside a taller floor, so their padding shows only on a label
// that wraps.
//
// Laid out with flex rather than the grid the design draws. The design's
// three columns are `auto 1fr auto`, which is what flex does natively — and
// unlike a fixed three-column grid it stays correct when a row has no leading
// or no trailing content, where the remaining children would otherwise slide
// into the wrong columns.
//
// Rows align with each other through their leading content being the same
// size, not through a fixed column width: a list of Avatars all at one size
// lines up, and that is the same thing the design's 40px column achieves.
//
// The fourth variant, `kanso`, is Kanso's ListItem page, which ListItem and
// List draw; ListBox, Menu, Tree and the navigation drawer keep the three
// above until their own families move. The page's row is flat on `paper`:
// at least 60px tall (`size-row`), or 44px compact (`size-row-compact`) for
// one-line rows on the web, 16px in at either end with 12px between the
// slots. The title is 16/22 at weight 500 in `ink`, the line under it, and
// an overline above it, 13/18 in `ink-muted`, and the trail a mono figure,
// 15/20 at weight 500 with tabular figures. The row is centred top to
// bottom whatever it holds, as the page draws it, and pads 8px above and
// below, which the page leaves at none, so a title that wraps does not run
// into the row's edge.
//
// Selected is the page's `accent-soft` fill under `on-accent-soft`, and its
// title turns semibold, because the fill is only 1.2:1 against the paper and
// the weight is what carries the state without colour. Hover, focus and
// press are the states guide's layers at 8%, 10% and 12% of the content
// colour, from src/styles/state-layer.ts, where the page's own preview lays
// `surface-sunken` under a hovered row: ink at 8% over the paper is within a
// shade of it, and the layer composes over a selected row's fill where the
// sunken fill would replace it. The focus ring is Kanso's 2px `focus-ring`,
// drawn inside the row as the page's flush card draws it, so a row keeps its
// whole ring in a container that clips. Disabled, which the page leaves out,
// is Kanso's: the text at 38% of `ink` and the slots faded to 38%.
//
// The hairline between rows is the List's to draw, on every row after its
// first. A ListItem stands alone and draws none, so the rows a call site
// stacks take a Separator between them, as they did.
//
// The state layer composites over `transparent` rather than over a container
// colour, because a row's own background is transparent and it therefore
// tints whatever it happens to be sitting on — a card, a menu, or the page.
// The two selected states are the ones that bring a container of their own.

// A pointer that can hover, for `interactiveLayers` — a plain element with no
// render state, so its hover layer is a pseudo-class, and Chromium leaves
// `:hover` on whatever a touch last tapped. Inside this query a touch screen
// draws no hover at all; a touchscreen laptop still matches it for its
// trackpad.
const HOVER_CAPABLE = '@media (hover: hover)'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

const rowStyles = stylex.create({
  // A row given an `href` is an anchor, which the browser underlines and,
  // under forced colours, draws in `LinkText`. Neither is reset by anything
  // else here, so a link row read as a link in a list of rows that are all
  // equally followed — a menu item, a list or tree item. The underline is
  // taken off, and the forced-colours text named as `CanvasText`, which the
  // mode keeps because it is already one of its own colours, so a link row
  // and the row beside it are drawn alike. A selected or disabled row still
  // names its own colour after this.
  //
  // The outline is off until a style draws the ring: `focusVisible` from
  // React Aria's render state on a collection item, `interactive`'s
  // `:focus-visible` on a row that is a control of its own. React Aria moves
  // DOM focus to the option or menu item under the pointer, and the browser
  // can match that focus to `:focus-visible` while React Aria, reading the
  // pointer, reports no ring, so left to the browser each row under the
  // cursor drew its own black `outline: auto`.
  base: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderWidth: 0,
    boxSizing: 'border-box',
    color: { default: colors.onSurface, [FORCED_COLORS]: 'CanvasText' },
    display: 'flex',
    gap: spacing.lg,
    inlineSize: '100%',
    outlineStyle: 'none',
    paddingBlock: spacing.sm,
    paddingInline: spacing.lg,
    position: 'relative',
    textAlign: 'start',
    textDecorationLine: 'none',
  },
  // Applied from render state rather than `:disabled`, since a collection
  // item is a div React Aria marks with aria-disabled. Listed after the
  // interactive and selected styles so it wins over both, and StyleX replaces
  // a property whole, so it takes `interactiveLayers`' hover branch with it.
  //
  // Under forced colours it hands the row back to the mode, which a selected
  // row opts out of, and names `GrayText` itself: the mode greys a native
  // `:disabled` control and nothing else, so an aria-disabled row was drawn
  // in `CanvasText` like every enabled row beside it. The supporting line
  // and the overline inherit it — see `supportingInherit`.
  disabled: {
    backgroundColor: 'transparent',
    color: {
      default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surface})`,
      [FORCED_COLORS]: 'GrayText',
    },
    cursor: 'not-allowed',
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'auto' },
  },
  // The lists page's dragged row: lifted to elevation 4 under a layer in the
  // row's own colour at the pressed opacity — material-web's list tokens give
  // the dragged layer the pressed opacity, not the system's dragged one. It
  // stands on the surface, since a row's own ground is transparent and a
  // shadow around a transparent box reads as an outline rather than a lift,
  // and over its neighbours, so they do not cover its shadow. Listed before
  // the selected styles, so a selected row keeps its container while it
  // moves.
  //
  // React Aria marks the row a drag started from for as long as the drag
  // lasts. Under a pointer the preview is what moves; under a keyboard,
  // which draws no preview, this is the only sign of which row is moving.
  dragging: {
    backgroundColor: colors.surface,
    backgroundImage: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.pressed} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.pressed} * 100%), transparent))`,
    boxShadow: shadows.elevation4,
    zIndex: 1,
  },
  // The navigation drawer page's row: the lists page's floor, a menu's label,
  // and a pill rather than a rectangle, since what marks the current row
  // there is a shape as much as a colour.
  drawer: {
    borderRadius: radii.pill,
    // `auto` replaces the `100%` in `base`: a margin sits outside the box, so
    // a full-width row with one overflows its container by exactly the inset
    // — the same trap Separator's own insets document.
    inlineSize: 'auto',
    marginInline: spacing.md,
    minBlockSize: sizing.rowSm,
  },
  // The box a drawer row puts its press ripple in, carrying the pill the
  // ripple would otherwise not reach. The ripple clips itself to its host's
  // corner by inheriting it, and React Aria puts a cell between the row and
  // its content, so what it inherited was the cell's square corner and a
  // press painted past the pill's ends. `contents`, so it lays nothing out:
  // the ripple still fills the row, which is the box it is placed against.
  drawerSurface: {
    borderRadius: radii.pill,
    boxSizing: 'border-box',
    display: 'contents',
  },
  // A row a drop would land on rather than beside it — into a tree's branch,
  // or onto an item that takes drops. The lists page draws no such state, so
  // this is the drop indicator's own 2dp primary line, drawn as an outline
  // inside the row, over a primary layer at the hover opacity. Listed after
  // the state layers, so it wins over a hover the drag passes through.
  dropTarget: {
    backgroundImage: `linear-gradient(color-mix(in srgb, ${colors.primary} calc(${stateLayerOpacity.hover} * 100%), transparent), color-mix(in srgb, ${colors.primary} calc(${stateLayerOpacity.hover} * 100%), transparent))`,
    outlineColor: { default: colors.primary, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '-2px',
    outlineStyle: 'solid',
    outlineWidth: '2px',
  },
  // The state layers and the focus ring of a row React Aria renders as a
  // collection item — every list, menu, tree and table row — applied from its
  // render state rather than from pseudo-classes.
  //
  // Three things make the render state the right source. Under virtual focus
  // — a ComboBox's options, a ListBox or Menu inside Autocomplete — DOM focus
  // stays in the input, so no pseudo-class ever matches the option the
  // keyboard is on, while React Aria still reports it `isFocusVisible`. React
  // Aria reports `isHovered` only for a row a press acts on — one it selects,
  // runs an action for, or drags — so an inert row takes no tint and no
  // pointer. And `isPressed` covers a keyboard press as well as a pointer's.
  //
  // Each layer is a background image over whatever the row rests on, in the
  // row's own colour: on surface over the surface, and the container's own
  // on-colour over a selected row's container — the pairing the pages give
  // each ground — so one style serves a row selected or not. Where two apply
  // the later wins, as the pages draw one layer at a time: focus over hover,
  // and a press over both.
  //
  // Hover and focus draw the share of their opacity `returningLayer` in
  // src/styles/state-layer.ts leaves them, which a row takes beside either:
  // none while its ripple is pressed, rising to all of it over the fade, so
  // a release never stacks the layer it brings back under the fading ripple.
  focusVisible: {
    backgroundImage: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.focus} * ${layerVars.returning} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.focus} * ${layerVars.returning} * 100%), transparent))`,
    // The row's own text colour under forced colours, as the layers above
    // are: `HighlightText` on a selected row, which opts out of the mode, and
    // whatever the mode gives the text on any other.
    outlineColor: {
      default: colors.secondary,
      [FORCED_COLORS]: 'currentColor',
    },
    // Inside the row, as `interactive`'s is, so a focused row keeps its whole
    // ring inside a container that clips.
    outlineOffset: '-3px',
    outlineStyle: 'solid',
    outlineWidth: '3px',
  },
  // The ring of a selected row, applied after `focusVisible` on a row that
  // is both. Under forced colours the row is `Highlight` on the mode's
  // `Canvas` and the ring `HighlightText`, so at `focusVisible`'s offset it
  // lay along the row's own edge, against the `Canvas` beside it, and a
  // focused selected row read as the same band 3px narrower. Two pixels
  // further in, it is drawn over the `Highlight` with a band of it either
  // side. Everywhere else the ring keeps `focusVisible`'s offset, which is
  // spelled again here because StyleX replaces a property whole.
  focusVisibleSelected: {
    outlineOffset: { default: '-3px', [FORCED_COLORS]: '-5px' },
  },
  // A headline drawn heavier than its variant's own, for a row marked
  // without the container a selected one takes. It sets the weight alone, so
  // the rest of the type role still comes from the variant's headline style
  // beside it — and it has to sit on the headline itself, since that style
  // states a weight and an inherited one never reaches an element declaring
  // its own.
  headlineEmphasis: {
    fontWeight: typography.weightBold,
  },
  headlineList: {
    fontFamily: typography.bodyLargeFont,
    fontSize: typography.bodyLargeSize,
    fontWeight: typography.bodyLargeWeight,
    letterSpacing: typography.bodyLargeTracking,
    lineHeight: typography.bodyLargeLineHeight,
    overflowWrap: 'anywhere',
  },
  headlineMenu: {
    fontFamily: typography.labelLargeFont,
    fontSize: typography.labelLargeSize,
    fontWeight: typography.labelLargeWeight,
    letterSpacing: typography.labelLargeTracking,
    lineHeight: typography.labelLargeLineHeight,
    overflowWrap: 'anywhere',
  },
  // A headline on a field's value line — see `RowOnValueLineContext` in
  // `context.ts` — which is one line tall, so it stays on one and ends in an
  // ellipsis where it runs out of room rather than wrapping.
  headlineOnValueLine: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  // A state layer from render state — see `focusVisible`.
  hovered: {
    backgroundImage: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.hover} * ${layerVars.returning} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.hover} * ${layerVars.returning} * 100%), transparent))`,
    cursor: 'pointer',
  },
  // A row that is a control of its own rather than a React Aria item:
  // ListItem's button and Disclosure's header. Each takes real focus, so
  // `:focus-visible` matches it, and each is interactive by being rendered
  // at all. Disclosure's header is React Aria's `Button`, so it draws
  // `hovered` and `pressed` from that button's render state;
  // `interactiveLayers` is the same pair for ListItem's, which is a plain
  // element with no render state to read.
  interactive: {
    cursor: 'pointer',
    font: 'inherit',
    outlineColor: colors.secondary,
    // Drawn inside the row rather than around it, so a focused row inside a
    // list container shows its full ring instead of having the half that
    // falls outside clipped by the container's edge.
    outlineOffset: '-3px',
    outlineStyle: { ':focus-visible': 'solid', default: 'none' },
    outlineWidth: '3px',
  },
  // The hover, focus and pressed layers from pseudo-classes — see
  // `interactive`, and `HOVER_CAPABLE` for the query the hover waits on. The
  // order is `focusVisible`'s, focus over hover and a press over both, and
  // the layers are its own, so a ListItem a keyboard focuses draws the ring
  // and the layer a focused List row does.
  //
  // `:focus-visible` and `:active` are each written twice, bare for a touch
  // and a keyboard and again inside the query: StyleX orders a rule by the
  // sum of its conditions, so a hover inside the query would otherwise come
  // after a bare focus or press and win while both held.
  interactiveLayers: {
    backgroundColor: {
      ':active': {
        default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.pressed} * 100%), transparent)`,
        [HOVER_CAPABLE]: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.pressed} * 100%), transparent)`,
      },
      ':focus-visible': {
        default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.focus} * 100%), transparent)`,
        [HOVER_CAPABLE]: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.focus} * 100%), transparent)`,
      },
      ':hover': {
        default: null,
        [HOVER_CAPABLE]: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.hover} * 100%), transparent)`,
      },
      default: 'transparent',
    },
  },
  // Kanso's row: the page's 60px floor, 16px in, 12px between the slots,
  // `ink`, and an 8px pad above and below for a title that wraps. Listed
  // after `base`, whose Material Design values it replaces.
  kanso: {
    color: { default: colors.ink, [FORCED_COLORS]: 'CanvasText' },
    gap: spacing.kansoMd,
    minBlockSize: sizing.kansoRow,
    paddingBlock: spacing.kansoSm,
    paddingInline: spacing.kansoLg,
  },
  // The page's compact row, 44px, for one-line rows on the web.
  kansoCompact: {
    minBlockSize: sizing.kansoRowCompact,
  },
  // A disabled Kanso row: its text at 38% of `ink`, from
  // src/styles/kanso-disabled.ts, applied after this, and no layers. Under
  // forced colours it hands the row back to the mode, as `disabled` does.
  kansoDisabled: {
    backgroundColor: 'transparent',
    backgroundImage: 'none',
    cursor: 'not-allowed',
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'auto' },
  },
  // Kanso's dragged row, for the rows that have moved to Kanso, List's and
  // Table's: the row lifted onto `kanso-surface` with `shadow-2`, Kanso's
  // shadow for what floats over the page, under `ink` at Kanso's 12% pressed
  // layer, since a drag is a press held. Listed before the selected styles,
  // as `dragging` is, so a selected row keeps its fill while it moves.
  kansoDragging: {
    backgroundColor: colors.kansoSurface,
    backgroundImage: `linear-gradient(color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent), color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoPressed} * 100%), transparent))`,
    boxShadow: shadows.kanso2,
    zIndex: 1,
  },
  // Kanso's drop target for the same rows: the 2px `focus-ring` outline
  // inside the row, as a focused row draws, over `ink` at Kanso's 8% hover
  // layer, so a row a drop would land on reads in the product's colour.
  kansoDropTarget: {
    backgroundImage: `linear-gradient(color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoHover} * 100%), transparent), color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoHover} * 100%), transparent))`,
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '-2px',
    outlineStyle: 'solid',
    outlineWidth: '2px',
  },
  // The hairline between a List's rows, 1px of `divider` above every row
  // after the first. Decoration, so it needs no 3:1, and dropped under
  // forced colours with the rest of the row's colours.
  kansoHairline: {
    borderBlockStartColor: colors.divider,
    borderBlockStartStyle: 'solid',
    borderBlockStartWidth: { ':first-child': 0, default: '1px' },
  },
  kansoHeadline: {
    fontFamily: typography.tBodyStrongFont,
    fontSize: typography.tBodyStrongSize,
    fontWeight: typography.tBodyStrongWeight,
    letterSpacing: typography.tBodyStrongTracking,
    lineHeight: typography.tBodyStrongLineHeight,
    overflowWrap: 'anywhere',
  },
  // A selected row's title, semibold, the cue that does not rest on colour.
  kansoHeadlineSelected: {
    fontWeight: typography.weightSemibold,
  },
  // ListItem's button, a control of its own: the pointer, the button's own
  // font reset, and the ring inside it — see `focus.kansoRingInset`.
  kansoInteractive: {
    cursor: 'pointer',
    font: 'inherit',
  },
  // Kanso's 2px between the title and the line under it.
  kansoMain: {
    gap: spacing.kanso2xs,
  },
  // Kanso's menu item label, `t-body`: 15/20 in the plain face at its
  // regular weight.
  kansoMenuHeadline: {
    fontFamily: typography.tBodyFont,
    fontSize: typography.tBodySize,
    fontWeight: typography.tBodyWeight,
    letterSpacing: typography.tBodyTracking,
    lineHeight: typography.tBodyLineHeight,
    overflowWrap: 'anywhere',
  },
  // The line under the title, and an overline above it: 13/18 in the plain
  // face at its regular weight, in `ink-muted`. Kanso's type scale has no
  // regular role at 13, so the size is `t-label`'s and the weight is set.
  kansoMeta: {
    color: colors.inkMuted,
    fontFamily: typography.fontFamilyPlain,
    fontSize: typography.tLabelSize,
    fontWeight: typography.weightRegular,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
    overflowWrap: 'anywhere',
  },
  // The page's selected row. Under forced colours it is drawn as the
  // platform draws a selected option, for the reasons `selectedList` gives.
  // A badge's ring is the row's `accent-soft`, so it reads as a gap in the
  // row, and its mark is its own `ink`, whatever ground the list sits on —
  // see src/components/badge.
  kansoSelected: {
    '--badge-count-color': 'initial',
    '--badge-mark-color': 'initial',
    '--kui-color-ring': colors.accentSoft,
    backgroundColor: {
      default: colors.accentSoft,
      [FORCED_COLORS]: 'Highlight',
    },
    color: {
      default: colors.onAccentSoft,
      [FORCED_COLORS]: 'HighlightText',
    },
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
  },
  // A disabled Kanso row's leading and trailing content, faded as a whole,
  // for the reason `slotDisabled` gives, with the colour set back to `ink`
  // first so what is drawn in the row's colour fades once.
  kansoSlotDisabled: {
    color: { default: colors.ink, [FORCED_COLORS]: 'GrayText' },
  },
  // The page's trail: a mono figure with tabular digits, kept on one line.
  // A chevron or a control there draws in the row's colour and is
  // unaffected.
  kansoTrail: {
    fontFamily: typography.tFigureFont,
    fontSize: typography.tFigureSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.tFigureWeight,
    letterSpacing: typography.tFigureTracking,
    lineHeight: typography.tFigureLineHeight,
    whiteSpace: 'nowrap',
  },
  // The lists page's one-line container height. A row whose headline wraps
  // grows past it; nothing truncates.
  list: {
    minBlockSize: sizing.rowSm,
  },
  // Prose wraps, so this column's min-content width is usually one word and
  // it shrinks happily. min-width: 0 is for the case that cannot wrap — a
  // long unbroken string, a URL, an email — where a flex item otherwise
  // refuses to go below its content's width and shoves the trailing slot off
  // the end of the row. The column giving way is half of it: the text styles
  // break such a string with `overflowWrap: 'anywhere'`, which is what keeps
  // it inside the column rather than painting over the trailing slot. Not
  // hyphenated, since the string is as often an address as a compound, and a
  // hyphen drawn inside an address reads as part of it.
  main: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    gap: spacing.xxs,
    minInlineSize: 0,
  },
  // The menus page's item height, and its 12dp: between the surface's edge
  // and the item's content at either end, and between the leading icon and
  // the label, where the lists page's row gives 16.
  menu: {
    gap: spacing.md,
    minBlockSize: sizing.rowXs,
    paddingInline: spacing.md,
  },
  // A line above the headline, in the page's label-small and the same muted
  // role the supporting line takes. Its colour follows the supporting line's
  // rules exactly — inherit while disabled, the container's own on-colour
  // while selected — so the three `supporting*` styles below serve both.
  overline: {
    color: colors.onSurfaceVariant,
    fontFamily: typography.labelSmallFont,
    fontSize: typography.labelSmallSize,
    fontWeight: typography.labelSmallWeight,
    letterSpacing: typography.labelSmallTracking,
    lineHeight: typography.labelSmallLineHeight,
    overflowWrap: 'anywhere',
  },
  // A state layer from render state — see `focusVisible`.
  pressed: {
    backgroundImage: `linear-gradient(color-mix(in srgb, currentColor calc(${stateLayerOpacity.pressed} * 100%), transparent), color-mix(in srgb, currentColor calc(${stateLayerOpacity.pressed} * 100%), transparent))`,
  },
  // The drawer page's active row. Secondary container rather than the lists
  // page's primary one, which is what keeps a drawer's current row distinct
  // from a selected row in the list beside it.
  //
  // Under forced colours, which paint every background in `Canvas`, a
  // selected row is drawn as the platform draws a selected option:
  // `Highlight` under `HighlightText`. A fill was all that marked it, so
  // the chosen option in a list, the current page in a drawer and the
  // chosen menu item looked exactly like the rows around them. The row opts
  // out of the mode's adjusting, as the calendar's chosen dates do, since
  // the `Canvas` backplate the mode lays behind text would leave
  // `HighlightText` on `Canvas` — black on black in High Contrast Black. A
  // child that names a colour of its own names a system one too — see the
  // supporting styles below — `slotSelected` hands back what sits before the
  // headline, and `disabled` hands back the whole row.
  selectedDrawer: {
    backgroundColor: {
      default: colors.secondaryContainer,
      [FORCED_COLORS]: 'Highlight',
    },
    color: {
      default: colors.onSecondaryContainer,
      [FORCED_COLORS]: 'HighlightText',
    },
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
  },
  selectedList: {
    backgroundColor: {
      default: colors.primaryContainer,
      [FORCED_COLORS]: 'Highlight',
    },
    color: {
      default: colors.onPrimaryContainer,
      [FORCED_COLORS]: 'HighlightText',
    },
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
  },
  selectedMenu: {
    backgroundColor: {
      default: colors.tertiaryContainer,
      [FORCED_COLORS]: 'Highlight',
    },
    color: {
      default: colors.onTertiaryContainer,
      [FORCED_COLORS]: 'HighlightText',
    },
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'none' },
  },
  slot: {
    alignItems: 'center',
    display: 'flex',
    flexShrink: 0,
  },
  // A disabled row's leading and trailing content, faded as a whole to the
  // 38% the lists page fades a disabled row's icons to. What sits there often
  // carries colours of its own, which the faded colour `disabled` gives the
  // row never reaches: an avatar's container, text in a tone of its own. The
  // colour is set back to on surface first, so what is drawn in the row's
  // colour, an icon or a menu item's shortcut, is faded once by the opacity
  // rather than twice.
  //
  // Under forced colours the mode greys the row instead, so the slot takes
  // `GrayText` at full strength, as the row's own text does.
  slotDisabled: {
    color: { default: colors.onSurface, [FORCED_COLORS]: 'GrayText' },
    opacity: {
      default: stateLayerOpacity.disabledContent,
      [FORCED_COLORS]: 1,
    },
  },
  // A selected row's selection checkbox and leading content, handed back to
  // the mode the row opts out of. The property inherits, so out of the mode
  // they kept the theme's colours over the row's `Highlight`: a checked box
  // in primary, an icon square in its own container. Back in it, they are
  // drawn in system colours, as a native control in a chosen option is,
  // while an icon drawn in the row's own colour still inherits
  // `HighlightText`. The trailing slot stays out with the headline, since
  // that is where a row's text sits — a shortcut, an amount — and the
  // `Canvas` backplate the mode lays behind text would leave it
  // `HighlightText` on `Canvas`.
  slotSelected: {
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'auto' },
  },
  supporting: {
    color: colors.onSurfaceVariant,
    fontFamily: typography.bodyMediumFont,
    fontSize: typography.bodyMediumSize,
    fontWeight: typography.bodyMediumWeight,
    letterSpacing: typography.bodyMediumTracking,
    lineHeight: typography.bodyMediumLineHeight,
    overflowWrap: 'anywhere',
  },
  // A supporting line takes on surface variant only while the row is drawn
  // on the surface. The page's muted role is a second colour family over a
  // selected row's own container, and the pair is not guaranteed to be
  // readable — it fails AA outright on the Terminal scheme, where the
  // primary container is a strong green. On a disabled row it is worse than
  // unreadable: the muted role is at full strength while the headline above
  // it has faded, so the line the row is least about is the one that stands
  // out. Both cases take the row's own colour instead.
  supportingInherit: {
    color: 'inherit',
  },
  // `HighlightText` under forced colours, with the selected row it sits in.
  supportingSelectedDrawer: {
    color: {
      default: colors.onSecondaryContainer,
      [FORCED_COLORS]: 'HighlightText',
    },
  },
  // The line under a selected row's title, in the fill's own content
  // colour, as `supportingSelectedList` is for the same reason.
  supportingSelectedKanso: {
    color: {
      default: colors.onAccentSoft,
      [FORCED_COLORS]: 'HighlightText',
    },
  },
  supportingSelectedList: {
    color: {
      default: colors.onPrimaryContainer,
      [FORCED_COLORS]: 'HighlightText',
    },
  },
  supportingSelectedMenu: {
    color: {
      default: colors.onTertiaryContainer,
      [FORCED_COLORS]: 'HighlightText',
    },
  },
  // The lists page's three-line container height and the 12dp it pads that
  // row with, with the leading and trailing slots held at the top rather
  // than centred. Three lines of text beside a centred avatar reads as
  // though the avatar has drifted, which is why the page moves it — the
  // row's `alignItems` is what does both slots at once.
  threeLine: {
    alignItems: 'flex-start',
    minBlockSize: sizing.rowLg,
    paddingBlock: spacing.md,
  },
  // The lists page's two-line container height, for a row drawing two of its
  // three lines: a headline with a supporting line, or with an overline.
  //
  // Stated as a floor, which is what the other two heights are as well. The
  // page names 56, 72 and 88 as container heights rather than deriving them,
  // and only the three-line one happens to equal what the row's own box adds
  // up to — 16 + 24 + 20 of line height, two `main` gaps and that row's 12dp
  // of block padding come to exactly 88. The same arithmetic at the 8dp the
  // page pads a two-line row with leaves a headline and a supporting line at
  // 62, and a headline under an overline at 58, so the page's middle height
  // is the one a row reaches only by being told it.
  //
  // No padding closes that on its own: lifting 62 to 72 needs 13dp above and
  // below, which is neither the page's padding nor a step of the spacing
  // scale. The floor keeps the page's number where the page puts it, next to
  // the other two, and leaves the row centring its lines inside it.
  twoLine: {
    minBlockSize: sizing.rowMd,
  },
})

/**
 * The tone a row's muted text takes over its own muted style: the supporting
 * line and the overline, and a menu item's shortcut. Nothing while the row is
 * drawn on the surface, where the muted style's on surface variant holds;
 * the selected container's own on-colour while selected; and the row's own
 * colour while disabled. Disabled is asked first, since a disabled row's own
 * colour is already the faded one and so wins over the selected container's
 * content role. One function for every caller, so a shortcut and the
 * supporting line beside it cannot come to disagree.
 */
function supportingTone(
  variant: RowVariant,
  { isDisabled, isSelected }: { isDisabled: boolean; isSelected: boolean },
) {
  if (isDisabled) {
    return rowStyles.supportingInherit
  }
  if (!isSelected) {
    return null
  }
  // Each variant's container is a different colour family, and the muted
  // role is not guaranteed to be readable over any of them.
  if (variant === 'drawer') {
    return rowStyles.supportingSelectedDrawer
  }
  if (variant === 'menu') {
    return rowStyles.supportingSelectedMenu
  }
  if (variant === 'kanso') {
    return rowStyles.supportingSelectedKanso
  }
  // A chosen menu item takes no container, so the muted role holds.
  if (variant === 'kansoMenu') {
    return null
  }
  return rowStyles.supportingSelectedList
}

export { rowStyles, supportingTone }
