'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  Key,
  TabsProps as RACTabsProps,
  TabListProps,
  TabPanelProps,
  TabPanelsProps,
  TabProps,
  TabRenderProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  SelectionIndicator as RACSelectionIndicator,
  TabPanels as RACTabPanels,
  Tabs as RACTabs,
  Tab,
  TabList,
  TabPanel,
} from 'react-aria-components'

import { warnDeprecated } from '../../deprecation'
import { useEnlargedText } from '../../hooks/useEnlargedText'
import { useScrollEdges } from '../../hooks/useScrollEdges'
import { mergeRefs, refCallback } from '../../render/ref'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStatefulStyles, mergeStyles } from '../../styles/merge'
import { scrollFadeOf } from '../../styles/scroll-fade'
import { stateLayers } from '../../styles/state-layer'
import {
  colors,
  motion,
  radii,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'
import { spacingPx } from '../../tokens/values'
import Badge from '../badge'

// Kanso's tabs, from its Tabs page and the `k-tabs` and `k-tab` classes:
// two to five views of one thing, switched without leaving the page.
//
// The bar is a row of 48px tabs over a `divider` hairline, each as wide as
// its label and 24px from the next, and a bar wider than its room scrolls
// sideways rather than wrapping. A tab's label is 15px in the plain face,
// `ink-muted` at weight 500 at rest and `ink` at weight 600 when selected,
// with a 3px `ink` indicator under it, rounded along its top, lying over the
// hairline. Selection is ink, never the accent, and the weight and the bar
// carry it, so colour is never the only cue.
//
// Hover, focus and press lay the label's colour over the tab at Kanso's 8,
// 10 and 12% — src/styles/state-layer.ts — as every pressable thing in Kanso
// draws them, and an unselected tab's label goes to `ink` while engaged. The
// tab is padded 8px either side so the layer has room round the label, and
// the tabs are 8px apart, which keeps Kanso's 24px between one label and the
// next. Focus is Kanso's ring, 2px of `focus-ring` 2px outside the tab. A bar
// that scrolls clips what overflows it, so it is padded by the ring's reach
// and pulled back out by as much, which leaves every tab where it was and
// every ring whole.
//
// **The indicator slides.** Kanso's page moves it at once; the library keeps
// Material Design's expressive motion, so the indicator slides to the new
// tab over `duration-medium1` on the emphasized easing, and moves at once
// under `prefers-reduced-motion: reduce`. It is React Aria's
// `SelectionIndicator`, a shared element: rendered inside every tab, drawn in
// the selected one, and on a change kept in the old one until it has moved
// to the new one's place. No `SharedElementTransition` is rendered here —
// `Tab` scopes its own, and the primitive throws outside a scope when it is
// put anywhere else.
//
// The indicator follows the label rather than the tab: it is drawn inside a
// span wrapping the label, as tall as the tab so the indicator reaches the
// bar's foot. Which tab carries it comes from React Aria's render state
// rather than a selector, since StyleX cannot target [data-selected] on the
// element it is styling.
//
// Kanso's tabs are a label alone. An icon or a badge is the library's own and
// keeps working: an icon sits before the label at Kanso's 20px, 6px from it,
// and a badge after it, 6px away.
//
// Three forms are kept from the bar this one replaces, none of them on
// Kanso's page. `variant="secondary"` draws exactly the tab above and is
// deprecated, since Kanso has one tab bar. `layout="fixed"` divides the bar
// into equal sections, each label cut at two lines, and is deprecated, since
// Kanso's bar scrolls and never wraps. `orientation="vertical"` stacks the
// tabs with the hairline and the indicator down the bar's inline end.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// How far a tab's focus ring reaches past it: the 2px offset and the 2px
// ring. The bar pads itself by this much where it may scroll, and pulls the
// padding back out with a negative margin.
const RING_REACH = '4px'
const RING_PULL = '-4px'

// The hairline under a horizontal bar, drawn as a background on the bar's
// content box rather than a border, so it lies along the tabs' foot inside
// the ring room and the selected tab's indicator covers it. Decoration: it
// is not a control's boundary, so forced colours may drop it.
const HAIRLINE = `linear-gradient(${colors.divider}, ${colors.divider})`

const styles = stylex.create({
  // A badge after the label, which keeps its size while the label narrows.
  badge: {
    flexShrink: 0,
  },
  // Kanso's 20px icon, as a font size too so an icon drawn in `em` takes it.
  // The tab's own colour is the icon's.
  icon: {
    alignItems: 'center',
    blockSize: sizing.kansoIconMd,
    display: 'inline-flex',
    flexShrink: 0,
    fontSize: sizing.kansoIconMd,
    inlineSize: sizing.kansoIconMd,
    justifyContent: 'center',
  },
  // The selected tab's 3px `ink` bar under its label, rounded along its top,
  // over the hairline.
  //
  // `transitionProperty` is what makes it slide rather than jump, and it is
  // load-bearing in a way nothing here shows: React Aria's shared element
  // snapshots only the properties a transition names, and takes `none` as
  // "this element does not animate". Drop the line and the indicator still
  // draws, in the right place, without ever moving.
  //
  // `translate` is the one React Aria computes itself, from the gap between
  // where the indicator was and where it now is. Every other property it
  // treats the plain way: it puts back the value the old indicator had for
  // one frame, then clears it, and the transition carries it to whatever the
  // stylesheet says. That is why the indicator's width is an explicit
  // `inline-size: 100%` of the label rather than the `auto` two insets would
  // give it: a transition has no way from a length to `auto`, so the width
  // jumped to the new label's in the first frame while only the position
  // slid. A percentage interpolates with the old width in pixels, so the
  // indicator grows or shrinks to the new label as it moves, as Material
  // Design's tab indicator does.
  //
  // It is anchored to the physical left, not to the inline start, and that
  // matters under right-to-left alone. React Aria measures the arriving
  // indicator for `translate` while the width it put back is itself just
  // starting to transition, so the box it reads still has the new width; it
  // then cancels that transition and the old width lands. Anchored on the
  // right, that moved the left edge the translate was measured from, and the
  // indicator began off by the difference in width. Anchored on the left,
  // a change of width never moves the edge it measures, at either direction.
  // At rest the indicator fills the label, so which side holds it is
  // otherwise invisible.
  //
  // Under forced colours, which paint the fill in `Canvas`, the indicator is
  // a `Highlight` border filling the same 3px instead.
  indicator: {
    '@media (prefers-reduced-motion: reduce)': {
      transitionDuration: '0s',
    },
    backgroundColor: colors.ink,
    blockSize: '3px',
    borderBlockStartColor: { default: null, [FORCED_COLORS]: 'Highlight' },
    borderBlockStartStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderBlockStartWidth: { default: null, [FORCED_COLORS]: '3px' },
    borderStartEndRadius: '3px',
    borderStartStartRadius: '3px',
    boxSizing: 'border-box',
    inlineSize: '100%',
    insetBlockEnd: 0,
    left: 0,
    position: 'absolute',
    transitionDuration: motion.durationMedium1,
    transitionProperty: 'translate, inline-size',
    transitionTimingFunction: motion.easingEmphasized,
  },
  // The indicator on a vertical bar: 3px along the tab's inline end, rounded
  // toward the tab, which is the horizontal one turned on its side — its
  // length an explicit `block-size: 100%` for the same reason.
  indicatorVertical: {
    '@media (prefers-reduced-motion: reduce)': {
      transitionDuration: '0s',
    },
    backgroundColor: colors.ink,
    blockSize: '100%',
    borderEndStartRadius: '3px',
    borderInlineEndColor: { default: null, [FORCED_COLORS]: 'Highlight' },
    borderInlineEndStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderInlineEndWidth: { default: null, [FORCED_COLORS]: '3px' },
    borderStartStartRadius: '3px',
    boxSizing: 'border-box',
    inlineSize: '3px',
    insetBlockStart: 0,
    insetInlineEnd: 0,
    position: 'absolute',
    transitionDuration: motion.durationMedium1,
    transitionProperty: 'translate, block-size',
    transitionTimingFunction: motion.easingEmphasized,
  },
  // The label, with the icon before it and the badge after it, as tall as
  // the tab so the indicator drawn inside it reaches the bar's foot.
  label: {
    alignItems: 'center',
    blockSize: '100%',
    boxSizing: 'border-box',
    display: 'inline-flex',
    gap: '6px',
    justifyContent: 'center',
    maxInlineSize: '100%',
    minInlineSize: 0,
    position: 'relative',
  },
  // A horizontal bar: the tabs 8px apart, which with their 8px padding puts
  // Kanso's 24px between one label and the next, over the hairline.
  list: {
    backgroundImage: HAIRLINE,
    backgroundPosition: `left ${RING_REACH} bottom ${RING_REACH}`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `calc(100% - 2 * ${RING_REACH}) 1px`,
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.kansoSm,
    marginBlock: RING_PULL,
    marginInline: RING_PULL,
    paddingBlock: RING_REACH,
    paddingInline: RING_REACH,
  },
  // A bar wider than its room scrolls rather than wrapping, with no
  // scrollbar. A tab cut off at the edge read as a whole one with a shorter
  // name — "…d item" — so the edge with tabs past it fades, and only that
  // edge: see `TabsList`. Smooth unless the reader asked for less motion.
  listScrollable: {
    '::-webkit-scrollbar': {
      display: 'none',
    },
    overflowX: 'auto',
    overflowY: 'hidden',
    scrollbarWidth: 'none',
    scrollBehavior: {
      '@media (prefers-reduced-motion: reduce)': 'auto',
      default: 'smooth',
    },
  },
  // A vertical bar: the tabs stack, and the hairline runs down its inline
  // end, flipped under right-to-left.
  listVertical: {
    backgroundPosition: {
      ':dir(rtl)': `left ${RING_REACH} top ${RING_REACH}`,
      default: `right ${RING_REACH} top ${RING_REACH}`,
    },
    backgroundSize: `1px calc(100% - 2 * ${RING_REACH})`,
    flexDirection: 'column',
    flexShrink: 0,
    gap: 0,
  },
  panel: {
    boxSizing: 'border-box',
    // Beside a vertical bar the panel takes the rest of the row; above or
    // below a horizontal one it is a block, and these do nothing.
    flexGrow: 1,
    minInlineSize: 0,
  },
  // The box the panels share, which is what gives a change of panel a size
  // to animate between. React Aria measures the new panel, puts the old
  // size back, and then sets the new one on `--tab-panel-height`, so the
  // transition below is what carries the box from one to the other.
  //
  // `transitionProperty` is load-bearing, and quietly: React Aria reads the
  // element's computed `transition` once and does none of the measuring at
  // all unless it names a size. Drop the line and the panels still swap,
  // and the box still resizes — it just jumps.
  //
  // Only the height is taken. The width of a tab panel is its column's,
  // which does not change with the panel, and reading the variable for it
  // would pin a width the layout never asked for.
  panels: {
    '@media (prefers-reduced-motion: reduce)': {
      transitionDuration: '0s',
    },
    blockSize: 'var(--tab-panel-height, auto)',
    boxSizing: 'border-box',
    flexGrow: 1,
    minInlineSize: 0,
    // While the box is smaller than the panel inside it, which is half of
    // every change, the overflow has to go somewhere. Clipped rather than
    // hidden, and 4px past the edge: a focus ring sits 2px outside its
    // control and is 2px wide, so a control flush with the panel's edge
    // keeps its whole ring. `clip` is also not a scroll container, so
    // focusing something inside cannot scroll the box out from under it.
    overflow: 'clip',
    overflowClipMargin: '4px',
    transitionDuration: motion.durationMedium1,
    transitionProperty: 'block-size',
    transitionTimingFunction: motion.easingEmphasized,
  },
  // Kanso's tab: 48px, as wide as its label and the 8px of room either side
  // of it, `ink-muted` at weight 500.
  tab: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderRadius: radii.kansoSm,
    borderWidth: 0,
    boxSizing: 'border-box',
    color: colors.inkMuted,
    cursor: 'pointer',
    display: 'flex',
    flexBasis: 'auto',
    flexGrow: 0,
    flexShrink: 0,
    fontFamily: typography.tLabelStrongFont,
    fontSize: typography.tLabelStrongSize,
    fontWeight: typography.weightMedium,
    justifyContent: 'center',
    letterSpacing: typography.tLabelStrongTracking,
    lineHeight: typography.tLabelStrongLineHeight,
    minBlockSize: sizing.kansoControlLg,
    paddingBlock: 0,
    paddingInline: spacing.kansoSm,
    position: 'relative',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
  },
  // Applied from the tab's own state rather than through `:disabled`, which
  // never matches: React Aria marks a disabled tab with aria-disabled and
  // data-disabled and leaves the native attribute off. Kanso's tabs have no
  // disabled state; a disabled tab keeps the library's, ink at Kanso's 38%.
  tabDisabled: {
    backgroundImage: 'none',
    cursor: 'not-allowed',
  },
  // An unselected tab's label while it is hovered, focused or pressed.
  tabEngaged: {
    color: colors.ink,
  },
  // `layout="fixed"`, deprecated: every tab takes the same share of the bar,
  // whatever its label measures, and a label longer than its share wraps.
  tabFixed: {
    flexBasis: 0,
    flexGrow: 1,
    flexShrink: 1,
    minInlineSize: 0,
    whiteSpace: 'normal',
  },
  // The selected tab: `ink` at weight 600.
  tabSelected: {
    color: colors.ink,
    fontWeight: typography.weightSemibold,
  },
  // A vertical bar's tab: one row of it, as tall as its content and no
  // taller, with its label at the start.
  tabVertical: {
    justifyContent: 'flex-start',
  },
  // A label in a fixed bar's section, which German, Finnish and Dutch
  // outgrow with a single word. The word breaks inside itself where it
  // cannot break at a space, and a label of several words stops at two lines
  // with an ellipsis. Clamped rather than hidden, so the name a screen reader
  // reads stays whole.
  textFixed: {
    display: '-webkit-box',
    hyphens: 'auto',
    overflow: 'hidden',
    overflowWrap: 'anywhere',
    textAlign: 'center',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 2,
  },
  textVertical: {
    textAlign: 'start',
  },
  // A fixed bar's label once the reader has enlarged their text: as many
  // lines as it needs rather than the two it is cut at, the tab and the bar
  // growing to hold them. See src/hooks/useEnlargedText.ts for how that is
  // told.
  textWhole: {
    WebkitLineClamp: 'none',
  },
})

// A vertical bar beside its panels, which take the rest of the row. A style
// of its own rather than one of the list's, since it is the root that holds
// the two.
const rootStyles = stylex.create({
  vertical: {
    display: 'flex',
  },
})

// The bar's three decisions, from the root to the list and every tab in it.
// A context rather than props on each part, since they are the bar's and
// repeating them on every tab is how the two drift.
type Bar = {
  layout: TabsLayout
  orientation: Orientation
  variant: TabsVariant
}

type Orientation = NonNullable<RACTabsProps['orientation']>

/** How the bar shares its room among the tabs. */
type TabsLayout = 'fixed' | 'scrollable'

/**
 * The bar's style. Kanso has one tab bar, which both values draw;
 * `secondary` is deprecated.
 */
type TabsVariant = 'primary' | 'secondary'

const BarContext = createContext<Bar>({
  layout: 'scrollable',
  orientation: 'horizontal',
  variant: 'primary',
})

// The bars a reveal has already scrolled, so that only the first is instant.
const revealed = new WeakSet<Element>()

const NO_PANELS: ReadonlySet<Key> = new Set()

// Which panels are mounted, by id. React Aria points a selected tab's
// `aria-controls` at the panel it would control whether or not one exists,
// and a strip used on its own — tabs that filter the content below rather
// than swapping a panel — then references an id nothing carries, which axe
// reports as an invalid attribute value. Each panel registers itself here so
// a tab can leave the attribute off when its panel is not there.
const PanelsContext = createContext<ReadonlySet<Key>>(NO_PANELS)

const RegisterPanelContext = createContext<(id: Key) => () => void>(
  () => () => {},
)

// `children` is narrowed to nodes. React Aria also accepts a function there,
// to hand the children the tabs' render state, and that form cannot be
// wrapped in a context provider without calling it first — which would be
// doing React Aria's job with none of its state. Nothing here needs it, so
// the narrower type says so rather than leaving a signature that type-checks
// and then fails to render.
type TabsProps = Omit<RACTabsProps, 'children'> & {
  children?: ReactNode
  /**
   * How the bar shares its room. `scrollable` is Kanso's bar: each tab its
   * label's width, 24px from the next, in a bar that scrolls sideways when
   * the tabs don't fit and never wraps. `fixed` divides the bar into equal
   * sections, each label cut at two lines; it is deprecated, since Kanso's
   * bar has no such form.
   * @default 'scrollable'
   */
  layout?: TabsLayout
  /**
   * Kanso has one tab bar, which both values draw. `secondary` is
   * deprecated: leave the prop out.
   * @default 'primary'
   */
  variant?: TabsVariant
}

// The badge after the label: `true` for the small dot, a number for the
// large badge, and nothing for `false`.
function badgeFor(badge: boolean | number | undefined): ReactNode {
  if (badge === undefined || badge === false) {
    return null
  }
  return (
    <Badge
      count={badge === true ? undefined : badge}
      {...stylex.props(styles.badge)}
    />
  )
}

// The length of that fade, in pixels, for the arithmetic below: the spacing
// step src/styles/scroll-fade.ts draws it at.
const FADE = spacingPx.xxl

// Scrolls a scrollable bar just far enough to show its selected tab whole and
// clear of the fade on an edge with tabs past it — see `scrollFadeOf` — handed
// to the selected tab's label as a ref so it runs as that tab becomes the
// selected one. Shown only whole, it came to rest inside the fade, its last
// letters and its indicator fading out with the tabs beyond it. Past the
// bar's last tab there is no fade, and the scroll stops at the end anyway.
// The bar alone, never the page: `scrollIntoView` would scroll every
// scrolling ancestor, the window included, to bring a bar below the fold up
// to it. The first reveal is instant, so a bar opens on its selected tab
// rather than sliding to it; the rest take the bar's own smooth scrolling.
function revealInBar(element: HTMLElement | null) {
  const tab = element?.closest('[role="tab"]')
  const bar = tab?.closest('[role="tablist"]')
  if (tab === undefined || tab === null || bar === undefined || bar === null) {
    return
  }
  const first = !revealed.has(bar)
  revealed.add(bar)

  const box = tab.getBoundingClientRect()
  const room = bar.getBoundingClientRect()
  const left =
    Math.min(0, box.left - FADE - room.left) +
    Math.max(0, box.right + FADE - room.right)
  const top =
    Math.min(0, box.top - room.top) + Math.max(0, box.bottom - room.bottom)
  if (left !== 0 || top !== 0) {
    bar.scrollBy({ behavior: first ? 'instant' : 'auto', left, top })
  }
}

// StyleX cannot target [data-selected] on the element it is styling, so the
// selected tab cannot be chosen in CSS. React Aria's answer is a className
// that is a function of the tab's own state, the same mechanism Chip uses —
// mergeStatefulStyles wraps this one so a tab still keeps a className the
// call site passed.
function tabClasses({ layout, orientation }: Bar) {
  const vertical = orientation === 'vertical'

  return (state: TabRenderProps) => {
    const engaged = state.isHovered || state.isFocusVisible || state.isPressed

    // One layer at a time, the furthest state winning: pressed over focus,
    // focus over hover. From React Aria's render state rather than `:hover`
    // and `:active`, for Button's reasons — a hover layer stayed on after a
    // tap, and no pressed layer showed for a press made from the keyboard.
    return stylex.props(
      styles.tab,
      focus.kansoRing,
      layout === 'fixed' && !vertical && styles.tabFixed,
      vertical && styles.tabVertical,
      state.isSelected && styles.tabSelected,
      !state.isSelected && engaged && styles.tabEngaged,
      state.isPressed
        ? stateLayers.pressed
        : state.isFocusVisible
          ? stateLayers.focused
          : state.isHovered && stateLayers.hovered,
      state.isDisabled && styles.tabDisabled,
      state.isDisabled && kansoDisabled.colorContent,
    )
  }
}

// The tab's content: the icon, if any, then the label, then the badge, in a
// span the indicator follows the width of. Built by a call for the same
// reason as `tabRenderer` below; React Aria hands the function the tab's
// state, and it is passed on when the children are a function too.
//
// A fixed bar's label is whole once the reader has enlarged their text,
// rather than cut at the two lines its section has room for.
function tabContent(
  children: TabProps['children'],
  { layout, orientation }: Bar,
  icon: ReactNode,
  badge: boolean | number | undefined,
  isEnlarged: boolean,
) {
  const hasIcon = icon !== undefined && icon !== null
  const vertical = orientation === 'vertical'
  const indicator = (
    <RACSelectionIndicator
      {...stylex.props(vertical ? styles.indicatorVertical : styles.indicator)}
    />
  )

  return (state: TabRenderProps & { defaultChildren: ReactNode }) => (
    <>
      <span
        ref={
          layout === 'scrollable' && state.isSelected ? revealInBar : undefined
        }
        {...stylex.props(styles.label)}
      >
        {hasIcon ? <span {...stylex.props(styles.icon)}>{icon}</span> : null}
        <span
          {...stylex.props(
            layout === 'fixed' && !vertical && styles.textFixed,
            vertical && styles.textVertical,
            isEnlarged && layout === 'fixed' && styles.textWhole,
          )}
        >
          {typeof children === 'function' ? children(state) : children}
        </span>
        {badgeFor(badge)}
        {vertical ? null : indicator}
      </span>
      {vertical ? indicator : null}
    </>
  )
}

// React Aria renders a tab with `href` as an anchor and any other as a div,
// and expects a `render` function to return the same element it would have.
// Built by a call rather than written inline at the prop, which is what
// react-perf's no-new-function-as-prop is after; the React Compiler memoises
// the result on its two inputs. See PanelsContext for why the attribute is
// dropped.
function tabRenderer(
  hasPanel: boolean,
  render: TabProps['render'],
): NonNullable<TabProps['render']> {
  return (domProps, state) => {
    const adjusted = hasPanel
      ? domProps
      : { ...domProps, 'aria-controls': undefined }
    if (render !== undefined) {
      return render(adjusted, state)
    }
    if ('href' in adjusted) {
      // oxlint-disable-next-line jsx-a11y/anchor-has-content -- filled by React Aria
      return <a {...adjusted} />
    }
    return <div {...adjusted} />
  }
}

/**
 * A tab bar and its panels. Selection is React Aria's `selectedKey`: pass
 * it with `onSelectionChange` to control it, or `defaultSelectedKey` to let
 * it keep its own. Each `Tabs.Tab` names the `Tabs.Panel` it controls through
 * a shared `id`, and a strip may stand alone without panels.
 *
 * Composed rather than configured by props, because the number of tabs and
 * what each panel holds are the call site's to decide — the parts are
 * `Tabs.List`, `Tabs.Tab`, and `Tabs.Panel`.
 */
function Tabs({
  children,
  layout = 'scrollable',
  orientation = 'horizontal',
  variant = 'primary',
  ...props
}: RefAttributes<HTMLDivElement> & TabsProps) {
  if (variant === 'secondary') {
    warnDeprecated(
      'Tabs',
      'variant="secondary"',
      'Kanso has one tab bar, which every Tabs draws; leave variant out',
    )
  }
  if (layout === 'fixed') {
    warnDeprecated(
      'Tabs',
      'layout="fixed"',
      "Kanso's tab bar gives each tab its label's width and scrolls; leave layout out",
    )
  }
  const bar = useMemo(
    () => ({ layout, orientation, variant }),
    [layout, orientation, variant],
  )
  const [panels, setPanels] = useState<ReadonlySet<Key>>(NO_PANELS)

  const register = useCallback((id: Key) => {
    setPanels((previous) => {
      if (previous.has(id)) {
        return previous
      }
      const next = new Set(previous)
      next.add(id)
      return next
    })
    return () => {
      setPanels((previous) => {
        if (!previous.has(id)) {
          return previous
        }
        const next = new Set(previous)
        next.delete(id)
        return next
      })
    }
  }, [])

  return (
    <RACTabs
      {...props}
      orientation={orientation}
      {...mergeStatefulStyles(
        stylex.props(orientation === 'vertical' && rootStyles.vertical),
        props,
      )}
    >
      <RegisterPanelContext value={register}>
        <PanelsContext value={panels}>
          <BarContext value={bar}>{children}</BarContext>
        </PanelsContext>
      </RegisterPanelContext>
    </RACTabs>
  )
}

function TabsList(props: RefAttributes<HTMLDivElement> & TabsListProps) {
  // Split here rather than in the signature, which would rename the
  // parameter in the published declaration. The merge reads the two style
  // props alone: handed the whole of `props`, it is handed the ref, which
  // the compiler reads as a ref passed to a function during render.
  const { className, style, ...rest } = props
  const { layout, orientation } = useContext(BarContext)
  // The bar's element, measured for the edges with tabs past them, only in a
  // horizontal bar that scrolls: a fixed bar squeezes its tabs into its room
  // and has nothing past either edge. The call site's ref lands on the same
  // element, read off the props for the reason NavigationBar gives.
  const scrolls = layout === 'scrollable' && orientation !== 'vertical'
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  const ref = useMemo(
    () => mergeRefs<HTMLDivElement>(setElement, rest.ref ?? undefined),
    [rest.ref],
  )
  const edges = useScrollEdges(scrolls ? element : null)

  return (
    <TabList
      {...rest}
      {...mergeStatefulStyles(
        stylex.props(
          styles.list,
          scrolls && styles.listScrollable,
          orientation === 'vertical' && styles.listVertical,
          scrolls && scrollFadeOf(edges),
        ),
        { className, style },
      )}
      ref={ref}
    />
  )
}

function TabsPanel(props: RefAttributes<HTMLDivElement> & TabsPanelProps) {
  const register = useContext(RegisterPanelContext)
  const { id } = props

  useEffect(() => {
    if (id === undefined) {
      return undefined
    }
    return register(id)
  }, [id, register])

  return (
    <TabPanel
      {...props}
      {...mergeStatefulStyles(
        stylex.props(styles.panel, focus.kansoRingInset),
        props,
      )}
    />
  )
}

/**
 * An optional box around the panels, which animates its height as one panel
 * gives way to the next. Without it the panels still work; the box around
 * them simply jumps from one height to the other.
 */
function TabsPanels(props: RefAttributes<HTMLDivElement> & TabsPanelsProps) {
  return (
    <RACTabPanels
      {...props}
      {...mergeStyles(stylex.props(styles.panels), props)}
    />
  )
}

function TabsTab({
  badge,
  children,
  icon,
  ref,
  render,
  ...props
}: RefAttributes<HTMLAnchorElement | HTMLDivElement> & TabsTabProps) {
  const panels = useContext(PanelsContext)
  const bar = useContext(BarContext)
  const hasPanel = props.id !== undefined && panels.has(props.id)
  const isEnlarged = useEnlargedText()

  return (
    <Tab
      {...props}
      // A tab with `href` is an anchor and any other a div, so the ref is
      // typed as either and handed over as the callback both accept — see
      // src/render/ref.ts.
      ref={refCallback(ref)}
      render={tabRenderer(hasPanel, render)}
      {...mergeStatefulStyles(tabClasses(bar), props)}
    >
      {tabContent(children, bar, icon, badge, isEnlarged)}
    </Tab>
  )
}

Tabs.List = TabsList
Tabs.Panel = TabsPanel
Tabs.Panels = TabsPanels
Tabs.Tab = TabsTab

type TabsListProps = TabListProps<object>

type TabsPanelProps = TabPanelProps

type TabsPanelsProps = Omit<TabPanelsProps<object>, 'children'> & {
  children?: ReactNode
}

type TabsTabProps = {
  /**
   * A badge after the label: `true` for the small dot, a number for the
   * large badge holding it. The badge is hidden from assistive technology,
   * so say what it says in the tab's name too — "First item, 3 new".
   */
  badge?: boolean | number
  /**
   * An icon before the label, at Kanso's 20px and 6px from it. An icon drawn
   * in `em` takes its size from the slot. Kanso's tabs are a label alone, so
   * keep icons for a bar whose views a reader tells apart by them.
   */
  icon?: ReactNode
} & TabProps

export type {
  TabsLayout,
  TabsListProps,
  TabsPanelProps,
  TabsPanelsProps,
  TabsProps,
  TabsTabProps,
  TabsVariant,
}

export { TabsList, TabsPanel, TabsPanels, TabsTab }

export default Tabs
