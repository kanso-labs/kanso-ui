'use client'

import type { CSSProperties, ReactNode, RefAttributes } from 'react'
import type { Key } from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import { Group as RACGroup } from 'react-aria-components'

import type { ButtonState } from '../../button'
import type { ButtonGroupItem } from '../../button/context'
import type { DrawnSize } from '../../button/size'
import type { ButtonProps, ButtonSize } from '../button'

import { ButtonGroupItemContext } from '../../button/context'
import { drawnSize } from '../../button/size'
import { ChevronDownGlyph } from '../../glyphs'
import { mergeStyles } from '../../styles/merge'
import {
  motion,
  radii,
  sizing,
  spacing,
} from '../../tokens/design.tokens.stylex'
import Button from '../button'
import Menu from '../menu'

// Material Design's expressive split button in Kanso's colours and type: an
// action and the menu of
// alternatives beside it, drawn as two Buttons 2dp apart — the page calls it
// a special connected button group. The outer ends keep the button's round,
// and the two edges that meet take Kanso's `radius-kanso-xs`, 4px, opening
// out to 8px at `xs` and 12px above while either half is hovered, focused or
// pressed. Kanso has no split button of its own, so the shapes follow
// Material Design's split button tokens, and the colours, type, focus ring
// and edges are Kanso's Button's. So are its paddings: the halves take
// Material Design's split button paddings, tighter than Kanso's Button's 16,
// 20 and 32px. With no Kanso split button to follow, the nearest counterpart's
// metrics are the ones a component takes, and that page sizes each half for
// a pair 2px apart: Kanso's wider padding would draw two lone buttons side by
// side rather than one control. The paddings that are not steps of the
// spacing scale are written out.
//
// **The leading half is a Button**, with an icon, a label or both, and the
// page's own padding either side of what it holds — 12dp and 10dp at XS, for
// instance, where a lone Button takes 16dp on both.
//
// **The trailing half is the menu's trigger**: a Button holding the down
// chevron at the size's icon size, 22px, and 26px at `lg`, with the menu
// below its end edge. The chevron sits a pixel or two toward the start while
// the menu is closed — the page's optical centring — and centres
// once it opens, when the inner corners round off entirely.
//
// **The trailing half is selected while its menu is open**, as the page
// draws it: the inner corners round off and the chevron turns 180° to point
// up, turning back as the menu closes. Both are read from the menu's open
// state, which the half is handed, rather than from React Aria's report of
// the trigger as pressed for as long as its menu is open — a Button draws
// nothing for that report (see src/button). The turn takes the standard
// easing on the short step the surface it opens arrives on, as Select's
// chevron does, and happens at once for a reader who asks for reduced
// motion. "Selected" is the picture alone: the button announces the open
// menu through `aria-expanded`, and no `aria-pressed` beside it, which would
// make it a toggle.
//
// The page keeps the colours as
// they are while it is open and lays the pressed state layer over them; here
// the colours stay at rest with no layer over them, and the hover layer
// still answers the pointer, as every overlay trigger in the library does —
// a Button draws its pressed layer and corner for a press alone, not for the
// open menu React Aria also reports as pressed (see src/button). The
// difference from the page is a state layer's 10% over the container.
//
// Both halves take the variant the root names, out of Button's four with a
// container — the page gives text no split button.

const styles = stylex.create({
  // The trailing half's chevron, which turns to point up while the menu is
  // open — see the header.
  chevron: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    transform: 'rotate(0deg)',
    transitionDuration: motion.durationShort3,
    transitionProperty: 'transform',
    transitionTimingFunction: motion.easingStandard,
  },
  chevronOpen: {
    transform: 'rotate(180deg)',
  },
  group: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'inline-flex',
    gap: spacing.kanso2xs,
  },
})

// Each half's corners on each side, set from the half and its state.
const corners = stylex.create({
  shape: (start: string, end: string) => ({
    borderEndEndRadius: end,
    borderEndStartRadius: start,
    borderStartEndRadius: end,
    borderStartStartRadius: start,
  }),
})

// The leading half's padding either side of what it holds.
const leading = stylex.create({
  lg: {
    paddingInlineEnd: spacing.kanso2xl,
    paddingInlineStart: spacing.kanso2xl,
  },
  md: {
    paddingInlineEnd: spacing.kansoMd,
    paddingInlineStart: spacing.kansoLg,
  },
  xs: { paddingInlineEnd: '10px', paddingInlineStart: spacing.kansoMd },
})

// The trailing half's chevron, at the size's icon size.
const chevron = stylex.create({
  lg: { fontSize: '26px' },
  md: { fontSize: '22px' },
  xs: { fontSize: '22px' },
})

// The trailing half's padding: centred once the menu is open, and moved
// toward the start by the page's offset while it is closed.
const trailing = stylex.create({
  padding: (start: string, end: string) => ({
    paddingInlineEnd: end,
    paddingInlineStart: start,
  }),
})

// The trailing half's padding either side of the chevron, and how far the
// chevron sits toward the start while the menu is closed.
const TRAILING_PADDING = { lg: 15, md: 13, xs: 13 }
const CLOSED_OFFSET = { lg: 2, md: 1, xs: 1 }

// The corner where the halves meet, at rest and while a half is hovered,
// focused or pressed.
const INNER = {
  lg: radii.kansoXs,
  md: radii.kansoXs,
  xs: radii.kansoXs,
}

// The round end at each size: half the button's height. Not the pill's
// 9999px: CSS scales every corner of a box down together when two on one
// side add up to more than the side is long, so a 9999px end beside an 8px
// inner corner shrank the inner one to nothing. Half the height fits as
// written. A label that wraps makes a button taller than this, and its ends
// a little less than round.
const ROUND = {
  lg: `calc(${sizing.kansoControlXl} / 2)`,
  md: `calc(${sizing.kansoControlMd} / 2)`,
  xs: `calc(${sizing.kansoControlSm} / 2)`,
}

const INNER_ACTIVE = {
  lg: radii.kansoMd,
  md: radii.kansoMd,
  xs: radii.kansoSm,
}

// Omitted form by form: ButtonProps is a union of the plain, link and toggle
// forms, and an Omit of the whole union keeps only the keys all three share,
// which would let a link's and a toggle's props back together.
type SplitButtonActionProps = (ButtonProps extends infer Props
  ? Props extends unknown
    ? Omit<Props, 'shape' | 'size' | 'variant'>
    : never
  : never) &
  RefAttributes<HTMLAnchorElement | HTMLButtonElement>

type SplitButtonMenuProps = {
  /** What the menu offers, in words: the trailing half is an icon alone. */
  'aria-label': string
  /** The menu's items, as `Menu.Item`s and the rest of Menu's parts. */
  children: ReactNode
  /**
   * Where the menu is portalled to. Defaults to the container of the
   * `ThemeScope` around it, or to the end of `<body>` where there is none. A
   * subtree themed through the `themeScope` class has no container of its own,
   * so point this inside it, or it renders outside and keeps the page's tokens.
   */
  container?: Element
  /**
   * Whether the menu starts open, when it keeps its own state.
   * @default false
   */
  defaultOpen?: boolean
  /** Whether the trailing half can be pressed. */
  isDisabled?: boolean
  /** Whether the menu is open, when the call site holds the state. */
  isOpen?: boolean
  /** Called with an item's `id` when it is chosen. */
  onAction?: (key: Key) => void
  /** Called when the menu opens or closes. */
  onOpenChange?: (isOpen: boolean) => void
}

type SplitButtonProps = RefAttributes<HTMLDivElement> & {
  /** What the pair is, in words, for the group around the two halves. */
  'aria-label'?: string
  /** The two halves: a `SplitButton.Action`, then a `SplitButton.Menu`. */
  children: ReactNode
  /** The class for the group around the two halves. */
  className?: string
  /**
   * The size both halves take, as Button's: `xs`, `md` or `lg`. `xl` and
   * `xxl` are deprecated and render at `lg`.
   * @default 'md'
   */
  size?: ButtonSize
  /** The style for the group around the two halves. */
  style?: CSSProperties
  /**
   * The colour style both halves take: Button's four with a container.
   * @default 'filled'
   */
  variant?: SplitButtonVariant
}

type SplitButtonVariant = 'elevated' | 'filled' | 'outlined' | 'tonal'

// What the root hands its two halves.
const SplitButtonContext = createContext<{
  size: DrawnSize
  variant: SplitButtonVariant
}>({ size: 'md', variant: 'filled' })

// Whether a half shows the corner it opens out to: while it is hovered,
// focused or pressed.
function isActive(state: ButtonState) {
  return state.isHovered || state.isFocusVisible || state.isPressed
}

// The leading half's part: its padding, its round start and the inner
// corner at its end.
function leadingItem(size: DrawnSize): ButtonGroupItem {
  return {
    shift: 0,
    size,
    styles: (state: ButtonState) => [
      leading[size],
      corners.shape(
        ROUND[size],
        isActive(state) ? INNER_ACTIVE[size] : INNER[size],
      ),
    ],
  }
}

/**
 * An action and a menu of alternatives beside it, drawn as one control.
 *
 * ```tsx
 * <SplitButton>
 *   <SplitButton.Action onPress={save}>Label</SplitButton.Action>
 *   <SplitButton.Menu aria-label="More options">
 *     <Menu.Item id="first">First item</Menu.Item>
 *   </SplitButton.Menu>
 * </SplitButton>
 * ```
 *
 * The call site's `className`, `style` and `ref` land on the group around
 * the two halves.
 */
function SplitButton({
  'aria-label': label,
  children,
  className,
  ref,
  size = 'md',
  style,
  variant = 'filled',
}: SplitButtonProps) {
  const drawn = drawnSize(size, 'SplitButton')
  const context = useMemo(() => ({ size: drawn, variant }), [drawn, variant])

  return (
    <SplitButtonContext value={context}>
      <RACGroup
        aria-label={label}
        ref={ref}
        {...mergeStyles(stylex.props(styles.group), { className, style })}
      >
        {children}
      </RACGroup>
    </SplitButtonContext>
  )
}

/**
 * The split button's leading half: a Button, with an icon, a label or both,
 * in the root's size and variant.
 */
function SplitButtonAction(props: SplitButtonActionProps) {
  const { size, variant } = useContext(SplitButtonContext)
  const item = useMemo(() => leadingItem(size), [size])

  return (
    <ButtonGroupItemContext value={item}>
      <Button {...props} variant={variant} />
    </ButtonGroupItemContext>
  )
}

/**
 * The split button's trailing half: the down chevron, which opens the menu
 * of alternatives its children describe.
 */
function SplitButtonMenu({
  'aria-label': label,
  children,
  container,
  defaultOpen = false,
  isDisabled,
  isOpen,
  onAction,
  onOpenChange,
}: SplitButtonMenuProps) {
  const { size, variant } = useContext(SplitButtonContext)
  const [ownOpen, setOwnOpen] = useState(defaultOpen)
  const open = isOpen ?? ownOpen
  const changeOpen = useCallback(
    (next: boolean) => {
      if (isOpen === undefined) {
        setOwnOpen(next)
      }
      onOpenChange?.(next)
    },
    [isOpen, onOpenChange],
  )
  const item = useMemo(() => trailingItem(size, open), [size, open])

  return (
    <Menu isOpen={open} onOpenChange={changeOpen}>
      <ButtonGroupItemContext value={item}>
        <Button aria-label={label} isDisabled={isDisabled} variant={variant}>
          <ChevronDownGlyph
            height="1em"
            width="1em"
            {...stylex.props(styles.chevron, open && styles.chevronOpen)}
          />
        </Button>
      </ButtonGroupItemContext>
      <Menu.Content align="end" container={container} onAction={onAction}>
        {children}
      </Menu.Content>
    </Menu>
  )
}

// The trailing half's part: its chevron and padding, the inner corner at its
// start, and its round end — and while the menu is open, the chevron centred
// and the inner corner rounded off.
function trailingItem(size: DrawnSize, isOpen: boolean): ButtonGroupItem {
  const padding = TRAILING_PADDING[size]
  const offset = isOpen ? 0 : CLOSED_OFFSET[size]

  return {
    shift: 0,
    size,
    styles: (state: ButtonState) => [
      chevron[size],
      trailing.padding(`${padding - offset}px`, `${padding + offset}px`),
      corners.shape(
        isOpen
          ? ROUND[size]
          : isActive(state)
            ? INNER_ACTIVE[size]
            : INNER[size],
        ROUND[size],
      ),
    ],
  }
}

SplitButton.Action = SplitButtonAction
SplitButton.Menu = SplitButtonMenu

export type {
  SplitButtonActionProps,
  SplitButtonMenuProps,
  SplitButtonProps,
  SplitButtonVariant,
}

export { SplitButtonAction, SplitButtonMenu }

export default SplitButton
