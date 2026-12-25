'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  FocusableElement,
  DisclosurePanelProps as RACDisclosurePanelProps,
  DisclosureProps as RACDisclosureProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  DisclosureStateContext,
  Button as RACButton,
  Disclosure as RACDisclosure,
  DisclosurePanel as RACDisclosurePanel,
  Heading as RACHeading,
} from 'react-aria-components'

import { ChevronEndGlyph } from '../../glyphs'
import { settleDisclosurePanel } from '../../hooks/settleDisclosurePanel'
import { useRipple } from '../../hooks/useRipple'
import { mergeRefs } from '../../render/ref'
import { RowContent } from '../../row'
import { rowStyles } from '../../row/styles'
import { mergeStatefulStyles } from '../../styles/merge'
import { returningLayer } from '../../styles/state-layer'
import { colors, motion, spacing } from '../../tokens/design.tokens.stylex'

// A section that opens to show what is under it, and closes again. The
// header is the row every list here draws — `src/row`, shared with ListItem,
// ListBox and List — so its 56dp floor, body-large headline, body-medium
// supporting line and state layers are that module's, and a header sitting
// above a list cannot drift from the rows below it.
//
// The lists page gives the expand interaction its own token set, which its
// widget keeps behind a menu that does not open to a script. What the page
// states in words covers the row, which is what the shared module already
// carries; the chevron's size and the panel's inset below are the library's
// own, taken from the row's own trailing slot and inline padding rather than
// invented.
//
// Four things are this component's own.
//
// **The header is a heading with a button in it.** React Aria wants both —
// the heading is what a screen reader jumps between, and the button is what
// opens the section — so `Disclosure.Header` renders the pair rather than
// leaving a call site to remember. `headingLevel` says where in the page's
// outline it sits.
//
// **The panel opens to its own height and closes again, and React Aria
// measures it.** It writes the content's height to `--disclosure-panel-height`
// on the panel, in pixels while the section moves and `auto` once it rests
// open, and the panel's block size follows that property through a
// transition, so a call site's content is never measured here. Under
// `prefers-reduced-motion` the panel snaps instead. The height is read once,
// as the opening starts, so content that grows during the opening is reached
// in one step at its end, and an absolutely positioned child reaching past
// the content counts towards it, so the panel overshoots and settles back.
//
// **What the panel does around that transition is `settleDisclosurePanel`'s**,
// in `src/hooks`, shared with Timeline's fold: it ends the move as React Aria
// would when the transition is cancelled rather than finished, and keeps
// focus out of a closing panel. `panelCollapsed` below keeps the pointer out.
//
// **The closing animates too, and find-in-page still reaches a closed
// panel.** React Aria marks the collapsed panel `hidden="until-found"`, which
// leaves it searchable but stops its content being laid out, so set at the
// start of the closing it would leave nothing to shrink. It sets the
// attribute only once every animation running on the panel itself has
// finished, which is why the transition sits on React Aria's panel rather
// than on an element around it: one there is an animation React Aria never
// waits for, and the panel then snapped shut in the first frame. With no
// transition to wait for, under reduced motion, the attribute lands at once.
//
// **The panel's content starts where the headline does.** With nothing in
// the header's leading slot that is the row's own 16dp inset. With an avatar
// or an icon there, it is that inset, the slot and the row's 16dp gap after
// it, so the panel's text sits under the headline rather than under the
// avatar. The slot is as wide as what a call site puts in it, so the header
// measures it and hands the width to the panel through the disclosure's own
// context, and the panel adds the two 16s from the tokens. Logical padding
// does the rest, so the same width indents from the right under
// right-to-left.

// The width of the header's leading slot, from the header to the panel: null
// while the header has nothing there, or outside a `Disclosure`.
const LeadingSlotContext = createContext<null | {
  setWidth: (width: null | number) => void
  width: null | number
}>(null)

// The panel's start padding past the header's leading slot, which the panel
// works out from the slot's width: the row's inset, the slot, and the row's
// gap between the slot and the headline. A function style because the width
// is the call site's content.
const insetStyles = stylex.create({
  inner: (paddingInlineStart: string) => ({ paddingInlineStart }),
})

const styles = stylex.create({
  // Points at what the section opens, so it turns a quarter to point down
  // once it is open. It mirrors under a right-to-left writing mode, as every
  // chevron here does. Open, the turn goes over the mirror rather than in place of it,
  // which is what points it down under right-to-left: the turn alone, on the
  // unmirrored glyph, pointed it up. Both states are written as a turn then a
  // mirror, so the transition between them turns the glyph rather than
  // interpolating a matrix that flips it on the way.
  chevron: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    blockSize: '24px',
    color: colors.onSurfaceVariant,
    flexShrink: 0,
    inlineSize: '24px',
    transform: { ':dir(rtl)': 'rotate(0deg) scaleX(-1)', default: 'none' },
    transitionDuration: motion.durationShort3,
    transitionProperty: 'transform',
    transitionTimingFunction: motion.easingStandard,
  },
  chevronExpanded: {
    transform: {
      ':dir(rtl)': 'rotate(-90deg) scaleX(-1)',
      default: 'rotate(90deg)',
    },
  },
  // The header row. `textAlign: start` because a button centres its label and
  // a row's headline runs from the leading edge.
  header: {
    inlineSize: '100%',
    textAlign: 'start',
  },
  // The heading React Aria wants around the trigger, with nothing of its own:
  // the row inside sets the type, and a heading's default margin and size
  // would fight it.
  heading: {
    fontSize: 'inherit',
    fontWeight: 'inherit',
    margin: 0,
  },
  // The padding sits here rather than on the panel above, and that placement
  // is what makes the closed panel measure nothing. `hidden="until-found"`
  // skips an element's contents but keeps its own box, so padding on the
  // panel would leave the closed section a band of empty space tall.
  //
  // The 4px above the content is for a browser without
  // `overflow-clip-margin`, which clips the panel at its very edge — see
  // `panel`. It keeps a focusable first child's ring inside the box there,
  // and a browser with the margin draws no gap at all.
  inner: {
    boxSizing: 'border-box',
    paddingBlockEnd: spacing.lg,
    paddingBlockStart: {
      '@supports not (overflow-clip-margin: 4px)': '4px',
      default: null,
    },
    paddingInline: spacing.lg,
  },
  // What React Aria hides while the section is closed. Its block size is the
  // height React Aria writes — `auto` before it has written one — and the
  // transition on it is what React Aria waits for before hiding the panel,
  // so both directions animate. The library lays out horizontally, where the
  // height React Aria measures is the block size.
  //
  // Clipped rather than hidden, and 4px past the edge: a focus ring sits 2px
  // outside its control and is 2px wide, so a focusable first child flush
  // with the panel's top keeps its whole ring rather than losing the top of
  // it. `clip` is also not a scroll container, so focusing something inside
  // cannot scroll the panel out from under it.
  panel: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    blockSize: 'var(--disclosure-panel-height, auto)',
    boxSizing: 'border-box',
    overflow: 'clip',
    overflowClipMargin: '4px',
    transitionDuration: motion.durationMedium2,
    transitionProperty: 'block-size',
    transitionTimingFunction: motion.easingEmphasized,
  },
  // A closing panel is still laid out, under a pointer, until its transition
  // ends; it takes no press meanwhile. Focus is `settleDisclosurePanel`'s.
  panelCollapsed: {
    pointerEvents: 'none',
  },
  root: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
  },
})

type DisclosureHeaderProps = {
  /** The header's headline — what the section is about. */
  children?: ReactNode
  /**
   * Where the header sits in the page's outline. React Aria renders the
   * trigger inside a heading, and a screen reader moves between them.
   * @default 3
   */
  headingLevel?: number
  /** Content before the headline: an avatar, an icon. */
  leading?: ReactNode
  /** A second line under the headline, in the muted role. */
  supporting?: ReactNode
}

type DisclosurePanelProps = Omit<
  RACDisclosurePanelProps,
  'className' | 'style'
> & {
  /** A function may compute the class from the panel's render state. */
  className?: RACDisclosurePanelProps['className']
  /** A function may compute the style from the panel's render state. */
  style?: RACDisclosurePanelProps['style']
}

type DisclosureProps = Omit<RACDisclosureProps, 'children'> & {
  /** A `Disclosure.Header` and a `Disclosure.Panel`. */
  children?: ReactNode
}

// The chevron, turned or not. A call rather than JSX written at the prop,
// which is what react-perf's jsx-no-jsx-as-prop is after; the React Compiler
// memoises the result on `isExpanded`.
function chevronFor(isExpanded: boolean) {
  return (
    <ChevronEndGlyph
      {...stylex.props(styles.chevron, isExpanded && styles.chevronExpanded)}
    />
  )
}

/**
 * A section that opens to show what is under it. Whether it is open is React
 * Aria's: pass `isExpanded` with `onExpandedChange` to control it, or
 * `defaultExpanded` to let it keep its own.
 *
 * ```tsx
 * <Disclosure>
 *   <Disclosure.Header>Headline</Disclosure.Header>
 *   <Disclosure.Panel>Supporting line</Disclosure.Panel>
 * </Disclosure>
 * ```
 *
 * The header is the row every list here draws, so a section above a list of
 * rows lines up with them. The panel opens to whatever height its content
 * turns out to have, and closes again, and snaps rather than sliding under
 * `prefers-reduced-motion`.
 *
 * The call site's `className` and `style` land on the container, which is the
 * element a layout positions.
 */
function Disclosure({
  children,
  ...props
}: DisclosureProps & RefAttributes<HTMLDivElement>) {
  const [width, setWidth] = useState<null | number>(null)
  const leadingSlot = useMemo(() => ({ setWidth, width }), [width])

  return (
    <RACDisclosure
      {...props}
      {...mergeStatefulStyles(stylex.props(styles.root), props)}
    >
      <LeadingSlotContext.Provider value={leadingSlot}>
        {children}
      </LeadingSlotContext.Provider>
    </RACDisclosure>
  )
}

/**
 * The row that opens the section. It renders the heading React Aria wants
 * around the trigger and the button inside it, and draws the shared row's
 * slots with a chevron in the trailing one.
 */
function DisclosureHeader({
  children,
  headingLevel = 3,
  leading,
  supporting,
}: DisclosureHeaderProps) {
  // The chevron turns with the section, and React Aria's button render state
  // reports the press states rather than what the button controls — so
  // whether the section is open comes from the disclosure's own context.
  const state = useContext(DisclosureStateContext)
  // The press ripple a list's rows draw, since this is the same row. It is a
  // button, which hears its own click, so the press ends there as Button's
  // does, and a keyboard press draws one too.
  const ripple = useRipple<FocusableElement>()
  const trigger = useRef<HTMLButtonElement>(null)
  const setLeadingWidth = useContext(LeadingSlotContext)?.setWidth
  const hasLeading =
    leading !== undefined && leading !== null && leading !== false

  // The leading slot is the row's first child when there is one, and its
  // width is what it holds, so it is watched rather than read once: an
  // avatar's image arriving, or the slot's content swapped for something of
  // another size, moves the headline and the panel with it.
  useLayoutEffect(() => {
    const slot = trigger.current?.firstElementChild
    if (setLeadingWidth === undefined || !hasLeading || slot == null) {
      return undefined
    }
    const measure = () => {
      setLeadingWidth(slot.getBoundingClientRect().width)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(slot)
    return () => {
      observer.disconnect()
      setLeadingWidth(null)
    }
  }, [hasLeading, setLeadingWidth])

  return (
    <RACHeading level={headingLevel} {...stylex.props(styles.heading)}>
      <RACButton
        className={headerClassName(supporting)}
        ref={trigger}
        slot="trigger"
        {...ripple.handlers}
      >
        {headerContent(
          children,
          leading,
          supporting,
          state?.isExpanded === true,
          ripple.surface,
        )}
      </RACButton>
    </RACHeading>
  )
}

/**
 * What the section shows while it is open. Its content lines up with the
 * headline above it, past the header's leading slot when it has one, and it
 * takes the group role React Aria gives it — `role="region"` names it in
 * the landmark list instead, for a section a reader should be able to jump
 * to.
 */
function DisclosurePanel({
  children,
  ...props
}: DisclosurePanelProps & RefAttributes<HTMLDivElement>) {
  const leadingWidth = useContext(LeadingSlotContext)?.width ?? null
  const isExpanded = useContext(DisclosureStateContext)?.isExpanded ?? false
  // The call site's ref lands on the panel beside the one settling it. Read
  // off `props`, so the compiler sees a prop holding still.
  const ref = useMemo(
    () =>
      mergeRefs<HTMLDivElement>(settleDisclosurePanel, props.ref ?? undefined),
    [props.ref],
  )

  return (
    <RACDisclosurePanel
      {...props}
      {...mergeStatefulStyles(
        stylex.props(styles.panel, !isExpanded && styles.panelCollapsed),
        props,
      )}
      ref={ref}
    >
      <div
        {...stylex.props(
          styles.inner,
          leadingWidth !== null &&
            insetStyles.inner(
              `calc(${spacing.lg} + ${leadingWidth}px + ${spacing.lg})`,
            ),
        )}
      >
        {children}
      </div>
    </RACDisclosurePanel>
  )
}

// The trigger's classes, from React Aria's render state. `isSelected` is not
// among them — a disclosure's button reports `aria-expanded` rather than a
// selection — so the row draws unselected throughout and only its disabled
// state changes.
//
// A supporting line moves the header from the page's one-line container
// height to its two-line one, which is a floor rather than something the
// row's own box arrives at — see `twoLine` in `src/row/styles.ts`. Taken as
// an argument rather than read from the render state, since React Aria
// reports what the trigger is doing and not what it holds; the classes are
// built by a call for the same reason `headerContent` is.
// No overline, and so no three-line header. The row takes the list
// variant's metrics because a header looks like a list row, but what it
// follows is its own page, and that page gives a headline and a supporting
// line — the three-line item belongs to the lists page, which `List.Item`
// and `ListBox.Item` draw.
//
// The hover and pressed layers come from the trigger's render state, like
// every other row React Aria hosts — see `focusVisible` in
// `src/row/styles.ts` for the order they are drawn in.
function headerClassName(supporting: ReactNode) {
  return (state: {
    isDisabled: boolean
    isHovered: boolean
    isPressed: boolean
  }) =>
    stylex.props(
      rowStyles.base,
      rowStyles.list,
      rowStyles.interactive,
      styles.header,
      supporting !== undefined && rowStyles.twoLine,
      state.isHovered && [rowStyles.hovered, returningLayer.layer],
      state.isPressed && rowStyles.pressed,
      state.isDisabled && rowStyles.disabled,
    ).className ?? ''
}

// What the header row draws. Built by a call rather than written inline at
// the prop, which is what react-perf's no-new-function-as-prop is after; the
// React Compiler memoises the result on its inputs.
function headerContent(
  children: ReactNode,
  leading: ReactNode,
  supporting: ReactNode,
  isExpanded: boolean,
  ripple: ReactNode,
) {
  return (state: { isDisabled: boolean }) => (
    <>
      <RowContent
        isDisabled={state.isDisabled}
        leading={leading}
        supporting={supporting}
        trailing={chevronFor(isExpanded)}
      >
        {children}
      </RowContent>
      {state.isDisabled ? null : ripple}
    </>
  )
}

Disclosure.Header = DisclosureHeader
Disclosure.Panel = DisclosurePanel

export type { DisclosureHeaderProps, DisclosurePanelProps, DisclosureProps }

export { DisclosureHeader, DisclosurePanel }

export default Disclosure
