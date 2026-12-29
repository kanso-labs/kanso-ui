'use client'

import type { ReactElement, ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import {
  createElement,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react'

import type { RenderComponentProps } from '../../render/useRender'

import { CollapsingLabel } from '../../button/collapsing-label'
import { ButtonLabelsContext } from '../../button/context'
import { collapsingStyles } from '../../button/label-styles'
import { warnDeprecated } from '../../deprecation'
import {
  COLLAPSED_BLOCK_SIZE,
  FOLLOWS_SCROLL,
  useIsHookRef,
} from '../../hooks/useAppBarScroll'
import { useButtonLabels } from '../../hooks/useButtonLabels'
import { useFigureRoom } from '../../hooks/useFigureRoom'
import { useFollowedScroll } from '../../hooks/useFollowedScroll'
import { useTitleArrival } from '../../hooks/useTitleArrival'
import { hasContent } from '../../render/content'
import { useRender } from '../../render/useRender'
import { layers } from '../../styles/layers.stylex'
import { mergeStyles } from '../../styles/merge'
import {
  colors,
  motion,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'
import { motionDurationMs, motionEasing } from '../../tokens/values'
import { ReasonTooltip } from '../../tooltip'

// Kanso's app bar, from its AppBar page and the `k-appbar`, `k-topbar` and
// `k-pagehead` classes, keeping Material Design's flexible bars' collapse.
//
// Two variants. `phone`, the default, is Kanso's top bar: a 56px row on
// `paper` with no divider, the leading slot (an avatar, or Back on a page
// below a destination) at the start and the trailing actions at the end.
// `web` is Kanso's web app bar: a 64px row on `paper` with a `divider` below
// it, the product or the page's name at the start, a `search` slot centred
// between the two ends, and the actions at the end. It is one row at every
// `size`, the bar Kanso puts at the top of every web window 840px and wider.
//
// On a phone, `size` adds Kanso's page head under the top bar. `sm` is the
// top bar alone; `md` and `lg` run a second row across the whole measure
// holding the date line (`kicker`) in `t-label` and `ink-muted`, the
// headline in `t-headline` (`md`) or `t-display` (`lg`), and a subtitle in
// `t-body-small`, 8px under the top bar and 24px above the bar's foot, 2px
// apart. The heights are minimums rather than fixed, so a headline long
// enough to wrap makes its bar taller.
//
// A `pinned` page head follows the scroll, as Material Design's flexible
// bars do until they are collapsed: the page carries it away pixel for pixel,
// with the content right under it, until its top bar is what is left, and it
// opens again only as the page comes back to its top. The bar keeps its full
// height in the page throughout — it is sticky, at an inset as negative as
// the page head is tall, and what its top bar holds is sticky inside it — so
// nothing under it moves for it and the page never changes length. The
// divider comes in as the collapse ends.
//
// The headline travels to the top bar as the page scrolls: it shrinks and
// slides into the title's column, comes to rest in the title's place, and a
// copy of it in `t-section`, which is the title, takes over there. The two are
// the same words in one place then, so they change in a step, and are never
// drawn both at once, which would have them heavier for that long. They cross
// over 16px where the title has fewer of the words, or draws them elsewhere —
// see src/hooks/travellingTitle.ts. That is Material Design's own collapse as
// Material Components for Android draws it, except that its two titles blend
// the whole way. Words of it that do not fit beside the actions fade as it
// shrinks. Its subtitle goes under the top bar with the page, and the top bar's
// own comes in where that happens, once the headline is clear of its place.
//
// Where it does not travel the two fade across, each in its own place: the
// headline goes as its first line passes under the top bar and the title comes
// in over the same range, so their opacities always add up to one, as they do
// where it travels. That is a
// title of other words, a centred bar, a browser without scroll timelines, and
// reduced motion. WCAG 2.3.3 asks for a way to turn off what moves with a
// scroll beyond the scroll itself, which the travel is and the fades are not.
// Reduced motion drops the settle a lifted finger starts as well — see
// src/hooks/useFollowedScroll.ts.
//
// `collapsedHeadline` gives that copy shorter words, as a navigation bar on
// iOS pairs a large title with a title. The top bar's one line cuts a long
// headline at its end, where a figure in it is lost. Only the copy changes,
// which is hidden from a screen reader, so the heading keeps the whole
// headline as its name at every offset.
//
// `collapsed` holds the bar in one state instead: collapsed, the page head's
// text moves up into the top bar, set in `t-section`, and the bar shrinks to
// 56px with the expressive motion below, which reduced motion turns off. The
// slots never move. A bar in either state and one that follows are the same
// elements, so a slot keeps its focus and its open menu from one to another.
//
// On paper a following bar is drawn whole, in its place at the page's top.
//
// Kanso's bars have no fill change on scroll; `scrolled` draws the web bar's
// `divider` under a phone bar instead, and both draw a `CanvasText` edge
// under forced colours, where the hairline is a background.
//
// **A button in `trailing` may give up its label once the bar has
// collapsed**, for the room the title then needs — `collapsesLabel` in Button,
// which this bar tells through a context. The slot's column is as wide as the
// button without its label at every moment, so the title beside it is laid out
// and fitted once. The label goes as the titles start to change over, and the
// top bar's title comes in only after it has gone — see `labelled`.
//
// `align="center"` is deprecated: Kanso's bars start their text at the
// start. It keeps working, centred on the bar, and says so once in
// development.
//
// Every slot is `ink`, the colour Kanso's icon buttons draw in. The headline
// is the page's `<h1>` unless `headingLevel` says otherwise, and the
// kicker's link, where it holds one, is the call site's element.

// The geometry Material Design lays a bar's icon buttons out on. Its tokens
// give a 4dp leading and trailing space between the bar's edge and the first
// button's 48dp target, no space between one target and the next, and a 24dp
// icon centred in each — so a glyph lands 4 + 12 = 16dp in, on the page's own
// margin.
//
// The library's icon button draws a 40dp box with its 48dp target out of
// flow, so a slot pads half the difference either side and puts the whole
// difference between two buttons, which lays the targets edge to edge as the
// tokens do. The target is IconButton's TARGET_SIZE, a literal there for the
// reason it gives: it is a floor the page states, not a step of the control
// scale.
const ICON_BUTTON_TARGET = '48px'
const ICON_SIZE = '24px'

// How far an icon sits inside its target, which is how much less than the
// content inset the row is padded on an edge that holds a slot. That is what
// puts a leading glyph, rather than the edge of its target, at the inset.
const GLYPH_INSET = `(${ICON_BUTTON_TARGET} - ${ICON_SIZE}) / 2`

// The phone bar's minimum heights: the 56px top bar, then the page head's
// 8px, its headline's line (40 in `t-headline`, 52 in `t-display`) and 24px,
// and a subtitle's 2px and 20px line. A kicker adds its 18px line and 2px.
const HEIGHTS = {
  lg: { plain: '140px', withSubtitle: '162px' },
  md: { plain: '128px', withSubtitle: '150px' },
  sm: {
    plain: `${COLLAPSED_BLOCK_SIZE}px`,
    withSubtitle: `${COLLAPSED_BLOCK_SIZE}px`,
  },
} as const

// What a phone bar with a page head collapses to, which is the top bar
// exactly, so this reads off the same table rather than being a fourth
// height.
const COLLAPSED_HEIGHT = HEIGHTS.sm.plain

// Kanso's web app bar, one row at every size.
const WEB_HEIGHT = '64px'

// The `divider` hairline along a bar's foot, drawn as a background so it
// takes no height from the bar.
const HAIRLINE = `linear-gradient(${colors.divider}, ${colors.divider})`

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// The collapsed height, the handover and the divider's fade again, for the
// same reason: COLLAPSED_BLOCK_SIZE, HANDOVER and RULE_FADE in the hooks. A
// test compares what the bar draws from these with what it draws measured.
const COLLAPSED_IN_CSS = '56px'
const HANDOVER_START = 0.25
const HANDOVER_END = 0.65
const RULE_FADE = 8

// A following bar is printed as it stands at the top of its page.
const PRINT = '@media print'

// Whether the browser runs an animation on how far its scroller has scrolled.
// Without it the same fades read the shares of them `useFollowedScroll`
// writes on each scroll.
const TIMELINES = '@supports (animation-timeline: scroll())'

// Whether the browser can keep hyphenation to long words — see `text`.
const LIMITS_HYPHENS = '@supports (hyphenate-limit-chars: 16)'

const fadeIn = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
})

const fadeOut = stylex.keyframes({
  from: { opacity: 1 },
  to: { opacity: 0 },
})

// The headline's way to the top bar, in two animations of a property each, so
// that they add up and each runs over offsets of its own: it shrinks and moves
// aside early, and is held once its baseline is the title's, while the page
// carries the rest of the page head on. A place of `none` is one nobody has
// measured, and moves nothing.
const travel = stylex.keyframes({
  from: { transform: 'none' },
  to: { transform: 'var(--app-bar-travel, none)' },
})

const dock = stylex.keyframes({
  from: { translate: 'none' },
  to: { translate: 'var(--app-bar-dock, none)' },
})

// Quick at first and slowing to a stop, with no overshoot: 1 - (1 - t)^1.7.
const TRAVEL_EASING = 'cubic-bezier(0.49, 0.833, 0.85, 1)'

const styles = stylex.create({
  // The slot that comes before the text, with the space between the two on
  // its own side. A margin rather than a gap on the grid, which would open
  // beside an empty column as well and push the headline off its inset.
  //
  // Its colour and the icon button's are ink — see the header.
  leading: {
    '--icon-button-standard-color': colors.ink,
    color: colors.ink,
    gridArea: 'leading',
    justifySelf: 'start',
    marginInlineEnd: spacing.kansoXs,
  },
  // Held at the top of the scroll container as the content scrolls beneath
  // it, and painted over that content — see `bar` in
  // src/styles/layers.stylex.ts. Without the layer, anything in the content
  // that is positioned, which is most of the library's controls, painted
  // over the bar as it passed under.
  pinned: {
    insetBlockStart: 0,
    position: 'sticky',
    zIndex: layers.bar,
  },
  root: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    // Stretched rather than centred, so the row is as tall as the bar and
    // its strip is at the bar's top edge.
    alignItems: 'stretch',
    backgroundColor: colors.paper,
    backgroundPosition: 'left bottom',
    backgroundRepeat: 'no-repeat',
    backgroundSize: '100% 1px',
    boxSizing: 'border-box',
    color: colors.ink,
    display: 'flex',
    // The bar paints edge to edge and its contents sit in a measured row
    // inside it, so a full-bleed bar can still line its contents up with the
    // page beneath.
    justifyContent: 'center',
    // `scrolled` moves the fill and `collapsed` moves the height, and both
    // answer the same scroll, so the two have to move together. The height
    // is animated by useCollapseMotion below, on the same duration and curve,
    // which is what keeps the two from looking like separate events — a fill
    // that has finished settling while the bar is still shrinking reads as
    // two things happening rather than one.
    transitionDuration: motion.durationMedium1,
    transitionProperty: 'background-image',
    transitionTimingFunction: motion.easingEmphasized,
  },
  // The strip every bar has, and the whole of the small one: three columns,
  // the slots either side of the text. The track is the strip's height at
  // least and stays at the top of the bar, rather than stretching with it, so
  // a bar still shrinking from a flexible height already has its slots where
  // they will end. The strip's height and the columns are set beside the
  // measure, in rowStyles, and `twoRows` adds the second row.
  row: {
    alignContent: 'start',
    boxSizing: 'border-box',
    display: 'grid',
    gridTemplateAreas: '"leading text trailing"',
    inlineSize: '100%',
    marginInline: 'auto',
  },
  // The `divider` hairline under a web bar, and under a phone bar over
  // scrolled content. Forced colours drops a gradient, so there it draws an
  // edge instead.
  ruled: {
    backgroundImage: { default: HAIRLINE, [FORCED_COLORS]: 'none' },
    borderBlockEndColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderBlockEndStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderBlockEndWidth: { default: null, [FORCED_COLORS]: '1px' },
  },
  // The web bar's search, in the middle column — see `webRow`. The landmark
  // is the slot's and the field inside it the call site's own, which fills
  // the column: Kanso's pill spans the room between the two ends, and a field
  // left at its own width sat at the column's start, off the bar's middle.
  search: {
    alignItems: 'center',
    alignSelf: 'center',
    boxSizing: 'border-box',
    display: 'grid',
    gridArea: 'search',
    gridTemplateColumns: 'minmax(0, 1fr)',
    justifyItems: 'stretch',
    marginInline: spacing.kansoLg,
    minInlineSize: 0,
  },
  // Slots hold their own size rather than being squeezed by a long headline,
  // and draw their icon buttons on the targets the spec spaces them by — see
  // ICON_BUTTON_TARGET.
  slot: {
    alignItems: 'center',
    alignSelf: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    gap: `calc(${ICON_BUTTON_TARGET} - ${sizing.kansoControlMd})`,
    paddingInline: `calc((${ICON_BUTTON_TARGET} - ${sizing.kansoControlMd}) / 2)`,
  },
  // The text block takes the space the slots leave, and wraps inside it —
  // inside a word too, where a word is wider than the room. A line breaks
  // only between words otherwise, so one long compound held its line at its
  // own width, ran under the trailing slot and widened the page.
  //
  // Only a word too long to fit a line of its own is hyphenated, which CSS
  // has no way to ask for, so `hyphenate-limit-chars` stands in for it: each
  // line's role sets the length a word has to reach, longer than what fits a
  // phone's width in that role — see `type`. `hyphens: auto` alone breaks any
  // word at a line's end, and a page that balances its headings had "Good
  // after-noon" where the word fits either line. A long word under that
  // length, in a window narrower still, breaks without a hyphen, and so does
  // every long word where the property is not supported.
  text: {
    alignSelf: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kanso2xs,
    gridArea: 'text',
    hyphens: { default: 'manual', [LIMITS_HYPHENS]: 'auto' },
    minInlineSize: 0,
    overflowWrap: 'anywhere',
    // None in a one-row bar, where a headline in `t-section` and a subtitle
    // come to 50px and fit the 56px top bar whole.
    paddingBlock: 0,
  },
  // Kanso's page head: at the second row's foot, 8px under the top bar and
  // 24px above the bar's own foot.
  textBelow: {
    alignSelf: 'end',
    paddingBlockEnd: spacing.kanso2xl,
    paddingBlockStart: spacing.kansoSm,
  },
  textCenter: {
    textAlign: 'center',
  },
  // A line of a centred bar's text beside its slots — see the header. The
  // block's own wrapping rules give way to it, since nothing wraps.
  textOneLine: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  // The slot that comes after the text, mirroring `leading`, in the colour a
  // standard icon button already draws in.
  trailing: {
    '--icon-button-standard-color': colors.ink,
    color: colors.ink,
    gridArea: 'trailing',
    justifySelf: 'end',
    marginInlineStart: spacing.kansoXs,
  },
})

// The phone bar's two rows: the top bar with the slots at either end, and
// the page head under it across all three columns, at the second row's foot.
const twoRows = stylex.create({
  areas: {
    gridTemplateAreas: '"leading . trailing" "text text text"',
  },
})

// The web bar's row with its search: three columns, the leading slot and
// the text together at the start, the search up to 480px in the middle, and
// the actions at the end. The two ends share what the search leaves equally,
// so the search sits in the bar's middle whatever either end holds, as
// Kanso's page asks.
//
// Each end keeps a floor, two fifths of the row up to 144px, and the search
// gives way first: in a narrow window, a split view or at 200% zoom the
// headline keeps that much rather than the search taking the whole row and
// the headline's ellipsis hiding it whole. The end never shrinks below its
// actions, so where they are wider than the floor the search moves off the
// middle rather than under them. Kanso draws this bar from 840px, which
// leaves each end more than the floor, so there the search is centred.
const webRow = stylex.create({
  areas: {
    gridTemplateAreas: '"start search trailing"',
  },
  // The leading slot and the text, side by side in the first column. It
  // claims no width of its own, so its column's floor is the row's alone and
  // the headline is cut short inside it.
  start: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    gridArea: 'start',
    minInlineSize: 0,
  },
  // What the row's padding at the start held back for a slot there is not,
  // when the bar has actions alone — see `padsForStart` in AppBar.
  startInset: (inset: string) => ({
    paddingInlineStart: inset,
  }),
})

const WEB_END_FLOOR = 'min(40%, 144px)'

const WEB_SEARCH_COLUMNS = `minmax(${WEB_END_FLOOR}, 1fr) minmax(0, 480px) minmax(max-content, 1fr)`

// Each line's Kanso type role. The headline is `t-section` in a one-row
// bar, which is the phone's top bar, a collapsed one and the web bar, and
// the page head's `t-headline` or `t-display` under a phone's `md` or `lg`.
const type = stylex.create({
  display: {
    fontFamily: typography.tDisplayFont,
    fontSize: typography.tDisplaySize,
    fontWeight: typography.tDisplayWeight,
    hyphenateLimitChars: 18,
    letterSpacing: typography.tDisplayTracking,
    lineHeight: typography.tDisplayLineHeight,
  },
  headline: {
    fontFamily: typography.tHeadlineFont,
    fontSize: typography.tHeadlineSize,
    fontWeight: typography.tHeadlineWeight,
    hyphenateLimitChars: 22,
    letterSpacing: typography.tHeadlineTracking,
    lineHeight: typography.tHeadlineLineHeight,
  },
  // The date line: Kanso's `k-pagehead__date`, `t-label` at weight 500.
  // That class tracks it 0.2px, where `t-label` itself is untracked, and the
  // type scale has no token for the figure, so it is written here.
  kicker: {
    color: colors.inkMuted,
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.weightMedium,
    hyphenateLimitChars: 30,
    letterSpacing: '0.2px',
    lineHeight: typography.tLabelLineHeight,
  },
  line: {
    boxSizing: 'border-box',
    color: colors.ink,
    margin: 0,
    overflowWrap: 'break-word',
  },
  section: {
    fontFamily: typography.tSectionFont,
    fontSize: typography.tSectionSize,
    fontWeight: typography.tSectionWeight,
    hyphenateLimitChars: 24,
    letterSpacing: typography.tSectionTracking,
    lineHeight: typography.tSectionLineHeight,
  },
  subtitle: {
    color: colors.inkMuted,
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    hyphenateLimitChars: 30,
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
  },
})

// A pinned page head following the scroll — see the header. Each fade runs on
// the scroller's own scroll, between two offsets of it.
//
// `useFollowedScroll` measures the offsets and the insets. Before it has, the
// bar's minimum height gives the inset and the first line's place the fades,
// so a server-rendered page scrolled before hydration already follows.
//
// The offsets are measured rather than taken from a view timeline of the
// headline itself, which would need no measure: Chromium places an element
// inside a sticky one as though `view-timeline-inset` were not there, so a
// page head no taller than the room above its headline never faded.
const followed = stylex.create({
  // The headline's copy in the top bar. In the text's column between the slots.
  copy: {
    display: { default: 'flex', [PRINT]: 'none' },
    gridArea: '1 / 2 / -1 / 3',
    justifyContent: 'center',
  },
  // Each of its lines, transparent until the page's own goes. The two have a
  // fade each, since a headline that travels comes to the title's place while
  // its subtitle leaves by the foot of the top bar.
  copyLine: {
    animationName: { default: null, [TIMELINES]: fadeIn },
    opacity: 'var(--app-bar-handover, 0)',
  },
  // What every fade shares.
  fade: {
    animationDuration: { default: null, [TIMELINES]: 'auto' },
    animationFillMode: { default: null, [TIMELINES]: 'both' },
    animationTimeline: { default: null, [TIMELINES]: 'scroll()' },
    animationTimingFunction: { default: null, [TIMELINES]: 'linear' },
  },
  // While the keyboard's focus is in the page head it stands open, over the
  // content, wherever the page is scrolled: focus on a link the top bar
  // covers, or that has left the page, would be out of sight. The fades are
  // drawn over rather than taken off: WebKit gives one that comes back no
  // progress until the page scrolls again, which left the bar without a title.
  heldCopyLine: { opacity: '0 !important' },
  heldLine: { opacity: '1 !important' },
  heldRoot: { insetBlockStart: 0 },
  heldTravel: {
    '::after': { opacity: '0 !important' },
    clipPath: 'none',
    pointerEvents: 'inherit',
    transform: 'none !important',
    translate: 'none !important',
  },
  // The kicker leaves over its own height.
  kicker: {
    animationName: {
      default: null,
      [PRINT]: 'none',
      [TIMELINES]: fadeOut,
    },
    animationRange: {
      default: null,
      [TIMELINES]:
        'var(--app-bar-kicker-from, 8px) var(--app-bar-kicker-to, 26px)',
    },
    opacity: { default: 'calc(1 - var(--app-bar-kicker, 0))', [PRINT]: 1 },
  },
  leading: { gridArea: '1 / leading / -1 / leading' },
  // The headline and its subtitle, which leave together in place.
  line: {
    animationName: {
      default: null,
      [PRINT]: 'none',
      [TIMELINES]: fadeOut,
    },
    opacity: { default: 'calc(1 - var(--app-bar-handover, 0))', [PRINT]: 1 },
  },
  // The divider of a page with nowhere to scroll, whose page head is drawn as a
  // held one is — see `rest` in src/hooks/useFollowedScroll.ts.
  restingRoot: { '::after': { opacity: '0 !important' } },
  // The divider, a box of its own rather than the background `ruled` draws,
  // so it can fade. A border under forced colours, which drops the fill. At
  // the layer of the top bar's paper, which it comes after and so is drawn on.
  root: {
    '::after': {
      animationDuration: { default: null, [TIMELINES]: 'auto' },
      animationFillMode: { default: null, [TIMELINES]: 'both' },
      animationName: { default: null, [TIMELINES]: fadeIn },
      animationRange: {
        default: null,
        [TIMELINES]: `var(--app-bar-rule-from, calc(var(--app-bar-leaves) - ${RULE_FADE}px)) var(--app-bar-rule-to, var(--app-bar-leaves))`,
      },
      animationTimeline: { default: null, [TIMELINES]: 'scroll()' },
      animationTimingFunction: { default: null, [TIMELINES]: 'linear' },
      backgroundColor: colors.divider,
      blockSize: '1px',
      borderBlockEndColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
      borderBlockEndStyle: { default: null, [FORCED_COLORS]: 'solid' },
      borderBlockEndWidth: { default: null, [FORCED_COLORS]: '1px' },
      boxSizing: 'border-box',
      content: '""',
      display: { default: 'block', [PRINT]: 'none' },
      insetBlockEnd: 0,
      insetInline: 0,
      opacity: 'var(--app-bar-rule, 0)',
      pointerEvents: 'none',
      position: 'absolute',
      zIndex: 1,
    },
    position: { default: 'sticky', [PRINT]: 'static' },
  },
  // The top bar's paper, which the page head leaves under. Drawn below what
  // the top bar holds, and in the bar's own colour, which
  // a call site may have set, so the row between the two takes it as well.
  row: {
    '::before': {
      alignSelf: 'start',
      backgroundColor: 'inherit',
      boxSizing: 'border-box',
      content: '""',
      display: { default: 'block', [PRINT]: 'none' },
      gridArea: '1 / 1 / -1 / -1',
      insetBlockStart: 'var(--app-bar-inset, 0px)',
      minBlockSize: 'var(--app-bar-row)',
      position: 'sticky',
      zIndex: 1,
    },
    backgroundColor: 'inherit',
  },
  // What the top bar holds, at the top of the bar while the page head leaves
  // under it. A sticky element stays inside its own grid area, so each takes
  // the bar's whole height for its area and is itself as tall as the top bar.
  // The inset is the bar's own padding, as for a notch, which stays above.
  // Over the divider, which a slot as tall as the bar reaches.
  top: {
    alignSelf: 'start',
    insetBlockStart: 'var(--app-bar-inset, 0px)',
    minBlockSize: 'var(--app-bar-row)',
    position: { default: 'sticky', [PRINT]: 'static' },
    zIndex: 2,
  },
  trailing: { gridArea: '1 / trailing / -1 / trailing' },
})

// Where the headline and its copy fade across: the first line's height, from
// a quarter of it covered to 65%, which is where the first line stops being
// whole and where it stops being readable. Short, so a bar at rest almost
// anywhere shows one title at full strength.
const LG_FROM = `var(--app-bar-handover-from, calc(var(--app-bar-headline) + ${typography.tDisplayLineHeight} * ${HANDOVER_START}))`
const LG_TO = `var(--app-bar-handover-to, calc(var(--app-bar-headline) + ${typography.tDisplayLineHeight} * ${HANDOVER_END}))`
const MD_FROM = `var(--app-bar-handover-from, calc(var(--app-bar-headline) + ${typography.tHeadlineLineHeight} * ${HANDOVER_START}))`
const MD_TO = `var(--app-bar-handover-to, calc(var(--app-bar-headline) + ${typography.tHeadlineLineHeight} * ${HANDOVER_END}))`

const handover = stylex.create({
  lg: {
    animationRange: { default: null, [TIMELINES]: `${LG_FROM} ${LG_TO}` },
  },
  md: {
    animationRange: { default: null, [TIMELINES]: `${MD_FROM} ${MD_TO}` },
  },
})

// The same for a headline that travels, whose fade waits until it is in the
// title's place, beside the offsets it moves between — see `travelling`. The
// title comes in there too, and these fall back on the handover until the
// place is known.
const HEADLINE_MOVES =
  'var(--app-bar-travel-from, 0px) var(--app-bar-travel-to, 1px), var(--app-bar-dock-from, 0px) var(--app-bar-dock-to, 1px)'

// How the two titles change over there: in a step where they are the same words,
// and across each other otherwise. The step comes at the end of a range that
// starts where the page does, since Chromium runs an animation of no length on
// the main thread, where it is late.
const SWAP_PACE = 'var(--app-bar-swap-pace, linear)'

const headlineLeaves = stylex.create({
  lg: {
    animationRange: {
      default: null,
      [TIMELINES]: `calc(var(--app-bar-swap-from, ${LG_FROM}) - var(--app-bar-swap-early, 0px)) var(--app-bar-swap-to, ${LG_TO}), ${HEADLINE_MOVES}`,
    },
  },
  md: {
    animationRange: {
      default: null,
      [TIMELINES]: `calc(var(--app-bar-swap-from, ${MD_FROM}) - var(--app-bar-swap-early, 0px)) var(--app-bar-swap-to, ${MD_TO}), ${HEADLINE_MOVES}`,
    },
  },
})

// The page's own subtitle under one, which goes as the top bar covers it.
const subtitleLeaves = stylex.create({
  lg: {
    animationRange: {
      default: null,
      [TIMELINES]: `var(--app-bar-subtitle-from, ${LG_FROM}) var(--app-bar-subtitle-to, ${LG_TO})`,
    },
  },
  md: {
    animationRange: {
      default: null,
      [TIMELINES]: `var(--app-bar-subtitle-from, ${MD_FROM}) var(--app-bar-subtitle-to, ${MD_TO})`,
    },
  },
})

// The top bar's own, which comes in there — see `handOver` in
// src/hooks/useFollowedScroll.ts.
const subtitleArrives = stylex.create({
  lg: {
    animationRange: {
      default: null,
      [TIMELINES]: `var(--app-bar-small-from, ${LG_FROM}) var(--app-bar-small-to, ${LG_TO})`,
    },
  },
  md: {
    animationRange: {
      default: null,
      [TIMELINES]: `var(--app-bar-small-from, ${MD_FROM}) var(--app-bar-small-to, ${MD_TO})`,
    },
  },
})

const titleArrives = stylex.create({
  lg: {
    animationRange: {
      default: null,
      [TIMELINES]: `calc(var(--app-bar-swap-from, ${LG_FROM}) - var(--app-bar-swap-early, 0px)) var(--app-bar-swap-to, ${LG_TO})`,
    },
    animationTimingFunction: { default: null, [TIMELINES]: SWAP_PACE },
  },
  md: {
    animationRange: {
      default: null,
      [TIMELINES]: `calc(var(--app-bar-swap-from, ${MD_FROM}) - var(--app-bar-swap-early, 0px)) var(--app-bar-swap-to, ${MD_TO})`,
    },
    animationTimingFunction: { default: null, [TIMELINES]: SWAP_PACE },
  },
})

// A `collapsedHeadline` is there to be read whole, and at large text, in a
// wide face or beside wide slots it is wider than the room between them. So
// its type stops growing where it fills that room — see
// src/hooks/useFigureRoom.ts. The subtitle stops in the same proportion.
//
// Neither goes below `label-small`, the smallest type the library sets. Words
// too wide even for that give their line back to the headline, cut at its
// end as any title is, since a figure cut short reads as another figure.
// They stay in the block out of sight, for as long as that lasts, to be
// measured against the room.
//
// The lines keep their roles' line heights, so the top bar is as tall with
// this as without.
const short = stylex.create({
  headline: {
    fontSize: `max(${typography.labelSmallSize}, ${typography.tSectionSize} * var(--app-bar-fit, 1))`,
  },
  spare: {
    blockSize: 0,
    insetInline: 0,
    position: 'absolute',
    visibility: 'hidden',
  },
  subtitle: {
    fontSize: `max(${typography.labelSmallSize}, ${typography.tBodySmallSize} * var(--app-bar-fit, 1))`,
  },
})

// A bar with a button that gives up its label — see
// src/hooks/useButtonLabels.ts. The slot takes the title's column as well as
// its own, held to its end, so a label reaches over the middle of the top bar
// rather than widening the column.
//
// The top bar's title stands under that label until it has gone, and a figure
// part covered reads as another figure. So the title is clear until then, and
// comes in once the label has had its time, at once where nothing moves. It
// goes at once, since the label comes back only where the title is clear. This
// is the whole block's, over what each of its lines does with the scroll.
//
// A headline that travels stands in the title's place until that is over. The
// title is out of sight for as long, under the subtitle's fade alone, and the
// two change in one render: over the headline it would have the same words
// heavier while it came in.
const labelled = stylex.create({
  arrives: {
    opacity: 1,
    transitionDelay: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationMedium1,
    },
    transitionDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationShort2,
    },
    transitionProperty: 'opacity',
    transitionTimingFunction: motion.easingStandard,
  },
  still: {
    transitionProperty: 'none',
  },
  trailing: { gridArea: '1 / 2 / 2 / trailing' },
  trailingFollowed: { gridArea: '1 / 2 / -1 / trailing' },
  // In a layer of its own. Out of sight in one with the button's fill it would
  // leave the label over nothing opaque, and Chromium then smooths the label's
  // letters in grey rather than per subpixel.
  waits: { opacity: 0, willChange: 'opacity' },
})

// A headline that travels to the top bar. Every part of it waits on what
// `useFollowedScroll` hands the bar once it has measured both ends. Until then,
// and wherever it hands nothing, each value here is the one the bar has without
// it, so the page of a server and a reader who asked for less motion see the
// titles fade across. The three animations are there from the start for the
// reason `followed` gives: one that comes back has no progress in WebKit. The
// two that move it are not there at rest where that would move it already, by
// a part of a pixel — see `tell` in src/hooks/useFollowedScroll.ts.
const travelling = stylex.create({
  // The bar's own colour on its way to the patch below, which has no other way
  // to it. Clipped to the words, which are drawn over it, it shows nowhere. Only
  // where there is something to cover, since a browser paints words with a
  // background of their own again as the page scrolls. `root` says none, and
  // `useFollowedScroll` takes that back.
  head: {
    backgroundClip: 'var(--app-bar-fade-clip, border-box)',
    backgroundColor: 'var(--app-bar-fade-paper, inherit)',
  },
  // Over the top bar's paper while it is there, and under the slots.
  headline: {
    // A patch over the words that go past the end of the top bar's room, which
    // comes in as the headline shrinks and is whole before it is beside the
    // controls. It moves and goes with the headline, so only its opacity is
    // its own. Out of sight rather than not there while there is nothing to
    // cover, for the reason the animations are there from the start.
    '::after': {
      animationDuration: { default: null, [TIMELINES]: 'auto' },
      animationFillMode: { default: null, [TIMELINES]: 'both' },
      animationName: { default: null, [TIMELINES]: fadeIn },
      animationRange: {
        default: null,
        [TIMELINES]:
          'var(--app-bar-travel-from, 0px) var(--app-bar-travel-to, 1px)',
      },
      animationTimeline: { default: null, [TIMELINES]: 'scroll()' },
      animationTimingFunction: { default: null, [TIMELINES]: 'linear' },
      backgroundColor: 'inherit',
      boxSizing: 'border-box',
      content: '""',
      display: { default: 'block', [PRINT]: 'none' },
      // As much taller than the heading as what is in it hangs out.
      insetBlockEnd: 'var(--app-bar-fade-foot, 0px)',
      insetBlockStart: 'var(--app-bar-fade-top, 0px)',
      insetInlineEnd: 0,
      insetInlineStart: 'var(--app-bar-fade-at, 0px)',
      maskImage: 'var(--app-bar-fade, none)',
      opacity: 0,
      pointerEvents: 'none',
      position: 'absolute',
      visibility: 'var(--app-bar-fade-shown, hidden)',
    },
    animationName: {
      default: null,
      [PRINT]: 'none',
      [TIMELINES]: `${fadeOut}, var(--app-bar-still, ${travel}), var(--app-bar-still, ${dock})`,
    },
    animationTimingFunction: {
      default: null,
      [TIMELINES]: `${SWAP_PACE}, ${TRAVEL_EASING}, linear`,
    },
    backgroundClip: 'var(--app-bar-fade-clip, border-box)',
    backgroundColor: 'var(--app-bar-fade-paper, inherit)',
    clipPath: { default: 'var(--app-bar-gone-clip, none)', [PRINT]: 'none' },
    inlineSize: { default: 'var(--app-bar-hug, auto)', [PRINT]: 'auto' },
    pointerEvents: 'var(--app-bar-gone-events, inherit)',
    position: 'relative',
    transformOrigin: 'var(--app-bar-origin, 50% 50%)',
    zIndex: 'var(--app-bar-raised, auto)',
  },
  root: { '--app-bar-fade-paper': 'transparent' },
  // While a label is on its way out of the title's place the slot is wider than
  // its column, and what stands in for the title goes behind that much as well.
  // The slot covers the divider with it, for as long as the label takes.
  slot: { backgroundColor: 'inherit' },
  // The title's place is never empty: the headline stays for as long as the
  // title is out of sight, whatever the page has scrolled past meanwhile.
  stays: { opacity: '1 !important' },
})

const followStyles = stylex.create({
  // What the fades and the inset run on before anything is measured: how far
  // down the page head the headline starts, and how much of the bar leaves,
  // from its least height.
  root: (height: string, headline: string) => ({
    '--app-bar-headline': headline,
    '--app-bar-leaves': `calc(${height} - ${COLLAPSED_IN_CSS})`,
    insetBlockStart: 'var(--app-bar-top, calc(-1 * var(--app-bar-leaves)))',
  }),
  // The top bar's height, which nothing in it can stretch, since none of it
  // is laid out in the first row alone: its two lines, or the tallest slot
  // where that is taller, once it is measured.
  row: (lines: string) => ({
    '--app-bar-row': `max(${COLLAPSED_IN_CSS}, ${lines}, var(--app-bar-slots, 0px))`,
  }),
})

// The lines of the top bar's text.
const ROW_LINES = {
  headline: typography.tSectionLineHeight,
  withSubtitle: `calc(${typography.tSectionLineHeight} + ${spacing.kanso2xs} + ${typography.tBodySmallLineHeight})`,
} as const

const HEADLINE_TYPE = {
  lg: type.display,
  md: type.headline,
  sm: type.section,
} as const

// The headline is the page's title in Material Design's model, so it is the
// page's <h1> unless the call site says otherwise. `headingLevel` is what says
// otherwise, and a bar drawn beside another bar — one per pane in a
// `ListDetail` or a `SupportingPane` — or under a page heading of its own
// should lower it.
//
// Built here rather than kept as a constant per level: `headline` becomes the
// heading's children, so a call site cannot demote the heading by passing one
// of its own. `headline={<h2>…</h2>}` renders an h2 inside the h1 — two
// headings where one was wanted, which React does not warn about.
//
// The level is looked up rather than interpolated into a tag name. `h7` is a
// custom element as far as React is concerned, so it renders without a word
// said and leaves the outline worse than the default would have. The prop's
// type is the six levels, and a value outside them from a call site the type
// does not reach — `NaN`, which rounded and clamped to no element at all and
// took the headline out of the outline — falls back to the default h1.
// Disclosure's own `headingLevel` hands the number to React Aria, which is
// why that one needs no equivalent.
const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const

function heading(level: number) {
  const known = Number.isInteger(level) && level >= 1 && level <= 6
  return known ? HEADINGS[level - 1] : HEADINGS[0]
}

// The kicker is a `<div>` rather than a paragraph, so the collapse motion,
// which finds the subtitle as the text's paragraph, never takes it for one
// — see LINES.

// Height is the one value the call site does not choose, and it depends on two
// props at once, so it is a function style rather than one key per
// combination. StyleX writes it to a custom property inline, the same
// mechanism Feed uses for its cell minimum.
//
// The row takes it too, and that is for the collapse's motion. The bar's
// height is animated, and a row that only stretched to it would be laid out
// at every height the bar passed through: the second row is the room the bar
// has beyond the strip, so its text would ride up and down with the bar
// rather than holding the place the animation moves it to. With the minimum
// of its own, the row is laid out once, at the height the bar is heading for,
// and the bar clips it until it gets there.
const heightStyles = stylex.create({
  root: (minBlockSize: string) => ({ minBlockSize }),
})

// The row's measure and inset both come from the call site, so both are
// function styles too. Each edge is worked out on its own: where it holds a
// slot the row stops short of the inset by GLYPH_INSET, so the glyph rather
// than its target is what sits at the inset, and where it holds none the
// headline itself starts there. Clamped at zero, since an inset smaller than
// a glyph's own room would otherwise ask for a negative padding, which CSS
// throws away whole.
//
// The tracks are a function style for two other reasons: the strip is the
// small bar's height, which is the hook's constant, and the compiler cannot
// read a constant out of another module — see FORCED_COLORS; and a centred
// bar's columns depend on the inset — see `centredColumns`.
const rowStyles = stylex.create({
  root: (start: string, end: string, maxInlineSize: string) => ({
    maxInlineSize,
    paddingInlineEnd: end,
    paddingInlineStart: start,
  }),
  tracks: (gridTemplateColumns: string, gridTemplateRows: string) => ({
    gridTemplateColumns,
    gridTemplateRows,
  }),
})

// A bar's columns with its text at the start: the slots at their own widths
// and the text taking what they leave.
const START_COLUMNS = 'auto minmax(0, 1fr) auto'

// The same with a button that gives up its label at the end, whose column is
// as wide as the slot without it — see `labelled`.
const LABELLED_COLUMN = 'var(--app-bar-end, auto)'
const LABELLED_COLUMNS = `auto minmax(0, 1fr) ${LABELLED_COLUMN}`

// The text in the second row runs under the slots as well as between them, so
// it puts back what the row's padding held off an edge for a slot's glyph, and
// the headline starts on the inset again. A function style for the reason the
// row's padding is one.
const textStyles = stylex.create({
  inset: (start: string, end: string) => ({
    paddingInlineEnd: end,
    paddingInlineStart: start,
  }),
})

type AppBarProps = {
  /**
   * Where the text sits. `center` is deprecated — Kanso's bars start their
   * text at the start — and keeps working, saying so once in development. It
   * centres
   * the text on the bar rather than between the slots, so a bar with a
   * leading icon and no actions still has its headline in the middle. The
   * text moves off the middle only as far as a slot wider than the other
   * needs, rather than running under it. Beside the slots, which is `sm` and
   * a collapsed flexible bar, each line of centred text takes one line and
   * is cut short with an ellipsis rather than wrapping.
   * @default 'start'
   */
  align?: 'center' | 'start'
  /**
   * Holds a phone bar's page head in one state. Left out, a `pinned` bar
   * follows the scroll by itself, which is the way to use one: the page
   * carries the page head away, the headline shrinks into the 56px top bar as
   * it goes, and it comes back as the page returns to its top. Nothing has to
   * be wired, whichever element scrolls.
   *
   * `true` holds the bar collapsed: the headline moves up beside the slots in
   * `t-section` and the bar shrinks to 56px, with an animation of its own. A
   * kicker goes, and fades back in on expanding. `false` holds it expanded,
   * so a pinned `lg` costs 162px of the viewport for as long as the page is
   * open.
   *
   * It is for a bar beside the element that scrolls rather than inside it,
   * where `useAppBarScroll` gives the value, or for an app with a rule of its
   * own. Changing it changes the bar's height and so the page's, so a bar
   * inside its scroller should follow instead: a page that shortens as its
   * bar collapses moves the content, and may no longer reach the offset that
   * collapsed it.
   *
   * Ignored on `sm` and on the web bar, which are already one row.
   */
  collapsed?: boolean
  /**
   * What the top bar shows in place of `headline` once a bar that follows the
   * scroll has collapsed. The top bar has one line and cuts it at its end, so
   * a headline that holds a figure can give the figure alone here. Left out,
   * the top bar shows `headline`.
   *
   * A screen reader still finds one heading, named by the whole `headline`,
   * wherever the page is scrolled. This is hidden from it and takes neither
   * the pointer nor the keyboard, so give it words rather than a link.
   *
   * It is set smaller where the room between the slots is too narrow for it,
   * down to the library's smallest type, 11px. Where it does not fit even
   * then, the top bar shows `headline` instead, cut at its end, since a figure
   * cut short reads as another figure; it comes back once there is room. So a
   * wide button beside the bar's icon buttons can leave a narrow pane without
   * it, unless the button gives up its label there — see `collapsesLabel` in
   * `Button`. A centred bar never sets it smaller or swaps it.
   *
   * An element given here is mounted once and keeps its state through a swap.
   * A page rendered on a server shows `headline` until its code runs.
   *
   * Only a bar that follows the scroll has it: `sm`, the web bar, a bar held
   * by `collapsed` and one without a `headline` ignore it.
   */
  collapsedHeadline?: ReactNode
  /**
   * Where the bar's content starts on each edge: the headline where nothing
   * comes before it, and the leading icon's glyph where something does, with
   * the headline after the icon button's target. The trailing edge is the
   * same mirrored. Any length works, `0` included, for a bar drawn flush.
   *
   * The default is Kanso's page margin, 16px on a phone and 24px on the web
   * bar, so a bar and the page beneath line up without either being told
   * about the other. Set it to the page's gutter where that differs.
   * @default 16px, or 24px when `variant` is `web`
   */
  contentInset?: string
  /**
   * How wide the bar's contents may run before they stop growing, with the
   * row centred in whatever is left. The bar's own paper still paints edge
   * to edge.
   *
   * This is what lines a full-bleed bar up with a page whose content sits in
   * a measure: give it the page's measure, and `contentInset` the page's
   * gutter. Unset, the row is as wide as the bar.
   */
  contentMaxInlineSize?: string
  /**
   * Where the headline sits in the page's outline, as one of the six heading
   * levels. A screen reader moves between headings, so a bar drawn beside
   * another bar, or under a page heading of its own, should lower it. A value
   * outside the six that reaches it untyped falls back to 1.
   *
   * A phone bar's headline is the page's title, and its `h1` by default. A
   * web bar's names the product rather than the page, whose title is the
   * page's own `h1` in Kanso's page head, so there the headline is plain text
   * unless a level is given.
   * @default 1 on a phone, none on the web
   */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6
  /**
   * The page's title. Wraps rather than truncating, and grows the bar with
   * it, except beside the slots of a centred bar, where it takes one line and
   * is cut short with an ellipsis — see `align`.
   *
   * In a `pinned` bar that follows the scroll it travels to the top bar as the
   * page scrolls, shrinking on its way. It fades into the top bar in place
   * where that shows a `collapsedHeadline`, for a reader who has asked for less
   * motion, and in a browser without scroll-driven animations.
   *
   * Such a bar draws the headline and the
   * subtitle twice: in the page head, as the heading, and after it as the one
   * line the top bar shows, which is `inert` and hidden from a screen reader.
   * `collapsedHeadline` gives that line shorter words where they fit.
   * An element given here is mounted in both, so it should hold no state of
   * its own, and an `id` or a `ref` on it belongs on the bar or the page
   * instead. A test should look for the heading by its role, since its text
   * is found twice.
   */
  headline?: ReactNode
  /**
   * Kanso's date line over the headline in a phone's `md` and `lg`, in
   * `t-label` and `ink-muted`: the date, or where the screen sits — the
   * parent a detail screen opened from, say, which it may hold as a link back
   * there. Makes the bar taller by its line, and goes as the bar collapses,
   * leaving the headline and any subtitle. `sm` and the web bar draw none.
   */
  kicker?: ReactNode
  /**
   * On a phone, the signed-in person's avatar in an icon button, or Back on a
   * page below a destination; on the web, usually nothing, with the product
   * named in `headline`. Sits before the text, in `ink`.
   */
  leading?: ReactNode
  /**
   * Holds the bar at the top of its scroll container while the content
   * scrolls beneath it, and keeps it painted over that content. The bar
   * still needs a scrolling ancestor to stick inside: the window, or an
   * element with its own overflow.
   *
   * A pinned `md` or `lg` follows that scroll until only its top bar is left
   * — see `collapsed`. The slots stay on screen, the content stays right
   * under the bar, and a finger that lets go part-way is settled to the
   * nearer end. The top bar then covers the first 56px of what scrolls, so
   * give the scroller `scroll-padding-block-start: 56px`: without it an
   * anchor, or focus moving back up the page, lands under the bar. The value
   * is the top bar's height, so add the bar's own padding where it has one,
   * as for a notch, and raise it with the text: at twice the size a top bar
   * with a subtitle is 98px tall.
   *
   * The keyboard's focus on a link in the page head opens the bar where the
   * page stands, until the reader scrolls. Focus an app gives the headline
   * does not.
   *
   * Nothing between the bar and its scroller may be only as tall as the bar,
   * since a sticky element never leaves its parent.
   * @default false
   */
  pinned?: boolean
  /**
   * Whether the content beneath has been scrolled, which draws the web bar's
   * `divider` hairline under a phone bar. The web bar always has it.
   *
   * Controlled, with no listener of its own: only the app knows which element
   * scrolls, and a bar that watched the window would be wrong inside every
   * pane and dialog that scrolls independently.
   *
   * A bar following the scroll draws its divider itself as it finishes
   * collapsing, and ignores this.
   * @default false
   */
  scrolled?: boolean
  /**
   * A web bar's search, usually a SearchField, centred between the start and
   * the end in a `search` landmark. Kanso's phone bar has a Search icon
   * button among its actions instead, so a phone bar draws none.
   */
  search?: ReactNode
  /**
   * A phone bar's page head, as steps of the library's size scale. `sm` is
   * Kanso's 56px top bar alone; `md` and `lg` add the page head under it,
   * the headline in `t-headline` and `t-display`, which hugs its text. A
   * kicker adds its line to `md` and `lg`. The web bar is one row at every
   * size.
   * @default 'sm'
   */
  size?: 'lg' | 'md' | 'sm'
  /** A second line under the headline, in `t-body-small` and `ink-muted`. */
  subtitle?: ReactNode
  /**
   * Actions, at the far end: icon buttons, and on the web Kanso's one Add
   * button before them. A `Button` with an `icon` and `collapsesLabel` is that
   * icon alone while the bar is collapsed, and has its label again as it opens.
   */
  trailing?: ReactNode
  /**
   * Kanso's phone top bar, 56px with no divider, or its web app bar, 64px
   * with a `divider` below and a `search` slot in the middle.
   * Kanso draws the web bar from 840px; narrower, in a split view or zoomed
   * in, its search shrinks before the headline does.
   * @default 'phone'
   */
  variant?: 'phone' | 'web'
} & Omit<RenderComponentProps<'header'>, 'children'>

// The text block's two lines the collapse moves: the headline, and the
// subtitle beside it. Each is drawn as one kind of element, and the kicker
// over them, which collapsing removes rather than moves, is neither.
const LINES = [':scope > :is(h1, h2, h3, h4, h5, h6)', ':scope > p'] as const

// The kicker, the text block's one `<div>` — see KICKER.
const KICKER_LINE = ':scope > div'

/**
 * What collapsing moves, and so what its animation runs between: the bar's
 * height, and each of the text's lines, in the order LINES gives them, with
 * `null` for a line the bar does not draw.
 */
type Geometry = { height: number; lines: (Line | null)[] }

/**
 * Where one of the text's lines is drawn: the point its glyphs hang from,
 * measured from the bar's own corner, and its type size. The point is the
 * top of the line's first glyphs, on the edge the text hangs from.
 */
type Line = { size: number; x: number; y: number }

/**
 * Kanso's app bar: the strip at the top of every screen. On a phone it is the
 * top bar, with the page head under it; on the web it holds the product,
 * search and the actions.
 *
 * ```tsx
 * <AppBar headline="Headline" kicker="Supporting line" leading={back} size="md" trailing={actions} />
 * <AppBar headline="Headline" search={<SearchField label="Search" />} trailing={actions} variant="web" />
 * ```
 *
 * On a phone, `sm` is the 56px top bar alone, and `md` and `lg` add Kanso's
 * page head under it: the date line, the headline in `t-headline` or
 * `t-display`, and a subtitle, growing to fit a headline that wraps. The web
 * bar is one 64px row with a divider below it.
 *
 * It paints its own `paper`, unlike the layout components, because
 * separating itself from the content beneath is the job.
 *
 * Give `md` or `lg` `pinned` inside whatever scrolls and it follows the page:
 *
 * ```tsx
 * <AppBar headline="Headline" pinned size="md" trailing={actions} />
 * ```
 *
 * Its top bar cuts a long headline to one line, or shows a
 * `collapsedHeadline` in its place.
 */
function AppBar({
  align = 'start',
  collapsed,
  collapsedHeadline,
  contentInset: insetProp,
  contentMaxInlineSize = 'none',
  headingLevel,
  headline,
  kicker,
  leading,
  pinned = false,
  render,
  scrolled = false,
  search,
  size: sizeProp = 'sm',
  subtitle,
  trailing,
  variant = 'phone',
  ...props
}: AppBarProps) {
  if (align === 'center') {
    warnDeprecated(
      'AppBar',
      'align="center"',
      "leave `align` out: Kanso's bars start their text at the start",
    )
  }
  const web = variant === 'web'
  // The web bar is one row at every size.
  const size = web ? 'sm' : sizeProp
  const contentInset = insetProp ?? (web ? spacing.kanso2xl : spacing.kansoLg)
  const strip = web ? WEB_HEIGHT : COLLAPSED_HEIGHT
  const searches = web && hasContent(search)
  // `sm` is already what a page head collapses to, so collapsing it is a
  // no-op rather than an error. A bar whose size is chosen at the call site
  // from a breakpoint would otherwise have to guard the prop as well.
  const collapse = collapsed === true && size !== 'sm'
  // A pinned page head whose state nothing holds follows its scroller.
  // So does one whose `useAppBarScroll` has not collapsed it: from the hook,
  // `false` may only say that nothing has scrolled yet.
  const fromHook = useIsHookRef(props.ref)
  const follows =
    pinned &&
    size !== 'sm' &&
    (collapsed === undefined || (!collapsed && fromHook))
  // The flexible bars at their full height are the only state with a second
  // row. Collapsed, they are the small bar.
  const below = size !== 'sm' && !collapse
  // The kicker is drawn by the flexible bars at their full height alone, and
  // adds its line to that height.
  const showsKicker = below && hasContent(kicker)
  const textHeight = hasContent(subtitle)
    ? HEIGHTS[size].withSubtitle
    : HEIGHTS[size].plain
  const expandedHeight = showsKicker
    ? `calc(${textHeight} + ${typography.tLabelLineHeight} + ${spacing.kanso2xs})`
    : textHeight
  const height = web ? WEB_HEIGHT : collapse ? COLLAPSED_HEIGHT : expandedHeight
  const hasLeading = hasContent(leading)
  const hasTrailing = hasContent(trailing)
  // A centred bar pads both edges as one holding a slot would, so the row
  // is the same either side of the middle — see `centredColumns`.
  const centred = align === 'center'
  const hasSlot = hasLeading || hasTrailing
  // A search row pads both edges alike too, so its two ends are measured
  // from the same place and the search is centred on the bar; the start
  // group puts back what that held off for a slot it does not have.
  const padsForStart = centred || searches ? hasSlot : hasLeading
  const padsForEnd = centred || searches ? hasSlot : hasTrailing
  // Each line of a centred bar's text takes one beside the slots — see the
  // header.
  const oneLine = (centred && !below) || web
  const textRef = useCollapseMotion(collapse, align)
  const copyRef = useRef<HTMLDivElement>(null)
  const spareRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const refitRef = useRef<(() => void) | null>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  const startRef = useRef<HTMLDivElement>(null)
  const hasHeadline = hasContent(headline)
  const hasSubtitle = hasContent(subtitle)
  const shortens = hasContent(collapsedHeadline)
  // Whether the headline may travel to the top bar, which shows its own words
  // there. A centred bar's text has no edge the two ends share.
  const mayTravel = follows && hasHeadline && !shortens && !centred
  const { isDrawn, isPast, isTight, moves, onPass, register, some, travels } =
    useButtonLabels({
      collapses: size !== 'sm' && hasTrailing,
      endRef,
      refitRef,
      rowRef,
      startRef,
    })
  const { held, rests } = useFollowedScroll({
    copyRef,
    follows,
    headRef: textRef,
    onPass,
    travels: mayTravel,
  })
  // Whether the page head is drawn whole, whatever its fades say.
  const isWhole = held || rests
  // Whether the buttons are their icons alone: a bar held open for the keyboard
  // shows whole, their labels included.
  const isCollapsed =
    some && (collapse || isTight || (follows && isPast && !held))
  const labels = useMemo(
    () => ({
      isCollapsed,
      isMeasured: some,
      Label: CollapsingLabel,
      moves,
      name: nameButton,
      register,
      styles: collapsingStyles,
    }),
    [isCollapsed, moves, register, some],
  )
  // The top bar's text, clear for as long as a label may be over it.
  const uncovered =
    some &&
    isDrawn &&
    (isCollapsed
      ? [labelled.arrives, !moves && labelled.still]
      : labelled.waits)
  // The headline stands in for that title until it is drawn.
  const isTitleThere = useTitleArrival({
    copyRef,
    isComing: some && isDrawn && isCollapsed,
  })
  const standsIn = travels && some && isDrawn && !isTitleThere
  // Held to the room between the slots — see `short`. A centred bar's text is
  // as wide as its words rather than that room, so it has nothing to go by.
  const fits = follows && hasHeadline && shortens && !centred
  const isTooWide = useFigureRoom({
    blockRef: copyRef,
    fits,
    refitRef,
    spareRef,
  })
  const showsShort = shortens && !isTooWide

  // How a following bar's own lines fade as the top bar covers them.
  const large = size === 'lg' ? 'lg' : 'md'
  const change = handover[large]
  const leaving = follows && [
    followed.fade,
    followed.line,
    isWhole && followed.heldLine,
  ]

  // And how the lines of the top bar's copy come in.
  const arriving = [
    followed.fade,
    followed.copyLine,
    isWhole && followed.heldCopyLine,
  ]

  return useRender({
    defaultTagName: 'header',
    props: {
      ...props,
      ...(follows && { [FOLLOWS_SCROLL]: '' }),
      children: (
        <div
          {...stylex.props(
            styles.row,
            rowStyles.root(
              edgePadding(contentInset, padsForStart),
              edgePadding(contentInset, padsForEnd),
              contentMaxInlineSize,
            ),
            rowStyles.tracks(
              searches
                ? WEB_SEARCH_COLUMNS
                : centred
                  ? centredColumns(
                      contentInset,
                      hasLeading,
                      hasTrailing,
                      some ? LABELLED_COLUMN : 'auto',
                    )
                  : some
                    ? LABELLED_COLUMNS
                    : START_COLUMNS,
              follows
                ? 'var(--app-bar-row) 1fr'
                : below
                  ? `minmax(${COLLAPSED_HEIGHT}, auto) 1fr`
                  : `minmax(${strip}, auto)`,
            ),
            heightStyles.root(height),
            below && twoRows.areas,
            searches && webRow.areas,
            follows && followed.row,
            follows &&
              followStyles.row(
                hasSubtitle ? ROW_LINES.withSubtitle : ROW_LINES.headline,
              ),
          )}
          ref={rowRef}
        >
          {withStart(
            searches,
            glyphRoom(contentInset, hasSlot && !hasLeading),
            <>
              {!hasLeading ? null : (
                <div
                  {...stylex.props(
                    styles.slot,
                    styles.leading,
                    follows && followed.top,
                    follows && followed.leading,
                  )}
                  ref={startRef}
                >
                  {leading}
                </div>
              )}
              <div
                {...stylex.props(
                  styles.text,
                  below && styles.textBelow,
                  mayTravel && travelling.head,
                  below &&
                    textStyles.inset(
                      glyphRoom(contentInset, padsForStart),
                      glyphRoom(contentInset, padsForEnd),
                    ),
                  align === 'center' && styles.textCenter,
                )}
                ref={textRef}
              >
                {!showsKicker ? null : (
                  <div
                    {...stylex.props(
                      type.line,
                      type.kicker,
                      follows && followed.fade,
                      follows && followed.kicker,
                      follows && isWhole && followed.heldLine,
                    )}
                  >
                    {kicker}
                  </div>
                )}
                {!hasHeadline
                  ? null
                  : createElement(
                      headingLevel === undefined && web
                        ? 'p'
                        : heading(headingLevel ?? 1),
                      stylex.props(
                        type.line,
                        HEADLINE_TYPE[collapse ? 'sm' : size],
                        oneLine && styles.textOneLine,
                        leaving,
                        follows && change,
                        mayTravel && [
                          travelling.headline,
                          headlineLeaves[large],
                          standsIn && travelling.stays,
                          isWhole && followed.heldTravel,
                        ],
                      ),
                      headline,
                    )}
                {!hasSubtitle ? null : (
                  <p
                    {...stylex.props(
                      type.line,
                      type.subtitle,
                      oneLine && styles.textOneLine,
                      leaving,
                      follows && (mayTravel ? subtitleLeaves[large] : change),
                    )}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
              {/* The headline again, as the top bar shows it. The page head's
                  own is the heading at every offset, so this one is out of a
                  screen reader's way, and of find-in-page's. It comes second,
                  so that an `id` in the headline finds the heading's. */}
              {!follows ? null : (
                <div
                  {...stylex.props(
                    styles.text,
                    centred && styles.textCenter,
                    followed.top,
                    followed.copy,
                    uncovered,
                  )}
                  aria-hidden="true"
                  inert
                  ref={copyRef}
                >
                  {/* The short headline has one key wherever it is, so that a
                      swap moves it: mounted again, one that counts up to its
                      figure would start over, fit, and be swapped for ever. */}
                  {!hasHeadline ? null : (
                    <div
                      {...stylex.props(
                        type.line,
                        type.section,
                        fits && short.headline,
                        styles.textOneLine,
                        arriving,
                        mayTravel ? titleArrives[large] : change,
                        standsIn && followed.heldCopyLine,
                      )}
                      key={showsShort ? 'short' : 'headline'}
                    >
                      {showsShort ? collapsedHeadline : headline}
                    </div>
                  )}
                  {!hasSubtitle ? null : (
                    <div
                      {...stylex.props(
                        type.line,
                        type.subtitle,
                        fits && short.subtitle,
                        styles.textOneLine,
                        arriving,
                        mayTravel ? subtitleArrives[large] : change,
                      )}
                    >
                      {subtitle}
                    </div>
                  )}
                  {!isTooWide ? null : (
                    <div
                      {...stylex.props(
                        type.line,
                        type.section,
                        styles.textOneLine,
                        short.headline,
                        short.spare,
                      )}
                      key="short"
                      ref={spareRef}
                    >
                      {collapsedHeadline}
                    </div>
                  )}
                </div>
              )}
            </>,
          )}
          {!searches ? null : (
            // The role spelled out as well as implied by the element, which
            // browsers before Safari 17 and Firefox 118 do not map.
            // oxlint-disable-next-line jsx-a11y/no-redundant-roles
            <search role="search" {...stylex.props(styles.search)}>
              {search}
            </search>
          )}
          {!hasTrailing ? null : (
            <div
              {...stylex.props(
                styles.slot,
                styles.trailing,
                follows && followed.top,
                follows && followed.trailing,
                some &&
                  (follows ? labelled.trailingFollowed : labelled.trailing),
                standsIn && isCollapsed && travelling.slot,
              )}
              ref={endRef}
            >
              <ButtonLabelsContext value={labels}>
                {trailing}
              </ButtonLabelsContext>
            </div>
          )}
        </div>
      ),
      ...mergeStyles(
        stylex.props(
          styles.root,
          heightStyles.root(height),
          (web || (scrolled && !follows)) && styles.ruled,
          pinned && styles.pinned,
          follows && followed.root,
          follows &&
            followStyles.root(
              height,
              showsKicker
                ? `calc(${spacing.kansoSm} + ${typography.tLabelLineHeight} + ${spacing.kanso2xs})`
                : spacing.kansoSm,
            ),
          mayTravel && travelling.root,
          follows && held && followed.heldRoot,
          follows && rests && followed.restingRoot,
        ),
        props,
      ),
    },
    render,
  })
}

/**
 * A centred bar's columns: the text in the middle at its own width, and a
 * column either side sharing what it leaves equally, so the text is centred
 * on the row. A side column is never narrower than its slot, which is what
 * moves the text off the middle when a slot is wider than the other side's
 * share, and never as far as overlapping it.
 *
 * The row pads both edges for a slot, so the two sides match, and an edge
 * with no slot puts back what that padding held off for a glyph as its
 * column's least width. A headline long enough to reach that edge stops on
 * the inset, as it does at the start.
 *
 * `end` is the least width of a trailing slot's column.
 */
function centredColumns(
  contentInset: string,
  hasLeading: boolean,
  hasTrailing: boolean,
  end: string,
) {
  const room = glyphRoom(contentInset, hasLeading || hasTrailing)
  const side = (hasSlot: boolean, least: string) =>
    `minmax(${hasSlot ? least : room}, 1fr)`
  return `${side(hasLeading, 'auto')} auto ${side(hasTrailing, end)}`
}

/**
 * Where an animation still under way has the bar and the text drawn: the
 * height it holds the bar at, and each line where its transform has taken it
 * and at the size its scale has reached. A line scales about the point it
 * hangs from, so the transform's translation is how far that point has moved.
 */
function drawnAt(
  bar: HTMLElement,
  text: HTMLElement,
  settled: Geometry,
): Geometry {
  return {
    height: bar.getBoundingClientRect().height,
    lines: LINES.map((selector, index) => {
      const line = settled.lines[index]
      const element = text.querySelector(selector)
      if (line === null || element === null) {
        return null
      }
      const moved = matrixOf(element)
      return {
        size: line.size * moved.a,
        x: line.x + moved.e,
        y: line.y + moved.f,
      }
    }),
  }
}

/** The row's padding on one edge, for the inset the call site gave. */
function edgePadding(contentInset: string, hasSlot: boolean) {
  const inset = withUnit(contentInset)
  return hasSlot ? `max(0px, ${inset} - ${GLYPH_INSET})` : inset
}

/**
 * Where the bar and each of the text's lines are drawn. A line's point is on
 * the edge its text hangs from: the middle when it is centred, and the start
 * edge otherwise, which is the right edge in a right-to-left page. Each line
 * is as wide as the text block, so that edge is its box's.
 */
function geometryOf(
  bar: HTMLElement,
  text: HTMLElement,
  align: 'center' | 'start',
): Geometry {
  const frame = bar.getBoundingClientRect()
  return {
    height: frame.height,
    lines: LINES.map((selector) => {
      const element = text.querySelector(selector)
      if (element === null) {
        return null
      }
      const box = element.getBoundingClientRect()
      const edge =
        align === 'center'
          ? (box.left + box.right) / 2
          : isRightToLeft(element)
            ? box.right
            : box.left
      return {
        size: Number.parseFloat(getComputedStyle(element).fontSize),
        x: edge - frame.left,
        y: glyphTopOf(element) - frame.top,
      }
    }),
  }
}

/**
 * What the row's padding held back on one edge for a slot's glyph, which the
 * text in the second row puts back: the inset less `edgePadding`, so the
 * smaller of the inset and GLYPH_INSET.
 */
function glyphRoom(contentInset: string, hasSlot: boolean) {
  return hasSlot ? `min(${withUnit(contentInset)}, ${GLYPH_INSET})` : '0px'
}

/**
 * Where an element's first glyphs start, which is below its box's top by
 * half its line's leading. The leading is a share of the line height, and
 * the two roles a line moves between do not keep line height and type size
 * in one ratio, so a line scaled by its type size from its box's corner
 * starts its glyphs off where they were drawn: about a pixel, for a large
 * bar's headline.
 */
function glyphTopOf(element: Element) {
  const range = document.createRange()
  range.selectNodeContents(element)
  const first = range.getClientRects().item(0)
  return first === null ? element.getBoundingClientRect().top : first.top
}

/** Whether the text runs right to left, which decides the edge it hangs from. */
function isRightToLeft(element: Element) {
  return getComputedStyle(element).direction === 'rtl'
}

/** The transform an element is drawn with, `none` reading as no change. */
function matrixOf(element: Element) {
  return new DOMMatrixReadOnly(getComputedStyle(element).transform)
}

/** Puts a button that has given up its label in a tooltip with its name. */
function nameButton(button: ReactElement, label: ReactNode) {
  return (
    <ReasonTooltip isName label={label}>
      {button}
    </ReasonTooltip>
  )
}

/**
 * The point a line scales about, in its own box: the top of its glyphs, on
 * the edge its text hangs from.
 */
function originOf(element: Element, align: 'center' | 'start') {
  const edge =
    align === 'center' ? 'center' : isRightToLeft(element) ? 'right' : 'left'
  const glyphs = glyphTopOf(element) - element.getBoundingClientRect().top
  return `${edge} ${glyphs}px`
}

/**
 * Read when the bar changes state rather than once at mount, so a reader who
 * changes the setting is answered by the next collapse.
 */
function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Animates a flexible bar between its two states, and returns the ref for the
 * text block whose lines it moves.
 *
 * Collapsing changes the bar's layout rather than a value — the text leaves
 * the second row for the strip, both lines take the small bar's type roles,
 * and the bar's height drops from a minimum to whatever its content takes —
 * so there is nothing for a CSS transition to interpolate. This plays it the
 * other way round: the change has already been laid out when the effect runs,
 * so the bar is animated from the height it had to the one it has, and each
 * line from where and how large it was drawn to where and how large it is,
 * by a transform that starts at the difference and ends at none. A line
 * scales about the point its glyphs hang from, which is what lands its first
 * frame on the glyphs it replaces — see glyphTopOf. A scale rather than a
 * transition of the type itself, which would lay the text out again on every
 * frame and move it away from the place it was measured at. Each line moves
 * on its own rather than with the block, since the subtitle starts under the
 * headline's line, whose height changes with its role. The slots need
 * nothing: they are in the strip in both states.
 *
 * The bar's height is animated through `min-block-size` as well as its
 * height, since the minimum would otherwise hold an expanding bar at its new
 * height from the first frame, and it is clipped while it moves, since an
 * expanding bar's second row is laid out at full height from the start.
 *
 * Where the text was is measured after every commit that leaves the state
 * alone, so it is current when the state does change, and again whenever the
 * bar or its text changes size or a font finishes loading in between: the
 * window narrowing until the headline wraps, the stylesheet arriving after the
 * first frame, a web font replacing its fallback. None of those renders, so
 * a measure taken only at a commit left the next collapse starting from a bar
 * that was no longer drawn: a large bar first laid out without its stylesheet
 * began its collapse 28px taller than it stood. A change that lands
 * while the last one is still moving starts from where the bar and the text
 * are drawn at that moment, read off the running animations, so reversing
 * mid-way turns round rather than jumping to the end first.
 *
 * Its timing is the root's `background-image` transition's, the `medium1`
 * duration and the emphasized curve, so the fill and the height move as one.
 * Those come from tokens/values rather than the theme, since `animate()`
 * throws on a var(), and the motion is skipped under reduced motion, as the
 * root's transition is.
 */
function useCollapseMotion(collapse: boolean, align: 'center' | 'start') {
  const textRef = useRef<HTMLDivElement>(null)
  const settled = useRef<Geometry | null>(null)
  const collapsedBefore = useRef(collapse)
  const animations = useRef<Animation[]>([])

  useLayoutEffect(() => {
    const text = textRef.current
    const bar = text?.parentElement?.parentElement
    if (text == null || bar == null) {
      return
    }
    const moving = animations.current.some(
      (animation) => animation.playState === 'running',
    )
    if (collapsedBefore.current === collapse) {
      if (!moving) {
        settled.current = geometryOf(bar, text, align)
      }
      return
    }
    collapsedBefore.current = collapse

    const last = settled.current
    const from = moving && last !== null ? drawnAt(bar, text, last) : last
    for (const animation of animations.current) {
      animation.cancel()
    }
    animations.current = []
    const to = geometryOf(bar, text, align)
    settled.current = to
    if (from === null || prefersReducedMotion()) {
      return
    }

    const timing = {
      duration: motionDurationMs.medium1,
      easing: motionEasing.emphasized,
    }
    const heights = [`${from.height}px`, `${to.height}px`]
    animations.current = [
      bar.animate(
        {
          blockSize: heights,
          clipPath: ['inset(0)', 'inset(0)'],
          minBlockSize: heights,
        },
        timing,
      ),
    ]
    for (const [index, selector] of LINES.entries()) {
      const element = text.querySelector(selector)
      const was = from.lines[index]
      const is = to.lines[index]
      if (element === null || was == null || is == null || is.size === 0) {
        continue
      }
      const origin = originOf(element, align)
      animations.current.push(
        element.animate(
          {
            transform: [
              `translate(${was.x - is.x}px, ${was.y - is.y}px) scale(${was.size / is.size})`,
              'none',
            ],
            transformOrigin: [origin, origin],
          },
          timing,
        ),
      )
    }
    // The kicker is drawn only by the expanded bar, so expanding is when it
    // arrives. It is laid out at once where it ends, which is below the edge
    // of a bar that has only begun to grow, so it fades in over the second
    // half of the motion, once the bar has room for it, rather than showing
    // part of its line at the bar's edge. Collapsing removes it at once, and
    // the headline is measured where it was drawn, beside it, so it does not
    // move for it.
    const kicker = collapse ? null : text.querySelector(KICKER_LINE)
    if (kicker !== null) {
      animations.current.push(
        kicker.animate(
          [
            { opacity: 0 },
            { easing: motionEasing.emphasized, offset: 0.5, opacity: 0 },
            { opacity: 1 },
          ],
          // In time with the bar, eased over its own half rather than over
          // the whole, so it is still hidden halfway.
          { duration: timing.duration, easing: 'linear' },
        ),
      )
    }
  })

  useEffect(() => {
    const text = textRef.current
    const bar = text?.parentElement?.parentElement
    if (text == null || bar == null) {
      return undefined
    }
    const remeasure = () => {
      const moving = animations.current.some(
        (animation) => animation.playState === 'running',
      )
      if (!moving) {
        settled.current = geometryOf(bar, text, align)
      }
    }
    const resize = new ResizeObserver(remeasure)
    resize.observe(bar)
    resize.observe(text)
    document.fonts.addEventListener('loadingdone', remeasure)
    return () => {
      resize.disconnect()
      document.fonts.removeEventListener('loadingdone', remeasure)
    }
  }, [align])

  return textRef
}

/**
 * The web bar's leading slot and text, held together in the first of its
 * three columns when it draws a search — see `webRow`. Every other bar lays
 * them out as columns of their own, and draws them as they are.
 */
function withStart(
  searches: boolean,
  inset: string,
  children: ReactNode,
): ReactNode {
  return !searches ? (
    children
  ) : (
    <div {...stylex.props(webRow.start, webRow.startInset(inset))}>
      {children}
    </div>
  )
}

/**
 * The inset as a length CSS arithmetic accepts. A bare `0` is the one length
 * CSS takes without a unit, and the one it rejects inside `max()` and `min()`,
 * where it reads as a number.
 */
function withUnit(contentInset: string) {
  return contentInset.trim() === '0' ? '0px' : contentInset
}

export type { AppBarProps }

export default AppBar
