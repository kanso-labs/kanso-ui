'use client'

import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { createElement, useEffect, useLayoutEffect, useRef } from 'react'

import type { RenderComponentProps } from '../../render/useRender'

import { warnDeprecated } from '../../deprecation'
import { COLLAPSED_BLOCK_SIZE } from '../../hooks/useAppBarScroll'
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
// `collapsed` is Material Design's flexible bars' and the library keeps it:
// the page head's text moves up into the top bar, set in `t-section`, and
// the bar shrinks to 56px with the expressive motion below, which reduced
// motion turns off. The slots never move.
//
// Kanso's bars have no fill change on scroll; `scrolled` draws the web bar's
// `divider` under a phone bar instead, and both draw a `CanvasText` edge
// under forced colours, where the hairline is a background.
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
  // own width, ran under the trailing slot and widened the page. Hyphenated
  // in the page's language where it has one, and broken anywhere where it
  // does not.
  text: {
    alignSelf: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kanso2xs,
    gridArea: 'text',
    hyphens: 'auto',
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
    letterSpacing: typography.tDisplayTracking,
    lineHeight: typography.tDisplayLineHeight,
  },
  headline: {
    fontFamily: typography.tHeadlineFont,
    fontSize: typography.tHeadlineSize,
    fontWeight: typography.tHeadlineWeight,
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
    letterSpacing: typography.tSectionTracking,
    lineHeight: typography.tSectionLineHeight,
  },
  subtitle: {
    color: colors.inkMuted,
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
  },
})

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
   * Collapses a phone bar's page head into its top bar, for a bar `pinned`
   * over content that has been scrolled: the headline moves up beside the
   * slots in `t-section` and the bar shrinks to 56px. Without it a pinned
   * `lg` costs 162px of the viewport for as long as the page is open.
   *
   * Controlled, and for the same reason `scrolled` is: only the app knows
   * which element scrolls, and how far into it the bar should have finished
   * collapsing. `useAppBarScroll` derives both from that element's scroll,
   * and is the way to set them unless the app needs a rule of its own.
   *
   * Ignored on `sm` and on the web bar, which are already one row. The
   * headline and the subtitle move up into the row the slots sit in, and the
   * slots never leave that row: they stay where they are while the bar
   * shrinks under them. A kicker goes, and fades back in on expanding.
   *
   * Collapsing hands the page back the height the bar gives up, and a bar
   * whose state is read off the scroll offset can then undo itself in two
   * ways. Both move the offset back under the threshold, so the bar expands,
   * the page regains its height, and the two take turns for as long as the
   * reader stays there.
   *
   * - **Scroll anchoring.** Browsers answer a change in height above the
   *   viewport by moving the offset by the same amount, to keep the content
   *   in place. Give the scroll container `overflow-anchor: none`, which is
   *   also the movement you want: the content follows the bar's bottom edge
   *   up rather than standing still while the bar shrinks behind it.
   * - **The shorter page.** A page that overflows by less than the threshold
   *   plus the height the bar gives back cannot scroll that far once the bar
   *   has collapsed, so the browser pulls the offset back inside it. No
   *   threshold avoids this, since the band moves with it; what does is not
   *   collapsing on such a page, which is the rule `useAppBarScroll` applies.
   * @default false
   */
  collapsed?: boolean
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
   * element with its own overflow. A pinned bar is the one `collapsed` and
   * `scrolled` are for.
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
   * button before them.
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
 * separating itself from the content beneath is the job — which is also why
 * `scrolled` and `collapsed` exist. Neither watches the page: only the app
 * knows which element scrolls, so both are set from its own scroll handler.
 */
function AppBar({
  align = 'start',
  collapsed = false,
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
  const collapse = collapsed && size !== 'sm'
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

  return useRender({
    defaultTagName: 'header',
    props: {
      ...props,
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
                  ? centredColumns(contentInset, hasLeading, hasTrailing)
                  : START_COLUMNS,
              below
                ? `minmax(${COLLAPSED_HEIGHT}, auto) 1fr`
                : `minmax(${strip}, auto)`,
            ),
            heightStyles.root(height),
            below && twoRows.areas,
            searches && webRow.areas,
          )}
        >
          {withStart(
            searches,
            glyphRoom(contentInset, hasSlot && !hasLeading),
            <>
              {!hasLeading ? null : (
                <div {...stylex.props(styles.slot, styles.leading)}>
                  {leading}
                </div>
              )}
              <div
                {...stylex.props(
                  styles.text,
                  below && styles.textBelow,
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
                  <div {...stylex.props(type.line, type.kicker)}>{kicker}</div>
                )}
                {!hasContent(headline)
                  ? null
                  : createElement(
                      headingLevel === undefined && web
                        ? 'p'
                        : heading(headingLevel ?? 1),
                      stylex.props(
                        type.line,
                        HEADLINE_TYPE[collapse ? 'sm' : size],
                        oneLine && styles.textOneLine,
                      ),
                      headline,
                    )}
                {!hasContent(subtitle) ? null : (
                  <p
                    {...stylex.props(
                      type.line,
                      type.subtitle,
                      oneLine && styles.textOneLine,
                    )}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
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
            <div {...stylex.props(styles.slot, styles.trailing)}>
              {trailing}
            </div>
          )}
        </div>
      ),
      ...mergeStyles(
        stylex.props(
          styles.root,
          heightStyles.root(height),
          (web || scrolled) && styles.ruled,
          pinned && styles.pinned,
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
 */
function centredColumns(
  contentInset: string,
  hasLeading: boolean,
  hasTrailing: boolean,
) {
  const room = glyphRoom(contentInset, hasLeading || hasTrailing)
  const side = (hasSlot: boolean) =>
    hasSlot ? 'minmax(auto, 1fr)' : `minmax(${room}, 1fr)`
  return `${side(hasLeading)} auto ${side(hasTrailing)}`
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
