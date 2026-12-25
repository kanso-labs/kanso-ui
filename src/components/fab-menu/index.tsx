'use client'

import type { CSSProperties, ReactNode, RefAttributes } from 'react'
import type {
  ClassNameOrFunction,
  Key,
  MenuItemRenderProps,
  PopoverRenderProps,
  MenuItemProps as RACMenuItemProps,
  StyleOrFunction,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { createContext, useCallback, useContext, useState } from 'react'
import {
  Menu as RACMenu,
  MenuItem as RACMenuItem,
  MenuTrigger as RACMenuTrigger,
  Text,
} from 'react-aria-components'

import type { ButtonState } from '../../button'
import type { KuiTheme } from '../../theme-scope'
import type { FabSize, FabTone } from '../fab'

import { ButtonBase } from '../../button'
import { useButtonRipples, usePressType } from '../../button/hooks'
import { warnDeprecatedSize } from '../../button/size'
import { textOf } from '../../collection/text'
import { fabStyles, fabTones } from '../../fab/styles'
import { CloseGlyph } from '../../glyphs'
import { useRipple } from '../../hooks/useRipple'
import { OverlayScope } from '../../overlay'
import { Popup } from '../../overlay/popup'
import { focus } from '../../styles/focus'
import { kansoDisabled } from '../../styles/kanso-disabled'
import { mergeStatefulStyles } from '../../styles/merge'
import { stateLayers } from '../../styles/state-layer'
import {
  colors,
  motion,
  radii,
  shadows,
  sizing,
  spacing,
  stateLayerOpacity,
  tokenScope,
  typography,
} from '../../tokens/design.tokens.stylex'

// A FAB that opens two to six related actions floating above it, in place of
// a speed dial. Kanso draws no FAB menu, so its metrics are Kanso's Fab and
// its menus': closed, the FAB is Fab, Kanso's 56px FAB in `ink` or `accent`;
// open, it becomes the menu's close button, a 56px circle in the same fill
// with a 20px close mark, and the actions stand in a column 8px above it,
// lined up on its trailing edge, `space-kanso-sm` apart. Each action is a
// 56px pill with a 24px icon 8px before a label in `t-label-strong` at 16px,
// 20px in from either end, on the floating level Kanso gives menus:
// `kanso-surface` at `shadow-kanso-2` with an `ink` label, or `accent-soft`
// with `on-accent-soft` for an accent menu.
//
// The FAB is the menu's own rather than a child the call site places, as
// Menu's trigger is, because what it draws depends on whether the menu is
// open, and the menu is what knows. Its corner rounds into the close button's
// circle on the emphasized curve as the menu opens, and the actions rise
// into place on its decelerating half — Material Design's FAB menu, kept in
// Kanso's colours. Both happen at once for a reader who asks for reduced
// motion.
//
// React Aria's `MenuTrigger`, `Menu` and `MenuItem` supply the behaviour: the
// FAB's `aria-expanded`, the arrow keys between the actions, Escape and an
// outside press to close, and focus returned to the FAB. The surface is
// React Aria's `Popover` with nothing drawn on it, since each action is a
// container of its own; it arrives over the overlay module's short duration,
// as every popup does, and leaves at once, for the reason that module
// gives.
//
// Under forced colours the shadows go and the containers are painted over,
// so the FAB and each action are drawn as a 1px `ButtonText` rule.
//
// An action can take a tone of its own, or a theme of its own: a menu whose
// actions each open a different part of an app can draw each in that part's
// colour. Either changes that action's pill alone, its pair read from its
// own tone under its own theme, and the close button keeps the menu's. A
// theme is the `--kui-*` map `ThemeScope` takes, declared on the pill with
// the tokens resolved again there, as a scope resolves them, so it reaches
// that pill and nothing else. An action with neither draws in the menu's
// tone.

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// The actions rise into place from just below where they settle.
const riseIn = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(8px)' },
  to: { opacity: 1, transform: 'translateY(0)' },
})

// And sink back the same way as they leave.
const sinkOut = stylex.keyframes({
  from: { opacity: 1, transform: 'translateY(0)' },
  to: { opacity: 0, transform: 'translateY(8px)' },
})

const styles = stylex.create({
  // The close button the FAB becomes while the menu is open: the page's
  // 56dp circle. Its corner is half its edge rather than the pill, so it
  // rounds from the FAB's corner over the transition rather than jumping.
  closeButton: {
    blockSize: sizing.kansoControlXl,
    borderRadius: '50%',
    inlineSize: sizing.kansoControlXl,
  },
  closeIcon: {
    fontSize: sizing.kansoIconMd,
  },
  // A closing menu sinks back over `duration-short2` on the accelerating
  // curve, quicker than it rose, as every anchored surface here leaves — see
  // the note on exits in src/styles/overlay.ts — and takes no press while it
  // goes.
  exiting: {
    animationDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationShort2,
    },
    animationFillMode: 'forwards',
    animationName: sinkOut,
    animationTimingFunction: motion.easingEmphasizedAccelerate,
    pointerEvents: 'none',
  },
  glyph: {
    blockSize: '1em',
    inlineSize: '1em',
  },
  item: {
    alignItems: 'center',
    // The action's rule under forced colours — see the header.
    borderColor: { default: null, [FORCED_COLORS]: 'ButtonText' },
    borderRadius: radii.kansoPill,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: 0, [FORCED_COLORS]: '1px' },
    boxShadow: shadows.kanso2,
    boxSizing: 'border-box',
    cursor: 'pointer',
    display: 'flex',
    fontFamily: typography.tLabelStrongFont,
    // The size `t-body-strong` carries, Fab's extended label's.
    fontSize: typography.tBodyStrongSize,
    fontWeight: typography.tLabelStrongWeight,
    gap: spacing.kansoSm,
    letterSpacing: typography.tLabelStrongTracking,
    lineHeight: typography.tLabelStrongLineHeight,
    minBlockSize: sizing.kansoControlXl,
    minInlineSize: sizing.kansoControlXl,
    outlineStyle: 'none',
    overflow: 'hidden',
    paddingInline: spacing.kansoXl,
    position: 'relative',
    // One line, as the page draws every action. Allowed to wrap, a label
    // made the surface's width depend on where React Aria placed it, which
    // moved it, which changed the width again.
    whiteSpace: 'nowrap',
  },
  // An action takes the disabled look every Kanso button takes, and drops
  // its shadow.
  itemDisabled: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContainer} * 100%), ${colors.paper})`,
      [FORCED_COLORS]: 'transparent',
    },
    backgroundImage: 'none',
    borderColor: { default: null, [FORCED_COLORS]: 'GrayText' },
    boxShadow: 'none',
    color: {
      default: `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), ${colors.paper})`,
      [FORCED_COLORS]: 'GrayText',
    },
    cursor: 'not-allowed',
  },
  // Kanso's ring for a keyboard, drawn outside the pill as Fab's is: 2px in
  // the `focus-ring` role, and `Highlight` under forced colours. Its colour
  // is named in both: left unset outside the mode, the outline took the
  // browser's own focus-ring colour, a near black that disappeared against
  // the dark theme's surface.
  itemFocused: {
    outlineColor: { default: colors.focusRing, [FORCED_COLORS]: 'Highlight' },
    outlineOffset: '2px',
    outlineStyle: 'solid',
    outlineWidth: '2px',
  },
  // The menu inside the surface: the actions in a column on its trailing
  // edge, Kanso's 8px apart.
  menu: {
    alignItems: 'flex-end',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoSm,
    outlineStyle: 'none',
  },
  // The surface, with nothing drawn on it: each action is its own container.
  popover: {
    animationDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationShort3,
    },
    animationName: riseIn,
    animationTimingFunction: motion.easingEmphasizedDecelerate,
    boxSizing: 'border-box',
    outlineStyle: 'none',
  },
  // The FAB's change into the close button and back.
  trigger: {
    transitionDuration: {
      '@media (prefers-reduced-motion: reduce)': '0s',
      default: motion.durationMedium1,
    },
    transitionProperty:
      'background-color, block-size, border-radius, color, inline-size',
    transitionTimingFunction: motion.easingEmphasized,
  },
})

// What an action draws for each tone: Kanso's floating surface for an ink
// menu, and the accent's soft pair for an accent one. The deprecated tones
// follow Fab's: `primary` draws accent, `secondary` and `tertiary` ink.
const actions = stylex.create({
  accent: {
    backgroundColor: colors.accentSoft,
    color: colors.onAccentSoft,
  },
  ink: { backgroundColor: colors.kansoSurface, color: colors.ink },
})

const actionTones = {
  accent: actions.accent,
  ink: actions.ink,
  primary: actions.accent,
  secondary: actions.ink,
  tertiary: actions.ink,
}

// The tone the menu's actions draw in, unless one names its own.
const ToneContext = createContext<FabTone>('ink')

type FabMenuItemProps = Omit<
  RACMenuItemProps,
  'children' | 'className' | 'style'
> & {
  /** The action's name, drawn as its label. */
  children: ReactNode
  /** A function may compute the class from the action's render state. */
  className?: ClassNameOrFunction<MenuItemRenderProps>
  /** An icon before the label, at Kanso's 24px. */
  icon?: ReactNode
  /** A function may compute the style from the action's render state. */
  style?: StyleOrFunction<MenuItemRenderProps>
  /**
   * `--kui-*` overrides for this action's pill alone, over those of the page
   * around the menu, as `ThemeScope`'s `theme` takes them. The pill reads its
   * tone's pair from them, and its icon and label follow. Keep the
   * map a constant, as for `ThemeScope`.
   */
  theme?: KuiTheme
  /**
   * The tone this action's pill draws in, in place of the menu's. The close
   * button keeps the menu's.
   * @default the menu's `tone`
   */
  tone?: FabTone
}

type FabMenuProps = {
  /**
   * What the FAB does, in words: an icon alone has no name, and the menu
   * takes its name from the FAB that opens it.
   */
  'aria-label': string
  /** The actions, as `FabMenu.Item`s — the page asks for two to six. */
  children: ReactNode
  /**
   * A function may compute the class from the FAB's render state. It lands
   * on the FAB, which is what a layout positions.
   */
  className?: ClassNameOrFunction<ButtonState>
  /**
   * Where the actions are portalled to. Defaults to the container of the
   * `ThemeScope` around it, or to the end of `<body>` where there is none. A
   * subtree themed through the `themeScope` class has no container of its own,
   * so point this inside it, or they render outside and keep the page's tokens.
   */
  container?: Element
  /**
   * Whether the menu starts open, when it keeps its own state.
   * @default false
   */
  defaultOpen?: boolean
  /** The FAB's icon while the menu is closed. */
  icon: ReactNode
  /** Whether the menu is open, when the call site holds the state. */
  isOpen?: boolean
  /** Called with an action's `id` when it is chosen. */
  onAction?: (key: Key) => void
  /** Called when the menu opens or closes. */
  onOpenChange?: (isOpen: boolean) => void
  /**
   * The FAB's size, as Fab's: Kanso's one, `md`, 56px. `lg` and `xl` are
   * deprecated and draw it too.
   * @default 'md'
   */
  size?: FabSize
  /** A function may compute the style from the FAB's render state. */
  style?: StyleOrFunction<ButtonState>
  /**
   * The menu's colour, as Fab's: `ink`, or `accent` for a screen whose one
   * highlighted action it is. The FAB and the close button fill the tone;
   * the actions draw Kanso's floating surface for ink and `accent-soft` for
   * accent. `primary`, `secondary` and `tertiary` are deprecated, as Fab's
   * are.
   * @default 'ink'
   */
  tone?: FabTone
} & RefAttributes<HTMLButtonElement>

/**
 * A FAB that opens a column of related actions above it, and closes them
 * again. The actions are `FabMenu.Item`s.
 *
 * ```tsx
 * <FabMenu aria-label="Label" icon={<PlusIcon />}>
 *   <FabMenu.Item icon={<FirstIcon />} id="first">
 *     First item
 *   </FabMenu.Item>
 *   <FabMenu.Item icon={<SecondIcon />} id="second">
 *     Second item
 *   </FabMenu.Item>
 * </FabMenu>
 * ```
 *
 * The call site's `className`, `style` and `ref` land on the FAB.
 */
function FabMenu({
  'aria-label': label,
  children,
  className,
  container,
  defaultOpen = false,
  icon,
  isOpen,
  onAction,
  onOpenChange,
  ref,
  // Kanso has one FAB size, so the deprecated two draw it too, with a warning.
  size = 'md',
  style,
  tone = 'ink',
}: FabMenuProps) {
  if (size !== 'md') {
    warnDeprecatedSize('FabMenu', size, 'md')
  }
  // Whether the ripple draws the FAB's press, so its flat pressed layer
  // stays off — see src/button/hooks.ts.
  const { press, ripples } = useButtonRipples(false, undefined, undefined)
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

  return (
    <ToneContext value={tone}>
      <RACMenuTrigger isOpen={open} onOpenChange={changeOpen}>
        <ButtonBase
          {...press}
          aria-label={label}
          classes={triggerClasses(open, tone, ripples)}
          className={className}
          ref={ref}
          style={style}
        >
          <span {...stylex.props(fabStyles.icon, open && styles.closeIcon)}>
            {open ? <CloseGlyph {...stylex.props(styles.glyph)} /> : icon}
          </span>
        </ButtonBase>
        <OverlayScope>
          <Popup
            className={popoverClassName}
            offset={8}
            placement="top end"
            // oxlint-disable-next-line typescript/no-deprecated -- its replacement, UNSAFE_PortalProvider, is not exported by react-aria-components
            UNSTABLE_portalContainer={container}
          >
            <RACMenu onAction={onAction} {...stylex.props(styles.menu)}>
              {children}
            </RACMenu>
          </Popup>
        </OverlayScope>
      </RACMenuTrigger>
    </ToneContext>
  )
}

/**
 * One action: a pill holding an icon and a label, on the menu's tone.
 * Choosing it closes the menu.
 */
function FabMenuItem({
  children,
  icon,
  onContextMenu,
  onPointerCancel,
  onPointerDown,
  onPointerLeave,
  onPointerUp,
  textValue,
  theme,
  tone: ownTone,
  ...props
}: FabMenuItemProps & RefAttributes<HTMLDivElement>) {
  const menuTone = useContext(ToneContext)
  // The press ripple Menu's items draw — see MenuItem there.
  const ripple = useRipple<HTMLDivElement>(
    true,
    {
      onContextMenu,
      onPointerCancel,
      onPointerDown,
      onPointerLeave,
      onPointerUp,
    },
    true,
    false,
    // Kanso's pressed opacity, as the FAB and the rest of the family press.
    'kanso',
  )
  // A pointer's press is the ripple's; a key or a screen reader's press
  // reaches the action as no pointer at all, and the ripple, which ends on
  // the release, draws nothing for it, so the flat layer draws that one.
  const { press, pressType } = usePressType(
    props.onPressStart,
    props.onPressEnd,
  )
  const ripples =
    pressType === 'mouse' || pressType === 'pen' || pressType === 'touch'

  return (
    <RACMenuItem
      textValue={textValue ?? textOf(children)}
      {...ripple.handlers}
      {...props}
      {...press}
      {...mergeStatefulStyles(
        itemClasses(ownTone ?? menuTone, theme !== undefined, ripples),
        theme === undefined
          ? props
          : { ...props, style: themed(theme, props.style) },
      )}
    >
      {icon === undefined ? null : (
        <span {...stylex.props(fabStyles.icon)}>{icon}</span>
      )}
      <Text slot="label">{children}</Text>
      {ripple.surface}
    </RACMenuItem>
  )
}

// An action's classes, from React Aria's render state: the tone's action
// pair, and the layers over it, the flat pressed one only where the ripple
// does not draw the press. The hover and focus layers give way to a press:
// an action is focused whenever a pointer is over it, so either would lie
// under the ripple otherwise. Built by a call rather than written inline at
// the prop, which is what react-perf's no-new-function-as-prop is after.
function itemClasses(tone: FabTone, isScoped: boolean, ripples: boolean) {
  return (state: MenuItemRenderProps) =>
    stylex.props(
      styles.item,
      isScoped && tokenScope,
      actionTones[tone],
      state.isHovered && !state.isPressed && stateLayers.hovered,
      state.isFocused && !state.isPressed && stateLayers.focused,
      state.isFocusVisible && styles.itemFocused,
      state.isPressed && !ripples && stateLayers.pressed,
      state.isDisabled && styles.itemDisabled,
    )
}

// The surface's classes, from React Aria's render state: the rise in, and the
// way back while it closes.
function popoverClassName(state: PopoverRenderProps) {
  return (
    stylex.props(styles.popover, state.isExiting && styles.exiting).className ??
    ''
  )
}

// An action's style with its theme declared under the call site's own, as
// ThemeScope declares a theme: the call site's style wins where the two set
// the same property.
function themed(
  theme: KuiTheme,
  style: StyleOrFunction<MenuItemRenderProps> | undefined,
) {
  return (state: MenuItemRenderProps & { defaultStyle: CSSProperties }) => ({
    ...theme,
    ...(typeof style === 'function' ? style(state) : style),
  })
}

// The FAB's classes: Fab's own while the menu is closed, the close button's
// while it is open. The press layer is a press's alone: React Aria reports
// the FAB pressed for as long as its menu is open, and ButtonBase hands these
// classes `isPressed` only while the FAB is actually being pressed. The flat
// pressed layer draws only where the ripple does not, as Fab's does.
function triggerClasses(isOpen: boolean, tone: FabTone, ripples: boolean) {
  return (state: ButtonState) =>
    stylex.props(
      fabStyles.base,
      focus.kansoRing,
      styles.trigger,
      fabTones.filled[tone],
      isOpen ? styles.closeButton : fabStyles.iconOnly,
      state.isHovered && !state.isPressed && stateLayers.hovered,
      state.isFocusVisible && stateLayers.focused,
      state.isPressed && !ripples && stateLayers.pressed,
      // Fab's pressed corner while the FAB is still the FAB; the close
      // button it becomes stays the circle.
      state.isPressed && !isOpen && fabStyles.pressed,
      state.isDisabled && fabStyles.disabled,
      state.isDisabled && kansoDisabled.backgroundContainerClear,
      state.isDisabled && kansoDisabled.colorContentGray,
    )
}

FabMenu.Item = FabMenuItem

export type { FabMenuItemProps, FabMenuProps }

export { FabMenuItem }

export default FabMenu
